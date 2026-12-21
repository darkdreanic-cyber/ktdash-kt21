Add a rules feature for one edition only.

Arguments: `$ARGUMENTS` — first word is the edition (`kt18`, `kt21`, `kt24`), the rest describes the feature.

1. Read `CLAUDE.md`, `SCHEMA.md` and `src/rulesets/<edition>/CLAUDE.md` only (not the other editions).
2. Put pure logic in `src/rulesets/<edition>/`; touch `src/core` only if the change is genuinely edition-agnostic.
3. If a stored shape changes, bump the schema version and add a migration step in `src/core/migrations.ts`.
4. Add or extend `tests/<edition>.test.ts` using `src/data/samples.ts` or `tests/fixtures` (no real catalogs).
5. Run `npm test` and `npm run typecheck`, then summarise the diff in ≤5 bullets.
