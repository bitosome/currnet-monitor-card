/** Current and phase presentation. Threshold interpretation lives in config.ts. */
import { css } from 'lit';

export const currentMonitorStyles = css`
    :host {
      color: var(--primary-text-color);
      font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, inherit));
    }

    * {
      box-sizing: border-box;
    }

    ha-card.monitor-card {
      /* Keep decorative light inside this card's rounded outer boundary.
       * Padded focus rings fit inside; native top-layer dialogs remain outside. */
      overflow: clip;
      border-radius: var(--ha-card-border-radius, 24px);
      background: var(--ha-card-background, var(--card-background-color));
      box-shadow: var(--ha-card-box-shadow, none);
    }

    .content {
      display: grid;
      gap: var(--tile-gap);
      padding: var(--tile-padding-large);
      /* One card-wide scope: glows remain below every reading and heading. */
      isolation: isolate;
      container: monitor / inline-size;
    }

    .family-header {
      position: relative;
      z-index: 1;
      /* A reading above the alert limit lights the disc in the colour of its glow. */
      --family-brand-fill: var(--family-error);
    }

    /* Three to a row stand in the shared .family-tile-grid. For another count each tile keeps the
     * width its reading needs, and a narrower card wraps to as many columns as fit. */
    .tiles.columns {
      display: grid;
      grid-template-columns: repeat(
        auto-fill,
        minmax(max(92px, calc((100% - (var(--cmc-columns) - 1) * var(--tile-gap)) / var(--cmc-columns) - 0.1px)), 1fr)
      );
      gap: var(--tile-gap);
    }
    .tiles { width: 100%; }

    @container monitor (max-width: 269px) {
      .tiles.family-tile-grid > * { grid-column: span 3; }
    }

    /* One face for the reading and its note, each a button of its own. */
    .face {
      container: monitor-tile / inline-size;
      display: grid;
    }
    /* Room for two buttons, the reading above and the note below it. */
    .face:has(.note-trigger) { grid-template-rows: auto 1fr; min-height: 88px; }
    .tile { grid-row: 1 / -1; }
    /* No readings at the end of the tile: the bar reaches as far as the disc's inset. */
    .tile .family-device-layout { grid-template-columns: auto minmax(0, 1fr); }

    .tile,
    .note-trigger {
      display: block;
      width: 100%;
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: inherit;
      appearance: none;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }

    .tile { --cmc-level-color: var(--primary-text-color); }
    .tile.level-green { --cmc-level-color: var(--family-success); }
    .tile.level-yellow { --cmc-level-color: var(--family-caution); }
    .tile.level-orange { --cmc-level-color: var(--family-warning); }
    .tile.level-red { --cmc-level-color: var(--family-error); }
    .tile.unavailable { cursor: default; }

    .tile:focus-visible,
    .note-trigger:focus-visible {
      outline: 3px solid var(--primary-color);
      outline-offset: -3px;
    }

    .family-device-disc.phase {
      font-size: 13px;
      font-weight: 700;
      line-height: 1;
    }

    .tile.alert .family-device-disc:not(.phase) {
      background: var(--family-error);
      color: var(--icon-on-fill);
    }

    .tile .family-device-value { color: color-mix(in srgb, var(--cmc-level-color) 40%, var(--primary-text-color)); }

    /* The four lamps of the physical meter. */
    .meter {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--small-gap);
      align-self: stretch;
      height: 6px;
      margin-block: 3px 2px;
      border-radius: 999px;
      overflow: hidden;
    }

    .segment { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); }
    .segment.active { background: var(--segment-color); }
    .segment.green { --segment-color: var(--family-success); }
    .segment.yellow { --segment-color: var(--family-caution); }
    .segment.orange { --segment-color: var(--family-warning); }
    .segment.red { --segment-color: var(--family-error); }

    /* The note is the last line of its tile, under a button of its own that is 44px high. */
    .note-line > span,
    .note-trigger span {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .note-trigger {
      position: absolute;
      inset: auto 0 0;
      z-index: 1;
      height: 44px;
    }
    .note-trigger span { visibility: hidden; }

    @container monitor-tile (max-width: 135px) {
      .family-device-disc.phase { font-size: 12px; }
      .meter { margin-inline: 4px; }
      /* Beside the disc is no room for a note: it has the whole width under the reading, and the
       * button reaches 16px up over the meter. */
      .note-line { display: none; }
      .note-trigger {
        position: relative;
        inset: auto;
        display: grid;
        align-items: start;
        height: auto;
        min-height: 44px;
        margin-top: -16px;
        padding: 18px 6px 8px;
        color: var(--secondary-text-color);
        font-family: var(--family-font);
        font-size: 12px;
        line-height: 16px;
        text-align: center;
      }
      .note-trigger span { visibility: visible; }
      .face.on .note-trigger { color: var(--family-muted-active); }
      /* Readings of a row stay level when one note is longer than the next. */
      .tile:has(+ .note-trigger) { grid-row: 1; min-height: 60px; }
    }

    @container monitor-tile (max-width: 95px) {
      .family-device-tile { --family-device-value-size: 16px; }
    }

    /* IEC conductor colours: a domain choice shared by the tile discs and the note's chip. */
    .phase-l1 {
      --cmc-phase: #795548;
      --cmc-phase-edge: #5d4037;
      --cmc-phase-text: #fff;
    }
    .phase-l2 {
      --cmc-phase: #212121;
      --cmc-phase-edge: #000;
      --cmc-phase-text: #fff;
    }
    .phase-l3 {
      --cmc-phase: #9e9e9e;
      --cmc-phase-edge: #757575;
      --cmc-phase-text: #212121;
    }
    .family-device-disc:is(.phase-l1, .phase-l2, .phase-l3),
    .family-chip:is(.phase-l1, .phase-l2, .phase-l3) {
      box-sizing: border-box;
      border: 1px solid var(--cmc-phase-edge);
      background: var(--cmc-phase);
      color: var(--cmc-phase-text);
    }

    .note-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .note-body {
      color: var(--primary-text-color);
      font-size: 14px;
      line-height: 1.5;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .agg-panel { --family-dialog-width: 720px; }

    .agg-panel .family-dialog-body {
      /* The modal owns its own scope; individual rows must not isolate glows. */
      isolation: isolate;
      container: monitor / inline-size;
    }
`;
