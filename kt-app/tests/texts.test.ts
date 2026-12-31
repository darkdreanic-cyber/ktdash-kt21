// Our own corrections of the kill team texts (decisions M136, M137): that the published data has them, that an import brings them back
// and stops where nobody has looked, and that nothing but words moves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { correctKt21File, readTextFixes, withRightTexts, withTexts, type TextEdition, type TextFix } from '../scripts/import/texts.ts';
import { load } from './fixtures/browser.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import { startingLoadout, teamSize, typeLimit } from '../src/rulesets/kt24/composition.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Kt24Team, PackIndexEntry, Roster } from '../src/core/types.ts';

const { applyOverrides } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: object[]) => AnyKillTeam }>('data/packs.ts');
const DATA = join(import.meta.dirname, '../../data');
const FILE: Record<TextEdition, string> = { kt18: 'kt18-battlescribe.json', kt21: 'kt21.js', kt24: 'kt24-ktdash.json' };
/** Rows and places of each list. A package that adds or takes out rows changes its line here. An edition whose part is not built yet has 0. */
const COUNT: Record<TextEdition, [number, number]> = { kt18: [78, 290], kt21: [381, 559], kt24: [246, 517] };
const EDITIONS = (['kt18', 'kt21', 'kt24'] as const).filter((e) => COUNT[e][0]);

const parse = (src: string): unknown => JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const now = (e: TextEdition): unknown => parse(readFileSync(join(DATA, FILE[e]), 'utf8'));
/** The list the other way round: from the right words to the old ones. */
const back = (fixes: TextFix[]): TextFix[] => fixes.map((f) => ({ ...f, from: f.to, to: [f.from].flat()[0] })).reverse();
const before = (e: TextEdition): unknown => withTexts(now(e), back(readTextFixes(e)), `${e}, back`);

test('texts: each list is in the published data, all of it', () => {
  for (const e of ['kt18', 'kt21', 'kt24'] as const) {
    const fixes = readTextFixes(e);
    assert.deepEqual([fixes.length, fixes.reduce((n, f) => n + f.at.length, 0)], COUNT[e], e);
    assert.deepEqual(withTexts(now(e), fixes, e), now(e), `${e}: a second run changes nothing`);
  }
  for (const e of EDITIONS) {
    assert.notDeepEqual(before(e), now(e));
    assert.deepEqual(withTexts(before(e), readTextFixes(e), e), now(e), `${e}: from the old words to the published ones, and nothing else`);
  }
});

test('texts: every row says where the right words were read, and moves no figure', () => {
  const figures = (s: string) => (s.match(/\d|[▲●■⬟]|\[(?:TRI|CIRCLE|SQUARE|PENT)\]/g) ?? []).join(' ');
  // A figure is a rule. The rows that do change one are named here, and nothing is added without a look at the page
  const MAY = ['in the hu8nt for any their', 'krak grenades\n(pg 8)', 'roll one 1D6: On',
    // WP-95: a distance or a figure that was lost, or typed as a letter, a dot or a word
    'wholly within• of', 'and within S of', 'that activation within of the', 'is within (square) of', 'results of l.', 'Markerlight (l AP)', 'operative, add l to',
    // WP-117, Kill Team 2024: an example with a die or an option too few, a reminder that does not belong there, a 2 for "to", "6+" in a reminder
    '6, 5, 5, 4, 2, 1 and your opponent rolled 6, 5, 4, 4, 3, 1, you would inflict 4D3', 'your five selections could be Reposition (2), Trip Alarm (1), Booby',
    'from the killzone.\n\nAccurate 1: You can retain 1 Attack Die as a normal success without rolling it.', 'each operative visible 2 and within 2"', 'Inflict critical hits on _ instead of 6+.',
    // WP-143: the gauge of Slave Run was lost
    'Subtract from their Movement',
    // WP-145, Kill Team 2024: distances and dice of the operatives Inquisitorial Agents borrow, the Death Korps Sapper and the Stun Grenade
    'SUPPORT Select one enemy operative visible to this operative.', 'SUPPORT. Select one enemy operative visible to this operative.', ' operative within 3" of this operative is shooting', 'Until the end of the activation, add 6" to this operative’s Move stat.',
    '(e.g. Vantage terrain).', 'remove your Mine marker from the killzone.', 'roll one D6: on a 3+, subtract'];
  for (const e of EDITIONS) {
    for (const f of readTextFixes(e)) {
      for (const from of [f.from].flat()) {
        assert.notEqual(from, f.to);
        if (!MAY.includes(from)) assert.equal(figures(f.to), figures(from), `${e}: ${from}`);
      }
      assert.ok(f.seen && !/TO SEE/.test(f.seen), `${e}: "${f.to}": nobody has seen it yet`);
      assert.equal(new Set(f.at).size, f.at.length, `${e}: "${f.to}" names a place twice`);
    }
  }
});

test('texts: a place with other words, a place that is gone and a place that is no text stop it', () => {
  const data = { teams: [{ id: 'A', cost: 3, rules: [{ id: 'r', text: 'Roll a dcie. Then stop.' }] }] };
  const fix = (x: Partial<TextFix>): TextFix[] => [{ from: 'a dcie', to: 'a dice', seen: 'the sentence', at: ['teams/A/rules/r/text'], ...x }];
  assert.equal(withTexts(data, fix({}), 'list').teams[0].rules[0].text, 'Roll a dice. Then stop.');
  assert.equal(data.teams[0].rules[0].text, 'Roll a dcie. Then stop.', 'the data it is given stays as it is');
  assert.throws(() => withTexts(data, fix({ from: 'a dcei' }), 'list'), /list: 1 place does not fit[^]*teams\/A\/rules\/r\/text says neither "a dcei" nor "a dice" exactly once/);
  assert.throws(() => withTexts(data, fix({ at: ['teams/A/rules/gone/text'] }), 'list'), /teams\/A\/rules\/gone\/text is not there/);
  for (const at of ['teams/A/id', 'teams/A/cost', 'teams/A/rules/r/id']) assert.throws(() => withTexts(data, fix({ at: [at] }), 'list'), /is not a text/);
  const twice = structuredClone(data);
  twice.teams[0].rules[0].text = 'Roll a dcie or a dice.';
  assert.throws(() => withTexts(twice, fix({}), 'list'), /exactly once/);
  const list = fix({ from: 'MILTARUM', to: 'MILITARUM', at: ['keywords'] });
  assert.deepEqual(withTexts({ keywords: ['A', 'MILTARUM'] }, list, 'list').keywords, ['A', 'MILITARUM']);
  assert.throws(() => withTexts({ keywords: ['A', 'MILTARUM X'] }, list, 'list'), /exactly once/);
  // A later package that corrects the same words again puts today's words behind the old ones
  const again = fix({ from: ['a dcie', 'a dice'], to: 'two dice' });
  for (const text of ['Roll a dcie.', 'Roll a dice.', 'Roll two dice.']) assert.equal(withTexts({ text }, again.map((f) => ({ ...f, at: ['text'] })), 'list').text, 'Roll two dice.');
});

test('texts: run.ts --texts puts an old file right, gives a changed pack a new date, and finds nothing the second time', () => {
  const dir = mkdtempSync(join(tmpdir(), 'texts-'));
  try {
    const run = (e: string) => execFileSync(process.execPath, ['scripts/import/run.ts', '--texts', e, '--out', dir], { cwd: join(import.meta.dirname, '..'), encoding: 'utf8', stdio: 'pipe' });
    copyFileSync(join(DATA, 'index.json'), join(dir, 'index.json'));
    for (const e of EDITIONS) {
      const old = JSON.stringify(before(e));
      writeFileSync(join(dir, FILE[e]), e === 'kt21' ? `window.KT21DATA = ${old};` : old);
      run(e);
      const once = readFileSync(join(dir, FILE[e]), 'utf8');
      if (e === 'kt21') assert.deepEqual(parse(once), now(e));
      else {
        const [made, live] = [parse(once), now(e)] as DataPack[];
        assert.deepEqual({ ...made, source: { ...made.source, importedAt: '' } }, { ...live, source: { ...live.source, importedAt: '' } });
        const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as PackIndexEntry[];
        assert.equal(index.find((x) => x.id === made.id)?.importedAt, made.source.importedAt);
        assert.ok(made.source.importedAt > live.source.importedAt, `${e}: devices only fetch a pack with a newer date`);
      }
      assert.match(run(e), /nothing to put right/);
      assert.equal(readFileSync(join(dir, FILE[e]), 'utf8'), once);
    }
    assert.throws(() => run('kt22'), /needs kt18, kt21 or kt24/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('texts: a pack of another source is left alone', () => {
  const pack = { ...(now('kt24') as DataPack), id: 'kt24-ocr' };
  assert.equal(withRightTexts(pack), pack);
});

if (COUNT.kt24[0]) test('texts: a Kill Team 2024 list of operatives is read as before, but for the operatives whose limit is found in it now', () => {
  const [old, live] = [before('kt24'), now('kt24')] as DataPack[];
  const read = (t: Kt24Team) => [teamSize(t), t.operatives.map((o) => [o.id, typeLimit(o, t) ?? 'no limit', startingLoadout(o, t)])];
  const [was, is] = [old, live].map((p) => p.teams.map((t) => read(t as Kt24Team)));
  // The list says DEATH WORLD VETERAN and each operative once; the card said Deathworld, so the app knew no limit for it
  const inq = live.teams.findIndex((t) => t.id === 'IMP-INQ');
  const vet = (was[inq][1] as unknown[][]).find((o) => o[0] === 'IMP-INQ-INQ24-VET')!;
  assert.equal(vet[1], 'no limit');
  vet[1] = 1;
  // WP-117: the Nemesis Claw's list has its last line again, and the Death Cult Assassin is called on the card what the list says
  for (const [team, ids] of [['CHAOS-NC', ['FRM', 'GNR', 'HGNR', 'SCR', 'SKT', 'VEN']], ['IMP-SANC', ['ASS']]] as const) {
    for (const id of ids) {
      const o = (was[live.teams.findIndex((t) => t.id === team)][1] as unknown[][]).find((x) => x[0] === `${team}-${id}`)!;
      assert.equal(o[1], 'no limit', id);
      o[1] = 1;
    }
  }
  assert.deepEqual(is, was);
});

if (COUNT.kt24[0]) test('texts: a saved roster shows the right names, an edited datacard keeps its own words', () => {
  const [old, live] = [before('kt24'), now('kt24')] as DataPack[];
  const team = (p: DataPack) => p.teams.find((t) => t.id === 'IMP-INQ') as Kt24Team;
  const id = 'IMP-INQ-INQ24-VET';
  const card = team(old).operatives.find((o) => o.id === id) as AnyOperative;
  const roster = { edition: 'kt24', operatives: [{ uid: 'a', typeId: id, weaponIds: [], equipmentIds: [] }], equipmentIds: [], settings: {} } as unknown as Roster;
  const stored = JSON.stringify(roster);
  assert.deepEqual([old, live].map((p) => kt24.matchOperatives(roster, team(p), 0)[0].name), ['Deathworld Veteran', 'Death World Veteran']);
  assert.equal(JSON.stringify(roster), stored);
  const edit = { id: `${live.id}/IMP-INQ/${id}`, packId: live.id, teamId: 'IMP-INQ', operative: card, updatedAt: '' };
  const shown = (applyOverrides(team(live), live.id, [edit]).operatives as AnyOperative[]).find((o) => o.id === id) as AnyOperative & { baseName?: string };
  assert.deepEqual([shown.name, shown.baseName], ['Deathworld Veteran', 'Death World Veteran'], 'the edit is a whole card of the player\'s own; the pack\'s name stands beside it');
});

test('texts: a file that JSON would write another way is not touched', () => {
  const dir = mkdtempSync(join(tmpdir(), 'texts-'));
  try {
    writeFileSync(join(dir, 'kt21.js'), 'window.KT21DATA = { "a": 1 };');
    assert.throws(() => correctKt21File(join(dir, 'kt21.js'), []), /does not give the same file/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
