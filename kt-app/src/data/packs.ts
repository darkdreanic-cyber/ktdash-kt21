// Loading data packs (bundled with the app by the importer, or picked from a file) into IndexedDB.
import { exportSettings, restoreSettings } from '../store/settings.ts';
import { convertKtdash21, parseKt21Data } from './ktdash21.ts';
import { db, type OperativeOverride } from '../core/db.ts';
import { nowIso } from '../core/ids.ts';
import { migrateMaps, migrateMatch, migrateOverride, migratePack, migrateRoster, migrateScheme, refuseNewer } from '../core/migrations.ts';
import type { ColourScheme } from '../core/paint.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, MapsPack, MatchState, PackIndexEntry, Roster } from '../core/types.ts';
import type { PackNamed } from '../rulesets/starters.ts';
import { DATA_URL, HOSTED } from '../site.ts';
import { useApp } from '../store/appStore.ts';
import { SAMPLE_PACKS } from './samples.ts';

export interface TeamRef {
  packId: string;
  team: AnyKillTeam;
}

async function fetchJson<T>(file: string): Promise<T | undefined> {
  try {
    const r = await fetch(DATA_URL + file, { cache: 'no-cache' });
    if (!r.ok) return undefined;
    return (await r.json()) as T;
  } catch {
    return undefined;
  }
}

/** Copy bundled packs into IndexedDB when they're new or were re-imported. Returns the titles of those that changed and that failed. */
export async function syncBundledPacks(force = false): Promise<{ changed: string[]; failed: string[] }> {
  const changed: string[] = [];
  const failed: string[] = [];
  // The published site always comes with real data
  if (!HOSTED) for (const s of SAMPLE_PACKS) if (!(await db.packs.get(s.id))) await db.packs.put(s);
  const index = await fetchJson<PackIndexEntry[]>('index.json');
  for (const entry of index ?? []) {
    const current = await (entry.kind === 'maps' ? db.maps : db.packs).get(entry.id);
    // Newer wins, so a pack you loaded from a file isn't replaced by an older bundled one
    const have = force ? undefined : current?.source.importedAt;
    if (have && entry.importedAt && have >= entry.importedAt) continue;
    const pack = await fetchJson<DataPack | MapsPack>(entry.file);
    if (!pack) failed.push(entry.title);
    if (!pack || (have && have >= pack.source.importedAt)) continue;
    await savePack(pack);
    changed.push(entry.title);
  }
  return { changed, failed };
}

async function savePack(json: DataPack | MapsPack): Promise<string> {
  if (json && typeof json === 'object' && 'maps' in json) {
    const maps = migrateMaps(json);
    await db.maps.put(maps);
    return `${maps.maps.length} maps`;
  }
  const pack = migratePack(json);
  await db.packs.put(pack);
  return `${pack.title}: ${pack.teams.length} kill teams`;
}

export async function importPackFile(file: File): Promise<string> {
  return `Imported ${await savePack(JSON.parse(await file.text()) as DataPack | MapsPack)}`;
}

export function overrideId(packId: string, teamId: string, opId: string): string {
  return `${packId}/${teamId}/${opId}`;
}

/** Damaged edits that were already told about, so that a page that reads its kill team again does not say it again. */
const toldDamaged = new Set<string>();
const kindOf = (v: unknown): string => (Array.isArray(v) ? 'list' : typeof v);
/** Stats a card may lack (core/types.ts). An edit from before the pack's card had one is still whole. */
const OPTIONAL_STATS = ['inv', 'blank'];

/**
 * The stored edit as a datacard can draw it. Nothing when it is damaged (core/migrations.ts), or when a stat of the pack's own card is
 * missing in it or of another kind: a game would then count with a number that nobody saved. A stat that a card may lack may be
 * missing. Nothing is written here: a damaged edit stays stored as it is.
 */
function drawable(o: OperativeOverride, card: AnyOperative, edition: Edition): AnyOperative | undefined {
  try {
    const { operative } = migrateOverride(o, edition);
    const stats = operative.stats as unknown as Record<string, unknown>;
    return Object.entries(card.stats).every(([k, v]) => (stats[k] === undefined && OPTIONAL_STATS.includes(k)) || kindOf(stats[k]) === kindOf(v)) ? operative : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Your edits in place of the pack's cards. Each edited card and weapon also gets the pack's own name, taken from the pack every time.
 * An edit that is damaged is not applied: the pack's own card is shown, and a message says so once.
 */
export function applyOverrides(team: AnyKillTeam, packId: string, overrides: OperativeOverride[]): AnyKillTeam {
  const mine = overrides.filter((o) => o?.packId === packId && o.teamId === team.id);
  if (!mine.length) return team;
  const ops = team.operatives.map((op) => {
    const its = mine.filter((o) => (o.operative as { id?: unknown } | null)?.id === op.id);
    const stored = its.find((o) => o.id === overrideId(packId, team.id, op.id)) ?? its[0]; // the one the editor writes, before a stray one from a hand-made file
    if (!stored) return op;
    const edited = drawable(stored, op, team.edition) as typeof op | undefined;
    if (!edited) {
      const key = overrideId(packId, team.id, op.id);
      if (!toldDamaged.has(key)) useApp.getState().notify(`Your edit of the ${op.name} datacard is damaged and is not shown: this is the kill team's own card. To remove the edit: Edit datacard, then Revert.`, true);
      toldDamaged.add(key);
      return op;
    }
    const packWeapons: { id: string; name: string; cost?: number }[] = op.weapons;
    // The editor has no field for points: an edit made before a price was put right would go on charging the old one
    const priced = team.edition === 'kt18';
    const weapons = (edited.weapons as typeof packWeapons).map((w) => {
      const own = packWeapons.find((x) => x.id === w.id);
      return { ...w, ...(priced && own && { cost: own.cost }), baseName: own?.name };
    });
    return { ...edited, ...(priced && { cost: op.cost, equipmentCosts: op.equipmentCosts }), weapons, baseName: op.name, portrait: op.portrait }; // edits are whole datacards, some from before there were pictures
  });
  return { ...team, operatives: ops, needsReview: team.needsReview && ops.some((o) => o.needsReview) } as AnyKillTeam;
}

export async function saveOverride(packId: string, teamId: string, card: AnyOperative): Promise<void> {
  // The pack's names are not part of an edit: kept here they would go stale
  const own = <T extends PackNamed>({ baseName: _, ...x }: T) => x;
  const operative = { ...own(card), weapons: (card.weapons as PackNamed[]).map(own) } as AnyOperative;
  await db.overrides.put({ id: overrideId(packId, teamId, operative.id), packId, teamId, operative, updatedAt: nowIso() });
}

/** All kill teams for an edition across loaded packs, with your datacard edits applied. */
export async function loadTeams(edition: Edition): Promise<{ packs: DataPack[]; teams: TeamRef[] }> {
  const packs = await db.packs.where('edition').equals(edition).toArray();
  const overrides = await db.overrides.toArray();
  return { packs, teams: packs.flatMap((p) => p.teams.map((t) => ({ packId: p.id, team: applyOverrides(t, p.id, overrides) }))) };
}

let ktdash21: Promise<DataPack> | undefined;

/** KTDash's KT21 kill teams, read from its own data file: only on the published site, which keeps no KT21 pack. */
export function loadKtdash21(): Promise<DataPack> {
  ktdash21 ??= fetch(`${DATA_URL}kt21.js`)
    .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.text(); })
    .then((src) => convertKtdash21(parseKt21Data(src)))
    .catch((e: unknown) => { ktdash21 = undefined; throw e; });
  return ktdash21;
}

/**
 * Whether an edition's kill teams are KTDash's own, read from its data file and kept in memory only: Kill Team 2021 on the
 * published site, which stores no KT21 pack. (`hosted` is a parameter for the tests.)
 */
export function isBorrowed(edition: Edition, hosted: boolean = HOSTED): boolean {
  return hosted && edition === 'kt21';
}

/** The borrowed pack's kill teams, in the shape loadTeams gives. Datacard edits are left out: none can be made here, and those in a backup from another build stay stored, untouched. */
export function teamsOf(pack: DataPack): { packs: DataPack[]; teams: TeamRef[] } {
  return { packs: [pack], teams: pack.teams.map((team) => ({ packId: pack.id, team })) };
}

/** One kill team of the borrowed pack, in the shape loadTeam gives. No team for an id it does not have. */
export function teamIn(pack: DataPack, teamId: string | undefined): { pack: DataPack; team?: AnyKillTeam } {
  return { pack, team: pack.teams.find((t) => t.id === teamId) };
}

/** The packs that come with the app or its importers: links to their kill teams leave the pack out. */
const MAIN_PACKS = ['kt18-battlescribe', 'kt21-ktdash', 'kt24-ktdash'];

export function isMainPack(packId: string): boolean {
  return MAIN_PACKS.includes(packId);
}

/** The pack a link without a pack id means: the main one, else any with that kill team, samples last. */
export async function packOfTeam(edition: Edition, teamId: string): Promise<string | undefined> {
  const packs = (await db.packs.where('edition').equals(edition).toArray()).filter((p) => p.teams.some((t) => t.id === teamId));
  return (packs.find((p) => isMainPack(p.id)) ?? packs.find((p) => !isSamplePack(p.id)) ?? packs[0])?.id;
}

export async function loadTeam(packId?: string, teamId?: string): Promise<{ pack?: DataPack; team?: AnyKillTeam }> {
  if (!packId || !teamId) return {};
  const pack = await db.packs.get(packId);
  const t = pack?.teams.find((x) => x.id === teamId);
  const overrides = await db.overrides.where('teamId').equals(teamId).toArray();
  return { pack, team: t && applyOverrides(t, packId, overrides) };
}

export function isSamplePack(packId: string): boolean {
  return SAMPLE_PACKS.some((p) => p.id === packId);
}

/** Why something failed, in words for the person where they are known. */
export function reasonOf(e: unknown): string {
  const { name, message, inner } = (e ?? {}) as Partial<Error> & { inner?: Error };
  if ([name, inner?.name].includes('QuotaExceededError')) return 'this browser has no room left for this site.';
  // Dexie adds the same again on a second line. Safari ends one of its own with an advice that would throw an unsaved game away
  return (message ?? String(e)).split('\n')[0].replace(/\.? *Refresh the page to try again\.?$/i, '.');
}

/** Tell the person that something is not stored, and why. */
export function notSaved(what: string, e: unknown): void {
  useApp.getState().notify(`${what} could not be saved: ${reasonOf(e)}`, true);
}

/** Every change to storage that nobody waits for goes through here, so one that fails is told and not lost in silence. True once it is stored. */
export async function saved(what: string, write: () => Promise<unknown>): Promise<boolean> {
  try {
    await write();
    return true;
  } catch (e) {
    notSaved(what, e);
    return false;
  }
}

/** Change the stored roster, not a copy the screen may have drawn a moment ago, so quick taps all count. */
export function updateRoster(id: string, fn: (r: Roster) => Roster): Promise<boolean> {
  return saved('This change to the roster', () => db.transaction('rw', db.rosters, async () => {
    const r = await db.rosters.get(id);
    if (r) await db.rosters.put({ ...fn(r), id, updatedAt: nowIso() });
  }));
}

export interface Backup {
  kind: 'kt-app-backup';
  version: 1;
  exportedAt: string;
  rosters: Roster[];
  matches: MatchState[];
  overrides: OperativeOverride[];
  /** Missing in backups made before there were colour schemes. */
  schemes?: ColourScheme[];
  /** Missing in backups made before there were settings. */
  settings?: ReturnType<typeof exportSettings>;
}

export async function exportBackup(): Promise<Backup> {
  return {
    kind: 'kt-app-backup', version: 1, exportedAt: nowIso(),
    rosters: await db.rosters.toArray(), matches: await db.matches.toArray(), overrides: await db.overrides.toArray(),
    schemes: await db.schemes.toArray(), settings: exportSettings(),
  };
}

/** How many left-out records the message names: it is a toast, read in a few seconds. */
const LEFT_OUT_NAMED = 3;

/**
 * Restore what a backup file holds. A record whose shape can be mended is mended (core/migrations.ts). One that is damaged, which is one
 * that could only be shown by making a number or a state up, is left out and named in the message, and the rest is stored: so a damaged
 * copy never takes the place of the record on the device. Nothing at all is stored when the file is cut off or of another kind, or when
 * a record in it was saved by a newer version of the app. The settings are written last, when everything else is stored.
 */
export async function restoreBackup(file: File): Promise<string> {
  let b: Partial<Record<keyof Backup | 'app', unknown>> | null;
  try {
    b = JSON.parse(await file.text()) as typeof b;
  } catch {
    throw new Error('This file cannot be read: it is cut off, or it is not a backup file.');
  }
  if (b?.app === 'ktdash-offline-kt21') throw new Error('This is a Kill Team 2021 backup. Restore it on the Kill Team 2021 Settings page.');
  if (b?.kind !== 'kt-app-backup') throw new Error('This is not a KT Primer backup file.');
  // Before anything else: half of a newer backup would mislead, and a newer record may not pass the checks of this version at all
  for (const [kind, list] of [['Roster', b.rosters], ['Match', b.matches], ['Colour scheme', b.schemes]] as const) {
    if (Array.isArray(list)) for (const x of list) refuseNewer(kind, x);
  }
  const leftOut: string[] = [];
  /** The records of one list that can be stored. `label` gives the name a record goes by, if it has one. */
  const read = <T extends { id: string }>(list: unknown, what: string, check: (x: T) => T, label: (x: Record<string, unknown>) => unknown): T[] => {
    if (list === undefined || list === null) return []; // a backup from before there were any
    if (!Array.isArray(list)) {
      leftOut.push(`every ${what}`);
      return [];
    }
    return list.flatMap((x: T, i) => {
      try {
        const record = check(x);
        if (!record.id) throw new Error('no id');
        return [record];
      } catch {
        const name = x && typeof x === 'object' ? label(x as Record<string, unknown>) : undefined;
        leftOut.push(typeof name === 'string' && name ? `${what} "${name}"` : `${what} ${i + 1}`);
        return [];
      }
    });
  };
  const rosters = read<Roster>(b.rosters, 'roster', migrateRoster, (x) => x.name);
  const matches = read<MatchState>(b.matches, 'game', migrateMatch, (x) => x.title);
  const overrides = read<OperativeOverride>(b.overrides, 'datacard edit', migrateOverride, (x) => (x.operative as { name?: unknown } | null)?.name);
  const schemes = read<ColourScheme>(b.schemes, 'colour scheme', migrateScheme, (x) => x.name);
  await db.transaction('rw', db.rosters, db.matches, db.overrides, db.schemes, async () => {
    await db.rosters.bulkPut(rosters);
    await db.matches.bulkPut(matches);
    await db.overrides.bulkPut(overrides);
    await db.schemes.bulkPut(schemes);
  });
  restoreSettings(b.settings as Backup['settings']);
  const kt21 = HOSTED && [...rosters, ...matches].some((r) => r.edition === 'kt21') ? '. Kill Team 2021 rosters and games from it are not shown here: the Kill Team 2021 pages keep their own' : '';
  const more = leftOut.length > LEFT_OUT_NAMED ? ` and ${leftOut.length - LEFT_OUT_NAMED} more` : '';
  const damaged = leftOut.length ? `. Left out, because damaged: ${leftOut.slice(0, LEFT_OUT_NAMED).join(', ')}${more}` : '';
  return `Restored ${rosters.length} rosters, ${matches.length} games, ${overrides.length} datacard edits and ${schemes.length} colour schemes${kt21}${damaged}`;
}
