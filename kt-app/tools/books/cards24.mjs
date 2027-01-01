// Kill Team 2024: from the words of a page (words.py) to its datacards, and which file has which team. For check.mjs.
// Every value is found by its place under its own heading, never by its order, and is given as it is printed. What is not
// found at its place is missing in the card, never guessed. Importing this file starts nothing and reads nothing.

/** Which PDF has which team: a part of its file name. Where there are two files, the newer one, by the date on its update page */
export const BOOKS24 = {
  'AEL-BOK': 'blades_of_khaine', 'AEL-COR': 'corsair_voidscarred', 'AEL-EXO': 'exodite_dragon_masters', 'AEL-HOTA': 'hand_of_the_archon', 'AEL-MND': 'mandrakes', 'AEL-VDT': 'void-dancer_troupe',
  'CHAOS-BLD': 'rules_blooded', 'CHAOS-CULT': 'chaos_cult', 'CHAOS-FELL': 'fellgor_ravagers', 'CHAOS-GORE': 'goremongers', 'CHAOS-GPI': 'gellerpox_infected', 'CHAOS-LEG': 'legionaries', 'CHAOS-MW': 'murderwing', 'CHAOS-NC': 'nemesis_claw', 'CHAOS-PM': 'plague_marines', 'CHAOS-WC': 'warpcoven',
  'IMP-AES': 'exaction_squad', 'IMP-AOD': 'angels_of_death', 'IMP-BC': 'battleclade', 'IMP-CI': 'celestian_insidiants', 'IMP-DKK': 'death_korps', 'IMP-DW': 'deathwatch', 'IMP-ESS': 'elucidian_starstriders', 'IMP-HC': 'hunter_clade', 'IMP-INB': 'imperial_navy_breachers', 'IMP-INQ': 'inquisitorial_agents', 'IMP-KAS': 'kasrkin', 'IMP-LOTD': 'legion_of_the_damned', 'IMP-NOV': 'novitiates', 'IMP-PHO': 'phobos_strike_team', 'IMP-RAT': 'ratlings', 'IMP-SANC': 'sanctifiers', 'IMP-SCT': 'scout_squad', 'IMP-SPECT': 'spectre_squad', 'IMP-TEMPAQ': 'tempestus_aquilons', 'IMP-WS': 'wolf_scouts',
  'NEC-CAN': 'canoptek_circle', 'NEC-HIER': 'hierotek_circle', 'ORK-KOM': 'kommandos', 'ORK-NOB': 'nobz_mob', 'ORK-WK': 'wrecka_krew',
  'TAU-FSKB': 'farstalker_kinband', 'TAU-PF': 'pathfinders', 'TAU-VESP': 'vespid_stingwings', 'TAU-XV26': 'xv26_stealth', 'TYR-BBRO': 'brood_brothers', 'TYR-RAV': 'raveners', 'TYR-WB': 'wyrmblade', 'VOT-HKS': 'hearthkyn_salvagers', 'VOT-HKY': 'hernkyn_yaegirs',
  'SPEC-AMB': 'ambull_mission_pack', 'IMP-SFV': 'strike force variel - en',
};

// ---- Places ----

const midX = (w) => (w[0] + w[2]) / 2;
const midY = (w) => (w[1] + w[3]) / 2;
const high = (w) => w[3] - w[1];
const by = (f) => (a, b) => f(a) - f(b);
const text = (words) => [...words].sort(by((w) => w[0])).map((w) => w[4]).join(' ');

/** Words on one line: their middles lie within `near` of it. Top to bottom, each line from left to right. A comma, a dash and a
 *  raised figure stand beside the middle of their line: they make no line of their own while a taller word is there to join */
function linesOf(words, near) {
  const out = [];
  const usual = [...words].map(high).sort((a, b) => a - b)[words.length >> 1];
  for (const small of [false, true]) {
    for (const w of words.filter((x) => (high(x) < 0.7 * usual) === small).sort(by(midY))) {
      const line = out.reduce((a, l) => (Math.abs(l.y - midY(w)) <= near * (small ? 1.3 : 1) && (!a || Math.abs(l.y - midY(w)) < Math.abs(a.y - midY(w))) ? l : a), undefined);
      if (line) line.words.push(w); else out.push({ y: midY(w), words: [w] });
    }
  }
  for (const l of out) l.words.sort(by((w) => w[0]));
  return out.sort(by((l) => l.y));
}

/** "HIT DMG" printed without a space is one word: cut it where its letters say */
const HEADS = ['NAME', 'ATK', 'HIT', 'DMG', 'WR', 'APL', 'CONTROL', 'MOVE', 'SAVE', 'WOUNDS'];
function cutHeads(w) {
  const parts = [];
  for (let rest = w[4]; rest;) {
    const head = HEADS.find((h) => rest.startsWith(h));
    if (!head) return [w];
    parts.push(head);
    rest = rest.slice(head.length).trim();
  }
  if (parts.length < 2) return [w];
  const each = (w[2] - w[0]) / w[4].length;
  let at = 0;
  return parts.map((p) => { at = w[4].indexOf(p, at); const cut = [w[0] + at * each, w[1], w[0] + (at + p.length) * each, w[3], p, w[5]]; at += p.length; return cut; });
}

// ---- Values ----

/** The least sure of some readings. Printed text has no sureness (null): that counts as sure */
function sureOf(...list) { const known = list.flat().filter((s) => s !== null && s !== undefined); return known.length ? Math.min(...known) : null; }

const DASH = /^[-‐‑‒–—―−]$/;
const plain = (t) => t.replace(/[‐‑‒–—―−]/g, '-').replace(/[”″“]/g, '"').replace(/\s+/g, '');
/** A small raised figure after a name or a value leads to a note. words.py keeps it apart; a full figure is 20 high where a heading is 26 */
const isNote = (w, k) => /^[¹²³]+$/.test(w[4]) || (/^\d(,\d)*,?$/.test(w[4]) && high(w) < 15 * k);

// ---- The weapon table ----

const FORM = { atk: /^(\d{1,2}|-|\*)$/, hit: /^([2-6]\+|-|\*)$/, dmg: /^(\d+\/\d+|-|\*)$/ };

/** The rows of the table that begins with this NAME, each value under its own heading. `right` is where the card ends */
function readTable(words, name, right, bottom) {
  const k = high(name) / 26; // all measures are for the publisher's own cards, whose headings are 26 high
  const beside = words.filter((w) => Math.abs(midY(w) - midY(name)) < 12 * k && w[0] > name[2] && w[0] < right).sort(by((w) => w[0]));
  const stop = beside.find((w) => w[4] === 'NAME')?.[0] ?? right; // another table to the right
  const head = (...names) => beside.find((w) => names.includes(w[4]) && w[0] < stop);
  const [ATK, HIT, DMG] = [head('ATK', 'A'), head('HIT'), head('DMG', 'D')];
  if (!ATK || !HIT || !DMG || !(midX(ATK) < midX(HIT) && midX(HIT) < midX(DMG))) return undefined;
  const cols = { atk: midX(ATK), hit: midX(HIT), dmg: midX(DMG) };
  const reach = 0.45 * Math.min(cols.hit - cols.atk, cols.dmg - cols.hit);
  const below = words.filter((w) => midY(w) > name[3] && midY(w) < bottom && w[0] >= name[0] - 110 * k && w[0] < stop);
  let WR = head('WR');
  // On the cards of equipment the rules have a line and a heading of their own under the values
  const under = WR ? undefined : below.filter((w) => w[4] === 'WR' && Math.abs(w[0] - name[0]) < 14 * k).sort(by(midY))[0];

  const rows = [];
  let last = name[3];
  const lines = linesOf(below, 14 * k);
  for (const line of lines) {
    const values = line.words.filter((w) => midX(w) > cols.atk - reach && midX(w) < cols.dmg + reach);
    if (!values.length) continue;
    if (line.y - last > 150 * k || (under && line.y > midY(under) - 14 * k)) break;
    const cell = (c) => values.filter((w) => Math.abs(midX(w) - cols[c]) < reach);
    const cells = Object.fromEntries(Object.keys(cols).map((c) => [c, cell(c)]));
    // A sentence below the table has words between the columns, or more than one in a column: the table is over
    if (values.some((w) => !Object.values(cells).some((c) => c.includes(w)))) break;
    const row = { y: line.y, notes: [], lines: [], box: undefined, sure: {} };
    for (const [c, found] of Object.entries(cells)) {
      const note = found.filter((w) => isNote(w, k));
      if (note.length) row.notes.push(c);
      row[c] = plain(text(found.filter((w) => !note.includes(w))));
      row.sure[c] = sureOf(found.map((w) => w[6]));
    }
    const formed = Object.keys(cols).filter((c) => FORM[c].test(row[c]));
    if (!formed.length) break;
    rows.push(row);
    last = line.y;
  }
  if (!rows.length) return { k, rows, head: name, empty: true };

  // Names and rules can run over two lines. A line belongs to the nearest row; a line of running text below the table starts elsewhere
  const edge = WR ? WR[0] : Infinity;
  const inName = (w) => w[0] >= name[0] - 20 * k && midX(w) < cols.atk - reach && w[0] < edge;
  const end = rows.at(-1).y;
  const between = lines.filter((l) => l.y > name[3] && l.y < end + 100 * k && !(under && l.y > midY(under) - 14 * k));
  let open = true;
  for (const line of between) {
    const row = rows.find((r) => r.y === line.y);
    const names = line.words.filter(inName);
    const rules = WR ? line.words.filter((w) => w[0] >= edge - 20 * k) : [];
    if (row) { row.lines.push({ y: line.y, names, rules }); continue; }
    const others = line.words.filter((w) => !names.includes(w) && !rules.includes(w));
    const starts = (part, x) => !part.length || Math.abs(part[0][0] - x) < 14 * k;
    const near = rows.reduce((a, b) => (Math.abs(b.y - line.y) < Math.abs(a.y - line.y) ? b : a));
    const before = Math.max(...near.lines.map((l) => l.y), near.y);
    const part = !others.length && starts(names, name[0]) && starts(rules, edge) && Math.abs(line.y - (line.y > near.y ? before : near.y)) < 48 * k;
    if (line.y > end && !(open &&= part)) break; // below the last row only what follows without a gap
    if (part) near.lines.push({ y: line.y, names, rules });
  }
  for (const row of rows) {
    row.lines.sort(by((l) => l.y));
    const tidy = (part) => {
      const all = row.lines.flatMap((l) => l[part]);
      const note = all.filter((w) => isNote(w, k));
      if (note.length) row.notes.push(part);
      row.sure[part] = sureOf(all.map((w) => w[6]));
      return row.lines.map((l) => text(l[part].filter((w) => !note.includes(w)))).filter(Boolean).join(' ');
    };
    row.name = tidy('names');
    row.wr = WR ? tidy('rules') : '';
    const all = [...row.lines.flatMap((l) => [...l.names, ...l.rules])];
    row.box = [name[0] - 110 * k, Math.min(...row.lines.map((l) => l.y)) - 24 * k, right, Math.max(...row.lines.map((l) => l.y)) + 24 * k].map(Math.round);
    row.hasRules = all.some((w) => w[0] >= edge - 20 * k);
    delete row.lines;
  }
  if (under) {
    const after = lines.filter((l) => l.y > under[3] && l.y < under[3] + 130 * k);
    const cell = [];
    for (const l of after) { if (Math.abs(l.words[0][0] - name[0]) > 20 * k || l.y - (cell.at(-1)?.y ?? under[3] + 10 * k) > 52 * k || l.words.some((w) => w[4] === 'NAME')) break; cell.push(l); }
    // One heading WR for the whole table: its line belongs to a table of one weapon only
    if (rows.length === 1) { rows[0].wr = cell.map((l) => text(l.words)).join(' '); rows[0].box[3] = Math.round((cell.at(-1)?.y ?? under[3]) + 24 * k); }
  }
  // The cards of equipment leave the heading WR out where a weapon has no rules
  if (!WR && !under) for (const row of rows) row.wr = '-';
  return { k, rows, head: name };
}

// ---- Actions: a name with "1AP" at the other end of its coloured bar ----

// "1/2AP": one or two, as the text says. The site holds one number, so the whole print is given
const PRICE = /^[+]?\d+(\/\d+)?AP$/;
const isUpper = (t) => /[A-Z0-9]/.test(t) && t === t.toUpperCase();
function readActions(words) {
  const out = [];
  for (const ap of words.filter((w) => PRICE.test(w[4]))) {
    const k = high(ap) / 24;
    const line = words.filter((w) => w !== ap && Math.abs(midY(w) - midY(ap)) < 14 * k && w[2] <= ap[0] + 4).sort(by((w) => -w[0]));
    const name = [];
    // Leftwards from the price: the first gap is wide, after it the words of the name stand close together
    for (const w of line) {
      if (!isUpper(w[4]) || high(w) < 0.6 * high(ap) && !/^[^A-Z0-9]+$/.test(w[4])) break;
      if (PRICE.test(w[4])) break;
      if (name.length && name.at(-1)[0] - w[2] > 40 * k) break;
      name.push(w);
    }
    if (!name.length) continue;
    const gap = ap[0] - name[0][2];
    if (gap < 12 * k && high(name[0]) < 0.9 * high(ap)) continue; // inside a sentence
    out.push({ name: text(name), ap: ap[4].replace('AP', ''), y: midY(ap), x: ap[0], box: [name.at(-1)[0], name.at(-1)[1], ap[2], ap[3]].map(Math.round) });
  }
  return out;
}

/** The pieces of the text layer, which hold whole lines; where a page has none, its words line by line */
const piecesOf = (page) => page.seg ?? linesOf(page.words, 12).map((l) => [l.words[0][0], Math.min(...l.words.map((w) => w[1])), l.words.at(-1)[2], Math.max(...l.words.map((w) => w[3])), text(l.words)]);

/** The sentences of a part of a page, the left column before the right one */
function runningText(page, inside, middle) {
  const pieces = piecesOf(page).filter(inside);
  return [false, true].flatMap((right) => linesOf(pieces.filter((s) => (s[0] > middle - 20) === right), 12).map((l) => text(l.words))).join(' ');
}

/** Where a card names a thing in a sentence: from the line with the word to the line that improves its Hit, or three lines on */
function sentenceOn(cards, word) {
  for (const card of cards) {
    const middle = (card.box[0] + card.box[2]) / 2;
    const at = (card.pieces ?? []).filter((p) => new RegExp(`\\b${word}`, 'i').test(p[4])).sort(by(midY))[0];
    if (!at) continue;
    const column = card.pieces.filter((p) => (p[0] > middle - 20) === (at[0] > middle - 20) && midY(p) > midY(at) - 10 * card.k).sort(by(midY));
    const end = column.find((p) => /\bimprove\b/i.test(p[4]) && midY(p) - midY(at) < 400 * card.k);
    // The sentence ends in that line, or in the next one
    const ends = end && /\bimprove\b[^.]*\./i.test(text(column.filter((p) => Math.abs(midY(p) - midY(end)) < 12 * card.k)));
    const last = midY(end ?? at) + (end ? (ends ? 15 : 45) : 115) * card.k;
    const some = column.filter((p) => midY(p) < last);
    return { page: card.page, box: [Math.min(...some.map((p) => p[0])) - 20, at[1] - 12, Math.max(...some.map((p) => p[2])) + 20, Math.max(...some.map((p) => p[3])) + 12].map(Math.round) };
  }
  return undefined;
}

// ---- Cards ----

const STATS = { APL: 'APL', MOVE: 'move', SAVE: 'save', WOUNDS: 'wounds' };

/** All datacards of the pages of one PDF, and what stands outside of them: { cards, tables, actions } */
export function readCards24(pages) {
  const cards = [], tables = [], actions = [], strange = [];
  for (const page of pages) {
    const words = page.words.flatMap(cutHeads);
    // A Nemesis operative has CONTROL in the place of APL, and the cards of the Titus pack print Save and Wounds alone
    const heads = words.filter((w) => w[4] === 'SAVE').map((save) => {
      const on = (labels, side) => words.filter((w) => labels.includes(w[4]) && Math.abs(midY(w) - midY(save)) < 12 && side * (w[0] - save[0]) > 0 && Math.abs(w[0] - save[0]) < 560).sort(by((w) => Math.abs(w[0] - save[0])))[0];
      const found = { APL: on(['APL', 'CONTROL'], -1), MOVE: on(['MOVE'], -1), SAVE: save, WOUNDS: on(['WOUNDS'], 1) };
      return { ...found, first: found.APL ?? found.MOVE ?? save };
    }).filter((h) => h.WOUNDS).sort(by((h) => h.SAVE[1]));
    const done = { tables: new Set(), actions: new Set() };
    const names = words.filter((w) => w[4] === 'NAME');
    const bars = readActions(words);
    for (const head of heads) {
      const label = high(head.SAVE);
      const line = head.SAVE;
      // Two styles. The usual card has its name at the left of the four labels. In the grid of some mission packs the name stands
      // above them, with a sentence between, and the labels begin at the left edge
      const named = words.some((w) => high(w) > 1.2 * label && midY(w) > line[1] - label && midY(w) < line[3] + 5 * label && w[2] < head.first[0] - label && /[A-Z]{3}/.test(w[4]));
      const grid = !named && label > 40;
      const k = grid ? label / 40 : head.APL ? (midX(head.WOUNDS) - midX(head.APL)) / 350 : 1.37;
      // Where the card has a weapon table, its first heading says where the card begins: beside some cards a caption runs up the page
      const table = names.filter((w) => w[1] > line[3] && w[1] < line[3] + 16 * label && w[0] < head.first[0]).sort(by((w) => w[1]))[0];
      const [left, right] = grid ? [head.first[0] - 2.8 * label, head.WOUNDS[2] + 0.6 * label] : [table ? table[0] - 105 * k : midX(head.first) - 965 * k, head.WOUNDS[2] + (k > 1.2 ? 55 : 25)];
      const above = grid ? 6.6 * label : 38 * k;
      const top = line[1] - above;
      const next = heads.find((h) => h.SAVE[1] > line[3] + 2.5 * label && Math.abs(midX(h.SAVE) - midX(line)) < 8 * label);
      const bottom = next ? next.SAVE[1] - above : page.size[1];
      const inside = (w) => midX(w) > left && midX(w) < right && midY(w) > top && midY(w) < bottom;
      const own = words.filter(inside);
      const card = { page: page.page, stats: {}, rows: [], actions: [], keywords: [], base: '', bases: [], box: [left, top, right, line[3] + (grid ? 2.5 : 3.5) * label].map(Math.round), k };
      for (const [heading, key] of Object.entries(STATS)) {
        const at = head[heading];
        if (!at) { card.stats[key] = undefined; continue; }
        const found = own.filter((w) => midY(w) > at[3] && midY(w) < at[3] + (grid ? 2.4 : 7.6) * label && (high(w) > (grid ? 0.85 : 1.5) * label || /^[+"”″]$/.test(w[4]) || DASH.test(w[4])) && Math.abs(midX(w) - midX(at)) < 2.2 * label);
        // The first line under the label: what stands lower belongs to the text of the card
        const value = linesOf(found, 14 * k)[0]?.words ?? [];
        card.stats[key] = plain(text(value));
        // The strip with the name reaches down to the values: on some cards they stand lower
        card.box[3] = Math.max(card.box[3], ...value.map((w) => Math.round(w[3] + 0.5 * label)));
      }
      if (!Object.values(card.stats).some(Boolean)) { strange.push({ page: page.page, what: 'the four labels without a value' }); continue; }
      const title = grid ? [] : own.filter((w) => !HEADS.includes(w[4]) && w[2] < head.first[0] - 40 * k && midY(w) < line[3] + (k > 1.2 ? 5 : 2) * label && high(w) > 1.1 * label);
      const titles = linesOf(title, 14 * k).map((l) => text(l.words)).filter((t) => !/^[A-Z ]*DATACARD$/.test(t));
      // In the grid the role stands at the right: "TROOPER ... BRAWLER" is the Brawler Trooper
      const over = grid && linesOf(own.filter((w) => w[3] < line[1] && high(w) > 1.2 * label), 14 * k).at(-1)?.words;
      card.title = over ? [...over.slice(-1), ...over.slice(0, -1)].map((w) => w[4]).join(' ') : titles.join(' ');

      // The foot: the keywords at the left, the base in its circle at the right, both on one line
      const isBase = (w) => /^\d{2,3}([x×X]\d{2,3})?(mm)?$/.test(w[4]);
      const base = own.filter((w) => w[0] > right - 260 * k && isBase(w) && midY(w) > line[3] + 120 * k).sort(by(midY));
      // The circle stands alone at the right edge: a number in a sentence has a word close before it
      const foot = base.find((w) => w[2] > right - 75 * k && !own.some((o) => o !== w && !isBase(o) && !isNote(o, k) && Math.abs(midY(o) - midY(w)) < 14 * k && o[2] <= w[0] && w[0] - o[2] < 14 * k));
      if (foot) {
        card.bases = base.filter((w) => Math.abs(midY(w) - midY(foot)) < 45 * k).sort((a, b) => midY(a) - midY(b) || a[0] - b[0]).map((w) => w[4].replace('×', 'x').replace(/mm$/, ''));
        card.base = card.bases.join(' ');
        const strip = own.filter((w) => Math.abs(midY(w) - midY(foot)) < 46 * k && w[2] < Math.min(...base.filter((b) => Math.abs(midY(b) - midY(foot)) < 45 * k).map((b) => b[0])) - 20 * k && high(w) < 30 * k && !isNote(w, k));
        const caps = linesOf(strip, 12 * k).filter((l) => { const t = text(l.words); return isUpper(t) && /[A-Z]{2}/.test(t) && !/RULES CONTINUE/.test(t) && !/^\d/.test(t); });
        card.keywords = caps.map((l) => text(l.words).replace(/\s*SIZE:.*$/, '')).join(' ').split(',').map((x) => x.trim()).filter(Boolean);
        card.foot = [left, midY(foot) - 45 * k, right, midY(foot) + 45 * k].map(Math.round);
      }
      const end = card.foot ? card.foot[1] + 20 * k : bottom;
      for (const name of names.filter(inside)) {
        const table = readTable(own, name, right, end);
        done.tables.add(name);
        if (!table || table.empty) { card.unread = true; continue; }
        card.rows.push(...table.rows);
      }
      for (const bar of bars) if (bar.x > left && bar.x < right && bar.y > top && bar.y < end) { card.actions.push(bar); done.actions.add(bar); }
      card.control = head.APL?.[4] === 'CONTROL';
      card.text = runningText(page, inside, (left + right) / 2);
      if (/\bequipment\b/i.test(card.text)) card.pieces = piecesOf(page).filter(inside);
      cards.push(card);
    }
    for (const name of names) if (!done.tables.has(name)) {
      const table = readTable(words, name, page.size[0], page.size[1]);
      if (table && !table.empty) tables.push(...table.rows.map((r) => ({ ...r, wr: withoutNote(r.wr), page: page.page })));
    }
    // Some operatives have so many actions that these have cards of their own, named "<OPERATIVE> ACTIONS"
    const titles = linesOf(words.filter((w) => high(w) > 32 && high(w) < 60), 12).map((l) => ({ y: l.y, x: l.words[0][0], name: text(l.words.filter((w, i, a) => !i || w[0] - a[i - 1][2] < 60)) })).filter((t) => / ACTIONS$/.test(t.name));
    actions.push(...bars.filter((b) => !done.actions.has(b)).map((b) => {
      const title = titles.filter((t) => t.y < b.y && b.y - t.y < 700 && t.x < b.box[0] + 40).sort(by((t) => b.y - t.y))[0];
      return { ...b, page: page.page, ...(title ? { owner: title.name.replace(/ ACTIONS$/, '') } : {}) };
    }));
  }
  return { cards, tables, actions, strange };
}

export { DASH };

// ---- The comparison: every value of a team beside its card ----

/** Operatives that Inquisitorial Agents borrow: the beginning of their name, the lending team */
const BORROWED24 = [['Death Korps', 'IMP-DKK'], ['Arbites', 'IMP-AES'], ['R-VR', 'IMP-AES'], ['Navis', 'IMP-INB'], ['Kasrkin', 'IMP-KAS']];
const BORROWER = { team: 'IMP-INQ', keyword: 'INQUISITORIAL AGENT' };

/** Teams without a book of their own: which files have their cards, by the operative's id. Several files of one line have equal rank */
const NPO = ['volkus_compound', 'sniper_rules', 'shadowhunt'];
// The team named last answers for the cards of these files that no operative has
const SPECIAL24 = [
  [/^SPEC-(NPO|AMB)-(BR|MM)-/, NPO, 'SPEC-NPO'], [/^SPEC-NPO-SNP$/, ['sniper_rules'], 'SPEC-NPO'], [/^SPEC-NPO-TW-/, ['mission_pack_tomb_world', 'shadowhunt'], 'SPEC-NPO'], [/^SPEC-NPO-TY-/, ['typhon_mission_pack', 'terror_on_devlan'], 'SPEC-NPO'],
  [/^SPEC-NEM-/, ['nemesis operatives - dossier'], 'SPEC-NEM'], [/^SPEC-ARCH-/, ['archivist_mission_pack'], 'SPEC-ARCH'], [/^SPEC-TITUS-/, ['titus_mission_pack'], 'SPEC-TITUS'],
];
/**
 * Books outside of the publisher's folder, in the folder of the rule books: a team or a card that no file of the publisher has now.
 */
export const OTHER24 = {
  'strike force variel - en': { path: 'Kill Team 2024/**/Kill Team - Strike Force Variel - EN.pdf' },
  // A scan: its words come from books-text, which reads a page as a picture, and each has its sureness
  'nemesis operatives - dossier': { path: 'Kill Team 2024/**/Kill Team - Nemesis Operatives - Dossier [[]300dpi scan].pdf', scan: 'kt24/Kill Team - Nemesis Operatives - Dossier [300dpi scan]', pages: [8, 9, 10] },
};
/** Operatives for whom the publisher's file of today has no datacard, looked for by eye. Should a card come, it is found as any other */
/** Words that the cards of a team add to the name of an operative, beside those of the team's name: DEATHWATCH AEGIS VETERAN is the Aegis */
const ALSO24 = { 'IMP-DW': ['veteran'] };
const NO_CARD24 = { 'AEL-HOTA-KAS': "the publisher's file has no datacard of this operative" };
const UNIVERSAL24 = 'key_downloads_universal_equipment';
/** Files without a card of a team, and why: what is in neither table is named at the end of a run */
export const NO_TEAM24 = [
  ['Core Reference Sheet', 'a reference sheet'], ['update_log', 'a list of changes: the changed cards count'], ['tournament_companion', 'missions'], ['killzone_armageddon', 'missions'], ['killzone_tomb_world-', 'terrain rules'],
  ['terrain_templates', 'terrain'], ['lite_rules', 'the short rules'], ['hivestorm_eng', 'missions'], ['blood_and_zeal', 'missions'], ['ctesiphus_expedition', 'a campaign'],
];
/** The part of a file's name for every file that counts for some team */
export const partsOf24 = () => [...new Set([...Object.values(BOOKS24), ...SPECIAL24.flatMap(([, parts]) => parts), UNIVERSAL24])];

/** Case, accents and the kinds of quote and dash made equal. Spelling is not: a missing hyphen is a difference. For names see `written` */
export const even = (t) => String(t ?? '').replace(/[¹²³]/g, '').replace(/[’‘`´]/g, "'").replace(/[“”″]/g, '"').replace(/[‐‑‒–—―−]/g, '-').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
/** A name as it is written, its accents too: "Dozr" for "Dôzr" is a spelling, not the same */
const written = (t) => String(t ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}]/gu, '');
const accented = (a, b) => even(a) === even(b) && written(a) !== written(b);
const letters = (t) => even(t).replace(/&/g, ' and ').replace(/[^a-z0-9]/g, '');
/** Letters alone, each word in the singular: what is equal here differs by a hyphen, an accent, an "and" or a plural only */
const stem = (t) => even(t).replace(/&/g, ' and ').split(/[^a-z0-9]+/).map((w) => w.replace(/(?<=[a-z]{2})s$/, '')).join('');
const wordsOf = (t) => even(t).split(/[^a-z0-9']+/).filter(Boolean);
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
const nearly = (a, b) => a.length > 3 && b.length > 3 && apart(a, b) <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 5));

/** The rules of a weapon as a list, each in one form. A star or a small figure leads to a note; what the note says stays with the eye */
export function rulesOf(cell) {
  return (Array.isArray(cell) ? cell : [cell]).flatMap((c) => even(c).split(/,(?![^(]*\))/)).map((r) => r.replace(/\*/g, '').replace(/\s+/g, ' ').trim()).filter((r) => r && !/^[- ]+$/.test(r));
}
/** A keyword in one form that keeps its accents */
const marked = (t) => even(t) + (written(t) === written(even(t)) ? '' : `|${written(t)}`);
const without = (a, b) => { const rest = [...b]; return a.filter((x) => { const i = rest.indexOf(x); if (i >= 0) rest.splice(i, 1); return i < 0; }); };

const FORMS = { APL: /^(\d|-)$/, move: /^(\d{1,2}"|-)$/, save: /^([2-6]\+|-)$/, wounds: /^\d{1,2}$/ };
const SURE = 0.8;

/** The values of a team, as lines for check.mjs. `library.book(part)` gives a file with its cards, `library.pack` all teams */
export function compareTeam24(team, library) {
  const lines = [];
  const at = `teams/${team.id}`;
  const say = (line) => lines.push({ edition: 'kt24', team: team.id, operative: '', marks: [], values: 1, sure: null, ...line, marks: [...new Set(line.marks ?? [])].filter(Boolean) });
  const own = BOOKS24[team.id] && library.book(BOOKS24[team.id]);
  const used = new Set();
  const special = new Set(); // cards of the special packs that an operative has

  for (const op of team.operatives) {
    const lending = team.id === BORROWER.team && BORROWED24.find(([name]) => op.name.startsWith(name));
    const files = own ? [lending ? library.book(BOOKS24[lending[1]]) : own] : (SPECIAL24.find(([id]) => id.test(op.id))?.[1] ?? []).map((part) => library.book(part));
    // The special packs have an operative of their own file too
    if (own && SPECIAL24.some(([id]) => id.test(op.id))) files.splice(0, 1, ...SPECIAL24.find(([id]) => id.test(op.id))[1].map((part) => library.book(part)));
    const taken = files.length === 1 && files[0] === own ? used : lending ? new Set() : special;
    const lend = lending && library.pack.teams.find((t) => t.id === lending[1]);
    const all = files.map((file) => againstCard(op, team, file, `${at}/operatives/${op.id}`, { lend, taken, universal: library.book(UNIVERSAL24) }));
    if (!all.length) say({ operative: op.name, what: 'whole card', at: `${at}/operatives/${op.id}`, verdict: 'not compared', reason: 'no book', values: valuesOf(op) });
    for (const line of joined(all, op, `${at}/operatives/${op.id}`)) say({ operative: op.name, ...line });
  }

  if (own) {
    // What has a price or a weapon table outside of a card: rules and equipment of the team
    for (const [i, rule] of (team.rules ?? []).entries()) {
      const line = priceLine(rule, [...own.actions, ...own.cards.flatMap((c) => c.actions.map((a) => ({ ...a, page: c.page })))], own);
      if (rule.ap !== undefined) say({ ...line, what: `AP of ${rule.name}`, at: `${at}/rules/${rule.id ?? i}/ap` });
      else if (line.book !== undefined) say({ ...line, what: `AP of ${rule.name}`, at: `${at}/rules/${rule.id ?? i}/ap`, site: '', values: 0 });
    }
    // What the site has in a text only (a choice, an item) is no value of its own: `inTexts24` names it for counts.json
    for (const a of looseActions(team, own).filter((x) => !x.used && !x.priced && !x.told)) say({ what: 'action only on the page', at: `${at}#page-only:${a.name}`, site: '', book: `${a.name} ${a.ap}AP`, verdict: 'differs', marks: ['only on the page'], values: 0, file: own.file, page: a.page, head: a.box, box: a.box });
    const grouped = new Set(own.cards.filter((c) => !used.has(c)).map((c) => c.title));
    for (const title of grouped) {
      const card = own.cards.find((c) => c.title === title);
      if ([...used].some((c) => c.title === title)) continue;
      say({ what: 'card only on the page', at: `${at}#page-only:${title}`, site: '', book: title, verdict: 'differs', marks: ['only on the page'], values: 0, file: own.file, page: card.page, head: card.box, box: card.box });
    }
  }
  const onShow = new Set();
  for (const part of new Set(SPECIAL24.filter(([, , who]) => who === team.id).flatMap(([, parts]) => parts))) for (const card of library.book(part).cards) {
    const name = [...wordsOf(card.title)].sort().join();
    if (special.has(card) || onShow.has(name) || [...special].some((c) => [...wordsOf(c.title)].sort().join() === name)) continue;
    onShow.add(name);
    const file = library.book(part);
    say({ what: 'card only on the page', at: `${at}#page-only:${card.title}`, site: '', book: card.title, verdict: 'differs', marks: ['only on the page'], values: 0, file: file.file, page: card.page, head: card.box, box: card.box });
  }
  if (!own) for (const [i, rule] of (team.rules ?? []).entries()) if (rule.ap !== undefined) say({ what: `AP of ${rule.name}`, at: `${at}/rules/${rule.id ?? i}/ap`, verdict: 'not compared', reason: 'no book' });
  for (const line of equipmentLines(team.equipment ?? [], own, `${at}/equipment`)) say(line);
  for (const line of unusedTables(team.equipment ?? [], own, at, [team.rules, team.equipment, team.ploys, team.operatives.map((o) => [o.abilities, o.options])])) say(line);
  for (const op of team.operatives) for (const option of op.options ?? []) if (option.wounds !== undefined) say({ operative: op.name, ...optionLine(option, op, own, `${at}/operatives/${op.id}/options/${option.id}/wounds`) });
  return lines;
}

/** The actions outside of the cards, each once: has an ability or a rule of ours that name (`priced`), or does a text or an item speak of it (`told`)? */
function looseActions(team, own) {
  const priced = new Set([...(team.rules ?? []), ...team.operatives.flatMap((o) => o.abilities ?? [])].map((x) => letters(x.name)));
  const texts = letters(JSON.stringify([team.rules, team.equipment, team.ploys, team.operatives.map((o) => [o.abilities, o.options])]));
  return own.actions.filter((a, i, all) => all.findIndex((b) => b.name === a.name) === i).map((a) => ({ ...a, priced: priced.has(letters(a.name)), told: texts.includes(letters(a.name)) }));
}
/** The actions with a price that stand only in a text or an item of ours: nothing holds their price against the page */
export function inTexts24(team, library) {
  const own = BOOKS24[team.id] && library.book(BOOKS24[team.id]);
  return own ? looseActions(team, own).filter((a) => !a.used && !a.priced && a.told).map((a) => `${team.id}: ${a.name} ${a.ap}AP, PDF page ${a.page}`) : [];
}

/** The weapons of the universal equipment, which belong to no team */
export function compareUniversal24(items, library) {
  if (!items) return [];
  const book = library.book(UNIVERSAL24);
  return [...equipmentLines(items, book, 'universalEquipment'), ...unusedTables(items, book, 'universalEquipment', items)].map((line) => ({ edition: 'kt24', team: 'universal equipment', operative: '', sure: null, ...line }));
}

/** How many values an operative has: the lines of a card that was not found stand for them */
const valuesOf = (op) => 1 + 4 + 1 + 1 + (op.abilities ?? []).filter((a) => a.ap !== undefined).length + 5 * (op.weapons ?? []).reduce((n, w) => n + w.profiles.length, 0);

/** Several files of equal rank: a value counts when all that have it agree. `all` has the lines for each file */
function joined(all, op, at) {
  if (all.length < 2) return all[0] ?? [];
  const found = all.filter((lines) => !lines.some((l) => l.what === 'whole card'));
  if (found.length < 2) return found[0] ?? all[0] ?? [];
  const merged = new Map();
  for (const lines of found) for (const line of lines) {
    const key = `${line.at} ${line.what}`;
    const first = merged.get(key);
    if (!first || (first.verdict === 'not compared' && line.verdict !== 'not compared')) { merged.set(key, line); continue; }
    if (line.verdict === 'not compared' || even(first.book) === even(line.book) || (first.verdict === 'agrees' && line.verdict === 'agrees')) continue;
    merged.set(key, { ...first, verdict: 'not compared', reason: `two books of equal rank disagree: ${first.book} (${first.file} ${first.page}), ${line.book} (${line.file} ${line.page})` });
  }
  return [...merged.values()];
}

/** The words that one of two names has more than the other, where the shorter stands in the longer in its order; else undefined */
function leftOver(name, title) {
  const [a, b] = [wordsOf(name), wordsOf(title)];
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (!short.length || short.length === long.length) return undefined;
  const rest = [...short];
  const over = long.filter((w) => { if (w !== rest[0]) return true; rest.shift(); return false; });
  return rest.length ? undefined : over;
}

function findCards(op, team, file, lend) {
  const name = op.name.replace(/^[A-Z]+: /, '');
  const titles = [...new Set(file.cards.map((c) => c.title))].filter(Boolean);
  const cardsOf = (title) => file.cards.filter((c) => c.title === title);
  const others = new Set(team.operatives.filter((o) => o !== op).map((o) => letters(o.name)));
  const weapons = new Set((op.weapons ?? []).map((w) => letters(w.name)));
  const like = (title) => { const rows = cardsOf(title).flatMap((c) => c.rows); return rows.length ? rows.filter((r) => weapons.has(letters(r.name.replace(/\(.*/, '')))).length / Math.max(rows.length, weapons.size) : 0; };
  const only = (list) => { if (list.length < 2) return list[0]; const [a, b] = [...list].sort((x, y) => like(y) - like(x)); return like(a) > like(b) ? a : undefined; };

  const exact = titles.find((t) => even(t) === even(name));
  if (exact) return { cards: cardsOf(exact), ...(accented(exact, name) ? { differs: 'spelling' } : {}) };
  const spelled = titles.find((t) => letters(t) === letters(name)) ?? titles.find((t) => stem(t) === stem(name) && !others.has(letters(t)));
  if (spelled) return { cards: cardsOf(spelled), differs: 'spelling' };
  const both = (list) => new Set(list.flatMap(wordsOf).filter((w) => !['of', 'the'].includes(w)).flatMap((w) => [w, w.replace(/s$/, '')]));
  // Only the words of the team's name may be left over in a name that agrees. Keywords help to find the card, and say nothing of the name
  const teams = both([team.name, team.keyword, lend?.name, lend?.keyword, ...(ALSO24[team.id] ?? [])]);
  const extra = new Set([...teams, ...both(op.keywords ?? []), 'agent', 'requisitioned', 'of', 'the', 'brother', 'sergeant', 'veteran', 'operative']);
  // "TROOPER (BRAWLER)" in one pack is the "BRAWLER TROOPER" of another
  const turned = titles.find((t) => [...wordsOf(t)].sort().join() === [...wordsOf(name)].sort().join());
  if (turned) return { cards: cardsOf(turned), ...(SPECIAL24.some(([id]) => id.test(op.id)) ? {} : { differs: 'near name' }) };
  const within = (t, words) => !others.has(letters(t)) && leftOver(name, t)?.every((w) => words.has(w));
  const same = only(titles.filter((t) => within(t, teams)));
  if (same) return { cards: cardsOf(same), teamWord: true };
  const longer = only(titles.filter((t) => within(t, extra)));
  if (longer) return { cards: cardsOf(longer), differs: 'near name' };
  const close = only(titles.filter((t) => !others.has(letters(t)) && nearly(letters(t), letters(name))));
  if (close) return { cards: cardsOf(close), differs: 'near name' };
  const armed = only(titles.filter((t) => !others.has(letters(t)) && like(t) >= 0.7 && wordsOf(t).some((w) => wordsOf(name).includes(w))));
  if (armed) return { cards: cardsOf(armed), differs: 'found by its weapons' };
  return undefined;
}


function againstCard(op, team, file, at, { lend, taken, universal }) {
  const lines = [];
  const found = findCards(op, team, file, lend);
  const borrowed = [lend ? 'borrowed' : '', file.mark];
  if (!found) return [{ what: 'whole card', at, verdict: 'not compared', reason: file.problem ?? NO_CARD24[op.id] ?? `no card found in ${file.file}`, values: valuesOf(op) }];
  const { cards } = found;
  cards.forEach((c) => taken.add(c));
  const first = cards[0];
  const scan = file.scan ? 'scan' : '';
  /** What a value from another card needs beside it: the operative's name, the sentence that refers there, and the line itself */
  const referring = (word, from, page, box) => [{ file: file.file, page: first.page, box: first.box }, ...[sentenceOn(cards, word)].filter(Boolean).map((s) => ({ file: file.file, ...s })), ...(box ? [{ file: from.file, page, box }] : [])];
  const put = (what, path, site, book, more = {}) => {
    const { card = first, box = card.box, marks = [], sure = null, form, ...rest } = more;
    const line = { what, at: `${at}/${path}`, site, book, file: file.file, page: card.page, head: card.box, box, sure, marks: [...borrowed, scan, ...marks], ...rest };
    if (line.verdict) { lines.push(line); return; }
    if (book === undefined || book === '' || (form && !form.test(book))) lines.push({ ...line, verdict: 'not compared', reason: book ? `not read: "${book}"` : 'not read' });
    else if (sure !== null && sure < SURE) lines.push({ ...line, verdict: 'not compared', reason: `read with a sureness of ${sure.toFixed(2)} only: "${book}"` });
    else lines.push({ ...line, verdict: even(site) === even(book) ? 'agrees' : 'differs' });
  };

  if (found.differs) put('name', 'name', op.name, first.title, { verdict: 'differs', marks: [found.differs] });
  else put('name', 'name', op.name, first.title, { verdict: 'agrees', teamWord: found.teamWord });

  // Both sides of a card print the stats: they must say the same
  const shown = { APL: String(op.stats.APL), move: `${op.stats.move}"`, save: `${op.stats.save}+`, wounds: String(op.stats.wounds) };
  for (const key of Object.keys(shown)) {
    const values = [...new Set(cards.map((c) => c.stats[key]).filter((v) => v !== undefined))];
    if (values.length === 1 && values[0] === '-' && !op.stats[key]) shown[key] = '-'; // a Sniper that never moves
    const nemesis = key === 'APL' && cards.some((c) => c.control) ? 'printed as CONTROL' : '';
    if (!values.length) put(key, `stats/${key}`, shown[key], '', { verdict: 'not compared', reason: `the card prints no ${key}` });
    else if (values.length > 1) put(key, `stats/${key}`, shown[key], values.join(' | '), { verdict: 'not compared', reason: `two cards of this name disagree: ${values.join(' and ')}` });
    else put(key, `stats/${key}`, shown[key], values[0], { form: FORMS[key], marks: [nemesis], sure: sureOf(cards.map((c) => c.sure?.[key])) });
  }
  const footed = cards.find((c) => c.base);
  if (footed) put('base', 'baseSize', String(op.baseSize), footed.base, { card: footed, box: footed.foot, sure: sureOf(footed.sure?.base) });
  else put('base', 'baseSize', String(op.baseSize), '', { verdict: 'not compared', reason: 'the card prints no base, or it was not read' });

  // Keywords: the whole line is one value; named is what stands on one side only
  const lined = cards.find((c) => c.keywords.length);
  if (!lined) put('keywords', 'keywords', (op.keywords ?? []).join(', ') || '-', '', { verdict: 'not compared', reason: 'the card prints no keywords, or they were not read' });
  else {
    const swap = lend?.keyword && even(lend.keyword);
    const page = lined.keywords.map((k) => (swap && even(k) === swap ? BORROWER.keyword : k));
    const site = op.keywords ?? [];
    const [x, y] = [without(site.map(marked), page.map(marked)), without(page.map(marked), site.map(marked))];
    const names = (few, list) => list.filter((k) => few.includes(marked(k))).join(', ') || '-';
    const spelling = x.length === y.length && !without(x.map((k) => stem(k.split('|')[0])), y.map((k) => stem(k.split('|')[0]))).length ? 'spelling' : '';
    const sure = sureOf(lined.sure?.keywords);
    if (!x.length && !y.length) put('keywords', 'keywords', site.join(', '), page.join(', '), { verdict: sure !== null && sure < SURE ? 'not compared' : 'agrees', reason: 'read with little sureness', card: lined, sure });
    else put('keywords', 'keywords', names(x, site), names(y, page), { verdict: 'differs', card: lined, box: lined.foot, marks: [spelling], sure });
  }

  // Weapons. Exact names first for all lines, near ones after: "short range" must not take the line of "long range"
  const rows = cards.flatMap((card) => card.rows.map((row) => ({ row, card: { page: row.page ?? card.page, box: row.page && row.page !== card.page ? row.box : card.box } })));
  const list = (op.weapons ?? []).flatMap((weapon) => weapon.profiles.map((profile, i) => {
    const label = profile.name && even(profile.name) !== 'default' ? profile.name : '';
    return { weapon, profile, full: label ? `${weapon.name} (${label})` : weapon.name, label, path: `weapons/${weapon.id}/profiles/${i}`, only: weapon.profiles.length === 1 };
  }));
  const pick = (mark, fits) => { for (const l of list) if (!l.hit) { const hit = rows.find((r) => !r.used && fits(l, r.row)); if (hit) { l.hit = hit; l.mark = mark; hit.used = true; } } };
  const star = (t) => even(t).replace(/\*/g, '').trim();
  const split = (t) => { const m = /^(.*?)\s*\(([^()]*)\)$/.exec(star(t)); return m ? { name: m[1], label: m[2] } : { name: star(t), label: '' }; };
  pick('', (l, r) => star(r.name) === star(l.full) && !accented(r.name, l.full));
  pick('spelling', (l, r) => letters(r.name) === letters(l.full));
  pick('spelling', (l, r) => stem(r.name) === stem(l.full));
  pick('label', (l, r) => letters(split(r.name).name) === letters(split(l.full).name) && !(split(r.name).label && split(l.full).label) && (l.only || /^(ranged|melee)$/.test(split(r.name).label)) && (!/^(ranged|melee)$/.test(split(r.name).label) || split(r.name).label === l.weapon.type));
  pick('near name', (l, r) => letters(split(r.name).label) === letters(split(l.full).label) && nearly(letters(r.name), letters(l.full)));
  pick('near name', (l, r) => { const [a, b] = [split(r.name), split(l.full)]; const [x, y] = [letters(a.name), letters(b.name)]; return letters(a.label) === letters(b.label) && Math.min(x.length, y.length) > 4 && (x.includes(y) || y.includes(x)); });
  pick('near name', (l, r) => letters(split(r.name).name) === letters(split(l.full).name) && nearly(letters(split(r.name).label), letters(split(l.full).label)));
  pick('near name', (l, r) => { const [a, b] = [wordsOf(star(r.name)), wordsOf(star(l.full))]; const same = a.filter((w) => b.includes(w)).length; return same >= 2 && same >= 0.6 * Math.max(a.length, b.length) && letters(split(r.name).label) === letters(split(l.full).label); });

  const says = cards.map((c) => c.text ?? '').join(' ');
  const mentions = /universal equipment/i.test(says);
  /** Does a sentence of the card name this weapon? The line of a "Grot choppa" in its table does not name the choppa. "Frag and krak grenades" names both */
  const sentences = letters(rows.reduce((t, { row }) => t.split(even(row.name)).join(' | '), even(says)));
  const names = (name) => sentences.includes(one(name)) || (/\bgrenades?$/i.test(name) && new RegExp(`\\b${wordsOf(name)[0]}\\b[^.]{0,35}\\bgrenades?\\b`, 'i').test(says));
  const improved = /\bimprove the hit\b/i.test(says) ? IMPROVED : '';
  // U+FFFD: a letter the file does not name (two letters drawn as one). The line is the right one, its name was not read whole
  const torn = (t) => new RegExp(`^${star(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\ufffd/g, '.{1,3}')}$`);
  pick('torn', (l, r) => r.name.includes('\ufffd') && torn(r.name).test(star(l.full)));

  for (const l of list) {
    let { hit } = l;
    let from = file, marks = [];
    // A weapon of the equipment counts for an operative only where his card names it: that the table has it does not give it to him
    const given = hit || names(l.weapon.name);
    const table = hit ? undefined : file.tables.find((r) => one(r.name) === one(l.full));
    if (table && given) { hit = { row: table, card: { page: table.page, box: table.box } }; marks = ['equipment', improved]; }
    if (!hit && /\bgrenade\b/i.test(l.weapon.name) && mentions && given) {
      const row = universal.tables.find((r) => letters(r.name) === letters(l.full));
      if (row) { hit = { row, card: { page: row.page, box: row.box } }; from = universal; marks = ['universal', improved]; }
    }
    if (!hit) {
      const reason = !given && (table || (/\bgrenade\b/i.test(l.weapon.name) && universal.tables.some((r) => one(r.name) === one(l.full)))) ? 'it stands in the equipment, and the card does not name this weapon' : mentions && /\bgrenade\b/i.test(l.weapon.name) ? 'the card refers to universal equipment, where it was not found' : 'no such weapon line on the card';
      put(`${l.full}`, l.path, '', '', { verdict: 'not compared', reason, values: 5 });
      continue;
    }
    const parts = marks.length ? referring(wordsOf(l.weapon.name)[0], from, hit.card.page, hit.row.box) : undefined;
    for (const line of weaponLines(l, hit, from, marks)) put(line.what, line.path, line.site, line.book, { ...line.more, parts });
  }
  for (const { row, card, used } of rows) if (!used && (row.sure?.names ?? 1) >= SURE) put('weapon only on the page', `#page-only:${row.name}`, '', [row.name, row.atk, row.hit, row.dmg, row.wr].join(' | '), { verdict: 'differs', marks: ['only on the page'], values: 0, card, box: row.box });

  // "This operative can use frag and krak grenades (see universal equipment)": weapons and actions the card only names
  const known = { weapon: letters(JSON.stringify(op.weapons)), action: (op.abilities ?? []).map((a) => letters(a.name)).join('|') };
  const inText = letters(JSON.stringify((op.abilities ?? []).map((a) => a.text)));
  const named = new Set();
  const own = [...file.tables, ...file.actions].filter((r) => /\bgrenades?$/i.test(r.name));
  for (const r of mentions ? [...universal.tables, ...universal.actions, ...own] : []) {
    const [kind] = wordsOf(r.name);
    const sort = r.ap === undefined ? 'weapon' : 'action';
    if (named.has(r.name) || known[sort].includes(letters(r.name).replace(/s$/, '')) || !new RegExp(`\\bcan (?:use|perform)\\b[^.]{0,80}\\b${kind}\\b[^.]{0,35}\\bgrenades?\\b`, 'i').test(says)) continue;
    named.add(r.name);
    put(`${sort} only named on the page`, `#page-only:${r.name}`, '', r.name, { verdict: 'differs', marks: ['only on the page', own.includes(r) ? 'equipment' : 'universal', sort === 'action' && inText.includes(letters(r.name)) ? 'a text of ours names it' : ''], values: 0, parts: referring(kind) });
  }

  // Actions: the name in a coloured bar with its price
  const bars = cards.flatMap((card) => card.actions.map((a) => ({ ...a, page: card.page, card })));
  for (const a of file.actions) if (a.owner && even(a.owner) === even(first.title)) { a.used = true; bars.push({ ...a, card: { page: a.page, box: a.box } }); }
  const seen = new Set();
  for (const a of op.abilities ?? []) {
    const bar = bars.find((b) => even(b.name).replace(/\*/g, '') === even(a.name).replace(/\*/g, '')) ?? bars.find((b) => letters(b.name) === letters(a.name)) ?? bars.find((b) => !(op.abilities ?? []).some((o) => o !== a && letters(o.name) === letters(b.name)) && nearly(letters(b.name), letters(a.name)));
    if (bar) seen.add(bar);
    if (a.ap === undefined) {
      const loose = bar ?? file.actions.find((b) => letters(b.name) === letters(a.name));
      const general = loose || !mentions ? undefined : universal.actions.find((b) => letters(b.name) === letters(a.name));
      if (loose) put(`AP of ${a.name}`, `abilities/${a.id}/ap`, '', loose.ap, { verdict: 'differs', values: 0, card: loose.card ?? { page: loose.page, box: loose.box }, box: loose.box });
      else if (general) put(`AP of ${a.name}`, `abilities/${a.id}/ap`, '', general.ap, { verdict: 'differs', values: 0, marks: ['universal'], card: { page: general.page, box: general.box }, box: general.box, file: universal.file, parts: referring(wordsOf(a.name)[0], universal, general.page, general.box) });
      continue;
    }
    // Some actions have a card of their own, and those of the whole team stand with its rules
    const apart = bar ? [] : file.actions.filter((b) => !b.owner && letters(b.name) === letters(a.name));
    for (const b of apart) b.used = true;
    if (new Set(apart.map((b) => b.ap)).size > 1) { put(`AP of ${a.name}`, `abilities/${a.id}/ap`, String(a.ap), '', { verdict: 'not compared', reason: `the file prints two prices: ${[...new Set(apart.map((b) => b.ap))].join(' and ')}` }); continue; }
    if (apart.length) { put(`AP of ${a.name}`, `abilities/${a.id}/ap`, String(a.ap), apart[0].ap, { card: { page: apart[0].page, box: apart[0].box }, box: apart[0].box, marks: ['on a card of its own'] }); continue; }
    const other = bar ? undefined : universal.actions.find((b) => letters(b.name) === letters(a.name));
    if (bar || (other && mentions)) {
      const b = bar ?? other;
      put(`AP of ${a.name}`, `abilities/${a.id}/ap`, String(a.ap), b.ap, { card: bar?.card ?? { page: other.page, box: other.box }, box: b.box, marks: [bar ? '' : 'universal'], ...(bar ? {} : { file: universal.file, parts: referring(wordsOf(a.name)[0], universal, other.page, other.box) }) });
      if (bar && (letters(bar.name) !== letters(a.name) || accented(bar.name, a.name))) put(`name of ${a.name}`, `abilities/${a.id}/name`, a.name, bar.name, { verdict: 'differs', marks: [stem(bar.name) === stem(a.name) ? 'spelling' : 'near name'], values: 0, card: bar.card, box: bar.box });
    } else put(`AP of ${a.name}`, `abilities/${a.id}/ap`, String(a.ap), '', { verdict: 'not compared', reason: 'no such action on the card' });
  }
  for (const b of bars) if (!seen.has(b) && ![...seen].some((s) => s.name === b.name)) { seen.add(b); put('action only on the page', `#page-only:${b.name}`, '', `${b.name} ${b.ap}AP`, { verdict: 'differs', marks: ['only on the page'], values: 0, card: b.card, box: b.box }); }
  for (const c of cards) if (c.unread) put('weapon table', '#page-only:weapon table', '', '', { verdict: 'not compared', reason: 'a table on the card could not be read', values: 0, card: c });
  return lines.map((l) => ({ ...l, at: l.at.replace('/#', '#') }));
}

const IMPROVED = 'the card says: improve the Hit';
/** The five values of a weapon profile beside one line of a table */
function weaponLines(l, { row, card }, from, marks) {
  const { profile: p, full, path } = l;
  const more = (extra = {}) => ({ card, box: row.box, file: from.file, ...extra, marks: [...marks, ...(extra.marks ?? [])] });
  const notes = (part) => (row.notes.includes(part) ? 'footnote' : '');
  const text = p.dmgText !== undefined && !p.dmg && !p.crit ? p.dmgText : p.atk || p.dmg || p.crit ? `${p.dmg}/${p.crit}` : '-';
  const out = [];
  const add = (what, key, site, book, extra) => out.push({ what, path: key ? `${path}/${key}` : path, site, book, more: more(extra) });
  const sureName = sureOf(row.sure?.names);
  const unread = l.mark === 'torn' ? 'a letter of the name was not read' : sureName !== null && sureName < SURE ? `read with a sureness of ${sureName.toFixed(2)} only` : '';
  add(`${full}: name`, 'name', full, row.name, { verdict: unread ? 'not compared' : l.mark ? 'differs' : 'agrees', reason: unread || undefined, marks: [unread ? '' : l.mark, notes('names')], sure: sureName });
  add(`${full}: Atk`, 'atk', String(p.atk || '-'), row.atk, { form: FORM.atk, marks: [notes('atk')], sure: sureOf(row.sure?.atk) });
  // Where the card improves the Hit, the number of the table is the wrong one: then it is on the list even if both are equal
  const forgotten = marks.includes(IMPROVED) && FORM.hit.test(row.hit) && `${p.hit}+` === row.hit;
  add(`${full}: Hit`, 'hit', p.hit ? `${p.hit}+` : '-', row.hit, { ...(forgotten ? { verdict: 'differs' } : {}), form: FORM.hit, marks: [notes('hit')], sure: sureOf(row.sure?.hit) });
  add(`${full}: Dmg`, 'dmg', text, row.dmg, { form: FORM.dmg, marks: [notes('dmg')], sure: sureOf(row.sure?.dmg) });
  const [a, b] = [rulesOf(p.wr ?? []), rulesOf(row.wr)];
  const [x, y] = [without(a, b), without(b, a)];
  const site = (p.wr ?? []).join(', ') || '-';
  const sure = sureOf(row.sure?.rules);
  const spelling = x.length && x.length === y.length && !without(x.map(letters), y.map(letters)).length ? 'spelling' : '';
  if (!row.wr) add(`${full}: rules`, 'wr', site, '', { verdict: 'not compared', reason: 'not read' });
  else if (sure !== null && sure < SURE) add(`${full}: rules`, 'wr', site, row.wr, { verdict: 'not compared', reason: `read with a sureness of ${sure.toFixed(2)} only`, sure });
  else add(`${full}: rules`, 'wr', site, row.wr, { verdict: x.length || y.length ? 'differs' : 'agrees', marks: [spelling, notes('rules')], sure });
  return out;
}

function priceLine(item, bars, file) {
  const bar = bars.find((b) => letters(b.name) === letters(item.name));
  if (!bar) return { verdict: 'not compared', reason: file.problem ?? 'no such action in the file', site: String(item.ap), file: file.file };
  return { verdict: bar.ap === String(item.ap) ? 'agrees' : 'differs', site: String(item.ap), book: bar.ap, file: file.file, page: bar.page, box: bar.box, head: bar.box };
}

/** The name of a thing of the equipment: letters alone, in the singular */
const one = (t) => letters(t).replace(/s$/, '');
const nameOfWeapon = (weapon, p) => (p.name ? `${weapon.name} (${p.name})` : weapon.name);

/** "Saturate, Salt* *Salt: If the target ...": the sentence under a table that explains its starred rule is no value of the table */
const withoutNote = (wr) => { const m = /^(.*?)\s+\*\s?([^*,:]{2,60}):\s/.exec(wr ?? ''); return m && even(m[1]).includes(`${even(m[2])}*`) ? m[1] : wr; };

/** Our own words for such a weapon: in each text that names it the lines from its name to the next empty one, or the whole text. So a settled row fits only as long as they stand */
function ownWords(name, texts) {
  const found = [];
  const walk = (v) => { if (typeof v === 'string') { if (letters(v).includes(one(name))) found.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(texts);
  const said = found.map((t) => { const lines = t.split('\n').map((l) => l.trim()); const from = lines.findIndex((l) => /\d/.test(l) && letters(l).startsWith(one(name))); if (from < 0) return { part: lines.filter(Boolean).join(' ') }; const to = lines.indexOf('', from); return { table: lines.slice(from, to < 0 ? undefined : to).join(' · ') }; });
  const tables = said.filter((s) => s.table).map((s) => s.table), parts = said.map((s) => s.part).filter((p) => p && letters(p) !== one(name));
  return [...new Set(tables.length ? tables : parts.length ? parts : found)].join(' | ');
}

/** Weapon tables outside of the cards that no item of ours has. That a text of ours names the weapon does not take it off the list */
function unusedTables(items, file, at, texts) {
  const have = new Set(items.flatMap((i) => (i.weapon?.profiles ?? []).map((p) => one(nameOfWeapon(i.weapon, p)))));
  const said = letters(JSON.stringify(texts));
  return (file?.tables ?? []).filter((r, i, all) => !have.has(one(r.name)) && all.findIndex((x) => one(x.name) === one(r.name)) === i).map((r) => ({ what: 'weapon table only on the page', at: `${at}#page-only:${r.name}`, site: r.wr ? '' : ownWords(r.name, texts), book: [r.name, r.atk, r.hit, r.dmg, r.wr || 'rules not read'].join(' | '), verdict: 'differs', values: 0, marks: ['only on the page', 'equipment', said.includes(one(r.name)) ? 'a text of ours names it' : ''].filter(Boolean), file: file.file, page: r.page, head: r.box, box: r.box }));
}

function equipmentLines(items, file, at) {
  const out = [];
  for (const item of items) for (const [i, p] of (item.weapon?.profiles ?? []).entries()) {
    const full = nameOfWeapon(item.weapon, p);
    const base = { operative: item.name, marks: ['equipment'] };
    const path = `${at}/${item.id}/weapon/profiles/${i}`;
    const row = file?.tables.find((r) => one(r.name) === one(full));
    if (!row) { out.push({ ...base, what: full, at: path, verdict: 'not compared', reason: file ? file.problem ?? 'no such weapon table in the file' : 'no book', values: 5, file: file?.file }); continue; }
    const mark = even(row.name) === even(full) && !accented(row.name, full) ? '' : stem(row.name) === stem(full) ? 'spelling' : 'near name';
    for (const l of weaponLines({ profile: p, full, path, mark }, { row, card: { page: row.page, box: row.box } }, file, [])) {
      const { verdict, form, card, box, marks, ...rest } = l.more;
      const line = { ...base, what: l.what, at: l.path, site: l.site, book: l.book, page: card.page, head: box, box, values: 1, ...rest, marks: [...base.marks, ...marks].filter(Boolean) };
      if (verdict) out.push({ ...line, verdict });
      else if (!l.book || !form.test(l.book)) out.push({ ...line, verdict: 'not compared', reason: `not read: "${l.book}"` });
      else out.push({ ...line, verdict: l.site === l.book ? 'agrees' : 'differs' });
    }
  }
  return out.map((l) => ({ values: 1, ...l }));
}

/** A choice that adds a Wound: the number stands in the sentence of the choice */
function optionLine(option, op, file, at) {
  const line = { what: `Wounds of ${option.name}`, at, site: String(option.wounds) };
  for (const page of file?.pages ?? []) {
    const found = /\badd (\d+) to (?:its|[^.]{0,40}operative's) wounds stat/i.exec(even(page.running));
    if (found) return { ...line, book: found[1], verdict: found[1] === line.site ? 'agrees' : 'differs', file: file.file, page: page.page };
  }
  if (!file || file.problem) return { ...line, verdict: 'not compared', reason: file?.problem ?? 'no book' };
  // No rule of the file adds a Wound. What is shown is where the team's list names the operative, outside of the cards
  const cards = new Set(file.cards.map((c) => c.page));
  for (const page of file.pages.filter((p) => !cards.has(p.page))) {
    const named = page.pieces.find((p) => letters(p[4]).includes(letters(op.name)));
    if (named) { const box = [named[0] - 60, named[1] - 250, named[0] + 1000, named[3] + 250].map((v) => Math.max(0, Math.round(v))); return { ...line, book: '', verdict: 'differs', marks: ['only on the site'], file: file.file, page: page.page, head: box, box }; }
  }
  return { ...line, book: '', verdict: 'differs', marks: ['only on the site'], file: file.file, page: file.pages[0]?.page, head: [0, 0, 2000, 400], box: [0, 0, 2000, 400] };
}

// ---- Numbers in sentences: a weaker list of its own ----

const COUNTED = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', once: '1', twice: '2' };
/** The words of a sentence, in one form: "two" and "2" are the same, and so are "1D6" and "D6" */
const tokens = (t) => even(t).replace(/(\d)(?=[a-z]{3,})/g, '$1 ').replace(/[^a-z0-9"+\/']+/g, ' ').replace(/(?<=[a-z])'(s|t|re|ve|ll)\b/g, '').replace(/'/g, '').split(/\s+/).filter(Boolean).map((w) => COUNTED[w] ?? w.replace(/^1(d\d)/, '$1'));

/**
 * Numbers in the rule texts of a team that stand beside none of their two neighbours anywhere in its files. It proves nothing:
 * a wrong number that stands beside the same word elsewhere in the file is not named. The last cell says where such a number stands in
 * the update log: then our text can be the newer one.
 */
export function textNumbers24(team, library) {
  const parts = [BOOKS24[team.id], ...(team.id === BORROWER.team ? BORROWED24.map(([, id]) => BOOKS24[id]) : [])].filter((part) => part && !library.book(part).problem);
  const out = { numbers: 0, lines: [] };
  if (!parts.length) return out;
  const pairsOf = (pages) => new Map(pages.flatMap((page) => tokens(page.running).map((w, i, t) => [`${w} ${t[i + 1]}`, page.page])).filter(([pair]) => /\d/.test(pair)));
  const pairs = pairsOf([...new Set([...parts, UNIVERSAL24])].flatMap((part) => library.book(part).pages));
  const logged = pairsOf(parts.flatMap((part) => library.book(part).logged ?? []));
  const seen = new Set();
  const texts = [
    ...team.operatives.flatMap((o) => [...(o.abilities ?? []), ...(o.options ?? [])].map((a) => [`${o.name}, ${a.name}`, a.text])),
    ...(team.ploys ?? []).map((a) => [`ploy ${a.name}`, a.text]), ...(team.equipment ?? []).map((a) => [`equipment ${a.name}`, a.text]), ...(team.rules ?? []).map((a) => [`rule ${a.name}`, a.text]),
  ];
  for (const [where, t] of texts) {
    if (!t || seen.has(t)) continue;
    seen.add(t);
    const list = tokens(t);
    list.forEach((w, i) => {
      if (!/\d/.test(w)) return;
      out.numbers++;
      if ((i > 0 && pairs.has(`${list[i - 1]} ${w}`)) || (i + 1 < list.length && pairs.has(`${w} ${list[i + 1]}`))) return;
      const inLog = logged.get(`${list[i - 1]} ${w}`) ?? logged.get(`${w} ${list[i + 1]}`);
      out.lines.push(['kt24', team.id, where, w, list.slice(Math.max(0, i - 4), i + 5).join(' '), inLog ? `in the update log, PDF page ${inLog}` : '']);
    });
  }
  return out;
}

// ---- The Nemesis dossier, a scan ----

/** A piece that was read from a picture, cut into its words: each with the sureness of the piece */
export const wordsOfReading = (segments) => segments.flatMap(([x0, y0, x1, y1, t, sure]) => {
  const each = (x1 - x0) / Math.max(t.length, 1);
  return [...t.matchAll(/\S+/g)].map((m) => [x0 + m.index * each, y0, x0 + (m.index + m[0].length) * each, y1, m[0], y1 - y0, sure]);
});

/** In this dossier a name of two lines stands around the middle of its row: a row is what stands beside its values, near them */
function readScanTable(words, name) {
  const beside = words.filter((w) => Math.abs(midY(w) - midY(name)) < 24 && w[0] > name[2]).sort(by((w) => w[0]));
  const stop = beside.find((w) => w[4] === 'NAME')?.[0] ?? Infinity;
  const head = Object.fromEntries(['ATK', 'HIT', 'DMG', 'WR', 'ALTERNATIVES'].map((h) => [h, beside.find((w) => w[4] === h && w[0] < stop)]));
  if (Object.values(head).some((h) => !h)) return [];
  const below = words.filter((w) => midY(w) > name[3] && w[0] > name[0] - 25 && w[0] < stop);
  const cols = { atk: head.ATK, hit: head.HIT, dmg: head.DMG };
  const inside = (w, c) => Math.abs(midX(w) - midX(cols[c])) < 45;
  const rows = [];
  for (const line of linesOf(below.filter((w) => Object.keys(cols).some((c) => inside(w, c))), 18)) {
    const row = { y: line.y, notes: [], sure: {} };
    for (const c of Object.keys(cols)) { const found = line.words.filter((w) => inside(w, c)); row[c] = plain(text(found)); row.sure[c] = sureOf(found.map((w) => w[6])); }
    if (Object.keys(cols).filter((c) => FORM[c].test(row[c])).length >= 2) rows.push(row);
  }
  const part = (row, from, to) => below.filter((w) => w[0] >= from && w[0] < to && Math.abs(midY(w) - row.y) < 56 && !rows.some((r) => Math.abs(midY(w) - r.y) < Math.abs(midY(w) - row.y)));
  const said = (found) => linesOf(found, 14).map((l) => text(l.words)).join(' ');
  return rows.map((row) => {
    const names = part(row, name[0] - 25, head.ATK[0] - 15), rules = part(row, head.WR[0] - 25, head.ALTERNATIVES[0] - 25), alts = part(row, head.ALTERNATIVES[0] - 25, Math.min(stop, head.ALTERNATIVES[2] + 120));
    Object.assign(row.sure, { names: sureOf(names.map((w) => w[6])), rules: sureOf(rules.map((w) => w[6])), alts: sureOf(alts.map((w) => w[6])) });
    return { ...row, name: said(names), wr: said(rules), alts: said(alts).split(',').map((a) => a.trim()).filter((a) => a && !DASH.test(a)), box: [name[0] - 25, row.y - 45, head.ALTERNATIVES[2] + 120, row.y + 45].map(Math.round) };
  });
}

/** Three sizes with their stats in one table, and every weapon for all of them in others, each with the names of its like */
export function bookOfNemesis(file, pages, more = {}) {
  const read = bookOf24(file, pages, { ...more, scan: true });
  const lined = pages.flatMap((p) => p.words.filter((w) => w[4] === 'NAME').flatMap((name) => readScanTable(p.words, name)).map((r) => ({ ...r, page: p.page })));
  const rows = lined.flatMap((r) => [r, ...(r.alts ?? []).map((name) => ({ ...r, name, sure: { ...r.sure, names: r.sure.alts } }))]);
  const cards = [];
  for (const page of pages) for (const size of page.words.filter((w) => /^(Small|Medium|Large)$/.test(w[4]))) {
    const mark = page.words.find((w) => /^\([SML]\)$/.test(w[4]) && Math.abs(midY(w) - midY(size)) < 15 && w[0] > size[0] && w[0] - size[2] < 60);
    if (!mark) continue;
    const at = (label) => page.words.filter((w) => w[4].replace('*', '') === label && midY(w) < midY(size) && midY(size) - midY(w) < 400 && w[0] > size[0]).sort(by((w) => w[0]))[0];
    const stats = {}, sure = {};
    for (const [label, key] of [['CONTROL', 'APL'], ['MOVE', 'move'], ['SAVE', 'save'], ['WOUNDS', 'wounds']]) {
      const head = at(label);
      const found = head ? page.words.filter((w) => Math.abs(midY(w) - midY(size)) < 22 && midX(w) > head[0] - 10 && midX(w) < head[2] + 10) : [];
      stats[key] = plain(text(found));
      sure[key] = sureOf(found.map((w) => w[6]));
    }
    const box = [size[0] - 20, size[1] - 20, size[0] + 900, size[3] + 20].map(Math.round);
    cards.push({ page: page.page, title: `NEMESIS - ${size[4].toUpperCase()}`, stats, sure, rows: rows.map((r) => ({ ...r })), actions: [], keywords: [], base: '', box, control: true, text: '' });
  }
  return { ...read, cards };
}

/** What a page has in large letters, line by line */
const headingsOf = (page) => piecesOf(page).filter((p) => high(p) > 40).map((p) => p[4].trim());
/**
 * The pages of the update log in a team's file, from the one headed "<TEAM>: UPDATE LOG" to the one headed "<TEAM> OPERATIVES", where
 * the team's own story begins, or to the end. They print CHANGES: what is struck out is gone, what is coloured is new, and a card can be
 * older than its log. So nothing is held against them here, and the editor looks into them before a rule is changed (README.md).
 */
export function logOf(pages) {
  const from = pages.findIndex((p) => headingsOf(p).some((h) => /UPDATE LOG$/.test(h)));
  if (from < 0) return [];
  const to = pages.findIndex((p, i) => i > from && headingsOf(p).some((h) => /\bOPERATIVES$/.test(h)));
  return pages.slice(from, to < 0 ? undefined : to).map((p) => p.page);
}

/** A file as the comparison wants it. `log` names the pages that were left out */
export function bookOf24(file, pages, more = {}) {
  const log = logOf(pages);
  const counted = pages.filter((p) => !log.includes(p.page));
  const read = readCards24(counted);
  const logged = pages.filter((p) => log.includes(p.page)).map((p) => ({ page: p.page, running: runningText(p, () => true, p.size[0] / 2) }));
  return { file, log, logged, ...read, pages: counted.map((p) => ({ page: p.page, running: runningText(p, () => true, p.size[0] / 2), pieces: piecesOf(p) })), ...more };
}
