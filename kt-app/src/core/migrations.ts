// Non-destructive upgrades for stored records. Each record carries `edition` + `schemaVersion`.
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
