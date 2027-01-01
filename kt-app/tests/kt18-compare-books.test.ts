// tools/books/cards18.mjs reads the datasheets of Kill Team 2018 from the pieces of a page and holds our data against them. It must never
// say "agrees" about a value it did not read at its place. Every model and page here is invented; faction ids and book names are
// real only because the tool finds a book by them. No book is needed.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const reader = await import(new URL('../tools/books/cards18.mjs', import.meta.url).href);
const check = await import(new URL('../tools/books/check.mjs', import.meta.url).href);

type Piece = [number, number, number, number, string, number | null];
type Line = { team: string; operative: string; what: string; at: string; site: string; book: string; list: string; reason?: string; marks: string[]; values: number; file?: string; page?: number; parts?: object[] };
type Stat = (string | null)[];
type Sheet = { title: string; rows: [string | [string, string], Stat][]; faction?: string; keywords?: string; abilities?: string[]; own?: Gun[]; noMax?: boolean };
type Gun = [name: string, range: string, type: string, S: string, AP: string, D: string] | [over: string];

const X = { M: 940, WS: 1090, BS: 1245, S: 1395, T: 1547, W: 1697, A: 1847, Ld: 1998, Sv: 2150, Max: 2310 };
/** A piece whose middle lies at x */
const mid = (x: number, y: number, t: string, high = 31, sure: number | null = null): Piece => [x - t.length * 10, y - high / 2, x + t.length * 10, y + high / 2, t, sure];
const left = (x: number, y: number, t: string, high = 44, sure: number | null = null): Piece => [x, y - high / 2, x + t.length * 20, y + high / 2, t, sure];

/** A weapon table with the measures of the books: its name, range, type, S, AP and D each under its heading */
function guns(rows: Gun[], y: number, title = ''): Piece[] {
  const out: Piece[] = title ? [left(308, y - 80, title, 50)] : [];
  out.push(left(306, y, 'WEAPON', 45), left(862, y, 'RANGE', 45), left(1097, y, 'TYPE', 45), mid(1545, y, 'S', 45), mid(1695, y, 'AP', 45), mid(1845, y, 'D', 45), left(1972, y, 'ABILITIES', 45));
  let at = y + 90;
  for (const [name, range, type, S, AP, D] of rows) {
    out.push(left(308, at, name, 35));
    if (range === undefined) { out.push(left(872, at, 'When attacking with this weapon, choose one of the profiles below.', 44)); at += 85; continue; }
    if (range) out.push(left(872, at, range, 35));
    if (type) out.push(left(1097, at, type, 35));
    if (S) out.push(mid(1545, at, S));
    if (AP) out.push(mid(1695, at, AP));
    if (D) out.push(mid(1845, at, D));
    out.push(mid(1980, at, '-', 3));
    at += 85;
  }
  return out;
}
/** A datasheet at the height y: heading, rows, abilities, faction and keywords */
function sheet(s: Sheet, y = 660): Piece[] {
  const out: Piece[] = [mid(1690, y - 145, s.title, 90), left(327, y, 'NAME', 48)];
  for (const [h, x] of Object.entries(X)) if (!(s.noMax && h === 'Max')) out.push(mid(x, y, h, 48));
  let at = y + 110;
  for (const [name, stats] of s.rows) {
    if (Array.isArray(name)) out.push(left(326, at - 28, name[0], 40), left(326, at + 28, name[1], 40)); else out.push(left(326, at, name, 40));
    Object.values(X).forEach((x, i) => { const v = stats[i]; if (v) out.push(mid(x, at, v, v === '-' ? 4 : 31)); });
    at += 110;
  }
  out.push(left(325, at, 'This model is armed with a boat hook.', 46));
  at += 120;
  if (s.own) { out.push(...guns(s.own, at)); at += 90 + 85 * s.own.length + 60; }
  out.push(left(325, at, 'ABILITIES', 42));
  for (const t of s.abilities ?? ['Steady: Re-roll nothing.']) { out.push(left(883, at, t, 46)); at += 58; }
  out.push(left(325, at + 40, 'SPECIALISTS', 42), left(883, at + 40, 'Leader, Scout', 46), left(325, at + 120, 'FACTION KEYWORD', 42), left(883, at + 120, s.faction ?? 'ORKS', 46), left(325, at + 200, 'KEYWORDS', 42), left(883, at + 200, s.keywords ?? 'HARBOUR, KEEPER', 46));
  return out;
}
const KEEP: Stat = ['5"', '3+', '4+', '4', '4', '1', '2', '7', '4+', '-'];
const KEEPER: Sheet = { title: 'HARBOUR KEEPER', rows: [['Harbour Keeper', KEEP]] };
const HOOK: Gun = ['Boat hook', 'Melee', 'Melee', 'User', '-1', 'D3'];
const GUNS: Gun[] = [['Flare pistol', '12"', 'Pistol 1', '4', '0', '1'], ['Oil thrower'], ['- Standard', '24"', 'Rapid Fire 1', '7', '-3', '1'], ['- Supercharge', '24"', 'Rapid Fire 1', '8', '-3', '2'], HOOK];
const page = (n: number, ...pieces: Piece[][]) => ({ page: n, scanned: false, pieces: pieces.flat() });
const lists = (rows = GUNS, y = 2400) => guns(rows, y, 'WEAPONS');

const gun = (name: string, range: number | null, type: string, S: string, AP: number, D: string, profile = name): Record<string, unknown> => ({ name: profile, range, type, S, AP, D });
const weapon = (id: string, name: string, profiles: Record<string, unknown>[]) => ({ id, name, cost: 0, type: 'ranged', profiles, isDefault: true });
const keeper = () => ({
  id: 'K', name: 'Harbour Keeper', stats: { M: 5, WS: 3, BS: 4, S: 4, T: 4, W: 1, A: 2, Ld: 7, Sv: 4 } as Record<string, number>, keywords: ['HARBOUR', 'KEEPER'], cost: 5, specialisms: [], equipmentIds: [], portrait: '', abilities: [] as object[],
  weapons: [weapon('F', 'Flare pistol', [gun('Flare pistol', 12, 'Pistol 1', '4', 0, '1')]), weapon('O', 'Oil thrower', [gun('Oil thrower - standard', 24, 'Rapid Fire 1', '7', -3, '1'), gun('Oil thrower - supercharge', 24, 'Rapid Fire 1', '8', -3, '2')]), weapon('H', 'Boat hook', [gun('Boat hook', null, 'Melee', 'User', -1, 'D3')])] as { id: string; name: string; profiles: Record<string, unknown>[] }[],
});
type Model = ReturnType<typeof keeper> & { max?: number };
const changed = (f: (o: Model) => void): Model => { const o = keeper(); f(o); return o; };
const team = (operatives: object[], id = 'orks', name = 'Orks') => ({ id, edition: 'kt18', factionId: 'X', name, portrait: '', operatives, equipment: [], rules: [] });
const pack = (...teams: object[]) => ({ id: 'p', edition: 'kt18', schemaVersion: 1, teams });
const CORE = 'Kill Team - Core Manual (errata v1.0)', ELITES = 'Kill Team - Elites (Bookmarked & ToC)', PARIAH = 'Pariah Nexus', COMMANDERS = 'Commanders - Rule Book (Bookmarked)';
type Pages = { page: number; scanned: boolean; pieces: Piece[] }[];

function library(data: object, books: Record<string, Pages>, maker: (name: string) => string | undefined = () => 'publisher') {
  const names = [...reader.books18(), ...new Set(reader.UPDATES18.map((u: { file: string }) => u.file))] as string[];
  const all = Object.fromEntries(names.map((n) => [n, { sha256: n, pages: books[n] ?? [] }]));
  return check.makeLibrary18(names, (n: string) => all[n], names.map((n) => ({ sha256: n, maker: maker(n) })), data);
}
/** The updates find nothing to change in an invented book: that alone is no matter here */
const compared = (data: object, books: Record<string, Pages>, maker?: (n: string) => string | undefined) => { const lib = library(data, books, maker); const r = check.compareAll(data, 'kt18', lib); return { lines: r.lines as Line[], problems: (r.problems as string[]).filter((p) => !/nothing in the book to change|not found on the page/.test(p)) }; };
const one = (op: object, ...pages: Pages) => { const r = compared(pack(team([op])), { [CORE]: pages }); assert.deepEqual(r.problems, []); return r.lines; };
const open = (lines: Line[]) => lines.filter((l) => l.list !== 'agreed');
const brief = (lines: Line[]) => open(lines).map((l) => [l.what, l.list, l.site, l.book, ...l.marks]);
const find = (lines: Line[], what: string) => { const l = lines.find((x) => x.what === what); assert.ok(l, `no "${what}" among ${lines.map((x) => x.what).join(', ')}`); return l; };
const sheetPage = (s: Partial<Sheet> = {}, rows = GUNS) => page(1, sheet({ ...KEEPER, ...s }), lists(rows));

describe('Kill Team 2018 data against the books', () => {
  test('the same values agree, each as a line of its own, and the sum comes out', () => {
    const lines = one(keeper(), sheetPage());
    assert.deepEqual(brief(lines), []);
    assert.equal(lines.reduce((n, l) => n + l.values, 0), 13 + 3 + 4 * 6);
  });

  test('one value differs: each of the nine, Max, each of a weapon line; that place alone is named', () => {
    const faults: [string, string, string, (o: Model) => void][] = [
      ['M', '6"', '5"', (o) => { o.stats.M = 6; }], ['WS', '4+', '3+', (o) => { o.stats.WS = 4; }], ['BS', '3+', '4+', (o) => { o.stats.BS = 3; }], ['S', '5', '4', (o) => { o.stats.S = 5; }], ['T', '3', '4', (o) => { o.stats.T = 3; }], ['W', '2', '1', (o) => { o.stats.W = 2; }], ['A', '1', '2', (o) => { o.stats.A = 1; }], ['Ld', '8', '7', (o) => { o.stats.Ld = 8; }], ['Sv', '3+', '4+', (o) => { o.stats.Sv = 3; }], ['Max', '2', '-', (o) => { o.max = 2; }],
      ['Flare pistol: range', '18"', '12"', (o) => { o.weapons[0].profiles[0].range = 18; }], ['Flare pistol: type', 'Pistol 2', 'Pistol 1', (o) => { o.weapons[0].profiles[0].type = 'Pistol 2'; }], ['Flare pistol: S', '5', '4', (o) => { o.weapons[0].profiles[0].S = '5'; }], ['Flare pistol: AP', '-1', '0', (o) => { o.weapons[0].profiles[0].AP = -1; }], ['Flare pistol: D', 'D3', '1', (o) => { o.weapons[0].profiles[0].D = 'D3'; }], ['Boat hook: range', '1"', 'Melee', (o) => { o.weapons[2].profiles[0].range = 1; }],
      ['Oil thrower, Oil thrower - supercharge: S', '7', '8', (o) => { o.weapons[1].profiles[1].S = '7'; }],
    ];
    for (const [what, site, book, f] of faults) assert.deepEqual(brief(one(changed(f), sheetPage())), [[what, 'differs', site, book]], what);
  });

  test('a value is found by its place: where one is missing its neighbour does not take its place, and it never agrees', () => {
    const without = (i: number): Stat => KEEP.map((v, n) => (n === i ? null : v));
    for (const [i, what] of ['M', 'WS', 'BS', 'S', 'T', 'W', 'A', 'Ld', 'Sv', 'Max'].entries()) assert.deepEqual(brief(one(keeper(), sheetPage({ rows: [['Harbour Keeper', without(i)]] }))).map((l) => l.slice(0, 2)), [[what, 'not compared']], what);
    assert.deepEqual(brief(one(keeper(), sheetPage({}, [['Flare pistol', '12"', 'Pistol 1', '', '0', '1'], ...GUNS.slice(1)]))).map((l) => l.slice(0, 2)), [['Flare pistol: S', 'not compared']]);
    assert.equal(find(one(keeper(), sheetPage({ noMax: true })), 'Max').reason, 'the page prints no Max');
  });

  test('a dash that a picture gives as a sure 1 is no 1: it is a third as high as its row. On a printed page the height says nothing', () => {
    const low = (p: Piece[]) => p.map((q) => (q[4] === '-' && q[0] > 2200 ? [q[0], q[1], q[2], q[1] + 11, '1', 0.93] as Piece : q));
    const scan = { page: 1, scanned: true, pieces: low([...sheet(KEEPER), ...lists()]) };
    for (const max of [undefined, 1]) assert.equal(find(one(changed((o) => { o.max = max; }), scan), 'Max').list, 'not compared', String(max));
    assert.equal(find(one(changed((o) => { o.max = 1; }), { page: 1, scanned: false, pieces: scan.pieces.map((q) => [...q.slice(0, 5), null] as unknown as Piece) }), 'Max').list, 'agreed');
  });

  test('headings read as one piece have no places: the columns come from the values of all rows together, or nothing is compared', () => {
    const joined = (rows: Sheet['rows']) => {
      const pieces = [...sheet({ ...KEEPER, rows }), ...lists()], y = 660;
      const rest = pieces.filter((p) => !(Math.abs((p[1] + p[3]) / 2 - y) < 5 && p[4] !== 'NAME'));
      return { page: 1, scanned: true, pieces: [...rest, [930, y - 24, 2340, y + 24, 'M WS BS S T W A Ld Sv Max', 0.98] as Piece] };
    };
    const mate: Sheet['rows'][0] = ['Mate', ['6"', '4+', '4+', '3', '3', '1', '1', '6', '5+', '2']];
    const stats = (rows: Sheet['rows'], op = keeper()) => brief(one(op, joined(rows))).filter(([w]) => !/only on the page/.test(w));
    assert.deepEqual(stats([['Harbour Keeper', KEEP], mate]), []);
    // One value of the row is missing: the column is there by the other row, and nothing moves over
    assert.deepEqual(stats([['Harbour Keeper', KEEP.map((v, i) => (i === 5 ? null : v))], mate]).map((l) => l.slice(0, 2)), [['W', 'not compared']]);
    // Missing in every row: nine columns for ten headings, so nobody can say which is which
    const lone = one(keeper(), joined([['Harbour Keeper', KEEP.map((v, i) => (i === 5 ? null : v))]]));
    assert.ok(lone.every((l) => l.list === 'not compared'), JSON.stringify(brief(lone)));
  });

  test('a heading that a picture gives wrongly is found by the even distance of its neighbours', () => {
    for (const [h, t] of [['BS', 'ES'], ['M', ''], ['Max', 'MRX'], ['Ld', 'L.d'], ['W', 'w']]) {
      const pieces = [...sheet(KEEPER), ...lists()].flatMap((p) => (p[4] === h && p[1] < 700 ? (t ? [[p[0], p[1], p[2], p[3], t, 0.8] as Piece] : []) : [p]));
      assert.deepEqual(brief(one(keeper(), { page: 1, scanned: true, pieces })).filter(([w]) => w !== 'Max'), [], h);
    }
  });

  test('the headings of a weapon table on a picture: a box far too wide, and a D that was not read', () => {
    const scan = (f: (p: Piece) => Piece[]) => ({ page: 1, scanned: true, pieces: [...sheet(KEEPER), ...lists()].flatMap((p) => (p[1] > 2300 ? f(p) : [p])) });
    assert.deepEqual(brief(one(keeper(), scan((p) => (p[4] === 'S' ? [[p[0], p[1], p[2] + 130, p[3], 'S', 0.97]] : [p])))), []);
    assert.deepEqual(brief(one(keeper(), scan((p) => (p[4] === 'D' ? [] : [p])))), []);
  });

  test('AP and D that a picture gives as one piece are two values; a name beside which no value was read is said', () => {
    const near = (p: Piece, x: number) => p[1] > 2400 && p[1] < 2500 && Math.abs((p[0] + p[2]) / 2 - x) < 20;
    const pieces = [...sheet(KEEPER), ...lists()];
    const glued = pieces.flatMap((p) => (near(p, 1845) ? [] : near(p, 1695) ? [[1680, p[1], 1860, p[3], '-4D6', 1] as Piece] : [p]));
    const melta = changed((o) => { o.weapons[0].profiles[0].AP = -4; o.weapons[0].profiles[0].D = 'D6'; });
    assert.deepEqual(brief(one(melta, { page: 1, scanned: true, pieces: glued })), []);
    const row = pieces.find((p) => p[4] === '- Standard') as Piece;
    const bare = pieces.filter((p) => p[1] < row[1] - 20 || p[1] > row[1] + 20 || p[0] < 800);
    const lines = brief(one(keeper(), { page: 1, scanned: false, pieces: bare }));
    assert.deepEqual(lines.filter((l) => l[0] === 'a line of the list whose values were not read').map((l) => [l[1], l[3]]), [['not compared', '- Standard']]);
  });

  test('a printed page to which a picture was read as well: its own text counts alone', () => {
    const p = sheetPage();
    const ghost = p.pieces.filter((q) => q[1] > 2300).map((q) => [q[0], q[1] + 30, q[2], q[3] + 30, q[4] === '4' ? '9' : q[4], 0.99] as Piece);
    assert.deepEqual(brief(one(keeper(), { ...p, pieces: [...p.pieces, ...ghost] })), []);
  });

  test('no Ballistic Skill is stored as 0 and shown as a dash: that is what the page prints', () => {
    const rows: Sheet['rows'] = [['Harbour Keeper', KEEP.map((v, i) => (i === 2 ? '-' : v))]];
    assert.deepEqual(brief(one(changed((o) => { o.stats.BS = 0; }), sheetPage({ rows }))), []);
    assert.deepEqual(brief(one(keeper(), sheetPage({ rows }))), [['BS', 'differs', '4+', '-']]);
  });

  test('a shield that gives the save, said in two sentences, is a condition; of two saves that always hold the better one counts', () => {
    const save = (t: string[], inv?: number) => find(one(changed((o) => { if (inv) o.stats.inv = inv; }), sheetPage({ abilities: t })), 'invulnerable save');
    assert.equal(save(['Buoy: A model armed with a shield floats. In addition, it has a 4+ invulnerable save.']).list, 'not compared');
    assert.equal(save(['Faith: Models with this ability have a 6+ invulnerable save.', 'Lamp: This model has a 4+ invulnerable save.'], 4).list, 'agreed');
  });

  test('a small heading over some lines of a table is no part of the next name; a sub-line with its full name is the same line', () => {
    const rows: Gun[] = [['Harbour Keeper', '', '', '', '', ''], ...GUNS.slice(0, 1), ['Oil thrower'], ['- Standard oil thrower', '24"', 'Rapid Fire 1', '7', '-3', '1'], ['- Oil thrower (supercharge)', '24"', 'Rapid Fire 1', '8', '-3', '2'], HOOK];
    assert.deepEqual(brief(one(keeper(), sheetPage({}, rows))), []);
  });

  test('labels: "shooting" for "ranged" and "long" for "long range" are the same line, and say so; a plural is no second line', () => {
    const rows: Gun[] = [...GUNS, ['Lance (ranged)', '18"', 'Assault 3', '4', '-3', '1'], ['Whaler'], ['- Long range', '15"', 'Assault 2', '4', '0', '1'], ['Flare pistols', '12"', 'Pistol 1', '4', '0', '1']];
    const op = changed((o) => { o.weapons.push(weapon('L', 'Lance', [gun('Lance', 18, 'Assault 3', '4', -3, '1', 'Lance (shooting)')]), weapon('W', 'Whaler', [gun('Whaler', 15, 'Assault 2', '4', 0, '1', 'Whaler (3. long)')])); });
    assert.deepEqual(brief(one(op, sheetPage({}, rows))), [['Lance, Lance (shooting): name', 'differs', 'Lance (shooting)', 'Lance (ranged)', 'label'], ['Whaler, Whaler (3. long): name', 'differs', 'Whaler (3. long)', 'Whaler - Long range', 'label']]);
  });

  test("a guest's table is not taken with the lists of the next faction, and a line that another faction of the same list has is not missing", () => {
    const guest = page(1, sheet({ title: 'GUEST', rows: [['Guest', KEEP]], faction: 'ORKS, DRUKHARI', own: [HOOK] }));
    const others = page(2, sheet({ title: 'PILOT', rows: [['Pilot', KEEP]], faction: 'NECRONS' }), guns([['Star lamp', '9"', 'Pistol 1', '4', '0', '1']], 2400, 'WEAPONS'));
    const op = changed((o) => { o.name = 'Guest'; o.weapons = o.weapons.slice(2); });
    assert.deepEqual(brief(compared(pack(team([op])), { [CORE]: [guest, others] }).lines), []);
    const two = (second: object[]) => brief(compared(pack(team([keeper()], 'adeptus-astartes', 'Adeptus Astartes'), team(second, 'deathwatch', 'Deathwatch')), { [PARIAH]: [sheetPage({ faction: 'ADEPTUS ASTARTES' }, [...GUNS, ['Star lamp', '9"', 'Pistol 1', '4', '0', '1']])] }).lines).map((l) => l[0]);
    assert.deepEqual(two([changed((o) => { o.weapons.push(weapon('S', 'Star lamp', [gun('Star lamp', 9, 'Pistol 1', '4', 0, '1')])); })]), ['a line of the shared list that only the other faction has']);
    assert.deepEqual(two([keeper()]), ['weapon line only on the page', 'weapon line only on the page']);
  });

  test('the cards of Rogue Trader print no faction: they count for its two teams', () => {
    const r = compared(pack(team([keeper()], 'gellerpox-infected', 'Gellerpox Infected')), { 'Rogue Trader Cards': [sheetPage({ faction: '' })] });
    assert.equal(find(r.lines, 'W').list, 'agreed');
    assert.equal(find(one(keeper(), sheetPage({ faction: '' })), 'whole model').list, 'not compared', 'in any other book a sheet without a faction is nobody\'s');
  });

  test("a sheet of a named man is not another model's, though its row bears that name", () => {
    const named = changed((o) => { o.id = 'N'; o.name = 'Anna Keel'; o.stats.Sv = 3; });
    const plainOne = changed((o) => { o.name = 'Captain'; });
    const books = { [ELITES]: [sheetPage({ title: 'ANNA KEEL', rows: [['Captain', KEEP.map((v, i) => (i === 8 ? '3+' : v))]] })], [CORE]: [sheetPage({ title: 'CAPTAIN', rows: [['Captain', KEEP]] })] };
    assert.deepEqual(brief(compared(pack(team([plainOne, named])), books).lines), []);
  });

  test('a reading below the limit is not compared; a lost inch sign is no difference', () => {
    const scan = (t: string, sure: number) => ({ page: 1, scanned: true, pieces: [...sheet(KEEPER), ...lists()].map((q) => (q[4] === '5"' ? [q[0], q[1], q[2], q[3], t, sure] as Piece : q)) });
    assert.match(find(one(keeper(), scan('5"', 0.5)), 'M').reason!, /sureness of 0.50/);
    assert.equal(find(one(keeper(), scan('5', 0.95)), 'M').list, 'agreed');
    assert.equal(find(one(keeper(), scan('6', 0.95)), 'M').list, 'differs');
  });

  test('a name on two lines is read from top to bottom, and two rows of one name are not compared', () => {
    const op = changed((o) => { o.name = 'Harbour Keeper Gunner'; });
    const rows: Sheet['rows'] = [['Harbour Keeper', KEEP], [['Harbour Keeper', 'Gunner'], KEEP]];
    assert.deepEqual(brief(one(op, sheetPage({ rows }))).filter(([w]) => w !== 'model only on the page'), []);
    const twice = one(keeper(), sheetPage({ rows: [['Harbour Keeper', KEEP], ['Harbour Keeper', KEEP]] }));
    assert.match(find(twice, 'WS').reason!, /two rows of this table have the same name/);
  });

  test("the name of a row together with its sheet, and a name with a word more, less or other", () => {
    const at = (name: string, row: string, title = 'HARBOUR KEEPER') => brief(one(changed((o) => { o.name = name; }), sheetPage({ title, rows: [[row, KEEP], ['Other', KEEP]] }))).filter(([w]) => w !== 'model only on the page').map((l) => [l[0], l[1], l.at(-1)]);
    assert.deepEqual(at('Harbour Keeper Boatswain', 'Boatswain'), []);
    assert.deepEqual(at('Harbour-Keeper Boatswain', 'Boatswain'), [['name', 'differs', 'spelling']]);
    assert.deepEqual(at('Harbour Keeper Boatswein', 'Boatswain'), [['name', 'differs', 'near name']]);
    for (const name of ['Old Harbour Keeper Boatswain Ancient', 'Keeper']) assert.equal(at(name, 'Boatswain')[0][1], 'not compared', name);
  });

  test('the newest book of the faction counts, for the weapon lines too; an older one only for what it lacks', () => {
    const old = sheetPage({ rows: [['Harbour Keeper', KEEP.map((v, i) => (i === 5 ? '3' : v))]] }, [...GUNS.slice(0, 4), ['Boat hook', 'Melee', 'Melee', 'User', '-2', 'D3'], ['Old lamp', '6"', 'Grenade D6', '3', '0', '1']]);
    const op = changed((o) => { o.weapons.push(weapon('L', 'Old lamp', [gun('Old lamp', 6, 'Grenade D6', '3', 0, '1')])); });
    const r = compared(pack(team([op])), { [ELITES]: [sheetPage()], [CORE]: [old] });
    assert.deepEqual(brief(r.lines), []);
    assert.deepEqual([find(r.lines, 'W').file, find(r.lines, 'Old lamp: S').file, find(r.lines, 'Old lamp: S').marks], [`${ELITES}.pdf`, `${CORE}.pdf`, ['line of an older book']]);
  });

  test("another faction's sheet does not count, but for Adeptus Astartes in a Deathwatch team", () => {
    assert.equal(find(one(keeper(), sheetPage({ faction: 'DRUKHARI' })), 'whole model').values, 13 + 3 + 4 * 6);
    const r = (own: string) => compared(pack(team([keeper()], 'deathwatch', 'Deathwatch')), { [PARIAH]: [sheetPage({ faction: 'ADEPTUS ASTARTES', rows: [['Harbour Keeper', KEEP.map((v, i) => (i === 5 ? '3' : v))]] }), { ...sheetPage({ faction: own }), page: 2 }] }).lines;
    assert.equal(find(r('DEATHWATCH'), 'W').list, 'agreed', 'his own sheet before the other');
    assert.equal(find(r('NECRONS'), 'W').list, 'differs');
  });

  test('weapon lines: one only in the book and a model only in the book are on the list; one only on the site is not compared', () => {
    const op = changed((o) => { o.weapons.pop(); o.weapons.push(weapon('Z', 'Anchor', [gun('Anchor', null, 'Melee', 'x2', -3, '3')])); });
    const lines = one(op, sheetPage({ rows: [['Harbour Keeper', KEEP], ['Cabin Boy', KEEP]] }));
    assert.deepEqual(brief(lines), [['Anchor', 'not compared', '', ''], ['model only on the page', 'differs', '', 'HARBOUR KEEPER / Cabin Boy', 'only on the page'], ['weapon line only on the page', 'differs', '', 'Boat hook | Melee | Melee | User | -1 | D3', 'only on the page']]);
  });

  test('a weapon that lacks one of its lines is named for that model, though another model has it whole; a model that stands twice is named', () => {
    const half = changed((o) => { o.id = 'B'; o.name = 'Mate'; o.weapons[1].profiles.pop(); });
    const rows: Sheet['rows'] = [['Harbour Keeper', KEEP], ['Mate', KEEP]];
    const both = (second: object) => brief(compared(pack(team([keeper(), second])), { [CORE]: [sheetPage({ rows })] }).lines);
    assert.deepEqual(both(half), [['Oil thrower: a line only on the page', 'differs', '', 'Oil thrower - Supercharge | 24" | Rapid Fire 1 | 8 | -3 | 2', 'only on the page']]);
    assert.deepEqual(both({ ...half, weapons: keeper().weapons }), []);
    assert.deepEqual(both({ ...keeper(), id: 'B' }).map((l) => [l[0], l[1], l.at(-1)]), [['name', 'differs', 'twice on the site'], ['model only on the page', 'differs', 'only on the page']]);
  });

  test("a weapon made of two is held against its own lines alone: what they lack is not taken from the single weapon", () => {
    const rows: Gun[] = [...GUNS, ['Combi-thrower'], ['- Flare pistol', '12"', 'Pistol 1', '4', '0', '1'], ['- Oil thrower', '24"', 'Rapid Fire 1', '7', '-3', '1']];
    const op = changed((o) => { o.weapons.push(weapon('C', 'Combi-thrower', [gun('x', 12, 'Pistol 1', '4', 0, '1', 'Flare pistol'), gun('x', 24, 'Rapid Fire 1', '7', -3, '1', 'Oil thrower - standard'), gun('x', 24, 'Rapid Fire 1', '8', -3, '2', 'Oil thrower - supercharge')])); });
    assert.deepEqual(brief(one(op, sheetPage({}, rows))), [['Combi-thrower, Oil thrower - supercharge', 'not compared', '', '']]);
    const short = changed((o) => { o.weapons[1].profiles.pop(); });
    assert.deepEqual(brief(one(short, sheetPage({}, rows))).map((l) => l[0]), ['Oil thrower: a line only on the page', 'weapon line only on the page', 'weapon line only on the page']);
  });

  test('a model that is missing is named though another has nearly its name, also one of two Boss Nobs', () => {
    const sheets = [page(1, sheet({ title: 'PRIMARIS CAPTAIN', rows: [['Primaris Captain', KEEP]] }), sheet({ title: 'PRIMARIS CHAPLAIN', rows: [['Primaris Chaplain', KEEP]] }, 1900)), page(2, sheet({ title: 'ORK BOY', rows: [['Boss Nob', KEEP]] }), sheet({ title: 'NOB', rows: [['Boss Nob', KEEP]] }, 1900), lists(GUNS, 3100))];
    const named = (...names: string[]) => brief(compared(pack(team(names.map((n, i) => changed((o) => { o.id = String(i); o.name = n; })))), { [CORE]: sheets }).lines).map((l) => l[3]);
    assert.deepEqual(named('Primaris Captain', 'Primaris Chaplain', 'Boss Nob (Boyz)', 'Boss Nob (Nobs)'), []);
    assert.deepEqual(named('Primaris Captain', 'Boss Nob (Boyz)'), ['PRIMARIS CHAPLAIN / Primaris Chaplain', 'NOB / Boss Nob']);
  });

  test('not compared: a value no such cell can hold, and two lines of one table with the same name', () => {
    const rows: Sheet['rows'] = [['Harbour Keeper', KEEP.map((v, i) => (i === 4 ? 'O' : v))]];
    assert.deepEqual(brief(one(keeper(), sheetPage({ rows }))).map((l) => l.slice(0, 2)), [['T', 'not compared']]);
    const twice = brief(one(keeper(), sheetPage({}, [...GUNS, ['Flare pistol', '12"', 'Pistol 1', '9', '0', '1']])));
    assert.deepEqual(twice.find((l) => l[0] === 'Flare pistol: S')?.[1], 'not compared');
  });

  test('a part of a combined weapon that the book lacks is not taken from the single weapon', () => {
    const op = changed((o) => { o.weapons.push(weapon('C', 'Combi-thrower', [gun('x', 24, 'Rapid Fire 1', '7', -3, '1', 'Oil thrower'), gun('x', 12, 'Pistol 1', '4', 0, '1', 'Flare pistol')])); });
    assert.deepEqual(brief(one(op, sheetPage({}, [...GUNS, ['Combi-thrower'], ['- Oil thrower', '24"', 'Rapid Fire 1', '7', '-3', '1']]))), [['Combi-thrower, Flare pistol', 'not compared', '', '']]);
  });

  test('an update whose words or whose row is not found is a problem of the run', () => {
    const missed = reader.update18((name: string) => (name === CORE ? { sheets: [], tables: [] } : undefined), () => []);
    const rows = [...reader.UPDATES18, ...reader.GIVEN18].filter((u: { book: string }) => u.book === CORE);
    assert.ok(rows.length === 6 && missed.length === 6 && missed.every((m: string) => m.includes('nothing in the book to change')), missed.join());
  });

  test('"Blue Keepers instead have ...": the save of that row, and no condition for the others', () => {
    const abilities = 'Lamp: This model has an invulnerable save of 4+. Blue Keepers instead have an invulnerable save of 5+. Pairs of Small Keepers instead have an invulnerable save of 6+.';
    const names = ['Harbour Keeper', 'Blue Keeper', 'Pair of Small Keepers'];
    assert.deepEqual(names.map((n) => reader.saveOf(abilities, n, names.filter((o) => o !== n))).map((r) => [r.save, r.condition]), [['4', undefined], ['5', undefined], ['6', undefined]]);
  });

  test('"PSYKER (Lamp Sorcerer only)" in a line of capitals is his alone: a wrong one on the others is named, and a missing one is his', () => {
    const rows: Sheet['rows'] = [['Harbour Keeper', KEEP], ['Lamp Sorcerer', KEEP]];
    const sheets = { [CORE]: [sheetPage({ rows, keywords: 'HARBOUR, PSYKER (Lamp Sorcerer only), KEEPER' })] };
    const both = (...keywords: string[][]) => brief(compared(pack(team(keywords.map((k, i) => changed((o) => { o.id = String(i); o.name = String(rows[i][0]); o.keywords = k; })))), sheets).lines).map((l) => [l[0], l[2], l[3]]);
    assert.deepEqual(both(['HARBOUR', 'KEEPER'], ['HARBOUR', 'PSYKER', 'KEEPER']), []);
    assert.deepEqual(both(['HARBOUR', 'PSYKER', 'KEEPER'], ['HARBOUR', 'KEEPER']), [['keywords', 'PSYKER', '-'], ['keywords', '-', 'PSYKER']]);
  });

  test('the name of a weapon on the card: another one is named, for a weapon of one line and of several; our names for several weapons together agree', () => {
    const on = (name: string, i: number, rows = GUNS) => brief(one(changed((o) => { o.weapons[i].name = name; }), sheetPage({}, rows)));
    assert.deepEqual(on('Star sword', 2), [['Star sword: name on the card', 'differs', 'Star sword', 'Boat hook']]);
    assert.deepEqual(on('Star sword', 1).filter((l) => l[0] === 'Star sword: name on the card'), [['Star sword: name on the card', 'differs', 'Star sword', 'Oil thrower']]);
    assert.deepEqual(on('Boat hok', 2), [['Boat hok: name on the card', 'differs', 'Boat hok', 'Boat hook', 'near name']]);
    for (const same of ['Boat hooks', 'Two boat hooks', 'Pair of Boat hooks']) assert.deepEqual(on(same, 2), [], same);
    const two = (name: string) => brief(one(changed((o) => { o.weapons = [weapon('G', name, [gun('x', 6, 'Grenade D6', '3', 0, '1', 'Fog grenade'), gun('x', 6, 'Grenade 1', '6', -1, 'D3', 'Salt grenade')])] as never; }), sheetPage({}, [['Fog grenade', '6"', 'Grenade D6', '3', '0', '1'], ['Salt grenade', '6"', 'Grenade 1', '6', '-1', 'D3']])));
    assert.deepEqual(two('Fog and salt grenades'), []);
    assert.deepEqual(two('Fog and star grenades').map((l) => [l[1], l[2], l[3]]), [['differs', 'Fog and star grenades', 'Fog grenade + Salt grenade']]);
    assert.deepEqual(two('Fog grenade').map((l) => [l[1], l[2], l[3]]), [['differs', 'Fog grenade', 'Fog grenade + Salt grenade']], 'named after one of its two lines');
    assert.deepEqual(on('Boat hook and', 2).map((l) => l[1]), ['not compared']);
    assert.deepEqual(two('Grenades').map((l) => [l[0], l[1]]), [['Grenades: name on the card', 'not compared']]);
    assert.deepEqual(on('Boat hook and bell', 2).map((l) => l.slice(0, 2)), [['Boat hook and bell: name on the card', 'not compared']], 'the bell has no line');
  });

  test('a line of ours without values that bears the name of its weapon: both names are counted once', () => {
    const lines = one(changed((o) => { o.weapons[1].profiles.unshift(gun('Oil thrower', 0, '-', '-', 0, '-')); }), sheetPage()); // `one` sees that the sum comes out
    assert.deepEqual([brief(lines), lines.reduce((n, l) => n + l.values, 0)], [[], 13 + 3 + 5 * 6]);
  });

  test("the grav-cannon: the newer book's short name is meant, and its value decides", () => {
    const op = (range: number) => changed((o) => { o.weapons.push(weapon('G', 'Grav-cannon and grav-amp', [gun('Grav-cannon and grav-amp', range, 'Heavy 4', '5', -3, '1')])); });
    const line = (name: string, range: string) => [...GUNS, [name, range, 'Heavy 4', '5', '-3', '1']] as Gun[];
    const r = (range: number) => compared(pack(team([op(range)], 'adeptus-astartes', 'Adeptus Astartes')), { [PARIAH]: [sheetPage({ faction: 'ADEPTUS ASTARTES' }, line('Grav-cannon', '30"'))], [ELITES]: [sheetPage({ faction: 'ADEPTUS ASTARTES' }, line('Grav-cannon and grav-amp', '24"'))] }).lines;
    assert.deepEqual(brief(r(30)), [['Grav-cannon and grav-amp: name', 'differs', 'Grav-cannon and grav-amp', 'Grav-cannon', 'other name']]);
    assert.deepEqual(brief(r(24)).filter((l) => /range/.test(String(l[0]))), [['Grav-cannon and grav-amp: range', 'differs', '24"', '30"']]);
  });

  test('a line of an older book is not taken while the newer one has an unused line whose name begins ours', () => {
    const op = changed((o) => { o.weapons.push(weapon('G', 'Star lamp and mirror', [gun('Star lamp and mirror', 24, 'Heavy 4', '5', -3, '1')])); });
    const r = (newer: string) => brief(compared(pack(team([op])), { [ELITES]: [sheetPage({}, [...GUNS, [newer, '30"', 'Heavy 4', '5', '-3', '1']])], [CORE]: [sheetPage({}, [...GUNS, ['Star lamp and mirror', '24"', 'Heavy 4', '5', '-3', '1']])] }).lines);
    const [line] = r('Star lamp').filter((l) => String(l[0]).startsWith('Star lamp and mirror'));
    assert.deepEqual(line.slice(0, 2), ['Star lamp and mirror', 'not compared']);
    assert.deepEqual(r('Moon lamp').map((l) => l[0]), ['weapon line only on the page'], 'another name: the older book gives the line, and it agrees');
  });

  test('"line of an older book" stands only where the line is from another book than the datasheet', () => {
    const op = changed((o) => { o.weapons.push(weapon('L', 'Old lamp', [gun('Old lamp', 6, 'Grenade D6', '4', 0, '1')])); });
    const second = page(2, sheet({ title: 'DOCK HAND', rows: [['Dock Hand', KEEP]] }), lists([['Old lamp', '6"', 'Grenade D6', '3', '0', '1']]));
    const r = compared(pack(team([op])), { [CORE]: [sheetPage(), second] });
    assert.deepEqual([find(r.lines, 'Old lamp: S').list, find(r.lines, 'Old lamp: S').marks], ['differs', []]);
  });

  test('a save that always holds beside one under a condition: a card without any differs', () => {
    const abilities = ['Halo: This model has a 4+ invulnerable save. If it is armed with a shield, it has a 3+ invulnerable save instead.'];
    const save = (inv?: number) => { const l = find(one(changed((o) => { if (inv) o.stats.inv = inv; }), sheetPage({ abilities })), 'invulnerable save'); return [l.list, l.site, l.book]; };
    assert.deepEqual([save(4)[0], save(3)[0]], ['agreed', 'not compared']);
    assert.deepEqual([save(), save(5)], [['differs', '-', '4+'], ['differs', '5+', '4+']]);
  });

  test('the cut of a keyword line shows that line, however long the datasheet is', () => {
    const abilities = Array.from({ length: 24 }, (_, i) => 'Lamp ' + i + ': A long sentence about nothing at all.');
    const p = page(1, sheet({ ...KEEPER, abilities }));
    const line = find(one(changed((o) => { o.keywords = ['HARBOUR']; }), p), 'keywords') as unknown as { box: number[] };
    const at = p.pieces.find((x) => x[4] === 'KEYWORDS') as Piece;
    assert.ok(line.box[1] < at[1] && line.box[3] > at[3], JSON.stringify([line.box, at]));
  });

  test('a Move of 12 is not one of 10, and 1 not 11', () => {
    for (const [site, book] of [[12, '10"'], [10, '12"'], [1, '11"'], [6, '6"-'] ] as [number, string][]) {
      const rows: Sheet['rows'] = [['Harbour Keeper', KEEP.map((v, i) => (i === 0 ? book : v))]];
      assert.notEqual(find(one(changed((o) => { o.stats.M = site; }), sheetPage({ rows })), 'M').list, 'agreed', site + ' ' + book);
    }
  });

  test('a page that is not read, a PDF that is gone and one of another size stop the run', () => {
    const top = mkdtempSync(join(tmpdir(), 'read-'));
    try {
      const pdf = join(top, 'b.pdf'), folder = join(top, 'b');
      writeFileSync(pdf, '12345'); mkdirSync(folder);
      writeFileSync(join(folder, 'pages.jsonl'), '{"page":1,"method":"text layer","sha256":"S"}\n{"page":2,"method":"ocr","sha256":"S"}\n');
      writeFileSync(join(folder, 'p0001.json'), '[]'); writeFileSync(join(folder, 'p0002.json'), '[]');
      const listed = { path: pdf, bytes: 5, pages: 2 };
      assert.deepEqual(check.readBook(folder, 'b', listed), { sha256: 'S', pages: [{ page: 1, scanned: false, pieces: [] }, { page: 2, scanned: true, pieces: [] }] });
      assert.throws(() => check.readBook(folder, 'b', { ...listed, pages: 3 }), /page 3 is not read/);
      assert.throws(() => check.readBook(folder, 'b', { ...listed, bytes: 6 }), /another than the one that was read/);
      assert.throws(() => check.readBook(folder, 'b', { ...listed, path: pdf + 'x' }), /is not there/);
      rmSync(join(folder, 'p0002.json'));
      assert.throws(() => check.readBook(folder, 'b', listed), /page 2 is not read/);
    } finally { rmSync(top, { recursive: true, force: true }); }
  });

  // Elites gives keywords to datasheets that other books print. The titles have to be the real ones, all else is invented
  const DRUK = 'drukhari', GIVING: Pages[0] = { page: 24, scanned: false, pieces: [left(900, 1000, 'EXISTING DATASHEETS', 40)] };
  const given = (title: string, keywords: string[], print = 'HARBOUR, KEEPER', book = CORE) => find(compared(pack(team([changed((o) => { o.name = title; o.keywords = keywords; })], DRUK, 'Drukhari')), { [book]: [sheetPage({ title: title.toUpperCase(), rows: [[title, KEEP]], faction: 'DRUKHARI', keywords: print })], [ELITES]: [GIVING] }).lines, 'keywords');
  test('a keyword that one page gives to a datasheet of another book: with it the card agrees, without it that keyword is named with its page', () => {
    for (const [title, keyword, book] of [['Kabalite Warrior', 'KABAL', CORE], ['Archon', 'KABAL', COMMANDERS], ['Wych', 'WYCH CULT', CORE], ['Succubus', 'WYCH CULT', COMMANDERS], ['Haemonculus', 'HAEMONCULUS COVEN', COMMANDERS]]) {
      const has = given(title, ['HARBOUR', 'KEEPER', keyword], undefined, book), lacks = given(title, ['HARBOUR', 'KEEPER'], undefined, book);
      assert.deepEqual([has.list, has.marks], ['agreed', ['keyword given on another page']], title);
      assert.deepEqual([lacks.list, lacks.site, lacks.book, lacks.file, lacks.page], ['differs', '-', keyword, `${ELITES}.pdf`, 24], title);
      assert.deepEqual(lacks.parts!.map((p) => (p as { page: number }).page), [1, 1, 24], 'the cut shows the sheet, its keyword line and the page that gives the keyword');
    }
  });

  test('a given keyword is given to its own datasheets alone, and is no second one where the book prints it already', () => {
    assert.deepEqual([given('Incubus', ['HARBOUR', 'KEEPER', 'KABAL'])].map((l) => [l.list, l.site, l.book]), [['differs', 'KABAL', '-']]);
    assert.deepEqual([given('Wych', ['HARBOUR', 'KEEPER', 'WYCH CULT', 'KABAL'])].map((l) => [l.list, l.site, l.book]), [['differs', 'KABAL', '-']]);
    assert.deepEqual([given('Wych', ['HARBOUR', 'KEEPER', 'WYCH CULT'], 'HARBOUR, KEEPER, WYCH CULT')].map((l) => [l.list, l.book]), [['agreed', 'HARBOUR, KEEPER, WYCH CULT']]);
    assert.equal(given('Wych', ['WYCH CULT'], '').list, 'not compared', 'where the keyword line was not read, a given keyword alone proves nothing');
    const other = given('Wych', ['HARBOUR', 'WYCH CULT']);
    assert.deepEqual([other.list, other.book, other.file, other.page], ['differs', 'KEEPER', `${CORE}.pdf`, 1], 'what the datasheet itself prints is named with the page of the datasheet');
  });

  // Each page seen as a picture. Whoever changes a row changes this test, with the page that says so
  test('the keywords given on another page, row by row; a row whose datasheet or words are not found is a problem of the run', () => {
    assert.deepEqual(reader.GIVEN18.map((g: Record<string, string>) => [g.book, g.sheet, g.keyword, g.file, g.page].join(' | ')), [
      `${CORE} | Kabalite Warrior | KABAL | ${ELITES} | 24`, `${COMMANDERS} | Archon | KABAL | ${ELITES} | 24`, `${CORE} | Wych | WYCH CULT | ${ELITES} | 24`, `${COMMANDERS} | Succubus | WYCH CULT | ${ELITES} | 24`, `${COMMANDERS} | Haemonculus | HAEMONCULUS COVEN | ${ELITES} | 24`,
    ]);
    const missed = (reader.update18((name: string) => (name === COMMANDERS || name === CORE ? { sheets: [], tables: [] } : undefined), () => []) as string[]).filter((m) => m.startsWith(ELITES));
    assert.equal(missed.length, 5, missed.join());
    const silent = (reader.update18(() => ({ sheets: [{ title: 'ARCHON', rows: [] }], tables: [] }), () => [{ page: 24, pieces: [] }]) as string[]).filter((m) => /Archon: its words were not found/.test(m));
    assert.equal(silent.length, 1, 'the words are gone from the page');
  });

  test('a line of the shared list that a model has under his own table is not "only on the page"; where only the beginning of the name fits it is on the second list', () => {
    const own: Gun[] = [['Bell staff (shooting)', '18"', 'Assault 3', '4', '-3', '1'], ['Bell staff (melee)', 'Melee', 'Melee', 'User', '-2', '1']];
    const run = (shared: Gun[]) => {
      const op = changed((o) => { o.weapons = [weapon('B', 'Bell staff', [gun('x', 18, 'Assault 3', '4', -3, '1', 'Bell staff (shooting)'), gun('x', null, 'Melee', 'User', -2, '1', 'Bell staff (melee)')]), weapon('G', 'Tide glaive and star arrow', [gun('Tide glaive and star arrow', null, 'Melee', '+2', -3, 'D3')])] as never; });
      return brief(one(op, page(1, sheet({ ...KEEPER, own }), lists(shared, 2700)))).filter((l) => /only on the page|name of ours/.test(String(l[0])));
    };
    assert.deepEqual(run([['Bell staff (ranged)', '18"', 'Assault 3', '4', '-3', '1'], ['Bell staff', 'Melee', 'Melee', 'User', '-2', '1']]), []);
    assert.deepEqual(run([['Bell staff (ranged)', '24"', 'Assault 3', '4', '-3', '1']]).map((l) => [l[0], l[1]]), [['weapon line only on the page', 'differs']], 'another value: nobody has this line');
    assert.deepEqual(run([['Tide glaive', 'Melee', 'Melee', '+2', '-3', 'D3']]).map((l) => l.slice(0, 4)), [['a line that may stand under a longer or shorter name of ours', 'not compared', '', 'Tide glaive | Melee | Melee | +2 | -3 | D3']]);
    assert.deepEqual(run([['Tide glaive', 'Melee', 'Melee', '+1', '-3', 'D3']]).map((l) => l[1]), ['differs'], 'the beginning of a name with another value proves nothing');
    assert.deepEqual(run([['Tide glaives of old', 'Melee', 'Melee', '+2', '-3', 'D3']]).map((l) => l[1]), ['differs'], 'the name has to begin word for word');
  });

  test('a single weapon that the team lacks is named, also when a weapon made of two has a line with its name and values', () => {
    const op = changed((o) => { o.weapons = o.weapons.slice(1); o.weapons.push(weapon('C', 'Combi-thrower', [gun('x', 12, 'Pistol 1', '4', 0, '1', 'Flare pistol')])); });
    assert.deepEqual(brief(one(op, sheetPage({}, [...GUNS, ['Combi-thrower'], ['- Flare pistol', '12"', 'Pistol 1', '4', '0', '1']]))).map((l) => [l[0], String(l[3]).split(' | ')[0]]), [['weapon line only on the page', 'Flare pistol']]);
  });

  test("a line in the table of a model's own datasheet that he lacks is named, though another model has the same weapon from the shared list", () => {
    const own: Gun[] = [['Bell staff (shooting)', '18"', 'Assault 3', '4', '-3', '1']];
    const shared: Gun[] = [...GUNS, ['Bell staff'], ['- Ranged', '18"', 'Assault 3', '4', '-3', '1']];
    const mate = changed((o) => { o.id = 'B'; o.name = 'Mate'; o.weapons.push(weapon('B', 'Bell staff', [gun('x', 18, 'Assault 3', '4', -3, '1', 'Bell staff (shooting)')])); });
    const pages = [page(1, sheet({ ...KEEPER, own })), page(2, sheet({ title: 'MATE', rows: [['Mate', KEEP]] }), lists(shared))];
    assert.deepEqual(brief(compared(pack(team([keeper(), mate])), { [CORE]: pages }).lines).filter((l) => /only on the page/.test(String(l[0]))).map((l) => String(l[3]).split(' | ')[0]), ['Bell staff (shooting)']);
  });

  describe('what is no reason to leave a line of the page out', () => {
    const SHOOTING: Gun = ['Bell staff (shooting)', '18"', 'Assault 3', '4', '-3', '1'], MELEE: Gun = ['Bell staff (melee)', 'Melee', 'Melee', 'User', '-2', '1'];
    const shot = gun('x', 18, 'Assault 3', '4', -3, '1', 'Bell staff (shooting)'), blow = gun('x', null, 'Melee', 'User', -2, '1', 'Bell staff (melee)');
    const named = (name: string, ...profiles: Record<string, unknown>[]) => changed((o) => { o.id = name; o.name = name; if (profiles.length) o.weapons.push(weapon('B', 'Bell staff', profiles)); });
    const run = (models: object[], sheets: Sheet[], shared: Gun[]) => brief(compared(pack(team(models)), { [CORE]: [...sheets.map((x, i) => page(i + 1, sheet(x))), page(9, sheet({ ...KEEPER, title: 'LAST', rows: [['Last', KEEP]] }), lists([...GUNS, ...shared]))] }).lines).filter((l) => l[0] === 'weapon line only on the page').map((l) => String(l[3]).split(' | ')[0]);
    const mate = (own: Gun[], title = 'Mate'): Sheet => ({ ...KEEPER, title: title.toUpperCase(), rows: [[title, KEEP]], own });

    test('a model that was held against no book has the weapon', () => {
      const models = (...profiles: Record<string, unknown>[]) => [named('Last'), named('Mate', ...profiles), named('Nobody We Know', shot, blow)];
      assert.deepEqual(run(models(shot, blow), [mate([SHOOTING, MELEE])], [SHOOTING, MELEE]), []);
      assert.deepEqual(run(models(blow), [mate([SHOOTING, MELEE])], [SHOOTING, MELEE]), ['Bell staff (shooting)']);
      assert.deepEqual(run([named('Last'), named('Nobody We Know', shot)], [], [SHOOTING]), ['Bell staff (shooting)'], 'the shared list alone has it');
    });
    test('another model has it, and the line stands in the table of the datasheet of the one who lacks it', () => {
      assert.deepEqual(run([named('Last'), named('Mate', shot), named('Cook')], [mate([SHOOTING]), mate([['Bell staff (ranged)', ...SHOOTING.slice(1)] as Gun], 'Cook')], []), ['Bell staff (ranged)']);
    });
    test('the line is one of several of another weapon', () => {
      assert.deepEqual(run([named('Last'), named('Mate', gun('x', 18, 'Assault 3', '4', -3, '1', 'Bell staff'))], [mate([['Bell staff', ...SHOOTING.slice(1)] as Gun])], [['Great bell'], ['- Bell staff', ...SHOOTING.slice(1)] as Gun]), ['Great bell - Bell staff']);
    });
  });

  test('a weapon of ours without any line in the book: its name on the card is not compared, never agreed', () => {
    const l = find(one(changed((o) => { o.weapons.push(weapon('B', 'Star bell', [gun('x', 6, 'Assault 1', '4', 0, '1', 'Tin anchor')])); }), sheetPage()), 'Star bell: name on the card');
    assert.deepEqual([l.list, l.reason, l.values], ['not compared', 'none of its lines was found', 1]);
  });

  test("a plural is no difference in a line's name either; any other sign is, and a short word keeps its s", () => {
    const name = (site: string, printed: string) => brief(one(changed((o) => { o.weapons.push(weapon('S', site, [gun(site, 6, 'Grenade D6', '3', 0, '1')])); }), sheetPage({}, [...GUNS, [printed, '6"', 'Grenade D6', '3', '0', '1']]))).map((l) => [l[1], l.at(-1)]);
    assert.deepEqual([name('Fog grenade', 'Fog grenades'), name('Fog bombs', 'Fog bomb')], [[], []]);
    assert.deepEqual(name('Fog-lit grenade', 'Fog lit grenades'), [['differs', 'spelling']]);
    assert.equal(name('Star gas', 'Star ga')[0]?.[0], 'differs', 'the s of a short word is no plural');
    const rows: Gun[] = [...GUNS, ['Launcher'], ['- Fog grenades', '24"', 'Assault D6', '3', '0', '1']];
    assert.deepEqual(brief(one(changed((o) => { o.weapons.push(weapon('L', 'Launcher', [gun('x', 24, 'Assault D6', '3', 0, '1', 'Launcher - Fog')])); }), sheetPage({}, rows))), []);
  });

  test('a newer line that another model of the team uses stands in nobody\'s way; a name that only begins with the same letters is another name', () => {
    const LAMPS: Gun = ['Star lamp and mirror', '24"', 'Heavy 4', '5', '-3', '1'];
    const op = (f?: (o: Model) => void) => changed((o) => { o.weapons.push(weapon('G', 'Star lamp and mirror', [gun('Star lamp and mirror', 24, 'Heavy 4', '5', -3, '1')])); f?.(o); });
    const mate = changed((o) => { o.id = 'B'; o.name = 'Mate'; o.weapons.push(weapon('L', 'Star lamp', [gun('Star lamp', 30, 'Heavy 4', '5', -3, '1')])); });
    const rows: Sheet['rows'] = [['Harbour Keeper', KEEP], ['Mate', KEEP]];
    const r = (newer: Gun[], ...ops: object[]) => brief(compared(pack(team(ops)), { [ELITES]: [sheetPage({ rows }, [...GUNS, ...newer])], [CORE]: [sheetPage({ rows }, [...GUNS, LAMPS])] }).lines).filter((l) => /^Star lamp and mirror/.test(String(l[0])));
    assert.deepEqual(r([['Star lamp', '30"', 'Heavy 4', '5', '-3', '1']], op(), mate), [], 'the short line is the lamp of the mate');
    assert.equal(r([['Star lamp', '30"', 'Heavy 4', '5', '-3', '1']], op())[0]?.[1], 'not compared');
    assert.deepEqual(r([['Star lam', '30"', 'Heavy 4', '5', '-3', '1']], op()), [], 'no word of our name');
  });

  test("the other name of a weapon holds for the book that prints it, and for no other", () => {
    const op = changed((o) => { o.weapons.push(weapon('G', 'Grav-cannon and grav-amp', [gun('Grav-cannon and grav-amp', 30, 'Heavy 4', '5', -3, '1')])); });
    const r = (book: string) => brief(compared(pack(team([op], 'adeptus-astartes', 'Adeptus Astartes')), { [book]: [sheetPage({ faction: 'ADEPTUS ASTARTES' }, [...GUNS, ['Grav-cannon', '30"', 'Heavy 4', '5', '-3', '1']])] }).lines).filter((l) => /^Grav-cannon and grav-amp: name$/.test(String(l[0]))).map((l) => l.at(-1));
    assert.deepEqual([r(PARIAH), r(ELITES)], [['other name'], []]);
  });

  test('on the page for the eye a difference of a name stands under "Names", also without a mark of its own', () => {
    const under = (what: string, marks: string[] = []) => check.SECTIONS[check.groupsOf([{ at: 'x', what, site: 'a', book: 'b', list: 'differs', marks, page: 1, box: [0, 0, 1, 1], team: 't', operative: 'o' }])[0].section][0];
    assert.deepEqual([under('Vane: name on the card'), under('Vane: name', ['other name']), under('name', ['near name']), under('Vane: range'), under('Vane: name', ['spelling']), under('Vane: name', ['label'])], ['Names', 'Names', 'Names', 'Numbers, rules and bases', 'Spelling only', 'Label only']);
  });

  // The editor confirmed both tables on 31 December 2026. Whoever changes one changes this test, with the page that says so
  test('the updates of August 2019, row by row', () => {
    const rows = reader.UPDATES18.map((u: Record<string, string | object>) => [u.book, u.sheet ?? u.list ?? '', u.row ?? '', u.weapon ?? '', Object.entries(u.to ?? u.add).map((x) => x.join(' ')).join(', '), u.file, u.page].join(' | '));
    assert.deepEqual(rows, [
      'Kill Team - Core Manual (errata v1.0) |  |  | Flail of corruption | D 1 | kill_team_errata_en | 2',
      'Kill Team - Core Manual (errata v1.0) |  |  | Neuro disruptor | S 4 | kill_team_errata_en | 3',
      'Kill Team - Core Manual (errata v1.0) |  |  | Mining laser | D D6 | kill_team_errata_en | 3',
      'Kill Team - Core Manual (errata v1.0) | Drone |  |  | Sv 4+ | kill_team_errata_en | 3',
      'Kill Team - Elites (Bookmarked & ToC) | Wrack | Wrack |  | M 7", WS 3+, BS 3+, S 3, T 4, W 1, A 2, Ld 7, Sv 6+, Max - | kill_team_elites_errata_en | 1',
      'Kill Team - Elites (Bookmarked & ToC) | Wrack | Wrack Gunner |  | M 7", WS 3+, BS 3+, S 3, T 4, W 1, A 2, Ld 7, Sv 6+, Max 2 | kill_team_elites_errata_en | 1',
      'Kill Team - Elites (Bookmarked & ToC) | Wrack | Acothyst |  | M 7", WS 3+, BS 3+, S 3, T 4, W 1, A 3, Ld 8, Sv 6+, Max 1 | kill_team_elites_errata_en | 1',
      'Kill Team - Elites (Bookmarked & ToC) | Blightlord Terminator |  | Plague spewer | range 9", type Heavy D6, S 5, AP -1, D 1 | kill_team_elites_errata_en | 1',
      'Commanders - Rule Book (Bookmarked) | Exalted Champion |  | Power fist | AP -3 | kill_team_commanders_errata_en | 1',
    ]);
  });

  test('which book counts, newest first, faction by faction', () => {
    assert.deepEqual(reader.BOOKS18, {
      'adepta-sororitas': ["Kill Team Annual 2019"],
      'adeptus-astartes': ["Pariah Nexus", "Kill Team Annual 2019", "Kill Team - Vanguard Reinforcements", "Kill Team - Daemons", "Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      deathwatch: ["Pariah Nexus", "Kill Team - Daemons", "Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      necrons: ["Pariah Nexus", "Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'chaos-daemons': ["Kill Team Annual 2019", "Kill Team - Daemons"],
      'heretic-astartes': ["Kill Team Annual 2019", "Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      kroot: ["Kill Team Annual 2019", "Kill Team - Kroot Mercenaries"],
      'servants-of-the-abyss': ["Kill Team Annual 2019", "Kill Team - BSF Escalation Adventurers & Servants of the Abyss", "Kill Team - BSF Adventurers & Servants of the Abyss"],
      'adeptus-mechanicus': ["Kill Team Annual 2019", "Kill Team - BSF Escalation Adventurers & Servants of the Abyss", "Kill Team - Daemons", "Kill Team - Elites (Bookmarked & ToC)", "Theta-7 Acquisitus", "Kill Team - BSF Adventurers & Servants of the Abyss", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'astra-militarum': ["Kill Team Annual 2019", "Kill Team - BSF Escalation Adventurers & Servants of the Abyss", "Kill Team - Daemons", "Kill Team - Elites (Bookmarked & ToC)", "Kill Team - Severina Raine", "Kill Team - BSF Adventurers & Servants of the Abyss", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      asuryani: ["Kill Team Annual 2019", "Kill Team - Elites (Bookmarked & ToC)", "Kill Team - BSF Adventurers & Servants of the Abyss", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'tau-empire': ["Kill Team Annual 2019", "Kill Team - Elites (Bookmarked & ToC)", "Kill Team - BSF Adventurers & Servants of the Abyss", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'genestealer-cults': ["Kill Team - Elites (Bookmarked & ToC)", "Starns Disciples", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      orks: ["Kill Team - Da Red Gobbo", "Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'death-guard': ["Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      drukhari: ["Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'grey-knights': ["Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'thousand-sons': ["Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      tyranids: ["Kill Team - Elites (Bookmarked & ToC)", "Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      harlequins: ["Commanders - Rule Book (Bookmarked)", "Kill Team - Core Manual (errata v1.0)"],
      'adeptus-custodes': ["Kill Team - Elites (Bookmarked & ToC)"],
      'elucidian-starstriders': ["Rogue Trader Rules", "Rogue Trader Cards"],
      'gellerpox-infected': ["Rogue Trader Rules", "Rogue Trader Cards"],
      'sisters-of-silence': ["Kill Team - Sisters of Silence"],
      unaligned: ["Kill Team - A Mysterious Menace (Zoat Rules)", "Kill Team Annual 2019", "Kill Team - Dreaded Ambull Rules"],
    });
  });

  test('a name the book breaks at the end of its line is that name', () => {
    const op = changed((o) => { o.name = 'Harbour Hornblower'; });
    assert.deepEqual(brief(one(op, sheetPage({ rows: [['Harbour Horn- blower', KEEP]] }))), []);
  });

  test('a line of the book that counts comes before the sub-lines of an older one', () => {
    const op = changed((o) => { o.weapons.push(weapon('R', 'Rod', [gun('Rod', 12, 'Assault 1', '5', -3, '2', 'Rod (ranged)')])); });
    const r = compared(pack(team([op])), { [ELITES]: [sheetPage({}, [...GUNS, ['Rod (ranged)', '12"', 'Assault 1', '5', '-3', '2']])], [CORE]: [sheetPage({}, [['Rod'], ['- Ranged', '12"', 'Assault 1', '5', '-3', '1']])] });
    assert.deepEqual(brief(r.lines), []);
  });

  test('a table inside a datasheet is that model\'s own, before the lists of the faction', () => {
    const own: Gun[] = [['Boat hook', 'Melee', 'Melee', 'x2', '-1', 'D3']];
    assert.deepEqual(brief(one(keeper(), page(1, sheet({ ...KEEPER, own }), lists(GUNS, 2700)))).filter(([w]) => /^Boat hook/.test(w)), [['Boat hook: S', 'differs', 'User', 'x2']]);
  });

  test('the invulnerable save: always, under a condition, for one row alone, and behind a reference', () => {
    const save = (abilities: string[], inv?: number, rows: Sheet['rows'] = KEEPER.rows) => { const l = find(one(changed((o) => { if (inv) o.stats.inv = inv; }), sheetPage({ abilities, rows })), 'invulnerable save'); return [l.list, l.site, l.book]; };
    assert.deepEqual(save(['Lamp: This model has a 5+ invulnerable save.'], 5), ['agreed', '5+', '5+']);
    assert.deepEqual(save(['Lamp: This model has a 5+ invulnerable save.']), ['differs', '-', '5+']);
    assert.deepEqual(save(['Steady: Re-roll nothing.'], 5), ['differs', '5+', '-']);
    for (const t of ['A model with a tin shield has a 3+ invulnerable save.', 'This model has a 4+ invulnerable save in the Fight phase.', 'Friendly models within 6" of this model have a 6+ invulnerable save.']) for (const inv of [undefined, 3, 4, 6]) assert.equal(save([`Lamp: ${t}`], inv)[0], 'not compared', `${t} ${inv}`);
    assert.equal(save(['Foghorn: This model has a 2+ invulnerable save, wet or dry.', 'It falls silent the first time this invulnerable save is failed.'], 2)[0], 'not compared');
    const two: Sheet['rows'] = [['Harbour Keeper', KEEP], ['Cabin Boy', KEEP]];
    assert.deepEqual(save(['Lamp: A Cabin Boy has a 5+ invulnerable save.'], undefined, two), ['agreed', '-', '-']);
    assert.deepEqual(save(['Lamp: A Harbour Keeper has a 5+ invulnerable save.'], undefined, two), ['differs', '-', '5+']);
    // "Heavy Plate (pg 48)" stands on another sheet, or nowhere: then nobody can say "none"
    assert.match(find(one(keeper(), sheetPage({ abilities: ['Steady, Heavy Plate (pg 48)'] })), 'invulnerable save').reason!, /refers to another for/);
    const other = { ...sheetPage({ title: 'PILOT', rows: [['Pilot', KEEP]], abilities: ['Heavy Plate: This model has a 5+ invulnerable save.'] }), page: 2 };
    assert.deepEqual(brief(one(keeper(), sheetPage({ abilities: ['Heavy Plate (pg 48)'] }), other)).filter(([w]) => w === 'invulnerable save'), [['invulnerable save', 'differs', '-', '5+']]);
  });

  test('keywords: what stands on one side only is named, and a line for one row holds for that row', () => {
    const k = (keywords: string, rows: Sheet['rows'] = KEEPER.rows) => brief(one(keeper(), sheetPage({ keywords, rows }))).filter(([w]) => w === 'keywords').map((l) => l.slice(1, 4));
    assert.deepEqual(k('HARBOUR, KEEPER'), []);
    assert.deepEqual(k('HARBOUR, KEEPER, PSYKER'), [['differs', '-', 'PSYKER']]);
    assert.deepEqual(k('HARBOUR'), [['differs', 'KEEPER', '-']]);
    assert.deepEqual(k('HARBOUR, KEEPER, PSYKER (MATE ONLY)'), []);
    assert.deepEqual(k('HARBOUR, KEEPER (HARBOUR KEEPER ONLY)'), []);
    assert.deepEqual(k('HARBOUR, KEEPER/MATE'), []);
    assert.deepEqual(k('HARBOUR, CAPTAIN/MATE'), [['differs', 'KEEPER', 'CAPTAIN/MATE']]);
    assert.deepEqual(k('Harbour HARBOUR, KEEPER'), [], 'a name in other letters that stands beside the line');
    // The faction stands on a line of its own; the site can hold it among the keywords
    assert.deepEqual(brief(one(changed((o) => { o.keywords.push('ORKS'); }), sheetPage())), []);
    assert.deepEqual(k('SHIP, MATE (Harbour Keeper is HARBOUR, KEEPER)', [['Harbour Keeper', KEEP], ['Mate', KEEP]]), []);
  });

  test('an update outranks the book: the old value differs, the new one agrees, and the page named is the one of the update', () => {
    const update = [{ page: 3, scanned: false, pieces: [left(900, 3200, 'Change the Damage characteristic of the mining laser', 40)] }];
    const laser = (D: string) => { const op = changed((o) => { o.weapons = [weapon('M', 'Mining laser', [gun('Mining laser', 24, 'Heavy 1', '9', -3, D)])] as never; }); return find(compared(pack(team([op], 'genestealer-cults', 'Genestealer Cults')), { [CORE]: [sheetPage({ faction: 'GENESTEALER CULTS' }, [['Mining laser', '24"', 'Heavy 1', '9', '-3', 'D3']])], kill_team_errata_en: [{ page: 1, scanned: false, pieces: [] }, { page: 2, scanned: false, pieces: [] }, ...update] }).lines, 'Mining laser: D'); };
    assert.deepEqual([laser('D3').list, laser('D3').book, laser('D3').file, laser('D3').page, laser('D3').marks], ['differs', 'D6', 'kill_team_errata_en.pdf', 3, ['update August 2019']]);
    assert.equal(laser('D6').list, 'agreed');
  });

  test('who made a book: a fan\'s proves nothing, one without a mark ends the run with 2', () => {
    const run = (maker: string | undefined) => compared(pack(team([keeper()])), { [CORE]: [sheetPage()] }, (n) => (n === CORE ? maker : 'publisher'));
    assert.deepEqual([run('fan').problems, run('fan').lines.map((l) => [l.what, l.list])], [[], [['whole model', 'not compared']]]);
    assert.match(run(undefined).problems[0], /nobody has said who made/);
    for (const s of check.SOURCES18) assert.ok(['publisher', 'fan', 'other game'].includes(s.maker) && s.how && /^[0-9a-f]{64}$/.test(s.sha256), s.file);
    const named = new Map(check.SOURCES18.map((s: { file: string; maker: string }) => [s.file, s.maker]));
    for (const b of reader.books18()) assert.equal(named.get(`${b}.pdf`), 'publisher', b);
  });

  test('every field of the published data stands in a list, and each of its teams has its books', async () => {
    const { readFileSync } = await import('node:fs');
    const data = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8'));
    assert.deepEqual(check.unknownFields(data, 'kt18'), []);
    assert.deepEqual(check.missingIn(data, Object.keys(reader.BOOKS18), 'kt18'), []);
    for (const t of data.teams) assert.ok(reader.BOOKS18[t.id]?.length, t.id);
  });
});
