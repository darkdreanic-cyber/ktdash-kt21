# SCHEMA.md — core data model

All types live in `src/core/types.ts` (colour schemes: `src/core/paint.ts`). Every stored record carries `schemaVersion`, and all but colour schemes `edition`.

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

## Colour schemes (Dexie `schemes`, since database version 2; version 3 dropped `system`)

They belong to no edition, and 40k armies and kill teams share one list of factions. Types and helpers: `src/core/paint.ts`.

```ts
ColourScheme { id; schemaVersion (2); name; factionId?; subfactionId? ('custom' + customName? for your own);
               zones: SchemeZone[]; presetId?; source?: { kind: SourceKind ('white-dwarf', 'book', 'elminiaturista', ...); title }; createdAt; updatedAt }
SchemeZone   { id; name; steps: PaintStep[] (in painting order); notes }
PaintStep    { id; paintId; mix?: string[] (paints mixed into it); techniques: Technique[]; note }
Paint        { id: '<range>:<name>'; name; brand; range; type; hex; tones?: [light, dark] (shades and one-coat paints, drawn as a gradient); metallic?; retired? }
Preset       { id; name; for: string[] ('space-marines.ultramarines', 'necrons'); source; zones (without ids) }
```

| What | File | To add one |
| :-- | :-- | :-- |
| Paints | `src/data/paints/<range>.ts` | One line per paint, `#2d437c Macragge Blue`, or with a light and a dark tone `#48342b #bd9a82>#241917 Agrax Earthshade`, under its type. A new range also needs its id in `PaintRangeId` and a place in `paints/index.ts` |
| Factions, subfactions, kill teams | `src/data/factions.ts` | Its name in the list; kill teams come last, each with the other places whose schemes suit it too. The app sorts them by name |
| Preset schemes | `src/data/presets/*.ts` | A `preset(...)`, written like a recipe (see `presets/define.ts`) |
| Example photos | `src/data/presets/photos.ts`, `../img/painting/<preset id>.webp` | A line with the id of the preset, and a credit when the photo is not from the source of the recipe |

- Saved schemes keep the ids of paints, factions and subfactions: never change one. A paint that is no longer sold gets `retired`, it is not removed.
- `guides-*.ts` hold the schemes from the painters' own guides (Elminiaturista, NRM Paint). They name the paints the guide names, whoever makes them; the app adds the closest Citadel paint and others (`src/data/paints/alternatives.ts`).
- `src/data/presets/models.ts` tells the painting guides of single models (Painting Guides) from the schemes of armies (Factions). Painters' guides are always the former; list the id of any other preset for one model in `MODEL_GUIDES`. `TOPICS` are the parts and effects a guide is found by, from the names of its zones.
- `source.title` names the issue or book and the page; `standard` is for the usual colours of an army, without a recipe behind them.
- `tests/paint.test.ts` checks that every preset names real paints, techniques and factions, and that every faction has a preset.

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
RuleSection { id; title; icon; hint; kind: defs|steps|phases|actions|table|tokens|distances; intro?; note?; addOn?; folded?; draw?; check?; grid?; items: RuleItem[] }
RuleItem    { key; name; text?: string[]; cost?; img?: string[]; grid?; addOn?; extra?: { addOn; text }; noDraw? }
RuleCheck   { start; tally?; nodes: Record<id, question { short; q; help?; answers: { label; next; add? }[] } | result { result: yes|no; title; text }> }
```

- `key` and section `id` share one namespace per edition; links and addresses (`#kt24/rules/<key>`) use them, so renaming one breaks bookmarks.
- Explain each rule once and link to it elsewhere. Keep entries short: sections run in columns, so one long entry or table leaves a gap beside it.
- `folded` sections start closed: long ones to look things up in (killzones, tac ops, campaigns).
- Markup in the text (`src/core/markup.ts`): `**bold**`, `[words|key]`, `[key]`, `[words|page:dice]`, `{triangle|1"}`.
  - `{name|words}` is a named symbol: the page draws it (`ui/components/Shapes.tsx` has `triangle`, `circle`, `square` and `pentagon`; another name shows its words), with the words as its tooltip. Search and plain text use the words, so give it what it stands for, such as the inches. It can't go inside bold or a link's words.
  - A page link may name a part of the page: `[words|page:maps/random]`, `[words|page:maps/search=Sentries]`. Only the published site's map tool uses it (`random`, `library`, `templates`, `search=words`, written unencoded); other links ignore it.
- `distances` sections are one line of short entries, a name and its value; the entry with the key `engagement-range` gets a line of its own.
- `addOn` marks what belongs to an expansion: the page has a checkbox for each. `extra` is what an expansion changes about a core rule.
- `tests/rules.test.ts` checks keys, links, tables, pictures and icons, and that no edition uses another's terms.
