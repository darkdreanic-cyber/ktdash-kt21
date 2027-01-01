// Kill Team 2021 rosters of KTDash's old pages (js/local-api.js, one piece of text in the browser's small store) as rosters of the app,
// and back. Pure: it is given the text and gives records. It reads and writes nothing itself, and has no clock and no random id, so the
// same text always gives the same rosters.
//
// What comes over is in OLD_FIELDS under `comes`. Everything else stays in the old text, which the copy keeps word for word (`kept` in
// Receipt): the game going on, the marks for photos, and what this file does not know. Nothing is made up: a roster with a value that is
// not of its kind is left out and named, and a kill team, operative, weapon or item that is not in the data is kept as it is and named.
// tests/kt21-old-rosters.test.ts asks the old code which fields it writes, and fails when one is missing here.
import { migrateRoster } from '../core/migrations.ts';
import type { DataPack, Kt21Operative, Kt21Team, Roster, RosterCampaign, RosterOperative } from '../core/types.ts';
import { ROSTER_SCHEMA_VERSION } from '../core/types.ts';
import { kt21Items } from '../rulesets/kt21/items.ts';

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

interface Fields {
  /** Stands in the app's roster. */
  comes: string[];
  /** The game going on. */
  game: string[];
  /** The player's own photos stay behind (M34). */
  photo: string[];
  /** The old pages never write anything else in them. */
  always: Record<string, string>;
}
/** Every field the old pages write. */
export const OLD_FIELDS: Record<'rosters' | 'operatives' | 'tacops', Fields> = {
  rosters: {
    comes: ['rosterid', 'rostername', 'factionid', 'killteamid', 'seq', 'notes', 'keyword', 'reqpts', 'stratnotes', 'eqnotes', 'specopnotes', 'createddate'],
    game: ['TP', 'CP', 'VP', 'RP', 'ployids'],
    photo: ['hascustomportrait', 'portraitcopyok'],
    always: { userid: 'local', eqids: '', tacopids: '' },
  },
  operatives: {
    comes: ['rosterid', 'rosteropid', 'seq', 'opname', 'factionid', 'killteamid', 'fireteamid', 'opid', 'wepids', 'eqids', 'notes', 'specialism', 'xp', 'rested', 'hidden'],
    game: ['curW', 'maxW', 'activated', 'oporder', 'isinjured'],
    photo: ['hascustomportrait'],
    always: { userid: 'local' },
  },
  tacops: { comes: [], game: ['rosterid', 'tacopid', 'revealed', 'VP1', 'VP2'], photo: [], always: { userid: 'local' } },
};

/** Something of a roster that a person should know of. All but `field` is in the roster, as it was saved. */
export interface Look {
  kind: 'team' | 'operative' | 'weapon' | 'item' | 'field';
  /** The id that is not in the data, or the name of the field that stays in the kept text. */
  what: string;
  /** Which operative: its place in the roster, from 0. */
  at?: number;
}
export interface OldRoster {
  roster: Roster;
  look: Look[];
  /** How many own photos stay behind: the roster's and its operatives'. */
  photos: number;
}
/** A roster that could only be brought over by making something up. Its text stays in the kept copy. */
export interface LeftOut { name: string; why: string }
export type OldStore =
  /** Nothing was ever saved here. */
  | { state: 'none' }
  /** There is something, and it cannot be read. Never to be taken for `none`: the old pages do, and write over it. */
  | { state: 'unreadable'; why: string }
  | {
    state: 'read';
    /** In the order of the old list: `updatedAt` steps down by a thousandth of a second, because the app lists the newest first. */
    rosters: OldRoster[];
    leftOut: LeftOut[];
    /** Operatives that belong to no roster: no page shows them. Above 0 a roster may be short of one, and the person has to be told. */
    strays: number;
  };

// ---------- reading ----------

/** Why a roster cannot come over. */
class Damaged extends Error {}

/** Text, as the old code makes it (`str` in js/local-api.js). Not from a list or an object: that is damage, not text. */
function text(x: unknown, field: string): string {
  if (x === undefined || x === null) return '';
  if (typeof x === 'string') return x;
  if (typeof x === 'number' && Number.isFinite(x)) return String(x);
  throw new Damaged(field);
}

/** A number, as the old code makes it (`int`), also when it was saved as text. Words, and a number without end, are damage. */
function num(x: unknown, field: string): number {
  if (x === undefined || x === null || x === '' || x === false) return 0;
  if (x === true) return 1;
  const n = typeof x === 'number' ? x : typeof x === 'string' && /^\s*-?\d+\s*$/.test(x) ? Number(x) : NaN;
  if (!Number.isFinite(n)) throw new Damaged(field);
  return n;
}

/** A number no button of the old pages takes below 0. */
function count(x: unknown, field: string): number {
  const n = num(x, field);
  if (n < 0) throw new Damaged(field);
  return n;
}

/** The ids of a list with commas, each once: the old pages ask only whether an id is in it, and write some twice. Never trimmed: two weapons have a space at the end of their id. */
const ids = (x: unknown, field: string): string[] => [...new Set(text(x, field).split(',').filter(Boolean))];

/** The order of the old lists: by `seq`, then as stored. */
const bySeq = (list: Rec[]): Rec[] => {
  const seq = (x: Rec) => { const n = Number(x.seq); return Number.isFinite(n) ? n : 0; };
  return list.map((x, i) => ({ x, i })).sort((a, b) => seq(a.x) - seq(b.x) || a.i - b.i).map(({ x }) => x);
};

/** `base`, or `base-2`, `base-3`... when it was given out or is another one's own. */
function ownId(base: string, given: Set<string>, others: Set<string>): string {
  let id = base;
  for (let n = 2; given.has(id) || (id !== base && others.has(id)); n++) id = `${base}-${n}`;
  given.add(id);
  return id;
}

/** What is in a record beside the fields that come over, the game and the photos: an unknown field, or one that never held anything. */
function unknownIn(x: Rec, { comes, game, photo, always }: Fields): string[] {
  return Object.keys(x).filter((k) => !comes.includes(k) && !game.includes(k) && !photo.includes(k) && !(Object.hasOwn(always, k) && (x[k] ?? '') === always[k]));
}

/** `{ key: value }`, or nothing when the value is empty: in the app a missing field reads the same. */
const given = <K extends string, V>(key: K, value: V): Partial<Record<K, V>> => (value ? { [key]: value } as Record<K, V> : {});

/** The app's id of an old roster, and the uid of an old operative. Made from the old one, so that a second copy is the same roster. */
const appId = (oldId: string) => `kt21-${oldId}`;

function convert(r: Rec, ops: Rec[], id: string, uids: Set<string>, pack: DataPack, now: number): OldRoster {
  const look: Look[] = unknownIn(r, OLD_FIELDS.rosters).map((what) => ({ kind: 'field', what }));
  const [faction, killteam] = [text(r.factionid, 'factionid'), text(r.killteamid, 'killteamid')];
  const teamId = `${faction}-${killteam}`;
  const team = pack.teams.find((t) => t.id === teamId) as Kt21Team | undefined;
  if (!team) look.push({ kind: 'team', what: teamId });
  const items = kt21Items(team, pack);
  const givenUids = new Set<string>();

  const operatives = ops.map((o, at): RosterOperative => {
    const where = (field: string) => `operative ${at + 1}, ${field}`;
    const say = (kind: Look['kind'], what: string) => look.push({ kind, what, at });
    for (const what of unknownIn(o, OLD_FIELDS.operatives)) say('field', what);
    const [fa, kt, ft, op] = ['factionid', 'killteamid', 'fireteamid', 'opid'].map((k) => text(o[k], where(k)));
    // An operative of another kill team (only a file made by hand has one) must not become the one that has the same id here
    const typeId = fa === faction && kt === killteam ? `${ft}-${op}` : [fa, kt, ft, op].join('/');
    const type = team?.operatives.find((t) => t.id === typeId);
    if (team && !type) say('operative', typeId);
    const weaponIds = ids(o.wepids, where('wepids'));
    if (type) for (const w of weaponIds) if (!type.weapons.some((x) => x.id === w)) say('weapon', w);
    const equipmentIds = ids(o.eqids, where('eqids')).flatMap((oldId) => {
      const means = items.filter((e) => e.oldId === oldId).map((e) => e.id);
      if (team && !means.length) say('item', oldId);
      return means.length ? means : [oldId];
    });
    return {
      uid: ownId(appId(text(o.rosteropid, where('rosteropid'))), givenUids, uids), typeId, ...given('name', text(o.opname, where('opname'))), weaponIds, equipmentIds,
      ...given('specialism', text(o.specialism, where('specialism'))), ...given('xp', count(o.xp, where('xp'))), ...given('rested', count(o.rested, where('rested'))),
      ...given('sitsOut', num(o.hidden, where('hidden')) !== 0), ...given('notes', text(o.notes, where('notes'))),
    };
  });

  const campaign: RosterCampaign = {
    ...given('requisition', num(r.reqpts, 'reqpts')), ...given('assets', text(r.stratnotes, 'stratnotes')),
    ...given('equipmentNotes', text(r.eqnotes, 'eqnotes')), ...given('notes', text(r.specopnotes, 'specopnotes')),
  };
  const roster: Roster = {
    id, edition: 'kt21', schemaVersion: ROSTER_SCHEMA_VERSION, name: text(r.rostername, 'rostername'), packId: pack.id, teamId, operatives, equipmentIds: [], settings: {},
    ...given('notes', text(r.notes, 'notes')), ...given('keyword', text(r.keyword, 'keyword')), ...(Object.keys(campaign).length > 0 && { campaign }),
    createdAt: text(r.createddate, 'createddate'), updatedAt: new Date(now).toISOString(),
  };
  return { roster: migrateRoster(roster), look, photos: [r, ...ops].filter((x) => Number(x.hascustomportrait) > 0).length };
}

/**
 * The old pages' rosters as rosters of the app. `text` is the whole saved text, or what a backup or roster file of the old pages holds.
 * `now` is the time of the copy. The list is not cut short by one bad roster: it is left out and named.
 */
export function readOldStore(saved: string | null | undefined, pack: DataPack, now: string): OldStore {
  if (!saved) return { state: 'none' };
  let d: unknown;
  try {
    d = JSON.parse(saved);
  } catch (e) {
    return { state: 'unreadable', why: (e as Error).message };
  }
  if (!isRec(d) || !Array.isArray(d.rosters)) return { state: 'unreadable', why: 'no list of rosters' };
  if (!Array.isArray(d.operatives)) return { state: 'unreadable', why: 'no list of operatives' };

  const idOf = (x: unknown, key: string): string => (isRec(x) && (typeof x[key] === 'string' || typeof x[key] === 'number') ? String(x[key]) : '');
  const all = d.rosters as unknown[], allOps = d.operatives as unknown[];
  const known = new Set(all.map((r) => idOf(r, 'rosterid')).filter(Boolean));
  const ops = allOps.filter((o): o is Rec => known.has(idOf(o, 'rosterid')));
  const rosterIds = new Set([...known].map(appId)), uids = new Set(ops.map((o) => appId(idOf(o, 'rosteropid'))));
  const given = new Set<string>();
  const rosters: OldRoster[] = [], leftOut: LeftOut[] = [];
  const start = Date.parse(now);
  for (const r of bySeq(all.map((x) => (isRec(x) ? x : {})))) {
    const oldId = idOf(r, 'rosterid');
    try {
      if (!oldId) throw new Damaged('rosterid');
      const id = ownId(appId(oldId), given, rosterIds);
      rosters.push(convert(r, bySeq(ops.filter((o) => idOf(o, 'rosterid') === oldId)), id, uids, pack, start - rosters.length));
    } catch (e) {
      leftOut.push({ name: typeof r.rostername === 'string' ? r.rostername : '', why: (e as Error).message });
    }
  }
  return { state: 'read', rosters, leftOut, strays: allOps.length - ops.length };
}

/**
 * The very early kind of roster, which the old My Rosters turns into ordinary ones and removes when it is opened (importV1Teams in
 * js/app.js). Read only after the switch, or they come over twice. Its six fields of an operative and three of a team, as that
 * function reads them. They have no id, so the place in the list is one. The last team comes first: that function puts each on top.
 */
export function readEarlyTeams(saved: string | null | undefined, pack: DataPack, now: string): OldStore {
  if (!saved) return { state: 'none' };
  let teams: unknown;
  try {
    teams = JSON.parse(saved);
  } catch (e) {
    return { state: 'unreadable', why: (e as Error).message };
  }
  if (!Array.isArray(teams)) return { state: 'unreadable', why: 'no list of teams' };
  const list = teams.map((t) => (isRec(t) ? t : {}));
  return readOldStore(JSON.stringify({
    // A team without its list of operatives is damage, not an empty team: without an id it is left out and named
    rosters: list.map((t, i) => ({ rosterid: Array.isArray(t.operatives) ? `early-${i + 1}` : '', seq: -i, rostername: t.teamname, factionid: t.factionid, killteamid: t.killteamid })),
    operatives: list.flatMap((t, i) => (Array.isArray(t.operatives) ? t.operatives as unknown[] : []).map((o, j) => {
      const x = isRec(o) ? o : {};
      return {
        rosterid: `early-${i + 1}`, rosteropid: `early-${i + 1}-${j + 1}`, seq: j, factionid: x.factionid, killteamid: x.killteamid, fireteamid: x.fireteamid, opid: x.opid,
        opname: x.opname, wepids: Array.isArray(x.wepids) ? x.wepids.join(',') : x.wepids,
      };
    })),
  }), pack, now);
}

// ---------- and back ----------

export interface OldFile { app: 'ktdash-offline-kt21'; version: 1; exported: string; rosters: Rec[]; operatives: Rec[]; tacops: Rec[]; portraits: Record<string, string> }

/**
 * Rosters of the app as a backup file of the old pages. The order of the list is the app's: last changed first. What the app's roster
 * does not hold is as in a new roster there: no game going on, every operative with all its Wounds, no photo. `settledGames` has no place.
 */
export function toOldFile(rosters: Roster[], pack: DataPack, now: string): OldFile {
  const old = (id: string) => id.replace(/^kt21-/, '');
  const out: OldFile = { app: 'ktdash-offline-kt21', version: 1, exported: now, rosters: [], operatives: [], tacops: [], portraits: {} };
  const list = rosters.filter((r) => r.edition === 'kt21').sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  list.forEach((r, seq) => {
    const team = pack.teams.find((t) => t.id === r.teamId) as Kt21Team | undefined;
    // No faction's id has a hyphen; six fire teams of the Inquisitorial Agents have one in theirs, and no operative's has
    const at = r.teamId.indexOf('-');
    const own = [r.teamId.slice(0, at), r.teamId.slice(at + 1)];
    const items = kt21Items(team, pack);
    out.rosters.push({
      userid: 'local', rosterid: old(r.id), seq, rostername: r.name, factionid: own[0], killteamid: own[1], notes: r.notes ?? '', keyword: r.keyword ?? '',
      TP: 1, CP: 2, VP: 2, RP: 0, hascustomportrait: 0, portraitcopyok: 0, eqids: '', ployids: '', tacopids: '', reqpts: r.campaign?.requisition ?? 0,
      stratnotes: r.campaign?.assets ?? '', eqnotes: r.campaign?.equipmentNotes ?? '', specopnotes: r.campaign?.notes ?? '', createddate: r.createdAt,
    });
    r.operatives.forEach((o, place) => {
      const cut = o.typeId.lastIndexOf('-');
      const [factionid, killteamid, fireteamid, opid] = o.typeId.includes('/') ? o.typeId.split('/') : [...own, o.typeId.slice(0, cut), o.typeId.slice(cut + 1)];
      const wounds = (team?.operatives.find((t) => t.id === o.typeId) as Kt21Operative | undefined)?.stats.W ?? 0;
      out.operatives.push({
        userid: 'local', rosterid: old(r.id), rosteropid: old(o.uid), seq: place, opname: o.name ?? '', factionid, killteamid, fireteamid, opid, wepids: o.weaponIds.join(','),
        eqids: [...new Set(o.equipmentIds.map((id) => items.find((e) => e.id === id)?.oldId ?? id))].join(','), curW: wounds, notes: o.notes ?? '', activated: 0, hidden: o.sitsOut ? 1 : 0,
        xp: o.xp ?? 0, oporder: 'conceal', hascustomportrait: 0, specialism: o.specialism ?? '', isinjured: 0, rested: o.rested ?? 0, ...(wounds > 0 && { maxW: wounds }),
      });
    });
  });
  return out;
}

// ---------- was it changed since the copy? ----------

/**
 * Not part of the fingerprint, each in its own place alone: ids, dates and the version, and who plays tonight. Everything else is, also a
 * field that comes later. But empty counts like missing, as an old roster has it: a later field must never mean something by false, 0 or '' that a missing one does not. */
const NOT_OF_ROSTER = ['id', 'schemaVersion', 'createdAt', 'updatedAt'], NOT_OF_OPERATIVE = ['uid', 'sitsOut'];
/** The old pages change the order of these two lists of an operative by themselves. */
const IN_ANY_ORDER = ['weaponIds', 'equipmentIds'];

/** A value without what is empty and without the fields `not`, its fields in one order. The lists `sets` are sets. Both only on `x` itself, never deeper. */
function bare(x: unknown, not: string[] = [], sets: string[] = []): unknown {
  if (Array.isArray(x)) return x.length === 0 ? undefined : x.map((v) => bare(v) ?? null);
  if (!isRec(x)) return x || undefined;
  const kept = Object.keys(x).sort().flatMap((k) => {
    const v = not.includes(k) ? undefined : sets.includes(k) && Array.isArray(x[k]) ? bare([...new Set(x[k])].sort()) : bare(x[k]);
    return v === undefined ? [] : [[k, v] as const];
  });
  return kept.length ? Object.fromEntries(kept) : undefined;
}

/**
 * Says whether two rosters are the same to their player. An old roster is turned into the app's first, so that one fingerprint serves both
 * sides. It is stored in the receipts on people's devices: another rule here makes every roster look changed on both sides, and so doubles
 * it. A new optional field changes nothing for a roster that lacks it. "1:" is the number of the rule.
 */
export function fingerprint(r: Roster): string {
  const operatives = Array.isArray(r.operatives) ? r.operatives.map((o) => bare(o, NOT_OF_OPERATIVE, IN_ANY_ORDER)) : r.operatives;
  const s = JSON.stringify(bare({ ...r, operatives }, NOT_OF_ROSTER));
  // cyrb53: 53 bits. Not against anybody, only to tell one version of a roster from the next
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `1:${(4294967296 * (2097151 & b) + (a >>> 0)).toString(16)}`;
}

/** What the receipt knows of one old roster. */
export interface Seen {
  /** Fingerprint of the old roster last taken in or told, not the last one looked at. While the roster is deleted here it stays as it was: what changed meanwhile waits. */
  old: string;
  /** Fingerprint of the app's copy as the copy tool wrote it. Any other one today: the player changed it here. */
  copy: string;
  /**
   * The one further roster that stands beside the copy, since both were changed: its id, and its fingerprint as written. Its id ends in "~2", which
   * no id of the old pages can hold (`safeId` and `shortId` in js/local-api.js), so it is never another old roster's.
   */
  beside?: { id: string; copy: string };
}
/** Kept by the app beside the rosters it copied: one record, written in the same step as they are. */
export interface Receipt {
  at: string;
  /** The old pages' own text at the first copy, word for word. Never replaced. */
  kept: string;
  /** Their text when it was last looked at, where it is another one. */
  later?: string;
  /** By the id of the app's roster. */
  rosters: Record<string, Seen>;
}
/**
 * What the copy does with one old roster:
 * - `add`: it is new.
 * - `nothing`: nothing changed on the old side, or the same is here already, or it was deleted here and stays so.
 * - `differs`: first seen, and another version of it is here already, from a backup file. Nothing is written, and the person is told, once.
 *   Both stand: the app's under its id, the old one in what `readOldStore` gives.
 * - `update`: only the old one changed. Its copy is written over, under the same id.
 * - `beside`: both changed. It is added as a further roster, once.
 * - `update-beside`: that further roster is written over.
 * - `both-changed`: the further roster was changed here too. Nothing is written, and the person is told.
 */
export type Step = 'add' | 'nothing' | 'update' | 'beside' | 'update-beside' | 'both-changed' | 'differs';

function stepFor(now: string, seen: Seen | undefined, copy: Roster | undefined, beside: Roster | undefined): Step {
  if (!seen) return !copy ? 'add' : fingerprint(copy) === now ? 'nothing' : 'differs';
  if (now === seen.old) return 'nothing';
  if (seen.beside) return !beside ? 'nothing' : fingerprint(beside) === seen.beside.copy ? 'update-beside' : 'both-changed';
  if (!copy || fingerprint(copy) === now) return 'nothing';
  if (fingerprint(copy) === seen.copy) return 'update';
  // A further roster this receipt knows nothing of came from a backup file: it may hold the player's work, so it is not written over
  return beside ? 'both-changed' : 'beside';
}

/**
 * One crossing: which rosters to store, and the receipt to store with them in the same step. `saved` is the old text, `old` what
 * `readOldStore` made of it, `have` the app's rosters of today. `named` gives the further roster its name, with its date.
 * Nothing is ever deleted, and no roster that the player changed in the app is written over.
 * `waits`: the ids of old rosters that changed while their copy, or the further roster, is deleted here. Said at every opening until it is
 * back or the change is undone; stored nowhere.
 */
export function crossOver(
  saved: string, old: OldRoster[], receipt: Receipt | undefined, have: Roster[], now: string, named: (name: string) => string,
): { put: Roster[]; receipt: Receipt; steps: Record<string, Step>; waits: string[] } {
  const mine = new Map(have.map((r) => [r.id, r]));
  const out: Receipt = { at: now, kept: receipt?.kept ?? saved, ...(receipt && receipt.kept !== saved && { later: saved }), rosters: { ...receipt?.rosters } };
  const put: Roster[] = [], steps: Record<string, Step> = {}, waits: string[] = [];
  for (const { roster } of old) {
    const seen = receipt?.rosters[roster.id];
    const print = fingerprint(roster);
    const beside = { ...roster, id: `${roster.id}~2`, name: named(roster.name) };
    const copy = mine.get(roster.id);
    const step = (steps[roster.id] = stepFor(print, seen, copy, mine.get(beside.id)));
    if (step === 'add' || step === 'update') put.push(roster);
    if (step === 'beside' || step === 'update-beside') put.push(beside);
    // A roster that was here from a file and differs counts as changed here: it must not be written over
    const same = !seen || step === 'update' || (copy && fingerprint(copy) === print);
    // Deleted here: the change is not ticked off, for the roster can come back from a backup file, and then it counts
    const last = seen && step === 'nothing' && !same ? seen.old : print;
    if (last !== print) waits.push(roster.id);
    out.rosters[roster.id] = {
      old: last, copy: same ? print : seen.copy,
      ...(step === 'beside' || step === 'update-beside' ? { beside: { id: beside.id, copy: fingerprint(beside) } } : seen?.beside && { beside: seen.beside }),
    };
  }
  return { put, receipt: out, steps, waits };
}
