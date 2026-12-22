# EDITION CONTEXT: KILL TEAM 2018 (KT18) ONLY
- Ruleset: Kill Team 2018 (Core / Elites / Commanders / Arena). Do NOT apply KT21 or KT24 mechanics.
- Roster Rules: Point-buy (100pt Core, 125pt Elites, 200pt Commanders presets), Command Roster up to 20 models, mandatory Leader + up to 3 other specialists, each specialism once (Levels 1–4 in campaigns).
- Statline: M (inches), WS, BS, S, T, W, A, Ld, Sv (+ optional `inv`).
- Core Mechanics: Phase-based battle rounds (Initiative, Movement, Psychic, Shooting, Fight, Morale), 1 CP per round, flesh wounds, injury rolls (highest of D per damage; +1 per flesh wound; -1 if a shooting target was obscured; 4+ out of action), hit mods (long range, obscured, flesh wounds, broken), broken test (2D6 vs highest Ld), nerve tests, shaken.
- Files: `combat.ts` (maths), `index.ts` (adapter, validation, match flow), `rules.ts` + `rules/` (the Rules page: original summaries, format in `SCHEMA.md`).
- Data: `scripts/import/battlescribe18.ts` reads BSData KT2018 catalogues. Keep point costs and wargear costs; never break saved KT18 rosters.
