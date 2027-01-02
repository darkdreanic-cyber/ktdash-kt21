// tools/books/cards24.mjs reads the cards of Kill Team 2024 from the words of a page and holds our data against them. Its one promise
// is that it never says "agrees" about a value it did not read at its place. Every team, card and page here is invented; the team ids
// are real only because the tool finds a file by them. No book is needed.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

const reader = await import(new URL('../tools/books/cards24.mjs', import.meta.url).href);
const check = await import(new URL('../tools/books/check.mjs', import.meta.url).href);

type Word = [number, number, number, number, string, number];
type Part = { file: string; page: number; box: number[] };
type Line = { parts?: Part[]; team: string; operative: string; what: string; at: string; site: string; book: string; list: string; reason?: string; marks: string[]; values: number; page?: number };
type Row = { name: string; atk?: string; hit?: string; dmg?: string; wr?: string; more?: [string, string]; note?: boolean };
type Card = { name: string; APL?: string; move?: string; save?: string; wounds?: string; rows?: Row[]; keywords?: string; base?: string[]; actions?: [string, string][]; text?: string[]; heads?: string[] };

const LETTER = 11;
/** Words as words.py gives them: `x` is the left edge, or the middle with `middle` */
function put(out: Word[], x: number, y: number, text: string, high = 20, middle = false): void {
  let at = middle ? x - (text.length * LETTER) / 2 : x;
  for (const word of text.split(' ')) {
    if (word) out.push([at, y - high / 2, at + word.length * LETTER, y + high / 2, word, 4]);
    at += (word.length + 1) * LETTER;
  }
}

/** A card with the measures of the publisher's own: 826 high, its four labels at the right */
function draw(out: Word[], c: Card, top = 100): void {
  const line = (dy: number) => top + dy;
  const labels: [string, number, string | undefined][] = [['APL', 1515, c.APL ?? '2'], ['MOVE', 1633, c.move ?? '6"'], ['SAVE', 1749, c.save ?? '4+'], ['WOUNDS', 1865, c.wounds ?? '8']];
  for (const [label, x, value] of labels) { put(out, x, line(49), label, 24, true); if (value) put(out, x + 20, line(104), value, 45, true); }
  let at = 564;
  for (const word of c.name.split(' ')) { out.push([at, line(51), at + word.length * 18, line(90), word, 10]); at += word.length * 18 + 14; }
  const rows = c.rows ?? [];
  if (rows.length) {
    const [name, atk, hit, dmg, wr] = c.heads ?? ['NAME', 'ATK', 'HIT', 'DMG', 'WR'];
    put(out, 654, line(170), name, 26);
    if (atk) put(out, 1082, line(170), atk, 26, true);
    put(out, 1162, line(170), hit, 26, true);
    if (dmg) put(out, 1236, line(170), dmg, 26, true);
    put(out, 1303, line(170), wr, 26);
  }
  let y = line(227);
  for (const r of rows) {
    put(out, 654, y, r.name);
    if (r.note) { const x = 654 + r.name.length * LETTER + 2; out.push([x, y - 11, x + 8, y, '2', 2]); }
    if (r.atk) put(out, 1082, y, r.atk, 20, true);
    if (r.hit) put(out, 1162, y, r.hit, 20, true);
    if (r.dmg) put(out, 1236, y, r.dmg, 27, true);
    if (r.wr) put(out, 1303, y, r.wr, r.wr === '-' || r.wr === '‑' ? 3 : 24);
    if (r.more) { put(out, 654, y + 40, r.more[0]); put(out, 1303, y + 40, r.more[1], 24); y += 40; }
    y += 54;
  }
  for (const [i, t] of (c.text ?? []).entries()) put(out, 563, y + 20 + i * 37, t, 21);
  y += 20 + (c.text?.length ?? 0) * 37;
  for (const [i, [name, ap]] of (c.actions ?? []).entries()) { put(out, 574, y + 40 + i * 60, name, 24); put(out, 1869, y + 40 + i * 60, ap, 24); }
  if (c.keywords) put(out, 563, line(772), c.keywords, 21);
  for (const [i, b] of (c.base ?? (c.keywords ? ['28'] : [])).entries()) put(out, 1897 - ((c.base?.length ?? 1) - 1 - i) * 110 - (b.length > 3 ? 20 : 0), line(772), b, 21, true);
}
const page = (...cards: Card[]) => { const words: Word[] = []; cards.forEach((c, i) => draw(words, c, 100 + i * 826)); return { page: 1, size: [2480, 3508], words }; };

const KEYS = 'LAMPLIGHTER, HARBOUR, KEEPER';
const ROWS: Row[] = [
  { name: 'Flare pistol', atk: '4', hit: '3+', dmg: '3/4', wr: 'Range 8", Piercing 1' },
  { name: 'Oil thrower (short range)', atk: '5', hit: '2+', dmg: '2/2', wr: 'Torrent 2"' },
  { name: 'Oil thrower (long range)', atk: '4', hit: '4+', dmg: '2/3', wr: '-' },
  { name: 'Boat hook', atk: '3', hit: '4+', dmg: '4/5', wr: 'Brutal' },
];
const KEEPER: Card = { name: 'LAMPLIGHTER KEEPER', rows: ROWS, keywords: KEYS, actions: [['TRIM THE WICK', '1AP']] };
const weapon = (id: string, name: string, type: string, profiles: object[]) => ({ id, name, type, profiles, isDefault: true });
const keeper = () => ({
  id: 'K', name: 'Lamplighter Keeper', stats: { APL: 2, move: 6, save: 4, wounds: 8 }, baseSize: 28, keywords: ['LAMPLIGHTER', 'HARBOUR', 'KEEPER'], isLeader: false, portrait: '',
  weapons: [
    weapon('FP', 'Flare Pistol', 'ranged', [{ atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Range 8"', 'Piercing 1'] }]),
    weapon('OT', 'Oil Thrower', 'ranged', [{ name: 'Short Range', atk: 5, hit: 2, dmg: 2, crit: 2, wr: ['Torrent 2"'] }, { name: 'Long Range', atk: 4, hit: 4, dmg: 2, crit: 3, wr: [] }]),
    weapon('BH', 'Boat Hook', 'melee', [{ atk: 3, hit: 4, dmg: 4, crit: 5, wr: ['Brutal'] }]),
  ],
  abilities: [{ id: 'A', name: 'Trim the Wick', kind: 'action', ap: 1, text: '' }], options: [] as object[],
});
type Operative = ReturnType<typeof keeper>;
const TEAM = 'AEL-MND', FILE = 'x_mandrakes.pdf', UNIVERSAL = 'x_key_downloads_universal_equipment.pdf';
const team = (operatives: object[], more: object = {}) => ({ id: TEAM, edition: 'kt24', factionId: 'X', name: 'Lamplighters', keyword: 'LAMPLIGHTER', operatives, ploys: [] as object[], equipment: [] as object[], rules: [] as object[], portrait: '', ...more });
const pack = (...teams: object[]) => ({ id: 'p', edition: 'kt24', schemaVersion: 1, teams });

/** The grenades of the universal equipment: a narrow table, its rules under a heading of their own */
function equipmentPage(rows: [string, string, string, string, string | null][]) {
  const words: Word[] = [];
  rows.forEach(([name, atk, hit, dmg, wr], i) => {
    const y = 300 + i * 320;
    put(words, 1275, y, 'NAME', 36); put(words, 1790, y, 'ATK', 36, true); put(words, 1888, y, 'HIT', 36, true); put(words, 1984, y, 'DMG', 36, true);
    put(words, 1327, y + 58, name, 26); put(words, 1790, y + 58, atk, 26, true); put(words, 1888, y + 58, hit, 26, true); put(words, 1984, y + 58, dmg, 33, true);
    if (wr !== null) { put(words, 1275, y + 142, 'WR', 36); put(words, 1275, y + 200, wr, 30); }
  });
  return { page: 2, size: [2480, 3508], words };
}
const GRENADES = [equipmentPage([['Frag grenade', '4', '4+', '2/4', 'Range 6", Blast 2"'], ['Krak grenade', '4', '4+', '4/5', 'Range 6", Piercing 1']])];

function compared(data: { teams: object[] }, files: Record<string, unknown[]>, options = {}): { lines: Line[]; problems: string[]; said: string[] } {
  const all: Record<string, unknown[]> = { [UNIVERSAL]: GRENADES, ...files };
  const library = check.makeLibrary(Object.keys(all), (name: string) => reader.bookOf24(name, all[name]), data, () => 'publisher');
  return check.compareAll(data, 'kt24', library, options);
}
const one = (op: object, ...cards: Card[]) => { const r = compared(pack(team([op])), { [FILE]: [page(...cards)] }); assert.deepEqual(r.problems, []); return r.lines; };
const open = (lines: Line[]) => lines.filter((l) => l.list !== 'agreed');
const brief = (lines: Line[]) => open(lines).map((l) => [l.what, l.list, l.site, l.book, ...l.marks]);
const changed = (f: (op: Operative) => void) => { const op = keeper(); f(op); return op; };
const withRow = (i: number, change: Partial<Row>): Card => ({ ...KEEPER, rows: ROWS.map((r, n) => (n === i ? { ...r, ...change } : r)) });
const find = (lines: Line[], what: string) => { const l = lines.find((x) => x.what === what); assert.ok(l, `no line "${what}" among ${lines.map((x) => x.what).join(', ')}`); return l; };

describe('Kill Team 2024 data against the cards', () => {
  test('the same values agree, each as a line of its own: a name, four stats, a base, the keywords, a price and five for each weapon profile', () => {
    const lines = one(keeper(), KEEPER);
    assert.deepEqual(open(lines), []);
    assert.equal(lines.reduce((n, l) => n + l.values, 0), 7 + 1 + 4 * 5);
  });

  test('one digit differs: each stat, Atk, Hit, both halves of Dmg, a rule\'s number and a price are named, and nothing else', () => {
    const faults: [string, string, string, (op: Operative) => void][] = [
      ['APL', '3', '2', (o) => { o.stats.APL = 3; }], ['move', '5"', '6"', (o) => { o.stats.move = 5; }], ['save', '5+', '4+', (o) => { o.stats.save = 5; }], ['wounds', '9', '8', (o) => { o.stats.wounds = 9; }], ['base', '32', '28', (o) => { o.baseSize = 32; }],
      ['Flare Pistol: Atk', '5', '4', (o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], atk: 5 }; }], ['Flare Pistol: Hit', '4+', '3+', (o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], hit: 4 }; }],
      ['Flare Pistol: Dmg', '2/4', '3/4', (o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], dmg: 2 }; }], ['Flare Pistol: Dmg', '3/5', '3/4', (o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], crit: 5 }; }],
      ['Flare Pistol: rules', 'Range 8", Piercing 2', 'Range 8", Piercing 1', (o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], wr: ['Range 8"', 'Piercing 2'] }; }], ['Flare Pistol: rules', 'Range 8"', 'Range 8", Piercing 1', (o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], wr: ['Range 8"'] }; }],
      ['AP of Trim the Wick', '2', '1', (o) => { o.abilities[0].ap = 2; }],
    ];
    for (const [what, site, book, f] of faults) assert.deepEqual(brief(one(changed(f), KEEPER)), [[what, 'differs', site, book]], what);
  });

  test('a value that is missing or has not its form is not compared, and never agrees', () => {
    for (const [card, what] of [[{ ...KEEPER, wounds: '' }, 'wounds'], [{ ...KEEPER, save: '4' }, 'save'], [{ ...KEEPER, move: '60' }, 'move'], [withRow(0, { dmg: '' }), 'Flare Pistol: Dmg'], [withRow(0, { dmg: '34' }), 'Flare Pistol: Dmg'], [withRow(0, { atk: '' }), 'Flare Pistol: Atk'], [withRow(0, { hit: '' }), 'Flare Pistol: Hit'], [withRow(0, { wr: '' }), 'Flare Pistol: rules'], [{ ...KEEPER, base: [] }, 'base']] as [Card, string][]) {
      const lines = one(keeper(), card);
      assert.equal(find(lines, what).list, 'not compared', what);
      assert.ok(find(lines, what).reason, what);
    }
  });

  test('a value is found by its place, not by its order: where one is missing, its neighbour does not take its place', () => {
    const lines = one(changed((o) => { o.stats.APL = 6; }), { ...KEEPER, APL: '' });
    assert.equal(find(lines, 'APL').list, 'not compared');
    assert.equal(find(lines, 'move').list, 'agreed');
    const row = one(changed((o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], atk: 3 }; }), withRow(0, { atk: '', hit: '3+' }));
    assert.equal(find(row, 'Flare Pistol: Atk').list, 'not compared');
    assert.equal(find(row, 'Flare Pistol: Hit').list, 'agreed');
  });

  test('headings that are joined ("HITDMG") or short ("A", "D") are read as usual', () => {
    for (const heads of [['NAME', 'A', 'HIT', 'D', 'WR'], ['NAME', 'ATK', 'HITDMG', '', 'WR']]) {
      const card: Card = { ...KEEPER, heads };
      const lines = (() => {
        if (heads[2] !== 'HITDMG') return one(keeper(), card);
        // One word over both columns
        const p = page(card);
        p.words = p.words.map((w) => (w[4] === 'HITDMG' ? [1145, w[1], 1261, w[3], w[4], w[5]] as Word : w));
        return compared(pack(team([keeper()])), { [FILE]: [p] }).lines;
      })();
      assert.deepEqual(open(lines), [], heads.join(' '));
    }
  });

  test('a long name that runs close to its Atk is split by place', () => {
    const name = 'Extraordinary flare (sweeping)'.padEnd(36, 'x');
    const op = changed((o) => { o.weapons[0].name = name; });
    assert.deepEqual(open(one(op, withRow(0, { name }))), []);
  });

  test('a name and a rules cell of two lines are joined, and the next row keeps its own', () => {
    const op = changed((o) => { o.weapons[0].name = 'Flare Pistol of the Old Harbour'; o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], wr: ['Range 8"', 'Piercing 1', 'Saturate'] }; });
    assert.deepEqual(open(one(op, withRow(0, { name: 'Flare pistol of', more: ['the old harbour', 'Saturate'], wr: 'Range 8", Piercing 1,' }))), []);
  });

  test('two profiles with like names: exact names first for all lines, near ones after', () => {
    // The page misspells the first; the second must not be taken for it
    const lines = one(keeper(), withRow(1, { name: 'Oil throwr (short range)' }));
    assert.deepEqual(brief(lines), [['Oil Thrower (Short Range): name', 'differs', 'Oil Thrower (Short Range)', 'Oil throwr (short range)', 'near name']]);
    const op = changed((o) => { o.weapons[1].profiles.reverse(); });
    assert.deepEqual(open(one(op, KEEPER)), []);
    // A near name stands before the exact one, on the site and on the page
    const twins = changed((o) => { o.weapons = [weapon('A', 'Flare Pistols', 'ranged', [{ atk: 1, hit: 3, dmg: 1, crit: 1, wr: [] }]), weapon('B', 'Flare Pistol', 'ranged', [{ atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Range 8"', 'Piercing 1'] }])]; });
    assert.deepEqual(open(one(twins, { ...KEEPER, rows: [ROWS[0], { name: 'Flare pistolz', atk: '1', hit: '3+', dmg: '1/1', wr: '-' }] })).map((l) => l.what), ['Flare Pistols: name']);
  });

  test('a small raised figure is taken off, and the value has the mark "footnote"', () => {
    const lines = one(keeper(), withRow(0, { note: true }));
    assert.deepEqual(open(lines), []);
    assert.deepEqual(find(lines, 'Flare Pistol: name').marks, ['footnote']);
  });

  test('a dash of any kind is a dash: it agrees with no rules, and not with a rule', () => {
    assert.deepEqual(open(one(keeper(), withRow(2, { wr: '‑' }))), []);
    const op = changed((o) => { o.weapons[1].profiles[1] = { ...o.weapons[1].profiles[1], wr: ['Hot'] }; });
    assert.deepEqual(brief(one(op, KEEPER)), [['Oil Thrower (Long Range): rules', 'differs', 'Hot', '-']]);
  });

  test('digits of a sentence below the table make no weapon line', () => {
    const lines = one(keeper(), { ...KEEPER, text: ['Whenever this operative is near a lantern and has 4 drops of oil left it can add 1 to a roll of 3+ made', 'by the harbour master until the end of the turning point, 2 times'] });
    assert.deepEqual(open(lines), []);
  });

  test("the team's name before or after the operative's is the same name; another word is not", () => {
    for (const title of ['KEEPER', 'LAMPLIGHTER KEEPER', 'KEEPER LAMPLIGHTER']) assert.deepEqual(open(one(changed((o) => { o.name = 'Keeper'; }), { ...KEEPER, name: title })), [], title);
    const lines = one(changed((o) => { o.name = 'Keeper'; }), { ...KEEPER, name: 'KEEPIR' });
    assert.deepEqual(brief(lines), [['name', 'differs', 'Keeper', 'KEEPIR', 'near name']]);
  });

  test('a card that is not found leaves every value of its operative not compared, with the number of them', () => {
    const lines = one(keeper(), { ...KEEPER, name: 'HARBOUR MASTER', rows: [{ name: 'Whistle', atk: '1', hit: '6+', dmg: '0/1', wr: '-' }] });
    const whole = find(lines, 'whole card');
    assert.deepEqual([whole.list, whole.values], ['not compared', 28]);
    assert.deepEqual(find(lines, 'card only on the page').book, 'HARBOUR MASTER');
  });

  test('a borrowed card: the lending team\'s keyword becomes INQUISITORIAL AGENT, and the old one on the site differs', () => {
    const lender = { ...team([]), id: 'IMP-KAS', name: 'Kasrkin', keyword: 'KASRKIN' };
    const borrow = (keywords: string[]) => {
      const op = { ...keeper(), name: 'Kasrkin Keeper', keywords };
      const r = compared(pack({ ...team([op]), id: 'IMP-INQ', name: 'Inquisitorial Agents', keyword: 'INQUISITORIAL AGENT' }, lender), { 'x_kasrkin.pdf': [page({ ...KEEPER, name: 'KASRKIN KEEPER', keywords: 'KASRKIN, HARBOUR, KEEPER' })], 'x_inquisitorial_agents.pdf': [page()] });
      assert.deepEqual(r.problems, []);
      return find(r.lines.filter((l) => l.team === 'IMP-INQ'), 'keywords');
    };
    const right = borrow(['INQUISITORIAL AGENT', 'HARBOUR', 'KEEPER']);
    assert.deepEqual([right.list, right.marks], ['agreed', ['borrowed']]);
    const wrong = borrow(['KASRKIN', 'HARBOUR', 'KEEPER']);
    assert.deepEqual([wrong.list, wrong.site, wrong.book, wrong.marks], ['differs', 'KASRKIN', 'INQUISITORIAL AGENT', ['borrowed']]);
  });

  test('two bases, or an oval, differ, with the whole print', () => {
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, base: ['28', '60x35'] })), [['base', 'differs', '28', '28 60x35']]);
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, base: ['75x42'] })), [['base', 'differs', '28', '75x42']]);
  });

  test('Dmg printed as a star or a dash is held against dmgText, and differs from 0/0 without it', () => {
    for (const mark of ['*', '-']) {
      const zero = (more: object) => changed((o) => { o.weapons[0].profiles[0] = { ...o.weapons[0].profiles[0], dmg: 0, crit: 0, ...more }; });
      assert.deepEqual(brief(one(zero({}), withRow(0, { dmg: mark }))), [['Flare Pistol: Dmg', 'differs', '0/0', mark]]);
      assert.deepEqual(open(one(zero({ dmgText: mark }), withRow(0, { dmg: mark }))), []);
    }
  });

  test('a label only one side has, and a hyphen or "&" only, are on the list, each with a mark of its own', () => {
    assert.deepEqual(brief(one(keeper(), withRow(3, { name: 'Boat hook (melee)' }))), [['Boat Hook: name', 'differs', 'Boat Hook', 'Boat hook (melee)', 'label']]);
    assert.deepEqual(brief(one(keeper(), withRow(3, { name: 'Boat-hook' }))), [['Boat Hook: name', 'differs', 'Boat Hook', 'Boat-hook', 'spelling']]);
    const op = changed((o) => { o.weapons[3 - 1].name = 'Boat and Hook'; });
    assert.deepEqual(brief(one(op, withRow(3, { name: 'Boat & hook' }))), [['Boat and Hook: name', 'differs', 'Boat and Hook', 'Boat & hook', 'spelling']]);
  });

  test('an accent or a plural only is a spelling too, in every kind of name; a wrong number beside it keeps a line of its own', () => {
    assert.deepEqual(brief(one(keeper(), withRow(3, { name: 'Boat hooks' }))), [['Boat Hook: name', 'differs', 'Boat Hook', 'Boat hooks', 'spelling']]);
    assert.deepEqual(brief(one(keeper(), withRow(3, { name: 'Bôat hook', atk: '4' }))), [['Boat Hook: name', 'differs', 'Boat Hook', 'Bôat hook', 'spelling'], ['Boat Hook: Atk', 'differs', '3', '4']]);
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, name: 'LAMPLIGHTER KÊEPER' })), [['name', 'differs', 'Lamplighter Keeper', 'LAMPLIGHTER KÊEPER', 'spelling']]);
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, keywords: 'LAMPLIGHTER, HARBOURS, KÊEPER' })), [['keywords', 'differs', 'HARBOUR, KEEPER', 'HARBOURS, KÊEPER', 'spelling']]);
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, actions: [['TRÎM THE WICKS', '1AP']] })), [['name of Trim the Wick', 'differs', 'Trim the Wick', 'TRÎM THE WICKS', 'spelling']]);
    // The same accent, written as one letter or as two
    const op = changed((o) => { o.weapons[2].name = 'Bo\u0302at Hook'; });
    assert.deepEqual(open(one(op, withRow(3, { name: 'B\u00f4at hook' }))), []);
  });

  test('an operative for whom the publisher has no datacard is not compared, and the reason says so', () => {
    const r = compared(pack({ ...team([{ ...keeper(), id: 'AEL-HOTA-KAS', name: 'Kabalite Archsybarite' }]), id: 'AEL-HOTA' }), { 'x_hand_of_the_archon.pdf': [page({ ...KEEPER, name: 'KABALITE OYSTER', rows: [] })] });
    const [line] = r.lines;
    assert.deepEqual([line.what, line.list, line.values, line.reason], ['whole card', 'not compared', 28, "the publisher's file has no datacard of this operative"]);
  });

  test('keywords: named is what stands on one side only, also a misprint of the book', () => {
    const op = changed((o) => { o.keywords = ['LAMPLIGHTER', 'HARBOUR', 'WARDEN']; });
    assert.deepEqual(brief(one(op, KEEPER)), [['keywords', 'differs', 'WARDEN', 'KEEPER']]);
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, keywords: 'LAMPLIGHTER, HARBUOR, KEEPER, MEDIC' })), [['keywords', 'differs', 'HARBOUR', 'HARBUOR, MEDIC']]);
  });

  test('a weapon line, an action and a card that only the page has are on the list, and count for nothing in the sum', () => {
    const extra = one(keeper(), { ...KEEPER, rows: [...ROWS, { name: 'Anchor', atk: '2', hit: '5+', dmg: '6/7', wr: '-' }], actions: [['TRIM THE WICK', '1AP'], ['RING THE BELL', '0AP']] }, { ...KEEPER, name: 'LAMPLIGHTER GHOST' });
    assert.deepEqual(open(extra).map((l) => [l.what, l.at, l.site, l.book, l.values, ...l.marks]), [
      ['weapon only on the page', `teams/${TEAM}/operatives/K#page-only:Anchor`, '', 'Anchor | 2 | 5+ | 6/7 | -', 0, 'only on the page'],
      ['action only on the page', `teams/${TEAM}/operatives/K#page-only:RING THE BELL`, '', 'RING THE BELL 0AP', 0, 'only on the page'],
      ['card only on the page', `teams/${TEAM}#page-only:LAMPLIGHTER GHOST`, '', 'LAMPLIGHTER GHOST', 0, 'only on the page'],
    ]);
  });

  test('an action without AP on the site, where the page prints one, differs; one that the page lacks is not compared; two prices are given whole', () => {
    const op = changed((o) => { delete (o.abilities[0] as { ap?: number }).ap; });
    assert.deepEqual(open(one(op, KEEPER)).map((l) => [l.what, l.list, l.site, l.book, l.values]), [['AP of Trim the Wick', 'differs', '', '1', 0]]);
    assert.equal(find(one(keeper(), { ...KEEPER, actions: [] }), 'AP of Trim the Wick').list, 'not compared');
    assert.deepEqual(brief(one(keeper(), { ...KEEPER, actions: [['TRIM THE WICK', '1/2AP']] })), [['AP of Trim the Wick', 'differs', '1', '1/2']]);
  });

  test('an action of the whole team that stands outside of the cards is found in the file, with a mark', () => {
    const p = page({ ...KEEPER, actions: [] });
    put(p.words, 574, 2500, 'TRIM THE WICK', 24); put(p.words, 1150, 2500, '1AP', 24);
    const line = find(compared(pack(team([keeper()])), { [FILE]: [{ ...page(), page: 2, words: p.words.filter((w) => w[1] > 2000) }, { ...p, words: p.words.filter((w) => w[1] < 2000) }] }).lines, 'AP of Trim the Wick');
    assert.deepEqual([line.list, line.marks, line.page], ['agreed', ['on a card of its own'], 2]);
  });

  test('a grenade the card only names is held against the universal equipment, and not compared where that lacks it', () => {
    const grenadier = (name: string, atk = 4) => changed((o) => { o.weapons.push(weapon('G', name, 'ranged', [{ atk, hit: 4, dmg: 2, crit: 4, wr: ['Range 6"', 'Blast 2"'] }])); });
    const card = { ...KEEPER, text: ['Grenadier: This operative can use frag grenades (see universal equipment).'] };
    const right = one(grenadier('Frag Grenade'), card).filter((l) => l.what.startsWith('Frag'));
    assert.deepEqual(right.map((l) => [l.list, ...l.marks]), Array.from({ length: 5 }, () => ['agreed', 'universal']));
    assert.deepEqual(brief(one(grenadier('Frag Grenade', 5), card)), [['Frag Grenade: Atk', 'differs', '5', '4', 'universal']]);
    // The site has forgotten one of the two
    const both = { ...KEEPER, text: ['Grenadier: This operative can use frag and krak grenades (see universal equipment).'] };
    assert.deepEqual(open(one(grenadier('Frag Grenade'), both)).map((l) => [l.what, l.book, l.values]), [['weapon only named on the page', 'Krak grenade', 0]]);
    for (const [name, text] of [['Smelly Grenade', card.text], ['Frag Grenade', []]] as const) {
      const [line] = one(grenadier(name), { ...card, text: [...text] }).filter((l) => l.what === name);
      assert.deepEqual([line.list, line.values], ['not compared', 5], name);
    }
  });

  test('every action a card names beside another is on the list, also when a text of ours names it; a mere comparison with one is not', () => {
    const universal = () => { const p = equipmentPage([['Frag grenade', '4', '4+', '2/4', 'Blast 2"']]); put(p.words, 1278, 2000, 'SMOKE GRENADE', 24); put(p.words, 1960, 2000, '1AP', 24); put(p.words, 1278, 2400, 'STUN GRENADE', 24); put(p.words, 1960, 2400, '1AP', 24); return [p]; };
    const named = (sentence: string, f: (o: Operative) => void = () => {}) => {
      const r = compared(pack(team([changed(f)])), { [UNIVERSAL]: universal(), [FILE]: [page({ ...KEEPER, text: [sentence] })] });
      assert.deepEqual(r.problems, []);
      return open(r.lines).map((l) => [l.what, l.book, ...l.marks]);
    };
    const line = (name: string, ...more: string[]) => ['action only named on the page', name, 'only on the page', 'universal', ...more];
    assert.deepEqual(named('This operative can use smoke and stun grenades (see universal equipment).'), [line('SMOKE GRENADE'), line('STUN GRENADE')]);
    // Our text is the card's sentence, but there is no action to tap
    assert.deepEqual(named('This operative can use smoke and stun grenades (see universal equipment).', (o) => { o.abilities[0].text = 'This operative can use smoke and stun grenades.'; }), [line('SMOKE GRENADE'), line('STUN GRENADE', 'a text of ours names it')]);
    assert.deepEqual(named('The fog is the same as a smoke grenade (see universal equipment).'), []);
  });

  test("a grenade of the team's own equipment that the card names is found too, and not where our operative has it", () => {
    const card = { ...KEEPER, text: ['Grenadier: This operative can use smelly and krak grenades (see faction and universal equipment).'] };
    const books = { [UNIVERSAL]: GRENADES, [FILE]: [page(card), equipmentPage([['Smelly grenade', '4', '4+', '2/4', 'Range 6"']])] };
    const named = (op: object) => compared(pack(team([op])), books).lines.filter((l) => / only named on the page/.test(l.what) && /smelly/i.test(l.book!)).map((l) => [l.what, l.book, l.marks]);
    assert.deepEqual(named(keeper()), [['weapon only named on the page', 'Smelly grenade', ['only on the page', 'equipment']]]);
    assert.deepEqual(named(changed((o) => { o.weapons.push(weapon('G', 'Smelly Grenade', 'ranged', [{ atk: 4, hit: 4, dmg: 2, crit: 4, wr: ['Range 6"'] }])); })), []);
  });

  test('a value from another card comes with the sentence of the own card: name, sentence and line, each from its page', () => {
    const op = changed((o) => { o.weapons.push(weapon('G', 'Frag Grenade', 'ranged', [{ atk: 4, hit: 3, dmg: 2, crit: 4, wr: ['Range 6"', 'Blast 2"'] }])); });
    const hit = find(one(op, { ...KEEPER, text: ['Grenadier: This operative can use frag grenades (see universal', 'equipment). Whenever it is doing so, improve the Hit stat by 1.', 'Another rule that nobody asked about.'] }), 'Frag Grenade: Hit');
    assert.deepEqual(hit.marks, ['universal', 'the card says: improve the Hit']);
    const [name, sentence, row] = hit.parts!;
    assert.deepEqual([name.file, sentence.file, row.file, row.page], [FILE, FILE, UNIVERSAL, 2]);
    // From the first line of the rule to the line that improves the Hit, and not the rule after it
    assert.ok(sentence.box[1] > name.box[3], 'below the strip with the name');
    const high = sentence.box[3] - sentence.box[1];
    assert.ok(high > 60 && high < 100, `two lines of 37, got ${high}`);
  });

  test('the weapons of equipment are compared with their own table; one without the heading WR has no rules', () => {
    const knife = (atk: number, wr: string[]) => ({ id: 'E', name: 'Oyster Knives', text: '', category: 'Faction Equipment', weapon: { id: 'W', name: 'Oyster Knife', type: 'melee', profiles: [{ atk, hit: 4, dmg: 3, crit: 4, wr }] } });
    const lines = (item: object, wr: string | null) => { const r = compared(pack(team([keeper()], { equipment: [item] })), { [FILE]: [page(KEEPER), equipmentPage([['Oyster knife', '3', '4+', '3/4', wr]])] }); assert.deepEqual(r.problems, []); return r.lines; };
    assert.deepEqual(open(lines(knife(3, []), null)), []);
    assert.deepEqual(open(lines(knife(3, ['Lethal 5+']), 'Lethal 5+')), []);
    assert.deepEqual(brief(lines(knife(4, ['Hot']), null)), [['Oyster Knife: Atk', 'differs', '4', '3', 'equipment'], ['Oyster Knife: rules', 'differs', 'Hot', '-', 'equipment']]);
  });

  test('both sides of a card: what stands on the back is found, and stats that do not agree on both are not compared', () => {
    const back: Card = { name: KEEPER.name, actions: KEEPER.actions };
    assert.deepEqual(open(one(keeper(), { ...KEEPER, actions: [] }, back)), []);
    const line = find(one(keeper(), { ...KEEPER, actions: [] }, { ...back, wounds: '9' }), 'wounds');
    assert.deepEqual([line.list, line.reason], ['not compared', 'two cards of this name disagree: 8 and 9']);
  });

  test('two books of equal rank that disagree: not compared, with both values', () => {
    const op = { ...keeper(), id: 'SPEC-NPO-TY-X', name: 'TYR: Lamplighter Keeper' };
    const rest = Object.fromEntries(['volkus_compound', 'sniper_rules', 'shadowhunt', 'mission_pack_tomb_world'].map((n) => [`x_${n}.pdf`, [page()]]));
    const r = compared(pack({ ...team([op]), id: 'SPEC-NPO' }), { ...rest, 'x_typhon_mission_pack.pdf': [page(KEEPER)], 'x_terror_on_devlan.pdf': [page({ ...KEEPER, wounds: '9' })] });
    assert.deepEqual(r.problems, []);
    assert.deepEqual(open(r.lines).map((l) => [l.what, l.list]), [['wounds', 'not compared']]);
    assert.match(open(r.lines)[0].reason!, /two books of equal rank disagree: 8 .*, 9 /);
  });

  test('a reading from a picture below the limit is not compared, and a letter the file does not name is not read', () => {
    const scan = { page: 9, size: [2480, 3508], words: reader.wordsOfReading([[100, 100, 200, 150, 'NAME', 1], [420, 100, 480, 150, 'ATK', 1], [580, 100, 640, 150, 'HIT', 1], [740, 100, 800, 150, 'DMG', 1], [900, 100, 950, 150, 'WR', 1], [1700, 100, 1900, 150, 'ALTERNATIVES', 1],
      [100, 152, 330, 197, 'Old', 1], [100, 200, 330, 245, 'flare', 1], [100, 248, 330, 293, 'pistol', 1], [430, 200, 470, 245, '4', 0.6], [580, 200, 640, 245, '3+', 0.99], [735, 200, 805, 245, '3/4', 0.99], [900, 200, 1300, 245, 'Piercing 1', 0.9], [1700, 200, 1900, 245, 'Lantern', 1],
      [100, 600, 300, 650, 'Small (S)', 1], [400, 500, 500, 540, 'CONTROL*', 1], [600, 500, 700, 540, 'MOVE', 1], [800, 500, 900, 540, 'SAVE', 1], [1000, 500, 1150, 540, 'WOUNDS', 1], [430, 600, 470, 650, '4', 1], [630, 600, 670, 650, '6"', 1], [830, 600, 870, 650, '4+', 1], [1050, 600, 1090, 650, '35', 0.5]]) };
    const book = reader.bookOfNemesis('scan.pdf', [scan]);
    const op = { ...keeper(), id: 'SPEC-NEM-S', name: 'Nemesis - Small', stats: { APL: 4, move: 6, save: 4, wounds: 35 }, abilities: [], weapons: [weapon('A', 'Old Flare Pistol', 'ranged', [{ atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Piercing 1'] }]), weapon('B', 'Lantern', 'ranged', [{ atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Piercing 1'] }])] };
    const data = pack({ ...team([op]), id: 'SPEC-NEM' });
    const library = check.makeLibrary(['nemesis operatives - dossier.pdf', UNIVERSAL], (n: string) => (n === UNIVERSAL ? reader.bookOf24(n, GRENADES) : book), data, () => 'publisher');
    const { lines, problems }: { lines: Line[]; problems: string[] } = check.compareAll(data, 'kt24', library);
    assert.deepEqual(problems, []);
    for (const what of ['Old Flare Pistol: Atk', 'Lantern: Atk', 'wounds']) { const l = find(lines, what); assert.equal(l.list, 'not compared', what); assert.match(l.reason!, /sureness of 0\.[56]0/); assert.ok(l.marks.includes('scan')); }
    for (const what of ['APL', 'Old Flare Pistol: name', 'Old Flare Pistol: Hit', 'Lantern: Dmg', 'Lantern: rules']) assert.equal(find(lines, what).list, 'agreed', what);

    const torn = find(one(keeper(), withRow(0, { name: 'Fla\ufffd pistol' })), 'Flare Pistol: name');
    assert.deepEqual([torn.list, torn.reason], ['not compared', 'a letter of the name was not read']);
  });

  /** A page of plain text, each line with its height */
  const written = (n: number, ...rows: [string, number?][]) => { const words: Word[] = []; rows.forEach(([t, high], i) => put(words, 300, 300 + i * 120, t, high ?? 21)); return { page: n, size: [2480, 3508], words }; };
  const at = (n: number, p: object) => ({ ...p, page: n });

  test('the update log in a team\'s file counts for nothing: no table, price, sentence or number of it; what follows it counts again', () => {
    const op = changed((o) => { o.options.push({ id: 'L', name: 'Leader - Wick', text: 'It gains 7 lanterns of oil.', wounds: 1 }); });
    const data = (more: object = {}) => pack(team([op], { rules: [{ id: 'R', name: 'Swim', text: '', ap: 1 }], equipment: [{ id: 'E', name: 'Oyster Knives', text: '', category: 'Faction Equipment', weapon: { id: 'W', name: 'Oyster Knife', type: 'melee', profiles: [{ atk: 3, hit: 4, dmg: 3, crit: 4, wr: [] }] } }], ...more }));
    const says: [string, number?][] = [['It gains 7 lanterns of oil.'], ['Add 1 to that Keeper operative’s Wounds stat for the battle.']];
    const swim = (n: number) => { const p = written(n, ...says); put(p.words, 574, 2000, 'SWIM', 24); put(p.words, 1869, 2000, '1AP', 24); p.words.push(...equipmentPage([['Oyster knife', '3', '4+', '3/4', '-']]).words.map((w) => [w[0], w[1] + 2000, w[2], w[3] + 2000, w[4], w[5]] as Word)); return p; };
    const title = written(2, ['LAMPLIGHTERS: UPDATE LOG', 60]), end = written(4, ['LAMPLIGHTER OPERATIVES', 60], ['A keeper has 3 lamps.']);
    const wanted = (files: unknown[]) => compared(data(), { [FILE]: files }).lines.filter((l) => /^(AP of Swim|Oyster|Wounds of)/.test(l.what)).map((l) => [l.what, l.list, ...l.marks]);
    // The same page counts where it is no part of the log: before its title, and after its end
    assert.ok(wanted([page(KEEPER), swim(3)]).every(([, list]) => list === 'agreed'));
    assert.ok(wanted([page(KEEPER), title, end, swim(5)]).every(([, list]) => list === 'agreed'));
    assert.deepEqual(wanted([page(KEEPER), title, swim(3), end]), [['AP of Swim', 'not compared'], ['Oyster Knife', 'not compared', 'equipment'], ['Wounds of Leader - Wick', 'differs', 'only on the site']]);
    const book = reader.bookOf24(FILE, [page(KEEPER), title, swim(3), end, swim(5)]);
    assert.deepEqual([book.log, book.pages.map((p: { page: number }) => p.page)], [[2, 3], [1, 4, 5]]);
    const files: Record<string, unknown[]> = { [UNIVERSAL]: GRENADES, [FILE]: [page(KEEPER), title, swim(3), end] };
    const library = check.makeLibrary(Object.keys(files), (n: string) => reader.bookOf24(n, files[n]), data(), () => 'publisher');
    assert.deepEqual(reader.textNumbers24(data().teams[0], library).lines.map((l: string[]) => [l[3], l[5]]), [['7', 'in the update log, PDF page 3']]);
    const without = { ...library, book: (part: string) => ({ ...library.book(part), logged: [] }) };
    assert.deepEqual(reader.textNumbers24(data().teams[0], without).lines.map((l: string[]) => l[5]), ['']);
  });

  test('a name with a word missing or added differs, also when the word is a keyword; only the words of the team\'s name may be left over', () => {
    const named = (name: string, title = KEEPER.name) => brief(one(changed((o) => { o.name = name; }), { ...KEEPER, name: title })).map(([what, list, , , ...marks]) => [what, list, ...marks]);
    assert.deepEqual(named('Keeper'), []);
    for (const [name, title] of [['Lamplighter Harbour Keeper'], ['Lamplighter Veteran Keeper'], ['Keeper', 'LAMPLIGHTER HARBOUR KEEPER'], ['Lamplighter Keeper Sergeant'], ['Keeper of the Lamp', 'KEEPER OF LAMP']] as [string, string?][]) assert.deepEqual(named(name, title), [['name', 'differs', 'near name']], name + ' / ' + title);
  });

  test('names that agree but for a word of the team\'s name are counted for each team', () => {
    const count = (name: string) => { const data = pack(team([changed((o) => { o.name = name; })])); const { lines, expected } = compared(data, { [FILE]: [page(KEEPER)] }) as unknown as { lines: Line[]; expected: object }; return check.countsOf(lines, data, 'kt24', expected)['names that agree but for a word of the team\'s name']; };
    assert.deepEqual([count('Keeper'), count('Lamplighter Keeper')], [{ [TEAM]: 1 }, {}]);
  });

  test('an action whose price the file prints twice, and not the same, is not compared, with both', () => {
    const swim = (n: number, ap: string) => { const p = written(n, ['Rules of the team']); put(p.words, 574, 2000, 'SWIM', 24); put(p.words, 1869, 2000, ap, 24); return p; };
    const op = changed((o) => { o.abilities.push({ id: 'S', name: 'Swim', kind: 'action', ap: 1, text: '' }); });
    const line = (second: string) => find(compared(pack(team([op])), { [FILE]: [page(KEEPER), swim(2, '1AP'), swim(3, second)] }).lines, 'AP of Swim');
    assert.deepEqual([line('2AP').list, line('2AP').reason, line('1AP').list], ['not compared', 'the file prints two prices: 1 and 2', 'agreed']);
  });

  test("the sentence that explains a starred rule under a table is no part of the table's value", () => {
    const lines = (rules: string) => brief(compared(pack(team([keeper()])), { [FILE]: [page(KEEPER), at(3, equipmentPage([['Oyster knife', '3', '4+', '3/4', rules]]))] }).lines).map((l) => l[3]);
    assert.deepEqual(lines('Brutal, Salt* *Salt: This wound stays open.'), ['Oyster knife | 3 | 4+ | 3/4 | Brutal, Salt*']);
    assert.deepEqual(lines('Brutal, Salt *Tide: Nobody knows.'), ['Oyster knife | 3 | 4+ | 3/4 | Brutal, Salt *Tide: Nobody knows.'], 'no rule of that name has the star: then nothing is cut off unseen');
  });

  test('a table whose rules were not read shows the line of our own text beside it, so a settled row goes stale when that changes', () => {
    const lines = (text: string, settled: object[] = []) => compared(pack(team([keeper()], { equipment: [{ id: 'E', name: 'Oyster Knife', text, category: 'Faction Equipment' }] })), { [FILE]: [page(KEEPER), at(3, equipmentPage([['Oyster knife', '3', '4+', '3/4', '']]))] }, { settled });
    const ours = 'Once per battle:\n\nNAME · ATK · HIT · DMG\nOyster knife · 3 · 4+ · 3/4\nWR\nBrutal\n\nIt is sharp.';
    const tables = (r: { lines: Line[] }) => r.lines.filter((l) => l.what === 'weapon table only on the page');
    const [line] = tables(lines(ours));
    assert.deepEqual([line.site, line.book], ['Oyster knife · 3 · 4+ · 3/4 · WR · Brutal', 'Oyster knife | 3 | 4+ | 3/4 | rules not read']);
    const row = { edition: 'kt24', at: line.at, site: line.site, book: line.book, file: 'f', page: 3, who: 'editor', why: 'seen' };
    assert.deepEqual(tables(lines(ours, [row])).map((l) => l.list), ['settled']);
    const stale = lines(ours.replace('Brutal', 'Lethal 5+'), [row]);
    assert.deepEqual([tables(stale).map((l) => l.list), stale.said.filter((t: string) => t.includes('open again')).length], [['differs'], 1]);
    assert.deepEqual(tables(lines('An oyster knife.')).map((l) => l.site), ['An oyster knife.'], 'no such line: then the text that names it');
    assert.deepEqual(tables(lines('Nothing.')).map((l) => l.site), ['Oyster Knife'], 'only the name of the item');
  });

  test('a weapon table of the book that no item of ours has is on the list, for the team and for the universal equipment', () => {
    const files = { [FILE]: [page(KEEPER), at(3, equipmentPage([['Oyster knife', '3', '4+', '3/4', '-']]))] };
    const item = { id: 'E', name: 'Oyster Knife (x1)', text: '', category: 'Faction Equipment' };
    const weapons = { id: 'W', name: 'Oyster Knife', type: 'melee', profiles: [{ atk: 3, hit: 4, dmg: 3, crit: 4, wr: [] }] };
    const lines = (equipment: object[], more: object = {}) => brief(compared({ ...pack(team([keeper()], { equipment })), ...more }, files).lines);
    assert.deepEqual(lines([{ ...item, weapon: weapons }]), []);
    assert.deepEqual(lines([]), [['weapon table only on the page', 'differs', '', 'Oyster knife | 3 | 4+ | 3/4 | -', 'only on the page', 'equipment']]);
    // The item is there and has lost its weapon: a text of ours names it, and the line stands all the same
    assert.deepEqual(lines([item]).map((l) => [l[0], l.at(-1)]), [['weapon table only on the page', 'a text of ours names it']]);
    const frag = { id: 'F', name: 'Explosive Grenade', text: '', category: 'Universal Equipment', weapon: { id: 'W', name: 'Frag Grenade', type: 'ranged', profiles: [{ atk: 4, hit: 4, dmg: 2, crit: 4, wr: ['Range 6"', 'Blast 2"'] }] } };
    assert.deepEqual(lines([{ ...item, weapon: weapons }], { universalEquipment: [frag] }).map((l) => [l[0], l[3]]), [['weapon table only on the page', 'Krak grenade | 4 | 4+ | 4/5 | Range 6", Piercing 1']]);
  });

  test('a weapon of the equipment on an operative: compared only where his card names it, and with the mark of an improved Hit', () => {
    const op = changed((o) => { o.weapons.push(weapon('G', 'Smelly Grenade', 'ranged', [{ atk: 4, hit: 3, dmg: 2, crit: 4, wr: ['Range 6"'] }])); });
    const lines = (o: object, ...says: string[]) => compared(pack(team([o])), { [UNIVERSAL]: GRENADES, [FILE]: [page({ ...KEEPER, text: says }), at(3, equipmentPage([['Smelly grenade', '4', '4+', '2/4', 'Range 6"']]))] }).lines.filter((l) => /^(Smelly|Frag)/.test(l.what));
    assert.deepEqual(brief(lines(op, 'Nothing about it, and see universal equipment.')), [['Smelly Grenade', 'not compared', '', '']]);
    assert.match(lines(op)[0].reason!, /the card does not name this weapon/);
    assert.deepEqual(brief(lines(op, 'This operative can use smelly and krak grenades (see faction', 'equipment). Whenever it does, improve the Hit stat by 1.')), [['Smelly Grenade: Hit', 'differs', '3+', '4+', 'equipment', 'the card says: improve the Hit']]);
    // A frag grenade for one whose card speaks of krak grenades alone
    const frag = changed((o) => { o.weapons.push(weapon('G', 'Frag Grenade', 'ranged', [{ atk: 4, hit: 4, dmg: 2, crit: 4, wr: ['Range 6"', 'Blast 2"'] }])); });
    assert.deepEqual(brief(lines(frag, 'This operative can use krak grenades (see universal equipment).')), [['Frag Grenade', 'not compared', '', '']]);
  });

  test('a Hit that equals the table does not agree where the card improves it: the rule was forgotten', () => {
    const lines = (hit: number, ...says: string[]) => brief(one(changed((o) => { o.weapons.push(weapon('G', 'Frag Grenade', 'ranged', [{ atk: 4, hit, dmg: 2, crit: 4, wr: ['Range 6"', 'Blast 2"'] }])); }), { ...KEEPER, text: ['This operative can use frag grenades (see universal equipment).', ...says] }));
    for (const hit of [3, 4]) assert.deepEqual(lines(hit, 'Whenever it does, improve the Hit stat by 1.'), [['Frag Grenade: Hit', 'differs', hit + '+', '4+', 'universal', 'the card says: improve the Hit']]);
    assert.deepEqual(lines(4), []);
  });

  test('a weapon of the equipment is not named by the line of another weapon that holds its name', () => {
    const op = changed((o) => { o.weapons.push(weapon('H', 'Hook', 'melee', [{ atk: 3, hit: 4, dmg: 4, crit: 5, wr: [] }])); });
    const lines = (...says: string[]) => compared(pack(team([op], { equipment: [{ id: 'E', name: 'Hook', text: '', category: 'Faction Equipment', weapon: { id: 'W', name: 'Hook', type: 'melee', profiles: [{ atk: 3, hit: 4, dmg: 4, crit: 5, wr: [] }] } }] })), { [FILE]: [page({ ...KEEPER, text: says }), at(3, equipmentPage([['Hook', '3', '4+', '4/5', '-']]))] }).lines.filter((l) => /^Hook/.test(l.what) && l.operative === 'Lamplighter Keeper');
    assert.deepEqual(brief(lines()), [['Hook', 'not compared', '', '']]);
    assert.ok(lines('This operative has a hook (see faction equipment).').every((l) => l.list === 'agreed'));
  });

  test('a grenade action without AP on the site, where the card refers to the universal equipment, differs', () => {
    const swell = (() => { const p = written(2, ['Universal']); put(p.words, 574, 2000, 'SMOKE GRENADE', 24); put(p.words, 1869, 2000, '1AP', 24); return p; })();
    const lines = (ap?: number) => brief(compared(pack(team([changed((o) => { (o.abilities as object[]).push({ id: 'S', name: 'Smoke Grenade', kind: 'action', text: '', ...(ap ? { ap } : {}) }); })])), { [UNIVERSAL]: [swell], [FILE]: [page({ ...KEEPER, text: ['This operative can perform the smoke grenade action (see universal equipment).'] })] }).lines);
    assert.deepEqual(lines(1), []);
    assert.deepEqual(lines(), [['AP of Smoke Grenade', 'differs', '', '1', 'universal']]);
  });

  test('an action of the whole team without AP on the site, where the file prints the price, differs', () => {
    const files = { [FILE]: [page(KEEPER), (() => { const p = written(2, ['Rules of the team']); put(p.words, 574, 2000, 'SWIM', 24); put(p.words, 1869, 2000, '1AP', 24); return p; })()] };
    const lines = (rule: object) => brief(compared(pack(team([keeper()], { rules: [{ id: 'R', name: 'Swim', text: '', ...rule }] })), files).lines);
    assert.deepEqual(lines({ ap: 1 }), []);
    assert.deepEqual(lines({}), [['AP of Swim', 'differs', '', '1']]);
  });

  test('numbers in sentences: one that stands beside no equal neighbour is named; "1D6" for "D6" and "2" for "two" are not', () => {
    const text = (t: string) => { const data = pack(team([keeper()], { ploys: [{ id: 'P', name: 'Fog', kind: 'strategy', cp: 1, text: t }] })); const library = check.makeLibrary([FILE, UNIVERSAL], (n: string) => reader.bookOf24(n, n === FILE ? [page({ ...KEEPER, text: ['Roll one D6 and add two lanterns within 6" of the pier'] })] : GRENADES), data, () => 'publisher'); return reader.textNumbers24(data.teams[0], library).lines.map((l: string[]) => l[3]); };
    assert.deepEqual(text('Roll 1D6 and add 2 lanterns within 6" of the pier'), []);
    assert.deepEqual(text('Roll 1D6 and add 3 lanterns within 6" of the pier'), ['3']);
  });
});
