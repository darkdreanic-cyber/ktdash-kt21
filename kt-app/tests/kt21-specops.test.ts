// Spec Ops on the old Kill Team 2021 pages (js/specops.js): the tables an operative rolls on, their headings and dice.
// A Battle Honour for one kind of operative is on that operative's tables only (forOp()); one that is already held stays
// listed, counted and removable. The legacy scripts run here with the real data and local store, without js/app.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

interface Item { eqid: string; eqname?: string; eqcategory: string; killteamid: string; fireteamid: string; opid: string; eqseq: number; eqdescription?: string; onlyfor?: string[] }
interface Row { n: number; name: string; items: Item[] }
interface Table { key: string; label: string; die: number; rows: Row[] }
interface Op { fireteamid: string; opid: string; opname?: string; rosterid?: string; rosteropid?: string; xp?: number; eqids?: string; equipments?: { eqid: string }[] }
interface Roster { rosterid?: string; killteamname: string; killteam: { equipments: Item[] }; operatives?: Op[] }
interface Killteam { factionid: string; killteamid: string; killteamname: string; equipments: Item[]; fireteams: { fireteamid: string; operatives: { opid: string; opname: string }[] }[] }
interface SpecOps {
  cur: { op: Op; teamTables: Table[]; tables: Table[] } | null;
  honours(op: Op): Item[]; honourCount(op: Op): number; pending(op: Op): number;
  openOp(op: Op, roster: Roster): void; removeHonour(e: Item): void; owned(row: Row): boolean; rested(inc: number): void;
}
interface Scope { myRoster: Roster; commitRosterOp(op: Op): void; applyEqMods(r: Roster): void; $applyAsync(): void; settings: Record<string, string>; specops?: SpecOps }
interface Page {
  KT21DATA: { killteams: Killteam[] };
  KTLocal: { getKillteam(fa: string, kt: string): Killteam; getRoster(rid: string): Roster & { operatives: Op[] }; handle(method: string, url: string, body: string): unknown };
  KTSpecOps: { attach(scope: Scope): void; teamTables(roster: Roster, op: Op): Table[]; rollHonour(op: Op, table: Table): { rolls: { value: number; note: string }[]; row: Row | null; sides?: number } };
}

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const SCRIPTS = ['data/kt21.js', 'js/local-api.js', 'js/specops.js'].map((p) => new vm.Script(read(p)));
const STORE = 'ktdash21.db';

/** One page without AngularJS: the data, the local store and Spec Ops. `die` is what the next rolls show. */
function page(store = new Map<string, string>()) {
  const die: number[] = [];
  const win: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) },
    crypto: { getRandomValues: (buf: Uint32Array) => { buf[0] = die.shift()! - 1; return buf; } },
    setTimeout: () => 0, confirm: () => true, console,
  };
  win.window = win;
  vm.createContext(win);
  for (const s of SCRIPTS) s.runInContext(win);
  return { ...(win as unknown as Page), store, die };
}
// Copied: an object made inside the sandbox is not deep-equal to one made here
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const p = page();
const team = (key: string): { k: Killteam; roster: Roster } => {
  const [fa, kt] = key.split('/');
  const k = p.KTLocal.getKillteam(fa, kt);
  return { k, roster: { killteam: k, killteamname: k.killteamname } };
};
const shown = (tables: Table[]) => plain(tables).map((t) => [t.label, t.die, t.rows.map((r) => r.items.map((e) => e.eqid).join('+')).join(' ')]);
const tablesOf = (key: string, op: string) => { const [ft, opid] = op.split('/'); return p.KTSpecOps.teamTables(team(key).roster, { fireteamid: ft, opid }); };

// The books: Complete Compendium PDF 391, Annual 2022 PDF 96, Shadowvaults PDF 64, Annual 2023 PDF 75. Each table is a D3
const S = 'BH-BN BH-ST BH-RA', R = 'BH-WARD BH-UW BH-AU', T = 'BH-AM BH-MUT BH-SAV', C = 'BH-CRY-CON BH-CRY-ING BH-CRY-COLL', H = 'BH-HIER-END BH-HIER-REV BH-HIER-UNR';
const SEVENTEEN: [string, string, [string, number, string][]][] = [
  ['CHAOS/WC', 'WC/SOR', [['Warp Coven', 3, S]]],
  ['CHAOS/WC', 'WC/GNR', [['Warp Coven', 3, R]]], ['CHAOS/WC', 'WC/IB', [['Warp Coven', 3, R]]], ['CHAOS/WC', 'WC/WAR', [['Warp Coven', 3, R]]],
  ['CHAOS/WC', 'WC/TZC', [['Warp Coven', 3, T]]], ['CHAOS/WC', 'WC/TZFTR', [['Warp Coven', 3, T]]], ['CHAOS/WC', 'WC/TZHB', [['Warp Coven', 3, T]]], ['CHAOS/WC', 'WC/TZIB', [['Warp Coven', 3, T]]],
  ['NEC/HIER', 'HIER/CHRON', [['Cryptek', 3, C], ['Hierotek', 3, H]]], ['NEC/HIER', 'HIER/PSYCH', [['Cryptek', 3, C], ['Hierotek', 3, H]]], ['NEC/HIER', 'HIER/TECH', [['Cryptek', 3, C], ['Hierotek', 3, H]]],
  ['NEC/HIER', 'HIER/PA', [['Hierotek Circle', 3, H]]], ['NEC/HIER', 'HIER/PR', [['Hierotek Circle', 3, H]]], ['NEC/HIER', 'HIER/APP', [['Hierotek Circle', 3, H]]],
  ['NEC/HIER', 'HIER/DM', [['Hierotek Circle', 3, H]]], ['NEC/HIER', 'HIER/ID', [['Hierotek Circle', 3, H]]], ['NEC/HIER', 'HIER/IG', [['Hierotek Circle', 3, H]]],
];

test('specops: the 17 operatives of Warp Coven and Hierotek Circle get the book\'s tables', () => {
  for (const [key, op, want] of SEVENTEEN) assert.deepEqual(shown(tablesOf(key, op)), want, `${key} ${op}`);
  assert.equal(SEVENTEEN.length, [...p.KT21DATA.killteams].filter((k) => /^(WC|HIER)$/.test(k.killteamid)).reduce((n, k) => n + k.fireteams[0].operatives.length, 0));
});

test('specops: 354 kill team tables for 540 operatives; outside the two teams one at most, headed with the team\'s name', () => {
  let ops = 0;
  const sizes: Record<number, number> = {};
  for (const k of [...p.KT21DATA.killteams]) {
    const key = `${k.factionid}/${k.killteamid}`;
    for (const ft of k.fireteams) for (const o of ft.operatives) {
      ops++;
      const tables = shown(tablesOf(key, `${ft.fireteamid}/${o.opid}`));
      for (const t of tables) sizes[String(t[2]).split(' ').length] = (sizes[String(t[2]).split(' ').length] ?? 0) + 1;
      if (key !== 'CHAOS/WC' && key !== 'NEC/HIER') assert.ok(tables.length === 0 || (tables.length === 1 && tables[0][0] === k.killteamname), `${key} ${o.opid}`);
    }
  }
  assert.equal(ops, 540);
  assert.deepEqual(sizes, { 3: 20, 6: 334 });
});

test('specops: a table of three is rolled on a D3, and a result the operative has is rolled again', () => {
  p.die.push(3);
  const dm = p.KTSpecOps.rollHonour({ fireteamid: 'HIER', opid: 'DM', equipments: [] }, tablesOf('NEC/HIER', 'HIER/DM')[0]);
  assert.deepEqual([dm.sides, dm.row?.items[0].eqid], [3, 'BH-HIER-UNR']);
  p.die.push(1, 2);
  const tech = p.KTSpecOps.rollHonour({ fireteamid: 'HIER', opid: 'TECH', equipments: [{ eqid: 'BH-HIER-END' }] }, tablesOf('NEC/HIER', 'HIER/TECH')[1]);
  assert.deepEqual([tech.sides, tech.rolls.length, tech.row?.items[0].eqid], [3, 2, 'BH-HIER-REV']);
  assert.match(tech.rolls[0].note, /already has it/);
});

const made = (eqid: string, eqseq: number, more: Partial<Item> = {}): Item => ({ eqid, eqname: eqid, eqcategory: 'Battle Honour', killteamid: 'MU', fireteamid: '', opid: '', eqseq, eqdescription: '', ...more });
const madeUp = (items: Item[]): Roster => ({ killteamname: 'Made up', killteam: { equipments: items } });
const idsOf = (r: Roster, op: string) => shown(p.KTSpecOps.teamTables(r, { fireteamid: op.split('/')[0], opid: op.split('/')[1] })).map((t) => t[2]).join(' | ');

test('specops: a list of operatives decides alone; without one the item\'s two fields do', () => {
  const r = madeUp([
    made('BH-1', 201), made('BH-2', 202, { onlyfor: [] }), made('BH-3', 203, { fireteamid: 'A', onlyfor: ['B/X'] }), made('BH-4', 204, { fireteamid: 'A', opid: 'Y' }),
  ]);
  assert.equal(idsOf(r, 'B/X'), 'BH-1 BH-2 BH-3');
  assert.equal(idsOf(r, 'A/Y'), 'BH-1 BH-2 BH-4');
  assert.equal(idsOf(r, 'A/Z'), 'BH-1 BH-2');
});

test('specops: several tables are headed by their own first line, one table by the team', () => {
  const items = [
    made('BH-1', 201, { eqdescription: '<em>Battle Honour - Alpha</em><br/>\nText' }), made('BH-2', 211, { eqdescription: '<em>Beta Specialist</em><br/>\nText' }), made('BH-3', 221, { eqdescription: 'Text' }),
  ];
  assert.deepEqual(shown(p.KTSpecOps.teamTables(madeUp(items), { fireteamid: 'A', opid: 'X' })).map((t) => t[0]), ['Alpha', 'Beta Specialist', 'Made up table 3']);
  assert.deepEqual(shown(p.KTSpecOps.teamTables(madeUp(items.slice(0, 1)), { fireteamid: 'A', opid: 'X' })).map((t) => t[0]), ['Made up']);
});

/** A saved roster with one operative, and the page's Spec Ops dialog on it. */
function dialog(killteam: string, op: string, eqids: string, xp: number) {
  const [factionid, killteamid] = killteam.split('/');
  const store = new Map([[STORE, JSON.stringify({
    app: 'ktdash-offline-kt21', version: 1, tacops: [],
    rosters: [{ userid: 'local', rosterid: 'R', seq: 0, rostername: 'R', factionid, killteamid, CP: 2, TP: 1, VP: 2, RP: 0, ployids: '', tacopids: '', eqids: '' }],
    operatives: [{
      userid: 'local', rosterid: 'R', rosteropid: 'O1', seq: 0, opname: 'Held', factionid, killteamid, fireteamid: op.split('/')[0], opid: op.split('/')[1],
      wepids: '', eqids, curW: 5, activated: 0, hidden: 0, xp, oporder: 'conceal', isinjured: 0, rested: 0, notes: '', specialism: '',
    }],
  })]]);
  const q = page(store);
  const roster = q.KTLocal.getRoster('R');
  const scope: Scope = {
    myRoster: roster, settings: {}, applyEqMods: () => { /* the card is not drawn here */ }, $applyAsync: () => { /* no digest */ },
    commitRosterOp: (o) => void q.KTLocal.handle('POST', 'api/rosteroperative.php', JSON.stringify(o)), // what the page's jQuery hook does
  };
  q.KTSpecOps.attach(scope);
  const so = scope.specops!;
  so.openOp(roster.operatives[0], roster);
  const saved = () => (JSON.parse(store.get(STORE)!) as { operatives: { eqids: string }[] }).operatives[0].eqids;
  return { so, op: roster.operatives[0], store, saved };
}

for (const [who, killteam, op, held, rows] of [
  ['a Tzaangor Fighter with Warded', 'CHAOS/WC', 'WC/TZFTR', 'BH-WARD', T],
  ['a Deathmark with (Cryptek) Ingenious', 'NEC/HIER', 'HIER/DM', 'BH-CRY-ING', H],
] as const) {
  test(`specops: ${who} keeps it, sees it listed and counted, and can remove it`, () => {
    const d = dialog(killteam, op, held, 16);
    assert.deepEqual(plain(d.so.honours(d.op)).map((e) => e.eqid), [held]);
    assert.deepEqual([d.so.honourCount(d.op), d.so.pending(d.op)], [1, 1]);
    assert.deepEqual(shown(d.so.cur!.teamTables).map((t) => t[2]), [rows]);
    assert.ok(d.so.cur!.teamTables[0].rows.every((r) => !d.so.owned(r)), 'no row is ticked');
    d.so.rested(1); // a save while it is held
    assert.equal(d.saved(), held);
    assert.ok(!d.store.get(STORE)!.includes('onlyfor'));
    d.so.removeHonour(d.so.honours(d.op)[0]);
    assert.equal(d.saved(), '');
    assert.equal(d.so.pending(d.op), 2);
    assert.ok(!shown(d.so.cur!.tables).some((t) => String(t[2]).split(' ').includes(held)));
    assert.ok(!d.store.get(STORE)!.includes('onlyfor'));
  });
}
