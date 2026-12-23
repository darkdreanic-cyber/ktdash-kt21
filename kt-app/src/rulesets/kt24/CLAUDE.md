# EDITION CONTEXT: KILL TEAM 2024 (KT24) ONLY
- Ruleset: Kill Team 2024 (3rd edition / Hivestorm onward). Do NOT reintroduce KT21 shape gauges, DF stats or 10-EP equipment.
- Roster Rules: operatives per the team's selection card; up to 4 equipment selections (faction + universal), each once.
- Statline: APL, move (inches), save, wounds; always 3 defence dice.
- Core Mechanics: 4 TPs (Strategy, Firefight); start 2 CP, TP1 +1 each, later initiative +1 / other +2; strategy & firefight ploys; counteract; obscured = discard one success + crits become normals; injured = -2" move, HIT +1.
- Scoring: Crit Op (≤6), Tac Op (≤6), Kill Op via kill-grade table (≤5 +1 if higher grade at end), Primary Op bonus = ceil(half of that op).
- Files: `weapons.ts` (WR → dice engine), `game.ts` (kill grade, CP, primary), `composition.ts` (how many operatives and which weapons a team's composition text allows), `shown.ts` (datacards with what the settings add: injured, close quarters), `starters.ts` (ready-made teams for "Fill my team", checked by `tests/starters.test.ts`), `index.ts` (adapter, settings), `rules.ts` + `rules/` (the Rules page, format in `SCHEMA.md`).
- Data: `scripts/import/ktdash24.ts` makes `../data/kt24-ktdash.json`, the pack the site uses, from clones of vjosset's two repositories: `npm run import -- --ktdash24 <dir> --out ../data`. Keep his visible credit and link. `tools/kt24_ocr.py` + `scripts/import/kt24ocr.ts` are a fallback from your own deck PDFs, flagged `needsReview`. Keep balance updates in data packs, not code.
