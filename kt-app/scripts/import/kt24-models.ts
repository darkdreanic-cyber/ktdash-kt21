// Numbers, weapon rows and whole keyword lines of Kill Team 2024 datacards that vjosset's data has wrong or lacks (WP-145, WP-155), and rules left off a borrowed card
// because they can do nothing there (WP-148), and choices that the page does not give an operative (WP-158): kt24-models.json, in the rows of models.ts. Applied on every import and by
// run.ts --texts kt24, after the texts. Words of a rule, and a keyword that only changes its word, are in kt24-texts.json, whole missing rules in kt24-rules.json, but an action with its AP stands here (WP-157). A text
// stands here as a whole where a sentence is added at its end: any other text stops the import.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack } from '../../src/core/types.ts';
import { putRight, type ModelFix } from './models.ts';

export const readKt24Models = (): ModelFix[] => JSON.parse(readFileSync(join(import.meta.dirname, 'kt24-models.json'), 'utf8')) as ModelFix[];

/** `pack` with every row put right; a pack of another source is left alone. */
export function withRightKt24Models(pack: DataPack, fixes: ModelFix[] = readKt24Models()): DataPack {
  if (pack.id !== 'kt24-ktdash') return pack;
  // As the file will hold it: an import leaves empty fields (a profile without a name), which would not be equal to a row's weapon
  const next = JSON.parse(JSON.stringify(pack)) as DataPack;
  putRight(next, fixes, 'kt24-models.json');
  return next;
}
