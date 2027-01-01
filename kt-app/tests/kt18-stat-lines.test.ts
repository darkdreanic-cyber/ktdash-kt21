// Stat lines and ranges of Kill Team 2018 typed from the printed pages (decision M138), and what a saved roster, a game, an edited card
// and the dice calculator make of them. Space Marines and Necrons go by Pariah Nexus, the last book for them; so does the Deathwatch,
// whose teams take the Space Marines' datasheets (its page 62).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kt18, kt18BrokenCheck, kt18Points } from '../src/rulesets/kt18/index.ts';
import { kt18Attacker } from '../src/rulesets/kt18/combat.ts';
import { newMatch } from '../src/core/match.ts';
import { load } from './fixtures/browser.ts';
import type { AnyKillTeam, DataPack, Kt18Operative, Kt18Team, Kt18WeaponProfile, Roster } from '../src/core/types.ts';

const { applyOverrides, overrideId } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: unknown[]) => AnyKillTeam; overrideId: (packId: string, teamId: string, opId: string) => string }>('data/packs.ts');

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt18Team[];
const model = (team: string, name: string): Kt18Operative => {
  const op = teams.find((t) => t.id === team)?.operatives.find((o) => o.name === name);
  assert.ok(op, `${team}: ${name}`);
  return op;
};
const line = ({ stats: s }: Kt18Operative) => [s.M, s.WS, s.BS, s.S, s.T, s.W, s.A, s.Ld, s.Sv].join(' ');
const profile = (op: Kt18Operative, name: string): Kt18WeaponProfile => {
  const p = op.weapons.flatMap((w) => w.profiles as Kt18WeaponProfile[]).find((x) => x.name === name);
  assert.ok(p, `${op.name}: ${name}`);
  return p;
};
const MARINES = ['adeptus-astartes', 'deathwatch'];

test('KT18 stat lines: Lieutenants, Terminators, Overlord and Technomancer have the line of their datasheet', () => {
  //                          M WS BS S T W A Ld Sv
  const book: [string[], string, string][] = [
    [MARINES, 'Primaris Captain', '6 2 2 4 4 6 5 9 3'],
    [MARINES, 'Primaris Lieutenant', '6 2 2 4 4 5 4 8 3'],
    [MARINES, 'Lieutenant in Phobos Armour', '6 2 2 4 4 5 4 8 3'],
    [MARINES, 'Terminator', '5 3 3 4 4 3 2 8 2'],
    [MARINES, 'Terminator Gunner', '5 3 3 4 4 3 2 8 2'],
    [MARINES, 'Terminator Sergeant', '5 3 3 4 4 3 3 9 2'],
    [['adeptus-astartes'], 'Space Wolf Terminator', '5 3 3 4 4 3 2 8 2'],
    [['adeptus-astartes'], 'Space Wolf Terminator Gunner', '5 3 3 4 4 3 2 8 2'],
    [['adeptus-astartes'], 'Space Wolf Terminator Sergeant', '5 3 3 4 4 3 3 9 2'],
    [['necrons'], 'Overlord', '5 2 2 5 5 5 4 10 3'],
    [['necrons'], 'Technomancer', '5 3 3 4 4 4 1 10 4'],
  ];
  for (const [ids, name, want] of book) for (const id of ids) assert.equal(line(model(id, name)), want, `${id}: ${name}`);
});

test('KT18 ranges: the master-crafted stalker bolt rifle reaches 36", the staff of light 18", whoever has them', () => {
  const found = teams.flatMap((t) => t.operatives.flatMap((o) => o.weapons.flatMap((w) => (w.profiles as Kt18WeaponProfile[])
    .filter((p) => /master-crafted stalker bolt rifle|staff of light/i.test(p.name ?? ''))
    .map((p) => `${t.id}: ${o.name}: ${p.name}: ${[p.range, p.type, p.S, p.AP, p.D].join(' ')}`))));
  assert.deepEqual(found.sort(), [
    'adeptus-astartes: Primaris Captain: Master-crafted stalker bolt rifle: 36 Heavy 1 4 -2 3',
    'adeptus-astartes: Primaris Lieutenant: Master-crafted stalker bolt rifle: 36 Heavy 1 4 -2 3',
    'deathwatch: Primaris Captain: Master-crafted stalker bolt rifle: 36 Heavy 1 4 -2 3',
    'deathwatch: Primaris Lieutenant: Master-crafted stalker bolt rifle: 36 Heavy 1 4 -2 3',
    'necrons: Overlord: Staff of light (melee):  Melee User -2 1',
    'necrons: Overlord: Staff of light (ranged): 18 Assault 3 5 -2 1',
    'necrons: Technomancer: Staff of light (melee):  Melee User -2 1',
    'necrons: Technomancer: Staff of light (ranged): 18 Assault 3 5 -2 1',
  ]);
});

test('KT18 stat lines: the keyword of the Grots is GRETCHIN on all three cards that have their rule', () => {
  const having = teams.flatMap((t) => t.operatives.flatMap((o) => o.abilities.filter((a) => a.name === 'Gretchin').map((a) => [`${t.id}: ${o.name}`, a.text])));
  assert.deepEqual(having.map((x) => x[0]).sort(), ['orks: Ammo Runt', 'orks: Da Red Gobbo', 'orks: Gretchin']);
  assert.equal(new Set(having.map((x) => x[1])).size, 1, 'the same words on all three');
  assert.doesNotMatch(JSON.stringify(pack), /GRETCHINS/);
});

test('KT18 stat lines, saved: a roster keeps its points, and roster, game and calculator read the new numbers from the pack', () => {
  const t = teams.find((x) => x.id === 'adeptus-astartes')!;
  const [lieutenant, sergeant, captain] = ['Primaris Lieutenant', 'Terminator Sergeant', 'Primaris Captain'].map((n) => model(t.id, n));
  const took = (op: Kt18Operative, names: string[]) => names.map((n) => op.weapons.find((w) => w.name === n)!.id);
  const roster = {
    id: 'r1', edition: 'kt18', schemaVersion: 1, name: 'Old', packId: pack.id, teamId: t.id, equipmentIds: [], settings: { pointsLimit: 200 }, createdAt: '', updatedAt: '',
    operatives: [
      { uid: 'a', typeId: lieutenant.id, weaponIds: took(lieutenant, ['Master-crafted stalker bolt rifle', 'Bolt pistol']), equipmentIds: [] },
      { uid: 'b', typeId: sergeant.id, weaponIds: took(sergeant, ['Storm bolter', 'Power sword']), equipmentIds: [], specialism: 'Leader' },
      { uid: 'c', typeId: captain.id, weaponIds: took(captain, ['Master-crafted stalker bolt rifle']), equipmentIds: [] },
    ],
  } as unknown as Roster;
  const stored = JSON.stringify(roster);
  assert.equal(kt18Points(roster, t), 152); // 46, 27 with storm bolter 2 and power sword 1, 76
  const ops = kt18.matchOperatives(roster, t, 0);
  assert.deepEqual(ops.map((o) => [o.wounds, o.maxWounds]), [[5, 5], [3, 3], [6, 6]]);
  assert.ok(!/"(stats|BS|Ld|range)"/.test(JSON.stringify(ops)), 'a game stores no stat line');
  // Lieutenant and Captain shaken: the Sergeant's Ld alone counts for the broken test
  const game = { ...newMatch('kt18', 't', ['Morale']), operatives: ops.map((o, i) => ({ ...o, shaken: i !== 1 })) };
  assert.deepEqual(kt18BrokenCheck(game, 0, (o) => t.operatives.find((x) => x.id === o.typeId)!.stats.Ld), { kind: 'test', target: 9, affected: 2, total: 3 });
  assert.equal(JSON.stringify(roster), stored);
  // The calculator: hits on 2+ with every gun of the Lieutenants, three attacks with the Sergeant's sword
  assert.deepEqual([kt18Attacker(lieutenant.stats, profile(lieutenant, 'Bolt pistol')).skill, kt18Attacker(sergeant.stats, profile(sergeant, 'Power sword')).attacks], [2, '3']);
});

test('KT18 stat lines, saved: a datacard edited before keeps its own numbers', () => {
  const t = teams.find((x) => x.id === 'adeptus-astartes')!, now = model(t.id, 'Primaris Lieutenant');
  const old = { ...structuredClone(now), name: 'My Lieutenant', stats: { ...now.stats, BS: 3 } };
  const mine = applyOverrides(t, pack.id, [{ id: overrideId(pack.id, t.id, now.id), packId: pack.id, teamId: t.id, operative: old, updatedAt: '' }]) as Kt18Team;
  const shown = mine.operatives.find((o) => o.id === now.id)!;
  assert.deepEqual([shown.name, shown.stats.BS, shown.cost], ['My Lieutenant', 3, 46]);
  assert.equal(now.stats.BS, 2, 'Revert brings the card of the pack');
});
