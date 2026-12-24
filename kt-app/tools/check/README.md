# Check tools

Scripts every builder and reviewer needs, written and tested once. They gather and compare; you judge. Node's built-ins only. Each runs from the command line (the last line of its output, on stdout, is one JSON object; notes go to stderr) and can be imported.

**Exit code:** 0 done, and for a comparison nothing differed; 1 something differed; 2 it could not do its work or could not look at everything. Read the counts in `compared` before you write "the same".

Run them from this folder. First, once per shell:

```text
node env.mjs wp43            makes G:/Claude Code Environment/wt/_scratch/wp43 and prints the lines to set (bash and PowerShell)
```

Set what it prints. `KTDASH_CHECK` is how the other tools find your folder; `--scratch <label>` does the same for one command. Environment variables do not last from one Bash call of an agent to the next: save the lines in a file in your scratch folder and load it each time.

## One example per tool

```text
node main-copy.mjs ab23501 before              a copy of that commit in <scratch>/before, checked byte for byte
```
A commit of `main` holds its built `app/`. A branch holds source only: in its copy run `npm ci` and `npm run build:site` in `kt-app`.

```text
node serve.mjs "<scratch>/before" 5743         serves until stopped: start it in the background; prints its process id
node serve.mjs --swap "<scratch>/after" 5743   the same address serves the other folder from now on
node stop.mjs <pid>                            also --list, and --all to clear up after a run that was cut off
```
The server is strict where the live site is: `Img/a.jpg` does not find `img/a.jpg`. It sends no header about caching.

```text
node edge.mjs "http://127.0.0.1:5743/app/index.html#kt24" --size 390x844 --picture "<scratch>/out/home.png"
```
One look: title, errors, sideways scroll, requests to other hosts. For more, use the driver in a script of your own:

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
  await page.click('dialog[open] input[type=text]');
  await page.type('Kasrkin');                             // real key events into what has the focus
  console.log(await page.evaluate(() => document.title), page.errors, browser.outside);
  const old = await browser.page({ width: 390, height: 844, touch: true });
  await old.before('delete Array.prototype.at');          // an old browser: take a feature away
  await old.open('http://127.0.0.1:5743/app/index.html#kt24/rosters');
} finally { console.log(await browser.close()); }          // the processes it stopped; an error if one is left
```

```text
node store.mjs dump "http://127.0.0.1:5743/app/index.html" --out a.json --script fill.js
node store.mjs diff a.json b.json --ignore "indexedDB/kt-app/tables/*/rows/*/updatedAt"
```
In a path `*` is one step, `**` any number. `ignored` lists what your paths hid, `unused` the paths that hid nothing (a slip of the pen).

```text
node pages.mjs "<scratch>/before" "<scratch>/after" --at index.html --at "app/index.html#kt24/rules" --size 390x844 --size 1366x1024
```
Text, HTML, a picture of the whole page, console errors, files that did not load, requests to other hosts, and at the end the stored data. Pages are visited in the order given, each side in its own empty storage. What differs is saved in `<scratch>/out/pages/`: look at it. Narrower than 700 is a phone (finger); write `1024x1366:touch` for an iPad.

```text
node update.mjs "<scratch>/before" "<scratch>/after" --at "app/index.html#kt24" --script fill.js
```
A phone that has the site when it is updated: which build answered each load (told by the bytes of the files), and every change of the stored data. The normal answer is `first` for the first load and `second` for the second; `MIXED` is a fault.

```text
npm run check:tools          (in kt-app) proves the tools: plants a difference of every kind and wants it named; about a minute
```
It needs Edge, so it is not part of `npm test`. After a change to one tool: `node selftest.mjs pages` (groups: guard, tools, pages, driver).

## The guard for the PC

The PC froze on 23 December 2026 with about ten agents running browsers. So `edge.mjs` starts nothing while more than 40 Edge processes run or more than 75% of the memory Windows can promise is in use; it looks again every 30 seconds and gives up after ten minutes (`--max-edge`, `--max-memory`, `--give-up`). One start at a time gets through on the whole PC, and one scratch folder never has more than two browsers, whichever script starts them. A browser ends when the script that drives it ends, also when that is cut off. A wait is not a fault: do not raise the limits to get past it.

## What these tools do not do

- **They do not judge.** A difference may be what the package asked for; "no difference" covers only the addresses, sizes and states you gave.
- **They do not replace a look by eye.** Two builds can be equally wrong.
- **They are not an iPhone.** They drive Edge with a phone's window and a finger. Safari's drawing, its storage limits, the Home Screen app, the notch, the on-screen keyboard and iOS 16 are not tested by anyone here. `page.before` can take a feature away, which shows how the site copes without it, not how old Safari behaves.
- `pages.mjs` goes past the offline worker (`--worker` keeps it), does not click, and does not compare what is typed into fields, drawn only after a tap, or inside a closed menu or box, except in the HTML. Every state behind a tap needs a script of your own.
- `store.mjs` gives the names of the offline caches, not their contents.
- `hold` and `fail` meet only requests that go to the network: a file the offline worker already has is not one. `hits: 0` means the rule did nothing.
- They look for a signed-in account when the browser starts, while it runs and when it closes. Edge writes the file that would show it only after some ten seconds or at the end, so a short run is known to be clean only once it has closed.

## Why it is done this way

The scripts of 23 December did some things in several ways. Chosen here:

- **A private pipe to Edge**, not a debugging port: no port to collide on, and Edge ends with its driver.
- **Every picture point counts**, no tolerance. A picture that differs is taken again after opening the page afresh, up to twice; if the two sides then match it is listed under `noise`, not left out. The pages do not get a fixed clock or fixed random numbers: give `--before` a script for that when a page needs it.
- **Only Vite's letters in built file names are levelled** (`assets/index-DRgxyD_L.js`). Some earlier scripts also levelled times, ids and spaces, which hides real differences.
- **Quiet means** complete, fonts there, no request under way, nothing changing for 0.4 seconds and no "Loading ..." line. When that does not come it is an error, not a guess.
- **Stored data is read whole**, every database and kind of value, in a script world the page cannot reach. Earlier dumps named the tables they knew.
