// The Settings page: what each edition offers, and what it changes in a game.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { newMatch, updateOperative } from '../src/core/match.ts';
import { settingsFrom } from '../src/core/settings.ts';
import type { DataPack, Kt24Team, MatchState, Roster } from '../src/core/types.ts';
import { nameType } from '../src/data/nameTypes.ts';
import { SAMPLE_KT18, SAMPLE_KT24 } from '../src/data/samples.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { kt18, kt18PlayOn, kt18Rounds } from '../src/rulesets/kt18/index.ts';
import { kt24SetInitiative } from '../src/rulesets/kt24/game.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import { condensed, injuredMove, kt24Shown } from '../src/rulesets/kt24/shown.ts';

const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const packs = ['kt18-battlescribe', 'kt24-ktdash'].map((f) => JSON.parse(file(`data/${f}.json`)) as DataPack);
const set18 = (x = {}) => settingsFrom(kt18.settings, x);
const set24 = (x = {}) => settingsFrom(kt24.settings, x);

const trooper = (uid: string, specialism?: string) => ({ uid, typeId: 'trooper', weaponIds: ['rifle'], equipmentIds: [], specialism });
const roster18 = { operatives: [trooper('a', 'Leader'), trooper('b')], equipmentIds: [], settings: {} } as unknown as Roster;
function game18(settings?: ReturnType<typeof set18>): MatchState {
  const m = { ...newMatch('kt18', 't', kt18.phases), operatives: kt18.matchOperatives(roster18, SAMPLE_KT18, 0) };
  return kt18.startMatch(m, [SAMPLE_KT18, undefined], settings);
}
const round = (m: MatchState) => kt18.phases.reduce((x) => kt18.nextPhase(x), m);

test('each edition offers its own settings, and each starts with one of its options', () => {
  for (const e of ['kt18', 'kt21', 'kt24'] as const) {
    const { settings } = ruleset(e);
    assert.equal(new Set(settings.map((s) => s.key)).size, settings.length);
    for (const s of settings) assert.ok((s.options as { value: unknown }[]).some((o) => o.value === s.initial), `${e} ${s.key}`);
  }
  const keys = (e: 'kt18' | 'kt24') => ruleset(e).settings.map((s) => s.key);
  assert.ok(keys('kt18').includes('pointsLimit') && !keys('kt24').includes('pointsLimit'));
  assert.ok(keys('kt24').includes('closeQuarters') && !keys('kt18').includes('closeQuarters'));
});

test('saved settings an edition does not know are left out', () => {
  assert.equal(set24({ startCp: 5 }).startCp, 5);
  assert.equal(set24({ startCp: 'lots' }).startCp, 2);
  assert.equal(set18({ closeQuarters: true }).closeQuarters, false);
});

test('KT18: a Leader in action brings 1 CP more', () => {
  let m = kt18.nextPhase(game18());
  assert.deepEqual(m.sides.map((s) => s.cp), [2, 1]);
  m = updateOperative(m, '0-a', (o) => ({ ...o, shaken: true }));
  m = round(m);
  assert.equal(m.turn, 2);
  assert.equal(m.sides[0].cp, 3);
  m = round(updateOperative(m, '0-a', (o) => ({ ...o, shaken: false, incapacitated: true })));
  assert.equal(m.sides[0].cp, 4);
});

test('KT18: starting points, and no CP by itself', () => {
  const m = kt18.nextPhase(game18(set18({ startCp: 3, startVp: 2, autoCp: false })));
  assert.equal(m.sides[0].cp, 3);
  assert.equal(kt18.totalVp(m, 0), 2);
  assert.equal(kt18.totalVp(m, 1), 2);
});

test('KT18: battle length', () => {
  const play = (rounds: number, n: number) => { let m = kt18.nextPhase(game18(set18({ rounds }))); for (let i = 0; i < n; i++) m = round(m); return m; };
  assert.equal(play(4, 3).finished, false);
  assert.equal(play(4, 4).finished, true);
  assert.equal(play(6, 5).finished, false);
  assert.equal(play(6, 6).finished, true);
  const morale = (rounds: number, turn: number) => ({ ...game18(set18({ rounds })), turn, phase: 'Morale' });
  assert.deepEqual([3, 4, 5, 6].map((t) => kt18PlayOn(morale(6, t))), [undefined, 3, 4, undefined]);
  assert.equal(kt18PlayOn(morale(5, 4)), undefined);
  assert.equal(kt18PlayOn({ ...morale(6, 4), phase: 'Fight' }), undefined);
  assert.equal(kt18Rounds(newMatch('kt18', 't', kt18.phases)), 6); // a game from before there was a setting
});

test('KT24: starting points, and CP by hand', () => {
  const start = (x = {}) => kt24.startMatch(newMatch('kt24', 't', kt24.phases), [SAMPLE_KT24, undefined], set24(x));
  let m = kt24.nextPhase(start({ startCp: 4, startVp: 1 }));
  assert.equal(m.sides[0].cp, 5);
  assert.equal(kt24.totalVp(m, 0), 1);
  m = kt24.nextPhase(start({ autoCp: false }));
  assert.equal(m.sides[0].cp, 2);
  m = kt24SetInitiative(kt24.nextPhase(kt24.nextPhase(m)), 0);
  assert.deepEqual([m.turn, m.initiative, m.sides[0].cp, m.sides[1].cp], [2, 0, 2, 2]);
});

test('KT24: Lethal 5+ in close quarters, only for weapons that spread', () => {
  for (const r of ['Blast 2"', 'Torrent 1"', 'Torrent 0"*', '1" Devastating 3']) assert.deepEqual(condensed([r]), [r, 'Lethal 5+']);
  for (const wr of [['Devastating 3'], ['Range 8"'], ['Blast 1"', 'Lethal 5+'], ['Torrent 2"', 'Lethal 4+']]) assert.deepEqual(condensed(wr), wr);
  const teams = packs[1].teams as Kt24Team[];
  const missed = teams.flatMap((t) => t.operatives.flatMap((o) => o.weapons.flatMap((w) => w.profiles.flatMap((p) => p.wr.filter((r) => /blast|torrent|" ?devast/i.test(r) && condensed([r]).length === 1)))));
  assert.deepEqual([...new Set(missed)], ['Twin Torrent*']); // a rule of its own
});

test('KT24: the stats of an injured operative', () => {
  assert.deepEqual([4, 5, 6, 7, 3].map(injuredMove), [4, 4, 4, 5, 3]);
  const op = SAMPLE_KT24.operatives[0];
  const hurt = kt24Shown(op, false, true);
  assert.equal(hurt.weapons[0].profiles[0].hit, op.weapons[0].profiles[0].hit + 1);
  assert.equal(kt24Shown(op, false, false), op);
  assert.equal(kt24.shownAs!(op, set24(), true), op); // off until it is switched on
});

test('every kill team gets a kind of name the generator knows, or none on purpose', () => {
  const sandbox: { window?: unknown } = {};
  sandbox.window = sandbox;
  vm.runInNewContext(file('js/names.js'), sandbox);
  const { getName } = (sandbox as { KTNames: { getName: (q: object) => string } }).KTNames;
  const cases = file('js/names.js');
  const none: string[] = [];
  for (const t of packs.flatMap((p) => p.teams)) {
    for (const r of [0, 0.9]) {
      const type = nameType(t, () => r);
      if (!type) none.push(t.name);
      else assert.ok(cases.includes(`case "${type}":`) && getName({ nametype: type }).length > 1, `${t.name}: ${type}`);
    }
  }
  assert.deepEqual([...new Set(none)].sort(), [
    'Ambull Mission Pack', 'Elucidian Starstriders', 'Nemesis Operatives', 'Non-Player Operatives', 'Strike Force Variel', 'The Archivist Mission Pack',
    'Titus Mission Pack', 'Unaligned', 'Vespid Stingwings',
  ]);
});

test('a backup carries the settings, and an older one leaves them alone', async () => {
  const kept = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
  const s = await import('../src/store/settings.ts');
  s.setSetting('kt24', 'startCp', 4);
  s.setSetting('kt18', 'rounds', 5);
  s.setPlayerName(' Ann ');
  const backup = JSON.parse(JSON.stringify(s.exportSettings()));
  assert.deepEqual(backup, { editions: { kt18: { rounds: 5 }, kt24: { startCp: 4 } }, playerName: 'Ann' });
  s.setSetting('kt24', 'startCp', 1);
  s.setPlayerName('Bob');
  s.restoreSettings(undefined);
  assert.equal(s.exportSettings().playerName, 'Bob');
  s.restoreSettings({ editions: 'broken', playerName: 7 });
  assert.equal(s.exportSettings().editions.kt24?.startCp, 1);
  s.restoreSettings(backup);
  assert.deepEqual(s.exportSettings(), backup);
});

test('KT21: the six extra sections are hidden until their own key says 1, and nothing is written by asking', async () => {
  const kept = new Map<string, string>();
  const written: string[] = [];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void (written.push(k), kept.set(k, v)) },
  });
  const s = await import('../src/store/settings.ts');
  const SIX = ['sentries', 'killzone-register', 'jungle', 'spec-ops', 'allied-games', 'house-rules'];
  for (const id of SIX) {
    const key = `kt-app.rules.kt21.${id}`;
    for (const [stored, shown] of [[undefined, false], ['1', true], ['0', false], ['x', false], ['', false]] as const) {
      kept.clear();
      if (stored !== undefined) kept.set(key, stored);
      assert.equal(s.addOnShown('kt21', id), shown, `${id} ${stored}`);
    }
    // No other key reaches it: not the Into the Dark choice of either page, not another section's, not another edition's
    kept.clear();
    for (const other of ['kt-app.rules.kt21.itd', 'ktdash21.rules.itd', `ktdash21.rules.${id}`, `kt-app.rules.kt18.${id}`, `kt-app.rules.kt24.${id}`, ...SIX.filter((x) => x !== id).map((x) => `kt-app.rules.kt21.${x}`)]) kept.set(other, '1');
    assert.equal(s.addOnShown('kt21', id), false, id);
    // The same name in another edition is no add-on there, and is read as any unknown one was before
    assert.equal(s.addOnShown('kt18', id), true, id);
  }
  assert.deepEqual(written, []);
  kept.clear();
  s.showAddOn('kt21', 'jungle', true);
  assert.deepEqual([...kept], [['kt-app.rules.kt21.jungle', '1']]);
  assert.equal(s.addOnShown('kt21', 'jungle'), true);
  assert.equal(s.addOnShown('kt21', 'itd'), true);
  s.showAddOn('kt21', 'jungle', false);
  assert.deepEqual([...kept], [['kt-app.rules.kt21.jungle', '0']]);
  // They are not in the backup file, like every choice of the Rules page
  assert.deepEqual(Object.keys(s.exportSettings()), ['editions', 'playerName']);
  assert.ok(!JSON.stringify(s.exportSettings()).includes('jungle'));
});

test('KT21: Into the Dark starts as the old Rules page left it, and the old choice is never written', async () => {
  const OLD = 'ktdash21.rules.itd', OWN = 'kt-app.rules.kt21.itd';
  const kept = new Map<string, string>();
  const written: string[] = [];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void (written.push(k), kept.set(k, v)) },
  });
  const s = await import('../src/store/settings.ts');
  const states: [own: string | undefined, old: string | undefined, shown: boolean][] = [
    [undefined, undefined, true],
    [undefined, '0', false],
    [undefined, '1', true],
    [undefined, 'x', true],
    ['1', '0', true],
    ['0', '1', false],
    ['0', undefined, false],
  ];
  for (const [own, old, shown] of states) {
    kept.clear();
    if (own !== undefined) kept.set(OWN, own);
    if (old !== undefined) kept.set(OLD, old);
    assert.equal(s.addOnShown('kt21', 'itd'), shown, `own ${own}, old ${old}`);
  }
  // The old choice is Kill Team 2021's alone
  kept.clear();
  kept.set(OLD, '0');
  const others = [['kt18', 'elites'], ['kt18', 'commanders'], ['kt18', 'arena'], ['kt24', 'cq'], ['kt18', 'itd'], ['kt24', 'itd'], ['kt21', 'cq']] as const;
  for (const [edition, id] of others) assert.equal(s.addOnShown(edition, id), true, `${edition} ${id}`);
  assert.deepEqual(written, []);

  s.showAddOn('kt21', 'itd', true);
  assert.deepEqual([...kept], [[OLD, '0'], [OWN, '1']]);
  assert.equal(s.addOnShown('kt21', 'itd'), true);
  s.showAddOn('kt21', 'itd', false);
  assert.deepEqual([...kept], [[OLD, '0'], [OWN, '0']]);
  assert.deepEqual(written, [OWN, OWN]);

  // Keep this last in the file: it leaves a storage that refuses
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => { throw new Error('refused'); } } });
  assert.equal(s.addOnShown('kt21', 'itd'), true);
  assert.equal(s.addOnShown('kt21', 'jungle'), false, 'storage refused: the extra sections stay off');
});
