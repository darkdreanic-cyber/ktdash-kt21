// Opens the same pages in Edge and in the stand-in for Safari (webkit.mjs) and names what WebKit shows otherwise. NOT an iPhone: README.md.
//   node safari.mjs <folder or address> [--at <address>]... [--size 390x844]... [--look plain|print|contrast|large]... [--script <file.js>] [--before <file.js>] [--out <name>] [--port <port>]
// Without --at it goes through LIST, without --size at iPhone and iPad size, without --look plain.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { checkOut, cli, say, scratch } from './common.mjs';
import { readPort, serve } from './serve.mjs';
import { MAY_SAY, startWebkit } from './webkit.mjs';

export const SIZES = ['390x844', '1024x1366:touch'];
/** A roster of 2021 made by the site itself, opened at `to`; with `play` its game. One set of rosters serves all walks of a tab: each further set would only make the page of rosters higher. */
const old21 = (to, play) => async (page, base) => {
  const ids = JSON.parse(await page.evaluate("sessionStorage.getItem('made-by-safari.mjs')") ?? 'null') ?? await page.evaluate(readFileSync(join(import.meta.dirname, 'kt21-rosters.js'), 'utf8'));
  await page.evaluate((made) => sessionStorage.setItem('made-by-safari.mjs', made), JSON.stringify(ids));
  await page.open(new URL(`${to}rid=${ids['IMP-KAS']}`, base).href);
  if (!play) return;
  const button = "[...document.querySelectorAll('button, a.btn')].find((e) => /^(Deploy|Play with this roster|Play)$/.test(e.textContent.trim()) && !e.disabled && e.checkVisibility())";
  await page.until(`!!(${button})`);
  await page.click(`document && ${button}`);
  await page.until("location.pathname.endsWith('/dashboard.html') && !!document.querySelector('button[aria-label^=\"Wounds minus\"]')");
};
/** The fixed list: each kind of page once. `script` (a file of this folder) or `walk` runs once the page is quiet. */
export const LIST = [
  'app/index.html#kt21/factions', 'app/index.html#kt21/faction/IMP', 'app/index.html#kt21/team/IMP-KAS', 'app/index.html#kt21/team/IMP-INQ', 'app/index.html#kt21/team/ORK-KOM',
  'app/index.html#kt21/rules', 'app/index.html#kt24', 'app/index.html#kt24/team/IMP-KAS', 'app/index.html#kt24/rules', 'app/index.html#kt24/dice',
  'app/index.html#kt18/team/astra-militarum', 'app/index.html#kt24/paint', 'app/index.html#kt24/paint/orks.goffs', 'app/index.html#kt24/paint/paints', 'app/index.html#kt24/settings',
  { at: 'app/index.html#kt24/rosters', script: 'kt24-game.js', name: 'a running game of 2024' }, { at: 'app/index.html#kt18/rules', script: 'kt18-game.js', name: 'a running game of 2018' },
  { at: 'rosters.html', walk: old21('roster.html?', true), name: 'a running game of 2021' }, { at: 'rosters.html', walk: old21('printcards.html?cardsize=tarotvertical&printploys=1&printeqs=1&'), name: 'the print cards of 2021' },
  { at: 'rosters.html', walk: old21('roster.html?'), name: 'a roster of 2021' },
  'index.html', 'maps.html#kt21', 'rosters.html', 'dashboard.html', 'settings.html', 'about.html',
  'killteam.html?fa=IMP&kt=KAS', // an old address that hands over to the app
];
/** What counts as another place or size, in pixels: letters are drawn by another engine, so a word can be a little wider. */
export const SLACK = { x: 6, width: 8, height: 5, gap: 24, page: 60 };

/* Runs in the page, in both browsers */
function readPage() {
  const wide = document.documentElement.clientWidth;
  const items = []; const cut = []; const off = []; const small = [];
  // Words from the text itself, without spaces: the two engines write innerText differently (spaces between boxes, numbers of lists, choices of a closed list, parts not drawn yet)
  const hidden = (e) => e.closest('script, style, noscript, template, option') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const plain = (root) => { const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let all = ''; for (let n; (n = walk.nextNode());) if (n.data.trim() && !hidden(n.parentElement)) all += n.data; return all.replace(/\s+/g, ' ').trim(); };
  const control = (e) => /^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(e.tagName) || (e.tagName === 'A' && e.hasAttribute('href')) || /^(button|tab|combobox|checkbox|option|link)$/.test(e.getAttribute('role') ?? '');
  for (const e of document.body.querySelectorAll('*')) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own && !control(e) && !/^(img|svg|canvas)$/i.test(e.tagName)) continue;
    // An inline box that begins a new line can leave an empty bit at the end of the line before, in one engine only: a bit of 6 or less that stands alone on its line does not count
    const bits = [...e.getClientRects()].filter((c, i, all) => c.height && (c.width > 6 || all.length === 1 || all.some((d, j) => j !== i && d.width > 6 && Math.abs(d.top - c.top) < 4)));
    if (!bits.length || !bits.some((c) => c.width)) continue;
    const r = { left: Math.min(...bits.map((c) => c.left)), right: Math.max(...bits.map((c) => c.right)), top: Math.min(...bits.map((c) => c.top)), bottom: Math.max(...bits.map((c) => c.bottom)) };
    Object.assign(r, { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });
    const words = String((own && plain(e)) || e.getAttribute('aria-label') || e.getAttribute('src') || plain(e) || e.getAttribute('class') || '').replace(/\s+/g, '').slice(0, 60);
    const item = { tag: e.tagName, words, x: Math.round(r.x), y: Math.round(r.y + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
    items.push(item);
    const s = getComputedStyle(e);
    if (own && ((s.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && e.clientWidth) || (/hidden|clip/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight))) cut.push(words);
    if (r.right > wide + 1 || r.left < -1) off.push(words);
    if (control(e) && (r.width < 43.5 || r.height < 43.5)) small.push(`${e.tagName} ${words}`);
  }
  return { text: plain(document.body), high: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth - wide, items, cut, off, small,
    // noimg.jpg is what the site puts in the place of a picture that did not come. A late picture that is not shown was never asked for
    broken: [...document.images].filter((i) => /\/noimg\.jpg$/.test(i.src) || (i.complete && i.src && !i.naturalWidth && (i.loading !== 'lazy' || i.checkVisibility()))).map((i) => i.getAttribute('src')) };
}

const without = (a, b) => { const rest = [...b]; return a.filter((v) => { const i = rest.indexOf(v); if (i >= 0) rest.splice(i, 1); return i < 0; }); };
function part(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; const cut = (t) => t.slice(Math.max(0, i - 40), i + 80); return { edge: cut(a), webkit: cut(b) }; }

/** What WebKit shows otherwise than Edge: a list of { kind, ... }. `edge` and `webkit` are answers of readPage with their errors. */
export function compareEngines(edge, webkit, slack = SLACK) {
  const found = [];
  const [e0, w0] = [edge, webkit].map((s) => s.text.replace(/\s+/g, ''));
  if (e0 !== w0) found.push({ kind: 'words', ...part(e0, w0) });
  for (const [kind, key] of [['console errors', 'errors'], ['cut-off text', 'cut'], ['runs out at the side', 'off'], ['picture missing', 'broken'], ['control under 44', 'small']]) {
    const more = without(webkit[key], edge[key]); const less = without(edge[key], webkit[key]);
    if (more.length) found.push({ kind, onlyWebkit: more });
    if (less.length) found.push({ kind: `${kind}, in Edge only`, onlyEdge: less });
  }
  if (Math.abs(webkit.sideways - edge.sideways) > 1) found.push({ kind: 'sideways scroll', edge: edge.sideways, webkit: webkit.sideways });
  const waiting = new Map();
  for (const i of edge.items) { const k = `${i.tag} ${i.words}`; if (!waiting.has(k)) waiting.set(k, []); waiting.get(k).push(i); }
  const moved = [];
  const alone = [];
  // Up and down against the element before: against the top of the page one line more would move all that follows
  const gaps = []; let before;
  for (const w of webkit.items) {
    const e = waiting.get(`${w.tag} ${w.words}`)?.shift();
    if (!e) { alone.push(`${w.tag} ${w.words}`); continue; }
    if (before && Math.abs((w.y - before.w.y) - (e.y - before.e.y)) > slack.gap) gaps.push({ tag: w.tag, words: w.words, after: before.w.words, edge: e.y - before.e.y, webkit: w.y - before.w.y });
    before = { w, e };
    if (Math.abs(w.x - e.x) > slack.x || Math.abs(w.width - e.width) > slack.width || Math.abs(w.height - e.height) > slack.height) moved.push({ tag: w.tag, words: w.words, edge: [e.x, e.y, e.width, e.height], webkit: [w.x, w.y, w.width, w.height] });
  }
  const left = [...waiting.values()].flat().map((i) => `${i.tag} ${i.words}`);
  if (alone.length || left.length) found.push({ kind: 'element on one side only', onlyWebkit: alone, onlyEdge: left });
  if (moved.length) found.push({ kind: 'place or size', count: moved.length, moved });
  if (gaps.length) found.push({ kind: 'higher or lower than the element before it', count: gaps.length, moved: gaps });
  if (Math.abs(webkit.high - edge.high) > slack.page) found.push({ kind: 'height of the page', edge: edge.high, webkit: webkit.high });
  return found;
}
export const safariExit = (report) => (report.errors.length || report.outside.length ? 2 : report.differences.length ? 1 : 0);

// Both engines go without the offline worker: Edge passes it by, Playwright blocks it, and Settings then says two different things
const NO_WORKER = 'delete Navigator.prototype.serviceWorker';
const LOOKS = { plain: {}, print: { media: 'print' }, contrast: { contrast: 'more' }, large: { before: "localStorage.setItem('kt-app.text-size', 'extra')" } };
/** The same look in both engines */
async function setLook(page, { media, contrast }) {
  if (page.look) return page.look({ media: media ?? null, contrast: contrast ?? null });
  return page.send('Emulation.setEmulatedMedia', { media: media ?? '', features: contrast ? [{ name: 'prefers-contrast', value: contrast }] : [] });
}

/** Options: `side` (folder or address), `at`, `sizes`, `looks`, `script` and `before` (texts), `out` (a name), `port`, `scratch`, `limits`. */
export async function compareSafari({ side, at = LIST, sizes = SIZES, looks = ['plain'], script, before, out = 'safari', port = 5743, scratch: label, limits }) {
  checkOut(out);
  for (const l of looks) if (!LOOKS[l]) throw new Error(`"${l}" is no look: plain, print, contrast or large`);
  const windows = sizes.map((s) => ({ name: s, ...readSize(s) }));
  const entries = at.map((e) => (typeof e === 'string' ? { at: e } : e)).map((e) => ({ name: e.at, ...e }));
  const folder = `${scratch(label)}/out/${out}`;
  const report = { compared: 0, differences: [], errors: [], pages: [], folder };
  let server; const open = {};
  try {
    let base = side;
    if (!/^http:/.test(side ?? '')) { if (!side || !existsSync(side)) throw new Error(`There is no folder ${side}`); server = await serve(side, port, { next: true }); base = server.address; }
    if (!base.endsWith('/')) base += '/';
    open.webkit = await startWebkit({ scratch: label, limits });
    open.edge = await startEdge({ scratch: label, limits });
    report.versions = { edge: open.edge.version, webkit: open.webkit.version };
    mkdirSync(folder, { recursive: true });
    let n = 0;
    for (const l of looks) for (const w of windows) {
      const look = LOOKS[l];
      const sides = {};
      for (const k of ['edge', 'webkit']) {
        const context = await open[k].newContext();
        const page = await open[k].page({ context });
        for (const s of [NO_WORKER, look.before, before]) if (s) await page.before(s);
        await page.bypassWorker();
        await page.size(w.width, w.height, w);
        sides[k] = { page, context };
      }
      for (const e of entries) {
        const file = `${String(++n).padStart(3, '0')}-${l}-${w.width}-${e.name.replace(/^app\/index\.html#?/, '').replace(/[^\w]+/g, '-')}`.slice(0, 90);
        const started = performance.now();
        const seen = {};
        const answers = await Promise.allSettled(Object.entries(sides).map(async ([k, { page }]) => {
          await page.open(new URL(e.at, base).href);
          const run = e.script ? readFileSync(join(import.meta.dirname, e.script), 'utf8') : script;
          if (e.walk) await e.walk(page, base);
          else if (run) await page.evaluate(run);
          if (e.walk || run) await page.quiet({ status: false });
          await setLook(page, look);
          await page.scrollThrough();
          await page.quiet({ status: false });
          const own = (t) => t.replaceAll(base, '');
          const read = await page.read(readPage);
          seen[k] = { ...read, errors: page.errors.map(own).sort(), where: own(await page.read('location.href')) };
          for (const { y, png } of await page.wholePicture()) writeFileSync(`${folder}/${file}-${k}${y ? `-from${y}` : ''}.png`, png);
          await setLook(page, {});
        }));
        const wrong = answers.map((a, i) => a.status === 'rejected' && `${Object.keys(sides)[i]}: ${a.reason.message}`).filter(Boolean);
        const where = { name: e.name, size: w.name, look: l };
        if (wrong.length) { report.errors.push({ ...where, error: wrong.join('; ') }); say(`${e.name} ${w.name} ${l}: ERROR ${wrong.join('; ')}`); continue; }
        report.compared++;
        const found = compareEngines(seen.edge, seen.webkit);
        // A roster and a game get an id by chance
        const level = (at) => at.replace(/\brid=[\w-]+/, 'rid=*').replace(/(#kt\d\d\/(dashboard|roster|match)\/)[^/?]+/, '$1*');
        if (level(seen.edge.where) !== level(seen.webkit.where)) found.push({ kind: 'another address', edge: seen.edge.where, webkit: seen.webkit.where });
        report.pages.push({ ...where, at: level(seen.edge.where) });
        report.differences.push(...found.map((f) => ({ ...where, file, ...f })));
        writeFileSync(`${folder}/${file}.json`, JSON.stringify(found, null, 1));
        say(`${e.name} ${w.name} ${l}: ${found.length ? found.map((f) => f.kind + (f.count ? ` ${f.count}` : '')).join(', ') : 'the same'} (${((performance.now() - started) / 1000).toFixed(1)} s)`);
      }
      for (const [k, { context }] of Object.entries(sides)) await open[k].closeContext(context);
    }
    report.outside = [...new Set(['edge', 'webkit'].flatMap((k) => open[k].outside.map((o) => `${k}: ${o.url}`)))];
    report.maySay = MAY_SAY({ version: open.webkit.version.replace('WebKit ', ''), pages: new Set(report.pages.map((p) => p.name)).size, sizes: sizes.map((s) => s.replace(':touch', '')), looks, compared: report.compared });
  } finally {
    for (const k of ['edge', 'webkit']) { const end = await open[k]?.close().catch((e) => ({ error: e.message })); if (end?.error) report.errors.push({ name: k, error: end.error }); if (end?.guard) (report.guard ??= {})[k] = end.guard; }
    await server?.close();
  }
  writeFileSync(`${folder}/answer.json`, JSON.stringify(report, null, 1));
  return report;
}

const shorten = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) && v.length > 5 ? [...v.slice(0, 5), { more: v.length - 5 }] : v]));
await cli(import.meta, async (args) => {
  const { values, positionals: [side, more] } = parseArgs({ args, allowPositionals: true, options: { at: { type: 'string', multiple: true }, size: { type: 'string', multiple: true }, look: { type: 'string', multiple: true }, script: { type: 'string' }, before: { type: 'string' }, out: { type: 'string' }, port: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!side || more) throw new Error('Which build? node safari.mjs <folder or address> [--at app/index.html#kt21/factions]');
  const read = (f) => f && readFileSync(f, 'utf8');
  const report = await compareSafari({ side, at: values.at, sizes: values.size, looks: values.look, script: read(values.script), before: read(values.before), out: values.out, port: values.port === undefined ? undefined : readPort(values.port), scratch: values.scratch, limits: limitsFrom(values) });
  return { tool: 'safari', side, compared: report.compared, count: report.differences.length, ...report, differences: report.differences.slice(0, 25).map(shorten), code: safariExit(report) };
});
