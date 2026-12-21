// Roster helpers shared by the rulesets.
import type { OperativeType, Weapon } from './types.ts';

/** Weapons a new operative starts with: the marked defaults, else the first ranged and the first melee weapon. */
export function startingWeaponIds(type: OperativeType<unknown, unknown>): string[] {
  const defaults = type.weapons.filter((w) => w.isDefault);
  const picked: Weapon<unknown>[] = defaults.length
    ? defaults
    : (['ranged', 'melee'] as const).flatMap((k) => type.weapons.find((w) => w.type === k) ?? []);
  return picked.map((w) => w.id);
}
