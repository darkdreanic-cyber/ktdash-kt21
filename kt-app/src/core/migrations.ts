// Non-destructive upgrades for stored records. Each record carries `edition` + `schemaVersion`.
import { nowIso, uid, uniqueIds } from './ids.ts';
import { SCHEME_SCHEMA_VERSION, SOURCE_KINDS, TECHNIQUES, type ColourScheme, type PaintStep, type SchemeZone } from './paint.ts';
import type { AnyOperative, DataPack, Edition, MapsPack, MatchOperative, MatchSide, MatchState, Roster, RosterOperative } from './types.ts';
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
// A check may mend the shape of a record: a name that is not text, a uid that is missing or used twice, a list a roster lacks.
// It never writes a number or a state of a game that was not in the record. A record that could only be shown by making one up
// is damaged, and is refused whole. A field these checks do not know is kept as it is.
// The same record always gives the same result: nothing here reads the clock or makes a random id.

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x);
const isText = (x: unknown): boolean => typeof x === 'string';
const isFlag = (x: unknown): boolean => typeof x === 'boolean';
const isTexts = (x: unknown): boolean => Array.isArray(x) && x.every(isText);
const isOneOf = (...allowed: unknown[]) => (x: unknown): boolean => allowed.includes(x);
/** What a page can print as it is. */
const isPlain = (x: unknown): boolean => x === null || isNum(x) || isText(x) || isFlag(x);
/** Values by key, all of one kind: VP per category, the turn a ploy was used in, a game's small bookkeeping. */
const isMapOf = (is: (v: unknown) => boolean) => (x: unknown): boolean => isRec(x) && Object.values(x).every(is);
/** A number, also when it was saved as text. Only for the version of a record. */
function num(x: unknown): number | undefined {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x) : NaN;
  return Number.isFinite(n) ? n : undefined;
}
/** Text, also when it was saved as a number. Only for names, notes, dates and ids. */
const str = (x: unknown): string | undefined => (typeof x === 'string' ? x : typeof x === 'number' && Number.isFinite(x) ? String(x) : undefined);
const records = (x: unknown): Rec[] => (Array.isArray(x) ? x.filter(isRec) : []);

/** Says that a record could only be shown by making something up. `where` is for whoever looks into it. */
function damaged(what: string, where: string): never {
  throw new MigrationError(`This ${what} can't be shown: its saved data is damaged (${where}).`);
}

/** What a player reads at the table. Each field must be of its kind as it was saved, and none is changed. `may`: the record may lack them. */
function exact(o: Rec, is: (x: unknown) => boolean, keys: string[], fail: (key: string) => never, may = false): void {
  for (const k of keys) if (!(may && o[k] === undefined) && !is(o[k])) fail(k);
}

/** Names, notes and links a record may lack. Text stays, a number becomes text, anything else is taken out. */
function label(o: Rec, keys: string[]): void {
  for (const k of keys) {
    if (o[k] === undefined) continue;
    const v = str(o[k]);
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

function rosterOperative(x: Rec, i: number): RosterOperative {
  const bad = (k: string) => damaged('roster', `operative ${i + 1}, ${k}`);
  // Without a typeId it stays: the roster shows it as "Unknown operative type", where it can be deleted. Without its two lists it has taken nothing
  const o: Rec = { ...x, uid: str(x.uid) ?? '', typeId: str(x.typeId) ?? '', weaponIds: x.weaponIds ?? [], equipmentIds: x.equipmentIds ?? [] };
  exact(o, isTexts, ['weaponIds', 'equipmentIds'], bad);
  exact(o, isText, ['specialism'], bad, true);
  exact(o, isNum, ['level'], bad, true);
  label(o, ['name', 'notes']);
  return o as unknown as RosterOperative;
}

export function migrateRoster(r: Roster): Roster {
  checkShape(r, 'roster', ['operatives'], ['name', 'packId', 'teamId']);
  checkEdition(r.edition);
  const out = run(r, ROSTER_SCHEMA_VERSION, rosterSteps, 'Roster') as unknown as Rec;
  const bad = (k: string) => damaged('roster', k);
  // KT18: every screen reads a missing points limit as 100, so empty settings in place of lost ones would show a limit nobody saved
  if (out.edition === 'kt18') exact(out, isRec, ['settings'], bad);
  const fixed: Rec = {
    ...out, id: str(out.id) ?? '', operatives: ownUids(records(out.operatives).map(rosterOperative)), equipmentIds: out.equipmentIds ?? [],
    settings: out.settings ?? {}, createdAt: str(out.createdAt) ?? '', updatedAt: str(out.updatedAt) ?? '',
  };
  exact(fixed, isTexts, ['equipmentIds'], bad);
  exact(fixed, isRec, ['settings'], bad);
  exact(fixed.settings as Rec, isNum, ['pointsLimit'], bad, true);
  label(fixed, ['notes']);
  return fixed as unknown as Roster;
}

function matchSide(x: Rec, i: number): MatchSide {
  const bad = (k: string) => damaged('game', `side ${i + 1}, ${k}`);
  exact(x, isNum, ['cp', 'startingOperatives'], bad);
  exact(x, isMapOf(isNum), ['vp', 'ployUsage'], bad);
  exact(x, isTexts, ['equipmentIds'], bad, true);
  exact(x, isFlag, ['broken'], bad, true);
  exact(x, isOneOf('crit', 'tac', 'kill'), ['primaryOp'], bad, true);
  const s: Rec = { ...x, name: str(x.name) ?? `Player ${i + 1}` };
  label(s, ['rosterId', 'packId', 'teamId', 'teamName']);
  return s as unknown as MatchSide;
}

function matchOperative(x: Rec, i: number): MatchOperative {
  const bad = (k: string) => damaged('game', `operative ${i + 1}, ${k}`);
  exact(x, isOneOf(0, 1), ['side'], bad);
  exact(x, isText, ['typeId'], bad);
  exact(x, isNum, ['maxWounds', 'wounds'], bad);
  exact(x, isFlag, ['incapacitated', 'activated'], bad);
  exact(x, isOneOf('engage', 'conceal'), ['order'], bad, true);
  exact(x, isFlag, ['counteracted', 'killOpIgnored', 'shaken', 'readied'], bad, true);
  exact(x, isNum, ['fleshWounds'], bad, true);
  exact(x, isText, ['specialism'], bad, true);
  exact(x, isTexts, ['weaponIds', 'equipmentIds'], bad, true);
  const o: Rec = { ...x, uid: str(x.uid) ?? '', name: str(x.name) ?? 'Operative' };
  label(o, ['notes']);
  return o as unknown as MatchOperative;
}

/** A line of the log is kept as it is, or dropped: the log tells what happened, the game does not count with it. */
const isLogLine = (e: unknown): boolean => isRec(e) && isText(e.at) && isNum(e.turn) && isText(e.msg);

export function migrateMatch(m: MatchState): MatchState {
  checkShape(m, 'game', ['operatives', 'sides', 'log'], ['id']);
  checkEdition(m.edition);
  const out = run(m, MATCH_SCHEMA_VERSION, matchSteps, 'Match') as unknown as Rec;
  // The type says two, and every screen reads both: checked here and nowhere else
  const sides = out.sides as unknown[];
  if (sides.length !== 2 || !sides.every(isRec)) throw new MigrationError('This game does not have two sides.');
  const bad = (k: string) => damaged('game', k);
  exact(out, isNum, ['turn'], bad);
  exact(out, isText, ['phase'], bad);
  exact(out, isOneOf(0, 1, null), ['initiative'], bad);
  exact(out, isFlag, ['finished'], bad);
  exact(out, isMapOf((v) => isNum(v) || isText(v) || isFlag(v)), ['meta'], bad, true);
  const fixed: Rec = {
    ...out, title: str(out.title) ?? '', createdAt: str(out.createdAt) ?? '', updatedAt: str(out.updatedAt) ?? '',
    sides: sides.map((s, i) => matchSide(s as Rec, i)), operatives: ownUids(records(out.operatives).map(matchOperative)),
    log: (out.log as unknown[]).filter(isLogLine),
  };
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

/** The lists a weapon profile of each edition holds; every other field of a profile is a number, a text or nothing. */
const PROFILE_LISTS: Record<Edition, string[]> = { kt18: [], kt21: ['SR', 'crit', 'blank'], kt24: ['wr'] };

/** A weapon profile is of the card's edition, with nothing in it that a datacard cannot print: KT24's has a list `wr`, KT21's a list `SR`, KT18's a `type`. */
function isProfile(p: unknown, edition: Edition | undefined): boolean {
  if (!isRec(p)) return false;
  const shape: Edition | undefined = Array.isArray(p.SR) ? 'kt21' : Array.isArray(p.wr) ? 'kt24' : isText(p.type) ? 'kt18' : undefined;
  if (!shape || (edition && shape !== edition)) return false;
  return Object.entries(p).every(([k, v]) => v === undefined || (PROFILE_LISTS[shape].includes(k) ? isTexts(v) : isPlain(v)));
}

/** A weapon, an ability or an option: an object with an id and a name, and nothing in it that a datacard cannot print. */
const isNamed = (x: unknown, but?: string): boolean =>
  isRec(x) && isText(x.id) && isText(x.name) && Object.entries(x).every(([k, v]) => k === but || v === undefined || isPlain(v));
const isRule = (x: unknown): boolean => isNamed(x) && isText((x as Rec).text);

/**
 * A datacard edit is a whole datacard, and is kept as it is or refused: nothing is dropped from it, because which weapons, numbers and
 * rules a card has is what a player reads from it. Only its id (made from its three parts, as saveOverride makes it, so the editor's
 * "Revert" finds it), its date, and notes or a portrait that are not text are put right.
 * `edition` is the edition of its kill team where the caller knows it; else the start of the pack id says it ("kt24-ktdash"), or nothing does.
 */
export function migrateOverride(o: DatacardEdit, edition?: Edition): DatacardEdit {
  const x = (isRec(o) ? o : {}) as Rec;
  const card = (isRec(x.operative) ? x.operative : {}) as Rec;
  const [packId, teamId, opId] = [x.packId, x.teamId, card.id];
  if (typeof packId !== 'string' || !packId || typeof teamId !== 'string' || !teamId || typeof opId !== 'string' || !opId) throw new MigrationError('This datacard edit does not say which datacard it is for.');
  const of = edition ?? EDITIONS.find((e) => packId.startsWith(`${e}-`));
  const bad = (k: string) => damaged('datacard edit', k);
  exact(card, isText, ['name'], bad);
  exact(card, isMapOf((v) => isNum(v) || isText(v) || isTexts(v)), ['stats'], bad);
  exact(card, isTexts, ['keywords'], bad);
  exact(card, (v) => Array.isArray(v) && v.every((w) => isNamed(w, 'profiles') && Array.isArray((w as Rec).profiles) && ((w as Rec).profiles as unknown[]).every((p) => isProfile(p, of))), ['weapons'], bad);
  exact(card, (v) => Array.isArray(v) && v.every(isRule), ['abilities'], bad);
  exact(card, (v) => Array.isArray(v) && v.every(isRule), ['options'], bad, true);
  exact(card, isTexts, ['specialisms', 'equipmentIds'], bad, true);
  exact(card, isNum, ['cost', 'max', 'baseSize'], bad, true);
  exact(card, isFlag, ['isLeader', 'needsReview'], bad, true);
  exact(card, isText, ['fireteamId'], bad, true);
  const operative: Rec = { ...card };
  label(operative, ['notes']);
  if (operative.portrait !== undefined && !isText(operative.portrait)) delete operative.portrait;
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
