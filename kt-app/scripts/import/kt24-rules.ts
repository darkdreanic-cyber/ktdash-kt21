// Rules of a Kill Team 2024 datacard that vjosset's data lacks. A list of texts (texts.ts) only replaces words that stand there, so a
// whole missing rule is kept here. Applied on every import and by run.ts --texts kt24, after the texts are put right; each rule is made
// anew, so its words are changed in kt24-rules.json and no list of texts names it.
// A row: `operative` whose card it is, `after` the rule it stands behind, `seen` the page where the card was read.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack, Kt24Operative } from '../../src/core/types.ts';

export interface OwnRule { operative: string; after: string; id: string; name: string; kind: 'ability'; text: string; seen: string }

export function readOwnRules(): OwnRule[] {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'kt24-rules.json'), 'utf8')) as OwnRule[];
}

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The pack with these rules. No such operative, no such rule to stand behind, or a rule of that name under another id (the source has
 * it now: look at the card, then take the row out) stops the import.
 */
export function withOwnRules(pack: DataPack, rows: OwnRule[] = readOwnRules()): DataPack {
  if (pack.id !== 'kt24-ktdash') return pack;
  const next = structuredClone(pack);
  for (const r of rows) {
    const op = next.teams.flatMap((t) => t.operatives as Kt24Operative[]).find((o) => o.id === r.operative);
    const rules = op?.abilities.filter((a) => a.id !== r.id) ?? [];
    const at = rules.findIndex((a) => a.id === r.after);
    if (!op || at < 0) throw new Error(`kt24-rules.json: ${r.name} has no ${op ? 'place' : 'operative'} in ${pack.id}`);
    const twin = rules.find((a) => plain(a.name) === plain(r.name));
    if (twin) throw new Error(`kt24-rules.json: ${op.name} has "${twin.name}" already, as ${twin.id}. Look at the card, then take the row out`);
    op.abilities = rules.toSpliced(at + 1, 0, { id: r.id, name: r.name, text: r.text, kind: r.kind });
  }
  return next;
}
