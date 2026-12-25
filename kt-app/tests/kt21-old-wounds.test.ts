// An operative saved before 23 December 2026 has no maximum Wounds (maxW). A card whose Wounds were corrected since then keeps the
// number of that day as `oldW` in data/kt21.js, and settleWounds (js/app.js) counts the lost Wounds from it.
// tests/fixtures/kt21-old-wounds.json: the Wounds of every card on that day (commit 138c000).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { type Browser, type Store, browser, frozen, read, stored, visit } from './fixtures/old-pages.ts';

interface Op { rosterid: string; rosteropid: string; opid: string; W: string | number; curW: number; maxW?: number; isinjured: number; M: string; weapons: { profiles: { BS: string }[] }[] }
interface Roster { rosterid: string; operatives: Op[] }
interface Scope { MODE: string; currentuser: object; settings: Record<string, string>; replacePlaceholders(json: string): string; dashboardroster: Roster; loadDashboardStats(r: Roster): void; applyEqMods(r: Roster): void; updateOpW(op: Op, inc: number): void }

const APP = new vm.Script(read('js/app.js'), { filename: 'OLD/js/app.js' });
/** A page of the old site with its real controller; what it saves goes through js/local-api.js into the browser's store. */
function open(b: Browser, mode: 'Dashboard' | 'MyRoster', mods = 'y') {
  const page = visit(b) as unknown as Record<string, unknown> & { KTLocal: { installJQuery(jq: object): void; getRoster(rid: string, withTeam: boolean): Roster } };
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const $ = Object.assign(() => chain, { ajax: () => assert.fail('left the page'), Deferred: () => ({ promise: (o: object) => o }) });
  page.KTLocal.installJQuery($);
  let controller: ((...args: unknown[]) => void) | undefined;
  Object.assign(page, { angular: { module: () => ({ controller: (_: string, fn: typeof controller) => { controller = fn; return chain; } }) }, $, toast: () => {}, GetQS: () => null, navigator: {}, setInterval: () => {} });
  APP.runInContext(page as vm.Context);
  const scope = {} as Scope;
  controller!(scope, {}, { get: () => ({ then: () => ({ catch: () => {} }) }) });
  Object.assign(scope, { currentuser: { userid: 'local' }, MODE: mode });
  scope.settings.applyeqmods = mods;
  const roster = JSON.parse(scope.replacePlaceholders(JSON.stringify(page.KTLocal.getRoster('R1', true)))) as Roster;
  scope.dashboardroster = roster;
  b.written.length = 0; // the controller stores its settings at the start
  if (mode === 'Dashboard') scope.loadDashboardStats(roster); else scope.applyEqMods(roster);
  return { scope, op: roster.operatives[0], shows: () => `${roster.operatives[0].curW}/${roster.operatives[0].W}` };
}

const SPANNER = ['ORK', 'GSK', 'SPE', 'SPN'], LEADER = ['TYR', 'BC', 'NH', 'LDR'], SAME = ['ORK', 'GSK', 'BOY', 'BN'];
const RESILIENT = 'BH-STA-RES'; // +2 Wounds
/** A roster of one operative, as the site saved it. Without `maxW`: by a version from before 23 December 2026. */
function saved([factionid, killteamid, fireteamid, opid]: string[], curW: number, more: { eqids?: string; maxW?: number; wepids?: string; isinjured?: number } = {}): Browser {
  const { rosters, operatives } = frozen();
  const { maxW: _, ...op } = operatives[0];
  return browser({
    app: 'ktdash-offline-kt21', version: 1, tacops: [],
    rosters: [{ ...rosters[0], rosterid: 'R1', factionid, killteamid, ployids: '' }],
    operatives: [{ ...op, rosterid: 'R1', rosteropid: 'O1', factionid, killteamid, fireteamid, opid, wepids: '', eqids: '', isinjured: 0, curW, ...more }],
  } as unknown as Store);
}

/** [card, Wounds saved, shown, injured] */
const OLD: [string[], number, string, number][] = [
  [SPANNER, 10, '11/11', 0], [SPANNER, 9, '10/11', 0], [SPANNER, 5, '6/11', 0], [SPANNER, 4, '5/11', 1], [SPANNER, 1, '2/11', 1], [SPANNER, 0, '0/11', 1],
  [LEADER, 7, '8/8', 0], [LEADER, 6, '7/8', 0], [LEADER, 4, '5/8', 0], [LEADER, 3, '4/8', 0], [LEADER, 2, '3/8', 1], [LEADER, 0, '0/8', 1],
];

test('kt21 old wounds: saved without a maximum, a corrected card shows the lost Wounds of that day, on every page', () => {
  for (const [card, curW, shown, injured] of OLD) {
    const who = `${card[3]} saved with ${curW}`;
    const dash = open(saved(card, curW), 'Dashboard');
    assert.deepEqual([dash.shows(), dash.op.isinjured], [shown, injured], who);
    const b = saved(card, curW);
    assert.equal(open(b, 'MyRoster').shows(), shown, `${who}, roster page`);
    assert.deepEqual(b.written, [], `${who}: the roster page writes nothing`);
  }
});

test('kt21 old wounds: a later correction that takes Wounds away is counted the same way', () => {
  for (const [curW, shown] of [[13, '11/11'], [12, '10/11'], [6, '4/11'], [1, '1/11'], [0, '0/11']] as const) {
    const { scope, op, shows } = open(saved(SAME, curW), 'Dashboard');
    Object.assign((op as unknown as { baseoperative: object }).baseoperative, { W: '11', oldW: '13' });
    Object.assign(op, { curW, maxW: undefined });
    scope.applyEqMods(scope.dashboardroster);
    assert.equal(shows(), shown, `saved with ${curW} of 13, the card now has 11`);
  }
});

test('kt21 old wounds: an injured mark that was wrong is gone, with its shorter Move and worse hits', () => {
  const card = (curW: number) => {
    const { op } = open(saved(SPANNER, curW, { wepids: 'KMB' }), 'Dashboard');
    assert.equal(op.weapons.length, 1);
    return [op.M, op.weapons[0].profiles[0].BS];
  };
  const healthy = card(10);
  assert.deepEqual(card(5), healthy);
  card(4).forEach((shown, i) => assert.notEqual(shown, healthy[i]));
});

test('kt21 old wounds: an item that adds Wounds counts on top, and with item effects off it does not', () => {
  for (const [card, curW, on, off] of [[SPANNER, 10, '13/13', '11/11'], [SPANNER, 11, '12/13', '11/11'], [SPANNER, 12, '13/13', '11/11'], [SPANNER, 6, '7/13', '7/11'], [LEADER, 7, '10/10', '8/8'], [LEADER, 0, '0/10', '0/8']] as const) {
    assert.equal(open(saved([...card], curW, { eqids: RESILIENT }), 'Dashboard').shows(), on, `${card[3]} ${curW}`);
    assert.equal(open(saved([...card], curW, { eqids: RESILIENT }), 'Dashboard', 'n').shows(), off, `${card[3]} ${curW}, off`);
  }
});

test('kt21 old wounds: the Dashboard saves the right numbers once, with the injured mark that belongs to them, and the next visit agrees', () => {
  const b = saved(SPANNER, 9);
  const before = stored(b);
  open(b, 'Dashboard');
  assert.deepEqual(b.written, ['ktdash21.db']);
  assert.deepEqual(stored(b), { ...before, operatives: [{ ...before.operatives[0], curW: 10, maxW: 11 }] });
  assert.equal(open(b, 'Dashboard').shows(), '10/11');
  assert.deepEqual(b.written, [], 'the second visit writes nothing');
  const mark = saved(LEADER, 3, { isinjured: 1 }); // 3 of 7 was injured, and the old site stored the mark
  open(mark, 'Dashboard');
  assert.deepEqual(stored(mark).operatives.map((o) => [o.curW, o.maxW, o.isinjured]), [[4, 8, 0]], 'the wrong mark goes with it');
  const down = saved(SPANNER, 0);
  open(down, 'Dashboard');
  assert.deepEqual(down.written, [], 'out of action: nothing to put right');
});

test('kt21 old wounds: a tap works from the right number', () => {
  const b = saved(LEADER, 6);
  const { scope, op, shows } = open(b, 'Dashboard');
  scope.updateOpW(op, -1);
  assert.equal(shows(), '6/8');
  assert.deepEqual(stored(b).operatives.map((o) => [o.curW, o.maxW]), [[6, 8]]);
});

test('kt21 old wounds: whoever has a maximum, and every card that was not corrected, stays as it was', () => {
  for (const [card, curW, maxW, shown] of [[SPANNER, 10, 11, '10/11'], [SPANNER, 10, 10, '11/11'], [LEADER, 7, 8, '7/8']] as const) {
    assert.equal(open(saved([...card], curW, { maxW }), 'Dashboard').shows(), shown);
  }
  for (const curW of [13, 7, 6, 0]) {
    const b = saved(SAME, curW);
    assert.equal(open(b, 'Dashboard').shows(), `${curW}/13`);
    assert.deepEqual(b.written, []);
  }
});

test('kt21 old wounds: every card whose Wounds are not those of 23 December 2026 has them as oldW, and no other card has an oldW', () => {
  const then = new Map(Object.entries(JSON.parse(read('kt-app/tests/fixtures/kt21-old-wounds.json')) as Record<string, string>).flatMap(([w, ids]) => ids.split(' ').map((id) => [id, w] as const)));
  assert.equal(then.size, 553);
  type Card = { opid: string; W: string; oldW?: string };
  const data = (visit(browser()) as unknown as { KT21DATA: { killteams: { factionid: string; killteamid: string; fireteams: { fireteamid: string; operatives: Card[] }[] }[] } }).KT21DATA;
  const cards = [...data.killteams].flatMap((k) => [...k.fireteams].flatMap((f) => [...f.operatives].map((o) => ({ id: `${k.factionid}/${k.killteamid}/${f.fireteamid}/${o.opid}`, W: o.W, oldW: o.oldW }))));
  const wrong = cards.filter(({ id, W, oldW }) => oldW !== (then.has(id) && then.get(id) !== W ? then.get(id) : undefined))
    .map(({ id, W, oldW }) => `${id}: W ${W}, oldW ${oldW}; on 23 December 2026 its Wounds were ${then.get(id)}`);
  assert.deepEqual(wrong, [], 'a data package that changes W writes the Wounds of 23 December 2026 beside it as oldW, or rosters saved before that day show the wrong Wounds. An oldW never changes again; it goes only when W is back at that number');
});
