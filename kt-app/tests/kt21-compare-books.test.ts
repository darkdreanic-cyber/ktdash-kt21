// tools/books/compare.mjs lays the Kill Team 2021 data beside the printed cards. Its one promise is that it never says "same" about a
// value it did not read, so every way of not agreeing is tried here. Team, cards and pages are invented; no book is needed.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

const tool = await import(new URL('../tools/books/compare.mjs', import.meta.url).href);

type Segment = [number, number, number, number, string, number | null];
type Line = { verdict: string; value: string; weapon: string; data: string; page: string; marks: string[]; book: string; pdf: string | number };

const weapon = (wepname: string, A: string, BS: string, D: string, SR: string, weptype = 'R') => ({ wepname, weptype, profiles: [{ name: '', A, BS, D, SR }] });
const operative = {
  opname: 'Lantern Keeper', M: '3[CIRCLE]', APL: '2', GA: '1', DF: '3', SV: '4+', W: '8',
  keywords: 'LAMPLIGHTER, HARBOUR, <GUILD>, MEDIC, LANTERN KEEPER',
  weapons: [
    weapon('Flare Pistol', '4', '3+', '3/4', 'Rng 2[CIRCLE], Hvy, Lim'),
    weapon('Boat Hook', '3', '4+', '2/3', '', 'M'),
    { wepname: 'Oil Thrower', weptype: 'R', profiles: [{ name: 'Splash', A: '5', BS: '2+', D: '2/2', SR: 'Tor [CIRCLE]' }, { name: 'Jet', A: '4', BS: '3+', D: '4/5', SR: 'AP1, Bal' }] },
  ],
};
const cells = (A = '4', hit = '3+', D = '3/4') => [A, hit, D];
const printed = {
  name: 'LANTERN KEEPER', M: '30', APL: '2', GA: '1', DF: '3', SV: '4+', W: '8',
  rows: [
    ['Flare pistol', cells(), 'Rng 2O, Heavy', 'Limited'],
    ['Boat hook', cells('3', '4+', '2/3'), '-', '-'],
    ['Oil thrower Each time this weapon is used, select one', [], '', ''],
    ['- Splash', cells('5', '2+', '2/2'), 'Torrent O', '-'],
    ['- Jet', cells('4', '3+', '4/5'), 'AP1', 'Balanced'],
  ] as [string, (string | undefined)[], string, string][],
  keywords: 'LAMPLIGHTER, HARBOUR, <GUILD>, MEDIC, LANTERN KEEPER',
};
type Card = Omit<typeof printed, 'M'> & { M?: string };

/** A card as the reader stores it: pieces of text with their places at 300 dpi */
function page(card: Card, { top = 350, stats = true, sure = 0.99 as number | null } = {}): Segment[] {
  const out: Segment[] = [];
  const put = (x: number, y: number, text: string, high = 50, wide = text.length * 22) => { if (text) out.push([x - wide / 2, y - high / 2, x + wide / 2, y + high / 2, text, sure]); };
  const from = (x: number, y: number, text: string, high = 50) => put(x + text.length * 11, y, text, high);
  const x = 1880;
  from(300, top + 10, card.name, 80);
  if (stats) {
    put(x - 206, top, 'M', 70); put(x, top, 'APL', 75, 102); put(x + 202, top, 'GA', 70);
    put(x - 206, top + 101, card.M ?? '', 70); put(x, top + 101, card.APL, 70); put(x + 202, top + 101, card.GA, 70);
    put(x - 318, top + 201, 'DF', 70); put(x - 115, top + 201, 'SV', 70); put(x + 92, top + 201, 'W', 70);
    put(x - 318, top + 302, card.DF, 70); put(x - 115, top + 302, card.SV, 70); put(x + 92, top + 302, card.W, 70);
  } else {
    put(x, top, 'APL', 75, 102); put(x - 318, top + 201, 'DF', 70); put(x - 115, top + 201, 'SV', 70);
  }
  put(x - 1540, top + 420, 'NAME', 60); put(x - 984, top + 420, 'A', 60);
  card.rows.forEach(([name, [a, hit, d], rules, critical], i) => {
    const y = top + 475 + i * 53;
    from(x - 1590, y, name);
    put(x - 984, y, a ?? ''); put(x - 867, y, hit ?? ''); put(x - 748, y, d ?? '');
    put(x - 331, y, rules); put(x + 85, y, critical);
  });
  const end = top + 475 + card.rows.length * 53 + 40;
  from(x - 1590, end, 'ABILITIES', 60);
  from(x - 1590, end + 60, 'Bright Lamp: Something that no book says.', 45);
  from(x - 1630, end + 300, card.keywords, 45);
  return out;
}

const book = (name: string, ...pages: Segment[][]) => pages.flatMap((p, i) => tool.readCards(p, { book: name, page: i + 1 }));
const lines = (op: unknown, ...books: unknown[][]): Line[] => tool.compareOperative(op, books).lines;
const compared = (card: Card, options = {}) => lines(operative, book('one', page(card, options)));
const notSame = (list: Line[]) => list.filter((l) => l.verdict !== 'same');
const find = (list: Line[], value: string, name = '') => { const l = list.find((o) => o.value === value && o.weapon.startsWith(name)); assert.ok(l, `no line for ${name} ${value}`); return l; };
const withRow = (i: number, change: Partial<Record<0 | 1 | 2 | 3, unknown>>): Card => ({ ...printed, rows: printed.rows.map((r, n) => (n === i ? r.map((c, k) => (change as Record<number, unknown>)[k] ?? c) : r)) as Card['rows'] });

describe('Kill Team 2021 data against the books', () => {
  test('the same values give only "same": a circle read as 0, short names of rules, and a printed text layer without a sureness', () => {
    for (const sure of [0.99, null]) {
      const all = compared(printed, { sure });
      assert.deepEqual(notSame(all), []);
      assert.ok(all.length > 25, `only ${all.length} lines`);
      assert.ok(all.every((l) => !l.marks.includes('doubtful')));
    }
    for (const M of ['30', '3O', '3 O', '3 ○']) assert.equal(find(compared({ ...printed, M }), 'M').verdict, 'same', M);
    assert.ok(compared(printed, { sure: 0.7 }).every((l) => l.marks.includes('doubtful')), 'a reading below 0.8 is marked');
  });

  test('one changed digit, one missing rule and one missing keyword are each named, and nothing else', () => {
    const digit = notSame(compared({ ...printed, W: '7' }));
    assert.deepEqual(digit.map((l) => [l.value, l.verdict, l.data, l.page]), [['W', 'differs', '8', '7']]);

    const hit = notSame(compared(withRow(0, { 1: cells('4', '4+') })));
    assert.deepEqual(hit.map((l) => [l.weapon, l.value, l.verdict, l.data, l.page]), [['Flare Pistol', 'hit', 'differs', '3+', '4+']]);

    const rule = notSame(compared(withRow(0, { 3: '-' })));
    assert.deepEqual(rule.map((l) => [l.value, l.verdict, l.data, l.page]), [['special rules', 'differs', 'only in data: Lim', '']]);
    const more = notSame(compared(withRow(1, { 3: 'Stun' })));
    assert.deepEqual(more.map((l) => [l.weapon, l.verdict, l.data, l.page]), [['Boat Hook', 'differs', '', 'only on page: Stun']]);

    const word = notSame(compared({ ...printed, keywords: printed.keywords.replace('MEDIC, ', '') }));
    assert.deepEqual(word.map((l) => [l.value, l.verdict, l.data, l.page]), [['keywords', 'differs', 'only in data: MEDIC', '']]);
    assert.deepEqual(notSame(compared({ ...printed, keywords: 'HARBOUR, MEDIC, LAMPLIGHTER, LANTERN KEEPER, <GUILD>' })), [], 'another order is not a difference');
  });

  test('a value that was not read is never the same', () => {
    const none = compared(printed, { stats: false });
    for (const k of ['M', 'APL', 'GA', 'DF', 'SV', 'W']) assert.equal(find(none, k).verdict, 'not read', k);
    assert.equal(find(compared({ ...printed, M: '3' }), 'M').verdict, 'shape not read');
    assert.equal(find(compared({ ...printed, SV: '41' }), 'SV').verdict, 'not read');
    assert.equal(find(compared(withRow(0, { 2: 'Rng 2, Heavy' })), 'special rules', 'Flare').verdict, 'shape not read');
    assert.equal(find(compared(withRow(3, { 2: 'Torrent' })), 'special rules', 'Oil Thrower / Splash').verdict, 'shape not read');
    // No rule in the data and nothing read on the page, not even the dash: that is no reading
    assert.equal(find(compared(withRow(1, { 2: '', 3: '' })), 'special rules', 'Boat').verdict, 'not read');
    assert.equal(find(compared({ ...printed, keywords: 'LAMPLIGHTER, HARBOUR' }), 'keywords').verdict, 'not read');
    const lost = compared({ ...printed, rows: printed.rows.filter((_, i) => i !== 1) }).filter((l) => l.weapon === 'Boat Hook');
    assert.ok(lost.length === 5 && lost.every((l) => l.verdict === 'not read'));
    const nobody = lines(operative, []);
    assert.ok(nobody.length > 25 && nobody.every((l) => l.verdict === 'no page'));
  });

  test('"-" in the data and a weapon of equipment that the table lacks have verdicts of their own', () => {
    const op = { ...operative, M: '-', weapons: [...operative.weapons, weapon('Spare Lamp', '4', '3+', '2/2', 'Lim', 'E')] };
    const all = notSame(lines(op, book('one', page(printed))));
    assert.deepEqual(all.map((l) => [l.value, l.verdict]), [['M', 'no value'], ['weapon name', 'not in the weapon table']]);
  });

  test('a card of another team with the same name is not taken, even when its stats agree and those of the right card do not', () => {
    const right = { ...printed, W: '9', SV: '5+' };
    const wrong = { ...printed, keywords: 'WRECKER, HARBOUR, <GUILD>, LANTERN KEEPER' };
    const fewer = { ...printed, rows: printed.rows.slice(0, 2) };
    for (const other of [wrong, fewer]) {
      for (const pages of [[page(right), page(other)], [page(other), page(right)], [[...page(other), ...page(right, { top: 1750 })]]]) {
        const all = lines(operative, book('one', ...pages));
        assert.deepEqual(notSame(all).map((l) => [l.value, l.verdict, l.page]), [['SV', 'differs', '5+'], ['W', 'differs', '9']]);
      }
    }
    const equal = lines(operative, book('one', page(printed), page(printed)));
    assert.ok(equal.every((l) => l.verdict === 'not read'), 'two cards that fit equally decide nothing');
    const stranger = { ...printed, rows: [['Harpoon', cells(), '-', '-']] as Card['rows'] };
    assert.ok(lines(operative, book('one', page(stranger))).every((l) => l.verdict === 'no page'), 'a name without its weapons is no card');
  });

  test('a name that is only near is said, and its values are compared all the same', () => {
    const card = { ...withRow(0, { 0: 'Flair pistol' }), name: 'LANTERN KEEPER AGENT', W: '7' };
    assert.deepEqual(notSame(compared(card)).map((l) => [l.value, l.verdict]), [['operative name', 'name differs'], ['W', 'differs'], ['weapon name', 'name differs']]);
  });

  test('joined cells are split when they split in one way', () => {
    const joined = compared(withRow(0, { 1: [undefined, undefined, undefined] }));
    assert.equal(find(joined, 'A', 'Flare').verdict, 'not read');
    const at = (text: string, off: number) => ({ text, off, sure: 1 });
    const values = (...list: unknown[]) => Object.fromEntries(Object.entries(tool.splitCells(list)).map(([k, v]) => [k, (v as { text: string }).text]));
    assert.deepEqual(values(at('43+', -925), at('3/4', -748)), { A: '4', hit: '3+', D: '3/4' });
    assert.deepEqual(values(at('4', -984), at('4+3/5', -810)), { A: '4', hit: '4+', D: '3/5' });
    assert.deepEqual(values(at('43+3/4', -867)), { A: '4', hit: '3+', D: '3/4' });
    assert.equal(tool.splitCells([at('4', -984), at('3+', -867), at('617', -748)]).D.unclear, true);
  });

  test('two scans: the first decides, the second is asked when it differs or was not read', () => {
    const good = book('two', page(printed));
    const bad = book('one', page({ ...printed, W: '7' }));
    const mixed = find(lines(operative, bad, good), 'W');
    assert.deepEqual([mixed.verdict, mixed.book, mixed.pdf, mixed.page], ['scans differ', 'one | two', '1 | 1', '7']);
    const both = find(lines(operative, bad, book('two', page({ ...printed, W: '6' }))), 'W');
    assert.deepEqual([both.verdict, both.book, both.page], ['differs', 'one', '7']);
    const second = find(lines(operative, book('one', page(printed, { stats: false })), bad.map((c: object) => ({ ...c, book: 'two' }))), 'W');
    assert.deepEqual([second.verdict, second.book], ['differs', 'two']);
    assert.equal(find(lines(operative, good, bad), 'W').verdict, 'same');
    assert.equal(find(lines(operative, [], good), 'W').book, 'two');
  });

  test('a borrowed card: only the team keyword may be another', () => {
    const op = { ...operative, keywords: 'INQUISITORIAL AGENT, HARBOUR, MEDIC, INQUISITORIAL AGENT KEEPER' };
    const card = (keywords: string) => book('one', page({ ...printed, keywords }));
    const verdict = (keywords: string) => find(tool.compareOperative(op, [card(keywords)], { borrowed: 'LAMPLIGHTER' }).lines, 'keywords');
    assert.equal(verdict('LAMPLIGHTER, HARBOUR, MEDIC, LAMPLIGHTER KEEPER').verdict, 'borrowed card');
    const more = verdict('LAMPLIGHTER, HARBOUR, MEDIC, FLY, LAMPLIGHTER KEEPER');
    assert.deepEqual([more.verdict, more.data, more.page], ['differs', '', 'only on page: FLY']);
  });

  test('an update file is named by its page: the operative, the whole team, and not another team', () => {
    const team = { killteamname: 'Lamplighters', fireteams: [{ operatives: [operative] }] };
    const updates = tool.readUpdates([
      { name: 'Lamplighters.pdf', text: 'LAMPLIGHTER\nnothing here\fPage 4, Lantern Keeper\nA change' },
      { name: 'Slate.pdf', text: 'WRECKER\nAll operatives: a change\nLantern Keeper\fLAMPLIGHTER\nA\ndd 1 to something of all operatives.' },
    ]);
    const { pages, marks } = tool.updatesFor(updates, team, operative, { kind: 'stats', weapon: '' });
    assert.deepEqual([pages, marks], [['Lamplighters.pdf 2', 'Slate.pdf 2'], ['operative', 'team']]);
  });

  test('the list: no "same", the differences without an update first, one word at a time and never a line of a page', () => {
    const long = `${printed.keywords}, ${'EXTRAORDINARILY '.repeat(5)}LONG`;
    const all = compared({ ...withRow(0, { 1: cells('4', '4+') }), W: '7', M: '3', keywords: long })
      .map((l) => ({ ...l, team: 'X/Y', teamName: 'Lamplighters', operative: 'LK Lantern Keeper' }));
    all.find((l) => l.value === 'W')!.marks = ['operative'];
    const list = tool.ordered(all) as Line[];
    assert.deepEqual(list.map((l) => l.value), ['hit', 'keywords', 'W', 'M']);
    const table = tool.asTable(list) as string;
    assert.ok(!table.includes('\r') && table.endsWith('\n'));
    for (const row of tool.asTable(all).slice(0, -1).split('\n')) {
      const columns = row.split('\t');
      assert.equal(columns.length, 12);
      for (const cell of columns) assert.ok(!cell.includes('HARBOUR') && cell.length < 60, cell);
    }
    assert.match(tool.counts(all), /^group\tdiffers, no update page\t2$/m);
  });
});
