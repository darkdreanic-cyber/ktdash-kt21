// Kill Team 2018: from the pieces of a page (books-text) to its datasheets and weapon tables. For check.mjs.
// Every value is found by its place under its own heading, never by its order, and is given as it is printed. What is not
// found at its place is missing, never guessed. Importing this file starts nothing and reads nothing.

import { asPrinted } from '../../src/rulesets/kt18/shown.ts';

const midX = (w) => (w[0] + w[2]) / 2;
const midY = (w) => (w[1] + w[3]) / 2;
const high = (w) => w[3] - w[1];
const by = (f) => (a, b) => f(a) - f(b);
const text = (pieces) => [...pieces].sort(by((w) => w[0])).map((w) => w[4]).join(' ').replace(/\s+/g, ' ').trim();
/** The least sure of some readings. Printed text has no sureness (null): that counts as sure */
const sureOf = (pieces) => { const known = pieces.map((p) => p[5]).filter((s) => s !== null && s !== undefined); return known.length ? Math.min(...known) : null; };

/** A piece that holds several words, cut by the share of its letters: "3+ 3+" stands in two columns. Each keeps the sureness of the piece */
const wordsOf = (pieces) => pieces.flatMap(([x0, y0, x1, y1, t, sure]) => {
  const each = (x1 - x0) / Math.max(t.length, 1);
  const all = [...String(t).matchAll(/[^\s\d]+(?=\d{1,2}"(?:\s|$))|\S+/g)];
  // The last entry says with how many others it was read as one: then its place is only a guess
  return all.map((m) => [x0 + m.index * each, y0, x0 + (m.index + m[0].length) * each, y1, m[0], sure, all.length]);
});

const plain = (t) => t.replace(/×/g, 'x').replace(/[‐‑‒–—―−]/g, '-').replace(/[”″“]|''/g, '"').replace(/[’‘`´]/g, "'").replace(/\s+/g, '');

// ---- The stat line ----

export const STATS18 = ['M', 'WS', 'BS', 'S', 'T', 'W', 'A', 'Ld', 'Sv', 'Max'];
/** What a cell may hold. A cell of another form is not read */
export const FORMS18 = {
  M: /^(\d{1,2}(-\d{1,2})?["°']*|\*|-)$/, WS: /^([2-6]\+|\*|-)$/, BS: /^([2-6]\+|\*|-)$/, S: /^(\d{1,2}|\*)$/, T: /^(\d{1,2}|\*)$/, W: /^(\d{1,2}|\*)$/, A: /^(\d{1,2}|D\d|\*)$/, Ld: /^(\d{1,2}|\*|-)$/, Sv: /^([2-7]\+|-)$/, Max: /^(\d{1,2}|-|\*)$/,
};

/** The heading lines of stat tables: NAME M WS BS S T W A Ld Sv Max in one line, by their letters alone */
function statHeads(words) {
  const same = (w, h) => w[4].replace(/\./g, '').toUpperCase() === h.toUpperCase();
  const out = [];
  for (const ws of words.filter((w) => same(w, 'WS'))) {
    const line = words.filter((w) => Math.abs(midY(w) - midY(ws)) < 0.6 * high(ws));
    const cols = {};
    // From WS outwards: M is the nearest at its left, the others follow at its right, each after the one before
    cols.WS = ws;
    cols.M = line.filter((w) => same(w, 'M') && w[2] <= ws[0] + 2).sort(by((w) => -w[0]))[0];
    // By where they begin: on a picture the box of one letter can reach over the next
    let at = ws[0] + 0.4 * high(ws);
    for (const h of STATS18.slice(2)) { const w = line.filter((x) => same(x, h) && x[0] > at).sort(by((x) => x[0]))[0]; if (w) { cols[h] = h.length === 1 && w[2] - w[0] > 1.1 * high(w) ? [w[0], w[1], w[0] + 0.66 * high(w), w[3], ...w.slice(4)] : w; at = w[0] + 0.4 * high(ws); } }
    if (!cols.Ld || !cols.Sv || (!cols.M && !cols.BS)) continue;
    evenly(cols, high(ws), line);
    if (STATS18.slice(0, 9).some((h) => !cols[h])) continue;
    const name = line.filter((w) => same(w, 'NAME') && w[2] < cols.M[0]).sort(by((w) => -w[0]))[0];
    out.push({ y: midY(ws), k: high(ws), name, cols: Object.fromEntries(STATS18.filter((h) => cols[h]).map((h) => [h, cols[h]])) });
  }
  return out.sort(by((h) => h.y));
}

/** The headings stand at even distances. One that a picture gives wrongly ("ES") or not at all is put where its neighbours say; two that are missing side by side are not */
function evenly(cols, k, line) {
  for (const [i, h] of STATS18.entries()) {
    if (cols[h]) continue;
    const [a, b] = [cols[STATS18[i - 1]], cols[STATS18[i + 1]]];
    const gap = (x, y) => (cols[x] && cols[y] ? midX(cols[y]) - midX(cols[x]) : undefined);
    let x;
    if (a && b) x = (midX(a) + midX(b)) / 2; else if (i === 0 && b && gap('WS', 'BS')) x = midX(b) - gap('WS', 'BS');
    // Max is not printed everywhere: only where something stands in its place
    else if (h === 'Max' && a && gap('Ld', 'Sv')) { const g = midX(a) + gap('Ld', 'Sv'); if (line.some((w) => w[0] > a[2] + k && Math.abs(midX(w) - g) < 0.8 * k)) x = g; }
    if (x !== undefined) cols[h] = [x - 0.5 * k, cols.WS[1], x + 0.5 * k, cols.WS[3], h, null, 1];
  }
}

/**
 * Headings that were read as one piece have no places of their own. The values of all rows together show the columns: as many as there
 * are headings, each in its order. With fewer or more nobody can say which is which, and the table is not read
 */
function placedByRows(head, words, bottom) {
  const names = Object.keys(head.cols);
  if (!names.some((h) => head.cols[h][6] > 1)) return head.cols;
  const from = Math.min(...names.map((h) => head.cols[h][0]));
  const columns = [];
  for (const l of linesOf(words.filter((w) => midY(w) > head.y + 0.6 * head.k && midY(w) < Math.min(bottom, head.y + 14 * head.k) && w[0] > from - 0.5 * head.k), 0.35 * head.k)) {
    const cells = l.pieces.filter((w) => /^[\d*+"'°D-]+$/.test(plain(w[4])) && w[6] === 1);
    if (cells.length < names.length / 2) { if (l.pieces.length > 2) break; continue; }
    for (const w of cells) { const c = columns.find((x) => Math.abs(x.at - midX(w)) < 0.45 * head.k); if (c) { c.n++; c.at += (midX(w) - c.at) / c.n; } else columns.push({ at: midX(w), n: 1 }); }
  }
  if (columns.length !== names.length) return undefined;
  columns.sort(by((c) => c.at));
  return Object.fromEntries(names.map((h, i) => [h, [columns[i].at - 0.5 * head.k, head.cols[h][1], columns[i].at + 0.5 * head.k, head.cols[h][3], h, null, 1]]));
}

/** Groups of pieces whose middles lie within `near`, top to bottom */
function linesOf(pieces, near) {
  const out = [];
  for (const p of [...pieces].sort(by(midY))) { const l = out.at(-1); if (l && midY(p) - l.y <= near) { l.pieces.push(p); l.y = l.pieces.reduce((n, q) => n + midY(q), 0) / l.pieces.length; } else out.push({ y: midY(p), pieces: [p] }); }
  return out;
}

/**
 * The rows under a heading. A row is a line with values in at least half of the columns, and it ends the table when a sentence follows.
 * `through`: sentences do not end the table, and a row lacks one value at the most.
 * `scanned`: on a picture a dash can be read as a sure 1, so a mark less than half as high as the digits of its row is no digit
 */
function rowsUnder(head, cols, pieces, words, { bottom, left, forms, scanned, through = false }) {
  const names = Object.keys(cols);
  const x = Object.fromEntries(names.map((h) => [h, midX(cols[h])]));
  const order = names.map((h) => x[h]).sort((a, b) => a - b);
  const reach = 0.48 * Math.min(...order.slice(1).map((v, i) => v - order[i]));
  const first = Math.min(...names.map((h) => cols[h][0]));
  const inside = words.filter((w) => midY(w) > head.y + 0.6 * head.k && midY(w) < bottom);
  const rows = [];
  for (const line of linesOf(inside.filter((w) => midX(w) > order[0] - reach && midX(w) < order.at(-1) + reach), 0.35 * head.k)) {
    const cells = Object.fromEntries(names.map((h) => [h, line.pieces.filter((w) => Math.abs(midX(w) - x[h]) < reach)]));
    const good = names.filter((h) => forms[h].test(plain(text(cells[h]))));
    if (through && good.length < names.length - 1) continue; // between two lines of a weapon table stand its sentences
    if (good.length < names.length / 2) { if (line.pieces.length > 1 || rows.length) { if (line.pieces.some((w) => /[a-z]{2}/.test(w[4]))) break; } continue; }
    const row = { y: line.y, sure: {} };
    for (const h of names) { row[h] = plain(text(cells[h])); row.sure[h] = sureOf(cells[h]); }
    if (scanned) {
      const digits = names.flatMap((h) => cells[h]).filter((w) => /\d/.test(w[4])).map(high).sort((a, b) => a - b);
      const usual = digits[digits.length >> 1];
      for (const h of names) if (cells[h].some((w) => /\d/.test(w[4]) && high(w) < 0.5 * usual)) row[h] = '';
    }
    rows.push(row);
  }
  if (!rows.length) return rows;
  // The names: at the left of the first column. One on two lines stands above and below the middle of its row
  const side = pieces.filter((p) => p[2] < first + 0.2 * head.k && p[0] > left - head.k && midY(p) > head.y + 0.6 * head.k && midY(p) < bottom);
  const gap = rows.length > 1 ? Math.min(...rows.slice(1).map((r, i) => r.y - rows[i].y)) : 2.4 * head.k;
  for (const p of side) {
    const row = rows.reduce((a, b) => (Math.abs(b.y - midY(p)) < Math.abs(a.y - midY(p)) ? b : a));
    if (Math.abs(row.y - midY(p)) < 0.55 * gap) (row.parts ??= []).push(p);
  }
  for (const row of rows) { const parts = linesOf(row.parts ?? [], 0.35 * head.k); row.name = parts.map((l) => text(l.pieces)).join(' '); row.sure.name = sureOf(row.parts ?? []); delete row.parts; }
  return rows;
}

/**
 * The value beside a label in the left column of a datasheet ("FACTION KEYWORD", "ABILITIES"), down to the next label. Abilities can
 * stand in two columns: the left one is read before the right one. Keywords end where the lines no longer follow each other
 */
function beside(pieces, label, labels, right, { columns = false, close = false } = {}) {
  const next = labels.filter((l) => midY(l) > midY(label) + 0.5 * high(label)).sort(by(midY))[0];
  const own = pieces.filter((p) => p[0] > label[2] && p[0] < right && midY(p) > label[1] - 0.3 * high(label) && (!next || midY(p) < next[1] - 0.1 * high(label)));
  const read = (some) => linesOf(some, 0.4 * high(label)).map((l) => text(l.pieces)).join(' ');
  if (close) { const lines = linesOf(own, 0.4 * high(label)); const end = lines.findIndex((l, i) => i && l.y - lines[i - 1].y > 1.9 * high(label)); return (end < 0 ? lines : lines.slice(0, end)).map((l) => text(l.pieces)).join(' '); }
  if (!columns) return read(own);
  const middle = (Math.min(...own.map((p) => p[0])) + Math.max(...own.map((p) => p[2]))) / 2;
  const second = (p) => p[0] > middle - 2 * high(label);
  return `${read(own.filter((p) => !second(p)))} ${read(own.filter(second))}`.trim();
}

const LABELS = /^(WARGEAR OPTIONS|ABILITIES|SPECIALISTS?|FACTION KEYWORDS?|KEYWORDS|PSYKER|PSYCHIC POWERS?)\b/i;

/** Without the large letters beside a table, which name the page ("Chaos Space Marine" at its edge): they lie over the columns */
const small = (pieces, k) => pieces.filter((p) => high(p) < 1.35 * k);

/** The words in capitals of an entry. "PSYKER (Aspiring Sorcerer only)" keeps its bracket: it says whose the keyword is */
function loud(entry) { const [, words, only = ''] = /^(.*?)(\s*\([^()]* only\))?$/is.exec(entry); const own = words.split(/\s+/).filter((w) => !/[a-z]/.test(w)).join(' '); return own && own + only; }

/** The keyword lines of a datasheet, most often one. "Keywords (Ammo Runt):" holds for the row it names: { who, list } */
function keywordLines(block, labels, right) {
  return labels.filter((l) => /^KEYWORDS/i.test(l[4])).flatMap((l) => {
    // "KEYWORDS (HEAVY" and "WEAPON PLATFORM)" under it: a label on two lines
    const under = (l[4].match(/\(/g) ?? []).length > (l[4].match(/\)/g) ?? []).length ? block.filter((p) => p !== l && Math.abs(p[0] - l[0]) < high(l) && midY(p) > midY(l) && midY(p) - midY(l) < 1.8 * high(l)).map((p) => p[4]).join(' ') : '';
    const all = `${l[4].replace(/^KEYWORDS\s*/i, '')} ${under} ${beside(block, l, labels, right, { close: true })}`;
    // "INFANTRY, NOB (Ammo Runt is INFANTRY, GRETCHIN)" says it in one line
    return all.replace(/\(([^()]+?) is ([^()]+)\)/g, ' KEYWORDS ($1): $2').split(/\bKEYWORDS\b/i).map((part) => {
      const [, who = '', rest] = /^\s*:?\s*(?:\(([^)]*)\)\s*:?)?\s*([\s\S]*)$/.exec(part);
      const list = rest.replace(/^[:\s]+|[:\s]+$/g, '').split(',').map((k) => k.trim()).filter(Boolean);
      // The name of a datasheet can stand close by in other letters: "ORK BOY Gretchin"
      const capitals = list.some((k) => /(^|\s)[A-Z]{3,}(\s|$)/.test(k));
      return { who, y: midY(l), list: capitals ? list.map(loud).filter(Boolean) : list };
    }).filter((k) => k.list.length);
  });
}

/** The datasheets of some pages: { page, title, faction, abilities, keywords, rows }, and how many stat headings had no row */
export function readSheets18(pages) {
  const sheets = [], strange = [];
  for (const page of pages) {
    const words = wordsOf(page.pieces);
    const heads = statHeads(words);
    for (const head of heads) {
      const left = head.name?.[0] ?? head.cols.M[0] - 14 * head.k;
      const right = Math.max(...Object.values(head.cols).map((w) => w[2]));
      const next = heads.find((h) => h.y > head.y + 2 * head.k && Math.abs(midX(h.cols.WS) - midX(head.cols.WS)) < 8 * head.k);
      const bottom = next ? next.y - 3 * head.k : Infinity;
      const cols = placedByRows(head, small(words, head.k), bottom);
      const rows = cols === undefined ? [] : rowsUnder(head, cols, small(page.pieces, head.k), small(words, head.k), { bottom, left, forms: FORMS18, scanned: page.scanned });
      if (!rows.length) { strange.push({ page: page.page, what: cols ? 'a stat heading without a row' : 'headings read as one piece, and the values do not show the columns' }); continue; }
      const over = page.pieces.filter((p) => midY(p) < head.y - 0.8 * head.k && midY(p) > head.y - 6 * head.k && midX(p) > left && midX(p) < right + 6 * head.k && high(p) > 1.05 * head.k && /[A-Z]{2}/.test(p[4]));
      const block = small(page.pieces, head.k).filter((p) => midY(p) > rows.at(-1).y && midY(p) < bottom && p[2] > left - head.k);
      const labels = block.filter((p) => LABELS.test(p[4]) && p[0] < left + 2 * head.k);
      const edge = right + 30 * head.k;
      const of = (what, how) => { const l = labels.find((p) => what.test(p[4])); return l ? beside(block, l, labels, edge, how) : ''; };
      const titles = linesOf(over, 0.5 * head.k).map((l) => text(l.pieces));
      sheets.push({ page: page.page, y: head.y, k: head.k, left, right, title: titles[0] ?? '', titles, faction: of(/^FACTION KEY/i, { close: true }), keywords: keywordLines(block, labels, edge), abilities: of(/^ABILITIES/i, { columns: true }), columns: Object.keys(head.cols), rows });
    }
  }
  return { sheets, strange };
}

// ---- The weapon tables ----

export const WEAPON18 = ['range', 'type', 'S', 'AP', 'D'];
const OF_WEAPON = { S: /^(User|x\d|\+\d+|\d{1,2}|\d?D\d|\*|-)$/i, AP: /^(-?\d|-D\d|\*|-)$/, D: /^(\d{1,2}|\d?D\d(\+\d)?|\*|-)$/ };
const RANGE = /^(\d{1,2}["°']*|Melee|\*|-)$/i; // on a picture the inch sign can be lost; the number stands
const TYPE = /^(Melee|(Pistol|Assault|Heavy|Rapid Fire|Grenade) ?(\d+|\d?D\d|\*)?|-)$/i;

/** The weapon tables of a page: { y, left, title, rows: [{ name, parent, range, type, S, AP, D }], headed: names that stand over sub-lines } */
function readTables(page) {
  const words = wordsOf(page.pieces);
  const caps = page.pieces.filter((p) => /^[^a-z]*[A-Z]{3}[^a-z]*$/.test(p[4]));
  const is = (w, t) => w[4].toUpperCase() === t;
  const heads = words.filter((w) => is(w, 'RANGE')).map((range) => {
    const line = words.filter((w) => Math.abs(midY(w) - midY(range)) < 0.6 * high(range));
    // On a picture the box of a single letter can be far too wide: then the letter stands at its beginning
    const tight = (w) => (w && w[4].length === 1 && w[2] - w[0] > 1.1 * high(w) ? [w[0], w[1], w[0] + 0.66 * high(w), w[3], ...w.slice(4)] : w);
    const after = (t, w) => tight(line.filter((x) => is(x, t) && x[0] > w[0] + 0.5 * high(w)).sort(by((x) => x[0]))[0]);
    const name = line.filter((w) => (is(w, 'WEAPON') || (page.scanned && /^[A-Z]+$/.test(w[4]) && apart(w[4], 'WEAPON') < 2)) && w[2] <= range[0]).sort(by((w) => -w[0]))[0];
    const type = after('TYPE', range), S = type && after('S', type), AP = S && after('AP', S);
    // S, AP and D stand at even distances: a D that was not read is where the other two say
    const D = AP && (after('D', AP) ?? (page.scanned ? [2 * midX(AP) - midX(S) - 0.33 * high(AP), AP[1], 2 * midX(AP) - midX(S) + 0.33 * high(AP), AP[3], 'D', null, 1] : undefined));
    return name && D ? { y: midY(range), k: high(range), name, range, type, S, AP, D, more: after('ABILITIES', D) } : undefined;
  }).filter(Boolean).sort(by((h) => h.y));
  // What ends a table: the next one in the same column, a heading of another kind, a stat line
  const others = words.filter((w) => /^(NAME|MODEL|WARGEAR|POINTS|WEAPON)$/.test(w[4]));
  return heads.map((h) => {
    const width = (h.more?.[2] ?? h.D[2]) - h.name[0];
    const ends = [...others, ...caps.filter((p) => p[0] < h.range[0])]; // also the labels of a datasheet ("ABILITIES") and the title of the next table, at its left
    const bottom = Math.min(...ends.filter((w) => midY(w) > h.y + h.k && w[0] > h.name[0] - 2 * h.k && w[0] < h.name[0] + width).map((w) => w[1]), Infinity);
    const edge = { range: (h.name[2] + h.range[0]) / 2, type: h.type[0] - 0.6 * h.k, S: h.S[0] - 1.4 * h.k, more: h.more ? h.more[0] - 0.5 * h.k : h.D[2] + 2 * h.k };
    edge.range = Math.max(h.name[2], h.range[0] - 1.2 * h.k);
    const all = small(page.pieces, h.k).filter((p) => midY(p) > h.y + 0.6 * h.k && midY(p) < bottom && p[0] > h.name[0] - 1.5 * h.k);
    // A sentence over sub-lines ("When attacking with this weapon, choose one of the profiles below") runs through the columns
    const wide = all.filter((p) => p[0] > h.name[0] + 2 * h.k && p[0] < edge.S && /\b[a-z]{2,} [a-z]{2,}/.test(p[4]));
    // "-4D6": two values read as one piece. It lies over both columns, so it is cut between them
    const apiece = (w) => { const m = page.scanned && w[0] < midX(h.AP) && w[2] > midX(h.D) && /^(-?\d|\*)(D?\d|\*)$/.exec(w[4]); if (!m) return [w]; const cut = (midX(h.AP) + midX(h.D)) / 2; return [[w[0], w[1], cut, w[3], m[1], ...w.slice(5)], [cut, w[1], w[2], w[3], m[2], ...w.slice(5)]]; };
    const cells = wordsOf(all.filter((p) => !wide.includes(p))).flatMap(apiece).filter((w) => midY(w) > h.y + 0.6 * h.k && midY(w) < bottom);
    const rows = rowsUnder({ y: h.y, k: h.k }, { S: h.S, AP: h.AP, D: h.D }, [], cells.filter((w) => w[0] > edge.S && w[2] < edge.more + 0.6 * h.k), { bottom, left: h.name[0], forms: OF_WEAPON, scanned: page.scanned, through: true });
    // A name that runs into its range is one piece on a picture: cut it at its words
    const names = all.filter((p) => p[0] < edge.range && !wide.includes(p)).flatMap((p) => (p[2] > edge.range + h.k ? wordsOf([p]) : [p])).filter((p) => midX(p) < edge.range);
    const headed = [];
    const over = names.filter((p) => wide.some((w) => Math.abs(midY(w) - midY(p)) < 0.9 * h.k) && !rows.some((r) => Math.abs(r.y - midY(p)) < 0.5 * h.k));
    // (a name of two lines is one: "Kombi-weapon" and "with rokkit launcha" under it)
    for (const l of linesOf(over, 0.4 * h.k)) { const last = headed.at(-1); if (last && l.y - last.end < 1.5 * h.k && !rows.some((r) => r.y > last.end && r.y < l.y)) { last.name += ` ${text(l.pieces)}`; last.end = l.y; } else headed.push({ y: l.y, end: l.y, name: text(l.pieces) }); }
    const lost = []; // names beside which no values were read
    const line = (p) => rows.reduce((a, b) => (Math.abs(b.y - midY(p)) < Math.abs(a.y - midY(p)) ? b : a), rows[0]);
    for (const p of names.filter((q) => !over.includes(q))) { const r = line(p); if (r && Math.abs(r.y - midY(p)) < 1.35 * h.k) (r.parts ??= []).push(p); else lost.push(p); }
    for (const row of rows) {
      const own = (from, to) => cells.filter((w) => midX(w) > from && w[0] < to && midX(w) < to && Math.abs(midY(w) - row.y) < 1.5 * h.k && line(w) === row);
      // A name that runs into the range leaves its last word there
      const near = own(edge.range, edge.type).filter((w) => Math.abs(midY(w) - row.y) < 0.7 * h.k);
      const range = near.filter((w) => !/^[a-z-]{4,}$/.test(w[4])), type = own(edge.type, edge.S);
      row.range = plain(text(range)); row.sure.range = sureOf(range);
      row.type = linesOf(type, 0.4 * h.k).map((l) => text(l.pieces)).join(' '); row.sure.type = sureOf(type);
      const parts = linesOf([...(row.parts ?? []), ...near.filter((w) => !range.includes(w))], 0.4 * h.k);
      row.name = parts.map((l) => text(l.pieces)).join(' ').replace(/^[-‐‑–—•]\s*/, (m) => (row.sub = true, ''));
      row.sure.name = sureOf(row.parts ?? []);
      delete row.parts;
      if (row.sub) row.parent = headed.filter((n) => n.y < row.y).at(-1)?.name;
    }
    const title = page.pieces.filter((p) => /WEAPONS?\b/.test(p[4]) && midY(p) < h.y - 0.8 * h.k && midY(p) > h.y - 3.5 * h.k && p[0] < h.D[2] && p[0] > h.name[0] - 2 * h.k)[0]?.[4] ?? '';
    return { page: page.page, y: h.y, k: h.k, left: h.name[0], right: h.more?.[2] ?? h.D[2], title, headed: headed.map((n) => n.name), rows, lost: linesOf(lost, 0.4 * h.k).map((l) => ({ name: text(l.pieces), y: l.y })) };
  });
}

/**
 * A book: its datasheets, each with the weapon lines that hold for it. A table inside a datasheet is that model's own; the lists
 * that follow some datasheets hold for all of these, up to the next datasheet after a list.
 */
export function bookOf18(file, all) {
  // A printed page can hold pieces that were read from its picture as well (words in a drawing). Only its own text counts
  const pages = all.map((p) => (p.scanned ? p : { ...p, pieces: p.pieces.filter((q) => q[5] === null || q[5] === undefined) }));
  const { sheets, strange } = readSheets18(pages);
  const tables = pages.flatMap(readTables);
  const things = [...sheets.map((sheet) => ({ sheet, page: sheet.page, y: sheet.y })), ...tables.map((table) => ({ table, page: table.page, y: table.y }))].sort((a, b) => a.page - b.page || a.y - b.y);
  const groups = [];
  let group = { sheets: [], tables: [] }, before;
  for (const t of things) {
    // Another faction, and another group: a guest at the head of an article has its own table only
    if (t.sheet) { if (group.tables.length || (group.sheets.length && letters(group.sheets[0].faction) !== letters(t.sheet.faction) && group.sheets.every((s) => s.own.length))) { groups.push(group); group = { sheets: [], tables: [] }; } group.sheets.push(t.sheet); t.sheet.own = []; before = t.sheet; continue; }
    // Without a title of its own, on the page of a datasheet and under it: a table of that datasheet
    if (!t.table.title && before?.page === t.page) { before.own.push(t.table); continue; }
    group.tables.push(t.table);
  }
  groups.push(group);
  for (const g of groups) for (const s of g.sheets) s.lists = g.tables;
  for (const t of tables) t.pdf = `${file}.pdf`;
  for (const s of sheets) { s.from = file; for (const r of s.rows) r.name = r.name?.replace(/(?<=[a-z])- (?=[a-z])/g, ''); } // "Horn- blower": broken at the end of a line
  return { name: file, pdf: `${file}.pdf`, sheets, tables, strange };
}
export const FORM_WEAPON18 = { range: RANGE, type: TYPE, ...OF_WEAPON };

// ---- Which book counts ----

const CORE = 'Kill Team - Core Manual (errata v1.0)', COMMANDERS = 'Commanders - Rule Book (Bookmarked)', ELITES = 'Kill Team - Elites (Bookmarked & ToC)', ANNUAL = 'Kill Team Annual 2019', PARIAH = 'Pariah Nexus';
const DAEMONS = 'Kill Team - Daemons', FIELD = 'Kill Team - BSF Adventurers & Servants of the Abyss', ESCALATION = 'Kill Team - BSF Escalation Adventurers & Servants of the Abyss', REINFORCED = 'Kill Team - Vanguard Reinforcements';
/**
 * The books of each faction, newest first: for a model the first of them that prints it counts. Older ones stand there too, for a
 * model the newer ones lack. The table and its reasons: README.md. Names are the folders in books-text
 */
export const BOOKS18 = {
  'adepta-sororitas': [ANNUAL], 'adeptus-astartes': [PARIAH, ANNUAL, REINFORCED, DAEMONS, ELITES, COMMANDERS, CORE], deathwatch: [PARIAH, DAEMONS, ELITES, COMMANDERS, CORE], necrons: [PARIAH, ELITES, COMMANDERS, CORE],
  'chaos-daemons': [ANNUAL, DAEMONS], 'heretic-astartes': [ANNUAL, ELITES, COMMANDERS, CORE], kroot: [ANNUAL, 'Kill Team - Kroot Mercenaries'], 'servants-of-the-abyss': [ANNUAL, ESCALATION, FIELD],
  'adeptus-mechanicus': [ANNUAL, ESCALATION, DAEMONS, ELITES, 'Theta-7 Acquisitus', FIELD, COMMANDERS, CORE], 'astra-militarum': [ANNUAL, ESCALATION, DAEMONS, ELITES, 'Kill Team - Severina Raine', FIELD, COMMANDERS, CORE],
  asuryani: [ANNUAL, ELITES, FIELD, COMMANDERS, CORE], 'tau-empire': [ANNUAL, ELITES, FIELD, COMMANDERS, CORE], 'genestealer-cults': [ELITES, 'Starns Disciples', COMMANDERS, CORE], orks: ['Kill Team - Da Red Gobbo', ELITES, COMMANDERS, CORE],
  'death-guard': [ELITES, COMMANDERS, CORE], drukhari: [ELITES, COMMANDERS, CORE], 'grey-knights': [ELITES, COMMANDERS, CORE], 'thousand-sons': [ELITES, COMMANDERS, CORE], tyranids: [ELITES, COMMANDERS, CORE], harlequins: [COMMANDERS, CORE], 'adeptus-custodes': [ELITES],
  'elucidian-starstriders': ['Rogue Trader Rules', 'Rogue Trader Cards'], 'gellerpox-infected': ['Rogue Trader Rules', 'Rogue Trader Cards'], 'sisters-of-silence': ['Kill Team - Sisters of Silence'],
  unaligned: ['Kill Team - A Mysterious Menace (Zoat Rules)', ANNUAL, 'Kill Team - Dreaded Ambull Rules'],
};
export const books18 = () => [...new Set(Object.values(BOOKS18).flat())];
/** A faction whose datasheets serve another too: Pariah Nexus prints most models of the Deathwatch for Adeptus Astartes alone */
const ALSO18 = { deathwatch: ['ADEPTUS ASTARTES'] };
/** Named Commanders whose rules were sold on a card: no book prints them, and a picture is not read */
const CARD_ONLY = ['Torrvald Orksbane', 'Gaius Acastian', 'Feodor Lasko', 'Magos Dalathrust', 'Balphamus Vaulk', 'Vysa Kharavyxis', 'Crasker Matterzhek', 'Ghyrson Starn', 'Ankra the Colossus', 'Gitzog Wurldkilla', "Shas'nel Vior'la Atsumo Twinflame", 'Nemesis 9 Tyrantis'];
/** Models of ours that have no row of their own in any book: the site made them from the Terminators and the Company Veteran (seen by the editor, 31 December 2026) */
const NO_ROW = ['Space Wolf Terminator', 'Space Wolf Terminator Gunner', 'Space Wolf Terminator Sergeant', 'Space Wolf Company Veteran'];
/** Names of ours that say which of two like-named rows is meant: [title of the datasheet, name of the row] */
const LABELLED = { 'Boss Nob (Boyz)': ['Ork Boy', 'Boss Nob'], 'Boss Nob (Nobs)': ['Nob', 'Boss Nob'] };

// ---- The updates of August 2019: they outrank the books ----

const CORE_UPDATE = 'kill_team_errata_en', ELITES_UPDATE = 'kill_team_elites_errata_en', COMMANDERS_UPDATE = 'kill_team_commanders_errata_en';
/** Every change of a number in the stat lines and weapon lines, seen on the page. `at`: the words that stand over it, for the cut. Other changes are wording, specialists and wargear */
export const UPDATES18 = [
  { book: CORE, weapon: 'Flail of corruption', to: { D: '1' }, file: CORE_UPDATE, page: 2, at: 'Flail of corruption' },
  { book: CORE, weapon: 'Neuro disruptor', to: { S: '4' }, file: CORE_UPDATE, page: 3, at: 'Neuro disruptor' },
  { book: CORE, weapon: 'Mining laser', to: { D: 'D6' }, file: CORE_UPDATE, page: 3, at: 'mining laser' },
  { book: CORE, sheet: 'Drone', to: { Sv: '4+' }, file: CORE_UPDATE, page: 3, at: 'Drone, Characteristics' },
  ...[['Wrack', '2', '7', '-'], ['Wrack Gunner', '2', '7', '2'], ['Acothyst', '3', '8', '1']].map(([row, A, Ld, Max]) => ({ book: ELITES, sheet: 'Wrack', row, to: { M: '7"', WS: '3+', BS: '3+', S: '3', T: '4', W: '1', A, Ld, Sv: '6+', Max }, file: ELITES_UPDATE, page: 1, at: 'Wrack', high: 560 })),
  { book: ELITES, weapon: 'Plague spewer', list: 'Blightlord Terminator', add: { range: '9"', type: 'Heavy D6', S: '5', AP: '-1', D: '1' }, file: ELITES_UPDATE, page: 1, at: 'Ranged Weapons profiles table', high: 480 },
  { book: COMMANDERS, sheet: 'Exalted Champion', weapon: 'Power fist', to: { AP: '-3' }, file: COMMANDERS_UPDATE, page: 1, at: 'Exalted Champion' },
];

/**
 * Keywords that one page gives to datasheets another book prints, each seen on its page. The whole datasheet has them. Without these rows
 * a right card would stand on the list as a fault, and a card that lacks the keyword would agree
 */
export const GIVEN18 = [
  ...[[CORE, 'Kabalite Warrior', 'KABAL'], [COMMANDERS, 'Archon', 'KABAL'], [CORE, 'Wych', 'WYCH CULT'], [COMMANDERS, 'Succubus', 'WYCH CULT'], [COMMANDERS, 'Haemonculus', 'HAEMONCULUS COVEN']].map(([book, sheet, keyword]) => ({ book, sheet, keyword, file: ELITES, page: 24, at: 'Existing Datasheets', high: 420 })),
];

// ---- Names and values in one form ----

const forms = new Map();
/** One form, kept: the same few thousand names are compared again and again */
const even = (t) => { const k = String(t ?? ''); let v = forms.get(k); if (v === undefined) { v = evened(k); if (forms.size > 50_000) forms.clear(); forms.set(k, v); } return v; };
const evened = (t) => t.replace(/[’‘`´]/g, "'").replace(/[“”″]/g, '"').replace(/[‐‑‒–—―−]/g, '-').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const lettered = new Map(), stemmed = new Map();
const kept = (map, t, f) => { const k = String(t ?? ''); let v = map.get(k); if (v === undefined) { v = f(even(k)); if (map.size > 50_000) map.clear(); map.set(k, v); } return v; };
const letters = (t) => kept(lettered, t, (e) => e.replace(/&/g, ' and ').replace(/[^a-z0-9]/g, ''));
/** Letters alone, each word in the singular: what is equal here differs by a hyphen, an accent, an "and" or a plural only */
const stem = (t) => kept(stemmed, t, (e) => e.replace(/&/g, ' and ').split(/[^a-z0-9]+/).map((w) => w.replace(/(?<=[a-z]{2})s$/, '')).join(''));
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
const nearly = (a, b) => a.length > 3 && b.length > 3 && Math.abs(a.length - b.length) <= Math.max(1, Math.min(a.length, b.length) / 5) && apart(a, b) <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 5));
/** The same name; a name with other signs ("Special-issue", "Dozr" for "Dôzr", a plural); a near one */
const TIERS = [['', (a, b) => even(a) === even(b) && letters(a) === letters(b)], ['spelling', (a, b) => letters(a) === letters(b) || stem(a) === stem(b)], ['near name', (a, b) => nearly(letters(a), letters(b))]];
/** Each word without the s of a plural. A short word keeps it: "gas" is no plural */
const singular = (t) => even(t).split(' ').map((w) => w.replace(/(?<=[a-z]{3})s$/, '')).join(' ');
const plural = (a, b) => singular(a) === singular(b);
const SURE = 0.8;
/** Values in one form: the inch sign can be lost on a picture, "User" and "user" are one, a damage of 1 is not "I" */
const value = (t) => plain(String(t ?? '')).replace(/[°']+$/, '"').toLowerCase();
const inches = (t) => value(t).replace(/"+$/, '');

// ---- The invulnerable save, which stands in a sentence ----

/**
 * What the sentences of a datasheet say of this model's invulnerable save: { save } where it always holds, { condition } where it hangs
 * on something (a shield, a phase, a model near by, until it fails), {} where none is given. "A Dark Apostle has ..." counts for him alone
 */
export function saveOf(abilities, name, others = []) {
  const all = even(abilities).split(/(?<=[.:]) /);
  const hangs = /\b(armed with|equipped with|with an? [a-z -]*shield)\b/;
  const isFor = (subject, who) => { const s = stem(subject.replace(/^(an?|the|pairs? of|models?) /, '')); return s.length > 2 && (s === stem(who) || stem(who).endsWith(s) || s === stem(who.replace(/^pair of /i, ''))); };
  let save, condition;
  for (const [i, s] of all.entries()) {
    const m = /\b(?:has|have) an? (\d)\+ invulnerable save|\b(?:has|have) an invulnerable save of (\d)\+/.exec(s);
    if (!m) continue;
    const n = m[1] ?? m[2];
    const before = s.slice(0, m.index).trim().replace(/^in addition, /, '').replace(/ (instead|also)$/, '');
    const named = [name, ...others].find((w) => isFor(before, w));
    if (named && named !== name) continue;
    // "... for a model armed with a shield. In addition, it has a 4+": "it" is the model with the shield
    const always = named || /^(this model|models with this ability)$/.test(before) || (before === 'it' && !hangs.test(all[i - 1] ?? ''));
    const after = s.slice(m.index + m[0].length);
    if (always && !/\b(phase|while|whilst|until|against|if|when)\b/.test(after.replace(/when determining how far/, '')) && !/first time this invulnerable save is failed/.test(all[i + 1] ?? '')) { if (!save || named || n < save) save = n; } else condition ??= n;
  }
  return { save, condition };
}

/** Rules of a faction that datasheets refer to. Their pages were looked through: none speaks of an invulnerable save (Core Manual PDF 101, 108, 143 and 90; Pariah Nexus 62) */
const NO_SAVE = ['canticles of the omnissiah', 'power from pain', 'combat drugs', 'voice of command', 'special issue ammunition'];
/**
 * Abilities a datasheet only names ("Crux Terminatus (pg 48)", "Bionics (see opposite)"), with their text where a datasheet of the same
 * books prints it. What is found nowhere stays in `open`: then nobody can say that the model has no save
 */
export function referred(abilities, sheets) {
  let more = '';
  const open = [];
  for (const m of String(abilities).matchAll(/((?:^|(?<=[.)] )|(?<=, ))[^.():]{3,200}?)\s*\((?:see|pg|page)\b[^)]*\)/gi)) for (const name of m[1].split(',').map((n) => n.trim()).filter((n) => /^[A-Z]/.test(n) && n.split(/\s+/).length < 6)) {
    const text = sheets.flatMap((s) => { const i = even(s.abilities).indexOf(`${even(name)}: `); return i < 0 ? [] : [even(s.abilities).slice(i + even(name).length + 2).split(/(?<=\.) (?=[^.:]{3,60}: )/)[0]]; })[0];
    if (text) more += ` ${name}: ${text}`; else if (!NO_SAVE.includes(even(name))) open.push(name);
  }
  return { more, open };
}

// ---- The comparison ----

const shownStat = (op, key) => {
  if (key === 'Max') return op.max === undefined ? '-' : String(op.max);
  const v = op.stats[key];
  if (v === undefined || v === null || (v === 0 && /^(WS|BS|Sv)$/.test(key))) return '-'; // the app shows a 0 there as a dash
  return key === 'M' ? `${v}"` : /^(WS|BS|Sv)$/.test(key) ? `${v}+` : asPrinted(v, op.statText?.[key]);
};
/** An operative has his name, nine values, Max, his invulnerable save and his keyword line; a weapon line has its name and five values */
const PER_MODEL = 13, PER_LINE = 6; // and one for the name of each weapon, which stands on the card
const valuesOf18 = (op) => PER_MODEL + (op.weapons ?? []).reduce((n, w) => n + 1 + PER_LINE * w.profiles.length, 0);

/** Every name under which a row of a datasheet can be meant: "Shas'la" on the sheet "Fire Warrior" is the Fire Warrior Shas'la */
const namesOf = (sheet, row) => [row.name, ...(sheet.title ? [`${sheet.title} ${row.name}`, withoutTwice(sheet.title, row.name)] : []), ...(sheet.rows.length === 1 && sheet.title ? [sheet.title] : [])];
/** "Skitarii Ranger" and its row "Ranger Alpha" together: the words both have stand once */
function withoutTwice(title, name) { const have = even(title).split(' '); return [...title.split(/\s+/), ...name.split(/\s+/).filter((w) => !have.includes(even(w)))].join(' '); }
/** The cards of the Rogue Trader box print no faction */
const NO_FACTION = { 'Rogue Trader Cards': ['elucidian-starstriders', 'gellerpox-infected'] };
const serves = (sheet, team) => { if (!sheet.faction) return Boolean(NO_FACTION[sheet.from]?.includes(team.id)); const f = letters(sheet.faction); return [team.name, ...(ALSO18[team.id] ?? [])].some((n) => f.includes(letters(n))); };
const boxOf = (sheet, row) => [sheet.left - 0.5 * sheet.k, row.y - 0.9 * sheet.k, sheet.right + 0.5 * sheet.k, row.y + 0.9 * sheet.k].map(Math.round);
const headOf = (sheet) => [sheet.left - 0.5 * sheet.k, sheet.y - 4.6 * sheet.k, sheet.right + 0.5 * sheet.k, sheet.y + 0.7 * sheet.k].map((v) => Math.max(0, Math.round(v)));
const rowBox = (t, row) => [t.left - 0.5 * t.k, row.y - 1.1 * t.k, t.right + 9 * t.k, row.y + 1.1 * t.k].map(Math.round);
const tableHead = (t) => [t.left - 0.5 * t.k, t.y - 0.8 * t.k, t.right + 9 * t.k, t.y + 0.8 * t.k].map(Math.round);

/** The datasheet and row of a model: in the newest book of its faction that prints it, a pair of his own faction before one that serves it too */
function findModel(op, team, library) {
  const wanted = LABELLED[op.name];
  const books = (BOOKS18[team.id] ?? []).map((name) => library.book(name));
  const problem = books.find((b) => b.problem)?.problem;
  for (const book of books) {
    const own = book.sheets.filter((s) => serves(s, team)).sort((a, b) => (letters(b.faction).includes(letters(team.name)) ? 1 : 0) - (letters(a.faction).includes(letters(team.name)) ? 1 : 0));
    // The sheet of Severina Raine has a row "Commissar": it is hers, not the Commissar's
    const anothers = (sheet) => letters(sheet.title) !== letters(op.name) && team.operatives.some((o) => o !== op && letters(o.name) === letters(sheet.title)) && sheet.rows.length === 1;
    for (const [mark, same] of wanted ? [['label', () => false]] : TIERS) for (const sheet of own.filter((s) => !anothers(s))) {
      const hits = sheet.rows.filter((row) => namesOf(sheet, row).some((n) => same(n, op.name)));
      if (hits.length) return { book, sheet, row: hits[0], twice: hits.length > 1, mark };
    }
    if (wanted) for (const sheet of own) if (letters(sheet.title) === letters(wanted[0])) { const row = sheet.rows.find((r) => letters(r.name) === letters(wanted[1])); if (row) return { book, sheet, row, mark: '' }; }
  }
  return { problem };
}

/** A name and its label: "Plasma gun - standard", "Lance (shooting)". Without one the label is empty */
const withoutLabel = (t) => { const m = /^(.*?)\s+-\s+(.+)$/.exec(even(t)) ?? /^(.*?)\s*\(([^()]+)\)$/.exec(even(t)); return m ? [m[1], m[2].replace(/^\d\.\s*/, '')] : [even(t), '']; };
/** The name of a weapon line of ours: the weapon, and what follows its name in the profile ("Plasma gun - standard" is "standard" of the plasma gun) */
function partsOfName(weapon, profile) {
  const [base, label] = withoutLabel(profile.name ?? weapon.name);
  return { weapon: even(weapon.name), base, label, whole: even(profile.name ?? weapon.name) };
}
/** Words for one thing in a label: ours says "shooting" and "long", the book "ranged" and "long range" */
const sameLabel = (a, b) => { const one = (t) => letters(t).replace(/^(shooting|ranged?)$/, 'ranged').replace(/(.)range$/, '$1'); return one(a) === one(b); };
/** Does this line of a book bear that name? A sub-line ("- Standard") bears it together with the name above it */
function bears(row, n, same) {
  const printed = even(row.name), over = even(row.parent ?? '');
  // The book can print a sub-line with its full name: "- Frag grenade" of the grenade launcher, "- Plasma gun (supercharge)" of the combi-plasma
  const flat = (t) => t.replace(/[()]/g, ' ').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim();
  if (row.sub && n.label && same(over, n.weapon) && (same(flat(printed), `${n.base} ${n.label}`) || same(printed, `${n.label} ${n.base}`) || same(printed, `${n.label} grenade`) || same(printed, `${n.label} missile`))) return true;
  // Our "Plasma gun - standard" inside a combi-plasma, where the book prints the plasma gun in one line
  if (row.sub && n.label === 'standard' && same(over, n.weapon) && same(printed, n.base)) return true;
  if (row.sub) return n.label ? ((!n.own && same(over, n.base)) || same(over, n.weapon)) && same(printed, n.label) : same(over, n.weapon) && same(printed, n.base);
  if (n.own) return false; // the book prints this weapon with lines of its own: the single boltgun is not its boltgun
  if (same(printed, n.whole)) return true;
  return Boolean(n.label) && same(printed.replace(/[()]/g, ' ').replace(/\s+/g, ' '), `${n.base} ${n.label}`);
}

/** The same weapon with a label in other words */
function bearsLabel(row, n) {
  if (!n.label) return false;
  const exact = TIERS[1][1];
  if (row.sub) return ((!n.own && exact(row.parent ?? '', n.base)) || exact(row.parent ?? '', n.weapon)) && sameLabel(row.name, n.label);
  if (n.own) return false;
  const m = /^(.*?)\s*\(([^()]+)\)$/.exec(even(row.name));
  return Boolean(m) && exact(m[1], n.base) && sameLabel(m[2], n.label);
}

/**
 * Names of ours that the book which counts prints otherwise in its weapon list, each seen on the page. The line is found by it, its
 * name stays a difference (`other name`) until the editor has settled it
 */
const NAMED18 = [
  // Pariah Nexus PDF 88 prints the line "Grav-cannon"; its points lists (91, 93) say "Grav-cannon and grav-amp", as Elites does (43)
  { book: PARIAH, ours: 'Grav-cannon and grav-amp', theirs: 'Grav-cannon' },
];
const otherName = (row, n, pdf) => !row.sub && NAMED18.some((o) => pdf === `${o.book}.pdf` && letters(o.ours) === letters(n.whole) && letters(o.theirs) === letters(row.name));
/** Does one name begin the other, word for word? "Grav-cannon" and "Grav-cannon and grav-amp" */
const begins = (a, b) => { const [x, y] = [even(a), even(b)].sort((p, q) => p.length - q.length); return x.length > 3 && x !== y && y.startsWith(`${x} `); };

/**
 * The name on the card of a weapon beside what the book calls its lines. Ours can be a name for several ("Frag and krak grenades", "Pair
 * of lightning claws", "Autopistol and chainsword"): it agrees when each part is a line and each line a part. A plural is no difference
 */
function cardName(name, rows) {
  const one = singular;
  const bare = (t) => one(t).replace(/^(pair of|two|three) /, '');
  const ownOf = (r) => (r.sub ? [r.parent ?? ''] : [r.name, /^(.*?)\s*\([^()]+\)$/.exec(r.name)?.[1] ?? r.name]);
  const printed = [...new Set(rows.map((r) => ownOf(r)[0]))];
  const book = printed.join(' + ');
  if (rows.every((r) => ownOf(r).some((n) => bare(n) === bare(name) || one(n) === one(name)))) return { book, verdict: 'agrees' };
  const split = bare(name).split(/\s*(?:,|&|\band\b|\bw\/)\s*/);
  const last = split.at(-1)?.split(' ').at(-1);
  const parts = split.map((p) => (!p.includes(' ') && /^(grenade|bomb)$/.test(last) && p !== last ? `${p} ${last}` : p));
  const own = (r) => [...ownOf(r), r.name].map(one);
  const covered = rows.every((r) => own(r).some((n) => parts.includes(n)));
  if (covered) return parts.every((p) => rows.some((r) => own(r).includes(p))) ? { book, verdict: 'agrees' } : { book, verdict: 'not compared', reason: 'a part of this name has no line of its own' };
  if (rows.every((r) => own(r).some((n) => parts.some((p) => n === p || n.endsWith(` ${p}`))))) return { book, verdict: 'not compared', reason: 'a short name of ours for these lines' };
  const mark = printed.length === 1 ? TIERS.find(([, same]) => same(printed[0], name))?.[0] : undefined;
  return { book, verdict: 'differs', marks: [mark] };
}

/** The values of a team, as lines for check.mjs. `library.book(name)` gives a book with its datasheets */
export function compareTeam18(team, library) {
  const lines = [], names18 = new Set(), usedRows = new Set(), usedWeapons = new Set(), groups = new Set(), inSheets = new Set(), fromSheets = new Set();
  const at = `teams/${team.id}`;
  for (const op of team.operatives) {
    const here = `${at}/operatives/${op.id}`;
    const say = (line) => lines.push({ edition: 'kt18', team: team.id, operative: op.name, values: 1, sure: null, ...line, marks: [...new Set(line.marks ?? [])].filter(Boolean) });
    const found = findModel(op, team, library);
    if (!found.row) { say({ what: 'whole model', at: here, verdict: 'not compared', reason: found.problem ?? (CARD_ONLY.includes(op.name) ? 'only a picture of the card, no book prints this model' : NO_ROW.includes(op.name) ? 'no book has a row of its own for this model' : 'no datasheet found in the books of this faction'), values: valuesOf18(op) }); continue; }
    const { book, sheet, row } = found;
    usedRows.add(row);
    const head = headOf(sheet);
    const put = (what, path, site, printed, { form, sure = null, marks = [], verdict, reason, box = boxOf(sheet, row), ...rest } = {}) => {
      const change = row.changed?.[what];
      const line = { what, at: `${here}/${path}`, site, book: printed, file: book.pdf, page: sheet.page, head, box, sure, marks, ...(change ? { parts: [{ file: book.pdf, page: sheet.page, box: head }, change.part], marks: [...marks, 'update August 2019'], file: change.part.file, page: change.part.page } : {}), ...rest };
      if (verdict) say({ ...line, verdict, reason });
      else if (found.twice) say({ ...line, verdict: 'not compared', reason: 'two rows of this table have the same name: it was cut' });
      else if (!printed || (form && !form.test(printed))) say({ ...line, verdict: 'not compared', reason: printed ? `not read: "${printed}"` : 'not read' });
      else if (sure !== null && sure < SURE) say({ ...line, verdict: 'not compared', reason: `read with a sureness of ${sure.toFixed(2)} only: "${printed}"` });
      else say({ ...line, verdict: (what === 'M' ? inches(site) === inches(printed) : value(site) === value(printed)) ? 'agrees' : 'differs' });
    };
    put('name', 'name', op.name, [row.name, sheet.title].filter((n, i) => !i || (n && even(n) !== even(row.name))).join(', on the sheet '), { verdict: found.mark || names18.has(letters(op.name)) ? 'differs' : 'agrees', marks: [found.mark, names18.has(letters(op.name)) ? 'twice on the site' : ''] });
    names18.add(letters(op.name));
    for (const key of STATS18) {
      if (key === 'Max' && !sheet.columns.includes('Max')) put('Max', 'max', shownStat(op, key), '', { verdict: 'not compared', reason: 'the page prints no Max' });
      else put(key, key === 'Max' ? 'max' : `stats/${key}`, shownStat(op, key), row[key], { form: FORMS18[key], sure: row.changed?.[key] ? null : row.sure[key] });
    }
    // The save
    const others = (BOOKS18[team.id] ?? []).flatMap((name) => library.book(name).sheets).filter((s) => s !== sheet && serves(s, team));
    const { more, open } = referred(sheet.abilities, others);
    const said = saveOf(sheet.abilities + more, row.name, sheet.rows.filter((r) => r !== row).map((r) => r.name));
    const inv = op.stats.inv === undefined ? '-' : `${op.stats.inv}+`;
    const sheetBox = [sheet.left - 0.5 * sheet.k, row.y, sheet.right + 30 * sheet.k, row.y + 26 * sheet.k].map(Math.round);
    if (!sheet.abilities) put('invulnerable save', 'stats/inv', inv, '', { verdict: 'not compared', reason: 'the abilities were not read', box: sheetBox });
    else if (!said.save && !said.condition && open.length) put('invulnerable save', 'stats/inv', inv, '', { verdict: 'not compared', reason: `the page refers to another for ${open.join(', ')}, which was not found`, box: sheetBox });
    else if (said.condition && inv !== `${said.save}+` && (!said.save || inv === `${said.condition}+`)) put('invulnerable save', 'stats/inv', inv, `${said.condition}+ with a condition`, { verdict: 'not compared', reason: `condition: the page gives ${said.condition}+ under a condition${said.save ? `, and ${said.save}+ always` : ''}`, box: sheetBox });
    else put('invulnerable save', 'stats/inv', inv, said.save ? `${said.save}+` : '-', { box: sheetBox });
    // Keywords: the whole line is one value; named is what stands on one side only. The faction keyword stands on a line of its own
    const lines18 = sheet.keywords.map((k) => k.y).filter(Boolean);
    // From the faction keyword down to the last keyword line, wherever the datasheet ends
    const wordsBox = lines18.length ? [sheet.left - 0.5 * sheet.k, Math.min(...lines18) - 3.5 * sheet.k, sheet.right + 30 * sheet.k, Math.max(...lines18) + 3.5 * sheet.k].map(Math.round) : sheetBox;
    const own = (sheet.keywords.find((k) => k.who && (letters(k.who).includes(letters(row.name)) || letters(row.name).includes(letters(k.who)))) ?? sheet.keywords.find((k) => !k.who) ?? { list: [] }).list
      // "PSYKER (Aspiring Sorcerer only)" holds for him alone; of "PLATOON COMMANDER/COMPANY COMMANDER" each model has his own
      .flatMap((k) => { const m = /^(.*?)\s*\((.+?) only\)$/i.exec(k); return m ? (letters(row.name) === letters(m[2]) || letters(op.name) === letters(m[2]) ? [m[1]] : []) : [k]; })
      .map((k) => (k.includes('/') ? k.split('/').find((part) => (op.keywords ?? []).some((o) => letters(o) === letters(part))) ?? k : k));
    // Of a keyword that another page gives, that page is shown too; where just this one is missing on our card, it is the page to look at
    const gives = (sheet.given ?? []).filter((g) => !own.some((k) => letters(k) === letters(g.keyword)));
    const printed = [...own, ...gives.map((g) => g.keyword)];
    const [x, y] = [(op.keywords ?? []).filter((k) => !printed.some((p) => letters(p) === letters(k)) && !sheet.faction.split(',').some((f) => letters(f) === letters(k))), printed.filter((p) => !(op.keywords ?? []).some((k) => letters(p) === letters(k)))];
    const alone = gives.find((g) => y.length && y.every((k) => letters(k) === letters(g.keyword)));
    const from = gives.length ? { marks: ['keyword given on another page'], parts: [{ file: book.pdf, page: sheet.page, box: head }, { file: book.pdf, page: sheet.page, box: wordsBox }, ...gives.map((g) => g.part)], ...(alone ? { file: alone.part.file, page: alone.part.page } : {}) } : {};
    if (!own.length) put('keywords', 'keywords', (op.keywords ?? []).join(', '), '', { verdict: 'not compared', reason: 'the keywords were not read', box: wordsBox });
    else put('keywords', 'keywords', x.length || y.length ? x.join(', ') || '-' : op.keywords.join(', '), x.length || y.length ? y.join(', ') || '-' : printed.join(', '), { verdict: x.length || y.length ? 'differs' : 'agrees', box: wordsBox, ...from });
    // The weapons: a table of the model's own first, then the lists that hold for his datasheet
    const tables = [...sheet.own, ...sheet.lists];
    for (const t of tables) groups.add(t);
    for (const t of sheet.own) inSheets.add(t);
    // Elites and the Annual print only what is new and leave the rest to the older books: for each line the newest book that prints it counts
    const further = (BOOKS18[team.id] ?? []).slice((BOOKS18[team.id] ?? []).indexOf(book.name)).flatMap((name) => library.book(name).sheets.filter((s) => serves(s, team)).flatMap((s) => s.lists)).filter((t, i, all) => !tables.includes(t) && all.indexOf(t) === i);
    const taken = new Set();
    const owned = (row) => team.operatives.some((o) => (o.weapons ?? []).some((w) => w.profiles.some((p) => bears(row, partsOfName(w, p), TIERS[1][1]))));
    // The name of a weapon and that of its only line, or of the line over its profiles, are most often one: then they are one line on the list, for two values
    const plainName = (weapon, p) => p === weapon.profiles.find((q) => (q.name ?? weapon.name) === weapon.name && (weapon.profiles.length === 1 || (q.type === '-' && !q.range)));
    const headed = (some, weapon) => some.some((t) => t.headed.some((h) => TIERS[1][1](h, weapon.name)));
    for (const weapon of op.weapons ?? []) { const hits = new Map(); for (const [i, p] of weapon.profiles.entries()) {
      const n = { ...partsOfName(weapon, p), own: headed(tables, weapon) || (!tables.some((t) => t.rows.some((r) => !r.sub && letters(r.name).startsWith(letters(weapon.name)))) && headed(further, weapon)) };
      const path = `${here}/weapons/${weapon.id}/profiles/${i}`;
      // A line of ours without values: the book prints the name of the weapon over its sub-lines
      if (p.type === '-' && !p.range) { const t = [...tables, ...further].find((q) => q.headed.some((h) => TIERS[1][1](h, weapon.name))); say({ what: `${p.name}: the line over its profiles`, at: path, site: p.name, book: t ? t.headed.find((h) => TIERS[1][1](h, weapon.name)) : '', verdict: t ? 'agrees' : 'not compared', reason: t ? undefined : 'no such weapon line in the book', values: PER_LINE + (plainName(weapon, p) ? 1 : 0), file: book.pdf, page: t?.page ?? sheet.page }); continue; }
      let hit;
      // The boltgun of a combi-flamer comes before the boltgun
      const [whole, ...less] = TIERS;
      const labelled = ['label', undefined];
      for (const some of [tables, further]) { for (const [mark, same] of [whole, ['', plural], labelled, ['other name'], ...less]) { for (const t of some) { const all = t.rows.filter((q) => (mark === 'other name' ? otherName(q, n, t.pdf ?? book.pdf) : same ? bears(q, n, same) : bearsLabel(q, n))); const r = all.some((q) => q.sub) ? all.filter((q) => q.sub) : all; if (r.length) { hit = { t, r: r.find((q) => !taken.has(q)) ?? r[0], mark, twice: r.length > 1 }; break; } } if (hit) break; } if (hit) break; }
      // An older book gives a line only when no newer one may have it under a shorter or longer name
      const newer = hit && !tables.includes(hit.t) ? [...tables, ...further.slice(0, further.indexOf(hit.t))].filter((t) => t.pdf !== hit.t.pdf) : [];
      const near = newer.flatMap((t) => t.rows.filter((q) => !q.sub && begins(q.name, n.base) && !owned(q)).map((q) => ({ t, q })))[0];
      const counted = plainName(weapon, p) ? 1 : 0;
      if (near) { say({ what: n.whole === n.weapon ? p.name : `${weapon.name}, ${p.name}`, at: path, site: p.name, book: near.q.name, verdict: 'not compared', reason: `the newer book has "${near.q.name}", which may be this line`, values: PER_LINE + counted, file: near.t.pdf, page: near.t.page, parts: [{ file: book.pdf, page: sheet.page, box: head }, { file: near.t.pdf, page: near.t.page, box: tableHead(near.t) }, { file: near.t.pdf, page: near.t.page, box: rowBox(near.t, near.q) }] }); continue; }
      if (!hit) { say({ what: n.whole === n.weapon ? p.name : `${weapon.name}, ${p.name}`, at: path, site: '', book: '', verdict: 'not compared', reason: 'no such weapon line in the book that counts', values: PER_LINE + counted, file: book.pdf, page: sheet.page }); continue; }
      taken.add(hit.r); usedWeapons.add(hit.r); hits.set(hit.r, hit.t);
      if (inSheets.has(hit.t)) fromSheets.add(p);
      const title = n.whole === n.weapon ? p.name : `${weapon.name}, ${p.name}`;
      const name = hit.r.sub ? `${hit.r.parent} - ${hit.r.name}` : hit.r.name;
      const from = hit.t.pdf ?? book.pdf;
      const box = { file: from, page: hit.t.page, box: rowBox(hit.t, hit.r), parts: [{ file: book.pdf, page: sheet.page, box: head }, { file: from, page: hit.t.page, box: tableHead(hit.t) }, { file: from, page: hit.t.page, box: rowBox(hit.t, hit.r) }] };
      const line = (key, site, book18, form) => {
        const change = hit.r.changed?.[key];
        const more = { ...box, marks: from === book.pdf ? [] : ['line of an older book'], ...(change ? { parts: [box.parts[0], box.parts[2], change.part], marks: ['update August 2019'], file: change.part.file, page: change.part.page } : {}) };
        const sure = change ? null : hit.r.sure[key];
        const base = { what: `${title}: ${key}`, at: `${path}/${key}`, site, book: book18, sure, ...more };
        if (hit.twice && hit.r.sub === undefined) say({ ...base, verdict: 'not compared', reason: 'two lines of this table have the same name' });
        else if (!book18 || !form.test(book18)) say({ ...base, verdict: 'not compared', reason: book18 ? `not read: "${book18}"` : 'not read' });
        else if (sure !== null && sure !== undefined && sure < SURE) say({ ...base, verdict: 'not compared', reason: `read with a sureness of ${sure.toFixed(2)} only: "${book18}"` });
        else say({ ...base, verdict: (key === 'range' ? inches(site) === inches(book18) : value(site) === value(book18)) ? 'agrees' : 'differs' });
      };
      say({ what: `${title}: name`, at: `${path}/name`, site: p.name, book: name, ...box, values: 1 + counted, verdict: hit.mark ? 'differs' : 'agrees', marks: [hit.mark] });
      line('range', p.range === null || p.range === undefined ? 'Melee' : `${p.range}"`, hit.r.range, RANGE);
      line('type', p.type, hit.r.type, TYPE);
      line('S', String(p.S ?? ''), hit.r.S, OF_WEAPON.S);
      line('AP', asPrinted(p.AP, p.APText), hit.r.AP, OF_WEAPON.AP);
      line('D', String(p.D ?? ''), hit.r.D, OF_WEAPON.D);
    }
      if (!weapon.profiles.some((p) => plainName(weapon, p))) {
        const used = [...hits].filter(([r]) => r.name);
        const base = { what: `${weapon.name}: name on the card`, at: `${here}/weapons/${weapon.id}/name`, site: weapon.name, file: used[0]?.[1].pdf ?? book.pdf, page: used[0]?.[1].page ?? sheet.page, parts: [{ file: book.pdf, page: sheet.page, box: head }, ...used.slice(0, 3).map(([r, t]) => ({ file: t.pdf ?? book.pdf, page: t.page, box: rowBox(t, r) }))] };
        say(used.length ? { ...base, ...cardName(weapon.name, used.map(([r]) => r)) } : { ...base, book: '', verdict: 'not compared', reason: 'none of its lines was found' });
      }
      // Of a weapon with several lines the model has all or the site has forgotten one
      for (const [row, t] of hits) if (row.sub && row.parent) for (const r of t.rows.filter((q) => q.sub && q.parent === row.parent && !hits.has(q))) {
        hits.set(r, t); usedWeapons.add(r);
        const full = `${r.parent} - ${r.name}`;
        say({ what: `${weapon.name}: a line only on the page`, at: `${here}/weapons/${weapon.id}#page-only:${full}`, site: '', book: [full, ...WEAPON18.map((k) => r[k])].join(' | '), verdict: 'differs', marks: ['only on the page'], values: 0, file: t.pdf, page: t.page, head, parts: [{ file: book.pdf, page: sheet.page, box: head }, { file: t.pdf, page: t.page, box: tableHead(t) }, { file: t.pdf, page: t.page, box: rowBox(t, r) }] });
      }
    }
  }
  // What only the books have: a model in the book that counts for it, and a weapon line in the lists that were used
  const has = (row, sheet) => team.operatives.some((op) => namesOf(sheet, row).some((n) => TIERS[1][1](n, op.name)) || (LABELLED[op.name] && letters(LABELLED[op.name][0]) === letters(sheet.title) && letters(LABELLED[op.name][1]) === letters(row.name)));
  const only = (what, name, line) => lines.push({ edition: 'kt18', team: team.id, operative: '', what, at: `${at}#page-only:${name}`, site: '', book: name, verdict: 'differs', marks: ['only on the page'], values: 0, sure: null, ...line });
  const told = new Set();
  const sharing = (library.pack?.teams ?? []).filter((t) => t.id !== team.id && (ALSO18[t.id] ?? []).concat(ALSO18[team.id] ?? []).some((n) => letters(n) === letters(team.name) || letters(n) === letters(t.name))).flatMap((t) => t.operatives);
  for (const name of BOOKS18[team.id] ?? []) for (const sheet of library.book(name).sheets.filter((s) => letters(s.faction).includes(letters(team.name)))) for (const row of sheet.rows) {
    const full = [sheet.title, row.name].filter((n, i, a) => n && a.indexOf(n) === i).join(' / ');
    if (!row.name || usedRows.has(row) || told.has(letters(full)) || has(row, sheet)) continue;
    told.add(letters(full));
    only('model only on the page', full, { file: library.book(name).pdf, page: sheet.page, head: headOf(sheet), box: boxOf(sheet, row) });
  }
  for (const t of groups) for (const l of t.lost.filter((x) => x.y < (t.rows.at(-1)?.y ?? 0) && !team.operatives.some((op) => letters(op.name) === letters(x.name)))) /* (a model's name over its lines is a heading) */ only('a line of the list whose values were not read', l.name, { verdict: 'not compared', marks: [], reason: 'a name without values', file: t.pdf, page: t.page });
  for (const t of groups) for (const row of t.rows) {
    const full = row.sub ? `${row.parent} - ${row.name}` : row.name;
    if (!row.name || usedWeapons.has(row) || told.has(letters(full)) || [...groups].some((g) => g.rows.some((r) => usedWeapons.has(r) && stem(r.name) === stem(row.name) && letters(r.parent ?? '') === letters(row.parent ?? '')))) continue;
    // One list for two factions: what the other has is most often its own. That stands on the second list, for nobody compared it
    if (sharing.some((o) => (o.weapons ?? []).some((w) => w.profiles.some((p) => TIERS[1][1](row.sub ? row.parent : row.name, w.name) || bears(row, partsOfName(w, p), TIERS[1][1]))))) { told.add(letters(full)); only('a line of the shared list that only the other faction has', full, { verdict: 'not compared', marks: [], reason: 'the two factions share one list, and the site has this line in the other', file: t.pdf, page: t.page }); continue; }
    // A line of a shared list: a model of ours was held against the same one in a table of his own, or has it under a name that goes on ("Hyperphase glaive and tachyon arrow"). The values have to be the same
    const ours = row.sub || inSheets.has(t) ? [] : team.operatives.flatMap((o) => o.weapons ?? []).flatMap((w) => w.profiles.map((p) => ({ name: w.name, p }))).filter(({ p }) => value(p.type) === value(row.type) && inches(p.range ?? 'Melee') === inches(row.range) && ['S', 'AP', 'D'].every((k) => value(p[k]) === value(row[k])));
    const base = withoutLabel(row.name)[0];
    if (ours.some((w) => fromSheets.has(w.p) && TIERS[1][1](w.name, base))) continue;
    told.add(letters(full));
    const longer = ours.find((w) => begins(w.name, base));
    if (longer) { only('a line that may stand under a longer or shorter name of ours', full, { verdict: 'not compared', marks: [], reason: `only the beginning of the name fits "${longer.name}", which has the same values`, book: [full, ...WEAPON18.map((k) => row[k])].join(' | '), file: t.pdf, page: t.page }); continue; }
    only('weapon line only on the page', full, { book: [full, ...WEAPON18.map((k) => row[k])].join(' | '), file: t.pdf, page: t.page, head: tableHead(t), box: rowBox(t, row) });
  }
  return lines;
}

/** Writes the updates over what the books print, and the keywords that another page gives. `updatePages(file)` gives the pages of a file, for the place of the words */
export function update18(books, updatePages) {
  const missed = [];
  const place = (u) => { const piece = updatePages(u.file)?.find((p) => p.page === u.page)?.pieces.find((p) => even(p[4]).includes(even(u.at))); return { piece, part: { file: `${u.file}.pdf`, page: u.page, box: piece ? [piece[0] - 20, piece[1] - 20, piece[0] + 1150, piece[1] + (u.high ?? 200)].map(Math.round) : [0, 0, 2480, 900] } }; };
  for (const g of GIVEN18) {
    const book = books(g.book);
    if (!book || book.problem) continue;
    const { piece, part } = place(g);
    const sheets = book.sheets.filter((s) => letters(s.title) === letters(g.sheet));
    for (const s of sheets) (s.given ??= []).push({ keyword: g.keyword, part });
    if (!sheets.length || !piece) missed.push(`${g.file}, ${g.keyword} for ${g.sheet}: ${sheets.length ? 'its words were not found on the page' : 'nothing in the book to change'}`);
  }
  for (const u of UPDATES18) {
    const book = books(u.book);
    if (!book || book.problem) continue;
    const { piece, part } = place(u);
    const note = (row) => { for (const [k, v] of Object.entries(u.to)) { row[k] = v; (row.changed ??= {})[k] = { part }; } };
    let done = 0;
    if (u.add) { const s = book.sheets.find((x) => letters(x.title) === letters(u.list)); const t = s?.lists[0]; if (t) { const row = { name: u.weapon, y: t.y, sure: {}, ...u.add, changed: Object.fromEntries(Object.keys(u.add).map((k) => [k, { part }])) }; t.rows.push(row); done++; } }
    else if (u.weapon) for (const t of u.sheet ? book.sheets.filter((s) => letters(s.title) === letters(u.sheet)).flatMap((s) => s.own) : book.tables) for (const row of t.rows.filter((r) => letters(r.name) === letters(u.weapon))) { note(row); done++; }
    else for (const s of book.sheets.filter((x) => letters(x.title) === letters(u.sheet))) for (const row of s.rows) if (!u.row || letters(row.name) === letters(u.row)) { note(row); done++; }
    if (!done || !piece) missed.push(`${u.file}, ${u.weapon ?? u.row ?? u.sheet}: ${done ? 'its words were not found on the page' : 'nothing in the book to change'}`);
  }
  return missed;
}
