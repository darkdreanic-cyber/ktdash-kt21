import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyphify, parseMove } from '../src/rulesets/kt21/gauges.ts';
import { kt21, fireteamsRequired } from '../src/rulesets/kt21/index.ts';
import { kt21Fighter, kt21ShotSpecs, parseKt21Rules, splitRules } from '../src/rulesets/kt21/weapons.ts';
import { SAMPLE_KT21 } from '../src/data/samples.ts';
import { belowHalfWounds, newMatch } from '../src/core/match.ts';
import type { Roster } from '../src/core/types.ts';

function roster(ops: Roster['operatives']): Roster {
  return { id: 'r', edition: 'kt21', schemaVersion: 1, name: 'r', packId: 'p', teamId: SAMPLE_KT21.id, operatives: ops, equipmentIds: [], settings: {}, createdAt: '', updatedAt: '' };
}
const op = (uid: string, typeId: string, equipmentIds: string[] = []) => ({ uid, typeId, weaponIds: ['carbine'], equipmentIds });

test('move shapes', () => {
  assert.deepEqual(parseMove('3[CIRCLE]'), { count: 3, shape: 'circle', inches: 6 });
  assert.equal(parseMove('2[SQUARE]').inches, 6);
  assert.equal(parseMove('1⬟').inches, 6);
  assert.equal(glyphify('Rng [PENT]'), 'Rng ⬟');
});

test('special rules parse', () => {
  const f = parseKt21Rules(splitRules('Rng [PENT], AP1, Lethal 5+, Rending, MW2, Bal'));
  assert.equal(f.ap, 1);
  assert.equal(f.lethal, 5);
  assert.equal(f.mw, 2);
  assert.ok(f.rending);
  assert.equal(f.reroll, 'balanced');
  const s = kt21ShotSpecs({ profile: { A: 4, hit: 3, D: 3, DC: 4, SR: ['AP1', 'No Cover'] }, target: { DF: 3, SV: 4 }, inCover: true, attackerInjured: true });
  assert.equal(s.att.hit, 4);
  assert.equal(s.def.piercing, 1);
  assert.equal(s.def.coverSaves, 0);
});

test('equipment budget and leader rules', () => {
  const okIssues = kt21.validate(roster([op('a', 'boss', ['grapnel']), op('b', 'hand', ['plates'])]), SAMPLE_KT21);
  assert.equal(okIssues.filter((i) => i.level === 'error').length, 0);
  const over = roster([op('a', 'boss', ['grapnel', 'plates']), op('b', 'hand', ['grapnel', 'plates']), op('c', 'hand', ['grapnel'])]);
  assert.equal(kt21.costs(over, SAMPLE_KT21)[0].value, 12);
  assert.ok(kt21.validate(over, SAMPLE_KT21).some((i) => i.code === 'ep'));
  assert.ok(kt21.validate(roster([op('a', 'boss'), op('b', 'boss')]), SAMPLE_KT21).some((i) => i.code === 'leader' && i.level === 'error'));
  assert.ok(kt21.validate(roster([op('a', 'hand', ['grapnel', 'grapnel'])]), SAMPLE_KT21).some((i) => i.code === 'eq-dup'));
});

test('fire team count from composition text', () => {
  assert.equal(fireteamsRequired({ ...SAMPLE_KT21, composition: 'A kill team consists of two fireteams selected from the list' }), 2);
  assert.equal(fireteamsRequired({ ...SAMPLE_KT21, composition: 'Pick 1 fire team.' }), 1);
});

test('injured below half wounds', () => {
  assert.equal(belowHalfWounds(5, 10), false);
  assert.equal(belowHalfWounds(4, 10), true);
  assert.equal(belowHalfWounds(0, 10), false);
});

test('leader gives 2 CP and each turning point gives 1', () => {
  let m = newMatch('kt21', 't', kt21.phases);
  m = { ...m, operatives: kt21.matchOperatives(roster([op('a', 'boss'), op('b', 'hand')]), SAMPLE_KT21, 0) };
  m = kt21.startMatch(m, [SAMPLE_KT21, undefined]);
  assert.equal(m.sides[0].cp, 2);
  assert.equal(m.sides[1].cp, 0);
  m = kt21.nextPhase(m);
  assert.equal(m.sides[0].cp, 3);
  m = kt21.applyDamage(m, '0-a', 9);
  assert.ok(m.operatives[0].incapacitated);
  m = { ...m, sides: [{ ...m.sides[0], vp: { primary: 14, tac1: 2, painted: 2 } }, m.sides[1]] };
  assert.equal(kt21.totalVp(m, 0), 16);
});

test('fights use the weapon rules too', () => {
  const f = kt21Fighter({ A: 4, hit: 3, D: 3, DC: 4, SR: ['Lethal 5+', 'MW2', 'Bal', 'Brutal'] }, 10);
  assert.equal(f.critOn, 5);
  assert.equal(f.mortalPerCrit, 2);
  assert.equal(f.reroll, 'balanced');
  assert.equal(f.brutal, true);
});
