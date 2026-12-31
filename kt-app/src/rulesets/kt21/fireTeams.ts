// The fire teams of a kill team made of several, as its page shows them.
import type { FireTeam, Kt21Operative, Kt21Team } from '../../core/types.ts';

export interface FireTeamBlock {
  fireTeam: FireTeam;
  operatives: Kt21Operative[];
}

/** Each fire team with its operatives, in the data's order. None for a kill team with one fire team: its page has no such headings. */
export function fireTeamBlocks(team: Kt21Team): FireTeamBlock[] {
  const fireTeams = team.fireteams ?? [];
  if (fireTeams.length < 2) return [];
  return fireTeams.map((fireTeam) => ({ fireTeam, operatives: team.operatives.filter((o) => o.fireteamId === fireTeam.id) }));
}

/** The fire teams whose text stands under the kill team's in the box "Kill Team Composition": not one that repeats it, and none without a text. */
export function describedFireTeams(team: Kt21Team): FireTeam[] {
  return fireTeamBlocks(team).map((b) => b.fireTeam).filter((f) => f.composition && f.composition !== team.composition);
}

/** What a fire team's text is headed with. An Ancillary Support option is no fire team, though the data keeps it as one: its own text begins with those words. */
export const fireTeamKind = (f: FireTeam): string => (/^ancillary support\b/i.test(f.composition ?? '') ? 'Ancillary Support' : 'Fire Team');
