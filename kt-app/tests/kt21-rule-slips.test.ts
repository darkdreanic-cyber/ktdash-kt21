// Kill Team 2021, Chaos Cult: Horned and Barbed stand twice in the data, once for the Mutant and once for the Torment, with another
// number in each. Each copy says whose it is (WP-117, decision M137).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';

type Item = { eqid?: string; opid?: string; eqname: string; eqdescription: string };
const src = readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8');
const LABELS = { 'AG-HORNED-MUT': ['Horned (MUTANT)', 'suffer 1 Mortal Wound'], 'AG-HORNED-TOR': ['Horned (TORMENT)', 'suffer 1D3 Mortal Wounds'], 'AG-BARBED-MUT': ['Barbed (MUTANT)', 'Reap 1 '], 'AG-BARBED-TOR': ['Barbed (TORMENT)', 'Reap 2 '] };

test('kt21 rule slips: each copy of Horned and Barbed says which operative it is for, on the old pages and in the app', () => {
  const file = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1)) as { killteams: { factionid: string; killteamid: string; equipments: Item[] }[] };
  const items = file.killteams.find((k) => k.factionid === 'CHAOS' && k.killteamid === 'CULT')!.equipments;
  const app = JSON.stringify(convertKtdash21(parseKt21Data(src)));
  for (const [id, [name, rule]] of Object.entries(LABELS)) {
    const item = items.find((e) => e.eqid === id)!;
    assert.deepEqual([item.eqname, item.opid], [name, id.slice(-3)]);
    assert.ok(item.eqdescription.includes(rule), `${id}: ${rule}`);
    assert.ok(app.includes(`"${name}"`), `${name} in the app`);
  }
  // The other four gifts are the same for both operatives and carry no label
  assert.equal(items.filter((e) => e.eqid?.startsWith('AG-') && /\(/.test(e.eqname)).length, 4);
});
