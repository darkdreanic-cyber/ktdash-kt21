// The old Kill Team 2021 game screen (dashboard.html): a tick on the opponent's Ploys tab is the opponent's, never yours.
// The page's own scripts run here with the real data, and the condition and the call are taken from the page as they stand in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Op { rosteropid: string; opname: string; curW: number; activated: number; oporder: string; abilities: { title: string }[] }
interface Ploy { ployid: string; ployname: string; active?: boolean }
interface Roster { rosterid: string; CP: number; TP: number; VP: number; ployids: string; operatives: Op[]; killteam: { ploys: { strat: Ploy[]; tac: Ploy[] } } }
interface Side { rosterid: string; TP: number; CP: number; ployids: string; activated: string[] }
interface Note { rosterid: string; TP: number; CP: number; text: string; since: number; back?: Side[] | null }
interface Tap { detail: number; timeStamp: number; clientX: number; clientY: number; preventDefault(): void; stopPropagation(): void }
interface Scope {
  turnnote?: Note | null; turnNoteStands(n?: Note | null): boolean; undoTurn(n: Note | null | undefined, e: Tap): void; tapTurnNote(n: Note | null | undefined, e: Tap): void;
  updateVP(inc: number, roster: Roster): void; updateOpW(op: Op, inc: number): void; setOperativeOrder(op: Op, order: string): void;
  dashboardroster: Roster; dashboardopponentroster: Roster; dashboardopponentrosterid: string;
  initDashboard(rid: string): void; selectDashOpponent(): void; refreshDashOpponent(): void; updateTP(inc: number, roster: Roster): void;
  updateCP(inc: number, roster: Roster): void; commitRosterOp(op: Op): void; toggleStratPloy(roster: Roster, ploy: Ploy, active: boolean): void; selectDashboardRoster(roster: Roster): void; currentuser: { rosters: Roster[] }; settings: Record<string, string>;
}

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const html = read('dashboard.html');
function part(from: string, to: string) {
  const a = html.indexOf(from);
  const b = html.indexOf(to, a);
  assert.ok(a > 0 && b > a, `${from} ... ${to}`);
  return html.slice(a, b);
}
const pane = part('id="opponentploys"', 'id="opponenteqs"');
const strat = pane.slice(0, pane.indexOf('<h3>Tactical Ploys</h3>'));
const tac = pane.slice(strat.length);

test('kt21 dashboard: the opponent\'s Strategic Ploys have one tick, and it names the opponent\'s roster', () => {
  const boxes = strat.match(/<input type="checkbox"[^\n]*?>(?= |\n)/g) ?? [];
  assert.equal(boxes.length, 1);
  assert.match(boxes[0], /ng-change="toggleStratPloy\(dashboardopponentroster, ploy, ploy\.active\)"/);
  assert.doesNotMatch(pane, /dashboardroster/, 'your own roster has no place in this tab');
  assert.match(strat, /<label class="pointer kt-dash-tick"><input type="checkbox"[^\n]*> \{\{ ploy\.ployname \}\}<\/label>/, 'the words belong to the place for a finger');
  assert.match(strat, /<div class="line-top-light kt-dash-head">\s*<h5 class="d-inline"><label class="pointer kt-dash-tick">/, 'name and CP on one centred row, as on your own side');
  assert.ok(tac.includes('dashboardopponentroster.killteam.ploys.tac') && !tac.includes('<input'), 'Tactical Ploys have no tick');
  assert.ok(!part('id="opponentdash"', '</html>').includes('toggleStratPloy(dashboardroster'));
});

const wait = () => new Promise((done) => { setTimeout(done, 20); });

/** The game screen with your roster and an opponent of the given kill teams, without AngularJS: its controller, its storage. */
async function game(mine: [string, string], theirs: [string, string], theirPloys = '') {
  const store = new Map<string, string>();
  const noop = () => { /* nothing to do */ };
  const heard: { type: string; fn: (tap: Tap) => void }[] = [], timers: { run: () => void; ms: number }[] = [];
  let controller: ((scope: unknown, root: unknown, http: unknown) => void) | undefined;
  const module: Record<string, unknown> = new Proxy({}, { get: (_, name) => (...a: unknown[]) => { if (name === 'controller') controller = a[1] as typeof controller; return module; } });
  const jq: unknown = Object.assign(() => ({ on: noop, modal: noop, hasClass: () => true }), {
    ajax: () => { throw new Error('left the page'); },
    Deferred: () => ({ promise: (o: unknown) => o, resolveWith: noop, rejectWith: noop }),
  });
  const page: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) },
    console, crypto, performance, clearTimeout, setInterval: noop, Promise, URL, Blob, Response, URLSearchParams,
    setTimeout: (run: () => void, ms: number) => { if (ms === 400 || ms === 8000) timers.push({ run, ms }); else setTimeout(run, ms); },
    addEventListener: (type: string, fn: (tap: Tap) => void) => { heard.push({ type, fn }); },
    location: { search: '', href: 'http://localhost/dashboard.html', pathname: '/dashboard.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
    navigator: {}, angular: { module: () => module }, $: jq, GetQS: () => null, toast: noop, te: noop,
  };
  page.window = page;
  page.self = page;
  vm.createContext(page);
  for (const file of ['data/kt21.js', 'js/local-api.js', 'js/app.js']) vm.runInContext(read(file), page, { filename: file });
  const local = page.KTLocal as { installJQuery(q: unknown): void; preload: { user(): void }; handle(m: string, u: string, b?: string): { body: string } };
  local.installJQuery(jq);
  local.preload.user();

  const ids = [mine, theirs].map(([factionid, killteamid], i) => {
    const rosterid = (JSON.parse(local.handle('POST', 'api/roster.php', JSON.stringify({ rostername: `R${i}`, factionid, killteamid })).body) as Roster).rosterid;
    const team = (page.KT21DATA as { killteams: { killteamid: string; fireteams: { fireteamid: string; operatives: { opid: string }[] }[] }[] }).killteams.find((t) => t.killteamid === killteamid)!;
    const ft = team.fireteams[0];
    local.handle('POST', 'api/rosteroperative.php', JSON.stringify({ rosterid, factionid, killteamid, fireteamid: ft.fireteamid, opid: ft.operatives[0].opid, opname: 'Test', wepids: '', eqids: '' }));
    return rosterid;
  });
  if (theirPloys) local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: ids[1], ployids: theirPloys }));

  const http = { get: (url: string) => Promise.resolve({ data: JSON.parse(local.handle('GET', url).body) as unknown }) };
  const scope = { $apply: noop } as unknown as Scope;
  controller!(scope, {}, http);
  scope.initDashboard(ids[0]);
  await wait();
  scope.dashboardopponentrosterid = ids[1];
  scope.selectDashOpponent();
  await wait();

  const saved = () => JSON.parse(store.get('ktdash21.db')!) as { rosters: Record<string, unknown>[]; operatives: unknown[] };
  const run = (code: string, ploy: Ploy): unknown => {
    Object.assign(page, { testScope: scope, testPloy: ploy });
    return vm.runInContext(`(function (ploy) { with (testScope) { return (${code}); } })(testPloy)`, page);
  };
  const box = strat.match(/<input type="checkbox"[^\n]*?>(?= |\n)/)![0];
  const attr = (name: string) => box.match(new RegExp(`${name}="([^"]*)"`))![1];
  return {
    scope,
    heard,
    timers,
    /** Turn plus as the page hears it: `at` is the finger's time in ms; a key has no detail. */
    plus: (at: number, detail = 1) => {
      page.event = { timeStamp: at, detail };
      scope.updateTP(1, scope.dashboardroster);
      page.event = undefined;
    },
    saved: (i: number) => saved().rosters.find((r) => r.rosterid === ids[i])!,
    all: saved,
    ids,
    store,
    local,
    boxes: () => scope.dashboardopponentroster.killteam.ploys.strat.filter((p) => run(attr('ng-if'), p)).length,
    /** A tap: the box turns, then the page's own ng-change runs. */
    tap: (ployid: string) => {
      const ploy = scope.dashboardopponentroster.killteam.ploys.strat.find((p) => p.ployid === ployid)!;
      ploy.active = !ploy.active;
      run(attr('ng-change').replace(/;$/, ''), ploy);
    },
    refresh: async () => { const old = scope.dashboardopponentroster; scope.refreshDashOpponent(); await wait(); assert.notEqual(scope.dashboardopponentroster, old, 'it was read again'); },
  };
}
// Lists made by the page's scripts are of another kind to assert: copied
const ticked = (r: Roster) => [...r.killteam.ploys.strat].filter((p) => p.active).map((p) => p.ployid);
const cards = (r: Roster) => [...r.operatives].map((op) => op.abilities.map((a) => a.title).filter((t) => t.startsWith('[SP]')).join());

for (const [name, mine] of [['the same kill team', ['IMP', 'KAS']], ['another kill team', ['AEL', 'MND']]] as [string, [string, string]][]) {
  test(`kt21 dashboard: against ${name}, a tick on the opponent's tab is saved in the opponent's roster and nowhere else`, async () => {
    const g = await game(mine, ['IMP', 'KAS']);
    assert.equal(g.scope.dashboardroster.operatives.length, 1);
    assert.equal(g.boxes(), 4, 'every Strategic Ploy of the opponent has its tick');
    const before = g.all();
    g.tap('REP');
    assert.equal(g.saved(1).ployids, 'REP');
    assert.deepEqual([ticked(g.scope.dashboardroster), cards(g.scope.dashboardroster)], [[], ['']], 'your own ploys and cards');
    assert.deepEqual(cards(g.scope.dashboardopponentroster), ['[SP] Reposition']);
    // Nothing else is stored, in either roster
    const after = g.all();
    after.rosters.find((r) => r.rosterid === g.scope.dashboardopponentroster.rosterid)!.ployids = '';
    assert.deepEqual(after, before);
    // The page reads the opponent's roster again every second
    await g.refresh();
    assert.deepEqual([ticked(g.scope.dashboardopponentroster), cards(g.scope.dashboardopponentroster)], [['REP'], ['[SP] Reposition']]);
    g.tap('EP');
    await g.refresh();
    assert.deepEqual(ticked(g.scope.dashboardopponentroster), ['EP', 'REP']);
    g.tap('REP');
    await g.refresh();
    assert.equal(g.saved(1).ployids, 'EP');
    assert.deepEqual(cards(g.scope.dashboardopponentroster), ['[SP] Elimination Pattern']);
    // Your Turn up ends the Turning Point for both sides
    g.scope.updateTP(1, g.scope.dashboardroster);
    assert.equal(g.saved(1).ployids, '');
  });
}

test('kt21 dashboard: an opponent chosen with ploys in play shows them, and choosing it saves nothing', async () => {
  const g = await game(['AEL', 'MND'], ['IMP', 'KAS'], 'R,REP');
  assert.deepEqual([ticked(g.scope.dashboardopponentroster), cards(g.scope.dashboardopponentroster)], [['REP'], ['[SP] Reposition']]);
  await g.refresh();
  assert.equal(g.saved(1).ployids, 'R,REP', 'R is no ploy: it goes with the next tick, not by looking');
  g.tap('EP');
  assert.equal(g.saved(1).ployids, 'REP,EP');
});

test('kt21 dashboard: the opponent\'s roster chosen as your own side keeps the ploys ticked for it', async () => {
  const g = await game(['AEL', 'MND'], ['IMP', 'KAS']);
  g.tap('REP');
  const { scope } = g;
  scope.selectDashboardRoster([...scope.currentuser.rosters].find((r) => r.rosterid === scope.dashboardopponentrosterid)!);
  await wait();
  assert.equal(scope.dashboardroster.rosterid, g.ids[1]);
  assert.deepEqual([ticked(scope.dashboardroster), cards(scope.dashboardroster)], [['REP'], ['[SP] Reposition']]);
  scope.updateCP(-1, scope.dashboardroster);
  assert.equal(g.saved(1).ployids, 'REP', 'a change of CP saves the whole roster');
});

// The page reads the opponent's roster again every second, and a tap may fall between asking and showing
test('kt21 dashboard: a reading asked for before a tap does not put the older ticks back over it', async () => {
  const g = await game(['AEL', 'MND'], ['IMP', 'KAS']);
  g.scope.refreshDashOpponent(); // asked, not yet shown
  g.tap('REP');
  await wait(); // the answer, older than the tap
  g.tap('EP');
  assert.equal(g.saved(1).ployids, 'REP,EP', 'the first tap is not lost');
  // A ploy taken off the same way does not come back, in a game of its own
  const h = await game(['AEL', 'MND'], ['IMP', 'KAS'], 'REP');
  h.scope.refreshDashOpponent();
  h.tap('REP');
  await wait();
  h.tap('EP');
  assert.equal(h.saved(1).ployids, 'EP', 'Reposition stays off');
  // Only that one answer is dropped: the next reading shows what is saved
  await h.refresh();
  assert.deepEqual([ticked(h.scope.dashboardopponentroster), cards(h.scope.dashboardopponentroster)], [['EP'], ['[SP] Elimination Pattern']]);
});

/** Two sides in the middle of a game: ticks, a Wound, CP, Turn and VP on both. */
async function middle(mine: [string, string], theirs: [string, string]) {
  const g = await game(mine, theirs);
  const { scope } = g;
  for (const roster of [scope.dashboardroster, scope.dashboardopponentroster]) {
    const op = roster.operatives[0];
    Object.assign(op, { activated: 1, curW: op.curW - 1, oporder: 'engage' });
    scope.commitRosterOp(op);
    const ploy = roster.killteam.ploys.strat[0];
    scope.toggleStratPloy(roster, ploy, true);
    Object.assign(roster, { CP: 5, TP: 2, VP: 3 });
    scope.updateCP(1, roster);
  }
  return g;
}
type Saved = { rosters: Record<string, unknown>[]; operatives: Record<string, unknown>[] };

for (const [name, mine] of [['the same kill team', ['IMP', 'KAS']], ['another kill team', ['AEL', 'MND']]] as [string, [string, string]][]) {
  test(`kt21 dashboard: against ${name}, Turn up takes Activated and the ploys of both sides off, and nothing else of the opponent's`, async () => {
    const g = await middle(mine, ['IMP', 'KAS']);
    const { scope, ids } = g;
    const before = g.all() as Saved;
    assert.deepEqual(before.operatives.map((o) => o.activated), [1, 1]);
    assert.deepEqual(cards(scope.dashboardopponentroster).map((c) => c !== ''), [true]);

    // Turn minus leaves every tick
    scope.updateTP(-1, scope.dashboardroster);
    assert.deepEqual((g.all() as Saved).operatives.map((o) => o.activated), [1, 1]);
    assert.notEqual(g.saved(1).ployids, '');

    scope.updateTP(1, scope.dashboardroster);
    assert.equal(scope.dashboardopponentroster.operatives[0].activated, 0, 'at once, not at the next reading');
    assert.deepEqual([ticked(scope.dashboardopponentroster), cards(scope.dashboardopponentroster), scope.dashboardopponentroster.ployids], [[], [''], ''], 'the next tick must not save an old ploy again');
    const want = structuredClone(before);
    want.operatives.forEach((o) => { o.activated = 0; });
    want.rosters.forEach((r) => { r.ployids = ''; });
    assert.equal(before.rosters.find((r) => r.rosterid === ids[0])!.TP, 2);
    assert.deepEqual(g.all(), want, 'Wounds, order, CP and VP of the opponent stay; Turn went one back and one up');
    await g.refresh();
    assert.deepEqual([scope.dashboardopponentroster.operatives[0].activated, ticked(scope.dashboardopponentroster)], [0, []]);
  });
}

test('kt21 dashboard: Turn up saves only the ticks of the opponent, never the page\'s old copy of its roster', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const op = g.scope.dashboardopponentroster.operatives[0];
  // Changed since in another tab of the browser
  g.local.handle('POST', 'api/rosteroperative.php', JSON.stringify({ rosteropid: op.rosteropid, opname: 'New name', curW: 2 }));
  g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: g.ids[1], CP: 9 }));
  g.scope.updateTP(1, g.scope.dashboardroster);
  const saved = (g.all() as Saved).operatives.find((o) => o.rosteropid === op.rosteropid)!;
  assert.deepEqual([saved.opname, saved.curW, saved.activated, g.saved(1).CP, g.saved(1).ployids], ['New name', 2, 0, 9, '']);
});

test('kt21 dashboard: Turn up without an opponent, and with the same roster on both sides', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope } = g;
  const opponent = scope.dashboardopponentroster;
  (scope as { dashboardopponentroster: Roster | null }).dashboardopponentroster = null;
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(0).ployids, g.saved(0).TP], ['', 3]);
  assert.notEqual(g.saved(1).ployids, '', 'no opponent is chosen: no other roster is touched');
  scope.dashboardopponentroster = opponent;

  // Your own roster picked as the opponent in the box "Select Opponent Roster"
  scope.dashboardopponentrosterid = g.ids[0];
  scope.selectDashOpponent();
  await wait();
  scope.updateCP(1, scope.dashboardroster);
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(0).CP, g.saved(0).TP, g.saved(0).VP], [7, 4, 3], 'the opponent\'s older copy does not win');
});

for (const [name, mine] of [['the same kill team', ['IMP', 'KAS']], ['another kill team', ['AEL', 'MND']]] as [string, [string, string]][]) {
  test(`kt21 dashboard: against ${name}, the opponent's roster chosen as your own side makes your old side the opponent, and back`, async () => {
    const g = await middle(mine, ['IMP', 'KAS']);
    const { scope, ids } = g;
    const before = g.all();
    const choose = async (id: string) => { scope.selectDashboardRoster([...scope.currentuser.rosters].find((r) => r.rosterid === id)!); await wait(); };
    const sides = () => [scope.dashboardroster.rosterid, scope.dashboardopponentroster.rosterid, scope.dashboardopponentrosterid, g.store.get('ktdash21.dashboardrosterid'), g.store.get('ktdash21.dashboardopponentrosterid')];
    assert.deepEqual(sides(), [ids[0], ids[1], ids[1], ids[0], ids[1]]);

    await choose(ids[1]);
    assert.deepEqual(sides(), [ids[1], ids[0], ids[0], ids[1], ids[0]]);
    assert.deepEqual([scope.dashboardopponentroster.CP, scope.dashboardopponentroster.operatives[0].activated, ticked(scope.dashboardopponentroster).length], [6, 1, 1]);
    await g.refresh();
    assert.equal(scope.dashboardopponentroster.rosterid, ids[0], 'the reading of every second follows');
    assert.deepEqual(g.all(), before, 'a change of sides changes no roster');

    // One phone for both players: CP of the other side, then back
    scope.updateCP(1, scope.dashboardroster);
    await choose(ids[0]);
    assert.deepEqual(sides(), [ids[0], ids[1], ids[1], ids[0], ids[1]]);
    assert.deepEqual([scope.dashboardroster.CP, scope.dashboardopponentroster.CP, g.saved(0).CP, g.saved(1).CP], [6, 7, 6, 7]);

    // The side you play already, chosen again: nothing moves
    await choose(ids[0]);
    assert.deepEqual(sides(), [ids[0], ids[1], ids[1], ids[0], ids[1]]);
  });
}

test('kt21 dashboard: a third roster chosen as your own side leaves the opponent, and without an opponent none appears', async () => {
  const g = await game(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope, ids } = g;
  const third = (JSON.parse(g.local.handle('POST', 'api/roster.php', JSON.stringify({ rostername: 'R2', factionid: 'IMP', killteamid: 'KAS' })).body) as Roster).rosterid;
  scope.selectDashboardRoster({ rosterid: third } as Roster);
  await wait();
  assert.deepEqual([scope.dashboardroster.rosterid, scope.dashboardopponentroster.rosterid, g.store.get('ktdash21.dashboardopponentrosterid')], [third, ids[1], ids[1]]);
  (scope as { dashboardopponentroster: Roster | null }).dashboardopponentroster = null;
  scope.selectDashboardRoster({ rosterid: ids[1] } as Roster);
  await wait();
  assert.deepEqual([scope.dashboardroster.rosterid, scope.dashboardopponentroster, g.store.get('ktdash21.dashboardopponentrosterid')], [ids[1], null, ids[1]]);
});

test('kt21 dashboard: your old side, now the opponent, offers no item of Kill Team 2024 there', async () => {
  const g = await game(['ORK', 'GSK'], ['IMP', 'KAS']);
  const items = (r: Roster) => (r.killteam as unknown as { equipments: { eqcategory: string }[] }).equipments.filter((e) => e.eqcategory === 'Universal Equipment').length;
  assert.equal(items(g.scope.dashboardroster), 12, 'Greenskins is one of the five teams whose data has them');
  g.scope.selectDashboardRoster({ rosterid: g.ids[1] } as Roster);
  await wait();
  assert.deepEqual([g.scope.dashboardopponentroster.rosterid, items(g.scope.dashboardopponentroster)], [g.ids[0], 0]);
});

// WP-113: one Turn for both sides
const row = (all: Saved, id: string) => all.rosters.find((r) => r.rosterid === id)!;

for (const [name, mine] of [['the same kill team', ['IMP', 'KAS']], ['another kill team', ['AEL', 'MND']]] as [string, [string, string]][]) {
  test(`kt21 dashboard: against ${name}, one tap on Turn moves the Turn of both sides, up and down`, async () => {
    const g = await middle(mine, ['IMP', 'KAS']);
    const { scope, ids } = g;
    const want = structuredClone(g.all() as Saved);
    scope.updateTP(1, scope.dashboardroster);
    assert.deepEqual([scope.dashboardroster.TP, scope.dashboardopponentroster.TP], [3, 3], 'at once, not at the next reading');
    want.operatives.forEach((o) => { o.activated = 0; });
    want.rosters.forEach((r) => { r.ployids = ''; r.TP = 3; });
    assert.deepEqual(g.all(), want, 'nothing else is stored, in either roster');
    await g.refresh();
    assert.equal(scope.dashboardopponentroster.TP, 3);

    // Ticks of the new Turning Point: Turn minus leaves them, on both sides
    g.tap(scope.dashboardopponentroster.killteam.ploys.strat[0].ployid);
    scope.toggleStratPloy(scope.dashboardroster, scope.dashboardroster.killteam.ploys.strat[0], true);
    const ticks = structuredClone(g.all() as Saved);
    scope.updateTP(-1, scope.dashboardroster);
    ticks.rosters.forEach((r) => { r.TP = 2; });
    assert.deepEqual(g.all(), ticks, 'Turn minus stores the Turn of both sides and nothing else');
    for (let i = 0; i < 3; i++) scope.updateTP(-1, scope.dashboardroster);
    assert.deepEqual([g.saved(0).TP, g.saved(1).TP, scope.dashboardopponentroster.TP], [1, 1, 1], 'never below 1');

    // One phone for both players: the other side shows the same Turn and moves both too
    scope.updateTP(1, scope.dashboardroster);
    scope.selectDashboardRoster({ rosterid: ids[1] } as Roster);
    await wait();
    assert.deepEqual([scope.dashboardroster.TP, scope.dashboardopponentroster.TP], [2, 2]);
    scope.updateTP(1, scope.dashboardroster);
    assert.deepEqual([g.saved(0).TP, g.saved(1).TP], [3, 3]);
  });
}

test('kt21 dashboard: two sides with different Turns: looking changes nothing, the next tap gives the opponent yours', async () => {
  for (const [inc, turn] of [[1, 3], [-1, 1]]) {
    const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
    g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: g.ids[1], TP: 4 }));
    await g.refresh();
    assert.deepEqual([g.scope.dashboardopponentroster.TP, g.saved(0).TP, g.saved(1).TP], [4, 2, 4]);
    g.scope.updateTP(inc, g.scope.dashboardroster);
    assert.deepEqual([g.saved(0).TP, g.saved(1).TP, g.scope.dashboardopponentroster.TP], [turn, turn, turn]);
  }
});

test('kt21 dashboard: with "Auto-Increment CP" on, Turn up gives both sides 1 CP, counted from what is saved', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope } = g;
  const cp = () => [g.saved(0).CP, g.saved(1).CP];
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual(cp(), [6, 6], 'off, as it is at first: nobody gets any');
  scope.settings.autoinccp = 'y';
  // Changed since in another tab of the browser: the page's copy of the opponent still says 6
  g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: g.ids[1], CP: 9, VP: 7 }));
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([...cp(), scope.dashboardopponentroster.CP], [7, 10, 10]);
  assert.equal(g.saved(1).VP, 7, 'the old VP in the page is not saved over it');
  scope.updateTP(-1, scope.dashboardroster);
  assert.deepEqual(cp(), [7, 10], 'Turn minus takes no CP back');

  // Deleted since on the page of rosters: your own side goes on
  g.local.handle('DELETE', `api/roster.php?rid=${g.ids[1]}`);
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(0).TP, g.saved(0).CP, g.saved(1)], [4, 8, undefined]);
});

test('kt21 dashboard: a reading of the opponent under way while Turn is tapped loses no tap and doubles none', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope } = g;
  scope.settings.autoinccp = 'y';
  scope.refreshDashOpponent(); // has read the old numbers, and puts them into the page after the tap
  scope.updateTP(1, scope.dashboardroster);
  await wait();
  assert.equal(scope.dashboardopponentroster.TP, 3, 'the older reading is dropped');
  assert.deepEqual([g.saved(1).TP, g.saved(1).CP], [3, 7], 'what is saved is right');
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(0).TP, g.saved(1).TP, g.saved(0).CP, g.saved(1).CP], [4, 4, 8, 8]);
});

test('kt21 dashboard: Turn without an opponent moves your side only, and the same roster on both sides once', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope, ids } = g;
  scope.settings.autoinccp = 'y';
  const opponent = scope.dashboardopponentroster;
  const before = structuredClone(row(g.all() as Saved, ids[1]));
  (scope as { dashboardopponentroster: Roster | null }).dashboardopponentroster = null;
  scope.updateTP(1, scope.dashboardroster);
  scope.updateTP(-1, scope.dashboardroster);
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(0).TP, g.saved(0).CP], [3, 8]);
  assert.deepEqual(row(g.all() as Saved, ids[1]), before, 'no other roster is touched');
  scope.dashboardopponentroster = opponent;

  scope.dashboardopponentrosterid = ids[0];
  scope.selectDashOpponent();
  await wait();
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(0).TP, g.saved(0).CP, scope.dashboardopponentroster.TP, scope.dashboardopponentroster.CP], [4, 9, 4, 9]);
});

test('kt21 dashboard: Turn has one minus and one plus, on your own side; the opponent\'s tab shows the number', () => {
  assert.deepEqual(html.match(/updateTP\([^)]*\)/g), ['updateTP(-1, dashboardroster)', 'updateTP(1, dashboardroster)']);
  assert.ok(part('id="opponentdash"', 'id="opponentploys"').includes('<span ng-bind="dashboardopponentroster.TP"></span>'));
});

// A reading that began before a press of Turn holds the old Turn and CP, and a ploy ticked at once would save them
for (const [name, mine, theirs, inc, setting] of [
  ['Turn up with no ploy ticked', 1, 1, 1, 'n'],
  ['Turn minus', 2, 2, -1, 'n'],
  ['Turn up with "Auto-Increment CP" on', 1, 1, 1, 'y'],
  ['Turn up that only gives the opponent CP, being one Turn ahead,', 1, 2, 1, 'y'],
] as [string, number, number, number, string][]) {
  test(`kt21 dashboard: ${name} drops a reading of the opponent older than the press`, async () => {
    const g = await game(['AEL', 'MND'], ['IMP', 'KAS']);
    const { scope, ids } = g;
    scope.settings.autoinccp = setting;
    scope.dashboardroster.TP = mine;
    g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: ids[1], TP: theirs, CP: 5 }));
    await g.refresh();
    scope.refreshDashOpponent(); // asked, not yet shown
    scope.updateTP(inc, scope.dashboardroster);
    const after = [mine + inc, setting === 'y' ? 6 : 5];
    assert.deepEqual([g.saved(1).TP, g.saved(1).CP], after);
    await wait();
    assert.deepEqual([scope.dashboardopponentroster.TP, scope.dashboardopponentroster.CP], after, 'the older reading is dropped');
    g.tap('REP');
    assert.deepEqual([g.saved(1).TP, g.saved(1).CP, g.saved(1).ployids], [...after, 'REP'], 'a tick at once saves nothing old');
    await g.refresh();
    assert.deepEqual([scope.dashboardopponentroster.TP, scope.dashboardopponentroster.CP], after, 'only that one answer was dropped');
  });
}

// Cancel in the box "Select Opponent Roster" leaves the box's field on the roster picked there
test('kt21 dashboard: a roster picked as opponent and then cancelled is not read, and Turn does not write to it', async () => {
  const g = await game(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope, ids } = g;
  const third = (JSON.parse(g.local.handle('POST', 'api/roster.php', JSON.stringify({ rostername: 'R2', factionid: 'IMP', killteamid: 'KAS' })).body) as Roster).rosterid;
  const other = () => (g.all() as Saved).rosters.find((r) => r.rosterid === third);
  const before = structuredClone(other());
  scope.settings.autoinccp = 'y';
  g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: ids[1], CP: 5 }));
  scope.dashboardopponentrosterid = third; // picked, then Cancel
  await g.refresh();
  assert.equal(scope.dashboardopponentroster.rosterid, ids[1]);
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([g.saved(1).TP, g.saved(1).CP, other()], [2, 6, before], 'his CP is counted from his roster, not from the one picked');
});

// A late answer for the roster that was the opponent a moment ago must not be read for ever after
for (const [name, change] of [
  ['a change of sides', (g) => g.scope.selectDashboardRoster({ rosterid: g.ids[1] } as Roster)],
  ['another opponent', (g) => { g.scope.dashboardopponentrosterid = g.ids[2]; g.scope.selectDashOpponent(); }],
] as [string, (g: Awaited<ReturnType<typeof game>>) => void][]) {
  test(`kt21 dashboard: after ${name}, a late answer is put right by the next reading`, async () => {
    const g = await game(['AEL', 'MND'], ['IMP', 'KAS']);
    g.ids.push((JSON.parse(g.local.handle('POST', 'api/roster.php', JSON.stringify({ rostername: 'R2', factionid: 'IMP', killteamid: 'KAS' })).body) as Roster).rosterid);
    const want = name === 'a change of sides' ? g.ids[0] : g.ids[2];
    change(g);
    g.scope.refreshDashOpponent(); // asked before the change was shown
    await wait();
    await g.refresh();
    assert.equal(g.scope.dashboardopponentroster.rosterid, want);
  });
}

// WP-132: "Undo turn", the way back of Turn plus
const condition = html.match(/<p ng-if="([^"]*)"><span ng-bind="turnnote\.text">/)?.[1] ?? 'missing';
/** What the message says, by the page's own condition; '' when it is not there. */
const says = (scope: Scope): string => {
  const holds = vm.runInThisContext(`(turnnote, dashboardroster, turnNoteStands) => !!(${condition})`) as (...a: unknown[]) => boolean;
  return holds(scope.turnnote, scope.dashboardroster, scope.turnNoteStands) ? scope.turnnote!.text : '';
};
/** A finger's tap at a time of the page's clock, and what was done with it. */
const finger = (timeStamp: number, x = 100, y = 700, detail = 1) => {
  const did: string[] = [];
  return { detail, timeStamp, clientX: x, clientY: y, preventDefault: () => { did.push('prevented'); }, stopPropagation: () => { did.push('stopped'); }, did };
};
/** The tap on "Undo turn" a second after the message came. */
const undo = (scope: Scope, note = scope.turnnote) => { scope.undoTurn(note, finger((note?.since ?? 0) + 1000)); };
const shownOf = (r: Roster) => [r.TP, r.CP, r.VP, r.ployids, ticked(r), cards(r), [...r.operatives].map((op) => [op.activated, op.curW, op.oporder])];

for (const [name, mine] of [['the same kill team', ['IMP', 'KAS']], ['another kill team', ['AEL', 'MND']]] as [string, [string, string]][]) {
  for (const auto of ['n', 'y']) {
    test(`kt21 dashboard: against ${name}, Undo turn puts back all that is saved, with "Auto-Increment CP" ${auto === 'y' ? 'on' : 'off'}`, async () => {
      const g = await middle(mine, ['IMP', 'KAS']);
      const { scope } = g;
      scope.settings.autoinccp = auto;
      // Two sides that differ, his changed in another tab of the browser: the page's copy of him is old
      g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: g.ids[1], TP: 4, CP: 9, ployids: 'REP,EP' }));
      const before = g.all(), seen = shownOf(scope.dashboardroster);
      scope.updateTP(1, scope.dashboardroster);
      assert.deepEqual([g.saved(0).TP, g.saved(1).TP, g.saved(1).CP, g.saved(1).ployids], [3, 3, auto === 'y' ? 10 : 9, '']);
      assert.equal(says(scope), `Turning Point 3. Everyone is ready again. ${auto === 'y' ? 'Your CP has been added.' : 'Add your CP.'}`);
      assert.equal(g.timers.length, 0, 'with its button it does not leave by itself');
      undo(scope);
      assert.deepEqual(g.all(), before, 'every field of both rosters');
      assert.deepEqual(shownOf(scope.dashboardroster), seen, 'your side on the page');
      const his = scope.dashboardopponentroster;
      assert.deepEqual([his.TP, his.CP, ticked(his), his.operatives[0].activated], [4, 9, ['EP', 'REP'], 1], 'his side on the page, at once');
      await g.refresh();
      assert.deepEqual([scope.dashboardopponentroster.TP, scope.dashboardopponentroster.operatives[0].activated], [4, 1]);
      assert.equal(says(scope), 'Back in Turning Point 2. Ploys and Activated ticks are as they were.');
      assert.deepEqual([scope.turnnote!.back, g.timers.map((t) => t.ms)], [undefined, [8000]], 'no button, and it leaves as messages do');
      g.timers[0].run();
      assert.equal(says(scope), '');
    });
  }
}

test('kt21 dashboard: Undo turn without an opponent, and with the same roster on both sides at Turning Point 5', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope } = g;
  scope.settings.autoinccp = 'y';
  (scope as { dashboardopponentroster: Roster | null }).dashboardopponentroster = null;
  let before = g.all();
  scope.updateTP(1, scope.dashboardroster);
  undo(scope);
  assert.deepEqual(g.all(), before);

  scope.dashboardopponentrosterid = g.ids[0];
  scope.selectDashOpponent();
  await wait();
  scope.dashboardroster.TP = 4;
  scope.updateCP(1, scope.dashboardroster);
  before = g.all();
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual([scope.turnnote!.back!.length, g.saved(0).TP], [1, 5], 'one roster, once');
  undo(scope);
  assert.deepEqual(g.all(), before);
  assert.deepEqual([scope.dashboardopponentroster.TP, scope.dashboardopponentroster.operatives[0].activated], [4, 1], 'the copy on the other tab too');
});

test('kt21 dashboard: the way back goes with the first change of anything saved, and does not come back', async () => {
  type Game = Awaited<ReturnType<typeof game>>;
  const op = (r: Roster) => r.operatives[0];
  const changes: [string, (s: Scope, g: Game) => void][] = [
    ['a Wound', (s) => { s.updateOpW(op(s.dashboardroster), -1); }],
    ['a tick', (s) => { op(s.dashboardroster).activated = 1; s.commitRosterOp(op(s.dashboardroster)); }],
    ['a tick of the opponent', (s) => { op(s.dashboardopponentroster).activated = 1; s.commitRosterOp(op(s.dashboardopponentroster)); }],
    ['a ploy', (s) => { s.toggleStratPloy(s.dashboardroster, s.dashboardroster.killteam.ploys.strat[0], true); }],
    ['a ploy of the opponent', (_, g) => { g.tap('EP'); }],
    ['an order', (s) => { s.setOperativeOrder(op(s.dashboardroster), 'conceal'); }],
    ['CP, and back again', (s) => { s.updateCP(1, s.dashboardroster); says(s); s.updateCP(-1, s.dashboardroster); }],
    ['VP, and back again', (s) => { s.updateVP(1, s.dashboardroster); says(s); s.updateVP(-1, s.dashboardroster); }],
    ['Turn minus', (s) => { s.updateTP(-1, s.dashboardroster); }],
    ['a Tac Op', (_, g) => { g.local.handle('POST', 'api/rostertacop.php', JSON.stringify({ rosterid: g.ids[0], tacopid: 'X', VP1: 1 })); }],
    ['another tab of the browser, not seen before the tap', (_, g) => { g.local.handle('POST', 'api/roster.php', JSON.stringify({ rosterid: g.ids[1], VP: 9 })); }],
  ];
  for (const [name, change] of changes) {
    const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
    const { scope } = g;
    scope.updateTP(1, scope.dashboardroster);
    assert.notEqual(says(scope), '', name);
    const note = scope.turnnote, up = g.all();
    change(scope, g);
    if (!name.startsWith('another tab')) assert.equal(says(scope), '', name);
    const after = g.all();
    if (!name.includes('back again')) assert.notDeepEqual(after, up, `${name} is saved`);
    undo(scope, note);
    assert.deepEqual(g.all(), after, `${name}: a tap that comes too late changes nothing`);
    assert.equal(says(scope), '', name);
  }
});

test('kt21 dashboard: a second Turn plus has a way back for itself only, and the other side hides the message', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope, ids } = g;
  scope.updateTP(1, scope.dashboardroster);
  const first = scope.turnnote, one = g.all();
  scope.updateTP(1, scope.dashboardroster);
  const two = g.all();
  undo(scope, first);
  assert.deepEqual(g.all(), two, 'the way back of the first press is over');

  scope.selectDashboardRoster({ rosterid: ids[1] } as Roster);
  await wait();
  assert.equal(says(scope), '');
  scope.selectDashboardRoster({ rosterid: ids[0] } as Roster);
  await wait();
  assert.match(says(scope), /^Turning Point 4\./);
  undo(scope);
  assert.deepEqual(g.all(), one);
  assert.deepEqual([scope.dashboardroster.TP, scope.dashboardopponentroster.TP], [3, 3], 'the rosters read anew are the ones put back');
});

test('kt21 dashboard: Undo turn sends only the ticks, Turn, CP and ploys, yours last', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope } = g;
  scope.updateTP(1, scope.dashboardroster);
  const sent: object[] = [];
  Object.assign(scope, { commitRoster: (x: object) => { sent.push(x); }, commitRosterOp: (x: object) => { sent.push(x); } });
  undo(scope);
  assert.deepEqual(sent.map((x) => Object.keys(x).join()), ['rosteropid,activated', 'rosterid,TP,CP,ployids', 'rosteropid,activated', 'rosterid,TP,CP,ployids']);
  assert.equal((sent.at(-1) as Roster).rosterid, g.ids[0]);
});

test('kt21 dashboard: the second tap of a shaky hand neither presses Undo turn nor reaches what lies under it', async () => {
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  const { scope } = g;
  const before = g.all();
  scope.updateTP(1, scope.dashboardroster);
  const up = g.all(), note = scope.turnnote!, came = note.since;
  for (const ms of [-20, 50, 300, 600]) { // each refused one starts the time anew
    const tap = finger(came + ms);
    scope.undoTurn(note, tap);
    assert.deepEqual([g.all(), tap.did], [up, []], `${ms} ms: refused, and the box around the button hears it`);
    scope.tapTurnNote(note, tap);
  }
  scope.tapTurnNote(note, finger(came + 5000));
  assert.deepEqual([says(scope) !== '', g.timers.length], [true, 0], 'a tap beside the button closes nothing');
  assert.ok(!g.heard.some((h) => h.type === 'click'), 'nothing listens on the window before it is needed');
  const press = finger(came + 5000);
  scope.undoTurn(note, press);
  assert.deepEqual([g.all(), press.did], [before, ['stopped']], 'the box does not hear it: it would close the new message');

  // The spot where the button was
  const ear = g.heard.find((h) => h.type === 'click')!.fn, now = performance.now();
  const again = (ms: number, x = 100, y = 700, detail = 1) => { const tap = finger(now + ms, x, y, detail); ear(tap); return tap.did.length; };
  assert.deepEqual([again(100, 110, 690), again(400), again(420, 100, 400), again(430, 100, 700, 0), again(760)], [2, 2, 0, 0, 0]);

  // A key presses the button at once
  scope.updateTP(1, scope.dashboardroster);
  scope.undoTurn(scope.turnnote, finger(scope.turnnote!.since + 10, 0, 0, 0));
  assert.deepEqual(g.all(), before);
});

// M285: the second tap of a shaky hand on Turn plus itself
for (const ms of [50, 100, 300, 349]) {
  test(`kt21 dashboard: a second tap on Turn plus after ${ms} ms does nothing, and Undo turn goes back to before the first`, async () => {
    const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
    const { scope } = g;
    scope.settings.autoinccp = 'y';
    const before = g.all();
    g.plus(1000);
    const up = g.all(), seen = shownOf(scope.dashboardroster), note = scope.turnnote;
    assert.equal(g.saved(0).TP, 3);
    g.plus(1000 + ms);
    assert.deepEqual([g.all(), shownOf(scope.dashboardroster)], [up, seen], 'saved and shown as after one press');
    assert.equal(scope.turnnote, note, 'the same message');
    assert.match(says(scope), /^Turning Point 3\./);
    assert.ok(note!.back, 'with its button');
    undo(scope);
    assert.deepEqual(g.all(), before);
  });
}

test('kt21 dashboard: Turn plus counts steady taps, a tap after a refused one, and every key', async () => {
  // When each press comes, whether it is a key, and the Turning Point it leaves; the game stands at 2
  const runs: [string, [number, number, number][]][] = [
    ['taps 0.36 s apart all count', [[1000, 1, 3], [1360, 1, 4], [1720, 1, 5]]],
    ['a refused tap does not start the wait again', [[1000, 1, 3], [1300, 1, 3], [1400, 1, 4]]],
    ['a key counts at once', [[1000, 1, 3], [1100, 0, 4], [1200, 0, 5]]],
    ['the first tap counts, however soon after the page came', [[10, 1, 3]]],
  ];
  for (const [name, presses] of runs) {
    const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
    for (const [at, detail, turn] of presses) {
      g.plus(at, detail);
      assert.deepEqual([g.saved(0).TP, g.saved(1).TP], [turn, turn], `${name}: ${at}`);
    }
  }
  // Turn minus has no wait
  const g = await middle(['AEL', 'MND'], ['IMP', 'KAS']);
  g.plus(1000);
  g.scope.updateTP(-1, g.scope.dashboardroster);
  assert.equal(g.saved(0).TP, 2);
});
