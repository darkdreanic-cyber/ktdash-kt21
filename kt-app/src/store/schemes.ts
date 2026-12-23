// Storing your colour schemes: changing, copying and importing them.
import { db } from '../core/db.ts';
import { nowIso, uid } from '../core/ids.ts';
import { migrateScheme } from '../core/migrations.ts';
import type { ColourScheme } from '../core/paint.ts';
import { saved } from '../data/packs.ts';

/** Change the stored scheme, not a copy the screen may have drawn a moment ago, so quick taps all count. */
export function updateScheme(id: string, fn: (s: ColourScheme) => ColourScheme): Promise<boolean> {
  return saved('This change to the colour scheme', () => db.transaction('rw', db.schemes, async () => {
    const s = await db.schemes.get(id);
    if (s) await db.schemes.put({ ...fn(s), id, updatedAt: nowIso() });
  }));
}

export async function copyScheme(s: ColourScheme): Promise<ColourScheme> {
  const now = nowIso();
  const copy = { ...s, id: uid('scheme'), name: `${s.name} (copy)`, createdAt: now, updatedAt: now };
  await db.schemes.put(copy);
  return copy;
}

export async function importScheme(file: File): Promise<ColourScheme> {
  const s = { ...migrateScheme(JSON.parse(await file.text()) as ColourScheme), id: uid('scheme'), updatedAt: nowIso() };
  await db.schemes.put(s);
  return s;
}
