// KT24 datacards with what the settings add to them.
import type { Kt24Operative, Kt24WeaponProfile } from '../../core/types.ts';

/** Blast, Torrent or Devastating with a distance: Blast 2", Torrent 1", 1" Devastating 3 */
const SPREADS = /^(Blast|Torrent) \d+"|^\d+" Devastating/i;

/** Condensed environment: weapons that spread also have Lethal 5+. */
export function condensed(wr: string[]): string[] {
  if (!wr.some((r) => SPREADS.test(r)) || wr.some((r) => /^Lethal [2-5]\+/i.test(r))) return wr;
  return [...wr, 'Lethal 5+'];
}

/** Injured: Move 2" less, though no change takes it below 4", and the Hit of its weapons 1 worse. */
export function injuredMove(move: number): number {
  return Math.min(move, Math.max(4, move - 2));
}

export function kt24Shown(op: Kt24Operative, closeQuarters: boolean, injured: boolean): Kt24Operative {
  if (!closeQuarters && !injured) return op;
  const profile = (p: Kt24WeaponProfile): Kt24WeaponProfile => ({ ...p, hit: injured && p.hit ? p.hit + 1 : p.hit, wr: closeQuarters ? condensed(p.wr) : p.wr });
  return {
    ...op,
    stats: injured ? { ...op.stats, move: injuredMove(op.stats.move) } : op.stats,
    weapons: op.weapons.map((w) => ({ ...w, profiles: w.profiles.map(profile) })),
  };
}
