// A new game from what was picked on the Dashboard. Beside loadout.ts, because core may not import the rulesets.
import { newMatch, updateSide } from '../core/match.ts';
import type { Settings } from '../core/settings.ts';
import type { AnyKillTeam, Edition, MatchOperative, MatchState, Roster } from '../core/types.ts';
import { ruleset } from './index.ts';

/** One for each side; a side without a roster is not tracked. */
export type Pair<T> = [T | undefined, T | undefined];

/**
 * The game as it is before Begin Battle: both sides' operatives, names and kill teams, and what the edition starts a game with.
 * `teams[i]` is the kill team of `rosters[i]`; `names` are the players' as typed in.
 */
export function newGame(edition: Edition, rosters: Pair<Roster>, teams: Pair<AnyKillTeam>, names: [string, string], settings?: Settings): MatchState {
  const rs = ruleset(edition);
  let m = newMatch(edition, rosters.map((r) => r?.name ?? 'Opponent').join(' vs '), rs.phases);
  const ops: MatchOperative[] = [];
  rosters.forEach((r, i) => {
    if (r && teams[i]) ops.push(...rs.matchOperatives(r, teams[i]!, i as 0 | 1));
  });
  m = { ...m, operatives: ops };
  for (const side of [0, 1] as const) {
    const r = rosters[side];
    m = updateSide(m, side, (s) => ({ ...s, name: names[side].trim() || s.name, rosterId: r?.id, packId: r?.packId, teamId: r?.teamId, equipmentIds: r?.equipmentIds }));
  }
  return rs.startMatch(m, teams, settings);
}
