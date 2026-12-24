// What a Kill Team 2021 card shows once the operative's items are worked in: the rules of KTStats in ../js/app.js
// (applyEqToOp and applyCloseQuarters), on the pack's shapes. tests/kt21-shown.test.ts compares the two for every operative and item.
// No injury here, and nothing is drawn here.
import type { EquipmentItem, Kt21Operative, Kt21Stats, Kt21WeaponProfile, Weapon } from '../../core/types.ts';
import { formatMove, glyphify } from './gauges.ts';
import { splitRules } from './weapons.ts';

export type Kt21Item = EquipmentItem<Kt21WeaponProfile>;
export type Kt21Weapon = Weapon<Kt21WeaponProfile>;

/** A datacard with its items worked in. */
export interface Kt21Card {
  /** The datacard with the changed Save, Wounds and weapons. A new object: the pack's own is never changed. */
  type: Kt21Operative;
  /** Move as the card prints it once an item changed it, e.g. "3●+▲". Undefined: as on the datacard. */
  move?: string;
  /** The weapons that come with the items (a grenade), in the items' order. */
  itemWeapons: Kt21Weapon[];
}

/** The rule Close Quarters adds, marked as the old page marks it. */
export const CQ_RULE = 'Lethal 5+ (CQ)';

/** The rules Close Quarters looks for, by their names: Blast x, Splash x, Torrent x (the file writes "Tor x" too). */
const SPREADS = /^(blast|splash|tor|torrent)\b/i;

/** Close Quarters: a profile with Blast, Splash or Torrent and no Lethal of its own gets Lethal 5+. */
export function closeQuarters(sr: string[]): string[] {
  if (!sr.some((rule) => SPREADS.test(rule)) || sr.some((rule) => /lethal/i.test(rule))) return sr;
  return [...sr, CQ_RULE];
}

/** The letter the file has for a weapon's type: R, M, E (equipment) or P (psychic). */
function letter(w: Kt21Weapon): string {
  if (w.type === 'melee') return 'M';
  return w.kind === 'equipment' ? 'E' : w.kind === 'psychic' ? 'P' : 'R';
}

/** Whether an item's `effect.target` names this weapon: "weptype:R", "wepid:LG,LP" (whole ids) or "wepname:rotor" (part of the name). */
export function isNamed(target: string | undefined, w: Kt21Weapon): boolean {
  const t = target ?? '';
  if (t.startsWith('weptype:')) return letter(w) === t.slice(8);
  if (t.startsWith('wepid:')) return t.slice(6).split(',').includes(w.id);
  if (t.startsWith('wepname:')) return w.name.toLowerCase().includes(t.slice(8).toLowerCase());
  return false;
}

const isBlank = (p: Kt21WeaponProfile, k: 'A' | 'hit' | 'D') => !!p.blank?.includes(k);

/** The three numbers of a profile as its card prints them: A, BS or WS, and D. A dash stays a dash, and "*" stays "*". */
export function printedCells(p: Kt21WeaponProfile): string[] {
  return [isBlank(p, 'A') ? '-' : String(p.A), p.hitText ?? (isBlank(p, 'hit') ? '-' : `${p.hit}+`), isBlank(p, 'D') ? '-' : `${p.D}/${p.DC}`];
}

/** One profile with an item's `effect.change` ("SR:AP1|D:0/1"). A number printed as "-" or "*" stays as it is, whatever the item says. */
export function changedProfile(p: Kt21WeaponProfile, change: string | undefined): Kt21WeaponProfile {
  let out = p;
  for (const mod of (change ?? '').split('|')) {
    const [stat, value = ''] = mod.split(':');
    if (stat === 'A' && !isBlank(out, 'A')) out = { ...out, A: out.A + parseInt(value, 10) };
    if (stat === 'SR') out = { ...out, SR: [...out.SR, ...splitRules(value)] };
    if (stat === 'D' && !isBlank(out, 'D')) {
      const [normal, critical] = value.split('/').map((d) => parseInt(d, 10));
      out = { ...out, D: out.D + normal, DC: out.DC + critical };
    }
    if (stat === 'BS' && !isBlank(out, 'hit') && !out.hitText) {
      // "-1" and "+1" change the hit roll, "2+" sets it
      out = { ...out, hit: /^[+-]/.test(value) ? out.hit + parseInt(value, 10) : parseInt(value, 10) };
    }
  }
  return out;
}

/** A weapon with every item that names it, in the items' order. */
function changedWeapon(w: Kt21Weapon, items: Kt21Item[]): Kt21Weapon {
  let profiles = w.profiles;
  for (const item of items) {
    const e = item.effect;
    if (e && e.type.toLowerCase().includes('wepmod') && isNamed(e.target, w)) profiles = profiles.map((p) => changedProfile(p, e.change));
  }
  return profiles === w.profiles ? w : { ...w, profiles };
}

/**
 * The datacard of `type` with `items` worked in, in the order given, and Close Quarters when it is on.
 * Every item given is applied: whether the operative may hold it is the caller's business.
 */
export function kt21Card(type: Kt21Operative, items: Kt21Item[], cq = false): Kt21Card {
  let stats: Kt21Stats = type.stats;
  let move: string | undefined;
  const has = (k: 'M' | 'SV' | 'W') => !stats.blank?.includes(k);
  for (const { effect } of items) {
    if (!effect?.type.toLowerCase().includes('opmod')) continue;
    const changes = (effect.change ?? '').split(',');
    (effect.target ?? '').split(',').forEach((stat, i) => {
      const change = changes[i] ?? '';
      const signed = /^[+-]/.test(change);
      if (stat === 'M' && signed && has('M')) move = (move ?? formatMove(stats.mCount, stats.mShape)) + glyphify(change);
      if (stat === 'W' && change.startsWith('+') && has('W')) stats = { ...stats, W: stats.W + parseInt(change, 10) };
      // "-1" changes the Save, "4+" sets it, better or worse
      if (stat === 'SV' && change && has('SV')) stats = { ...stats, SV: signed ? stats.SV + parseInt(change, 10) : parseInt(change, 10) };
    });
  }
  const rules = (w: Kt21Weapon): Kt21Weapon => (cq ? { ...w, profiles: w.profiles.map((p) => ({ ...p, SR: closeQuarters(p.SR) })) } : w);
  return {
    type: { ...type, stats, weapons: type.weapons.map((w) => rules(changedWeapon(w, items))) },
    move,
    itemWeapons: items.flatMap((item) => (item.weapon ? [rules(item.weapon)] : [])),
  };
}
