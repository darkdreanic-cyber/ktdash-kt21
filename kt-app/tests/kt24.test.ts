import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { killGrade, killOpVp, kt24CpGain, kt24SetInitiative, primaryBonus } from '../src/rulesets/kt24/game.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import { kt24Fighter, kt24ShotSpecs, parseKt24Rules } from '../src/rulesets/kt24/weapons.ts';
import { startingLoadout, teamSize } from '../src/rulesets/kt24/composition.ts';
import { openWeaponKinds } from '../src/rulesets/loadout.ts';
import { SAMPLE_KT24 } from '../src/data/samples.ts';
import { newMatch } from '../src/core/match.ts';
import type { Kt24Team, Roster } from '../src/core/types.ts';

function roster(ops: Roster['operatives'], equipmentIds: string[] = []): Roster {
  return { id: 'r', edition: 'kt24', schemaVersion: 1, name: 'r', packId: 'p', teamId: SAMPLE_KT24.id, operatives: ops, equipmentIds, settings: {}, createdAt: '', updatedAt: '' };
}
const op = (uid: string, typeId: string) => ({ uid, typeId, weaponIds: [], equipmentIds: [] });

test('kill grade table', () => {
  assert.equal(killGrade(8, 1), 0);
  assert.equal(killGrade(8, 2), 1);
  assert.equal(killGrade(8, 3), 2);
  assert.equal(killGrade(8, 8), 5);
  assert.equal(killGrade(5, 3), 3);
  assert.equal(killGrade(14, 2), 0);
  assert.equal(killGrade(20, 14), 5); // clamped to the 14 row
  assert.equal(killOpVp(5, 3, true), 6);
  assert.equal(killOpVp(5, 3, false), 5);
  assert.equal(killOpVp(2, 2, true), 2);
});

test('primary op bonus rounds up', () => {
  assert.equal(primaryBonus(5), 3);
  assert.equal(primaryBonus(6), 3);
  assert.equal(primaryBonus(0), 0);
});

test('command points per turning point', () => {
  assert.equal(kt24CpGain(1, 0, 0), 1);
  assert.equal(kt24CpGain(1, 1, 0), 1);
  assert.equal(kt24CpGain(2, 0, 0), 1);
  assert.equal(kt24CpGain(2, 1, 0), 2);
});

test('weapon rules map onto the dice engine', () => {
  const f = parseKt24Rules(['Range 8"', 'Accurate 1', 'Lethal 5+', 'Piercing Crits 1', '2" Devastating 3', 'Saturate', 'Ceaseless']);
  assert.equal(f.range, 8);
  assert.equal(f.accurate, 1);
  assert.equal(f.lethal, 5);
  assert.equal(f.piercingCrits, 1);
  assert.equal(f.devastating, 3);
  assert.equal(f.reroll, 'ceaseless-face');
  const s = kt24ShotSpecs({ profile: { atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Saturate'] }, target: { save: 3 }, inCover: true, obscured: true });
  assert.equal(s.def.dice, 3);
  assert.equal(s.def.coverSaves, 0);
  assert.equal(s.def.obscured, 'discard-and-downgrade');
});

test('new operatives start with the default weapons; a chosen option can add wounds', () => {
  const type = structuredClone(SAMPLE_KT24.operatives[0]);
  const weapon = (id: string, type: 'ranged' | 'melee', isDefault = false) => ({ id, name: id, type, isDefault, profiles: [] });
  type.weapons = [weapon('a', 'ranged'), weapon('b', 'ranged', true), weapon('c', 'melee', true)];
  assert.deepEqual(kt24.newRosterOperative(type).weaponIds, ['b', 'c']);
  type.weapons = [weapon('a', 'ranged'), weapon('b', 'ranged'), weapon('c', 'melee')];
  assert.deepEqual(kt24.newRosterOperative(type).weaponIds, ['a', 'c']);
  type.options = [{ id: 'tough', name: 'Tough', text: '', wounds: 1 }];
  const team = { ...SAMPLE_KT24, operatives: [type] };
  const ops = kt24.matchOperatives(roster([{ ...op('x', type.id), equipmentIds: ['tough'] }, op('y', type.id)]), team, 0);
  assert.deepEqual(ops.map((o) => o.maxWounds), [type.stats.wounds + 1, type.stats.wounds]);
});

test('roster validation', () => {
  assert.ok(kt24.validate(roster([op('a', 'leader')], ['smoke', 'scopes', 'x', 'y', 'z']), SAMPLE_KT24).some((i) => i.code === 'equipment'));
  assert.ok(kt24.validate(roster([op('a', 'leader')], ['smoke', 'smoke']), SAMPLE_KT24).some((i) => i.code === 'equipment-dup'));
  assert.ok(kt24.validate(roster([op('a', 'leader'), op('b', 'leader')]), SAMPLE_KT24).some((i) => i.code === 'leader'));
  const scouts = Array.from({ length: 6 }, (_, i) => op(`s${i}`, 'scout'));
  assert.ok(kt24.validate(roster([op('a', 'leader'), ...scouts]), SAMPLE_KT24).some((i) => i.code === 'max'));
});

test('match flow: CP, initiative, kill op and primary', () => {
  let m = newMatch('kt24', 't', kt24.phases);
  const r = roster([op('a', 'leader'), op('b', 'scout'), op('c', 'scout'), op('d', 'scout'), op('e', 'scout')]);
  m = { ...m, operatives: [...kt24.matchOperatives(r, SAMPLE_KT24, 0), ...kt24.matchOperatives(r, SAMPLE_KT24, 1)] };
  m = kt24.startMatch(m, [SAMPLE_KT24, SAMPLE_KT24]);
  assert.equal(m.sides[0].cp, 2);
  m = kt24.nextPhase(m); // TP1 strategy
  assert.equal(m.turn, 1);
  assert.equal(m.sides[0].cp, 3);
  m = kt24.nextPhase(kt24.nextPhase(m)); // firefight, then TP2
  assert.equal(m.turn, 2);
  assert.equal(m.initiative, null);
  m = kt24SetInitiative(m, 1);
  assert.equal(m.sides[1].cp, 4);
  assert.equal(m.sides[0].cp, 5);
  m = kt24SetInitiative(m, 0); // changing initiative again doesn't grant CP twice
  assert.equal(m.sides[0].cp, 5);
  for (const uid of ['1-b', '1-c', '1-d']) m = kt24.applyDamage(m, uid, 99);
  assert.equal(kt24.derivedVp!(m, 0).killGrade, 3);
  m = { ...m, sides: [{ ...m.sides[0], vp: { crit: 4, tac: 3 }, primaryOp: 'crit' }, m.sides[1]] };
  assert.equal(kt24.totalVp(m, 0), 4 + 3 + 3);
  m = { ...m, finished: true };
  assert.equal(kt24.totalVp(m, 0), 4 + 3 + 4 + 2);
});

test('Seek leaves the cover save alone; Saturate removes it', () => {
  const shot = (wr: string[]) => kt24ShotSpecs({ profile: { atk: 4, hit: 3, dmg: 3, crit: 4, wr }, target: { save: 3 }, inCover: true }).def.coverSaves;
  assert.equal(shot(['Seek Light']), 1);
  assert.equal(shot(['Saturate']), 0);
});

test('fights use the weapon rules too', () => {
  const f = kt24Fighter({ atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Accurate 1', 'Rending', 'Devastating 1', 'Brutal'] }, 10, true);
  assert.equal(f.hit, 4);
  assert.equal(f.accurate, 1);
  assert.equal(f.devastating, 1);
  assert.ok(f.rending && f.brutal);
});

const REAL = (JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as { teams: Kt24Team[] }).teams;
const named = (team: string, type: string) => {
  const t = REAL.find((x) => x.name === team)!;
  return { team: t, type: t.operatives.find((o) => o.name === type)! };
};

test('team sizes from the composition text', () => {
  const size = (name: string) => teamSize(REAL.find((t) => t.name === name)!);
  assert.deepEqual(size('Angels of Death'), { count: 6, exact: true });
  assert.deepEqual(size('Hunter Clade'), { count: 10, exact: true });
  assert.equal(size('Kommandos')?.count, 10);
  assert.equal(size('Kommandos')?.weighted, true); // the Bomb Squig and the Grot are half a selection each
  assert.equal(size('Nemesis Operatives'), undefined);
  for (const t of REAL) if (t.factionId !== 'SPEC') assert.ok((teamSize(t)?.count ?? 0) >= 5 && teamSize(t)!.count <= 14, t.name);
});

test('new operatives start with the first weapons their kill team offers', () => {
  const start = (team: string, type: string) => {
    const x = named(team, type);
    const ids = startingLoadout(x.type, x.team);
    return x.type.weapons.filter((w) => ids.includes(w.id)).map((w) => w.name);
  };
  assert.deepEqual(start('Hunter Clade', 'Skitarii Ranger Gunner'), ['Arc Rifle', 'Gun Butt']); // one of three guns
  assert.deepEqual(start('Scout Squad', 'Scout Sniper'), ['Bolt Pistol', 'Sniper Rifle', 'Fists']); // no choice: all of them
  assert.deepEqual(start('Hunter Clade', 'Sicarian Infiltrator Princeps'), ['Flechette Blaster', 'Power Weapon']); // one of each
  for (const t of REAL) for (const o of t.operatives) assert.ok(!o.weapons.length || startingLoadout(o, t).length, `${t.name}: ${o.name}`);
});

test('weapons still to choose: not what an operative usually lacks', () => {
  const warrior = named('Warp Coven', 'Tzaangor Warrior');
  assert.deepEqual(openWeaponKinds('kt24', warrior.team, warrior.type, { weaponIds: startingLoadout(warrior.type, warrior.team) }), []);
  const gunner = named('Hunter Clade', 'Skitarii Ranger Gunner');
  assert.deepEqual(openWeaponKinds('kt24', gunner.team, gunner.type, { weaponIds: gunner.type.weapons.filter((w) => w.type === 'melee').map((w) => w.id) }), ['ranged']);
});
