// tools/books/check.mjs: the part of the whole-book check that all editions share. What it must never do is lose a value in silence, or
// let a decision of the editor hide a place whose values have changed since. Everything here is invented; no book is needed.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, parse } from 'node:path';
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
  const nothing = () => check.makeLibrary(['key_downloads_universal_equipment.pdf'], (file: string) => ({ file, cards: [], tables: [], actions: [], pages: [] }), pack, () => 'publisher');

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
    const r = check.compareAll(two, 'kt24', check.makeLibrary(['a_mandrakes.pdf', 'b_mandrakes.pdf', 'key_downloads_universal_equipment.pdf'], book, two, () => 'publisher'));
    assert.deepEqual(r.problems, ['two files for one team: a_mandrakes.pdf and b_mandrakes.pdf', 'no file for "kasrkin"']);
    assert.equal(check.exitCode(r), 2);
    assert.deepEqual(r.lines.map((l: Line & { reason: string }) => [l.team, l.list, l.reason]), [['AEL-MND', 'not compared', r.problems[0]], ['IMP-KAS', 'not compared', r.problems[1]]]);
  });

  test("a fan-made file proves nothing: its team is not compared, whatever it says, and that is no problem of the run", () => {
    const fan = { ...pack, teams: [{ ...pack.teams[0], id: 'IMP-KAS' }] };
    // The file would agree with everything
    const card = { page: 1, title: 'KEEPER', stats: { APL: '2', move: '6"', save: '4+', wounds: '8' }, rows: [], actions: [], keywords: [], base: '28', box: [0, 0, 1, 1], text: '' };
    const load = (file: string) => ({ file, cards: [card], tables: [], actions: [{ name: 'R', ap: '0', page: 1, box: [0, 0, 1, 1] }], pages: [] });
    const run = (maker: string) => check.compareAll(fan, 'kt24', check.makeLibrary(['x_kasrkin.pdf', 'key_downloads_universal_equipment.pdf'], load, fan, (n: string) => (n === 'x_kasrkin.pdf' ? maker : 'publisher')));
    assert.ok(run('publisher').lines.some((l: Line) => l.list === 'agreed'));
    const r = run('fan');
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.lines.map((l: Line & { reason: string }) => [l.list, l.reason]), Array.from({ length: 2 }, () => ['not compared', 'only a fan-made file']));
  });

  test('a file nobody has a mark for ends the run with 2, and is not used; also one that no team needs, and a mark that says something else', () => {
    const book = (file: string) => ({ file, cards: [], tables: [], actions: [], pages: [] });
    const names = ['x_kasrkin.pdf', 'holiday_photos.pdf', 'key_downloads_universal_equipment.pdf'];
    const one = { ...pack, teams: [{ ...pack.teams[0], id: 'IMP-KAS', rules: [] }] };
    for (const [makerOf, who] of [[(n: string) => (n === 'x_kasrkin.pdf' ? undefined : 'publisher'), 'x_kasrkin.pdf'], [(n: string) => (n === 'holiday_photos.pdf' ? undefined : 'publisher'), 'holiday_photos.pdf'], [(n: string) => (n === 'x_kasrkin.pdf' ? 'somebody' : 'publisher'), 'x_kasrkin.pdf']] as [(n: string) => string | undefined, string][]) {
      const r = check.compareAll(one, 'kt24', check.makeLibrary(names, book, one, makerOf));
      assert.equal(r.problems.length, 1);
      assert.ok(r.problems[0].includes(who), r.problems[0]);
      assert.equal(check.exitCode(r), 2);
      assert.ok(r.lines.every((l: Line) => l.list === 'not compared'));
    }
    // And without any word on who made them
    assert.equal(check.makeLibrary(names, book, one).problems.length, 3);
  });

  test('the table of who made the files: every row says who and how one knows, and no file stands there twice', () => {
    for (const s of check.SOURCES) { assert.match(s.sha256, /^[0-9a-f]{64}$/, s.file); assert.ok(['publisher', 'fan'].includes(s.maker), s.file); assert.ok(s.how.length > 20, s.file); }
    assert.equal(new Set(check.SOURCES.map((s: { sha256: string }) => s.sha256)).size, check.SOURCES.length);
    assert.equal(check.SOURCES.find((s: { file: string }) => /Strike Force Variel/.test(s.file)).maker, 'fan');
  });

  test('what is shown: the same difference in a team once, every member with its number and its cut; a number stays with its place', () => {
    const shown = (operative: string, more: object = {}) => ({ ...line({ operative, at: `teams/T/${operative}`, ...more }), list: 'differs', page: 1, box: [0, 0, 1, 1] });
    const lines = [shown('A'), shown('B', { site: '7' }), shown('C'), shown('K', { what: 'keywords' }), { ...shown('S'), list: 'settled' }, { ...shown('N'), list: 'not compared', reason: 'not read' }];
    const groups = check.groupsOf(lines) as { section: number; members: (Line & { number: number })[] }[];
    assert.deepEqual(groups.map((g) => g.members.map((m) => m.operative)), [['A', 'C'], ['B'], ['K'], ['N']]);
    const first = check.numbered(groups);
    assert.deepEqual(groups.flatMap((g) => g.members.map((m) => m.number)), [1, 2, 3, 4, 5]);
    // A goes, D comes: nobody else moves, and the number of A is not given again
    const later = check.groupsOf([shown('D'), ...lines.slice(1)]) as typeof groups;
    check.numbered(later, first);
    assert.deepEqual(Object.fromEntries(later.flatMap((g) => g.members.map((m) => [m.operative, m.number]))), { D: 6, C: 2, B: 3, K: 4, N: 5 });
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

  test('the output folder: never inside a repository, whatever the way there, but for the two folders made for it', () => {
    const top = mkdtempSync(join(tmpdir(), 'out-'));
    try {
      const at = (...p: string[]) => join(top, ...p);
      for (const d of ['work/.git', 'work/books-check', 'work/plan', 'free', 'work/books-check/other']) mkdirSync(at(d), { recursive: true });
      writeFileSync(at('work/books-check/other/.git'), 'gitdir: elsewhere');
      symlinkSync(at('work/plan'), at('free/way'), 'junction');
      symlinkSync(at('work/books-check'), at('free/good'), 'junction');
      const ok = (p: string) => check.safeOut(at(p), [at('work/books-check'), at('free')]); // the temporary folder can itself lie in a repository
      for (const p of ['free/new/deep', 'work/books-check', 'work/books-check/kt24', 'free/good/kt24']) assert.equal(typeof ok(p), 'string', p);
      for (const p of ['work', 'work/plan/x', 'free/way', 'free/way/new/deep', 'work/books-check/../plan', 'work/books-check-2', 'work/books-check/other/x']) assert.throws(() => ok(p), /never go into a repository/, p);
    } finally { rmSync(top, { recursive: true, force: true }); }
  });

  test('a folder outside of every repository is accepted, named or not', () => {
    const out = join(parse(tmpdir()).root, 'ktdash-no-such-folder', 'lists'); // right under the drive: no repository is over it, and nothing is made there
    assert.equal(check.safeOut(out, []), out);
  });

  // What the tools read from the books is the publisher's text. It lies in books-text/ and books-check/, which no repository holds
  test('the folder of the tools holds the tools alone: no store, list or page of a book lies in it or could be added to a commit', () => {
    const folder = new URL('../tools/books/', import.meta.url);
    const own = ['.gitignore', 'README.md', 'card-pictures.json', 'card_picture.py', 'cards18.mjs', 'cards24.mjs', 'check.mjs', 'common.py', 'compare.mjs', 'cuts.py', 'find.py', 'magazines.py', 'measure.py', 'pictures.py', 'read.py', 'readers.py', 'selftest.py', 'selftest_cards.py', 'selftest_pictures.py', 'site-pictures.json', 'site_picture.py', 'sources18.json', 'sources24.json', 'survey.py', 'words.py'];
    assert.deepEqual(readdirSync(folder).filter((f) => f !== '__pycache__').sort(), own.sort(), 'a new tool gets its name here; anything else goes out');
    const git = (...args: string[]) => spawnSync('git', args, { cwd: folder, encoding: 'utf8' });
    for (const stray of ['pages.json', 'pages18.json', 'pages.jsonl', 'p0001.json', 'p0001.txt', 'agreed.tsv', 'look.html', 'cut.png', '_words/a.json']) assert.equal(git('check-ignore', '-q', '--no-index', stray).status, 0, stray + ' must be ignored');
    for (const name of own) assert.equal(git('check-ignore', '-q', '--no-index', name).status, 1, name + ' must not be');
    assert.equal(git('check-ignore', '-q', '--no-index', '../../pages.json').status, 0);
  });

  test('the list of what agreed shows both values', () => {
    const [head, first] = check.asTable([{ ...line({ site: 'Keeper', book: 'LAMPLIGHTER KEEPER' }), list: 'agreed', edition: 'kt24' }], 'agreed').split('\n').map((l: string) => l.split('\t'));
    assert.deepEqual([first[head.indexOf('site value')], first[head.indexOf('book value')]], ['Keeper', 'LAMPLIGHTER KEEPER']);
  });

  test('what the pack lacks is said: a team of the books, and the universal equipment', () => {
    assert.deepEqual(check.missingIn({ teams: [{ id: 'A' }] }, ['A', 'B']), ['B', 'the universal equipment']);
    assert.deepEqual(check.missingIn({ teams: [{ id: 'A' }], universalEquipment: [{}] }, ['A']), []);
  });

  test('what it is asked on the command line: an unknown edition or option stops it', () => {
    assert.deepEqual(check.argumentsOf(['kt24', '--team', 'X', '--no-cuts']), { edition: 'kt24', cuts: false, team: 'X' });
    assert.equal(check.argumentsOf(['kt18']).edition, 'kt18');
    for (const argv of [[], ['kt21'], ['kt24', '--tam', 'X'], ['kt24', '--team']]) assert.throws(() => check.argumentsOf(argv), check.Stop);
  });
});
