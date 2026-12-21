// Loading data packs (bundled with the app by the importer, or picked from a file) into IndexedDB.
import { db, type OperativeOverride } from '../core/db.ts';
import { nowIso } from '../core/ids.ts';
import { migrateMaps, migrateMatch, migratePack, migrateRoster } from '../core/migrations.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, MapsPack, MatchState, PackIndexEntry, Roster } from '../core/types.ts';
import { DATA_URL, HOSTED } from '../site.ts';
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

/** Copy bundled packs into IndexedDB when they're new or were re-imported. Returns what changed. */
export async function syncBundledPacks(force = false): Promise<string[]> {
  const changed: string[] = [];
  // The published site always comes with real data
  if (!HOSTED) for (const s of SAMPLE_PACKS) if (!(await db.packs.get(s.id))) await db.packs.put(s);
  const index = await fetchJson<PackIndexEntry[]>('index.json');
  for (const entry of index ?? []) {
    const current = await (entry.kind === 'maps' ? db.maps : db.packs).get(entry.id);
    // Newer wins, so a pack you loaded from a file isn't replaced by an older bundled one
    const have = force ? undefined : current?.source.importedAt;
    if (have && entry.importedAt && have >= entry.importedAt) continue;
    const pack = await fetchJson<DataPack | MapsPack>(entry.file);
    if (!pack || (have && have >= pack.source.importedAt)) continue;
    await savePack(pack);
    changed.push(entry.title);
  }
  return changed;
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
  return `Imported ${await savePack(JSON.parse(await file.text()))}`;
}

export function overrideId(packId: string, teamId: string, opId: string): string {
  return `${packId}/${teamId}/${opId}`;
}

export function applyOverrides(team: AnyKillTeam, packId: string, overrides: OperativeOverride[]): AnyKillTeam {
  const mine = overrides.filter((o) => o.packId === packId && o.teamId === team.id);
  if (!mine.length) return team;
  const ops = team.operatives.map((op) => (mine.find((o) => o.operative.id === op.id)?.operative as typeof op | undefined) ?? op);
  return { ...team, operatives: ops, needsReview: team.needsReview && ops.some((o) => o.needsReview) } as AnyKillTeam;
}

export async function saveOverride(packId: string, teamId: string, operative: AnyOperative): Promise<void> {
  await db.overrides.put({ id: overrideId(packId, teamId, operative.id), packId, teamId, operative, updatedAt: nowIso() });
}

/** All kill teams for an edition across loaded packs, with your datacard edits applied. */
export async function loadTeams(edition: Edition): Promise<{ packs: DataPack[]; teams: TeamRef[] }> {
  const packs = await db.packs.where('edition').equals(edition).toArray();
  const overrides = await db.overrides.toArray();
  return { packs, teams: packs.flatMap((p) => p.teams.map((t) => ({ packId: p.id, team: applyOverrides(t, p.id, overrides) }))) };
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

/** Change the stored roster, not a copy the screen may have drawn a moment ago, so quick taps all count. */
export async function updateRoster(id: string, fn: (r: Roster) => Roster): Promise<void> {
  await db.transaction('rw', db.rosters, async () => {
    const r = await db.rosters.get(id);
    if (r) await db.rosters.put({ ...fn(r), id, updatedAt: nowIso() });
  });
}

export interface Backup {
  kind: 'kt-app-backup';
  version: 1;
  exportedAt: string;
  rosters: Roster[];
  matches: MatchState[];
  overrides: OperativeOverride[];
}

export async function exportBackup(): Promise<Backup> {
  return {
    kind: 'kt-app-backup', version: 1, exportedAt: nowIso(),
    rosters: await db.rosters.toArray(), matches: await db.matches.toArray(), overrides: await db.overrides.toArray(),
  };
}

/** Restore everything or, if any record is bad, nothing. */
export async function restoreBackup(file: File): Promise<string> {
  const b = JSON.parse(await file.text()) as Backup;
  if (b?.kind !== 'kt-app-backup') throw new Error('Not a KT App backup file');
  const rosters = (b.rosters ?? []).map(migrateRoster);
  const matches = (b.matches ?? []).map(migrateMatch);
  const overrides = (b.overrides ?? []).filter((o) => o?.id && o.operative);
  await db.transaction('rw', db.rosters, db.matches, db.overrides, async () => {
    await db.rosters.bulkPut(rosters);
    await db.matches.bulkPut(matches);
    await db.overrides.bulkPut(overrides);
  });
  const kt21 = HOSTED && [...rosters, ...matches].some((r) => r.edition === 'kt21') ? '. KT21 rosters and games from it are not shown here: this site keeps KT21 in KTDash' : '';
  return `Restored ${rosters.length} rosters, ${matches.length} games and ${overrides.length} datacard edits${kt21}`;
}
