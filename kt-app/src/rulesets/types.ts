import type {
  AnyKillTeam, AnyOperative, Edition, Issue, MatchOperative, MatchState, Roster, RosterOperative,
} from '../core/types.ts';

export interface RuleSection {
  id: string;
  title: string;
  /** Short summaries written for this app, not copied rules text. */
  items: { term: string; text: string }[];
}

export interface CostLine {
  key: string;
  label: string;
  value: number;
  limit?: number;
}

export interface VpCategory {
  key: string;
  label: string;
  max?: number;
}

/**
 * Everything edition-specific that the shared UI and stores need.
 * Implementations are pure: they never touch storage or React.
 */
export interface RulesetAdapter<T extends AnyKillTeam = AnyKillTeam> {
  edition: Edition;
  label: string;
  short: string;
  turnLabel: string;
  maxTurns: number;
  phases: string[];
  vpCategories: VpCategory[];
  maxVp?: number;
  /** Stat columns for datacards, in display order. */
  statColumns: { key: string; label: string }[];
  formatStat(op: T['operatives'][number], key: string): string;
  defaultRosterSettings(): Roster['settings'];
  newRosterOperative(type: T['operatives'][number]): RosterOperative;
  costs(roster: Roster, team: T): CostLine[];
  validate(roster: Roster, team: T): Issue[];
  /** Build match operatives for one side. */
  matchOperatives(roster: Roster, team: T, side: 0 | 1): MatchOperative[];
  /** Initial CP etc. once both sides are set. */
  startMatch(state: MatchState, teams: [T | undefined, T | undefined]): MatchState;
  /** Advance to the next phase (and next turn when the last phase ends). */
  nextPhase(state: MatchState): MatchState;
  /** Apply damage (negative heals) and edition consequences (flesh wounds, injured...). */
  applyDamage(state: MatchState, uid: string, amount: number): MatchState;
  /** Badges such as "Injured" or "2 flesh wounds" for the tracker. */
  statusBadges(op: MatchOperative, type: AnyOperative | undefined): string[];
  /** Derived VP (e.g. KT24 kill op, primary op bonus) shown read-only. */
  derivedVp?(state: MatchState, side: 0 | 1): Record<string, number>;
  totalVp(state: MatchState, side: 0 | 1): number;
  rules: RuleSection[];
}
