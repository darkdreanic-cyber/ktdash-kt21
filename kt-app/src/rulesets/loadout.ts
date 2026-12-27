import type { AnyKillTeam, AnyOperative, Edition, Roster, RosterOperative, Weapon } from '../core/types.ts';
import { ruleset } from './index.ts';

type Kind = 'ranged' | 'melee';

/** The kinds of weapon an operative could have but doesn't: not those its usual weapons lack too, such as a warrior with only blades. */
export function openWeaponKinds(edition: Edition, team: AnyKillTeam, type: AnyOperative, ro: Pick<RosterOperative, 'weaponIds'>): Kind[] {
  const weapons = type.weapons as Weapon<unknown>[];
  const has = (kind: Kind, ids: string[]) => weapons.some((w) => w.type === kind && ids.includes(w.id));
  const open = (['ranged', 'melee'] as const).filter((k) => weapons.some((w) => w.type === k) && !has(k, ro.weaponIds));
  if (!open.length || !ro.weaponIds.length) return open;
  const usual = ruleset(edition).newRosterOperative(type, team).weaponIds;
  return open.filter((k) => has(k, usual));
}

/** The operatives a roster can take: all but those that only come into play by another one's rule. */
export function takeable(edition: Edition, team: AnyKillTeam): AnyOperative[] {
  return (team.operatives as AnyOperative[]).filter((o) => ruleset(edition).typeLimit?.(o as never, team as never) !== 0);
}

/** What to sort out in a roster before playing with it, in a few words each. */
export function notReady(roster: Roster, team: AnyKillTeam): string[] {
  if (!roster.operatives.length) return ['It has no operatives yet.'];
  const unarmed = roster.operatives.flatMap((ro) => {
    const type = (team.operatives as AnyOperative[]).find((o) => o.id === ro.typeId);
    return type && openWeaponKinds(roster.edition, team, type, ro).length ? [ro.name || type.name] : [];
  });
  return [
    ...ruleset(roster.edition).validate(roster, team).filter((i) => i.level !== 'info').map((i) => i.message),
    ...(unarmed.length ? [`Weapons still to choose: ${[...new Set(unarmed)].join(', ')}.`] : []),
  ];
}
