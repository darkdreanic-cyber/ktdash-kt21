// Compares the same addresses on two builds: visible text, HTML, pictures of the whole page, requests, errors, stored data.
//   node pages.mjs <a> <b> --at <address>... --size 390x844 --size 1366x1024 [--before <file.js>] [--out <folder>]
// <a> and <b> are folders (served for the time of the run) or addresses such as http://127.0.0.1:5743/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { cli, say, scratch } from './common.mjs';
import { pictureDiff } from './picture.mjs';
import { serve } from './serve.mjs';
import { diff, dump } from './store.mjs';

/** The one thing made level: the letters Vite puts into the names of the files it builds (`assets/index-DRgxyD_L.js`). */
export const level = (html) => html.replace(/(\bassets\/[\w.]+)-[\w-]{8}\.(js|css)\b/g, '$1-*.$2');

/** The most points of a page that may differ on the first take alone and still be called noise of the drawing. The real site gave 32 of some millions. */
export const NOISE = 500;

/** 0: everything was looked at and nothing differs. 1: something differs. 2: something could not be looked at, whatever else was found. */
export const exitCode = (report) => (report.errors.length ? 2 : report.differences.length ? 1 : 0);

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
  const [text, html, unseen] = await page.read(() => [document.body.innerText, document.documentElement.outerHTML, [...document.images].filter((i) => i.checkVisibility() && i.getClientRects().length && !(i.complete && i.naturalWidth)).map((i) => i.currentSrc || i.src)]);
  if (!text.trim()) throw new Error('the page shows no text at all');
  // Errors and requests in the order of their names: which comes first is chance
  return {
    where: own(page.at), text, html: level(html), pictures: await page.wholePicture(), unseen: [...new Set(unseen.map(own))].sort(),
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
const describe = (parts) => parts.map((p) => (p.size ? `the part from ${p.from} down: ${p.size}` : `the part from ${p.from} down: ${p.points} points differ in the box ${p.box.join(',')}, by up to ${p.most} of 255`)).join('; ');

/**
 * Options: `a`, `b` (folders or addresses), `at` (addresses below them), `sizes`, `before` (a script to run before the pages'
 * own), `out` (a name in out/ of the scratch folder for the texts and pictures that differ), `bypass` (default: past the offline worker),
 * `quiet` (see `Page.quiet`), `browser` (one that is open already).
 */
export async function comparePages({ a, b, at, sizes, before, out = 'pages', bypass = true, quiet, scratch: label, limits, browser: given }) {
  if (!at?.length || !sizes?.length) throw new Error('Nothing to compare: give at least one address (--at) and one window size (--size)');
  const windows = sizes.map((s) => ({ name: s, ...readSize(s) }));
  const folder = `${scratch(label)}/out/${out}`;
  const servers = [];
  const report = {
    compared: { addresses: at.length, sizes: sizes.length, visits: 0, texts: 0, htmls: 0, pictures: 0, storedValues: 0, letters: 0 },
    // Each with its address, its window, its kind and a short piece of both sides
    differences: [],
    // Pictures that differed in a few points at first (see NOISE) and were the same when taken again
    noise: [],
    // What could not be looked at: the comparison is not complete while this holds anything
    errors: [],
    // What was the same on both sides but deserves a look: pictures that did not load, refused files, errors, requests to other hosts
    notes: [],
    folder: undefined,
  };
  let browser = given;
  const contexts = [];
  const save = (name, data) => { mkdirSync(folder, { recursive: true }); report.folder = folder; writeFileSync(`${folder}/${name}`, data); };
  try {
    const bases = [];
    for (const side of [a, b]) {
      if (/^http:/.test(side)) { bases.push(side.endsWith('/') ? side : `${side}/`); continue; }
      if (!existsSync(side)) throw new Error(`There is no folder ${side}`);
      servers.push(await serve(side, 5743, { next: true }));
      bases.push(servers.at(-1).address);
    }
    browser ??= await startEdge({ scratch: label, limits });
    const sides = [];
    // Both sides at once. When one fails the other is still waited for: a page that is busy with this address must not be sent to the next one
    const both = async (act) => {
      const ends = await Promise.allSettled(sides.map(async ({ page, base }) => act(page, base)));
      const failed = ends.findIndex((e) => e.status === 'rejected');
      if (failed >= 0) throw new Error(`on ${ends.every((e) => e.status === 'rejected') ? 'both sides, a' : 'ab'[failed]}: ${ends[failed].reason.message}`);
      return ends.map((e) => e.value);
    };
    for (const base of bases) {
      contexts.push(await browser.newContext());
      const page = await browser.page({ context: contexts.at(-1) });
      if (before) await page.before(before);
      await page.bypassWorker(bypass);
      sides.push({ base, page });
    }
    for (const w of windows) for (const address of at) {
      const label = { address, size: w.name };
      const told = [];
      try {
        const look = () => both(async (page, base) => { await page.size(w.width, w.height, w); return visit(page, base, address, quiet); });
        const [x, y] = await look();
        report.compared.visits++;
        const file = `${String(report.compared.visits).padStart(3, '0')}-${address.replace(/\W+/g, '-').slice(0, 60)}-${w.width}x${w.height}`;
        const differ = (kind, sides) => { told.push(kind); report.differences.push({ ...label, kind, ...sides }); };
        if (x.where !== y.where) differ('address', { a: x.where, b: y.where });
        for (const kind of ['text', 'html']) {
          report.compared[`${kind}s`]++;
          report.compared.letters += x[kind].length;
          if (x[kind] === y[kind]) continue;
          differ(kind, part(x[kind], y[kind]));
          for (const [side, v] of [['a', x], ['b', y]]) save(`${file}-${side}.${kind === 'text' ? 'txt' : 'html'}`, v[kind]);
        }
        for (const [kind, name] of [['errors', 'console error'], ['outside', 'request to another host'], ['refused', 'file that did not load'], ['unseen', 'picture that did not load']]) {
          if (x[kind].join('\n') !== y[kind].join('\n')) differ(name, listDiff(x[kind], y[kind]));
          const shared = x[kind].filter((v) => y[kind].includes(v));
          if (shared.length) report.notes.push({ ...label, on: 'both sides', kind: name, what: shared.slice(0, 5), ...(shared.length > 5 ? { more: shared.length - 5 } : {}) });
        }
        const first = picturesDiff(x.pictures, y.pictures);
        report.compared.pictures += x.pictures.length;
        if (first) {
          let [p, q, d] = [x, y, first];
          for (let again = 0; d && again < 2; again++) { [p, q] = await look(); d = picturesDiff(p.pictures, q.pictures); }
          for (const [side, v] of [['a', d ? p : x], ['b', d ? q : y]]) for (const { y: from, png } of v.pictures) save(`${file}-${side}${from ? `-from${from}` : ''}.png`, png);
          const files = { a: `${file}-a.png`, b: `${file}-b.png` };
          const points = first.reduce((n, f) => n + (f.points ?? Infinity), 0);
          if (d) differ('picture', { ...files, what: describe(d) });
          else if (points > NOISE) differ('picture, the first time only', { ...files, what: describe(first) });
          else { told.push(`drawing noise (${points} points, gone when taken again)`); report.noise.push({ ...label, points, ...files, what: describe(first) }); }
        }
      } catch (e) {
        report.errors.push({ ...label, error: e.message });
        told.push(`ERROR ${e.message}`);
        if (/^Edge|closed or crashed/.test(e.message.replace(/^on (both sides, )?[ab]: /, ''))) throw e;
      }
      say(`${address} at ${w.name}: ${told.join(', ') || 'no difference'}`);
    }
    // What the visits left in storage. The names of the offline caches change with every release, so they are a kind of their own
    try {
      const [x, y] = await both(async (page) => { await page.workerSettled(); return dump(page); });
      const d = diff(x.data, y.data);
      report.compared.storedValues = d.compared;
      report.stored = x.counts;
      for (const { path, ...values } of d.differences) report.differences.push({ address: path, size: 'after all visits', kind: path.startsWith('caches') ? 'cache name' : 'stored data', ...values });
    } catch (e) { report.errors.push({ address: 'stored data', size: 'after all visits', error: e.message }); }
    // The offline worker is shared by the pages, so its requests and errors cannot be given to one address
    const workers = sides.map(({ page }) => [...new Set(page.workerErrors.map(level))].sort());
    if (workers[0].join('\n') !== workers[1].join('\n')) report.differences.push({ address: 'offline worker', size: 'all visits', kind: 'console error', ...listDiff(...workers) });
    report.outside = [...new Map(browser.outside.map((o) => [`${o.by} ${o.url}`, o])).values()];
  } finally {
    // A browser of the caller goes on, so what was opened in it is closed here: each side holds several processes, and the guard for the PC looks only when a browser starts
    if (given) for (const c of contexts) await browser.closeContext(c).catch((e) => say(`Not closed in the browser that was given: ${e.message}`));
    else report.browser = await browser?.close();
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
  const { values, positionals: [a, b] } = parseArgs({ args, allowPositionals: true, options: { at: { type: 'string', multiple: true }, size: { type: 'string', multiple: true }, before: { type: 'string' }, out: { type: 'string' }, worker: { type: 'boolean' }, ...LIMIT_OPTIONS } });
  if (!a || !b) throw new Error('Which two builds? node pages.mjs <folder or address> <folder or address> --at app/index.html#kt24/rules --size 390x844');
  const report = await comparePages({ a, b, at: values.at, sizes: values.size, before: values.before && readFileSync(values.before, 'utf8'), out: values.out, bypass: !values.worker, scratch: values.scratch, limits: limitsFrom(values) });
  return { tool: 'pages', a, b, ...report, code: exitCode(report) };
});
