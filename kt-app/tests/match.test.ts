// What a tap in the game tracker does to a game: the named functions of core/match.ts and newGame, for all three editions.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';
import { load } from './fixtures/browser.ts';
import {
  endBattle, log, newMatch, ployUsed, renameSide, setBroken, setCp, setInitiative, setOrder, setPrimaryOp, setVp, spendPloy, toggleFlag, updateOperative, updateSide,
} from '../src/core/match.ts';
import { settingsFrom, type Settings } from '../src/core/settings.ts';
import type { AnyKillTeam, Edition, MatchOperative, MatchState, Order, Roster } from '../src/core/types.ts';
import { SAMPLE_KT18, SAMPLE_KT21, SAMPLE_KT24 } from '../src/data/samples.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { newGame, type Pair } from '../src/rulesets/start.ts';

// One moment for the whole file: a game and its log carry the time, and two games are compared whole
mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-09T19:30:00Z') });

type Side = 0 | 1;
const SIDES = [0, 1] as const;
const EDITIONS: Edition[] = ['kt18', 'kt21', 'kt24'];
const src = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

/**
 * Word for word what the click handlers of Dashboard.tsx did on `main` at 81b4762 (the fifth release), before they had names.
 * This is the "before". Never edit it to make a test pass.
 */
const before = {
  initiative: (m: MatchState, x: Side) => log({ ...m, initiative: x }, `${m.sides[x].name} has initiative`),
  end: (m: MatchState) => log({ ...m, finished: true }, 'Battle ended'),
  cp: (m: MatchState, side: Side, cp: number) => updateSide(m, side, (x) => ({ ...x, cp })),
  name: (m: MatchState, side: Side, name: string) => updateSide(m, side, (x) => ({ ...x, name })),
  vp: (m: MatchState, side: Side, key: string, v: number) => updateSide(m, side, (x) => ({ ...x, vp: { ...x.vp, [key]: v } })),
  primary: (m: MatchState, side: Side, v: string) => updateSide(m, side, (x) => ({ ...x, primaryOp: (v || undefined) as typeof x.primaryOp })),
  broken: (m: MatchState, side: Side, v: boolean) => updateSide(m, side, (x) => ({ ...x, broken: v })),
  spend: (m: MatchState, side: Side, id: string, name: string, cp: number) => log(
    updateSide(m, side, (x) => ({ ...x, cp: Math.max(0, x.cp - cp), ployUsage: { ...x.ployUsage, [id]: m.turn } })),
    `${m.sides[side].name} used ${name} (${cp} CP)`,
  ),
  used: (m: MatchState, side: Side, id: string) => m.turn > 0 && m.sides[side].ployUsage[id] === m.turn,
  activated: (m: MatchState, uid: string) => updateOperative(m, uid, (o) => ({ ...o, activated: !o.activated })),
  order: (m: MatchState, uid: string, x: Order) => updateOperative(m, uid, (o) => ({ ...o, order: x })),
  counteracted: (m: MatchState, uid: string) => updateOperative(m, uid, (o) => ({ ...o, ...{ counteracted: !o.counteracted } })),
  shaken: (m: MatchState, uid: string) => updateOperative(m, uid, (o) => ({ ...o, ...{ shaken: !o.shaken } })),
  readied: (m: MatchState, uid: string) => updateOperative(m, uid, (o) => ({ ...o, ...{ readied: !o.readied } })),
  game(edition: Edition, picked: Pair<Roster>, teams: Pair<AnyKillTeam>, names: [string, string], settings: Settings | undefined): MatchState {
    const rs = ruleset(edition);
    let m = newMatch(edition, picked.map((r) => r?.name ?? 'Opponent').join(' vs '), rs.phases);
    const ops: MatchOperative[] = [];
    picked.forEach((r, i) => {
      if (r && teams[i]) ops.push(...rs.matchOperatives(r, teams[i]!, i as Side));
    });
    m = { ...m, operatives: ops };
    for (const side of [0, 1] as const) {
      const r = picked[side];
      m = updateSide(m, side, (s) => ({ ...s, name: names[side].trim() || s.name, rosterId: r?.id, packId: r?.packId, teamId: r?.teamId, equipmentIds: r?.equipmentIds }));
    }
    m = rs.startMatch(m, teams, settings);
    return m;
  },
};

// Invented teams and rosters (src/data/samples.ts): a leader and two more a side
const TEAM: Record<Edition, AnyKillTeam> = { kt18: SAMPLE_KT18, kt21: SAMPLE_KT21, kt24: SAMPLE_KT24 };
const TYPES: Record<Edition, [string, string]> = { kt18: ['trooper', 'gunner'], kt21: ['boss', 'hand'], kt24: ['leader', 'scout'] };
/** A ploy as the Ploys tab hands it over; KT18's sample team has none. */
const PLOY = { id: 'S-dig', name: 'Dig In', cp: 1 };
function roster(edition: Edition, name: string): Roster {
  const [lead, other] = TYPES[edition];
  const op = (uid: string, typeId: string, specialism?: string) => ({ uid, typeId, weaponIds: [], equipmentIds: [], ...(specialism && { specialism }) });
  return {
    id: `roster_${name}`, edition, schemaVersion: 1, name, packId: `sample-${edition}`, teamId: TEAM[edition].id,
    operatives: [op('a', lead, edition === 'kt18' ? 'Leader' : undefined), op('b', other), op('c', other)],
    equipmentIds: edition === 'kt24' ? ['smoke'] : [], settings: edition === 'kt18' ? { pointsLimit: 100 } : {}, createdAt: '', updatedAt: '',
  };
}
const settingsOf = (edition: Edition) => settingsFrom(ruleset(edition).settings);
const game = (edition: Edition): MatchState =>
  newGame(edition, [roster(edition, 'Alpha'), roster(edition, 'Beta')], [TEAM[edition], TEAM[edition]], ['Ann', 'Ben'], settingsOf(edition));
const next = (m: MatchState, times = 1): MatchState => Array.from({ length: times }).reduce<MatchState>((s) => ruleset(m.edition).nextPhase(s), m);
/** A game at four moments: Setup, the first turn, the second turn with wounds and points on the board, and over. */
function moments(edition: Edition): MatchState[] {
  const rs = ruleset(edition);
  const setup = game(edition);
  const first = next(setup);
  let later = next(first, rs.phases.length);
  later = rs.applyDamage(later, '1-b', 99);
  later = rs.applyDamage(later, '0-a', 1);
  later = setVp(spendPloy(setCp(later, 0, 1), 0, PLOY), 1, rs.vpCategories[0].key, 3);
  // Written out, not made with the functions under test: everything that can be on is on for one operative and one side each
  later = {
    ...later,
    operatives: later.operatives.map((o) => (o.uid === '0-b' ? { ...o, activated: true, counteracted: true, shaken: true, readied: true } : o)),
    sides: [{ ...later.sides[0], primaryOp: 'tac' }, { ...later.sides[1], broken: true }],
  };
  return [setup, first, later, endBattle(later)];
}
/** Two games that differ only in the id a new game is given. */
const sameGame = (a: MatchState, b: MatchState) => assert.deepEqual({ ...a, id: '' }, { ...b, id: '' });

test('match: every named change gives what the Dashboard\'s own code gave before, in a KT18, a KT21 and a KT24 game', () => {
  let compared = 0;
  const same = (now: MatchState, was: MatchState) => { assert.deepEqual(now, was); compared++; };
  for (const edition of EDITIONS) {
    const keys = [...ruleset(edition).vpCategories.map((c) => c.key), 'start'];
    for (const m of moments(edition)) {
      assert.equal(m.edition, edition);
      for (const side of SIDES) {
        same(setInitiative(m, side), before.initiative(m, side));
        for (const cp of [0, 1, 7]) same(setCp(m, side, cp), before.cp(m, side, cp));
        same(renameSide(m, side, 'Cy'), before.name(m, side, 'Cy'));
        for (const key of keys) for (const v of [0, 4]) same(setVp(m, side, key, v), before.vp(m, side, key, v));
        for (const v of ['', 'crit', 'tac', 'kill'] as const) same(setPrimaryOp(m, side, v || undefined), before.primary(m, side, v));
        for (const v of [true, false]) same(setBroken(m, side, v), before.broken(m, side, v));
        for (const cp of [0, 1, 2, 3]) same(spendPloy(m, side, { ...PLOY, cp }), before.spend(m, side, PLOY.id, PLOY.name, cp));
        assert.equal(ployUsed(m, side, PLOY.id), before.used(m, side, PLOY.id));
        const spent = spendPloy(m, side, PLOY);
        assert.equal(ployUsed(spent, side, PLOY.id), before.used(spent, side, PLOY.id));
      }
      if (!m.finished) same(endBattle(m), before.end(m));
      for (const o of m.operatives) {
        same(toggleFlag(m, o.uid, 'activated'), before.activated(m, o.uid));
        same(toggleFlag(m, o.uid, 'counteracted'), before.counteracted(m, o.uid));
        same(toggleFlag(m, o.uid, 'shaken'), before.shaken(m, o.uid));
        same(toggleFlag(m, o.uid, 'readied'), before.readied(m, o.uid));
        for (const x of ['engage', 'conceal'] as const) if (o.order !== x) same(setOrder(m, o.uid, x), before.order(m, o.uid, x));
      }
    }
  }
  assert.ok(compared > 900, `${compared} compared`); // 945 with the sample teams of the day this was written
});

test('match: a new game is what the Dashboard built before, with two rosters, with one and with none', () => {
  for (const edition of EDITIONS) {
    const [a, b, team] = [roster(edition, 'Alpha'), roster(edition, 'Beta'), TEAM[edition]];
    const picks: [Pair<Roster>, Pair<AnyKillTeam>][] = [[[a, b], [team, team]], [[a, undefined], [team, undefined]], [[undefined, b], [undefined, team]], [[undefined, undefined], [undefined, undefined]], [[a, a], [team, team]]];
    for (const [rosters, teams] of picks) {
      for (const settings of [settingsOf(edition), { ...settingsOf(edition), startCp: 3, startVp: 2, autoCp: false }]) {
        const made = newGame(edition, rosters, teams, [' Ann ', ''], settings);
        sameGame(made, before.game(edition, rosters, teams, [' Ann ', ''], settings));
        assert.match(made.id, /^match_/);
      }
    }
    const both = game(edition);
    assert.equal(both.title, 'Alpha vs Beta');
    assert.deepEqual(both.sides.map((s) => s.name), ['Ann', 'Ben']);
    assert.deepEqual(both.sides.map((s) => [s.rosterId, s.packId, s.teamId, s.teamName]), [['roster_Alpha', `sample-${edition}`, team.id, team.name], ['roster_Beta', `sample-${edition}`, team.id, team.name]]);
    assert.deepEqual(both.operatives.map((o) => o.uid), ['0-a', '0-b', '0-c', '1-a', '1-b', '1-c']);
    assert.deepEqual([both.turn, both.phase, both.initiative, both.finished], [0, ruleset(edition).phases[0], null, false]);
    assert.deepEqual(both.sides.map((s) => s.startingOperatives), [3, 3]);
    const one = newGame(edition, [a, undefined], [team, undefined], ['', '  '], settingsOf(edition));
    assert.equal(one.title, 'Alpha vs Opponent');
    assert.deepEqual(one.sides.map((s) => s.name), ['Player 1', 'Player 2']);
    assert.deepEqual(one.operatives.map((o) => o.uid), ['0-a', '0-b', '0-c']);
    assert.deepEqual([one.sides[1].rosterId, one.sides[1].teamId, one.sides[1].startingOperatives], [undefined, undefined, 0]);
    const none = newGame(edition, [undefined, undefined], [undefined, undefined], ['Ann', 'Ben'], settingsOf(edition));
    assert.equal(none.title, 'Opponent vs Opponent');
    assert.equal(none.operatives.length, 0);
    // The same roster on both sides: its operatives are told apart by their side
    const mirror = newGame(edition, [a, a], [team, team], ['Ann', 'Ben'], settingsOf(edition));
    assert.equal(new Set(mirror.operatives.map((o) => o.uid)).size, 6);
    // A roster whose kill team is not there brings no operatives (the Dashboard stops before this with a message)
    assert.equal(newGame(edition, [a, b], [team, undefined], ['Ann', 'Ben'], settingsOf(edition)).operatives.length, 3);
  }
  assert.deepEqual(game('kt24').sides[0].equipmentIds, ['smoke']);
  // What a game starts with is the edition's own rule (startMatch); newGame hands it the settings
  const head = newGame('kt24', [undefined, undefined], [undefined, undefined], ['Ann', 'Ben'], { ...settingsOf('kt24'), startCp: 3, startVp: 2 });
  assert.deepEqual(head.sides.map((s) => [s.cp, s.vp.start]), [[3, 2], [3, 2]]);
});

test('match: initiative is set and logged; the same player again is logged again', () => {
  for (const edition of ['kt18', 'kt21'] as const) {
    const m = next(game(edition));
    const set = setInitiative(m, 1);
    assert.equal(set.initiative, 1);
    assert.equal(set.log.at(-1)!.msg, 'Ben has initiative');
    assert.deepEqual({ ...set, initiative: null, log: m.log }, m);
    const again = setInitiative(set, 1);
    assert.equal(again.log.length, set.log.length + 1); // as before: a second tap is a second line and a second step to undo
    assert.equal(setInitiative(again, 0).log.at(-1)!.msg, 'Ann has initiative');
  }
});

test('match: ending the battle marks it over and logs it once', () => {
  for (const edition of EDITIONS) {
    const m = next(game(edition), 2);
    const over = endBattle(m);
    assert.equal(over.finished, true);
    assert.equal(over.log.at(-1)!.msg, 'Battle ended');
    assert.deepEqual({ ...over, finished: false, log: m.log }, m);
    assert.equal(over.log.length, m.log.length + 1);
    assert.equal(ruleset(edition).nextPhase(over), over);
  }
  // KT24 counts the primary op from this moment on
  let m = setPrimaryOp(setVp(next(game('kt24')), 0, 'crit', 4), 0, 'crit');
  assert.equal(ruleset('kt24').totalVp(m, 0), 4);
  m = endBattle(m);
  assert.equal(ruleset('kt24').totalVp(m, 0), 6);
});

test('match: CP and a player\'s name change one side only, with no line in the log', () => {
  for (const edition of EDITIONS) {
    const m = next(game(edition));
    const cp = setCp(m, 1, 5);
    assert.deepEqual(cp.sides.map((s) => s.cp), [m.sides[0].cp, 5]);
    assert.equal(cp.sides[0], m.sides[0]);
    assert.deepEqual({ ...cp, sides: m.sides }, m);
    const named = renameSide(m, 0, 'Cy');
    assert.deepEqual(named.sides.map((s) => s.name), ['Cy', 'Ben']);
    assert.deepEqual({ ...named, sides: [{ ...named.sides[0], name: 'Ann' }, named.sides[1]] }, m);
    assert.equal(setInitiative(named, 0).log.at(-1)!.msg, 'Cy has initiative');
  }
});

test('match: VP are kept by category, and each edition counts them by its own rules', () => {
  const m18 = setVp(setVp(next(game('kt18')), 0, 'mission', 3), 0, 'bonus', 2);
  assert.deepEqual(m18.sides[0].vp, { mission: 3, bonus: 2 });
  assert.deepEqual([ruleset('kt18').totalVp(m18, 0), ruleset('kt18').totalVp(m18, 1)], [5, 0]);
  const start21 = next(game('kt21'));
  const m21 = setVp(start21, 1, ruleset('kt21').vpCategories[0].key, 4);
  assert.deepEqual(SIDES.map((side) => ruleset('kt21').totalVp(m21, side) - ruleset('kt21').totalVp(start21, side)), [0, 4]);
  const head = newGame('kt24', [undefined, undefined], [undefined, undefined], ['Ann', 'Ben'], { ...settingsOf('kt24'), startVp: 2 });
  const m24 = setVp(setVp(head, 0, 'crit', 5), 0, 'tac', 1);
  assert.deepEqual(m24.sides[0].vp, { start: 2, crit: 5, tac: 1 }); // the head start is kept
  assert.equal(ruleset('kt24').totalVp(m24, 0), 8);
  assert.equal(setVp(m24, 0, 'crit', 0).sides[0].vp.crit, 0);
  assert.deepEqual(m24.sides[1].vp, { start: 2 });
  assert.equal(m24.log.length, head.log.length);
});

test('match: the primary op can be named and made secret again; broken can be ticked and unticked', () => {
  const m = next(game('kt24'));
  assert.equal(setPrimaryOp(m, 0, 'tac').sides[0].primaryOp, 'tac');
  assert.equal(setPrimaryOp(setPrimaryOp(m, 0, 'tac'), 0, undefined).sides[0].primaryOp, undefined);
  assert.equal(setPrimaryOp(m, 0, 'tac').sides[1].primaryOp, undefined);
  const k = next(game('kt18'));
  assert.equal(setBroken(k, 1, true).sides[1].broken, true);
  assert.equal(setBroken(setBroken(k, 1, true), 1, false).sides[1].broken, false);
  assert.equal(setBroken(k, 1, true).sides[0].broken, undefined);
});

test('match: a ploy costs its CP, never below 0, and counts as used for that turn only', () => {
  for (const edition of EDITIONS) {
    const rs = ruleset(edition);
    const m = setCp(setCp(next(game(edition)), 0, 3), 1, 3);
    const used = spendPloy(m, 0, PLOY);
    assert.deepEqual(used.sides.map((s) => s.cp), [2, 3]);
    assert.deepEqual(used.sides[0].ployUsage, { 'S-dig': 1 });
    assert.equal(used.log.at(-1)!.msg, 'Ann used Dig In (1 CP)');
    assert.deepEqual([ployUsed(m, 0, PLOY.id), ployUsed(used, 0, PLOY.id), ployUsed(used, 1, PLOY.id), ployUsed(used, 0, 'other')], [false, true, false, false]);
    const nextTurn = next(used, rs.phases.length);
    assert.equal(nextTurn.turn, 2);
    assert.equal(ployUsed(nextTurn, 0, PLOY.id), false);
    assert.deepEqual(spendPloy(nextTurn, 0, PLOY).sides[0].ployUsage, { 'S-dig': 2 });
    // More than the side has: 0, not below
    assert.equal(spendPloy(setCp(m, 0, 1), 0, { ...PLOY, cp: 2 }).sides[0].cp, 0);
    assert.equal(spendPloy(setCp(m, 0, 0), 0, PLOY).sides[0].cp, 0);
    // A ploy that costs nothing is used and logged all the same
    const free = spendPloy(m, 1, { id: 'T-free', name: 'Free', cp: 0 });
    assert.deepEqual([free.sides[1].cp, ployUsed(free, 1, 'T-free'), free.log.at(-1)!.msg], [3, true, 'Ben used Free (0 CP)']);
  }
});

test('match: known fault, pinned, not mended here: during Setup a ploy is never "used", so it can be used again and again', () => {
  for (const edition of ['kt21', 'kt24'] as const) {
    const setup = setCp(game(edition), 0, 2);
    assert.equal(setup.turn, 0);
    const once = spendPloy(setup, 0, PLOY);
    assert.equal(ployUsed(once, 0, PLOY.id), false);
    const twice = spendPloy(once, 0, PLOY);
    assert.equal(twice.sides[0].cp, 0);
    assert.deepEqual(twice.log.map((l) => l.msg), ['Ann used Dig In (1 CP)', 'Ann used Dig In (1 CP)']);
    assert.equal(ployUsed(next(twice), 0, PLOY.id), false);
  }
});

test('match: an order is given to one operative', () => {
  for (const edition of ['kt21', 'kt24'] as const) {
    const m = next(game(edition));
    const [was, other]: Order[] = m.operatives[4].order === 'engage' ? ['engage', 'conceal'] : ['conceal', 'engage'];
    const set = setOrder(m, '1-b', other);
    assert.deepEqual(set.operatives.map((o) => o.order), m.operatives.map((o, i) => (i === 4 ? other : o.order)));
    assert.deepEqual({ ...set, operatives: m.operatives }, m);
    assert.equal(setOrder(set, '1-b', was).operatives[4].order, was);
    assert.equal(set.log.length, m.log.length);
  }
});

test('match: activated, counteracted, shaken and readied each turn on and off for one operative', () => {
  for (const edition of EDITIONS) {
    const m = next(game(edition));
    for (const flag of ['activated', 'counteracted', 'shaken', 'readied'] as const) {
      const on = toggleFlag(m, '0-b', flag);
      assert.equal(on.operatives[1][flag], true);
      assert.deepEqual(on.operatives.map((o) => !!o[flag]), [false, true, false, false, false, false]);
      const { [flag]: _on, ...rest } = on.operatives[1];
      const { [flag]: _was, ...was } = m.operatives[1];
      assert.deepEqual(rest, was);
      assert.equal(toggleFlag(on, '0-b', flag).operatives[1][flag], false);
      assert.equal(on.log.length, m.log.length);
    }
  }
});

test('match: a change that changes nothing gives the very same game back', () => {
  for (const edition of EDITIONS) {
    const m = next(game(edition));
    const over = endBattle(m);
    assert.equal(endBattle(over), over);
    assert.equal(renameSide(m, 0, 'Ann'), m);
    assert.equal(renameSide(m, 1, 'Ben'), m);
    assert.equal(setOrder(m, 'nobody', 'engage'), m);
    assert.equal(toggleFlag(m, 'nobody', 'activated'), m);
    if (edition !== 'kt18') assert.equal(setOrder(m, '0-a', m.operatives[0].order!), m);
  }
});

interface Store {
  match: MatchState | null; past: MatchState[]; future: MatchState[];
  start: (m: MatchState) => Promise<void>; apply: (fn: (m: MatchState) => MatchState) => void; undo: () => void; redo: () => void;
}
const { db } = await load<{ db: { matches: { put: (m: MatchState) => Promise<void> } } }>('core/db.ts');
const { useMatch } = await load<{ useMatch: { getState: () => Store } }>('store/matchStore.ts');
db.matches.put = async () => undefined; // node has no IndexedDB; what is stored is saving.test.ts's subject

test('match store: undo and redo return to the same game, and a change that changes nothing is no step', async () => {
  const store = () => useMatch.getState();
  for (const edition of EDITIONS) {
    const rs = ruleset(edition);
    const started = game(edition);
    await store().start(started);
    const taps: ((m: MatchState) => MatchState)[] = [
      (m) => rs.nextPhase(m),
      (m) => setInitiative(m, 1),
      (m) => setCp(m, 0, 4),
      (m) => spendPloy(m, 0, PLOY),
      (m) => setVp(m, 1, rs.vpCategories[0].key, 2),
      (m) => renameSide(m, 1, 'Cy'),
      (m) => setPrimaryOp(m, 0, 'kill'),
      (m) => setBroken(m, 1, true),
      (m) => toggleFlag(m, '0-a', 'activated'),
      (m) => toggleFlag(m, '0-a', 'counteracted'),
      (m) => toggleFlag(m, '1-b', 'shaken'),
      (m) => toggleFlag(m, '1-b', 'readied'),
      (m) => setOrder(m, '1-c', m.operatives[5].order === 'engage' ? 'conceal' : 'engage'),
      (m) => rs.applyDamage(m, '1-a', 1),
      endBattle,
    ];
    const seen: MatchState[] = [started];
    for (const tap of taps) {
      store().apply(tap);
      seen.push(store().match!);
    }
    assert.equal(store().past.length, taps.length);
    assert.equal(new Set(seen).size, taps.length + 1);
    const played = store().match!;
    // Nothing of these is a step
    for (const nothing of [endBattle, (m: MatchState) => renameSide(m, 1, 'Cy'), (m: MatchState) => setOrder(m, '1-c', m.operatives[5].order!), (m: MatchState) => toggleFlag(m, 'nobody', 'shaken')]) store().apply(nothing);
    assert.equal(store().match, played);
    assert.equal(store().past.length, taps.length);
    for (let i = taps.length - 1; i >= 0; i--) {
      store().undo();
      assert.equal(store().match, seen[i]);
    }
    assert.equal(store().match, started);
    assert.equal(store().past.length, 0);
    for (let i = 1; i <= taps.length; i++) {
      store().redo();
      assert.equal(store().match, seen[i]);
    }
    assert.equal(store().match, played);
    assert.equal(store().future.length, 0);
    assert.deepEqual([played.finished, played.sides[1].name, played.sides[0].cp, played.log.at(-1)!.msg], [true, 'Cy', 3, 'Battle ended']);
  }
});

test('match: the Dashboard changes a game only through named functions', () => {
  const page = src('ui/screens/Dashboard.tsx');
  assert.deepEqual(page.match(/(?<![.\w])(updateSide|updateOperative|newMatch|log)\(/g), null);
  const taps = [...page.matchAll(/(?<![.\w])apply\(([^\n]*)/g)].map(([, rest]) => {
    const call = rest.replace(/^\(m\) => /, '').replace(/^\(m\.edition === 'kt24' \? /, '');
    return call.slice(0, call.search(/[()]/));
  });
  assert.deepEqual(taps.sort(), [
    'endBattle', 'endBattle', 'kt18ResolveInjury', 'kt18ResolveInjury', 'kt24SetInitiative', 'kt24SetKillGrade', 'renameSide', 'rs.applyDamage', 'rs.nextPhase',
    'setBroken', 'setCp', 'setOrder', 'setPrimaryOp', 'setVp', 'spendPloy', 'toggleFlag', 'toggleFlag',
  ]);
  // KT24 hands out CP with initiative: its own function, chosen in the screen
  const lines = page.split('\n').filter((l) => l.includes('kt24SetInitiative(') || l.includes('setInitiative('));
  assert.deepEqual(lines.map((l) => l.trim()), ["const pickInitiative = (x: Side) => apply((m) => (m.edition === 'kt24' ? kt24SetInitiative(m, x) : setInitiative(m, x)));"]);
  // A new game is built by newGame, and "used" is asked of ployUsed
  assert.equal(page.split('newGame(').length, 2);
  assert.equal(page.split('ployUsed(').length, 2);
  assert.doesNotMatch(page, /startMatch\(|matchOperatives\(|ployUsage/);
});

test('match: core/match.ts holds no edition\'s rules, and newGame is with the rulesets', () => {
  const froms = (text: string) => [...text.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(froms(src('core/match.ts')), ['./ids.ts', './types.ts', './types.ts']);
  assert.doesNotMatch(src('core/match.ts'), /'kt18'|'kt21'|'kt24'|\.edition\b/);
  // newGame is pure too: nothing of the screens, the stores or storage
  for (const from of froms(src('rulesets/start.ts'))) assert.match(from, /^(\.\.\/core\/|\.\/)/);
});
