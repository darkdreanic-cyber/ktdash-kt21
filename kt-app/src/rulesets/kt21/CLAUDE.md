# EDITION CONTEXT: KILL TEAM 2021 (KT21) ONLY
- Ruleset: Kill Team 2021 (Compendium / Bespoke / Into the Dark). Do NOT apply KT18 points or KT24 Crit/Kill Ops.
- Roster Rules: fire team / kill team selection (no points), 10 EP equipment, one LEADER (+2 CP in matched play).
- Statline: M stored as inches + `mShape`/`mCount` (▲ 1", ● 2", ■ 3", ⬟ 6"), APL, GA, DF, SV, W.
- Core Mechanics: 4 Turning Points (Initiative, Strategy, Firefight), +1 CP per TP, Engage/Conceal, strategic & tactical ploys, injured below half wounds (-● M, BS/WS +1), scoring primary 12 + 3 Tac Ops × 2 + painted 2.
- Files: `gauges.ts` (shapes), `weapons.ts` (SR → dice engine), `index.ts` (adapter), `rules.ts`.
- Data: `scripts/import/ktdash21.ts` reads KTDash `kt21.js`. Preserve shape-gauge parsing, DF fields and EP validation.
