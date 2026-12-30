// Measures what a finger can hit and how well text stands out, on one build or on two, and tells what a branch makes better or worse.
//   node targets.mjs <side> [--against <older side>] --at <address>... --size 390x844 --size 1024x1366:touch [--before <file.js>] [--script <file.js>] [--out <name>] [--port <port>] [--lanes 1 to 4]
// A side is a folder (served for the time of the run) or an address such as http://127.0.0.1:5743/
// --port: the first folder is served on this port or the next free one, the second on the next free one after it (5743 without it)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkOut, cli, say, scratch } from './common.mjs';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { browserEnded, notReached, readLanes, runLanes } from './lanes.mjs';
import { level } from './pages.mjs';
import { readPort, serve } from './serve.mjs';

/** A place to tap is at least this wide and high, in CSS pixels. */
export const FINGER = 44;
// How many controls or lines of text are measured in one call to the page: a call ends with an error after 60 seconds
const PORTION = 200;
/**
 * How many sides and window sizes at once: at most, and when nobody says. Each side at each size has storage of its own, with one lane too.
 * Two gave the same files byte for byte in every run. With four, the ids that React numbers itself (`base-ui-_r_d_`) stood otherwise in a
 * `selector` in two of six runs, and nothing else differed; one page alone in the browser does that too (29 Dec 2026). With an open box they
 * stood in `covered` too. `tidy` makes them all one (`_r_*_`), so boxes that differ only in this number are taken for one.
 */
export const LANES = { most: 4, usual: 2 };
// How many entries of a list the last line of the output holds; the files hold them all
const SHORT = 25;

/** 0: everything was looked at, and against a second side nothing is new, gone or changed. 1: something is. 2: a page could not be looked at. */
export const targetsExit = (report) => (report.errors.length ? 2 : report.against && (report.against.ends.length || ['new', 'gone', 'changed'].some((k) => report.against[k].length)) ? 1 : 0);

/* ---- In the page ---- */

/* Runs in the page once for each document, in a world its own scripts cannot see. Nothing is clicked. */
function install() {
  const SURE = ['a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', 'summary', '[ng-click]', '[onclick]', '[data-bs-toggle]:not([data-bs-toggle="tooltip"])',
    ...['button', 'link', 'tab', 'option', 'checkbox', 'radio', 'switch', 'menuitem'].map((r) => `[role="${r}"]`)].join();
  const FAR = 60;
  const DRAWN = 'img, svg, canvas, video, picture, iframe, object, embed';
  const round = (n, d = 1) => Number(n.toFixed(d));
  const frames = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const seen = (r) => r.right - r.left >= 2 && r.bottom - r.top >= 2;
  const isTick = (e) => e?.matches('input[type="checkbox"], input[type="radio"]');
  const flat = (text) => (text ?? '').replace(/\s+/g, ' ').trim();
  const name = (e) => `${e.localName}${e.id ? `#${e.id}` : ''}${[...e.classList].map((c) => `.${c}`).join('')}`;
  const inWindow = (r) => ({ left: Math.max(r.left, 0), top: Math.max(r.top, 0), right: Math.min(r.right, innerWidth), bottom: Math.min(r.bottom, innerHeight) });

  // Where each box stood before this tool scrolled it for the first time, and which row was seen first in it. back() puts them there again:
  // before each measure of the page, and before anything outside the box is measured. Else the tool names what its own scrolling has put over
  // the page behind the box. The place alone does not do: rows drawn late take their real height only once they came near the window, so
  // after the tool has been through a list another row stands at the same place
  const stood = new Map();
  /** How far below the upper edge of a box something in it begins. */
  const below = (p, e) => e.getBoundingClientRect().top - p.getBoundingClientRect().top;
  /**
   * The first row a visitor sees in a box, looked for downwards from its upper edge, `across` of its width from the left: the largest thing there that is not higher than
   * the box's own window and that no title or other thing that stays in its place holds. Nothing when the box is out of the window.
   */
  const firstRow = (p, across = 0.5) => {
    const b = p.getBoundingClientRect();
    const [x, edge] = [b.left + p.clientLeft + p.clientWidth * across, b.top + p.clientTop];
    const stays = (e) => /^(sticky|fixed)$/.test(getComputedStyle(e).position);
    const fits = (e) => e.getBoundingClientRect().height <= p.clientHeight;
    for (let y = edge + 1; y < edge + p.clientHeight && y < innerHeight; y += 4) {
      if (y < 0 || x < 0 || x >= innerWidth) continue;
      for (const hit of document.elementsFromPoint(x, y)) {
        if (hit === p || !p.contains(hit) || !fits(hit)) continue;
        const up = [];
        for (let e = hit; e !== p; e = e.parentElement) up.push(e);
        if (up.some(stays)) continue;
        let row = hit;
        for (const e of up) { if (!fits(e)) break; row = e; }
        return { e: row, far: below(p, row) };
      }
    }
    return undefined;
  };
  const standing = (p) => ({ left: p.scrollLeft, top: p.scrollTop, row: firstRow(p) });
  /**
   * An error when a box stands elsewhere than it did and the page itself scrolled it: to put it back in silence would hide that. While
   * rows above the window grow, the browser scrolls a box too, but holds the first row where it was: that is allowed. When the row moved
   * along, when the box moved sideways, or when nothing is known of a row, it was the page.
   */
  const rests = (p, was) => {
    const aside = Math.abs(p.scrollLeft - was.left) > 1;
    if (!aside && Math.abs(p.scrollTop - was.top) <= 1) return;
    if (aside || !was.row?.e.isConnected || Math.abs(below(p, was.row.e) - was.row.far) > 1) throw new Error(`the page itself scrolled ${name(p)} while it was measured`);
  };
  const scrolls = { y: (p, s) => /auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight, x: (p, s) => /auto|scroll/.test(s.overflowX) && p.scrollWidth > p.clientWidth };
  /** Notes where a box stands, once. `put` is where back() has put it since, and nobody has touched it then. */
  const note = (p) => { if (!stood.has(p)) stood.set(p, { at: standing(p), beside: [0.1, 0.9].map((across) => ({ row: firstRow(p, across) })), put: undefined }); return stood.get(p); };
  const move = (p, by) => { const s = note(p); if (s.put) rests(p, s.put); s.put = undefined; p.scrollBy({ ...by, behavior: 'instant' }); };
  /** Whether a row in the window is not drawn yet: the browser then names the row in the place of what it holds, and its height is a guess. */
  const undrawn = (p) => {
    const b = p.getBoundingClientRect();
    for (const across of [0.1, 0.5, 0.9]) for (let y = Math.max(b.top, 0) + 1; y < Math.min(b.bottom, innerHeight); y += 20) {
      const e = document.elementFromPoint(b.left + b.width * across, y);
      if (e && getComputedStyle(e).contentVisibility === 'auto' && e.firstElementChild && !e.firstElementChild.checkVisibility({ contentVisibilityAuto: true })) return true;
    }
    return false;
  };
  /** Waits until what came near the window is drawn: two frames are not always enough for it. */
  async function settle(all) {
    const was = all.map((p) => [p, standing(p)]);
    for (let i = 0; i < 5 && (!i || all.some(undrawn)); i++) await frames();
    for (const [p, w] of was) rests(p, w);
  }
  /** Puts back all boxes, or all but those that hold the element about to be measured. */
  async function back(e = null) {
    const free = [...stood].filter(([p]) => p.isConnected && !p.contains(e));
    for (const [p, s] of free) if (s.put) rests(p, s.put);
    const off = free.filter(([, s]) => !s.put);
    if (!off.length) return;
    for (const [p, { at }] of off) p.scrollTo({ left: at.left, top: at.top, behavior: 'instant' });
    // How far the row that was seen first is from its place
    const short = (p, { row }) => (row?.e.isConnected ? below(p, row.e) - row.far : 0);
    // Rows that come into view now may still grow, so the row is put to its place until it stays there
    for (let i = 0; ; i++) {
      await settle(off.map(([p]) => p));
      let moved = false;
      if (i < 5) for (const [p, { at }] of off) if (Math.abs(short(p, at)) >= 1) {
        const top = p.scrollTop;
        p.scrollBy({ top: short(p, at), behavior: 'instant' });
        moved ||= p.scrollTop !== top;
      }
      if (!moved) break;
    }
    for (const [p, s] of off) {
      // A list that has become too short for it, or columns side by side whose rows were drawn since, each with its own: whatever is named
      // over the page behind the box now, no visitor saw it there
      if (p.scrollHeight > p.clientHeight + 1 && [s.at, ...s.beside].some((r) => Math.abs(short(p, r)) >= 2)) throw new Error(`the list in ${name(p)} could not be put back as it was before it was scrolled`);
      s.put = standing(p);
    }
  }
  /** Whether an element and its inside are drawn. The browser calls one with a content-visibility of its own visible also while its inside is left out: it then has no words and only a guessed height. */
  const laidOut = (e) => e.checkVisibility({ contentVisibilityAuto: true }) && (getComputedStyle(e).contentVisibility !== 'auto' || Boolean(e.firstElementChild?.checkVisibility({ contentVisibilityAuto: true })));

  /** The boxes a thing lies in, from the inside out, without those it is taken out of by its position. */
  function* boxes(e, itself) {
    let free = false; // position: absolute passes over every box that is not positioned
    for (let p = e, first = true; p && p !== document.documentElement && p !== document.body; p = p.parentElement, first = false) {
      const s = getComputedStyle(p);
      const holds = s.position !== 'static' || s.transform !== 'none' || s.filter !== 'none' || s.contain !== 'none' || s.willChange === 'transform';
      if (!first && free === 'fixed' && s.transform === 'none' && s.filter === 'none') continue;
      if (!first && free === 'absolute' && !holds) continue;
      if (!first) free = false;
      if ((!first || itself) && s.display !== 'inline' && s.display !== 'contents') yield [p, s];
      if (s.position === 'fixed' || s.position === 'absolute') free = s.position;
    }
  }
  /** What is left of a rectangle inside every box that cuts it off. */
  const cut = (rect, e, itself) => {
    const r = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    for (const [p, s] of boxes(e, itself)) {
      if (s.clipPath === 'inset(50%)' || s.clipPath === 'inset(100%)') return { left: 0, top: 0, right: 0, bottom: 0 };
      if (s.overflowX === 'visible' && s.overflowY === 'visible' && s.clip === 'auto') continue;
      const b = p.getBoundingClientRect();
      if (s.overflowX !== 'visible') { r.left = Math.max(r.left, b.left + parseFloat(s.borderLeftWidth)); r.right = Math.min(r.right, b.right - parseFloat(s.borderRightWidth)); }
      if (s.overflowY !== 'visible') { r.top = Math.max(r.top, b.top + parseFloat(s.borderTopWidth)); r.bottom = Math.min(r.bottom, b.bottom - parseFloat(s.borderBottomWidth)); }
      const c = /^rect\((.+)\)$/.exec(s.clip)?.[1].split(/,?\s+/).map((v, i) => (v === 'auto' ? [0, b.width, b.height, 0][i] : parseFloat(v)));
      if (c && s.position !== 'static' && s.position !== 'relative') { r.top = Math.max(r.top, b.top + c[0]); r.right = Math.min(r.right, b.left + c[1]); r.bottom = Math.min(r.bottom, b.top + c[2]); r.left = Math.max(r.left, b.left + c[3]); }
    }
    return r;
  };

  /**
   * Scrolls a rectangle to the middle of the window, and of every box around it that a visitor can scroll. Not scrollIntoView, which
   * also moves boxes that no visitor can move and so shows what nobody sees.
   */
  async function bring(e, get) {
    await back(e);
    // All of them before the first is moved: a strip that was moved sideways shows other rows in the box around it
    for (const [p, s] of boxes(e, false)) if (scrolls.y(p, s) || scrolls.x(p, s)) note(p);
    // Twice: rows with content-visibility change their height once they are near the window
    for (let i = 0; i < 2; i++) {
      for (const [p, s] of boxes(e, false)) {
        const r = get();
        if (!r) return;
        const b = p.getBoundingClientRect();
        if (scrolls.y(p, s)) move(p, { top: (r.top + r.bottom - b.top - b.bottom) / 2 });
        if (scrolls.x(p, s)) move(p, { left: (r.left + r.right - b.left - b.right) / 2 });
      }
      const r = get();
      if (!r) return;
      scrollBy({ top: (r.top + r.bottom - innerHeight) / 2, left: r.left < 0 || r.right > innerWidth ? (r.left + r.right - innerWidth) / 2 : 0, behavior: 'instant' });
      if (laidOut(e)) { if (i || Math.abs((get()?.top ?? 0) + (get()?.bottom ?? 0) - innerHeight) < 2) return; } else await frames();
    }
  }
  const here = (e) => { if (!e.isConnected) throw new Error(`the page put something else in the place of ${name(e)} while it was measured`); };

  /* ---- Tap places ---- */

  let controls;
  const owners = new Map();
  /** The nearest control at or above an element. */
  const owner = (e) => { for (let p = e; p; p = p.parentElement) if (owners.has(p)) return owners.get(p); return undefined; };
  const isDisabled = (e) => e.matches(':disabled, [aria-disabled="true"]');

  function findControls() {
    owners.clear();
    controls = [];
    const add = (...parts) => { const c = { e: parts[0], parts }; controls.push(c); for (const p of parts) owners.set(p, c); };
    // A tick box and its labels are one control. First, so that a label standing before its box is known
    const ticks = new Map([...document.querySelectorAll('input')].filter(isTick).map((e) => [e, [...(e.labels ?? [])]]));
    const labels = new Set([...ticks.values()].flat());
    for (const e of document.body.querySelectorAll('*')) {
      if (ticks.has(e)) add(e, ...ticks.get(e));
      else if (labels.has(e)) continue;
      else if (e.matches(SURE)) add(e);
      else if (getComputedStyle(e).cursor === 'pointer' && getComputedStyle(e.parentElement).cursor !== 'pointer') {
        if (e.localName === 'label' && e.control) continue; // of a text field or a list
        let p = e.parentElement;
        while (p && !owners.has(p) && !labels.has(p)) p = p.parentElement;
        if (!p) add(e);
      }
    }
    return controls.length;
  }

  /** The first rectangle of an element that can be seen, else the first of what it holds (a link around a floating picture has none of its own). */
  const place = (e) => {
    const of = (x) => [...x.getClientRects()].find((r) => r.width >= 2 && r.height >= 2);
    if (visible(e) && of(e)) return { of: e, get: () => of(e) };
    for (const x of e.querySelectorAll('*')) if (visible(x) && of(x) && seen(cut(of(x), x, false))) return { of: x, get: () => of(x) };
    return undefined;
  };

  const words = (e) => {
    if (e.matches('input, select, textarea') && !/^(submit|button|reset)$/.test(e.type)) return flat(e.getAttribute('aria-label') || [...(e.labels ?? [])].map((l) => l.innerText).join(' ') || e.placeholder || e.title || e.name || e.id);
    return flat((e.localName === 'input' ? e.value : e.innerText) || e.getAttribute('aria-label') || e.title || e.querySelector('img[alt]')?.alt || e.querySelector('[aria-label]')?.getAttribute('aria-label') || e.querySelector('[title]')?.title);
  };

  /**
   * From a point of the control, how far it goes one way: half pixels, and the edge itself to a sixty-fourth. The browser looks not
   * at a point but at the square of one pixel to its right and below, so what begins at 10.5 is met from 9.5 on. Hence the one pixel
   * put right here: to the left and above where the control itself ends, to the right and below where something lies over it. It also rounds a box with round corners to whole pixels: an edge found within half
   * a pixel of an edge of the control's own box is that edge.
   */
  const reach = (c, x, y, dx, dy, edges) => {
    // A little past the edge of the window the browser still answers with what stands at the edge
    const out = (d) => { const [px, py] = [x + dx * d, y + dy * d]; return px < 0 || py < 0 || px >= innerWidth || py >= innerHeight; };
    const mine = (d) => { const e = out(d) ? null : document.elementFromPoint(x + dx * d, y + dy * d); return Boolean(e) && owner(e) === c; };
    let good = 0;
    let bad;
    for (let d = 0.5; d <= FAR + 1; d += 0.5) { if (!mine(d)) { bad = d; break; } good = d; }
    if (!bad) return FAR;
    for (let i = 0; i < 5; i++) { const d = (good + bad) / 2; if (mine(d)) good = d; else bad = d; }
    const there = out(bad) ? [] : document.elementsFromPoint(x + dx * bad, y + dy * bad);
    const edge = !there.length ? 0 : there.some((e) => owner(e) === c) ? (dx + dy > 0 ? 1 : 0) : (dx + dy > 0 ? 0 : -1);
    const found = bad + edge;
    const near = edges.map((r) => (dx ? ((dx > 0 ? r.right : r.left) - x) * dx : ((dy > 0 ? r.bottom : r.top) - y) * dy)).filter((d) => Math.abs(d - found) <= 0.52).sort((p, q) => Math.abs(p - found) - Math.abs(q - found));
    return Math.min(FAR, Math.max(0, near[0] ?? found));
  };

  async function probe(c, part) {
    here(part);
    const at = place(part);
    if (!at) return undefined;
    await bring(at.of, at.get);
    here(part);
    const raw = at.get();
    if (!raw) return undefined;
    const box = [round(raw.width), round(raw.height)];
    const inside = cut(raw, at.of, false);
    if (!seen(inside)) return { box, not: 'cut off by a box around it' };
    const r = inWindow(inside);
    if (!seen(r)) return { box, not: 'outside the window' };
    let x = (r.left + r.right) / 2;
    let y = (r.top + r.bottom) / 2;
    const hit = document.elementFromPoint(x, y);
    const top = hit && owner(hit);
    if (top !== c) {
      let start;
      if (top && c.e !== top.e && c.e.contains(top.e)) {
        const own = (px, py) => { const e = document.elementFromPoint(px, py); return e && owner(e) === c; };
        for (let d = 0.5; !start && d < (r.right - r.left) / 2; d += 0.5) start = own(x - d, y) ? [x - d, y] : own(x + d, y) ? [x + d, y] : undefined;
        for (let d = 0.5; !start && d < (r.bottom - r.top) / 2; d += 0.5) start = own(x, y - d) ? [x, y - d] : own(x, y + d) ? [x, y + d] : undefined;
      }
      if (!start) {
        if (top && c.e !== top.e && c.e.contains(top.e)) return { box, not: 'all of it belongs to a control inside it' };
        if (getComputedStyle(at.of).pointerEvents === 'none') return { box, not: 'takes no taps itself (pointer-events: none)' };
        return hit ? { box, covered: name(hit) } : { box, not: 'the page names nothing at its middle' };
      }
      [x, y] = start;
    }
    const edges = [...new Set([at.of, ...c.parts])].flatMap((e) => [...e.getClientRects()]);
    const go = (dx, dy) => reach(c, x, y, dx, dy, edges);
    return { box, width: round(go(-1, 0) + go(1, 0)), height: round(go(0, -1) + go(0, 1)) };
  }

  async function measureControls(from, count) {
    const out = [];
    for (const c of controls.slice(from, from + count)) {
      here(c.e);
      if (isDisabled(c.e)) { out.push({ state: 'disabled' }); continue; }
      const found = [];
      for (const p of c.parts) { const m = await probe(c, p); if (m) found.push(m); }
      if (!found.length) { out.push({ state: 'not visible' }); continue; }
      const least = (m) => (m.width === undefined ? -1 : Math.min(m.width, m.height));
      const best = found.reduce((a, b) => (least(b) > least(a) || (least(b) === least(a) && b.width * b.height > a.width * a.height) ? b : a));
      out.push({ state: best.covered ? 'covered' : best.not ? 'not measured' : 'measured', tag: c.e.localName, selector: name(c.e), words: words(c.e) || (c.parts[1] ? flat(c.parts[1].innerText) : ''), ...best });
    }
    return out;
  }

  /* ---- Contrast ---- */

  let runs;
  const FIELD = 'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="image"]), textarea, select';
  const TIMES = /^(date|time|month|week|datetime-local|file)$/;
  const textsOf = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());

  function findRuns() {
    runs = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (e.matches('script, style, noscript, template, option, optgroup, title, desc, textarea')) { if (e.localName !== 'textarea') continue; }
      if (e.matches(FIELD)) {
        if (TIMES.test(e.type)) runs.push({ e, field: true, words: `(${e.type})`, not: 'the browser itself draws this field' });
        else {
          const value = e.localName === 'select' ? [...e.selectedOptions].map((o) => o.text).join(' ') : e.value;
          if (flat(value || e.placeholder)) runs.push({ e, field: true, hint: !flat(value), words: e.type === 'password' && value ? '(password)' : flat(value || e.placeholder) });
        }
      } else if (textsOf(e).length) runs.push({ e, words: flat(textsOf(e).map((n) => n.data).join('')) });
    }
    return runs.length;
  }

  const colour = (text) => {
    const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(text);
    return m && { rgb: [m[1], m[2], m[3]].map(Number), a: m[4] === undefined ? 1 : Number(m[4]) };
  };
  // A colour as it is laid: each part times its strength, and the strength last
  const laid = ({ rgb, a }) => [...rgb.map((v) => v * a), a];
  const over = (top, below) => top.map((v, i) => v + below[i] * (1 - top[3]));
  const light = (rgb) => { const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const hex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  // Two decimals; one just under the limit is not rounded up to it
  const shown = (exact, limit) => { const r = Number(exact.toFixed(2)); return exact < limit && r >= limit ? Number((limit - 0.01).toFixed(2)) : r; };
  class Not extends Error {}

  /** Whether an inner shadow (Bootstrap colours the cells of a table with one) reaches the point. */
  const shadowed = (e, s, x, y) => {
    if (!s.boxShadow.includes('inset')) return false;
    const b = e.getBoundingClientRect();
    const near = Math.min(x - b.left, b.right - x, y - b.top, b.bottom - y);
    return s.boxShadow.split(/,(?![^(]*\))/).some((one) => {
      if (!one.includes('inset') || colour(/rgba?\([^)]*\)/.exec(one)?.[0] ?? '')?.a === 0) return false;
      const [dx = 0, dy = 0, blur = 0, spread = 0] = (one.replace(/\w+\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat);
      return near <= Math.max(Math.abs(dx), Math.abs(dy)) + blur + spread;
    });
  };
  /** Which of an element's ::before and ::after has a ground of its own, if one has. */
  const veil = (e) => ['::before', '::after'].find((p) => {
    const q = getComputedStyle(e, p);
    return q.content !== 'none' && q.content !== 'normal' && q.display !== 'none' && (q.backgroundImage !== 'none' || colour(q.backgroundColor)?.a !== 0);
  });
  /** Why the ground a layer gives cannot be told, if so. */
  const strange = (e, s, x, y) => {
    if (e.matches(DRAWN)) return `over a picture (${e.localName})`;
    if (e.closest('svg')) return 'over a picture (svg)';
    if (s.backgroundImage !== 'none' && !(e.localName === 'select' && s.backgroundRepeat === 'no-repeat')) return /url\(/.test(s.backgroundImage) ? 'over a picture (background)' : 'over a gradient';
    if (veil(e)) return `a ${veil(e)} with a ground of its own`;
    if (s.filter !== 'none' || (s.backdropFilter ?? 'none') !== 'none' || s.mixBlendMode !== 'normal') return 'a filter or blend mode';
    // Bootstrap's fields leave out only the border, and no text stands there
    if (!/^(border|padding)-box$/.test(s.backgroundClip) && colour(s.backgroundColor)?.a !== 0) return 'a ground that does not fill its box';
    if (shadowed(e, s, x, y)) return 'an inner shadow';
    return undefined;
  };

  /** The colours of the text and of its ground at a point, everything half-transparent laid over what is behind it. An error of the kind Not when they cannot be told. */
  function colours(e, ink, x, y) {
    // The browser's list leaves out the rows of a table and the groups of rows, which often hold the colour of its cells
    // A row is painted with its table. It lies directly behind its cell only while cell, row and group of rows are all in the plain order
    const own = (s) => s.position !== 'static' || s.isolation !== 'auto' || s.opacity !== '1' || s.transform !== 'none' || s.willChange !== 'auto';
    const look = () => document.elementsFromPoint(x, y).flatMap((l) => {
      const rows = [l];
      if (getComputedStyle(l).display === 'table-cell') for (let p = l.parentElement; p && getComputedStyle(p).display.startsWith('table-'); p = p.parentElement) rows.push(p);
      if (rows.slice(1).some((o) => { const s = getComputedStyle(o); return s.backgroundImage !== 'none' || colour(s.backgroundColor)?.a !== 0; }) && rows.some((o) => own(getComputedStyle(o)))) throw new Not('a row of a table that may lie apart from its cell');
      return rows;
    });
    // The browser names a box once more for each ::before and ::after, and does not say which place is whose. So it is asked twice:
    // `named` has the places of all of them and is used only to find one with a ground of its own; `real` is asked without them, and all else is read from it
    const named = look();
    let real = named;
    const more = [...new Set(named)].filter((o) => ['::before', '::after'].some((p) => !/^(none|normal)$/.test(getComputedStyle(o, p).content)));
    if (more.length) {
      const { sheet } = document.querySelector('#kt-targets-lift');
      // Only these boxes are marked: a rule for the whole page would be worked out anew for every line of text
      if (sheet.cssRules.length === 1) sheet.insertRule('[data-kt-targets-bare]:not(#kt-a#kt-a#kt-a#kt-a)::before, [data-kt-targets-bare]:not(#kt-a#kt-a#kt-a#kt-a)::after { pointer-events: none !important }', 1);
      more.forEach((o) => o.setAttribute('data-kt-targets-bare', ''));
      try { real = look(); } finally { more.forEach((o) => o.removeAttribute('data-kt-targets-bare')); }
    }
    // A box named twice even so: first for words of its own, last for the box itself
    const list = real.filter((l, i) => real.lastIndexOf(l) === i);
    if (!named.length) throw new Error(`the browser names nothing at a point inside the window (${name(e)})`);
    const words = real.indexOf(e);
    if (words < 0) throw new Not('covered');
    // Something with a ground of its own above the text hides it, though the list names the text as well
    if (named.slice(0, named.lastIndexOf(e)).some((o) => o !== e && veil(o))) throw new Not('covered');
    for (const o of new Set(real.slice(0, words))) {
      if (real.lastIndexOf(o) > words) continue;
      const s = getComputedStyle(o);
      if (o.matches(DRAWN) || strange(o, s, x, y) || colour(s.backgroundColor)?.a !== 0) throw new Not('covered');
    }
    // Groups with an opacity around the text, from the inside out: laid over what is behind them as one
    const groups = [];
    for (let p = e; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.filter !== 'none' || s.mixBlendMode !== 'normal') throw new Not('a filter or blend mode');
      if ((s.maskImage ?? 'none') !== 'none') throw new Not('a mask');
      // The browser gives a box that is not drawn itself no opacity
      if (Number(s.opacity) < 1 && s.display !== 'contents') groups.push([p, Number(s.opacity)]);
      const b = p.getBoundingClientRect();
      if (p !== document.body && p !== document.documentElement && !list.includes(p) && s.display !== 'contents' && (s.backgroundImage !== 'none' || colour(s.backgroundColor)?.a !== 0) && b.left < x && b.right > x && b.top < y && b.bottom > y) throw new Not('a ground the browser does not name');
    }
    let text = laid(ink);
    let ground = [0, 0, 0, 0];
    const leave = () => { const [, o] = groups.shift(); text = text.map((v) => v * o); ground = ground.map((v) => v * o); };
    const lay = (c) => { text = over(text, laid(c)); ground = over(ground, laid(c)); };
    const full = () => ground[3] > 0.9999;
    // The body is painted behind everything, also behind what has a negative z-index; html has a ground of its own only seldom
    const html = document.documentElement;
    const plain = (p) => { const s = getComputedStyle(p); return s.backgroundImage === 'none' && colour(s.backgroundColor)?.a === 0; };
    const last = plain(html) ? document.body : html;
    const box = e.closest('dialog:modal, [role=dialog][data-open], [role=alertdialog][data-open]');
    for (const l of [...list.filter((o) => real.lastIndexOf(o) >= words && o !== last && o !== html), last]) {
      while (groups.length && !groups[0][0].contains(l)) leave();
      if (full()) { if (!groups.length) break; continue; }
      if (box && !box.contains(l)) throw new Not('over the veil behind a popup');
      const s = getComputedStyle(l);
      // Anything named before the last place of this box may have its ::before or ::after between the text and it. The last ground is painted behind everything, wherever it is named
      const between = named.slice(0, l === last ? named.length : named.lastIndexOf(l)).find(veil);
      const why = between ? `a ${veil(between)} with a ground of its own` : strange(l, s, x, y);
      if (why) throw new Not(why);
      // Words that run out of their box: the browser names the box all the same, but its ground ends at its edge
      // A row is painted in its cells, also where a cell spans further down than the row itself
      const drawn = /^table-(row|header|footer)/.test(s.display) ? list.filter((o) => l.contains(o) && getComputedStyle(o).display === 'table-cell') : [l];
      if (l !== last && !drawn.flatMap((o) => [...o.getClientRects()]).some((b) => b.left <= x && b.right > x && b.top <= y && b.bottom > y)) continue;
      const c = colour(s.backgroundColor);
      if (!c) throw new Not('a colour that is not plain rgb');
      if (!c.a) continue;
      for (let p = l; p && !p.contains(e); p = p.parentElement) if (Number(getComputedStyle(p).opacity) < 1) throw new Not('a half-transparent layer behind it');
      lay(c);
    }
    while (groups.length) leave();
    lay({ rgb: [255, 255, 255], a: 1 });
    return { text, ground };
  }

  async function measureRun(run) {
    const { e, field } = run;
    here(e);
    if (e.closest('button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled="true"]') || (isTick(e.closest('label')?.control) && e.closest('label').control.disabled)) return { state: 'disabled' };
    if (!visible(e)) return { state: 'not visible' };
    const s = getComputedStyle(e);
    const entry = { tag: e.localName, selector: `${name(e)}${run.hint ? '::placeholder' : ''}`, words: run.words };
    const rects = () => {
      if (field) {
        const b = e.getBoundingClientRect();
        const w = (side) => parseFloat(s[`border${side}Width`]) + parseFloat(s[`padding${side}`]);
        return [{ left: b.left + w('Left'), right: b.right - w('Right'), top: b.top + w('Top'), bottom: b.bottom - w('Bottom') }];
      }
      const range = document.createRange();
      return textsOf(e).flatMap((n) => { range.selectNodeContents(n); return [...range.getClientRects()]; });
    };
    const lines = rects().map((r, i) => [r, i]).filter(([r]) => seen(r)).map(([, i]) => i);
    const looks = [];
    const nots = new Set();
    for (const i of lines) {
      const get = () => rects()[i];
      const middle = () => { const r = get(); return r && (r.top + r.bottom) / 2; };
      // Under a line that stands well inside the window already, nothing is moved
      const inBox = () => { const r = get() && cut(get(), e, !field); return r && seen(r) ? r : undefined; };
      if (!inBox() || !(middle() > innerHeight / 4 && middle() < innerHeight * 3 / 4) || !laidOut(e)) await bring(e, get);
      here(e);
      const r = inBox();
      if (!r) continue;
      const w = inWindow(r);
      if (run.not) nots.add(run.not);
      else if (e.closest('svg')) nots.add('words in an svg');
      else if (!seen(w)) nots.add('outside the window');
      else {
        try {
          const q = run.hint ? getComputedStyle(e, '::placeholder') : s;
          const ink = colour(q.webkitTextFillColor || q.color);
          if (!ink) throw new Not('a colour that is not plain rgb');
          if (run.hint) ink.a *= Number(q.opacity);
          if (!ink.a) throw new Not('the letters have no colour');
          const { text, ground } = colours(e, ink, (w.left + w.right) / 2, (w.top + w.bottom) / 2);
          const [a, b] = [light(text), light(ground)];
          looks.push({ exact: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), text: hex(text), ground: hex(ground) });
        } catch (error) { if (!(error instanceof Not)) throw error; nots.add(error.message); }
      }
    }
    if (!looks.length && !nots.size) return { state: 'not visible' };
    const px = parseFloat(s.fontSize);
    const limit = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    const worst = looks.length ? looks.reduce((a, b) => (b.exact < a.exact ? b : a)) : undefined;
    // One line too weak is enough to say so; that all are good can be said only when all were measured
    if (nots.size && !(worst?.exact < limit)) return { state: 'not measured', ...entry, not: [...nots].sort()[0] };
    return { state: 'measured', ...entry, ratio: shown(worst.exact, limit), low: worst.exact < limit, limit, px: round(px), text: worst.text, ground: worst.ground };
  }

  globalThis.ktTargets = {
    findControls, measureControls, findRuns,
    async measureRuns(from, count) { const out = []; for (const r of runs.slice(from, from + count)) out.push(await measureRun(r)); return out; },
    // For the pass over the texts: text that lets taps through is not in the browser's list of what lies at a point
    // The id nobody has only makes the rule stronger than a page's own `pointer-events: none !important` (Bootstrap's pe-none)
    lift(on) {
      document.querySelector('#kt-targets-lift')?.remove();
      if (on) document.head.append(Object.assign(document.createElement('style'), { id: 'kt-targets-lift', textContent: ':not(#kt-a#kt-a#kt-a), :not(#kt-a#kt-a#kt-a)::before, :not(#kt-a#kt-a#kt-a)::after { pointer-events: auto !important }' }));
    },
    // Movements that are under way and will end; an endless one (a spinner) is left out
    moving: () => document.getAnimations().filter((a) => (a.playState === 'running' || a.pending) && Number.isFinite(a.effect?.getComputedTiming().endTime)).length,
    home: async () => { scrollTo({ top: 0, left: 0, behavior: 'instant' }); await back(); await frames(); },
  };
}

/* ---- One page ---- */

const tidy = (text) => level(text).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '*').replace(/\b_r_[0-9a-v]+_/g, '_r_*_');

async function portions(page, find, measure) {
  const count = await page.read(`ktTargets.${find}()`);
  const out = [];
  for (let from = 0; from < count; from += PORTION) out.push(...await page.read(`ktTargets.${measure}(${from}, ${PORTION})`));
  return out;
}

async function lists(page) {
  await page.until('ktTargets.moving() === 0', { world: true, timeout: 30_000 }).catch(() => { throw new Error('something on the page was still moving after 30 seconds'); });
  await page.read('ktTargets.home()');
  const controls = await portions(page, 'findControls', 'measureControls');
  let texts;
  await page.read('ktTargets.lift(true)');
  try { texts = await portions(page, 'findRuns', 'measureRuns'); } finally { await page.read('ktTargets.lift(false)'); }
  await page.read('ktTargets.home()');
  return { controls, texts };
}

async function visit(page, base, address, { script, quiet }) {
  await page.open(new URL(address, base).href, quiet);
  if (script) { await page.evaluate(script); await page.quiet(quiet); }
  await page.scrollThrough();
  await page.quiet(quiet);
  await page.read(install);
  const first = await lists(page);
  const { controls, texts } = await lists(page);
  for (const [kind, a, b] of [['controls', first.controls, controls], ['texts', first.texts, texts]]) {
    const i = Array.from({ length: Math.max(a.length, b.length) }).findIndex((_, n) => JSON.stringify(a[n]) !== JSON.stringify(b[n]));
    if (i >= 0) throw new Error(`the ${kind} were not the same when measured twice in a row: ${JSON.stringify(a[i])} and then ${JSON.stringify(b[i])}`);
  }
  // Counted as seen: a page whose controls or texts are all hidden or disabled shows nothing to measure
  const shown = (list) => list.filter((x) => x.state !== 'not visible').length;
  if (!shown(controls)) throw new Error('the page has no control at all');
  if (!shown(texts)) throw new Error('the page has no text at all');
  return { at: tidy(page.at.replace(base, '')), coarse: await page.read("matchMedia('(pointer: coarse)').matches"), controls, texts };
}

/* ---- The lists and the comparison ---- */

const isSmall = (e) => e.kind === 'control' && e.state === 'measured' && (e.width < FINGER || e.height < FINGER);
/** Whether an entry belongs in a list: under a limit, covered or not measured. */
const isNamed = (e) => e.state !== 'measured' || isSmall(e) || e.low === true;
const value = (e) => (e.state === 'covered' ? `covered by ${e.covered}` : e.state === 'not measured' ? `not measured: ${e.not}` : e.kind === 'control' ? `${e.width} x ${e.height}` : `${e.ratio.toFixed(2)} of ${e.limit}`);

function totals(entries, counted) {
  const by = (list) => Object.fromEntries(Object.entries(Object.groupBy(list, (e) => e.not)).map(([k, l]) => [k, l.length]).sort(([a], [b]) => (a < b ? -1 : 1)));
  const [controls, texts] = ['control', 'text'].map((k) => entries.filter((e) => e.kind === k));
  const state = (list, s) => list.filter((e) => e.state === s);
  const sum = (key) => counted.reduce((n, c) => n + c[key], 0);
  return {
    controls: controls.length, controlsMeasured: state(controls, 'measured').length, under44: controls.filter(isSmall).length, covered: state(controls, 'covered').length, controlsNotMeasured: by(state(controls, 'not measured')), controlsDisabled: sum('controlsDisabled'), controlsNotVisible: sum('controlsNotVisible'),
    texts: texts.length, textsMeasured: state(texts, 'measured').length, underLimit: texts.filter((e) => e.low).length, textsNotMeasured: by(state(texts, 'not measured')), textsDisabled: sum('textsDisabled'), textsNotVisible: sum('textsNotVisible'),
  };
}

/** Half a pixel is as fine as two builds can be told apart: the browser rounds what lies over a control. Across the limit every tenth counts. */
const alike = (a, b) => value(a) === value(b) || (a.kind === 'control' && a.state === 'measured' && b.state === 'measured' && isSmall(a) === isSmall(b) && Math.abs(a.width - b.width) <= 0.5 && Math.abs(a.height - b.height) <= 0.5);

function compare(mine, older) {
  const key = (e) => JSON.stringify([e.kind, e.address, e.size, e.tag, e.words]);
  const waiting = new Map();
  for (const e of older) waiting.set(key(e), [...(waiting.get(key(e)) ?? []), e]);
  const answer = { ends: [], new: [], gone: [], changed: [], unchanged: 0 };
  for (const e of mine) {
    const was = waiting.get(key(e))?.shift();
    if (!was) { if (isNamed(e)) answer.new.push(e); continue; }
    if (!isNamed(e) && !isNamed(was)) continue;
    if (alike(e, was)) answer.unchanged++;
    else answer.changed.push({ ...e, was: value(was), is: value(e), ...(was.selector === e.selector ? {} : { selectorWas: was.selector }) });
  }
  answer.gone = older.filter((e) => waiting.get(key(e))?.includes(e) && isNamed(e));
  return answer;
}

/**
 * Options: `a` (the side to measure) and `b` (an older one to compare it with, if any): folders or addresses; `at` (addresses below
 * them), `sizes`, `before` (a script to run before the pages' own), `script` (one to run at every address once the page is quiet),
 * `out` (a name in out/ of the scratch folder for the full lists), `quiet` (see `Page.quiet`), `browser` (one that is open already),
 * `port` (the first one tried for a side that is a folder), `lanes` (see `LANES`), `measure` (takes the place of the look at the PC
 * before a further lane, for the self-test).
 */
export async function measureTargets({ a, b, at, sizes, before, script, out = 'targets', quiet, port = 5743, scratch: label, limits, browser: given, lanes = LANES.usual, measure }) {
  checkOut(out);
  const asked = readLanes(lanes, LANES.most);
  if (!a || !at?.length || !sizes?.length) throw new Error('Nothing to measure: give a side, at least one address (--at) and one window size (--size)');
  const windows = sizes.map((s) => ({ name: s, ...readSize(s) }));
  const folder = `${scratch(label)}/out/${out}`;
  const servers = [];
  const report = { pages: [], errors: [], folder };
  const sides = [a, b].filter((s) => s !== undefined).map((side) => ({ side, entries: [], counted: [], ends: new Map() }));
  let browser = given;
  try {
    for (const s of sides) {
      if (/^http:/.test(s.side)) { s.base = s.side.endsWith('/') ? s.side : `${s.side}/`; continue; }
      if (!existsSync(s.side)) throw new Error(`There is no folder ${s.side}`);
      servers.push(await serve(s.side, port, { next: true }));
      s.base = servers.at(-1).address;
    }
    browser ??= await startEdge({ scratch: label, limits });
    const group = (s, which, w) => async (opened) => {
      const found = { entries: [], counted: [], ends: [], pages: [], errors: [] };
      let context;
      let begun = 0;
      try {
        context = await browser.newContext();
        const page = await browser.page({ context });
        await page.size(w.width, w.height, w);
        if (before) await page.before(before);
        await page.bypassWorker();
        opened();
        for (const address of at) {
          begun++;
          const where = { address, size: w.name };
          const start = performance.now();
          try {
            const { at: end, coarse, controls, texts } = await visit(page, s.base, address, { script, quiet });
            const entries = [...controls.map((e) => ({ kind: 'control', ...e })), ...texts.map((e) => ({ kind: 'text', ...e }))].filter((e) => e.tag).map((e) => ({ ...where, ...e, selector: tidy(e.selector), words: tidy(e.words), ...(e.covered ? { covered: tidy(e.covered) } : {}) }));
            const n = (list, state) => list.filter((e) => e.state === state).length;
            found.entries.push(...entries);
            found.counted.push({ ...where, controlsDisabled: n(controls, 'disabled'), controlsNotVisible: n(controls, 'not visible'), textsDisabled: n(texts, 'disabled'), textsNotVisible: n(texts, 'not visible') });
            found.ends.push([JSON.stringify(where), end]);
            const t = totals(entries, []);
            found.pages.push({ side: which, ...where, end, script: Boolean(script), coarse, controls: t.controls, texts: t.texts });
            say(`${which}: ${address} at ${w.name}: ${t.controls} controls, ${t.under44} under ${FINGER}, ${t.covered} covered; ${t.texts} texts, ${t.underLimit} under the limit, ${n(texts, 'not measured')} not measured (${((performance.now() - start) / 1000).toFixed(1)} s)`);
          } catch (e) {
            found.errors.push({ side: which, ...where, error: e.message });
            say(`${which}: ${address} at ${w.name}: ERROR ${e.message}`);
            if (/^Edge|closed or crashed/.test(e.message)) throw e;
          }
        }
      } catch (e) {
        // A page that broke, or an answer that did not come, ends the work of its own side and size only; without the browser none can go on
        if (!apart || browserEnded(e.message)) throw e;
        for (const address of at.slice(begun)) found.errors.push({ side: which, address, size: w.name, error: notReached(e.message) });
        say(`${which}: ERROR the rest at ${w.name} was not looked at: ${e.message}`);
      } finally { if (context) await browser.closeContext(context).catch((e) => say(`A context was not closed: ${e.message}`)); }
      return found;
    };
    const groups = sides.flatMap((s, i) => windows.map((w) => ({ s, run: group(s, 'ab'[i], w) })));
    const apart = asked > 1 && groups.length > 1;
    const done = await runLanes(groups.map((g) => g.run), { asked, browser, pages: 1, measure });
    report.lanes = done.lanes;
    for (const [i, found] of done.results.entries()) {
      const { s } = groups[i];
      for (const k of ['entries', 'counted']) for (const e of found[k]) s[k].push(e);
      for (const [where, end] of found.ends) s.ends.set(where, end);
      for (const k of ['pages', 'errors']) report[k].push(...found[k]);
    }
    report.outside = [...new Map(browser.outside.map((o) => [`${o.by} ${o.url}`, o])).values()];
    // A server of another scratch folder: the build that was measured may not be the one that was meant
    const foreign = browser.foreign(sides.map((s) => s.base));
    if (foreign.length) report.foreign = foreign;
  } finally {
    if (!given) report.browser = await browser?.close();
    for (const s of servers) await s.close();
  }
  delete report.browser?.outside;
  delete report.browser?.guard;
  report.guard = browser.guard;
  report.complete = report.errors.length === 0;
  report.totals = Object.fromEntries(sides.map((s, i) => ['ab'[i], Object.fromEntries(windows.map((w) => [w.name, totals(s.entries.filter((e) => e.size === w.name), s.counted.filter((c) => c.size === w.name))]))]));
  const [mine, older] = sides;
  report.lists = {
    under44: mine.entries.filter(isSmall), covered: mine.entries.filter((e) => e.state === 'covered'), controlsNotMeasured: mine.entries.filter((e) => e.kind === 'control' && e.state === 'not measured'),
    underLimit: mine.entries.filter((e) => e.low), textsNotMeasured: mine.entries.filter((e) => e.kind === 'text' && e.state === 'not measured'),
  };
  if (older) {
    // A page that one side could not show is an error, and nothing on it is new or gone
    const both = (e) => { const k = JSON.stringify({ address: e.address, size: e.size }); return mine.ends.has(k) && older.ends.has(k); };
    report.against = compare(mine.entries.filter(both), older.entries.filter(both));
    report.against.ends = [...mine.ends].filter(([k, end]) => older.ends.has(k) && older.ends.get(k) !== end).map(([k, end]) => ({ ...JSON.parse(k), was: older.ends.get(k), is: end }));
  }
  mkdirSync(folder, { recursive: true });
  for (const [i, s] of sides.entries()) writeFileSync(`${folder}/${'ab'[i]}.json`, JSON.stringify(s.entries, null, 1));
  writeFileSync(`${folder}/lists.json`, JSON.stringify({ totals: report.totals, against: report.against, ...report.lists }, null, 1));
  return report;
}

/** The report for the last line of the output: long lists are cut, with how many more there are. */
function shorten(report) {
  const short = (list) => { const rows = list.slice(0, SHORT).map(({ kind, state, tag, low, not, covered, address, size, selector, words, ...e }) => ({ address, size, selector, words: words?.length > 60 ? `${words.slice(0, 60)}...` : words, ...(not ? { not } : {}), ...(covered ? { covered } : {}), ...e })); return list.length > SHORT ? [...rows, { more: list.length - SHORT }] : rows; };
  const each = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? short(v) : v]));
  const { against, lists: all, errors, foreign, ...rest } = report;
  // With a second side, what both have alike is only counted
  return { ...(foreign ? { foreign } : {}), errors, ...(against ? { against: each(against) } : { lists: { ...each(all), textsNotMeasured: all.textsNotMeasured.length } }), ...rest };
}

await cli(import.meta, async (args) => {
  const { values, positionals: [side, more] } = parseArgs({ args, allowPositionals: true, options: { against: { type: 'string' }, at: { type: 'string', multiple: true }, size: { type: 'string', multiple: true }, before: { type: 'string' }, script: { type: 'string' }, out: { type: 'string' }, port: { type: 'string' }, lanes: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!side || more) throw new Error('Which side? node targets.mjs <folder or address> [--against <older folder or address>] --at app/index.html#kt24/rules --size 390x844');
  const port = values.port === undefined ? undefined : readPort(values.port);
  const read = (file) => file && readFileSync(file, 'utf8');
  const report = await measureTargets({ a: side, b: values.against, at: values.at, sizes: values.size, before: read(values.before), script: read(values.script), out: values.out, port, lanes: values.lanes, scratch: values.scratch, limits: limitsFrom(values) });
  return { tool: 'targets', a: side, b: values.against, ...shorten(report), code: targetsExit(report) };
});
