# EDITION CONTEXT: KILL TEAM 2024 (KT24) ONLY
- Ruleset: Kill Team 2024 (3rd edition / Hivestorm onward). Do NOT reintroduce KT21 shape gauges, DF stats or 10-EP equipment.
- Roster Rules: operatives per the team's selection card; up to 4 equipment selections (faction + universal), each once.
- Statline: APL, move (inches), save, wounds; always 3 defence dice.
- Core Mechanics: 4 TPs (Strategy, Firefight); start 2 CP, TP1 +1 each, later initiative +1 / other +2; strategy & firefight ploys; counteract; obscured = discard one success + crits become normals; injured = -2" move, HIT +1.
- Scoring: Crit Op (≤6), Tac Op (≤6), Kill Op via kill-grade table (≤5 +1 if higher grade at end), Primary Op bonus = ceil(half of that op).
- Files: `weapons.ts` (WR → dice engine), `game.ts` (kill grade, CP, primary), `index.ts` (adapter), `rules.ts` + `rules/` (the Rules page, format in `SCHEMA.md`).
- Data: `tools/kt24_ocr.py` + `scripts/import/kt24ocr.ts` (OCR drafts, flagged `needsReview`). Keep balance updates in data packs, not code.
