// Rosters, games and datacard edits are checked field by field when a file brings them in or a game is opened.
// What can be shown is repaired. A record that cannot is left out of a restore and named, and the rest is stored.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from './fixtures/browser.ts';
import { newMatch, updateSide } from '../src/core/match.ts';
import { migrateMatch, migrateOverride, migrateRoster, MigrationError, NewerVersionError } from '../src/core/migrations.ts';
import { DATA_SCHEMA_VERSION, EDITIONS, MATCH_SCHEMA_VERSION, ROSTER_SCHEMA_VERSION } from '../src/core/types.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, MatchState, Roster, RosterOperative } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { SAMPLE_KT18, SAMPLE_KT21, SAMPLE_KT24 } from '../src/data/samples.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { kt18ResolveInjury } from '../src/rulesets/kt18/index.ts';
import { kt24SetInitiative } from '../src/rulesets/kt24/game.ts';
import { notReady } from '../src/rulesets/loadout.ts';

type Rec = Record<string, unknown>;
interface Table { bulkPut: (rows: Rec[]) => Promise<void> }
interface Db { transaction: (...args: unknown[]) => Promise<void>; rosters: Table; matches: Table; overrides: Table; schemes: Table }
const { db } = await load<{ db: Db }>('core/db.ts');
const { restoreBackup } = await load<{ restoreBackup: (file: File) => Promise<string> }>('data/packs.ts');
// Node has no localStorage of the page's kind: the settings a restore writes land here
const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => { local.set(k, v); } } });

const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const SAMPLE: Record<Edition, AnyKillTeam> = { kt18: SAMPLE_KT18, kt21: SAMPLE_KT21, kt24: SAMPLE_KT24 };
const asRoster = (x: unknown) => x as Roster;
const asGame = (x: unknown) => x as MatchState;
const DAY1 = '2026-01-01T10:00:00.000Z';
const DAY2 = '2026-01-02T10:00:00.000Z';

// ---------- the damaged records ----------

const op = (team: AnyKillTeam, more: Rec = {}): Rec => ({ uid: 'u1', typeId: team.operatives[0].id, weaponIds: [], equipmentIds: [], ...more });
const roster = (team: AnyKillTeam, more: Rec = {}): Rec => ({
  id: 'roster_1', edition: team.edition, schemaVersion: 1, name: 'Night Shift', packId: 'p', teamId: team.id,
  operatives: [op(team)], equipmentIds: [], settings: {}, createdAt: DAY1, updatedAt: DAY2, ...more,
});

interface BadRoster { name: string; damage: (team: AnyKillTeam) => Rec; /** What must be true once it is repaired. Without it: refused. */ fixed?: (r: Roster, team: AnyKillTeam) => void }

/** The first twelve are the foundation planner's (23 Dec 2026): all twelve were accepted as they were, and the first two then made the checks throw. */
const DAMAGED_ROSTERS: BadRoster[] = [
  { name: 'an operative that is null', damage: (t) => roster(t, { operatives: [null, op(t)] }),
    fixed: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['u1']) },
  { name: 'an operative without weaponIds', damage: (t) => roster(t, { operatives: [{ uid: 'u', typeId: t.operatives[0].id, equipmentIds: [] }] }),
    fixed: (r) => assert.deepEqual(r.operatives[0].weaponIds, []) },
  { name: 'an operative without equipmentIds', damage: (t) => roster(t, { operatives: [{ uid: 'u', typeId: t.operatives[0].id, weaponIds: [] }] }),
    fixed: (r) => assert.deepEqual(r.operatives[0].equipmentIds, []) },
  { name: 'an operative without a typeId', damage: (t) => roster(t, { operatives: [{ uid: 'u', weaponIds: [], equipmentIds: [] }] }),
    fixed: (r) => assert.deepEqual(r.operatives.map((o) => [o.uid, o.typeId]), [['u', '']]) },
  { name: 'three operatives with one uid', damage: (t) => roster(t, { operatives: [op(t), op(t), op(t)] }),
    fixed: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['u1', 'u1-2', 'u1-3']) },
  { name: 'no id', damage: (t) => roster(t, { id: undefined }),
    fixed: (r) => assert.equal(r.id, '') },
  { name: 'notes that are a number', damage: (t) => roster(t, { notes: 5 }),
    fixed: (r) => assert.equal(r.notes, '5') },
  { name: 'equipmentIds that are text', damage: (t) => roster(t, { equipmentIds: 'abc' }),
    fixed: (r) => assert.deepEqual(r.equipmentIds, []) },
  { name: 'settings that are text', damage: (t) => roster(t, { settings: 'x' }),
    fixed: (r) => assert.deepEqual(r.settings, {}) },
  { name: 'version "2", saved as text', damage: (t) => roster(t, { schemaVersion: '2' }) },
  // Not seen here: the check has no kill team to compare with. Left as it is (see R2)
  { name: 'another edition than its kill team', damage: (t) => roster(t, { edition: t.edition === 'kt18' ? 'kt24' : 'kt18' }),
    fixed: (r, t) => assert.notEqual(r.edition, t.edition) },
  { name: 'weaponIds that are text', damage: (t) => roster(t, { operatives: [op(t, { weaponIds: 'abc' })] }),
    fixed: (r) => assert.deepEqual(r.operatives[0].weaponIds, []) },
  // Three more
  { name: 'operatives without a uid', damage: (t) => roster(t, { operatives: [op(t, { uid: undefined }), op(t, { uid: 7 }), op(t, { uid: '' })] }),
    fixed: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['op-1', '7', 'op-3']) },
  { name: 'numbers saved as text, and text as a number', damage: (t) => roster(t, { settings: { pointsLimit: '125' }, operatives: [op(t, { level: '2', name: 12 })] }),
    fixed: (r) => assert.deepEqual([r.settings.pointsLimit, r.operatives[0].level, r.operatives[0].name], [125, 2, '12']) },
  { name: 'fields of the wrong kind',
    damage: (t) => roster(t, { createdAt: null, updatedAt: 5, notes: {}, operatives: [op(t, { weaponIds: ['a', 5, null], specialism: [], notes: false, level: 'high' })] }),
    fixed: (r) => assert.deepEqual(
      [r.createdAt, r.updatedAt, 'notes' in r, r.operatives[0]],
      ['', '5', false, { uid: 'u1', typeId: r.operatives[0].typeId, weaponIds: ['a'], equipmentIds: [] }],
    ) },
];

/** A game of two operatives a side, set up and not yet started. */
function game(team: AnyKillTeam, more: Rec = {}): Rec {
  const rs = ruleset(team.edition);
  const r = asRoster(roster(team, { operatives: [op(team), op(team, { uid: 'u2' })] }));
  const m = { ...newMatch(team.edition, 'Friday', rs.phases), id: 'match_1', createdAt: DAY1, updatedAt: DAY2 };
  return { ...rs.startMatch({ ...m, operatives: [...rs.matchOperatives(r, team, 0), ...rs.matchOperatives(r, team, 1)] }, [team, team]), ...more };
}
const sidesOf = (g: Rec) => g.sides as Rec[];
const opsOf = (g: Rec) => g.operatives as Rec[];
/** The game's sides, with side `i` changed. */
const side = (g: Rec, i: number, more: Rec): Rec[] => sidesOf(g).map((s, n) => (n === i ? { ...s, ...more } : s));
/** The game's operatives, with the first one changed. */
const ops = (g: Rec, more: Rec): Rec[] => opsOf(g).map((o, n) => (n === 0 ? { ...o, ...more } : o));

interface BadGame { name: string; damage: (team: AnyKillTeam) => Rec; /** Without it: refused, for not having two sides. */ fixed?: (m: MatchState) => void }

/** The first eight are the planner's: all eight were accepted, and gave a throw, NaN, or CP "31" for 3 + 1. */
const DAMAGED_GAMES: BadGame[] = [
  { name: 'no sides', damage: (t) => game(t, { sides: [] }) },
  { name: 'sides without vp, ployUsage and startingOperatives', damage: (t) => game(t, { sides: [{ name: 'a', cp: 0 }, { name: 'b', cp: 0 }] }),
    fixed: (m) => assert.deepEqual(m.sides[0], { name: 'a', cp: 0, vp: {}, ployUsage: {}, startingOperatives: 0 }) },
  { name: 'an operative without wounds', damage: (t) => game(t, { operatives: [{ uid: 'o', side: 0, typeId: 'x', name: 'n', activated: false, incapacitated: false }] }),
    fixed: (m) => assert.deepEqual([m.operatives[0].wounds, m.operatives[0].maxWounds], [1, 1]) },
  { name: 'an operative that is null', damage: (t) => { const g = game(t); return { ...g, operatives: [null, ...opsOf(g)] }; },
    fixed: (m) => assert.equal(m.operatives.length, 4) },
  { name: 'CP saved as text', damage: (t) => { const g = game(t); return { ...g, sides: side(g, 0, { cp: '3' }) }; },
    fixed: (m) => assert.equal(m.sides[0].cp, 3) },
  { name: 'a log entry that is null', damage: (t) => game(t, { log: [null, { at: 'x', turn: 1, msg: 'kept' }, { msg: 7 }] }),
    fixed: (m) => assert.deepEqual(m.log, [{ at: 'x', turn: 1, msg: 'kept' }, { at: '', turn: 0, msg: '7' }]) },
  { name: 'no turn', damage: (t) => game(t, { turn: undefined }),
    fixed: (m) => assert.equal(m.turn, 0) },
  { name: 'no phase', damage: (t) => game(t, { phase: undefined }),
    fixed: (m) => assert.equal(m.phase, '') },
  // Four more
  { name: 'three sides', damage: (t) => { const g = game(t); return { ...g, sides: [...sidesOf(g), { name: 'c' }] }; } },
  { name: 'a side that is null', damage: (t) => { const g = game(t); return { ...g, sides: [sidesOf(g)[0], null] }; } },
  { name: 'operatives on no side, two with one uid, and wounds saved as text',
    damage: (t) => {
      const g = game(t);
      const first = ops(g, { wounds: '1', maxWounds: '3', side: '1', fleshWounds: '2', uid: '1-u1' });
      return { ...g, operatives: [...first, { ...opsOf(g)[0], side: 2 }, { ...opsOf(g)[0], side: undefined }] };
    },
    fixed: (m) => assert.deepEqual(
      [m.operatives.map((o) => [o.uid, o.side]), [m.operatives[0].wounds, m.operatives[0].maxWounds, m.operatives[0].fleshWounds]],
      [[['1-u1', 1], ['0-u2', 0], ['1-u1-2', 1], ['1-u2', 1]], [1, 3, 2]],
    ) },
  { name: 'fields of the wrong kind',
    damage: (t) => {
      const g = game(t);
      const second = { vp: { crit: '2', tac: null, start: 2 }, ployUsage: 'x', startingOperatives: '6', broken: 1, primaryOp: 'all', equipmentIds: 'x', name: undefined };
      return { ...g, title: 5, finished: 'yes', initiative: 2, meta: { rounds: '5', bad: null, list: [] }, sides: side(g, 1, second) };
    },
    fixed: (m) => {
      const s = m.sides[1];
      assert.deepEqual([m.title, m.finished, m.initiative, m.meta], ['5', false, null, { rounds: '5' }]);
      assert.deepEqual([s.vp, s.ployUsage, s.startingOperatives, s.name], [{ crit: 2, start: 2 }, {}, 6, 'Player 2']);
      assert.deepEqual(['broken' in s, 'primaryOp' in s, 'equipmentIds' in s], [false, false, false]);
    } },
];

/** Every number in it is a real one: no NaN and no Infinity. */
function sound(x: unknown, where: string): void {
  if (typeof x === 'number') assert.ok(Number.isFinite(x), `${where} is ${x}`);
  else if (Array.isArray(x)) x.forEach((v, i) => sound(v, `${where}[${i}]`));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) sound(v, `${where}.${k}`);
}

/** Frozen all the way down: a check that changed the record it was given would throw. */
function frozen<T>(x: T): T {
  if (x && typeof x === 'object') {
    Object.values(x).forEach(frozen);
    Object.freeze(x);
  }
  return x;
}

test('saved records: fifteen damaged rosters, each repaired as written here or refused', () => {
  assert.equal(DAMAGED_ROSTERS.length, 15);
  for (const { name, damage, fixed } of DAMAGED_ROSTERS) {
    for (const edition of EDITIONS) {
      const team = SAMPLE[edition];
      const before = frozen(damage(team));
      if (!fixed) {
        assert.throws(() => migrateRoster(asRoster(before)), NewerVersionError, `${edition}: ${name}`);
        continue;
      }
      const r = migrateRoster(asRoster(before));
      fixed(r, team);
      assert.equal(r.name, 'Night Shift', `${edition}: ${name}`);
    }
  }
});

test('saved records: twelve damaged games, each repaired as written here or refused', () => {
  assert.equal(DAMAGED_GAMES.length, 12);
  const noTwoSides = (e: unknown) => e instanceof MigrationError && !(e instanceof NewerVersionError) && e.message === 'This game does not have two sides.';
  for (const { name, damage, fixed } of DAMAGED_GAMES) {
    for (const edition of EDITIONS) {
      const before = frozen(damage(SAMPLE[edition]));
      if (fixed) fixed(migrateMatch(asGame(before)));
      else assert.throws(() => migrateMatch(asGame(before)), noTwoSides, `${edition}: ${name}`);
    }
  }
});

test('saved records: no repaired record makes a rule throw or count with something that is not a number', () => {
  let checked = 0;
  for (const edition of EDITIONS) {
    const team = SAMPLE[edition];
    for (const { name, damage, fixed } of DAMAGED_ROSTERS) {
      if (!fixed) continue;
      const where = `${edition}: ${name}`;
      const r = migrateRoster(asRoster(damage(team)));
      const rs = ruleset(r.edition); // as the screens do: by the roster's own edition
      sound(r, where);
      sound(rs.validate(r, team), where);
      sound(rs.costs(r, team), where);
      sound(rs.matchOperatives(r, team, 1), where);
      assert.ok(Array.isArray(notReady(r, team)), where);
      checked++;
    }
    for (const { name, damage, fixed } of DAMAGED_GAMES) {
      if (!fixed) continue;
      const where = `${edition}: ${name}`;
      const rs = ruleset(edition);
      let m = migrateMatch(asGame(damage(team)));
      sound(m, where);
      for (const o of m.operatives) m = rs.applyDamage(m, o.uid, 1);
      for (let i = 0; i < 40; i++) m = rs.nextPhase(m);
      for (const o of m.operatives) m = rs.applyDamage(m, o.uid, -1);
      sound(m, where);
      assert.ok(m.finished, where);
      for (const s of [0, 1] as const) {
        sound(rs.totalVp(m, s), where);
        sound(rs.derivedVp?.(m, s), where);
        assert.equal(typeof m.sides[s].cp, 'number', where); // not "31" for 3 + 1
        for (const o of m.operatives) assert.ok(Array.isArray(rs.statusBadges(o, undefined)), where);
      }
      checked++;
    }
  }
  assert.equal(checked, 3 * (14 + 9));
});

test('saved records: checking twice is the same as once, and the record that came in is not touched', () => {
  for (const edition of EDITIONS) {
    for (const { name, damage, fixed } of DAMAGED_ROSTERS) {
      if (!fixed) continue;
      const before = damage(SAMPLE[edition]);
      const copy = structuredClone(before);
      const once = migrateRoster(asRoster(before));
      assert.deepEqual(before, copy, name);
      assert.deepEqual(migrateRoster(asRoster(copy)), once, name); // the same again: no clock, no random id
      assert.deepEqual(migrateRoster(once), once, name);
    }
    for (const { name, damage, fixed } of DAMAGED_GAMES) {
      if (!fixed) continue;
      const before = damage(SAMPLE[edition]);
      const copy = structuredClone(before);
      const once = migrateMatch(asGame(before));
      assert.deepEqual(before, copy, name);
      assert.deepEqual(migrateMatch(asGame(copy)), once, name);
      assert.deepEqual(migrateMatch(once), once, name);
    }
  }
});

// ---------- good records ----------

const pack = (name: string) => JSON.parse(file(`data/${name}.json`)) as DataPack;
const PACKS: Record<Edition, DataPack> = { kt18: pack('kt18-battlescribe'), kt21: convertKtdash21(parseKt21Data(file('data/kt21.js'))), kt24: pack('kt24-ktdash') };

/** A roster as the app makes it: the ready-made team where there is one, else one of each operative. */
function made(team: AnyKillTeam, n: number): Roster {
  const rs = ruleset(team.edition);
  const settings = rs.defaultRosterSettings();
  const ready = rs.fillTeam({ settings, operatives: [] }, team);
  const operatives: RosterOperative[] = ready.length ? ready : (team.operatives as AnyOperative[]).map((o) => rs.newRosterOperative(o, team));
  return {
    id: `roster_${n}`, edition: team.edition, schemaVersion: ROSTER_SCHEMA_VERSION, name: team.name, packId: 'p', teamId: team.id,
    operatives, equipmentIds: [], settings, createdAt: DAY1, updatedAt: DAY2,
  };
}

test('saved records: a good roster of every published kill team, of all three editions, comes back the same', () => {
  // 25, 55 and 56 kill teams on 23 Dec 2026. More are welcome; fewer means a pack was not read
  for (const [edition, atLeast] of [['kt18', 25], ['kt21', 55], ['kt24', 56]] as const) assert.ok(PACKS[edition].teams.length >= atLeast, edition);
  let operatives = 0;
  for (const edition of EDITIONS) {
    PACKS[edition].teams.forEach((team, n) => {
      const r = made(team, n);
      assert.ok(r.operatives.length, team.name);
      operatives += r.operatives.length;
      // As the app holds it, and as a backup file or a roster file holds it
      for (const stored of [structuredClone(r), JSON.parse(JSON.stringify(r)) as Roster]) {
        const copy = structuredClone(stored);
        assert.deepEqual(migrateRoster(frozen(stored)), copy, team.name);
      }
    });
  }
  assert.ok(operatives > 1000, `${operatives} operatives`);
  // A cloned operative has `name: undefined`, and a roster may have notes: both stay as they are
  const worked = [{ ...op(SAMPLE_KT24), name: undefined, notes: 'Painted', specialism: undefined, level: 2 }] as unknown as RosterOperative[];
  const cloned = { ...made(SAMPLE_KT24, 0), notes: 'For Friday', operatives: worked };
  assert.deepEqual(migrateRoster(cloned), structuredClone(cloned));
});

/** One game at four moments: set up, in turn 1 with damage done, with every state the tracker can leave on a side and an operative, and ended. */
function played(edition: Edition): MatchState[] {
  const rs = ruleset(edition);
  const team = PACKS[edition].teams[0];
  const r = made(team, 0);
  let m = newMatch(edition, 'Friday', rs.phases);
  m = { ...m, sides: [{ ...m.sides[0], rosterId: r.id, packId: 'p', teamId: team.id, equipmentIds: ['e1'] }, m.sides[1]] };
  m = rs.startMatch({ ...m, operatives: [...rs.matchOperatives(r, team, 0), ...rs.matchOperatives(r, team, 1)] }, [team, team]);
  const seen = [m];
  const [a, b, c] = m.operatives;
  m = rs.nextPhase(m);
  if (edition === 'kt24') m = kt24SetInitiative(m, 1);
  m = rs.applyDamage(m, a.uid, 1);
  m = rs.applyDamage(m, b.uid, 99); // KT18: at 0 wounds and still in action, until its injury roll
  seen.push(m);
  if (edition === 'kt18') m = kt18ResolveInjury(kt18ResolveInjury(rs.applyDamage(m, c.uid, 99), b.uid, 'flesh'), c.uid, 'ooa');
  m = updateSide(m, 0, (s) => ({ ...s, vp: { ...s.vp, [rs.vpCategories[0].key]: 2 }, ployUsage: { 'ploy-1': 1 }, broken: true, primaryOp: 'kill' }));
  const busy = { activated: true, order: 'engage' as const, counteracted: true, shaken: true, readied: true, notes: 'On the vantage point' };
  m = { ...m, operatives: m.operatives.map((o, i) => (i === 3 ? { ...o, ...busy } : o)) };
  seen.push(m);
  for (let i = 0; i < 40 && !m.finished; i++) {
    m = rs.nextPhase(m);
    if (edition === 'kt24' && m.initiative === null) m = kt24SetInitiative(m, 0);
  }
  assert.ok(m.finished && m.log.length > 4, edition);
  return [...seen, m];
}

test('saved records: a game of each edition, at four moments from set-up to its end, comes back the same', () => {
  for (const edition of EDITIONS) {
    for (const m of played(edition)) {
      for (const stored of [structuredClone(m), JSON.parse(JSON.stringify(m)) as MatchState]) {
        const copy = structuredClone(stored);
        assert.deepEqual(migrateMatch(frozen(stored)), copy, `${edition}, turn ${m.turn}`);
      }
    }
  }
  const [, waiting] = played('kt18');
  assert.deepEqual([waiting.operatives[1].wounds, waiting.operatives[1].incapacitated], [0, false], 'KT18: the state this test is there for');
});

test('saved records: what the check does not know is kept, so a record of a later build loses nothing', () => {
  const later = { xp: 3, rested: 1, sitsOut: true, honours: ['BH-1'] };
  const r = roster(SAMPLE_KT21, { keyword: 'SALVAGE', campaign: { requisition: 4, notes: 'Won twice' }, operatives: [null, op(SAMPLE_KT21, { ...later, weaponIds: 'x' })] });
  const fixed = migrateRoster(asRoster(r)) as unknown as Rec;
  assert.deepEqual(fixed.operatives, [{ ...op(SAMPLE_KT21), ...later }]);
  assert.deepEqual([fixed.keyword, fixed.campaign], ['SALVAGE', { requisition: 4, notes: 'Won twice' }]);

  const g = game(SAMPLE_KT21);
  const newer = {
    ...g, mission: 'Loot', operatives: ops(g, { injury: 'on', wounds: '2' }),
    sides: side(g, 0, { tacOps: [{ id: 'T1', revealed: true }], points: 3, cp: '1' }), log: [{ at: '', turn: 1, msg: 'x', by: 0 }],
  };
  const m = migrateMatch(asGame(newer)) as unknown as { mission: string; operatives: Rec[]; sides: Rec[]; log: Rec[] };
  assert.deepEqual([m.mission, m.operatives[0].injury, m.operatives[0].wounds, m.log[0].by], ['Loot', 'on', 2, 0]);
  assert.deepEqual([m.sides[0].tacOps, m.sides[0].points, m.sides[0].cp], [[{ id: 'T1', revealed: true }], 3, 1]);
});

test('saved records: the three version numbers are still 1; a newer record is refused, also when its number was saved as text', () => {
  assert.deepEqual([DATA_SCHEMA_VERSION, ROSTER_SCHEMA_VERSION, MATCH_SCHEMA_VERSION], [1, 1, 1]);
  for (const version of [1, '1', undefined, null, 'one']) {
    assert.equal(migrateRoster(asRoster(roster(SAMPLE_KT24, { schemaVersion: version }))).schemaVersion, 1);
    assert.equal(migrateMatch(asGame(game(SAMPLE_KT24, { schemaVersion: version }))).schemaVersion, 1);
  }
  const newer = (what: string) => (e: unknown) => e instanceof NewerVersionError && new RegExp(`^${what} was saved by a newer version of the app \\(v\\d+\\)\\.$`).test(e.message);
  for (const version of [2, '2', 99]) {
    assert.throws(() => migrateRoster(asRoster(roster(SAMPLE_KT24, { schemaVersion: version }))), newer('Roster'));
    assert.throws(() => migrateMatch(asGame(game(SAMPLE_KT24, { schemaVersion: version }))), newer('Match'));
  }
  // Another kind of file is still told apart by what it has at the top, with the words it always had
  assert.throws(() => migrateRoster(asRoster(game(SAMPLE_KT24))), { message: 'This file is not a roster (no "name").' });
  assert.throws(() => migrateMatch(asGame(roster(SAMPLE_KT24))), { message: 'This file is not a game (no "sides").' });
  assert.throws(() => migrateRoster(asRoster(roster(SAMPLE_KT24, { edition: 'kt99' }))), { message: 'Unknown edition: kt99' });
});

// ---------- datacard edits ----------

const card = SAMPLE_KT24.operatives[0];
const edit = (more: Rec = {}, operative: unknown = { ...card, name: 'Corrected' }): Rec => ({
  id: `p/${SAMPLE_KT24.id}/${card.id}`, packId: 'p', teamId: SAMPLE_KT24.id, operative, updatedAt: DAY2, ...more,
});
const asEdit = (x: unknown) => x as Parameters<typeof migrateOverride>[0];

test('saved records: a datacard edit must be a whole datacard, and gets the id its three parts make', () => {
  const good = edit();
  assert.deepEqual(migrateOverride(asEdit(frozen(structuredClone(good)))), good);
  assert.deepEqual(migrateOverride(migrateOverride(asEdit(edit({ id: 'x' })))), good, 'an id of its own is put right, once');
  assert.deepEqual(migrateOverride(asEdit(edit({ id: undefined, updatedAt: 5, seenIn: 'v2' }))), { ...good, updatedAt: '5', seenIn: 'v2' });
  const weapons = [null, { id: 'w' }, { id: 'w', name: 'Gun' }, { ...card.weapons[0], profiles: 'x' }];
  const thin = migrateOverride(asEdit(edit({}, { id: card.id, name: 'Thin', stats: card.stats, weapons, abilities: 'x', future: 1 })));
  assert.deepEqual(thin.operative, {
    id: card.id, name: 'Thin', stats: card.stats, weapons: [{ id: 'w', name: 'Gun', profiles: [] }, { ...card.weapons[0], profiles: [] }],
    abilities: [], keywords: [], future: 1,
  });
  // What is listed inside must be drawable too. Each of these made a datacard, or the start of a game, throw
  const inside = { weapons: [{ ...card.weapons[0], profiles: [{}, null, { ...card.weapons[0].profiles[0], wr: [null, 'Hot'] }] }], abilities: [{ text: 'x' }, null] };
  const broken = migrateOverride(asEdit(edit({}, { ...card, ...inside, options: [null, { id: 'o' }, { id: 'o', name: 'O', text: '' }], specialisms: 5, equipmentIds: 'x' }))).operative as unknown as Rec;
  assert.deepEqual(broken.weapons, [{ ...card.weapons[0], profiles: [{ ...card.weapons[0].profiles[0], wr: ['Hot'] }] }], 'a profile no card can draw is dropped');
  assert.deepEqual([broken.abilities, broken.options, 'specialisms' in broken, 'equipmentIds' in broken], [[], [{ id: 'o', name: 'O', text: '' }], false, false]);
  assert.equal('options' in migrateOverride(asEdit(edit({}, { ...card, options: 'x' }))).operative, false);
  // A profile is known by its list of rules (KT24 `wr`, KT21 `SR`) or its `type` (KT18). KT24's `crit` is a number and stays
  const profiles = [{ A: 4, SR: ['AP1', 5], crit: 'x' }, { A: 4, SR: [], crit: ['MW2', null] }, { range: 12, type: 'Assault 2' }, { atk: 4, crit: 5, wr: [] }, { A: 4 }];
  const kept = migrateOverride(asEdit(edit({}, { ...card, weapons: [{ id: 'w', name: 'Gun', profiles }] }))).operative.weapons as unknown as { profiles: Rec[] }[];
  assert.deepEqual(kept[0].profiles, [{ A: 4, SR: ['AP1'] }, { A: 4, SR: [], crit: ['MW2'] }, { range: 12, type: 'Assault 2' }, { atk: 4, crit: 5, wr: [] }]);
  const shown = { ...SAMPLE_KT24, operatives: [thin.operative, broken] } as AnyKillTeam;
  assert.doesNotThrow(() => {
    const rs = ruleset('kt24');
    for (const o of shown.operatives) {
      rs.newRosterOperative(o, shown);
      rs.matchOperatives(asRoster(roster(shown, { operatives: [op(shown, { typeId: o.id, equipmentIds: ['o'] })] })), shown, 0);
      rs.formatStat(o, 'APL');
    }
  });
  const refused: [string, unknown][] = [
    // The audit's three (sec-app-2): each of them emptied a kill team page
    ['only an id', edit({}, { id: card.id })], ['no stats', edit({}, { ...card, stats: undefined })], ['no weapons', edit({}, { ...card, weapons: undefined })],
    ['no name', edit({}, { ...card, name: 5 })], ['no operative', edit({}, null)], ['no team', edit({ teamId: '' })], ['no pack', edit({ packId: 7 })],
    ['no operative id', edit({}, { ...card, id: undefined })], ['null', null], ['a list', []],
  ];
  for (const [what, bad] of refused) {
    assert.throws(() => migrateOverride(asEdit(bad)), (e: unknown) => e instanceof MigrationError && !(e instanceof NewerVersionError), what);
  }
});

test('saved records: every datacard of every published kill team, saved as an edit, comes back the same', () => {
  let cards = 0;
  for (const edition of EDITIONS) {
    for (const team of PACKS[edition].teams) {
      for (const operative of team.operatives) {
        const good = { id: `p/${team.id}/${operative.id}`, packId: 'p', teamId: team.id, operative, updatedAt: DAY2 };
        // As the app holds it, and as a backup file holds it
        for (const stored of [structuredClone(good), JSON.parse(JSON.stringify(good)) as typeof good]) {
          const copy = structuredClone(stored);
          assert.deepEqual(migrateOverride(asEdit(frozen(stored))), copy, `${team.name}: ${operative.name}`);
        }
        cards++;
      }
    }
  }
  assert.ok(cards > 1500, `${cards} datacards`); // 1,566 on 23 Dec 2026
});

// ---------- restore ----------

// Node has no IndexedDB: the four tables note what a restore would store
const stored: Record<string, Rec[]> = {};
let writes = 0;
db.transaction = async (...args) => { await (args.at(-1) as () => Promise<void>)(); };
for (const name of ['rosters', 'matches', 'overrides', 'schemes'] as const) db[name].bulkPut = async (rows) => { stored[name] = rows; writes++; };

const scheme = { id: 'scheme_1', schemaVersion: 2, name: 'Blue', zones: [], createdAt: DAY1, updatedAt: DAY2 };
const backup = (more: Rec = {}): Rec => ({ kind: 'kt-app-backup', version: 1, exportedAt: DAY2, rosters: [], matches: [], overrides: [], schemes: [], ...more });
/** Restores a file with this in it. `text` is what the file holds when that is not what JSON makes of `content`. */
async function restore(content: unknown, text = JSON.stringify(content)): Promise<string> {
  for (const k of Object.keys(stored)) delete stored[k];
  writes = 0;
  return restoreBackup(new File([text], 'backup.json'));
}
async function refused(content: unknown, message: string, text?: string): Promise<void> {
  await assert.rejects(restore(content, text), { message });
  assert.equal(writes, 0, 'nothing is stored');
}
const NOTHING = 'Restored 0 rosters, 0 games, 0 datacard edits and 0 colour schemes';

test('restore: a good backup is stored whole, record for record, with the message it always had', async () => {
  const good = backup({
    rosters: [made(SAMPLE_KT24, 1), made(SAMPLE_KT18, 2)], matches: [game(SAMPLE_KT24), game(SAMPLE_KT18, { id: 'match_2' })], overrides: [edit()], schemes: [scheme],
  });
  const copy = JSON.parse(JSON.stringify(good)) as typeof good; // what the file holds
  assert.equal(await restore(good), 'Restored 2 rosters, 2 games, 1 datacard edits and 1 colour schemes');
  assert.deepEqual(stored, { rosters: copy.rosters, matches: copy.matches, overrides: copy.overrides, schemes: copy.schemes });
  // A backup from before there were colour schemes or settings, and one with nothing in it
  assert.equal(await restore({ kind: 'kt-app-backup', version: 1, rosters: [made(SAMPLE_KT24, 1)] }), NOTHING.replace('0 rosters', '1 rosters'));
  assert.equal(await restore({ kind: 'kt-app-backup' }), NOTHING);
  assert.equal(writes, 4);
  // The published site still says that it does not show Kill Team 2021 rosters
  assert.equal(
    await restore(backup({ rosters: [made(SAMPLE_KT21, 1)] })),
    `${NOTHING.replace('0 rosters', '1 rosters')}. KT21 rosters and games from it are not shown here: this site keeps KT21 in KTDash`,
  );
});

test('restore: one damaged roster among three is left out and named, and the other two are stored', async () => {
  const [a, c] = [made(SAMPLE_KT24, 1), made(SAMPLE_KT18, 3)];
  const b = { ...made(SAMPLE_KT24, 2), name: 'Night Shift', edition: 'kt99' };
  assert.equal(await restore(backup({ rosters: [a, b, c] })), `${NOTHING.replace('0 rosters', '2 rosters')}. Left out, because damaged: roster "Night Shift"`);
  assert.deepEqual(stored.rosters, [a, c]);
  assert.equal(writes, 4);
});

test('restore: what can be repaired is stored repaired, and each record that cannot is named by its kind', async () => {
  const mended = roster(SAMPLE_KT24, { operatives: [null, op(SAMPLE_KT24, { weaponIds: undefined })] });
  const message = await restore(backup({
    rosters: [mended, null, roster(SAMPLE_KT24, { id: undefined, name: 'No Id' }), { name: 'Half' }],
    matches: [game(SAMPLE_KT24, { sides: [], title: 'Friday' }), game(SAMPLE_KT24, { id: 'match_9', title: 'Kept' })],
    overrides: [edit(), edit({}, { id: card.id, name: 'Thin' }), { id: 'x' }],
    schemes: [scheme, { zones: 'x' }],
  }));
  // Seven are left out. Three are named, so that the message can be read while it is on screen
  assert.equal(message, 'Restored 1 rosters, 1 games, 1 datacard edits and 1 colour schemes. Left out, because damaged: roster 2, roster "No Id", roster "Half" and 4 more');
  assert.deepEqual(stored.rosters, [roster(SAMPLE_KT24)]);
  assert.deepEqual([stored.matches.map((m) => m.id), stored.overrides.length, stored.schemes.map((s) => s.id)], [['match_9'], 1, ['scheme_1']]);
  // A list that is not a list is named as a whole, and the rest is stored
  assert.equal(
    await restore(backup({ rosters: 'abc', matches: {}, schemes: [scheme] })),
    `${NOTHING.replace('0 colour', '1 colour')}. Left out, because damaged: every roster, every game`,
  );
});

test('restore: a record of a newer version, a cut-off file and a file of another kind store nothing', async () => {
  const good = made(SAMPLE_KT24, 1);
  await refused(backup({ rosters: [good, { ...good, id: 'roster_2', schemaVersion: 2 }] }), 'Roster was saved by a newer version of the app (v2).');
  await refused(backup({ rosters: [good], matches: [game(SAMPLE_KT24, { schemaVersion: '3' })] }), 'Match was saved by a newer version of the app (v3).');
  await refused(backup({ rosters: [good], schemes: [{ ...scheme, schemaVersion: 3 }] }), 'Colour scheme was saved by a newer version of the app (v3).');
  // Also when this version does not know the edition or the shape that a newer one has
  await refused(backup({ rosters: [good, { ...good, id: 'roster_2', schemaVersion: 2, edition: 'kt99' }] }), 'Roster was saved by a newer version of the app (v2).');
  await refused(backup({ rosters: [good, { ...good, id: 'roster_2', schemaVersion: '2', operatives: undefined }] }), 'Roster was saved by a newer version of the app (v2).');
  await refused(backup({ rosters: [good], matches: [{ id: 'match_1', schemaVersion: 2, players: [] }] }), 'Match was saved by a newer version of the app (v2).');
  const cutOff = 'This file cannot be read: it is cut off, or it is not a backup file.';
  await refused(null, cutOff, JSON.stringify(backup({ rosters: [good] })).slice(0, -40));
  await refused(null, cutOff, '');
  const old = { app: 'ktdash-offline-kt21', version: 1, rosters: [], operatives: [], tacops: [] }; // what the old Settings page saves
  await refused(old, 'This is a Kill Team 2021 backup. Restore it on the Kill Team 2021 Settings page.');
  for (const other of [good, [], null, 5, 'text', { kind: 'kt-app-roster' }]) await refused(other, 'This is not a KTDash backup file.');
});

test('restore: everything goes in one transaction, and the settings only after it worked', async () => {
  const good = backup({ rosters: [made(SAMPLE_KT24, 1)], settings: { editions: { kt24: { startCp: 4 } }, playerName: 'Ann' } });
  local.clear();
  const asIs = db.transaction;
  db.transaction = async () => { throw new Error('no room'); }; // storage fails: nothing in it runs
  await assert.rejects(restore(good), { message: 'no room' });
  assert.deepEqual([writes, local.size], [0, 0], 'no table and no setting is written');
  db.transaction = asIs;
  assert.equal(await restore(good), NOTHING.replace('0 rosters', '1 rosters'));
  assert.deepEqual([JSON.parse(local.get('kt-app.settings') ?? 'null'), local.get('ktdash21.username')], [{ kt24: { startCp: 4 } }, 'Ann']);
  // Settings that are not what they should be change nothing, and the rest is stored
  const before = [...local];
  assert.equal(await restore({ ...good, settings: 'x' }), NOTHING.replace('0 rosters', '1 rosters'));
  assert.deepEqual([...local], before);
  // A file that is refused leaves them alone too
  await refused({ ...good, settings: { playerName: 'Bob' }, rosters: [{ ...made(SAMPLE_KT24, 1), schemaVersion: 2 }] }, 'Roster was saved by a newer version of the app (v2).');
  assert.deepEqual([...local], before);
});
