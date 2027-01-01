// Non-destructive upgrades for stored records. Each record carries `edition` + `schemaVersion`.
import { nowIso, uid, uniqueIds } from './ids.ts';
import { SCHEME_SCHEMA_VERSION, SOURCE_KINDS, readTechniques, type ColourScheme, type PaintStep, type SchemeZone } from './paint.ts';
import type { AnyOperative, DataPack, Edition, MapsPack, MatchOperative, MatchState, Roster, RosterOperative } from './types.ts';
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
  // Two joined technique tags became four. The old words are read in `readTechniques`, whatever the version, so this step only raises the
  // version: a build from before then refuses the scheme instead of dropping the tags it does not know
  2: (s) => s,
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
// A record is kept only when everything a player reads from it is in it, each of its kind. One that lacks such a field, or holds it
// as another kind, is damaged and is refused whole: nothing is filled in, and nothing is dropped from a list, to make it showable.
// Mended is only what no player reads: a uid that is missing or used twice, the id of a roster and of a datacard edit, a date that
// no screen prints, and the two parts of a roster that are always empty in its edition. A field these checks do not know is kept
// as it is. The same record always gives the same result: nothing here reads the clock or makes a random id.

type Rec = Record<string, unknown>;
type Is = (x: unknown) => boolean;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum: Is = (x) => typeof x === 'number' && Number.isFinite(x);
/** A number that a game counts up from nothing: CP, VP, a turn, flesh wounds, points. Never below 0. */
const isCount: Is = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const isText: Is = (x) => typeof x === 'string';
const isFlag: Is = (x) => typeof x === 'boolean';
const isOneOf = (...allowed: unknown[]): Is => (x) => allowed.includes(x);
/** A list in which every entry is of its kind. By place, so that a gap in a list is an entry that is not there. */
const isListOf = (is: Is): Is => (x) => {
  if (!Array.isArray(x)) return false;
  for (let i = 0; i < x.length; i++) if (!is(x[i])) return false;
  return true;
};
const isTexts = isListOf(isText);
const isRecs = isListOf(isRec);
/** What a page can print as it is. */
const isPlain: Is = (x) => x === null || isNum(x) || isText(x) || isFlag(x);

type Kinds = Record<string, Is>;
/**
 * An object of fields by name. Each field of `must` is there and of its kind; one of `may` is of its kind when it is there. Any
 * other field is one these checks do not know: it stays, when it is what `rest` allows. A field that is `undefined` is not there.
 */
const has = (must: Kinds, may: Kinds = {}, rest: Is = () => true): Is => (x) =>
  isRec(x) && Object.keys(must).every((k) => must[k](x[k]))
  && Object.entries(x).every(([k, v]) => v === undefined || Object.hasOwn(must, k) || (Object.hasOwn(may, k) ? may[k] : rest)(v));

/** A number, also when it was saved as text. Only for the version of a record. */
function num(x: unknown): number | undefined {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x) : NaN;
  return Number.isFinite(n) ? n : undefined;
}
/** Text, also when it was saved as a number. Only for what no player reads: an id, a uid, a date that no screen prints. */
const str = (x: unknown): string | undefined => (typeof x === 'string' ? x : typeof x === 'number' && Number.isFinite(x) ? String(x) : undefined);

/** Says that a record could only be shown by making something up. `where` is for whoever looks into it. */
function damaged(what: string, where: string): never {
  throw new MigrationError(`This ${what} can't be shown: its saved data is damaged (${where}).`);
}

/** What a player reads. Each field must be of its kind as it was saved, and none is changed. `may`: the record may lack them. */
function exact(o: Rec, is: Is, keys: string[], fail: (key: string) => never, may = false): void {
  for (const k of keys) if (!(may && o[k] === undefined) && !is(o[k])) fail(k);
}

/** The edition that the id of one of the app's own packs says ("kt24-ktdash"). A pack from a file may be called anything, and then says nothing. */
const editionOf = (packId: unknown): Edition | undefined => (typeof packId === 'string' ? EDITIONS.find((e) => packId.startsWith(`${e}-`)) : undefined);

/** A uid of its own for each: a missing one is made from its place in the list, a repeated one gets "-2", "-3"... No screen prints a uid. */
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
  // Which datacard it is and what it has taken is what its points, its card and a game made from it are read from
  exact(x, isText, ['typeId'], bad);
  exact(x, isTexts, ['weaponIds', 'equipmentIds'], bad);
  exact(x, isText, ['name', 'specialism', 'notes'], bad, true);
  exact(x, isCount, ['level', 'xp', 'rested'], bad, true);
  exact(x, isFlag, ['sitsOut'], bad, true);
  return { ...x, uid: str(x.uid) ?? '' } as unknown as RosterOperative;
}

/** A KT21 campaign. Requisition points are not isCount: the old page lets them be tapped below 0, and such a roster is whole. */
function checkCampaign(x: Rec): void {
  const bad = (k: string) => damaged('roster', `campaign, ${k}`);
  exact(x, isNum, ['requisition'], bad, true);
  exact(x, isText, ['assets', 'equipmentNotes', 'notes'], bad, true);
  exact(x, isTexts, ['settledGames'], bad, true);
}

export function migrateRoster(r: Roster): Roster {
  checkShape(r, 'roster', ['operatives'], ['name', 'packId', 'teamId']);
  checkEdition(r.edition);
  const out = run(r, ROSTER_SCHEMA_VERSION, rosterSteps, 'Roster') as unknown as Rec;
  const bad = (k: string) => damaged('roster', k);
  if ((editionOf(out.packId) ?? out.edition) !== out.edition) bad('edition');
  exact(out, isRecs, ['operatives'], bad);
  // The two parts of a roster that are mended when they are lost, each only where it is always empty, so that nothing is made up:
  // the roster's own equipment is chosen in KT24 alone, and the settings hold the points limit, which is KT18's alone. There
  // every roster has had its limit since the app's first build, and every screen reads a missing one as 100
  const kt18 = out.edition === 'kt18';
  const equipmentIds = out.edition === 'kt24' ? out.equipmentIds : out.equipmentIds ?? [];
  const settings = kt18 ? out.settings : out.settings ?? {};
  const fixed: Rec = {
    ...out, id: str(out.id) ?? '', operatives: ownUids((out.operatives as Rec[]).map(rosterOperative)), equipmentIds, settings,
    createdAt: str(out.createdAt) ?? '', updatedAt: str(out.updatedAt) ?? '',
  };
  exact(fixed, isTexts, ['equipmentIds'], bad);
  exact(fixed, kt18 ? has({ pointsLimit: isCount }) : has({}, { pointsLimit: isCount }), ['settings'], bad);
  exact(fixed, isText, ['notes', 'keyword'], bad, true);
  exact(fixed, isRec, ['campaign'], bad, true);
  if (isRec(fixed.campaign)) checkCampaign(fixed.campaign);
  return fixed as unknown as Roster;
}

/** VP by category. `killAdjust` (KT24) is a correction to the counted kill grade, and so may be below 0. */
const isVp = has({}, { killAdjust: isNum }, isCount);
/** By ploy: the turning point it was last used in (`ployUsage`), or how often it was used (`ployCount`, KT21). */
const isPloyUsage = has({}, {}, isCount);
/** KT21: a chosen Tac Op. One that does not say whether it is revealed would tell the opponent, or keep from him, what nobody saved. */
const isTacOp = has({ id: isText, revealed: isFlag });
/**
 * A game's bookkeeping. The rules count with these five (rulesets/kt18/index.ts, rulesets/kt24/game.ts and index.ts), so each is of
 * its kind when it is there: a text in place of the number of rounds would show "3/NaN". Any other key holds a number, a text or a switch.
 */
const isMeta = has({}, { rounds: isCount, cpTurn: isCount, cpShort: isCount, autoCp: isFlag, cpInit: isOneOf(0, 1) }, (v) => isNum(v) || isText(v) || isFlag(v));
/**
 * The bookkeeping that a game of each edition has had since the first build that kept any, so that a game without it has lost it.
 * KT24 has always noted in which turning point CP was last handed out: without that, setting initiative hands it out again. KT18
 * has kept the number of rounds and the switch for automatic CP together since it kept either: without one, the rules read six
 * rounds, or add CP by themselves. A KT18 game from before has no bookkeeping at all, and that says nothing.
 */
const OWN_META: Record<Edition, string[]> = { kt18: ['rounds', 'autoCp'], kt21: [], kt24: ['cpTurn'] };
/** A line of the log, as the Dashboard prints it. */
const isLogLine = has({ at: isText, turn: isCount, msg: isText });

/** Nothing of a side is mended: the names on the tabs, the kill team and the roster the tracker follows, CP, VP and the rest are all read. */
function checkSide(x: Rec, i: number, edition: unknown): void {
  const bad = (k: string) => damaged('game', `side ${i + 1}, ${k}`);
  exact(x, isText, ['name'], bad);
  exact(x, isText, ['rosterId', 'packId', 'teamId', 'teamName'], bad, true);
  if ((editionOf(x.packId) ?? edition) !== edition) bad('packId');
  exact(x, isCount, ['cp', 'startingOperatives'], bad);
  exact(x, isVp, ['vp'], bad);
  exact(x, isPloyUsage, ['ployUsage'], bad);
  exact(x, isTexts, ['equipmentIds'], bad, true);
  exact(x, isFlag, ['broken'], bad, true);
  exact(x, isOneOf('crit', 'tac', 'kill'), ['primaryOp'], bad, true);
  exact(x, isListOf(isTacOp), ['tacOps'], bad, true);
  exact(x, isCount, ['points'], bad, true);
  exact(x, isPloyUsage, ['ployCount'], bad, true);
}

/**
 * The states that every operative of a game of each edition has had since the app's first build (matchOperatives of each ruleset):
 * one without them has lost them. The other states came with later builds, so a game may lack them, and nothing can tell whether
 * one of those was lost or never there.
 */
const OWN_STATES: Record<Edition, string[]> = { kt18: ['fleshWounds', 'shaken', 'readied'], kt21: ['order'], kt24: ['order', 'counteracted'] };

function matchOperative(x: Rec, i: number, edition: Edition): MatchOperative {
  const bad = (k: string) => damaged('game', `operative ${i + 1}, ${k}`);
  /** A state that is of its kind when it is there, and is there when the edition has always had it. */
  const state = (is: Is, keys: string[]) => { for (const k of keys) exact(x, is, [k], bad, !OWN_STATES[edition].includes(k)); };
  exact(x, isOneOf(0, 1), ['side'], bad);
  exact(x, isText, ['typeId', 'name'], bad);
  // Not isCount: a datacard's Wounds may be typed below 0 in the editor, and a game takes its wounds from the card. Still a number:
  // isNum refuses NaN, a number without end and a number saved as text
  exact(x, isNum, ['maxWounds', 'wounds'], bad);
  exact(x, isFlag, ['incapacitated', 'activated'], bad);
  state(isOneOf('engage', 'conceal'), ['order']);
  state(isFlag, ['counteracted', 'killOpIgnored', 'shaken', 'readied']);
  state(isCount, ['fleshWounds']);
  state(isOneOf('on', 'off'), ['injury']);
  exact(x, isText, ['specialism', 'notes'], bad, true);
  exact(x, isTexts, ['weaponIds', 'equipmentIds'], bad, true);
  return { ...x, uid: str(x.uid) ?? '' } as unknown as MatchOperative;
}

export function migrateMatch(m: MatchState): MatchState {
  checkShape(m, 'game', ['operatives', 'sides', 'log'], ['id']);
  checkEdition(m.edition);
  const out = run(m, MATCH_SCHEMA_VERSION, matchSteps, 'Match') as unknown as Rec;
  // The type says two, and every screen reads both: checked here and nowhere else
  const sides = out.sides as Rec[];
  if (sides.length !== 2 || !isRecs(sides)) throw new MigrationError('This game does not have two sides.');
  const bad = (k: string) => damaged('game', k);
  // `updatedAt` is the date on the card of a saved game, so it is read like the title: `createdAt` is printed nowhere
  exact(out, isText, ['title', 'updatedAt', 'phase'], bad);
  exact(out, isCount, ['turn'], bad);
  exact(out, isOneOf(0, 1, null), ['initiative'], bad);
  exact(out, isFlag, ['finished'], bad);
  const edition = out.edition as Edition;
  exact(out, (v) => isMeta(v) && OWN_META[edition].every((k) => (v as Rec)[k] !== undefined), ['meta'], bad, edition !== 'kt24');
  // An entry that is not what its list holds is damage: a game without one of its models, or without a line of its log, is another game
  exact(out, isRecs, ['operatives'], bad);
  exact(out, isListOf(isLogLine), ['log'], bad);
  sides.forEach((s, i) => checkSide(s, i, edition));
  const operatives = ownUids((out.operatives as Rec[]).map((o, i) => matchOperative(o, i, edition)));
  // Every build has noted how many operatives each side starts with (startMatch of each ruleset; KT24 leaves out those its kill op
  // ignores), and none is ever added or taken away. A side with another number has lost a model without a trace, or has one twice
  sides.forEach((s, i) => { if (operatives.filter((o) => o.side === i && !o.killOpIgnored).length !== s.startingOperatives) bad(`side ${i + 1}, operatives`); });
  const fixed: Rec = { ...out, createdAt: str(out.createdAt) ?? '', operatives };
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

/** What the datacard editor can show in a box of its own: it lists every stat and every field of a weapon profile, also one these checks do not know. */
const isStat: Is = (v) => isNum(v) || isText(v) || isTexts(v);
const isProfileField: Is = (v) => isPlain(v) || isTexts(v);
/**
 * Every stat a datacard of each edition has (core/types.ts, and every published card), each a number but KT21's shape. All must be
 * there: a card that lacks one prints "undefined" for it, and a game counts with it. A stat of an edit may be below 0, as the editor
 * lets it be typed. `inv` (KT18) and `blank` (KT21) are the two stats a card may lack.
 */
const STATS: Record<Edition, Kinds> = {
  kt18: { M: isNum, WS: isNum, BS: isNum, S: isNum, T: isNum, W: isNum, A: isNum, Ld: isNum, Sv: isNum },
  kt21: { M: isNum, mShape: isText, mCount: isNum, APL: isNum, GA: isNum, DF: isNum, SV: isNum, W: isNum },
  kt24: { APL: isNum, move: isNum, save: isNum, wounds: isNum },
};
const isStats: Record<Edition, Is> = {
  kt18: has(STATS.kt18, { inv: isNum }, isStat), kt21: has(STATS.kt21, { blank: isTexts }, isStat), kt24: has(STATS.kt24, {}, isStat),
};
/** A weapon profile of each edition, with every number and text its line on a datacard prints. KT18's range is a number, or null for melee. */
const isProfile: Record<Edition, Is> = {
  kt18: has({ range: (v) => v === null || isNum(v), type: isText, S: isText, AP: isNum, D: isText }, { name: isText, abilities: isText, APText: isText }, isProfileField),
  kt21: has({ A: isNum, hit: isNum, D: isNum, DC: isNum, SR: isTexts }, { name: isText, hitText: isText, crit: isTexts, blank: isTexts }, isProfileField),
  kt24: has({ atk: isNum, hit: isNum, dmg: isNum, crit: isNum, wr: isTexts }, { name: isText, dmgText: isText }, isProfileField),
};
/**
 * A weapon has at least one profile: its line on the card is the numbers of its profiles, and no published weapon is without one.
 * KT18 alone counts points: there every card and every weapon has its cost, and a roster's points are added up from them.
 */
const isWeapon = (edition: Edition): Is => {
  const profiles: Is = (v) => isListOf(isProfile[edition])(v) && (v as unknown[]).length > 0;
  const weapon: Kinds = { id: isText, name: isText, type: isOneOf('ranged', 'melee'), profiles };
  return edition === 'kt18' ? has({ ...weapon, cost: isCount }, { kind: isText, isDefault: isFlag }) : has(weapon, { kind: isText, cost: isCount, isDefault: isFlag });
};
/** An ability, a unique action, a rule of the kill team or an option. An action has its AP cost, which the card prints beside its name. */
const isRule: Is = (x) => has({ id: isText, name: isText, text: isText }, { kind: isText, ap: isCount, wounds: isNum, was: isTexts })(x) && ((x as Rec).kind !== 'action' || isCount((x as Rec).ap));

/**
 * A datacard edit is a whole datacard, and is kept as it is or refused: which weapons, numbers and rules a card has is what a player
 * reads from it, so nothing is dropped from it and nothing in it is put right. Only its id is made from its three parts, as
 * saveOverride makes it, so that the editor's "Revert" finds it, and a date that is not text is emptied: no screen prints either.
 * The card must be one of its edition. That is the edition of its kill team where the caller knows it; else what the pack's id says
 * ("kt24-ktdash"); else the one edition whose stats the card has, all of them.
 */
export function migrateOverride(o: DatacardEdit, edition?: Edition): DatacardEdit {
  const x = (isRec(o) ? o : {}) as Rec;
  const card = (isRec(x.operative) ? x.operative : {}) as Rec;
  const [packId, teamId, opId] = [x.packId, x.teamId, card.id];
  if (typeof packId !== 'string' || !packId || typeof teamId !== 'string' || !teamId || typeof opId !== 'string' || !opId) throw new MigrationError('This datacard edit does not say which datacard it is for.');
  const bad = (k: string) => damaged('datacard edit', k);
  exact(card, isText, ['name'], bad);
  const of = edition ?? editionOf(packId) ?? EDITIONS.find((e) => isStats[e](card.stats));
  if (!of) return bad('stats');
  exact(card, isStats[of], ['stats'], bad);
  exact(card, has({}, {}, isText), ['statText'], bad, true);
  exact(card, isTexts, ['keywords'], bad);
  exact(card, isListOf(isWeapon(of)), ['weapons'], bad);
  exact(card, isListOf(isRule), ['abilities'], bad);
  exact(card, isListOf(isRule), ['options'], bad, true);
  exact(card, isTexts, ['specialisms', 'equipmentIds'], bad, true);
  exact(card, isCount, ['cost'], bad, of !== 'kt18');
  exact(card, isCount, ['max', 'baseSize'], bad, true);
  exact(card, has({}, {}, isCount), ['equipmentCosts'], bad, true);
  exact(card, isFlag, ['isLeader', 'needsReview'], bad, true);
  exact(card, isText, ['fireteamId', 'notes', 'portrait'], bad, true);
  return { ...x, id: `${packId}/${teamId}/${opId}`, packId, teamId, operative: card, updatedAt: str(x.updatedAt) ?? '' } as unknown as DatacardEdit;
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
    return { id: text(p.id) || uid('step'), paintId: text(p.paintId), ...(mix.length && { mix }), techniques: readTechniques(p.techniques), note: text(p.note) };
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
