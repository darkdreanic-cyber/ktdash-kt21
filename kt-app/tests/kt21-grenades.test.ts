// The dice calculator reads the weapons of data/kt21.js too: the two Scout Squad grenades (WP-143) as Kill Team Salvation prints them, PDF page 48.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import type { Kt21Team, Kt21WeaponProfile } from '../src/core/types.ts';

interface Line { label: string; group: string; melee: boolean; profile: Kt21WeaponProfile }
const { weaponLines } = await load<{ weaponLines: (edition: string, unit: object) => Line[] }>('ui/components/UnitPicker.tsx');
const pack = convertKtdash21(parseKt21Data(readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8')));

test('kt21 calculator: every Scout is offered the Frag and the Krak Grenade, ranged, with the numbers of the page', () => {
  const team = (pack.teams as Kt21Team[]).find((t) => t.id === 'IMP-SCT')!;
  assert.equal(team.operatives.length, 6);
  for (const op of team.operatives) {
    const lines = weaponLines('kt21', { key: 'x', team, pack, op }).filter((l) => /^(Frag|Krak) Grenade$/.test(l.label));
    assert.deepEqual(lines.map(({ label, group, melee, profile: p }) => [label, group, melee, p.A, p.hit, p.D, p.DC, p.SR.join(', ')]), [
      ['Frag Grenade', 'Equipment', false, 4, 3, 2, 3, 'Rng [PENT], Blast [CIRCLE], Indirect, Lim'],
      ['Krak Grenade', 'Equipment', false, 4, 3, 4, 5, 'Rng [PENT], AP1, Indirect, Lim, No Overwatch']], op.id);
  }
});
