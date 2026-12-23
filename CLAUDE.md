# CLAUDE.md: the KTDash repository

A free, fan-made Kill Team companion: a static site that also works offline. GitHub Pages serves the `main` branch at https://darkdreanic-cyber.github.io/ktdash-kt21/, so a push to `main` is a release. There is no server and there are no accounts: what a visitor saves is only in their browser, and a careless change can lose someone's rosters.

Working from a package (`WP-nn`)? Read `Planning/AGENT-BRIEF.md` first. It is not in this repository but in the owner's planning folder, beside his checkout (from a worktree in its wt folder: two folders up). A clone does not have it.

## Two codebases, one site

| Pages | Code | To change it |
| :-- | :-- | :-- |
| Kill Team 2021: `index`, `compendium` (Factions), `faction`, `killteam`, `rosters`, `roster`, `dashboard`, `rules`, `name`, `gallery`, `settings`, `about`, `printcards`, `printroster`. Maps of all three editions: `maps` | The root: `*.html`, `js/`, `css/`, `data/kt21.js`, `data/maps.js`. AngularJS 1.8 (the map tool is plain JavaScript); `js/local-api.js` stands in for KTDash's old server | Edit in place, no build step. Kill Team 2021 gets fixes only here: its pages are being replaced |
| Kill Team 2018 and 2024, Painting, and the dice calculator of all three editions | `kt-app/`: Vite, React 19, TypeScript, Dexie, Zustand | Read `kt-app/CLAUDE.md` and `kt-app/SCHEMA.md` first |
| (the build of `kt-app/`) | `app/` | Never by hand |

## Kill Team 2021 is moving into the app

- Page by page. `shipped` in `js/kt21-pages.js` says which pages have moved. While an entry is `false`, visitors get the old page, whatever the app already holds. A device can keep to the old pages (`ktdash.kt21-pages` in localStorage). One device can try the pages listed in `canTry` before they ship (`ktdash.kt21-trial` in localStorage; the setting shows on `settings.html?try=1` or after five taps on its title). The first test of `kt-app/tests/kt21-pages.test.ts` says what `shipped` holds: the commit that turns a page on, or back off, changes that test too.
- In the app a link to a page uses `pageHref` (`kt-app/src/store/links.ts`), never a hand-written old address. `kt-app/src/rulesets/kt21/oldPages.ts` knows which old page belongs to which address.
- A redirect from the app to an old page uses `oldPage(route, true)` from that file: it adds `old=1` where the old page could otherwise send the visitor back, in circles.
- The old Rules page (`js/rules.js`) is the source of the app's copy: see `kt-app/src/rulesets/kt21/CLAUDE.md`. When the old pages retire, `rules.html` stays as a forwarder, so links to a rule keep working.

## Always

- **Never mix the mechanics of KT18, KT21 and KT24.** Each is summed up in `kt-app/src/rulesets/<edition>/CLAUDE.md`: read the one you work on.
- **Never break saved data.** What browsers hold is listed in `kt-app/SCHEMA.md`, "What is saved in the browser". No renamed key and no changed shape without a migration and a test that loads the old one; never change the id of a team, operative, item, paint, faction, rule or pack.
- Stats, rules text and faction data stay in data files. A wrong rule or picture is worse than none: check against the source.
- Search these, don't open them whole: `data/kt21.js`, `data/maps.js`, `data/kt18-battlescribe.json`, `data/kt24-ktdash.json`, `js/names.js`, `app/assets/`.

## Run and check

- The site: `python -m http.server 8321 --bind 127.0.0.1` in this folder. It drops connections under load: reload before you call a picture missing. Block service workers or use a fresh browser profile, or you may be looking at an older copy.
- In `kt-app/` (Node 22.18 or newer, `npm ci` once): `npm run dev` for the app alone, `npm run check` for the type check and all tests (also those of the root pages' scripts), `node scripts/check-links.ts` for missing files.
- Look at each page you changed at 390x844, 1024x1366, 1366x1024, 1920 and 3440 wide: nothing cut off, no sideways scroll, tap targets of 44px, no console errors.
- The readers are newcomers on phones and one iPad shared at the table. Neat, centred, short.

## Publishing

- **Branches hold source only.** Don't commit `app/` or `sw.js`: two branches that both rebuilt them can't be merged. After a test build: `git checkout -- app sw.js`, then `git clean -fd app` (a build gives its files new names, and those would stay behind). One exception, when the package says so: a new file that a root page loads gets its one line in the `CORE` list of `sw.js` by hand, without touching `CACHE`; commit it before a test build. The build stops when a script, stylesheet or data file is missing from that list, but does not notice a new page or picture.
- A release is the owner's word, after a review of each branch (`/release-check`). Once, on `main`, with all branches merged, in `kt-app/`: `npm run check`, `npm run build:site` (writes `../app/` and `../sw.js`), `npm run check:sw`, `node scripts/check-links.ts`. Open the built site, commit `app/` and `sw.js`, add a line to `CHANGELOG.md`, push.
- `.github/workflows/check.yml` repeats the checks on every push. It reports a bad push to `main`; it does not stop it.
- A picture replaced under the same file name does not reach returning visitors: give it a new name.
