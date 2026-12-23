// Rosters, games and datacard edits are checked field by field when a file brings them in, a game is opened or a kill team is drawn.
// The check may mend the shape of a record. It never writes a number or a state of a game that was not in it: a record that could only
// be shown by making one up is damaged. It is left out of a restore and named, and one that is already stored stays as it is.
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
interface Games extends Table { get: (id: string) => Promise<unknown>; put: (m: unknown) => Promise<void> }
interface Db { transaction: (...args: unknown[]) => Promise<void>; rosters: Table; matches: Games; overrides: Table; schemes: Table }
interface Store {
  match: MatchState | null; missing: string | null; load: (id: string) => Promise<void>; close: () => void;
  apply: (fn: (m: MatchState) => MatchState) => void; undo: () => void; redo: () => void; retry: () => void;
}
interface App { toast: string | null; notify: (msg: string | null) => void }
const { db } = await load<{ db: Db }>('core/db.ts');
const { restoreBackup, applyOverrides } = await load<{
  restoreBackup: (file: File) => Promise<string>; applyOverrides: (team: AnyKillTeam, packId: string, overrides: unknown[]) => AnyKillTeam;
}>('data/packs.ts');
const { useMatch } = await load<{ useMatch: { getState: () => Store } }>('store/matchStore.ts');
const { useApp } = await load<{ useApp: { getState: () => App; subscribe: (fn: (s: App, before: App) => void) => void } }>('store/appStore.ts');
// Node has no localStorage of the page's kind: the settings a restore writes land here
const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => { local.set(k, v); } } });
const toasts: string[] = [];
useApp.subscribe((s, before) => { if (s.toast && s.toast !== before.toast) toasts.push(s.toast); });

const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const SAMPLE: Record<Edition, AnyKillTeam> = { kt18: SAMPLE_KT18, kt21: SAMPLE_KT21, kt24: SAMPLE_KT24 };
const asRoster = (x: unknown) => x as Roster;
const asGame = (x: unknown) => x as MatchState;
const DAY1 = '2026-01-01T10:00:00.000Z';
const DAY2 = '2026-01-02T10:00:00.000Z';
const because = (what: string, where: string) => `This ${what} can't be shown: its saved data is damaged (${where}).`;
const isDamaged = (message: string) => (e: unknown) => e instanceof MigrationError && !(e instanceof NewerVersionError) && e.message === message;

// ---------- what a player reads at the table ----------

const pick = (o: Rec, keys: string[]): Rec => Object.fromEntries(keys.map((k) => [k, o[k]]));
const objects = (x: unknown): Rec[] => (Array.isArray(x) ? x.filter((i): i is Rec => typeof i === 'object' && i !== null && !Array.isArray(i)) : []);
const GAME = ['turn', 'phase', 'initiative', 'finished', 'meta'];
const SIDE = ['cp', 'vp', 'ployUsage', 'startingOperatives', 'equipmentIds', 'broken', 'primaryOp'];
const TRACKED = ['side', 'typeId', 'maxWounds', 'wounds', 'incapacitated', 'activated', 'order', 'counteracted', 'killOpIgnored', 'shaken', 'readied', 'fleshWounds', 'specialism', 'weaponIds', 'equipmentIds'];
type Kind = 'roster' | 'game' | 'edit';

/**
 * Every number and state of a record that a player reads at the table, taken out of it. A check that keeps a record must give the same
 * here as the record that came in. The only things read leniently are those the check may mend: a roster's operative without a type
 * has none (the page says "Unknown operative type"), and one without its two lists has taken nothing.
 */
function atTable(kind: Kind, x: Rec): unknown {
  if (kind === 'game') {
    return { ...pick(x, GAME), sides: (x.sides as Rec[]).map((s) => pick(s, SIDE)), operatives: objects(x.operatives).map((o) => pick(o, TRACKED)) };
  }
  if (kind === 'roster') {
    const type = (t: unknown) => (typeof t === 'string' ? t : typeof t === 'number' ? String(t) : '');
    return {
      equipmentIds: x.equipmentIds ?? [], pointsLimit: (x.settings as Rec | undefined)?.pointsLimit,
      operatives: objects(x.operatives).map((o) => ({ ...pick(o, ['specialism', 'level']), typeId: type(o.typeId), weaponIds: o.weaponIds ?? [], equipmentIds: o.equipmentIds ?? [] })),
    };
  }
  const { notes: _, portrait: __, ...card } = x.operative as Rec; // a datacard: all of it but its notes and its picture
  return { packId: x.packId, teamId: x.teamId, card };
}

// ---------- the damaged records ----------

const op = (team: AnyKillTeam, more: Rec = {}): Rec => ({ uid: 'u1', typeId: team.operatives[0].id, weaponIds: [], equipmentIds: [], ...more });
const roster = (team: AnyKillTeam, more: Rec = {}): Rec => ({
  id: 'roster_1', edition: team.edition, schemaVersion: 1, name: 'Night Shift', packId: 'p', teamId: team.id,
  operatives: [op(team)], equipmentIds: [], settings: {}, createdAt: DAY1, updatedAt: DAY2, ...more,
});

interface BadRoster {
  name: string; damage: (team: AnyKillTeam) => Rec;
  /** What must be true once its shape is mended. */
  mended?: (r: Roster, team: AnyKillTeam) => void;
  /** Without `mended`: where it is damaged. Without both: it is of a newer version. */
  damaged?: string;
}

/** The first twelve are the foundation planner's (23 Dec 2026): all twelve were accepted as they were, and the first two then made the checks throw. */
const DAMAGED_ROSTERS: BadRoster[] = [
  { name: 'an operative that is null', damage: (t) => roster(t, { operatives: [null, op(t)] }),
    mended: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['u1']) },
  { name: 'an operative without weaponIds', damage: (t) => roster(t, { operatives: [{ uid: 'u', typeId: t.operatives[0].id, equipmentIds: [] }] }),
    mended: (r) => assert.deepEqual(r.operatives[0].weaponIds, []) },
  { name: 'an operative without equipmentIds', damage: (t) => roster(t, { operatives: [{ uid: 'u', typeId: t.operatives[0].id, weaponIds: [] }] }),
    mended: (r) => assert.deepEqual(r.operatives[0].equipmentIds, []) },
  { name: 'an operative without a typeId', damage: (t) => roster(t, { operatives: [{ uid: 'u', weaponIds: [], equipmentIds: [] }] }),
    mended: (r) => assert.deepEqual(r.operatives.map((o) => [o.uid, o.typeId]), [['u', '']]) },
  { name: 'three operatives with one uid', damage: (t) => roster(t, { operatives: [op(t), op(t), op(t)] }),
    mended: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['u1', 'u1-2', 'u1-3']) },
  { name: 'no id', damage: (t) => roster(t, { id: undefined }),
    mended: (r) => assert.equal(r.id, '') },
  { name: 'notes that are a number', damage: (t) => roster(t, { notes: 5 }),
    mended: (r) => assert.equal(r.notes, '5') },
  { name: 'equipmentIds that are text', damage: (t) => roster(t, { equipmentIds: 'abc' }), damaged: 'equipmentIds' },
  { name: 'settings that are text', damage: (t) => roster(t, { settings: 'x' }), damaged: 'settings' },
  { name: 'version "2", saved as text', damage: (t) => roster(t, { schemaVersion: '2' }) },
  // Not seen here: the check has no kill team to compare with. Left as it is (see R2)
  { name: 'another edition than its kill team', damage: (t) => roster(t, { edition: t.edition === 'kt18' ? 'kt24' : 'kt18' }),
    mended: (r, t) => assert.notEqual(r.edition, t.edition) },
  { name: 'weaponIds that are text', damage: (t) => roster(t, { operatives: [op(t, { weaponIds: 'abc' })] }), damaged: 'operative 1, weaponIds' },
  // More
  { name: 'operatives without a uid', damage: (t) => roster(t, { operatives: [op(t, { uid: undefined }), op(t, { uid: 7 }), op(t, { uid: '' })] }),
    mended: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['op-1', '7', 'op-3']) },
  { name: 'no list of equipment', damage: (t) => roster(t, { equipmentIds: undefined }),
    mended: (r) => assert.deepEqual(r.equipmentIds, []) },
  { name: 'names, notes and dates of the wrong kind',
    damage: (t) => roster(t, { createdAt: null, updatedAt: 5, notes: {}, operatives: [op(t, { name: 12, notes: false })] }),
    mended: (r) => assert.deepEqual(
      [r.createdAt, r.updatedAt, 'notes' in r, r.operatives[0]],
      ['', '5', false, { uid: 'u1', typeId: r.operatives[0].typeId, weaponIds: [], equipmentIds: [], name: '12' }],
    ) },
  // What an operative has taken, its specialism and level, and the points limit are read at the table: of the wrong kind, the roster is damaged
  { name: 'a weapon id that is not text', damage: (t) => roster(t, { operatives: [op(t), op(t, { weaponIds: ['a', 5, null] })] }), damaged: 'operative 2, weaponIds' },
  { name: 'equipment of an operative that is not a list', damage: (t) => roster(t, { operatives: [op(t, { equipmentIds: {} })] }), damaged: 'operative 1, equipmentIds' },
  { name: 'a points limit saved as text', damage: (t) => roster(t, { settings: { pointsLimit: '125' } }), damaged: 'pointsLimit' },
  { name: 'a level saved as text', damage: (t) => roster(t, { operatives: [op(t, { level: '2' })] }), damaged: 'operative 1, level' },
  { name: 'a specialism that is a list', damage: (t) => roster(t, { operatives: [op(t, { specialism: [] })] }), damaged: 'operative 1, specialism' },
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

interface BadGame { name: string; damage: (team: AnyKillTeam) => Rec; /** Without it: refused, for not having two sides. */ mended?: (m: MatchState) => void }

/** Games whose shape can be mended, and games without two sides. The planner's eight are here and in LOST below. */
const DAMAGED_GAMES: BadGame[] = [
  { name: 'no sides', damage: (t) => game(t, { sides: [] }) },
  { name: 'three sides', damage: (t) => { const g = game(t); return { ...g, sides: [...sidesOf(g), { name: 'c' }] }; } },
  { name: 'a side that is null', damage: (t) => { const g = game(t); return { ...g, sides: [sidesOf(g)[0], null] }; } },
  { name: 'an operative that is null', damage: (t) => { const g = game(t); return { ...g, operatives: [null, ...opsOf(g)] }; },
    mended: (m) => assert.equal(m.operatives.length, 4) },
  { name: 'a log line that is null, and one that is not whole', damage: (t) => game(t, { log: [null, { at: 'x', turn: 1, msg: 'kept' }, { msg: 7 }, { at: 'x', turn: '1', msg: 'x' }] }),
    mended: (m) => assert.deepEqual(m.log, [{ at: 'x', turn: 1, msg: 'kept' }]) },
  { name: 'two operatives with one uid, and one without',
    damage: (t) => { const g = game(t); return { ...g, operatives: [...opsOf(g), { ...opsOf(g)[0] }, { ...opsOf(g)[1], uid: undefined }] }; },
    mended: (m) => assert.deepEqual(m.operatives.map((o) => o.uid), ['0-u1', '0-u2', '1-u1', '1-u2', '0-u1-2', 'op-6']) },
  { name: 'names, notes and dates of the wrong kind',
    damage: (t) => {
      const g = game(t);
      return { ...g, title: 5, updatedAt: null, sides: side(g, 1, { name: undefined, teamName: 7, rosterId: {} }), operatives: ops(g, { name: null, notes: {} }) };
    },
    mended: (m) => {
      assert.deepEqual([m.title, m.updatedAt, m.sides[1].name, m.sides[1].teamName, 'rosterId' in m.sides[1]], ['5', '', 'Player 2', '7', false]);
      assert.deepEqual([m.operatives[0].name, 'notes' in m.operatives[0]], ['Operative', false]);
    } },
];

/**
 * Every number and state of a game, lost or of the wrong kind. The check must refuse each: it cannot know what stood there.
 * `undefined` is "the field is not there". A field marked "may" can be missing in a good game, and is then not in its list.
 */
const LOST: [where: 'game' | 'side' | 'operative', key: string, values: unknown[]][] = [
  ['game', 'turn', [undefined, null, '1']], ['game', 'phase', [undefined, null, 5]], ['game', 'initiative', [undefined, 2, '0']],
  ['game', 'finished', [undefined, 'yes', 0]], ['game', 'meta', [null, 'x', { rounds: null }, { later: [] }, { later: {} }]], // may
  ['side', 'cp', [undefined, null, '3']], ['side', 'vp', [undefined, 'x', { crit: '2' }, { tac: null }, { later: {} }]],
  ['side', 'ployUsage', [undefined, 'x', { 'S-1': '1' }]], ['side', 'startingOperatives', [undefined, null, '6']],
  ['side', 'equipmentIds', [null, 'x', ['a', 5]]], ['side', 'broken', [null, 1, 'yes']], ['side', 'primaryOp', [null, 'all', 5]], // may, all three
  ['operative', 'side', [undefined, 2, '1']], ['operative', 'typeId', [undefined, null, 5]],
  ['operative', 'maxWounds', [undefined, null, '9']], ['operative', 'wounds', [undefined, null, '4']],
  ['operative', 'incapacitated', [undefined, null, 'no']], ['operative', 'activated', [undefined, 1, 'yes']],
  // may, all nine
  ['operative', 'order', [null, 'run', 1]], ['operative', 'counteracted', [null, 1]], ['operative', 'killOpIgnored', ['x']], ['operative', 'shaken', [0]],
  ['operative', 'readied', ['yes']], ['operative', 'fleshWounds', [null, '2']], ['operative', 'specialism', [null, 5]],
  ['operative', 'weaponIds', [null, 'x', [5]]], ['operative', 'equipmentIds', [{}, ['a', null]]],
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

test('saved records: twenty damaged rosters: mended in their shape only, or refused', () => {
  assert.equal(DAMAGED_ROSTERS.length, 20);
  for (const { name, damage, mended, damaged } of DAMAGED_ROSTERS) {
    for (const edition of EDITIONS) {
      const team = SAMPLE[edition];
      const before = frozen(damage(team));
      const where = `${edition}: ${name}`;
      if (!mended) {
        assert.throws(() => migrateRoster(asRoster(before)), damaged ? isDamaged(because('roster', damaged)) : NewerVersionError, where);
        continue;
      }
      const r = migrateRoster(asRoster(before));
      mended(r, team);
      assert.equal(r.name, 'Night Shift', where);
      assert.deepEqual(atTable('roster', r as unknown as Rec), atTable('roster', before), where); // nothing a player reads was changed
    }
  }
  // In a roster, `null` where one of its four lists belongs reads as "not there": nothing was taken, and no limit was set
  const nulls = migrateRoster(asRoster(roster(SAMPLE_KT24, { equipmentIds: null, settings: null, operatives: [op(SAMPLE_KT24, { weaponIds: null, equipmentIds: null })] })));
  assert.deepEqual([nulls.equipmentIds, nulls.settings, nulls.operatives[0].weaponIds, nulls.operatives[0].equipmentIds], [[], {}, [], []]);
  // Lost settings are empty ones, but not in KT18: its screens would then show a points limit of 100 that nobody saved
  for (const settings of [undefined, null]) {
    for (const edition of ['kt21', 'kt24'] as const) assert.deepEqual(migrateRoster(asRoster(roster(SAMPLE[edition], { settings }))).settings, {}, edition);
    assert.throws(() => migrateRoster(asRoster(roster(SAMPLE_KT18, { settings }))), isDamaged(because('roster', 'settings')));
  }
});

test('saved records: seven damaged games: mended in their shape only, or refused for not having two sides', () => {
  assert.equal(DAMAGED_GAMES.length, 7);
  for (const { name, damage, mended } of DAMAGED_GAMES) {
    for (const edition of EDITIONS) {
      const before = frozen(damage(SAMPLE[edition]));
      if (!mended) {
        assert.throws(() => migrateMatch(asGame(before)), isDamaged('This game does not have two sides.'), `${edition}: ${name}`);
        continue;
      }
      const m = migrateMatch(asGame(before));
      mended(m);
      assert.deepEqual(atTable('game', m as unknown as Rec), atTable('game', before), `${edition}: ${name}`);
    }
  }
});

test('saved records: a game that lost a number or a state is refused, whichever it lost: none is made up', () => {
  let refused = 0;
  for (const edition of EDITIONS) {
    const g = game(SAMPLE[edition]);
    assert.doesNotThrow(() => migrateMatch(asGame(g)));
    for (const [where, key, values] of LOST) {
      for (const value of values) {
        // The second side and the last operative, so that the message has to say which
        const lost = where === 'game' ? { ...g, [key]: value }
          : where === 'side' ? { ...g, sides: side(g, 1, { [key]: value }) }
            : { ...g, operatives: opsOf(g).map((o, n) => (n === 3 ? { ...o, [key]: value } : o)) };
        const at = where === 'game' ? key : where === 'side' ? `side 2, ${key}` : `operative 4, ${key}`;
        assert.throws(() => migrateMatch(asGame(frozen(lost))), isDamaged(because('game', at)), `${edition}: ${at} = ${JSON.stringify(value)}`);
        // As a file holds it: JSON has no "undefined", so the field is not there
        assert.throws(() => migrateMatch(JSON.parse(JSON.stringify(lost)) as MatchState), isDamaged(because('game', at)), `${edition}, from a file: ${at}`);
        refused++;
      }
    }
  }
  assert.equal(refused, 3 * LOST.reduce((n, [, , values]) => n + values.length, 0));
  assert.ok(refused > 200, `${refused} refused`);
});

test('saved records: no mended record makes a rule throw or count with something that is not a number', () => {
  let checked = 0;
  for (const edition of EDITIONS) {
    const team = SAMPLE[edition];
    for (const { name, damage, mended } of DAMAGED_ROSTERS) {
      if (!mended) continue;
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
    for (const { name, damage, mended } of DAMAGED_GAMES) {
      if (!mended) continue;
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
        assert.equal(typeof m.sides[s].cp, 'number', where);
        for (const o of m.operatives) assert.ok(Array.isArray(rs.statusBadges(o, undefined)), where);
      }
      checked++;
    }
  }
  assert.equal(checked, 3 * (11 + 4));
});

test('saved records: checking twice is the same as once, and the record that came in is not touched', () => {
  for (const edition of EDITIONS) {
    for (const { name, damage, mended } of DAMAGED_ROSTERS) {
      if (!mended) continue;
      const before = damage(SAMPLE[edition]);
      const copy = structuredClone(before);
      const once = migrateRoster(asRoster(before));
      assert.deepEqual(before, copy, name);
      assert.deepEqual(migrateRoster(asRoster(copy)), once, name); // the same again: no clock, no random id
      assert.deepEqual(migrateRoster(once), once, name);
    }
    for (const { name, damage, mended } of DAMAGED_GAMES) {
      if (!mended) continue;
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

/** The same text, key for key: stricter than deep-equal, which does not look at the order of the keys. */
const sameText = (after: unknown, before: unknown, where: string) => assert.equal(JSON.stringify(after), JSON.stringify(before), where);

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
        const after = migrateRoster(frozen(stored));
        assert.deepEqual(after, copy, team.name);
        sameText(after, copy, team.name);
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
        const after = migrateMatch(frozen(stored));
        assert.deepEqual(after, copy, `${edition}, turn ${m.turn}`);
        sameText(after, copy, `${edition}, turn ${m.turn}`);
      }
    }
  }
  const [, waiting] = played('kt18');
  assert.deepEqual([waiting.operatives[1].wounds, waiting.operatives[1].incapacitated], [0, false], 'KT18: the state this test is there for');
});

test('saved records: what the check does not know is kept, also among VP, ploys and the bookkeeping of a game', () => {
  const later = { xp: 3, rested: 1, sitsOut: true, honours: ['BH-1'] };
  const r = roster(SAMPLE_KT21, { keyword: 'SALVAGE', campaign: { requisition: 4, notes: 'Won twice' }, operatives: [null, op(SAMPLE_KT21, { ...later, uid: undefined })] });
  const fixed = migrateRoster(asRoster(r)) as unknown as Rec;
  assert.deepEqual(fixed.operatives, [{ ...op(SAMPLE_KT21), ...later, uid: 'op-1' }]);
  assert.deepEqual([fixed.keyword, fixed.campaign], ['SALVAGE', { requisition: 4, notes: 'Won twice' }]);

  const g = game(SAMPLE_KT21);
  const first = sidesOf(g)[0];
  const newer = {
    ...g, mission: 'Loot', meta: { ...(g.meta as Rec), later: 'x', on: true, count: 2 }, operatives: ops(g, { injury: 'on', name: 5 }),
    sides: side(g, 0, { tacOps: [{ id: 'T1', revealed: true }], points: 3, name: null, vp: { ...(first.vp as Rec), later: 4 }, ployUsage: { 'S-9': 2 } }),
    log: [{ at: '', turn: 1, msg: 'x', by: 0 }],
  };
  const m = migrateMatch(asGame(newer)) as unknown as { mission: string; meta: Rec; operatives: Rec[]; sides: Rec[]; log: Rec[] };
  assert.deepEqual([m.mission, m.operatives[0].injury, m.operatives[0].name, m.log[0].by], ['Loot', 'on', '5', 0]);
  assert.deepEqual([m.sides[0].tacOps, m.sides[0].points, m.sides[0].name], [[{ id: 'T1', revealed: true }], 3, 'Player 1']);
  assert.deepEqual([m.sides[0].vp, m.sides[0].ployUsage, m.meta], [newer.sides[0].vp, { 'S-9': 2 }, newer.meta]);
  // VP and ploys are numbers by key, and the bookkeeping is numbers, texts and switches by key. Anything else there refuses the game:
  // it is never taken out, as the first build of this check did
  for (const sides of [side(g, 0, { vp: { later: { a: 1 } } }), side(g, 0, { ployUsage: { 'S-9': [1] } })]) {
    assert.throws(() => migrateMatch(asGame({ ...g, sides })), MigrationError);
  }
  assert.throws(() => migrateMatch(asGame({ ...g, meta: { later: { a: 1 } } })), isDamaged(because('game', 'meta')));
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
/** The first weapon of a card, with its first profile changed. */
const gun = (c: AnyOperative, profile: Rec): Rec => ({ ...c.weapons[0], profiles: [{ ...c.weapons[0].profiles[0], ...profile }] });

test('saved records: a datacard edit is kept whole or refused, and gets the id its three parts make', () => {
  const good = edit();
  assert.deepEqual(migrateOverride(asEdit(frozen(structuredClone(good)))), good);
  assert.deepEqual(migrateOverride(migrateOverride(asEdit(edit({ id: 'x' })))), good, 'an id of its own is put right, once');
  assert.deepEqual(migrateOverride(asEdit(edit({ id: undefined, updatedAt: 5, seenIn: 'v2' }))), { ...good, updatedAt: '5', seenIn: 'v2' });
  // Notes and a picture that are not text are taken out: a card is drawn without either. What the check does not know stays
  const tidy = migrateOverride(asEdit(edit({}, { ...card, notes: {}, portrait: 5, future: { a: 1 } }))).operative;
  assert.deepEqual(tidy, { ...card, future: { a: 1 } });
  assert.equal(migrateOverride(asEdit(edit({}, { ...card, notes: 5 }))).operative.notes, '5');

  // Nothing is dropped from a card to make it fit: each of these is refused whole. `where` is the part of the card the message names
  const refused: [what: string, operative: unknown, where: string][] = [
    // The audit's three (sec-app-2): each of them emptied a kill team page
    ['only an id', { id: card.id }, 'name'], ['no stats', { ...card, stats: undefined }, 'stats'], ['no weapons', { ...card, weapons: undefined }, 'weapons'],
    ['a name that is a number', { ...card, name: 5 }, 'name'], ['no keywords', { ...card, keywords: undefined }, 'keywords'],
    ['a keyword that is not text', { ...card, keywords: ['A', 5] }, 'keywords'],
    ['a stat that is an object', { ...card, stats: { ...card.stats, wounds: {} } }, 'stats'], ['a stat that is null', { ...card, stats: { ...card.stats, save: null } }, 'stats'],
    ['a weapon that is null', { ...card, weapons: [null, ...card.weapons] }, 'weapons'], ['a weapon without a name', { ...card, weapons: [{ id: 'w', profiles: [] }] }, 'weapons'],
    ['a weapon whose name is an object', { ...card, weapons: [{ ...card.weapons[0], name: {} }] }, 'weapons'],
    ['profiles that are text', { ...card, weapons: [{ ...card.weapons[0], profiles: 'x' }] }, 'weapons'],
    ['a profile that is empty', { ...card, weapons: [{ ...card.weapons[0], profiles: [{}] }] }, 'weapons'],
    ['a profile that is null', { ...card, weapons: [{ ...card.weapons[0], profiles: [null, ...card.weapons[0].profiles] }] }, 'weapons'],
    ['a weapon rule that is not text', { ...card, weapons: [gun(card, { wr: [null, 'Hot'] })] }, 'weapons'],
    ['a profile whose name is an object', { ...card, weapons: [gun(card, { name: {} })] }, 'weapons'],
    ['a profile whose damage is an object', { ...card, weapons: [gun(card, { dmg: { a: 1 } })] }, 'weapons'],
    ['critical damage that is a list', { ...card, weapons: [gun(card, { crit: ['MW2'] })] }, 'weapons'],
    ['abilities that are text', { ...card, abilities: 'x' }, 'abilities'], ['an ability without a name', { ...card, abilities: [{ text: 'x' }] }, 'abilities'],
    ['an ability that is null', { ...card, abilities: [null] }, 'abilities'], ['an ability whose text is not text', { ...card, abilities: [{ id: 'a', name: 'A', text: { a: 1 } }] }, 'abilities'],
    ['options that are text', { ...card, options: 'x' }, 'options'], ['an option that is null', { ...card, options: [null] }, 'options'],
    ['an option without a name', { ...card, options: [{ id: 'o' }] }, 'options'],
    ['specialisms that are a number', { ...card, specialisms: 5 }, 'specialisms'], ['equipment ids that are text', { ...card, equipmentIds: 'x' }, 'equipmentIds'],
    ['a cost saved as text', { ...card, cost: '5' }, 'cost'], ['a leader saved as text', { ...card, isLeader: 'yes' }, 'isLeader'],
  ];
  for (const [what, operative, where] of refused) {
    assert.throws(() => migrateOverride(asEdit(frozen(edit({}, operative)))), isDamaged(because('datacard edit', where)), what);
  }
  const noCard: [string, unknown][] = [['no operative', edit({}, null)], ['no team', edit({ teamId: '' })], ['no pack', edit({ packId: 7 })], ['no operative id', edit({}, { ...card, id: undefined })], ['null', null], ['a list', []]];
  for (const [what, bad] of noCard) assert.throws(() => migrateOverride(asEdit(bad)), isDamaged('This datacard edit does not say which datacard it is for.'), what);

  // A profile must be of the card's edition: KT24's has a list `wr`, KT21's a list `SR`, KT18's a `type`
  const shapes: Record<Edition, Rec> = { kt18: { range: 12, type: 'Assault 2', S: '4', AP: 0, D: '1' }, kt21: { A: 4, hit: 3, D: 3, DC: 4, SR: [] }, kt24: { atk: 4, hit: 3, dmg: 3, crit: 4, wr: [] } };
  for (const edition of EDITIONS) {
    const own = SAMPLE[edition].operatives[0] as AnyOperative;
    for (const other of EDITIONS) {
      const withProfile = edit({ packId: `${edition}-x`, teamId: SAMPLE[edition].id }, { ...own, weapons: [{ id: 'w', name: 'Gun', type: 'ranged', profiles: [shapes[other]] }] });
      const where = `a ${other} profile on a ${edition} card`;
      if (other === edition) assert.doesNotThrow(() => migrateOverride(asEdit(withProfile)), where);
      else assert.throws(() => migrateOverride(asEdit(withProfile)), isDamaged(because('datacard edit', 'weapons')), where);
      // The id of a pack that does not start with its edition says nothing: then the caller says it, or any one edition's profile is kept
      const unnamed = { ...withProfile, packId: 'my-pack' };
      assert.doesNotThrow(() => migrateOverride(asEdit(unnamed)), where);
      if (other !== edition) assert.throws(() => migrateOverride(asEdit(unnamed), edition), isDamaged(because('datacard edit', 'weapons')), where);
    }
  }
  // KT21: the critical hit rules are a list of text, as the special rules are. KT18: Strength and Damage are text or a number
  const kt21 = SAMPLE_KT21.operatives[0];
  const kt18 = SAMPLE_KT18.operatives[0];
  for (const profile of [{ crit: 'x' }, { crit: ['MW2', null] }, { SR: ['AP1', 5] }, { hit: {} }]) {
    assert.throws(() => migrateOverride(asEdit(edit({ packId: 'kt21-x' }, { ...kt21, weapons: [gun(kt21, profile)] }))), isDamaged(because('datacard edit', 'weapons')), JSON.stringify(profile));
  }
  for (const profile of [{ S: {} }, { D: ['1'] }, { type: 5 }]) {
    assert.throws(() => migrateOverride(asEdit(edit({ packId: 'kt18-x' }, { ...kt18, weapons: [gun(kt18, profile)] }))), isDamaged(because('datacard edit', 'weapons')), JSON.stringify(profile));
  }
});

test('saved records: every datacard of every published kill team, saved as an edit, comes back the same', () => {
  let cards = 0;
  for (const edition of EDITIONS) {
    for (const team of PACKS[edition].teams) {
      for (const operative of team.operatives) {
        // Under its pack's own id, which says its edition, and under one that does not
        for (const packId of [PACKS[edition].id, 'p']) {
          const good = { id: `${packId}/${team.id}/${operative.id}`, packId, teamId: team.id, operative, updatedAt: DAY2 };
          // As the app holds it, and as a backup file holds it
          for (const stored of [structuredClone(good), JSON.parse(JSON.stringify(good)) as typeof good]) {
            const copy = structuredClone(stored);
            const after = migrateOverride(asEdit(frozen(stored)));
            assert.deepEqual(after, copy, `${team.name}: ${operative.name}`);
            sameText(after, copy, `${team.name}: ${operative.name}`);
          }
        }
        cards++;
      }
    }
  }
  assert.ok(cards > 1500, `${cards} datacards`); // 1,566 on 23 Dec 2026
  assert.deepEqual(EDITIONS.map((e) => PACKS[e].id), ['kt18-battlescribe', 'kt21-ktdash', 'kt24-ktdash']);
});

// ---------- restore ----------

// Node has no IndexedDB. `device` is what the four tables hold, by id, and `stored` the rows the last restore wrote
const device: Record<string, Map<unknown, Rec>> = { rosters: new Map(), matches: new Map(), overrides: new Map(), schemes: new Map() };
const stored: Record<string, Rec[]> = {};
let writes = 0;
db.transaction = async (...args) => { await (args.at(-1) as () => Promise<void>)(); };
for (const name of ['rosters', 'matches', 'overrides', 'schemes'] as const) {
  db[name].bulkPut = async (rows) => {
    stored[name] = rows;
    for (const row of rows) device[name].set(row.id, row);
    writes++;
  };
}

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
  for (const name of ['rosters', 'matches', 'overrides', 'schemes']) sameText(stored[name], copy[name], name);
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
  // Of an edition this version does not know, and with a list of weapons that cannot be read
  for (const damage of [{ edition: 'kt99' }, { operatives: [op(SAMPLE_KT24, { weaponIds: 'x' })] }]) {
    const b = { ...made(SAMPLE_KT24, 2), name: 'Night Shift', ...damage };
    assert.equal(await restore(backup({ rosters: [a, b, c] })), `${NOTHING.replace('0 rosters', '2 rosters')}. Left out, because damaged: roster "Night Shift"`);
    assert.deepEqual(stored.rosters, [a, c]);
    assert.equal(writes, 4);
  }
});

test('restore: a record whose shape can be mended is stored mended, and each that is damaged is named by its kind', async () => {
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

test('restore: a game that lost its CP or a model its wounds is left out and named, and no number is stored for it', async () => {
  const g = game(SAMPLE_KT24);
  const lostCp = { ...g, id: 'match_2', title: 'Lost CP', sides: side(g, 1, { cp: undefined }) };
  const lostWounds = { ...g, id: 'match_3', title: 'Lost wounds', operatives: ops(g, { wounds: undefined, maxWounds: undefined }) };
  const asText = { ...g, id: 'match_4', title: 'CP as text', turn: '1', sides: side(g, 0, { cp: '3' }) };
  const torn = edit({ id: 'x' }, { ...card, name: 'Torn', weapons: [null, { ...card.weapons[0], profiles: [{}] }] });
  const message = await restore(backup({ matches: [g, lostCp, lostWounds, asText], overrides: [torn] }));
  assert.equal(message, `${NOTHING.replace('0 games', '1 games')}. Left out, because damaged: game "Lost CP", game "Lost wounds", game "CP as text" and 1 more`);
  assert.deepEqual([stored.matches, stored.overrides], [[g], []]);
});

test('restore: a damaged copy in a file never takes the place of the whole record on the device', async () => {
  const mine = { roster: made(SAMPLE_KT24, 1), game: game(SAMPLE_KT24), card: edit() };
  assert.equal(await restore(backup({ rosters: [mine.roster], matches: [mine.game], overrides: [mine.card] })), NOTHING.replace('0 rosters, 0 games, 0 datacard', '1 rosters, 1 games, 1 datacard'));
  const held = () => JSON.stringify([device.rosters.get(mine.roster.id), device.matches.get(mine.game.id), device.overrides.get(mine.card.id)]);
  const before = held();
  assert.equal(before, JSON.stringify([mine.roster, mine.game, mine.card]));
  // The same three ids in a file, each damaged
  const message = await restore(backup({
    rosters: [{ ...mine.roster, name: 'From the file', operatives: [op(SAMPLE_KT24, { equipmentIds: 'x' })] }],
    matches: [{ ...mine.game, title: 'From the file', sides: side(mine.game, 0, { cp: null }) }],
    overrides: [edit({}, { ...card, name: 'From the file', stats: { ...card.stats, wounds: {} } })],
  }));
  assert.equal(message, `${NOTHING}. Left out, because damaged: roster "From the file", game "From the file", datacard edit "From the file"`);
  assert.equal(held(), before, 'the three on the device are as they were');
  assert.deepEqual([stored.rosters, stored.matches, stored.overrides], [[], [], []]);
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

// ---------- what is already stored on the device ----------

const settle = () => new Promise((r) => setTimeout(r));

test('a stored game that is damaged is never shown with made-up numbers and never written again', async () => {
  let puts = 0;
  db.matches.put = async () => { puts++; };
  /** Opens the game that is stored under this id, as the Dashboard does. */
  const open = async (held: unknown, id = 'match_1') => {
    db.matches.get = async () => held;
    useMatch.getState().close();
    await useMatch.getState().load(id);
    return useMatch.getState();
  };
  const good = game(SAMPLE_KT24);
  assert.deepEqual((await open(structuredClone(good))).match, good);

  const cases: [held: Rec, reason: string][] = [
    [{ ...good, sides: side(good, 1, { cp: undefined }) }, because('game', 'side 2, cp')],
    [{ ...good, operatives: ops(good, { wounds: undefined }) }, because('game', 'operative 1, wounds')],
    [{ ...good, turn: '1' }, because('game', 'turn')],
    [{ ...good, sides: [] }, 'This game does not have two sides.'],
    [{ ...good, schemaVersion: 2 }, 'Match was saved by a newer version of the app (v2).'],
  ];
  for (const [held, reason] of cases) {
    const copy = structuredClone(held);
    const s = await open(frozen(held));
    // The Dashboard draws a game whose id is the one asked for, and shows "Loading" for ever when there is none and `missing` is not set
    assert.equal(s.match?.id, 'match_1', reason);
    assert.equal(s.missing, null, reason);
    // Nothing of it can be drawn: whatever the tracker reads first throws the reason, and the page shows "This Page Can't Be Shown"
    for (const field of ['sides', 'operatives', 'turn', 'phase', 'initiative', 'finished', 'title', 'log', 'meta', 'schemaVersion', 'createdAt', 'updatedAt']) {
      assert.throws(() => (s.match as unknown as Rec)[field], { message: reason }, `${reason}: ${field}`);
    }
    assert.equal(JSON.stringify(s.match), '{"id":"match_1"}', 'no number and no state in it');
    // The menu (Nav in App.tsx) stands outside the page's error boundary and reads this one field on every other page: throwing there would blank the whole app
    assert.equal(s.match?.edition, undefined, reason);
    // No tap can change it, so nothing is ever written over the stored record
    s.apply((m) => ({ ...m, title: 'Changed' }));
    s.apply(() => asGame(good));
    s.undo();
    s.redo();
    s.retry();
    await settle();
    assert.equal(useMatch.getState().match, s.match, reason);
    assert.equal(puts, 0, reason);
    assert.deepEqual(held, copy, reason);
  }
  // A game that is not stored is still "missing", and the Dashboard then offers a new one
  assert.deepEqual([(await open(undefined, 'match_7')).match, useMatch.getState().missing], [null, 'match_7']);
  // A game whose shape was mended is shown mended. Opening it writes nothing
  const untidy = { ...good, title: 5, operatives: [null, ...opsOf(good), { ...opsOf(good)[0] }] };
  const shown = (await open(untidy)).match!;
  assert.deepEqual([shown.title, shown.operatives.map((o) => o.uid)], ['5', ['0-u1', '0-u2', '1-u1', '1-u2', '0-u1-2']]);
  assert.deepEqual(atTable('game', shown as unknown as Rec), atTable('game', untidy));
  assert.equal(puts, 0);
  // A tap on a good game is stored, as always
  const s = await open(structuredClone(good));
  s.apply((m) => updateSide(m, 0, (x) => ({ ...x, cp: x.cp + 1 })));
  await settle();
  assert.equal(puts, 1);
  useMatch.getState().close();
});

test('a stored datacard edit that is damaged is not applied: the kill team shows its own card, and says so once', () => {
  const team = SAMPLE_KT24;
  const [first, second] = team.operatives;
  const whole = { id: `p/${team.id}/${second.id}`, packId: 'p', teamId: team.id, operative: { ...second, name: 'Corrected' }, updatedAt: DAY2 };
  const { wounds: _, ...noWounds } = first.stats;
  const damagedCards: [what: string, operative: unknown][] = [
    ['only an id', { id: first.id }], ['a weapon that is null', { ...first, weapons: [null] }], ['an ability without a name', { ...first, abilities: [{ text: 'x' }] }],
    ['a profile of another edition', { ...first, weapons: [{ ...first.weapons[0], profiles: [{ range: 12, type: 'Assault 2', S: '4', AP: 0, D: '1' }] }] }],
    ['a profile with an object in it', { ...first, weapons: [gun(first, { dmg: {} })] }],
    // Whole in itself, but without a number the pack's card has: a game would start this operative with wounds that nobody saved
    ['no wounds among its stats', { ...first, stats: noWounds }], ['wounds saved as text', { ...first, stats: { ...first.stats, wounds: '8' } }],
  ];
  toasts.length = 0;
  useApp.getState().notify(null);
  damagedCards.forEach(([what, operative], n) => {
    const packId = `pack-${n}`; // each its own, so that each is told once
    const bad = frozen({ id: 'x', packId, teamId: team.id, operative, updatedAt: DAY2 });
    for (let again = 0; again < 3; again++) {
      useApp.getState().notify(null);
      const told = toasts.length;
      const shown = applyOverrides(team, packId, [bad, 'not an edit', null, { ...whole, packId }]);
      assert.equal(shown.operatives[0], first, `${what}: the pack's own card, untouched`);
      assert.deepEqual([shown.operatives[1].name, (shown.operatives[1] as { baseName?: string }).baseName], ['Corrected', second.name], what);
      assert.equal(toasts.length - told, again ? 0 : 1, `${what}: told when the page reads it first, and not again`);
    }
  });
  assert.equal(toasts.length, damagedCards.length);
  assert.equal(toasts[0], `Your edit of the ${first.name} datacard is damaged and is not shown: this is the kill team's own card. To remove the edit: Edit datacard, then Revert.`);
  assert.equal(new Set(toasts).size, 1);
  // An edit from before the pack's card had a stat that a card may lack is whole: KT18's `inv` came to four cards on 21 Dec 2026
  const old18 = SAMPLE_KT18.operatives[0];
  const now18 = { ...SAMPLE_KT18, operatives: [{ ...old18, stats: { ...old18.stats, inv: 4 } }, ...SAMPLE_KT18.operatives.slice(1)] } as AnyKillTeam;
  assert.equal(applyOverrides(now18, 'p', [{ id: 'x', packId: 'p', teamId: now18.id, operative: { ...old18, name: 'Corrected' }, updatedAt: DAY2 }]).operatives[0].name, 'Corrected');
  // Two stored edits of one card: the one under the id the editor writes is shown, wherever a stray one from a hand-made file stands
  const own = { id: `p/${team.id}/${first.id}`, packId: 'p', teamId: team.id, operative: { ...first, name: 'Mine' }, updatedAt: DAY2 };
  const stray = { id: 'a', packId: 'p', teamId: team.id, operative: { id: first.id }, updatedAt: DAY2 };
  for (const held of [[stray, own], [own, stray]]) assert.equal(applyOverrides(team, 'p', held).operatives[0].name, 'Mine');
  assert.equal(toasts.length, damagedCards.length, 'neither is told as damaged');

  // Every good edit is applied: every datacard of every published kill team, renamed, under its pack's id
  toasts.length = 0;
  let cards = 0;
  for (const edition of EDITIONS) {
    for (const t of PACKS[edition].teams) {
      const edits = (t.operatives as AnyOperative[]).map((o) => frozen({ id: 'x', packId: PACKS[edition].id, teamId: t.id, operative: { ...structuredClone(o), name: 'Corrected' }, updatedAt: DAY2 }));
      const shown = applyOverrides(t, PACKS[edition].id, edits);
      assert.ok(shown.operatives.every((o) => o.name === 'Corrected'), t.name);
      cards += shown.operatives.length;
    }
  }
  assert.ok(cards > 1500, `${cards} datacards`);
  assert.deepEqual(toasts, []);
});

// ---------- no made-up value, by trial ----------

/** The same numbers every run. */
function dice(seed: number): (n: number) => number {
  let a = seed;
  return (n) => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}
const JUNK: unknown[] = [undefined, null, 0, 1, -1, 2.5, '3', '', 'x', true, false, [], ['a', 5], [null], {}, { a: 1 }];

/** Every place in a record: the object or list that holds it, and its key. */
function places(x: unknown, out: [holder: Rec | unknown[], key: string | number][] = []): typeof out {
  if (Array.isArray(x)) x.forEach((v, i) => { out.push([x, i]); places(v, out); });
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { out.push([x as Rec, k]); places(v, out); }
  return out;
}

/** A copy with one to three places damaged: a value of another kind, a field or an entry gone, an entry twice, or nothing where one was. */
function spoil<T>(good: T, roll: (n: number) => number): T {
  const x = structuredClone(good);
  for (let n = 1 + roll(3); n > 0; n--) {
    const all = places(x);
    const [holder, key] = all[roll(all.length)];
    const how = roll(4);
    if (Array.isArray(holder)) {
      if (how === 0) holder.splice(key as number, 1);
      else if (how === 1) holder.splice(key as number, 0, structuredClone(holder[key as number]));
      else holder[key as number] = structuredClone(JUNK[roll(JUNK.length)]);
    } else if (how === 0) delete holder[key];
    else holder[key] = structuredClone(JUNK[roll(JUNK.length)]);
  }
  return x;
}

/** A roster with everything an operative can hold, a game with every state, and every card of the team as an edit. */
function goodRecords(edition: Edition): [Kind, Rec][] {
  const team = SAMPLE[edition];
  const worked = roster(team, { notes: 'For Friday', equipmentIds: ['e1'], settings: { pointsLimit: 125 }, operatives: [op(team, { name: 'Vael', specialism: 'Leader', level: 2, weaponIds: ['w1'], equipmentIds: ['e2'], notes: 'Painted' }), op(team, { uid: 'u2' })] });
  const edits = (team.operatives as AnyOperative[]).map((o): [Kind, Rec] => ['edit', { id: `${edition}-x/${team.id}/${o.id}`, packId: `${edition}-x`, teamId: team.id, operative: { ...o, notes: 'Checked' }, updatedAt: DAY2 }]);
  return [['roster', worked], ...played(edition).map((m): [Kind, Rec] => ['game', m as unknown as Rec]), ...edits];
}
const CHECK: Record<Kind, (x: Rec) => unknown> = {
  roster: (x) => migrateRoster(asRoster(x)), game: (x) => migrateMatch(asGame(x)), edit: (x) => migrateOverride(asEdit(x)),
};

test('saved records: of 5,400 records damaged at random, each one that is kept reads the same at the table as it came in', () => {
  const roll = dice(29);
  const count = { kept: 0, refused: 0, asItWas: 0 };
  for (const edition of EDITIONS) {
    const good = goodRecords(edition);
    for (const [kind, record] of good) assert.deepEqual(CHECK[kind](structuredClone(record)), record, `${edition}: a good ${kind}`);
    for (let trial = 0; trial < 1800; trial++) {
      const [kind, record] = good[roll(good.length)];
      const spoilt = spoil(record, roll);
      // As the device holds it, and as a file holds it
      for (const held of [spoilt, JSON.parse(JSON.stringify(spoilt)) as Rec]) {
        const where = `${edition}, trial ${trial}, ${kind}: ${JSON.stringify(held)}`;
        const copy = structuredClone(held);
        let kept: Rec;
        try {
          kept = CHECK[kind](frozen(held)) as Rec;
        } catch (e) {
          assert.ok(e instanceof MigrationError, `${where}: ${String(e)}`); // refused in its own words, never a crash
          count.refused++;
          continue;
        }
        count.kept++;
        if (JSON.stringify(kept) === JSON.stringify(copy)) count.asItWas++;
        assert.deepEqual(atTable(kind, kept), atTable(kind, copy), where);
        assert.deepEqual(CHECK[kind](structuredClone(kept)), kept, where); // and a second check changes nothing more
        sound(atTable(kind, kept), where);
        if (kind !== 'game') continue;
        // And the rules count with a game that is kept: no throw, and no CP, VP or wounds that are not a number
        const rs = ruleset(edition);
        let m = asGame(kept);
        for (const o of m.operatives) m = rs.applyDamage(m, o.uid, 1);
        for (let i = 0; i < 40; i++) m = rs.nextPhase(m);
        sound([m.turn, m.sides.map((s) => s.cp), rs.totalVp(m, 0), rs.totalVp(m, 1), m.operatives.map((o) => [o.wounds, o.maxWounds])], where);
      }
    }
  }
  assert.equal(count.kept + count.refused, 2 * 5400);
  assert.ok(count.kept > 1000 && count.refused > 1000 && count.kept > count.asItWas, JSON.stringify(count));
});
