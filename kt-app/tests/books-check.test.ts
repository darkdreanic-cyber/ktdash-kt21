// tools/books/check.mjs: the part of the whole-book check that all editions share. What it must never do is lose a value in silence, or
// let a decision of the editor hide a place whose values have changed since. Everything here is invented; no book is needed.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const check = await import(new URL('../tools/books/check.mjs', import.meta.url).href);

type Line = { team: string; operative: string; what: string; at: string; site: string; book: string; verdict: string; marks: string[]; values: number; list?: string };
const line = (change: Partial<Line> = {}): Line => ({ team: 'T', operative: 'Keeper', what: 'wounds', at: 'teams/T/operatives/K/stats/wounds', site: '8', book: '9', verdict: 'differs', marks: [], values: 1, ...change });
const row = (change: object = {}) => ({ edition: 'kt24', at: 'teams/T/operatives/K/stats/wounds', site: '8', book: '9', file: 'x.pdf', page: 1, who: 'editor', why: 'M0', ...change });
const lists = (lines: Line[], rows: object): string[] => check.judge(lines, rows).lines.map((l: Line) => l.list);

describe('the whole-book check, the shared part', () => {
  test('a settled row takes its place off the list while both values are as written, and no longer once one has changed', () => {
    const settled = [row()];
    const { lines, said } = check.judge([line()], { settled });
    assert.deepEqual([lines[0].list, lines[0].who, lines[0].why, said], ['settled', 'editor', 'M0', []]);
    for (const change of [{ site: '7' }, { book: '10' }]) {
      const r = check.judge([line(change)], { settled });
      assert.equal(r.lines[0].list, 'differs', JSON.stringify(change));
      assert.match(r.said[0], /open again/);
    }
  });

  test('a settled row for something only on the page, and one that fits nothing', () => {
    const only = line({ at: 'teams/T#page-only:GHOST', what: 'card only on the page', site: '', book: 'GHOST', values: 0 });
    assert.deepEqual(lists([only], { settled: [row({ at: only.at, site: '', book: 'GHOST' })] }), ['settled']);
    assert.match(check.judge([line({ verdict: 'agrees', site: '9' })], { settled: [row()] }).said[0], /no longer needed/);
  });

  test('a row in faults.json leaves the place on the list, marked; when the site has the book\'s value, the row can go', () => {
    const r = check.judge([line()], { faults: [row()] });
    assert.deepEqual([r.lines[0].list, r.lines[0].marks], ['differs', ['fault, seen']]);
    assert.match(check.judge([line({ verdict: 'agrees', site: '9' })], { faults: [row()] }).said[0], /mended, the row can go/);
  });

  test('a place that stands in our own lists has the mark with its page, and is not hidden', () => {
    for (const at of [line().at, `${line().at}/Lethal 5+`]) { const [l] = check.judge([line()], { ours: [{ at, seen: 'page 7' }] }).lines; assert.deepEqual([l.list, l.marks], ['differs', ['our list: page 7']]); }
  });

  test('a line without a verdict that is known is never counted as agreed', () => {
    for (const verdict of ['not compared', 'differs', '', 'same']) assert.notEqual(lists([line({ verdict })], {})[0], 'agreed', verdict);
  });

  test('the sum: a value that was dropped, one counted twice and a team too many are each named', () => {
    const judged = (...l: Line[]) => check.judge(l, {}).lines;
    const both = [line(), line({ at: 'b', verdict: 'not compared', values: 4 })];
    assert.deepEqual(check.wrongSums(judged(...both), { T: 5 }), []);
    assert.match(check.wrongSums(judged(both[0]), { T: 5 })[0], /T: the pack holds 5 values, the lists 1/);
    assert.match(check.wrongSums(judged(both[0]), { T: 1, U: 3 })[0], /U: the pack holds 3 values, the lists 0/);
    assert.match(check.wrongSums(judged(both[0], both[0]), { T: 2 })[0], /counted twice/);
    assert.equal(check.wrongSums(judged(line({ values: 0 }), line({ values: 0 })), {}).length, 0);
  });

  test('exit code: 0 no open difference, 1 a difference, 2 a problem whatever else there is', () => {
    const settled = { ...line(), list: 'settled' }, differs = { ...line(), list: 'differs' };
    assert.equal(check.exitCode({ problems: [], lines: [settled] }), 0);
    assert.equal(check.exitCode({ problems: [], lines: [settled, differs] }), 1);
    assert.equal(check.exitCode({ problems: ['x'], lines: [] }), 2);
  });

  const operative = { id: 'K', name: 'Keeper', stats: { APL: 2, move: 6, save: 4, wounds: 8 }, baseSize: 28, keywords: [], isLeader: false, weapons: [{ id: 'W', name: 'Hook', type: 'melee', isDefault: true, profiles: [{ atk: 1, hit: 2, dmg: 3, crit: 4, wr: [] }, { name: 'x', atk: 1, hit: 2, dmg: 3, crit: 4, wr: ['Hot'] }] }], abilities: [{ id: 'A', name: 'a', text: '', kind: 'action', ap: 1 }, { id: 'B', name: 'b', text: '', kind: 'ability' }], portrait: '' };
  const pack = { id: 'p', edition: 'kt24', schemaVersion: 1, teams: [{ id: 'NO-BOOK', name: 'T', operatives: [operative], ploys: [], equipment: [], rules: [{ id: 'R', name: 'r', text: '', kind: 'rule', ap: 0 }] }] };
  const nothing = () => check.makeLibrary(['key_downloads_universal_equipment.pdf'], (file: string) => ({ file, cards: [], tables: [], actions: [], pages: [] }), pack);

  test('how many values there are is counted from the pack alone, and a team without a book leaves all of them not compared', () => {
    assert.deepEqual(check.expectedValues(pack, 'kt24'), { 'NO-BOOK': 7 + 2 * 5 + 1 + 1 });
    const { lines, problems } = check.compareAll(pack, 'kt24', nothing());
    assert.deepEqual(problems, []);
    assert.deepEqual(lines.map((l: Line) => [l.what, l.list, l.values]), [['whole card', 'not compared', 18], ['AP of r', 'not compared', 1]]);
  });

  test('a comparison that loses a value does not pass: the sum does not come out, the team is named, exit code 2', () => {
    const whole = check.compareAll(pack, 'kt24', nothing()).lines as Line[];
    for (const lost of [whole.slice(1), whole.map((l, i) => (i ? l : { ...l, values: l.values - 1 })), []]) {
      const r = check.compareAll(pack, 'kt24', nothing(), { compare: { team: () => lost, universal: () => [] } });
      assert.match(r.problems[0], /^NO-BOOK: the pack holds 19 values, the lists (1|18|0)$/);
      assert.equal(check.exitCode(r), 2);
    }
  });

  test('a field of the pack that stands in no list stops the run, by name', () => {
    assert.throws(() => check.compareAll({ ...pack, teams: [{ ...pack.teams[0], operatives: [{ ...operative, mood: 'sour' }] }] }, 'kt24', nothing()), /teams\[\]\.operatives\[\]\.mood/);
    assert.deepEqual(check.unknownFields(pack, 'kt24'), []);
  });

  test('every field of the published data stands in a list', () => {
    const published = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8'));
    assert.deepEqual(check.unknownFields(published, 'kt24'), []);
  });

  test('a file that is missing, or there twice, is a problem that is named; the other teams run on', () => {
    const two = { ...pack, teams: [{ ...pack.teams[0], id: 'AEL-MND', rules: [] }, { ...pack.teams[0], id: 'IMP-KAS', rules: [] }] };
    const book = (file: string) => ({ file, cards: [], tables: [], actions: [], pages: [] });
    const r = check.compareAll(two, 'kt24', check.makeLibrary(['a_mandrakes.pdf', 'b_mandrakes.pdf', 'key_downloads_universal_equipment.pdf'], book, two));
    assert.deepEqual(r.problems, ['two files for one team: a_mandrakes.pdf and b_mandrakes.pdf', 'no file for "kasrkin"']);
    assert.equal(check.exitCode(r), 2);
    assert.deepEqual(r.lines.map((l: Line & { reason: string }) => [l.team, l.list, l.reason]), [['AEL-MND', 'not compared', r.problems[0]], ['IMP-KAS', 'not compared', r.problems[1]]]);
  });

  test('settled.json and faults.json: a missing file, a broken one and a row without its reason stop the run, and never mean "nothing settled"', () => {
    const folder = mkdtempSync(join(tmpdir(), 'books-check-'));
    try {
      const file = join(folder, 'settled.json');
      assert.throws(() => check.readRows(file), /could not be read/);
      for (const [text, says] of [['[', /could not be read/], ['{}', /is no list/], [JSON.stringify([{ ...row(), why: undefined }]), /row 1 lacks why/]] as [string, RegExp][]) { writeFileSync(file, text); assert.throws(() => check.readRows(file), says); }
      writeFileSync(file, JSON.stringify([row()]));
      assert.equal(check.readRows(file).length, 1);
    } finally { rmSync(folder, { recursive: true }); }
  });

  test('the lists keep to their columns, with a tab or a line break in a value made a space', () => {
    const [head, first, end] = check.asTable(check.judge([{ ...line({ site: 'a\tb\nc' }), edition: 'kt24', sure: null, file: 'x.pdf', page: 3 }], {}).lines, 'differs').split('\n');
    assert.equal(head.split('\t').length, first.split('\t').length);
    assert.match(first, /\ta b c\t9\tx\.pdf\t3\tprinted text\t/);
    assert.equal(end, '');
  });

  test('what it is asked on the command line: an unknown edition or option stops it', () => {
    assert.deepEqual(check.argumentsOf(['kt24', '--team', 'X', '--no-cuts']), { edition: 'kt24', cuts: false, team: 'X' });
    for (const argv of [[], ['kt18'], ['kt24', '--tam', 'X'], ['kt24', '--team']]) assert.throws(() => check.argumentsOf(argv), check.Stop);
  });
});
