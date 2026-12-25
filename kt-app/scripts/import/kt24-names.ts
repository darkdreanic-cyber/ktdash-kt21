// Operative names that are misspelt in vjosset's data, put right against the printed card. Applied on every import, so that a
// fresh one does not bring the old spelling back. Only names: ids stay.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack } from '../../src/core/types.ts';

export interface NameFix { id: string; from: string; to: string; seen: string }

export function readNameFixes(): NameFix[] {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'kt24-names.json'), 'utf8')) as NameFix[];
}

/** A name that is already right stays. Any other name, or no such operative, stops the import: somebody has to look at the card. */
export function withRightNames(pack: DataPack, fixes: NameFix[] = readNameFixes()): DataPack {
  const next = structuredClone(pack);
  for (const f of fixes) {
    const op = next.teams.flatMap((t): { id: string; name: string }[] => t.operatives).find((o) => o.id === f.id);
    if (!op) throw new Error(`kt24-names.json: no operative ${f.id} in ${pack.id}`);
    if (op.name !== f.from && op.name !== f.to) throw new Error(`kt24-names.json: ${f.id} is called "${op.name}", neither "${f.from}" nor "${f.to}"`);
    op.name = f.to;
  }
  return next;
}
