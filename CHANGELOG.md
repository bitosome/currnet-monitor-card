# Changelog

## 0.12.0 — 2027-01-01

The four level lamps are unchanged: their colours, light, size, limits and place in the middle of the left edge copy the physical monitor. Only what stands around them is new.

- Every tile is a square, also one with a note: the note stands inside it, under the reading, instead of in a strip of its own. A phone card with three columns and a row of notes is about a sixth lower.
- The number stands exactly in the middle of its tile. Its unit follows it and does not move it. A long number gets smaller instead of running over the lamps.
- The reading is in the text colour, as on the monitor's own display; the lamps carry the level. It turns red only above the alert limit.
- The phase badge is larger and stands above the lamps. The transformer is quiet text (`CT 10`) in the other corner instead of a badge in the colour of the level, and a phase tile has its info icon there.
- The name is a small label right above the number. With three columns on a phone name, transformer, unit and note are 12px and the phase badge 11px; they were 8 to 11px. Tiles under about 100px have slightly smaller ones, and tiles under 50px with a badge leave out the name.
- The lines of a note are a list with commas on the tile. The page of a note stands in a group, and a circuit that only has a number is titled `Circuit 25`.
- The classes `level-…` of a tile are gone; its level is in `data-meter-level`.

## 0.11.0 — 2026-12-31

- The design of 0.9.0 is back: square tiles with the phase and current transformer as badges in the corners, the four level lamps in a column on the left, the name above the value, and the note in a strip of its own under the tile. The phase tile has its info icon again, and a card title is plain text without a disc.
- Also back from 0.9.0: a narrow card wraps only when a tile would get narrower than 44px (92px in 0.10.0), and a note opens under the badges of its tile.
- Still uses `@bitosome/ha-card-ui` 2.0.0. Readings, limits, colours, configuration and circuit order are unchanged.

## 0.10.0 — 2026-12-31

- Every circuit is the family's tile, about 65px high (90px with a note) instead of a square: the phase is the disc on the left in its conductor colour, and the name, the value and the level bar stand beside it. A tile without a phase has a current icon in its disc.
- The four level segments lie in one bar under the value. Limits, colours and the red glow above the alert limit are unchanged.
- The current transformer follows the name (`25 · CT 10`) instead of a badge in the corner, and the note is the last line of its tile instead of a strip under it. A tap still opens the note in full, now beside the disc of its tile and titled like it (`25 · CT 10`). A phase too long for the disc stands in the title.
- A tile without a reading has the family's red alert disc and `Unavailable`; its phase then stands before the name.
- A phase tile says how many circuits it opens, in place of the info icon in its corner.
- With three columns the tiles stand in the shared grid: one or two left over share the last row in halves. Other column counts work as before, but a narrow card now wraps before a tile gets too small to read (92px, was 44px).
- A card with a title has the shared header with a disc, red while a shown reading is above the alert limit.
- Uses `@bitosome/ha-card-ui` 2.0.0.

## 0.9.0 — 2026-12-30

- Space Hub look: flat, opaque tiles with 16px corners and 8px gaps, without borders or a tinted gradient. The level stays in the reading and the meter; an alert is the red glow, the brighter tile and the red reading.
- Coloured readings and warnings are mixed towards the text colour, so they stay readable on the brighter alert tile.
- Uses `@bitosome/ha-card-ui` 1.14.0.

## 0.8.0 — 2026-11-03

- Adopt `@bitosome/ha-card-ui` 1.4.0. Meter bands, alert glow and editor limit markers use the shared `--family-*` status colours, so they follow the Home Assistant theme; the yellow band uses the shared caution colour.
- Unavailable sensors say `Unavailable` without a unit instead of `— A`. Readings follow the Home Assistant number format (decimal comma, grouping) at the configured precision.
- Show the limit-order error and the empty-card hint as shared notices with a severity icon.
- The note dialog's phase chip keeps its IEC conductor colour again.
- Tiles stay at least 44px wide: with many columns on a narrow card, they wrap to as many columns as fit.
- Use the shared card title style and a lighter unit label.

Validation: typecheck, production build and 56 offline smoke checks. Thresholds, unit conversion, phase colours, configuration options and circuit order are unchanged.

## 0.7.1 — 2026-10-26

- Use the shared details icon for phase aggregators, explicitly bounded to 16px so it cannot grow over the reading.
- Give circuit and note launchers consistent dialog semantics and restore focus to the actual tapped control on touch browsers.
- Keep configuration in Home Assistant's native card editor and retain the shared Back/X flow for phase and note details.

Validation: typecheck, production build and 50 offline smoke checks. Mobile browser checks verify icon sizing, phase-to-note navigation and focus return. Thresholds, readings and configured circuit order are unchanged.

## 0.6.3 — 2026-10-25

- Adopt the shared Space Hub design primitives, synchronized tokens and source/hash provenance.
- Replace hand-built overlays with native modal dialogs: consistent MDI X, safe-area margins, bounded scrolling, focus restoration and Escape/backdrop handling.
- Keep only one circuit/phase dialog active, and release it before opening native Home Assistant more-info. Removing a card no longer resets Home Assistant page scrolling.
- Make circuit notes separate keyboard-accessible controls, with compact excerpts and a complete note view.
- Use calmer numeric typography and persistent alert colors/underglow instead of flashing readings. Thresholds, phase colors and unavailable values are unchanged.
- Increase editor actions to 44px and inputs to 16px; align package and source versions with the existing 0.6.x releases.

Validation: typecheck/build and smoke coverage for native focus, note/phase navigation, telemetry updates, more-info handoff, removal cleanup, threshold boundaries and editor behavior. Responsive browser checks cover 320px and 390px widths; physical-device commands are not part of this read-only card.
