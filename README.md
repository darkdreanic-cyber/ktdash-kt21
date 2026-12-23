# KTDash KT21

An unofficial Kill Team 2021 roster builder and game dashboard: a static, offline-capable
version of KTDash limited to the 2021 edition of the game.

**Open it: https://darkdreanic-cyber.github.io/ktdash-kt21/**

- **Factions**: browse 55 kill teams with their operatives, weapons, abilities, ploys,
  equipment and Tac Ops.
- **My Rosters**: build rosters and add photos of your models; print datacards or a plain list.
- **Dashboard**: play a game. Track wounds, orders, activations, Tac Ops, ploys, CP, VP and
  the Turning Point.
- **Names**: random names for your operatives.
- **Spec Ops** (narrative play): Battle Honours (rolled or chosen from the specialism and kill
  team tables), Battle Scars, Casualty and Recovery tests, and an After the Battle step on the
  Dashboard.
- **Maps**: 631 killzone maps for KT18, KT21 and KT24, from the books and from community map packs, and true-size terrain templates to print. Measure in inches and the ▲ ● ■ ⬠ ranges, place range rings and tokens
  (including your roster's operatives at their base sizes), and roll a random map,
  Critical Ops game or killzone layout (with simple shapes or a killzone's own terrain set).
- **Rules**: a searchable rules reference (sequence of play, actions, orders, cover, weapon
  special rules, terrain, and the Into the Dark additions) updated with the Q2 2024 Balance
  Dataslate and core rules errata, with a line of sight check, a legend of the token sheet,
  Critical Ops and Sentries missions, killzone terrain and Killzone Register traits, Jungle
  Warfare cards, the Spec Ops campaign, Allied Games (4 players) and optional house rules.
  Click an underlined term to see the rule it refers to.
- **KT18 & KT24** (`app/`): a home page, kill teams, rosters and a game tracker for the 2018 and 2024
  editions, laid out like KTDash, and a dice calculator for all three: pick the attacker, the weapon and the target.
  Each has its own Rules page like the one above, with the updates and expansions of that edition (Elites, Commanders
  and Arena for KT18; close quarters for KT24). The KT24 data is
  [KTDash](https://ktdash.app) data by vjosset. Kill Team 2021 stays in the pages above.
- **Painting** (`app/index.html#kt21/paint`): colour schemes with step-by-step recipes for Warhammer 40,000 factions, their subfactions and kill
  teams, many of them from White Dwarf, with their source and a picture of an example model. **Painting Guides** has the recipes for single models
  (those of Elminiaturista, NRM Paint and others), also by part or effect: power weapons, faces, glow, bases and so on. Load
  one, change it, or build your own from 18 paint ranges (among them Citadel Colour, Vallejo, AK, Army Painter, Pro Acryl,
  Scalecolor, Two Thin Coats, P3 and Ionic) with techniques and notes for each zone, and find the closest paint in the other ranges.
- Kill team data updated with the Kill Team 2021 errata and the Q2 2024 Balance Dataslate.
- Rosters and photos are saved in your browser only; nothing is uploaded. Use Settings,
  Backup & Restore, Save Backup File to keep a copy. The KT18 & KT24 section and the colour schemes
  have their own backup, under its Settings.
- After the first visit the site also works without a connection, and Edge or Chrome can
  install it as an app.

Some kill teams were never archived in their 2021 form and are missing, among them
Vespid Stingwings and Tempestus Aquilons.

## Credits

KTDash was created by vjosset (https://github.com/vjosset); this site is built from the
code of the original KTDash, its kill team data and its operative portraits. The KT24 data is his too, from
https://github.com/vjosset/ktdash-v4-public and https://github.com/vjosset/killteamjson. The KT18 data comes
from the BSData BattleScribe catalogues (https://github.com/BSData). The photos of painted miniatures
(`img/portraits/MINIS/`) are Games Workshop's, from its free Kill Team downloads; so are the photos and artwork in
`img/portraits/BOOKS/`, from its Kill Team and Warhammer 40,000 books and downloads. Bundled libraries: AngularJS 1.8.3,
jQuery 3.6.0, Bootstrap 5.1.0 (MIT), Font Awesome Free 5.13.0 (icons CC BY 4.0, fonts
SIL OFL 1.1, code MIT), Oswald and Anton fonts (SIL OFL 1.1). Most paint colours are measured from the
swatches of Stahly (https://taleofpainters.com/paint-swatches/); the others come from the makers' charts and the databases miniature-paints by Rick Fleuren (MIT), Paint Commons (CC0), Paintdex (MIT) and Hobby Desk
by Alex Parlett (CC BY 4.0, adapted); see `kt-app/NOTICE.md`.

Kill Team and Warhammer 40,000 are trademarks of Games Workshop. This is an unofficial fan
tool, not endorsed by Games Workshop; you need the official rules to play.

This repository holds the built KTDash pages, and the source of the KT18 & KT24 section in `kt-app/`.
After changing that source, run `npm run build:site` in `kt-app/`: it rebuilds `app/` and updates the
offline file list in `sw.js`. After changing any other page, run `node kt-app/scripts/site-sw.ts` so
that returning visitors get the new version.
