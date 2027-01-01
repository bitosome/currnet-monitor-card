import { LitElement, TemplateResult, html, nothing } from 'lit';
import { currentMonitorStyles } from './styles/card';
import { repeat } from 'lit/directives/repeat.js';
import { designTokens } from './shared/design-tokens';
import { familyStyles, dialogStyles, componentStyles, headerStyles, FamilyFlowController, renderFamilyDialog, stateChip, notice, showEntityMoreInfo, buildGlow, tileGlow, glowStyles, uiIcon, formatHassNumber, UNAVAILABLE_TEXT } from '@bitosome/ha-card-ui';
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
  NormalizedCurrentMonitorCardConfig,
} from './types';
import './current-monitor-card-editor';

const SEGMENTS = [
  { index: 3, className: 'red', label: 'red' },
  { index: 2, className: 'orange', label: 'orange' },
  { index: 1, className: 'yellow', label: 'yellow' },
  { index: 0, className: 'green', label: 'green' },
] as const;

/** A bare number does not say what it counts. Dense tiles leave the "CT" out. */
function transformerLabel(transformer: string): TemplateResult | string {
  return /^\d/.test(transformer) ? html`<span class="ct-prefix">CT\u00a0</span>${transformer}` : transformer;
}

/** The note on its tile: its lines as one list, unless they have punctuation of their own. */
function notePreview(note: string): string {
  return note.split('\n').map((line) => line.trim().replace(/^[-*•]\s+/, '')).filter(Boolean).join('\n')
    .replace(/([^,;:.!?])\n/g, '$1, ')
    .replace(/\n/g, ' ');
}

/** A breaker that only has a number needs a word before it as a title. */
function circuitTitle(name: string): string {
  return name && !/\p{L}/u.test(name) ? `Circuit ${name}` : name || 'Circuit note';
}

/** IEC conductor colour hook shared by tile badges and the note dialog chip. */
function phaseModifier(phase: string): string {
  return /^l[123]$/i.test(phase) ? `phase-${phase.toLowerCase()}` : '';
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
    const tiles = this._config.tiles.filter((tile) => tile.active !== false);
    const columns = Math.min(this._config.columns, Math.max(1, tiles.length));
    let height = 24 + (this._config.name.trim() ? 32 : 0);
    for (let row = 0; row < Math.max(1, tiles.length); row += columns) {
      // A row is as high as its highest tile, and a note adds its lines.
      height += tiles.slice(row, row + columns).some((tile) => tile.note?.trim()) ? 136 : 92;
    }
    // Home Assistant counts in units of 50px.
    return Math.max(1, Math.round(height / 50));
  }

  protected render(): TemplateResult {
    if (!this._config) return html``;
    const config = this._config;
    const title = config.name.trim();
    const activeTiles = config.tiles
      .map((tile, index) => ({ tile, index }))
      .filter(({ tile }) => tile.active !== false);
    const renderedColumns = Math.min(config.columns, Math.max(1, activeTiles.length));
    const densityClass = renderedColumns >= 9 ? 'dense' : renderedColumns >= 6 ? 'compact' : '';

    return html`
      <ha-card class="monitor-card">
        <div class="content">
          ${title ? html`<h2 class="family-title">${title}</h2>` : nothing}
          ${this._configurationError
            ? notice({ tone: 'error', message: this._configurationError, className: 'configuration-error' })
            : activeTiles.length === 0
              ? notice({ tone: 'accent', message: 'Add at least one current sensor in the card editor.', className: 'empty-state' })
              : html`
                <div
                  class="tiles ${densityClass}"
                  style=${`--cmc-columns:${renderedColumns}`}
                  role="list"
                  aria-label=${title || 'Current readings'}
                >
                  ${this._renderTiles(activeTiles, renderedColumns, config)}
                </div>
              `}
        </div>
        ${this._renderDialog()}
      </ha-card>
    `;
  }

  /**
   * A row has one line for badges and one for names when any of its tiles needs it, to stay level.
   * More than five columns can wrap on a phone, so there the whole grid counts as one row.
   */
  private _renderTiles(
    tiles: Array<{ tile: CurrentMonitorTileConfig; index: number }>,
    columns: number,
    config: NormalizedCurrentMonitorCardConfig,
    inModal = false,
  ) {
    return repeat(
      tiles,
      ({ tile, index }) => `${tile.entity || 'empty'}-${index}`,
      ({ tile, index }, position) => {
        const start = position - (position % columns);
        const row = (columns > 5 ? tiles : tiles.slice(start, start + columns)).map((item) => item.tile);
        return this._renderTile(tile, index, config, inModal, {
          badges: row.some((item) => item.phase?.trim() || item.current_transformer?.trim()),
          names: row.some((item) => item.name?.trim()),
        });
      },
    );
  }

  private _renderTile(
    tile: CurrentMonitorTileConfig,
    index: number,
    config: NormalizedCurrentMonitorCardConfig,
    inModal: boolean,
    row: { badges: boolean; names: boolean },
  ): TemplateResult {
    const entityId = tile.entity?.trim() || '';
    const entity = entityId ? this.hass?.states?.[entityId] : undefined;
    const friendlyName = textAttribute(entity, 'friendly_name');
    const name = tile.name?.trim() || friendlyName || fallbackEntityName(entityId) || `Tile ${index + 1}`;
    const displayName = tile.name?.trim() || '';
    const phase = tile.phase?.trim() || '';
    const phaseClass = phaseModifier(phase);
    const isAggregator = tile.aggregator === true && !inModal && phase !== '';
    const currentTransformer = tile.current_transformer?.trim() || '';
    const note = tile.note?.trim() || '';
    const entityUnit = textAttribute(entity, 'unit_of_measurement');
    const sourceUnit = entityUnit || config.unit.trim() || 'A';
    const unit = tile.unit?.trim() || entityUnit || config.unit.trim() || 'A';
    const reading = meterReading(entity?.state, config.limits, sourceUnit);
    const displayValue = reading.value === undefined
      ? undefined
      : convertCurrentUnit(reading.value, sourceUnit, unit);
    // Unavailable readings say so in words and drop the unit; never `— A`.
    const available = reading.available && displayValue !== undefined;
    const display = available
      ? formatHassNumber(this.hass, displayValue, { digits: config.decimal_places })
      : UNAVAILABLE_TEXT;
    const ariaValue = available
      ? `${display} ${unit}${reading.alert ? ', alert' : ''}`
      : UNAVAILABLE_TEXT;
    const ariaMeta = [phase, currentTransformer, note].filter(Boolean).join(' · ');
    const ariaLabel = ariaMeta ? `${name} (${ariaMeta}): ${ariaValue}` : `${name}: ${ariaValue}`;

    return html`
      <div class="tile-wrap" role="listitem">
        ${tileGlow(buildGlow({ weak: 'color-mix(in srgb,var(--family-error) 16%,transparent)', strong: 'color-mix(in srgb,var(--family-error) 30%,transparent)' }, 'static', reading.alert))}
        <div class="face ${reading.alert ? 'on' : ''}">
          <button
            class="tile ${reading.alert ? 'alert' : ''} ${reading.available ? '' : 'unavailable'} ${isAggregator ? 'is-aggregator' : ''}"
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
            ${row.badges
              ? html`<span class="tile-head" aria-hidden="true">
                  ${phase ? html`<span class="meta-phase ${phaseClass}">${phase}</span>` : nothing}
                  ${currentTransformer ? html`<span class="meta-ct">${transformerLabel(currentTransformer)}</span>` : nothing}
                  ${isAggregator ? html`<span class="agg-indicator">${uiIcon("details")}</span>` : nothing}
                </span>`
              : nothing}
            <span class="tile-main" aria-hidden="true">
              <span class="meter" aria-hidden="true">
                ${SEGMENTS.map((segment) => html`
                  <span
                    class="segment ${segment.className} ${segment.index < reading.level ? 'active' : ''} ${reading.alert && segment.index === 3 ? 'segment-alert' : ''}"
                    title=${segment.label}
                  ></span>
                `)}
              </span>
              <span class="tile-text">
                ${row.names ? html`<span class="meta-name">${displayName || '\u00a0'}</span>` : nothing}
                <span class="reading-anchor" style=${`--length:${display.length};--unit-length:${unit.length}`}>
                  <span class="reading ${available ? '' : 'family-unavailable'}">${display}</span>
                  ${available ? html`<span class="unit">${unit}</span>` : nothing}
                </span>
              </span>
            </span>
          </button>
          ${note ? html`<button class="note-trigger" type="button" aria-label=${`Show note for ${displayName || name}`}
            aria-haspopup="dialog" @click=${(event: MouseEvent) => this._openNote(displayName || name, phase, currentTransformer, note, event.currentTarget as HTMLElement)}><span>${notePreview(note)}</span></button>` : nothing}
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
      return renderFamilyDialog(this._flow, {
        title: circuitTitle(modal.title), className: 'note-panel',
        content: html`<div class="family-surface family-group note">
          ${modal.phase || modal.ct
            ? html`<div class="note-badges">${modal.phase ? stateChip({label: modal.phase, ariaLabel: `Phase ${modal.phase}`, className: phaseModifier(modal.phase)}) : nothing}${modal.ct ? stateChip({label: /^ct/i.test(modal.ct) ? modal.ct : `CT ${modal.ct}`}) : nothing}</div>`
            : nothing}
          <div class="note-body">${modal.note}</div>
        </div>`,
      });
    }
    const phase = this._aggregatorPhase;
    if (!phase || !this._config) return nothing;
    const config = this._config;
    const phaseTiles = config.tiles.map((tile, index) => ({tile,index})).filter(({tile}) => (tile.phase?.trim() || '').toLowerCase() === phase.toLowerCase() && tile.aggregator !== true);
    const columns = Math.min(config.columns, Math.max(1, phaseTiles.length));
    return renderFamilyDialog(this._flow, {
      title: `Phase ${phase} · ${phaseTiles.length} ${phaseTiles.length === 1 ? 'circuit' : 'circuits'}`,
      className: 'agg-panel', wide: true,
      content: html`<div class="tiles" style=${`--cmc-columns:${columns}`} role="list">${this._renderTiles(phaseTiles, columns, config, true)}</div>`,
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

  static styles = [designTokens, familyStyles, dialogStyles, componentStyles, headerStyles, glowStyles, currentMonitorStyles];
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
