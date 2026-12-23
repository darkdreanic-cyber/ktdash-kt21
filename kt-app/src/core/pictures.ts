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
