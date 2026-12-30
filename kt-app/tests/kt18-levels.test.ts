// The twelve named Commanders of Kill Team 2018 cost at each level what their cards say (decision M139, WP-118 part d).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kt18, kt18ModelCost } from '../src/rulesets/kt18/index.ts';
import type { DataPack, Kt18Team, Roster } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const CARDS: Record<string, number[]> = {
  'c520-3e5d-6f85-01ec': [81, 101, 121, 146], 'b337-5c5f-60fd-247f': [15, 20, 35, 55], '7c1f-0c7e-884e-00e0': [130, 150, 170, 195],
  '935b-fc24-e4e9-c125': [102, 122, 142, 167], 'ee27-90af-f8b2-0552': [18, 23, 38, 58], '148a-19b7-9b3a-2b60': [25, 30, 45, 65],
  '6061-4ef0-1488-7b3f': [86, 106, 126, 151], 'abf8-465d-6ae9-7595': [86, 106, 126, 151], 'b632-d7b8-09f0-da99': [23, 28, 43, 63],
  '6103-5c42-0893-7a5c': [131, 151, 171, 196], 'd0f4-7192-a424-abc8': [125, 145, 165, 190], 'c1d2-af01-5600-9f40': [48, 63, 78, 103],
};
const all = (pack.teams as Kt18Team[]).flatMap((team) => team.operatives.map((op) => ({ team, op })));
const level = (team: Kt18Team, ids: string[], l: number) => ids.find((id) => new RegExp(`^Level ${l}\\b`).test(team.equipment.find((e) => e.id === id)?.name ?? ''))!;

test('KT18 named Commanders: each level costs in all what the card says', () => {
  for (const [id, points] of Object.entries(CARDS)) {
    const { team, op } = all.find((x) => x.op.id === id)!;
    const start = kt18.newRosterOperative(op, team);
    const cost = points.map((_, i) => kt18ModelCost(team, { ...start, equipmentIds: Array.from({ length: i + 1 }, (_x, l) => level(team, op.equipmentIds!, l + 1)) }));
    assert.deepEqual([kt18ModelCost(team, start), ...cost], [points[0], ...points], op.name);
  }
});

test('KT18 named Commanders: each of the twelve is told of the levels below, however its card writes them', () => {
  assert.equal(Object.keys(CARDS).length, 12);
  const marks = new Set<string>();
  for (const id of Object.keys(CARDS)) {
    const { team, op } = all.find((x) => x.op.id === id)!;
    const four = [1, 2, 3, 4].map((l) => level(team, op.equipmentIds!, l));
    assert.equal(new Set(four).size, 4, op.name);
    for (const e of four) marks.add(/^Level \d\s*(\S)/.exec(team.equipment.find((x) => x.id === e)!.name)![1]);
    const says = (ls: number[]) => kt18.validate({ operatives: [{ ...kt18.newRosterOperative(op, team), equipmentIds: ls.map((l) => four[l - 1]) }], settings: { pointsLimit: 200 } } as unknown as Roster, team)
      .filter((i) => i.code === 'level').map((i) => `${i.level}: ${i.message}`);
    assert.deepEqual(says([4]), [`warn: ${op.name}: also tick levels 1, 2 and 3. A Commander has every level up to the highest, and the points count each one.`]);
    assert.deepEqual(says([1, 2, 3, 4]), [], op.name);
  }
  assert.deepEqual([...marks].sort(), ['-', ':'], 'both ways of writing a level are among them');
});

test('KT18 named Commanders: a level without the ones below it is a warning, and the two names are the cards\' while the ids stay', () => {
  const { team, op } = all.find((x) => x.op.id === '148a-19b7-9b3a-2b60')!;
  assert.equal(op.name, 'Ghyrson Starn');
  assert.equal(all.find((x) => x.op.id === '935b-fc24-e4e9-c125')!.op.name, 'Balphamus Vaulk');
  const with_ = (ls: number[]) => kt18.validate({ operatives: [{ ...kt18.newRosterOperative(op, team), equipmentIds: ls.map((l) => level(team, op.equipmentIds!, l)) }], settings: { pointsLimit: 200 } } as unknown as Roster, team)
    .filter((i) => i.code === 'level').map((i) => `${i.level}: ${i.message}`);
  const says = (l: string) => [`warn: Ghyrson Starn: also tick ${l}. A Commander has every level up to the highest, and the points count each one.`];
  assert.deepEqual([with_([]), with_([1]), with_([1, 2]), with_([1, 2, 3, 4])], [[], [], [], []]);
  assert.deepEqual([with_([2]), with_([1, 3]), with_([3])], [says('level 1'), says('level 2'), says('levels 1 and 2')]);
  assert.deepEqual(with_([4]), says('levels 1, 2 and 3'));
});
