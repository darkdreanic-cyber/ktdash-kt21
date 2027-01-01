# SCHEMA.md — core data model

All types live in `src/core/types.ts` (colour schemes: `src/core/paint.ts`). Every stored record carries `schemaVersion`, and all but colour schemes `edition`.

## Data packs (`public/data/<id>.json`, Dexie `packs`)

```ts
DataPack { id; edition: 'kt18'|'kt21'|'kt24'; schemaVersion; title; source: SourceInfo;
           factions: Faction[]; teams: AnyKillTeam[]; universalEquipment?; tacOps?; campaign?, unlisted? (KT21, see below);
           weaponRules? ({ name; text }[]; "_" in a name stands for the number) }
KillTeam  { id; edition; factionId; name; keyword?; archetypes?; composition?; fireteams?;
           operatives: OperativeType[]; ploys: Ploy[]; equipment: EquipmentItem[]; rules: RuleText[];
           tacOps?; campaign? (KT21, see below); description?; portrait?; needsReview? }
OperativeType<S, P> { id; name; stats: S; statText? (KT18: stats as printed when they are not a number, by the stat's key: { A: "D3" }); keywords; weapons: Weapon<P>[]; abilities: RuleText[];
           cost? (KT18 pts); max? (0, only in KT18: no roster can take it, it comes into play by another model's rule); isLeader? (KT18: false = cannot be the Leader); fireteamId?; specialisms? (KT18: [] = none at all, no list = the source does not say); baseSize?; portrait?; needsReview?; notes?;
           equipmentIds? (the team's items it may take: KT18 wargear, KT21 equipment and campaign; undefined = any);
           equipmentCosts? (KT18: what an item costs this model, by the item's id, only where that is not the item's own cost);
           options? (KT24: Chapter Tactics, marks, upgrades; may add wounds; `was`: ids it had besides its own, which saved rosters may hold) }
```

| Edition | Stats `S` | Weapon profile `P` |
| :-- | :-- | :-- |
| KT18 | `M WS BS S T W A Ld Sv inv?` | `range (null=melee) type S AP APText? D abilities?` (`APText`: the AP as printed when it is not a number: "-D3", "*" or "-"; `AP` above 0 is rolled for) |
| KT21 | `M mShape mCount APL GA DF SV W blank[]?` | `A hit D DC SR[] crit[]? blank[]? hitText?` |
| KT24 | `APL move save wounds` | `atk hit dmg crit wr[] dmgText? (the damage as printed when it is not two numbers: "*" or "-")` |

`public/data/index.json` (`../data/index.json` on the published site) lists packs (`PackIndexEntry`); the app syncs them into IndexedDB on start
(re-imported when the bundled `source.importedAt` is newer; the index repeats it as `importedAt` so unchanged packs aren't
downloaded). Files are checked in `src/core/migrations.ts` before they are stored. Ids are unique within their list:
importers give repeats a `-2`, `-3` suffix (`uniqueIds`) and the first keeps its id. User datacard edits are stored separately as
`OperativeOverride` (`packId/teamId/operativeId`) so re-importing never loses them.

### Only in KT21

`src/data/ktdash21.ts` makes the KT21 pack from `../data/kt21.js`; `tests/kt21-data.test.ts` compares it with the old pages for all 52 teams.
Three home-made teams (faction `HBR`) were taken out of `../data/kt21.js` in December 2026 and are kept in `scripts/import/kt21-set-aside.json`, which no page loads; `setaside` in the data file holds their names for the old roster list, and their ids are never given to anything else.
On the published site it is made when needed and never stored. These fields are all optional, and only KT21 has them:

| Field | Holds |
| :-- | :-- |
| `KillTeam.campaign`, `DataPack.campaign` | Battle Honours, Battle Scars and Rare Equipment, for Spec Ops: a team's own, and once those that every team shares. Not in `equipment` |
| `DataPack.unlisted` | The twelve "Universal Equipment" items, whose rules are Kill Team 2024's. No team is offered them; they are kept so that a saved roster that has one can be read |
| `Ploy.cpText`, `EquipmentItem.costText` | The cost as printed when it is not a plain number: `1/2`, `0+`, `2/3` |
| `EquipmentItem.effect` `{ type; target?; change? }` | What `../data/kt21.js` says the item does, unparsed. `type` is `Ability`, `Action`, `Weapon`, `WepMod` or `OpMod` (three items have `Weapon,Action`); for `WepMod` and `OpMod` `target` names the weapons or the stat and `change` what happens to it |
| `Weapon.kind` | `equipment` or `psychic`: weapons with a symbol of their own. Their `type` is `ranged` |
| `FireTeam.composition` | Who is in it, as text |
| `blank` (stats and weapon profile), `hitText` | Which numbers are printed as `-` (they are 0 here, but not every 0 is a dash), and a to-hit printed as `*` |

A KT21 rules text (abilities, actions, ploys, equipment, Tac Ops, compositions) is words with line breaks and `•` bullets, laid out as a browser lays out the file's HTML. A line of a list inside a list begins with one tab for each list around it, before its bullet: `richText` draws the tabs as a step to the right. It may also hold:
one line per weapon of a table, `Name: A n, BS n+, D n/n. rules` (`BS`, `WS` or `BS/WS`, as printed); the rows of any other table, one per line,
the cells joined with ` - `; and bracketed keywords such as `<MARK OF CHAOS>`. An item whose table says the same as its `weapon` has no such line: draw the weapon.
A heading or bold words of the file stand between a pair of `**`: the pair on one line, no space just inside it, a heading on a line of its own. Cut a text at them with `boldParts` (`src/core/text.ts`) and draw it with `richText` (`src/ui/components/ui.tsx`), as `RulesText` does; printed as it is, a text shows its stars. This is not the markup of the Rules pages (`src/core/markup.ts`). The KT18 and KT24 packs hold no such mark.
Descriptions (lore) hold none of this.

## Rosters (Dexie `rosters`)

```ts
Roster { id; edition; schemaVersion; name; packId; teamId; operatives: RosterOperative[];
         equipmentIds (KT24 team picks); settings { pointsLimit? (KT18) }; notes?; keyword?, campaign? (KT21); createdAt; updatedAt }
RosterOperative { uid; typeId; name?; weaponIds; equipmentIds (KT21 EP, Battle Honours and Scars / KT18 wargear / KT24 chosen options); specialism?; level?; notes?;
                  xp?, rested?, sitsOut? (KT21) }
RosterCampaign  { requisition? (may be below 0); assets?; equipmentNotes?; notes?; settledGames?: string[] (ids of games) }
```

The KT21 fields of a roster and of a game have had their place since WP-163. Nothing writes or shows them until its own package of the move does
(the keys are those of `Planning/kt21-move/stage-2-plan.md`), and no version number was raised: every older build keeps a field it does not know.

| Field | On the old page | Missing means | First read by |
| :-- | :-- | :-- | :-- |
| operative `xp`, `rested` | `xp`, `rested` | 0 | F2a, F3 |
| operative `sitsOut` | `hidden` | it plays | D3, E2 |
| roster `keyword` | `keyword` | as the card prints it | D4, D5 |
| `campaign.requisition`, `assets`, `equipmentNotes`, `notes` | `reqpts`, `stratnotes`, `eqnotes`, `specopnotes` | nothing was written | F2b |
| `campaign.settledGames` | nothing like it | no battle was settled here | F3 |
| game, operative `injury` | nothing like it (`isinjured` is worked out from the wounds) | the wounds decide | E1 |
| game, side `tacOps` | rows of `tacops`: `tacopid`, `revealed` | none chosen | E4 |
| game, side `points` | `RP` | not counted | E6 |
| game, side `ployCount` | nothing like it | never used | E5 |

## Matches (Dexie `matches`)

```ts
MatchState { id; edition; schemaVersion; title; createdAt; updatedAt; turn (0 = setup); phase; initiative: 0|1|null;
             sides: [MatchSide, MatchSide]; operatives: MatchOperative[]; log; finished; meta? }
MatchSide  { name; rosterId?; packId?; teamId?; teamName?; equipmentIds? (KT24, chosen for the battle); cp; vp: Record<key, number>; ployUsage; broken?; primaryOp?; startingOperatives;
             tacOps?: { id; revealed }[], points?, ployCount?: Record<ploy id, number> (KT21) }
MatchOperative { uid; side; typeId; name; maxWounds; wounds; incapacitated; activated;
                 order? (KT21/24); counteracted?/killOpIgnored? (KT24); fleshWounds?/shaken?/readied?/specialism? (KT18);
                 injury?: 'on'|'off' (KT21); weaponIds?; equipmentIds?; notes? }
```

- `killOpIgnored`: the datacard says the operative doesn't count for the opponent's Kill Op (Expendable). Missing in older games: counted.
- `vp` also holds, in KT24, `killAdjust` (the players' correction to the counted kill grade) and `killManual` (the grade when no operatives are tracked).
- `meta` is small bookkeeping. `autoCp` (KT18, KT24) and `rounds` (KT18) keep the settings the game was started with. In KT24 `cpTurn` is the turning point CP was last
  given for, `cpInit` who had initiative then, and `cpShort` the CP that player had already spent, for when initiative is corrected.

### What the check of a saved roster or game asks (`src/core/migrations.ts`)

It runs when a file is restored or added and when a game is opened; a roster on the device is not checked when a page reads it. Each field it knows must be of its kind, or the record is
called damaged: left out of a restore and named, or not shown, and never changed.
- Numbers are 0 or more, but for `vp.killAdjust`, a game's `wounds` and `maxWounds` and `campaign.requisition`. `vp`, `ployUsage` and `ployCount` hold such numbers by key and `meta` numbers, texts and switches, nothing else:
  a new kind in them needs a higher version. Anywhere else a field it does not know is kept.
- Always there: `settings.pointsLimit` (KT18), a roster's `equipmentIds` (KT24), the states in `OWN_STATES` and the keys in `OWN_META`, and as many operatives a side as `startingOperatives` says. A pack id that names an edition names the record's.
- Any other field that `types.ts` marks optional may be missing, and the check cannot tell that it was lost.
- So a new optional field needs no new version, and a changed or a new required one does.

## Colour schemes (Dexie `schemes`, since database version 2; version 3 dropped `system`, version 4 split two technique tags)

They belong to no edition, and 40k armies and kill teams share one list of factions. Types and helpers: `src/core/paint.ts`.

```ts
ColourScheme { id; schemaVersion (3); name; factionId?; subfactionId? ('custom' + customName? for your own);
               zones: SchemeZone[]; presetId?; source?: { kind: SourceKind ('white-dwarf', 'book', 'elminiaturista', ...); title }; createdAt; updatedAt }
SchemeZone   { id; name; steps: PaintStep[] (in painting order); notes }
PaintStep    { id; paintId; mix?: string[] (paints mixed into it); techniques: Technique[]; note }
Paint        { id: '<range>:<name>'; name; brand; range; type; hex; tones?: [light, dark] (shades and one-coat paints, drawn as a gradient); metallic?; retired? }
Preset       { id; name; for: string[] ('space-marines.ultramarines', 'necrons'); source; zones (without ids) }
```

The texts of tags that were renamed or split are still read, in schemes of any version: `OLD_TECHNIQUES` in `src/core/paint.ts`.

| What | File | To add one |
| :-- | :-- | :-- |
| Paints | `src/data/paints/<range>.ts` | One line per paint, `#2d437c Macragge Blue`, or with a light and a dark tone `#48342b #bd9a82>#241917 Agrax Earthshade`, under its type. A new range also needs its id in `PaintRangeId` and a place in `paints/index.ts` |
| How a paint lies on a plate of raised tiles | `src/data/paints/surface.ts` (what the numbers are, `surfaceOf(paintId)`), `surface-numbers.ts` | Nothing by hand: `scripts/import/paint-surface.ts` writes the numbers, from measurements that are not in this repository. A paint without them is not on Stahly's charts |
| Factions, subfactions, kill teams | `src/data/factions.ts` | Its name in the list; kill teams come last, each with the other places whose schemes suit it too. The app sorts them by name |
| Preset schemes | `src/data/presets/*.ts` | A `preset(...)`, written like a recipe (see `presets/define.ts`) |
| Example photos | `src/data/presets/photos.ts`, `../img/painting/<preset id>.webp` | A line with the id of the preset, and a credit when the photo is not from the source of the recipe |
| Painting words | `src/data/glossary.ts` | Not by hand: `node scripts/import/glossary.ts <the owner's painting-glossary.md>` writes it and prints the numbers for `tests/glossary.test.ts`. Which words stand open on the page: `EVERYDAY` in `src/core/glossary.ts`. Which words inside a meaning are links: `LINKS`, in the same file |

- Saved schemes keep the ids of paints, factions, subfactions and recipes (`presetId`): never change one. `tests/fixtures/painting-ids.json` lists every id the version of 24 Dec 2026 had, and those added since, and `tests/saved-schemes.test.ts` fails when one is gone; a new one is added by `node tests/fixtures/painting-freeze.ts` in the commit that adds it. A paint that is no longer sold gets `retired`, it is not removed.
- A recipe's id is made from its name and the title of its source. To change either, give `preset()` the old id as its last argument: its photo, its entry in `MODEL_GUIDES` and every saved copy go by that id.
- A step's `techniques` stay in the order they were saved in, through a restore and an import too; a word twice, or one that is not in `TECHNIQUES`, is dropped. A word that is renamed or split must still be read from older schemes: the list holds the words by scheme version.
- `tests/paint-drawn.test.ts` holds a mark of what every recipe and the Painting pages draw. A package that means to change a screen takes the marks again (`--pin`) in a commit of its own.
- `guides-*.ts` hold the schemes from the painters' own guides (Elminiaturista, NRM Paint). They name the paints the guide names, whoever makes them; the app adds the closest Citadel paint and others (`src/data/paints/alternatives.ts`).
- `src/data/presets/models.ts` tells the painting guides of single models (Painting Guides) from the schemes of armies (Factions). Painters' guides are always the former; list the id of any other preset for one model in `MODEL_GUIDES`. `TOPICS` are the parts and effects a guide is found by, from the names of its zones.
- `source.title` names the issue or book and the page; `standard` is for the usual colours of an army, without a recipe behind them.
- `tests/paint.test.ts` checks that every preset names real paints, techniques and factions, and that every faction has a preset.

## Rules engines (`src/rulesets/<edition>/`)

`RulesetAdapter` (see `src/rulesets/types.ts`): `rosterIs` (what a roster is) and `figure` (its word for one: operative or model; the forms are in `src/rulesets/words.ts`), stat columns, roster `costs`/`validate`, match
`startMatch`/`nextPhase`/`applyDamage`/`totalVp`, and `rules` (the Rules page, see below).
The game screen asks: `rounds` (the last turn of this game), `setInitiative` (with what the edition ties to it, such as CP),
`ployBarred` (a block: why a ploy cannot be used now), `pending` (reminders before Next Phase: they stop nobody) and
`operativeState` (out, injured, and the badges with which of them are red). What only one edition has is drawn by its own panel
in `src/ui/screens/DashboardPanels.tsx`.
All functions are pure; `src/store/matchStore.ts` wraps them with undo/redo and persistence.

The dice engine (`src/core/dice.ts`) gives exact KT21/KT24 shooting distributions (re-rolls, Lethal,
Rending, Severe, Punishing, Accurate, Piercing/AP, MW/Devastating, cover, obscured) and a Monte Carlo
fight estimate. KT18 maths is in `src/rulesets/kt18/combat.ts`.

## Rules pages (`src/rulesets/<edition>/rules.ts`, `rules/*.ts`)

```ts
RuleBook    { sections: RuleSection[]; addOns: { id; label; badge?; hint; underExtras?; startsOff? }[]; extrasNote?; source }
RuleSection { id; title; icon; hint; kind: defs|steps|phases|actions|table|tokens|distances; intro?; note?; addOn?; folded?; draw?; check?; grid?; items: RuleItem[] }
RuleItem    { key; name; text?: string[]; cost?; img?: string[]; grid?; addOn?; extra?: { addOn; text }; noDraw? }
RuleCheck   { start; tally?; nodes: Record<id, question { short; q; help?; answers: { label; next; add? }[] } | result { result: yes|no; title; text }> }
```

- `key` and section `id` share one namespace per edition; links and addresses (`#kt24/rules/<key>`) use them, so renaming one breaks bookmarks.
- Explain each rule once and link to it elsewhere. Keep entries short: sections run in columns, so one long entry or table leaves a gap beside it.
- `folded` sections start closed: long ones to look things up in (killzones, tac ops, campaigns).
- Markup in the text (`src/core/markup.ts`): `**bold**`, `[words|key]`, `[key]`, `[words|page:dice]`, `{triangle|1"}`.
  - `{name|words}` is a named symbol: the page draws it (`ui/components/Shapes.tsx` has `triangle`, `circle`, `square` and `pentagon`; another name shows its words), with the words as its tooltip. Search and plain text use the words, so give it what it stands for, such as the inches. It can't go inside bold or a link's words.
  - A page link may name a part of the page: `[words|page:maps/random]`, `[words|page:maps/search=Sentries]`. On the published site the map tool reads it (`random`, `library`, `templates`, `search=words`, written unencoded). On any other page it becomes the id in the address, as in `[words|page:paint/orks]`; no rule uses that yet.
- `distances` sections are one line of short entries, a name and its value; the entry with the key `engagement-range` gets a line of its own.
- `addOn` marks what belongs to an expansion: the page has a checkbox for each, in the folded line "Extra rules" when it has `underExtras` (all three editions today), else beside the search. `extrasNote` is one sentence of the edition's own in that line. `extra` is what an expansion changes about a core rule.
- Where a tick stands and what holds before anyone ticks are two things. `startsOff` is a whole section that is hidden until ticked: Kill Team 2021's six (`KT21_EXTRAS` in `src/rulesets/kt21/rules.ts`). Into the Dark has `underExtras` without `startsOff`: with it, everybody who never chose would lose it. A link to a rule of an add-on that is off shows it for the visit without storing; so does the search, which names the add-ons with `underExtras`.
- `tests/rules.test.ts` checks keys, links, tables, pictures and icons, and that no edition uses another's terms.
- KT21's `rules/*.ts`, all but `rules/line-of-sight-check.ts`, are written by `scripts/import/kt21-rules.ts` from the old Rules page (`../js/rules.js`): see `src/rulesets/kt21/CLAUDE.md` before you change a word.

## Maps (Dexie `maps`; standalone build only)

```ts
MapsPack { id; schemaVersion; source; maps: MapEntry[] }
MapEntry { id; pack; packName; title; killzone; boardInches: [w, h]; image?; thumb?; note?; editions: Edition[] }
```

On the published site the Maps page is an old page and reads `../data/maps.js`: `window.KT21MAPS = { packs, maps, terrain }`.

```ts
packs             { id; name; killzone; edition; keys?; community?; credit?; link?; licence? }[]
maps              { id; pack; packName; book?; page?; n; title; killzone; boardInches; note?; image; thumb; size; board }[]
terrain           { cell; killzones }
terrain.killzones { id; name; book; editions; pieces; note?; community?; credit?; licence?; ... }[]
```

## What is saved in the browser

Nothing leaves the device. Changing a name or a shape below loses someone's rosters, unless a migration or a converter reads the old one.

| Where | Name | Holds | Code |
| :-- | :-- | :-- | :-- |
| IndexedDB `kt-app` (Dexie, version 4) | `packs`, `maps`, `rosters`, `matches`, `overrides`, `schemes`; `settings` is unused, kept for old databases | KT18 and KT24 packs, rosters, games and datacard edits; colour schemes | `src/core/db.ts` |
| localStorage | `kt-app.settings` | Settings per edition | `src/store/settings.ts` |
| localStorage | `kt-app.rules.<edition>.<add-on id>` | Which expansions the Rules page shows: `1` or `0`. With nothing stored an add-on is shown, except one that starts off (Kill Team 2021's six extra sections, whose add-on id is the section id, for example `kt-app.rules.kt21.jungle`), which is hidden. Not in the backup file | `src/store/settings.ts` |
| localStorage | `kt-app.paint.tiles` | `0` when a paint's swatch is drawn flat; `1` or nothing: as raised tiles. For every edition. Not in the backup file | `src/store/settings.ts` |
| localStorage | `kt-app.paint.last` | The painting guide read last and its part, for the row "Carry on" in Painting: `{ kind, id, part, name }`. `kind` is `recipe` (one that comes with the app) or `scheme` (one of your own), `part` its place in that guide from 0, `name` the name of the part. For every edition. Not in the backup file | `src/store/reading.ts` |
| localStorage | `kt-app.text-size` | The size of the letters: `phone` (as the device has it), `normal`, `large` or `extra`. Nothing stored counts as `START` in `src/core/textSize.ts`. For every edition. Not in the backup file | `src/store/settings.ts` |
| localStorage | `ktdash.screen-on` | `1` while the screen is to stay on, else nothing. For every page and edition. Not in the backup file | `../js/screen-on.js` |
| localStorage | `kt-app.edition` | The edition last opened, KT18 or KT24 | `src/store/appStore.ts` |
| localStorage | `ktdash.backup.kt-app`, `ktdash.backup.kt21` | Date of the last backup, for the reminder | `src/ui/components/Keep.tsx`, `../js/local-api.js` |
| localStorage | `ktdash.home-screen-hint` | The Home Screen hint was closed | `src/ui/components/Keep.tsx`, `../js/offline-boot.js` |
| localStorage | `ktdash.kt21-pages` | Left over: `old` or `new`, when a device could keep to the old KT21 pages. Nothing reads it; `../rules.html`, `../compendium.html`, `../faction.html` and `../killteam.html` remove it | those four |
| localStorage | `ktdash.kt21-trial` | `1` while this device tries the new KT21 pages that are not finished, else nothing | `../js/kt21-pages.js` |
| localStorage | `ktdash21.db` | KT21 rosters, their operatives and Tac Ops: `{ app, version: 1, rosters, operatives, tacops }`. A roster's `ployids` are its Strategic Ploys in play; an operative's `curW` and `maxW` together give the wounds lost. Without `maxW` (saved before 23 December 2026) they are counted from the card's `oldW`, or its `W` when it has none | `../js/local-api.js`, `../js/app.js` |
| localStorage | `ktdash21.username` | The player's name, shared by both codebases | `../js/local-api.js`, `src/store/settings.ts` |
| localStorage | `ktdash21.settings`, `ktdash21.dashboardrosterid`, `ktdash21.dashboardopponentrosterid` | KT21 settings (`startcpset` marks that the old start of 3 CP was turned into 2 once); the Dashboard's two rosters | `../js/app.js` |
| localStorage | `ktdash21.maptool.*`, `ktdash21.rules.itd` | The map tool; the Into the Dark switch of the old Rules page, written by nothing any more and read by the app's Rules page until its own switch is used | `../js/maptool.js`, `src/store/settings.ts` |
| localStorage | `ktdash21.myteams` | Rosters of a very early version: read once, converted and removed. Keep the converter | `importV1Teams` in `../js/app.js` |
| IndexedDB `ktdash21` | `portraits` | Photos added to KT21 rosters and operatives | `../js/local-api.js` |

Not in the table, because losing it costs nothing: the offline copy of the site (`ktdash21-…` in the browser's cache storage) and two notes in sessionStorage: `sessiontype` (`../js/utils.js`) and `ktdash.list-tap`, `{ at, x, y }`, the time and place of a tap in the list behind the three lines of Maps or About & Help. The page it leads to reads it once and removes it; one older than 10 s counts for nothing (`../js/offline-boot.js`, `src/ui/listTap.ts`).

There are two backup files and neither contains the other: KT18, KT24 and painting (`exportBackup` in `src/data/packs.ts`, `kind: 'kt-app-backup'`), and KT21
(`../js/local-api.js`, on the old Settings page).
