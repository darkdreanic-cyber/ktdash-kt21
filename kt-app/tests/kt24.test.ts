import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { killGrade, killOpVp, kt24CpGain, kt24CpWaiting, kt24LeftReady, kt24PloyBarred, kt24SetInitiative, kt24SetKillGrade, primaryBonus } from '../src/rulesets/kt24/game.ts';
import { ignoredForKillOp, kt24 } from '../src/rulesets/kt24/index.ts';
import { kt24Fighter, kt24ShotSpecs, parseKt24Rules } from '../src/rulesets/kt24/weapons.ts';
import { startingLoadout, teamSize } from '../src/rulesets/kt24/composition.ts';
import { openWeaponKinds } from '../src/rulesets/loadout.ts';
import { SAMPLE_KT24 } from '../src/data/samples.ts';
import { newMatch, toggleFlag } from '../src/core/match.ts';
import { settingsFrom } from '../src/core/settings.ts';
import type { Kt24Team, MatchState, Roster } from '../src/core/types.ts';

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
  m = kt24SetInitiative(m, 0); // changing initiative splits the same CP again
  assert.equal(m.sides[0].cp, 4);
  assert.equal(m.sides[1].cp, 5);
  for (const uid of ['1-b', '1-c', '1-d']) m = kt24.applyDamage(m, uid, 99);
  assert.equal(kt24.derivedVp!(m, 0).killGrade, 3);
  m = { ...m, sides: [{ ...m.sides[0], vp: { crit: 4, tac: 3 }, primaryOp: 'crit' }, m.sides[1]] };
  assert.equal(kt24.totalVp(m, 0), 4 + 3 + 3);
  m = { ...m, finished: true };
  assert.equal(kt24.totalVp(m, 0), 4 + 3 + 4 + 2);
});

const cps = (m: MatchState) => m.sides.map((s) => s.cp);
const steps = (m: MatchState, n: number) => Array.from({ length: n }).reduce<MatchState>((s) => kt24.nextPhase(s), m);
/** Turning point 2, Strategy phase, 3 CP each. */
const secondTurn = (autoCp = true) => {
  const m = kt24.startMatch(newMatch('kt24', 't', kt24.phases), [undefined, undefined], { ...settingsFrom(kt24.settings), autoCp });
  return steps(m, 3);
};

test('a wrong initiative tap is corrected: the CP is split again', () => {
  let m = secondTurn();
  assert.deepEqual(cps(m), [3, 3]);
  m = kt24SetInitiative(m, 0);
  assert.deepEqual(cps(m), [4, 5]);
  m = kt24SetInitiative(m, 1);
  assert.deepEqual(cps(m), [5, 4]);
  assert.equal(m.initiative, 1);
  assert.match(m.log.at(-1)!.msg, /^Initiative corrected: CP re-split/);
  const lines = m.log.length;
  m = kt24SetInitiative(m, 1); // the same side again changes nothing
  assert.deepEqual(cps(m), [5, 4]);
  assert.equal(m.log.length, lines);
  assert.deepEqual(cps(kt24SetInitiative(m, 0)), [4, 5]);
  // The next turning point grants its own CP, whoever had initiative before
  m = kt24SetInitiative(steps(m, 2), 0);
  assert.deepEqual(cps(m), [6, 6]);
});

test('a re-split after CP was spent never goes below 0', () => {
  const m = kt24SetInitiative(secondTurn(), 0);
  const spent: MatchState = { ...m, sides: [m.sides[0], { ...m.sides[1], cp: 0 }] };
  const fixed = kt24SetInitiative(spent, 1);
  assert.deepEqual(cps(fixed), [5, 0]);
  assert.match(fixed.log.at(-1)!.msg, /already spent$/);
});

test('correcting initiative twice hands out no free CP when the CP to give back was spent', () => {
  const withCp = (m: MatchState, a: number, b: number): MatchState => ({ ...m, sides: [{ ...m.sides[0], cp: a }, { ...m.sides[1], cp: b }] });
  let m = withCp(kt24SetInitiative(secondTurn(), 0), 4, 0);
  for (let i = 0; i < 3; i++) {
    m = kt24SetInitiative(m, 1);
    assert.deepEqual(cps(m), [5, 0]);
    m = kt24SetInitiative(m, 0);
    assert.deepEqual(cps(m), [4, 0]);
  }
  // CP gained in between is kept
  m = kt24SetInitiative(withCp(kt24SetInitiative(m, 1), 5, 2), 0);
  assert.deepEqual(cps(m), [4, 2]);
  // What could not be given back is not carried into the next turning point
  m = kt24SetInitiative(withCp(m, 4, 0), 1);
  m = withCp(steps(m, 2), 3, 3);
  m = kt24SetInitiative(kt24SetInitiative(m, 1), 0);
  assert.deepEqual(cps(m), [4, 5]);
});

test('without automatic CP, and in a game from before the correction, only the flag moves', () => {
  let m = secondTurn(false);
  const before = cps(m);
  assert.equal(kt24CpWaiting(m), false);
  m = kt24SetInitiative(kt24SetInitiative(m, 0), 1);
  assert.deepEqual(cps(m), before);
  const granted = kt24SetInitiative(secondTurn(), 0);
  const { cpInit: _, ...meta } = granted.meta!;
  const old = kt24SetInitiative({ ...granted, meta }, 1);
  assert.equal(old.initiative, 1);
  assert.deepEqual(cps(old), [4, 5]);
});

test('Next Phase without initiative: the CP waits for the rest of the turning point', () => {
  let m = secondTurn();
  assert.equal(kt24CpWaiting(m), true);
  m = kt24.nextPhase(m);
  assert.equal(m.phase, 'Firefight');
  assert.equal(kt24CpWaiting(m), true);
  assert.deepEqual(cps(kt24SetInitiative(m, 1)), [5, 4]);
  assert.equal(kt24CpWaiting(kt24SetInitiative(m, 1)), false);
  const missed = (x: MatchState) => x.log.filter((l) => /CP was not added/.test(l.msg)).map((l) => l.turn);
  assert.deepEqual(missed(m), []);
  m = kt24.nextPhase(m);
  assert.equal(m.turn, 3);
  assert.deepEqual(missed(m), [2]); // gone, and the log says so
  assert.equal(kt24CpWaiting(m), true);
  assert.deepEqual(cps(kt24SetInitiative(m, 0)), [4, 5]);
  assert.deepEqual(missed(steps(kt24SetInitiative(m, 0), 2)), [2]);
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

/** Side 1 is the ready-made Kommandos team: 11 operatives with the Bomb Squig. */
const againstKommandos = () => {
  const team = REAL.find((t) => t.name === 'Kommandos')!;
  const r = roster([]);
  const ops = kt24.matchOperatives({ ...r, operatives: kt24.fillTeam!(r, team) }, team, 1);
  const m = kt24.startMatch({ ...newMatch('kt24', 't', kt24.phases), operatives: ops }, [undefined, team]);
  const kill = (s: MatchState, uids: string[]) => uids.reduce((a, uid) => kt24.applyDamage(a, uid, 99), s);
  return { m, kill, squigs: ops.filter((o) => /Bomb Squig/.test(o.name)).map((o) => o.uid), others: ops.filter((o) => !/Bomb Squig/.test(o.name)).map((o) => o.uid) };
};
const grade = (m: MatchState, side: 0 | 1 = 0) => kt24.derivedVp!(m, side).killGrade;

test('operatives ignored for the kill op: neither their death nor their number counts', () => {
  const { m, kill, squigs, others } = againstKommandos();
  assert.equal(m.operatives.length, 11);
  assert.equal(squigs.length, 1);
  assert.equal(m.sides[1].startingOperatives, 10);
  for (let n = 0; n <= others.length; n++) {
    const down = kill(m, others.slice(0, n));
    assert.equal(grade(down), killGrade(10, n));
    assert.equal(grade(kill(down, squigs)), killGrade(10, n), `${n} and the squig`);
  }
  assert.equal(grade(kill(m, others.slice(0, 6))), 3);
  // In the pack: 14 operative types of 8 kill teams, found by their own cards
  const found = REAL.flatMap((t) => t.operatives.filter(ignoredForKillOp).map(() => t.name));
  assert.equal(found.length, 14);
  assert.equal(new Set(found).size, 8);
});

test('a game from before this keeps counting every operative', () => {
  const { m, kill, squigs, others } = againstKommandos();
  const old: MatchState = {
    ...m, operatives: m.operatives.map(({ killOpIgnored: _, ...o }) => o),
    sides: [m.sides[0], { ...m.sides[1], startingOperatives: 11 }],
  };
  assert.equal(grade(old), 0);
  assert.equal(grade(kill(old, [...squigs, others[0]])), killGrade(11, 2));
});

test('a kill grade can be corrected by hand and stays 0 to 5', () => {
  const { m, kill, others } = againstKommandos();
  let x = kt24SetKillGrade(kill(m, others.slice(0, 6)), 0, 4);
  assert.equal(x.sides[0].vp.killAdjust, 1);
  assert.equal(grade(x), 4);
  assert.equal(kt24.totalVp(x, 0), 4);
  x = kill(x, others); // the count goes on: 5 + 1
  assert.equal(grade(x), 5);
  assert.equal(grade(kt24SetKillGrade(x, 0, 4)), 4); // one tap down from what is shown
  assert.equal(grade(kt24SetKillGrade(x, 0, 9)), 5);
  assert.equal(grade(kt24SetKillGrade(x, 0, -3)), 0);
  assert.equal(grade({ ...m, sides: [{ ...m.sides[0], vp: { killAdjust: -2 } }, m.sides[1]] }), 0);
  // The enemy isn't tracked: set by hand, as before
  const alone = kt24SetKillGrade(m, 1, 2);
  assert.deepEqual(alone.sides[1].vp, { killManual: 2 });
  assert.equal(grade(alone, 1), 2);
});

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

// When a ploy may be used: the sentence in its own text is the rule.
const NOT_IN_TP1 = 'Not in turning point 1';
const INITIATIVE = 'You have initiative';
/** These say "You cannot use this ploy" about something the game does not know (an operative, an item, an earlier use): never barred. */
const NOT_JUDGED = [
  'AEL-HOTA-T-CS', 'AEL-MND-T-SF', 'IMP-DKK-S-RG', 'IMP-ESS-T-CA', 'IMP-INB-S-AO', 'IMP-INB-S-DO', 'IMP-INB-T-DH',
  'IMP-SPECT-PD', 'ORK-WK-T-KB', 'TAU-FSKB-T-VFTKB', 'TAU-XV26-GS', 'TYR-RAV-T-BS', 'TYR-WB-T-SID',
];
const PLOYS = REAL.flatMap((t) => t.ploys.map((p) => ({ ...p, label: `${t.name}: ${p.name} (${p.id})` })));
const LIMITED = PLOYS.filter((p) => p.text.includes('You cannot use this ploy'));
const FROZEN = (m: MatchState): MatchState => {
  for (const x of [...m.sides, ...m.operatives, m.sides, m.operatives]) Object.freeze(x);
  return Object.freeze(m);
};
/** Every turn (0 is Setup), side and initiative a ploy can be looked at in. */
const PLOY_STATES = [0, 1, 2, 3, 4].flatMap((turn) => ([0, 1, null] as const).flatMap((initiative) => ([0, 1] as const).map((side) => ({
  turn, initiative, side, state: FROZEN({ ...newMatch('kt24', 't', kt24.phases), turn, initiative }),
}))));
const at = (x: { turn: number; initiative: 0 | 1 | null; side: 0 | 1 }) => `turn ${x.turn}, initiative ${x.initiative}, side ${x.side}`;

test('every ploy that says "You cannot use this ploy" is judged by its text, or listed as one the game cannot judge', () => {
  for (const p of LIMITED) {
    const barred = PLOY_STATES.filter((x) => kt24PloyBarred(x.state, x.side, p) !== undefined).length;
    if (NOT_JUDGED.includes(p.id)) assert.equal(barred, 0, `${p.label} is in NOT_JUDGED but is barred in some state`);
    else assert.ok(barred > 0 && barred < PLOY_STATES.length, `${p.label}: its text limits its use, but it is barred in ${barred} of ${PLOY_STATES.length} states. Teach kt24PloyBarred the sentence, or add the id to NOT_JUDGED`);
  }
  for (const id of NOT_JUDGED) assert.ok(LIMITED.some((p) => p.id === id), `${id} is in NOT_JUDGED, but no ploy with that id has such a sentence any more`);
});

test('a ploy that its text forbids in the first turning point is barred in Setup and turning point 1 only', () => {
  const found = PLOYS.filter((p) => /You cannot use this ploy during the first turning point/i.test(p.text));
  assert.ok(found.length > 0, 'no such ploy in the pack');
  for (const p of found) for (const x of PLOY_STATES) {
    assert.equal(kt24PloyBarred(x.state, x.side, p), x.turn <= 1 ? NOT_IN_TP1 : undefined, `${p.label}, ${at(x)}`);
  }
});

test('a ploy that its text forbids to the player with initiative is barred for that side only, from turning point 1', () => {
  const found = PLOYS.filter((p) => /You cannot use this ploy if you are the player with initiative/i.test(p.text));
  assert.ok(found.length > 0, 'no such ploy in the pack');
  for (const p of found) for (const x of PLOY_STATES) {
    assert.equal(kt24PloyBarred(x.state, x.side, p), x.turn >= 1 && x.initiative === x.side ? INITIATIVE : undefined, `${p.label}, ${at(x)}`);
  }
});

test('a ploy without such a sentence is never barred', () => {
  const rest = PLOYS.filter((p) => !LIMITED.includes(p));
  assert.ok(rest.length > 0);
  for (const p of rest) for (const x of PLOY_STATES) assert.equal(kt24PloyBarred(x.state, x.side, p), undefined, `${p.label}, ${at(x)}`);
});

test('operatives left to activate: only in the Firefight phase, and only for a side that ticks', () => {
  const r = roster([op('a', 'leader'), op('b', 'scout'), op('c', 'scout'), op('d', 'scout')]);
  const both = [...kt24.matchOperatives(r, SAMPLE_KT24, 0), ...kt24.matchOperatives(r, SAMPLE_KT24, 1).slice(0, 3)]; // 4 against 3
  const setup = kt24.startMatch({ ...newMatch('kt24', 't', kt24.phases), operatives: both }, [SAMPLE_KT24, SAMPLE_KT24]);
  const tick = (m: MatchState, ...uids: string[]) => uids.reduce((s, uid) => toggleFlag(s, uid, 'activated'), m);
  const down = (m: MatchState, uid: string) => kt24.applyDamage(m, uid, 99);
  const left = (m: MatchState) => kt24LeftReady(FROZEN(m));
  const strategy = steps(setup, 1);
  const firefight = steps(setup, 2);
  assert.equal(firefight.phase, 'Firefight');
  const one = tick(firefight, '0-a');

  assert.equal(left(tick(setup, '0-a')), 0, 'Setup');
  assert.equal(left(strategy), 0, 'Strategy');
  assert.equal(left(tick(strategy, '0-a')), 0, 'Strategy, one ticked');
  assert.equal(left(firefight), 0, 'nobody ticked');
  assert.equal(left(one), 3, 'one of side 0; side 1 ticks nothing');
  assert.equal(left(tick(firefight, '1-a')), 2, 'one of side 1; side 0 ticks nothing');
  assert.equal(left(tick(one, '0-b', '0-c', '0-d')), 0, 'all of side 0');
  assert.equal(left(tick(one, '1-a')), 5, 'some of each side');
  assert.equal(left(down(one, '0-a')), 3, 'the only one ticked is incapacitated since');
  assert.equal(left(down(one, '0-b')), 2, 'one not ticked is incapacitated');
  assert.equal(left(down(one, '1-b')), 3, 'an enemy whose side ticks nothing');

  const last = tick(steps(setup, 8), '0-a');
  assert.equal(last.turn, kt24.maxTurns);
  assert.equal(left(last), 3, 'last turning point');
  const over = kt24.nextPhase(last);
  assert.ok(over.finished && over.phase === 'Firefight' && over.operatives.some((o) => o.activated));
  assert.equal(left(over), 0, 'the battle is over');
});
