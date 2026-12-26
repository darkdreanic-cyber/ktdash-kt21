// Operative names that are misspelt in vjosset's data, put right against the printed card. Applied on every import, so that a
// fresh one does not bring the old spelling back. Only names: ids stay. With "in", the id is a kill team's and the word stands in
// that text of it: src/rulesets/kt24/composition.ts reads the names in "composition", and a misspelt one loses its limit.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack } from '../../src/core/types.ts';

export interface NameFix { id: string; in?: 'composition'; from: string; to: string; seen: string }

export function readNameFixes(): NameFix[] {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'kt24-names.json'), 'utf8')) as NameFix[];
}

/** A name that is already right stays. Any other name, or no such operative, stops the import: somebody has to look at the card. */
export function withRightNames(pack: DataPack, fixes: NameFix[] = readNameFixes()): DataPack {
  const next = structuredClone(pack);
  for (const f of fixes) {
    if (f.in) {
      const team = next.teams.find((t) => t.id === f.id);
      if (!team) throw new Error(`kt24-names.json: no kill team ${f.id} in ${pack.id}`);
      const either = new RegExp(`\\b(?:${f.from}|${f.to})\\b`, 'g');
      const text = team[f.in] ?? '';
      if (text.match(either)?.length !== 1) throw new Error(`kt24-names.json: the ${f.in} of ${f.id} says neither "${f.from}" nor "${f.to}" exactly once`);
      team[f.in] = text.replace(either, () => f.to);
      continue;
    }
    const op = next.teams.flatMap((t): { id: string; name: string }[] => t.operatives).find((o) => o.id === f.id);
    if (!op) throw new Error(`kt24-names.json: no operative ${f.id} in ${pack.id}`);
    if (op.name !== f.from && op.name !== f.to) throw new Error(`kt24-names.json: ${f.id} is called "${op.name}", neither "${f.from}" nor "${f.to}"`);
    op.name = f.to;
  }
  return next;
}
