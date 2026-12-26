// The points of Kill Team 2018. battlescribe18.ts reads them from the catalogues; the few that the catalogues have wrong are put right
// here, against the printed points tables, on every import. Only points: ids, names and texts stay.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack, Kt18Operative, Kt18Team } from '../../src/core/types.ts';

/** `model` and `item`: what the item costs that model. Only `item`: its usual price. Only `model`: the model's own points. */
export interface PriceFix { team: string; model?: string; item?: string; what: string; from: number; to: number; seen: string }

export function readPriceFixes(): PriceFix[] {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'kt18-prices.json'), 'utf8')) as PriceFix[];
}

/** A price that is already right stays. Any other price, or no such model or item, stops the import: somebody has to look at the page. */
export function withRightPrices(pack: DataPack, fixes: PriceFix[] = readPriceFixes()): DataPack {
  const next = structuredClone(pack);
  for (const f of fixes) {
    const team = next.teams.find((t) => t.id === f.team) as Kt18Team | undefined;
    const model = f.model ? team?.operatives.find((o) => o.id === f.model) : undefined;
    const priced = f.model
      ? f.item ? model?.weapons.find((w) => w.id === f.item) : model
      : team?.equipment.find((e) => e.id === f.item);
    if (!priced) throw new Error(`kt18-prices.json: ${f.what} is not in ${pack.id}`);
    if (priced.cost !== f.from && priced.cost !== f.to) throw new Error(`kt18-prices.json: ${f.what} costs ${priced.cost}, neither ${f.from} nor ${f.to}`);
    priced.cost = f.to;
  }
  return next;
}

/** `pack` with the points of `fresh`, and nothing else of it. Both must hold the same models, weapons and wargear. */
export function withPricesOf(pack: DataPack, fresh: DataPack): DataPack {
  const next = structuredClone(pack);
  const same = <T extends { id: string }>(where: string, had: T[], has: T[]): [T, T][] => {
    if (had.length !== has.length) throw new Error(`${where}: ${had.length} in the pack, ${has.length} in the catalogues`);
    return had.map((x, i) => {
      if (has[i].id !== x.id) throw new Error(`${where}: ${x.id} is not in its place in the catalogues`);
      return [x, has[i]];
    });
  };
  const byId = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const [t, f] of same('kill teams', byId(next.teams as Kt18Team[]), byId(fresh.teams as Kt18Team[]))) {
    for (const [e, x] of same(`${t.name}, equipment`, t.equipment, f.equipment)) e.cost = x.cost;
    for (const [o, x] of same<Kt18Operative>(t.name, t.operatives, f.operatives)) {
      o.cost = x.cost;
      if (x.equipmentCosts) o.equipmentCosts = x.equipmentCosts;
      else delete o.equipmentCosts;
      for (const [w, y] of same(`${t.name}, ${o.name}`, o.weapons, x.weapons)) w.cost = y.cost;
    }
  }
  return next;
}
