// KT18 combat maths (8th-edition style rolls). Pure functions.
import type { Kt18Stats, Kt18WeaponProfile } from '../../core/types.ts';
import { expected, parseDiceExpr, type Dist, addTo } from '../../core/dice.ts';

export function clampRoll(target: number): number {
  return Math.min(7, Math.max(2, target));
}

/** Probability that a D6 meets `target`+ (natural 1 always fails, natural 6 always succeeds for hits/wounds). */
export function pSuccess(target: number, natural6Succeeds = true): number {
  if (target <= 2) return 5 / 6;
  if (target >= 7) return natural6Succeeds ? 1 / 6 : 0;
  return (7 - target) / 6;
}

/** Wound roll needed from Strength vs Toughness. */
export function woundTarget(S: number, T: number): number {
  if (S >= 2 * T) return 2;
  if (S > T) return 3;
  if (S === T) return 4;
  if (2 * S <= T) return 6;
  return 5;
}

export interface Kt18HitMods {
  longRange?: boolean;
  obscured?: boolean;
  attackerFleshWounds?: number;
  attackerBroken?: boolean;
  overwatch?: boolean;
  /** Extra modifier from abilities (+1 = easier). */
  other?: number;
}

/** Hit roll required after modifiers. Modifiers apply to the roll, so -1 raises the target by 1. */
export function hitTarget(skill: number, m: Kt18HitMods = {}): number {
  if (m.overwatch) return 6;
  let mod = m.other ?? 0;
  if (m.longRange) mod -= 1;
  if (m.obscured) mod -= 1;
  mod -= m.attackerFleshWounds ?? 0;
  if (m.attackerBroken) mod -= 1;
  return clampRoll(skill - mod);
}

/** Save roll after AP (AP given as 0, -1, -2...), using the invulnerable save if it is better. `bonus` is added to normal saves only (saveBonus). */
export function saveTarget(Sv: number, AP: number, inv?: number, bonus = 0): number {
  const armour = bonus ? Math.max(2, Sv - AP - bonus) : Sv - AP;
  const best = inv ? Math.min(armour, inv) : armour;
  return best;
}

export function pFailSave(target: number): number {
  if (target >= 7) return 1;
  if (target <= 2) return 1 / 6;
  return (target - 1) / 6;
}

/** Strength of a weapon profile in someone's hands: "User", "+2", "x2" or a number. Undefined for rolls such as "2D6" and "*". */
export function weaponStrength(S: string, user: number): number | undefined {
  const v = S.trim();
  if (!v || v === '-' || /^user$/i.test(v)) return user;
  if (/^\+\d+$/.test(v)) return user + Number(v);
  if (/^x\d+$/i.test(v)) return user * Number(v.slice(1));
  return /^\d+$/.test(v) ? Number(v) : undefined;
}

/**
 * The invulnerable save these ability texts give the model itself, and whether it only counts in the Fight phase.
 * `once`: it is lost for the battle at the first failed save (Shadowfield).
 */
export function invulnerableSave(texts: string[]): { save: number; fightOnly: boolean; once?: true } | undefined {
  for (const text of texts) for (const sentence of text.split(/[.\n]/)) {
    const m = sentence.match(/(\d)\+\s*invulnerable save|invulnerable save of (\d)\+/i);
    if (!m) continue;
    const found = { save: Number(m[1] ?? m[2]), fightOnly: /\bin the fight\b/i.test(sentence) };
    return /first time this invulnerable save is failed/i.test(text) ? { ...found, once: true } : found;
  }
  return undefined;
}

/** What a shield the model always carries adds to its normal saves. A rule that counts only against some attacks, or for a phase, is left out. */
export function saveBonus(texts: string[]): number {
  for (const t of texts) {
    const m = t.match(/add (\d) to saving throws made for this model \(excluding invulnerable saves\)/i);
    if (m) return Number(m[1]);
  }
  return 0;
}

/** An invulnerable save is 2+ to 6+, or none (0): one step up or down from `now` never stands at 1. */
export function invStep(now: number, next: number): number {
  return next === 1 ? (now > 1 ? 0 : 2) : next;
}

/** What to roll with for one model using one weapon profile; undefined where the card has a special rule instead of a number. */
export function kt18Attacker(stats: Pick<Kt18Stats, 'WS' | 'BS' | 'S' | 'A'>, p: Kt18WeaponProfile): {
  attacks?: string; skill: number; S?: number; AP: number; /** The AP is rolled for (listed as a positive number); `AP` is the average of a D3. */ rolledAP: boolean; D?: string; rapidFire: boolean;
} {
  const melee = p.range === null;
  const shots = p.type.match(/(\d*D\d+|\d+)$/i)?.[1];
  return {
    attacks: melee ? (stats.A > 0 ? String(stats.A) : undefined) : shots?.toUpperCase(),
    skill: melee ? stats.WS : stats.BS,
    S: weaponStrength(p.S, stats.S),
    AP: p.AP > 0 ? -2 : p.AP,
    rolledAP: p.AP > 0,
    D: /^(\d*D\d+|\d+)$/i.test(p.D.trim()) ? p.D.trim().toUpperCase() : undefined,
    rapidFire: /^rapid fire/i.test(p.type),
  };
}

export interface Kt18AttackInput {
  attacks: string;
  skill: number;
  S: number;
  AP: number;
  D: string;
  T: number;
  Sv: number;
  inv?: number;
  /** Added to normal saves, never to invulnerable ones. */
  saveBonus?: number;
  mods?: Kt18HitMods;
}

export interface Kt18AttackSummary {
  hitOn: number;
  woundOn: number;
  saveOn: number;
  expectedAttacks: number;
  expectedHits: number;
  expectedWounds: number;
  expectedUnsaved: number;
  expectedDamage: number;
}

export function kt18Attack(i: Kt18AttackInput): Kt18AttackSummary {
  const hitOn = hitTarget(i.skill, i.mods);
  const woundOn = woundTarget(i.S, i.T);
  const saveOn = saveTarget(i.Sv, i.AP, i.inv, i.saveBonus);
  const a = expected(parseDiceExpr(i.attacks));
  const hits = a * pSuccess(hitOn);
  const wounds = hits * pSuccess(woundOn);
  const unsaved = wounds * pFailSave(saveOn);
  return {
    hitOn, woundOn, saveOn,
    expectedAttacks: a,
    expectedHits: hits,
    expectedWounds: wounds,
    expectedUnsaved: unsaved,
    expectedDamage: unsaved * expected(parseDiceExpr(i.D)),
  };
}

export interface InjuryInput {
  /** Damage of the attack that removed the last wound (one die per point, highest counts). */
  damage: number;
  fleshWounds: number;
  /** Shooting/psychic attack against an obscured target. */
  obscuredShot?: boolean;
  /** Extra modifier from abilities/weapons. */
  other?: number;
}

/** Distribution of the modified injury result (highest of `damage` D6 plus modifiers). */
export function injuryDist(i: InjuryInput): Dist {
  const n = Math.max(1, i.damage);
  const mod = i.fleshWounds - (i.obscuredShot ? 1 : 0) + (i.other ?? 0);
  const out: Dist = new Map();
  for (let v = 1; v <= 6; v++) {
    const p = (v / 6) ** n - ((v - 1) / 6) ** n; // P(max == v)
    addTo(out, v + mod, p);
  }
  return out;
}

/** As pOutOfAction, for a damage characteristic such as "D3" (averaged over its results). */
export function pOutOfActionFor(D: string, i: Omit<InjuryInput, 'damage'>): number {
  let p = 0;
  for (const [damage, q] of parseDiceExpr(D)) p += q * pOutOfAction({ ...i, damage });
  return p;
}

/** Probability the model goes out of action (4+ after modifiers, or a fourth flesh wound). */
export function pOutOfAction(i: InjuryInput): number {
  if (i.fleshWounds >= 3) return 1;
  let p = 0;
  for (const [v, q] of injuryDist(i)) if (v >= 4) p += q;
  return p;
}
