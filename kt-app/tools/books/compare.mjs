// Lays every datacard of the Kill Team 2021 data beside its printed page (books-text, WP-45) and names the places to look.
//   node compare.mjs --out <folder> [--data <kt21.js>] [--books <folder>] [--updates <folder>] [--team <factionid/killteamid>]
// "same" is said only about a value found at its place on the card, whose number and shape were both read and agree. A difference is
// a place to look, never a fault: the data follows the errata and the dataslate. README.md has the verdicts and what this cannot do.
// Importing this file starts nothing and reads nothing outside the repository (tests/kt21-compare-books.test.ts).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseKt21Data } from '../../src/data/ktdash21.ts';

const PDFTOTEXT = 'C:/Program Files/Calibre2/app/bin/pdftotext.exe';
const UPDATES = 'Kill Team 2021/Kill Team 2021 Errata and FAQs';

// ---- Which book has which team ----

const COMPLETE = 'Kill Team Complete Compendium (Updated 23-06-2022)'; // made by fans: a second reading, never a proof
const ANNUAL22 = ['Kill Team - Annual 2022 (Full OCR scan)', 'Kill Team Annual 2022'];
const ANNUAL23 = 'Kill Team - Annual 2023 - Season of the Gallowdark';
/** The book's name in data/kt21-sources.js: its folders under books-text/kt21. The first decides. */
const FOLDERS = {
  'Kill Team: Compendium': ['Kill Team - Compendium', COMPLETE],
  'Kill Team: Octarius': ['Kill Team - Octarius', 'Octarius'],
  'Kill Team: Chalnath': ['Expansion - Chalnath', COMPLETE],
  'Kill Team: Nachmund': ['Expansion- Nachmund', 'Kill Team - Nachmund (Full, HQ Scan)'],
  'Kill Team: Moroch': ['Kill Team - Moroch [Scanned & Bookmarked]', 'Moroch KT_220923_084238'],
  'White Dwarf 468': ANNUAL22,
  'White Dwarf 469': ANNUAL22,
  'White Dwarf 472': ANNUAL22,
  'White Dwarf 474': ANNUAL22,
  'Kill Team Annual 2022': ANNUAL22,
  'Kill Team: Into the Dark': ['Into The Dark_220917_231623', ANNUAL23],
  'Kill Team: Shadowvaults': ['Expansion- Shadowvaults', ANNUAL23],
  'Kill Team: Soulshackle': ['Kill Team - Soulshackle_230521_210050', ANNUAL23],
  'Kill Team: Gallowfall': ['Expansion- Gallowfall', ANNUAL23],
  'Kill Team: Ashes of Faith': ['Expansion - Ashes of Faith - Rulebook', ANNUAL23],
  'Kill Team: Salvation': ['Kill Team - Salvation [Nicer resolution, OCR, IDX]', 'Kill Team - Salvation  (3)'],
  'Kill Team: Nightmare': ['Kill Team - Nightmare [OCR, IDX]'],
  'Kill Team: Termination': ['Kill Team - Termination'],
};
/** Replaced teams. Under their operatives' names other books have the cards of the teams that replaced them. */
const OUTDATED = new Set(['IMP/FW', 'CHAOS/TS', 'AEL/TRP']);
const INTERCESSION = 'IMP/INTS';
const INTERCESSION_PDF = 'Intercession Squad Rules.pdf';
/** Printed rules of whole teams, not updates */
const NOT_UPDATES = new Set([INTERCESSION_PDF, 'Scout Squad Rules.pdf', 'Blades of Khaine Rules.pdf']);
const NEVER = new Set(['Kill Team Annual_2023_Season_of_the_Gallowdark_compressed']);
/** Fire teams of Inquisitorial Agents that are the cards of another team: that team, and its keyword, printed for INQUISITORIAL AGENT */
const BORROWED = {
  'ANC-AES': { team: 'IMP/AES', keyword: 'EXACTION SQUAD' },
  'ANC-INB': { team: 'IMP/INB', keyword: 'IMPERIAL NAVY BREACHER' },
  'ANC-KAS': { team: 'IMP/KAS', keyword: 'KASRKIN' },
  'ANC-VG': { team: 'IMP/VG', keyword: 'VETERAN GUARDSMAN' },
};
const AGENT = 'INQUISITORIAL AGENT';

// ---- Words ----

const flat = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
/** Letters and digits only, so case, spaces and punctuation are levelled */
export const norm = (s) => flat(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const words = (s) => flat(s).toLowerCase().replace(/['’`]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const singular = (w) => (w.length > 3 ? w.replace(/[sz]$/, '') : w);
const cut = (s) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > 40 ? `${t.slice(0, 39)}…` : t; };

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const spelledNear = (a, b) => distance(a, b) <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 5));

/** 'exact', 'near' or undefined: a name in the data and one on a page. A set of words, so another order is near. */
export function nameMatch(data, page, extra = 1) {
  const [a, b] = [norm(data), norm(page)];
  if (!a || !b) return undefined;
  if (a === b) return 'exact';
  if (a === b.replace(/agent$/, '')) return 'near';
  const [x, y] = [data, page].map((s) => new Set(words(s).filter((w) => w !== 'agent').map(singular)));
  const [small, large] = x.size <= y.size ? [x, y] : [y, x];
  if (small.size && large.size - small.size <= extra && [...small].every((w) => large.has(w))) return 'near';
  return spelledNear(a, b) ? 'near' : undefined;
}
/** A weapon with a long name may have one word of four that is another: "Chordclaw and transonic blades" */
function weaponMatch(data, page) {
  const match = nameMatch(data, page);
  if (match) return match;
  const [x, y] = [data, page].map((s) => new Set(words(s).map(singular)));
  return Math.max(x.size, y.size) > 3 && [...x].filter((w) => y.has(w)).length >= 0.75 * Math.max(x.size, y.size) ? 'near' : undefined;
}

// ---- A page as cards ----
// Every card of every book has the same measures at 300 dpi, so a value is found by its place from the middle of the label APL.

const DX = { M: -206, APL: 0, GA: 202, DF: -318, SV: -115, W: 92 };
const DY = { M: 101, APL: 101, GA: 101, DF: 302, SV: 302, W: 302 };
const LABEL_ABOVE = 101;
export const STATS = ['M', 'APL', 'GA', 'DF', 'SV', 'W'];
const midX = (s) => (s[0] + s[2]) / 2;
const midY = (s) => (s[1] + s[3]) / 2;
const upright = (s) => s[3] - s[1] > 150 && s[2] - s[0] < 150; // a title that runs up the edge

/** The words of a segment, each with its share of the segment's width */
function tokens(segments) {
  return segments.flatMap((s) => {
    const each = (s[2] - s[0]) / Math.max(s[4].length, 1);
    return [...s[4].matchAll(/\S+/g)].map((m) => ({
      text: m[0], x0: s[0] + m.index * each, x1: s[0] + (m.index + m[0].length) * each, y: midY(s), sure: s[5], segment: s,
    }));
  });
}
const mid = (t) => (t.x0 + t.x1) / 2;

/** Where the label APL stands, or would stand, for every card: the labels vote, because any of them can be misread or missing */
function anchors(segments) {
  const votes = [];
  const vote = (label, x, y) => votes.push({ label, x, y });
  for (const s of segments) {
    if (s[3] - s[1] < 40) continue; // the labels are high; APL in a sentence is not
    const t = s[4].replace(/\s/g, '');
    if (/^APL/.test(t) && t.length < 7) vote('APL', s[0] + 51, midY(s));
    for (const label of ['M', 'GA', 'DF', 'SV', 'W']) if (t === label) vote(label, midX(s) - DX[label], midY(s) - (DY[label] - LABEL_ABOVE));
    if (/^[2-6]\+$/.test(t)) vote('save', midX(s) - DX.SV, midY(s) - DY.SV);
  }
  const found = [];
  for (const v of votes) {
    const near = votes.filter((o) => Math.abs(o.x - v.x) < 30 && Math.abs(o.y - v.y) < 25);
    const labels = new Set(near.map((o) => o.label));
    if (labels.size < 2 || ![...labels].some((l) => l !== 'save')) continue;
    const apl = near.find((o) => o.label === 'APL');
    found.push({ size: labels.size + (apl ? 0.5 : 0), x: apl?.x ?? near.reduce((a, o) => a + o.x, 0) / near.length, y: apl?.y ?? near.reduce((a, o) => a + o.y, 0) / near.length });
  }
  const out = [];
  for (const a of found.sort((p, q) => q.size - p.size)) if (!out.some((o) => Math.abs(o.x - a.x) < 400 && Math.abs(o.y - a.y) < 400)) out.push(a);
  return out.sort((p, q) => p.y - q.y || p.x - q.x);
}

/** The token nearest the middle under its label: { text, sure } or undefined */
function statAt(all, at, name) {
  const x = at.x + DX[name], y = at.y + DY[name];
  const row = all.filter((t) => Math.abs(t.y - y) < 32);
  if (name === 'M') {
    // The digit stands left of the middle and the gauge right of it; the reader joins them or not
    const parts = row.filter((t) => t.x1 > x - 60 && t.x0 < x + 60 && Math.abs(mid(t) - x) < 60).sort((a, b) => a.x0 - b.x0);
    if (!parts.length) return undefined;
    const digits = parts.filter((t) => /^\d/.test(t.text));
    const digit = digits.sort((a, b) => Math.abs(mid(a) - x) - Math.abs(mid(b) - x)).find((t) => t.text.length > 1) ?? digits.sort((a, b) => a.x0 - b.x0)[0];
    if (!digit) return undefined;
    const round = digit.text.length === 1 && parts.find((t) => t !== digit && t.x0 >= digit.x0 && CIRCLE.test(t.text));
    return { text: digit.text + (round ? ` ${round.text}` : ''), sure: least([digit, round]) };
  }
  // The columns stand 203 apart. A mark beside a save can widen what was read to a box whose middle is off
  const near = row.map((t) => ({ t, off: Math.abs(mid(t) - x) })).filter((c) => c.off < (name === 'SV' && /[2-6]\+$/.test(c.t.text) ? 95 : 60) && /\d/.test(c.t.text))
    .sort((a, b) => (name === 'SV' ? /\+$/.test(b.t.text) - /\+$/.test(a.t.text) : 0) || a.off - b.off);
  if (!near.length) return undefined;
  const { t } = near[0];
  if (name === 'SV' && /^\d$/.test(t.text)) {
    const plus = row.find((o) => o.text === '+' && o.x0 >= t.x0 && o.x0 - t.x1 < 40);
    if (plus) return { text: `${t.text}+`, sure: least([t, plus]) };
  }
  return { text: t.text, sure: t.sure };
}
const CIRCLE = /^[0Oo○◯●⚪]$/;
/** The lowest sureness; null is a printed text layer, which is sure */
const least = (list) => list.reduce((a, t) => (t && t.sure !== null && t.sure !== undefined && (a === null || t.sure < a) ? t.sure : a), null);

/** The sentence beside a weapon with several profiles */
const SENTENCE = /\s*\bEach\s*t\S{1,3}\s*th[ie]s?\b.*/i;
const COLUMNS = { A: [-1045, -925], hit: [-925, -808], D: [-808, -690] };
const CELL = { A: /^\d{1,2}$/, hit: /^[2-6]\+$/, D: /^\d{1,2}\/\d{1,2}$/ };
const RULES_FROM = -690, RULES_TO = 420, CRITICAL_FROM = -110;

/** Attacks, hit and damage of one row. Joined cells are split only when they split in one way. */
export function splitCells(cells) {
  const out = {};
  const left = [];
  for (const c of cells) {
    const kind = Object.keys(COLUMNS).find((k) => c.off >= COLUMNS[k][0] && c.off < COLUMNS[k][1]);
    if (kind && !out[kind] && (CELL[kind].test(c.text) || /^[-–—*]$/.test(c.text))) out[kind] = { text: c.text, sure: c.sure };
    else if (/\d/.test(c.text)) left.push(c);
  }
  for (const c of left) {
    const ways = [];
    const open = (k) => !out[k];
    for (let i = 1; i < c.text.length; i++) {
      const [a, b] = [c.text.slice(0, i), c.text.slice(i)];
      for (const [k, l] of [['A', 'hit'], ['hit', 'D']]) if (open(k) && open(l) && CELL[k].test(a) && CELL[l].test(b)) ways.push({ [k]: a, [l]: b });
      if (open('A') && open('hit') && open('D') && CELL.A.test(a)) {
        for (let j = 1; j < b.length; j++) if (CELL.hit.test(b.slice(0, j)) && CELL.D.test(b.slice(j))) ways.push({ A: a, hit: b.slice(0, j), D: b.slice(j) });
      }
    }
    if (ways.length === 1) for (const [k, text] of Object.entries(ways[0])) out[k] = { text, sure: c.sure, joined: true };
    else for (const k of Object.keys(COLUMNS)) if (!out[k] && c.off >= COLUMNS[k][0] && c.off < COLUMNS[k][1]) out[k] = { text: c.text, sure: c.sure, unclear: true };
  }
  return out;
}

/** The weapon table: a row for each name, with its cells */
function weaponRows(segments, at) {
  const inside = segments.filter((s) => midY(s) > at.y + 435 && !upright(s) && s[0] < at.x + RULES_TO);
  const end = Math.min(...segments.filter((s) => midY(s) > at.y + 435 && s[0] < at.x - 1300 && /^A?BILIT/i.test(s[4].replace(/\s/g, ''))).map((s) => s[1]),
    ...segments.filter((s) => midY(s) > at.y + 435 && /^.?NI.UE\s*ACT/i.test(s[4])).map((s) => s[1]), Infinity);
  const table = inside.filter((s) => midY(s) < end);
  const all = tokens(table.map((s) => {
    const m = SENTENCE.exec(s[4]);
    if (!m) return s;
    const width = (s[2] - s[0]) * (m.index / s[4].length);
    return [s[0], s[1], s[0] + width, s[3], s[4].slice(0, m.index), s[5]];
  }).filter((s) => s[4].trim()));
  const rows = [];
  for (const t of all.filter((o) => mid(o) < at.x + COLUMNS.A[0]).sort((a, b) => a.x0 - b.x0)) {
    const row = rows.find((r) => Math.abs(r.y - t.y) < 20);
    if (row) row.names.push(t);
    else rows.push({ y: t.y, names: [t], cells: [], rules: [], critical: [] });
  }
  const rowAt = (y, most) => rows.filter((r) => Math.abs(r.y - y) <= most).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
  // Rules that need a second line have it below the weapon's name
  const above = (y) => rows.filter((r) => r.y < y && y - r.y < 80).sort((a, b) => b.y - a.y)[0];
  for (const t of all) {
    const off = mid(t) - at.x;
    if (off >= COLUMNS.A[0] && off < RULES_FROM) rowAt(t.y, 27)?.cells.push({ text: t.text, off, sure: t.sure });
  }
  for (const s of table) {
    const off = midX(s) - at.x;
    if (off < RULES_FROM || off > RULES_TO) continue;
    if (SENTENCE.test(s[4])) continue;
    (rowAt(midY(s), 27) ?? above(midY(s)))?.[off < CRITICAL_FROM ? 'rules' : 'critical'].push(s);
  }
  const text = (list) => list.sort((a, b) => (Math.abs(midY(a) - midY(b)) > 20 ? midY(a) - midY(b) : a[0] - b[0])).map((s) => s[4]).join(' ');
  const written = (r) => r.names.map((t) => t.text).join(' ').trim();
  const whole = [];
  for (const r of rows.sort((a, b) => a.y - b.y)) {
    const last = whole.at(-1);
    // A long name goes on in a second line
    if (last && r.y - last.y < 75 && !/^[-–—•·~]/.test(written(r)) && (/(&|\band)$/i.test(written(last)) || (/^[a-z]/.test(written(r)) && !r.cells.length))) {
      for (const k of ['names', 'cells', 'rules', 'critical']) last[k].push(...r[k]);
    } else whole.push(r);
  }
  return whole.map((r) => {
    const raw = written(r);
    return {
      profile: /^[-–—•·~]\s*\S/.test(raw),
      // The pictogram before a weapon's name (a blade or a target) is now and then read as a sign of its own
      name: raw.replace(/^[^A-Za-z0-9]+/, '').replace(/^[A-Za-z0-9]\s+(?=[A-Z])/, ''),
      sure: least(r.names),
      cells: splitCells(r.cells),
      rules: [text(r.rules), text(r.critical)],
      rulesSure: least([...r.rules, ...r.critical].map((s) => ({ sure: s[5] }))),
    };
  }).filter((r) => r.name);
}

/** The lines in capitals with commas below the table: where the keywords can be */
function keywordLines(segments, at) {
  const lines = [];
  for (const s of segments.filter((o) => midY(o) > at.y + 500 && !upright(o)).sort((a, b) => midY(a) - midY(b))) {
    const line = lines.find((l) => Math.abs(l.y - midY(s)) < 20);
    if (line) line.parts.push(s);
    else lines.push({ y: midY(s), parts: [s] });
  }
  const capital = (t) => { const l = t.replace(/[^A-Za-z]/g, ''); return l.length > 1 && l.replace(/[^A-Z]/g, '').length >= 0.85 * l.length; };
  const kept = lines.map((l) => {
    const parts = l.parts.filter((s) => capital(s[4])).sort((a, b) => a[0] - b[0]);
    return { y: l.y, text: parts.map((s) => s[4]).join(' '), sure: least(parts.map((s) => ({ sure: s[5] }))) };
  }).filter((l) => l.text);
  const out = [];
  for (const l of kept) {
    const last = out.at(-1);
    if (last && l.y - last.y < 75) { last.text += ` ${l.text}`; last.y = l.y; last.sure = least([last, l]); } else out.push({ ...l });
  }
  return out.filter((l) => /[,.]/.test(l.text));
}

/** Every card on a page, from the segments of p0001.json */
export function readCards(segments, { book = '', page = 0, missing = false } = {}) {
  const found = anchors(segments);
  return found.map((at) => {
    const below = found.filter((o) => o !== at && Math.abs(o.x - at.x) < 600 && o.y > at.y).map((o) => o.y - 60);
    const own = segments.filter((s) => midX(s) > at.x - 1760 && midX(s) < at.x + 520 && midY(s) > at.y - 80 && midY(s) < Math.min(...below, Infinity));
    const title = own.filter((s) => midY(s) < at.y + 230 && midX(s) < at.x - 480 && s[3] - s[1] > 58 && !upright(s) && /[A-Z]{2}/.test(s[4]) && !/[a-z]{3}/.test(s[4]))
      .sort((a, b) => (Math.abs(midY(a) - midY(b)) > 30 ? midY(a) - midY(b) : a[0] - b[0]));
    const all = tokens(own.filter((s) => midY(s) < at.y + 380));
    return {
      book, page, missing,
      name: title.map((s) => s[4]).join(' '),
      nameSure: least(title.map((s) => ({ sure: s[5] }))),
      stats: Object.fromEntries(STATS.map((k) => [k, statAt(all, at, k)])),
      rows: weaponRows(own, at),
      keywords: keywordLines(own, at),
    };
  }).filter((c) => c.name);
}

// ---- Rules of a weapon ----

/** Short name in the data (and now and then on a page): the long one. The README has the same table. */
export const SHORT = {
  Bal: 'Balanced', Fus: 'Fusillade', Hvy: 'Heavy', Ind: 'Indirect', Lim: 'Limited', Rng: 'Range', Sil: 'Silent', Tor: 'Torrent',
  'Combi-Boltgun': 'Combi', 'Combi-DWBG': 'Combi', 'Kombi-Shoota': 'Kombi',
};
const LONG = new Map(Object.entries(SHORT).map(([a, b]) => [norm(a), norm(b)]));
const PLAIN = ['Balanced', 'Barrage', 'Blast', 'Brutal', 'Ceaseless', 'Combi', 'Kombi', 'Fusillade', 'Heavy', 'Hot', 'Indirect', 'Limited', 'No Cover',
  'No Overwatch', 'Relentless', 'Rending', 'Silent', 'Stun', 'Torrent', 'Unwieldy', 'Rng', 'Hvy', 'Lim', 'Tor', 'Bal', 'Ind', 'Sil', 'Fus'].map(norm);
const SHAPED = new Set(['range', 'torrent', 'blast']);
const PAGE_SHAPES = [[/[○◯●⚪]/g, '[CIRCLE]'], [/[▲△]/g, '[TRI]'], [/[■□]/g, '[SQUARE]'], [/[⬟⬠]/g, '[PENT]']];

/** One rule as { name, num, shape, text } */
function rule(text) {
  const shapes = [...text.matchAll(/\[(\w+)\]/g)].map((m) => m[1]).join('+');
  let bare = norm(text.replace(/\[\w+\]/g, ''));
  let shape = shapes;
  const gauge = /^(rng|range|torrent|tor|blast)(\d)?([o0])?$/.exec(bare);
  if (gauge) {
    // A circle is read as 0 or O, joined to the word or to a digit
    let [, name, num, round] = gauge;
    if (num === '0' && !round) { num = undefined; round = '0'; }
    if (round && !shape) shape = 'CIRCLE';
    return { name: LONG.get(name) ?? name, num: num ?? '', shape, text: text.trim() };
  }
  bare = LONG.get(bare) ?? bare;
  const m = /^(\D+)(\d+)$/.exec(bare);
  return { name: m ? m[1] : bare, num: m ? m[2] : '', shape, text: text.trim().replace(/^\*+|\*+$/g, '') };
}

const NUMBERED = /^(ap|mw|p|lethal|splash|reap|inferno)\d$/;
/** A run of known rules without a comma between them (the gauge that stood there was not read), or undefined */
function knownRun(text, names) {
  const parts = text.replace(/\s+(?=\[)/g, '').split(/\s+/).filter(Boolean);
  const run = [];
  for (let i = 0; i < parts.length;) {
    const step = [3, 2, 1].find((n) => {
      const joined = norm(parts.slice(i, i + n).join('').replace(/\[\w+\]/g, ''));
      return i + n <= parts.length && (PLAIN.includes(joined) || names.includes(joined) || LONG.has(joined) || (NUMBERED.test(joined) && n < 3) || /^(rng|range|tor|torrent|blast)\d?[o0]?$/.test(joined));
    });
    if (!step) return undefined;
    run.push(parts.slice(i, i + step).join(' '));
    i += step;
  }
  return run.length > 1 ? run : undefined;
}

/** The rules of a cell or of the data's SR as a list. `names`: rules only this weapon has, levelled */
export function parseRules(text, names = []) {
  let t = String(text ?? '').replace(/\(\s*pg\.?\s*\d+\s*\)/gi, ''); // "(pg 54)" says where the rule is explained
  for (const [glyph, name] of PAGE_SHAPES) t = t.replace(glyph, name);
  const out = [];
  for (const piece of t.split(/,|\.(?=\s|$)/).map((p) => p.trim())) {
    if (!piece || /^[-–—\s*]+$/.test(piece)) continue;
    if (CIRCLE.test(piece) && out.length && SHAPED.has(out.at(-1).name) && !out.at(-1).shape) { out.at(-1).shape = 'CIRCLE'; continue; }
    if (!norm(piece.replace(/\[\w+\]/g, ''))) continue;
    out.push(...(knownRun(piece, names) ?? [piece]).map(rule));
  }
  return out;
}

/** The rules of a profile against the two cells of its row */
export function compareRules(sr, cells) {
  const data = parseRules(sr);
  const page = cells.flatMap((c) => parseRules(c, data.map((r) => r.name)));
  const dash = cells.every((c) => /^[\s\-–—]*[-–—][\s\-–—]*$/.test(c));
  if (!page.length && !dash) return { verdict: 'not read', data: data.map((r) => cut(r.text)).join(', '), page: '', marks: data.length ? [] : ['nothing there'] };
  const left = [...page];
  const only = [], shapeless = [];
  for (const d of data) {
    const fits = (p) => p.name === d.name && p.num === d.num;
    const i = left.findIndex((p) => fits(p) && p.shape === d.shape);
    const j = i < 0 ? left.findIndex((p) => fits(p) && !p.shape) : i;
    if (j < 0) { only.push(d); continue; }
    if (i < 0) shapeless.push(d);
    left.splice(j, 1);
  }
  // The same rule once more is one rule: rules are a set, and the reader now and then reads a word twice
  const extra = left.filter((p) => !data.some((d) => d.name === p.name && d.num === p.num && (!p.shape || d.shape === p.shape)));
  if (only.length || extra.length) return { verdict: 'differs', data: listed('only in data', only.map((r) => r.text)), page: listed('only on page', extra.map((r) => r.text)) };
  if (shapeless.length) return { verdict: 'shape not read', data: shapeless.map((r) => cut(r.text)).join(', '), page: shapeless.map((r) => cut(r.text.replace(/\s*\[.*/, ''))).join(', ') };
  return { verdict: 'same', data: data.map((r) => cut(r.text)).join(', '), page: page.map((r) => cut(r.text)).join(', ') };
}
const listed = (title, list) => (list.length ? `${title}: ${list.map(cut).join('; ')}` : '');

// ---- Values ----

export function compareStat(name, data, read) {
  if (String(data).trim() === '-') return { verdict: 'no value', data: '-', page: '' };
  const none = { verdict: 'not read', data, page: read ? cut(read.text) : '' };
  if (!read) return none;
  if (name === 'M') {
    const d = /^(\d+)\[(\w+)\]$/.exec(data);
    const p = /^(\d)\s*(\S*)$/.exec(read.text);
    if (!d || !p) return none;
    if (p[2] && !CIRCLE.test(p[2])) return none;
    if (p[1] !== d[1]) return { verdict: 'differs', data, page: cut(read.text) };
    if (!p[2]) return { verdict: 'shape not read', data, page: cut(read.text) };
    return { verdict: d[2] === 'CIRCLE' ? 'same' : 'differs', data, page: cut(read.text) };
  }
  const page = name === 'SV' ? /[2-6]\+$/.exec(read.text)?.[0] : /^\d{1,2}$/.exec(read.text)?.[0];
  if (!page || (name === 'SV' && /\d/.test(read.text.slice(0, -2)))) return none;
  return { verdict: page === String(data).trim() ? 'same' : 'differs', data, page };
}

export function compareCell(data, read) {
  const d = String(data ?? '').trim();
  if (d === '-') return { verdict: 'no value', data: d, page: '' };
  if (!read || read.unclear) return { verdict: 'not read', data: d, page: read ? cut(read.text) : '' };
  return { verdict: read.text === d ? 'same' : 'differs', data: d, page: read.text };
}

const splitKeywords = (s) => [...new Map(String(s ?? '').split(/[,.;](?!\w\.)/).map((k) => k.trim()).filter((k) => norm(k)).map((k) => [norm(k), k])).entries()];
/** C.A.T. has stops of its own: a stop parts two keywords only before a space */
const pageKeywords = (s) => new Map(splitKeywords(s.replace(/\.(?=\s)(?!\s*,)/g, (m, i) => (/(?:^|[\s,])(?:[A-Z]\.)+$/.test(s.slice(0, i + 1)) ? '' : ',')).replace(/\.(?!,)/g, '')));

export function compareKeywords(data, lines, borrowed) {
  const own = new Map(String(data).split(',').map((k) => k.trim()).filter((k) => norm(k)).map((k) => [norm(k), k]));
  const held = (keys) => [...own.keys()].filter((k) => keys.has(k)).length;
  const swap = (keys) => new Map([...keys].map(([k, v]) => [k.replace(norm(borrowed), norm(AGENT)), v]));
  let best;
  for (const line of lines) {
    const raw = pageKeywords(line.text);
    const keys = borrowed ? swap(raw) : raw;
    const n = held(keys);
    if (!best || n > best.n) best = { n, raw, keys, sure: line.sure };
  }
  if (!best || best.n * 2 < own.size) return { verdict: 'not read', data: '', page: '', held: best?.n ?? 0 };
  const only = [...own].filter(([k]) => !best.keys.has(k));
  const extra = [...best.keys].filter(([k]) => !own.has(k));
  const about = { sure: best.sure, held: best.n };
  if (!only.length && !extra.length) {
    const asPrinted = [...own.keys()].every((k) => best.raw.has(k));
    return { verdict: asPrinted ? 'same' : 'borrowed card', data: asPrinted ? '' : AGENT, page: asPrinted ? '' : borrowed, ...about };
  }
  // A misread letter, or a misspelling in the data: worth less of the eye's time than a word that is missing
  const near = only.length === extra.length && only.every(([k]) => extra.some(([p]) => spelledNear(k, p)));
  return { verdict: 'differs', data: listed('only in data', only.map((e) => e[1])), page: listed('only on page', extra.map((e) => e[1])), marks: near ? ['near spelling'] : [], ...about };
}

// ---- Which card, and which row on it ----

const inTable = (w) => w.weptype !== 'E' && w.weptype !== 'P';

/** Data weapon: { row, match, profiles } for each weapon found on the card. A row is given away once. */
export function matchWeapons(weapons, rows) {
  const out = new Map();
  const taken = new Set();
  for (const want of ['exact', 'near']) {
    for (const w of weapons) {
      if (out.has(w)) continue;
      const fits = rows.map((r, i) => ({ r, i })).filter(({ r, i }) => !taken.has(i) && !r.profile && weaponMatch(w.wepname, r.name) === want)
        .sort((a, b) => distance(norm(a.r.name), norm(w.wepname)) - distance(norm(b.r.name), norm(w.wepname)));
      if (!fits.length) continue;
      const { i } = fits[0];
      if (want === 'near' && weapons.some((o) => o !== w && norm(o.wepname) === norm(rows[i].name))) continue;
      taken.add(i);
      const profiles = w.profiles ?? [];
      if (profiles.length < 2) { out.set(w, { row: rows[i], match: want, profiles: [rows[i]] }); continue; }
      // The rows under it, up to the next weapon
      const under = [];
      for (let j = i + 1; j < rows.length && under.length < profiles.length; j++) {
        if (!rows[j].profile && !profiles.some((p) => nameMatch(p.name, rows[j].name))) {
          if (Object.keys(rows[j].cells).length || weapons.some((o) => norm(o.wepname) === norm(rows[j].name))) break;
          continue; // the sentence beside the weapon goes on in a second line
        }
        under.push(j);
      }
      const free = new Set(under);
      const got = profiles.map(() => undefined);
      for (const how of ['exact', 'near']) {
        profiles.forEach((p, n) => {
          if (got[n]) return;
          const j = [...free].find((k) => nameMatch(p.name, rows[k].name) === how);
          if (j === undefined) return;
          free.delete(j);
          taken.add(j);
          got[n] = { ...rows[j], near: how === 'near' };
        });
      }
      out.set(w, { row: rows[i], match: want, profiles: got });
    }
  }
  return out;
}

/** The card of an operative among those of a book, never by its stats: { card, match, unsure } or undefined */
export function findCard(op, cards, { others = [], borrowed, strict = false } = {}) {
  const table = (op.weapons ?? []).filter(inTable);
  const size = String(op.keywords ?? '').split(',').filter((k) => norm(k)).length;
  const fits = [];
  for (const card of cards) {
    const match = nameMatch(op.opname, card.name, 2);
    if (!match || (strict && match !== 'exact')) continue;
    if (match === 'near' && others.some((o) => norm(o) === norm(card.name))) continue; // that is somebody else's
    const weapons = matchWeapons(table, card.rows).size;
    const heads = card.rows.filter((r) => !r.profile).length;
    // Some cards refer to other pages for the rest of their weapons: then half of what the card lists must be the operative's
    if (table.length && weapons * 2 < table.length && !(weapons > 1 && weapons * 2 >= heads)) continue;
    const { held } = compareKeywords(op.keywords, card.keywords, borrowed);
    if ((strict || (match === 'near' && !table.length)) && held * 2 < size) continue;
    if (strict && !card.keywords.some((l) => norm(l.text.replace(borrowed ?? AGENT, AGENT)).includes(norm(String(op.keywords).split(',')[0])))) continue;
    fits.push({ card, match, weapons, held });
  }
  for (const want of ['exact', 'near']) {
    const best = fits.filter((f) => f.match === want).sort((a, b) => b.weapons - a.weapons || b.held - a.held);
    if (!best.length) continue;
    return { ...best[0], unsure: best.length > 1 && best[1].weapons === best[0].weapons && best[1].held === best[0].held };
  }
  return undefined;
}

// ---- An operative against one book ----

const LOW = 0.8;
const isLow = (sure) => sure !== null && sure !== undefined && sure < LOW;

/** Every value of an operative against its card in one book: a Map from the value's key to { verdict, data, page, marks, book, pdf } */
export function againstCard(op, found, borrowed) {
  const out = new Map();
  const put = (key, about, result, sure) => {
    const card = found?.card;
    const marks = [...(result.marks ?? [])];
    if (card && (card.missing || isLow(sure))) marks.push('doubtful');
    out.set(key, { ...about, verdict: result.verdict, data: result.data ?? '', page: result.page ?? '', marks, book: card?.book ?? '', pdf: card?.page ?? '' });
  };
  const none = (data) => ({ verdict: String(data).trim() === '-' ? 'no value' : found ? 'not read' : 'no page', data: cut(data ?? '') });
  const card = found && !found.unsure ? found.card : undefined;
  const nameAbout = { kind: 'names', weapon: '', value: 'operative name' };
  if (!card) put('name', nameAbout, none(op.opname));
  else put('name', nameAbout, { verdict: found.match === 'exact' ? 'same' : 'name differs', data: cut(op.opname), page: cut(card.name) }, card.nameSure);
  for (const k of STATS) {
    const about = { kind: 'stats', weapon: '', value: k };
    if (card) put(k, about, compareStat(k, op[k], card.stats[k]), card.stats[k]?.sure);
    else put(k, about, none(op[k]));
  }
  const weapons = card ? matchWeapons(op.weapons ?? [], card.rows) : new Map();
  (op.weapons ?? []).forEach((w, n) => {
    const hit = weapons.get(w);
    const about = { kind: 'names', weapon: w.wepname, value: 'weapon name' };
    if (card && !hit && !inTable(w)) { put(`w${n}`, about, { verdict: 'not in the weapon table', data: cut(w.wepname) }); return; }
    if (hit) put(`w${n}`, about, { verdict: hit.match === 'exact' ? 'same' : 'name differs', data: cut(w.wepname), page: cut(hit.row.name) }, hit.row.sure);
    else put(`w${n}`, about, none(w.wepname));
    (w.profiles ?? []).forEach((p, i) => {
      const row = hit?.profiles[i];
      const weapon = p.name ? `${w.wepname} / ${p.name}` : w.wepname;
      if (row?.near) put(`w${n}p${i}`, { kind: 'names', weapon, value: 'profile name' }, { verdict: 'name differs', data: cut(p.name), page: cut(row.name) }, row.sure);
      for (const [value, data] of [['A', p.A], ['hit', p.BS], ['D', p.D]]) {
        const of = { kind: 'weapon values', weapon, value };
        if (row) put(`w${n}p${i}${value}`, of, compareCell(data, row.cells[value]), row.cells[value]?.sure);
        else put(`w${n}p${i}${value}`, of, none(data));
      }
      const of = { kind: 'rules', weapon, value: 'special rules' };
      if (row) put(`w${n}p${i}sr`, of, compareRules(p.SR, row.rules), row.rulesSure);
      else put(`w${n}p${i}sr`, of, { ...none(''), data: parseRules(p.SR).map((r) => cut(r.text)).join(', ') });
    });
  });
  const about = { kind: 'keywords', weapon: '', value: 'keywords' };
  if (card) { const k = compareKeywords(op.keywords, card.keywords, borrowed); put('kw', about, k, k.sure); } else put('kw', about, none(''));
  return out;
}

const agrees = (v) => v === 'same' || v === 'shape not read' || v === 'borrowed card';
const silent = (v) => v === 'not read' || v === 'no page';
/** The first scan decides; the second is asked only when the first differs, could not read the value or has no card */
export function twoScans(first, second) {
  if (!second || !(first.verdict === 'differs' || silent(first.verdict))) return first;
  if (silent(first.verdict)) return silent(second.verdict) && !(first.verdict === 'no page' && second.verdict === 'not read') ? first : second;
  if (!agrees(second.verdict)) return first;
  return { ...first, verdict: 'scans differ', book: `${first.book} | ${second.book}`, pdf: `${first.pdf} | ${second.pdf}`, marks: [...new Set([...first.marks, ...second.marks])].filter((m) => m !== 'near spelling') };
}

/** An operative against the cards of its one or two books: a list of lines */
export function compareOperative(op, books, options = {}) {
  const [one, two] = books.map((cards) => { const found = findCard(op, cards, options); return { found, lines: againstCard(op, found, options.borrowed) }; });
  if (!one) return { found: false, lines: [...againstCard(op, undefined).values()] };
  const lines = [...one.lines].map(([key, line]) => twoScans(line, two?.lines.get(key)));
  // A near name in the second book that the first has no line for
  if (two && !one.found) for (const [key, line] of two.lines) if (!one.lines.has(key)) lines.push(line);
  return { found: !!(one.found || two?.found), lines };
}

// ---- The update files ----

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const spelled = (name) => words(name).map(esc);
/** A name on a page: its words in this order, brackets, hyphens and line ends between them; the last in the singular or plural */
const named = (name, flags = 'i') => {
  const w = flat(name).replace(/['’`]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (!w.length) return undefined;
  w[w.length - 1] = `${esc(singular(w.at(-1).toLowerCase()))}`;
  return new RegExp(`(?<![A-Za-z])${w.map((x) => esc(x)).join('[\\s()\\-]*')}[SsZz]?(?![A-Za-z])`, flags);
};
/** The names a team goes by in the update files: its own, and the keyword that all its operatives begin with */
function teamNames(team) {
  const first = new Set((team.fireteams ?? []).flatMap((f) => f.operatives ?? []).map((o) => String(o.keywords ?? '').split(',')[0].trim()));
  return [...new Set([String(team.killteamname).replace(/\(.*\)/, '').trim(), ...(first.size === 1 ? first : [])])].filter(Boolean);
}
const HEADING = /^[^a-z]*[A-Z]{3}[^a-z]*$/;

/** What the update files say about whom: pages with their lines, each line with the heading it stands under */
export function readUpdates(files) {
  return files.map(({ name, text }) => {
    let heading = '';
    const pages = text.split('\f').map((page) => {
      const lines = page.split(/\r?\n/).map((l) => { if (HEADING.test(l.trim()) && l.trim().length < 60) heading = l.trim(); return { text: flat(l).replace(/['’`]/g, ''), heading }; });
      return { lines, text: lines.map((l) => l.text).join('\n') };
    });
    return { name, pages };
  });
}

/** The update pages beside a difference: { pages: ['File.pdf 2'], marks: ['operative', 'team'] } */
export function updatesFor(updates, team, op, line, from) {
  const teams = [team, ...(from ? [from] : [])];
  const labels = teams.flatMap(teamNames).map((n) => named(n)).filter(Boolean);
  // "Space Marines" also stands in "Traitor Space Marine"
  const names = (text) => labels.some((r) => { const m = r.exec(text); return m && !(/^space/i.test(m[0]) && /traitor\s*$/i.test(text.slice(0, m.index))); });
  const own = (file) => teams.some((t) => singular(norm(file.name.replace(/\.pdf$/i, ''))) === singular(norm(String(t.killteamname).replace(/\(.*\)/, ''))));
  const full = [named(op.opname), ...(line.weapon && ['weapon values', 'rules', 'names'].includes(line.kind) ? [named(line.weapon.split(' / ')[0])] : [])].filter(Boolean);
  const last = new RegExp(`(?<![A-Za-z])${esc(flat(op.opname).replace(/['’`]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).at(-1)?.toUpperCase() ?? '~')}(?![A-Za-z])`);
  const operative = [], whole = [];
  for (const file of updates) {
    const mine = own(file);
    file.pages.forEach((page, i) => {
      const at = `${file.name} ${i + 1}`;
      if (!mine && !names(page.text) && !page.lines.some((l) => names(l.heading))) return;
      const under = mine ? page.lines : page.lines.filter((l) => names(l.heading));
      const section = under.map((l) => l.text).join('\n');
      if (full.some((r) => r.test(page.text)) || last.test(section)) operative.push(at);
      // "All friendly ... operatives" is the text of a ploy or an action, not a change to their cards
      if (/\ball\s+(?!friendly|enemy|other)(?:[\w<>-]+\s+){0,4}operatives\b/i.test(section)) whole.push(at);
    });
  }
  return { pages: [...new Set([...operative, ...whole])], marks: [...(operative.length ? ['operative'] : []), ...(whole.length ? ['team'] : [])] };
}

// ---- The list ----

const VERDICTS = ['same', 'differs', 'shape not read', 'not read', 'no page', 'scans differ', 'borrowed card', 'name differs', 'not in the weapon table', 'no value'];
const KINDS = ['stats', 'weapon values', 'rules', 'keywords', 'names'];
const COLUMN_NAMES = ['team', 'team name', 'operative', 'weapon and profile', 'value', 'data', 'book text', 'book', 'PDF page', 'verdict', 'marks', 'update pages'];
export const GROUPS = ['differs, no update page', 'differs, an update names the whole team', 'differs, an update names the operative or weapon'];

/** 0, 1 and 2 are the three groups of differences; after them the other verdicts in their order */
const groupOf = (l) => (l.verdict === 'differs' ? (l.marks.includes('operative') ? 2 : l.marks.includes('team') ? 1 : 0) : VERDICTS.indexOf(l.verdict) + 2);
/** For the eye: what is most likely worth a look comes first */
export function ordered(lines) {
  const late = (l) => (l.marks.includes('near spelling') || l.marks.includes('nothing there') ? 1 : 0);
  return lines.filter((l) => l.verdict !== 'same').map((l, i) => ({ l, i }))
    .sort((a, b) => groupOf(a.l) - groupOf(b.l) || KINDS.indexOf(a.l.kind) - KINDS.indexOf(b.l.kind) || late(a.l) - late(b.l) || a.i - b.i).map(({ l }) => l);
}
const clean = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ');
export const asRow = (l) => [l.team, l.teamName, l.operative, l.weapon, l.value, l.data, l.page, l.book, l.pdf, l.verdict, l.marks.join(', '), (l.updates ?? []).join('; ')].map(clean).join('\t');
export const asTable = (lines) => `${[COLUMN_NAMES.join('\t'), ...lines.map(asRow)].join('\n')}\n`;

export function counts(lines) {
  const rows = [['counted by', 'name', ...VERDICTS, 'all'].join('\t')];
  const add = (by, name, list) => rows.push([by, name, ...VERDICTS.map((v) => list.filter((l) => l.verdict === v).length), list.length].join('\t'));
  for (const t of new Set(lines.map((l) => l.team))) add('team', t, lines.filter((l) => l.team === t));
  for (const k of KINDS) add('kind', k, lines.filter((l) => l.kind === k));
  add('all', '', lines);
  GROUPS.forEach((g, i) => rows.push(['group', g, lines.filter((l) => l.verdict === 'differs' && groupOf(l) === i).length].join('\t')));
  return `${rows.join('\n')}\n`;
}

// ---- The run ----

class Stop extends Error {}

function argumentsOf(argv) {
  const known = ['out', 'data', 'books', 'updates', 'team'];
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !known.includes(key) || argv[i + 1] === undefined) throw new Stop(`I do not know "${argv[i]}". Use --out <folder> [--data <kt21.js>] [--books <folder>] [--updates <folder>] [--team <factionid/killteamid>].`);
    out[key] = argv[i + 1];
  }
  if (!out.out) throw new Stop('Say where the lists go: --out <folder>.');
  return out;
}

const pdfText = (...args) => execFileSync(PDFTOTEXT, ['-enc', 'UTF-8', ...args, '-'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });

/** pdftotext gives words in points: joined to the pieces of a line, at 300 dpi, a page becomes what p0001.json is */
export function segmentsOfBbox(html) {
  const scale = 300 / 72;
  const text = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
  return html.split(/<page\b/).slice(1).map((page) => {
    const all = [...page.matchAll(/<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([^<]*)<\/word>/g)]
      .map((m) => [...m.slice(1, 5).map((n) => Math.round(Number(n) * scale)), text(m[5]), null]).filter((w) => w[4].trim());
    const out = [];
    for (const w of all.sort((a, b) => midY(a) - midY(b) || a[0] - b[0])) {
      const before = out.find((s) => Math.abs(midY(s) - midY(w)) < 8 && w[0] - s[2] > -5 && w[0] - s[2] < 0.35 * (w[3] - w[1]));
      if (before) { before[2] = w[2]; before[4] += ` ${w[4]}`; } else out.push([...w]);
    }
    return out;
  });
}

function run(argv) {
  const args = argumentsOf(argv);
  const root = resolve(import.meta.dirname, '../../..');
  const workspace = process.env.KTDASH_WORKSPACE ?? 'G:/Claude Code Environment';
  const books = join(args.books ?? process.env.KTDASH_BOOKS_TEXT ?? join(workspace, 'books-text'), 'kt21');
  const updateFolder = args.updates ?? join(workspace, UPDATES);
  const dataFile = args.data ?? join(root, 'data/kt21.js');
  for (const [what, path] of [['The books as text', books], ['The folder of the update files', updateFolder], ['The data file', dataFile], ['pdftotext, which reads the update files,', PDFTOTEXT]]) {
    if (!existsSync(path)) throw new Stop(`${what} is not there: ${path}`);
  }
  const data = parseKt21Data(readFileSync(dataFile, 'utf8'));
  const sources = parseKt21Data(readFileSync(join(root, 'data/kt21-sources.js'), 'utf8'));
  const teams = data.killteams.filter((k) => !args.team || `${k.factionid}/${k.killteamid}` === args.team);
  if (!teams.length) throw new Stop(`No team ${args.team} in ${dataFile}. A team is named by both ids, such as IMP/HC.`);

  const shelf = new Map();
  const cardsOf = (folder) => {
    if (!shelf.has(folder)) {
      const at = join(books, folder);
      if (!existsSync(at)) throw new Stop(`A book is not there: ${at}`);
      shelf.set(folder, readdirSync(at).filter((f) => /^p\d+\.json$/.test(f)).sort().flatMap((f) => {
        const segments = JSON.parse(readFileSync(join(at, f), 'utf8'));
        const txt = join(at, f.replace('.json', '.txt'));
        const missing = existsSync(txt) && /MISSING/.test(readFileSync(txt, 'utf8').split('\n', 1)[0]);
        return readCards(segments, { book: folder, page: Number(f.slice(1, -5)), missing });
      }));
    }
    return shelf.get(folder);
  };
  const intercession = () => {
    const file = join(updateFolder, INTERCESSION_PDF);
    if (!existsSync(file)) throw new Stop(`The cards of Intercession Squad are not there: ${file}`);
    return segmentsOfBbox(pdfText('-f', '3', '-l', '4', '-bbox-layout', file)).flatMap((s, i) => readCards(s, { book: INTERCESSION_PDF, page: 3 + i }));
  };
  const foldersOf = (id) => {
    const folders = FOLDERS[sources[id]] ?? [];
    return OUTDATED.has(id) ? folders.slice(0, 1) : folders;
  };

  const lines = [];
  for (const team of teams) {
    const id = `${team.factionid}/${team.killteamid}`;
    for (const ft of team.fireteams ?? []) {
      const from = id === 'IMP/INQ' ? BORROWED[ft.fireteamid] : undefined;
      const folders = foldersOf(from?.team ?? id);
      const cards = id === INTERCESSION ? [intercession()] : folders.map(cardsOf);
      const others = (team.fireteams ?? []).flatMap((f) => f.operatives ?? []);
      for (const op of ft.operatives ?? []) {
        const options = { borrowed: from?.keyword, others: others.filter((o) => o !== op).map((o) => o.opname) };
        let result = compareOperative(op, cards, options);
        // Only for a team that has a book of its own: for the rest a search by name finds other teams' cards
        if (!result.found && folders.length && !OUTDATED.has(id)) {
          for (const folder of readdirSync(books).sort().filter((f) => !folders.includes(f) && !NEVER.has(f))) {
            const elsewhere = compareOperative(op, [cardsOf(folder)], { ...options, strict: true });
            if (!elsewhere.found) continue;
            for (const l of elsewhere.lines) l.marks.push('other book');
            result = elsewhere;
            break;
          }
        }
        for (const l of result.lines) lines.push({ ...l, team: id, teamName: team.killteamname, operative: `${ft.fireteamid}/${op.opid} ${op.opname}`, op, teamData: team, from: from?.team });
      }
    }
  }

  const updates = readUpdates(readdirSync(updateFolder).filter((f) => /\.pdf$/i.test(f) && !NOT_UPDATES.has(f)).sort().map((name) => ({ name, text: pdfText(join(updateFolder, name)) })));
  const byId = new Map(data.killteams.map((k) => [`${k.factionid}/${k.killteamid}`, k]));
  for (const l of lines) {
    if (l.verdict === 'same' || l.verdict === 'no value' || l.verdict === 'no page') continue;
    const { pages, marks } = updatesFor(updates, l.teamData, l.op, l, byId.get(l.from));
    l.updates = pages;
    l.marks = [...l.marks, ...marks];
  }

  mkdirSync(args.out, { recursive: true });
  writeFileSync(join(args.out, 'all.tsv'), asTable(lines));
  writeFileSync(join(args.out, 'differences.tsv'), asTable(ordered(lines)));
  const summary = counts(lines);
  writeFileSync(join(args.out, 'counts.tsv'), summary);
  console.log(`${teams.length} teams, ${lines.length} lines in ${resolve(args.out)}`);
  console.log(summary.split('\n').filter((r) => /^(counted|all|kind|group)/.test(r)).join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { run(process.argv.slice(2)); } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  }
}
