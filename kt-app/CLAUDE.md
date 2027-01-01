# CLAUDE.md: kt-app, the app part of KTDash

Read the repository's `../CLAUDE.md` first: which page is whose, how Kill Team 2021 moves in, how to check and how a change is published. Paths here are relative to `kt-app/`.

## Context

- **What it is:** Kill teams, rosters, game tracker and rules for KT18 and KT24, Painting, and the dice calculator of all three editions, published as `../app/`. Kill Team 2021's pages move in one at a time; `OWN` in `src/rulesets/kt21/oldPages.ts` says which have.
- **Two builds:** `HOSTED` (`src/site.ts`) is the published one (`npm run build:site`); it has KTDash's old pages beside it and reads the packs in `../data/`. The standalone one (`npm run dev`, `npm run build`) has neither: it shows the app's own KT21 and map screens and three invented teams (`src/data/samples.ts`) until you import packs.
- **Stack:** Vite, React 19, TypeScript, Dexie (IndexedDB) for storage, Zustand for UI and match state. Phones get it as part of the site, added to the Home Screen, iPhone first. Capacitor is parked until October 2027: its Android scaffolding wraps the standalone build only. Don't build on it, don't remove it.
- **Architecture:** Pure rules engines in `src/rulesets/<edition>/` behind `RulesetAdapter` (`src/rulesets/types.ts`); shared dice engine in `src/core/dice.ts`; storage in `src/core/db.ts`; screens in `src/ui/`; addresses in `src/store/route.ts`. See `SCHEMA.md`.
- **Look:** KTDash's stylesheets (`../css/`, Bootstrap 5, Font Awesome) and the components in `src/ui/components/ui.tsx`; `src/index.css`, `src/card.css` and `src/last.css`, imported in this order by `src/main.tsx`, only hold what KTDash lacks.
- **Which browsers:** the app needs what Safari 15.4 has (iOS and iPadOS 15.4) and nothing newer. `NEEDS` and `canRunApp` in `../js/kt21-pages.js` are the one list of that. An older browser keeps the Kill Team 2021 pages that have not moved, and on the app's own address it reads a sentence with a way back (`cannot-start.html`, put into the published page by `vite.config.ts`). `tests/can-run-app.test.ts` stops a change that needs more than the list. The owner's own floor is iOS 16.0 (`Planning/AGENT-BRIEF.md`): the list may be raised that far and no further, and then `NEEDS`, `FLOOR` in that test and the sentence change together, in a package that says so. `new BroadcastChannel` in `src/store/matchStore.ts` stays without a check of its own: its error is what keeps the app from starting behind the sentence in an older browser.
- **Links:** `pageHref` (`src/store/links.ts`) for a link that may lead to one of KTDash's own pages, `routeHref` for one that stays in the app. Maps are KTDash's page in every edition.

## Data

- Stats and faction data stay in data packs, never in components or logic. The published packs are in `../data/` and are committed, as are `../maps/` and `../img/`: the owner's decision. `public/data/*.json`, `public/maps/` and `data-raw/` belong to a private standalone build and stay out of git.
- KT24 is vjosset's data: keep the visible credit and link (`source.url`). Use his data only, not his KTDash v4 code, which is marked proprietary.
- KT21 comes from `../data/kt21.js`, converted as it is read (`src/data/ktdash21.ts`); it is never stored as a pack on the published site.
- Rules text is in `src/rulesets/<edition>/rules/`. For KT18 and KT24 it is written for this app, in our own words; for KT21 it is copied by a script from `../js/rules.js`.
- **Painting** belongs to no edition (`src/core/paint.ts`, `src/data/paints/`, `src/data/presets/`, `src/data/factions.ts`, where 40k armies and kill teams share one list). Presets name the issue or book and page of their recipe in `source`; without one they are `standard`. `src/data/presets/photos.ts` and `../img/painting/` give each one a photo of a painted, based model in exactly that scheme (else a drawing, credited as one, or nothing). Never change the id of a paint, faction or subfaction: saved schemes use it.
- **Operative pictures:** `scripts/import/portraits.json` (KT18, KT24) and `portraitRenames` in `../data/kt21.js` (KT21) name files in `../img/portraits/`. A wrong picture is worse than none: check matches by eye.

## Editions

- KT18: points, specialists, flesh wounds, phases. KT21: fire teams, shape gauges, 10 EP, Tac Ops. KT24: inches, 3 defence dice, 4 equipment picks, Crit, Tac and Kill Op. The full profile is in `src/rulesets/<edition>/CLAUDE.md`: read the one you work on, not the others.
- Rules logic lives only in `src/rulesets/kt18`, `kt21` and `kt24`. `src/core` stays edition-agnostic. Screens may branch on the edition for layout; a rule or a number comes from the ruleset.
- Every roster, match and pack carries `edition` and `schemaVersion`. A changed shape needs a higher version and a step in `src/core/migrations.ts`, with a test that loads the old one.

## Commands

- `npm run dev` (http://localhost:5173), `npm run build` (standalone, in `dist/`), `npm run preview`
- `npm run check`: type check, linter and tests (`npm run typecheck`, `npm run lint`, `npm test`). Which lint rules are off, and why: `oxlint.config.ts`. The type check covers `tests/` and `scripts/` too, the build does not
- `npm run build:site`: writes `../app/` and `../sw.js`. On a branch only to look at your work: before you commit, `git checkout -- ../app ../sw.js` and `git clean -fd ../app`
- `npm run check:sw`: does `../sw.js` fit the files beside it? On a branch that changed a root page or its files it says no, on purpose. It does not see that `../app/` is older than the source. `node scripts/check-links.ts`: does any page or the offline list point at a missing file?
- `npm run import -- --kt18 <dir> --ktdash <dir> --ktdash24 <dir> --kt24-ocr <dir> [--out ../data] [--portraits <dir>] [--no-images]`: any of them; see `README.md`
- `node scripts/import/kt21-rules.ts`: copies `../js/rules.js` into `src/rulesets/kt21/rules/`

Tests use invented teams (`tests/fixtures`, `src/data/samples.ts`); some also check the published data. Never paste a whole faction into a test.
