import { LitElement, TemplateResult, html, nothing } from 'lit';
import { currentMonitorStyles } from './styles/card';
import { repeat } from 'lit/directives/repeat.js';
import { designTokens } from './shared/design-tokens';
import { familyStyles, dialogStyles, componentStyles, headerStyles, FamilyFlowController, renderFamilyDialog, notice, showEntityMoreInfo, buildGlow, tileGlow, glowStyles, tileStyles, deviceTile, formatHassNumber, UNAVAILABLE_TEXT } from '@bitosome/ha-card-ui';
import {
  CARD_TYPE,
  CARD_VERSION,
  MAX_TILES,
  convertCurrentUnit,
  createStubConfig,
  limitsValidationError,
  meterReading,
  normalizeConfig,
} from './config';
import type {
  CurrentMonitorCardConfig,
  CurrentMonitorTileConfig,
  HassEntity,
  HomeAssistant,
  MeterLevel,
  NormalizedCurrentMonitorCardConfig,
} from './types';
import './current-monitor-card-editor';

const SEGMENTS = ['green', 'yellow', 'orange', 'red'] as const;

/** Drawn where a tile has no phase to show. */
const CURRENT_ICON = 'mdi:current-ac';

/** The theme's own error colour, as in the level bar. */
const ALERT_GLOW = {
  weak: 'color-mix(in srgb,var(--family-error) 16%,transparent)',
  strong: 'color-mix(in srgb,var(--family-error) 30%,transparent)',
};

/** Three to a row is the shared tile grid; any other column count has a grid of its own. */
const SHARED_GRID_COLUMNS = 3;

function levelClass(level: MeterLevel): string {
  return ['neutral', 'green', 'yellow', 'orange', 'red'][level] || 'neutral';
}

/** A disc has room for "L1". A longer phase stands before the name. */
const fitsDisc = (phase: string) => phase !== '' && phase.length <= 3;

/** The phase as the disc of a tile or of its note, in its IEC conductor colour. */
function phaseDisc(phase: string, ariaLabel?: string): TemplateResult {
  const color = /^l[123]$/i.test(phase) ? `phase-${phase.toLowerCase()}` : '';
  return html`<span
    class="family-device-disc phase ${color}"
    role=${ariaLabel ? 'img' : nothing}
    aria-label=${ariaLabel || nothing}
  >${phase}</span>`;
}

/** A bare number does not say what it counts. */
function transformerLabel(transformer: string): string {
  return /^\d/.test(transformer) ? `CT\u00a0${transformer}` : transformer;
}

function textAttribute(entity: HassEntity | undefined, key: string): string {
  const value = entity?.attributes?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

function fallbackEntityName(entityId: string): string {
  const objectId = entityId.includes('.') ? entityId.split('.').slice(1).join('.') : entityId;
  return objectId
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export class CurrentMonitorCard extends LitElement {
  public hass?: HomeAssistant;

  private _config?: NormalizedCurrentMonitorCardConfig;

  private _configurationError = '';

  private _noteModal?: { title: string; phase: string; ct: string; note: string };

  private _aggregatorPhase?: string;

  private _flow = new FamilyFlowController<'phase' | 'note'>(this, {
    onChange: (route) => { if (route === 'phase') this._noteModal = undefined; },
    onClose: () => { this._noteModal = undefined; this._aggregatorPhase = undefined; },
  });

  private _holdTimer?: number;

  private _holdResetTimer?: number;

  private _holdTriggered = false;

  static properties = {
    hass: { attribute: false },
    _config: { state: true },
    _configurationError: { state: true },
    _noteModal: { state: true },
    _aggregatorPhase: { state: true },
  };

  public static async getConfigElement(): Promise<HTMLElement> {
    await customElements.whenDefined('current-monitor-card-editor');
    return document.createElement('current-monitor-card-editor');
  }

  public static getStubConfig(): CurrentMonitorCardConfig {
    return createStubConfig();
  }

  public setConfig(config: CurrentMonitorCardConfig): void {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error('Current Monitor Card configuration is required.');
    }
    if (config.tiles !== undefined && !Array.isArray(config.tiles)) {
      throw new Error('Current Monitor Card "tiles" must be an array.');
    }
    if ((config.tiles?.length || 0) > MAX_TILES) {
      throw new Error(`Current Monitor Card supports up to ${MAX_TILES} tiles.`);
    }

    const normalized = normalizeConfig(config);
    this._config = normalized;
    this._configurationError = limitsValidationError(normalized.limits) || '';
  }

  public disconnectedCallback(): void {
    this._cancelHold();
    this._clearHoldReset();
    super.disconnectedCallback();
  }

  public getCardSize(): number {
    if (!this._config) return 1;
    const activeCount = this._config.tiles.filter((tile) => tile.active !== false).length;
    const renderedColumns = Math.min(this._config.columns, Math.max(1, activeCount));
    const rows = Math.ceil(Math.max(1, activeCount) / renderedColumns);
    const noted = this._config.tiles.some((tile) => tile.active !== false && tile.note?.trim());
    // Home Assistant counts in units of 50px.
    const height = 24 + rows * (noted ? 108 : 68) + (this._config.name.trim() ? 72 : 0);
    return Math.max(1, Math.ceil(height / 50));
  }

  protected render(): TemplateResult {
    if (!this._config) return html``;
    const config = this._config;
    const title = config.name.trim();
    const activeTiles = config.tiles
      .map((tile, index) => ({ tile, index }))
      .filter(({ tile }) => tile.active !== false);
    const renderedColumns = Math.min(config.columns, Math.max(1, activeTiles.length));
    const alert = !this._configurationError
      && activeTiles.some(({ tile }) => this._reading(tile, config).reading.alert);

    return html`
      <ha-card class="monitor-card">
        <div class="content">
          ${title
            ? html`<header class="family-header">
                <span class="family-brand ${alert ? 'on' : ''}"><ha-icon .icon=${CURRENT_ICON} aria-hidden="true"></ha-icon></span>
                <div class="family-identity"><h2 class="family-title">${title}</h2></div>
              </header>`
            : nothing}
          ${this._configurationError
            ? notice({ tone: 'error', message: this._configurationError, className: 'configuration-error' })
            : activeTiles.length === 0
              ? notice({ tone: 'accent', message: 'Add at least one current sensor in the card editor.', className: 'empty-state' })
              : this._renderTiles(activeTiles, config, title || 'Current readings')}
        </div>
        ${this._renderDialog()}
      </ha-card>
    `;
  }

  private _renderTiles(
    tiles: Array<{ tile: CurrentMonitorTileConfig; index: number }>,
    config: NormalizedCurrentMonitorCardConfig,
    label: string,
    inModal = false,
  ): TemplateResult {
    const columns = Math.min(config.columns, Math.max(1, tiles.length));
    return html`<div
      class="tiles ${columns === SHARED_GRID_COLUMNS ? 'family-tile-grid' : 'columns'}"
      style=${`--cmc-columns:${columns}`}
      role="list"
      aria-label=${label}
    >${repeat(
      tiles,
      ({ tile, index }) => `${tile.entity || 'empty'}-${index}`,
      ({ tile, index }) => this._renderTile(tile, index, config, inModal),
    )}</div>`;
  }

  /** The circuits that an aggregator tile of this phase opens. */
  private _phaseCircuits(phase: string, config: NormalizedCurrentMonitorCardConfig) {
    return config.tiles
      .map((tile, index) => ({ tile, index }))
      .filter(({ tile }) => (tile.phase?.trim() || '').toLowerCase() === phase.toLowerCase() && tile.aggregator !== true);
  }

  private _reading(tile: CurrentMonitorTileConfig, config: NormalizedCurrentMonitorCardConfig) {
    const entityId = tile.entity?.trim() || '';
    const entity = entityId ? this.hass?.states?.[entityId] : undefined;
    const entityUnit = textAttribute(entity, 'unit_of_measurement');
    const sourceUnit = entityUnit || config.unit.trim() || 'A';
    const unit = tile.unit?.trim() || sourceUnit;
    return { entityId, entity, sourceUnit, unit, reading: meterReading(entity?.state, config.limits, sourceUnit) };
  }

  private _renderTile(
    tile: CurrentMonitorTileConfig,
    index: number,
    config: NormalizedCurrentMonitorCardConfig,
    inModal: boolean,
  ): TemplateResult {
    const { entityId, entity, sourceUnit, unit, reading } = this._reading(tile, config);
    const friendlyName = textAttribute(entity, 'friendly_name');
    const name = tile.name?.trim() || friendlyName || fallbackEntityName(entityId) || `Tile ${index + 1}`;
    const displayName = tile.name?.trim() || '';
    const phase = tile.phase?.trim() || '';
    const isAggregator = tile.aggregator === true && !inModal && phase !== '';
    const circuits = isAggregator ? this._phaseCircuits(phase, config).length : 0;
    const currentTransformer = tile.current_transformer?.trim() || '';
    const note = tile.note?.trim() || '';
    const displayValue = reading.value === undefined
      ? undefined
      : convertCurrentUnit(reading.value, sourceUnit, unit);
    // Unavailable readings say so in words and drop the unit; never `— A`.
    const available = reading.available && displayValue !== undefined;
    const display = available
      ? formatHassNumber(this.hass, displayValue, { digits: config.decimal_places })
      : UNAVAILABLE_TEXT;
    const level = levelClass(reading.level);
    const ariaValue = available
      ? `${display} ${unit}${reading.alert ? ', alert' : ''}`
      : UNAVAILABLE_TEXT;
    const ariaMeta = [phase, currentTransformer, note].filter(Boolean).join(' · ');
    const ariaLabel = ariaMeta ? `${name} (${ariaMeta}): ${ariaValue}` : `${name}: ${ariaValue}`;
    // The disc says instead that a reading is missing. The phase then stands before the name, like a
    // longer text; the page of a phase has it in its title.
    const phaseInDisc = available && fitsDisc(phase);
    const label = [
      phaseInDisc || inModal ? '' : phase,
      displayName,
      currentTransformer ? transformerLabel(currentTransformer) : '',
    ].filter(Boolean).join(' · ') || (phaseInDisc ? '' : phase);

    return html`
      <div class="family-tile-wrap" role="listitem">
        ${tileGlow(buildGlow(ALERT_GLOW, 'static', reading.alert))}
        <div class="face family-device-face ${reading.alert ? 'on' : ''}">
          <button
            class="tile level-${level} ${reading.alert ? 'alert' : ''} ${reading.available ? '' : 'unavailable'} ${isAggregator ? 'is-aggregator' : ''}"
            type="button"
            data-index=${index}
            data-entity=${entityId}
            data-meter-level=${reading.level}
            aria-label=${isAggregator ? `${ariaLabel} (aggregator)` : ariaLabel}
            aria-disabled=${entityId || isAggregator ? 'false' : 'true'}
            aria-haspopup=${entityId || isAggregator ? 'dialog' : nothing}
            title=${isAggregator
              ? `Show all ${phase} circuits`
              : entityId
                ? `${ariaLabel}`
                : `${name} \u00b7 choose a sensor in the editor`}
            @pointerdown=${() => this._startHold(isAggregator ? '' : entityId)}
            @pointerup=${this._finishHold}
            @pointercancel=${this._abortHold}
            @pointerleave=${this._abortHold}
            @click=${(event: MouseEvent) => this._handleTileClick(entityId, tile, inModal, event.currentTarget as HTMLElement)}
          >
            ${deviceTile({
              name: label,
              icon: CURRENT_ICON,
              disc: phaseInDisc ? phaseDisc(phase) : undefined,
              value: available ? display : '',
              unit,
              on: reading.alert,
              tone: 'alert',
              unavailable: !available,
              body: html`${available
                ? html`<span class="meter">${SEGMENTS.map((color, segment) => html`<span
                    class="segment ${color} ${segment < reading.level ? 'active' : ''}"
                  ></span>`)}</span>`
                : nothing}${circuits
                ? html`<span class="family-device-state">${circuits} ${circuits === 1 ? 'circuit' : 'circuits'}</span>`
                : nothing}${note
                ? html`<span class="family-device-state note-line"><span>${note}</span></span>`
                : nothing}`,
            })}
          </button>
          ${note ? html`<button class="note-trigger" type="button" aria-label=${`Show note for ${displayName || name}`}
            aria-haspopup="dialog" @click=${(event: MouseEvent) => this._openNote(displayName, phase, currentTransformer, note, event.currentTarget as HTMLElement)}><span>${note}</span></button>` : nothing}
        </div>
      </div>
    `;
  }

  private _openMoreInfo(entityId: string): void {
    if (entityId) this._flow.handoff(() => showEntityMoreInfo(this, entityId));
  }

  private _openNote(title: string, phase: string, ct: string, note: string, opener?: HTMLElement): void {
    this._noteModal = { title, phase, ct, note };
    if (this._flow.active) this._flow.push('note');
    else this._flow.open('note', opener);
  }

  private _openAggregator(phase: string, opener?: HTMLElement): void {
    this._aggregatorPhase = phase;
    this._flow.open('phase', opener);
  }

  private _renderDialog() {
    if (this._flow.current === 'note' && this._noteModal) {
      const modal = this._noteModal;
      const transformer = modal.ct ? transformerLabel(modal.ct) : '';
      const phaseInDisc = fitsDisc(modal.phase);
      return renderFamilyDialog(this._flow, {
        // The words of the tile that opened it; what the title says is not repeated under it.
        title: [phaseInDisc ? '' : modal.phase, modal.title, transformer].filter(Boolean).join(' · ') || 'Circuit note',
        className: 'note-panel',
        content: html`<div class="family-surface family-group note">
          ${phaseInDisc
            ? phaseDisc(modal.phase, `Phase ${modal.phase}`)
            : html`<span class="family-device-disc"><ha-icon .icon=${CURRENT_ICON} aria-hidden="true"></ha-icon></span>`}
          <div class="note-body">${modal.note}</div>
        </div>`,
      });
    }
    const phase = this._aggregatorPhase;
    if (!phase || !this._config) return nothing;
    const config = this._config;
    const phaseTiles = this._phaseCircuits(phase, config);
    const title = `Phase ${phase} · ${phaseTiles.length} ${phaseTiles.length === 1 ? 'circuit' : 'circuits'}`;
    return renderFamilyDialog(this._flow, {
      title,
      className: 'agg-panel', wide: true,
      content: this._renderTiles(phaseTiles, config, title, true),
    });
  }

  private _startHold(entityId: string): void {
    this._cancelHold();
    this._clearHoldReset();
    this._holdTriggered = false;
    if (!entityId) return;
    this._holdTimer = window.setTimeout(() => {
      this._holdTimer = undefined;
      this._holdTriggered = true;
      this._openMoreInfo(entityId);
    }, 500);
  }

  private _cancelHold = (): void => {
    if (this._holdTimer !== undefined) {
      window.clearTimeout(this._holdTimer);
      this._holdTimer = undefined;
    }
  };

  private _clearHoldReset(): void {
    if (this._holdResetTimer !== undefined) {
      window.clearTimeout(this._holdResetTimer);
      this._holdResetTimer = undefined;
    }
  }

  private _finishHold = (): void => {
    this._cancelHold();
    if (!this._holdTriggered) return;
    this._clearHoldReset();
    this._holdResetTimer = window.setTimeout(() => {
      this._holdResetTimer = undefined;
      this._holdTriggered = false;
    }, 250);
  };

  private _abortHold = (): void => {
    this._cancelHold();
    this._clearHoldReset();
    this._holdTriggered = false;
  };

  private _handleTileClick(entityId: string, tile?: CurrentMonitorTileConfig, inModal = false, opener?: HTMLElement): void {
    if (this._holdTriggered) {
      this._clearHoldReset();
      this._holdTriggered = false;
      return;
    }
    if (!inModal && tile?.aggregator === true) {
      const phase = tile.phase?.trim() || '';
      if (phase) {
        this._openAggregator(phase, opener);
        return;
      }
    }
    this._openMoreInfo(entityId);
  }

  static styles = [designTokens, familyStyles, dialogStyles, componentStyles, headerStyles, glowStyles, tileStyles, currentMonitorStyles];
}

if (!customElements.get('current-monitor-card')) {
  customElements.define('current-monitor-card', CurrentMonitorCard);
}

interface CustomCardMetadataWindow extends Window {
  customCards?: Array<Record<string, unknown>>;
}

const customCardsWindow = window as CustomCardMetadataWindow;
customCardsWindow.customCards = customCardsWindow.customCards || [];
if (!customCardsWindow.customCards.some((entry) => entry.type === 'current-monitor-card')) {
  customCardsWindow.customCards.push({
    type: 'current-monitor-card',
    name: 'Current Monitor Card',
    description: `Configurable multi-sensor current meter with up to ${MAX_TILES} ordered tiles.`,
    preview: true,
    version: CARD_VERSION,
  });
}

declare global {
  interface HTMLElementTagNameMap {
    'current-monitor-card': CurrentMonitorCard;
  }
}

export type { CurrentMonitorCardConfig, CurrentMonitorTileConfig } from './types';
export { CARD_TYPE, CARD_VERSION };
