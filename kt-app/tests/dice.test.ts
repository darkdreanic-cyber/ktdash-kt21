import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocateSaves, attackResults, defenceResults, mulberry32, parseDiceExpr, expected, resolveShooting, simulateFight, type AttackDiceSpec, type DefenceDiceSpec } from '../src/core/dice.ts';

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('dice expressions', () => {
  close(expected(parseDiceExpr('D3')), 2);
  close(expected(parseDiceExpr('2D6')), 7);
  close(expected(parseDiceExpr('D6+1')), 4.5);
  close(expected(parseDiceExpr('3')), 3);
});

test('attack results sum to 1 and respect hit/crit bands', () => {
  const r = attackResults({ attacks: 4, hit: 3, normalDmg: 3, critDmg: 4 });
  let total = 0;
  for (const p of r.values()) total += p;
  close(total, 1);
  const lethal = attackResults({ attacks: 1, hit: 3, critOn: 5, normalDmg: 3, critDmg: 4 });
  close(lethal.get('0,1,0') ?? 0, 2 / 6);
  close(lethal.get('1,0,0') ?? 0, 2 / 6);
});

test('Lethal never turns a failed roll into a critical', () => {
  const one = (hit: number, critOn: number) => attackResults({ attacks: 1, hit, critOn, normalDmg: 3, critDmg: 4 });
  close(one(6, 5).get('0,1,0') ?? 0, 1 / 6);
  close(one(6, 5).get('0,0,1') ?? 0, 5 / 6);
  close(one(4, 4).get('0,1,0') ?? 0, 3 / 6);
  close(one(7, 5).get('0,1,0') ?? 0, 1 / 6); // a 6 is always a critical
  // Injured: 4 attacks, Hit 5+ made 6+, Lethal 5+, 3/4 damage against Save 3+
  close(resolveShooting({ attacks: 4, hit: 6, critOn: 5, normalDmg: 3, critDmg: 4 }, { dice: 3, save: 3 }).expected, 0.912, 1e-3);
});

test('single attack with no defence dice', () => {
  const r = resolveShooting({ attacks: 1, hit: 4, normalDmg: 3, critDmg: 4 }, { dice: 0, save: 4 });
  close(r.expected, (2 / 6) * 3 + (1 / 6) * 4);
});

test('defender allocates saves to minimise damage', () => {
  // 2 normal hits (3 dmg) + 1 crit (4 dmg) vs 2 normal saves: block both normals -> 4 damage
  assert.equal(allocateSaves(2, 1, 2, 0, 3, 4), 4);
  // 1 normal (3) + 1 crit (6) vs 2 normal saves: block the crit -> 3 damage
  assert.equal(allocateSaves(1, 1, 2, 0, 3, 6), 3);
  // critical save blocks the crit first
  assert.equal(allocateSaves(1, 1, 0, 1, 3, 6), 3);
});

test('re-rolls only ever help', () => {
  const base: AttackDiceSpec = { attacks: 5, hit: 4, normalDmg: 3, critDmg: 4 };
  const def: DefenceDiceSpec = { dice: 3, save: 4 };
  const none = resolveShooting(base, def).expected;
  const bal = resolveShooting({ ...base, reroll: 'balanced' }, def).expected;
  const cea = resolveShooting({ ...base, reroll: 'ceaseless-face' }, def).expected;
  const rel = resolveShooting({ ...base, reroll: 'relentless' }, def).expected;
  assert.ok(none < bal && bal <= rel && cea <= rel, `${none} ${bal} ${cea} ${rel}`);
});

test('cover, piercing and obscured move damage the right way', () => {
  const att: AttackDiceSpec = { attacks: 4, hit: 3, normalDmg: 3, critDmg: 4 };
  const open = resolveShooting(att, { dice: 3, save: 3 }).expected;
  assert.ok(resolveShooting(att, { dice: 3, save: 3, coverSaves: 1 }).expected < open);
  assert.ok(resolveShooting(att, { dice: 3, save: 3, piercing: 1 }).expected > open);
  assert.ok(resolveShooting(att, { dice: 3, save: 3, obscured: 'discard-and-downgrade' }).expected < open);
  assert.ok(resolveShooting({ ...att, devastating: 2 }, { dice: 3, save: 3 }).expected > open);
});

test('exact engine agrees with a Monte Carlo simulation', () => {
  const att: AttackDiceSpec = { attacks: 5, hit: 3, critOn: 5, normalDmg: 3, critDmg: 5, rending: true };
  const def: DefenceDiceSpec = { dice: 3, save: 4, piercingCrits: 1 };
  const exact = resolveShooting(att, def).expected;
  const rng = mulberry32(7);
  const d = () => 1 + Math.floor(rng() * 6);
  let sum = 0;
  const N = 60000;
  for (let i = 0; i < N; i++) {
    let n = 0, c = 0;
    for (let k = 0; k < 5; k++) {
      const f = d();
      if (f >= 5) c++;
      else if (f >= 3) n++;
    }
    if (c > 0 && n > 0) { n--; c++; }
    const dice = 3 - (c > 0 ? 1 : 0);
    let ns = 0, cs = 0;
    for (let k = 0; k < dice; k++) {
      const f = d();
      if (f === 6) cs++;
      else if (f >= 4) ns++;
    }
    sum += allocateSaves(n, c, ns, cs, 3, 5);
  }
  assert.ok(Math.abs(sum / N - exact) < 0.05, `sim ${sum / N} vs exact ${exact}`);
});

test('an obscured shot has no crits for rules to use', () => {
  const att: AttackDiceSpec = { attacks: 4, hit: 3, normalDmg: 3, critDmg: 4 };
  const def: DefenceDiceSpec = { dice: 3, save: 3, obscured: 'discard-and-downgrade' };
  close(resolveShooting({ ...att, punishing: true, rending: true, severe: true, devastating: 3 }, def).expected, resolveShooting(att, def).expected);
});

test('fights: re-rolls, Accurate and damage per crit all count', () => {
  const f = { attacks: 4, hit: 4, normalDmg: 3, critDmg: 4, wounds: 14 };
  const dealt = (extra: Partial<AttackDiceSpec>) => simulateFight({ ...f, ...extra }, f, 20000).attackerExpectedDamage;
  const base = dealt({});
  assert.ok(dealt({ accurate: 1 }) > base + 0.3);
  assert.ok(dealt({ reroll: 'relentless' }) > base + 0.3);
  assert.ok(dealt({ devastating: 2 }) > base + 0.3);
  // With no dice coming back, a fight is just the dice: 4 dice, 2/6 normals and 1/6 crits.
  const free = simulateFight({ ...f }, { ...f, attacks: 0, wounds: 99 }, 40000).attackerExpectedDamage;
  close(free, 4 * ((2 / 6) * 3 + (1 / 6) * 4), 0.08);
});

test('of two piercing values the higher one counts', () => {
  const dice = (piercing: number, piercingCrits: number, crit: boolean) => {
    const most = [...defenceResults({ dice: 3, save: 2, piercing, piercingCrits }, crit).keys()].map((k) => k.split(',').reduce((a, x) => a + Number(x), 0));
    return Math.max(...most);
  };
  assert.equal(dice(1, 2, true), 1);
  assert.equal(dice(1, 2, false), 2);
  assert.equal(dice(2, 1, true), 1);
});
