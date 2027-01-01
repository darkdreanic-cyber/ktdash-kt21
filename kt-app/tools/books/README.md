# The rule books as searchable text

These scripts read every Kill Team rule book PDF in `J:/40k/Warhammer 40,000/Kill Team all editions/` into text with page numbers, on the PC's graphics card. The PDFs are only read. Everything else lives outside both repositories:

| Folder | What |
|:--|:--|
| `G:/Claude Code Environment/books-env/` | Python packages, model files, every cache (about 8 GB) |
| `G:/Claude Code Environment/books-text/` | The text: `<edition>/<book>/p0001.txt` by PDF page, `p0001.json` (the same lines with their places at 300 dpi, for scripts), `pages.jsonl` (how each page was read), `printed.json` (printed page numbers), `books.json`, `low-confidence.tsv`, `progress.json`. An exact copy of another PDF (8 of the 204) has no folder of its own: `same_as` in `books.json` names the one that was read |

No text from a book goes into a repository: not in a test, a commit message or a report.

## Run

`<py>` is `"G:/Claude Code Environment/books-env/venv/Scripts/python.exe"`, from this folder.

| Command | What it does |
|:--|:--|
| `<py> find.py "plasma pistol" --edition kt21` | Book, PDF page (and printed page where known) and line. Follows a sentence over a line's end; levels case, quotes and spaces, and takes `0AP`, `OAP` and `0 AP` as the same |
| `<py> survey.py` | Lists books, pages, which pages have a printed text layer, and sha256 into `books.json`. Two to three minutes; opens only new or changed files after that |
| `<py> read.py` | Reads all that is not read yet, Kill Team 2021 first. Stop it at any time and start it again. `--only <part of a name>`, `--limit <pages>`, `--pages 37,54-56`. Raise `RULE` in it when a change of the reading should make every page be read anew (about 80 minutes). `--recount` reads no page: after a change of `bad_lines` it counts the lines not read again from the stored pages |
| `<py> measure.py rapid-v6` | Compares a reader with printed text layers. `--each 20` for a quick look, `--worn` for pages made to look like a poor scan |
| `<py> measure.py rapid-v6 --fresh <seed>` | A new draw of pages no earlier draw had, datacard pages and the rest apart |
| `<py> selftest.py` | 41 checks in about a minute, invented text only. Run it after any change here or in `books-env` |

**The exit code of `find.py`:** 0 found, 1 not found, 2 it could not search what was asked, with the reason on stderr. It never passes over a book in silence: one that has no folder, or lacks a page file, stops the run and is named (`read.py` reads what is missing; `--book` searches one other book meanwhile). The name of a copy searches the book it is a copy of, and a folder that `books.json` does not name is named but not searched. In a script of your own, join a book to its folder by `edition` and `book`, never by the PDF's file name.

The update files of Kill Team 2021 are not among these books. A search in their own text can miss a word whose first letter was torn off in the copy (WP-46: the dataslate, PDF page 6).

`read.py` uses two processor cores at low priority, refuses every network connection, and waits before a book while more than 75 per cent of the memory Windows may promise is in use.

## How a page is read

- **Printed text layer:** kept as it is. What the picture shows and the layer lacks is read and added under its own heading (some datacard tables are pictures on pages that do have text).
- **Everything else** is drawn at 300 dpi and read. That includes the layers that somebody's old OCR pass left behind, hidden under the scan or shown in Acrobat's `*Tahoma-26096` kind of font: nobody can say how good those are. **Every Kill Team 2021 book is such a scan.**
- A short token (`6"`, `4+`) is read cut tight, with a margin, and as the whole sign, because half a 6 reads as a very sure 0. If the readings disagree, its confidence is set to 0.5 or less.
- A slanted line is also cut out along its corners and turned straight, and the surer reading is kept.
- Pages longer than 1,200 points are drawn smaller to fit the card's memory. Their places are scaled back, so every `p0001.json` is at 300 dpi.
- **The printed page number** is given only where it stands at an edge of the page, or of near pages that agree with it. In a compiled book it can jump back; that is the book. Where nothing supports a number, `find.py` gives the PDF page alone.

## Lines that are missing

A wide line (more than 5 times as wide as high) that was found but not read is recorded. There are two kinds:

- Nothing in it was read with a sureness of 0.5 or more. It is left out of the text.
- It was read with less than 0.8, and as a scrap: **fewer signs, spaces not counted, than its width holds line heights.** A full line of print a thousand dots wide came back as `gde`. The scrap stays in the text. A table's header has as few signs, but is read surely. A row of plus signs (two thirds of its signs or more) does not count: it is a pattern printed in the margins of Kill Team 2024 pages.

What follows from it:

- The page's first line says `MISSING: N line(s) on this page could not be read`; `dropped_lines` in `pages.jsonl` has the number.
- Every such page is on `low-confidence.tsv`, those with the most lost lines first. Its columns: edition, book, page, confidence, numbers read below 0.8, long lines read below 0.8, lines not read. A long line (any other wide one) below 0.8 stays in the text, but may be nonsense.
- **What cannot be counted:** a line so blurred that the reader never finds it, a scrap read with a sureness of 0.8 or more, and anything that is not wide, such as a single value. "Not found" always means: look at the page.

In the full read of 24 December 2026, counted again from the stored pages the same day:

| Edition | Pages | Pages with lost lines | Lost lines | Pages with a badly read long line |
|:--|--:|--:|--:|--:|
| Kill Team 2021 | 3,915 | 84 | 440 | 83 |
| Kill Team 2024 | 2,475 | 89 | 196 | 30 |
| Kill Team 2018 | 2,124 | 33 | 115 | 15 |
| **All** | 8,514 | **206** | **751** | 128 |

Of the 751, 155 on 41 pages are scraps. Not every one is text: 212 are stripes in the scans of two back covers without a word on them, 94 stand in one assembly leaflet in seven languages, and 11 are the ruled lines of a blank sheet. **Print that stands upside down is not turned:** Kill Team Arena PDF 39 (43 lines) and some of the Rogue Trader Cards. 23 pages have five or more. `low-confidence.tsv` holds 2,224 pages in all.

Cutting along the corners stayed, because it reads more and `measure.py` was no worse. Against the old hidden layers, about 6,650 of 852,466 words are now missing, where it was about 7,400. On the 60 pages that had lost the most words, 13 lines are lost now, scraps not counted; a trial on these and four more pages lost 49 the old way. On clean tuning pages it found as many numbers as before (1,791 of 1,823), on worn ones two more. Never reading lines of different pages in one batch found slightly fewer numbers (1,787 of 1,823), so it was dropped. A reading can therefore still differ with the pages read beside it, **on a photographed page by up to a fifth of its words** (found by the reviewer on five pages, on which no number differed).

## How well it reads

Measured 23 December 2026 with the network refused, on 349 pages: 110 drawn at random in each edition, and every datacard page of two teams in each. The settings were tuned on another draw. The key is printed text only; for Kill Team 2021 that is the update files and team booklets, since its books have none.

| Reader | Words found | Words made up | Numbers found | Numbers made up | Pages a minute | Card memory |
|:--|--:|--:|--:|--:|--:|--:|
| **RapidOCR, PP-OCRv6 medium (chosen)** | 99.46 % | 1.57 % | **98.70 %** (5,988 of 6,067) | 6.53 % | 114 | 7.4 GB |
| docTR, FAST and PARSeq | 97.03 % | 3.75 % | 95.34 % (5,784 of 6,067) | 9.36 % | 75 | 2.3 GB |

"Numbers" are every number and every token like `3+`, `2"` and `4/5`. Of the 396 numbers made up by the chosen reader, 288 stand where the layer is empty: mostly print that is part of a picture, and some pictograms. The chosen reader by itself: Kill Team 2021 98.36 %, 2024 98.87 %, 2018 98.74 %; datacard pages 99.41 %; the 218 pages never seen while it was tuned 98.47 %; 94 pages made to look like a poor scan 98.73 % of the numbers and 97.95 % of the words. **It is below the 99 in 100 that WP-45 asked for.**

Two more had a quick look at 43 pages and were dropped: PP-OCRv5 server (94.96 % of the numbers) and docTR with ViTSTR (its output was unusable here; the cause was not looked for).

On real scans: the 48 values that WP-36 and WP-39 corrected by eye in the Kill Team 2021 books all stand in the text of their page (47 before the slanted lines were cut out).

What goes wrong, in order: the 0 of `0AP`, `0CP` and `0EP` is read as the letter O; distances written on a map, above all slanted ones, are missed; an inch sign is dropped; a pictogram becomes a lone `1`, `7` or `O`; two cells of a table are joined (a 4 beside a 3+ becomes `43+`).

**Kill Team 2021 gauges:** the circle is often read as the digit 0, so a Move of 3 and a circle is stored as `30`; the other shapes are left out.

### The second measurement, on unseen pages

24 December 2026, with the reader as it is now, `measure.py rapid-v6 --fresh 4518 --each 60`: 260 printed pages that no earlier draw had, read from their picture.

| Pages | Numbers found | Numbers made up | Words found |
|:--|--:|--:|--:|
| **120 datacard pages** (60 of 2024, 60 of 2018) | **98.99 %** (5,097 of 5,149) | 3.67 % | 98.97 % |
| **140 other pages** (20 of 2021, 60 of 2024, 60 of 2018) | **98.47 %** (1,478 of 1,501) | 4.46 % | 99.40 % |

The same draw read before the slanted lines were cut out gave the same numbers found, and 98.95 % of the words on datacards. Of the 140 other pages, the 20 of Kill Team 2021 are the weakest: **94.06 %** (95 of 101 numbers, too few to say much).

On 87 of the 120 datacard pages every number was found. **No Kill Team 2021 datacard is in this draw:** that edition's only printed ones were used while tuning (5 pages, 271 of 271), and its books are scans, which have no key. The 99.41 % above came from 19 pages used in tuning; plan on 98.99 %.

One file prints its bold text twice in the same place, which doubled its key; `measure.once` now counts such print once. Without that, the datacard figure of this draw was 98.13 %. The first table was made before that rule.

## The Kill Team 2021 data beside the books: `compare.mjs`

Lays every datacard of `data/kt21.js` beside its printed page and lists the places to look. It changes nothing and proves nothing.

`node compare.mjs --out <folder> [--data <kt21.js>] [--books <folder>] [--updates <folder>] [--team <factionid/killteamid>]`

| Option | Without it |
|:--|:--|
| `--out` | Has no default. `all.tsv` (every value), `differences.tsv` (all that is not `same`, what is worth the eye first) and `counts.tsv` go there. **Never into a repository** |
| `--data` | `data/kt21.js` of this checkout |
| `--books` | `KTDASH_BOOKS_TEXT`, else `books-text` under `KTDASH_WORKSPACE`, else under `G:/Claude Code Environment` |
| `--updates` | `Kill Team 2021/Kill Team 2021 Errata and FAQs` in the same workspace |
| `--team` | All teams. Both ids: `IMP/HC` is Hunter Clade, `TAU/HC` is Hunter Cadre |

All 52 teams take about six seconds. The test, `tests/kt21-compare-books.test.ts`, needs no book.

**How it finds a value.** The cards of every book have the same measures, so a value is found by its distance from the label APL. The labels vote for that place, because any of them can be misread. A card is recognised by the operative's name and at least half of its weapons' names (or, where a card refers to other pages for the rest, half of the weapons the card has), then by the most weapon names and the most keywords, never by its stats. The first book of a team decides; a second scan is read only where the first differs, could not be read or has no card.

| Verdict | When |
|:--|:--|
| `same`, `differs` | The value was found at its place, number and shape were both read, and they agree or not |
| `not read` | The card was found, the value was not. With the mark `nothing there`: the data has no rule, and not even the printed dash was read |
| `no page` | No card was found |
| `shape not read` | The number (or the rule's name) agrees, the gauge shape beside it is missing. All other rules of that weapon agree |
| `scans differ` | Two scans disagree and one agrees with the data. Both pages are named |
| `borrowed card` | A keyword line that differs only because the card is another team's (four fire teams of Inquisitorial Agents) |
| `name differs` | The card, weapon or profile was found only by a near name: a misspelling in the data, an added AGENT, or a misread letter (`lon` for Ion) |
| `not in the weapon table` | A weapon of equipment or a psychic power that the card's table does not list. Its values are not compared |
| `no value` | The data has `-` |

| Mark | Means |
|:--|:--|
| `operative` | An update file names the operative or the weapon: file and page are in the last column |
| `team` | An update file speaks of all operatives of the team ("all friendly ... operatives" does not count: that is the text of a ploy) |
| `doubtful` | The reading had a sureness under 0.8, or the page has lost lines |
| `near spelling` | The keywords that differ are nearly alike. Often the skull printed after a team's keyword, read as an O |
| `other book` | The card was found in none of the team's own books, but in another |

**Short and long names of rules** that are taken as the same:

| Data | Page | Data | Page |
|:--|:--|:--|:--|
| `Bal` | Balanced | `Rng` | Rng, Range |
| `Fus` | Fusillade | `Sil` | Silent |
| `Hvy` | Heavy | `Tor` | Torrent |
| `Ind` | Indirect | `Combi-Boltgun`, `Combi-DWBG` | Combi* |
| `Lim` | Limited | `Kombi-Shoota` | Kombi* |

A `*` before or after a rule and a page reference such as "(pg 54)" are left out. **Forgiven readings, and no others:** a circle read as `0`, `O` or a circle, joined or apart; two cells joined, when they split in one way.

### Measured on what was already known

The script was committed first, then run on the data as it was before two packages that corrected it by eye, and not changed afterwards (24 December 2026):

| Data before | Keyword lines named | Weapon values named | Weapon names | All `differs` of the run | Of these with no update page |
|:--|--:|--:|--:|--:|--:|
| WP-36 (`7c631de`) | 15 of 15 | none to find | none to find | 245 | 87 |
| WP-39 (`823e590`) | 16 of 16 | 4 of 4 | 1 of 1 (`name differs`) | 230 | 75 |

**36 of the 36 it can see, each with the right value of the page.** 25 of the 35 `differs` among them stood in the first group, without an update page; 10 had one, although the update was not the reason: the first group alone is not enough. Outside what it can see: five keyword lines where only a space after a comma was missing, two weapon marks and two texts. These 36 were found by people on pages they had opened, so the figure says nothing about faults of a kind nobody has looked for.

### What it does not do

- **It is never the proof.** A difference is a place to look: the data follows the errata and the dataslate, which outrank the card. "Same" on a scan can still be a misreading that happens to agree.
- **"Same" means the printed card, not the card after an update.** A value that an update has changed, and the site has not, comes out as `same`.
- One column of a weapon's rules that could not be read still counts as `same` when all rules of the data stand in the other. A keyword line that could not be read puts the whole card in doubt.
- Case, spaces and punctuation are levelled before anything is compared.
- It does not read abilities, unique actions, ploys, equipment, Tac Ops or any other text, nor who may take which weapon.
- It does not say when a card has a weapon that the data lacks: it goes through the data, not through the page.
- An update page beside a difference says where the name stands, not that the update explains it.
- The gauges other than the circle are mostly not in the text, so a wrong triangle, square or pentagon is `shape not read`, not `differs`.
- Strike Force Justian and Apprehend the Prisoner have no printed page here. Three replaced teams ("Outdated") have the Compendium only.

## The whole-book check: `check.mjs`

Holds every value of the cards in our data against the printed cards and makes three things: a list of the places where they disagree, each with a small picture cut from the page; a list of all it could not compare; and a count of what agreed. It changes nothing. It knows Kill Team 2024 and the stat lines and weapon lines of Kill Team 2018 (a chapter of its own below: "Kill Team 2018").

`node check.mjs kt24|kt18 [--data <pack>] [--team <id>] [--out <folder>] [--settled <file>] [--faults <file>] [--no-cuts]`

| File | What it does |
|:--|:--|
| `check.mjs` | What all editions share: which fields of the pack count, the sum, what the editor settled, the lists, the exit code. It starts the two Python parts itself |
| `words.py` | The words of every PDF with their places, into `books-check/_words/`. A PDF is read again only when its bytes change |
| `cards24.mjs` | From words to cards, which file has which team, and the comparison. `BOOKS24` names the file of a team by a part of its name |
| `cards18.mjs` | The same for Kill Team 2018: datasheets and weapon tables, which book counts for which faction (`BOOKS18`), the publisher's updates (`UPDATES18`), keywords that one page gives to other datasheets (`GIVEN18`) |
| `cuts.py` | The cuts and `look.html` |
| `sources24.json`, `sources18.json` | Who made each file (below) |

**On older data:** `git show <commit>:data/kt24-ktdash.json > old.json` in a scratch folder, then `--data old.json` and an `--out` of its own (for 2018 `data/kt18-battlescribe.json`). It shows whether the tool would have named what was mended since.

**What it reads.** The publisher's PDFs in `Kill Team 2024/`, and from J: the Nemesis Operatives dossier (a scan, taken from `books-text`; its values have the mark `scan`). The Kabalite Archsybarite has no datacard in the publisher's file, so he is not compared. The card counts. **The update log in the same file is left out,** from the page headed "UPDATE LOG" to the page headed "... OPERATIVES" (or the end): it prints changes, struck-out sentences among them, and nothing may agree with those. `counts.json` names the pages left out of each file.

**Before a rule is changed, look for the operative in the log of the same file.** What is struck out there is gone, what is coloured is new, and **a card can be older than its log**: then our text can follow the log and be right where the card differs.

**Who made the files.** What agrees with a fan's file is no proof, so nothing is compared with one. `sources24.json` has a row for every file, 76 of them, known by its sha256 and not by its name:

| Files | Teams | Publisher's | How we know |
|:--|:--|:--|:--|
| 72 PDFs in `Kill Team 2024/`: team rules, mission packs (Lieutenant Titus too), universal equipment, update logs, lite rules | each its own; the packs: NPOs, Titus | yes | Windows keeps with each file the address it was downloaded from: the publisher's download site. Same typefaces in all of them |
| `Kill Team - Nemesis Operatives - Dossier [300dpi scan].pdf` (J:) | Nemesis operatives | yes, **as a scan** | The printed book with covers and page numbers. The file was passed on by others, so it is the weakest of the sources |
| `Kill Team - Strike Force Variel - EN.pdf` (J:) | Strike Force Variel | **no** | "Made by Compi" up the side of every page, drawn with Inkscape. Its 134 values are not compared: `only a fan-made file` |
| two `-Core Reference Sheet` PDFs | none | **no** | A Google document printed from a browser, without imprint or download address |

**A new or changed file has no row, and the run ends with 2 until it has one.** Look at its first and last pages, the page edges, the file's properties and its download address (`Get-Content -Stream Zone.Identifier <file>`), then add `file`, `sha256`, `maker` (`publisher` or `fan`) and `how`. In doubt, it is not the publisher's.

**What comes out,** in `G:/Claude Code Environment/books-check/kt24/`, never in a repository:

| File | What |
|:--|:--|
| `look.html` | For the eye: site value, book value and the cut, the same difference in one team once, with a cut for every operative. Opens from the disk |
| `numbers.json` | The number of each entry, by its place. **A number stays with its place from run to run in the same folder**, whatever else comes or goes; gaps are entries that have gone. In another folder, or without this file, the numbers begin anew |
| `differences.tsv` | The same, one line for each place |
| `not-compared.tsv` | What it could not compare, with the reason and how many values the line stands for. **Read it too: it is not small** |
| `agreed.tsv`, `settled.tsv`, `counts.json` | What agreed, with both values and its page; what is settled, by whom and why; the numbers for each team, the names that agree but for a word of the team's name, the log pages left out, and the actions with a price that only a text of ours names |
| `text-numbers.tsv` | A weaker list: numbers in rule texts that stand beside no equal neighbouring word in the team's file. A wrong number that stands beside the same word elsewhere is not named. The last column says that the number stands in the update log too: then our text can be the newer one. **It does not say whether the number is struck out there or new:** look |

**Where the lists may go:** nowhere inside a repository, whatever link leads there, except `books-check/` and `wt/_scratch/`. `words.py` refuses the same for the text of the PDFs. **A script of your own that keeps pages or words writes them there too, by a full path, never beside itself or into the folder it is started from;** and a commit takes files by their names, never `git add -A`. A test and `kt-app/.gitignore` hold the folder of the tools clean. `look.html` is made for a computer or an iPad; on a phone its cuts are too small to read.

**Exit code:** 0 no open difference, 1 there are differences, 2 it could not run whole: a PDF is missing, there twice or without a row in `sources24.json`, a Python part failed, the sum does not come out, the pack has a field that `FIELDS` in `check.mjs` does not know, or `settled.json` or `faults.json` is missing or broken.

**The sum.** How many values there are is counted from the pack alone. Agreed, different, settled and not compared must together be that number, team by team. "One value" is a name, a stat, a base, a whole keyword line, an action's AP, and for each weapon profile its name, Atk, Hit, Dmg and its whole rules cell. What stands only on the page is listed and counted apart.

**What the editor decides** lasts in `Planning/book-check/`, which this tool reads and never writes. One row: `edition`, `at` (the path in the pack, last column but one of the list), `site`, `book`, `file`, `page`, `who`, `why`.

- `settled.json`: no fault. The place moves to `settled.tsv`.
- `faults.json`: a fault, seen on the page. The place stays, with the mark `fault, seen`.
- A row counts only while both values are as written. The run says which rows are open again, mended, or no longer needed.
- A table of the book whose rules were not read (`rules not read`) shows our own text of that weapon as the site's value. So it can be settled by a row, and the row is open again once our text changes.
- No sentence of a book stands in a row: the one under a table that explains its starred rule is left out of the book's value.

| Mark | Means |
|:--|:--|
| `near name`, `spelling`, `label` | The line was found by a near name, or an operative's name has a word more or less than the card (only the words of the team's name may be left over, and VETERAN for Deathwatch); only a hyphen, a space, "&", an accent or a plural differs, in a name or a keyword; only one side has a word in brackets |
| `only on the page` | The page has a card, weapon, weapon table or action that the site lacks |
| `only on the site` | A choice of ours adds a Wound, and no rule of the file does |
| `a text of ours names it` | With `only on the page`: the site lacks the action or the weapon's numbers, but a text of ours speaks of it |
| `equipment` | Held against the equipment of the team. For an operative only where a sentence of his card names the weapon; else not compared |
| `borrowed` | Another team's card (Inquisitorial Agents), its first keyword replaced by INQUISITORIAL AGENT |
| `universal`, `the card says: improve the Hit` | Held against the universal equipment, because the card only refers to it; and a sentence of the card changes that value, so the site can be right. The cut shows that sentence. A Hit that equals the table is on the list too: then the rule was forgotten |
| `on a card of its own`, `footnote` | The action stands on another card of the file; a small raised figure was taken off |
| `our list: ...` | The place also stands in one of our own lists of corrections, with the page seen then |
| `printed as CONTROL` | A Nemesis operative, which has Control in the place of APL |

### Measured

31 December 2026, on the data of 2db907c (14,140 values): **12,810 agreed, 212 differ, 23 settled, 1,095 not compared** (799 of these because no book here has the team's card, 134 because Strike Force Variel has only a fan-made file, 42 because the publisher has no card of the Archsybarite), and 34 more lines outside of the sum, 33 of them for what only the page has. A full run takes about 70 seconds from nothing, 47 to 81 when the words are there (it depends on what else the PC does), 3 with `--no-cuts`.

- **Reading:** 20 cards drawn at random (seed 150124), 457 values against the page as a picture: 457 right, none wrong; two more draws after later changes (seeds 310712 and 418553), 440 and 417 values: all right. The scanned tables of the Nemesis dossier, all 202 values: at first 2 names cut short, mended; then 198 right, 4 left as not read, none wrong.
- **Planted faults:** 400 numbers changed by 1, three times (seeds 771234, 612031 and 905217): 1,111 named, 89 on the second list, none lost. Every place of a kind, one at a time: a word missing in or added to an operative's name, equipment weapons taken out or given to an operative whose card does not name them, prices of actions taken out, a Wound that no rule gives; lost is only what stands below. Of 17 other kinds, up to 40 each (all where there are fewer), twice, lost is only what stands below.
- **Faults that were there:** on the data from before WP-145 all 12 mended places and all ten keyword lines are named.

### What it does not do

- **Conditions inside rule texts are not compared.** The Brood Brothers' Vox-Operator lacked "once per turning point" in his Jam, and no list names that. `look.html` says so at its top.
- **It is never the proof.** The eye on the page is (M46). "Agreed" can also be a fault that book and site share, and a value that a sentence of the card changes.
- **Not measured at all:** whether a weapon is ranged or melee, the CP of ploys (the cards print none; `counts.json` says how many of ours are not 1), names of ploys, equipment and choices, who may be in a team, and which operatives Inquisitorial Agents may borrow.
- **Lost in silence:**
  - an operative that Inquisitorial Agents borrow and the site lacks; an operative of `SPEC-AMB` that the site lacks, for the cards of those packs answer to `SPEC-NPO`
  - an action of the whole team (Burrow, Turn, Sprint, Markerlight) that one operative or the rules of the team lack, while another place of ours has it
  - the three actions of the Titus cards, whose price no card prints: missing whole, or without its AP
  - a word of the team's name that is missing in an operative's name or too much in it ("Mandrake Warrior", "Warrior")
  - a star on a rule or a name, which is levelled: that `Poison*` has lost its star
  - a rule without a price, a ploy, or an item without a weapon, when it is missing whole
  - an equipment weapon on the wrong item of ours
  - the same operative twice in a team, and the same action twice on one operative, each under an id of its own (under the same id the run ends with 2: counted twice)
  - a name in the wrong letter case
  - a team or an operative for whom no book is here: nothing about them can be named
- **A team that the books have and the pack lacks** is on no list. The end of a run says so, one line for each.
- **What a card only names in a sentence** is found for one kind: "can use" or "can perform" a grenade, on a card that refers to universal equipment; the grenade may stand in the universal equipment or in the team's own. **Not caught:** any other action or weapon of equipment or of the team's rules that a sentence gives to an operative (such as Sanctification Orb or Clawed Charge; `counts.json` names those with a price of their own), a grenade worded in another way, and one on a card that speaks of faction equipment alone.
- Six NPOs of one name in several mission packs are compared with all of them; a value on which the packs disagree is not compared.
- It never judges the wording of a rule, which weapon belongs to which choice, or what a star or a dash means.

### Kill Team 2018

`node check.mjs kt18`: for every model its name, M, WS, BS, S, T, W, A, Ld, Sv, Max, its invulnerable save and its keyword line (13 values); for every weapon the name that stands on the card (1), and for each of its lines name, range, type, S, AP and D (6). A and AP are compared as the card prints them. Where the name on the card and that of its only line are one, they are one entry for two values. A name of ours for several ("Frag and krak grenades", "Pair of lightning claws") agrees when each part of it is a line of the book; a plural is no difference, here and in the name of a line. "PSYKER (Aspiring Sorcerer only)" counts for him alone. Points, wargear options, specialists and the wording of rules are not measured. Everything above holds for it too, but for what is said here.

**What it reads.** The pages as they stand in `books-text/kt18`, for a third of them are pictures. A page that was not read, or a PDF of another size than the one that was read, stops the run. What was read from a picture carries its sureness in the list, and below 0.80 it is not compared. **On a picture a dash can be read as a sure `1`:** a mark less than half as high as the figures of its row counts as not read. A figure counts only under its own heading; a missing one is never filled from beside it.

**Which book counts.** For each model the newest book of this row that prints it; for a weapon line the lists that go with its datasheet, then the older books of the row (mark `line of an older book`), unless a newer one has an unused line whose name begins ours or is begun by it: then it is not compared. `NAMED18` joins a name of ours with the other one that the book prints (the grav-cannon, mark `other name`). Confirmed by the editor on 31 December 2026.

| Faction | Books, newest first |
|:--|:--|
| Adeptus Astartes | Pariah Nexus; Annual 2019 (Janus Draik, Neyam Shai Murad); White Dwarf July 2019 (Eisenhorn) |
| Deathwatch | Pariah Nexus, its own sheets first, then those of Adeptus Astartes; White Dwarf July 2019 (Eisenhorn) |
| Necrons | Pariah Nexus |
| Adepta Sororitas | Annual 2019 |
| Chaos Daemons | Annual 2019; White Dwarf July 2019 |
| Heretic Astartes | Annual 2019 (Chaos Space Marines); Elites; Commanders; Core Manual |
| Kroot | Annual 2019; White Dwarf January 2019 |
| Servants of the Abyss | Annual 2019; White Dwarf September 2019; "Out in the Field", November 2018 |
| Adeptus Mechanicus | Annual 2019 (guests, X-101, Daedalosus, UR-025); Elites; booklet Theta-7; Commanders; Core Manual; White Dwarf July 2019 (Eisenhorn) |
| Astra Militarum | Annual 2019 (guests); Elites; White Dwarf February 2019 (Severina Raine); Commanders; Core Manual; White Dwarf July 2019 (Eisenhorn) |
| Asuryani | Annual 2019 (Amallyn Shadowguide); Elites; Commanders; Core Manual |
| T'au Empire | Annual 2019 (Dahyak Grekh); Elites (its own sheet of the Kroot Carnivore too); Commanders; Core Manual |
| Genestealer Cults | Elites; booklet Starn's Disciples; Commanders; Core Manual |
| Orks | White Dwarf December 2019 (Da Red Gobbo); Elites; Commanders; Core Manual |
| Death Guard, Drukhari, Grey Knights, Thousand Sons, Tyranids | Elites; Commanders; Core Manual |
| Harlequins | Commanders; Core Manual |
| Adeptus Custodes | Elites |
| Elucidian Starstriders, Gellerpox Infected | Rogue Trader Rules; Rogue Trader Cards |
| Sisters of Silence | White Dwarf 2020 |
| Unaligned | White Dwarf 2020 (The Archivist); Annual 2019 (Ambull, Borewyrm Infestation); White Dwarf November 2019 |

Above the books stand the publisher's updates of August 2019, each for the book it names only: nine rows in `UPDATES18`, each seen on the page (mark `update August 2019`; the cut shows the update). The file named "errata v1.0" has most of them printed in already.

**Pages that say something about cards printed elsewhere.** The editor's table of 31 December 2026, each page seen as a picture (PDF pages). Searched for more: every page of the 22 books and updates, for sentences that give, add, change or take away a keyword. Apart from these pages such sentences stand only on a datasheet itself, where wargear or a choice of the player gives the keyword.

| Page | What it does | The tool |
|:--|:--|:--|
| Elites 24 | KABAL, WYCH CULT and HAEMONCULUS COVEN for five older Drukhari datasheets | **Counts it:** `GIVEN18`, mark `keyword given on another page`. A card that lacks the keyword is named, with this page and its cut |
| Elites 18; Pariah Nexus 61, 99 | The player's choice of a sub-faction is one keyword more | A card of ours that carried one would be named: the choice is the player's |
| Elites 20, 23, 24, 27, 28, 29, 31 | Who cannot be drawn from a sub-faction | Silent: wording of rules |
| Elites 14 | Wargear the book does not print keeps the rules of the Core Manual; the points are those of Elites | Counts the first (`line of an older book`). Points are not compared |
| Core Manual 186 | A Genestealer may have the faction keyword of the Genestealer Cults | Not compared: that model is on the second list |
| White Dwarf January 2019, 3 | A Kroot Carnivore may have the faction keyword of the T'au Empire | Counts the T'au sheet of Elites. The faction keyword is silent |
| Pariah Nexus 62 | Adeptus Astartes as Deathwatch: faction keyword, an ability, points | Counts the sheets of Adeptus Astartes for the Deathwatch. Faction keyword, ability and points are silent |
| Update of the Core Manual, 2, 3 | Keywords of the two Fire Warrior sheets; specialists, options, abilities; ADEPTUS ASTARTES for two Deathwatch models, which Pariah Nexus 62 no longer gives | The Fire Warrior keywords are printed in our copy and count. The rest is silent |
| Update of Elites, 1 | Specialists, options, one ability; numbers of the Wrack and the plague spewer | The numbers count (`UPDATES18`). The rest is silent |

**Who made the files:** `sources18.json`, 28 of them: 24 the publisher's, 2 by fans (they never decide), 2 for another game. The Rogue Trader Cards are a poor picture and read badly; no value of a run comes from them, for the Rules of the same box stand before them. "Kill Team - Daemons" is the weakest: somebody set its text anew. It counts for Eisenhorn alone, whom no other book here has; look at a difference of his with that in mind.

| Mark | Means |
|:--|:--|
| `label` | The same line in other words: "(shooting)" for "(ranged)", "long" for "long range" |
| `other name` | The book calls this weapon otherwise, and `NAMED18` says so |
| `twice on the site` | The team has the model twice |
| `line of an older book` | The book that counts for the model lacks this weapon line, an older one has it |
| `keyword given on another page` | The datasheet does not print the keyword, a page in `GIVEN18` gives it |
| `only on the page` | A model, a weapon line, or one line of a weapon that the site lacks, **or has under another name**: look for it before it is called missing |

**Not compared, and why:** twelve named Commanders, sold on a card, of whom there are pictures only; the four Space Wolf models that no book gives a row; the Genestealer of the Genestealer Cults and the Exalted Sorcerer on a Disc, without a datasheet of their own in the books of their faction; a save that hangs on a condition (a shield, a phase); two lines of one table with the same name; what was read too unsurely; a line of a shared list whose name only begins one of ours and whose values are the same ("Hyperphase glaive" and our "Hyperphase glaive and tachyon arrow"). **Points, wargear options, specialists and abilities are not compared at all.**

**A line of a shared list that a model has in a table of his own** (the aeonstave of the Chronomancer) is not "only on the page", when its name without the label and its five values are the same.

**Measured,** 31 December 2026, on the data of f58d9c6 (23,659 values): **21,938 agreed, 129 differ (116 lines), 1,592 not compared** (1,200 of these because the tool has no datasheet for the model). 42 to 60 seconds with the cuts, 2 to 6 without.

- **Reading:** three draws (seeds 180771, 181231 and 190443), 48 datasheets and 31 weapon tables, 2,555 values against the page as a picture, in the last one every weapon name, keyword line and save too: none wrong. The first draw found one printed line that had not been read, in silence (two values in one piece); mended, and a name without values is on the second list now.
- **Older books:** for every weapon line taken from one (they are 56) no other book of the faction prints other values.
- **Planted:** 400 numbers changed by 1, four times (seeds 181301, 181302, 190881, 190882): 1,480 named, 120 on the second list, none lost. Every stat, Max, save, range, type, S, AP and D of the pack, all of them one after the other: none lost. Every weapon name on a card replaced by another of the team (1,993): none lost but "Lightning claw" and "Pair of lightning claws". Each keyword that the book gives to one model only, given to the others or taken from him: all named. Every keyword of the editor's table, given to each model of its factions that lacks it and taken from each that has it (1,084 places): none lost but the keyword of the faction. 77 faults in the tool itself: each turns a test red.
- **Faults that were there:** of the 16 numbers that WP-149 mended, 14 are named in the older data and agree in the new; the other two are a Space Wolf's, whom no book prints. Of the saves, stats, names and keyword lines mended since 28 December every one that can be compared is named, but for one keyword (below).

**Lost in silence:**

- how many of a weapon a model has ("Lightning claw" for "Pair of lightning claws", "Killsaw" for "Two killsaws", "Rending Claw" for "Rending Claws"), and a weapon, one of its lines or a keyword that stands twice
- a model that has lost all its weapons, when others of the team have them
- a weapon that one model lacks, while another model of the team has it; **a weapon on a model that may not carry it**, when the lists of his book have it. Who may carry what stands in sentences
- the same for one line of "Frag and krak grenades" and of other weapons that the books print as lines of their own: missing for one model, it is not named
- a weapon that the whole team lacks, when its line also serves another weapon of ours ("Lightning claw" and "Pair of lightning claws", "Power sword" and "Power sword and shuriken pistol")
- a word of a model's name that stands in the title of its datasheet ("Ranger Alpha" for "Skitarii Ranger Alpha")
- the letter case and the accents of a name
- the keyword of the faction, on the site or missing there: the books print it on a line of its own. So is ADEPTUS ASTARTES on a card of the Deathwatch whose datasheet is printed for that faction
- a model that the Deathwatch lacks, when Pariah Nexus prints it for Adeptus Astartes alone; a line of their shared lists that only one of the two has stands on the second list
- two models or weapons of which one should be the other, when both stand in the book with the values given

## Pictures out of the PDFs: `pictures.py`

Pulls every picture a PDF holds, at its own size, with its transparency, in sRGB, as PNG. The PDFs are only read, and nothing goes to the web. **No picture goes into a repository from here:** all of it stays in `G:/Claude Code Environment/books-pictures/`. The one exception is a picture that the owner has picked, made with `site_picture.py` or `card_picture.py` (both below).

| Command | What it does |
|:--|:--|
| `<py> pictures.py` | Both folders of free PDFs in full (`Kill Team 2024/`, `Warhammer 40,000/`). Stop it at any time and start it again: a second run pulls only what is missing or changed |
| `<py> pictures.py --only nobz` | Only books with that in their name. The rule books on J: are looked at only this way; there a picture that covers the page (a scan) is listed, not written |
| `<py> pictures.py --wanted CHAOS` | Only the pages of the magazines on J: that a list of `magazines.py` names (next section). Not together with `--only`. A page-sized picture is written here too |
| `<py> selftest_pictures.py` | 43 checks in about 45 seconds, invented pictures, pages and issues only. Run it after any change here or in `magazines.py`; `<py> selftest_pictures.py magazines` (or `pictures`) runs one part |

| In `books-pictures/<source>/<book>/` | What |
|:--|:--|
| `p0013-11.png` | PDF page 13, the 11th picture the page draws. Pictures that are left out are counted too, so the number never moves |
| `pictures.jsonl` | One line for each picture of 300 pixels or more: PDF, sha256, page, number, size, `transparent`, `mirrored` and `turned` (how the page shows it; the PNG is as stored), `colour` (how it was made), `copy_of`. The last line is the book's own, with how many were smaller |
| `sheet-1.jpg` ... | Every different picture of the book, 50 to a sheet, with page, number and size. `=` names the earlier book that has the file. Near-plain textures and long strips stand at the end; now and then a cropped figure is among them |

`<source>` is `kt24-free` or `wh40k-free`; `kt18`, `kt21` or `kt24` for a rule book on J:; `white-dwarf`, `visions` or `weekly` for a magazine. Of a magazine the last line of `pictures.jsonl` also says which pages were gone through (`looked`): only those are counted.

- **Left out:** pictures under 300 pixels on the longer side (counted), and exact copies within a source (listed). Nothing else: not page-sized pictures, some of which are photographs. The counts at the end add up to the pictures found.
- **The colour trap.** Most of these pictures are CMYK without a profile. Shown without a print profile, blues and greens come out neon; and Pillow turns every CMYK JPEG it opens into its negative, unless it was stored inverted, which these are not. So each is converted with the profile (Coated FOGRA39) both ways, and the one nearer to pdfium's own picture is kept. More than 25 of 255 apart, pdfium's picture is used, and its line says so.
- **A clear ground is no sign of a photograph.** Painted art and computer-game renders stand in these PDFs cut out in the same way, often sharper than the miniatures. A photograph of a miniature shows its base, or the same model stands with its base on another page.
- The miniatures were photographed on white, and their half-clear edges hold some of it: a thin pale rim can show on a dark ground. That is in the PDF.
- Raise `RULE` in it when a picture would now come out otherwise. A PDF replaced under the same name is pulled again by itself, and so are the books with copies of its pictures. The folder of a PDF that is no longer there stays.
- `KTDASH_PICTURE_SOURCES` and `KTDASH_BOOKS_PICTURES` move the sources and the output, for the self-test.

### A picked picture for the site: `site_picture.py`

```text
<py> site_picture.py "<pulled png>" --frame 480,700,1200,800 --to "<new jpg>" --sheet "<scratch png>"
```

Cuts the frame (x, y, width, height in the pulled picture's own pixels) onto the ground of a card, scales it to 900x600 and saves a JPEG without notes in it. The same frame gives the same file, byte for byte (Pillow 13.0.0). `--sheet` draws what the site shows of it: the card on a phone, on an upright iPad and on a wide screen, and the picture beside a description on a wide screen. It refuses a frame that is not 3:2, that reaches outside the picture or is under 900 wide, a result over 200,000 bytes, a quality outside 80 to 95, and a target that exists: a phone keeps the old picture under an old name. `--turn 4` straightens a crooked photograph before the cut: degrees clockwise about its middle, at most 10 either way (a minus turns the other way). The picture keeps its size and the frame counts in the turned picture; a frame that reaches into an empty corner is refused. `--quality` is 90 unless you say otherwise; take 85 or 80 only for a picture that is too large.

```text
<py> site_picture.py --table site-pictures.json
```

`site-pictures.json` lists the pictures of kill teams, factions and single operatives in use, and `--table` makes them all again: for each row it checks the source's sha256, cuts the frame (or takes a finished picture whole) and compares the result with the row's sha256. A missing file is written; one that is there is only compared ("same"), never written over. A difference, a missing source or a refusal names the row and ends with exit code 1. The last line is the count. For a new row, write any `sha256`: the table names the right one.

| In a row | What |
|:--|:--|
| `file` | The picture, under `img/portraits/` |
| `shows` | Every kill team, faction or operative that shows it: edition, id (an operative: `<team>/<operative>`, in KT21 as in `portraitRenames`), the picture it had before (`was`) and that file's sha256, both `null` where it had none. The old file stays |
| `number` | Its number on the sheets the owner picked from, or `null` |
| `book` | The download, book or magazine issue, as the credits name it; a list when there are several |
| `painter` | Only where a book names who painted the model: the credits name them too |
| `source`, `sourceSha256` | The pulled picture, under `books-pictures/` (`KTDASH_BOOKS_PICTURES` moves it). Its name is the PDF page and the picture's number |
| `turn` | Only in a row whose photograph was straightened: degrees clockwise, before the cut |
| `frame`, `quality`, `sha256` | How it was cut and saved, and the result |
| `kind` | Only `"whole"`: `source` is a finished picture (a PNG in RGB) that the owner has seen. It is saved as JPEG at its own size: no `frame`, no `turn` |
| `from` | In a `whole` row, and in a frame row whose source was joined from several pictures: the issue or book, PDF page and picture number it was made from (`null` where there is no number); a list when there are several |
| `also` | Only in a `whole` row: a picture of the site that a part of it comes from |
| `note` | In the same rows: what was done to the photograph besides the new ground |

### An operative's picture for its card: `card_picture.py`

The standard since 31 December 2026: the whole model with a little of the top of its base, in the shape of the card's window (152 to 140), on the ground of the Kasrkin pictures. `site_picture.py` stays for kill teams and factions.

| Command | What it does |
|:--|:--|
| `<py> card_picture.py --fill card-pictures.json --to "<scratch>"` | For new rows: places the model by its mark `foot` and writes `frame`, `size` and `sha256` where they are missing |
| `<py> card_picture.py --sheets card-pictures.json --to "<scratch>"` | Old beside new, as the card draws them, for the owner's phone: only rows he has not seen |
| `<py> card_picture.py --table card-pictures.json` | Checks each source, makes the missing files in `img/portraits/CARDS/`, and compares and measures every one. Refuses a row without `seen`, and never writes over a file. `--to "<folder>"` makes them elsewhere, seen or not: take an empty folder |
| `<py> selftest_cards.py` | 68 checks with drawn models and planted faults. `KTDASH_SCRATCH` names the folder it may write in |

A fault names its row and ends with exit code 1. Limits, in hundredths of the window: tip 2 to 6 from the top, sides 3 or more and within 2 of each other, soles at 93 to 97, model at least 90 high. A long weapon or a wide model sets the size by its sides, and its tip may then stand lower. At most 720 wide, never enlarged, under 130,000 bytes.

| What | How it is known |
|:--|:--|
| Tip, sides, height of the model, lower rim of the base out of sight | Measured, by the clearness of the cut-out or of its `mask` |
| The soles | **Not measured.** `foot` is a mark set by eye on the source: the lowest sole, or the lowest line where the rock or stand that carries the model meets the top of the base. Never the front edge of the base. Everything else rests on it, and a wrong mark can pass |
| A source with no clear ground and no mask, or a model that touches the source's edge | Refused |
| A tip or a pale part the cut-out itself lost | **Not measured.** White paint goes with a white page: lay each cut from a white ground beside its source, enlarged, all the way round |
| The right model and weapon, a ragged edge, a scrap of a neighbour | **Not measured:** looked at beside the page |

Beside the fields that `site-pictures.json` has too, a row of `card-pictures.json` holds: `operative`, `team` and `edition` as the sheets print them, `page` (the PDF's), `foot`, `size`, `seen` (the owner's words, with the date and the decision), and where needed `mask` and `maskSha256`, `label` and `note` (a line on the sheet) and `other` (a second pair on the sheet, where a card of another edition showed another picture).

## Magazines: `magazines.py`

Finds the pages of the White Dwarf and Warhammer Visions issues in `J:/40k/Magazines/White Dwarf/` that name a faction or a model, so that only those are pulled: whole issues would be about 70 GB, mostly other games, backgrounds and art. The issues are only read. **Nothing of a magazine goes into a repository:** no page, picture or text, not in a test, a commit message or a report. The one exception is a picture that the owner has picked, made with `site_picture.py` or `card_picture.py` (both above). An issue number, a page number and a size are fine.

| Command, in this order | What it does |
|:--|:--|
| `<py> magazines.py --read` | Counts how often each name of its list stands on each page of 405 issues: White Dwarf 284 to 527, Visions 1 to 30, weekly 1 to 131. Nine to eleven minutes for all. Stop it at any time and start it again; a second run reads only what is new. It ends with exit code 1 as long as a page does not load: `visions-003`, pages 197 to 204, are damaged in the file, and no others |
| `<py> magazines.py --list CHAOS` | Ranks the pages for one key into `wanted-CHAOS.json`. Says how many pages name it, why some are left out, and of which issues a limit cut pages off |
| `<py> pictures.py --wanted CHAOS` | Pulls the pictures of those pages |
| `<py> magazines.py --sheets CHAOS` | Draws the large ones of a fitting shape (900x600 or more, not much higher than wide), best pages first, 50 to a sheet |

**Keys.** Factions: `CHAOS`, `AEL`, `TAU`, `TYR`, `VOT`, `IMP`, `ORK`, `NEC`. Models: `daemonette`, `plaguebearer`, `black-shield`, `deathwatch-terminator`, `deathwatch`, `cultist`, `sister-heavy`, `tactical`, `plague-marine`, `blue-horror`, `brimstone`, `sniper`, `gretchin`, `ripper`, `gadriel`, `chairon`, `loota`, `deathleaper`, `dalathrust`, `twinflame`. A name added to the list in the script makes every issue be read again.

| Option | Meaning |
|:--|:--|
| `--list ... --pages 100 --per-issue 8` | The limits; these are the defaults |
| `--list ... --around` | The page before and after each too, and pages without a large picture |
| `--list ... --old` | White Dwarf 284 to 399 too |
| `--list ... --scans` | The ten scanned issues too: `wd-500`, `wd-508`, `wd-520` to `wd-527` |
| `--sheets ... --from 600` | Any shape with that many pixels or more on the longer side |

| In `books-pictures/` | What |
|:--|:--|
| `magazines/pages.jsonl` | One line for each page: letters, pictures, large pictures, and how often each name stands on it. **No text of a page is stored** |
| `magazines/wanted-CHAOS.json` | The list: `{source, book, path, pages}` for each issue. It may be written by hand, under any name |
| `magazines/sheets-CHAOS/` | The shortlist sheets |
| `white-dwarf/wd-468/`, `visions/visions-018/`, `weekly/weekly-007/` | The pictures, as above |

- **How a page is ranked:** the times it names the faction (at most 5), 3 more if "kill team" stands on it or beside it, its large pictures (at most 3), 1 less for every other faction named. For a model nothing is taken off, and one picture of 300 pixels is enough.
- **About half of what comes out is backgrounds,** many of them half black, as the page shows one half of a picture drawn over two. They stand at the end of the sheets. Among the rest are painted art, box art and people.
- **A scanned issue gives whole pages,** print and all; upright ones are named under the last sheet instead of shown. `wd-525` to `wd-527` hold no text, so no name finds them: write their pages into a list by hand.
- Lists do not take from each other: of an issue the pages of all lists together are pulled, and what is pulled stays.
- Where there are several files of one issue the better copy is taken. It runs neither beside itself nor beside `pictures.py`.
- `KTDASH_MAGAZINES` moves the source, for the self-test.

## What this text is not

Use this text to find a page and a row, and for a first comparison. It never settles a value: between 1 in 16 (first measurement) and 1 in 27 (second) of the numbers it reads from a picture are not in the page's printed text, mostly print inside pictures and pictograms read as a digit, but some are plain misreadings.

**It is never the proof.** The eye on the page is (DECISIONS M46): open the PDF page as a picture before a value goes into a data file, a test or a report. The text says where to look and which rows of a team to compare first. A digit can be wrong or missing on a page with high confidence, and a value that is not found may still be on the page. The scripts never correct and never guess, so what looks odd here may be a fault of the reading, not of the book. The errata outrank the page as well.

## Licences

| What | Licence |
|:--|:--|
| RapidOCR, PaddleOCR's models (PP-OCRv6, PP-OCRv5), docTR and its models | Apache-2.0 |
| PyTorch, pypdfium2 (PDFium), OpenCV, NumPy | BSD and Apache-2.0 |
| NVIDIA's CUDA libraries | NVIDIA's own: free to use, not to be passed on |

Every file fetched, with its address and size: `Planning/handoffs/WP-45/downloads.md`. PaddleOCR's model files are in PyTorch's old pickle format, which can carry code: `readers.safe` opens them with a loader that knows tensors only, and never with the safety switched off.
