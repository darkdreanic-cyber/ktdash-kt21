import { useLiveQuery } from 'dexie-react-hooks';
import type { AnyKillTeam, DataPack, Edition, EquipmentItem } from '../core/types.ts';
import { isSamplePack, loadTeam, loadTeams, type TeamRef } from '../data/packs.ts';

export function useTeams(edition: Edition): { teams: TeamRef[]; packs: DataPack[]; loading: boolean } {
  const data = useLiveQuery(() => loadTeams(edition), [edition]);
  return { teams: data?.teams ?? [], packs: data?.packs ?? [], loading: data === undefined };
}

/** Teams to offer: the invented samples step aside once real data is loaded (rosters built from them still work). */
export function offeredTeams(teams: TeamRef[]): TeamRef[] {
  const real = teams.filter((t) => !isSamplePack(t.packId));
  return real.length ? real : teams;
}

export function useTeam(packId: string | undefined, teamId: string | undefined): { team?: AnyKillTeam; pack?: DataPack; loading: boolean } {
  const data = useLiveQuery(() => loadTeam(packId, teamId), [packId, teamId]);
  return { team: data?.team, pack: data?.pack, loading: data === undefined };
}

/** Faction + universal equipment available to a team (KT21 universal, KT24 faction list). */
export function equipmentFor(team: AnyKillTeam, pack?: DataPack): EquipmentItem[] {
  const own = team.equipment as EquipmentItem[];
  const universal = pack?.universalEquipment ?? [];
  return [...own, ...universal.filter((u) => !own.some((o) => o.id === u.id))];
}
