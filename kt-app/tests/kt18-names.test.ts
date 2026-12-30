// Three more names of Kill Team 2018 as the datasheets print them (decision M305, WP-118 part d). The ids stay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { DataPack, Kt18Team } from '../src/core/types.ts';

const text = readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8');
const all = ((JSON.parse(text) as DataPack).teams as Kt18Team[]).flatMap((t) => t.operatives);

test('KT18 names: Berzerker, Heavy Weapon Platform and Voidmaster are spelt as printed, and the ids stay', () => {
  const name = (id: string) => all.find((o) => o.id === id)?.name;
  assert.deepEqual(['31ed-e2d9-d244-ab2c', 'd0a4-c698-5bd3-fc9a', '9b33-62ad-9ca9-99d2', '50aa-37f7-ff1c-c4fb', '7d6d-820e-9e83-75e0'].map(name),
    ['Khorne Berzerker', 'Berzerker Champion', 'Berzerker Destroyer', 'Heavy Weapon Platform', 'Voidmaster Nitsch']);
  assert.ok(!/Heavy Weapons Platform|Voidsmaster/.test(text), 'the old name stands in no text either');
});
