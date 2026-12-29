# Check tools

Scripts every builder and reviewer needs, written and tested once. They gather and compare; you judge. Node's built-ins only. Each runs from the command line (the last line of its output, on stdout, is one JSON object; notes go to stderr) and can be imported.

**Exit code:** 0 done, and for a comparison nothing differed but what stands under `noise` and `notes` (read both: `noise` holds drawing noise, and also a lasting change by 1 of 255 on at most 500 points, such as a small icon, a flash of up to 24 of 255, on any number of points, that was gone on another take, and a lasting change of up to 40 of 255 that the older build drew at some time itself); 1 something differed, or an update did not go as it should; 2 it could not do its work or could not look at everything. Read the counts in `compared` before you write "the same".

Run them from this folder. First, once per shell:

```text
node env.mjs wp43            makes G:/Claude Code Environment/wt/_scratch/wp43, writes env.sh and env.ps1 into it and prints the same lines
```

The lines to set come on stderr, not on stdout. Environment variables do not last from one Bash call of an agent to the next: load the file it wrote (`. "<scratch>/env.sh"`, in PowerShell `. "<scratch>/env.ps1"`) at the start of each call. `KTDASH_CHECK` is how the other tools find your folder; `--scratch <label>` does the same for one command. The store of downloaded npm packages, `wt/_scratch/npm-cache`, is shared by all labels, so a second copy installs with `npm ci --offline`: never use `npm-cache` as a label, and never remove it while anybody works.

## One example per tool

```text
node main-copy.mjs ab23501 before              a copy of that commit in <scratch>/before, checked byte for byte
```
A commit of `main` holds its built `app/`. A branch holds source only: in its copy run `npm ci` and `npm run build:site` in `kt-app`. Give a branch by its name or commit: `HEAD` is refused, because it would be `main`. After a planted fault read the exit code of that build before the result: when it did not build, the old build is served and looks like a pass.

```text
node serve.mjs "<scratch>/before" 5743         serves until stopped: start it in the background; prints its process id, its port and its address
node serve.mjs "<scratch>/before" --next       the same on the next free port from 5743 up, or from the number after --next
node serve.mjs --swap "<scratch>/after" 5743   the same address serves the other folder from now on
node stop.mjs <pid>                            also --list, and --all to clear up after a run that was cut off
```
A port you name without `--next` is the one it takes: when that is taken it stops and says so, and you name another, or use `--next`. With `--next` the port is the `port` in the answer. Use the printed `127.0.0.1` address, never `localhost` with the same number: another server may answer there.

`node stop.mjs --list --scratch <label>` shows the servers of a label with their addresses; `running: false` is a server that was cut off, and its port is free. The servers that `pages.mjs`, `targets.mjs`, `update.mjs` and `phone.mjs` open for a run are not on that list. A port of your own does not replace a label of your own: `stop.mjs --all` stops everything on the label's list. `--all` passes over a record it cannot read, names it under `damaged` and ends with 2.

`targets.mjs`, `update.mjs` and `phone.mjs` take `--port <number>`: the first folder is served on it or the next free one, and in `targets.mjs` the second on the next free one after that. Without it they begin at 5743.

The server is strict where the live site is: `Img/a.jpg` does not find `img/a.jpg`. It sends no header about caching.

```text
node edge.mjs "http://127.0.0.1:5743/app/index.html#kt24" --size 390x844 --picture "<scratch>/out/home.png"
```
One look: title, errors, sideways scroll, requests of the page to other hosts. Only addresses on `http://127.0.0.1` are opened. For more, use the driver in a script of your own. With several tabs, `click`, `type`, `key` and `scrollThrough` bring their page to the front first (a tap in a tab behind another never gets an answer); that hides the tab that was in front, which its page can notice. If you send input with `page.send` yourself, call `page.front()` before it.

```js
import { startEdge } from 'file:///G:/Claude Code Environment/wt/<your worktree>/kt-app/tools/check/edge.mjs';
const browser = await startEdge();
try {
  const page = await browser.page({ width: 390, height: 844, touch: true });
  await page.bypassWorker();                              // past the offline worker, straight to the server
  const packs = await page.hold('data/kt24');             // also page.fail(pattern); packs.hits says how many it met
  await page.open('http://127.0.0.1:5743/app/index.html#kt24/rosters').catch(() => {});  // "Loading..." never ends while held
  await packs.release();
  await page.quiet();
  await page.click("[...document.querySelectorAll('button')].find((b) => /new roster/i.test(b.textContent))"); // a tap; refuses a covered button
  await page.click('[role=dialog][data-open] input[type=text]'); // an open box; `dialog[open]` in the app before WP-83
  await page.type('Kasrkin');                             // real key events into what has the focus
  console.log(await page.evaluate(() => document.title), page.errors, browser.outside);
  const old = await browser.page({ width: 390, height: 844, touch: true });
  await old.before('delete Array.prototype.at');          // an old browser: take a feature away
  await old.open('http://127.0.0.1:5743/app/index.html#kt24/rosters');
  // const own = await browser.newContext(), then page({ context: own }): storage of its own. End it with browser.closeContext(own): closing its pages is not enough
} finally { console.log(await browser.close()); }          // the processes it stopped; an error if one is left
```

- `page.until()` wants true or false, not an element: end the expression with `!!`.
- `page.wholePicture()` gives a list of parts, `{ y, png }`: `for (const { y, png } of await page.wholePicture()) writeFileSync(`${out}-${y}.png`, png)`. Whole pictures reach the right edge of a window with a scroll bar when the page was opened with a size. Known, not mended: on such a window the last few lines of a page can be missing at the bottom.
- Give the tools full paths: the shell's folder can have moved between two calls. `--out` of `pages.mjs`, `update.mjs`, `targets.mjs` and `phone.mjs` takes a name, not a path; `--out` of `store.mjs dump` is a file: give it as a full path, as you give folders and scripts.
- In a script of your own, call `page.scrollThrough()` before `page.wholePicture()`: pictures far down load only when they come near the window (`pages.mjs` does so itself).
- The rule box on the app's Rules pages is `.kt-rpop` with `role="dialog"` and without `data-open`, which only the app's other boxes have.
- `click` takes a selector, an expression that begins with `document`, `window` or a list, or a function (which cannot see your script's own variables). It gives back the words of what it hit; nothing given back means "not known": look at the page. A target that never stands still is refused ("it keeps moving"): name the button around it, not a turning icon in it.
- Text from the page is what the style sheet makes of it: capitals by CSS, as in many headings, come as capitals. Compare without regard to case.
- Give each download a name of its own. Read a control by its role, not by words on the page.
- Scroll with `behavior: 'instant'` before you measure a place.
- `page.picture` with a clip is taken without the scrollbar, so on a wide window the text can wrap anew, and an open box can lay itself out again: take the whole window and cut it.
- A finger tap is moved by Edge to the nearest link, so show "a tap opens nothing" with a mouse or with `document.elementFromPoint`.
- A cut-off is measured without scrolling the thing into view (`page.click` scrolls), and against the box that hides what runs out of it, not the card's edge: such a box scrolls sideways too, and so hides the fault.
- In a script of your own, changing only the part after `#` is no new visit; `page.open` makes one.
- In a touch window `scrollWidth - innerWidth` is always 0, because the window grows with the page: compare with the width you asked for.

```text
node store.mjs dump "http://127.0.0.1:5743/app/index.html" --out a.json --script fill.js
node store.mjs diff a.json b.json --ignore "indexedDB/kt-app/tables/*/rows/*/updatedAt"
```
In a path `*` is one step, `**` any number. `ignored` lists what your paths hid, `unused` the paths that hid nothing (a slip of the pen). `dump(page)` in a script gives `{ data, counts }`; `diff` and `store.mjs diff` want `data` alone. In `store.mjs diff` a renamed offline cache stands under `notes` (`cache name`); another number of caches is a difference. So is a change of the picture cache `ktdash-media-`: it must keep its name, or a visitor's saved pictures are lost. A value JSON cannot hold stands in a dump as a marker, such as `{ "$undefined": true }` or `{ "$date": ... }`: turn the markers back into values before you put a dump back into a browser, or the page can crash.

```text
node pages.mjs "<scratch>/before" "<scratch>/after" --at index.html --at "app/index.html#kt24/rules" --size 390x844 --size 1366x1024
```
`pages.mjs` takes no port: for two folders it takes free ones from 5743 up; to use ports you were given, serve both folders yourself (`serve.mjs`, above) and give the two addresses. For a package that changes a data pack, `--ignore "indexedDB/kt-app/tables/packs/rows/kt18-battlescribe"` (the path of that one pack; every other path is refused) keeps that pack out of the exit code: compare the pack files themselves, and read `values`, `unused` and `ignored.json` in the note.

Text, HTML, a picture of the whole page, console errors, files that did not load, requests to other hosts, and at the end the stored data. Pages are visited in the order given, each side in its own empty storage. What differs is saved in `<scratch>/out/pages/`: look at it. A picture that differs is taken again up to twice, and all takes are judged point by point (`compareTakes` in `picture.mjs`). Where the last takes of the two builds are more than 40 of 255 apart it is always a difference. `noise` holds what is not counted as a difference, saved and said in the progress line: points where the older build itself drew the colour the newer one drew (drawing both ways); a flash of up to 24 of 255 that was gone on another take; and `faint: true`, a lasting change by no more than 1 of 255 on at most 500 points of the whole page (`most` is the strongest noise of the page and `beside` tells of stronger noise on it). A change is otherwise a difference, however few its points: 400 points of full red no longer pass. A stronger flash is `picture, the first time only` or `picture, not every time`. When only the picture of a page differs, `pages.mjs` also looks at the older build again, against itself, up to three rounds in two new contexts, each visited as often as the two sides were taken (`controls` counts the rounds; a look counts only when address, text, HTML and what the fields hold are as on the first take). No such control is made when text or HTML differ (the picture entry can then hold noise beside the real change), when a part has another size, or when more than 623,536 points differ. **What is not seen:** when the first takes of both sides are equal, nothing is taken again, and text and HTML are compared on the first take only. So a fault that shows from the second visit on, or that the older build has on its first visit too, goes unnoticed. A lasting change of the page's height is always a difference. Look at the pictures of a noise entry whose `most` is above 40. **What that second look can and cannot show:** it shows that the older build itself draws a spot the newer one's way, when it happens to do so in the few looks it gets. It cannot show that it never would. Some spots come up the second way too seldom for that: on the Kill Team 2024 rules page at phone size one small patch never did in 24 looks of the older build against itself, and most of the flicker in one operative's photo on the Hunter Clade page did not either. So the tool can then name a difference that is none (a false alarm), but it never hides a change this way. A page that keeps doing that is reported, not argued away. A noise entry's saved pictures are those of the take on which the two sides differ most. The names of the offline caches go under `notes` (`cache name`) while there are as many on both sides; another number is a difference, and so is a change of the picture cache `ktdash-media-`, which must keep its name. A page whose text says "Kill team not found" or "Faction not found" (with "Show all factions.") on both sides was not looked at: exit code 2, so is the address right? An address that is meant to show it therefore always ends with 2: give it a run of its own, quote the entry, and read `differences` (text, HTML and picture were compared). Not covered: an address the app does not know opens the edition's home page, and the old Kill Team 2021 pages have no such sentence. Narrower than 700 is a phone (finger); write `1024x1366:touch` for an iPad.

- Take both copies through the same steps at the same window sizes, or their pictures cannot be compared.
- `index.html` and `rules.html` open the app and store the packs: leave them out of a run that is to show only old pages.
- Files are saved only for what differs or is noise: when nothing differs, the answer is the proof. It goes page by page, so cut a long list into runs, or ask for ten minutes.
- A page whose picture differs costs up to three more rounds, each of them up to three visits in two new pages.
- A data release changes `importedAt`, which stands in the last line of every Kill Team 2018 and 2024 team page and in Settings. To compare "before" across it: in the **scratch copy** of "before" alone, replace each old `importedAt` text by the new one of the same pack, in `data/index.json`, `data/kt18-battlescribe.json` and `data/kt24-ktdash.json`, and nothing else (each date stands once in its pack and once in the index). Use that copy only for `pages.mjs`, never for `update.mjs`: devices fetch a pack by that date.
- A long page pictured whole can hold cards the browser has not drawn yet: a page moved by one line then shows a false difference.
- Opening an old page writes settings of its own: `ktdash21.settings` on the pages that load `js/app.js` (such as `index.html`), `ktdash21.rules.itd` on the old Rules page when it stays the old page (`rules.html?old=1`). Give both copies the same way in.
- Two different builds without a `cache name` under `notes` are a fault: a returning visitor keeps the old files. `npm run check:sw` and `update.mjs` show it.

```text
node targets.mjs "<scratch>/after" --against "<scratch>/before" --at index.html --at "app/index.html#kt24/rules" --size 390x844 --size 1024x1366:touch
```
Finger size and contrast, measured on the first side (the branch) and compared with the older one (`main`). It does not judge: `main` has small targets too, so what counts is what is `new`, `gone` or `changed` under `against`; `unchanged` is a count. Without `--against` it lists what it found on one side, and the exit code is 0 however much that is. Write `:touch` for an iPad: `1024x1366` alone is measured with a mouse, and the site makes controls larger for a finger (`coarse` in `pages` says which it was).

- **Tap places:** the area that answers to a finger, found by asking the browser what lies at a point, so a place made larger by an `::after` counts and one partly under something else does not. `width` and `height` stop at 60 pixels each way from the middle, so 120 means "120 or more". `box` is the drawn box. Under 44 in either is `under44`. The size is measured along a cross through the middle, so a covered corner is not seen. A tick box and its label are one control. `covered` names what lies over the middle: often a bar that a visitor can scroll away from, so look.
- **Contrast:** each piece of text against the colour behind it, half-transparent layers and opacity worked in, taken at the middle of each line. The limit is 4.5, and 3 for large text (24 pixels, or 18.66 in bold). What it promises to measure is text on ordinary boxes: grounds of one plain colour, however the boxes are nested or raised by `z-index`, as long as plain boxes do not run into each other.
  - **Not measured**, with the reason: text over a picture, a gradient, a filter, a blend mode, a mask or a box's own inner shadow; near a coloured `::before` or `::after`; under something coloured, or running out sideways of a narrower box (`covered`); over the veil behind a popup; in an `svg`; in a cell of a coloured table row when the cell, the row or its group is positioned, isolated, half-transparent, or has a `transform` or `will-change`. That can also befall text that is easy to read.
  - **Not seen, so the text still gets a number, and it can be wrong:** a ground made only by a border, by the shadow or outline of another box, by the words of another text, by `col` or `colgroup`, by `::first-line`, or by a `::before` or `::after` with only a border, an inner shadow, a `backdrop-filter`, a picture or letters; the ground of an inline element (a link, a span) around a block, or of one with padding whose own lines run over each other; anything marked `inert`, or kept from taps with `!important` in its own `style` or in a CSS layer; a box without a `position` of its own that runs over another one (a negative margin, a float, or a neighbour too high for its place): the words may get the ground of the wrong one of the two. The caption of a table with a ground gets that ground, though it stands outside it. A page that uses one of these behind words needs a look by eye.
  - Words hidden behind an ellipsis are counted.
- **The same entry** on both sides means: address, window size, kind of element and words. A new class is "changed" only when the size or the contrast is. A new wording shows as one gone and one new. Up to half a pixel is no change, unless it crosses 44. A control or text that was good and is now missing, hidden or disabled is in no list: compare the `totals` of the two sides.
- `--script` runs at every address once it is quiet, for a state behind a tap; it must not load another document. `--before` runs before the page's own scripts.
- Read `not measured`: a field with a picture in it (the arrow of `form-select`) stands there, its hint too. The opponent's tab of the old game screen reads itself anew every second (`js/app.js`, `setInterval($scope.refreshDashOpponent, 1000)`): the tool ends with 2 there. In a script of your own stop that one timer (a `--before` that wraps `setInterval` and starts no function whose text holds `opponentdash-tab`).
- Two game scripts lie beside the tools and each works from one address only: `kt24-game.js` from `app/index.html#kt24/rosters`, `kt18-game.js` from `app/index.html#kt18/rules`. Each makes a roster and a running game by pressing the app's buttons.
- The last line holds at most 25 entries of each list; all of them are in `<scratch>/out/targets/` (`--out` gives another name, not a path): `lists.json`, and every control and text in `a.json` and `b.json`.
- A page that did not load, has no control or no text, keeps moving, or gives two different answers when measured twice in a row is an error, and the exit code is 2.

```text
node update.mjs "<scratch>/before" "<scratch>/after" --at "app/index.html#kt24" --script fill.js
```
A phone that has the site when it is updated: which build answered each load (told by the bytes of the files), and every change of the stored data. Give the final address: on one that sends the visitor on, a good update ends with 1 and 'could not be read'. Choose a page the release changed: when every file of the page is the same in both folders, the builds cannot be told apart and it stops with 2. The normal answer is `first` for the first load and `second` for the second. `wrong` lists what is not as it should be, and the exit code is then 1: the second load is not the new build, a load is `MIXED`, a new worker waits, stored data changed, errors after the update, requests to other hosts. `workerReady(page)` is exported: the wait for the offline worker in a script of your own.

```text
node phone.mjs "<scratch>/before" "<scratch>/after"
```
A full phone that gets the update. **Use it in place of `update.mjs` for a package that changes data, saved shapes or the screens that read them**; for any other package `update.mjs`, which opens one page, is enough. About three minutes, one browser. On `before` it makes a Kill Team 2021 roster of every team and plays one on the old Dashboard: into Turning Point 2, with a Command Point more, a victory point, an activated operative with a lost wound and a note, another with a changed order and an item of equipment, a note on the roster and a ticked ploy. In Kill Team 2018 and 2024 it makes a roster with an item of equipment, a note on the roster and one on an operative; a game only just begun; a game in its second turn, with a lost wound, an activated operative and a victory point; and an edited card. (In 2018 only the Commander Dahyak Grekh of that team can carry anything, so he joins it, over the points limit.) Then it updates the site to `after` and compares every stored value, and the words of seventeen pages: the Dashboard with its Ploys and Notes tabs, My Rosters of all three editions, three old rosters, and the saved games, the roster, the played game and the edited card of 2018 and 2024. Last it taps a Command Point on the old Dashboard of the newer build and takes it back: the old pages write all their rosters at every tap, so what a build no longer reads is lost only then.

- `stored` counts what was made: 52 rosters of 2021 with 513 operatives, and 1 roster, 2 games and 1 edited card in each of 2018 and 2024; `storedAfter` the same after the update. Rosters, operatives and models are compared by their ids, so one lost operative is one difference, with its id in the path; `(order)` at the end of a path means that the same ones stand in another order. `differences` came with the update, `byLooking` only when the pages were opened again after it, `bySaving` only with that tap. `words` names each page that reads differently, with the lines that went and came. A renamed offline cache stands under `notes`: two different builds without that note are a fault.
- Exit code 1 when anything differs. It does not judge: a package that changes a name shows that name, and you read whether that is all. 2 when anything could not be made, found in storage, seen on its own page or opened, or when a page did not come from the build it should: the rest of the answer is then no proof. When a button of the site has a new name the filling stops there; `stuck.png` in the output folder shows where, and `phone.mjs` needs mending.
- For a package that changes a data pack, `--ignore "indexedDB/kt-app/tables/packs/rows/kt18-battlescribe"` keeps that one pack out of the exit code, as in `pages.mjs`. Every other path is refused. **A pack that is gone altogether is ignored too:** `ignored` then holds the path of the pack alone, with nothing behind it. The words of the pages still show what the pack changed on them.
- In `<scratch>/out/phone/` (`--out` gives another name): what was stored (`stored-before.json`, `stored-after.json`, `stored-after-looking.json`), the words (`words-before.json`, `words-after.json`) and `answer.json` with every entry. The last line holds at most 25 of each list; `totals` counts them all.
- **Not in it:** a colour scheme, a photo, Tac Ops, the Spec Ops of 2021, the backup files, a finished game, a phone that an older version of the site filled last.
- **Only at its start,** so an update that sets it back is not seen: the settings, the names of operatives in the app's rosters, and in the app's games the ploys used, every victory point but the one scored, the orders (2024), and shaken, readied (2018) and counteracted (2024) models.
- **What is read:** of the 52 old rosters three have their page read; of the others the name in My Rosters is, and the rest is compared as stored values. In the app nothing is saved on the newer build: it keeps each roster and game as a row of its own, so a tap writes that one only. A build that no longer reads a part of a row would still lose that part at the next tap: try it by hand where a package touches that. Of a page only what shows at 390x844 when it opens. Signs that are drawn, such as the gauge shapes, are not words: use `pages.mjs` for how a page looks.
- `kt21-rosters.js` beside it, for `rosters.html`, makes those rosters with the site's own functions: one for every kill team, filled as "fill my team" does it. Works with `--script` of `store.mjs dump` too. Why all of them: a check with two or three teams misses the long names.

```text
node taps.mjs "http://127.0.0.1:5743/app/index.html#kt24/rosters" --rows .kt-stepper --plus "button:nth-of-type(2)" --count output --box "document.querySelector('dialog[open], [role=dialog][data-open]')" --script operatives-box.js --size 375x812 --size 390x844 --size 390x664
```
Taps the plus of a row three times at one place, measured once, as a finger does: a list that moves under the finger passes every other check. It names each case that is not good: `lost` (the count did not rise by three; `gone` when the row or its box went away), `neighbour` (another row's count changed), `moved` (the row's edge moved by 1 px or more), `uneven` (the count did not rise by one with each tap) and `not measured` (no plus under the point at this height, the plus disabled, the tapped row's count no number, or another row's count that cannot be read: no number, hidden, or the row built anew, or a row that shows only after a tap). Every row that `--rows` meets needs a plus and a count, or it stops with 2: a row without one would not be tried. A case is one size, scroll place (top, middle, end), height (the middle of the plus, 15 px above and below) and row (first, middle and lowest in view): 54 with the two usual sizes, each on a page opened anew. For a scroll place everything found to scroll a row up and down is scrolled to it at once: each box around any row, the body included, with or without `--box`, through a slot and out of a shadow tree, as far as a fixed box that nothing carries along (one with no `offsetParent`), and the page where no such box stands around the row (none is also tried by itself). The way runs from where a box stops at one end to where it stops at the other, so a list that begins at its foot is scrolled too. What it cannot scroll: a box that a finger cannot move, such as one with `overflow: hidden` that only the page's own buttons move, and what scrolls without an element of its own, such as the content of a `details` element or the slot of a closed web component. So for middle and end it looks at every row whose plus is not in view: when nothing at all can be scrolled, or when the browser, asked to bring the row into view, moves something that the tool had not, the place is an error, `rows lie out of view and nothing was found that scrolls them: this place was not tried` (top is still tried; try the rows that a button brings in a state of their own, with `--script`). A place that the page does not stay at is an error too. It measures places and counts only, nothing on size, contrast or a real finger: it is Edge's tap, not Safari's. Between two taps it waits until nothing in the page has changed for 200 ms (scrolling alone changes nothing), so it does not see a jump that comes and goes in between; a count that shows more than about one second after the tap is called lost. It looks at the row's top edge only: it does not see a plus that shifts within its row but stays under the finger. Exit code 1 for any of the first four, 2 when something could not be measured and nothing worse was found, or when there was an error (also beside lost taps, which are still named). A run of 54 cases takes minutes: start it in the background, its input closed.
`--script operatives-box.js` opens the box "Operatives" of a new roster, from `#kt24/rosters` (Kasrkin) or `#kt18/rosters` (Astra Militarum). Add `--size 390x664`, about the height Safari leaves with its bars (an estimate): at 390x844 a fault of WP-83 part b1 did not show for every kill team.

```text
npm run check:tools          (in kt-app) proves the tools: plants a difference of every kind and wants it named; about nine minutes, and up to seventeen on a busy PC, plus the group `taps` (fourteen to twenty), so run it in the background
```
It needs Edge, so it is not part of `npm test`. After a change to one tool: `node selftest.mjs pages` (groups: guard, tools, pages, driver, update, targets, commands, taps).

## The guard for the PC

The PC froze on 23 December 2026 with about ten agents running browsers. So `edge.mjs` starts nothing while more than 120 Edge processes run or more than 75% of the memory Windows can promise is in use; it looks again every 30 seconds and gives up after ten minutes (`--max-edge`, `--max-memory`, `--give-up`). One start at a time gets through on the whole PC, and one scratch folder never has more than two browsers, whichever script starts them. A browser ends when the script that drives it ends, also when that is cut off. A wait is not a fault: do not raise the limits to get past it. A start with higher limits, or with a look at the PC of your own (`measure`), prints a warning and carries `guard.LOOSENED` in the JSON answer.

Closing a browser ends the processes it started and those with exactly its profile, compared by the full path. A profile of your own (`startEdge({ profile })`) must lie in your scratch folder; a relative name is made a full path first.

## Edge itself and the network

`outside` lists what **pages and workers** asked of other hosts. It does not cover Edge itself, which may call Microsoft on its own at every start; Lawrence has accepted that (decision M61). With only the flags the brief used to prescribe a reviewer saw it open connections to eight addresses, with the first version of this tool to one. That one came from Edge's library for accounts, which does not go through the web engine and so past the host rule; since 24 December 2026 it is turned off by a start flag, and so is the listening for screens to cast to (UDP port 5353). With that, `netstat` showed no connection of any process of the browser, from before its start until after its end (Edge 159). An update of Edge can bring one back, which is no fault: `npm run check:tools` looks with `netstat` and names what it saw under `edgeItself`.

## What these tools do not do

- **They do not judge.** A difference may be what the package asked for; "no difference" covers only the addresses, sizes and states you gave.
- **They do not replace a look by eye.** Two builds can be equally wrong.
- **They are not an iPhone.** They drive Edge with a phone's window and a finger. Safari's drawing, its storage limits, the Home Screen app, the notch, the on-screen keyboard and iOS 16 are not tested by anyone here. `page.before` can take a feature away, which shows how the site copes without it, not how old Safari behaves.
- `pages.mjs` goes past the offline worker (`--worker` keeps it), does not click, and does not compare what is typed into fields, drawn only after a tap, or inside a closed menu or box, except in the HTML. Every state behind a tap needs a script of your own.
- A box that scrolls inside a page is pictured only as far as it shows, such as the list on `maps.html`: what is further down in it is compared as text and HTML only.
- What a page does more than a moment after it went quiet is not seen: wait for it with `page.until` in a script of your own. `quiet()` can be over before a game, a team or a tapped choice has gone into or come out of storage: wait for what should appear.
- A data file that differs but shows on no page is not reported by `pages.mjs`: for a package that changes data, compare the files themselves.
- `targets.mjs` does not see signs drawn by the style sheet or the icon font, words in pictures and in `svg` (listed as not measured), tokens on the map, or any state behind a tap without a script. It finds a control by its tag, its role, `ng-click`, `onclick`, `data-bs-toggle` or the hand of the mouse, not by its click handler: React and some old scripts (`js/rules.js`, `js/maptool.js`) listen higher up. A shadow or an outline of letters is not counted in the contrast. Safari has a way of its own to find what a finger meant, often kinder than this measure.
- `name.html` makes a new name on every visit, so it always differs from itself.
- A page that calls a numeric address by WebRTC is neither stopped nor reported. No page of the site uses WebRTC.
- `store.mjs` gives the names of the offline caches, not their contents.
- `hold` and `fail` take a plain piece of the address or a RegExp: `*.woff2` meets nothing, write `.woff2` or `/\.woff2$/`. They meet only requests that go to the network: a file the offline worker already has is not one. Read `hits`: 0 means the rule did nothing.
- They look for a signed-in account when the browser starts, while it runs and when it closes. Edge writes the file that would show it only after some ten seconds or at the end, so a short run is known to be clean only once it has closed.

## Why it is done this way

The scripts of 23 December did some things in several ways. Chosen here:

- **A private pipe to Edge**, not a debugging port: no port to collide on, and Edge ends with its driver.
- **A picture point counts unless the older build drew it that way too, or the two last takes are more than 40 of 255 apart.** A picture that differs is taken again after opening the page afresh, up to twice, and the older build is looked at again. A piece of a page can be drawn in one of two ways, so a point is noise only when the older build itself was seen to draw that colour at that place; there is no allowance of strength in that. The exceptions are the faint points and weak flashes told above, which `main` shows against itself. The other way round, a spot more than 40 of 255 apart between the last takes counts even when the older build drew the newer colour, or one near it, once: a lasting fault that only a first visit of the older build shows would pass otherwise. The pages do not get a fixed clock or fixed random numbers: give `--before` a script for that when a page needs it.
- **Only Vite's letters in built file names are levelled** (`assets/index-DRgxyD_L.js`), and the address of the tool's own server is taken out of HTML and error lines, not out of the text (the two sides are on two ports). Some earlier scripts also levelled times, ids and spaces, which hides real differences.
- **Quiet means** complete, fonts there, no request under way, nothing changing for 0.4 seconds and no "Loading ..." line. When that does not come it is an error, not a guess.
- **Stored data is read whole**, every database and kind of value, in a script world the page cannot reach. Earlier dumps named the tables they knew.
