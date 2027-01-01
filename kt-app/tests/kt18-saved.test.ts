// What a Kill Team 2018 roster saved before the models were put right (decision M139) shows afterwards: nothing in it changes, its total and
// its lines follow the new pack, and a game still starts (M142, point 1). The rosters are written out here as the app stored them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kt18, kt18Choices, kt18Points } from '../src/rulesets/kt18/index.ts';
import { migrateRoster } from '../src/core/migrations.ts';
import { load } from './fixtures/browser.ts';
import type { AnyKillTeam, DataPack, Kt18Operative, Kt18Team, Roster } from '../src/core/types.ts';

const { applyOverrides, overrideId } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: unknown[]) => AnyKillTeam; overrideId: (packId: string, teamId: string, opId: string) => string }>('data/packs.ts');

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const team = (id: string) => pack.teams.find((t) => t.id === id) as Kt18Team;
type Took = [typeId: string, specialism?: string, equipmentIds?: string[]];
const saved = (teamId: string, pointsLimit: number, took: Took[]): Roster => ({
  id: 'r1', edition: 'kt18', schemaVersion: 1, name: 'Old', packId: pack.id, teamId, equipmentIds: [], settings: { pointsLimit }, createdAt: '', updatedAt: '',
  operatives: took.map(([typeId, specialism, equipmentIds = []], i) => ({ uid: `u${i}`, typeId, weaponIds: [], equipmentIds, ...(specialism && { specialism }) })),
} as Roster);
/** Opens it as the app does, and says what the roster page shows. Its models and choices must be the stored ones, and a game must start with all of them. */
const open = (r: Roster) => {
  const t = team(r.teamId);
  const now = migrateRoster(structuredClone(r));
  assert.deepEqual(now.operatives, r.operatives);
  const game = kt18.matchOperatives(now, t, 0);
  assert.deepEqual(game.map((o) => [o.typeId, o.equipmentIds, o.specialism]), r.operatives.map((o) => [o.typeId, o.equipmentIds, o.specialism]));
  return { points: kt18Points(now, t), lines: kt18.validate(now, t).map((i) => `${i.level}: ${i.message}`), names: game.map((o) => o.name) };
};

const byName = (n: string) => team('adeptus-astartes').operatives.find((o) => o.name === n)!.id;
const SHIELD = 'dcd7-2c59-d232-9579';

// part a
test('KT18 saved rosters: what is always carried is paid once, ticked or not', () => {
  const [bladeguard, sergeant] = ['Bladeguard Veteran', 'Intercessor Sergeant'].map(byName);
  assert.deepEqual(open(saved('adeptus-astartes', 74, [[sergeant, 'Leader'], [bladeguard, undefined, [SHIELD]], [bladeguard]])), { points: 74, lines: [], names: ['Intercessor Sergeant', 'Bladeguard Veteran', 'Bladeguard Veteran'] });
});

test('KT18 saved rosters: a datacard edited before keeps its words and pays the new price once', () => {
  const t = team('adeptus-astartes');
  const now = t.operatives.find((o) => o.name === 'Bladeguard Veteran')!;
  const old = { ...structuredClone(now), name: 'My guard', cost: 24, equipmentIds: [...now.equipmentIds!, SHIELD], abilities: now.abilities.filter((a) => a.name !== 'Storm shield') } as Kt18Operative;
  delete old.equipmentCosts;
  delete old.stats.inv;
  const edit = { id: overrideId(pack.id, t.id, now.id), packId: pack.id, teamId: t.id, operative: old, updatedAt: '' };
  const mine = applyOverrides(t, pack.id, [edit]) as Kt18Team;
  assert.equal(mine.operatives.find((o) => o.id === now.id)!.name, 'My guard');
  for (const gear of [[], [SHIELD]]) assert.equal(kt18Points(saved(t.id, 100, [[now.id, undefined, gear]]), mine), 29);
});

// part b
test('KT18 saved rosters: a cloak that was not ticked is paid now, and may put a roster over its limit', () => {
  const CLOAK = '3baf-6762-885e-5268';
  const [eliminator, sergeant] = ['Eliminator', 'Intercessor Sergeant'].map(byName);
  const eliminators = open(saved('adeptus-astartes', 53, [[sergeant, 'Leader'], [eliminator, undefined, [CLOAK]], [eliminator]]));
  assert.deepEqual([eliminators.points, eliminators.lines], [54, ['error: 54 points is over the 53 point limit.']]);
});

// part c
test('KT18 saved rosters: a specialism that is no longer allowed stays, with a yellow line', () => {
  const orks = team('orks');
  const id = (n: string) => orks.operatives.find((o) => o.name === n)!.id;
  assert.deepEqual(open(saved('orks', 100, [[id('Ork Boy'), 'Leader'], [id('Ammo Runt'), 'Medic']])).lines, ["warn: Ork Boy can't normally be the Leader.", "warn: Ammo Runt can't normally take Medic."]);
  const stars = team('elucidian-starstriders');
  const vhane = stars.operatives.find((o) => o.name === 'Elucia Vhane')!;
  assert.ok(!kt18Choices(vhane).includes('Leader'));
  assert.deepEqual(open(saved(stars.id, 100, [[vhane.id, 'Leader']])).lines, ['warn: Commanders are normally used in Commanders games (200 points).', "warn: Elucia Vhane can't normally be the Leader."]);
});

// part d
test('KT18 saved rosters: the prices of the levels put a roster over its limit, and a game still starts', () => {
  const orks = team('orks');
  const gitzog = orks.operatives.find((o) => o.name === 'Gitzog Wurldkilla')!;
  const levels = [1, 2, 3].map((l) => gitzog.equipmentIds!.find((e) => orks.equipment.find((x) => x.id === e)?.name.startsWith(`Level ${l} `))!);
  const nob = orks.operatives.find((o) => o.name === 'Boss Nob (Boyz)')!;
  const r = open(saved('orks', 100, [[gitzog.id, undefined, levels], [nob.id, 'Leader']]));
  assert.deepEqual([r.points, r.lines[0]], [126 + nob.cost!, `error: ${126 + nob.cost!} points is over the 100 point limit.`]);
  assert.deepEqual(open(saved('genestealer-cults', 100, [['148a-19b7-9b3a-2b60']])).names, ['Ghyrson Starn']);
});
