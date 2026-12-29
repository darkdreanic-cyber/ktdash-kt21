import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hitTarget, invStep, invulnerableSave, kt18Attack, kt18Attacker, pOutOfAction, pOutOfActionFor, saveBonus, saveTarget, weaponStrength, woundTarget } from '../src/rulesets/kt18/combat.ts';
import { isCommander, kt18, kt18BrokenCheck, kt18ResolveInjury } from '../src/rulesets/kt18/index.ts';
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

test('a shield that adds 1 to normal saves does nothing for the invulnerable save, and no roll is better than 2+', () => {
  assert.deepEqual([saveTarget(3, 0, 4, 1), saveTarget(3, -1, 4, 1), saveTarget(3, -2, 4, 1), saveTarget(3, -4, 4, 1)], [2, 3, 4, 4]);
  assert.deepEqual([saveTarget(2, 0, undefined, 1), saveTarget(2, -1, undefined, 1)], [2, 2]);
  const hit = { attacks: '2', skill: 3, S: 4, AP: 0, D: '1', T: 4, Sv: 3, inv: 4 };
  assert.deepEqual([kt18Attack(hit).saveOn, kt18Attack({ ...hit, saveBonus: 1 }).saveOn], [3, 2]);
  assert.equal(saveBonus(['Tough.', 'Add 1 to saving throws made for this model (excluding invulnerable saves). In addition, it has a 4+ invulnerable save.']), 1);
  // Only against some attacks, or only for a phase: not counted
  assert.equal(saveBonus(['Add 1 to saving throws for this model if the attack has a Damage characteristic of 1.', "Add 1 to this model's saving throws for that phase."]), 0);
});

test('the Inv field of the calculator never stands at 1', () => {
  assert.deepEqual([invStep(2, 1), invStep(0, 1), invStep(3, 2), invStep(2, 3), invStep(6, 5)], [0, 2, 2, 3, 5]);
  // Kt18Calc keeps state, so its lines are read
  const source = readFileSync(new URL('../src/ui/components/Calculator.tsx', import.meta.url), 'utf8');
  assert.match(source, /setInv\(invStep\(inv, v\)\)/);
  assert.match(source, /setSvPlus\(saveBonus\(texts\)\)/);
  assert.match(source, /kt18Attack\(\{[^}]*saveBonus: svPlus/);
  // Sv set by hand: the bonus of the chosen target no longer counts, and its line is gone
  assert.match(source, /label="Sv"[^\n]+onChange=\{\(v\) => \{ setSv\(v\); setSvPlus\(0\); \}\}/);
  assert.match(source, /\{svPlus > 0 && <p [^\n]+Its shield adds \{svPlus\} to its normal saves, not to the invulnerable save\. The odds count it\.<\/p>\}/);
});

test('what a chosen weapon rolls with', () => {
  assert.deepEqual(['User', '+2', 'x2', '7', '', '-', '*', '2D6'].map((s) => weaponStrength(s, 4)), [4, 6, 8, 7, 4, 4, undefined, undefined]);
  const ork = { WS: 3, BS: 5, S: 4, A: 2 };
  assert.deepEqual(kt18Attacker(ork, { range: 18, type: 'Assault 2', S: '4', AP: 0, D: '1' }), { attacks: '2', skill: 5, S: 4, AP: 0, rolledAP: false, D: '1', rapidFire: false });
  assert.deepEqual(kt18Attacker(ork, { range: null, type: 'Melee', S: 'x2', AP: -3, D: 'D3' }), { attacks: '2', skill: 3, S: 8, AP: -3, rolledAP: false, D: 'D3', rapidFire: false });
  assert.equal(kt18Attacker(ork, { range: 8, type: 'Assault 2D3', S: '4', AP: -3, D: '-' }).attacks, '2D3');
  assert.equal(kt18Attacker(ork, { range: 8, type: 'Pistol *', S: '4', AP: 0, D: '-' }).attacks, undefined);
  assert.equal(kt18Attacker(ork, { range: 24, type: 'Rapid fire 1', S: '4', AP: 0, D: '1' }).rapidFire, true);
});

test('weapons that leave a number to a dice roll', () => {
  const stats = { WS: 4, BS: 4, S: 4, A: 0 };
  assert.equal(kt18Attacker(stats, { name: 'claws', range: null, type: 'Melee', S: 'User', AP: 0, D: '1' }).attacks, undefined);
  const gun = kt18Attacker(stats, { name: 'gun', range: 8, type: 'Assault D6', S: '3', AP: 3, D: '1' }); // "AP D3" is listed as a positive number
  assert.deepEqual([gun.AP, gun.rolledAP], [-2, true]);
});

test('invulnerable saves are read from the ability text', () => {
  assert.deepEqual(invulnerableSave(['Tough.', 'This model has a 5+ invulnerable save.']), { save: 5, fightOnly: false });
  assert.deepEqual(invulnerableSave(['This model has an invulnerable save of 4+. Others have an invulnerable save of 6+.']), { save: 4, fightOnly: false });
  assert.deepEqual(invulnerableSave(['This model has a 4+ invulnerable save in the Fight phase.']), { save: 4, fightOnly: true });
  assert.deepEqual(invulnerableSave(['In the Fight phase, this model has a 4+ invulnerable save.']), { save: 4, fightOnly: true });
  assert.equal(invulnerableSave(['Its invulnerable save is improved to 3+.']), undefined);
});

test('commanders are known by keyword or by their own list of specialisms', () => {
  const op = SAMPLE_KT18.operatives[0];
  assert.ok(isCommander({ ...op, keywords: ['Commander'] }));
  assert.ok(isCommander({ ...op, keywords: [], specialisms: ['Leadership', 'Strength'] }));
  assert.ok(!isCommander({ ...op, keywords: [], specialisms: ['Combat', 'Strategist', 'Veteran'] }));
  assert.ok(!isCommander({ ...op, keywords: [], specialisms: [] }));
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
