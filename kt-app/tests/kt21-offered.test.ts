// What the old Kill Team 2021 pages put on offer (KTOffer and the controller in js/app.js). The twelve "Universal
// Equipment" items carry Kill Team 2024 rules: they are listed only where one is already selected.
// The legacy scripts run here with the real data and local store, and with AngularJS and jQuery replaced by nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Equipment { eqid: string; eqcategory: string; fireteamid: string; opid: string; onlyfor?: string[]; isselected?: boolean; u?: string }
interface Operative { fireteamid: string; opid: string; eqids: string; userid: string; wepids: string; baseoperative: { weapons: unknown[] } }
interface Killteam { factionid: string; killteamid: string; equipments: Equipment[]; fireteams: { fireteamid: string; operatives: { opid: string }[] }[] }
interface Roster { killteam: { equipments: Equipment[] }; operatives: { eqids: string }[] }
interface Scope {
  currentuser: { userid: string };
  tempeditop: { equipments: Equipment[] };
  opeq: { equipments: Equipment[] };
  myRoster: Roster;
  dashboardopponentroster: Roster;
  initEditOp(op: Operative, roster: unknown): void;
  initEditOpEq(roster: unknown, op: unknown): void;
  initRosterForPrint(rid: string, skipte: boolean): void;
  selectDashOpponent(): void;
}

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const DATA_JS = new vm.Script(read('data/kt21.js'));
const API_JS = new vm.Script(read('js/local-api.js'));
const APP_JS = new vm.Script(read('js/app.js'));
const STORE = 'ktdash21.db';
const UNIVERSAL = 'Universal Equipment';
const SIX = ['CHAOS/CSM', 'HBR/SHV', 'NEC/HIER', 'ORK/GSK', 'TAU/PF', 'TYR/BC'];

/** One page: data, local store and controller. $http answers from `rosters`, as roster.php would. */
function page(store = new Map<string, string>()) {
  const noop = () => { /* nothing to do */ };
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  const module = { controller: (_: string, fn: (...args: unknown[]) => void) => { controller = fn; return chain; } };
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k),
  };
  const win: Record<string, unknown> = {
    localStorage, console, crypto, setTimeout: noop, clearTimeout: noop, setInterval: noop, Promise, URL, Blob, Response,
    URLSearchParams, addEventListener: noop, angular: { module: () => module }, $: chain, toast: noop, GetQS: () => null, navigator: {},
    location: { search: '', href: 'http://localhost/roster.html', pathname: '/roster.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  win.window = win;
  win.self = win;
  vm.createContext(win);
  DATA_JS.runInContext(win);
  API_JS.runInContext(win);
  APP_JS.runInContext(win);
  const KTLocal = win.KTLocal as {
    getKillteam(fa: string, kt: string): Killteam;
    getRoster(rid: string): Roster;
    preload: { roster(rid: string): boolean };
  };
  const scope = {} as Scope;
  const http = {
    get: (url: string) => {
      const rid = /roster\.php\?rid=([^&]+)/.exec(url)?.[1];
      // Anything but a roster (the session, at start) is never answered
      return { then: (done: (r: { data: Roster }) => void) => { if (rid) done({ data: KTLocal.getRoster(rid) }); return { catch: noop }; } };
    },
  };
  controller!(scope, {}, http);
  scope.currentuser = { userid: 'local' };
  const data = win.KT21DATA as { killteams: Killteam[]; universaleq: Record<string, Equipment> };
  return { scope, KTLocal, data };
}

const { scope, KTLocal, data } = page();
const TWELVE = Object.values(data.universaleq).filter((e) => e.eqcategory === UNIVERSAL).map((e) => e.eqid);

/** The team's equipment this operative may take, by the rule of the dialog before this change. */
const forOp = (all: Equipment[], ft: string, opid: string) =>
  all.filter((e) => e.onlyfor?.length ? e.onlyfor.includes(`${ft}/${opid}`)
    : (e.fireteamid === ft && (e.opid === opid || e.opid === '')) || (e.fireteamid === '' && e.opid === ''));

// Copied: an array made inside the sandbox is not deep-equal to one made here
const ids = (list: Equipment[]) => [...list].map((e) => e.eqid);

/** The Edit Operative list for every operative type of a team. */
function eachOp(key: string, eqids: string, check: (offered: Equipment[], before: string[], who: string) => void) {
  const [fa, kt] = key.split('/');
  const killteam = KTLocal.getKillteam(fa, kt);
  for (const ft of killteam.fireteams) {
    for (const op of ft.operatives) {
      scope.initEditOp({ fireteamid: ft.fireteamid, opid: op.opid, eqids, userid: 'local', wepids: '', baseoperative: { weapons: [] } }, { killteam });
      check(scope.tempeditop.equipments, ids(forOp(killteam.equipments, ft.fireteamid, op.opid)), `${key} ${op.opid}`);
    }
  }
}

test('these six teams, and no other, reference the twelve items', () => {
  assert.equal(TWELVE.length, 12);
  const teams = [...data.killteams].filter((k) => k.equipments?.some((e) => e.u && TWELVE.includes(e.u)));
  assert.deepEqual(teams.map((k) => `${k.factionid}/${k.killteamid}`).sort(), SIX);
});

test('Edit Operative offers none of the twelve, and everything else as before', () => {
  for (const key of SIX) {
    eachOp(key, '', (offered, before, who) => {
      assert.deepEqual(ids(offered), before.filter((id) => !TWELVE.includes(id)), who);
      assert.equal(before.length - offered.length, 12, who);
    });
  }
});

test('an operative that has the Frag Grenade is offered that one, ticked, and not the other eleven', () => {
  for (const key of SIX) {
    eachOp(key, 'UE-XG-FRAG', (offered, before, who) => {
      assert.deepEqual(ids(offered), before.filter((id) => !TWELVE.includes(id) || id === 'UE-XG-FRAG'), who);
      assert.deepEqual(ids(offered.filter((e) => e.isselected)), ['UE-XG-FRAG'], who);
    });
  }
});

test('a team that never had them: the list is the same as before', () => {
  eachOp('IMP/KAS', '', (offered, before, who) => assert.deepEqual(ids(offered), before, who));
});

test('the equipment-only dialog follows the same rule', () => {
  const killteam = KTLocal.getKillteam('ORK', 'GSK');
  const rest = ids(killteam.equipments).filter((id) => !TWELVE.includes(id));
  for (const held of [[], ['UE-XG-FRAG']]) {
    scope.initEditOpEq({ killteam }, { userid: 'local', equipments: held.map((eqid) => ({ eqid })) });
    assert.deepEqual(ids(scope.opeq.equipments).sort(), [...rest, ...held].sort());
    assert.deepEqual(ids(scope.opeq.equipments.filter((e) => e.isselected)), held);
  }
  assert.equal(killteam.equipments.length, rest.length + 12, 'the team\'s own list is left alone');
});

test('print pages and the Opponent tab list only what the roster has of the twelve', () => {
  const op = (rosterid: string, rosteropid: string, eqids: string) => ({
    userid: 'local', rosterid, rosteropid, seq: 0, opname: 'Test', factionid: 'ORK', killteamid: 'GSK', fireteamid: 'BOY', opid: 'BN',
    wepids: '', eqids, curW: 10, activated: 0, hidden: 0, xp: 0, oporder: 'conceal', isinjured: 0, rested: 0, notes: '', specialism: '',
  });
  const roster = (rosterid: string) => ({ userid: 'local', rosterid, seq: 0, rostername: rosterid, factionid: 'ORK', killteamid: 'GSK', CP: 2, TP: 1, VP: 2, RP: 0, ployids: '', tacopids: '', eqids: '' });
  const store = new Map([[STORE, JSON.stringify({
    app: 'ktdash-offline-kt21', version: 1, tacops: [],
    rosters: [roster('NONE'), roster('FRAG')],
    operatives: [op('NONE', 'O1', ''), op('FRAG', 'O2', ''), op('FRAG', 'O3', 'UE-XG-FRAG')],
  })]]);
  const rest = ids(KTLocal.getKillteam('ORK', 'GSK').equipments).filter((id) => !TWELVE.includes(id));
  const listed = (r: Roster) => ids(r.killteam.equipments).sort();

  for (const [rid, held] of [['NONE', []], ['FRAG', ['UE-XG-FRAG']]] as const) {
    const print = page(store);
    print.KTLocal.preload.roster(rid);
    print.scope.initRosterForPrint(rid, true);
    assert.deepEqual(listed(print.scope.myRoster), [...rest, ...held].sort(), `print ${rid}`);

    const dash = page(store);
    (dash.scope as Scope & { dashboardopponentrosterid: string }).dashboardopponentrosterid = rid;
    dash.scope.selectDashOpponent();
    assert.deepEqual(listed(dash.scope.dashboardopponentroster), [...rest, ...held].sort(), `opponent ${rid}`);
  }
});
