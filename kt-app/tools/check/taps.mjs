// Taps the plus of rows three times at one place, measured once, and names the taps that were lost, that hit a neighbour, or that
// moved the list under the finger. It measures places and counts, nothing on contrast, size or a real finger: it is Edge's tap and
// Edge's scrolling, not Safari's (Edge may also move a tap to the nearest thing to tap, see README).
//   node taps.mjs <address> --rows <selector> --plus <selector inside a row> --count <selector inside a row>
//                 [--box <expression>] [--script <file.js>] [--before <file.js>] [--size 375x812]...
// Sizes: 375x812 and 390x844 unless given, each a touch window as a phone's (a size ending in :mouse is not). --box is the thing
// that holds the rows (the page itself without it). --script brings the page to the state with the rows, as in targets.mjs.
// A case is one size, one scroll place (top, middle, end: all that is found to scroll the rows is scrolled there at once), one
// height (the middle of the plus, 15 px above and below it) and one row (first, middle and lowest of those whose plus lies under
// the point): 54 cases with the two sizes. Each case opens the page anew in a storage of its own. A count is the whole number its
// text begins with ("0 of 1" is 0).
// Exit code: 0 every case good; 1 a tap was lost, hit a neighbour, moved the row or counted more than once; 2 something could not
// be measured (nothing worse found), or there was an error (also beside lost taps). Takes minutes on the built app: run it in the
// background, input closed.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { cli, say, sleep } from './common.mjs';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';

export const SIZES = ['375x812', '390x844'];
/** How far down the box is scrolled: a share of what can be scrolled. */
export const PLACES = { top: 0, middle: 0.5, end: 1 };
/** Where the finger comes down, in px from the middle of the plus. */
export const HEIGHTS = { middle: 0, above: -15, below: 15 };
export const ROWS = ['first', 'middle', 'lowest'];
const TAPS = 3;
// How long after a tap a count may take to change, when the page was quiet at once: a slow store on a busy PC
const PATIENCE = 1000;

/** 0 every case good, 1 something got lost, hit, moved or counted more than once, 2 something was not looked at. */
export const tapsExit = (report) => {
  if (report.errors.length) return 2;
  if (report.notGood.some((e) => e.kinds.some((k) => k !== 'not measured')) || report.outside.length) return 1;
  return report.notGood.length ? 2 : 0;
};

/* ---- In the page ---- */

/** The box, the rows and, when something is missing, which. */
function findRows(o, getBox) {
  const box = getBox ? getBox() : null;
  if (getBox && !box) return { no: 'there is no box: --box names nothing' };
  const all = [...(box ?? document).querySelectorAll(o.rows)];
  if (!all.length) return { no: 'there is no row: --rows meets nothing' };
  const rows = all.filter((r) => r.querySelector(o.plus) && r.querySelector(o.count));
  if (rows.length === all.length) return { box, rows };
  if (rows.length) return { no: `${all.length - rows.length} of ${all.length} rows have no plus or no count: they would not be tried` };
  return { no: all.some((r) => r.querySelector(o.plus)) ? 'no row has a count: --count meets nothing inside a row' : 'no row has a plus: --plus meets nothing inside a row' };
}

/**
 * Scrolls everything found to scroll the rows, all to the same share of its way: each box around any row that scrolls up and down,
 * the body included, and the page too. Around means out through a slot and out of a shadow tree, as far as a fixed box that nothing
 * carries along (one with no offsetParent). The way runs from where a box itself stops at one end to where it stops at the other (a
 * list that begins at its foot counts upwards from 0). Answers how far the furthest of them stood from that share before (`off`),
 * and whether rows lie out of view that nothing found scrolls (`away`, not looked at for share 0). Nothing is left scrolled sideways
 * by that look: the taps are for the columns a visitor sees.
 */
function scrollRows(o, getBox, share, find) {
  const found = find(o, getBox);
  if (found.no) return found;
  const scrollers = new Set();
  // Every box around a row, and the page: where each stands sideways, before anything is moved
  const around = new Set([document.scrollingElement, document.documentElement, document.body]);
  for (const row of found.rows) for (let p = row; p && !around.has(p); p = p.assignedSlot ?? p.parentElement ?? p.getRootNode().host) around.add(p);
  const lefts = [...around].filter((s) => s).map((s) => [s, s.scrollLeft]);
  for (const row of found.rows) {
    let p = row;
    for (; p && p !== document.documentElement; p = p.assignedSlot ?? p.parentElement ?? p.getRootNode().host) {
      const style = getComputedStyle(p);
      if (/auto|scroll/.test(style.overflowY) && p.scrollHeight > p.clientHeight + 1) scrollers.add(p);
      if (style.position === 'fixed' && !p.offsetParent) break;
    }
    // None in a page without a doctype whose body scrolls: the body was added above then
    if (p === document.documentElement && document.scrollingElement) scrollers.add(document.scrollingElement);
  }
  let off = 0;
  let moving = false;
  const left = [...scrollers].map((s) => {
    const was = s.scrollTop;
    const go = (top) => { s.scrollTo({ top, behavior: 'instant' }); return s.scrollTop; };
    const low = go(-1e7);
    const high = go(1e7);
    const top = go(low + (high - low) * share);
    if (high - low > 1) moving = true;
    off = Math.max(off, Math.abs(top - was));
    return { s, top };
  });
  globalThis.ktLeft = left;
  // A row is out of view when what lies at the middle of its plus is no part of it
  const out = (row) => {
    const plus = row.querySelector(o.plus);
    const b = plus.getBoundingClientRect();
    return row.checkVisibility({ visibilityProperty: true }) && plus.checkVisibility({ visibilityProperty: true }) && b.width > 0 && b.height > 0
      && !row.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
  };
  // With nothing that moves, every place is the top once more. Else the browser is asked to bring each row out of view into view,
  // and what was found is put back: a row that then stands elsewhere is scrolled by something that was not taken to this place
  const away = share > 0 && found.rows.some((row) => {
    if (!out(row)) return false;
    if (!moving) return true;
    const before = row.getBoundingClientRect().top;
    row.querySelector(o.plus).scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    for (const { s, top } of left) s.scrollTo({ top, behavior: 'instant' });
    for (const [s, x] of lefts) s.scrollTo({ left: x, behavior: 'instant' });
    return Math.abs(row.getBoundingClientRect().top - before) > 2;
  });
  return { off, away };
}

/** Whether everything that was scrolled still stands where it was left. */
function stayed() {
  return globalThis.ktLeft.every(({ s, top }) => Math.abs(s.scrollTop - top) <= 2);
}

/**
 * The row of a case, among those whose plus lies under the point `dy` px from its middle, and the place to tap. Keeps what is
 * read afterwards in the page.
 */
function chooseRow(o, getBox, dy, which, find) {
  const found = find(o, getBox);
  if (found.no) return found;
  const inView = (from) => found.rows.map((row) => {
    const plus = row.querySelector(o.plus);
    const b = plus.getBoundingClientRect();
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2 + from;
    const hit = b.width && b.height ? document.elementFromPoint(x, y) : null;
    return hit && plus.contains(hit) ? { row, x, y } : null;
  }).filter(Boolean).sort((a, b) => a.y - b.y);
  if (!inView(0).length) return { no: 'no row is in view with the middle of its plus' };
  const seen = inView(dy);
  if (!seen.length) return { none: true };
  const chosen = seen[which === 'first' ? 0 : which === 'middle' ? seen.length >> 1 : seen.length - 1];
  const words = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  // The rows as they are at a later read, so that one that comes with a tap is seen
  const now = () => [...((getBox && getBox()) || document).querySelectorAll(o.rows)];
  globalThis.ktTaps = { row: chosen.row, rows: found.rows, now, x: chosen.x, y: chosen.y };
  return { x: chosen.x, y: chosen.y, words: words(chosen.row), others: found.rows.map(words), own: found.rows.indexOf(chosen.row) };
}

function readRows(o) {
  const t = globalThis.ktTaps;
  const shown = (e) => e.isConnected && e.checkVisibility({ visibilityProperty: true });
  const number = (row) => { const m = /^\d+/.exec(row.querySelector(o.count)?.textContent.trim() ?? ''); return m ? Number(m[0]) : null; };
  const gone = !shown(t.row);
  const plus = gone ? null : t.row.querySelector(o.plus);
  // The rows that show before the first tap; one that is hidden then is no neighbour to watch
  t.there ??= t.rows.map(shown);
  const name = (e) => (e ? `${e.localName}${e.id ? `#${e.id}` : ''}${[...e.classList].map((c) => `.${c}`).join('')} "${(e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40)}"` : 'nothing');
  return {
    gone, top: gone ? null : t.row.getBoundingClientRect().top, count: gone ? null : number(t.row),
    others: t.rows.map((r) => (r === t.row || !shown(r) ? null : number(r))),
    // Another row's count that is no number, or that is gone with its row: a tap that hit it would not be seen
    unread: !gone && t.rows.some((r, i) => r !== t.row && t.there[i] && (!shown(r) || number(r) === null)),
    // A row that shows now and did not before the first tap: nothing was read of it, so a tap that hit it would not be seen
    came: !gone && t.now().some((r) => shown(r) && !t.there[t.rows.indexOf(r)]),
    disabled: Boolean(plus && (plus.matches(':disabled') || plus.closest('[aria-disabled="true"], [inert]'))),
    ...(gone ? { at: name(document.elementFromPoint(t.x, t.y)) } : {}),
  };
}

/* ---- What the reads say ---- */

/** The kinds of a case from the reads before the first tap and after each: empty when the case is good. */
export function judge(reads) {
  const [first] = reads;
  const kinds = [];
  const why = [];
  const gone = reads.some((r) => r.gone);
  const notNumber = reads.some((r) => !r.gone && r.count === null);
  if (reads.some((r) => r.disabled)) why.push('the plus is, or becomes, disabled');
  else if (notNumber) why.push('a count is no number');
  else if (gone) kinds.push('lost');
  else if (reads.at(-1).count - first.count < reads.length - 1) kinds.push('lost');
  else if (reads.some((r, i) => i && r.count - reads[i - 1].count !== 1)) kinds.push('uneven');
  const neighbours = first.others.flatMap((n, i) => (reads.some((r) => r.others[i] !== null && n !== null && r.others[i] !== n) ? [i] : []));
  if (neighbours.length) kinds.push('neighbour');
  if (reads.some((r) => !r.gone && Math.abs(r.top - first.top) >= 1)) kinds.push('moved');
  // Beside what the tapped row itself says, so a lost tap stays named
  if (reads.some((r) => r.unread)) why.push('the count of another row is no number, or cannot be read');
  if (reads.some((r) => r.came)) why.push('a row shows that did not show before the first tap');
  if (why.length) kinds.push('not measured');
  return { kinds, neighbours, gone, why: why[0] };
}

/* ---- The run ---- */

const quiet = async (page) => {
  await page.quiet({ ms: 200, status: false });
  await page.until("document.getAnimations().every((a) => a.playState !== 'running' || !Number.isFinite(a.effect?.getComputedTiming().endTime))", { timeout: 5000 }).catch(() => {});
};
const counted = (r) => JSON.stringify([r.gone, r.count, r.others, r.disabled]);

/** One case, in the page it is given: an answer with `words`, `x`, `y` and `reads`, or `none`, or an error. */
async function tapCase(page, o, getBox, { address, script, share, dy, which, patience }) {
  await page.open(address);
  if (script) { await page.evaluate(script); await page.quiet(); }
  const call = (fn, ...more) => page.evaluate(`(${fn})(${JSON.stringify(o)}, ${getBox}, ${more.map((a) => (typeof a === 'function' ? `${a}` : JSON.stringify(a))).join(', ')})`);
  // Twice at the least: what comes near the window may take its real height only then. Again while it was not found where it was left
  let off = 0;
  let away = false;
  // In front, or it draws no frame, and a page hears that it was scrolled only when it draws one
  await page.front();
  for (let i = 0; i < 2 || (off > 2 && i < 8); i++) {
    const scrolled = await call(scrollRows, share, findRows);
    if (scrolled.no) throw Object.assign(new Error(scrolled.no), { ofPage: true });
    ({ off, away } = scrolled);
    // Two frames: the page has then heard of it and done what it does about it, before anybody looks where it stands
    await page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
    await quiet(page);
  }
  // Not "ofPage": another place of the same page may well hold, so the run goes on
  if (off > 2 || !(await page.evaluate(`(${stayed})()`))) throw Object.assign(new Error('the page does not stay where it was scrolled to: this place was not tried'), { ofPage: false });
  if (away) throw Object.assign(new Error('rows lie out of view and nothing was found that scrolls them: this place was not tried'), { ofPage: false });
  const chosen = await call(chooseRow, dy, which, findRows);
  if (chosen.no) throw Object.assign(new Error(chosen.no), { ofPage: !/in view/.test(chosen.no) });
  if (chosen.none) return { none: true };
  const read = () => page.evaluate(`(${readRows})(${JSON.stringify(o)})`);
  const reads = [await read()];
  for (let i = 0; i < TAPS; i++) {
    await page.clickAt(chosen.x, chosen.y);
    await quiet(page);
    let now = await read();
    for (const start = performance.now(); counted(now) === counted(reads.at(-1)) && performance.now() - start < patience;) {
      await sleep(50);
      now = await read();
      if (counted(now) !== counted(reads.at(-1))) { await quiet(page); now = await read(); }
    }
    reads.push(now);
  }
  return { ...chosen, reads };
}

/**
 * Options: `address` (on 127.0.0.1), `rows`, `plus` and `count` (selectors), `box` (an expression), `script` and `before` (the
 * text of a script), `sizes`, `places` (of PLACES), `patience` (milliseconds), `browser` (one that is open already, not closed).
 */
export async function checkTaps({ address, rows, plus, count, box, script, before, sizes = SIZES, places = Object.keys(PLACES), patience = PATIENCE, scratch: label, limits, browser: given }) {
  if (!address || !rows || !plus || !count) throw new Error('Which address, and which --rows, --plus and --count?');
  const windows = sizes.map((s) => ({ name: s, ...readSize(s), touch: !/:mouse$/.test(s) }));
  const unknown = places.filter((p) => !Object.hasOwn(PLACES, p));
  if (unknown.length || !places.length || !windows.length) throw new Error(`Nothing to try: the sizes are like 390x844 and the places ${Object.keys(PLACES).join(', ')}`);
  const o = { rows, plus, count };
  const getBox = box ? `() => (${box})` : 'null';
  const report = { address, tried: { sizes: windows.map((w) => w.name), places }, cases: { tried: 0, good: 0 }, notGood: [], errors: [], consoleErrors: [] };
  const problem = (where, error) => { if (!report.errors.some((e) => e.size === where.size && e.place === where.place && e.error === error)) report.errors.push({ size: where.size, place: where.place, error }); };
  const consoleErrors = new Set();
  const middles = new Map();
  let browser = given;
  let mark;
  let same = { error: '', times: 0 };
  try {
    browser ??= await startEdge({ scratch: label, limits });
    mark = browser.outside.length;
    run: for (const w of windows) for (const place of places) {
      const start = performance.now();
      const before_ = { tried: report.cases.tried, good: report.cases.good };
      for (const height of Object.keys(HEIGHTS)) for (const which of ROWS) {
        const where = { size: w.name, place, height, row: which };
        report.cases.tried++;
        const context = await browser.newContext();
        try {
          const page = await browser.page({ context });
          await page.size(w.width, w.height, w);
          if (before) await page.before(before);
          await page.bypassWorker();
          const got = await tapCase(page, o, getBox, { address, script, share: PLACES[place], dy: HEIGHTS[height], which, patience });
          same = { error: '', times: 0 };
          if (height === 'middle') middles.set(`${w.name} ${place}`, (middles.get(`${w.name} ${place}`) ?? 0) + 1);
          for (const e of page.errors) consoleErrors.add(e);
          if (got.none) {
            report.notGood.push({ ...where, kinds: ['not measured'], why: 'no row has its plus under the point at this height, although rows are in view at the middle' });
            continue;
          }
          const { kinds, neighbours, gone, why } = judge(got.reads);
          if (!kinds.length) { report.cases.good++; continue; }
          report.notGood.push({
            ...where, words: got.words, kinds,
            counts: got.reads.map((r) => r.count), edges: got.reads.map((r) => (r.top === null ? null : Math.round(r.top * 10) / 10)),
            ...(neighbours.length ? { neighbours: neighbours.map((i) => ({ words: got.others[i], counts: got.reads.map((r) => r.others[i]) })) } : {}),
            ...(gone ? { gone: true, at: got.reads.find((r) => r.gone).at } : {}),
            ...(why ? { why } : {}),
          });
        } catch (e) {
          if (/^Edge|closed or crashed/.test(e.message)) throw e;
          problem(where, e.message);
          same = { error: e.message, times: e.message === same.error ? same.times + 1 : 1 };
          // The page is broken, or the selectors are: the other cases would say the same after a long wait each
          if (same.times >= 3 && (e.ofPage ?? true)) { problem(where, `stopped after ${same.times} cases with that error`); break run; }
        } finally { await browser.closeContext(context).catch((e) => say(`A context was not closed: ${e.message}`)); }
      }
      say(`${w.name}, ${place}: ${report.cases.tried - before_.tried} cases, ${report.cases.good - before_.good} good (${((performance.now() - start) / 1000).toFixed(0)} s)`);
    }
    for (const w of windows) for (const place of places) {
      const where = { size: w.name, place };
      if (middles.get(`${w.name} ${place}`) !== ROWS.length && !report.errors.some((e) => e.size === w.name && e.place === place)) problem(where, 'the cases at the middle of the plus were not all tried here');
    }
    if (!report.cases.tried) report.errors.push({ error: 'no case was tried' });
    for (const kind of ['lost', 'neighbour', 'moved', 'uneven', 'not measured']) report.cases[kind] = report.notGood.filter((e) => e.kinds.includes(kind)).length;
    report.consoleErrors = [...consoleErrors];
    report.outside = browser.outside.slice(mark);
    report.guard = browser.guard;
    report.complete = report.errors.length === 0;
  } finally {
    if (!given) {
      const closed = await browser?.close();
      if (closed) { delete closed.outside; delete closed.guard; report.browser = closed; }
    }
  }
  return report;
}

await cli(import.meta, async (args) => {
  const { values, positionals: [address, ...rest] } = parseArgs({
    args, allowPositionals: true,
    options: {
      rows: { type: 'string' }, plus: { type: 'string' }, count: { type: 'string' }, box: { type: 'string' }, script: { type: 'string' }, before: { type: 'string' },
      size: { type: 'string', multiple: true }, ...LIMIT_OPTIONS,
    },
  });
  if (rest.length) throw new Error(`One address at a time: ${rest.join(' ')} is left over`);
  const read = (file) => (file === undefined ? undefined : readFileSync(file, 'utf8'));
  const report = await checkTaps({
    address, rows: values.rows, plus: values.plus, count: values.count, box: values.box, script: read(values.script), before: read(values.before),
    sizes: values.size ?? SIZES, scratch: values.scratch, limits: limitsFrom(values),
  });
  return { tool: 'taps', ...report, code: tapsExit(report) };
});
