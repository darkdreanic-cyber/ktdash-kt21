// Edit Operative on the old Kill Team 2021 roster page: an item that is for others is not offered (KTOffer.mayTake in
// js/app.js), but an operative that already has one keeps it through an edit until it is unticked.
// The legacy scripts run here as in kt21-offered.test.ts: real data and local store, AngularJS and jQuery replaced by nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Equipment { eqid: string; isselected?: boolean }
interface Operative { opname: string; opid: string; eqids: string; equipments: Equipment[]; baseoperative: { weapons: unknown[] } }
interface Roster { operatives: Operative[] }
interface Limit { fireteamid: string; opid: string; onlyfor?: string[] }
interface Scope {
  tempeditop: { opname: string; equipments: Equipment[] };
  initEditOp(op: Operative, roster: Roster): void;
  saveEditOp(): void;
}

const script = (p: string) => new vm.Script(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const SCRIPTS = ['data/kt21.js', 'js/local-api.js', 'js/app.js'].map(script);

/** The roster page with one saved roster: `ops` are "fire team/operative" and the equipment each one has. */
function page(killteam: string, ops: [string, string][]) {
  const [factionid, killteamid] = killteam.split('/');
  const saved = {
    app: 'ktdash-offline-kt21', version: 1, tacops: [],
    rosters: [{ userid: 'local', rosterid: 'R', seq: 0, rostername: 'R', factionid, killteamid, CP: 2, TP: 1, VP: 2, RP: 0, ployids: '', tacopids: '', eqids: '' }],
    operatives: ops.map(([op, eqids], seq) => ({
      userid: 'local', rosterid: 'R', rosteropid: `O${seq}`, seq, opname: 'Before', factionid, killteamid, fireteamid: op.split('/')[0], opid: op.split('/')[1],
      wepids: '', eqids, curW: 5, activated: 0, hidden: 0, xp: 0, oporder: 'conceal', isinjured: 0, rested: 0, notes: '', specialism: '',
    })),
  };
  const noop = () => { /* nothing to do */ };
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  const module = { controller: (_: string, fn: (...args: unknown[]) => void) => { controller = fn; return chain; } };
  const win: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => (k === 'ktdash21.db' ? JSON.stringify(saved) : null), setItem: noop, removeItem: noop },
    console, crypto, setTimeout: noop, clearTimeout: noop, setInterval: noop, Promise, URL, Blob, Response,
    URLSearchParams, addEventListener: noop, angular: { module: () => module }, $: chain, toast: noop, GetQS: () => null, navigator: {},
    location: { search: '', href: 'http://localhost/roster.html', pathname: '/roster.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  win.window = win;
  win.self = win;
  vm.createContext(win);
  for (const s of SCRIPTS) s.runInContext(win);
  const scope = {} as Scope;
  controller!(scope, {}, { get: () => ({ then: () => ({ catch: noop }) }) }); // the session is never answered
  const roster = (win.KTLocal as { getRoster(rid: string): Roster }).getRoster('R');
  assert.ok([...roster.operatives].every((o) => o.baseoperative.weapons.length), 'every operative exists in the kill team');
  const { mayTake } = win.KTOffer as { mayTake(eq: Limit, op: { fireteamid: string; opid: string }): boolean };
  return { scope, roster, op: roster.operatives[0], mayTake };
}

/** How the dialog lists one item: undefined when it is not offered, else whether it is ticked. */
function listed({ scope, roster }: ReturnType<typeof page>, op: Operative, id: string): boolean | undefined {
  scope.initEditOp(op, roster);
  const found = [...scope.tempeditop.equipments].filter((e) => e.eqid === id);
  assert.ok(found.length <= 1, `${id} is listed once`);
  return found[0]?.isselected;
}

// The third had its limit in the file from the start; the last two name several operatives (onlyfor)
for (const [what, killteam, id, other, own] of [
  ['the Cuttin\' Nozzle', 'ORK/GSK', 'CN', 'BOY/GRE', 'SPE/BUR'],
  ['a Rare Equipment item', 'IMP/KAS', 'RE-DIAG', 'KAS/SGT', 'KAS/MED'],
  ['an item limited before', 'IMP/KAS', 'FG-GNR', 'KAS/TRP', 'KAS/GNR'],
  ['an item with a list of operatives', 'CHAOS/DAEM', 'RD', 'BL/FTR', 'PH/FTR'],
  ['a Rare Equipment item with a list', 'IMP/HC', 'RE-OSA', 'HC/SKRG', 'HC/SKRS'],
] as const) {
  test(`${what} is offered to the operative it is for, and to no other`, () => {
    const p = page(killteam, [[other, ''], [own, '']]);
    assert.equal(p.roster.operatives.length, 2);
    assert.equal(listed(p, p.roster.operatives[0], id), undefined);
    assert.equal(listed(p, p.roster.operatives[1], id), false);
  });

  test(`${what} on another operative survives an edit until it is unticked`, () => {
    const p = page(killteam, [[other, id]]);
    assert.deepEqual([...p.op.equipments].map((e) => e.eqid), [id], 'the card shows it');
    assert.equal(listed(p, p.op, id), true);
    p.scope.tempeditop.opname = 'After';
    p.scope.saveEditOp();
    assert.deepEqual([p.op.opname, p.op.eqids], ['After', id]);

    assert.equal(listed(p, p.op, id), true);
    p.scope.tempeditop.equipments.find((e) => e.eqid === id)!.isselected = false;
    p.scope.saveEditOp();
    assert.equal(p.op.eqids, '');
    assert.equal(listed(p, p.op, id), undefined, 'and not offered again');
  });
}

test('an item with a list is offered to every operative in it, and not to a neighbour in the same fire team', () => {
  const daemons = page('CHAOS/DAEM', [['PH/FTR', ''], ['BH/BLUE', ''], ['BL/FTR', ''], ['BH/BRIM', '']]);
  for (const id of ['RD', 'TOF']) {
    assert.deepEqual([...daemons.roster.operatives].map((op) => listed(daemons, op, id)), [false, false, undefined, undefined], id);
  }
  // The file's keywords do not call the Vanguard Alpha a leader; his datacard does
  const clade = page('IMP/HC', [['HC/SKVA', ''], ['HC/SKRM', '']]);
  assert.deepEqual([...clade.roster.operatives].map((op) => listed(clade, op, 'RF')), [false, undefined]);
});

test('a Battle Honour for one kind of operative is offered to that kind only', () => {
  const coven = page('CHAOS/WC', [['WC/TZFTR', ''], ['WC/WAR', ''], ['WC/SOR', '']]);
  const circle = page('NEC/HIER', [['HIER/DM', ''], ['HIER/TECH', '']]);
  const offered = (p: ReturnType<typeof page>, ids: string) =>
    [...p.roster.operatives].map((op) => ids.split(' ').filter((id) => listed(p, op, id) === false).join(' '));
  assert.deepEqual(offered(coven, 'BH-BN BH-WARD BH-UW BH-AU BH-AM BH-MUT BH-SAV'), ['BH-AM BH-MUT BH-SAV', 'BH-WARD BH-UW BH-AU', 'BH-BN']);
  assert.deepEqual(offered(circle, 'BH-CRY-CON BH-HIER-END'), ['BH-HIER-END', 'BH-CRY-CON BH-HIER-END']);
});

test('a Battle Honour that is no longer the operative\'s survives an edit until it is unticked', () => {
  const p = page('CHAOS/WC', [['WC/TZFTR', 'BH-WARD']]);
  assert.deepEqual([...p.op.equipments].map((e) => e.eqid), ['BH-WARD'], 'the card shows it');
  assert.equal(listed(p, p.op, 'BH-WARD'), true);
  p.scope.tempeditop.opname = 'After';
  p.scope.saveEditOp();
  assert.deepEqual([p.op.opname, p.op.eqids], ['After', 'BH-WARD']);

  assert.equal(listed(p, p.op, 'BH-WARD'), true);
  p.scope.tempeditop.equipments.find((e) => e.eqid === 'BH-WARD')!.isselected = false;
  p.scope.saveEditOp();
  assert.equal(p.op.eqids, '');
  assert.equal(listed(p, p.op, 'BH-WARD'), undefined, 'and not offered again');
});

test('KTOffer.mayTake: a list decides alone; without one, or with an empty one, the two fields do', () => {
  const { mayTake } = page('CHAOS/DAEM', [['PH/FTR', '']]);
  const op = (who: string) => ({ fireteamid: who.split('/')[0], opid: who.split('/')[1] });
  const takers = (eq: Limit) => ['A/X', 'A/Y', 'B/X'].filter((who) => mayTake(eq, op(who)));
  for (const list of [{}, { onlyfor: [] }]) {
    assert.deepEqual(takers({ fireteamid: '', opid: '', ...list }), ['A/X', 'A/Y', 'B/X']);
    assert.deepEqual(takers({ fireteamid: 'A', opid: '', ...list }), ['A/X', 'A/Y']);
    assert.deepEqual(takers({ fireteamid: 'A', opid: 'Y', ...list }), ['A/Y']);
  }
  assert.deepEqual(takers({ fireteamid: '', opid: '', onlyfor: ['A/Y', 'B/X'] }), ['A/Y', 'B/X']);
  assert.deepEqual(takers({ fireteamid: 'A', opid: '', onlyfor: ['B/X'] }), ['B/X']);
});
