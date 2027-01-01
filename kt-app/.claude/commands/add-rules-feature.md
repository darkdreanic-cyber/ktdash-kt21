Add a rules feature for one edition only.

Arguments: `$ARGUMENTS`. The first word is the edition (`kt18`, `kt21`, `kt24`), the rest describes the feature.

1. Every path below is relative to `kt-app/` in the KTDash repository. Read its `CLAUDE.md`, `SCHEMA.md` and `src/rulesets/<edition>/CLAUDE.md` only (not the other editions).
2. For `kt21`: if visitors still get the old page for this (its page is not in `OWN` in `src/rulesets/kt21/oldPages.ts`), say so before you start. A feature here will not reach them yet, and the old pages get fixes only.
3. Put pure logic in `src/rulesets/<edition>/`; touch `src/core` only if the change is genuinely edition-agnostic.
4. If a stored shape changes, bump the schema version, add a migration step in `src/core/migrations.ts` and a test that loads the old shape.
5. Add or extend `tests/<edition>.test.ts` using `src/data/samples.ts` or `tests/fixtures` (no real catalogs).
6. Run `npm run check`.
7. Commit source only, never `../app/` or `../sw.js` ("Publishing" in the repository's `CLAUDE.md`).
8. Summarise the diff in 5 bullets or fewer, and say what you did not check.
