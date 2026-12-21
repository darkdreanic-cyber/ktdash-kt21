// Translate KT21 weapon special rules into the shared dice engine.
import type { AttackDiceSpec, DefenceDiceSpec, FighterSpec, RerollMode } from '../../core/dice.ts';
import type { Kt21WeaponProfile } from '../../core/types.ts';

export interface Kt21RuleFlags {
  ap: number;
  p: number;
  lethal?: number;
  rending: boolean;
  mw: number;
  reroll: RerollMode;
  noCover: boolean;
  brutal: boolean;
  stun: boolean;
  heavy: boolean;
  limited: boolean;
  indirect: boolean;
  silent: boolean;
  hot: boolean;
  /** Rules the calculator doesn't model (kept for display). */
  other: string[];
}

export function parseKt21Rules(rules: string[]): Kt21RuleFlags {
  const f: Kt21RuleFlags = {
    ap: 0, p: 0, rending: false, mw: 0, reroll: 'none', noCover: false, brutal: false, stun: false,
    heavy: false, limited: false, indirect: false, silent: false, hot: false, other: [],
  };
  for (const raw of rules) {
    const r = raw.trim();
    if (!r) continue;
    let m: RegExpMatchArray | null;
    if ((m = r.match(/^AP\s*(\d+)$/i))) f.ap = Math.max(f.ap, Number(m[1]));
    else if ((m = r.match(/^P\s*(\d+)$/i))) f.p = Math.max(f.p, Number(m[1]));
    else if ((m = r.match(/^MW\s*(\d+)$/i))) f.mw = Math.max(f.mw, Number(m[1]));
    else if ((m = r.match(/^Lethal\s*(\d)\+?$/i))) f.lethal = Number(m[1]);
    else if (/^Rending$/i.test(r)) f.rending = true;
    else if (/^(Bal|Balanced)$/i.test(r)) f.reroll = f.reroll === 'relentless' ? f.reroll : 'balanced';
    else if (/^Ceaseless$/i.test(r)) f.reroll = f.reroll === 'relentless' ? f.reroll : 'ceaseless-ones';
    else if (/^Relentless$/i.test(r)) f.reroll = 'relentless';
    else if (/^No Cover$/i.test(r)) f.noCover = true;
    else if (/^Brutal$/i.test(r)) f.brutal = true;
    else if (/^Stun$/i.test(r)) f.stun = true;
    else if (/^(Hvy|Heavy)$/i.test(r)) f.heavy = true;
    else if (/^(Lim|Limited)$/i.test(r)) f.limited = true;
    else if (/^(Ind|Indirect)$/i.test(r)) f.indirect = true;
    else if (/^(Sil|Silent)$/i.test(r)) f.silent = true;
    else if (/^Hot$/i.test(r)) f.hot = true;
    else f.other.push(r);
  }
  return f;
}

export interface Kt21ShotInput {
  profile: Kt21WeaponProfile;
  attackerInjured?: boolean;
  target: { DF: number; SV: number };
  inCover?: boolean;
}

function attackSpec(p: Kt21WeaponProfile, flags: Kt21RuleFlags, injured = false): AttackDiceSpec {
  return {
    attacks: p.A,
    hit: p.hit + (injured ? 1 : 0),
    critOn: flags.lethal ?? 6,
    normalDmg: p.D,
    critDmg: p.DC,
    reroll: flags.reroll,
    rending: flags.rending,
    mortalPerCrit: flags.mw,
  };
}

function flagsOf(p: Kt21WeaponProfile): Kt21RuleFlags {
  return parseKt21Rules([...p.SR, ...(p.crit ?? [])]);
}

/** Obscured isn't an input: in KT21 an obscured operative can't be selected as a target. */
export function kt21ShotSpecs(i: Kt21ShotInput): { att: AttackDiceSpec; def: DefenceDiceSpec; flags: Kt21RuleFlags } {
  const flags = flagsOf(i.profile);
  const att = attackSpec(i.profile, flags, i.attackerInjured);
  const def: DefenceDiceSpec = {
    dice: i.target.DF,
    save: i.target.SV,
    coverSaves: i.inCover && !flags.noCover ? 1 : 0,
    piercing: flags.ap,
    piercingCrits: flags.p,
  };
  return { att, def, flags };
}

export function kt21Fighter(p: Kt21WeaponProfile, wounds: number, injured = false): FighterSpec {
  const flags = flagsOf(p);
  return { ...attackSpec(p, flags, injured), wounds, brutal: flags.brutal };
}

/** Split ktdash "Rng [PENT], AP1, Lethal 5+" into rule tokens. */
export function splitRules(sr: string): string[] {
  return sr.split(/[,;]\s*|\.\s+(?=[A-Z])/).map((x) => x.trim()).filter(Boolean);
}
