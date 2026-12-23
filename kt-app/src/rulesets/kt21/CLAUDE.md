# EDITION CONTEXT: KILL TEAM 2021 (KT21) ONLY
- Ruleset: Kill Team 2021 (Compendium / Bespoke / Into the Dark). Do NOT apply KT18 points or KT24 Crit/Kill Ops.
- Roster Rules: fire team / kill team selection (no points), 10 EP equipment, one LEADER (+2 CP in matched play).
- Statline: M stored as inches + `mShape`/`mCount` (▲ 1", ● 2", ■ 3", ⬟ 6"), APL, GA, DF, SV, W.
- Core Mechanics: 4 Turning Points (Initiative, Strategy, Firefight), +1 CP per TP, Engage/Conceal, strategic & tactical ploys, injured below half wounds (-● M, BS/WS +1), scoring primary 12 + 3 Tac Ops × 2 + painted 2.
- Files: `gauges.ts` (shapes), `weapons.ts` (SR → dice engine), `index.ts` (adapter), `rules.ts` (joins the Rules page from `rules/*.ts`).
- Rules text: `../js/rules.js`, the old Rules page, is the source until that page is retired. `node scripts/import/kt21-rules.ts` writes `rules/*.ts` from it: don't edit those. Make a correction in `js/rules.js`, run the script again, and `tests/kt21-rules.test.ts` confirms that the two say the same. By hand, and compared by the same test: `rules/line-of-sight-check.ts` and the source paragraph in `rules.ts` (from `../rules.html`). The section hints are in the script.
- Data: `scripts/import/ktdash21.ts` reads KTDash `kt21.js`. Preserve shape-gauge parsing, DF fields and EP validation.
