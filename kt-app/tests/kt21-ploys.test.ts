// The Kill Team 2021 Dashboard's Strategic Ploys (KTPloys in js/app.js), Reset (js/local-api.js) and the names
// written into the text description. The legacy page scripts run here with the real data and no AngularJS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Ploy { ployid: string; ployname: string; description: string; active?: boolean }
interface Roster { ployids?: string | null; operatives: { abilities: { title: string }[] }[]; killteam?: { ploys: { strat: Ploy[] } } }
interface KTPloys {
  set(ployids: string | null | undefined, ployid: string, active: boolean): string;
  show(roster: Roster, ploy: Ploy, active: boolean): void;
  restore(roster: Roster): boolean;
}

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

function loadPage() {
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const page: Record<string, unknown> = { angular: chain };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(read('js/app.js'), page);
  return page as unknown as { KTPloys: KTPloys; escHtml(text: unknown): string };
}
const { KTPloys: ploys, escHtml } = loadPage();

const DATA_JS = new vm.Script(read('data/kt21.js'));
const TEAMS = (() => {
  const page: { window: { KT21DATA?: { killteams: { killteamid: string; fireteams: { fireteamid: string; operatives: { opid: string }[] }[]; ploys: { strat: Ploy[] } }[] } } } = { window: {} };
  vm.createContext(page);
  DATA_JS.runInContext(page);
  return page.window.KT21DATA!.killteams;
})();

/** Two operatives of one kill team, with that team's real Strategic Ploys. */
function team(killteamid: string, ployids = ''): Roster {
  const strat = JSON.parse(JSON.stringify(TEAMS.find((t) => t.killteamid === killteamid)!.ploys.strat)) as Ploy[];
  return { ployids, operatives: [{ abilities: [{ title: 'Own ability' }] }, { abilities: [] }], killteam: { ploys: { strat } } };
}
const ticked = (r: Roster) => r.killteam!.ploys.strat.filter((p) => p.active).map((p) => p.ployid);
const lines = (r: Roster) => r.operatives.map((op) => op.abilities.map((a) => a.title));

test('kt21: an id inside another id is still its own ploy', () => {
  // Kasrkin: EP (Elimination Pattern) is inside REP (Reposition); Navy Breachers: CA is inside BFCA
  for (const [long, short] of [['REP', 'EP'], ['BFCA', 'CA']]) {
    const both = ploys.set(ploys.set('', long, true), short, true);
    assert.equal(both, `${long},${short}`);
    assert.equal(ploys.set(both, short, false), long);
    assert.equal(ploys.set(both, long, false), short);
    assert.equal(ploys.set(long, short, false), long, 'taking off a ploy that is not in play changes nothing');
  }
});

test('kt21: a ploy is saved once, and a next Turning Point empties the list', () => {
  assert.equal(ploys.set(null, 'REP', true), 'REP');
  assert.equal(ploys.set('REP', 'REP', true), 'REP');
  assert.equal(ploys.set(undefined, 'REP', false), '');
  // As updateTP does: every Strategic Ploy of the team is switched off in turn
  const list = team('KAS').killteam!.ploys.strat.reduce((ids, p) => ploys.set(ids, p.ployid, false), 'REP,EP,CS,SG');
  assert.equal(list, '');
});

test('kt21: a loaded roster has its ploys ticked and on every card, once', () => {
  const r = team('KAS', 'REP,EP');
  assert.equal(ploys.restore(r), false, 'nothing to clean, so nothing to save');
  ploys.restore(r);
  assert.equal(r.ployids, 'REP,EP');
  assert.deepEqual(ticked(r), ['EP', 'REP']);
  assert.deepEqual(lines(r), [
    ['Own ability', '[SP] Elimination Pattern', '[SP] Reposition'],
    ['[SP] Elimination Pattern', '[SP] Reposition'],
  ]);
  // Only Reposition: no line for the ploy whose id is inside its id
  const rep = team('KAS', 'REP');
  ploys.restore(rep);
  assert.deepEqual(ticked(rep), ['REP']);
  assert.deepEqual(lines(rep)[1], ['[SP] Reposition']);
});

test('kt21: taking a ploy off leaves the other lines on the card', () => {
  const r = team('INB', 'BFCA,CA');
  ploys.restore(r);
  const ca = r.killteam!.ploys.strat.find((p) => p.ployid === 'CA')!;
  ploys.show(r, ca, false);
  assert.equal(ca.active, false);
  assert.deepEqual(lines(r), [['Own ability', '[SP] Brace For Counter-Attack'], ['[SP] Brace For Counter-Attack']]);
});

test('kt21: ids that are not a ploy of the team are dropped from a loaded roster', () => {
  // What the old matching left behind after "Turning Point +"
  for (const [saved, clean] of [['R', ''], ['R,R', ''], ['R,REP', 'REP'], ['REP,BFCA', 'REP']]) {
    const r = team('KAS', saved);
    assert.equal(ploys.restore(r), true, saved);
    assert.equal(r.ployids, clean, saved);
  }
  for (const saved of ['', ',REP', 'REP']) assert.equal(ploys.restore(team('KAS', saved)), false, saved);
  // Without the team's ploys there is nothing to check the list against: leave it alone
  const unknown: Roster = { ployids: 'REP', operatives: [] };
  assert.equal(ploys.restore(unknown), false);
  assert.equal(unknown.ployids, 'REP');
});

test('kt21: every team\'s Strategic Ploy ids can be kept in a comma-separated list', () => {
  for (const t of TEAMS) {
    const ids = t.ploys.strat.map((p) => p.ployid);
    assert.equal(new Set(ids).size, ids.length, t.killteamid);
    const all = ids.reduce((list, id) => ploys.set(list, id, true), '');
    assert.equal(all, ids.join(','), t.killteamid);
  }
});

test('kt21: a new game clears that roster\'s Tac Ops, ploys and no other roster\'s', () => {
  const tacop = (rosterid: string) => ({ userid: 'local', rosterid, tacopid: 'IMP-INB-INB-01', revealed: 1, VP1: 1, VP2: 0 });
  const roster = (rosterid: string, seq: number) => ({ userid: 'local', rosterid, seq, rostername: rosterid, factionid: 'IMP', killteamid: 'INB', CP: 7, TP: 3, VP: 9, RP: 0, ployids: 'CA', tacopids: '', eqids: '' });
  // The Tac Ops a roster can choose from depend on its operatives' fire teams
  const fireteam = TEAMS.find((t) => t.killteamid === 'INB')!.fireteams[0];
  const operative = (rosterid: string) => ({ userid: 'local', rosterid, rosteropid: `${rosterid}-1`, seq: 0, factionid: 'IMP', killteamid: 'INB', fireteamid: fireteam.fireteamid, opid: fireteam.operatives[0].opid, opname: 'Test', wepids: '', eqids: '', curW: 1, activated: 1, hidden: 0 });
  const store = new Map([['ktdash21.db', JSON.stringify({ app: 'ktdash-offline-kt21', version: 1, rosters: [roster('R1', 0), roster('R2', 1)], operatives: [operative('R1'), operative('R2')], tacops: [tacop('R1'), tacop('R2')] })]]);
  const noop = () => { /* nothing to do */ };
  const page: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) },
    console, crypto, setTimeout, clearTimeout, Promise, URL, Blob, Response, URLSearchParams, addEventListener: noop,
    location: { search: '', href: 'http://localhost/dashboard.html', pathname: '/dashboard.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  page.window = page;
  page.self = page;
  vm.createContext(page);
  DATA_JS.runInContext(page);
  vm.runInContext(read('js/local-api.js'), page);
  const jq = { ajax: (() => { throw new Error('left the page'); }) as unknown as (o: Record<string, unknown>) => void, Deferred: () => ({ promise: (o: unknown) => o, resolveWith() { /* unused */ }, rejectWith() { /* unused */ } }) };
  (page.KTLocal as { installJQuery(jq: unknown): void }).installJQuery(jq);

  let answer: { TP: number; ployids: string; tacops: { active: number; VP1: number; VP2: number }[] } | undefined;
  jq.ajax({ type: 'POST', url: 'api/rosterreset.php?rid=R1&CP=2&VP=2&order=conceal', async: false, dataType: 'json', success: (d: typeof answer) => { answer = d; }, error: (_: unknown, __: string, why: string) => assert.fail(why) });

  assert.equal(answer!.TP, 1);
  assert.equal(answer!.ployids, '');
  assert.ok(answer!.tacops.length > 0, 'the team still has its Tac Ops to choose from');
  assert.equal(answer!.tacops.filter((t) => t.active || t.VP1 || t.VP2).length, 0);
  const db = JSON.parse(store.get('ktdash21.db')!) as { tacops: { rosterid: string }[] };
  assert.deepEqual(db.tacops, [tacop('R2')]);
});

test('kt21: a name written into the text description stays text', () => {
  assert.equal(escHtml('Angle <img src=x>'), 'Angle &lt;img src=x&gt;');
  assert.equal(escHtml('A & "B" <b>'), 'A &amp; &quot;B&quot; &lt;b&gt;');
  assert.equal(escHtml("Mira d'Vale"), "Mira d'Vale");
  assert.equal(escHtml(null), '');
});
