// "Fill my team" for 2018: a legal team up to the points limit.
import type { Kt18Operative, Kt18Team, RosterOperative } from '../../core/types.ts';
import { uid } from '../../core/ids.ts';
import { startingWeaponIds } from '../../core/roster.ts';
import { missingFrom, readStarter, withPackNames, type Starter } from '../starters.ts';
import { KT18_STARTERS } from './starters.ts';

/** A Leader and three others. */
export const KT18_SPECIALISTS = 4;

type CostOf = (ro: RosterOperative) => number;

/** What to add to the models already taken. */
export function kt18Fill(team: Kt18Team, had: RosterOperative[], limit: number, maxModels: number, costOf: CostOf): RosterOperative[] {
  const text = KT18_STARTERS[team.name];
  if (!text) return [];
  let read: Starter<Kt18Operative>[][];
  try {
    const cards = team.operatives.map(withPackNames);
    read = text.split('|').map((t) => readStarter(t, cards));
  } catch {
    return []; // the cards no longer fit the text: no ready-made team to offer, but the page still opens
  }
  const [all, fillers] = read;
  const core = missingFrom(all, had.map((o) => team.operatives.find((t) => t.id === o.typeId))).map((s) => () => model(s));
  const more = fillers.map((s) => () => model(s));
  const count = (typeId: string) => out.filter((o) => o.typeId === typeId).length;
  const room = (ro: RosterOperative) => count(ro.typeId) < (typeMax(team, ro.typeId) ?? Infinity);
  const out = [...had];
  let left = limit - had.reduce((sum, o) => sum + costOf(o), 0);
  // A model with Specialist Retainer takes none of the four places
  const retainer = (id: string) => !!team.operatives.find((o) => o.id === id)?.abilities.some((a) => a.name === 'Specialist Retainer');
  const add = (make: () => RosterOperative): boolean => {
    const ro = make();
    if (costOf(ro) > left || out.length >= maxModels || !room(ro)) return false;
    const taken = out.flatMap((o) => o.specialism ?? []);
    if (ro.specialism && (taken.includes(ro.specialism) || (!retainer(ro.typeId) && out.filter((o) => o.specialism && !retainer(o.typeId)).length >= KT18_SPECIALISTS))) delete ro.specialism;
    out.push(ro);
    left -= costOf(ro);
    return true;
  };
  core.forEach(add);
  const from = out.length;
  while (more.map(add).some(Boolean));
  // All the models it may have, with points to spare: dearer ones instead
  for (let i = from; out.length === maxModels && i < out.length; i++) {
    const had = costOf(out[i]);
    const best = more.map((make) => make()).filter((ro) => room(ro) && costOf(ro) > had && costOf(ro) - had <= left).sort((a, b) => costOf(b) - costOf(a))[0];
    if (best) {
      left -= costOf(best) - had;
      out[i] = best;
    }
  }
  return out.slice(had.length);
}

const typeMax = (team: Kt18Team, id: string): number | undefined => team.operatives.find((o) => o.id === id)?.max;

function model({ type, weaponIds, specialism }: Starter<Kt18Operative>): RosterOperative {
  const grenades = type.weapons.filter((w) => w.isDefault && /grenade|stikkbomb|blasting charges/i.test(w.name)).map((w) => w.id);
  return {
    uid: uid('op'), typeId: type.id, equipmentIds: [], weaponIds: weaponIds ? [...weaponIds, ...grenades] : startingWeaponIds(type), ...(specialism && { specialism }),
  };
}
