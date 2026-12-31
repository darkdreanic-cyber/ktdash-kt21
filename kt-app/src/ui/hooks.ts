import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { indexPictures, teamPictures } from '../core/pictures.ts';
import type { AnyKillTeam, DataPack, Edition, EquipmentItem } from '../core/types.ts';
import {
  isBorrowed, isMainPack, isSamplePack, loadKtdash21, loadTeam, loadTeams, packOfTeam, teamIn, teamsOf, type TeamRef,
} from '../data/packs.ts';
import { loadPrinted, type PrintedLines } from '../data/kt21Sources.ts';
import { ruleset } from '../rulesets/index.ts';
import { useApp, useEdition } from '../store/appStore.ts';
import { routeHref } from '../store/route.ts';
import { keepPictures } from './offline.ts';

/** KTDash's own Kill Team 2021 pack, in memory: undefined while it is read, null when it could not be. Asked for only when `wanted`. */
function useBorrowedPack(wanted: boolean): DataPack | null | undefined {
  const [pack, setPack] = useState<DataPack | null>();
  useEffect(() => {
    if (!wanted) return undefined;
    let left = false;
    // The failure is caught too: one that nobody catches tells the visitor that a change may not be saved (main.tsx)
    loadKtdash21().then((p) => { if (!left) setPack(p); }, () => { if (!left) setPack(null); });
    return () => { left = true; };
  }, [wanted]);
  return wanted ? pack : undefined;
}

/** An edition's kill teams: from the database, or for a borrowed edition from KTDash's file, with nothing asked of the database. */
export function useTeams(edition: Edition): { teams: TeamRef[]; packs: DataPack[]; loading: boolean } {
  const borrowed = isBorrowed(edition);
  const stored = useLiveQuery(() => (borrowed ? undefined : loadTeams(edition)), [edition]);
  const pack = useBorrowedPack(borrowed);
  const lent = useMemo(() => pack && teamsOf(pack), [pack]);
  const data = borrowed ? lent : stored;
  useEffect(() => { if (data) keepPictures(indexPictures(data.packs)); }, [data]);
  return { teams: data?.teams ?? [], packs: data?.packs ?? [], loading: data === undefined };
}

/** Kill teams for the dice calculator. */
export function useDiceTeams(edition: Edition): { teams: TeamRef[]; packs: DataPack[]; loading: boolean } {
  const own = useTeams(edition);
  const syncing = useApp((s) => s.syncing);
  if (isBorrowed(edition)) return own; // it waits for no pack of the database; without the data the numbers can still be typed in
  return { ...own, teams: offeredTeams(own.teams), loading: own.loading || (syncing && !own.teams.length) };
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
  const borrowed = isBorrowed(edition);
  const stored = useLiveQuery(
    async () => (borrowed ? undefined : loadTeam(packId ?? (teamId ? await packOfTeam(edition, teamId) : undefined), teamId)),
    [edition, packId, teamId],
  );
  const borrowedPack = useBorrowedPack(borrowed);
  // There is one borrowed pack: a pack id in the address is not looked at
  const lent = useMemo(() => borrowedPack && teamIn(borrowedPack, teamId), [borrowedPack, teamId]);
  const data = borrowed ? lent : stored;
  useKeepTeam(data?.team);
  return { team: data?.team, pack: data?.pack, loading: data === undefined };
}

/** Where the kill teams of a borrowed edition were printed, once that small file is read. Asked for beside the pack, so that the line is there with the page. */
export function usePrinted(edition: Edition): PrintedLines | undefined {
  const [lines, setLines] = useState<PrintedLines>();
  const wanted = isBorrowed(edition);
  useEffect(() => { if (wanted) void loadPrinted().then(setLines); }, [wanted]);
  return wanted ? lines : undefined;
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
