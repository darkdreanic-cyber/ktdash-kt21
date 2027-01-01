// Shared, edition-agnostic data model. Edition-specific stat/weapon shapes live here as
// plain interfaces so data packs, rosters and matches can be typed without importing a ruleset.

export type Edition = 'kt18' | 'kt21' | 'kt24';
export const EDITIONS: readonly Edition[] = ['kt18', 'kt21', 'kt24'];
export const EDITION_LABEL: Record<Edition, string> = {
  kt18: 'Kill Team 2018',
  kt21: 'Kill Team 2021',
  kt24: 'Kill Team 2024',
};

/** Bump when the shape of a stored record changes; add a migration in core/migrations.ts. */
export const DATA_SCHEMA_VERSION = 1;
export const ROSTER_SCHEMA_VERSION = 1;
export const MATCH_SCHEMA_VERSION = 1;

export type SourceKind = 'battlescribe' | 'ktdash' | 'ocr' | 'manual' | 'sample';

export interface SourceInfo {
  kind: SourceKind;
  label: string;
  /** Where the data comes from, shown as a credit. */
  url?: string;
  importedAt: string;
  files?: string[];
}

export interface RuleText {
  id: string;
  name: string;
  text: string;
  kind?: 'ability' | 'action' | 'rule';
  /** Action point cost for KT21/KT24 unique actions. */
  ap?: number;
}

export type PloyKind = 'strategic' | 'tactical' | 'strategy' | 'firefight';

export interface Ploy {
  id: string;
  name: string;
  kind: PloyKind;
  cp: number;
  /** KT21: the cost as printed, when it is not a plain number, e.g. "1/2" or "0+". */
  cpText?: string;
  text: string;
  needsReview?: boolean;
}

/** A choice made for one operative when building the kill team (KT24 Chapter Tactics, marks, upgrades). */
export interface OperativeOption extends RuleText {
  /** Added to the operative's Wounds when chosen. */
  wounds?: number;
  /** Ids this option had besides its own in an older pack: a saved roster that holds one of them has chosen this option (`options.ts`). */
  was?: string[];
}

export interface EquipmentItem<P = unknown> {
  id: string;
  name: string;
  text: string;
  /** KT21: equipment points. KT18: points. KT24: unused (fixed 4 selections). */
  cost?: number;
  /** KT21: the cost as printed, when it is not a plain number, e.g. "2/3"; the text says when it costs which. */
  costText?: string;
  category?: string;
  weapon?: Weapon<P>;
  /** KT21: what KTDash's file says the item does, unparsed. Type "WepMod" or "OpMod": `target` names the weapons or the stat, `change` what happens to it. */
  effect?: { type: string; target?: string; change?: string };
  needsReview?: boolean;
}

export interface TacOp {
  id: string;
  name: string;
  archetype: string;
  text: string;
}

/** A picture in KTDash's img/portraits folder, e.g. "IMP/KAS/KAS/SGT.jpg". */
export type Portrait = string;

export interface Faction {
  id: string;
  name: string;
  description?: string;
  portrait?: Portrait;
}

// ---------- edition stat lines ----------

export interface Kt18Stats {
  M: number; WS: number; BS: number; S: number; T: number; W: number; A: number; Ld: number; Sv: number;
  /** Invulnerable save, when an ability grants one. */
  inv?: number;
}

export type MoveShape = 'triangle' | 'circle' | 'square' | 'pentagon';

export interface Kt21Stats {
  /** Move in inches (shape count x shape size). */
  M: number;
  mShape: MoveShape;
  mCount: number;
  APL: number; GA: number; DF: number; SV: number; W: number;
  /** Stats printed as "-". Their number is 0, but not every 0 is a dash. */
  blank?: ('M' | 'APL' | 'GA' | 'DF' | 'SV' | 'W')[];
}

export interface Kt24Stats {
  APL: number; move: number; save: number; wounds: number;
}

// ---------- weapon profiles ----------

export interface Kt18WeaponProfile {
  name?: string;
  /** Range in inches; null for melee. */
  range: number | null;
  /** e.g. "Rapid Fire 1", "Assault 2", "Melee", "Grenade D6". */
  type: string;
  S: string;
  /** 0, -1, -2...; above 0 it is rolled for: 3 is a D3 (rulesets/kt18/combat.ts). */
  AP: number;
  /** AP as printed, when it is not a number: "-D3", "*" or "-". The program counts with `AP`. */
  APText?: string;
  D: string;
  abilities?: string;
}

export interface Kt21WeaponProfile {
  name?: string;
  A: number;
  /** BS for ranged, WS for melee. */
  hit: number;
  D: number;
  DC: number;
  /** Numbers printed as "-" (D stands for both damages). They are 0 here. */
  blank?: ('A' | 'hit' | 'D')[];
  /** BS or WS as printed, when it is not a number: "*", explained by a rule on the card. */
  hitText?: string;
  /** Special rules, e.g. ["AP1", "Lethal 5+", "Rng ⬟"]. */
  SR: string[];
  /** Critical hit rules, e.g. ["MW2", "P1", "Rending"]. */
  crit?: string[];
}

export interface Kt24WeaponProfile {
  name?: string;
  atk: number;
  hit: number;
  dmg: number;
  crit: number;
  /** Damage as printed, when it is not two numbers: "*", explained by a rule on the card, or "-". `dmg` and `crit` are 0 then. */
  dmgText?: string;
  /** Weapon rules, e.g. ["Range 8\"", "Lethal 5+", "Piercing 1"]. */
  wr: string[];
}

export interface Weapon<P> {
  id: string;
  name: string;
  type: 'ranged' | 'melee';
  /** KT21: weapons printed with a symbol of their own. Their `type` is "ranged". */
  kind?: 'equipment' | 'psychic';
  profiles: P[];
  /** KT18 points cost of the wargear. */
  cost?: number;
  isDefault?: boolean;
}

export interface OperativeType<S, P> {
  id: string;
  name: string;
  stats: S;
  /**
   * KT18: stats as printed, when they are not a number: "D3", or "*", explained by a rule on the card. By the stat's key; the number stays in
   * `stats`. Not in there: an older app would take a saved edit without it for a damaged one (`drawable` in data/packs.ts).
   */
  statText?: Record<string, string>;
  keywords: string[];
  weapons: Weapon<P>[];
  /** Kind 'rule' marks a rule shared by the whole kill team. */
  abilities: RuleText[];
  options?: OperativeOption[];
  /** KT18 points per model (without wargear). */
  cost?: number;
  /**
   * Max of this operative type per kill team (or fire team for KT21 compendium teams). 0, only in KT18: no roster can take it, it comes
   * into play by a rule of another model.
   */
  max?: number;
  /** KT18: only `false` counts: the datasheet does not let this model be the Leader. */
  isLeader?: boolean;
  fireteamId?: string;
  /** KT18: specialisms the model can take; an empty list: none at all; no list: the source does not say. KT21: Spec Ops specialisms. */
  specialisms?: string[];
  baseSize?: number;
  /**
   * Ids of the team's equipment this operative may take: KT18 wargear; KT21 `equipment` and `campaign` of its team (the pack's own
   * `campaign` is for everyone). Undefined = any.
   */
  equipmentIds?: string[];
  /** KT18: what an item of the team's equipment costs this model, where that is not the item's own `cost`. By the item's id. */
  equipmentCosts?: Record<string, number>;
  needsReview?: boolean;
  notes?: string;
  portrait?: Portrait;
}

export interface FireTeam {
  id: string;
  name: string;
  archetypes?: string[];
  /** How many times this fire team may be picked. */
  max?: number;
  /** KT21: who is in it, as text from the source. */
  composition?: string;
}

export interface KillTeamBase<E extends Edition, S, P> {
  id: string;
  edition: E;
  factionId: string;
  name: string;
  /** Team keyword, e.g. "KOMMANDO". */
  keyword?: string;
  archetypes?: string[];
  /** Human-readable composition from the source (selection rules vary too much to encode generically). */
  composition?: string;
  fireteams?: FireTeam[];
  operatives: OperativeType<S, P>[];
  ploys: Ploy[];
  equipment: EquipmentItem<P>[];
  /** KT21: the team's own Battle Honours and Rare Equipment, for campaigns only. */
  campaign?: EquipmentItem<P>[];
  rules: RuleText[];
  tacOps?: TacOp[];
  needsReview?: boolean;
  description?: string;
  portrait?: Portrait;
}

export type Kt18Team = KillTeamBase<'kt18', Kt18Stats, Kt18WeaponProfile>;
export type Kt21Team = KillTeamBase<'kt21', Kt21Stats, Kt21WeaponProfile>;
export type Kt24Team = KillTeamBase<'kt24', Kt24Stats, Kt24WeaponProfile>;
export type AnyKillTeam = Kt18Team | Kt21Team | Kt24Team;

export type Kt18Operative = OperativeType<Kt18Stats, Kt18WeaponProfile>;
export type Kt21Operative = OperativeType<Kt21Stats, Kt21WeaponProfile>;
export type Kt24Operative = OperativeType<Kt24Stats, Kt24WeaponProfile>;
export type AnyOperative = Kt18Operative | Kt21Operative | Kt24Operative;

export interface DataPack {
  id: string;
  edition: Edition;
  schemaVersion: number;
  title: string;
  source: SourceInfo;
  factions: Faction[];
  teams: AnyKillTeam[];
  universalEquipment?: EquipmentItem[];
  /** KT21: Battle Honours, Battle Scars and Rare Equipment that every team shares, for campaigns only. */
  campaign?: EquipmentItem[];
  /** KT21: items no team is offered, because their rules are those of another edition. Kept so that a saved roster that has one can be read. */
  unlisted?: EquipmentItem[];
  tacOps?: TacOp[];
  /** What the weapon rules mean; "_" in a name stands for the number, e.g. "Piercing _". */
  weaponRules?: { name: string; text: string }[];
}

// ---------- rosters ----------

export interface RosterOperative {
  uid: string;
  typeId: string;
  /** Custom name for the model. */
  name?: string;
  weaponIds: string[];
  /** KT21: per-operative equipment (EP). KT18: extra wargear ids. KT24: chosen options. */
  equipmentIds: string[];
  /** KT18 specialism or KT21 Spec Ops specialism. */
  specialism?: string;
  /** KT18 campaign level 1-4. */
  level?: number;
  /** KT21 Spec Ops: experience points. Missing: 0. Battle Honours and Battle Scars need no field: their ids stand in `equipmentIds`. */
  xp?: number;
  /** KT21 Spec Ops: battles rested in a row. Missing: 0. */
  rested?: number;
  /** KT21: does not play tonight. Missing: plays. */
  sitsOut?: boolean;
  notes?: string;
}

/** KT21 Spec Ops: what a roster keeps from battle to battle. Each part may be missing: nothing was written there. */
export interface RosterCampaign {
  /** Requisition points. May be below 0: the old page let them be tapped there. */
  requisition?: number;
  /** Three notes, as the old page has them: "Strategic Assets", "Equipment Notes", "Spec Ops Notes". */
  assets?: string;
  equipmentNotes?: string;
  notes?: string;
  /** Ids of the games whose After the Battle is done, so that none is counted twice. */
  settledGames?: string[];
}

export interface Roster {
  id: string;
  edition: Edition;
  schemaVersion: number;
  name: string;
  packId: string;
  teamId: string;
  operatives: RosterOperative[];
  /** KT24: up to 4 team-level equipment selections. */
  equipmentIds: string[];
  settings: {
    /** KT18 points limit (100 core, 125 elites, 200 commanders). */
    pointsLimit?: number;
  };
  notes?: string;
  /** KT21: the team's own keyword, chosen by the player, without brackets. Missing or empty: as the card prints it. */
  keyword?: string;
  campaign?: RosterCampaign;
  createdAt: string;
  updatedAt: string;
}

export interface Issue {
  level: 'error' | 'warn' | 'info';
  code: string;
  message: string;
  uid?: string;
}

// ---------- matches ----------

export type Order = 'engage' | 'conceal';

export interface MatchOperative {
  uid: string;
  side: 0 | 1;
  typeId: string;
  name: string;
  maxWounds: number;
  wounds: number;
  incapacitated: boolean;
  activated: boolean;
  /** KT21/KT24 order. */
  order?: Order;
  /** KT24: counteracted this turning point. */
  counteracted?: boolean;
  /** KT24: its datacard says it is ignored for the opponent's kill op. Missing in games from before this: counted. */
  killOpIgnored?: boolean;
  /** KT21: a rule decides whether it is injured, whatever its wounds. Missing: its wounds decide. */
  injury?: 'on' | 'off';
  /** KT18 state. */
  fleshWounds?: number;
  shaken?: boolean;
  readied?: boolean;
  notes?: string;
  /** KT18: its Leader brings CP. Missing in games from before this. */
  specialism?: string;
  /** Weapons and options (or wargear) taken, for the datacard. Games from before this show all of them. */
  weaponIds?: string[];
  equipmentIds?: string[];
}

export interface MatchSide {
  name: string;
  rosterId?: string;
  /** The kill team itself, so ploys and datacards still show if the roster is deleted. */
  packId?: string;
  teamId?: string;
  teamName?: string;
  /** KT24: equipment selected for the battle. */
  equipmentIds?: string[];
  cp: number;
  /** VP per category key (see ruleset vpCategories). KT24 also keeps `killManual` and `killAdjust` (a correction to the counted kill grade) here. */
  vp: Record<string, number>;
  /** ploy id -> turning point it was last used. */
  ployUsage: Record<string, number>;
  /** KT18: broken; KT24: secret primary op and kill grade. */
  broken?: boolean;
  primaryOp?: 'crit' | 'tac' | 'kill';
  /** KT21: the Tac Ops chosen, in the order of `tac1`, `tac2` and `tac3` in `vp`. Missing: none chosen. */
  tacOps?: { id: string; revealed: boolean }[];
  /** KT21: the counter of a kill team with points of its own, such as Faith Points. Missing: not counted. */
  points?: number;
  /** KT21: ploy id -> how often it was used in this battle, for the ploys whose cost depends on that. `ployUsage` knows only the last time. */
  ployCount?: Record<string, number>;
  startingOperatives: number;
}

export interface LogEntry {
  at: string;
  turn: number;
  msg: string;
}

export interface MatchState {
  id: string;
  edition: Edition;
  schemaVersion: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  /** Battle round (KT18) or turning point (KT21/KT24). 0 = setup. */
  turn: number;
  phase: string;
  initiative: 0 | 1 | null;
  sides: [MatchSide, MatchSide];
  operatives: MatchOperative[];
  log: LogEntry[];
  finished: boolean;
  /** Small edition-specific bookkeeping, e.g. which turn CP was last granted and who had initiative then, or how many rounds the battle has. */
  meta?: Record<string, number | string | boolean>;
}

export interface MapEntry {
  id: string;
  pack: string;
  packName: string;
  title: string;
  killzone: string;
  boardInches: [number, number];
  image?: string;
  thumb?: string;
  note?: string;
  editions: Edition[];
}

export interface MapsPack {
  id: string;
  schemaVersion: number;
  source: SourceInfo;
  maps: MapEntry[];
}

export interface PackIndexEntry {
  id: string;
  edition?: Edition;
  kind: 'data' | 'maps';
  title: string;
  file: string;
  /** The pack's source.importedAt: lets the app skip downloading packs it already has. */
  importedAt?: string;
  teams?: number;
  operatives?: number;
}
