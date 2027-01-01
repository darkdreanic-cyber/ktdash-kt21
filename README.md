# KT Primer

An unofficial Kill Team companion for the 2018, 2021 and 2024 editions: kill teams, rosters, a game
dashboard, rules, maps, a dice calculator and painting recipes. A static site that also works offline.
It began as a Kill Team 2021 copy of vjosset's KTDash, and was called KTDash itself until the name changed.
The web address, the repository and the names of saved data keep the old word.

**Open it: https://darkdreanic-cyber.github.io/ktdash-kt21/**

Factions, My Rosters, Dashboard, Names, Spec Ops and Rules below are the Kill Team 2021 pages.

- **Factions**: browse 52 kill teams with their operatives, weapons, abilities, ploys,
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
  editions, laid out like the Kill Team 2021 pages, and a dice calculator for all three: pick the attacker, the weapon and the target.
  Each has its own Rules page like the one above, with the updates and expansions of that edition (Elites, Commanders
  and Arena for KT18; close quarters for KT24). The KT24 data is
  [KTDash](https://ktdash.app) data by vjosset. The Kill Team 2021 pages above move into this section one at a time.
- **Painting** (`app/index.html#kt21/paint`): colour schemes with step-by-step recipes for Warhammer 40,000 factions, their subfactions and kill
  teams, many of them from White Dwarf, with their source and a picture of an example model. **Painting Guides** has the recipes for single models
  (those of Elminiaturista, NRM Paint and others), also by part or effect: power weapons, faces, glow, bases and so on. Load
  one, change it, or build your own from 18 paint ranges (among them Citadel Colour, Vallejo, AK, Army Painter, Pro Acryl,
  Scalecolor, Two Thin Coats, P3 and Ionic) with techniques and notes for each zone, and find the closest paint in the other ranges.
- Kill team data updated with the Kill Team 2021 errata and the Q2 2024 Balance Dataslate.
- Rosters and photos are saved in your browser only; nothing is uploaded. Use Settings,
  Backup & Restore, Save Backup File to keep a copy. The KT18 & KT24 section and the colour schemes
  have their own backup, under its Settings.
- After the first visit the site also works without a connection. On an iPhone or iPad, add it to your Home
  Screen from Safari before you build rosters: Safari can delete what a website has saved. About & Help
  shows the steps. Edge or Chrome can install it as an app.

Some kill teams were never archived in their 2021 form and are missing, among them
Vespid Stingwings and Tempestus Aquilons.

## Credits

KTDash was created by vjosset (https://github.com/vjosset); this site is built from the
code of the original KTDash, its kill team data and its operative portraits. The KT24 data is his too, from
https://github.com/vjosset/ktdash-v4-public and https://github.com/vjosset/killteamjson. The KT18 data comes
from the BSData BattleScribe catalogues (https://github.com/BSData). The photos of painted miniatures
(`img/portraits/MINIS/`) are Games Workshop's, from its free Kill Team downloads, its books and its magazines; so are the photos and artwork in
`img/portraits/BOOKS/`, from its Kill Team and Warhammer 40,000 books and downloads. Photos of single operatives also come from
White Dwarf 341, 361, 393, 410, 413, 419, 424 and 456, Warhammer Visions 17, 22 and 29, the weekly White Dwarf 13, Codex: Orks (4th
edition), Codex: Adepta Sororitas (6th edition, digital), Codex: Astra Militarum (6th edition), Codex: Chaos Daemons (7th edition), Codex:
Deathwatch (7th edition), Codex: Orks (7th edition), Codex: Space Marines (7th edition), Codex: Chaos Space Marines (8th edition), Codex:
Necrons (9th edition), Codex: Genestealer Cults (10th edition), Codex: Necrons (10th edition), the Battlefleet Gothic rulebook, the Hierotek
Circle team rules and the T'au Empire Combat Patrol rules. The light cruiser was painted by its designer, Dave Andrews (Battlefleet Gothic
rulebook), the Acolyte Hybrid Gunner and the Hybrid Metamorph Leader by Tom Winstone (White Dwarf 424), and the Battle Sister Icon Bearer by
Damien Tomasina (White Dwarf 456). The Acolyte Hybrid Icon Bearer is completed from several photographs (Kill Team: Compendium, White Dwarf
411 and a photo already on this site). Bundled libraries: AngularJS 1.8.3,
jQuery 3.6.0, Bootstrap 5.1.0 (MIT), Font Awesome Free 5.13.0 (icons CC BY 4.0, fonts
SIL OFL 1.1, code MIT), Oswald and Anton fonts (SIL OFL 1.1). Most paint colours are measured from the
swatches of Stahly (https://taleofpainters.com/paint-swatches/); the others come from the makers' charts and the databases miniature-paints by Rick Fleuren (MIT), Paint Commons (CC0), Paintdex (MIT) and Hobby Desk
by Alex Parlett (CC BY 4.0, adapted). The community maps are by Squad-Games (https://www.squad-games.net/downloads,
CC BY 4.0, adapted), Turning Point Tactics, Can You Roll a Crit? (CYRAC) and New England Kill Team. Details of both:
`kt-app/NOTICE.md`.

Kill Team and Warhammer 40,000 are trademarks of Games Workshop. This is an unofficial fan
tool, not endorsed by Games Workshop; you need the official rules to play.

## Working on it

The Kill Team 2021 pages and the maps are plain files at the root: edit them in place. Everything else is built from
`kt-app/` into `app/`. To look at the site, run `python -m http.server 8321 --bind 127.0.0.1` in this folder and open
http://127.0.0.1:8321/. [CLAUDE.md](CLAUDE.md) says how to check and publish a change, and
[CHANGELOG.md](CHANGELOG.md) what each release brought.
