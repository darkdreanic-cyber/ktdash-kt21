// Non-destructive upgrades for stored records. Each record carries `edition` + `schemaVersion`.
import { nowIso, uid, uniqueIds } from './ids.ts';
import { SCHEME_SCHEMA_VERSION, SOURCE_KINDS, TECHNIQUES, type ColourScheme, type PaintStep, type SchemeZone } from './paint.ts';
import type { AnyOperative, DataPack, MapsPack, MatchOperative, MatchSide, MatchState, Roster, RosterOperative } from './types.ts';
import { DATA_SCHEMA_VERSION, EDITIONS, MATCH_SCHEMA_VERSION, ROSTER_SCHEMA_VERSION } from './types.ts';

export class MigrationError extends Error {}
/** The record was saved by a newer version of the app. A restore stops at it: half of a newer backup would mislead. */
export class NewerVersionError extends MigrationError {}

function checkEdition(e: unknown): void {
  if (!EDITIONS.includes(e as never)) throw new MigrationError(`Unknown edition: ${String(e)}`);
}

/** Reject files of the wrong kind before they are stored: one bad record would stop the screens that list them. */
function checkShape(x: unknown, what: string, arrays: string[], strings: string[]): void {
  const r = (x ?? {}) as Record<string, unknown>;
  const bad = arrays.find((k) => !Array.isArray(r[k])) ?? strings.find((k) => typeof r[k] !== 'string');
  if (bad) throw new MigrationError(`This file is not a ${what} (no "${bad}").`);
}

/** Add a step here (version n -> n+1) whenever a schema changes; never edit old steps. */
const rosterSteps: Record<number, (r: Roster) => Roster> = {};
const matchSteps: Record<number, (m: MatchState) => MatchState> = {};
const packSteps: Record<number, (p: DataPack) => DataPack> = {};
const schemeSteps: Record<number, (s: ColourScheme) => ColourScheme> = {
  // 40k armies and kill teams became one list of factions, in which a kill team named like its faction is the faction itself
  1: (s) => {
    const { system, subfactionId, ...rest } = s as ColourScheme & { system?: unknown };
    if (system !== undefined && system !== '40k' && system !== 'killteam') throw new MigrationError(`Unknown game system: ${String(system)}`);
    return { ...rest, ...(subfactionId && subfactionId !== s.factionId && { subfactionId }) };
  },
};

function run<T extends { schemaVersion: number }>(rec: T, target: number, steps: Record<number, (x: T) => T>, what: string): T {
  let r = rec;
  const version = num(r.schemaVersion) ?? 1; // also when it was saved as text
  if (version !== r.schemaVersion) r = { ...r, schemaVersion: version };
  if (r.schemaVersion > target) throw new NewerVersionError(`${what} was saved by a newer version of the app (v${r.schemaVersion}).`);
  while (r.schemaVersion < target) {
    const step = steps[r.schemaVersion];
    if (!step) throw new MigrationError(`No migration for ${what} v${r.schemaVersion}`);
    r = { ...step(r), schemaVersion: r.schemaVersion + 1 };
  }
  return r;
}

// ---------- rosters, games and datacard edits, field by field ----------
// What can still be shown is repaired, never refused: a missing list is empty, a number saved as text is a number, an entry that is
// not an object is dropped. A field these checks do not know is kept as it is, so a record of a later build loses nothing here.
// The same record always gives the same result: nothing here reads the clock or makes a random id.

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
/** A number, also when it was saved as text. */
function num(x: unknown): number | undefined {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x) : NaN;
  return Number.isFinite(n) ? n : undefined;
}
/** Text, also when it was saved as a number. */
const str = (x: unknown): string | undefined => (typeof x === 'string' ? x : typeof x === 'number' && Number.isFinite(x) ? String(x) : undefined);
const flag = (x: unknown): boolean | undefined => (typeof x === 'boolean' ? x : undefined);
const records = (x: unknown): Rec[] => (Array.isArray(x) ? x.filter(isRec) : []);
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : []);
const stringList = (x: unknown): string[] | undefined => (Array.isArray(x) ? strings(x) : undefined);
const oneOf = (...allowed: string[]) => (x: unknown): string | undefined => (allowed.includes(x as string) ? (x as string) : undefined);
/** Numbers by key, such as VP per category. */
function numbers(x: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(isRec(x) ? x : {})) {
    const n = num(v);
    if (n !== undefined) out[k] = n;
  }
  return out;
}

/** Fields a record may lack. One of the right kind stays, one that reads as that kind becomes it, anything else is taken out. */
function optional(o: Rec, read: (x: unknown) => unknown, keys: string[]): void {
  for (const k of keys) {
    if (o[k] === undefined) continue;
    const v = read(o[k]);
    if (v === undefined) delete o[k];
    else o[k] = v;
  }
}

/** A uid of its own for each: a missing one is made from its place in the list, a repeated one gets "-2", "-3"... */
function ownUids<T extends { uid: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item, i) => {
    const base = item.uid || `op-${i + 1}`;
    let own = base;
    for (let n = 2; seen.has(own); n++) own = `${base}-${n}`;
    seen.add(own);
    return own === item.uid ? item : { ...item, uid: own };
  });
}

function rosterOperative(x: Rec): RosterOperative {
  // Without a typeId it stays: the roster shows it as "Unknown operative type", where it can be deleted
  const o: Rec = { ...x, uid: str(x.uid) ?? '', typeId: str(x.typeId) ?? '', weaponIds: strings(x.weaponIds), equipmentIds: strings(x.equipmentIds) };
  optional(o, str, ['name', 'specialism', 'notes']);
  optional(o, num, ['level']);
  return o as unknown as RosterOperative;
}

export function migrateRoster(r: Roster): Roster {
  checkShape(r, 'roster', ['operatives'], ['name', 'packId', 'teamId']);
  checkEdition(r.edition);
  const out = run(r, ROSTER_SCHEMA_VERSION, rosterSteps, 'Roster') as unknown as Rec;
  const settings: Rec = isRec(out.settings) ? { ...out.settings } : {};
  optional(settings, num, ['pointsLimit']);
  const fixed: Rec = {
    ...out, id: str(out.id) ?? '', operatives: ownUids(records(out.operatives).map(rosterOperative)), equipmentIds: strings(out.equipmentIds), settings,
    createdAt: str(out.createdAt) ?? '', updatedAt: str(out.updatedAt) ?? '',
  };
  optional(fixed, str, ['notes']);
  return fixed as unknown as Roster;
}

function matchSide(x: Rec, i: number): MatchSide {
  const s: Rec = {
    ...x, name: str(x.name) ?? `Player ${i + 1}`, cp: num(x.cp) ?? 0, vp: numbers(x.vp), ployUsage: numbers(x.ployUsage),
    startingOperatives: num(x.startingOperatives) ?? 0, // 0 is "not tracked": KT24 then asks for the kill grade by hand
  };
  optional(s, str, ['rosterId', 'packId', 'teamId', 'teamName']);
  optional(s, stringList, ['equipmentIds']);
  optional(s, flag, ['broken']);
  optional(s, oneOf('crit', 'tac', 'kill'), ['primaryOp']);
  return s as unknown as MatchSide;
}

/** Nothing for an operative that is on neither side: no screen could show it. */
function matchOperative(x: Rec): MatchOperative[] {
  const side = num(x.side);
  if (side !== 0 && side !== 1) return [];
  const maxWounds = num(x.maxWounds) ?? num(x.wounds) ?? 1;
  const incapacitated = x.incapacitated === true;
  const o: Rec = {
    ...x, uid: str(x.uid) ?? '', side, typeId: str(x.typeId) ?? '', name: str(x.name) ?? 'Operative',
    maxWounds, wounds: num(x.wounds) ?? (incapacitated ? 0 : maxWounds), incapacitated, activated: x.activated === true,
  };
  optional(o, oneOf('engage', 'conceal'), ['order']);
  optional(o, flag, ['counteracted', 'killOpIgnored', 'shaken', 'readied']);
  optional(o, num, ['fleshWounds']);
  optional(o, str, ['notes', 'specialism']);
  optional(o, stringList, ['weaponIds', 'equipmentIds']);
  return [o as unknown as MatchOperative];
}

export function migrateMatch(m: MatchState): MatchState {
  checkShape(m, 'game', ['operatives', 'sides', 'log'], ['id']);
  checkEdition(m.edition);
  const out = run(m, MATCH_SCHEMA_VERSION, matchSteps, 'Match') as unknown as Rec;
  // The type says two, and every screen reads both: checked here and nowhere else
  const sides = out.sides as unknown[];
  if (sides.length !== 2 || !sides.every(isRec)) throw new MigrationError('This game does not have two sides.');
  const fixed: Rec = {
    ...out, title: str(out.title) ?? '', createdAt: str(out.createdAt) ?? '', updatedAt: str(out.updatedAt) ?? '',
    turn: num(out.turn) ?? 0, phase: str(out.phase) ?? '', initiative: out.initiative === 0 || out.initiative === 1 ? out.initiative : null,
    sides: sides.map((s, i) => matchSide(s as Rec, i)), operatives: ownUids(records(out.operatives).flatMap(matchOperative)),
    log: records(out.log).map((e) => ({ ...e, at: str(e.at) ?? '', turn: num(e.turn) ?? 0, msg: str(e.msg) ?? '' })),
    finished: out.finished === true,
  };
  optional(fixed, (x) => (isRec(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => ['number', 'string', 'boolean'].includes(typeof v))) : undefined), ['meta']);
  return fixed as unknown as MatchState;
}

/** Restore asks this of every record before anything else: one of a newer version may have an edition or a shape that this version does not know. */
export function refuseNewer(kind: 'Roster' | 'Match' | 'Colour scheme', x: unknown): void {
  const target = { Roster: ROSTER_SCHEMA_VERSION, Match: MATCH_SCHEMA_VERSION, 'Colour scheme': SCHEME_SCHEMA_VERSION }[kind];
  const version = num(isRec(x) ? x.schemaVersion : undefined) ?? 1;
  if (version > target) throw new NewerVersionError(`${kind} was saved by a newer version of the app (v${version}).`);
}

/** The shape of OperativeOverride in db.ts. Written out here because db.ts needs the browser's types, which the tests are checked without. */
interface DatacardEdit { id: string; packId: string; teamId: string; operative: AnyOperative; updatedAt: string }

/** What a datacard lists by name: weapons, abilities and options. An entry that is not an object, or has no id or name, cannot be drawn. */
const named = (x: unknown): Rec[] => records(x).filter((r) => typeof r.id === 'string' && typeof r.name === 'string');

/** A weapon profile as a datacard draws it: KT24's has a list `wr`, KT21's a list `SR`, KT18's a `type`. Nothing for any other. */
function weaponProfile(x: Rec): Rec[] {
  const kt21 = Array.isArray(x.SR); // its `crit` is a list of rules. KT24's `crit` is a number, and is not touched
  if (!kt21 && !Array.isArray(x.wr) && typeof x.type !== 'string') return [];
  const p: Rec = { ...x };
  optional(p, stringList, kt21 ? ['wr', 'SR', 'crit'] : ['wr']);
  return [p];
}

/**
 * A datacard edit from a backup file. It is a whole datacard: without a name, stats and a list of weapons no screen can draw it, and it is
 * refused. What it lists is kept only when it can be drawn. Its id is made from its three parts, as saveOverride makes it, so the
 * editor's "revert" finds it.
 */
export function migrateOverride(o: DatacardEdit): DatacardEdit {
  const x = (isRec(o) ? o : {}) as Rec;
  const card = (isRec(x.operative) ? x.operative : {}) as Rec;
  const [packId, teamId, opId] = [x.packId, x.teamId, card.id];
  if (typeof packId !== 'string' || !packId || typeof teamId !== 'string' || !teamId || typeof opId !== 'string' || !opId) throw new MigrationError('This datacard edit does not say which datacard it is for.');
  if (typeof card.name !== 'string' || !isRec(card.stats) || !Array.isArray(card.weapons)) throw new MigrationError('This datacard edit is not a whole datacard.');
  const weapons = named(card.weapons).map((w) => ({ ...w, profiles: records(w.profiles).flatMap(weaponProfile) }));
  const operative: Rec = { ...card, keywords: strings(card.keywords), weapons, abilities: named(card.abilities) };
  optional(operative, stringList, ['specialisms', 'equipmentIds']);
  optional(operative, (v) => (Array.isArray(v) ? named(v) : undefined), ['options']);
  return { ...x, id: `${packId}/${teamId}/${opId}`, packId, teamId, operative, updatedAt: str(x.updatedAt) ?? '' } as unknown as DatacardEdit;
}

const text = (x: unknown): string => (typeof x === 'string' ? x : '');
const list = <T>(x: T[] | undefined): Partial<T>[] => (Array.isArray(x) ? x.filter((i) => i && typeof i === 'object') : []);

/** Also fills in what a scheme file written by hand may lack, and drops what is not what it should be. */
export function migrateScheme(s: ColourScheme): ColourScheme {
  checkShape(s, 'colour scheme', ['zones'], ['name']);
  const out = { ...run(s, SCHEME_SCHEMA_VERSION, schemeSteps, 'Colour scheme') };
  for (const k of ['factionId', 'subfactionId', 'customName', 'presetId'] as const) if (!text(out[k])) delete out[k];
  if (!Object.keys(SOURCE_KINDS).includes(out.source?.kind as string) || !text(out.source?.title)) delete out.source;
  const step = (p: Partial<PaintStep>): PaintStep => {
    const mix = Array.isArray(p.mix) ? p.mix.filter((m) => text(m)) : [];
    return {
      id: text(p.id) || uid('step'), paintId: text(p.paintId), ...(mix.length && { mix }),
      techniques: TECHNIQUES.filter((t) => Array.isArray(p.techniques) && p.techniques.includes(t)), note: text(p.note),
    };
  };
  const zone = (z: Partial<SchemeZone>): SchemeZone => ({
    id: text(z.id) || uid('zone'), name: text(z.name) || 'Zone', steps: uniqueIds(list(z.steps).map(step).filter((p) => p.paintId)), notes: text(z.notes),
  });
  const now = nowIso();
  return { ...out, id: text(out.id) || uid('scheme'), createdAt: text(out.createdAt) || now, updatedAt: text(out.updatedAt) || now, zones: uniqueIds(list(out.zones).map(zone)) };
}

export function migrateMaps(p: MapsPack): MapsPack {
  checkShape(p, 'maps pack', ['maps'], ['id']);
  return run(p, DATA_SCHEMA_VERSION, {}, 'Maps pack');
}

export function migratePack(p: DataPack): DataPack {
  checkShape(p, 'data pack', ['teams', 'factions'], ['id', 'title']);
  checkEdition(p.edition);
  if (typeof p.source?.importedAt !== 'string') throw new MigrationError('This data pack has no source information.');
  for (const t of p.teams) checkShape(t, 'kill team', ['operatives', 'ploys', 'equipment', 'rules'], ['id', 'name']);
  return run(p, DATA_SCHEMA_VERSION, packSteps, 'Data pack');
}
