// Compares the same addresses on two builds: visible text, HTML, pictures of the whole page, requests, errors, stored data.
//   node pages.mjs <a> <b> --at <address>... --size 390x844 --size 1366x1024 [--before <file.js>] [--out <name>] [--ignore <path of one pack>]... [--port <port>] [--lanes 1 or 2]
// <a> and <b> are folders (served for the time of the run) or addresses such as http://127.0.0.1:5743/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { checkOut, cli, say, scratch } from './common.mjs';
import { browserEnded, notReached, readLanes, runLanes } from './lanes.mjs';
import { compareTakes, pictureDiff } from './picture.mjs';
import { readPort, serve } from './serve.mjs';
import { cacheNames, diff, dump } from './store.mjs';

/**
 * Makes level the letters Vite puts into the names of the files it builds (`assets/index-DRgxyD_L.js`). The address of the
 * tool's own server, which differs from side to side, is taken out as well (see `visit`).
 */
export const level = (html) => html.replace(/(\bassets\/[\w.]+)-[\w-]{8}\.(js|css)\b/g, '$1-*.$2');

/** React numbers its own ids (`_r_d_`), now one way, now another: each gets the number of its first appearance in the page. The \b keeps a name of our own such as `mirror_r_d_` as it is. */
export function renumber(html) {
  const seen = new Map();
  return html.replace(/\b_r_[0-9a-v]+_/g, (id) => { if (!seen.has(id)) seen.set(id, `_r_#${seen.size + 1}_`); return seen.get(id); });
}

/**
 * The old pages write the height of their top bar into it when the window changes its size, and that comes by chance while a page is
 * looked at. On one side alone it is taken out; on both it stays, so another height is still a difference.
 */
const BAR = / style="--kt-bar: [\d.]+px;"/;
export const sameBar = (a, b) => (BAR.test(a) === BAR.test(b) ? [a, b] : [a, b].map((t) => t.replace(BAR, '')));

/**
 * The most points of a whole page that may differ on every take, by no more than 1 of 255, and still be called noise of the
 * drawing (`faint`). The real site differs from itself by faint points: in the comparisons of older packages at most 321 a
 * page, all by 1. Any other point is noise only when the older build itself was seen to draw it that way (see `compareTakes`).
 */
export const NOISE = 500;

/**
 * The strongest flash, of 255, that is still noise when it is gone on another take. Measured on 26 Dec 2026 on the twelve
 * pages of the real site's noise list: at most 19 between any two takes, 17 as a flash. In five later runs one spot differed
 * by 23, drawn both ways by the older build, where this limit plays no part. The release check of 26 Dec 2026 saw 32 on the
 * Space Marines page at every size tried. The limit stays 24 all the same, because a higher one lets more real changes pass,
 * and the second look at the older build explained those 32 whenever it was made.
 */
export const FLASH = 24;

/**
 * The most points of one page, changed and flashing together, for which the older build is looked at again; more is a
 * difference at once. The most noise seen on one page, `main` against `main`, is 478,090 points (`faction.html?fa=IMP` at
 * 3440x1440, WP-75's last check, 26 Dec 2026). The number was set as twice 311,768 (the same page at 390x844; also seen:
 * 187,827 on `killteam.html?fa=IMP&kt=SM` at 3440 wide, 171,012 on `app/index.html#kt18/faction/SPEC` at 1366x1024) and
 * stays: a low number costs only a false alarm. It only decides whether the older build is looked at again, so a high number hides nothing.
 */
export const LARGE = 623_536;

/**
 * How many window sizes at once: at most, and when nobody says. One is the usual number because with more every size starts with empty
 * storage: what an address shows only on a later visit is then not seen, while with one lane the second size is such a visit.
 */
export const LANES = { most: 2, usual: 1 };
/** The pages a lane has open at most: both sides, and two of the older build while a picture that differs is looked at again. */
const LANE_PAGES = 4;

/**
 * 0: everything was looked at and nothing differs but what stands under `noise` and `notes`: read both. `noise` also holds a
 * lasting change by 1 of 255 on at most NOISE points (`faint: true`, such as a small icon), a flash of up to FLASH of 255
 * that was gone on another take (on any number of points), and a lasting change of up to STRONG (picture.mjs) that the older
 * build drew at some time itself. 1: something differs. 2: something could not be looked at, whatever else was found.
 */
export const exitCode = (report) => (report.errors.length ? 2 : report.differences.length ? 1 : 0);

/**
 * The only paths `ignore` takes: one data pack, or something below its row. Anything wider would hide what a visitor made
 * (rosters, matches, schemes, portraits) or what a browser stores elsewhere.
 */
const ONE_PACK = /^indexedDB\/[^/*]+\/tables\/packs\/rows\/[^/*]+(\/.*)?$/;

/** What the app says for a team or a faction it does not have (`NotFound` in the app's Factions screen). */
const NOT_FOUND = /^(Kill team|Faction) not found\. Show all factions\.$/mi;

/** Where two texts part, with a little before and after it. */
function part(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const cut = (t) => `${i > 50 ? '...' : ''}${t.slice(Math.max(0, i - 50), i + 110)}${t.length > i + 110 ? '...' : ''}`;
  return { a: cut(a), b: cut(b) };
}

const listDiff = (a, b) => {
  const without = (x, y) => { const rest = [...y]; return x.filter((v) => { const i = rest.indexOf(v); if (i >= 0) rest.splice(i, 1); return i < 0; }); };
  return { a: without(a, b).join(' | '), b: without(b, a).join(' | ') };
};

async function visit(page, base, at, quiet) {
  await page.open(new URL(at, base).href, quiet);
  await page.scrollThrough();
  await page.quiet(quiet);
  const own = (text) => text.replaceAll(base, '');
  const [text, html, unseen, fields] = await page.read(() => [document.body.innerText, document.documentElement.outerHTML, [...document.images].filter((i) => i.checkVisibility() && i.getClientRects().length && !(i.complete && i.naturalWidth)).map((i) => i.currentSrc || i.src), JSON.stringify([...document.querySelectorAll('input, select, textarea')].map((e) => [e.checked, e.value]))]);
  if (!text.trim()) throw new Error('the page shows no text at all');
  // Errors and requests in the order of their names: which comes first is chance
  return {
    where: own(page.at), text, html: renumber(level(own(html))), fields, pictures: await page.wholePicture(), unseen: [...new Set(unseen.map(own))].sort(),
    errors: page.errors.map((e) => level(own(e))).sort(), outside: [...page.outside].sort(),
    refused: [...new Set([...page.requests.values()].filter((r) => r.status >= 400 || (r.failed && r.failed !== 'net::ERR_ABORTED')).map((r) => `${own(r.url)} ${r.status ?? r.failed}`))].sort(),
  };
}

const picturesDiff = (a, b) => {
  const parts = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = a[i] && b[i] ? pictureDiff(a[i].png, b[i].png) : { size: 'one page is longer' };
    if (d) parts.push({ from: (a[i] ?? b[i]).y, ...d });
  }
  return parts.length ? parts : undefined;
};
/** How high the whole page of a take is: a PNG says its height in bytes 20 to 23. */
const highOf = (parts) => parts.reduce((n, { png }) => n + png.readUInt32BE(20), 0);
const pointsOf = (parts) => parts.reduce((n, f) => n + (f.points ?? Infinity), 0);
/** Differs by no more than 1 of 255 anywhere, on no more than NOISE points; a part of another size never does. */
const faint = (parts) => parts.every((p) => !p.size && p.most <= 1) && pointsOf(parts) <= NOISE;
const describe = (parts) => parts.map((p) => (p.size ? `the part from ${p.from} down: ${p.size}` : `the part from ${p.from} down: ${p.points} points differ in the box ${p.box.join(',')}, by up to ${p.most} of 255`)).join('; ');

/**
 * Options: `a`, `b` (folders or addresses), `at` (addresses below them), `sizes`, `before` (a script to run before the pages'
 * own), `out` (a name in out/ of the scratch folder for the texts and pictures that differ), `bypass` (default: past the offline worker),
 * `quiet` (see `Page.quiet`), `browser` (one that is open already), `ignore` (paths of data packs, for stored data only: never
 * text, HTML or pictures; see `ONE_PACK`), `lanes` (how many window sizes at once, see `LANES`), `measure` (takes the place of the
 * look at the PC before a further lane, for the self-test).
 */
export async function comparePages({ a, b, at, sizes, before, out = 'pages', bypass = true, quiet, scratch: label, limits, browser: given, ignore = [], port = 5743, lanes = LANES.usual, measure }) {
  if (!at?.length || !sizes?.length) throw new Error('Nothing to compare: give at least one address (--at) and one window size (--size)');
  checkOut(out);
  const asked = readLanes(lanes, LANES.most);
  for (const path of ignore) if (!ONE_PACK.test(path)) throw new Error(`--ignore ${path} is too wide: it takes the path of one data pack only, such as indexedDB/kt-app/tables/packs/rows/kt18-battlescribe`);
  const windows = sizes.map((s) => ({ name: s, ...readSize(s) }));
  const folder = `${scratch(label)}/out/${out}`;
  const servers = [];
  // Whether each size gets storage of its own. That follows from what was asked for, never from how many lanes could be opened: the
  // answer must not depend on how busy the PC is. The offline worker is only tried by a visitor who comes back, so with it all sizes share
  const apart = asked > 1 && windows.length > 1 && bypass;
  const report = {
    compared: { addresses: at.length, sizes: sizes.length, visits: 0, texts: 0, htmls: 0, pictures: 0, storedValues: 0, letters: 0, controls: 0 },
    // Each with its address, its window, its kind and a short piece of both sides
    differences: [],
    // Pictures that differ only where the older build drew the newer one's colour too, or by a weak flash that was gone on another
    // take, and those marked `faint`: a lasting change by no more than 1 of 255 on at most NOISE points
    noise: [],
    // What could not be looked at: the comparison is not complete while this holds anything
    errors: [],
    // What deserves a look though it is no difference: pictures that did not load, refused files, errors and requests to other
    // hosts that were the same on both sides, the names of the offline caches when they differ but their number does not, and a server
    // of another scratch folder: the build that was looked at may not be the one that was meant
    notes: [],
    folder: undefined,
  };
  let browser = given;
  const save = (name, data) => { mkdirSync(folder, { recursive: true }); report.folder = folder; writeFileSync(`${folder}/${name}`, data); };
  try {
    const bases = [];
    for (const side of [a, b]) {
      if (/^http:/.test(side)) { bases.push(side.endsWith('/') ? side : `${side}/`); continue; }
      if (!existsSync(side)) throw new Error(`There is no folder ${side}`);
      servers.push(await serve(side, port, { next: true }));
      bases.push(servers.at(-1).address);
    }
    browser ??= await startEdge({ scratch: label, limits });
    // Both sides at once. When one fails the other is still waited for: a page that is busy with this address must not be sent to the next one
    const bothOf = (sides) => async (act) => {
      const ends = await Promise.allSettled(sides.map(async ({ page, base }) => act(page, base)));
      const failed = ends.findIndex((e) => e.status === 'rejected');
      if (failed >= 0) throw new Error(`on ${ends.every((e) => e.status === 'rejected') ? 'both sides, a' : 'ab'[failed]}: ${ends[failed].reason.message}`);
      return ends.map((e) => e.value);
    };
    // One address at one size. `number` is its place among all visits: the same page has the same file names in every run
    const compareOne = async (found, both, { w, address, number }) => {
      const label = { address, size: w.name };
      const told = [];
      try {
        const look = () => both(async (page, base) => { await page.size(w.width, w.height, w); return visit(page, base, address, quiet); });
        const [x, y] = await look();
        found.compared.visits++;
        // Both say it: nothing differs, and nothing was looked at. On one side only it shows as a difference of the text
        const gone = [x, y].map((v) => v.text.match(NOT_FOUND)?.[0]);
        if (gone.every(Boolean)) {
          const error = `the page says "${gone[0]}" on both sides: is the address right?`;
          found.errors.push({ ...label, error });
          told.push(`ERROR ${error}`);
        }
        const [p, q] = sameBar(x.html, y.html);
        if (p !== x.html || q !== y.html) found.notes.push({ ...label, kind: 'the height of the top bar (--kt-bar) was written on one side only' });
        [x.html, y.html] = [p, q];
        const file = `${String(number).padStart(3, '0')}-${address.replace(/\W+/g, '-').slice(0, 60)}-${w.width}x${w.height}`;
        const differ = (kind, sides) => { told.push(kind); found.differences.push({ ...label, kind, ...sides }); };
        if (x.where !== y.where) differ('address', { a: x.where, b: y.where });
        for (const kind of ['text', 'html']) {
          found.compared[`${kind}s`]++;
          found.compared.letters += x[kind].length;
          if (x[kind] === y[kind]) continue;
          differ(kind, part(x[kind], y[kind]));
          for (const [side, v] of [['a', x], ['b', y]]) save(`${file}-${side}.${kind === 'text' ? 'txt' : 'html'}`, kind === 'html' ? v.html.replaceAll('><', '>\n<') : v.text); // In lines, for whoever lays the two side by side: what is compared stays as it was read
        }
        for (const [kind, name] of [['errors', 'console error'], ['outside', 'request to another host'], ['refused', 'file that did not load'], ['unseen', 'picture that did not load']]) {
          if (x[kind].join('\n') !== y[kind].join('\n')) differ(name, listDiff(x[kind], y[kind]));
          const shared = x[kind].filter((v) => y[kind].includes(v));
          if (shared.length) found.notes.push({ ...label, on: 'both sides', kind: name, what: shared.slice(0, 5), ...(shared.length > 5 ? { more: shared.length - 5 } : {}) });
        }
        const first = picturesDiff(x.pictures, y.pictures);
        found.compared.pictures += x.pictures.length;
        if (first) {
          // All takes are kept: as[k] and bs[k] are the parts of take k of each side, control the parts of more looks at the older build
          const [as, bs, control] = [[x.pictures], [y.pictures], []];
          for (let d = first, again = 0; d && again < 2; again++) { const [p, q] = await look(); as.push(p.pictures); bs.push(q.pictures); d = picturesDiff(p.pictures, q.pictures); }
          // Part by part, one after the other: a long page holds many millions of points
          const judge = () => {
            const all = [];
            for (let i = 0; i < Math.max(...[...as, ...bs].map((t) => t.length)); i++) {
              const from = i * 4000;
              const [l, r] = [as.at(-1)[i], bs.at(-1)[i]];
              if (!l !== !r) { all.push({ from, change: { size: `one page is longer: ${highOf(as.at(-1))} against ${highOf(bs.at(-1))} high` } }); continue; }
              const unlike = bs.flatMap((t, k) => (!t[i] !== !r ? [k + 1] : []));
              if (unlike.length) { all.push({ from, flash: { take: unlike[0], takes: unlike, size: 'one page is longer' } }); continue; }
              if (!r) continue;
              const [older, newer] = [[...as, ...control].filter((t) => t[i]).map((t) => t[i].png), bs.map((t) => t[i].png)];
              if ([...older, ...newer].every((v) => v.equals(older[0]))) continue;
              all.push({ from, ...compareTakes(older, newer, as.filter((t) => t[i]).length) });
            }
            const of = (k) => all.filter((o) => o[k]).map((o) => ({ from: o.from, ...o[k] }));
            return { change: of('change'), flash: of('flash'), seen: of('seen') };
          };
          // The control, the older build against itself: two new pages at its address, in storage of their own, each visited as
          // often as the sides were taken, so that a choice the browser makes anew, also only on a later visit, has a chance to
          // show. A look counts only when it is the same page as the first one: address, text, HTML and what the fields hold.
          // Otherwise a newer build that lost a setting would pass as noise
          const strong = (f) => Boolean(f.size) || f.most > FLASH;
          const same = ['where', 'text', 'html'].every((k) => x[k] === y[k]);
          let j = judge();
          const needed = () => { const c = [...j.change, ...j.flash]; return same && !c.some((f) => f.size) && pointsOf(c) <= LARGE && ((j.change.length && !faint(j.change)) || j.flash.some(strong)); };
          let rounds = 0;
          for (; rounds < 3 && needed(); j = judge()) {
            rounds++; found.compared.controls++;
            const opened = [];
            try {
              for (const g of await Promise.allSettled([0, 1].map(async () => {
                const context = await browser.newContext(); opened.push(context);
                const page = await browser.page({ context });
                if (before) await page.before(before);
                await page.bypassWorker(bypass);
                await page.size(w.width, w.height, w);
                const looks = [];
                for (let v = 0; v < as.length; v++) looks.push(await visit(page, bases[0], address, quiet));
                return looks;
              }))) {
                if (g.status === 'rejected') { if (/^Edge|closed or crashed/.test(g.reason.message)) throw g.reason; say(`${address} at ${w.name}: a control could not be taken: ${g.reason.message}`); }
                else for (const look of g.value) if (['where', 'text', 'fields'].every((k) => look[k] === x[k]) && new Set(sameBar(look.html, x.html)).size === 1) control.push(look.pictures);
              }
            } finally { for (const c of opened) await browser.closeContext(c).catch((e) => say(`A context of the control was not closed: ${e.message}`)); }
          }
          const pics = (k) => { for (const [side, v] of [['a', as.at(k)], ['b', bs.at(k)]]) for (const { y: from, png } of v) save(`${file}-${side}${from ? `-from${from}` : ''}.png`, png); return { a: `${file}-a.png`, b: `${file}-b.png` }; };
          const loud = j.flash.filter(strong);
          if (j.change.length && !faint(j.change)) differ('picture', { ...pics(-1), what: describe(j.change), noisePoints: pointsOf(j.seen) });
          else if (loud.length) {
            const worst = loud.reduce((p, q) => (q.size || (!p.size && q.most > p.most) ? q : p));
            const takes = new Set(loud.flatMap((f) => (f.size ? f.takes : f.each.flatMap((m, k) => (m > FLASH ? [k + 1] : [])))));
            differ(takes.size === 1 && takes.has(1) ? 'picture, the first time only' : 'picture, not every time', { ...pics(worst.take - 1), what: describe(loud) });
          } else {
            const beside = [...j.seen, ...j.flash];
            // The two sides against each other on each take. The saved pair is the take on which they differ most, so that the
            // pictures show what the entry counts
            const takes = as.map((p, k) => picturesDiff(p, bs[k]) ?? []);
            const rank = takes.map((t) => t.reduce((n, f) => Math.max(n, (f.size ? 256 : f.most) * 1e9) + (f.points ?? 0), 0));
            const worst = rank.indexOf(Math.max(...rank));
            const strongest = (parts) => Math.max(0, ...parts.map((f) => f.most ?? 0));
            if (j.change.length) {
              const points = pointsOf(j.change);
              told.push(`faint drawing noise (${points} points by 1 of 255, still there when taken again)${beside.length ? `; beside it noise by up to ${strongest(beside)} of 255` : ''}`);
              // `points` and `what` are of the faint change alone; `most` is the strongest of the page, and `beside` tells of the rest
              found.noise.push({ ...label, faint: true, points, most: strongest([...j.change, ...beside, ...takes.flat()]), ...pics(worst), what: describe(j.change), ...(beside.length ? { beside: describe(beside) } : {}) });
            } else {
              const [points, most] = [pointsOf(beside), strongest(beside)];
              told.push(`drawing noise (${points} points by up to ${most} of 255, ${j.flash.length ? 'some of them gone on another take' : 'drawn both ways by the older build'})`);
              found.noise.push({ ...label, points, most, control: rounds, ...pics(worst), what: describe(beside) || 'a part that only some takes of the older build have' });
            }
          }
        }
      } catch (e) {
        found.errors.push({ ...label, error: e.message });
        told.push(`ERROR ${e.message}`);
        if (/^Edge|closed or crashed/.test(e.message.replace(/^on (both sides, )?[ab]: /, ''))) throw e;
      }
      say(`${address} at ${w.name}: ${told.join(', ') || 'no difference'}`);
    };
    // What the visits left in storage. A release renames the cache of the site's files: that is told under `notes`. Another number of
    // caches, or another name of the cache of saved pictures, is a difference of its own kind (see `cacheNames`)
    const compareStored = async (found, both, sides, { own, from, after, during }) => {
      try {
        const [x, y] = await both(async (page) => { await page.workerSettled(); return dump(page); });
        // A path that ends at the row is taken for what is below it, so that a pack that is missing on one side stays a difference
        const paths = ignore.map((path) => (/\/rows\/[^/]+$/.test(path) ? `${path}/**` : path));
        const d = diff(x.data, y.data, { ignore: paths });
        found.compared.storedValues = d.compared;
        found.stored = x.counts;
        const kept = cacheNames(x.data, y.data, d.differences);
        for (const note of kept.notes) found.notes.push({ address: 'stored data', size: after, ...note });
        for (const { path, ...values } of kept.differences) found.differences.push({ address: path, size: after, kind: path.startsWith('caches') ? 'cache name' : 'stored data', ...values });
        if (ignore.length) {
          const file = d.ignored.length ? `ignored${apart ? `-${from + 1}` : ''}.json` : undefined;
          if (file) { save(file, JSON.stringify(d.ignored, null, 1)); say(`--ignore hid ${d.ignored.length} stored values${apart ? ` at ${own[0].name}` : ''}: see ${folder}/${file}`); }
          found.notes.push({ address: 'stored data', size: after, kind: 'left out by --ignore', paths: ignore, values: d.ignored.length, such: d.ignored.slice(0, 3).map((i) => i.path), unused: ignore.filter((_, i) => d.unused.includes(paths[i])), file });
        }
      } catch (e) { found.errors.push({ address: 'stored data', size: after, error: e.message }); }
      // The offline worker is shared by the pages, so its requests and errors cannot be given to one address
      const workers = sides.map(({ page }) => [...new Set(page.workerErrors.map(level))].sort());
      if (workers[0].join('\n') !== workers[1].join('\n')) found.differences.push({ address: 'offline worker', size: during, kind: 'console error', ...listDiff(...workers) });
    };
    /** The work of a lane: the sizes `own`, the first of them number `from`, in one pair of contexts. Gives back its part of the report. */
    const group = (own, from) => async (opened) => {
      const found = { compared: Object.fromEntries(['visits', 'texts', 'htmls', 'pictures', 'storedValues', 'letters', 'controls'].map((k) => [k, 0])), stored: undefined, differences: [], noise: [], errors: [], notes: [] };
      const [after, during] = ['after all visits', 'all visits'].map((words) => (apart ? `${own[0].name}, ${words}` : words));
      const visits = own.flatMap((w, i) => at.map((address, k) => ({ w, address, number: (from + i) * at.length + k + 1 })));
      const contexts = [];
      const sides = [];
      let begun = 0;
      try {
        for (const base of bases) {
          contexts.push(await browser.newContext());
          const page = await browser.page({ context: contexts.at(-1) });
          if (before) await page.before(before);
          await page.bypassWorker(bypass);
          sides.push({ base, page });
        }
        opened();
        const both = bothOf(sides);
        for (const v of visits) { begun++; await compareOne(found, both, v); }
        await compareStored(found, both, sides, { own, from, after, during });
      } catch (e) {
        // A page that broke, or an answer that did not come, ends the work of its own size only; without the browser no size can go on
        if (!apart || browserEnded(e.message)) throw e;
        for (const { w, address } of visits.slice(begun)) found.errors.push({ address, size: w.name, error: notReached(e.message) });
        found.errors.push({ address: 'stored data', size: after, error: notReached(e.message) });
        say(`${own[0].name}: ERROR the rest of this size was not looked at: ${e.message}`);
      } finally {
        // Each side holds several processes, and the guard for the PC looks only when a browser or a lane starts: so nothing stays open for the next size, or in a browser of the caller
        if (given || apart) for (const c of contexts) await browser.closeContext(c).catch((e) => say(`A context was not closed: ${e.message}`));
      }
      return found;
    };
    const done = await runLanes(apart ? windows.map((w, i) => group([w], i)) : [group(windows, 0)], { asked, browser, pages: LANE_PAGES, measure });
    report.lanes = { ...done.lanes, ...(asked > 1 && !bypass ? { why: 'with the offline worker (--worker) all sizes share one storage, so one lane does them in turn' } : {}) };
    for (const found of done.results) {
      for (const [k, n] of Object.entries(found.compared)) report.compared[k] += n;
      for (const k of ['differences', 'noise', 'errors', 'notes']) report[k].push(...found[k]);
    }
    report.stored = apart ? Object.fromEntries(done.results.map((found, i) => [windows[i].name, found.stored])) : done.results[0].stored;
    report.outside = [...new Map(browser.outside.map((o) => [`${o.by} ${o.url}`, o])).values()];
    for (const what of browser.foreign(bases)) report.notes.push({ kind: 'served by somebody else', what });
  } finally {
    if (!given) report.browser = await browser?.close();
    for (const s of servers) await s.close();
  }
  report.guard = browser.guard;
  delete report.browser?.outside;
  delete report.browser?.guard;
  report.complete = report.errors.length === 0;
  report.kinds = Object.entries(Object.groupBy(report.differences, (d) => d.kind)).map(([kind, list]) => `${kind}: ${list.length}`);
  return report;
}

await cli(import.meta, async (args) => {
  const { values, positionals: [a, b] } = parseArgs({ args, allowPositionals: true, options: { at: { type: 'string', multiple: true }, size: { type: 'string', multiple: true }, before: { type: 'string' }, out: { type: 'string' }, worker: { type: 'boolean' }, ignore: { type: 'string', multiple: true }, port: { type: 'string' }, lanes: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!a || !b) throw new Error('Which two builds? node pages.mjs <folder or address> <folder or address> --at app/index.html#kt24/rules --size 390x844');
  const port = values.port === undefined ? undefined : readPort(values.port);
  const report = await comparePages({ a, b, port, at: values.at, sizes: values.size, before: values.before && readFileSync(values.before, 'utf8'), out: values.out, bypass: !values.worker, ignore: values.ignore, lanes: values.lanes, scratch: values.scratch, limits: limitsFrom(values) });
  return { tool: 'pages', a, b, ...report, code: exitCode(report) };
});
