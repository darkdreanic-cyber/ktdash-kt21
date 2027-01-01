import type {
  AnyKillTeam, AnyOperative, Edition, Issue, MatchOperative, MatchState, Ploy, Roster, RosterOperative,
} from '../core/types.ts';
import type { AnySetting, Settings } from '../core/settings.ts';

/** How a section is laid out on the Rules page; the looks are KTDash's (../css/rules.css). */
export type RuleKind = 'defs' | 'steps' | 'phases' | 'actions' | 'table' | 'tokens' | 'distances';

/** A small table, e.g. the wound rolls. Cells take the same markup as the text. */
export interface RuleGrid {
  caption?: string;
  head: string[];
  rows: string[][];
}

/**
 * One rule: a short summary written for this app, not copied rules text.
 * Markup in `text`, `intro`, `note` and table cells (see src/core/markup.ts): **bold**, [words|key] links to the rule or
 * section with that key, [key] does too when the words are the key, and [words|page:dice] links to a page of the app.
 */
export interface RuleItem {
  /** Unique in its edition, also among the section ids: links and addresses (#kt24/rules/<key>) use it. */
  key: string;
  name: string;
  /** One line each. */
  text?: string[];
  /** What it costs, on the right of its title bar ("1AP", "1 CP"). */
  cost?: string;
  /** Token sections: files in img/tokens/ without .webp. */
  img?: string[];
  grid?: RuleGrid;
  /** Only shown while this add-on (RuleBook.addOns) is on. */
  addOn?: string;
  /** What an add-on changes about this rule. */
  extra?: { addOn: string; text: string[] };
  /** Never picked by the section's Draw buttons. */
  noDraw?: true;
}

export interface RuleSection {
  id: string;
  title: string;
  /** Font Awesome 5 Free name, e.g. "eye". */
  icon: string;
  /** What is in it, in a few words: the tooltip of its link on the home page. */
  hint: string;
  kind: RuleKind;
  intro?: string;
  note?: string;
  addOn?: string;
  /** Starts closed: long lists to look something up in, rather than rules needed all the time. */
  folded?: true;
  /** Shows Draw buttons that pick one or two of its rules at random; this is what one is called ("Crit Op"). */
  draw?: string;
  check?: RuleCheck;
  grid?: RuleGrid;
  items: RuleItem[];
}

export interface CheckQuestion {
  /** The question in a few words, for the list of answers given. */
  short: string;
  q: string;
  help?: string;
  /** `add` counts towards RuleCheck.tally. */
  answers: { label: string; next: string; add?: number }[];
}

export interface CheckResult {
  result: 'yes' | 'no';
  title: string;
  text: string;
}

/** Questions that lead to a verdict, e.g. whether a target can be shot. */
export interface RuleCheck {
  start: string;
  /** Name of the running total shown with a "yes" result, e.g. "Hit roll modifier". */
  tally?: string;
  nodes: Record<string, CheckQuestion | CheckResult>;
}

/** Rules of an expansion that the Rules page can show or hide. */
export interface RuleAddOn {
  id: string;
  /** Next to its checkbox. */
  label: string;
  /** Marks its rules in the text; a few letters. None when it is one whole section. */
  badge?: string;
  hint: string;
  /** Where its tick stands: in the folded line "Extra rules" instead of beside the search. */
  underExtras?: true;
  /** Off until ticked: a section a newcomer does not need. Without it, shown until unticked. */
  startsOff?: true;
}

/** Everything on an edition's Rules page. */
export interface RuleBook {
  sections: RuleSection[];
  addOns: RuleAddOn[];
  /** One sentence of the edition's own under "Extra rules". */
  extrasNote?: string;
  /** Where it comes from, at the foot of the page (markup). */
  source: string;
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

/** How an operative is, in a game. The screen draws the heart, the skull and the badges from this, never from a badge's words. */
export interface OperativeState {
  /** Out of the game: incapacitated, or out of action. */
  out: boolean;
  /** Worse off for its wounds: the heart. Never together with `out`. */
  injured: boolean;
  /** What the open card prints, worst first where the edition has an order. `bad` is red. */
  badges: { text: string; bad: boolean }[];
}

/** What a game still waits for before Next Phase. The screen reminds; it never refuses the tap. */
export interface Pending {
  /** Initiative is not set: `cp` when this turn's CP waits for it too. */
  initiative?: 'cp' | 'unset';
  /** Operatives that could still act in the phase about to end; above 0 the screen asks first. */
  ready: number;
  /** The battle may end after this phase: what a D6 has to show to play on. */
  playOn?: number;
}

/**
 * Everything edition-specific that the shared UI and stores need.
 * Implementations are pure: they never touch storage or React.
 */
export interface RulesetAdapter<T extends AnyKillTeam = AnyKillTeam> {
  edition: Edition;
  label: string;
  short: string;
  /** What a roster is in this edition, in whole sentences: shown where there is none yet. */
  rosterIs: string;
  /** The book's word for one figure of a team; its forms are in words.ts. */
  figure: 'operative' | 'model';
  turnLabel: string;
  maxTurns: number;
  phases: string[];
  vpCategories: VpCategory[];
  maxVp?: number;
  /** Stat columns for datacards, in display order. */
  statColumns: { key: string; label: string }[];
  formatStat(op: T['operatives'][number], key: string): string;
  defaultRosterSettings(): Roster['settings'];
  /** `team` lets it start with the weapons the team's composition text offers. */
  newRosterOperative(type: T['operatives'][number], team?: T): RosterOperative;
  /** What to add to a roster for a legal, varied team that is ready to play; nothing where there is none to offer or no room. */
  fillTeam(roster: Pick<Roster, 'settings' | 'operatives'>, team: T): RosterOperative[];
  /** How many of an operative the team may have, if its text or data says. */
  typeLimit?(type: T['operatives'][number], team: T): number | undefined;
  costs(roster: Pick<Roster, 'operatives' | 'equipmentIds' | 'settings'>, team: T): CostLine[];
  validate(roster: Roster, team: T): Issue[];
  /** Build match operatives for one side. */
  matchOperatives(roster: Roster, team: T, side: 0 | 1): MatchOperative[];
  /** What the Settings page offers for this edition, in its order. */
  settings: AnySetting[];
  /** A datacard with what the settings and its wounds change about it. */
  shownAs?(type: T['operatives'][number], settings: Settings, injured: boolean): T['operatives'][number];
  /** Initial CP etc. once both sides are set. Without settings, they are as they start. */
  startMatch(state: MatchState, teams: [T | undefined, T | undefined], settings?: Settings): MatchState;
  /** Advance to the next phase (and next turn when the last phase ends). */
  nextPhase(state: MatchState): MatchState;
  /** Apply damage (negative heals) and edition consequences (flesh wounds, injured...). */
  applyDamage(state: MatchState, uid: string, amount: number): MatchState;
  /** The last turn of this game. */
  rounds(state: MatchState): number;
  /** Who has initiative, with everything the edition ties to it. */
  setInitiative(state: MatchState, side: 0 | 1): MatchState;
  /**
   * A block: why a side may not use a ploy now, in a few words for its button. Only where the printed rule is certain and the game can see
   * for itself that it applies; else undefined.
   */
  ployBarred(state: MatchState, side: 0 | 1, ploy: Pick<Ploy, 'text'>): string | undefined;
  /** For reminders alone: see `Pending`. */
  pending(state: MatchState): Pending;
  operativeState(op: MatchOperative, type: AnyOperative | undefined, settings?: Settings): OperativeState;
  /** Derived VP (e.g. KT24 kill op, primary op bonus) shown read-only. */
  derivedVp?(state: MatchState, side: 0 | 1): Record<string, number>;
  totalVp(state: MatchState, side: 0 | 1): number;
  rules: RuleBook;
  /** What a weapon's special rule means, when the edition has a text for it; `key` is its entry on the Rules page. */
  explainWeaponRule?(rule: string): { text: string; key?: string } | undefined;
  /** A line at the top of a kill team's Equipment tab, when its items need one. */
  equipmentNote?(team: T): string | undefined;
  /** A line above that one, when the team has choices its Equipment tab does not list. */
  choicesNote?(team: T): string | undefined;
  /** The size of a team in words, where its list says it another way than `costs` counts it. */
  teamSize?(team: T): string | undefined;
}
