// What the game screen asks of every edition: initiative, rounds, ploys, what is pending before Next Phase, and how an operative is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setInitiative } from '../src/core/match.ts';
import { settingsFrom, type Settings } from '../src/core/settings.ts';
import type { AnyKillTeam, AnyOperative, Edition, MatchOperative, MatchState, Roster } from '../src/core/types.ts';
import { SAMPLE_KT18, SAMPLE_KT21, SAMPLE_KT24 } from '../src/data/samples.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { newGame } from '../src/rulesets/start.ts';

const TEAMS: Record<Edition, AnyKillTeam> = { kt18: SAMPLE_KT18, kt21: SAMPLE_KT21, kt24: SAMPLE_KT24 };
const EDITIONS: Edition[] = ['kt18', 'kt21', 'kt24'];

function game(edition: Edition, change: Partial<Settings> = {}): MatchState {
  const rs = ruleset(edition);
  const team = TEAMS[edition];
  const operatives = (team.operatives as AnyOperative[]).slice(0, 2).map((t) => rs.newRosterOperative(t as never, team));
  const r = { id: 'r', edition, name: 'Test', packId: 'p', teamId: team.id, operatives, equipmentIds: [], settings: rs.defaultRosterSettings() } as unknown as Roster;
  return newGame(edition, [r, r], [team, team], ['Ann', 'Ben'], { ...settingsFrom(rs.settings), ...change });
}
/** `n` taps on Next Phase. */
const steps = (m: MatchState, n: number) => Array.from({ length: n }).reduce<MatchState>((s) => ruleset(m.edition).nextPhase(s), m);

test('state: heart, skull and badges, for each edition', () => {
  const op = { uid: '0-a', side: 0, typeId: 't', name: 'A', maxWounds: 8, wounds: 8, incapacitated: false, activated: false, weaponIds: [], equipmentIds: [] } as MatchOperative;
  const type = {} as AnyOperative;
  const show = (edition: Edition, change: Partial<MatchOperative>, settings?: Partial<Settings>, t: AnyOperative | undefined = type) => {
    const c = ruleset(edition).operativeState({ ...op, ...change }, t, settings as Settings | undefined);
    return `${c.out ? 'skull' : c.injured ? 'heart' : '-'}|${c.badges.map((b) => (b.bad ? `!${b.text}` : b.text)).join('|')}`;
  };
  const down = { wounds: 0, incapacitated: true, shaken: true, readied: true, counteracted: true, fleshWounds: 2 };
  // Below half is injured, exactly half is not
  assert.equal(show('kt24', {}), '-|');
  assert.equal(show('kt24', { wounds: 4 }), '-|');
  assert.equal(show('kt24', { wounds: 3 }), 'heart|!Injured: -2" Move, HIT +1');
  assert.equal(show('kt24', { wounds: 3, counteracted: true }, { injuries: true }), 'heart|!Injured: Move and Hit changed|Counteracted');
  assert.equal(show('kt24', { counteracted: true }), '-|Counteracted');
  assert.equal(show('kt24', down), 'skull|!Incapacitated');
  assert.equal(show('kt21', { wounds: 4 }), '-|');
  assert.equal(show('kt21', { wounds: 3 }), 'heart|!Injured: -● M, BS/WS +1');
  assert.equal(show('kt21', down), 'skull|!Incapacitated');
  // Kill Team 2018 has no "below half": a flesh wound or an injury roll still to make
  assert.equal(show('kt18', { wounds: 1 }), '-|');
  assert.equal(show('kt18', { wounds: 0 }), 'heart|!Injury roll!');
  assert.equal(show('kt18', { fleshWounds: 1 }), 'heart|1 flesh wound|-1 to hit');
  assert.equal(show('kt18', { fleshWounds: 2, shaken: true, readied: true }), 'heart|2 flesh wounds|!Shaken|Readied|-2 to hit');
  assert.equal(show('kt18', { shaken: true }), '-|!Shaken');
  assert.equal(show('kt18', { fleshWounds: 1 }, undefined, null as never), 'heart|1 flesh wound');
  assert.equal(show('kt18', down), 'skull|!Out of action');
});

test('rounds: what was set for a Kill Team 2018 battle, else the edition\'s own', () => {
  assert.deepEqual(EDITIONS.map((e) => ruleset(e).rounds(game(e))), [6, 4, 4]);
  assert.deepEqual([4, 5].map((n) => ruleset('kt18').rounds(game('kt18', { rounds: n }))), [4, 5]);
});

test('initiative: only Kill Team 2024 ties CP to it', () => {
  for (const edition of EDITIONS) {
    const rs = ruleset(edition);
    const m = steps(game(edition), rs.phases.length + 1); // turn 2, first phase
    assert.equal(m.turn, 2);
    const cp = m.sides.map((s) => s.cp);
    const after = rs.setInitiative(m, 1);
    assert.equal(after.initiative, 1);
    assert.deepEqual(after.sides.map((s) => s.cp), edition === 'kt24' ? [cp[0] + 2, cp[1] + 1] : cp, edition);
    if (edition !== 'kt24') assert.equal(after.log.at(-1)!.msg, setInitiative(m, 1).log.at(-1)!.msg);
  }
});

test('pending: what each edition waits for before Next Phase', () => {
  const kt24 = ruleset('kt24');
  const at = (n: number, change?: Partial<Settings>) => kt24.pending(steps(game('kt24', change), n));
  assert.deepEqual([at(0), at(1), at(2)], Array.from({ length: 3 }, () => ({ ready: 0, initiative: undefined }))); // Setup and turning point 1
  assert.deepEqual(at(3), { ready: 0, initiative: 'cp' });
  assert.deepEqual(at(3, { autoCp: false }), { ready: 0, initiative: 'unset' });
  assert.deepEqual(kt24.pending(kt24.setInitiative(steps(game('kt24'), 3), 0)), { ready: 0, initiative: undefined });
  assert.deepEqual(at(9), { ready: 0, initiative: undefined }, 'over');
  const firefight = steps(game('kt24'), 2);
  const one = { ...firefight, operatives: firefight.operatives.map((o, i) => ({ ...o, activated: i === 0 })) };
  assert.equal(kt24.pending(one).ready, 1);

  const kt18 = ruleset('kt18');
  const morale = (round: number, change?: Partial<Settings>) => kt18.pending(steps(game('kt18', change), round * kt18.phases.length));
  assert.deepEqual([3, 4, 5, 6].map((r) => morale(r).playOn), [undefined, 3, 4, undefined]);
  assert.equal(morale(4, { rounds: 5 }).playOn, undefined);
  for (let n = 0; n <= 36; n++) {
    const p = kt18.pending(steps(game('kt18'), n));
    assert.deepEqual([p.ready, p.initiative], [0, undefined]);
  }
  for (let n = 0; n <= 13; n++) assert.deepEqual(ruleset('kt21').pending(steps(game('kt21'), n)), { ready: 0 });
});

test('ploys: barred only by a sentence of its own that the game can judge, and only where the edition judges it', () => {
  const first = { text: 'You cannot use this ploy during the first turning point.' };
  const init = { text: 'You cannot use this ploy if you are the player with initiative.' };
  const other = { text: 'You cannot use this ploy more than once.' };
  const say = (edition: Edition, m: MatchState, p: { text: string }) => ruleset(edition).ployBarred(m, 0, p);
  const one = steps(game('kt24'), 1);
  assert.equal(say('kt24', one, first), 'Not in turning point 1');
  assert.equal(say('kt24', ruleset('kt24').setInitiative(one, 0), init), 'You have initiative');
  assert.equal(say('kt24', one, other), undefined);
  for (const e of ['kt18', 'kt21'] as const) for (const p of [first, init, other]) assert.equal(say(e, { ...steps(game(e), 1), initiative: 0 }, p), undefined);
});
