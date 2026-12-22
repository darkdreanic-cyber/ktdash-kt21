// Non-destructive upgrades for stored records. Each record carries `edition` + `schemaVersion`.
import { nowIso, uid, uniqueIds } from './ids.ts';
import { SCHEME_SCHEMA_VERSION, SOURCE_KINDS, TECHNIQUES, type ColourScheme, type PaintStep, type SchemeZone } from './paint.ts';
import type { DataPack, MapsPack, MatchState, Roster } from './types.ts';
import { DATA_SCHEMA_VERSION, EDITIONS, MATCH_SCHEMA_VERSION, ROSTER_SCHEMA_VERSION } from './types.ts';

export class MigrationError extends Error {}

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
  if (typeof r.schemaVersion !== 'number') r = { ...r, schemaVersion: 1 };
  if (r.schemaVersion > target) throw new MigrationError(`${what} was saved by a newer version of the app (v${r.schemaVersion}).`);
  while (r.schemaVersion < target) {
    const step = steps[r.schemaVersion];
    if (!step) throw new MigrationError(`No migration for ${what} v${r.schemaVersion}`);
    r = { ...step(r), schemaVersion: r.schemaVersion + 1 };
  }
  return r;
}

export function migrateRoster(r: Roster): Roster {
  checkShape(r, 'roster', ['operatives'], ['name', 'packId', 'teamId']);
  checkEdition(r.edition);
  const out = run(r, ROSTER_SCHEMA_VERSION, rosterSteps, 'Roster');
  return { ...out, equipmentIds: out.equipmentIds ?? [], settings: out.settings ?? {} };
}

export function migrateMatch(m: MatchState): MatchState {
  checkShape(m, 'game', ['operatives', 'sides', 'log'], ['id']);
  checkEdition(m.edition);
  return run(m, MATCH_SCHEMA_VERSION, matchSteps, 'Match');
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
