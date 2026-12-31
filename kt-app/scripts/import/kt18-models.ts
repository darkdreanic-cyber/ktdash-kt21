// The models of Kill Team 2018 against their datasheets and cards (decision M139): what the import leaves out or the catalogues have
// wrong. Applied on every import and by --models, after the texts and before our own cards. Prices of wargear and texts with a mere
// typing slip have lists of their own (kt18-prices.json, kt18-texts.json). What a row is and how it is applied: models.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { invulnerableSave } from '../../src/rulesets/kt18/combat.ts';
import type { DataPack, Kt18Team } from '../../src/core/types.ts';
import { putRight, type ModelFix } from './models.ts';

export type { ModelFix };

export const readModelFixes = (): ModelFix[] => JSON.parse(readFileSync(join(import.meta.dirname, 'kt18-models.json'), 'utf8')) as ModelFix[];

/** `pack` with every row put right. The invulnerable save of the calculator is read from the abilities again, as the import does. */
export function withRightModels(pack: DataPack, fixes: ModelFix[] = readModelFixes()): DataPack {
  if (pack.id !== 'kt18-battlescribe') return pack;
  const next = structuredClone(pack);
  const all = (p: DataPack) => (p.teams as Kt18Team[]).flatMap((t) => t.operatives.map((o) => [`teams/${t.id}/operatives/${o.id}/`, o] as const));
  putRight(next, fixes, 'kt18-models.json');
  const touched = new Set(fixes.filter((f) => f.at.includes('/abilities')).map((f) => f.at.split('/').slice(0, 4).join('/') + '/'));
  for (const [key, o] of all(next)) {
    if (!touched.has(key)) continue;
    const inv = invulnerableSave(o.abilities.map((a) => a.text));
    if (inv) o.stats.inv = inv.save;
    else delete o.stats.inv;
  }
  return next;
}
