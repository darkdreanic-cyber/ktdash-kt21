// The items an id in a saved Kill Team 2021 roster can mean, and the id each goes by.
//
// On the old pages an id of an operative means every item that has it: the kill team's own and the ones every team shares (rosterOperative
// in js/local-api.js). Two teams have an item of their own with the id of a shared one (Mandrakes RE-SS, Hierotek Circle RE-RB), so there
// one saved id is two items. In the app each item has an id of its own in a roster: the team's item keeps it, the shared one gets "-2".
import type { DataPack, EquipmentItem, Kt21Team, Kt21WeaponProfile } from '../../core/types.ts';

export interface Kt21Item {
  /** In `equipmentIds` of a roster's operative. */
  id: string;
  /** In data/kt21.js and on the old pages. */
  oldId: string;
  item: EquipmentItem<Kt21WeaponProfile>;
  /** Every team has it: Battle Honours, Battle Scars, Rare Equipment, and the items no team is offered. */
  shared: boolean;
}

/** Every item an operative of this kill team can hold: the team's own, its campaign items, the shared ones, the unlisted ones. Without a team (its data is gone) the shared ones. */
export function kt21Items(team: Kt21Team | undefined, pack: Pick<DataPack, 'campaign' | 'unlisted'>): Kt21Item[] {
  const own = team ? [...team.equipment, ...(team.campaign ?? [])] : [];
  const taken = new Set(own.map((e) => e.id));
  const shared = [...(pack.campaign ?? []), ...(pack.unlisted ?? [])] as EquipmentItem<Kt21WeaponProfile>[];
  return [
    ...own.map((item) => ({ id: item.id, oldId: item.id, item, shared: false })),
    ...shared.map((item) => ({ id: taken.has(item.id) ? `${item.id}-2` : item.id, oldId: item.id, item, shared: true })),
  ];
}
