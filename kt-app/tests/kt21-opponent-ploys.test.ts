// The old Kill Team 2021 game screen (dashboard.html): a tick on the opponent's Ploys tab is the opponent's, never yours.
// The page's own scripts run here with the real data, and the condition and the call are taken from the page as they stand in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Op { abilities: { title: string }[] }
interface Ploy { ployid: string; ployname: string; active?: boolean }
interface Roster { rosterid: string; ployids: string; operatives: Op[]; killteam: { ploys: { strat: Ploy[]; tac: Ploy[] } } }
interface Scope {
  dashboardroster: Roster; dashboardopponentroster: Roster; dashboardopponentrosterid: string;
  initDashboard(rid: string): void; selectDashOpponent(): void; refreshDashOpponent(): void; updateTP(inc: number, roster: Roster): void;
  updateCP(inc: number, roster: Roster): void; selectDashboardRoster(roster: Roster): void; currentuser: { rosters: Roster[] };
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

const wait = () => new Promise((done) => setTimeout(done, 20));

/** The game screen with your roster and an opponent of the given kill teams, without AngularJS: its controller, its storage. */
async function game(mine: [string, string], theirs: [string, string], theirPloys = '') {
  const store = new Map<string, string>();
  const noop = () => { /* nothing to do */ };
  let controller: ((scope: unknown, root: unknown, http: unknown) => void) | undefined;
  const module: Record<string, unknown> = new Proxy({}, { get: (_, name) => (...a: unknown[]) => { if (name === 'controller') controller = a[1] as typeof controller; return module; } });
  const jq: unknown = Object.assign(() => ({ on: noop, modal: noop, hasClass: () => true }), {
    ajax: () => { throw new Error('left the page'); },
    Deferred: () => ({ promise: (o: unknown) => o, resolveWith: noop, rejectWith: noop }),
  });
  const page: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) },
    console, crypto, setTimeout, clearTimeout, setInterval: noop, Promise, URL, Blob, Response, URLSearchParams, addEventListener: noop,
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
    saved: (i: number) => saved().rosters.find((r) => r.rosterid === ids[i])!,
    all: saved,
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
    // Your Turn up takes your own ploys off, not the opponent's
    g.scope.updateTP(1, g.scope.dashboardroster);
    assert.equal(g.saved(1).ployids, 'EP');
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
  assert.equal(scope.dashboardroster.rosterid, scope.dashboardopponentrosterid);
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
