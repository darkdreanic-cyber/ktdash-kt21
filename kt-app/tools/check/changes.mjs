// Compares pages that are MEANT to differ: only what a plan names has changed, all of it, and nothing old is left.
//   node changes.mjs <older build> <newer build> --plan <plan.json> [--out <name>] [--port <port>]
// <older> and <newer> are folders (served for the time of the run) or addresses such as http://127.0.0.1:5743/
// It compares the HTML, the visible words, the pictures shown (file, bytes, size of the box) and errors. It does NOT compare how a
// page is drawn (colours, places, letters): the answer says so under `notMeasured`. For pages that must not differ use pages.mjs.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { checkOut, cli, say, scratch } from './common.mjs';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { level, sameBar } from './pages.mjs';
import { readPort, serve } from './serve.mjs';

export const NOT_MEASURED = 'how a page is drawn (colours, places, letters, a changed style file), stored data, the offline copy, anything behind a tap no script made, and which of several like places got which change (read `places`), pictures drawn by ::before and ::after and inside svg, spaces and line ends in the HTML, every page and window size the plan does not name, errors while the storage is filled or on a page that a script leaves again, whether a picture is hidden by `visibility` or `opacity` only (it counts as shown), an own photo beyond its size, old words in a closed box that a tag or a fixed space breaks (a link or bold on one of them: name that wording under `markup` as well), and a picture that may stay, is hidden, and is shown elsewhere by a style file';
/** What the app says for a team, a faction or data it does not have (`NotFound` and `NotLoaded` in its Factions screen). */
const NOT_THERE = /(Kill team|Faction) not found\. Show all factions|The kill team data could not be loaded|No kill teams for this edition yet/i;
/** An address without its server and without what stands after the #, which the app may add to by itself. */
const pageOf = (address) => { const u = new URL(address, 'http://x/'); return u.pathname + u.search; };
/** The most differences told for one look; more are counted. */
const TOLD = 12;

/* ---- The plan ---- */

const KEYS = {
  plan: ['groups', 'pictures', 'texts', 'markup', 'stays', 'known', 'before'],
  group: ['fill', 'sizes', 'looks'], fill: ['at', 'script'], look: ['name', 'at', 'then', 'shows', 'boxes'],
  pair: ['from', 'to', 'on'], stay: ['what', 'on', 'times'],
};
const only = (what, value, keys) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`The plan: ${what} is not an object`);
  for (const k of Object.keys(value)) if (!keys.includes(k)) throw new Error(`The plan: ${what} has "${k}", which this tool does not know (${keys.join(', ')})`);
};
const word = (what, v) => { if (typeof v !== 'string' || !v.trim()) throw new Error(`The plan: ${what} is empty or no text`); return v; };
const list = (what, v) => { if (!Array.isArray(v) || !v.length) throw new Error(`The plan: ${what} is an empty list or none`); return v; };

/** Reads and checks a plan. Refuses whatever would let a run pass without having looked. `script` turns the name of a script into its text. */
export function readPlan(plan, script = (file) => file) {
  only('the plan', plan, KEYS.plan);
  const names = new Set();
  const groups = list('groups', plan.groups).map((g, n) => {
    only(`group ${n + 1}`, g, KEYS.group);
    if (g.fill) { only(`fill of group ${n + 1}`, g.fill, KEYS.fill); word('fill.at', g.fill.at); word('fill.script', g.fill.script); }
    const sizes = list(`sizes of group ${n + 1}`, g.sizes);
    sizes.forEach(readSize);
    if (new Set(sizes).size !== sizes.length) throw new Error(`The plan: group ${n + 1} names a size twice`);
    const looks = list(`looks of group ${n + 1}`, g.looks).map((l) => {
      const look = typeof l === 'string' ? { at: l } : l;
      only('a look', look, KEYS.look);
      const name = word('the name of a look', look.name ?? look.at);
      word(`at of ${name}`, look.at);
      // Two looks with one name overwrite each other, and half of the work goes missing in silence
      if (names.has(name)) throw new Error(`The plan: two looks are called "${name}". Give each a "name" of its own`);
      names.add(name);
      const shows = look.shows === undefined ? [] : [look.shows].flat().map((s) => word(`shows of ${name}`, s));
      if ((g.fill || look.then) && !shows.length) throw new Error(`The plan: "${name}" stands on stored data or a script, so it needs "shows": words that are there only when the roster or the game was loaded`);
      return { name, at: look.at, shows, boxes: look.boxes !== false, then: look.then && script(word(`then of ${name}`, look.then)) };
    });
    return { fill: g.fill && { at: g.fill.at, script: script(g.fill.script) }, sizes, looks };
  });
  const on = (what, v) => {
    if (v === 'anywhere') return v;
    for (const n of list(`"on" of ${what} (looks by name, or "anywhere")`, v)) if (!names.has(n)) throw new Error(`The plan: ${what} is expected on "${n}", which is no look of this plan`);
    return new Set(v);
  };
  const pairs = ['pictures', 'texts', 'markup'].flatMap((kind) => (plan[kind] ?? []).map((p) => {
    only(`an entry of ${kind}`, p, KEYS.pair);
    const [from, to] = [word(`"from" in ${kind}`, p.from), word(`"to" in ${kind}`, p.to)];
    if (from === to) throw new Error(`The plan: "${from}" becomes itself`);
    if (kind !== 'markup' && /[\r\n]/.test(from + to)) throw new Error(`The plan: "${from}" runs over more than one line`);
    if (kind === 'pictures' && !/^[^/].*\/[^/]+\.\w+$/.test(from)) throw new Error(`The plan: "${from}" is not a picture's path from the root of the site, such as img/portraits/IMP/GK/GK.jpg`);
    return { kind, from, to, on: on(`"${from}"`, p.on) };
  }));
  if (!pairs.length) throw new Error('The plan expects no change at all: for pages that must not differ use pages.mjs');
  const once = new Set();
  for (const p of pairs) { const k = JSON.stringify([p.kind, p.from, p.to]); if (once.has(k)) throw new Error(`The plan names "${p.from}" to "${p.to}" twice: put the looks in one entry`); once.add(k); }
  const stays = (plan.stays ?? []).map((s) => {
    only('an entry of stays', s, KEYS.stay);
    if (!pairs.some((p) => p.from === s.what)) throw new Error(`The plan: "${s.what}" stays, but nothing replaces it: leave it out`);
    if (!Number.isInteger(s.times) || s.times < 1) throw new Error(`The plan: how many times does "${s.what}" stay in the HTML of a page? "times" must be a whole number from 1`);
    if (s.on === 'anywhere') throw new Error(`The plan: "${s.what}" stays: name the looks`);
    return { what: s.what, times: s.times, on: on(`"${s.what}" in stays`, s.on) };
  });
  // Nothing on such a look proves that the right page was there: a wrong address shows the same words on both builds
  for (const l of groups.flatMap((g) => g.looks)) if (!l.shows.length && ![...pairs, ...stays].some((e) => e.on !== 'anywhere' && e.on.has(l.name))) throw new Error(`The plan: no change and no "stays" names "${l.name}", so it needs "shows": words that stand on that page only`);
  const known = (plan.known ?? []).map((k) => word('an entry of known', k));
  return { groups, pairs, stays, known, before: plan.before && script(plan.before), planned: groups.reduce((n, g) => n + g.looks.length * g.sizes.length, 0) };
}
const here = (entry, name) => entry.on === 'anywhere' || entry.on.has(name);

/* ---- The comparison of two texts ---- */

const inText = (s) => s.replaceAll('&', '&amp;').replaceAll('\u00a0', '&nbsp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
/** How a pair can stand in the HTML (as text, as an attribute) or among the visible words (the style sheet may set capitals). */
function forms(pair, where) {
  const { from, to, kind } = pair;
  const all = kind === 'markup' ? (where === 'html' ? [[flat(from), flat(to)]] : [])
    : kind === 'pictures' ? (where === 'text' ? [] : [[from, to]])
      : where === 'drawn' ? []
        : where === 'text' ? [[from, to], [from.toUpperCase(), to.toUpperCase()]]
          : [(s) => inText(s), (s) => inText(s).replaceAll('"', '&quot;'), (s) => s.replaceAll('&', '&amp;').replaceAll('\u00a0', '&nbsp;').replaceAll('"', '&quot;')].map((f) => [f(from), f(to)]);
  return all.filter(([f, t], i) => f !== t && all.findIndex((o) => o[0] === f && o[1] === t) === i).map(([f, t]) => ({ pair, from: f, to: t }));
}
/** The attributes that hold words a visitor reads or hears. Every other one is code, an address or a name: the same letters there are neither a planned change nor an old word left behind. */
const HOLDS_WORDS = new Set(['alt', 'title', 'placeholder', 'label', 'value', 'content', 'summary', 'aria-label', 'aria-description', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext', 'data-bs-title', 'data-bs-content', 'data-bs-original-title']);
/** Every tag and comment of a page, in order: { from, to, name, attributes: [{ name, value, from, to }], code }. Read from its start, for a value may hold a `>`. */
function tagsOf(html) {
  const tags = [];
  const next = /<!--[\s\S]*?(?:-->|$)|<\/?([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;
  for (let m = next.exec(html); m; m = next.exec(html)) {
    const tag = { from: m.index, to: next.lastIndex, name: (m[1] ?? '').toLowerCase(), attributes: [], code: /^<(script|style)\b/i.test(m[0]) };
    const start = m.index + m[0].length - 1 - (m[2] ?? '').length;
    for (const a of (m[2] ?? '').matchAll(/([^\s"'=/]+)\s*=\s*("[^"]*"|'[^']*'|[^\s"']+)/g)) {
      const quoted = /^["']/.test(a[2]) ? 1 : 0;
      const to = start + a.index + a[0].length - quoted;
      tag.attributes.push({ name: a[1].toLowerCase(), value: a[2].slice(quoted, a[2].length - quoted), from: to - a[2].length + 2 * quoted, to });
    }
    tags.push(tag);
    // What stands behind the start of a script or a style sheet (`code`) has no tags
    if (tag.code) { const end = html.toLowerCase().indexOf(`</${tag.name}`, tag.to); next.lastIndex = end < 0 ? html.length : end; }
  }
  return tags;
}
/** The tags of the pages in hand: each page is asked about many places. */
const read = new Map();
const tagsIn = (html) => { if (!read.has(html)) { if (read.size > 7) read.clear(); read.set(html, tagsOf(html)); } return read.get(html); };
/** The number of tags that begin before a place. The last of them holds the place when it ends behind it. */
const tagsBefore = (tags, i) => { let [low, high] = [0, tags.length]; while (low < high) { const mid = (low + high) >> 1; if (tags[mid].from <= i) low = mid + 1; else high = mid; } return low; };
const tagAt = (html, i) => { const tags = tagsIn(html); const t = tags[tagsBefore(tags, i) - 1]; return t && i < t.to ? t : undefined; };
const noWords = (html, i) => { const t = tagAt(html, i); return !!t && !t.attributes.some((a) => HOLDS_WORDS.has(a.name) && i >= a.from && i < a.to); };
/** A tag that can draw a picture whose path it holds: an image, or a ground of its own. A link to a picture draws nothing. */
const draws = (t, path) => t.attributes.some((a) => (a.name === 'style' || (t.name === 'img' && /^(ng-)?src(set)?$/.test(a.name))) && a.value.includes(path));
const around = (s, i) => `${i > 60 ? '...' : ''}${s.slice(Math.max(0, i - 60), i + 110)}${s.length > i + 110 ? '...' : ''}`;
/** Which card a place in the HTML is on: what its own tag says (`name`, when it says anything), the last words before it and the first words after it. */
function whereabouts(html, i) {
  const tags = tagsIn(html);
  const own = tagAt(html, i);
  const n = tagsBefore(tags, i);
  const neat = (s) => s.replace(/\s+/g, ' ').trim();
  let [before, beside] = ['', '']; let end = own ? own.from : i;
  for (let k = n - (own ? 2 : 1); neat(before).length < 40 && end > 0; k--) { const from = tags[k]?.to ?? 0; if (!tags[k]?.code) before = `${html.slice(from, end)} ${before}`; end = tags[k]?.from ?? 0; }
  let start = own ? own.to : i;
  for (let k = n; neat(beside).length < 40 && start < html.length; k++) { if (!tags[k - 1]?.code) beside += ` ${html.slice(start, tags[k]?.from ?? html.length)}`; start = tags[k]?.to ?? html.length; }
  const name = own?.attributes.filter((a) => /^(alt|title|aria-label)$/.test(a.name)).map((a) => neat(a.value)).find(Boolean);
  return { ...(name ? { name } : {}), before: neat(before).slice(-40).trim(), beside: neat(beside).slice(0, 40) };
}

/**
 * Walks through both texts at once. Where the older one has a `from`, the newer one may have its `to` (a change) or the same `from`
 * (still there); everything else must be equal. `edge` begins a piece (`<` in HTML, a line end elsewhere): after a difference the
 * walk goes on at the next pieces that agree, so that one difference does not hide the next.
 */
export function walk(a, b, pairs, where, others = []) {
  const edge = where === 'html' ? '<' : '\n';
  const all = pairs.flatMap((p) => forms(p, where));
  const at = new Map();
  const skip = (f, text, i) => where === 'html' && f.pair.kind === 'texts' && noWords(text, i);
  for (const f of all) for (const text of new Set([f.from, f.to])) for (let i = a.indexOf(text); i >= 0; i = a.indexOf(text, i + 1)) { if (skip(f, a, i)) continue; if (!at.has(i)) at.set(i, new Set()); at.get(i).add(f); }
  const places = [...at.keys()].sort((x, y) => x - y);
  const [changed, still, differences] = [[], [], []];
  let [i, j, n, more] = [0, 0, 0, 0];
  const wordings = [...new Set(all.flatMap((f) => [f.from, f.to]))].sort((x, y) => y.length - x.length);
  /** Every old and new wording that stands in a piece of a text, the longest first: a new one that holds the old one is no old one. */
  const wordingsIn = (text, from, end) => {
    const found = [];
    for (let k = from; k < end; k++) {
      const what = wordings.find((w) => k + w.length <= end && text.startsWith(w, k) && !skip(all.find((f) => f.from === w || f.to === w), text, k));
      if (what) { found.push({ what, at: k }); k += what.length - 1; }
    }
    return found;
  };
  /** What the walk passes over after a difference. A planned change in there did come, and an old wording in there is left over. */
  const passed = (i1, i2, j1, j2) => {
    const [was, is] = [wordingsIn(a, i1, i2), wordingsIn(b, j1, j2)];
    for (const v of is) { const f = all.find((x) => x.from === v.what); if (f) still.push({ what: f.pair.from, at: v.at }); }
    // A new wording that stood there before already is no change, and each one that came counts for one old one
    const come = is.filter((v) => { const k = was.findIndex((o) => o.what === v.what); if (k >= 0) was.splice(k, 1); return k < 0; });
    for (const o of was) for (const f of all.filter((x) => x.from === o.what)) { const k = come.findIndex((v) => v.what === f.to); if (k >= 0) { changed.push({ pair: f.pair, at: come[k].at }); come.splice(k, 1); break; } }
  };
  const differ = (x, y) => {
    let note;
    for (const o of others.flatMap((p) => forms(p, where))) for (let k = Math.max(0, x - o.from.length + 1); !note && k <= x; k++) if (a.startsWith(o.from, k) && b.startsWith(o.to, k + y - x)) note = `"${o.pair.from}" became "${o.pair.to}", which the plan expects on other looks only`;
    if (differences.length < TOLD) differences.push({ a: around(a, x), b: around(b, y), ...(note ? { note } : {}) }); else more++;
    // The next pieces that agree, with the fewest letters passed over
    const starts = (s, from) => { const l = []; for (let k = s.indexOf(edge, from + 1); k >= 0 && l.length < 600; k = s.indexOf(edge, k + 1)) l.push(k); return l; };
    const next = new Map();
    // Three pieces in a row, not a number of letters: a second difference close behind would lie within those letters
    const key = (s, l, n) => s.slice(l[n], l[n + 3] ?? s.length);
    const [p1, p2] = [starts(b, y), starts(a, x)];
    p1.forEach((k, n) => { const t = key(b, p1, n); if (!next.has(t)) next.set(t, k); });
    let best;
    p2.forEach((k, n) => { const m = next.get(key(a, p2, n)); if (m !== undefined && (!best || k + m < best[0] + best[1])) best = [k, m]; });
    const [p, q] = best ?? [a.length, b.length];
    // From where the walk stood, not from the letter that differs: that letter can lie inside a replaced picture's path
    passed(i, p, j, q);
    [i, j] = [p, q];
  };
  while (i < a.length || j < b.length) {
    while (n < places.length && places[n] < i) n++;
    const p = places[n] ?? a.length;
    if (a.slice(i, p) !== b.slice(j, j + p - i)) { let k = 0; while (a[i + k] === b[j + k]) k++; differ(i + k, j + k); continue; }
    j += p - i;
    i = p;
    if (i === a.length) { if (j < b.length) differ(i, j); continue; }
    const options = [];
    for (const f of at.get(p)) {
      if (a.startsWith(f.from, i)) {
        if (b.startsWith(f.to, j)) options.push({ f, kind: 'changed', x: f.from.length, y: f.to.length });
        if (b.startsWith(f.from, j)) options.push({ f, kind: 'still', x: f.from.length, y: f.from.length });
      }
      // The new wording stood here before already, and an old one inside it is no old one
      if (a.startsWith(f.to, i) && b.startsWith(f.to, j)) options.push({ f, kind: 'new before', x: f.to.length, y: f.to.length });
    }
    // One picture can be the old one of a pair and the new one of another: where it stood and still stands, it is the old one that is left
    const best = options.sort((x, y) => y.y - x.y || y.x - x.x || (y.kind === 'still') - (x.kind === 'still'))[0];
    if (!best) {
      // Only a `to` stood here, or a `from` that became something else
      let k = 0; while (i + k < a.length && a[i + k] === b[j + k]) k++;
      const end = places[n + 1] ?? a.length;
      if (i + k >= end) { j += end - i; i = end; n++; if (i === a.length && j < b.length) differ(i, j); } else differ(i + k, j + k);
      continue;
    }
    if (best.kind === 'changed') changed.push({ pair: best.f.pair, at: j });
    if (best.kind === 'still') still.push({ what: best.f.pair.from, at: j });
    i += best.x;
    j += best.y;
  }
  return { changed, still, differences, more };
}

/* ---- One look ---- */

const flat = (html) => html.replace(/\s+/g, ' ');

/**
 * Takes out what differs by chance: the server's address, Vite's letters, addresses of blobs, and random ids (numbered in the order they
 * come). React's own ids (`_r_d_`, `base-ui-_r_4_`) are numbered so too, never made one: a label that points to another control must show.
 */
export function leveller(base) {
  const ids = new Map();
  const react = new Map();
  return (text) => level(text.replaceAll(base, '')).replace(/blob:[\da-f-]{36}/g, 'BLOB').replace(/\b(?:([a-z]+)_)?([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\b/g, (_, prefix = 'id', id) => {
    if (!ids.has(id)) ids.set(id, ids.size + 1);
    return `${prefix}_RANDOM${ids.get(id)}`;
  }).replace(/\b_r_[\da-z]+_/g, (id) => {
    if (!react.has(id)) react.set(id, react.size + 1);
    return `_r_#${react.get(id)}_`;
  });
}

const without = (x, y) => { const rest = [...y]; return x.filter((v) => { const i = rest.indexOf(v); if (i >= 0) rest.splice(i, 1); return i < 0; }); };
const count = (items, key) => { const m = new Map(); for (const v of items) m.set(key(v), (m.get(key(v)) ?? 0) + 1); return m; };

/**
 * One look on both builds, judged. A side is { where, html, text, drawn: [{ path, box, bytes }], wide, errors, refused, unseen, outside }.
 * `wrong` holds { kind: 'missing' | 'still' | 'unexpected', ... }, `errors` what makes it no look at all.
 */
export function judge(look, plan, older, newer) {
  // A sentence may run over a line end in the source: the browser shows a space there, and the plan is written with one
  const bars = sameBar(older.html, newer.html);
  const [x, y] = [older, newer].map((v, i) => ({ ...v, html: flat(bars[i]), fields: v.fields ?? '' }));
  const [mine, others] = [plan.pairs.filter((p) => here(p, look.name)), plan.pairs.filter((p) => !here(p, look.name))];
  const [wrong, errors, notes] = [[], [], []];
  if (bars[0] !== older.html || bars[1] !== newer.html) notes.push('the height of the top bar (--kt-bar) was written on one side only');
  const odd = (what, a, b, note) => wrong.push({ kind: 'unexpected', what, a, b, ...(note ? { note } : {}) });
  for (const [side, v] of [['older', x], ['newer', y]]) {
    if (!v.text.trim()) errors.push(`the ${side} build shows no text at all`);
    for (const s of look.shows) if (!v.text.toLowerCase().includes(s.toLowerCase())) errors.push(`the ${side} build does not show "${s}": was the roster or the game loaded?`);
  }
  if (NOT_THERE.test(x.text) && NOT_THERE.test(y.text)) errors.push('both builds say that the kill team, the faction or its data is not there: is the address right?');
  // killteam.html and faction.html send the visitor on for a team or faction they do not know. A script under `then` may go where it likes
  if (!look.then && x.where === y.where && pageOf(x.where) !== pageOf(look.at)) errors.push(`both builds sent the visitor on to ${x.where}: is the address right? If it is, put that page into the plan`);
  for (const [k, name] of [['errors', 'console error'], ['refused', 'file that did not load'], ['unseen', 'picture that did not load'], ['outside', 'request to another host']]) {
    const [p, q] = [x[k], y[k]];
    const [gone, come] = [without(p, q), without(q, p)];
    for (const v of come) odd(name, '', v);
    if (gone.length) notes.push(`${name} on the older build only: ${gone.join(' | ')}`);
    // "known" excuses what both builds have. On the newer build alone, or once more there, the same words are a new error
    const both = q.filter((v) => p.includes(v) && !plan.known.includes(v));
    if (both.length) errors.push(`${name} on both builds: ${[...new Set(both)].join(' | ')}. If the live site has it too, put the exact words under "known"`);
  }
  if (x.where !== y.where) odd('address', x.where, y.where);
  const lines = (v) => v.drawn.map((d) => d.path).join('\n');
  const [html, text, fields, drawn] = [walk(x.html, y.html, mine, 'html', others), walk(x.text, y.text, mine, 'text', others), walk(x.fields, y.fields, mine, 'text', others), walk(lines(x), lines(y), mine, 'drawn', others)];
  for (const [what, r] of [['html', html], ['text', text], ['what a field holds', fields], ['pictures shown', drawn]]) {
    for (const d of r.differences) odd(what, d.a, d.b, d.note);
    if (r.more) odd(what, '', `${r.more} more differences`);
  }
  const had = new Set(x.drawn.map((p) => p.path));
  if (x.drawn.length === y.drawn.length) x.drawn.forEach((p, i) => {
    const q = y.drawn[i];
    if (look.boxes && p.box !== q.box) odd('box of a picture', `${p.path} ${p.box}`, `${q.path} ${q.box}`);
    if (p.path === q.path && p.bytes !== q.bytes) odd('picture with the same name and other bytes', p.path, q.path);
    if (p.path !== q.path && p.bytes && p.bytes === q.bytes && had.has(q.path)) odd('picture with a new name and the old bytes', p.path, q.path);
  });
  // An old photograph under a new name, of this card or of another one: the page still shows what was there before
  const fresh = new Map();
  y.drawn.forEach((q, i) => {
    if (!q.bytes || had.has(q.path) || fresh.has(q.path)) return;
    const old = [x.drawn[i], ...x.drawn].find((p) => p?.bytes === q.bytes);
    if (old) odd('picture with a new name and the old bytes', old.path, q.path);
    else for (const [path, bytes] of fresh) if (bytes === q.bytes) { notes.push(`two new pictures hold the same photograph: ${path} and ${q.path}`); break; }
    fresh.set(q.path, q.bytes);
  });
  if (y.wide > 0) { if (y.wide > x.wide) odd('sideways scroll', String(x.wide), String(y.wide)); else notes.push(`scrolls sideways by ${y.wide}, the older build by ${x.wide}`); }
  // What was replaced and still shows. The number that may stay is the plan's, and is counted in the HTML
  // What the plan replaces on other looks only must not show here either, unless it says so under `stays`: the newer build is walked against itself
  const foreign = others.filter((p) => !mine.some((q) => q.from === p.from));
  const stillThere = (r, v, where) => [...r.still, ...walk(v, v, foreign, where).still];
  const stood = { html: stillThere(html, y.html, 'html'), text: stillThere(text, y.text, 'text'), fields: stillThere(fields, y.fields, 'text'), drawn: stillThere(drawn, lines(y), 'drawn') };
  const left = Object.fromEntries(Object.entries(stood).map(([k, v]) => [k, count(v, (s) => s.what)]));
  for (const what of new Set([...plan.pairs.map((p) => p.from)])) {
    const may = plan.stays.filter((s) => s.what === what && s.on.has(look.name)).reduce((n, s) => n + s.times, 0);
    const n = left.html.get(what) ?? 0;
    // Each kind by itself: what may stay in the HTML once can be shown once, among the words or among the pictures
    const shown = Math.max(...['text', 'fields'].map((k) => left[k].get(what) ?? 0));
    // A tag can hold a path twice (ng-src and src) and draws it once
    const places = stood.html.filter((s) => s.what === what);
    const [drawnNow, holders] = [left.drawn.get(what) ?? 0, new Set(places.map((s) => tagAt(y.html, s.at)).filter((t) => t && draws(t, what))).size];
    if (n !== may) wrong.push({ kind: 'still', what, times: n, mayStay: may, ...Object.fromEntries(['before', 'beside'].map((k) => [k, places.slice(0, 5).map((s) => whereabouts(y.html, s.at)[k])])) });
    else if (drawnNow > holders) wrong.push({ kind: 'still', what, times: drawnNow, mayStay: holders, beside: [`drawn ${drawnNow} times, and ${holders} of the tags in the HTML can draw it: a style sheet or a script shows it`] });
    else if (shown > may) wrong.push({ kind: 'still', what, times: shown, mayStay: may, beside: [`shown more often than it is in the HTML (${n}): a style sheet or a script shows it`] });
  }
  const done = plan.pairs.map((p) => ({ html: html.changed.filter((c) => c.pair === p).length, shown: [...text.changed, ...fields.changed, ...drawn.changed].filter((c) => c.pair === p).length }));
  plan.pairs.forEach((p, i) => { if (p.on !== 'anywhere' && p.on.has(look.name) && !done[i].html && !done[i].shown) wrong.push({ kind: 'missing', from: p.from, to: p.to, why: x.html.includes(p.from) || lines(x).includes(p.from) ? 'the older build has it, the newer one did not change it' : 'the older build does not have it here' }); });
  // Where one old thing has more than one fate on this look, a person must read which place got which
  const many = [...count(mine, (p) => p.from)].filter(([from, n]) => n > 1 || plan.stays.some((s) => s.what === from && s.on.has(look.name))).map(([from]) => from);
  const places = [...html.changed.filter((c) => many.includes(c.pair.from)).map((c) => ({ became: c.pair.to, ...whereabouts(y.html, c.at) })), ...html.still.filter((s) => many.includes(s.what)).map((s) => ({ stayed: s.what, ...whereabouts(y.html, s.at) }))];
  const changes = done.reduce((n, d) => n + d.html + d.shown, 0);
  return { verdict: errors.length ? 'not looked at' : wrong.length ? 'wrong' : changes ? 'changed as expected' : 'nothing differs, as expected', done, wrong, errors, notes, places };
}

/** 2: something was not looked at, or nothing was. 1: something is wrong. 0: every look and every expected change is as the plan says. */
export function changesExit(report) {
  const { planned, taken } = report.looks;
  if (!planned || taken !== planned || report.errors.length) return 2;
  return report.wrong.length ? 1 : 0;
}

/** Puts the looks together: an expected change that no look showed is missing also when it was allowed "anywhere". */
export function sum(plan, judged) {
  const report = { looks: { planned: plan.planned, taken: 0, changed: 0, same: 0 }, wrong: [], errors: [], notes: [], places: [], changes: plan.pairs.map((p) => ({ kind: p.kind, from: p.from, to: p.to, looks: 0, html: 0, shown: 0 })) };
  for (const { look, size, ...j } of judged) {
    const label = { look, size };
    for (const e of j.errors) report.errors.push({ ...label, error: e });
    // What is wrong on a look that does not count is told too: exit code 2 must not hide it
    for (const w of j.wrong) report.wrong.push({ ...label, ...w });
    if (j.verdict === 'not looked at') continue;
    report.looks.taken++;
    if (j.verdict === 'changed as expected') report.looks.changed++;
    if (j.verdict === 'nothing differs, as expected') report.looks.same++;
    for (const n of j.notes) report.notes.push({ ...label, note: n });
    for (const p of j.places) report.places.push({ ...label, ...p });
    j.done.forEach((d, i) => { const c = report.changes[i]; c.html += d.html; c.shown += d.shown; if (d.html || d.shown) c.looks++; });
  }
  plan.pairs.forEach((p, i) => { if (p.on === 'anywhere' && !report.changes[i].looks) report.wrong.push({ look: 'anywhere', kind: 'missing', from: p.from, to: p.to, why: 'no look showed it' }); });
  // Changed in the HTML and shown nowhere: a label, a closed box, a hidden picture. Told, not judged
  for (const c of report.changes) if (c.looks && !c.shown && c.kind !== 'markup') report.notes.push({ look: 'all', note: `"${c.from}" changed in the HTML only: no visitor saw it on these looks` });
  return report;
}

/* ---- In the browser ---- */

/* Runs in the page. Every picture it shows, in order: images and grounds of elements. */
const readPage = () => {
  const drawn = [];
  for (const e of document.querySelectorAll('body, body *')) {
    if (!e.checkVisibility() || !e.getClientRects().length) continue;
    const r = e.getBoundingClientRect();
    const box = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (e.tagName === 'IMG' && (e.currentSrc || e.src)) drawn.push({ url: e.currentSrc || e.src, box, natural: `${e.naturalWidth}x${e.naturalHeight}`, loaded: e.complete && e.naturalWidth > 0 });
    for (const [, url] of getComputedStyle(e).backgroundImage.matchAll(/url\("([^"]+)"\)/g)) drawn.push({ url, box, ground: true, loaded: true });
  }
  // What is typed or chosen in a field stands neither in the HTML nor in the words
  const fields = [...document.querySelectorAll('input, select, textarea')].map((e) => (/^(checkbox|radio)$/.test(e.type) ? String(e.checked) : e.value).replaceAll('\n', ' ')).join('\n');
  return { html: document.documentElement.outerHTML, text: document.body.innerText, fields, drawn, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

async function take(page, base, look, window, bytesOf) {
  await page.size(window.width, window.height, window);
  await page.open(new URL(look.at, base).href);
  if (look.then) {
    const answer = await page.evaluate(look.then);
    // A script that gives back { open: address } sends the tool there: the address of a game or a roster made a moment ago
    if (answer?.open) await page.open(new URL(answer.open, page.at).href);
    await page.quiet();
  }
  // A page can be quiet before its roster has come out of storage
  for (const s of look.shows) await page.until(`document.body.innerText.toLowerCase().includes(${JSON.stringify(s.toLowerCase())})`).catch(() => { throw new Error(`the page never showed "${s}": was the roster or the game loaded?`); });
  await page.quiet();
  await page.scrollThrough();
  await page.quiet();
  const seen = await page.read(readPage);
  const own = leveller(base);
  const drawn = [];
  for (const d of seen.drawn) {
    // A photo of the visitor's own, and a drawing inside the page, have no file: told by their size, or by their own text
    const file = d.url.startsWith(base) ? d.url : undefined;
    const path = d.url.startsWith('blob:') ? `own photo ${d.natural ?? ''}` : file ? decodeURI(level(d.url.slice(base.length))) : d.url.slice(0, 200);
    drawn.push({ path, box: d.box, bytes: file && d.loaded ? await bytesOf(file) : '' });
  }
  return {
    where: own(page.at), html: own(seen.html), text: own(seen.text), fields: own(seen.fields), drawn, wide: seen.wide,
    errors: page.errors.map(own).sort(), outside: [...page.outside].sort(),
    refused: [...new Set([...page.requests.values()].filter((r) => r.status >= 400 || (r.failed && r.failed !== 'net::ERR_ABORTED')).map((r) => `${own(r.url)} ${r.status ?? r.failed}`))].sort(),
    unseen: [...new Set(seen.drawn.filter((d) => !d.loaded).map((d) => own(d.url)))].sort(),
  };
}

/** Options: `a` (older), `b` (newer): folders or addresses; `plan` (from readPlan), `out` (a name), `port`, `browser` (one that is open already). */
export async function compareChanges({ a, b, plan, out = 'changes', port = 5743, scratch: label, limits, browser: given }) {
  checkOut(out);
  if (!plan?.planned) throw new Error('Nothing to look at: the plan has no look');
  const folder = `${scratch(label)}/out/${out}`;
  const [bases, servers, contexts, judged] = [[], [], [], []];
  const save = (name, data) => { mkdirSync(folder, { recursive: true }); writeFileSync(`${folder}/${name}`, data); };
  const hashes = new Map();
  const bytesOf = async (url) => {
    if (!hashes.has(url)) hashes.set(url, createHash('sha256').update(Buffer.from(await (await fetch(url)).arrayBuffer())).digest('hex'));
    return hashes.get(url);
  };
  let browser = given;
  let closed;
  try {
    for (const side of [a, b]) {
      if (/^http:/.test(side)) { bases.push(side.endsWith('/') ? side : `${side}/`); continue; }
      if (!existsSync(side)) throw new Error(`There is no folder ${side}`);
      servers.push(await serve(side, port, { next: true }));
      bases.push(servers.at(-1).address);
    }
    if (bases[0] === bases[1]) throw new Error('Both builds are the same address');
    browser ??= await startEdge({ scratch: label, limits });
    let number = 0;
    for (const g of plan.groups) {
      // Each group has storage of its own on each side, filled once
      const both = async (act) => {
        const ends = await Promise.allSettled(sides.map((s) => act(s)));
        const bad = ends.findIndex((e) => e.status === 'rejected');
        if (bad >= 0) throw new Error(`on the ${bad ? 'newer' : 'older'} build: ${ends[bad].reason.message}`);
        return ends.map((e) => e.value);
      };
      const sides = [];
      let broken;
      try {
        for (const base of bases) {
          const context = await browser.newContext();
          contexts.push(context);
          const page = await browser.page({ context });
          if (plan.before) await page.before(plan.before);
          await page.bypassWorker();
          sides.push({ base, page });
        }
        if (g.fill) await both(async ({ base, page }) => {
          await page.size(390, 844, { touch: true });
          await page.open(new URL(g.fill.at, base).href);
          await page.evaluate(g.fill.script);
          await page.quiet();
        });
      } catch (e) { broken = `the storage could not be filled, ${e.message}`; }
      for (const size of g.sizes) for (const look of g.looks) {
        number++;
        const told = { look: look.name, size };
        const none = (error) => ({ verdict: 'not looked at', done: [], wrong: [], errors: [error], notes: [], places: [] });
        const once = async () => {
          try { const [x, y] = await both(({ base, page }) => take(page, base, look, readSize(size), bytesOf)); return { x, y, ...judge(look, plan, x, y) }; } catch (e) { return none(e.message); }
        };
        let r = broken ? none(broken) : await once();
        // A fault is looked at again. One that is gone then was no lasting change, and no pass either
        if (r.verdict === 'wrong') {
          const again = await once();
          // The older build that differs from itself is no change of the newer one
          const moves = again.x && ['html', 'text', 'fields'].filter((k) => (k === 'html' ? new Set(sameBar(r.x.html, again.x.html)).size > 1 : r.x[k] !== again.x[k]));
          if (moves?.length) r = { ...again, verdict: 'not looked at', errors: [...again.errors, `the older build does not stand still itself (${moves.join(', ')} differ between two looks at it): what is told as wrong here may be chance`] };
          else r = again.verdict === 'wrong' || again.verdict === 'not looked at' ? again : { ...none(`it does not stand still: wrong on the first look (${r.wrong.map((w) => w.kind).join(', ')}), right on the second. Run it again; if that goes on, look at the page`), x: r.x, y: r.y };
        }
        const { x, y, ...rest } = r;
        judged.push({ ...told, ...rest });
        if (x && r.verdict !== 'changed as expected' && r.verdict !== 'nothing differs, as expected') {
          const file = `${String(number).padStart(3, '0')}-${look.name.replace(/\W+/g, '-').slice(0, 60)}-${size.replace(':', '-')}`;
          for (const [side, v] of [['older', x], ['newer', y]]) save(`${file}-${side}.html`, v.html);
          for (const [i, { page }] of sides.entries()) for (const { y: from, png } of await page.wholePicture().catch(() => [])) save(`${file}-${i ? 'newer' : 'older'}${from ? `-from${from}` : ''}.png`, png);
        }
        say(`${look.name} at ${size}: ${r.verdict}${r.wrong.length ? `: ${[...count(r.wrong, (w) => w.kind)].map(([k, n]) => `${n} ${k}`).join(', ')}` : ''}${r.errors.length ? `: ${r.errors.join('; ')}` : ''}`);
      }
      for (const c of contexts.splice(0)) await browser.closeContext(c);
    }
  } finally {
    if (given) for (const c of contexts) await browser.closeContext(c).catch((e) => say(`Not closed in the browser that was given: ${e.message}`));
    else closed = await browser?.close();
    for (const s of servers) await s.close();
  }
  const report = { ...sum(plan, judged), notMeasured: NOT_MEASURED, outside: browser.outside, guard: browser.guard, folder };
  for (const note of browser.foreign(bases)) report.notes.push({ look: 'all', kind: 'served by somebody else', note });
  if (closed) report.browser = { processes: closed.processes, left: closed.left, account: closed.account, servers: closed.servers };
  report.complete = changesExit(report) !== 2;
  save('answer.json', JSON.stringify({ ...report, judged }, null, 1));
  return report;
}

await cli(import.meta, async (args) => {
  const { values, positionals: [a, b, more] } = parseArgs({ args, allowPositionals: true, options: { plan: { type: 'string' }, out: { type: 'string' }, port: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!a || !b || more || !values.plan) throw new Error('Which two builds, and which plan? node changes.mjs <older folder or address> <newer folder or address> --plan <plan.json>');
  const script = (file) => readFileSync(resolve(dirname(values.plan), file), 'utf8');
  const plan = readPlan(JSON.parse(readFileSync(values.plan, 'utf8')), script);
  const report = await compareChanges({ a, b, plan, out: values.out, port: values.port === undefined ? undefined : readPort(values.port), scratch: values.scratch, limits: limitsFrom(values) });
  // The last line holds at most 25 of each list; all of them are in answer.json
  const short = Object.fromEntries(['wrong', 'errors', 'notes', 'places'].map((k) => [k, report[k].slice(0, 25)]));
  const counts = Object.fromEntries(['wrong', 'errors', 'notes', 'places'].map((k) => [k, report[k].length]));
  return { tool: 'changes', a, b, ...report, ...short, counts, code: changesExit(report) };
});
