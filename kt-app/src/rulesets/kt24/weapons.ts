// Translate KT24 weapon rules (WR) into the shared dice engine.
import type { AttackDiceSpec, DefenceDiceSpec, FighterSpec, RerollMode } from '../../core/dice.ts';
import type { Kt24WeaponProfile } from '../../core/types.ts';

export interface Kt24RuleFlags {
  accurate: number;
  reroll: RerollMode;
  lethal?: number;
  piercing: number;
  piercingCrits: number;
  devastating: number;
  rending: boolean;
  severe: boolean;
  punishing: boolean;
  brutal: boolean;
  shock: boolean;
  saturate: boolean;
  seek: boolean;
  range?: number;
  other: string[];
}

export function parseKt24Rules(rules: string[]): Kt24RuleFlags {
  const f: Kt24RuleFlags = {
    accurate: 0, reroll: 'none', piercing: 0, piercingCrits: 0, devastating: 0, rending: false, severe: false,
    punishing: false, brutal: false, shock: false, saturate: false, seek: false, other: [],
  };
  for (const raw of rules) {
    const r = raw.replace(/\*+$/, '').trim();
    if (!r) continue;
    let m: RegExpMatchArray | null;
    if ((m = r.match(/^Accurate\s*(\d+)$/i))) f.accurate = Number(m[1]);
    else if (/^Balanced$/i.test(r)) f.reroll = f.reroll === 'relentless' || f.reroll === 'ceaseless-face' ? f.reroll : 'balanced';
    else if (/^Ceaseless$/i.test(r)) f.reroll = f.reroll === 'relentless' ? f.reroll : 'ceaseless-face';
    else if (/^Relentless$/i.test(r)) f.reroll = 'relentless';
    else if ((m = r.match(/^Lethal\s*(\d)\+?$/i))) f.lethal = Number(m[1]);
    else if ((m = r.match(/^Piercing Crits\s*(\d+)$/i))) f.piercingCrits = Number(m[1]);
    else if ((m = r.match(/^Piercing\s*(\d+)$/i))) f.piercing = Number(m[1]);
    else if ((m = r.match(/^(?:\d+"\s*)?Devastating\s*(\d+)$/i))) f.devastating = Number(m[1]);
    else if (/^Rending$/i.test(r)) f.rending = true;
    else if (/^Severe$/i.test(r)) f.severe = true;
    else if (/^Punishing$/i.test(r)) f.punishing = true;
    else if (/^Brutal$/i.test(r)) f.brutal = true;
    else if (/^Shock$/i.test(r)) f.shock = true;
    else if (/^Saturate$/i.test(r)) f.saturate = true;
    else if (/^Seek/i.test(r)) f.seek = true;
    else if ((m = r.match(/^Range\s*(\d+)/i))) f.range = Number(m[1]);
    else f.other.push(r);
  }
  return f;
}

export interface Kt24ShotInput {
  profile: Kt24WeaponProfile;
  attackerInjured?: boolean;
  target: { save: number };
  inCover?: boolean;
  obscured?: boolean;
}

export const KT24_DEFENCE_DICE = 3;

function attackSpec(p: Kt24WeaponProfile, flags: Kt24RuleFlags, injured = false): AttackDiceSpec {
  return {
    attacks: p.atk,
    hit: p.hit + (injured ? 1 : 0),
    critOn: flags.lethal ?? 6,
    normalDmg: p.dmg,
    critDmg: p.crit,
    reroll: flags.reroll,
    accurate: flags.accurate,
    rending: flags.rending,
    severe: flags.severe,
    punishing: flags.punishing,
    devastating: flags.devastating,
  };
}

export function kt24ShotSpecs(i: Kt24ShotInput): { att: AttackDiceSpec; def: DefenceDiceSpec; flags: Kt24RuleFlags } {
  const flags = parseKt24Rules(i.profile.wr);
  const att = attackSpec(i.profile, flags, i.attackerInjured);
  const def: DefenceDiceSpec = {
    dice: KT24_DEFENCE_DICE,
    save: i.target.save,
    // Seek only affects target selection; the cover save stays.
    coverSaves: i.inCover && !flags.saturate ? 1 : 0,
    piercing: flags.piercing,
    piercingCrits: flags.piercingCrits,
    obscured: i.obscured ? 'discard-and-downgrade' : undefined,
  };
  return { att, def, flags };
}

export function kt24Fighter(p: Kt24WeaponProfile, wounds: number, injured = false): FighterSpec {
  const flags = parseKt24Rules(p.wr);
  return { ...attackSpec(p, flags, injured), wounds, brutal: flags.brutal };
}
