Audit for cross-edition bleed and backward-compatibility risks.

Arguments: `$ARGUMENTS` — edition followed by optional file paths.

Check only: imports from another edition's folder; edition-specific fields used in `src/core`; changes to
`Roster`/`MatchState`/`DataPack` shapes without a migration; validators that would reject rosters saved
by earlier versions; importer changes that alter ids (which would orphan saved rosters and overrides).
Report findings as a short list with file:line and a one-line fix each. Don't edit files.
