# currnet-monitor-card

Current Monitor card for per-phase and per-circuit currents. **The `currnet` typo in the directory and remote is real.** The package, file and HACS name are spelled `current-monitor-card`.

**Do not change the meter** (owner, 2027-01-01). The column of four lamps (red, orange, yellow, green from the top) and its levels copy the owner's physical monitor ([esphome-current-monitor](../esphome-current-monitor)). Its CSS, markup, place in the middle of the left edge and `meterReading` stay as they are in any redesign; `test/meter.css` and the smoke test hold them. What stands around it may follow the family's look.

**Every tile is a perfect square with the number in its exact middle** (owner, 2027-01-01). The unit is not counted when the number is centred. The note stands inside the square. Neither the name, the note nor the badges may move the number or the meter; `test/centre.css` and the smoke test hold this.

<!-- workspace-pointer -->
## Shared workspace rules

Part of the bitosome Home Assistant workspace. Shared rules, access (SSH, ha-mcp) and processes
are in `../AGENTS.md` (the workspace entry point) and `../home-assistant-knowledge/`; they take
precedence over this file. Build, test, release and known gotchas for this repo:
[repo catalog](../home-assistant-knowledge/docs/repo-catalog.md#currnet-monitor-card).

- Edit and release from this checkout; never patch production directly.
- Push, tag/release, HACS install, production changes, reloads and restarts need the owner's explicit approval.
- Shared UI comes from `@bitosome/ha-card-ui` (exact release tarball pin). Build anything two or more cards use there first; follow `../home-assistant-knowledge/docs/card-style-guide.md`.
- After a release or install, update `docs/current-state.md` and `docs/changelog.md` in the knowledge repo.
