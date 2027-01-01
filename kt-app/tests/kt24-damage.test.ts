// WP-148, Kill Team 2024: the damage on a card is what the printed card says. Until then a star stood wherever the second number was 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { convertKtdash24, type KtdashSeed } from '../scripts/import/ktdash24.ts';
import { migrateOverride } from '../src/core/migrations.ts';
import { printedDamage } from '../src/rulesets/kt24/shown.ts';
import type { DataPack, EquipmentItem, Kt24Operative, Kt24WeaponProfile, Weapon } from '../src/core/types.ts';

const { OpCard, WeaponTable } = await load<Record<'OpCard' | 'WeaponTable', unknown>>('ui/components/Datacard.tsx');
const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;

/** Every line whose damage is not two numbers above 0, read from its page (Nemesis: the dossier, PDF pages 9 and 10): Atk, Hit, damage. */
const PRINTED: Record<string, string> = {
  'CHAOS-NC-FRM-TCV/0': '5 3+ 2/0', 'ORK-KOM-COMMS-SHO/0': '6 4+ 1/0',
  'IMP-AES-MRK-ESG/0': '4 2+ 4/0', 'IMP-AES-MRK-ESG/2': '4 2+ 4/0', 'IMP-INQ-INQ-AES24-MRK-ESG/0': '4 2+ 4/0', 'IMP-INQ-INQ-AES24-MRK-ESG/2': '4 2+ 4/0',
  'AEL-HOTA-KELX-SN/0': '4 3+ 0/0', 'CHAOS-CULT-MW-IG/0': '5 3+ 0/0', 'CHAOS-GPI-ESS-SW/0': '5 6+ 0/0', 'IMP-SPECT-STUB-AS/1': '5 5+ 0/0',
  'ORK-WK-BBDEMO-TH/1': '4 3+ *', 'ORK-WK-TBROK-PR/0': '6 5+ -',
  ...Object.fromEntries(['S', 'M', 'L'].flatMap((size) => ['TWN', 'PWP'].map((w) => [`SPEC-NEM-${size}-${w}/0`, '- - -']))),
};

/** Atk, Hit and damage of every line of a drawn weapon table. A weapon with several settings has a line of its own without numbers. */
const lines = (html: string) => all(parse(html), (e) => e.tag === 'tr').map((r) => (r.kids as El[]).filter((c) => has(c, 'kt-arm-figure')).map(words)).filter((c) => c.length).map((c) => c.join(' '));

test('kt24 damage: every line of every card and of the equipment says the damage its page prints', () => {
  const wrong: string[] = [];
  const met = new Set<string>();
  let n = 0;
  const check = (html: string, weapons: Weapon<Kt24WeaponProfile>[], where: string) => {
    const drawn = lines(html);
    const should = weapons.flatMap((w) => w.profiles.map((p, i) => {
      const key = `${w.id}/${i}`;
      if (PRINTED[key]) met.add(key);
      return PRINTED[key] ?? `${p.atk} ${p.hit}+ ${p.dmg}/${p.crit}`;
    }));
    n += should.length;
    if (JSON.stringify(drawn) !== JSON.stringify(should)) wrong.push(`${where}: ${drawn.join(' | ')}, not ${should.join(' | ')}`);
  };
  for (const team of pack.teams) {
    for (const op of team.operatives as Kt24Operative[]) {
      check(draw(OpCard, { edition: 'kt24', op, team, pack }), op.weapons, op.id);
      // As a roster and a game draw it, with every weapon taken
      check(draw(OpCard, { edition: 'kt24', op, team, pack, selectedWeapons: op.weapons.map((w) => w.id), selectedOptions: [] }), op.weapons, `${op.id} in a roster`);
    }
  }
  const items = [...pack.teams.flatMap((t) => t.equipment as EquipmentItem<Kt24WeaponProfile>[]), ...(pack.universalEquipment as EquipmentItem<Kt24WeaponProfile>[])];
  for (const e of items) if (e.weapon) check(draw(WeaponTable, { edition: 'kt24', weapons: [e.weapon], pack }), [e.weapon], e.id);
  assert.deepEqual(wrong, []);
  assert.deepEqual([...met].sort(), Object.keys(PRINTED).sort(), 'every line of the list above was drawn');
  assert.ok(n > 3900, `only ${n} lines looked at`);
});

test('kt24 damage: only the star and the dash beside an Atk are marked in the data, and their numbers are 0', () => {
  const marked = pack.teams.flatMap((t) => (t.operatives as Kt24Operative[]).flatMap((o) => o.weapons.flatMap((w) => w.profiles.flatMap((p, i) => ('dmgText' in p ? [[`${w.id}/${i}`, p.dmgText, p.dmg, p.crit]] : [])))));
  assert.deepEqual(marked, [['ORK-WK-BBDEMO-TH/1', '*', 0, 0], ['ORK-WK-TBROK-PR/0', '-', 0, 0]]);
});

test('kt24 damage: an import keeps a star or a dash, and gives a 0 no mark', () => {
  const shown = (ATK: string, DMG: string) => {
    const seed = {
      factions: [{ factionId: 'F', factionName: 'F' }], killteams: [{ killteamId: 'T', factionId: 'F', killteamName: 'T', composition: '', archetypes: '' }],
      optypes: [{ opTypeId: 'O', killteamId: 'T', opTypeName: 'O', MOVE: '6"', APL: 2, SAVE: '4+', WOUNDS: 8, keywords: 'T', basesize: 32 }],
      weapons: [{ wepId: 'W', opTypeId: 'O', wepName: 'W', wepType: 'R', isDefault: true }], weaponprofiles: [{ wepId: 'W', profileName: '', ATK, HIT: '3+', DMG, WR: '' }],
      abilities: [], options: [], equipments: [], ploys: [],
    } as unknown as KtdashSeed;
    const p = (convertKtdash24(seed, []).teams[0].operatives[0] as Kt24Operative).weapons[0].profiles[0];
    return [p.dmg, p.crit, p.dmgText, 'dmgText' in p, printedDamage(p)];
  };
  assert.deepEqual(shown('4', '*'), [0, 0, '*', true, '*']);
  assert.deepEqual(shown('6', '-'), [0, 0, '-', true, '-']);
  assert.deepEqual(shown('-', '-'), [0, 0, undefined, false, '-']);
  for (const d of ['0/0', '4/0', '3/4']) assert.deepEqual(shown('4', d), [...d.split('/').map(Number), undefined, false, d]);
});

test('kt24 damage: a card a player edited keeps its mark when it is saved and read, and the mark gives way to numbers he typed', () => {
  const op = (id: string) => pack.teams.flatMap((t) => t.operatives as Kt24Operative[]).find((o) => o.id === id)!;
  const read = (operative: Kt24Operative) => (migrateOverride({ id: 'x', packId: pack.id, teamId: 'ORK-WK', operative, updatedAt: '' }).operative as Kt24Operative).weapons[0].profiles;
  const own = structuredClone(op('ORK-WK-BBDEMO'));
  assert.deepEqual(read(own).map(printedDamage), ['4/5', '*']);
  const typed = (o: Partial<Kt24WeaponProfile>) => { const mine = structuredClone(own); Object.assign(mine.weapons[0].profiles[1], o); return printedDamage(read(mine)[1]); };
  // Typed numbers show whatever the mark says, one of them is enough; the mark shows only while both are 0
  assert.deepEqual([typed({ dmg: 6, crit: 9 }), typed({ dmg: 6 }), typed({ crit: 9 })], ['6/9', '6/0', '0/9']);
  assert.deepEqual([typed({ dmgText: '' }), typed({ dmgText: '', dmg: 6, crit: 9 })], ['0/0', '6/9'], 'an emptied mark is no mark');
  Object.assign(own.weapons[0].profiles[1], { dmgText: true });
  assert.throws(() => read(own), /damaged/, 'a mark that is no text is damage');
  const base = { atk: 0, hit: 0, wr: [] };
  assert.deepEqual([printedDamage({ ...base, dmg: 0, crit: 0 }), printedDamage({ ...base, dmg: 3, crit: 4 })], ['-', '3/4'], 'without an Atk as before');
});
