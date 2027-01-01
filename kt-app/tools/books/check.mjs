// The whole-book check: holds every value of the cards in our data against the printed cards, and says what it could not compare.
//   node check.mjs kt24|kt18 [--data <pack>] [--team <id>] [--out <folder>] [--settled <file>] [--faults <file>] [--no-cuts]
// It mends nothing and proves nothing: a difference is a place for the editor's eye (README.md, "The whole-book check").
// Exit code: 0 no open difference, 1 there are differences, 2 it could not run whole.
// This file is the part all editions share: which fields count, the sum, what is settled, the lists. cards24.mjs and cards18.mjs read and compare.
// Importing it starts nothing and reads only the tables of who made the files (sources24.json, sources18.json).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BOOKS18, GIVEN18, UPDATES18, bookOf18, books18, compareTeam18, update18 } from './cards18.mjs';
import { BOOKS24, NO_TEAM24, OTHER24, bookOf24, bookOfNemesis, wordsOfReading, compareTeam24, compareUniversal24, inTexts24, partsOf24, textNumbers24 } from './cards24.mjs';

/** It could not do its work: exit code 2 */
export class Stop extends Error {}

// ---- Which fields of the pack count ----

/**
 * Every field of a pack stands in one of three lists, or the run ends with exit code 2: a new field is never left out in silence.
 * `values` says how many values hang on a place in the pack: an operative has its name, four stats, its base and its keyword line.
 */
export const FIELDS = {
  kt24: {
    values: { 'teams[].operatives[]': 7, 'teams[].operatives[].weapons[].profiles[]': 5, 'teams[].operatives[].abilities[].ap': 1, 'teams[].operatives[].options[].wounds': 1, 'teams[].rules[].ap': 1, 'teams[].equipment[].weapon.profiles[]': 5, 'universalEquipment[].weapon.profiles[]': 5 },
    compared: [
      'teams[].operatives[].name', 'teams[].operatives[].stats.APL', 'teams[].operatives[].stats.move', 'teams[].operatives[].stats.save', 'teams[].operatives[].stats.wounds', 'teams[].operatives[].baseSize', 'teams[].operatives[].keywords[]',
      ...['teams[].operatives[].weapons[]', 'teams[].equipment[].weapon', 'universalEquipment[].weapon'].flatMap((w) => [`${w}.name`, ...['name', 'atk', 'hit', 'dmg', 'crit', 'dmgText', 'wr[]'].map((f) => `${w}.profiles[].${f}`)]),
      'teams[].operatives[].abilities[].ap', 'teams[].operatives[].options[].wounds', 'teams[].rules[].ap',
    ],
    notMeasured: {
      'whether a weapon is ranged or melee': { why: 'the card shows it by a drawn sign', fields: ['teams[].operatives[].weapons[].type', 'teams[].equipment[].weapon.type', 'universalEquipment[].weapon.type'] },
      'the CP of ploys': { why: 'the cards print no price, the general rule sets 1CP', fields: ['teams[].ploys[].cp'] },
      'names of ploys, equipment, rules and choices': { why: 'not read', fields: ['teams[].ploys[].name', 'teams[].ploys[].kind', 'teams[].equipment[].name', 'teams[].rules[].name', 'teams[].operatives[].options[].name', 'universalEquipment[].name', 'teams[].operatives[].abilities[].name', 'teams[].operatives[].abilities[].kind', 'teams[].rules[].kind'] },
      'the wording of rules': { why: 'stays with the editor; numbers in it have a weaker list of their own, text-numbers.tsv', fields: ['teams[].ploys[].text', 'teams[].equipment[].text', 'teams[].rules[].text', 'teams[].operatives[].abilities[].text', 'teams[].operatives[].options[].text', 'universalEquipment[].text', 'weaponRules[].name', 'weaponRules[].text'] },
      'who may be in a team, and its archetypes': { why: 'stands in sentences', fields: ['teams[].composition', 'teams[].archetypes[]', 'teams[].operatives[].isLeader', 'teams[].operatives[].weapons[].isDefault'] },
      'the name and keyword of a team': { why: 'not read', fields: ['teams[].name', 'teams[].keyword'] },
    },
    notPrinted: [
      'id', 'edition', 'schemaVersion', 'title', 'source.kind', 'source.label', 'source.url', 'source.importedAt', 'source.files[]', 'factions[].id', 'factions[].name', 'factions[].description', 'factions[].portrait',
      'teams[].id', 'teams[].edition', 'teams[].factionId', 'teams[].description', 'teams[].portrait', 'teams[].operatives[].id', 'teams[].operatives[].portrait', 'teams[].operatives[].weapons[].id', 'teams[].operatives[].abilities[].id',
      'teams[].operatives[].options[].id', 'teams[].ploys[].id', 'teams[].equipment[].id', 'teams[].equipment[].category', 'teams[].equipment[].weapon.id', 'teams[].rules[].id', 'universalEquipment[].id', 'universalEquipment[].category', 'universalEquipment[].weapon.id',
      // The ids a choice had in an older pack, so that a saved roster finds it again: no book prints them
      'teams[].operatives[].options[].was[]',
    ],
  },
};

/** Kill Team 2018. Prices are another part: the points of models, levels and wargear stand in other tables */
FIELDS.kt18 = {
  // A weapon has the name that stands on the card; its lines have names of their own, most often the same
  // A model has its name, nine values, Max, its invulnerable save and its keyword line. Having no Max and no such save says something too, so both count always
  values: { 'teams[].operatives[]': 13, 'teams[].operatives[].weapons[]': 1, 'teams[].operatives[].weapons[].profiles[]': 6 },
  compared: [
    'teams[].operatives[].name', ...['M', 'WS', 'BS', 'S', 'T', 'W', 'A', 'Ld', 'Sv', 'inv'].map((k) => `teams[].operatives[].stats.${k}`), 'teams[].operatives[].max', 'teams[].operatives[].keywords[]',
    'teams[].operatives[].weapons[].name', ...['name', 'range', 'type', 'S', 'AP', 'APText', 'D'].map((k) => `teams[].operatives[].weapons[].profiles[].${k}`), 'teams[].operatives[].statText.A',
  ],
  notMeasured: {
    'points and prices': { why: 'they stand in tables of their own: a part of its own', fields: ['teams[].operatives[].cost', 'teams[].operatives[].weapons[].cost', 'teams[].equipment[].cost', 'teams[].operatives[].equipmentCosts'] },
    'whether a weapon is ranged or melee': { why: 'the word Melee in the column of the range is compared', fields: ['teams[].operatives[].weapons[].type'] },
    'who may be what, and who may carry what': { why: 'stands in sentences', fields: ['teams[].operatives[].specialisms[]', 'teams[].operatives[].equipmentIds[]', 'teams[].operatives[].isLeader', 'teams[].operatives[].weapons[].isDefault', 'teams[].operatives[].notes'] },
    'the wording of rules': { why: 'stays with the editor; of the abilities only the invulnerable save is read', fields: ['teams[].operatives[].abilities[].name', 'teams[].operatives[].abilities[].kind', 'teams[].operatives[].abilities[].text', 'teams[].operatives[].weapons[].profiles[].abilities', 'teams[].equipment[].name', 'teams[].equipment[].text', 'teams[].equipment[].category', 'teams[].rules[].name', 'teams[].rules[].kind', 'teams[].rules[].text'] },
    'the name of a team': { why: 'not read', fields: ['teams[].name'] },
  },
  notPrinted: [
    'id', 'edition', 'schemaVersion', 'title', 'source.kind', 'source.label', 'source.url', 'source.importedAt', 'source.files[]', 'factions[].id', 'factions[].name', 'factions[].description', 'factions[].portrait', 'teams[].id', 'teams[].edition', 'teams[].factionId', 'teams[].description', 'teams[].portrait',
    'teams[].operatives[].id', 'teams[].operatives[].portrait', 'teams[].operatives[].weapons[].id', 'teams[].operatives[].abilities[].id', 'teams[].equipment[].id', 'teams[].rules[].id',
  ],
  // The price of an item for one model has the item's id for its name
  named: /^(teams\[\]\.operatives\[\]\.equipmentCosts)\..+$/,
};

/** Goes through a value: `leaf(path)` for each value, `place(path)` for each object and each value */
function walk(value, path, leaf, place) {
  if (Array.isArray(value)) { for (const v of value) walk(v, `${path}[]`, leaf, place); return; }
  place(path);
  if (value && typeof value === 'object') { for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k, leaf, place); return; }
  leaf(path);
}

/** The fields of a pack that stand in no list */
export function unknownFields(pack, edition) {
  const { compared, notMeasured, notPrinted, named } = FIELDS[edition];
  const known = new Set([...compared, ...notPrinted, ...Object.values(notMeasured).flatMap((n) => n.fields)]);
  const out = new Set();
  walk(pack, '', (path) => { const field = named ? path.replace(named, '$1') : path; if (!known.has(field)) out.add(field); }, () => {});
  return [...out].sort();
}

/** How many values there are to compare, for each team, counted from the pack alone. It never sees a verdict */
export function expectedValues(pack, edition) {
  const { values } = FIELDS[edition];
  const count = (value, path) => { let n = 0; walk(value, path, () => {}, (p) => { n += values[p] ?? 0; }); return n; };
  const out = Object.fromEntries((pack.teams ?? []).map((t) => [t.id, count(t, 'teams[]')]));
  if (pack.universalEquipment?.length) out['universal equipment'] = count(pack.universalEquipment, 'universalEquipment');
  return out;
}

// ---- What the editor decided ----

const ROW = ['edition', 'at', 'site', 'book', 'file', 'page', 'who', 'why'];
/** The rows of settled.json or faults.json. A file that is missing or cannot be read stops the run: it never means "nothing settled" */
export function readRows(file) {
  let rows;
  try { rows = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Stop(`${file} could not be read: ${e.message}`); }
  if (!Array.isArray(rows)) throw new Stop(`${file} is no list`);
  rows.forEach((r, i) => { const gone = ROW.filter((k) => r?.[k] === undefined); if (gone.length) throw new Stop(`${file}, row ${i + 1} lacks ${gone.join(', ')}`); });
  return rows;
}

const fits = (row, line) => row.at === line.at && String(row.site) === String(line.site ?? '') && String(row.book) === String(line.book ?? '');

/** Every line gets its list: agreed, differs, settled, not compared. A row counts only while both values are as written */
export function judge(lines, { settled = [], faults = [], ours = [] } = {}) {
  const said = [];
  const places = new Map();
  for (const l of lines) places.set(l.at, [...(places.get(l.at) ?? []), l]);
  const out = lines.map((l) => {
    if (l.verdict !== 'differs') return { ...l, list: l.verdict === 'agrees' ? 'agreed' : 'not compared' };
    const row = settled.find((r) => fits(r, l));
    if (row) return { ...l, list: 'settled', who: row.who, why: row.why };
    const fault = faults.find((r) => fits(r, l));
    const our = ours.filter((r) => r.at === l.at || r.at.startsWith(`${l.at}/`));
    return { ...l, list: 'differs', marks: [...l.marks, ...(fault ? ['fault, seen'] : []), ...new Set(our.map((r) => `our list: ${r.seen}`))] };
  });
  for (const [name, rows] of [['settled', settled], ['faults', faults]]) for (const row of rows) {
    const here = places.get(row.at) ?? [];
    if (here.some((l) => l.verdict === 'differs' && fits(row, l))) continue;
    if (name === 'faults' && here.some((l) => l.verdict === 'agrees' && String(l.site) === String(row.book))) said.push(`faults: ${row.at} is mended, the row can go`);
    else if (here.some((l) => l.verdict === 'differs')) said.push(`${name}: ${row.at} no longer has the values of its row, so it is open again`);
    else said.push(`${name}: ${row.at} fits nothing, the row is no longer needed`);
  }
  return { lines: out, said };
}

// ---- The sum ----

const LISTS = ['agreed', 'differs', 'settled', 'not compared'];
/** What is wrong with the sum: agreed, differences, settled and not compared must together be what the pack holds, team by team */
export function wrongSums(lines, expected) {
  const out = [];
  const got = {};
  const seen = new Set();
  for (const l of lines) {
    if (!LISTS.includes(l.list)) out.push(`${l.at} ${l.what} is in no list`);
    got[l.team] = (got[l.team] ?? 0) + l.values;
    if (!l.values) continue;
    const key = `${l.at}\t${l.what}`;
    if (seen.has(key)) out.push(`${l.at} (${l.what}) was counted twice`);
    seen.add(key);
  }
  for (const team of new Set([...Object.keys(expected), ...Object.keys(got)])) if ((got[team] ?? 0) !== (expected[team] ?? 0)) out.push(`${team}: the pack holds ${expected[team] ?? 0} values, the lists ${got[team] ?? 0}`);
  return out;
}

export const exitCode = ({ problems, lines }) => (problems.length ? 2 : lines.some((l) => l.list === 'differs') ? 1 : 0);

// ---- The lists ----

const clean = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ');
const COLUMNS = {
  differs: ['edition', 'team', 'operative', 'what', 'site value', 'book value', 'book file', 'PDF page', 'sureness', 'mark', 'path in the pack', 'number'],
  'not compared': ['edition', 'team', 'operative', 'what', 'reason', 'values', 'site value', 'book file', 'PDF page', 'path in the pack', 'number'],
  agreed: ['edition', 'team', 'operative', 'what', 'site value', 'book value', 'book file', 'PDF page', 'mark', 'path in the pack'],
  settled: ['edition', 'team', 'operative', 'what', 'site value', 'book value', 'book file', 'PDF page', 'path in the pack', 'who', 'why'],
};
const CELLS = {
  differs: (l) => [l.edition, l.team, l.operative, l.what, l.site, l.book, l.file, l.page, l.sure ?? 'printed text', l.marks.join('; '), l.at, l.number],
  'not compared': (l) => [l.edition, l.team, l.operative, l.what, l.reason, l.values, l.site, l.file, l.page, l.at, l.number],
  agreed: (l) => [l.edition, l.team, l.operative, l.what, l.site, l.book, l.file, l.page, l.marks.join('; '), l.at],
  settled: (l) => [l.edition, l.team, l.operative, l.what, l.site, l.book, l.file, l.page, l.at, l.who, l.why],
};
export const asTable = (lines, list) => `${[COLUMNS[list], ...lines.filter((l) => l.list === list).map((l) => CELLS[list](l))].map((row) => row.map(clean).join('\t')).join('\n')}\n`;

export function countsOf(lines, pack, edition, expected) {
  const sum = (some) => Object.fromEntries(LISTS.map((list) => [list, some.filter((l) => l.list === list).reduce((n, l) => n + l.values, 0)]));
  const by = (some, f) => { const out = {}; for (const l of some) out[f(l)] = (out[f(l)] ?? 0) + l.values; return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))); };
  const open = lines.filter((l) => l.list === 'differs');
  const ploys = (pack.teams ?? []).flatMap((t) => t.ploys ?? []);
  return {
    edition, 'data of': pack.source?.importedAt ?? null, values: Object.values(expected).reduce((a, b) => a + b, 0), ...sum(lines),
    'lines of difference': open.length, 'lines not compared': lines.filter((l) => l.list === 'not compared').length, 'only on the page (not in the sum)': open.filter((l) => !l.values && l.marks.includes('only on the page')).length,
    'differences by mark': Object.fromEntries([...new Set(open.flatMap((l) => l.marks.map((m) => m.replace(/^our list:.*/, 'our list'))))].sort().map((m) => [m, open.filter((l) => l.marks.some((x) => x.replace(/^our list:.*/, 'our list') === m)).length])),
    'not compared, values by reason': by(lines.filter((l) => l.list === 'not compared'), (l) => l.reason.replace(/".*"/, '...').replace(/in \S+\.pdf$/, 'in the file of the team').replace(/: .*/, '').replace(/ of 0\.\d+ only/, ' below the limit')),
    ...(edition === 'kt24' ? { 'names that agree but for a word of the team\'s name': by(lines.filter((l) => l.teamWord && l.list === 'agreed'), (l) => l.team) } : {}),
    'not measured': Object.fromEntries(Object.entries(FIELDS[edition].notMeasured).map(([kind, n]) => [kind, n.why])), ...(edition === 'kt24' ? { 'ploys with another price than 1CP': ploys.filter((p) => p.cp !== 1).length, ploys: ploys.length } : {}),
    teams: Object.fromEntries(Object.keys(expected).map((id) => [id, { values: expected[id], ...sum(lines.filter((l) => l.team === id)) }])),
  };
}

// ---- For the eye ----

export const SECTIONS = [
  ['Numbers, rules and bases', 'Values the page prints otherwise.'],
  ['Keywords', 'Named is what stands on one side only. The whole line is one value.'],
  ['Names', 'The line was found by a near name.'],
  ['Spelling only', 'A hyphen, a space, an "and", an accent or a plural. No wrong number.'],
  ['Label only', 'One side has a word in brackets, such as (melee), and the other has not.'],
  ['Only on the page', 'The page has it, the site has not.'],
  ['Not read', 'The card was found, this value on it was not read. Not a difference: look at the page.'],
];
/** Kill Team 2018: a name can be joined by hand, and a weapon can stand on our cards under another name */
export const SECTIONS18 = SECTIONS.map(([name, says]) => [name, { Names: 'Our name is not the one in the book.', 'Only on the page': 'The page has it, the site has not, or has it under another name: look for it before it is called missing.' }[name] ?? says]);
const sectionOf = (l) => {
  const has = (m) => l.marks.includes(m);
  if (l.list !== 'differs') return 6;
  if (has('only on the page')) return 5;
  if (l.what === 'keywords') return 1;
  return has('label') ? 4 : has('spelling') ? 3 : has('near name') || /(^|: )name( on the card)?$/.test(l.what) || l.what.startsWith('name of') ? 2 : 0;
};
/** What is shown, in its order: the same difference in one team stands once, with every operative and a cut of each */
export function groupsOf(lines) {
  const groups = new Map();
  for (const l of lines) {
    if (!l.page || !(l.box || l.parts) || !(l.list === 'differs' || (l.list === 'not compared' && /^(not read|read with)/.test(l.reason)))) continue;
    const key = [sectionOf(l), l.team, l.what, l.site, l.book, l.reason ?? ''].join('\t');
    if (!groups.has(key)) groups.set(key, { section: sectionOf(l), members: [] });
    groups.get(key).members.push(l);
  }
  return [...groups.values()].map((g, i) => ({ g, i })).sort((a, b) => a.g.section - b.g.section || a.i - b.i).map(({ g }) => g);
}

/** Gives every entry its number. A place that had one in `given` keeps it, a new one gets the next that was never used */
export function numbered(groups, given = {}) {
  const numbers = { ...given };
  let next = Math.max(0, ...Object.values(numbers));
  for (const l of groups.flatMap((g) => g.members)) l.number = numbers[`${l.at} | ${l.what}`] ??= ++next;
  return numbers;
}

// ---- The run ----

const HERE = import.meta.dirname;
/** Who made each file, known by its bytes: looked at by a person, never guessed by the tool */
export const SOURCES = JSON.parse(readFileSync(join(HERE, 'sources24.json'), 'utf8'));
export const SOURCES18 = JSON.parse(readFileSync(join(HERE, 'sources18.json'), 'utf8'));
const ROOT = resolve(HERE, '../../..');
const WORKSPACE = process.env.KTDASH_WORKSPACE ?? 'G:/Claude Code Environment';
const BOOKS = process.env.KTDASH_BOOKS ?? 'J:/40k/Warhammer 40,000/Kill Team all editions';
const TEXTS = process.env.KTDASH_BOOKS_TEXT ?? join(WORKSPACE, 'books-text');
const PYTHON = join(WORKSPACE, 'books-env/venv/Scripts/python.exe');
const USE = 'Use node check.mjs kt24|kt18 [--data <pack>] [--team <id>] [--out <folder>] [--settled <file>] [--faults <file>] [--no-cuts].';
/** All that main() needs of an edition: where its data and PDFs are, and the functions of its own file */
const EDITIONS = {
  kt24: {
    data: 'data/kt24-ktdash.json', pdfs: 'Kill Team 2024', ours: ['kt24-models.json', 'kt24-texts.json'], others: OTHER24, noTeam: NO_TEAM24, teams: Object.keys(BOOKS24), parts: partsOf24,
    open: openPdfs, book: bookOf24, scanned: (name, pages) => bookOfNemesis(name, pages.map((p) => ({ ...p, words: wordsOfReading(p.segments) }))), textNumbers: textNumbers24, inTexts: inTexts24,
  },
  // All pages are taken from books-text: a third of them are pictures
  kt18: { data: 'data/kt18-battlescribe.json', ours: ['kt18-models.json', 'kt18-texts.json'], teams: Object.keys(BOOKS18), open: openBooks },
};

export function argumentsOf(argv) {
  const [edition, ...rest] = argv;
  if (!EDITIONS[edition]) throw new Stop(`Which edition? ${USE}`);
  const out = { edition, cuts: true };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--no-cuts') { out.cuts = false; continue; }
    const key = rest[i].replace(/^--/, '');
    if (!['data', 'team', 'out', 'settled', 'faults', 'pdfs'].includes(key) || !rest[i].startsWith('--') || rest[i + 1] === undefined) throw new Stop(`I do not know "${rest[i]}". ${USE}`);
    out[key] = rest[++i];
  }
  return out;
}

/**
 * Where the lists may go: never inside a repository, except in the folders made for them. A link on the way is followed first, and a
 * folder that is not there yet counts as part of the one it would stand in. Gives the real path
 */
export function safeOut(path, allowed) {
  const real = (p) => (existsSync(p) ? realpathSync.native(p) : dirname(p) === p ? p : join(real(dirname(p)), basename(p)));
  const out = real(resolve(path));
  const made = new Set(allowed.map((p) => real(resolve(p)).toLowerCase()));
  for (let at = out; ; at = dirname(at)) {
    if (existsSync(join(at, '.git'))) throw new Stop(`The lists never go into a repository: ${out} is inside ${at}`);
    if (made.has(at.toLowerCase()) || dirname(at) === at) return out;
  }
}

/** What the books have and the pack has not at all: nothing of it can stand on a list */
export const missingIn = (pack, teams, edition = 'kt24') => [...teams.filter((id) => !pack.teams.some((t) => t.id === id)), ...(edition !== 'kt24' || pack.universalEquipment?.length ? [] : ['the universal equipment'])];

/** A Python part, by its full path, its input closed, with a limit of time. Anything but exit code 0 stops the run */
function python(script, args, minutes) {
  const run = spawnSync(PYTHON, ['-I', '-X', 'utf8', join(HERE, script), ...args], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: minutes * 60_000, maxBuffer: 1 << 26 });
  if (run.error || run.status !== 0) throw new Stop(`${script} ${run.error?.code === 'ETIMEDOUT' ? `took longer than ${minutes} minutes` : `failed: ${run.error?.message ?? run.stderr.trim()}`}`);
  return run.stdout.trim().split('\n').at(-1);
}

const FAN = 'only a fan-made file';
const unmarked = (name) => `nobody has said who made ${name}: it is not used (README.md, "Who made the files")`;

/**
 * The files as the comparison asks for them, by a part of their name. What is missing or there twice is a problem, never a silence.
 * `makerOf(name)` says who made a file: what agrees with a fan's file is no proof, so nothing is compared with one, and a file
 * without a mark is a problem, also when no team needs it.
 */
export function makeLibrary(names, load, pack, makerOf = () => undefined) {
  const shelf = new Map();
  const problems = names.filter((n) => !['publisher', 'fan'].includes(makerOf(n))).map(unmarked);
  const nothing = (file) => ({ file, cards: [], tables: [], actions: [], pages: [], strange: [] });
  const empty = (part, problem) => { problems.push(problem); return { ...nothing(part), problem }; };
  return {
    pack, problems, files: shelf,
    book(part) {
      if (!shelf.has(part)) {
        const fit = names.filter((n) => n.toLowerCase().includes(part));
        const maker = fit.length === 1 && makerOf(fit[0]);
        if (fit.length !== 1) shelf.set(part, empty(part, fit.length ? `two files for one team: ${fit.join(' and ')}` : `no file for "${part}"`));
        else shelf.set(part, maker === 'publisher' ? load(fit[0]) : { ...nothing(fit[0]), problem: maker === 'fan' ? FAN : unmarked(fit[0]) });
      }
      return shelf.get(part);
    },
  };
}

/** What an edition's own file does: the lines of a team, and of what belongs to no team */
const COMPARE = { kt24: { team: compareTeam24, universal: (pack, library) => compareUniversal24(pack.universalEquipment, library) }, kt18: { team: compareTeam18, universal: () => [] } };

/** Compares a pack with a library. No file is read or written here: the tests call it with invented cards, and with a comparison that loses a line */
export function compareAll(pack, edition, library, { team, settled, faults, ours, compare = COMPARE[edition] } = {}) {
  const unknown = unknownFields(pack, edition);
  if (unknown.length) throw new Stop(`The pack has fields that stand in no list of check.mjs: ${unknown.join(', ')}`);
  const teams = pack.teams.filter((t) => !team || t.id === team);
  if (!teams.length) throw new Stop(`There is no team ${team}`);
  const lines = teams.flatMap((t) => compare.team(t, library));
  if (!team) lines.push(...compare.universal(pack, library));
  const whole = expectedValues(pack, edition);
  const expected = team ? { [team]: whole[team] } : whole;
  const mine = (rows = []) => rows.filter((r) => r.edition === undefined || (r.edition === edition && (!team || r.at.startsWith(`teams/${team}/`) || r.at.startsWith(`teams/${team}#`))));
  const judged = judge(lines, { settled: mine(settled), faults: mine(faults), ours });
  const order = new Map([...judged.lines.map((l) => l.team)].sort().map((t, i) => [t, i]));
  const sorted = judged.lines.map((l, i) => ({ l, i })).sort((a, b) => order.get(a.l.team) - order.get(b.l.team) || a.i - b.i).map(({ l }) => l);
  return { lines: sorted, said: judged.said, expected, problems: [...wrongSums(sorted, expected), ...library.problems] };
}

/** The files of Kill Team 2024: PDFs of a folder, read for their words, and two from the books. { library, paths, close } */
function openPdfs({ about, args, pack, edition }) {
  const pdfs = args.pdfs ?? join(WORKSPACE, about.pdfs);
  if (!existsSync(pdfs)) throw new Stop(`The PDFs are not there: ${pdfs}`);
  const store = join(WORKSPACE, 'books-check/_words', edition);
  const names = readdirSync(pdfs).filter((f) => /\.pdf$/i.test(f)).sort();
  const paths = new Map(names.map((n) => [n, join(pdfs, n)]));
  const others = new Map();
  for (const [part, other] of Object.entries(about.others)) {
    // One missing is named by the library, like every other file
    for (const found of globSync(other.path, { cwd: BOOKS })) { const name = found.split(/[\\/]/).at(-1); paths.set(name, join(BOOKS, found)); others.set(name, other); if (!name.toLowerCase().includes(part)) throw new Stop(`${name} does not hold "${part}"`); }
  }
  python('words.py', [store, pdfs, ...[...others.keys()].filter((n) => !others.get(n).scan).map((n) => paths.get(n))], 10);
  const load = (name) => {
    const other = others.get(name);
    if (!other?.scan) return about.book(name, JSON.parse(readFileSync(join(store, name.replace(/\.pdf$/i, '.json')), 'utf8')).pages, { mark: other?.mark });
    return about.scanned(name, other.pages.map((page) => {
      const file = join(TEXTS, other.scan, `p${String(page).padStart(4, '0')}.json`);
      if (!existsSync(file)) throw new Stop(`The book as text is not there: ${file}`);
      const segments = JSON.parse(readFileSync(file, 'utf8'));
      return { page, size: [Math.max(...segments.map((s) => s[2])) + 50, Math.max(...segments.map((s) => s[3])) + 50], segments };
    }));
  };
  // A file is known by its bytes, not by its name: a new version of a file has to be looked at too
  const bytesOf = (name) => JSON.parse(others.get(name)?.scan ? readFileSync(join(TEXTS, others.get(name).scan, 'pages.jsonl'), 'utf8').split('\n')[0] : readFileSync(join(store, name.replace(/\.pdf$/i, '.json')), 'utf8')).sha256;
  const makers = new Map([...paths.keys()].map((name) => { const sha256 = bytesOf(name); return [name, SOURCES.find((s) => s.sha256 === sha256)?.maker]; }));
  const library = makeLibrary([...paths.keys()], load, pack, (name) => makers.get(name));
  return { library, paths, close() {
    const parts = about.parts();
    for (const name of names.filter((n) => !parts.some((p) => n.toLowerCase().includes(p)))) {
      const known = about.noTeam.find(([part]) => name.toLowerCase().includes(part.toLowerCase()));
      const { cards } = load(name);
      console.log(`given to no team: ${name}, ${cards.length} cards${known ? ` (${known[1]})` : ''}`);
    }
  } };
}

/** The pages of a book as read.py left them, with the sha256 of the PDF they were read from. A page that is not there stops the run */
export function readBook(folder, name, listed) {
  if (!existsSync(listed.path)) throw new Stop(`The PDF is not there: ${listed.path}`);
  if (statSync(listed.path).size !== listed.bytes) throw new Stop(`The PDF is another than the one that was read: ${listed.path}. Read it again with read.py (README.md, "Run")`);
  const about = existsSync(join(folder, 'pages.jsonl')) ? readFileSync(join(folder, 'pages.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  const how = new Map(about.map((p) => [p.page, p]));
  const pages = Array.from({ length: listed.pages }, (_, i) => i + 1).map((page) => {
    const file = join(folder, `p${String(page).padStart(4, '0')}.json`);
    if (!how.has(page) || !existsSync(file)) throw new Stop(`${name}, page ${page} is not read: ${file}`);
    return { page, scanned: how.get(page).method !== 'text layer', pieces: JSON.parse(readFileSync(file, 'utf8')) };
  });
  return { sha256: about.at(-1)?.sha256, pages };
}

/** The books of Kill Team 2018, by their folder in books-text, with the publisher's updates written over them */
function openBooks({ edition, pack }) {
  const all = JSON.parse(readFileSync(join(TEXTS, 'books.json'), 'utf8'));
  const list = (Array.isArray(all) ? all : all.books ?? Object.values(all)).filter((b) => b?.edition === edition || b?.path?.includes('Kill Team 2018'));
  const nameOf = (b) => b.path.split(/[\\/]/).at(-1).replace(/\.pdf$/i, '');
  const paths = new Map(), read = new Map();
  const names = [...new Set([...books18(), ...[...UPDATES18, ...GIVEN18].map((u) => u.file)])];
  for (const name of names) {
    const listed = list.find((b) => nameOf(b) === name);
    if (!listed) continue;
    read.set(name, readBook(join(TEXTS, edition, name), name, listed));
    paths.set(`${name}.pdf`, listed.path);
  }
  return { library: makeLibrary18(names, (name) => read.get(name), SOURCES18, pack), paths, close() {} };
}

/** The same promises as makeLibrary: a book that is missing or has no mark is a problem, and a fan's book proves nothing */
export function makeLibrary18(names, read, sources, pack) {
  const problems = [], files = new Map();
  const makerOf = (name) => sources.find((s) => s.sha256 === read(name)?.sha256)?.maker;
  for (const name of names) {
    const maker = makerOf(name);
    const problem = !read(name) ? `no book "${name}"` : maker === 'publisher' ? undefined : maker === 'fan' ? FAN : unmarked(`${name}.pdf`);
    if (problem && problem !== FAN) problems.push(problem);
    files.set(name, problem ? { name, pdf: `${name}.pdf`, sheets: [], tables: [], strange: [], problem } : bookOf18(name, read(name).pages));
  }
  problems.push(...update18((name) => files.get(name), (name) => (files.get(name)?.problem ? undefined : read(name)?.pages)));
  return { pack, problems, files, book: (name) => files.get(name) ?? { name, pdf: `${name}.pdf`, sheets: [], tables: [], strange: [], problem: `no book "${name}"` } };
}

function main(argv) {
  const start = performance.now();
  const args = argumentsOf(argv);
  const { edition } = args;
  const about = EDITIONS[edition];
  const out = safeOut(args.out ?? join(WORKSPACE, 'books-check', edition), [join(WORKSPACE, 'books-check'), join(WORKSPACE, 'wt/_scratch')]);
  const plan = join(WORKSPACE, 'Planning/book-check');
  const settled = readRows(args.settled ?? join(plan, 'settled.json'));
  const faults = readRows(args.faults ?? join(plan, 'faults.json'));
  const dataFile = resolve(args.data ?? join(ROOT, about.data));
  if (!existsSync(dataFile)) throw new Stop(`The data is not there: ${dataFile}`);
  const pack = JSON.parse(readFileSync(dataFile, 'utf8'));
  const ours = about.ours.flatMap((f) => JSON.parse(readFileSync(join(ROOT, 'kt-app/scripts/import', f), 'utf8'))).flatMap((r) => [r.at ?? []].flat().map((at) => ({ at, seen: r.seen })));
  if (!existsSync(PYTHON)) throw new Stop(`Python is not there: ${PYTHON}`);

  const { library, paths, close } = about.open({ about, args, pack, edition });
  const result = compareAll(pack, edition, library, { team: args.team, settled, faults, ours });
  const { lines, problems } = result;

  const counts = countsOf(lines, pack, edition, result.expected);
  // Numbers in sentences are counted apart: they are not in the sum
  const some = pack.teams.filter((t) => !args.team || t.id === args.team);
  const said = about.textNumbers ? some.map((t) => about.textNumbers(t, library)) : [];
  if (about.inTexts) counts['actions with a price that only a text of ours names (not in the sum)'] = some.flatMap((t) => about.inTexts(t, library));
  if (about.inTexts) counts['pages of update logs, left out'] = Object.fromEntries([...library.files.values()].filter((b) => b.log?.length).map((b) => [b.file, `${b.log[0]} to ${b.log.at(-1)}`]).sort());
  const unread = [...library.files.values()].filter((b) => b.sheets && b.strange.length);
  if (unread.length) counts['stat headings without values (not in the sum)'] = Object.fromEntries(unread.map((b) => [b.name, b.strange.map((s) => `page ${s.page}: ${s.what}`)]));
  if (about.textNumbers) counts['numbers in texts (not in the sum)'] = { looked: said.reduce((n, s) => n + s.numbers, 0), named: said.reduce((n, s) => n + s.lines.length, 0) };
  mkdirSync(join(out, 'cuts'), { recursive: true });
  // Only what an earlier run of this tool drew
  for (const f of readdirSync(join(out, 'cuts'))) if (/^\d{4}\.png$/.test(f)) rmSync(join(out, 'cuts', f));
  const groups = groupsOf(lines);
  const known = join(out, 'numbers.json');
  writeFileSync(known, `${JSON.stringify(numbered(groups, existsSync(known) ? JSON.parse(readFileSync(known, 'utf8')) : {}), null, 1)}\n`);
  writeFileSync(join(out, 'differences.tsv'), asTable(lines, 'differs'));
  writeFileSync(join(out, 'not-compared.tsv'), asTable(lines, 'not compared'));
  writeFileSync(join(out, 'agreed.tsv'), asTable(lines, 'agreed'));
  writeFileSync(join(out, 'settled.tsv'), asTable(lines, 'settled'));
  if (about.textNumbers) writeFileSync(join(out, 'text-numbers.tsv'), `${[['edition', 'team', 'text', 'number on the site', 'words around it', 'update log'], ...said.flatMap((s) => s.lines)].map((r) => r.map(clean).join('\t')).join('\n')}\n`);
  writeFileSync(join(out, 'counts.json'), `${JSON.stringify(counts, null, 1)}\n`);
  if (args.cuts) {
    const job = join(out, 'cuts.json');
    const partsOf = (l) => (l.parts ?? [l.head, l.box].filter(Boolean).map((box) => ({ file: l.file, page: l.page, box }))).map((p) => ({ ...p, pdf: paths.get(p.file) }));
    writeFileSync(job, JSON.stringify({ edition, counts, sections: edition === 'kt18' ? SECTIONS18 : SECTIONS, groups: groups.map((g) => ({ section: g.section, members: g.members.map((l) => ({ number: l.number, cut: `${String(l.number).padStart(4, '0')}.png`, team: l.team, operative: l.operative, what: l.what, site: l.site, book: l.book, reason: l.reason, marks: l.marks, at: l.at, file: l.file, page: l.page, parts: partsOf(l) })) })) }));
    python('cuts.py', [job, out], 10);
  }

  for (const s of result.said) console.log(s);
  if (!args.team) {
    for (const id of missingIn(pack, about.teams, edition)) console.log(`the pack lacks ${id}, and the books have it: nothing of it is on a list`);
    close();
  }
  for (const p of problems) console.error(`PROBLEM: ${p}`);
  console.log(`${edition}: ${counts.values} values. ${counts.agreed} agreed, ${counts.differs} differ (${counts['lines of difference']} lines), ${counts.settled} settled, ${counts['not compared']} NOT COMPARED (${counts['lines not compared']} lines). ${out}`);
  console.log(`${((performance.now() - start) / 1000).toFixed(0)} seconds`);
  return exitCode(result);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) {
    console.error(e instanceof Stop ? e.message : e.stack);
    process.exitCode = 2;
  }
}
