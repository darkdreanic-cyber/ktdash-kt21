import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { indexPictures, teamPictures } from '../core/pictures.ts';
import type { AnyKillTeam, DataPack, Edition, EquipmentItem } from '../core/types.ts';
import { isMainPack, isSamplePack, loadKtdash21, loadTeam, loadTeams, packOfTeam, type TeamRef } from '../data/packs.ts';
import { ruleset } from '../rulesets/index.ts';
import { HOSTED } from '../site.ts';
import { useApp, useEdition } from '../store/appStore.ts';
import { routeHref } from '../store/route.ts';
import { keepPictures } from './offline.ts';

export function useTeams(edition: Edition): { teams: TeamRef[]; packs: DataPack[]; loading: boolean } {
  const data = useLiveQuery(() => loadTeams(edition), [edition]);
  useEffect(() => { if (data) keepPictures(indexPictures(data.packs)); }, [data]);
  return { teams: data?.teams ?? [], packs: data?.packs ?? [], loading: data === undefined };
}

/** Kill teams for the dice calculator: also KT21 on the published site, where this app has no other use for them. */
export function useDiceTeams(edition: Edition): { teams: TeamRef[]; packs: DataPack[]; loading: boolean } {
  const own = useTeams(edition);
  const syncing = useApp((s) => s.syncing);
  const borrowed = HOSTED && edition === 'kt21';
  const [pack, setPack] = useState<DataPack | null>();
  useEffect(() => {
    if (borrowed) loadKtdash21().then(setPack, () => setPack(null)); // without the data the numbers can still be typed in
  }, [borrowed]);
  useEffect(() => { if (borrowed && pack) keepPictures(indexPictures([pack])); }, [borrowed, pack]);
  if (!borrowed) return { ...own, teams: offeredTeams(own.teams), loading: own.loading || (syncing && !own.teams.length) };
  return { teams: pack?.teams.map((team) => ({ packId: pack.id, team })) ?? [], packs: pack ? [pack] : [], loading: pack === undefined };
}

/** Teams to offer: the invented samples step aside once real data is loaded (rosters built from them still work). */
export function offeredTeams(teams: TeamRef[]): TeamRef[] {
  const real = teams.filter((t) => !isSamplePack(t.packId));
  return real.length ? real : teams;
}

/** Saves the pictures of a kill team on screen, so its datacards have them without a connection. */
export function useKeepTeam(team: AnyKillTeam | undefined): void {
  useEffect(() => { if (team) keepPictures(teamPictures(team)); }, [team]);
}

/** Without a pack id: from the pack a link to that kill team means. */
export function useTeam(edition: Edition, packId: string | undefined, teamId: string | undefined): { team?: AnyKillTeam; pack?: DataPack; loading: boolean } {
  const data = useLiveQuery(
    async () => loadTeam(packId ?? (teamId ? await packOfTeam(edition, teamId) : undefined), teamId),
    [edition, packId, teamId],
  );
  useKeepTeam(data?.team);
  return { team: data?.team, pack: data?.pack, loading: data === undefined };
}

export function teamHref(team: AnyKillTeam, packId: string): string {
  return routeHref({ edition: team.edition, page: 'team', id: team.id, packId: isMainPack(packId) ? undefined : packId });
}

/** Faction + universal equipment available to a team (KT21 universal, KT24 faction list). */
export function equipmentFor(team: AnyKillTeam, pack?: DataPack): EquipmentItem[] {
  const own = team.equipment as EquipmentItem[];
  const universal = pack?.universalEquipment ?? [];
  return [...own, ...universal.filter((u) => !own.some((o) => o.id === u.id))];
}

/** Browser tab title, worded as on KTDash's pages. */
export function useTitle(page: string | undefined): void {
  const edition = useEdition();
  useEffect(() => {
    document.title = `${page ? `${page} | ` : ''}KTDash ${ruleset(edition).short}`;
  }, [page, edition]);
}
