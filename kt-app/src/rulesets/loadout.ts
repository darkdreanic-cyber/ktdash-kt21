import type { AnyKillTeam, AnyOperative, Edition, Roster, RosterOperative, Weapon } from '../core/types.ts';
import { ruleset } from './index.ts';
import { kt18Readable } from './kt18/index.ts';
import { figureWords } from './words.ts';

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
  if (!roster.operatives.length) return [`It has no ${figureWords(roster.edition).ops} yet.`];
  // Its points leave a damaged model out, so that the roster page opens; before a game and for "complete team" that must not pass unsaid
  if (roster.edition === 'kt18' && !roster.operatives.every(kt18Readable)) throw new Error('damaged model');
  const unarmed = roster.operatives.flatMap((ro) => {
    const type = (team.operatives as AnyOperative[]).find((o) => o.id === ro.typeId);
    return type && openWeaponKinds(roster.edition, team, type, ro).length ? [ro.name || type.name] : [];
  });
  return [
    ...ruleset(roster.edition).validate(roster, team).filter((i) => i.level !== 'info').map((i) => i.message),
    ...(unarmed.length ? [`Weapons still to choose: ${[...new Set(unarmed)].join(', ')}.`] : []),
  ];
}

/** The figures of a team and their weapons, in any order. */
const asTaken = (operatives: RosterOperative[]) => operatives.map((o) => `${o.typeId}:${[...o.weaponIds].sort().join()}`).sort().join(';');

/**
 * Whether to call a roster a complete team: only the ready-made team for its settings, until a figure or a weapon is
 * swapped, because the app cannot check every limit of a changed team (M248, point 3). A damaged roster is not one.
 */
export function readyToPlay(roster: Roster, team: AnyKillTeam): boolean {
  try {
    const ready = ruleset(roster.edition).fillTeam({ settings: roster.settings, operatives: [] }, team);
    // No ready-made team, no line: only an empty roster matches that, and it has no figures
    return asTaken(roster.operatives) === asTaken(ready) && !notReady(roster, team).length;
  } catch {
    return false; // asked outside the guard around each card: one damaged record must not take the page down
  }
}
