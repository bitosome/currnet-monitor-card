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

    /* A square with the reading and its note, which are two buttons. */
    .face {
      position: relative;
      z-index: 1;
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      aspect-ratio: 1;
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
      position: absolute;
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
      inset: calc(var(--note-start) - 2px) 0 0;
      border-radius: inherit;
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }

    .tile {
      inset: 0;
      display: grid;
      align-content: start;
      height: 100%;
      padding: clamp(3px, calc(10cqw - 3px), var(--tile-padding)) var(--tile-padding) 0;
      color: var(--primary-text-color);
      container-type: inline-size;
    }
    .tile.unavailable { cursor: default; }

    .tile-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-width: 0;
      min-height: 18px;
      /* A phone that enlarges texts must not push the badges into the name. */
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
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

    /* The whole tile: the meter stands in the middle of its left edge, and the number in the middle
     * of the tile. Neither the unit, the name nor the note moves them. */
    .tile-main {
      position: absolute;
      inset: 0;
    }

    .tile-text {
      --beside-meter: calc(var(--tile-padding) + clamp(5px, 7cqw, 11px) + 4px);
      display: grid;
      grid-template: minmax(0, 1fr) auto minmax(0, 1fr) / minmax(0, 1fr);
      height: 100%;
      text-align: center;
    }

    /* A long name also takes the space that is free on the side without the meter. */
    .meta-name {
      grid-row: 1;
      align-self: end;
      justify-self: safe center;
      max-width: calc(100% - var(--beside-meter) - var(--small-gap));
      margin: 0 var(--beside-meter) -2px;
      overflow: hidden;
      color: var(--cmc-muted, var(--secondary-text-color));
      font-size: clamp(8px, 15cqw, 12px);
      font-weight: 400;
      line-height: 1.15;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Two equal sides, so the number is centred without its unit. */
    .reading-anchor {
      --reading-size: clamp(16px, 22cqw, 32px);
      --unit-space: calc(6px + min(36px, 10px * var(--unit-length, 1)));
      grid-row: 2;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: baseline;
      line-height: 1.15;
    }

    .reading {
      grid-column: 2;
      /* A long number gets smaller, on a line of the same height, to fit between the meter and its unit. */
      font-size: min(var(--reading-size), max(7px, calc((100cqw + 2 * var(--tile-padding) - 2 * max(var(--beside-meter), var(--unit-space))) / (0.62 * var(--length, 1)))));
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: calc(1.15 * var(--reading-size));
      letter-spacing: -0.02em;
      white-space: nowrap;
    }
    .tile.alert .reading { color: color-mix(in srgb, var(--family-error) 40%, var(--primary-text-color)); }

    .unit {
      grid-column: 3;
      justify-self: start;
      max-width: 5ch;
      margin-inline-start: 3px;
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

    /* The button begins right under the number, and its text under the meter. */
    .note-trigger {
      --note-start: max(2px, calc(clamp(15.5px, calc(20cqw - 1.5px), 29.5px) - 8cqw));
      inset: 58% 0 0;
      z-index: 1;
      display: grid;
      align-content: start;
      padding: var(--note-start) 6px 0;
      color: var(--cmc-muted, var(--secondary-text-color));
      font-family: var(--family-font);
      font-size: clamp(9px, 11cqw, 12px);
      line-height: 1.15;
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

    /* The width of a face: a small one has room for one line of its note. */
    @container (max-width: 80px) {
      .note-trigger {
        --note-start: calc(min(14px, 27.5cqw - 4px) - 8cqw + 1px);
        padding-inline: var(--small-gap);
      }
      .note-trigger span { -webkit-line-clamp: 1; }
    }

    /* The width of a tile without its padding. */
    @container (max-width: 80px) {
      .tile-head { min-height: 15px; }
      .meta-phase { padding: 0 5px; font-size: 10px; line-height: calc(13 / 10); }
      .meta-ct { font-size: 11px; line-height: 15px; }
      .agg-indicator ha-icon { width: 14px; height: 14px; --mdc-icon-size: 14px; }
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

      .tile-text { --beside-meter: calc(var(--small-gap) + clamp(2px, 8cqw, 5px) + 2px); }
      .reading-anchor {
        --reading-size: clamp(9px, 24cqw, 16px);
        --unit-space: calc(2px + min(24px, 7.5px * var(--unit-length, 1)));
      }
      .unit { margin-inline-start: 1px; font-size: 9px; }
      .reading.family-unavailable { font-size: clamp(7px, 14cqw, 12px); }
    }

    @container (max-width: 47px) {
      .tile-head { min-height: 10px; }
      .meta-phase { padding: 0 2px; font-size: 7px; line-height: calc(8 / 7); }
      .meta-ct { font-size: 8px; line-height: 10px; }
      .agg-indicator ha-icon { width: 10px; height: 10px; --mdc-icon-size: 10px; }
    }

    @container (max-width: 34px) {
      .meter {
        gap: 0;
      }

      /* No room between the badges and the number; the label and the tooltip still have the name. */
      .tile-head ~ .tile-main .meta-name { display: none; }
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
