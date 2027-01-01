// Rosters, games and datacard edits are checked field by field when a file brings them in, a game is opened or a kill team is drawn.
// A record is kept only when everything a player reads from it is in it, each of its kind. Nothing is filled in and nothing is dropped
// from a list to make a record showable: one that is damaged is left out of a restore and named, and one that is already stored
// stays as it is and is not drawn. Mended is only what no player reads: a uid, an id, a date that no screen prints.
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
import { kt18ResolveInjury, kt18Rounds } from '../src/rulesets/kt18/index.ts';
import { kt24CpWaiting, kt24SetInitiative } from '../src/rulesets/kt24/game.ts';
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
const isObject = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
/** As a backup file or a roster file holds it: JSON has no `undefined`, no NaN and no Infinity. */
const fromFile = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// ---------- what a player reads ----------

type Kind = 'roster' | 'game' | 'edit';
const without = (x: unknown, keys: string[]): unknown => (isObject(x) ? Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))) : x);
/** Every entry of a list, also one that is null or not an object at all: an entry that a check dropped is missing here. */
const entries = (list: unknown): unknown => (Array.isArray(list) ? Array.from(list, (o) => without(o, ['uid'])) : list);

/**
 * Everything a record holds, but for what the check may mend because no player reads it: the version, the uids, the id of a roster and
 * of a datacard edit, and the dates that no screen prints. A check that keeps a record must give the same here as the record that came
 * in. Two parts of a roster are read as empty when they are not there, each only in the editions where they are always empty: the
 * roster's own equipment (chosen in KT24 alone) and its settings (the points limit is KT18's alone).
 */
function atTable(kind: Kind, x: Rec): unknown {
  if (kind === 'game') return { ...(without(x, ['schemaVersion', 'createdAt']) as Rec), operatives: entries(x.operatives) };
  if (kind === 'edit') return without(x, ['id', 'updatedAt']);
  return {
    ...(without(x, ['id', 'schemaVersion', 'createdAt', 'updatedAt']) as Rec), operatives: entries(x.operatives),
    equipmentIds: x.edition === 'kt24' ? x.equipmentIds : x.equipmentIds ?? [], settings: x.edition === 'kt18' ? x.settings : x.settings ?? {},
  };
}

// ---------- the damaged records ----------

const op = (team: AnyKillTeam, more: Rec = {}): Rec => ({ uid: 'u1', typeId: team.operatives[0].id, weaponIds: [], equipmentIds: [], ...more });
const roster = (team: AnyKillTeam, more: Rec = {}): Rec => ({
  id: 'roster_1', edition: team.edition, schemaVersion: 1, name: 'Night Shift', packId: 'p', teamId: team.id,
  operatives: [op(team)], equipmentIds: [], settings: team.edition === 'kt18' ? { pointsLimit: 100 } : {}, createdAt: DAY1, updatedAt: DAY2, ...more,
});
const otherEdition = (e: Edition): Edition => (e === 'kt18' ? 'kt24' : 'kt18');

interface BadRoster {
  name: string; damage: (team: AnyKillTeam) => Rec;
  /** What must be true once its shape is mended. */
  mended?: (r: Roster, team: AnyKillTeam) => void;
  /** Where it is damaged; a function when that depends on the edition (nothing: it is mended there). Without this and `mended`: it is of a newer version. */
  damaged?: string | ((edition: Edition) => string | undefined);
}

/** The first of each group were the foundation planner's (23 Dec 2026): main accepted all of them as they were, and two then made the screens throw. */
const DAMAGED_ROSTERS: BadRoster[] = [
  // Its shape only, which no player reads: mended
  { name: 'three operatives with one uid', damage: (t) => roster(t, { operatives: [op(t), op(t), op(t)] }),
    mended: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['u1', 'u1-2', 'u1-3']) },
  { name: 'operatives without a uid', damage: (t) => roster(t, { operatives: [op(t, { uid: undefined }), op(t, { uid: 7 }), op(t, { uid: '' }), op(t, { uid: {} })] }),
    mended: (r) => assert.deepEqual(r.operatives.map((o) => o.uid), ['op-1', '7', 'op-3', 'op-4']) },
  { name: 'no id', damage: (t) => roster(t, { id: undefined }), mended: (r) => assert.equal(r.id, '') },
  { name: 'an id that is a number', damage: (t) => roster(t, { id: 5 }), mended: (r) => assert.equal(r.id, '5') },
  { name: 'dates that are not text', damage: (t) => roster(t, { createdAt: null, updatedAt: 5 }),
    mended: (r) => assert.deepEqual([r.createdAt, r.updatedAt], ['', '5']) },
  // The roster's own equipment is chosen in KT24 alone: there a roster without the list has lost what was chosen. Elsewhere it is always empty
  { name: 'no list of equipment', damage: (t) => roster(t, { equipmentIds: undefined }),
    mended: (r) => assert.deepEqual(r.equipmentIds, []), damaged: (e) => (e === 'kt24' ? 'equipmentIds' : undefined) },
  { name: 'a list of equipment that is null', damage: (t) => roster(t, { equipmentIds: null }),
    mended: (r) => assert.deepEqual(r.equipmentIds, []), damaged: (e) => (e === 'kt24' ? 'equipmentIds' : undefined) },
  // The points limit is KT18's alone: there every screen reads lost settings as a limit of 100 that nobody saved. Elsewhere they are always empty
  { name: 'no settings', damage: (t) => roster(t, { settings: undefined }),
    mended: (r) => assert.deepEqual(r.settings, {}), damaged: (e) => (e === 'kt18' ? 'settings' : undefined) },
  { name: 'settings that are null', damage: (t) => roster(t, { settings: null }),
    mended: (r) => assert.deepEqual(r.settings, {}), damaged: (e) => (e === 'kt18' ? 'settings' : undefined) },
  // Every build has given a KT18 roster its limit; the other editions have none. A setting these checks do not know stays
  { name: 'settings without a points limit', damage: (t) => roster(t, { settings: { later: 1 } }),
    mended: (r) => assert.deepEqual(r.settings, { later: 1 }), damaged: (e) => (e === 'kt18' ? 'settings' : undefined) },
  // Not seen here when the pack's id does not say its edition: the check has no kill team to compare with. Left as it is (see R2)
  { name: 'another edition than its kill team, in a pack whose id says nothing', damage: (t) => roster(t, { edition: otherEdition(t.edition), settings: { pointsLimit: 100 } }),
    mended: (r, t) => assert.notEqual(r.edition, t.edition) },
  // Damaged: something a player reads is missing or of another kind
  { name: 'another edition than the id of its pack says', damage: (t) => roster(t, { packId: `${otherEdition(t.edition)}-ktdash` }), damaged: 'edition' },
  { name: 'an operative that is null', damage: (t) => roster(t, { operatives: [null, op(t)] }), damaged: 'operatives' },
  { name: 'an operative that is a list', damage: (t) => roster(t, { operatives: [op(t), []] }), damaged: 'operatives' },
  { name: 'an operative without weaponIds', damage: (t) => roster(t, { operatives: [{ uid: 'u', typeId: t.operatives[0].id, equipmentIds: [] }] }), damaged: 'operative 1, weaponIds' },
  { name: 'an operative whose weaponIds are null', damage: (t) => roster(t, { operatives: [op(t), op(t, { weaponIds: null })] }), damaged: 'operative 2, weaponIds' },
  { name: 'an operative without equipmentIds', damage: (t) => roster(t, { operatives: [{ uid: 'u', typeId: t.operatives[0].id, weaponIds: [] }] }), damaged: 'operative 1, equipmentIds' },
  { name: 'an operative whose equipmentIds are null', damage: (t) => roster(t, { operatives: [op(t, { equipmentIds: null })] }), damaged: 'operative 1, equipmentIds' },
  { name: 'an operative without a typeId', damage: (t) => roster(t, { operatives: [{ uid: 'u', weaponIds: [], equipmentIds: [] }] }), damaged: 'operative 1, typeId' },
  { name: 'a typeId that is a number', damage: (t) => roster(t, { operatives: [op(t, { typeId: 5 })] }), damaged: 'operative 1, typeId' },
  { name: 'equipmentIds that are text', damage: (t) => roster(t, { equipmentIds: 'abc' }), damaged: 'equipmentIds' },
  { name: 'an equipment id that is null', damage: (t) => roster(t, { equipmentIds: ['e1', null] }), damaged: 'equipmentIds' },
  { name: 'settings that are text', damage: (t) => roster(t, { settings: 'x' }), damaged: 'settings' },
  { name: 'version "2", saved as text', damage: (t) => roster(t, { schemaVersion: '2' }) },
  { name: 'weaponIds that are text', damage: (t) => roster(t, { operatives: [op(t, { weaponIds: 'abc' })] }), damaged: 'operative 1, weaponIds' },
  { name: 'a weapon id that is not text', damage: (t) => roster(t, { operatives: [op(t), op(t, { weaponIds: ['a', 5, null] })] }), damaged: 'operative 2, weaponIds' },
  { name: 'a weapon id that is null', damage: (t) => roster(t, { operatives: [op(t, { weaponIds: [null] })] }), damaged: 'operative 1, weaponIds' },
  { name: 'a list of weapons with a gap in it', damage: (t) => roster(t, { operatives: [op(t, { weaponIds: Object.assign(Array(2), { 1: 'a' }) })] }), damaged: 'operative 1, weaponIds' },
  { name: 'equipment of an operative that is not a list', damage: (t) => roster(t, { operatives: [op(t, { equipmentIds: {} })] }), damaged: 'operative 1, equipmentIds' },
  { name: 'a points limit saved as text', damage: (t) => roster(t, { settings: { pointsLimit: '125' } }), damaged: 'settings' },
  { name: 'a points limit below 0', damage: (t) => roster(t, { settings: { pointsLimit: -125 } }), damaged: 'settings' },
  { name: 'a points limit that is not a number', damage: (t) => roster(t, { settings: { pointsLimit: NaN } }), damaged: 'settings' },
  { name: 'a level saved as text', damage: (t) => roster(t, { operatives: [op(t, { level: '2' })] }), damaged: 'operative 1, level' },
  { name: 'a level below 0', damage: (t) => roster(t, { operatives: [op(t, { level: -1 })] }), damaged: 'operative 1, level' },
  { name: 'a specialism that is a list', damage: (t) => roster(t, { operatives: [op(t, { specialism: [] })] }), damaged: 'operative 1, specialism' },
  // A name or a note that is not text is not one: 0 as a name would read as "no name" on main and as the name "0" once made text
  { name: 'the name of an operative that is a number', damage: (t) => roster(t, { operatives: [op(t, { name: 12 })] }), damaged: 'operative 1, name' },
  { name: 'the name of an operative that is null', damage: (t) => roster(t, { operatives: [op(t, { name: null })] }), damaged: 'operative 1, name' },
  { name: 'notes of an operative that are a switch', damage: (t) => roster(t, { operatives: [op(t, { notes: false })] }), damaged: 'operative 1, notes' },
  { name: 'notes that are a number', damage: (t) => roster(t, { notes: 5 }), damaged: 'notes' },
  { name: 'notes that are an object', damage: (t) => roster(t, { notes: {} }), damaged: 'notes' },
  // The places of the Kill Team 2021 move (WP-163)
  { name: 'XP saved as text', damage: (t) => roster(t, { operatives: [op(t, { xp: '3' })] }), damaged: 'operative 1, xp' },
  { name: 'XP below 0', damage: (t) => roster(t, { operatives: [op(t), op(t, { xp: -1 })] }), damaged: 'operative 2, xp' },
  { name: 'battles rested that are not a number', damage: (t) => roster(t, { operatives: [op(t, { rested: NaN })] }), damaged: 'operative 1, rested' },
  { name: 'sitting out as the 1 of the old pages', damage: (t) => roster(t, { operatives: [op(t, { sitsOut: 1 })] }), damaged: 'operative 1, sitsOut' },
  { name: 'a keyword that is null', damage: (t) => roster(t, { keyword: null }), damaged: 'keyword' },
  { name: 'a campaign that is null', damage: (t) => roster(t, { campaign: null }), damaged: 'campaign' },
  { name: 'a campaign that is a list', damage: (t) => roster(t, { campaign: [] }), damaged: 'campaign' },
  { name: 'requisition saved as text', damage: (t) => roster(t, { campaign: { requisition: '4' } }), damaged: 'campaign, requisition' },
  { name: 'requisition without end', damage: (t) => roster(t, { campaign: { requisition: Infinity } }), damaged: 'campaign, requisition' },
  { name: 'Strategic Assets that are a list', damage: (t) => roster(t, { campaign: { assets: ['a'] } }), damaged: 'campaign, assets' },
  { name: 'Equipment Notes that are a number', damage: (t) => roster(t, { campaign: { equipmentNotes: 2 } }), damaged: 'campaign, equipmentNotes' },
  { name: 'Spec Ops Notes that are null', damage: (t) => roster(t, { campaign: { notes: null } }), damaged: 'campaign, notes' },
  { name: 'a settled game that is a number', damage: (t) => roster(t, { campaign: { settledGames: ['match_1', 2] } }), damaged: 'campaign, settledGames' },
];
const whereOf = (b: BadRoster, edition: Edition) => (typeof b.damaged === 'function' ? b.damaged(edition) : b.damaged);
/** Whether this one is kept, with its shape mended, in this edition. */
const isMended = (b: BadRoster, edition: Edition) => !!b.mended && !whereOf(b, edition);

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
/** The game's operatives, with the one at place `i` changed. */
const ops = (g: Rec, more: Rec, i = 0): Rec[] => opsOf(g).map((o, n) => (n === i ? { ...o, ...more } : o));

interface BadGame { name: string; damage: (team: AnyKillTeam) => Rec; mended?: (m: MatchState) => void; /** Without it and `mended`: refused, for not having two sides. */ damaged?: string }

/** Games whose shape is mended, games without two sides, and games with an entry in a list that is not what the list holds. */
const DAMAGED_GAMES: BadGame[] = [
  { name: 'no sides', damage: (t) => game(t, { sides: [] }) },
  { name: 'three sides', damage: (t) => { const g = game(t); return { ...g, sides: [...sidesOf(g), { name: 'c' }] }; } },
  { name: 'a side that is null', damage: (t) => { const g = game(t); return { ...g, sides: [sidesOf(g)[0], null] }; } },
  { name: 'two sides of which one is a gap in the list', damage: (t) => { const g = game(t); return { ...g, sides: Object.assign(Array(2), { 0: sidesOf(g)[0] }) }; } },
  { name: 'two operatives with one uid, and one without',
    damage: (t) => { const g = game(t); return { ...g, operatives: opsOf(g).map((o, i) => (i === 1 ? { ...o, uid: opsOf(g)[0].uid } : i === 3 ? { ...o, uid: undefined } : o)) }; },
    mended: (m) => assert.deepEqual(m.operatives.map((o) => o.uid), ['0-u1', '0-u1-2', '1-u1', 'op-4']) },
  { name: 'a uid that is a number', damage: (t) => { const g = game(t); return { ...g, operatives: ops(g, { uid: 7 }) }; },
    mended: (m) => assert.equal(m.operatives[0].uid, '7') },
  { name: 'a date of its making that is not text', damage: (t) => game(t, { createdAt: null }), mended: (m) => assert.equal(m.createdAt, '') },
  // An entry that is not what its list holds is never dropped: the game without it would be another game
  { name: 'an operative that is null', damage: (t) => { const g = game(t); return { ...g, operatives: [null, ...opsOf(g)] }; }, damaged: 'operatives' },
  { name: 'the last operative null', damage: (t) => { const g = game(t); return { ...g, operatives: [...opsOf(g).slice(0, -1), null] }; }, damaged: 'operatives' },
  { name: 'an operative that is a list', damage: (t) => { const g = game(t); return { ...g, operatives: [[], ...opsOf(g)] }; }, damaged: 'operatives' },
  { name: 'a gap among the operatives', damage: (t) => { const g = game(t); return { ...g, operatives: Object.assign(Array(5), opsOf(g)) }; }, damaged: 'operatives' },
  // And one that is gone without a trace, or there twice, is told by the number of operatives its side started with
  { name: 'an operative gone from the list', damage: (t) => { const g = game(t); return { ...g, operatives: opsOf(g).slice(1) }; }, damaged: 'side 1, operatives' },
  { name: 'the last operative gone from the list', damage: (t) => { const g = game(t); return { ...g, operatives: opsOf(g).slice(0, -1) }; }, damaged: 'side 2, operatives' },
  { name: 'an operative twice', damage: (t) => { const g = game(t); return { ...g, operatives: [...opsOf(g), { ...opsOf(g)[3], uid: 'again' }] }; }, damaged: 'side 2, operatives' },
  { name: 'an operative moved to the other side', damage: (t) => { const g = game(t); return { ...g, operatives: ops(g, { side: 1 }) }; }, damaged: 'side 1, operatives' },
  { name: 'a starting number of operatives that is not theirs', damage: (t) => { const g = game(t); return { ...g, sides: side(g, 0, { startingOperatives: 3 }) }; }, damaged: 'side 1, operatives' },
  // KT24 leaves an operative that its kill op ignores out of that number
  { name: 'an operative that the kill op ignores', damage: (t) => { const g = game(t); return { ...g, operatives: ops(g, { killOpIgnored: true }), sides: side(g, 0, { startingOperatives: 1 }) }; }, mended: (m) => assert.equal(m.operatives[0].killOpIgnored, true) },
  { name: 'a log line that is null', damage: (t) => game(t, { log: [null, { at: 'x', turn: 1, msg: 'kept' }] }), damaged: 'log' },
  { name: 'a log line without its text', damage: (t) => game(t, { log: [{ at: 'x', turn: 1, msg: 'kept' }, { at: 'x', turn: 1 }] }), damaged: 'log' },
  { name: 'a log line whose turn is text', damage: (t) => game(t, { log: [{ at: 'x', turn: '1', msg: 'x' }] }), damaged: 'log' },
  { name: 'a log line whose text is a number', damage: (t) => game(t, { log: [{ at: 'x', turn: 1, msg: 7 }] }), damaged: 'log' },
];

/**
 * Everything a player reads from a game, lost or of the wrong kind. The check must refuse each: it cannot know what stood there.
 * `undefined` is "the field is not there". A field marked "may" can be missing in a good game, and is then not in its list.
 * A number is never NaN or without end here, and never below 0 but for `killAdjust` and for an operative's `maxWounds` and `wounds`:
 * the datacard editor lets Wounds be typed below 0, and a game takes its wounds from the card.
 */
const LOST: [where: 'game' | 'side' | 'operative', key: string, values: unknown[]][] = [
  ['game', 'title', [undefined, null, 5, {}]], ['game', 'updatedAt', [undefined, null, 5, 1766480400000]],
  ['game', 'turn', [undefined, null, '1', NaN, Infinity, -1]], ['game', 'phase', [undefined, null, 5]], ['game', 'initiative', [undefined, 2, '0', -1, true]],
  ['game', 'finished', [undefined, 'yes', 0, null]], ['game', 'meta', [null, 'x', [], { rounds: null }, { later: [] }, { later: {} }, { later: null }]], // may
  ['side', 'name', [undefined, null, 5, 0, {}]],
  ['side', 'rosterId', [null, 5, {}]], ['side', 'packId', [null, 5, []]], ['side', 'teamId', [null, 5, true]], ['side', 'teamName', [null, 7, {}]], // may, all four
  ['side', 'cp', [undefined, null, '3', NaN, Infinity, -1]],
  ['side', 'vp', [undefined, 'x', [], { crit: '2' }, { tac: null }, { later: {} }, { crit: -1 }, { crit: NaN }, { killAdjust: '1' }]],
  ['side', 'ployUsage', [undefined, 'x', { 'S-1': '1' }, { 'S-1': -1 }, { 'S-1': true }]], ['side', 'startingOperatives', [undefined, null, '6', -1, NaN]],
  ['side', 'equipmentIds', [null, 'x', ['a', 5], ['a', null], {}]], ['side', 'broken', [null, 1, 'yes']], ['side', 'primaryOp', [null, 'all', 5]], // may, all three
  ['side', 'tacOps', [null, {}, ['T1'], [null], [{ id: 'T1' }], [{ revealed: true }], [{ id: 'T1', revealed: 1 }]]], ['side', 'points', [null, '3', -1, NaN]], ['side', 'ployCount', [null, [], { 'S-1': '1' }, { 'S-1': -1 }]], // may, all three
  ['operative', 'side', [undefined, 2, '1', -1, null]], ['operative', 'typeId', [undefined, null, 5]], ['operative', 'name', [undefined, null, 5, 0, {}]],
  ['operative', 'maxWounds', [undefined, null, '9', NaN, Infinity]], ['operative', 'wounds', [undefined, null, '4', NaN, Infinity]],
  ['operative', 'incapacitated', [undefined, null, 'no']], ['operative', 'activated', [undefined, 1, 'yes']],
  // may, all eleven
  ['operative', 'order', [null, 'run', 1]], ['operative', 'counteracted', [null, 1]], ['operative', 'killOpIgnored', ['x', null]], ['operative', 'shaken', [0, null]],
  ['operative', 'readied', ['yes', null]], ['operative', 'fleshWounds', [null, '2', -1, NaN]], ['operative', 'specialism', [null, 5]], ['operative', 'notes', [null, 5, {}]],
  ['operative', 'weaponIds', [null, 'x', [5], ['a', null]]], ['operative', 'equipmentIds', [{}, ['a', null]]], ['operative', 'injury', [null, true, 1, 'yes']],
];
/** The bookkeeping a game of each edition has had since it had any (startMatch of each ruleset): a game without it has lost it. KT18 games from before have none at all. */
const OWN_META: Record<Edition, string[]> = { kt18: ['rounds', 'autoCp'], kt21: [], kt24: ['cpTurn'] };
/** The states of an operative that every build has written from the first, each in its edition: a game without one has lost it. */
const OWN_STATES: Record<Edition, string[]> = { kt18: ['fleshWounds', 'shaken', 'readied'], kt21: ['order'], kt24: ['order', 'counteracted'] };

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

test('saved records: damaged rosters: mended only in what no player reads, or refused', () => {
  assert.equal(DAMAGED_ROSTERS.length, 53);
  let mended = 0;
  for (const bad of DAMAGED_ROSTERS) {
    for (const edition of EDITIONS) {
      const team = SAMPLE[edition];
      const before = frozen(bad.damage(team));
      const where = `${edition}: ${bad.name}`;
      if (!isMended(bad, edition)) {
        const reason = whereOf(bad, edition);
        assert.throws(() => migrateRoster(asRoster(before)), reason ? isDamaged(because('roster', reason)) : NewerVersionError, where);
        continue;
      }
      const r = migrateRoster(asRoster(before));
      bad.mended!(r, team);
      assert.equal(r.name, 'Night Shift', where);
      assert.deepEqual(atTable('roster', r as unknown as Rec), atTable('roster', before), where); // nothing a player reads was changed
      mended++;
    }
  }
  assert.equal(mended, 3 * 6 + 2 * 5, 'six are mended in every edition, five in the two editions where the part is always empty');
});

test('saved records: damaged games: mended only in what no player reads, or refused', () => {
  assert.equal(DAMAGED_GAMES.length, 21);
  for (const { name, damage, mended, damaged } of DAMAGED_GAMES) {
    for (const edition of EDITIONS) {
      const before = frozen(damage(SAMPLE[edition]));
      if (!mended) {
        const reason = damaged ? because('game', damaged) : 'This game does not have two sides.';
        assert.throws(() => migrateMatch(asGame(before)), isDamaged(reason), `${edition}: ${name}`);
        if (!/gap/.test(name)) assert.throws(() => migrateMatch(fromFile(before) as unknown as MatchState), isDamaged(reason), `${edition}, from a file: ${name}`);
        continue;
      }
      const m = migrateMatch(asGame(before));
      mended(m);
      assert.deepEqual(atTable('game', m as unknown as Rec), atTable('game', before), `${edition}: ${name}`);
    }
  }
});

test('saved records: a game that lost anything a player reads is refused, whichever it lost: nothing is made up', () => {
  let refused = 0;
  for (const edition of EDITIONS) {
    const g = game(SAMPLE[edition]);
    assert.doesNotThrow(() => migrateMatch(asGame(g)));
    for (const [where, key, values] of LOST) {
      for (const value of values) {
        // The second side and the last operative, so that the message has to say which
        const lost = where === 'game' ? { ...g, [key]: value }
          : where === 'side' ? { ...g, sides: side(g, 1, { [key]: value }) }
            : { ...g, operatives: ops(g, { [key]: value }, 3) };
        const at = where === 'game' ? key : where === 'side' ? `side 2, ${key}` : `operative 4, ${key}`;
        assert.throws(() => migrateMatch(asGame(frozen(lost))), isDamaged(because('game', at)), `${edition}: ${at} = ${String(JSON.stringify(value))}`);
        // As a file holds it: the field is not there, or it is null where a number was
        assert.throws(() => migrateMatch(fromFile(lost) as unknown as MatchState), isDamaged(because('game', at)), `${edition}, from a file: ${at}`);
        refused++;
      }
    }
    // What an edition has always had on every operative, and KT24 in its bookkeeping, is not there: lost
    for (const key of OWN_STATES[edition]) {
      const { [key]: _, ...rest } = opsOf(g)[3];
      assert.throws(() => migrateMatch(asGame({ ...g, operatives: [...opsOf(g).slice(0, 3), rest] })), isDamaged(because('game', `operative 4, ${key}`)), `${edition}: no ${key}`);
      refused++;
    }
    // A side whose kill team is in a pack of another edition, by the id of the pack: the game and its kill team do not fit
    const elsewhere = { ...g, sides: side(g, 1, { packId: `${otherEdition(edition)}-ktdash` }) };
    assert.throws(() => migrateMatch(asGame(elsewhere)), isDamaged(because('game', 'side 2, packId')), `${edition}: a kill team of another edition`);
    assert.doesNotThrow(() => migrateMatch(asGame({ ...g, sides: side(g, 1, { packId: `${edition}-ktdash` }) })), `${edition}: a kill team of its own edition`);
    refused++;
    const { meta, ...noMeta } = g;
    if (edition === 'kt24') {
      const { cpTurn: _, ...noTurn } = meta as Rec;
      for (const lost of [noMeta, { ...g, meta: noTurn }, { ...g, meta: {} }]) assert.throws(() => migrateMatch(asGame(lost)), isDamaged(because('game', 'meta')), 'kt24: no note of the turning point CP was handed out in');
      refused += 3;
    } else assert.deepEqual(migrateMatch(asGame(noMeta)), noMeta, `${edition}: a game from before there was any bookkeeping`);
    // KT18 has kept its two together since it kept either: bookkeeping with one of them alone has lost the other
    if (edition === 'kt18') {
      for (const lost of [{}, { autoCp: true }, { rounds: 4 }, { later: 1 }]) assert.throws(() => migrateMatch(asGame({ ...g, meta: lost })), isDamaged(because('game', 'meta')), `kt18: bookkeeping ${JSON.stringify(lost)}`);
      refused += 4;
    }
  }
  assert.equal(refused, 3 * LOST.reduce((n, [, , values]) => n + values.length, 0) + 3 + 1 + 2 + 3 + 3 + 4);
  assert.ok(refused > 400, `${refused} refused`);
  // A correction to the counted kill grade may be below 0 (and an operative's wounds, which have a test of their own below)
  const g = game(SAMPLE_KT24);
  const corrected = { ...g, sides: side(g, 0, { vp: { crit: 2, killAdjust: -2 } }) };
  assert.deepEqual(migrateMatch(asGame(corrected)), corrected);
});

test('saved records: no mended record makes a rule throw or count with something that is not a number', () => {
  let checked = 0;
  for (const edition of EDITIONS) {
    const team = SAMPLE[edition];
    for (const bad of DAMAGED_ROSTERS) {
      if (!isMended(bad, edition)) continue;
      const where = `${edition}: ${bad.name}`;
      const r = migrateRoster(asRoster(bad.damage(team)));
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
        for (const o of m.operatives) assert.ok(Array.isArray(rs.operativeState(o, undefined).badges), where);
      }
      checked++;
    }
  }
  assert.equal(checked, 3 * 6 + 2 * 5 + 3 * 4);
});

test('saved records: checking twice is the same as once, and the record that came in is not touched', () => {
  for (const edition of EDITIONS) {
    for (const bad of DAMAGED_ROSTERS) {
      if (!isMended(bad, edition)) continue;
      const before = bad.damage(SAMPLE[edition]);
      const copy = structuredClone(before);
      const once = migrateRoster(asRoster(before));
      assert.deepEqual(before, copy, bad.name);
      assert.deepEqual(migrateRoster(asRoster(copy)), once, bad.name); // the same again: no clock, no random id
      assert.deepEqual(migrateRoster(once), once, bad.name);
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
  // 25, 52 and 56 kill teams on 24 Dec 2026. More are welcome; fewer means a pack was not read
  for (const [edition, atLeast] of [['kt18', 25], ['kt21', 52], ['kt24', 56]] as const) assert.ok(PACKS[edition].teams.length >= atLeast, edition);
  let operatives = 0;
  for (const edition of EDITIONS) {
    PACKS[edition].teams.forEach((team, n) => {
      // Under an id that says nothing and under its pack's own, which says its edition
      for (const packId of ['p', PACKS[edition].id]) {
        const r = { ...made(team, n), packId };
        assert.ok(r.operatives.length, team.name);
        operatives += r.operatives.length;
        // As the app holds it, and as a backup file or a roster file holds it
        for (const stored of [structuredClone(r), fromFile(r)]) {
          const copy = structuredClone(stored);
          const after = migrateRoster(frozen(stored));
          assert.deepEqual(after, copy, team.name);
          sameText(after, copy, team.name);
        }
      }
    });
  }
  assert.ok(operatives > 2000, `${operatives} operatives`);
  // A cloned operative has `name: undefined`, and a roster may have notes: both stay as they are
  const worked = [{ ...op(SAMPLE_KT24), name: undefined, notes: 'Painted', specialism: undefined, level: 2 }] as unknown as RosterOperative[];
  const cloned = { ...made(SAMPLE_KT24, 0), notes: 'For Friday', operatives: worked };
  assert.deepEqual(migrateRoster(cloned), structuredClone(cloned));
});

/**
 * One game at four moments: set up, in turn 1 with damage done, with every state the tracker can leave on a side and an operative, and
 * ended. Of the pack's first kill team, or of the kill team given.
 */
function played(edition: Edition, team: AnyKillTeam = PACKS[edition].teams[0], packId = 'p'): MatchState[] {
  const rs = ruleset(edition);
  const r = made(team, 0);
  let m = newMatch(edition, 'Friday', rs.phases);
  m = { ...m, sides: [{ ...m.sides[0], rosterId: r.id, packId, teamId: team.id, equipmentIds: ['e1'] }, m.sides[1]] };
  m = rs.startMatch({ ...m, operatives: [...rs.matchOperatives(r, team, 0), ...rs.matchOperatives(r, team, 1)] }, [team, team]);
  const seen = [m];
  const [a, b, c] = m.operatives;
  m = rs.nextPhase(m);
  if (edition === 'kt24') m = kt24SetInitiative(m, 1);
  m = rs.applyDamage(m, a.uid, 1);
  m = rs.applyDamage(m, b.uid, 99); // KT18: at 0 wounds and still in action, until its injury roll
  seen.push(m);
  if (edition === 'kt18') m = kt18ResolveInjury(kt18ResolveInjury(rs.applyDamage(m, c.uid, 99), b.uid, 'flesh'), c.uid, 'ooa');
  m = updateSide(m, 0, (s) => ({ ...s, vp: { ...s.vp, [rs.vpCategories[0].key]: 2, ...(edition === 'kt24' && { killAdjust: -1 }) }, ployUsage: { 'ploy-1': 1 }, broken: true, primaryOp: 'kill' }));
  const busy = { activated: true, order: 'engage' as const, counteracted: true, shaken: true, readied: true, fleshWounds: 1, killOpIgnored: true, specialism: 'Veteran', notes: 'On the vantage point' };
  m = { ...m, operatives: m.operatives.map((o, i) => (i === 3 ? { ...o, ...busy } : o)) };
  // An operative that the kill op ignores is not among those its side started with (KT24's startMatch)
  m = updateSide(m, m.operatives[3].side, (s) => ({ ...s, startingOperatives: s.startingOperatives - 1 }));
  // The places of the Kill Team 2021 move (WP-163)
  if (edition === 'kt21') {
    m = updateSide(m, 0, (s) => ({ ...s, tacOps: [{ id: 'T1', revealed: true }, { id: 'T2', revealed: false }], points: 10, ployCount: { 'ploy-1': 2 } }));
    m = { ...m, operatives: m.operatives.map((o, i) => (i < 2 ? { ...o, injury: i ? 'off' as const : 'on' as const } : o)) };
  }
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
    // With the kill team in a pack whose id says nothing, and in the pack's own, which says its edition
    for (const packId of ['p', PACKS[edition].id]) {
      for (const m of played(edition, undefined, packId)) {
        for (const stored of [structuredClone(m), fromFile(m)]) {
          const copy = structuredClone(stored);
          const after = migrateMatch(frozen(stored));
          assert.deepEqual(after, copy, `${edition}, turn ${m.turn}`);
          sameText(after, copy, `${edition}, turn ${m.turn}`);
        }
      }
    }
  }
  const [, waiting] = played('kt18');
  assert.deepEqual([waiting.operatives[1].wounds, waiting.operatives[1].incapacitated], [0, false], 'KT18: the state this test is there for');
});

test('saved records: what the check does not know is kept as it is, at every depth', () => {
  const later = { xp: 3, rested: 1, sitsOut: true, honours: ['BH-1'], scars: [{ id: 'S1', since: 2 }] };
  const r = roster(SAMPLE_KT21, { keyword: 'SALVAGE', campaign: { requisition: 4, notes: 'Won twice' }, settings: { later: { a: 1 } }, operatives: [op(SAMPLE_KT21, { ...later, uid: undefined })] });
  const fixed = migrateRoster(asRoster(r)) as unknown as Rec;
  assert.deepEqual(fixed.operatives, [{ ...op(SAMPLE_KT21), ...later, uid: 'op-1' }]);
  assert.deepEqual([fixed.keyword, fixed.campaign, fixed.settings], ['SALVAGE', { requisition: 4, notes: 'Won twice' }, { later: { a: 1 } }]);

  const g = game(SAMPLE_KT21);
  const first = sidesOf(g)[0];
  const newer = {
    ...g, mission: 'Loot', meta: { later: 'x', on: true, count: 2 }, operatives: ops(g, { injury: 'on', aura: { range: 6 } }),
    sides: side(g, 0, { tacOps: [{ id: 'T1', revealed: true }], points: 3, vp: { ...(first.vp as Rec), later: 4 }, ployUsage: { 'S-9': 2 } }),
    log: [{ at: '', turn: 1, msg: 'x', by: 0, dice: [1, 6] }],
  };
  assert.deepEqual(migrateMatch(asGame(frozen(structuredClone(newer)))), newer);
  // VP and ploys are numbers by key, and the bookkeeping is numbers, texts and switches by key. Anything else there refuses the game:
  // the rules read these three key by key, and the check cannot tell a field of a later build from a damaged number
  for (const [sides, where] of [[side(g, 0, { vp: { later: { a: 1 } } }), 'side 1, vp'], [side(g, 0, { ployUsage: { 'S-9': [1] } }), 'side 1, ployUsage']] as const) {
    assert.throws(() => migrateMatch(asGame({ ...g, sides })), isDamaged(because('game', where)));
  }
  assert.throws(() => migrateMatch(asGame({ ...g, meta: { later: { a: 1 } } })), isDamaged(because('game', 'meta')));
  // A field that is `undefined` is not there: the database can hold one, a file cannot
  const hollow = { ...g, meta: { rounds: undefined }, sides: side(g, 0, { vp: { crit: undefined }, ployUsage: { 'S-1': undefined }, teamName: undefined, broken: undefined }), operatives: ops(g, { specialism: undefined, notes: undefined }) };
  assert.deepEqual(migrateMatch(asGame(hollow)), hollow);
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
  for (const nothing of [null, undefined, 5, 'x', [], [1]]) {
    assert.throws(() => migrateRoster(asRoster(nothing)), MigrationError);
    assert.throws(() => migrateMatch(asGame(nothing)), MigrationError);
  }
});

// ---------- a game's bookkeeping ----------

/** The five keys of `meta` that the rules count with (rulesets/kt18/index.ts, rulesets/kt24/game.ts and index.ts): what each may be, and what it may not. */
const BOOKKEEPING: [key: string, good: unknown[], bad: unknown[]][] = [
  ['rounds', [4, 5, 6], ['x', '', '5', true, null, NaN, Infinity, -1, [], {}]],
  ['cpTurn', [0, 1, 4], ['x', '2', true, null, NaN, -1, {}]],
  ['cpShort', [0, 2], ['1', true, null, NaN, -1, []]],
  ['autoCp', [true, false], ['false', 'true', '', 0, 1, null, {}]],
  ['cpInit', [0, 1], [2, -1, 0.5, '0', true, null, NaN]],
];

for (const [key, good, bad] of BOOKKEEPING) {
  test(`saved records: a game whose bookkeeping "${key}" is not of its kind is refused; one without it stays as it is`, () => {
    for (const edition of EDITIONS) {
      const g = game(SAMPLE[edition]);
      const meta = (g.meta ?? {}) as Rec;
      for (const value of good) {
        const kept = { ...g, meta: { ...meta, [key]: value } };
        assert.deepEqual(migrateMatch(asGame(frozen(structuredClone(kept)))), kept, `${edition}: ${key} = ${String(value)}`);
        // The rules count with what was kept, and get a number: the Dashboard prints "3/6", never "3/NaN"
        sound([kt18Rounds(asGame(kept)), Number(asGame(kept).meta?.cpTurn ?? 0), Number(asGame(kept).meta?.cpShort ?? 0)], key);
        assert.equal(typeof kt24CpWaiting(asGame(kept)), 'boolean');
      }
      for (const value of bad) {
        const lost = { ...g, meta: { ...meta, [key]: value } };
        const where = `${edition}: ${key} = ${String(JSON.stringify(value))}`;
        assert.throws(() => migrateMatch(asGame(frozen(lost))), isDamaged(because('game', 'meta')), where);
        if (JSON.stringify(fromFile(lost)) !== JSON.stringify({ ...g, meta })) assert.throws(() => migrateMatch(fromFile(lost) as unknown as MatchState), isDamaged(because('game', 'meta')), `${where}, from a file`);
      }
      // Without the key the game is one from before it was kept, and nothing is put in its place. Not so where the edition has had
      // the key since it had any bookkeeping: KT24 its `cpTurn`, KT18 its `rounds` and `autoCp`. There the game has lost it
      const { [key]: _, ...rest } = meta;
      const without = { ...g, meta: rest };
      if (OWN_META[edition].includes(key)) assert.throws(() => migrateMatch(asGame(without)), isDamaged(because('game', 'meta')), `${edition}: no ${key}`);
      else assert.deepEqual(migrateMatch(asGame(without)), without, `${edition}: no ${key}`);
    }
  });
}

// ---------- datacard edits ----------

const card = SAMPLE_KT24.operatives[0];
const edit = (more: Rec = {}, operative: unknown = { ...card, name: 'Corrected' }): Rec => ({
  id: `p/${SAMPLE_KT24.id}/${card.id}`, packId: 'p', teamId: SAMPLE_KT24.id, operative, updatedAt: DAY2, ...more,
});
const asEdit = (x: unknown) => x as Parameters<typeof migrateOverride>[0];
/** The first weapon of a card, with its first profile changed. */
const gun = (c: AnyOperative, profile: Rec): Rec => ({ ...c.weapons[0], profiles: [{ ...c.weapons[0].profiles[0], ...profile }] });
/** A card with everything a card of its edition can hold: the stats a card may lack, a profile with every field, abilities, a unique action and an option. */
const FULL: Record<Edition, AnyOperative> = {
  kt18: {
    ...SAMPLE_KT18.operatives[0], stats: { ...SAMPLE_KT18.operatives[0].stats, inv: 4 }, notes: 'Checked', portrait: 'IMP/a.jpg', baseSize: 25,
    weapons: [{ ...SAMPLE_KT18.operatives[0].weapons[0], profiles: [{ name: 'Standard', range: 24, type: 'Rapid Fire 1', S: '3', AP: -1, D: '1', abilities: 'Gets hot.' }] }, SAMPLE_KT18.operatives[0].weapons[1]],
    abilities: [{ id: 'a1', name: 'Dug in', kind: 'ability', text: 'x' }],
  },
  kt21: {
    ...SAMPLE_KT21.operatives[0], stats: { ...SAMPLE_KT21.operatives[0].stats, blank: ['GA'] }, max: 1, fireteamId: 'ft', specialisms: ['Combat'], equipmentIds: ['grapnel'], baseSize: 32,
    weapons: [
      { ...SAMPLE_KT21.operatives[0].weapons[0], kind: 'psychic', profiles: [{ name: 'Focused', A: 4, hit: 3, D: 3, DC: 4, SR: ['Rng ⬟'], crit: ['MW2'], blank: ['D'], hitText: '*' }] },
      SAMPLE_KT21.operatives[0].weapons[1],
    ],
    abilities: [{ id: 'orders', name: 'Barked orders', kind: 'ability', text: 'x' }, { id: 'dash', name: 'Dash', kind: 'action', ap: 1, text: 'x' }],
  },
  kt24: {
    ...card, needsReview: true, notes: 'Checked', baseSize: 28.5, portrait: 'IMP/b.jpg',
    weapons: [{ ...card.weapons[0], profiles: [{ name: 'Short', atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Lethal 5+'] }, { name: 'Long', atk: 4, hit: 4, dmg: 3, crit: 3, wr: [] }] }, card.weapons[1]],
    abilities: [{ id: 'r1', name: 'Rule', kind: 'rule', text: 'x' }, { id: 'a1', name: 'Scan', kind: 'action', ap: 1, text: 'x' }],
    options: [{ id: 'o1', name: 'Mark', text: 'x', wounds: 1 }],
  },
};
/** The numbers and texts every card and every weapon profile of an edition has (core/types.ts), written out again here. */
const NEEDS: Record<Edition, { stats: string[]; text: string[]; profile: string[]; profileText: string[]; list?: string }> = {
  kt18: { stats: ['M', 'WS', 'BS', 'S', 'T', 'W', 'A', 'Ld', 'Sv'], text: [], profile: ['AP'], profileText: ['type', 'S', 'D'] },
  kt21: { stats: ['M', 'mCount', 'APL', 'GA', 'DF', 'SV', 'W'], text: ['mShape'], profile: ['A', 'hit', 'D', 'DC'], profileText: [], list: 'SR' },
  kt24: { stats: ['APL', 'move', 'save', 'wounds'], text: [], profile: ['atk', 'hit', 'dmg', 'crit'], profileText: [], list: 'wr' },
};
const NOT_A_NUMBER: unknown[] = [undefined, null, '3', '', NaN, Infinity, true, [], {}];
const NOT_TEXT: unknown[] = [undefined, null, 5, true, [], {}];
const NOT_TEXTS: unknown[] = [undefined, null, 'x', {}, ['a', 5], [null]];

test('saved records: a datacard edit is kept whole or refused, and gets the id its three parts make', () => {
  const good = edit();
  assert.deepEqual(migrateOverride(asEdit(frozen(structuredClone(good)))), good);
  assert.deepEqual(migrateOverride(migrateOverride(asEdit(edit({ id: 'x' })))), good, 'an id of its own is put right, once');
  assert.deepEqual(migrateOverride(asEdit(edit({ id: undefined, updatedAt: 5, seenIn: 'v2' }))), { ...good, updatedAt: '5', seenIn: 'v2' });
  assert.equal(migrateOverride(asEdit(edit({ updatedAt: null }))).updatedAt, '');
  // What the check does not know stays as it is: on the card, in a weapon, an ability and an option. The editor lists every stat and
  // every field of a weapon profile, so there it stays when the editor can show it
  const known = { ...FULL.kt24, future: { a: 1 }, stats: { ...card.stats, later: 2, words: ['a'] } };
  const unknown = {
    ...known, weapons: [{ ...known.weapons[0], later: { a: [1] }, profiles: [{ ...known.weapons[0].profiles[0], later: 'x', tags: ['a'] }] }],
    abilities: [{ ...known.abilities[0], later: { a: 1 } }], options: [{ ...known.options![0], later: [1] }],
  };
  assert.deepEqual(migrateOverride(asEdit(frozen(edit({}, structuredClone(unknown))))).operative, unknown);
  assert.throws(() => migrateOverride(asEdit(edit({}, { ...card, stats: { ...card.stats, later: { a: 1 } } }))), isDamaged(because('datacard edit', 'stats')));
  assert.throws(() => migrateOverride(asEdit(edit({}, { ...card, weapons: [gun(card, { later: { a: 1 } })] }))), isDamaged(because('datacard edit', 'weapons')));

  // Nothing is dropped from a card and nothing in it is put right: each of these is refused whole. `where` is the part of the card the message names
  const refused: [what: string, operative: unknown, where: string][] = [
    // The audit's three (sec-app-2): each of them emptied a kill team page
    ['only an id', { id: card.id }, 'name'], ['no stats', { ...card, stats: undefined }, 'stats'], ['no weapons', { ...card, weapons: undefined }, 'weapons'],
    ['no name', { ...card, name: undefined }, 'name'], ['a name that is a number', { ...card, name: 5 }, 'name'], ['no keywords', { ...card, keywords: undefined }, 'keywords'],
    ['a keyword that is not text', { ...card, keywords: ['A', 5] }, 'keywords'], ['a keyword that is null', { ...card, keywords: [null] }, 'keywords'],
    ['a stat that is an object', { ...card, stats: { ...card.stats, wounds: {} } }, 'stats'], ['a stat that is null', { ...card, stats: { ...card.stats, save: null } }, 'stats'],
    ['stats that are a list', { ...card, stats: [] }, 'stats'],
    ['a weapon that is null', { ...card, weapons: [null, ...card.weapons] }, 'weapons'], ['a weapon without a name', { ...card, weapons: [{ id: 'w', type: 'ranged', profiles: card.weapons[0].profiles }] }, 'weapons'],
    ['a weapon whose name is an object', { ...card, weapons: [{ ...card.weapons[0], name: {} }] }, 'weapons'],
    ['a weapon that is neither ranged nor melee', { ...card, weapons: [{ ...card.weapons[0], type: 'x' }] }, 'weapons'],
    ['a weapon without its kind of attack', { ...card, weapons: [{ ...card.weapons[0], type: undefined }] }, 'weapons'],
    ['a weapon whose cost is text', { ...card, weapons: [{ ...card.weapons[0], cost: '4' }] }, 'weapons'],
    ['a weapon whose default is text', { ...card, weapons: [{ ...card.weapons[0], isDefault: 'yes' }] }, 'weapons'],
    ['profiles that are text', { ...card, weapons: [{ ...card.weapons[0], profiles: 'x' }] }, 'weapons'],
    ['profiles that are an object', { ...card, weapons: [{ ...card.weapons[0], profiles: { ...card.weapons[0].profiles } }] }, 'weapons'],
    ['a profile that is empty', { ...card, weapons: [{ ...card.weapons[0], profiles: [{}] }] }, 'weapons'],
    ['a weapon without any profile', { ...card, weapons: [card.weapons[0], { ...card.weapons[1], profiles: [] }] }, 'weapons'],
    ['a profile that is null', { ...card, weapons: [{ ...card.weapons[0], profiles: [null, ...card.weapons[0].profiles] }] }, 'weapons'],
    ['a weapon rule that is not text', { ...card, weapons: [gun(card, { wr: [null, 'Hot'] })] }, 'weapons'],
    ['a profile whose name is an object', { ...card, weapons: [gun(card, { name: {} })] }, 'weapons'],
    ['a profile whose name is a number', { ...card, weapons: [gun(card, { name: 5 })] }, 'weapons'],
    ['a profile whose damage is an object', { ...card, weapons: [gun(card, { dmg: { a: 1 } })] }, 'weapons'],
    ['critical damage that is a list', { ...card, weapons: [gun(card, { crit: ['MW2'] })] }, 'weapons'],
    ['abilities that are text', { ...card, abilities: 'x' }, 'abilities'], ['an ability without a name', { ...card, abilities: [{ id: 'a', text: 'x' }] }, 'abilities'],
    ['an ability that is null', { ...card, abilities: [null] }, 'abilities'], ['an ability whose text is not text', { ...card, abilities: [{ id: 'a', name: 'A', text: { a: 1 } }] }, 'abilities'],
    ['an ability whose kind is a number', { ...card, abilities: [{ id: 'a', name: 'A', text: 'x', kind: 5 }] }, 'abilities'],
    ['an action whose cost is text', { ...card, abilities: [{ id: 'a', name: 'A', text: 'x', kind: 'action', ap: '1' }] }, 'abilities'],
    // The card prints "(1 AP)" beside an action without its cost: every action of every published card has one
    ['an action without its cost', { ...card, abilities: [{ id: 'a', name: 'A', text: 'x', kind: 'action' }] }, 'abilities'],
    ['options that are text', { ...card, options: 'x' }, 'options'], ['an option that is null', { ...card, options: [null] }, 'options'],
    ['an option without a name', { ...card, options: [{ id: 'o', text: 'x' }] }, 'options'], ['an option whose wounds are text', { ...card, options: [{ id: 'o', name: 'O', text: 'x', wounds: '1' }] }, 'options'],
    ['specialisms that are a number', { ...card, specialisms: 5 }, 'specialisms'], ['equipment ids that are text', { ...card, equipmentIds: 'x' }, 'equipmentIds'],
    ['a cost saved as text', { ...card, cost: '5' }, 'cost'], ['a cost below 0', { ...card, cost: -5 }, 'cost'], ['a maximum saved as text', { ...card, max: '2' }, 'max'],
    ['a base size that is not a number', { ...card, baseSize: NaN }, 'baseSize'], ['a leader saved as text', { ...card, isLeader: 'yes' }, 'isLeader'],
    ['a fire team that is a number', { ...card, fireteamId: 5 }, 'fireteamId'],
    // Notes are printed on the card, so they are text or not there. The picture is the pack's own on every card, but a card is kept as it is or not at all
    ['notes that are an object', { ...card, notes: {} }, 'notes'], ['notes that are a number', { ...card, notes: 5 }, 'notes'], ['a picture that is a number', { ...card, portrait: 5 }, 'portrait'],
  ];
  for (const [what, operative, where] of refused) {
    assert.throws(() => migrateOverride(asEdit(frozen(edit({}, operative)))), isDamaged(because('datacard edit', where)), what);
    assert.throws(() => migrateOverride(asEdit(frozen(edit({ packId: 'kt24-x' }, operative))), 'kt24'), isDamaged(because('datacard edit', where)), what);
  }
  const noCard: [string, unknown][] = [['no operative', edit({}, null)], ['no team', edit({ teamId: '' })], ['no pack', edit({ packId: 7 })], ['no operative id', edit({}, { ...card, id: undefined })], ['null', null], ['a list', []]];
  for (const [what, bad] of noCard) assert.throws(() => migrateOverride(asEdit(bad)), isDamaged('This datacard edit does not say which datacard it is for.'), what);
});

test('saved records: a datacard edit has every number and text its card prints, each of its kind, in all three editions', () => {
  let refused = 0;
  for (const edition of EDITIONS) {
    const own = FULL[edition];
    const stats = own.stats as unknown as Rec;
    const profile = own.weapons[0].profiles[0] as unknown as Rec;
    // Under a pack whose id says the edition, under one that says nothing (then the card's own stats say it), and as a kill team page asks
    const ways: [string, Edition | undefined][] = [[`${edition}-x`, undefined], ['my-pack', undefined], ['my-pack', edition]];
    const whole = (operative: unknown, packId = `${edition}-x`) => edit({ packId, teamId: SAMPLE[edition].id }, operative);
    for (const [packId, said] of ways) assert.deepEqual(migrateOverride(asEdit(frozen(whole(structuredClone(own), packId))), said).operative, own, edition);
    const refuses = (operative: unknown, where: string, what: string) => {
      for (const [packId, said] of ways) {
        // Without its stats, a card in a pack whose id says nothing is no card of any edition: the message then names the stats
        const names = where === 'stats' || packId !== 'my-pack' || said ? where : undefined;
        assert.throws(() => migrateOverride(asEdit(frozen(whole(operative, packId))), said), names ? isDamaged(because('datacard edit', names)) : MigrationError, `${edition}: ${what}`);
      }
      refused++;
    };
    for (const key of NEEDS[edition].stats) for (const value of NOT_A_NUMBER) refuses({ ...own, stats: { ...stats, [key]: value } }, 'stats', `${key} = ${String(value)}`);
    for (const key of NEEDS[edition].text) for (const value of NOT_TEXT) refuses({ ...own, stats: { ...stats, [key]: value } }, 'stats', `${key} = ${String(value)}`);
    for (const key of NEEDS[edition].profile) for (const value of NOT_A_NUMBER) refuses({ ...own, weapons: [gun(own, { [key]: value })] }, 'weapons', `${key} = ${String(value)}`);
    for (const key of NEEDS[edition].profileText) for (const value of NOT_TEXT) refuses({ ...own, weapons: [gun(own, { [key]: value })] }, 'weapons', `${key} = ${String(value)}`);
    const list = NEEDS[edition].list;
    if (list) for (const value of NOT_TEXTS) refuses({ ...own, weapons: [gun(own, { [list]: value })] }, 'weapons', `${list} = ${String(value)}`);
    // The second weapon and the second profile are asked as the first
    const [first, second] = own.weapons;
    const numberOf = NEEDS[edition].profile[0];
    refuses({ ...own, weapons: [first, { ...second, profiles: [...second.profiles, { ...second.profiles[0], [numberOf]: undefined }] }] }, 'weapons', 'the last profile of the last weapon');
    // A stat of an edit may be below 0 or a fraction, as the editor and a pack let it be: it is a number, and it is the card's own
    for (const value of [-1, 0, 2.5]) {
      const typed = { ...own, stats: { ...stats, [NEEDS[edition].stats[0]]: value }, weapons: [gun(own, { [numberOf]: value })] };
      assert.deepEqual(migrateOverride(asEdit(whole(typed))).operative, typed);
    }
  }
  // The two stats a card may lack, and what else a profile may hold: of its kind when it is there
  const kt18 = FULL.kt18;
  const kt21 = FULL.kt21;
  const at = (c: AnyOperative, operative: unknown) => edit({ packId: `${c === kt18 ? 'kt18' : 'kt21'}-x` }, operative);
  const { inv: _, ...noInv } = kt18.stats as unknown as Rec;
  const { blank: __, ...noBlank } = kt21.stats as unknown as Rec;
  assert.doesNotThrow(() => migrateOverride(asEdit(at(kt18, { ...kt18, stats: noInv }))));
  assert.doesNotThrow(() => migrateOverride(asEdit(at(kt21, { ...kt21, stats: noBlank }))));
  for (const inv of ['4', null, NaN, []]) assert.throws(() => migrateOverride(asEdit(at(kt18, { ...kt18, stats: { ...noInv, inv } }))), isDamaged(because('datacard edit', 'stats')), `inv = ${String(inv)}`);
  for (const blank of ['M', null, [5], {}]) assert.throws(() => migrateOverride(asEdit(at(kt21, { ...kt21, stats: { ...noBlank, blank } }))), isDamaged(because('datacard edit', 'stats')), `blank = ${String(blank)}`);
  for (const profile of [{ crit: 'x' }, { crit: ['MW2', null] }, { SR: ['AP1', 5] }, { hit: {} }, { hitText: 5 }, { blank: 'D' }, { name: null }]) {
    assert.throws(() => migrateOverride(asEdit(at(kt21, { ...kt21, weapons: [gun(kt21, profile)] }))), isDamaged(because('datacard edit', 'weapons')), JSON.stringify(profile));
  }
  // KT18: Strength and Damage are text ("User", "D3"), the range is a number or, for melee, null, and the abilities of a profile are text
  for (const profile of [{ S: {} }, { S: 4 }, { D: ['1'] }, { D: 1 }, { type: 5 }, { range: '12' }, { range: undefined }, { range: NaN }, { abilities: 5 }, { abilities: null }]) {
    assert.throws(() => migrateOverride(asEdit(at(kt18, { ...kt18, weapons: [gun(kt18, profile)] }))), isDamaged(because('datacard edit', 'weapons')), JSON.stringify(profile));
  }
  assert.doesNotThrow(() => migrateOverride(asEdit(at(kt18, { ...kt18, weapons: [gun(kt18, { range: null })] }))));
  // KT18 alone counts points: there a card and each of its weapons have their cost, and a roster's points are added up from them
  const { cost: ___, ...noCost } = kt18 as unknown as Rec;
  const { cost: ____, ...freeGun } = kt18.weapons[0] as unknown as Rec;
  assert.throws(() => migrateOverride(asEdit(at(kt18, noCost))), isDamaged(because('datacard edit', 'cost')));
  assert.throws(() => migrateOverride(asEdit(at(kt18, { ...kt18, weapons: [freeGun] }))), isDamaged(because('datacard edit', 'weapons')));
  assert.ok(!('cost' in FULL.kt24) && !('cost' in FULL.kt24.weapons[0]), 'a KT24 card has none, and is whole');
  assert.ok(refused > 250, `${refused} refused`);
});

test('saved records: a datacard edit is a card of one edition: its stats, and every profile of its weapons', () => {
  const shapes: Record<Edition, Rec> = { kt18: { range: 12, type: 'Assault 2', S: '4', AP: 0, D: '1' }, kt21: { A: 4, hit: 3, D: 3, DC: 4, SR: [] }, kt24: { atk: 4, hit: 3, dmg: 3, crit: 4, wr: [] } };
  for (const edition of EDITIONS) {
    const own = SAMPLE[edition].operatives[0] as AnyOperative;
    for (const other of EDITIONS) {
      const mixed = { ...own, weapons: [{ id: 'w', name: 'Gun', type: 'ranged', cost: 0, profiles: [shapes[edition], shapes[other]] }] };
      const where = `a ${other} profile on a ${edition} card`;
      // Whoever says the edition: the pack's id, the card's own stats when that id says nothing, or the kill team page
      for (const [packId, said] of [[`${edition}-x`, undefined], ['my-pack', undefined], ['my-pack', edition]] as const) {
        const withProfile = edit({ packId, teamId: SAMPLE[edition].id }, mixed);
        if (other === edition) assert.doesNotThrow(() => migrateOverride(asEdit(withProfile), said), where);
        else assert.throws(() => migrateOverride(asEdit(withProfile), said), isDamaged(because('datacard edit', 'weapons')), where);
      }
      if (other === edition) continue;
      // A whole card of another edition: refused where the pack's id or the kill team page says the edition. Where nothing says it, the
      // card is whole in itself and is kept, and is refused once its kill team is drawn (applyOverrides knows the edition)
      const foreign = SAMPLE[other].operatives[0];
      assert.throws(() => migrateOverride(asEdit(edit({ packId: `${edition}-x` }, foreign))), isDamaged(because('datacard edit', 'stats')), where);
      assert.throws(() => migrateOverride(asEdit(edit({ packId: 'my-pack' }, foreign)), edition), isDamaged(because('datacard edit', 'stats')), where);
      assert.doesNotThrow(() => migrateOverride(asEdit(edit({ packId: 'my-pack' }, foreign))), where);
    }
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
          for (const stored of [structuredClone(good), fromFile(good)]) {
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

const scheme = { id: 'scheme_1', schemaVersion: 3, name: 'Blue', zones: [], createdAt: DAY1, updatedAt: DAY2 };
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
  const copy = fromFile(good); // what the file holds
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
    `${NOTHING.replace('0 rosters', '1 rosters')}. Kill Team 2021 rosters and games from it are not shown here: the Kill Team 2021 pages keep their own`,
  );
});

test('restore: one damaged roster among three is left out and named, and the other two are stored', async () => {
  const [a, c] = [made(SAMPLE_KT24, 1), made(SAMPLE_KT18, 3)];
  // Of an edition this version does not know, with a list of weapons that cannot be read, and with an entry that is null
  for (const damage of [{ edition: 'kt99' }, { operatives: [op(SAMPLE_KT24, { weaponIds: 'x' })] }, { operatives: [op(SAMPLE_KT24), null] }]) {
    const b = { ...made(SAMPLE_KT24, 2), name: 'Night Shift', ...damage };
    assert.equal(await restore(backup({ rosters: [a, b, c] })), `${NOTHING.replace('0 rosters', '2 rosters')}. Left out, because damaged: roster "Night Shift"`);
    assert.deepEqual(stored.rosters, [a, c]);
    assert.equal(writes, 4);
  }
});

test('restore: a record mended in what no player reads is stored mended, and each that is damaged is named by its kind', async () => {
  // Two operatives with one uid, one without, and dates that are not text: nothing a player reads
  const mended = roster(SAMPLE_KT24, { createdAt: null, operatives: [op(SAMPLE_KT24), op(SAMPLE_KT24), op(SAMPLE_KT24, { uid: undefined })] });
  const message = await restore(backup({
    rosters: [mended, null, roster(SAMPLE_KT24, { id: undefined, name: 'No Id' }), { name: 'Half' }, roster(SAMPLE_KT24, { name: 'Lost a model', operatives: [null, op(SAMPLE_KT24)] })],
    matches: [game(SAMPLE_KT24, { sides: [], title: 'Friday' }), game(SAMPLE_KT24, { id: 'match_9', title: 'Kept' })],
    overrides: [edit(), edit({}, { id: card.id, name: 'Thin' }), { id: 'x' }],
    schemes: [scheme, { zones: 'x' }],
  }));
  // Eight are left out. Three are named, so that the message can be read while it is on screen
  assert.equal(message, 'Restored 1 rosters, 1 games, 1 datacard edits and 1 colour schemes. Left out, because damaged: roster 2, roster "No Id", roster "Half" and 5 more');
  assert.deepEqual(stored.rosters, [{ ...roster(SAMPLE_KT24), createdAt: '', operatives: [op(SAMPLE_KT24), op(SAMPLE_KT24, { uid: 'u1-2' }), op(SAMPLE_KT24, { uid: 'op-3' })] }]);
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

/**
 * The datacard editor takes a minus sign in every number box, and a game takes its wounds from the card. So a game the app itself made
 * can hold an operative on -1 of -1 wounds, and one on -3 of -3: such a game is whole. Made here as the app makes it, in every edition:
 * two edited cards over the kill team, a roster of both, a game of that roster on both sides, and then the taps that are left.
 */
test('saved records: a game whose operatives have wounds below 0, typed into their datacards, comes back the same and is restored', async () => {
  const STAT: Record<Edition, string> = { kt18: 'W', kt21: 'W', kt24: 'wounds' };
  let games = 0;
  for (const edition of EDITIONS) {
    const rs = ruleset(edition);
    const pack = SAMPLE[edition];
    const types = pack.operatives as AnyOperative[];
    const packId = `${edition}-sample`;
    // What the editor stores for a card whose Wounds box holds "-1", and for one that holds "-3"
    const edits = [-1, -3].map((w, n) => ({
      id: `${packId}/${pack.id}/${types[n].id}`, packId, teamId: pack.id, operative: { ...structuredClone(types[n]), stats: { ...types[n].stats, [STAT[edition]]: w } }, updatedAt: DAY2,
    }));
    toasts.length = 0;
    const team = applyOverrides(pack, packId, edits);
    assert.deepEqual(toasts, [], `${edition}: neither edit is told as damaged`);
    assert.deepEqual((team.operatives as AnyOperative[]).map((o) => (o.stats as unknown as Rec)[STAT[edition]]), [-1, -3], edition);
    const r = asRoster(roster(pack, { packId, operatives: types.slice(0, 2).map((o, n) => ({ ...rs.newRosterOperative(o, team), uid: `u${n + 1}` })) }));
    let m: MatchState = { ...newMatch(edition, 'Below 0', rs.phases), id: 'match_below0', createdAt: DAY1, updatedAt: DAY2 };
    m = updateSide(m, 0, (s) => ({ ...s, rosterId: r.id, packId, teamId: pack.id, equipmentIds: r.equipmentIds }));
    m = rs.startMatch({ ...m, operatives: [...rs.matchOperatives(r, team, 0), ...rs.matchOperatives(r, team, 1)] }, [team, team]);
    assert.deepEqual(m.operatives.map((o) => [o.wounds, o.maxWounds]), [[-1, -1], [-3, -3], [-1, -1], [-3, -3]], `${edition}: the game the app makes`);
    // Set up; begun; after the damage button, which the first builds did not switch off at 0 or less; KT18: after an injury roll
    const moments = [m];
    m = rs.nextPhase(m);
    moments.push(m);
    m = rs.applyDamage(m, m.operatives[1].uid, 1);
    assert.deepEqual([m.operatives[1].wounds, m.operatives[1].maxWounds], [0, -3], edition);
    moments.push(m);
    if (edition === 'kt18') {
      m = kt18ResolveInjury(m, m.operatives[1].uid, 'flesh');
      assert.deepEqual([m.operatives[1].wounds, m.operatives[1].maxWounds, m.operatives[1].fleshWounds], [1, -3, 1]);
      moments.push(m);
    }
    for (const moment of moments) {
      const where = `${edition}, turn ${moment.turn}, ${moment.log.length} lines`;
      // As the device holds it, and as a backup file holds it
      for (const held of [structuredClone(moment), fromFile(moment)]) {
        const copy = structuredClone(held);
        const after = migrateMatch(frozen(held));
        assert.deepEqual(after, copy, where);
        sameText(after, copy, where);
      }
      // Its own backup, over nothing and then over itself: stored as the same text both times, and nothing is named as left out
      const text = JSON.stringify(fromFile(moment));
      // The published site adds a sentence when a game of Kill Team 2021 was stored
      const kt21 = edition === 'kt21' ? '. Kill Team 2021 rosters and games from it are not shown here: the Kill Team 2021 pages keep their own' : '';
      device.matches.clear();
      for (const over of ['nothing', 'itself']) {
        assert.equal(await restore(backup({ matches: [moment] })), `${NOTHING.replace('0 games', '1 games')}${kt21}`, `${where}, over ${over}`);
        assert.equal(JSON.stringify(stored.matches), `[${text}]`, `${where}, over ${over}`);
        assert.equal(JSON.stringify(device.matches.get(moment.id)), text, `${where}, over ${over}`);
        assert.equal(device.matches.size, 1);
      }
      games++;
    }
    // Still refused: wounds that are not a number at all, in a game that is otherwise this one
    for (const key of ['wounds', 'maxWounds']) {
      for (const value of [NaN, Infinity, -Infinity, '-3', null, undefined]) {
        const lost = { ...m, operatives: m.operatives.map((o, i) => (i === 1 ? { ...o, [key]: value } : o)) };
        assert.throws(() => migrateMatch(asGame(lost)), isDamaged(because('game', `operative 2, ${key}`)), `${edition}: ${key} = ${String(value)}`);
      }
    }
  }
  assert.equal(games, 3 + 3 + 4);
  device.matches.clear();
});

/**
 * A whole record is on the device. A file holds a copy of it under the same id, damaged in one way, among other damaged ones: each is
 * left out and named, and the record on the device is the same text afterwards. Then a whole copy from a file, changed: it replaces
 * the one on the device, as it always did. And a damaged record on the device (stored before these checks) is replaced by a whole one.
 */
async function survives(table: 'rosters' | 'matches' | 'overrides', what: string, whole: Rec, damages: [name: string, copy: Rec][], changed: Rec): Promise<void> {
  const list: string = table;
  const many = what === 'roster' ? 'rosters' : what === 'game' ? 'games' : 'datacard edits';
  // The published site adds a sentence when a roster or a game of Kill Team 2021 was stored
  const kt21 = whole.edition === 'kt21' ? '. Kill Team 2021 rosters and games from it are not shown here: the Kill Team 2021 pages keep their own' : '';
  const one = `${NOTHING.replace(`0 ${many}`, `1 ${many}`)}${kt21}`;
  device[table].clear();
  assert.equal(await restore(backup({ [list]: [whole] })), one);
  const held = () => JSON.stringify(device[table].get(whole.id));
  const before = held();
  assert.equal(before, JSON.stringify(whole), 'the whole record is on the device');
  for (const [name, copy] of damages) {
    assert.equal(copy.id, whole.id, name);
    const label = what === 'datacard edit' ? (copy.operative as Rec | null)?.name : what === 'game' ? copy.title : copy.name;
    assert.equal(await restore(backup({ [list]: [copy] })), `${NOTHING}. Left out, because damaged: ${what} "${String(label)}"`, name);
    assert.equal(held(), before, `${name}: the one on the device is as it was`);
    assert.deepEqual(stored[list], [], name);
    // And as the device would hold the copy, where a field can be `undefined`
    assert.equal(device[table].size, 1, name);
  }
  // All of them in one file, after a whole one of another id: that one is stored, and the first three are named
  const other = { ...structuredClone(whole), id: `${String(whole.id)}-other`, ...(what === 'datacard edit' && { teamId: 'another-team' }) };
  const message = await restore(backup({ [list]: [other, ...damages.map(([, copy]) => copy)] }));
  const named = damages.slice(0, 3).map(([, copy]) => `${what} "${String(what === 'datacard edit' ? (copy.operative as Rec).name : what === 'game' ? copy.title : copy.name)}"`).join(', ');
  assert.equal(message, `${one}. Left out, because damaged: ${named}${damages.length > 3 ? ` and ${damages.length - 3} more` : ''}`);
  assert.equal(held(), before, 'still as it was');
  assert.equal(device[table].size, 2);
  // A good copy still replaces, as on main
  assert.equal(await restore(backup({ [list]: [changed] })), one);
  assert.equal(held(), JSON.stringify(changed), 'a whole copy from a file takes its place');
  // A damaged record that is already on the device gives way to a whole copy from a file
  device[table].set(whole.id, structuredClone(damages[0][1]));
  assert.equal(await restore(backup({ [list]: [whole] })), one);
  assert.equal(held(), before, 'the whole copy took the place of the damaged one');
}

test('restore: a whole roster on the device survives a damaged copy of it in a file, whatever the copy lost', async () => {
  const team = PACKS.kt18.teams[0];
  const whole = fromFile({ ...made(team, 1), packId: PACKS.kt18.id, settings: { pointsLimit: 125 }, notes: 'For Friday' }) as unknown as Rec;
  const mine = whole.operatives as Rec[];
  assert.ok(mine.length > 3 && mine.every((o) => (o.weaponIds as unknown[]).length), 'a roster with weapons to lose');
  const copy = (name: string, more: Rec): [string, Rec] => [name, { ...whole, name, ...more }];
  const each = (name: string, change: (o: Rec) => Rec, i = 1) => copy(name, { operatives: mine.map((o, n) => (n === i ? change(o) : o)) });
  await survives('rosters', 'roster', whole, [
    each('lost a list of weapons', ({ weaponIds: _, ...o }) => o),
    each('a list of weapons that is null', (o) => ({ ...o, weaponIds: null })),
    each('a weapon that is null', (o) => ({ ...o, weaponIds: [null, ...(o.weaponIds as unknown[])] })),
    each('lost a list of equipment', ({ equipmentIds: _, ...o }) => o),
    each('lost the type of a model', ({ typeId: _, ...o }) => o, 0),
    each('a specialism that is a number', (o) => ({ ...o, specialism: 5 })),
    copy('a model that is null', { operatives: [...mine.slice(0, 2), null, ...mine.slice(3)] }),
    copy('lost its last model to a gap', { operatives: [...mine.slice(0, -1), 'x'] }),
    copy('lost its settings', { settings: undefined }),
    copy('lost its points limit to text', { settings: { pointsLimit: '125' } }),
    copy('of another edition', { edition: 'kt24' }),
    copy('notes that are not text', { notes: { a: 1 } }),
  ], { ...whole, name: 'From the file, whole', settings: { pointsLimit: 200 } });
  // KT24: the roster's own equipment is what it lost
  const kas = fromFile({ ...made(PACKS.kt24.teams[0], 2), packId: PACKS.kt24.id, equipmentIds: ['e1', 'e2'] }) as unknown as Rec;
  const { equipmentIds: _, ...noList } = kas;
  await survives('rosters', 'roster', kas, [
    ['lost its equipment', { ...noList, name: 'lost its equipment' }], ['equipment that is null', { ...kas, name: 'equipment that is null', equipmentIds: null }],
    ['an equipment id that is null', { ...kas, name: 'an equipment id that is null', equipmentIds: ['e1', null] }],
  ], { ...kas, name: 'From the file, whole', equipmentIds: [] });
});

test('restore: a whole game on the device survives a damaged copy of it in a file, whatever the copy lost', async () => {
  for (const edition of EDITIONS) {
    const whole = fromFile(played(edition, undefined, PACKS[edition].id)[2]) as unknown as Rec;
    const copy = (name: string, more: Rec): [string, Rec] => [name, { ...whole, title: name, ...more }];
    const meta = (whole.meta ?? {}) as Rec;
    const leader = opsOf(whole).findIndex((o) => o.specialism === 'Leader' || true);
    await survives('matches', 'game', whole, [
      copy('a model that is null', { operatives: opsOf(whole).map((o, i) => (i === leader ? null : o)) }),
      copy('the last model null', { operatives: [...opsOf(whole).slice(0, -1), null] }),
      copy('a model gone without a trace', { operatives: opsOf(whole).filter((_, i) => i !== leader) }),
      copy('a model twice', { operatives: [...opsOf(whole), { ...opsOf(whole)[0], uid: 'again' }] }),
      copy('rounds as text', { meta: { ...meta, rounds: 'x' } }),
      copy('the turn of the CP as a switch', { meta: { ...meta, cpTurn: true } }),
      copy('automatic CP as text', { meta: { ...meta, autoCp: 'false' } }),
      copy('the CP not given back as text', { meta: { ...meta, cpShort: '1' } }),
      copy('initiative of the CP that is neither side', { meta: { ...meta, cpInit: 2 } }),
      copy('a log line that is null', { log: [null, ...(whole.log as unknown[])] }),
      copy('a side without its name', { sides: side(whole, 1, { name: undefined }) }),
      copy('a kill team that is not text', { sides: side(whole, 0, { teamId: 5 }) }),
      copy('CP below 0', { sides: side(whole, 0, { cp: -1 }) }),
      copy('a model without its name', { operatives: ops(whole, { name: null }) }),
      copy('of another edition', { edition: otherEdition(edition) }),
      [`a game without its title`, { ...whole, title: 'a game without its title', updatedAt: null }],
    ], { ...whole, title: 'From the file, whole', sides: side(whole, 0, { cp: 9 }) });
  }
});

test('restore: a whole datacard edit on the device survives a damaged copy of it in a file, whatever the copy lost', async () => {
  for (const edition of EDITIONS) {
    const team = PACKS[edition].teams[0];
    const own = fromFile(team.operatives[0] as AnyOperative);
    assert.ok(own.weapons.length && own.weapons[0].profiles.length, 'a card with a weapon');
    const stat = NEEDS[edition].stats.at(-1)!; // W, W and wounds
    const number = NEEDS[edition].profile.at(-1)!;
    // Under the pack's own id, which says the edition, and under one that says nothing
    for (const packId of [PACKS[edition].id, 'my-pack']) {
      const whole: Rec = { id: `${packId}/${team.id}/${own.id}`, packId, teamId: team.id, operative: { ...own, name: 'Mine' }, updatedAt: DAY2 };
      const copy = (name: string, more: Rec): [string, Rec] => [name, { ...whole, operative: { ...own, name, ...more } }];
      const { [stat]: _, ...noStat } = own.stats as unknown as Rec;
      const { [number]: __, ...noNumber } = own.weapons[0].profiles[0] as unknown as Rec;
      await survives('overrides', 'datacard edit', whole, [
        copy(`lost ${stat}`, { stats: noStat }),
        copy(`lost a weapon's ${number}`, { weapons: [{ ...own.weapons[0], profiles: [noNumber] }, ...own.weapons.slice(1)] }),
        copy(`${stat} as text`, { stats: { ...own.stats, [stat]: '8' } }),
        copy(`a weapon's ${number} as text`, { weapons: [gun(own, { [number]: '3' })] }),
        copy(`${stat} that is null`, { stats: { ...own.stats, [stat]: null } }),
        copy('a weapon that is null', { weapons: [null, ...own.weapons] }),
        copy('lost its stats', { stats: undefined }),
        copy('lost its abilities', { abilities: undefined }),
        copy('a profile of another edition', { weapons: [{ ...own.weapons[0], profiles: [edition === 'kt24' ? { A: 4, hit: 3, D: 3, DC: 4, SR: [] } : { atk: 4, hit: 3, dmg: 3, crit: 4, wr: [] }] }] }),
      ], { ...whole, operative: { ...own, name: 'From the file, whole' } });
    }
  }
});

test('restore: a damaged copy in a file never takes the place of the whole record on the device', async () => {
  const mine = { roster: made(SAMPLE_KT24, 1), game: game(SAMPLE_KT24), card: edit() };
  for (const t of Object.values(device)) t.clear();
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
  // The same id twice in one file, the second copy damaged: the whole one is stored, the damaged one is named, whichever comes first
  for (const order of [0, 1]) {
    const twice = [{ ...mine.roster, name: 'Whole' }, { ...mine.roster, name: 'Torn', operatives: [null] }];
    assert.equal(await restore(backup({ rosters: order ? twice.reverse() : twice })), `${NOTHING.replace('0 rosters', '1 rosters')}. Left out, because damaged: roster "Torn"`);
    assert.equal(device.rosters.get(mine.roster.id)?.name, 'Whole');
  }
});

test('restore: a record of a newer version, a cut-off file and a file of another kind store nothing', async () => {
  const good = made(SAMPLE_KT24, 1);
  await refused(backup({ rosters: [good, { ...good, id: 'roster_2', schemaVersion: 2 }] }), 'Roster was saved by a newer version of the app (v2).');
  await refused(backup({ rosters: [good], matches: [game(SAMPLE_KT24, { schemaVersion: '3' })] }), 'Match was saved by a newer version of the app (v3).');
  await refused(backup({ rosters: [good], schemes: [{ ...scheme, schemaVersion: 4 }] }), 'Colour scheme was saved by a newer version of the app (v4).');
  // Also when this version does not know the edition or the shape that a newer one has
  await refused(backup({ rosters: [good, { ...good, id: 'roster_2', schemaVersion: 2, edition: 'kt99' }] }), 'Roster was saved by a newer version of the app (v2).');
  await refused(backup({ rosters: [good, { ...good, id: 'roster_2', schemaVersion: '2', operatives: undefined }] }), 'Roster was saved by a newer version of the app (v2).');
  await refused(backup({ rosters: [good], matches: [{ id: 'match_1', schemaVersion: 2, players: [] }] }), 'Match was saved by a newer version of the app (v2).');
  const cutOff = 'This file cannot be read: it is cut off, or it is not a backup file.';
  await refused(null, cutOff, JSON.stringify(backup({ rosters: [good] })).slice(0, -40));
  await refused(null, cutOff, '');
  const old = { app: 'ktdash-offline-kt21', version: 1, rosters: [], operatives: [], tacops: [] }; // what the old Settings page saves
  await refused(old, 'This is a Kill Team 2021 backup. Restore it on the Kill Team 2021 Settings page.');
  for (const other of [good, [], null, 5, 'text', { kind: 'kt-app-roster' }]) await refused(other, 'This is not a KT Primer backup file.');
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
  const good = game(SAMPLE_KT18);
  assert.deepEqual((await open(structuredClone(good))).match, good);

  const cases: [held: Rec, reason: string][] = [
    [{ ...good, sides: side(good, 1, { cp: undefined }) }, because('game', 'side 2, cp')],
    [{ ...good, operatives: ops(good, { wounds: undefined }) }, because('game', 'operative 1, wounds')],
    [{ ...good, turn: '1' }, because('game', 'turn')],
    // The four of fix round 2: a model that is null, the bookkeeping, a line of the log, a name
    [{ ...good, operatives: [null, ...opsOf(good).slice(1)] }, because('game', 'operatives')],
    [{ ...good, operatives: opsOf(good).slice(1) }, because('game', 'side 1, operatives')],
    [{ ...good, meta: { ...(good.meta as Rec), rounds: 'x' } }, because('game', 'meta')],
    [{ ...good, log: [null] }, because('game', 'log')],
    [{ ...good, sides: side(good, 0, { name: undefined }) }, because('game', 'side 1, name')],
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
  // A game mended in what no player reads is shown mended. Opening it writes nothing
  const untidy = { ...good, createdAt: 5, operatives: ops(good, { uid: opsOf(good)[0].uid }, 1) };
  const shown = (await open(untidy)).match!;
  assert.deepEqual([shown.createdAt, shown.operatives.map((o) => o.uid)], ['5', ['0-u1', '0-u1-2', '1-u1', '1-u2']]);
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
  const { dmg: __, ...noDamage } = first.weapons[0].profiles[0];
  const damagedCards: [what: string, operative: unknown][] = [
    ['only an id', { id: first.id }], ['a weapon that is null', { ...first, weapons: [null] }], ['an ability without a name', { ...first, abilities: [{ text: 'x' }] }],
    ['a profile of another edition', { ...first, weapons: [{ ...first.weapons[0], profiles: [{ range: 12, type: 'Assault 2', S: '4', AP: 0, D: '1' }] }] }],
    ['a profile with an object in it', { ...first, weapons: [gun(first, { dmg: {} })] }],
    // Whole but for one number: a game would start this operative with wounds that nobody saved, and the card would print "undefined/4"
    ['no wounds among its stats', { ...first, stats: noWounds }], ['wounds saved as text', { ...first, stats: { ...first.stats, wounds: '8' } }],
    ['a weapon without its damage', { ...first, weapons: [{ ...first.weapons[0], profiles: [noDamage] }, first.weapons[1]] }],
    ['a weapon whose hit is text', { ...first, weapons: [gun(first, { hit: '3' })] }],
    ['a whole card of another edition', { ...SAMPLE_KT18.operatives[0], id: first.id }],
    // In itself a whole KT18 card, and it has the four stats of the pack's card too: only the edition of the kill team tells that its weapons are another edition's
    ['a card of another edition that also has this edition\'s stats', { ...SAMPLE_KT18.operatives[0], id: first.id, stats: { ...SAMPLE_KT18.operatives[0].stats, ...first.stats } }],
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
  // A pack of one's own may give its cards a stat these checks do not know. An edit must hold it too, of the same kind: a game would
  // else count with a number that nobody saved. Only the two stats a card may lack may be missing
  const reach = { ...team, operatives: [{ ...first, stats: { ...first.stats, reach: 2 } }, second] } as AnyKillTeam;
  const mine = (packId: string, stats: object) => [{ id: 'x', packId, teamId: team.id, operative: { ...first, name: 'Mine', stats }, updatedAt: DAY2 }];
  assert.equal(applyOverrides(reach, 'own', mine('own', { ...first.stats, reach: 3 })).operatives[0].name, 'Mine');
  assert.equal(applyOverrides(reach, 'own-2', mine('own-2', first.stats)).operatives[0], reach.operatives[0], 'without the stat: the pack\'s own card');
  assert.equal(applyOverrides(reach, 'own-3', mine('own-3', { ...first.stats, reach: ['2'] })).operatives[0], reach.operatives[0], 'the stat of another kind: the pack\'s own card');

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

// ---------- nothing made up and nothing dropped, by rule and by trial ----------

/** The seed of every roll below. The same numbers every run: nothing here asks Math.random(). */
const SEED = 20261223;
function dice(seed: number): (n: number) => number {
  let a = seed;
  return (n) => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

type Place = [holder: Rec | unknown[], key: string | number];
/** Every place in a record, at every depth: the object or list that holds it, and its key. */
function places(x: unknown, out: Place[] = []): Place[] {
  if (Array.isArray(x)) x.forEach((v, i) => { out.push([x, i]); places(v, out); });
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { out.push([x as Rec, k]); places(v, out); }
  return out;
}

/** What has no kind of its own to be mistaken for: tried in every place, whatever stood there. */
const JUNK: unknown[] = [null, true, false, 0, 1, 2.5, '', 'x', '3', [], [null], ['a', 5], {}, { a: 1 }];

/**
 * Every way of damaging one place, by rule: the field or the entry gone, an entry twice, null, each kind of value that is not the kind
 * that stood there, a number as text and a text as a number, NaN, a number without end, a number below 0, a list as an object and an
 * object as a list, an entry of a list null, and a field nobody knows added. Each is a function that damages the copy it is given.
 */
function damages(value: unknown, inList: boolean): ((holder: Rec | unknown[], key: string | number) => void)[] {
  const set = (v: unknown) => (holder: Rec | unknown[], key: string | number) => { (holder as Rec)[key as string] = structuredClone(v); };
  const all = [
    (holder: Rec | unknown[], key: string | number) => { if (Array.isArray(holder)) holder.splice(key as number, 1); else delete holder[key]; },
    ...JUNK.filter((j) => JSON.stringify(j) !== JSON.stringify(value)).map(set),
  ];
  if (inList) all.push((holder, key) => { (holder as unknown[]).splice(key as number, 0, structuredClone((holder as unknown[])[key as number])); });
  if (typeof value === 'number') all.push(set(String(value)), set(NaN), set(Infinity), set(-Math.abs(value) - 1), set(-0.5));
  if (typeof value === 'string') all.push(set(7), set({ text: value }), set([value]));
  if (typeof value === 'boolean') all.push(set(String(value)), set(Number(value)));
  if (Array.isArray(value)) {
    all.push(set({ ...value }), set('x'), set(Object.assign(Array(value.length + 1), value)));
    all.push((holder, key) => { ((holder as Rec)[key as string] as unknown[]).push(null); });
    all.push((holder, key) => { ((holder as Rec)[key as string] as unknown[]).unshift({ later: 1 }); });
  } else if (value && typeof value === 'object') {
    all.push(set([value]), set('x'));
    all.push((holder, key) => { ((holder as Rec)[key as string] as Rec).later = { a: [1] }; });
    all.push((holder, key) => { ((holder as Rec)[key as string] as Rec).later = 7; });
  }
  return all;
}

/** A path as a pattern: "#" for a place in a list, so that one line stands for every operative, every weapon and every profile. */
const patternOf = (path: (string | number)[]) => path.map((k) => (typeof k === 'number' ? '#' : k)).join('.');

/** What a record may lack, and what is mended, by kind of record and edition: every other place of a good record is in every kept record. */
function mayLack(kind: Kind, edition: Edition, pattern: string): boolean {
  if (kind === 'roster') {
    if (pattern === 'equipmentIds') return edition !== 'kt24';
    if (pattern === 'settings' || pattern === 'settings.pointsLimit') return edition !== 'kt18';
    return ['id', 'schemaVersion', 'createdAt', 'updatedAt', 'notes', 'operatives.#.uid', 'operatives.#.name', 'operatives.#.specialism', 'operatives.#.level', 'operatives.#.notes',
      'operatives.#.xp', 'operatives.#.rested', 'operatives.#.sitsOut', 'keyword', 'campaign', 'campaign.requisition', 'campaign.assets', 'campaign.equipmentNotes', 'campaign.notes', 'campaign.settledGames'].includes(pattern);
  }
  if (kind === 'game') {
    if (pattern === 'meta') return edition !== 'kt24';
    if (pattern.startsWith('meta.') && OWN_META[edition].includes(pattern.slice(5))) return false;
    if (/^(meta|sides\.#\.vp|sides\.#\.ployUsage|sides\.#\.ployCount)\.[^.]+$/.test(pattern)) return true;
    const state = /^operatives\.#\.(order|counteracted|killOpIgnored|shaken|readied|fleshWounds|specialism|notes|weaponIds|equipmentIds|injury)$/.exec(pattern)?.[1];
    if (state) return !OWN_STATES[edition].includes(state);
    return ['schemaVersion', 'createdAt', 'operatives.#.uid', 'sides.#.rosterId', 'sides.#.packId', 'sides.#.teamId', 'sides.#.teamName', 'sides.#.equipmentIds', 'sides.#.broken', 'sides.#.primaryOp', 'sides.#.tacOps', 'sides.#.points', 'sides.#.ployCount'].includes(pattern);
  }
  if (pattern === 'operative.cost' || pattern === 'operative.weapons.#.cost') return edition !== 'kt18';
  if (pattern === 'operative.weapons.#.profiles.#.crit') return edition === 'kt21';
  return ['id', 'updatedAt', 'operative.stats.inv', 'operative.stats.blank', ...['options', 'specialisms', 'equipmentIds', 'max', 'baseSize', 'isLeader', 'needsReview', 'fireteamId', 'notes', 'portrait'].map((k) => `operative.${k}`),
    'operative.weapons.#.kind', 'operative.weapons.#.isDefault', ...['name', 'abilities', 'hitText', 'blank'].map((k) => `operative.weapons.#.profiles.#.${k}`),
    'operative.abilities.#.kind', 'operative.abilities.#.ap', 'operative.options.#.kind', 'operative.options.#.ap', 'operative.options.#.wounds'].includes(pattern);
}
/** The places the check mends: whatever stands there in what came in, text (or the version) stands there in what is kept. */
const MENDED: Record<Kind, string[]> = { roster: ['id', 'schemaVersion', 'createdAt', 'updatedAt', 'operatives.#.uid'], game: ['schemaVersion', 'createdAt', 'operatives.#.uid'], edit: ['id', 'updatedAt'] };
/** Places with a list of what may stand there. */
const ONE_OF: Record<string, unknown[]> = {
  'game initiative': [0, 1, null], 'game operatives.#.side': [0, 1], 'game operatives.#.order': ['engage', 'conceal'], 'game sides.#.primaryOp': ['crit', 'tac', 'kill'], 'game operatives.#.injury': ['on', 'off'],
  'game meta.cpInit': [0, 1], 'edit operative.weapons.#.type': ['ranged', 'melee'], 'roster edition': EDITIONS as unknown[], 'game edition': EDITIONS as unknown[],
};
/**
 * Numbers that may be below 0: a correction to the kill grade, what the datacard editor lets be typed (the stats and the numbers of a
 * profile, also ones it does not know), the wounds of an operative in a game, which are taken from its datacard, and requisition points.
 */
const mayBeBelow0 = (kind: Kind, pattern: string) => pattern === 'sides.#.vp.killAdjust' || (kind === 'roster' && pattern === 'campaign.requisition') || (kind === 'game' && /^operatives\.#\.(maxWounds|wounds)$/.test(pattern))
  || (kind === 'edit' && /^operative\.(stats\.[^.]+|weapons\.#\.profiles\.#\.[^.]+|options\.#\.wounds)$/.test(pattern));

/**
 * A kept record is whole: at every place where the good record it was made from holds something, it holds something of the same kind,
 * or the place is one a record may lack. `good` is the record before it was damaged, `kept` what the check gave back.
 */
function whole(kind: Kind, edition: Edition, good: unknown, kept: unknown, path: (string | number)[], where: string): void {
  const pattern = patternOf(path);
  const at = `${where}\n  at ${pattern}: ${JSON.stringify(kept)?.slice(0, 80)}`;
  if (MENDED[kind].includes(pattern)) return void assert.ok(typeof kept === 'string' || (pattern === 'schemaVersion' && kept === 1), at);
  if (kept === undefined) return void assert.ok(mayLack(kind, edition, pattern), `${at}\n  is not there`);
  const allowed = ONE_OF[`${kind} ${pattern}`];
  if (allowed) return void assert.ok(allowed.includes(kept), at);
  if (kind === 'edit' && pattern === 'operative.weapons.#.profiles.#.range') return void assert.ok(kept === null || (typeof kept === 'number' && Number.isFinite(kept)), at);
  if (Array.isArray(good)) {
    assert.ok(Array.isArray(kept), at);
    // An entry may be gone or there twice, and the record is another, whole one: each entry that is there is as an entry of the good list
    if (good.length) Array.from(kept as unknown[], (v, i) => whole(kind, edition, good[i] ?? good[0], v ?? null, [...path, i], where));
    return;
  }
  if (isObject(good)) {
    assert.ok(isObject(kept), at);
    for (const k of Object.keys(good)) whole(kind, edition, good[k], kept[k], [...path, k], where);
    return;
  }
  if (good === undefined) return; // a field that is there and `undefined` says nothing about its kind
  assert.equal(kept === null ? 'null' : typeof kept, good === null ? 'null' : typeof good, at);
  if (typeof kept === 'number') {
    assert.ok(Number.isFinite(kept), at);
    if (!mayBeBelow0(kind, pattern)) assert.ok(kept >= 0, `${at}\n  is below 0`);
  }
}

/** Good records of one edition: a roster with everything an operative can hold, a game at four moments with every state, and cards with everything a card can hold. */
function goodRecords(edition: Edition): [Kind, Rec][] {
  const team = SAMPLE[edition];
  // Under a pack id that says its edition, as the app's own packs have, so that the edition can be asked too
  const packId = `${edition}-sample`;
  const worked = roster(team, {
    packId, notes: 'For Friday', equipmentIds: ['e1'], settings: { pointsLimit: 125 },
    operatives: [op(team, { name: 'Vael', specialism: 'Leader', level: 2, weaponIds: ['w1', 'w2'], equipmentIds: ['e2'], notes: 'Painted' }), op(team, { uid: 'u2', weaponIds: ['w1'] })],
  });
  if (edition === 'kt21') {
    Object.assign(worked, { keyword: 'SALVAGE', campaign: { requisition: 4, assets: 'A workshop', equipmentNotes: '2 grenades', notes: '1 of 3', settledGames: ['match_1', 'match_2'] } });
    Object.assign((worked.operatives as Rec[])[0], { xp: 7, rested: 1, sitsOut: true });
  }
  const cards = [FULL[edition], ...(team.operatives as AnyOperative[])];
  const edits = cards.map((o, n): [Kind, Rec] => ['edit', { id: `${packId}/${team.id}/${o.id}-${n}`, packId, teamId: team.id, operative: { ...o, id: `${o.id}-${n}` }, updatedAt: DAY2 }]);
  return [['roster', worked], ...played(edition, team, packId).map((m): [Kind, Rec] => ['game', m as unknown as Rec]), ...edits];
}
const CHECK: Record<Kind, (x: Rec) => unknown> = {
  roster: (x) => migrateRoster(asRoster(x)), game: (x) => migrateMatch(asGame(x)), edit: (x) => migrateOverride(asEdit(x)),
};
const TABLE: Record<Kind, 'rosters' | 'matches' | 'overrides'> = { roster: 'rosters', game: 'matches', edit: 'overrides' };

/** The copy at the same path as `holder` in `from`, found again in `to`. */
function pathsOf(x: unknown, path: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] {
  if (Array.isArray(x)) x.forEach((v, i) => { out.push([...path, i]); pathsOf(v, [...path, i], out); });
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { out.push([...path, k]); pathsOf(v, [...path, k], out); }
  return out;
}
const holderAt = (x: unknown, path: (string | number)[]): Rec | unknown[] => path.slice(0, -1).reduce((o, k) => (o as Rec)[k as string], x) as Rec | unknown[];

test('saved records: every place of good records damaged by rule, and 6,000 damaged at random: what is kept is whole, and is what came in', async (t) => {
  const count = { damaged: 0, kept: 0, refused: 0, asItWas: 0, restores: 0 };
  const byKind: Record<Kind, { kept: number; refused: number }> = { roster: { kept: 0, refused: 0 }, game: { kept: 0, refused: 0 }, edit: { kept: 0, refused: 0 } };
  /** Puts one damaged record through its check, as the device and as a file holds it, and asks everything of what is kept. */
  const ask = (kind: Kind, edition: Edition, good: Rec, spoilt: Rec, where: string): void => {
    count.damaged++;
    for (const held of [spoilt, fromFile(spoilt)]) {
      const copy = structuredClone(held);
      let kept: Rec;
      try {
        kept = CHECK[kind](frozen(held)) as Rec;
      } catch (e) {
        assert.ok(e instanceof MigrationError, `${where}: ${String(e)}`); // refused in its own words, never a crash
        count.refused++;
        byKind[kind].refused++;
        continue;
      }
      const said = `${where}\n  ${JSON.stringify(held)?.slice(0, 400)}`;
      count.kept++;
      byKind[kind].kept++;
      if (JSON.stringify(kept) === JSON.stringify(copy)) count.asItWas++;
      assert.deepEqual(atTable(kind, kept), atTable(kind, copy), said); // nothing filled in, nothing dropped, nothing changed
      whole(kind, edition, good, kept, [], said); // and nothing a player reads is missing or of another kind
      assert.deepEqual(CHECK[kind](structuredClone(kept)), kept, said); // a second check changes nothing more
      if (kind !== 'game') continue;
      // And the rules count with a game that is kept: no throw, and no CP, VP, wounds or number of rounds that is not a number
      const rs = ruleset(edition);
      let m = asGame(kept);
      for (const o of m.operatives.slice(0, 2)) m = rs.applyDamage(m, o.uid, 1);
      for (let i = 0; i < 8; i++) m = rs.nextPhase(m);
      if (edition === 'kt24') m = kt24SetInitiative(m, 0);
      sound([m.turn, kt18Rounds(m), m.sides.map((s) => s.cp), rs.totalVp(m, 0), rs.totalVp(m, 1), m.operatives.map((o) => [o.wounds, o.maxWounds])], said);
      // No model is gone and none is there twice: each side has the operatives it started with
      for (const s of [0, 1]) assert.equal(asGame(kept).operatives.filter((o) => o.side === s && !o.killOpIgnored).length, asGame(kept).sides[s].startingOperatives, said);
    }
  };
  const roll = dice(SEED);
  for (const edition of EDITIONS) {
    const good = goodRecords(edition);
    for (const [kind, record] of good) {
      assert.deepEqual(CHECK[kind](structuredClone(record)), record, `${edition}: a good ${kind}`);
      whole(kind, edition, record, record, [], `${edition}: a good ${kind}`);
      // By rule: every place, at every depth, damaged in every way there is
      for (const path of pathsOf(record)) {
        const value = (holderAt(record, path) as Rec)[path.at(-1) as string];
        const ways = damages(value, typeof path.at(-1) === 'number');
        ways.forEach((damage, n) => {
          const spoilt = structuredClone(record);
          damage(holderAt(spoilt, path), path.at(-1)!);
          ask(kind, edition, record, spoilt, `${edition} ${kind}, ${patternOf(path)}, damage ${n}`);
        });
      }
    }
    // At random: one to three places of one record damaged at once, and each put into a file that is restored over the whole record
    for (let trial = 0; trial < 2000; trial++) {
      const [kind, record] = good[roll(good.length)];
      const spoilt = structuredClone(record);
      for (let n = 1 + roll(3); n > 0; n--) {
        const all = places(spoilt);
        const [holder, key] = all[roll(all.length)];
        const ways = damages((holder as Rec)[key as string], Array.isArray(holder));
        ways[roll(ways.length)](holder, key);
      }
      const where = `${edition}, trial ${trial}, ${kind}`;
      ask(kind, edition, record, spoilt, where);
      if (trial % 4) continue;
      const table = device[TABLE[kind]];
      table.clear();
      table.set(record.id, record);
      const text = JSON.stringify(backup({ [TABLE[kind]]: [spoilt] }));
      let checked: Rec | undefined;
      try { checked = CHECK[kind](fromFile(spoilt)) as Rec; } catch { /* refused */ }
      let message: string;
      try {
        message = await restore(null, text);
      } catch (e) {
        // The whole file is refused when the record says it is of a newer version: nothing is stored then
        assert.ok(e instanceof NewerVersionError, `${where}: ${String(e)}`);
        assert.equal(table.get(record.id), record, where);
        continue;
      }
      count.restores++;
      const left = /Left out, because damaged/.test(message);
      assert.equal(left, !checked?.id, `${where}: ${message}`);
      // What is on the device afterwards under the record's id: the whole record, untouched, or the copy that passed its check
      if (left || checked?.id !== record.id) assert.equal(table.get(record.id), record, `${where}: the record on the device is as it was`);
      else assert.deepEqual(table.get(record.id), checked, where);
    }
  }
  t.diagnostic(`seed ${SEED}: ${count.damaged} damaged records, each as the device and as a file holds it; ${count.kept} kept (${count.asItWas} of them as they came in), ${count.refused} refused; ${count.restores} restored over the whole record`);
  t.diagnostic(`rosters ${byKind.roster.kept} kept, ${byKind.roster.refused} refused; games ${byKind.game.kept} kept, ${byKind.game.refused} refused; datacard edits ${byKind.edit.kept} kept, ${byKind.edit.refused} refused`);
  assert.equal(count.kept + count.refused, 2 * count.damaged);
  assert.ok(count.damaged > 20000 && count.kept > 3000 && count.refused > 20000 && count.kept > count.asItWas, JSON.stringify(count));
  for (const t of Object.values(device)) t.clear();
});
