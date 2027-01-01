/** Current and phase presentation. Threshold interpretation lives in config.ts. */
import { css } from 'lit';

export const currentMonitorStyles = css`
    :host {
      color: var(--primary-text-color);
      font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, inherit));
      --cmc-inactive-segment: var(--disabled-text-color, var(--secondary-text-color));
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
    }

    /* Typography comes from the shared .family-title; only the glow layer is local. */
    h2.family-title {
      position: relative;
      z-index: 1;
      color: var(--primary-text-color);
    }

    .tiles {
      --cmc-gap: var(--tile-gap);
      display: grid;
      /* Honour the configured column count while each tile stays a 44px touch
       * target; narrower cards wrap to as many columns as fit. */
      grid-template-columns: repeat(
        auto-fill,
        minmax(max(44px, calc((100% - (var(--cmc-columns) - 1) * var(--cmc-gap)) / var(--cmc-columns) - 0.1px)), 1fr)
      );
      gap: var(--cmc-gap);
      width: 100%;
    }

    .tiles.compact {
      --cmc-gap: 6px;
    }

    .tiles.dense {
      --cmc-gap: var(--small-gap);
    }

    .tile-wrap {
      position: relative;
      min-width: 0;
    }

    /* One face for the reading and its note, which are two buttons. */
    .face {
      position: relative;
      z-index: 1;
      display: grid;
      grid-template-rows: auto 1fr;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      min-width: 0;
      border-radius: var(--tile-border-radius);
      background: var(--tile-face);
      overflow: hidden;
      container-type: inline-size;
      transition: background-color 0.16s ease;
    }
    /* The red glow under the tile, the brighter face and the red reading carry the alert. */
    .face.on {
      --cmc-muted: var(--family-muted-active);
      background: var(--tile-face-active);
      outline: 1px solid transparent;
      outline-offset: -1px;
    }

    .tile,
    .note-trigger {
      width: 100%;
      min-width: 0;
      margin: 0;
      border: 0;
      border-radius: inherit;
      appearance: none;
      background: transparent;
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    /* The face clips what is outside it, so both rings are inside, clear of the lamps. Two classes
     * and the child selector: a dialog has a rule of its own for its buttons. */
    .face > .tile:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    .face > .note-trigger:focus-visible { outline: none; }
    .note-trigger:focus-visible::after {
      content: '';
      position: absolute;
      inset: 8px 0 0;
      border-radius: inherit;
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }

    .tile {
      display: grid;
      align-content: start;
      gap: 6px;
      min-height: 44px;
      padding: var(--tile-padding) var(--tile-padding) 10px;
      color: var(--primary-text-color);
      container-type: inline-size;
    }
    .tile:last-child { grid-row: 1 / -1; }
    .tile.unavailable { cursor: default; }

    .tile-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-width: 0;
      min-height: 18px;
    }

    .meta-phase {
      flex: none;
      max-width: 100%;
      overflow: hidden;
      box-sizing: border-box;
      padding: 0 6px;
      border: 1px solid transparent;
      border-radius: 999px;
      background: color-mix(in srgb, var(--primary-text-color) 12%, transparent);
      font-size: 11px;
      font-weight: 600;
      line-height: calc(16 / 11);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .meta-ct {
      flex: 0 1 auto;
      min-width: 0;
      margin-inline-start: auto;
      overflow: hidden;
      color: var(--cmc-muted, var(--secondary-text-color));
      font-size: 12px;
      line-height: 18px;
      font-variant-numeric: tabular-nums;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .agg-indicator {
      display: flex;
      flex: none;
      margin-inline-start: auto;
      color: var(--cmc-muted, var(--secondary-text-color));
      line-height: 1;
    }
    .meta-ct + .agg-indicator { margin-inline-start: 0; }
    .agg-indicator ha-icon { display: block; width: 16px; height: 16px; --mdc-icon-size: 16px; }

    /* IEC conductor colours: a domain choice shared by tile badges and note chips. */
    .meta-phase.phase-l1,
    .family-chip.phase-l1 {
      border-color: #5d4037;
      background: #795548;
      color: #fff;
    }

    .meta-phase.phase-l2,
    .family-chip.phase-l2 {
      border-color: #000;
      background: #212121;
      color: #fff;
    }

    .meta-phase.phase-l3,
    .family-chip.phase-l3 {
      border-color: #757575;
      background: #9e9e9e;
      color: #212121;
    }

    .family-chip.phase-l1,
    .family-chip.phase-l2,
    .family-chip.phase-l3 {
      border-width: 1px;
      border-style: solid;
    }

    /* As wide as the tile, so the meter keeps its place at the edge. */
    .tile-main {
      position: relative;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: center;
      margin-inline: calc(-1 * var(--tile-padding));
      min-height: clamp(28px, 40cqw, 56px);
    }

    /* The text is centred on the tile, above its note. A long one also takes the space that is free
     * on the side without the meter. */
    .tile-text {
      --beside-meter: calc(clamp(5px, 7cqw, 11px) + 4px);
      --text-width: calc(100% + var(--beside-meter));
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-items: safe center;
      gap: 1px;
      min-width: 0;
      padding-inline: calc(var(--tile-padding) + var(--beside-meter));
      text-align: center;
    }

    /* One line, so the meters and readings of a row stay level. */
    .meta-name {
      width: max-content;
      max-width: var(--text-width);
      overflow: hidden;
      color: var(--cmc-muted, var(--secondary-text-color));
      font-size: clamp(10px, 15cqw, 12px);
      font-weight: 400;
      line-height: 1.25;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .reading-anchor {
      --reading-size: clamp(16px, 22cqw, 32px);
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: center;
      gap: 0 3px;
      width: max-content;
      max-width: var(--text-width);
      line-height: 1.15;
    }
    /* As high as a number, so the tile stays level with its row. */
    .reading-anchor:has(.family-unavailable) { align-items: center; min-height: calc(1.15 * var(--reading-size)); }

    .reading {
      display: inline-block;
      max-width: 100%;
      overflow: hidden;
      /* A long number gets smaller, on a line of the same height, so that its unit stays beside it. */
      font-size: min(var(--reading-size), max(9px, calc((93cqw - 7px - min(36px, 9px * var(--unit-length, 1))) / (0.58 * var(--length, 1)))));
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: calc(1.15 * var(--reading-size));
      letter-spacing: -0.02em;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tile.alert .reading { color: color-mix(in srgb, var(--family-error) 40%, var(--primary-text-color)); }

    .unit {
      flex: 0 0 auto;
      max-width: 5ch;
      overflow: hidden;
      color: var(--cmc-muted, var(--secondary-text-color));
      font-size: 12px;
      font-weight: 400;
      line-height: inherit;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* The word replaces the number, so it is sized to fit the tile instead. */
    .reading.family-unavailable {
      color: var(--family-unavailable);
      font-size: clamp(8px, 12cqw, 16px);
      font-weight: 400;
      letter-spacing: 0;
    }

    /* It begins in the free space under the reading, to be 44px high without leaving a gap. */
    .note-trigger {
      position: relative;
      z-index: 1;
      display: grid;
      align-content: start;
      min-height: 44px;
      margin-top: -10px;
      padding: 12px var(--tile-padding) 10px;
      color: var(--cmc-muted, var(--secondary-text-color));
      font-family: var(--family-font);
      font-size: 12px;
      line-height: 16px;
      text-align: center;
    }
    .note-trigger span {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      overflow-wrap: anywhere;
      /* Chromium draws the end of an ellipsis just outside a centred line. */
      margin-inline: -4px;
      padding-inline: 4px;
    }

    .family-group.note { gap: 10px; }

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
    }

    /* The meter copies the owner's physical monitor: four lamps in a column, red at the top. Its
     * place at the edge, size, colours, light and levels stay as they are. */
    .meter {
      position: absolute;
      left: var(--tile-padding);
      top: 50%;
      display: grid;
      grid-template-rows: repeat(4, 1fr);
      gap: var(--small-gap);
      width: clamp(5px, 7cqw, 11px);
      height: clamp(28px, 40cqw, 56px);
      transform: translateY(-50%);
      pointer-events: none;
    }

    .segment {
      display: block;
      width: 100%;
      min-height: 0;
      border-radius: var(--small-gap);
      background: var(--cmc-inactive-segment);
      color: var(--segment-color);
      opacity: 0.18;
    }

    .segment.green { --segment-color: var(--family-success); }
    .segment.yellow { --segment-color: var(--family-caution); }
    .segment.orange { --segment-color: var(--family-warning); }
    .segment.red { --segment-color: var(--family-error); }

    .segment.active {
      background: currentColor;
      box-shadow: 0 0 0.35em currentColor, 0 0 0.7em currentColor;
      box-shadow: 0 0 0.35em currentColor, 0 0 0.7em color-mix(in srgb, currentColor 70%, transparent);
      opacity: 1;
    }

    /* The width of a face, or of a tile without its padding. */
    @container (max-width: 80px) {
      .note-trigger { padding-inline: 4px; font-size: 10px; }
    }
    @container (max-width: 71px) {
      .ct-prefix { display: none; }
    }

    @container (max-width: 64px) {
      .meter {
        left: var(--small-gap);
        width: clamp(2px, 8cqw, 5px);
        height: clamp(12px, 55cqw, 28px);
      }

      .tile-head {
        gap: 2px;
        min-height: 14px;
        margin-inline: -4px;
      }
      .meta-phase {
        padding: 0 3px;
        font-size: 9px;
        line-height: calc(12 / 9);
      }
      .meta-ct { font-size: 9px; line-height: 14px; }
      .agg-indicator ha-icon { width: 12px; height: 12px; --mdc-icon-size: 12px; }

      .tile-main { min-height: clamp(12px, 55cqw, 28px); }
      .tile-text {
        --text-width: 100%;
        padding: 0 var(--small-gap) 0 calc(2 * var(--small-gap) + clamp(2px, 8cqw, 5px));
      }
      .reading-anchor { --reading-size: clamp(9px, 24cqw, 16px); column-gap: 1px; }
      .unit { font-size: 9px; }
      .reading.family-unavailable { font-size: clamp(7px, 14cqw, 12px); }
    }

    @container (max-width: 34px) {
      .meter {
        gap: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .face,
      .glow-under.alert,
      .segment-alert {
        animation: none;
        transition: none;
      }
    }
`;
