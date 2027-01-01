# kt-app

The source of the app part of [KT Primer](../README.md): datacards, rosters, a game tracker (CP, VP, wounds, orders,
injuries) and rules for **Kill Team 2018 and 2024**, exact dice odds for all three editions, and Painting.
**Kill Team 2021** moves in from the old pages at the root one page at a time.
Each edition has its own rules engine, so mechanics never mix.

Stack: Vite · React 19 · TypeScript · Dexie (IndexedDB) · Zustand.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # type check, linter, and tests of rules engines, dice maths, importers and the old pages' scripts (node:test, no extra deps)
npm run build        # static build in dist/ (works offline, any browser)
npm run build:site   # the KT18 & KT24 section of the site, in ../app (see below)
```

Needs Node 22.18 or newer (the importer and tests run TypeScript directly).

The app opens with three small invented sample teams. To load your own data, import it (below), then
restart the dev server or rebuild, and choose **Settings → Reload Bundled Data**.

## The published site

`npm run build:site` writes `../app/` (served at `/ktdash-kt21/app/`) and adds those files to the site's offline
list in `../sw.js`. It differs from the normal build in three ways (`HOSTED` in `src/site.ts`):

- **Maps, and the Kill Team 2021 pages that have not moved yet, are old pages at the root.** `OWN` in `src/rulesets/kt21/oldPages.ts` says which have moved;
  `src/store/links.ts` sends every link to the right one. The KT21 dice calculator is the app's and reads the kill teams from
  the site's own `data/kt21.js`.
- **The KT18 and KT24 packs come from the site's `data/` folder** (`../data/index.json`), next to `kt21.js`.
  `public/` is not copied.
- Styles, fonts, icons, install manifest and service worker are the old pages' (`../css/`). `src/index.css`, `src/card.css` (the operative's card) and `src/last.css` (what has to win: the pressed look, movement) hold only what they lack.

To update the published KT24 data, import it there. The offline list follows when the site is published (see [../CLAUDE.md](../CLAUDE.md)):

```bash
npm run import -- --ktdash24 <folder> --out ../data     # fresh clones of vjosset's two repositories, see below
```

`scripts/import/kt24-names.json` lists operative names that are misspelt in his data, with the name printed on the card, and a misspelt word of a kill team's composition; every import puts them right. After adding a line, without a fresh import: `npm run import -- --names --out ../data`.

`scripts/import/kt18-texts.json`, `kt21-texts.json` and `kt24-texts.json` list the words of the kill team texts that are typed or read wrongly in the sources, with the right words and where they were read. Every import of the Kill Team 2018 and 2024 packs puts them right, and stops where a text no longer has the words the list expects. `kt24-texts.json` also adds a sentence of our own at the end of a rule on eleven grenadier cards (M369). After changing a row, without a fresh import (and always for Kill Team 2021, whose `../data/kt21.js` no import of ours writes):

```bash
npm run import -- --texts kt21 --out ../data     # or kt18, or kt24
```

`scripts/import/kt24-models.json` holds the numbers, weapon rows and whole keyword lines of Kill Team 2024 datacards that his data has wrong or lacks, grenade actions a card only names, and two rules left off the cards Inquisitorial Agents borrow, and the choices the Warp Coven's pages do not give, with the page where the card was read. Every import puts them right, and so does `--texts kt24`; a value that is neither the old nor the right one stops it.

`scripts/import/kt24-rules.json` holds whole rules of a Kill Team 2024 datacard that his data lacks, with the page where the card was read. Every import puts them in, and so does `--texts kt24`; it stops when the operative or the place is gone, or when the card has a rule of that name under another id.

Don't use `--ktdash` with that folder: KT21 and the maps are the site's own files.

Every page has its own address: `app/index.html#kt18` (the edition's home page), `#kt24/team/IMP-KAS`, `#kt24/rules/cover`, `#kt24/dice` (see `src/store/route.ts`).

### Painting

`#kt24/paint` (the same in every edition, also for KT21) has colour schemes for Warhammer 40,000 armies and kill teams, your own
schemes, and a library of about 3,100 paints from 18 ranges. The factions, paints and preset schemes are plain files in `src/data/`:
[SCHEMA.md](SCHEMA.md) says how to add some. Paint colours are approximations; see [NOTICE.md](NOTICE.md) for where they come from.

### Operative pictures

`scripts/import/portraits.json` says which picture each KT18 and KT24 operative gets; the importer puts it on the datacards.
The pictures are in `../img/portraits/`:

- `MINIS/`: photos of the painted miniatures from Games Workshop's free Kill Team downloads, five faction pictures from its magazines (Chaos, Aeldari, T'au, Tyranids, Votann) and the kill teams and single operatives below.
- `MINIS/factions/`: the pictures of eight factions, for all editions: Imperium, Orks and Necrons from the same downloads, Chaos, Aeldari and Votann from White Dwarf 469, 498 and 516, T'au and Tyranids from Warhammer Visions 22 and 27.
- `MINIS/kill-teams/`: the pictures of kill teams, for all editions, from the same downloads and, for teams without a photo there, from magazines, a codex and the
  Blackstone Fortress: Escalation booklet.
- `MINIS/operatives/`: single operatives that had a painting, the wrong model or no picture, for all editions, from magazines, books and free downloads.
- For these three folders `tools/books/site-pictures.json` says for each file which factions, kill teams or operatives show it, where it comes from and which
  picture each had before (`was`); `tools/books/site_picture.py` makes it.
- `BOOKS/`: the other models, from Games Workshop's Kill Team and Warhammer 40,000 books and free downloads: cut out onto the backdrop of `MINIS/`, most with the face in the middle, or cropped around the face where no clean cut-out exists. New pictures are not made this way any more: see `CARDS/`.
- `CARDS/<team>/`: single operatives by the standard of 31 December 2026: the whole model with a little of the top of its base, in the shape of the card's window
  (152 to 140), for all editions. `tools/books/card-pictures.json` says for each file which cards show it, its book, page and painter, how it was cut, the owner's
  word (`seen`) and which picture each card had before (`was`); `tools/books/card_picture.py` makes and measures it. A new picture gets a new name here and never
  takes the place of an old file: a device keeps the picture it has under a name.
- the rest: vjosset's KTDash portraits. `npm run import -- --portraits <clone of vjosset/ktdash> …` copies the ones that are still missing.

KT21 operatives get theirs in `../data/kt21.js`: `portraitRenames` points an operative, a kill team (`IMP/KAS/KAS`) or a faction (`IMP/IMP`) at another picture.

To go back to a faction's painted picture (its `was`, such as `IMP/IMP.jpg`, kept for this), for one faction or all eight: put its line in
`portraits.json` back, run `npm run import -- --portraits ../img --out ../data` (it sets a new date, without which no device fetches the packs
again), take its entry out of `portraitRenames`, and change the credits (`../about.html`, `src/ui/screens/Settings.tsx`), `site-pictures.json` and the tests with it.

A kill team goes back the same way: put its `was` back in `portraits.json` (KT18, KT24) and run the import, take its entry out of `portraitRenames` (KT21),
then change `tests/fixtures/kill-team-pictures.json` and take the team out of `shows`. When no team shows a file any more, take out its row, the file and its
book in the credits too.

An operative goes back the same way: its `was` in `portraits.json`, or its `portraitRenames` entry back to its `was` without `.jpg` (taken out where `was` is the
KT21 id itself, such as `CHAOS/DAEM/BH/BLUE.jpg`). Where `was` is `null` the card had no picture: take its KT21 id out of `portraitRenames` and out of the list
`portraits` in `../data/kt21.js`. Then take its card out of `shows` and out of `OPERATIVES` in `tests/kill-team-pictures.test.ts`. Take the marks again
(`node tests/card-drawn.test.ts --pin`); the numbers of pictures in `tests/offline-pictures.test.ts` and `../settings.html` can change with it.

A card with a picture from `CARDS/` goes back by its row in `tools/books/card-pictures.json`: put `was` back in `portraits.json` (KT18, KT24) or, without `.jpg`, in
`portraitRenames` (KT21; taken out where `was` is the KT21 id itself). Where no card shows the file any more take out the row and the file, and the credits no other
row needs. Then run the import, take the marks again and run the tests. The old files are all still in their folders.

Do not use `git revert` on the data files: it brings the old `importedAt` back, the import then finds nothing to change, and devices keep the
new pictures. After a revert, first `git checkout <the commit before the revert> -- data/kt18-battlescribe.json data/kt24-ktdash.json data/index.json`
in the repository's root, then run the import with the old lines in `portraits.json`. Both dates in `../data/index.json` must be later than the published ones.

### Maps and terrain

The Maps page is an old page (`../maps.html`, `../js/maptool.js`): 631 maps in 63 packs and 21 terrain sets, listed in `../data/maps.js`, with
their pictures in `../maps/`. The tools in `scripts/import/maps/` add to it (Python, `pdftoppm` and ImageMagick's `magick`):

```bash
python -I scripts/import/maps/extract_maps.py --src <folder with the sources> --out <maps folder> --work <scratch folder> --qa <folder for check sheets>
python scripts/import/maps/build_terrain.py --maps <maps folder> --site ..
```

- `packs.json` says where each map is on its page, for 34 of the packs. The sources (PDFs and pictures, under the names used there) are
  not in the repository: collect them again before you run this. `terrain.py` describes the terrain sets.
- The other 29 packs, Kill Team 2021's from the books and those of Turning Point Tactics and CYRAC (`tpt-…`, `cyrac-…`), exist only in
  `../data/maps.js`. `build_terrain.py` keeps them and sets the credit of the last two. Don't delete that file to start afresh.
- Look at the check sheets: an outline that misses the board gives a map at the wrong scale.
- A community pack keeps its maker's `credit`, `link` and `licence`: the Maps page shows them.
- `../css/styles.css` halves everything when printing, for the operative cards. What must print at true size resets `zoom`, as `../css/maptool.css` does.

## Importing your data

For a private standalone build, data packs are generated from files you own and written to `public/data/` (git-ignored). The
published site's packs are written with `--out ../data` and committed (see "The published site").

```bash
# Kill Team 2018 — BattleScribe (BSData) catalogues
npm run import -- --kt18 "C:\Users\<you>\BattleScribe\data\Warhammer 40,000 Kill Team (2018)"
# Only the points of the published pack, everything else in it stays
npm run import -- --prices "C:\Users\<you>\BattleScribe\data\Warhammer 40,000 Kill Team (2018)" --out ../data
# Only the cards that the catalogues have no model for (scripts/import/kt18-cards.json); a full import makes them too
npm run import -- --cards --out ../data
# Only the models that the catalogues have wrong or short (scripts/import/kt18-models.json); a full import puts them right too
npm run import -- --models --out ../data

# Kill Team 2021 + killzone maps — KTDash offline build (reads data/kt21.js, data/maps.js, copies maps/)
npm run import -- --ktdash "C:\Users\<you>\Downloads\ktdash-2\ktdash-offline"   # add --no-images to skip the pictures

# Kill Team 2024 — KTDash by vjosset (every kill team, kept up to date; reuse allowed with clear credit)
git clone --depth 1 https://github.com/vjosset/ktdash-v4-public <folder>/ktdash-v4-public
git clone --depth 1 https://github.com/vjosset/killteamjson <folder>/killteamjson
npm run import -- --ktdash24 <folder>

# Kill Team 2024 from your own cards instead — OCR your printed-deck PDFs, then import the drafts
pip install pillow          # plus Poppler (pdftoppm) and Tesseract on PATH
python tools/kt24_ocr.py data-raw/kt24-ocr "C:\...\Decks and Datacards\2024\xenos.Aug26\PDF\en\Kommandos\Kommandos Deck EasyCut RAug26.pdf" ...
npm run import -- --kt24-ocr data-raw/kt24-ocr
```

With the OCR route, datacards are read from card images, so every operative is marked **Check vs card**. Open a
datacard, tap **Edit**, fix anything OCR misread, then **Save and mark checked**. Edits are stored as
overrides on the device, so re-importing never overwrites them. Cards whose title OCR could not read are
listed as **Name not read** with their full text.

You can also load a pack file directly in the app: **Settings → Import Data Packs**.

## Android (Capacitor, parked)

Phones use the published site, added to the Home Screen; this wraps the standalone build instead, without the old pages. It is
parked until October 2027.

```bash
npx cap add android      # first time only
npm run cap:android      # build, sync and open Android Studio
```

For a desktop window, open `dist/index.html` through any static server (e.g. `npx serve dist`) in Edge
or Chrome and use **Install app**, or wrap `dist/` in Electron/Tauri later.

## What's where

| Path | Contents |
| :-- | :-- |
| `src/core/` | Edition-agnostic types, dice engine, match helpers, Dexie storage, migrations |
| `src/rulesets/kt18`, `kt21`, `kt24` | Each edition's rules engine (validation, costs, match flow, scoring), its Rules page (`rules.ts`, `rules/`) + `CLAUDE.md` |
| `src/ui/` | React screens, laid out like the old pages: Home, Factions and kill teams, Rosters, Dashboard, Painting, Rules, Dice, Maps, Settings |
| `src/data/` | Data packs and samples; paints, factions and preset colour schemes of the painting pages |
| `src/store/` | Zustand stores: page addresses and links, the game in play with undo, settings, colour schemes |
| `scripts/import/` | Importers: BattleScribe (`.cat/.catz`), KTDash `kt21.js` + maps, KTDash v4 (KT24), KT24 OCR drafts; `kt21-rules.ts` copies the KT21 rules from `../js/rules.js` |
| `scripts/import/maps/` | Cuts killzone maps out of PDFs and builds the terrain sets (Python) |
| `scripts/site-sw.ts`, `scripts/check-links.ts` | The offline list in `../sw.js`; the check for missing files |
| `tools/kt24_ocr.py` | Turns KT24 EasyCut deck PDFs into draft JSON (Tesseract) |
| `tests/` | `node:test` suites; fixtures are invented |

See `SCHEMA.md` for the data model and `CLAUDE.md` for Claude Code conventions.

## Rules coverage

| | KT18 | KT21 | KT24 |
| :-- | :-- | :-- | :-- |
| Roster checks | points limit, 20 models, Leader + 3 specialists, unique specialisms, per-model max | 10 EP, one LEADER, duplicate equipment, fire-team count, per-type max | 4 equipment picks (unique), one LEADER, per-type max |
| Game tracker | battle rounds/phases, CP per round, injury roll → flesh wound / out of action, shaken, readied, broken-test helper | TPs, leader CP, orders, injured, ploys once per TP, primary/Tac Ops/painted (max 20) | TPs, CP by initiative, orders, counteract, injured, kill grade → Kill Op, Crit/Tac Op, primary bonus |
| Dice calculator (pick attacker, weapon and target, or type the numbers) | hit/wound/save, injury odds | exact shooting odds incl. AP, P, Lethal, Rending, MW, re-rolls, cover; fight estimate | exact shooting odds incl. Accurate, Piercing (Crits), Devastating, Severe, Punishing, Saturate, cover, obscured; fight estimate |

The Rules pages (`src/rulesets/<edition>/rules/`, format in `SCHEMA.md`) are searchable, link every term to its rule, and
have checks (can this target be shot?), token legends and draws for the missions. `npm test` checks their links, tables and
pictures (`../img/tokens/kt18/`, `kt24/`). The home page lists their sections by itself.

Rule summaries in the app are short and written for this project; those of KT21 are the ones of the old Rules page, word for word. Your rulebooks, FAQs and the latest
balance dataslate always take precedence; some numbers (e.g. KT18 starting CP) vary by mission pack and
can be adjusted with the steppers during a game.
