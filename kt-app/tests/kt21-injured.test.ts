// What a Kill Team 2021 Dashboard card shows for a damaged operative (KTStats in js/app.js), and what is saved for it
// (js/local-api.js). Both are legacy page scripts: they run here with the real data and with AngularJS replaced by nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Profile { BS: string; SR: string }
interface Weapon { wepid: string; wepname: string; weptype: string; profiles: Profile[] }
interface Equipment { eqid: string; eqname: string; eqdescription?: string; eqtype: string; fireteamid: string; opid: string; weapon?: Weapon }
interface Operative {
  rosterid: string; rosteropid: string; opid: string; optype: string; wepids: string; eqids: string;
  M: string; W: string | number; curW: number; maxW?: number; isinjured: number;
  weapons: Weapon[]; allweapons?: Weapon[] | null; equipments: Equipment[]; abilities: { title: string; description?: string }[];
}
interface Roster { rosterid: string; operatives: Operative[]; killteam: { equipments: Equipment[] } }
interface Options { mods: boolean; dashboard: boolean; closeQuarters?: boolean; circle: string }
interface KTStats {
  deriveOp(op: Operative, roster: Roster, options: Options): void;
  changeWounds(op: Operative, inc: number): void;
  canBeInjured(op: Operative, roster?: Roster): boolean;
  injuredMove(move: string, circle: string): string;
  injuredHit(hit: string): string;
}

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const CIRCLE = '[CIRCLE]';
const DASH: Options = { mods: true, dashboard: true, circle: CIRCLE };
const STORE = 'ktdash21.db';

function loadStats(): KTStats {
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const page: Record<string, unknown> = { angular: chain };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(read('js/app.js'), page);
  return page.KTStats as KTStats;
}
const stats = loadStats();
const DATA_JS = new vm.Script(read('data/kt21.js'));
const API_JS = new vm.Script(read('js/local-api.js'));

/** One visit to a page: the store survives it, everything in memory does not. */
function visit(store: Map<string, string>) {
  const noop = () => { /* nothing to do */ };
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k),
  };
  const page: Record<string, unknown> = {
    localStorage, console, crypto, setTimeout, clearTimeout, Promise, URL, Blob, Response,
    URLSearchParams, addEventListener: noop, location: { search: '', href: 'http://localhost/dashboard.html', pathname: '/dashboard.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  page.window = page;
  page.self = page;
  vm.createContext(page);
  DATA_JS.runInContext(page);
  API_JS.runInContext(page);
  return page;
}

interface SavedOp { rosteropid: string; opid: string; curW: number; maxW?: number; isinjured: number; [k: string]: unknown }
const saved = (store: Map<string, string>) => JSON.parse(store.get(STORE)!) as { operatives: SavedOp[] };

/** A store as the site wrote it before the maximum was saved with the wounds: no maxW. */
function oldStore(killteamid: string, op: { factionid: string; fireteamid: string; opid: string; wepids: string; eqids?: string; curW: number; isinjured?: number; maxW?: number }) {
  const store = new Map<string, string>();
  store.set(STORE, JSON.stringify({
    app: 'ktdash-offline-kt21', version: 1, tacops: [],
    rosters: [{ userid: 'local', rosterid: 'R1', seq: 0, rostername: 'Team', factionid: op.factionid, killteamid, CP: 2, TP: 1, VP: 2, RP: 0, ployids: '', tacopids: '', eqids: '' }],
    operatives: [{ userid: 'local', rosterid: 'R1', rosteropid: 'O1', seq: 0, opname: 'Test', killteamid, eqids: '', activated: 0, hidden: 0, xp: 0, oporder: 'conceal', isinjured: 0, rested: 0, notes: '', specialism: '', ...op }],
  }));
  return store;
}

const DATA = (() => {
  const page: { window: { KT21DATA?: { killteams: { factionid: string; killteamid: string; equipments: (Equipment & { u?: string })[]; fireteams: { fireteamid: string; operatives: { opid: string; opname: string; M: string; W: string; weapons: Weapon[] }[] }[] }[]; universaleq: Record<string, Equipment> } } } = { window: {} };
  vm.createContext(page);
  DATA_JS.runInContext(page);
  return page.window.KT21DATA!;
})();

function card(killteamid: string, opid: string, eqids: string[] = [], fireteamid?: string, factionid?: string): { op: Operative; roster: Roster } {
  const team = DATA.killteams.find((k) => k.killteamid === killteamid && (!factionid || k.factionid === factionid))!;
  const fireteam = team.fireteams.find((f) => (!fireteamid || f.fireteamid === fireteamid) && f.operatives.some((o) => o.opid === opid))!;
  const base = fireteam.operatives.find((o) => o.opid === opid)!;
  const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  const equipments = copy(team.equipments.map((e) => (e.u ? DATA.universaleq[e.u] : e)));
  const op = {
    ...copy(base), baseoperative: copy(base), factionid: team.factionid, killteamid, fireteamid: fireteam.fireteamid, edition: 'kt21',
    rosterid: 'R1', rosteropid: 'O1', optype: base.opname, wepids: base.weapons.map((w) => w.wepid).join(','), eqids: eqids.join(','),
    equipments: copy(equipments.filter((e) => eqids.includes(e.eqid))), curW: parseInt(base.W, 10), isinjured: 0,
  } as unknown as Operative;
  assert.equal(op.equipments.length, eqids.length, `${killteamid}: ${eqids.join()} found`);
  return { op, roster: { rosterid: 'R1', operatives: [op], killteam: { equipments } } };
}
const hits = (op: Operative) => op.weapons.map((w) => w.profiles.map((p) => p.BS).join('/')).join(' ');
const eqHits = (op: Operative) => op.equipments.filter((e) => e.weapon).map((e) => e.weapon!.profiles.map((p) => p.BS).join('/')).join(' ');
const shown = (op: Operative) => ({ M: op.M, hits: hits(op), W: `${op.curW}/${op.W}`, injured: op.isinjured });

test('kt21 injured: a Kasrkin Combat Medic goes 3● to 2● and 4+ to 5+ below half wounds, and back to its datacard', () => {
  const { op, roster } = card('KAS', 'MED');
  assert.equal(op.optype, 'Kasrkin Combat Medic');
  stats.deriveOp(op, roster, DASH);
  const healthy = shown(op);
  assert.equal(healthy.M, `3${CIRCLE}`);
  assert.equal(healthy.W, '8/8');
  assert.equal(op.weapons.find((w) => w.wepname === 'Hot-Shot Lasgun')!.profiles[0].BS, '4+');

  stats.changeWounds(op, -4);
  stats.deriveOp(op, roster, DASH);
  assert.deepEqual(shown(op), { ...healthy, W: '4/8' }, 'exactly half is not injured');

  stats.changeWounds(op, -1);
  for (let again = 0; again < 3; again++) {
    stats.deriveOp(op, roster, DASH);
    assert.equal(op.isinjured, 1);
    assert.equal(op.M, `2${CIRCLE}`);
    assert.equal(op.weapons.find((w) => w.wepname === 'Hot-Shot Lasgun')!.profiles[0].BS, '5+');
  }
  stats.changeWounds(op, 2);
  stats.deriveOp(op, roster, DASH);
  assert.deepEqual(shown(op), { ...healthy, W: '5/8' });
});

test('kt21 injured: the saved flag is not believed, only the wounds', () => {
  for (const [curW, flag, injured] of [[3, 1, 1], [3, 0, 1], [5, 1, 0], [5, 0, 0]] as const) {
    const { op, roster } = card('KAS', 'MED');
    Object.assign(op, { curW, isinjured: flag });
    stats.deriveOp(op, roster, DASH);
    assert.equal(op.isinjured, injured);
    assert.equal(op.M, injured ? `2${CIRCLE}` : `3${CIRCLE}`, `${curW} wounds, flag ${flag}`);
  }
});

test('kt21 injured: the penalty applies with equipment modifiers off, and only on the Dashboard', () => {
  const { op, roster } = card('KAS', 'MED');
  op.curW = 3;
  for (let again = 0; again < 3; again++) stats.deriveOp(op, roster, { ...DASH, mods: false });
  assert.equal(op.M, `2${CIRCLE}`);
  const other = card('KAS', 'MED');
  other.op.curW = 3;
  stats.deriveOp(other.op, other.roster, { ...DASH, dashboard: false });
  assert.equal(other.op.M, `3${CIRCLE}`, 'the roster page shows the datacard');
});

test('kt21 injured: grenades and other equipment weapons are worsened once, however often the card is worked out', () => {
  const { op, roster } = card('KAS', 'MED', ['FGRN', 'KGRN', 'CB']);
  stats.deriveOp(op, roster, DASH);
  assert.equal(eqHits(op), '3+ 3+ 4+');
  op.curW = 3;
  for (let again = 0; again < 3; again++) {
    stats.deriveOp(op, roster, DASH);
    assert.equal(eqHits(op), '4+ 4+ 5+');
  }
  op.curW = 8;
  stats.deriveOp(op, roster, DASH);
  assert.equal(eqHits(op), '3+ 3+ 4+');
  assert.equal(roster.killteam.equipments.find((e) => e.eqid === 'FGRN')!.weapon!.profiles[0].BS, '3+', 'the equipment list is not touched');
});

test('kt21 injured: an equipment weapon that is the same object as the one in the equipment list does not worsen the list', () => {
  const { op, roster } = card('KAS', 'MED', ['FGRN']);
  op.equipments = [roster.killteam.equipments.find((e) => e.eqid === 'FGRN')!];
  op.curW = 3;
  for (let again = 0; again < 3; again++) stats.deriveOp(op, roster, DASH);
  assert.equal(eqHits(op), '4+');
  assert.equal(roster.killteam.equipments.find((e) => e.eqid === 'FGRN')!.weapon!.profiles[0].BS, '3+');
});

test('kt21 injured: hit and move characteristics stop at 6+ and 2●', () => {
  assert.deepEqual(['2+', '3+', '4+', '5+', '6+', '-', '*', ''].map((h) => stats.injuredHit(h)), ['3+', '4+', '5+', '6+', '6+', '-', '*', '']);
  const move = (m: string) => stats.injuredMove(m, CIRCLE);
  assert.equal(move(`4${CIRCLE}`), `3${CIRCLE}`);
  assert.equal(move(`3${CIRCLE}`), `2${CIRCLE}`);
  assert.equal(move(`2${CIRCLE}`), `2${CIRCLE}*`);
  assert.equal(move(`3${CIRCLE}+[TRI]`), `2${CIRCLE}+[TRI]`);
  assert.equal(move('-'), '-');
});

test('kt21 injured: psychic attacks keep their hit roll, as before', () => {
  const { op, roster } = card('LEG', 'BA');
  const psychic = () => op.weapons.filter((w) => w.weptype === 'P').map((w) => w.profiles.map((p) => p.BS).join('/')).join(' ');
  op.curW = 1;
  stats.deriveOp(op, roster, DASH);
  assert.equal(op.isinjured, 1);
  assert.equal(psychic(), '3+/3+');
});

test('kt21 injured: Death Guard, Custodes and Stalwart operatives are never injured', () => {
  for (const c of [card('DG', 'WAR'), card('TOE', 'WAR', [], 'CG'), card('KAS', 'MED', ['BH-STA-STA'])]) {
    stats.deriveOp(c.op, c.roster, DASH);
    const healthy = shown(c.op);
    c.op.curW = 1;
    c.op.isinjured = 1;
    stats.deriveOp(c.op, c.roster, DASH);
    assert.deepEqual(shown(c.op), { ...healthy, W: `1/${c.op.W}`, injured: 0 }, c.op.optype);
  }
});

test('kt21 injured: whoever has "this operative cannot be injured" on its own card is never injured', () => {
  const plain = (html?: string) => (html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  let found = 0;
  for (const team of DATA.killteams) {
    for (const ft of team.fireteams) {
      for (const base of ft.operatives) {
        const { op, roster } = card(team.killteamid, base.opid, [], ft.fireteamid, team.factionid);
        if (op.abilities.some((a) => /(this|the) operative cannot be injured/i.test(plain(a.description)))) {
          found++;
          assert.equal(stats.canBeInjured(op, roster), false, `${team.killteamid} ${base.opname}`);
        }
      }
    }
    const [first] = team.fireteams[0].operatives;
    for (const e of team.equipments.map((x) => (x.u ? DATA.universaleq[x.u] : x))) {
      const { op, roster } = card(team.killteamid, first.opid, [], undefined, team.factionid);
      op.eqids = e.eqid;
      if (/(this|the) operative cannot be injured/i.test(plain(e.eqdescription))) {
        found++;
        assert.equal(stats.canBeInjured(op, roster), false, `${team.killteamid} ${e.eqname}`);
      }
    }
  }
  assert.ok(found >= 16, `${found} found`);
});

test('kt21 injured: a Pathfinder Assault Grenadier moves less but hits as before', () => {
  const { op, roster } = card('PF', 'AG');
  stats.deriveOp(op, roster, DASH);
  const healthy = shown(op);
  op.curW = 1;
  stats.deriveOp(op, roster, DASH);
  assert.equal(op.M, `2${CIRCLE}`);
  assert.equal(hits(op), healthy.hits);
});

test('kt21: "Show all" weapons and active ploys stay on the card when it is worked out again', () => {
  const { op, roster } = card('KAS', 'MED');
  op.wepids = op.weapons[0].wepid;
  op.allweapons = [...op.weapons];
  op.abilities.push({ title: '[SP] Relocate' });
  const abilities = op.abilities.length;
  op.curW = 3;
  for (let again = 0; again < 3; again++) stats.deriveOp(op, roster, DASH);
  assert.equal(op.weapons.length, 1);
  assert.equal(op.allweapons.length > 1, true);
  assert.equal(op.allweapons[0], op.weapons[0], 'the chosen weapon in the full list shows the injured hit roll');
  assert.equal(op.abilities.length, abilities);
});

test('kt21: close quarters rules are added once', () => {
  const { op, roster } = card('KAS', 'MED', ['FGRN']);
  for (let again = 0; again < 3; again++) stats.deriveOp(op, roster, { ...DASH, closeQuarters: true });
  assert.equal(op.equipments[0].weapon!.profiles[0].SR.match(/Lethal 5\+ \(CQ\)/g)?.length, 1);
});

test('kt21 injured: every weapon in the data shows a hit roll exactly 1 worse, once, and comes back', () => {
  let cards = 0;
  for (const team of DATA.killteams) {
    const weaponEq = team.equipments.map((e) => (e.u ? DATA.universaleq[e.u] : e)).filter((e) => e.weapon);
    for (const ft of team.fireteams) {
      for (const base of ft.operatives) {
        const { op, roster } = card(team.killteamid, base.opid, [], ft.fireteamid, team.factionid);
        op.equipments = JSON.parse(JSON.stringify(weaponEq)) as Equipment[];
        const name = `${team.killteamid} ${base.opname}`;
        stats.deriveOp(op, roster, DASH);
        const before = [shown(op), eqHits(op)];
        if (Number.isNaN(parseInt(base.W, 10))) continue;
        op.curW = 0;
        for (let again = 0; again < 3; again++) stats.deriveOp(op, roster, DASH);
        const worse = (w: Weapon) => (w.weptype === 'P' ? (x: string) => x : (x: string) => (/^[1-5]\+$/.test(x) ? `${parseInt(x, 10) + 1}+` : x));
        if (op.isinjured && !(team.killteamid === 'PF' && base.opid === 'AG')) {
          assert.equal(hits(op), base.weapons.flatMap((w) => [w.profiles.map((p) => worse(w)(p.BS)).join('/')]).join(' '), name);
          assert.equal(eqHits(op), weaponEq.map((e) => e.weapon!.profiles.map((p) => worse(e.weapon!)(p.BS)).join('/')).join(' '), name);
        }
        op.curW = parseInt(base.W, 10);
        stats.deriveOp(op, roster, DASH);
        assert.deepEqual([shown(op), eqHits(op)], before, name);
        cards++;
      }
    }
  }
  assert.ok(cards > 500, `${cards} datacards`);
});

// ---- wounds, across visits to the page ----

type Request = (method: string, url: string, body?: unknown) => unknown;
/** The page's own way to its saved data: the jQuery stand-in of js/local-api.js, answering at once. */
function api(store: Map<string, string>): Request {
  const page = visit(store);
  const jq = { ajax: (() => { throw new Error('left the page'); }) as unknown as (o: Record<string, unknown>) => void, Deferred: () => ({ promise: (o: unknown) => o, resolveWith() { /* unused */ }, rejectWith() { /* unused */ } }) };
  (page.KTLocal as { installJQuery(jq: unknown): void }).installJQuery(jq);
  return (type, url, body) => {
    let answer: unknown;
    jq.ajax({
      type, url: `api/${url}`, async: false, dataType: 'json', data: body === undefined ? undefined : JSON.stringify(body),
      success: (data: unknown) => { answer = data; }, error: (_: unknown, __: string, why: string) => assert.fail(why),
    });
    return answer;
  };
}

/** A visit to the Dashboard: load the roster, work out the card; every tap is saved, as updateOpW does. */
function dashboard(store: Map<string, string>, options: Options = DASH) {
  const request = api(store);
  let roster = request('GET', 'roster.php?rid=R1&loadrosterdetail=1') as Roster;
  stats.deriveOp(roster.operatives[0], roster, options);
  const save = () => request('POST', 'rosteroperative.php', roster.operatives[0]);
  return {
    get op() { return roster.operatives[0]; },
    get wounds() { return `${roster.operatives[0].curW}/${roster.operatives[0].W}`; },
    save,
    tap(inc: number) {
      stats.changeWounds(roster.operatives[0], inc);
      stats.deriveOp(roster.operatives[0], roster, options);
      save();
      return this;
    },
    reset() {
      roster = request('POST', 'rosterreset.php?rid=R1&CP=2&VP=2&order=conceal') as Roster;
      stats.deriveOp(roster.operatives[0], roster, options);
    },
    equip(eqids: string[]) {
      const op = roster.operatives[0];
      op.eqids = eqids.join(',');
      op.equipments = JSON.parse(JSON.stringify(roster.killteam.equipments.filter((e) => eqids.includes(e.eqid)))) as Equipment[];
      stats.deriveOp(op, roster, options);
      save();
    },
  };
}
const SERGEANT = { factionid: 'IMP', fireteamid: 'INTS', opid: 'ISGT', wepids: 'BR,F' };
const UNYIELDING = 'CT-GR-UY';

test('kt21 +Wounds: an Intercessor Sergeant with Unyielding is 16 of 16, and a lost wound stays lost', () => {
  const store = oldStore('INTS', { ...SERGEANT, eqids: UNYIELDING, curW: 15 });
  assert.equal(dashboard(store).wounds, '16/16', 'saved before the maximum was: the base wounds mean undamaged');
  assert.equal(dashboard(store).tap(-1).wounds, '15/16');
  for (let visits = 0; visits < 3; visits++) assert.equal(dashboard(store).wounds, '15/16');
  assert.equal(saved(store).operatives[0].curW, 15);
  assert.equal(dashboard(store).tap(1).tap(1).wounds, '16/16');
  assert.equal(dashboard(store).tap(-9).wounds, '7/16');
  assert.equal(dashboard(store).op.isinjured, 1);
  dashboard(store).reset();
  assert.equal(dashboard(store).wounds, '16/16');
});

test('kt21 +Wounds: other wounds saved by the old site are read as they were', () => {
  const at = (curW: number, eqids = UNYIELDING) => dashboard(oldStore('INTS', { ...SERGEANT, eqids, curW })).wounds;
  assert.equal(at(16), '16/16');
  assert.equal(at(14), '14/16');
  assert.equal(at(1), '1/16');
  assert.equal(at(0), '0/16');
  assert.equal(at(15, ''), '15/15');
  assert.equal(at(14, ''), '14/15');
});

test('kt21 +Wounds: gaining or losing the item keeps the wounds lost', () => {
  const store = oldStore('INTS', { ...SERGEANT, curW: 15 });
  dashboard(store).equip([UNYIELDING]);
  assert.equal(dashboard(store).wounds, '16/16');
  dashboard(store).tap(-3);
  dashboard(store).equip([]);
  assert.equal(dashboard(store).wounds, '12/15');
  dashboard(store).equip([UNYIELDING]);
  assert.equal(dashboard(store).wounds, '13/16');
  assert.equal(dashboard(store, { ...DASH, mods: false }).wounds, '12/15', 'equipment modifiers off');
  assert.equal(dashboard(store).wounds, '13/16', 'and on again');
});

test('kt21 +Wounds: changing equipment neither kills nor revives', () => {
  const store = oldStore('INTS', { ...SERGEANT, eqids: UNYIELDING, curW: 1 });
  dashboard(store).equip([]);
  assert.equal(dashboard(store).wounds, '1/15');
  dashboard(store).tap(-1);
  dashboard(store).equip([UNYIELDING]);
  assert.equal(dashboard(store).wounds, '0/16');
});

test('kt21 wounds: an added operative is undamaged', () => {
  const store = oldStore('INTS', { ...SERGEANT, eqids: UNYIELDING, curW: 15 });
  dashboard(store).tap(-1);
  api(store)('POST', 'rosteroperative.php', { ...saved(store).operatives[0], rosteropid: undefined });
  const [first, added] = saved(store).operatives;
  assert.deepEqual([first.curW, first.maxW], [15, 16]);
  assert.deepEqual([added.curW, added.maxW], [15, 15], 'a new operative is undamaged, whatever the page sends');
});

test('kt21 wounds: an operative without a Wounds characteristic counts up from 0, and that is saved', () => {
  const tokens = DATA.killteams.flatMap((k) => k.fireteams.flatMap((f) => f.operatives.filter((o) => o.W === '-').map((o) => ({ factionid: k.factionid, killteamid: k.killteamid, fireteamid: f.fireteamid, opid: o.opid }))));
  assert.equal(tokens.map((t) => t.killteamid).sort().join(), 'BBRO,ESS,VG');
  for (const { killteamid, ...token } of tokens) {
    const store = oldStore(killteamid, { ...token, wepids: '', curW: 0 });
    const state = () => { const { op } = dashboard(store); return [op.W, op.curW, op.isinjured, op.maxW]; };
    assert.deepEqual(state(), ['-', 0, 0, undefined], killteamid);
    assert.equal(dashboard(store).tap(1).wounds, '1/-');
    assert.deepEqual(state(), ['-', 1, 0, undefined], `${killteamid}: saved`);
    assert.equal(dashboard(store).tap(1).wounds, '2/-');
    assert.equal(dashboard(store).tap(-1).tap(-1).tap(-1).wounds, '0/-');
    assert.deepEqual(state(), ['-', 0, 0, undefined], `${killteamid}: not below 0`);
  }
});
