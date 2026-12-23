Audit for cross-edition bleed and backward-compatibility risks.

Arguments: `$ARGUMENTS`. The edition, then optional file paths. Paths are relative to `kt-app/` in the KTDash repository.

Check only:

- imports from another edition's folder; edition-specific fields used in `src/core`
- changes to the shape of `Roster`, `MatchState`, `DataPack` or `ColourScheme` without a migration
- validators that would reject rosters saved by earlier versions
- changed ids: by an importer (it would orphan saved rosters and datacard edits), of paints, factions, subfactions or presets in `src/data/` (saved colour schemes use them), or of rules and sections (`#<edition>/rules/<key>` is in bookmarks)
- for `kt21` also the old pages: every `ktdash21.*` and `ktdash.*` name listed under "What is saved in the browser" in `SCHEMA.md` keeps its name and shape, and no id in `../data/kt21.js` changes

Report findings as a short list with file:line and a one-line fix each. Don't edit files.
