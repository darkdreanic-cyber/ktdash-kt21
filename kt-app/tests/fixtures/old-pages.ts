// The storage code of the old Kill Team 2021 pages, run as a page runs it: data/kt21.js, js/local-api.js and js/fill-team.js
// in a browser that is a Map, a fixed clock and fixed "random" ids. AngularJS, jQuery and IndexedDB are not there, so
// photos are not either. kt21-storage.test.ts pins with it what those pages store; the move runs the same cases on the new code.
// The second half makes ktdash21-db.json, the frozen store: made-up rosters of all 55 kill teams of the day it was frozen, ids and names only.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { parse, putBack, readKept, write } from '../../scripts/import/kt21-set-aside.ts';

export const STORE = 'ktdash21.db';
export const NAME = 'ktdash21.username';

const root = (p: string) => new URL(`../../../${p}`, import.meta.url);
/** A file of the repository, as text. */
export const read = (p: string): string => readFileSync(root(p), 'utf8');
const script = (p: string) => new vm.Script(read(p), { filename: `OLD/${p}` });
const SCRIPTS = ['data/kt21.js', 'js/local-api.js', 'js/fill-team.js'];
// Read at the first visit, not on import: frozen() and lines() must work when the old scripts are gone
const loaded = new Map<string, vm.Script>();

export interface Answer { status: number; why: string; body: unknown }
export interface StoredRoster { rosterid: string; seq: number; rostername: string; factionid: string; killteamid: string; [field: string]: unknown }
export interface StoredOp { rosterid: string; rosteropid: string; seq: number; opname: string; fireteamid: string; opid: string; maxW?: number; [field: string]: unknown }
export interface StoredTacOp { rosterid: string; tacopid: string; [field: string]: unknown }
export interface Store { app: string; version: number; rosters: StoredRoster[]; operatives: StoredOp[]; tacops: StoredTacOp[] }
export interface Backup extends Store { exported: string; portraits: Record<string, string> }
export interface Weapon { wepid: string; wepname: string; weptype: string }
export interface Kind { factionid: string; killteamid: string; fireteamid: string; opid: string; opname: string; W: string; weapons: Weapon[] }
export interface Team {
  factionid: string; killteamid: string; killteamname: string; customkeyword: string;
  fireteams: { fireteamid: string; operatives: Kind[] }[];
  equipments: { u?: string; eqid?: string }[];
  ploys: { strat: { ployid: string }[] };
}
export interface KTLocal {
  handle(method: string, url: string, body?: unknown): unknown;
  listRosters(): (StoredRoster & { killteamname: string; oplist: string })[];
  getRoster(rid: string): (StoredRoster & { operatives: (StoredOp & { W: string; weapons: Weapon[]; equipments: { eqid: string; eqname: string }[] })[]; tacops: { tacopid: string; active: number; revealed: number; VP1: number; VP2: number }[] }) | null;
  addOperatives(rid: string, list: object[]): void;
  exportData(rosterIds: string[] | null): Promise<Backup>;
  importData(data: unknown, replace: boolean): Promise<{ added: number; missingKillteams: number }>;
  deleteEverything(): Promise<unknown>;
  stats(): { rosters: number; operatives: number; portraits: number; storageKB: number; portraitStorage: boolean };
  userName(): string;
  setUserName(name: string): void;
}
export interface Page {
  KTLocal: KTLocal;
  KT21DATA: { killteams: Team[]; universaleq: Record<string, { eqid: string }> };
  KTFill: { STARTERS: Record<string, string>; starter(factionid: string, killteamid: string): { parts: { ops: { op: Kind; weapons: Weapon[] }[] }[] } | null };
  [name: string]: unknown;
}

/** A browser: what it has stored, its clock, and the state its "random" ids come from. One browser has many visits. */
export interface Browser {
  store: Map<string, string>;
  /** Every key written, in order. */
  written: string[];
  /** What the old code wrote to console.error. */
  errors: string[];
  /** Storage is full: every write throws, as a browser does. */
  full: boolean;
  /** The time of day in this browser. It does not move by itself. */
  now: string;
  seed: number;
}

export function browser(saved?: string | object): Browser {
  const store = new Map<string, string>();
  if (saved !== undefined) store.set(STORE, typeof saved === 'string' ? saved : JSON.stringify(saved));
  return { store, written: [], errors: [], full: false, now: '2026-01-10T10:00:00.000Z', seed: 20210821 };
}

/** data/kt21.js as it was before the home-made teams were taken out (M47): the file of today with kt21-set-aside.json put back. */
export const BEFORE = 'data/kt21.js, before M47';
const before = (): vm.Script => new vm.Script(write(putBack(parse(read('data/kt21.js')), readKept())), { filename: 'OLD/data/kt21.js (before M47)' });

/**
 * One visit to a page: the store is the browser's, everything in memory is new. `also` names more old scripts to run, in order.
 * `then` is 'before' for a visit before the home-made teams were taken off: the data and "Fill my team" have them again.
 */
export function visit(b: Browser, also: string[] = [], then: 'now' | 'before' = 'now'): Page {
  const noop = () => { /* nothing to do */ };
  class Clock extends Date {
    constructor(...at: [] | [string | number]) { super(...(at.length ? at : [b.now]) as [string]); }
    static now(): number { return Date.parse(b.now); }
  }
  const page: Record<string, unknown> = {
    localStorage: {
      getItem: (key: string) => b.store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (b.full) throw Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError', code: 22 });
        b.written.push(key);
        b.store.set(key, String(value));
      },
      removeItem: (key: string) => { b.written.push(key); b.store.delete(key); },
    },
    crypto: {
      // mulberry32: the same ids on every run
      getRandomValues(buf: Uint32Array) {
        for (let i = 0; i < buf.length; i++) {
          let t = (b.seed = (b.seed + 0x6d2b79f5) | 0);
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          buf[i] = (t ^ (t >>> 14)) >>> 0;
        }
        return buf;
      },
    },
    console: { ...console, error: (...said: unknown[]) => { b.errors.push(said.map(String).join(' ')); }, warn: noop },
    Date: Clock, setTimeout: noop, clearTimeout: noop, Promise, URL, Blob, URLSearchParams, atob, addEventListener: noop, confirm: () => true,
    location: { search: '', href: 'http://localhost/rosters.html', pathname: '/rosters.html', reload: noop },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  page.window = page;
  page.self = page;
  vm.createContext(page);
  for (const p of [...SCRIPTS, ...also]) {
    const name = then === 'before' && p === 'data/kt21.js' ? BEFORE : p;
    if (!loaded.has(name)) loaded.set(name, name === BEFORE ? before() : script(p));
    loaded.get(name)!.runInContext(page);
  }
  if (then === 'before') Object.assign((page as Page).KTFill.STARTERS, readKept().starters);
  return page as Page;
}

/** One request of the old page, answered by js/local-api.js as its own server once did. A body is sent as the page sends it: as JSON text. */
export async function call(page: Page, method: string, url: string, body?: object): Promise<Answer> {
  const res = (await page.KTLocal.handle(method, `api/${url}`, body === undefined ? undefined : JSON.stringify(body))) as { status: number; statusText: string; body: string; json: boolean };
  return { status: res.status, why: res.statusText, body: res.json ? JSON.parse(res.body) : res.body };
}

/** What the browser has stored for the old pages, read as they read it. */
export const stored = (b: Browser): Store => JSON.parse(b.store.get(STORE)!) as Store;

/** A copy made of plain data only: what came out of the page's own realm compares equal to what a test writes. */
export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

// ------------------------------------------------------------------
// The frozen store: tests/fixtures/ktdash21-db.json
// ------------------------------------------------------------------
const FROZEN = new URL('./ktdash21-db.json', import.meta.url);
const FIRST = ['Ada', 'Brakk', 'Cyra', 'Dorn', 'Esme', 'Fenn', 'Gaz', 'Hale', 'Ix', 'Jun'];
const LAST = ['Vale', 'Okoro', "O'Hara", 'Thrace', 'Zeller', 'Quill', 'Ng'];
// Names a converter must keep word for word: none of them may run as code or lose a character
const ODD = ['{{7*7}}', '<b>Bold</b> "Sarge"', 'Zoë Ærø', '  spaced  ', "Kor'vre 5%"];
const SPECIALISMS = ['', 'Combat', 'Staunch', 'Marksman', 'Scout'];

/**
 * Six operatives of the frozen store hold the weapons "Fill my team" gave them before WP-36: three Leaders with a pair their
 * book does not allow, and three Yaegir Warriors with both of their options at once. A saved roster keeps what it holds, so
 * the frozen store keeps them. [faction, kill team, operative, the weapons the old pages give today, the weapons in the frozen store]
 */
export const BEFORE_WP36: [string, string, string, string, string][] = [
  ['IMP', 'KAS', 'SGT', 'PP,CS', 'PP,PW'],
  ['CHAOS', 'BLD', 'CHIEF', 'PP,IB', 'PP,PW'],
  ['CHAOS', 'NC', 'VIS', 'PP,NCB', 'BP,NCB'],
  ['VOT', 'HKY', 'WAR', 'BR,PK', 'BR,BSG,F,PK'],
];

/**
 * Two operatives of the frozen store were saved before WP-61 gave their datacards one Wound more, as the book has it. The store holds
 * the Wounds an operative has and the most it can have, so the frozen store keeps the old number.
 * [faction, kill team, fire team, operative, the Wounds the old pages store today, the Wounds in the frozen store]
 */
export const BEFORE_WP61: [string, string, string, string, number, number][] = [
  ['ORK', 'GSK', 'SPE', 'SPN', 11, 10],
  ['TYR', 'BC', 'NH', 'LDR', 8, 7],
];

/** The store as the browser's text has it, with one record on a line. */
export const lines = (s: Store): string => `{"app":${JSON.stringify(s.app)},"version":${s.version},\n${(['rosters', 'operatives', 'tacops'] as const)
  .map((list) => `"${list}":[\n${s[list].map((record) => JSON.stringify(record)).join(',\n')}\n]`).join(',\n')}}\n`;

/** The frozen store as the file has it. */
export const frozen = (): Store => JSON.parse(readFileSync(FROZEN, 'utf8')) as Store;

/**
 * Makes the frozen store with the old code, by the requests the old pages send: a roster for each of the 55 kill teams
 * of the day it was frozen
 * (New Roster, then "Fill my team", then one operative of every kind the ready-made team leaves out), each changed as the
 * roster page, the Dashboard and Spec Ops change it; one roster of a kill team that is not in the data, which only
 * "Import Roster File" can bring in; and one operative as the site wrote it before it saved maxW.
 */
export async function buildStore(): Promise<Store> {
  const b = browser();
  const page = visit(b, [], 'before');
  const { KTLocal: local, KT21DATA: data, KTFill: fill } = page;
  const shared = Object.keys(data.universaleq);
  const teams = data.killteams;
  let named = 0;
  // New Roster puts a roster on top of the list: made last to first, the list ends in the order of the data
  for (let t = teams.length - 1; t >= 0; t--) {
    const team = teams[t];
    const { factionid, killteamid } = team;
    b.now = new Date(Date.UTC(2026, 0, 1 + t, 18, 30)).toISOString();
    const made = (await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid, killteamid, rostername: `${team.killteamname} ${t + 1}`, CP: 3, VP: 2 })).body as StoredRoster;
    const rid = made.rosterid;
    const ready = fill.starter(factionid, killteamid)!.parts.flatMap((p) => p.ops);
    const kinds = team.fireteams.flatMap((ft) => ft.operatives);
    const spare = kinds.filter((k) => !ready.some((o) => o.op === k)).map((op) => ({ op, weapons: op.weapons }));
    const sent = (o: { op: Kind; weapons: Weapon[] }) => ({
      userid: 'local', rosterid: rid, factionid, killteamid, fireteamid: o.op.fireteamid, opid: o.op.opid, opname: o.op.opname,
      wepids: o.weapons.map((w) => w.wepid).join(','), eqids: '', notes: '',
    });
    local.addOperatives(rid, ready.map(sent));
    local.addOperatives(rid, spare.map(sent));

    // The roster page, the Dashboard and Spec Ops: every item of the kill team's own list is on one operative, and one
    // of the shared items (Battle Honours, Battle Scars, Rare and Universal Equipment) on the second operative
    const roster = local.getRoster(rid)!;
    const own = team.equipments.filter((e) => !e.u).map((e) => e.eqid!);
    const playing = t % 5 === 0;
    for (const [i, op] of [...roster.operatives].entries()) {
      const items = own.filter((_, n) => n % roster.operatives.length === i);
      if (i === 1) items.push(shared[t % shared.length]);
      if (i === 2 && t % 9 === 0) items.push('BS-SL');
      const name = named % 40 === 7 ? ODD[(named / 40 | 0) % ODD.length] : `${FIRST[named % FIRST.length]} ${LAST[named % LAST.length]}`;
      named++;
      const wounds = Number(op.maxW ?? 0);
      await call(page, 'POST', 'rosteroperative.php', {
        ...op, opname: name, eqids: items.join(','), notes: i % 3 === 0 ? `Note ${i + 1}\nline two, "quoted" & <i>marked</i>` : '',
        xp: (i * 7 + t) % 60, rested: i % 4, specialism: SPECIALISMS[(i + t) % SPECIALISMS.length], hidden: i >= ready.length && i % 2 ? 1 : 0,
        ...(playing ? { curW: Math.max(0, wounds - i), activated: i % 2, oporder: i % 2 ? 'engage' : 'conceal', isinjured: wounds && wounds - i < wounds / 2 ? 1 : 0 } : {}),
      });
    }
    await call(page, 'POST', 'roster.php', {
      userid: 'local', rosterid: rid, rostername: made.rostername, factionid, killteamid, seq: made.seq,
      notes: t % 2 ? `Notes of roster ${t + 1}` : '', CP: playing ? 4 : 3, TP: playing ? 2 : 1, VP: playing ? 5 : 2, RP: playing ? 1 : 0,
      ployids: playing ? team.ploys.strat.slice(0, 2).map((p) => p.ployid).join(',') : '', portraitcopyok: 0,
      keyword: team.customkeyword ? `TESTWORLD ${t + 1}` : '', reqpts: t % 6,
      stratnotes: t % 3 === 0 ? 'Strategic asset: a <b>workshop</b>' : '', eqnotes: t % 3 === 1 ? 'Stash: 2 grenades' : '', specopnotes: t % 3 === 2 ? 'Spec Op 1 of 3' : '',
    });
    if (playing) {
      const [first, second] = [...roster.tacops];
      await call(page, 'POST', 'rostertacop.php', { userid: 'local', rosterid: rid, tacopid: first.tacopid, revealed: 1, VP1: 1, VP2: 0 });
      await call(page, 'POST', 'rostertacop.php', { userid: 'local', rosterid: rid, tacopid: second.tacopid, revealed: 0, VP1: 0, VP2: 0 });
    }
  }

  // A kill team that is not in the data: New Roster refuses it, "Import Roster File" keeps it and counts it
  b.now = '2026-03-01T09:00:00.000Z';
  await local.importData({
    app: 'ktdash-offline-kt21', version: 1,
    rosters: [{ rosterid: 'gone0001', seq: 0, rostername: 'A team from another site', factionid: 'IMP', killteamid: 'NOPE', notes: 'kept', keyword: '', reqpts: 2, createddate: '2025-11-30T12:00:00.000Z' }],
    operatives: [
      { rosterid: 'gone0001', rosteropid: 'gone0001-a', seq: 0, opname: 'Nobody', factionid: 'IMP', killteamid: 'NOPE', fireteamid: 'NOPE', opid: 'LDR', wepids: 'A,B', eqids: 'X1', curW: 7, maxW: 9, xp: 12, rested: 1, specialism: 'Scout' },
      { rosterid: 'gone0001', rosteropid: 'gone0001-b', seq: 1, opname: 'No one', factionid: 'IMP', killteamid: 'NOPE', fireteamid: 'NOPE', opid: 'TRP', wepids: '', eqids: '', curW: 7 },
    ],
    tacops: [{ rosterid: 'gone0001', tacopid: 'ZZZ-REC-01OF', revealed: 1, VP1: 1, VP2: 1 }],
  }, false);

  // An operative as the site stored it before maxW existed: the first Kasrkin on the list
  const store = stored(b);
  const kasrkin = store.rosters.find((r) => r.killteamid === 'KAS')!;
  delete store.operatives.find((o) => o.rosterid === kasrkin.rosterid && o.seq === 0)!.maxW;

  // The operatives of BEFORE_WP36, as they were saved before the correction. A ready-made team that gives anything else stops here
  for (const [factionid, killteamid, opid, today, then] of BEFORE_WP36) {
    const roster = store.rosters.find((r) => r.factionid === factionid && r.killteamid === killteamid)!;
    const ops = store.operatives.filter((o) => o.rosterid === roster.rosterid && o.opid === opid);
    if (!ops.length || ops.some((o) => o.wepids !== today)) {
      throw new Error(`${killteamid} ${opid}: "Fill my team" gives ${ops.map((o) => String(o.wepids)).join(' | ')}, not ${today}. BEFORE_WP36 in tests/fixtures/old-pages.ts no longer fits.`);
    }
    for (const o of ops) o.wepids = then;
  }
  // The operatives of BEFORE_WP61, with the Wounds of that day
  for (const [factionid, killteamid, fireteamid, opid, today, then] of BEFORE_WP61) {
    const roster = store.rosters.find((r) => r.factionid === factionid && r.killteamid === killteamid)!;
    const ops = store.operatives.filter((o) => o.rosterid === roster.rosterid && o.fireteamid === fireteamid && o.opid === opid);
    if (!ops.length || ops.some((o) => o.curW !== today || o.maxW !== today)) {
      throw new Error(`${killteamid} ${opid}: stored with ${ops.map((o) => `${String(o.curW)} of ${o.maxW}`).join(' | ')}, not ${today}. BEFORE_WP61 in tests/fixtures/old-pages.ts no longer fits.`);
    }
    for (const o of ops) o.curW = o.maxW = then;
  }
  return store;
}

// node tests/fixtures/old-pages.ts --freeze writes the file again. Only when a difference is meant
if (process.argv.includes('--freeze')) {
  writeFileSync(FROZEN, lines(await buildStore()));
  console.log('written: tests/fixtures/ktdash21-db.json');
}
