// The places a Kill Team 2021 roster and game have for what only the old pages hold (WP-163). Nothing writes or shows them yet, so these
// tests stand in for the packages that will: a place that a build drops, mends or mistakes for damage would lose somebody's campaign.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from './fixtures/browser.ts';
import { draw, parse, words } from './fixtures/draw.ts';
import { newMatch, updateSide } from '../src/core/match.ts';
import { migrateMatch, migrateRoster } from '../src/core/migrations.ts';
import type { MatchState, Roster } from '../src/core/types.ts';
import { SAMPLE_KT21 } from '../src/data/samples.ts';
import { kt21 } from '../src/rulesets/kt21/index.ts';

type Rec = Record<string, unknown>;
const old = JSON.parse(readFileSync(new URL('./fixtures/ktdash21-db.json', import.meta.url), 'utf8')) as Record<'rosters' | 'operatives' | 'tacops', Rec[]>;

/** Every field the old pages store, and where the app has it. In brackets: it has none, and why. */
const PLACE: Record<'rosters' | 'operatives' | 'tacops', Record<string, string>> = {
  rosters: {
    rosterid: 'id', rostername: 'name', factionid: 'teamId', killteamid: 'teamId', notes: 'notes', createddate: 'createdAt',
    keyword: 'keyword', reqpts: 'campaign.requisition', stratnotes: 'campaign.assets', eqnotes: 'campaign.equipmentNotes', specopnotes: 'campaign.notes',
    TP: 'game: turn', CP: 'game: cp', VP: 'game: vp.start', RP: 'game: points', ployids: 'game: ployUsage',
    seq: '(the list goes by updatedAt; the copy gives the dates in the old order)', hascustomportrait: '(photos stay behind, M34)', portraitcopyok: '(photos stay behind, M34)',
    userid: '(always "local")', eqids: '(always empty)', tacopids: '(always empty)',
  },
  operatives: {
    rosteropid: 'uid', rosterid: '(it stands in its roster)', seq: '(its place in the list)', opname: 'name', factionid: 'typeId', killteamid: 'typeId', fireteamid: 'typeId', opid: 'typeId',
    wepids: 'weaponIds', eqids: 'equipmentIds', notes: 'notes', specialism: 'specialism', xp: 'xp', rested: 'rested', hidden: 'sitsOut',
    curW: 'game: wounds', maxW: 'game: maxWounds', activated: 'game: activated', oporder: 'game: order', isinjured: '(worked out from the wounds)',
    hascustomportrait: '(photos stay behind, M34)', userid: '(always "local")',
  },
  tacops: { rosterid: '(it stands in its side)', tacopid: 'game: tacOps', revealed: 'game: tacOps', VP1: 'game: vp.tac1 to tac3', VP2: 'game: vp.tac1 to tac3', userid: '(always "local")' },
};
const list = (ids: unknown) => String(ids).split(',').filter(Boolean);
/** An old roster in the app's places, by the plainest rules. Not the copy tool: that one is a package of its own. */
const moved = (r: Rec): Roster => ({
  id: `kt21-${r.rosterid}`, edition: 'kt21', schemaVersion: 1, name: String(r.rostername), packId: 'kt21-ktdash', teamId: `${r.factionid}-${r.killteamid}`, equipmentIds: [], settings: {},
  operatives: old.operatives.filter((o) => o.rosterid === r.rosterid).sort((a, b) => Number(a.seq) - Number(b.seq)).map((o) => ({
    uid: `kt21-${o.rosteropid}`, typeId: `${o.fireteamid}-${o.opid}`, name: String(o.opname), weaponIds: list(o.wepids), equipmentIds: list(o.eqids), specialism: String(o.specialism),
    xp: Number(o.xp), rested: Number(o.rested), sitsOut: o.hidden === 1, notes: String(o.notes),
  })),
  notes: String(r.notes), keyword: String(r.keyword),
  campaign: { requisition: Number(r.reqpts), assets: String(r.stratnotes), equipmentNotes: String(r.eqnotes), notes: String(r.specopnotes), settledGames: [] },
  createdAt: String(r.createddate), updatedAt: String(r.createddate),
});
const text = (x: unknown) => JSON.stringify(x);

/** A Kill Team 2021 game with everything in its places. */
function game(): MatchState {
  const r = { operatives: [kt21.newRosterOperative(SAMPLE_KT21.operatives[0], SAMPLE_KT21), kt21.newRosterOperative(SAMPLE_KT21.operatives[1], SAMPLE_KT21)] } as Roster;
  let m = newMatch('kt21', 'Friday', kt21.phases);
  m = kt21.nextPhase(kt21.startMatch({ ...m, operatives: kt21.matchOperatives(r, SAMPLE_KT21, 0) }, [SAMPLE_KT21, undefined]));
  m = updateSide(m, 0, (s) => ({ ...s, tacOps: [{ id: 'T1', revealed: true }, { id: 'T2', revealed: false }], points: 10, ployCount: { 'S-1': 2 } }));
  return { ...m, operatives: m.operatives.map((o, i) => ({ ...o, injury: i ? 'off' : 'on' })) };
}

test('places: every field the old Kill Team 2021 pages store has one in the app, or a reason for having none', () => {
  for (const kind of ['rosters', 'operatives', 'tacops'] as const) {
    const fields = new Set(old[kind].flatMap((x) => Object.keys(x)));
    assert.deepEqual([...fields].sort(), Object.keys(PLACE[kind]).sort(), kind);
  }
  for (const r of old.rosters) assert.deepEqual([r.userid, r.eqids, r.tacopids], ['local', '', '']);
});

test('places: the 56 made-up old rosters stand in them whole, and pass the check as they are, from the device and from a file', () => {
  const seen = { xp: 0, rested: 0, sitsOut: 0, keyword: 0, requisition: 0, assets: 0, equipmentNotes: 0, notes: 0 };
  for (const r of old.rosters) {
    const mine = moved(r);
    for (const held of [mine, JSON.parse(text(mine)) as Roster]) assert.equal(text(migrateRoster(held)), text(held), mine.name);
    for (const o of mine.operatives) for (const k of ['xp', 'rested', 'sitsOut'] as const) if (o[k]) seen[k]++;
    if (mine.keyword) seen.keyword++;
    for (const k of ['requisition', 'assets', 'equipmentNotes', 'notes'] as const) if (mine.campaign![k]) seen[k]++;
  }
  // So that the store really fills each place: counted in the file on 31 Dec 2026
  assert.deepEqual([old.rosters.length, old.operatives.length], [56, 723]);
  assert.deepEqual(seen, { xp: 712, rested: 523, sitsOut: 91, keyword: 29, requisition: 46, assets: 19, equipmentNotes: 18, notes: 18 });
});

test('places: requisition below 0, which the old page lets be tapped, is whole and not damage', () => {
  const r = { ...moved(old.rosters[0]), campaign: { requisition: -2 } };
  assert.equal(text(migrateRoster(r)), text(r));
});

const { db } = await load<{ db: { transaction: unknown; rosters: Rec; matches: Rec; overrides: Rec; schemes: Rec } }>('core/db.ts');
const { exportBackup, restoreBackup, updateRoster } = await load<{
  exportBackup: () => Promise<Rec>; restoreBackup: (f: File) => Promise<string>; updateRoster: (id: string, fn: (r: Roster) => Roster) => Promise<boolean>;
}>('data/packs.ts');
const { useMatch } = await load<{ useMatch: { getState: () => {
  match: MatchState | null; missing: string | null; unsaved: boolean; load: (id: string) => Promise<void>; start: (m: MatchState) => Promise<void>; close: () => void; apply: (fn: (m: MatchState) => MatchState) => void;
}; setState: (s: Rec) => void } }>('store/matchStore.ts');
const { useApp } = await load<{ useApp: { setState: (s: Rec) => void } }>('store/appStore.ts');
const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => { local.set(k, v); } } });
/** What the database holds. Node has none. */
const device: Record<string, Map<string, Rec>> = {};
db.transaction = async (...args: unknown[]) => { await (args.at(-1) as () => Promise<void>)(); };
for (const name of ['rosters', 'matches', 'overrides', 'schemes'] as const) {
  const rows = (device[name] = new Map<string, Rec>());
  Object.assign(db[name], {
    toArray: async () => structuredClone([...rows.values()]), get: async (id: string) => structuredClone(rows.get(id)),
    put: async (x: Rec) => { rows.set(x.id as string, structuredClone(x)); }, bulkPut: async (xs: Rec[]) => { for (const x of xs) rows.set(x.id as string, structuredClone(x)); },
  });
}

test('places: a backup file carries them, and an edit of anything else leaves them alone', async () => {
  const r = moved(old.rosters[3]);
  const m = game();
  device.rosters.set(r.id, r as unknown as Rec);
  device.matches.set(m.id, m as unknown as Rec);
  const file = JSON.stringify(await exportBackup());
  for (const rows of Object.values(device)) rows.clear();
  assert.match(await restoreBackup(new File([file], 'backup.json')), /^Restored 1 rosters, 1 games/);
  assert.equal(text(device.rosters.get(r.id)), text(r));
  assert.equal(text(device.matches.get(m.id)), text(m));
  await updateRoster(r.id, (x) => ({ ...x, operatives: x.operatives.map((o, i) => (i ? o : { ...o, notes: 'Painted' })) }));
  const after = device.rosters.get(r.id) as unknown as Roster;
  assert.equal(text({ ...after, updatedAt: '', operatives: after.operatives.map((o) => ({ ...o, notes: '' })) }), text({ ...r, updatedAt: '', operatives: r.operatives.map((o) => ({ ...o, notes: '' })) }));
  await useMatch.getState().load(m.id);
  useMatch.getState().apply((x) => kt21.applyDamage(x, x.operatives[0].uid, 1));
  await new Promise((done) => { setTimeout(done, 5); });
  const now = device.matches.get(m.id) as unknown as MatchState;
  assert.equal(text([now.sides, now.operatives.map((o) => o.injury)]), text([m.sides, ['on', 'off']]));
  assert.equal(text(migrateMatch(now)), text(now));
  useMatch.getState().close();
});

test('a game the browser does not give out: the page says so and nothing is lost', async () => {
  const gives = db.matches.get;
  const m = game();
  device.matches.set(m.id, m as unknown as Rec);
  const store = () => useMatch.getState();
  const failing = async () => { throw new Error('The storage was closed.'); };
  // With no game on screen: not "Loading" for ever, but a stand-in that throws the reason, and the page shows it with its ways out
  db.matches.get = failing;
  await store().load(m.id);
  assert.deepEqual([store().match?.id, store().missing, store().match?.edition], [m.id, null, undefined]);
  assert.throws(() => store().match!.sides, { message: 'The storage was closed.' });
  store().apply((x) => ({ ...x, title: 'Changed' }));
  await new Promise((done) => { setTimeout(done, 5); });
  assert.equal(text(device.matches.get(m.id)), text(m), 'nothing is written over it');
  // "Saved Games" on that page, and the same game again: it is read anew. The Dashboard asks only for a game that the store does not have
  db.matches.get = gives;
  useApp.setState({ route: { edition: 'kt21', page: 'dashboard' } });
  assert.equal(store().match, null);
  await store().load(m.id);
  assert.equal(text(store().match), text(m));
  // The game on screen stays when it cannot be read again, and so does one that is not stored: it is the only copy
  const shown = store().match;
  useApp.setState({ route: { edition: 'kt21', page: 'rosters' } });
  assert.equal(store().match, shown, 'a whole game stays when the page changes');
  db.matches.get = failing;
  await assert.rejects(store().load(m.id), { message: 'The storage was closed.' });
  assert.equal(store().match, shown);
  useMatch.setState({ unsaved: true });
  await store().load('match_other'); // no message: its page says it (WP-156, unsaved-game.test.ts)
  assert.deepEqual([store().match === shown, store().unsaved], [true, true]);
  db.matches.get = gives;
  useMatch.setState({ unsaved: false });
  store().close();
});

test('the page for what cannot be read says only what the app knows: it has deleted nothing, and Reload comes first', async () => {
  const { PageError } = await load<Record<string, unknown>>('ui/components/ErrorBoundary.tsx');
  const said = words(parse(draw(PageError, { error: new Error('The storage was closed.'), rosters: '#r', backup: '#b', games: '#g' })));
  assert.ok(said.includes('Something in it could not be read. This app has not deleted anything. Try Reload first.'), said); // his words, M379
  assert.ok(!said.includes('still on this device'), 'when the browser itself fails, the app cannot know that');
  for (const w of ['Saved Games', 'My Rosters', 'Backup', 'Reload', 'The storage was closed.']) assert.ok(said.includes(w), w);
});

test('a failing read never takes the page of a game that was asked for or started after it', async () => {
  const gives = db.matches.get;
  const [a, b] = [game(), game()];
  const store = () => useMatch.getState();
  const told = { message: 'The storage was closed.' }; // as before WP-163: main.tsx shows it
  for (const whole of [true, false]) {
    store().close();
    db.matches.get = async (id: string) => {
      await new Promise((done) => { setTimeout(done, id === a.id ? 2 : 20); });
      if (id === a.id || !whole) throw new Error('The storage was closed.');
      return structuredClone(b);
    };
    const first = assert.rejects(store().load(a.id), told);
    await store().load(b.id);
    await first;
    assert.deepEqual([store().match?.id, store().match?.edition], [b.id, whole ? 'kt21' : undefined]);
  }
  store().close();
  const late = assert.rejects(store().load(a.id), told);
  await store().start(b);
  await late;
  assert.equal(store().match, b);
  db.matches.get = gives;
  store().close();
});
