import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitTarget, kt18Attack, pOutOfAction, pOutOfActionFor, saveTarget, woundTarget } from '../src/rulesets/kt18/combat.ts';
import { kt18, kt18BrokenCheck, kt18ResolveInjury } from '../src/rulesets/kt18/index.ts';
import { SAMPLE_KT18 } from '../src/data/samples.ts';
import { newMatch } from '../src/core/match.ts';
import type { Roster } from '../src/core/types.ts';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

function roster(ops: Roster['operatives'], pointsLimit = 100): Roster {
  return { id: 'r', edition: 'kt18', schemaVersion: 1, name: 'r', packId: 'p', teamId: SAMPLE_KT18.id, operatives: ops, equipmentIds: [], settings: { pointsLimit }, createdAt: '', updatedAt: '' };
}
const trooper = (uid: string, specialism?: string, weaponIds = ['rifle', 'knife']) => ({ uid, typeId: 'trooper', weaponIds, equipmentIds: [], specialism });

test('wound chart', () => {
  assert.equal(woundTarget(8, 4), 2);
  assert.equal(woundTarget(5, 4), 3);
  assert.equal(woundTarget(4, 4), 4);
  assert.equal(woundTarget(3, 4), 5);
  assert.equal(woundTarget(2, 4), 6);
});

test('hit modifiers and saves', () => {
  assert.equal(hitTarget(3, { longRange: true, obscured: true }), 5);
  assert.equal(hitTarget(4, { attackerFleshWounds: 2, attackerBroken: true }), 7);
  assert.equal(hitTarget(3, { overwatch: true }), 6);
  assert.equal(saveTarget(3, -1), 4);
  assert.equal(saveTarget(3, -3, 5), 5);
});

test('injury roll odds', () => {
  close(pOutOfAction({ damage: 1, fleshWounds: 0 }), 0.5);
  close(pOutOfAction({ damage: 1, fleshWounds: 1 }), 4 / 6);
  close(pOutOfAction({ damage: 1, fleshWounds: 0, obscuredShot: true }), 2 / 6);
  close(pOutOfAction({ damage: 2, fleshWounds: 0 }), 0.75);
  close(pOutOfAction({ damage: 1, fleshWounds: 3 }), 1);
});

test('attack summary', () => {
  const r = kt18Attack({ attacks: '2', skill: 3, S: 4, AP: 0, D: '1', T: 4, Sv: 3 });
  close(r.expectedHits, 2 * (4 / 6));
  close(r.expectedDamage, 2 * (4 / 6) * 0.5 * (2 / 6));
});

test('roster validation', () => {
  const ok = kt18.validate(roster([trooper('a', 'Leader'), trooper('b', 'Comms')]), SAMPLE_KT18);
  assert.equal(ok.filter((i) => i.level === 'error').length, 0);
  const noLeader = kt18.validate(roster([trooper('a')]), SAMPLE_KT18);
  assert.ok(noLeader.some((i) => i.code === 'leader'));
  const dup = kt18.validate(roster([trooper('a', 'Leader'), trooper('b', 'Comms'), trooper('c', 'Comms')]), SAMPLE_KT18);
  assert.ok(dup.some((i) => i.code === 'specialism-dup'));
  const tooMany = kt18.validate(roster([trooper('a', 'Leader'), trooper('b', 'Comms'), trooper('c', 'Medic'), trooper('d', 'Scout'), trooper('e', 'Veteran')]), SAMPLE_KT18);
  assert.ok(tooMany.some((i) => i.code === 'specialists'));
  const gunners = [1, 2, 3].map((n) => ({ uid: `g${n}`, typeId: 'gunner', weaponIds: ['cannon'], equipmentIds: [] }));
  const capped = kt18.validate(roster([trooper('a', 'Leader'), ...gunners], 20), SAMPLE_KT18);
  assert.ok(capped.some((i) => i.code === 'max'));
  assert.ok(capped.some((i) => i.code === 'points'));
  assert.equal(kt18.costs(roster(gunners), SAMPLE_KT18)[0].value, 30);
});

test('morale and injury helpers', () => {
  let m = newMatch('kt18', 't', kt18.phases);
  m = { ...m, operatives: kt18.matchOperatives(roster([trooper('a', 'Leader'), trooper('b'), trooper('c')]), SAMPLE_KT18, 0) };
  m = kt18.applyDamage(m, '0-a', 1);
  assert.equal(m.operatives[0].wounds, 0);
  m = kt18ResolveInjury(m, '0-a', 'flesh');
  assert.equal(m.operatives[0].fleshWounds, 1);
  assert.equal(m.operatives[0].wounds, 1);
  m = kt18ResolveInjury(m, '0-b', 'ooa');
  const check = kt18BrokenCheck(m, 0, () => 6);
  assert.equal(check.kind, 'test');
  assert.equal(check.target, 6);
});

test('battle rounds grant CP', () => {
  let m = kt18.startMatch(newMatch('kt18', 't', kt18.phases), [SAMPLE_KT18, undefined]);
  m = kt18.nextPhase(m);
  assert.equal(m.turn, 1);
  assert.equal(m.sides[0].cp, 1);
  for (let i = 0; i < kt18.phases.length; i++) m = kt18.nextPhase(m);
  assert.equal(m.turn, 2);
  assert.equal(m.sides[1].cp, 2);
});

test('injury odds average over a random Damage', () => {
  close(pOutOfActionFor('1', { fleshWounds: 0 }), 0.5);
  close(pOutOfActionFor('D3', { fleshWounds: 0 }), (0.5 + 0.75 + 0.875) / 3);
});

test('every phase starts with everyone still to act', () => {
  let m = newMatch('kt18', 't', kt18.phases);
  m = { ...m, operatives: kt18.matchOperatives(roster([trooper('a', 'Leader')]), SAMPLE_KT18, 0) };
  m = kt18.nextPhase(kt18.startMatch(m, [SAMPLE_KT18, undefined]));
  m = { ...m, operatives: m.operatives.map((o) => ({ ...o, activated: true })) };
  assert.equal(kt18.nextPhase(m).operatives[0].activated, false);
});
