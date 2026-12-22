# SCHEMA.md — core data model

All types live in `src/core/types.ts`. Every stored record carries `edition` and `schemaVersion`.

## Data packs (`public/data/<id>.json`, Dexie `packs`)

```ts
DataPack { id; edition: 'kt18'|'kt21'|'kt24'; schemaVersion; title; source: SourceInfo;
           factions: Faction[]; teams: AnyKillTeam[]; universalEquipment?; tacOps? }
KillTeam  { id; edition; factionId; name; keyword?; archetypes?; composition?; fireteams?;
           operatives: OperativeType[]; ploys: Ploy[]; equipment: EquipmentItem[]; rules: RuleText[];
           tacOps?; needsReview? }
OperativeType<S, P> { id; name; stats: S; keywords; weapons: Weapon<P>[]; abilities: RuleText[];
           cost? (KT18 pts); max?; isLeader?; fireteamId?; specialisms?; baseSize?; equipmentIds?; needsReview?; notes?;
           options? (KT24: Chapter Tactics, marks, upgrades; may add wounds) }
```

| Edition | Stats `S` | Weapon profile `P` |
| :-- | :-- | :-- |
| KT18 | `M WS BS S T W A Ld Sv inv?` | `range (null=melee) type S AP D abilities?` |
| KT21 | `M mShape mCount APL GA DF SV W` | `A hit D DC SR[] crit[]?` |
| KT24 | `APL move save wounds` | `atk hit dmg crit wr[]` |

`public/data/index.json` (`../data/index.json` on the published site) lists packs (`PackIndexEntry`); the app syncs them into IndexedDB on start
(re-imported when the bundled `source.importedAt` is newer; the index repeats it as `importedAt` so unchanged packs aren't
downloaded). Files are checked in `src/core/migrations.ts` before they are stored. Ids are unique within their list:
importers give repeats a `-2`, `-3` suffix (`uniqueIds`) and the first keeps its id. User datacard edits are stored separately as
`OperativeOverride` (`packId/teamId/operativeId`) so re-importing never loses them.

## Rosters (Dexie `rosters`)

```ts
Roster { id; edition; schemaVersion; name; packId; teamId; operatives: RosterOperative[];
         equipmentIds (KT24 team picks); settings { pointsLimit? (KT18) }; notes? }
RosterOperative { uid; typeId; name?; weaponIds; equipmentIds (KT21 EP / KT18 wargear / KT24 chosen options); specialism?; level? }
```

## Matches (Dexie `matches`)

```ts
MatchState { id; edition; schemaVersion; title; turn (0 = setup); phase; initiative: 0|1|null;
             sides: [MatchSide, MatchSide]; operatives: MatchOperative[]; log; finished; meta? }
MatchSide  { name; rosterId?; packId?; teamId?; teamName?; cp; vp: Record<key, number>; ployUsage; broken?; primaryOp?; startingOperatives }
MatchOperative { uid; side; typeId; name; maxWounds; wounds; incapacitated; activated;
                 order? (KT21/24); counteracted? (KT24); fleshWounds?/shaken?/readied? (KT18) }
```

## Rules engines (`src/rulesets/<edition>/`)

`RulesetAdapter` (see `src/rulesets/types.ts`): stat columns, roster `costs`/`validate`, match
`startMatch`/`nextPhase`/`applyDamage`/`statusBadges`/`totalVp`, and `rules` (original summaries, see below).
All functions are pure; `src/store/matchStore.ts` wraps them with undo/redo and persistence.

The dice engine (`src/core/dice.ts`) gives exact KT21/KT24 shooting distributions (re-rolls, Lethal,
Rending, Severe, Punishing, Accurate, Piercing/AP, MW/Devastating, cover, obscured) and a Monte Carlo
fight estimate. KT18 maths is in `src/rulesets/kt18/combat.ts`.

## Rules pages (`src/rulesets/<edition>/rules.ts`, `rules/*.ts`)

```ts
RuleBook    { sections: RuleSection[]; addOns: { id; label; badge; hint }[]; source }
RuleSection { id; title; icon; hint; kind: defs|steps|phases|actions|table|tokens; intro?; note?; addOn?; folded?; draw?; check?; grid?; items: RuleItem[] }
RuleItem    { key; name; text?: string[]; cost?; img?: string[]; grid?; addOn?; extra?: { addOn; text }; noDraw? }
RuleCheck   { start; tally?; nodes: Record<id, question { short; q; help?; answers: { label; next; add? }[] } | result { result: yes|no; title; text }> }
```

- `key` and section `id` share one namespace per edition; links and addresses (`#kt24/rules/<key>`) use them, so renaming one breaks bookmarks.
- Explain each rule once and link to it elsewhere. Keep entries short: sections run in columns, so one long entry or table leaves a gap beside it.
- `folded` sections start closed: long ones to look things up in (killzones, tac ops, campaigns).
- Markup in the text (`src/core/markup.ts`): `**bold**`, `[words|key]`, `[key]`, `[words|page:dice]`.
- `addOn` marks what belongs to an expansion: the page has a checkbox for each. `extra` is what an expansion changes about a core rule.
- `tests/rules.test.ts` checks keys, links, tables, pictures and icons, and that no edition uses another's terms.
