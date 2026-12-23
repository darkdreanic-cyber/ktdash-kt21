// Which pictures belong together, for saving them on the device ahead of time (see ui/offline.ts). Files in img/portraits/, each named once.
import type { AnyKillTeam, DataPack, Portrait } from './types.ts';

const each = (list: { portrait?: Portrait }[]): Portrait[] => [...new Set(list.flatMap((x) => x.portrait ?? []))];

/** The pictures of a Factions page: every faction and every kill team. */
export function indexPictures(packs: DataPack[]): Portrait[] {
  return each(packs.flatMap((p) => [...p.factions, ...p.teams]));
}

/** The pictures on a kill team's datacards. */
export function teamPictures(team: AnyKillTeam): Portrait[] {
  return each(team.operatives);
}

/** Every picture of an edition's packs. */
export function allPictures(packs: DataPack[]): Portrait[] {
  return each(packs.flatMap((p) => [...p.factions, ...p.teams, ...p.teams.flatMap((t) => t.operatives as { portrait?: Portrait }[])]));
}

// ---------- "Save All" in Settings (ui/offline.ts; js/offline-boot.js has the same for the old Kill Team 2021 page) ----------

/** Bytes per file, for the size shown. Measured 23 Dec 2026: 57,000 (KT18), 51,000 (KT21) and 49,000 (KT24); 35,700 for a Painting photo. */
export const PORTRAIT_BYTES = 50_000;
export const PAINTING_BYTES = 36_000;

/** The size of so many pictures in MB, to the nearest 5. */
export const aboutMB = (count: number, bytesEach: number): number => Math.max(5, Math.round((count * bytesEach) / 5e6) * 5);

export interface PictureRow {
  total: number;
  /** How many of them are on the device; null until they have been counted. */
  kept: number | null;
  /** stopped: the worker went quiet. failed: some could not be saved. full: the device stores no more. noRoom: not started. */
  phase: 'idle' | 'saving' | 'stopped' | 'failed' | 'full' | 'noRoom';
  /** MB, for noRoom. */
  need: number;
}

export function pictureStatus({ total, kept, phase, need }: PictureRow, online: boolean): string {
  if (kept === null) return '…';
  const count = `${kept} of ${total} saved`;
  if (phase === 'saving') return count;
  if (kept >= total) return 'All saved';
  if (!online) return `${count}. Needs a connection.`;
  switch (phase) {
    case 'stopped': return `Stopped at ${kept} of ${total}.`;
    case 'failed': return `${total - kept} could not be saved. Check your connection and the free space on this device, then try again.`;
    case 'full': return 'Not enough room on this device.';
    case 'noRoom': return `Not enough room on this device: about ${need} MB needed.`;
    default: return count;
  }
}
