// WP-155, Kill Team 2024: names of weapons and of two rules as the cards print them (in our capitals), and that no usual weapon or ready-made team
// changes by them: composition.ts and starters.ts find weapons by their names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTextFixes, withTexts } from '../scripts/import/texts.ts';
import { startingLoadout } from '../src/rulesets/kt24/composition.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import type { DataPack, Kt24Team } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const op = (id: string) => (pack.teams as Kt24Team[]).flatMap((t) => t.operatives).find((o) => o.id === id)!;
/** The weapons of a card with the names of their profiles. */
const lines = (id: string) => op(id).weapons.map((w) => [w.type, w.name, ...w.profiles.map((p) => p.name ?? '-')].join(' | '));

test('kt24 printed names: the cards that had a word wrong', () => {
  assert.deepEqual(Object.fromEntries(['IMP-WS-FB', 'CHAOS-LEG-BA', 'ORK-KOM-NOB', 'TYR-RAV-VSP', 'IMP-INQ-INQ24-INT', 'IMP-INQ-SOS24-SOSVIG', 'IMP-INQ-INQ24-VET', 'IMP-SANC-MIR', 'CHAOS-GPI-BS', 'IMP-TEMPAQ-GF', 'CHAOS-FELL-FB'].map((id) => [id, lines(id)])), {
    'IMP-WS-FB': ['ranged | Absolvor Bolt Pistol | -', 'melee | Combat Blade | -'],
    'CHAOS-LEG-BA': ['ranged | Bolt Pistol | -', 'ranged | Fireblast | -', 'ranged | Life Siphon | -', 'melee | Fell Dagger | -'],
    'ORK-KOM-NOB': ['ranged | Slugga | -', 'melee | Big Choppa | -', 'melee | Power Klaw | -'],
    'TYR-RAV-VSP': ['ranged | Pincer Tail | -', 'ranged | Venom Bolt | Blast | Focused', 'melee | Scything Talons | -'],
    'IMP-INQ-INQ24-INT': ['ranged | Extended Stock Relic Autopistol | -', 'melee | Fists | -'],
    'IMP-INQ-SOS24-SOSVIG': ['melee | Executioner Greatblade | -'],
    'IMP-INQ-INQ24-VET': ['ranged | Autopistol | -', 'melee | Knife | -', 'melee | Polearm | -'],
    'IMP-SANC-MIR': ['ranged | Holy Light | -', 'ranged | Wreathe in Fire | -', 'melee | Burning Hands | -', 'melee | Fists | -'],
    'CHAOS-GPI-BS': ['ranged | Mutant Tentacles | -', 'melee | Mutant Claw & Tentacles | Slashing | Swiping'],
    'IMP-TEMPAQ-GF': ['ranged | Hot-Shot Laspistols | Focused | Salvo', 'melee | Hot-Shot Laspistols (Point-Blank) | -'],
    'CHAOS-FELL-FB': ['melee | Triple Cleavers | -'],
  });
  // One laspistol on the other cards
  assert.deepEqual(['TEMP', 'GRN', 'PRE'].map((x) => op(`IMP-TEMPAQ-${x}`).weapons.filter((w) => /Laspistol/.test(w.name)).map((w) => w.name)), [['Hot-Shot Laspistol'], ['Hot-Shot Laspistol'], ['Hot-Shot Laspistol']]);
  assert.ok(op('ORK-KOM-BOY').abilities.some((a) => a.name === 'Taktical Wot-Notz'));
});

test('kt24 printed names: every operative starts with the weapons it had, and every ready-made team is the same', () => {
  const names = readTextFixes('kt24').filter((f) => f.at.every((a) => /\/weapons\/[^/]+\/name$/.test(a)));
  assert.ok(names.length >= 11, `only ${names.length} rows`);
  const old = withTexts(pack, names.map((f) => ({ ...f, from: f.to, to: [f.from].flat()[0] })).reverse(), 'back');
  assert.notDeepEqual(old, pack);
  for (const [i, t] of (pack.teams as Kt24Team[]).entries()) {
    const was = old.teams[i] as Kt24Team;
    assert.deepEqual(t.operatives.map((o) => startingLoadout(o, t)), was.operatives.map((o) => startingLoadout(o, was)), t.name);
    const filled = (x: Kt24Team) => kt24.fillTeam({ settings: {}, operatives: [] }, x).map((o) => [o.typeId, o.weaponIds]);
    assert.deepEqual(filled(t), filled(was), t.name);
  }
});

test('kt24 printed names: a rule with a star belongs to a weapon that names it', () => {
  const bare = (s: string) => s.replace(/\*+$/, '').toLowerCase();
  const loose = (pack.teams as Kt24Team[]).flatMap((t) => t.operatives.flatMap((o) => {
    const rules = new Set(o.weapons.flatMap((w) => w.profiles.flatMap((p) => p.wr.map(bare))));
    return o.abilities.filter((a) => a.name.endsWith('*') && !rules.has(bare(a.name))).map((a) => `${o.name}: ${a.name}`);
  }));
  assert.deepEqual(loose, []);
  assert.ok(op('IMP-SPECT-STUB').abilities.some((a) => a.name === 'Suppressive Fire'));
});
