// KT24 scoring and command point helpers (Approved Ops style missions).
import type { MatchState, Ploy } from '../../core/types.ts';
import { log, sideOperatives, updateSide } from '../../core/match.ts';

/** Incapacitated enemies needed for kill grades 1-5, by starting number of enemy operatives. */
export const KILL_GRADE_TABLE: Record<number, [number, number, number, number, number]> = {
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 4, 5, 6],
  7: [1, 3, 4, 6, 7],
  8: [2, 3, 5, 6, 8],
  9: [2, 4, 5, 7, 9],
  10: [2, 4, 6, 8, 10],
  11: [2, 4, 7, 9, 11],
  12: [2, 5, 7, 10, 12],
  13: [3, 5, 8, 10, 13],
  14: [3, 6, 8, 11, 14],
};

export function killGrade(startingEnemies: number, incapacitated: number): number {
  const n = Math.min(14, Math.max(5, startingEnemies));
  const row = KILL_GRADE_TABLE[n];
  let g = 0;
  for (const need of row) if (incapacitated >= need) g++;
  return g;
}

/** Kill op VP: 1 per grade reached, +1 at the end of the battle if your grade beats the opponent's. */
export function killOpVp(myGrade: number, theirGrade: number, battleOver: boolean): number {
  return Math.min(5, myGrade) + (battleOver && myGrade > theirGrade ? 1 : 0);
}

export function primaryBonus(opVp: number): number {
  return Math.ceil(Math.max(0, opVp) / 2);
}

export const KT24_START_CP = 2;

/**
 * CP gained in a Strategy phase: 1 each in turning point 1; afterwards the player with initiative gains 1 and the other 2.
 */
export function kt24CpGain(turn: number, side: 0 | 1, initiative: 0 | 1 | null): number {
  if (turn <= 1) return 1;
  if (initiative === null) return 0;
  return side === initiative ? 1 : 2;
}

/** This turning point's CP has not been handed out yet: it waits for initiative to be set. */
export function kt24CpWaiting(state: MatchState): boolean {
  return state.turn >= 2 && !state.finished && state.meta?.autoCp !== false && Number(state.meta?.cpTurn ?? 0) < state.turn;
}

/**
 * Set initiative and grant this turning point's CP once. Changing it afterwards splits that CP again.
 * `meta.cpInit` is who had initiative when it was granted; games saved before it was kept only move the flag.
 * `meta.cpShort` is the CP that player had already spent and so could not give back: the next correction settles it first.
 */
export function kt24SetInitiative(state: MatchState, side: 0 | 1): MatchState {
  let s: MatchState = { ...state, initiative: side };
  if (kt24CpWaiting(state)) {
    for (const x of [0, 1] as const) s = updateSide(s, x, (sd) => ({ ...sd, cp: sd.cp + kt24CpGain(state.turn, x, side) }));
    s = { ...s, meta: { ...s.meta, cpTurn: state.turn, cpInit: side, cpShort: 0 } };
    return log(s, `${s.sides[side].name} has initiative; CP gained (+1 / +2)`);
  }
  const before = state.meta?.cpInit;
  if (state.turn >= 2 && state.meta?.autoCp !== false && state.meta?.cpTurn === state.turn && (before === 0 || before === 1) && before !== side) {
    // Taken back and granted again in one step, so CP spent in between can't push a side below 0
    let cpShort = 0;
    for (const x of [0, 1] as const) {
      const change = kt24CpGain(state.turn, x, side) - kt24CpGain(state.turn, x, before);
      const cp = state.sides[x].cp + change - (x === before ? Number(state.meta?.cpShort ?? 0) : 0);
      if (cp < 0) cpShort = -cp;
      s = updateSide(s, x, (sd) => ({ ...sd, cp: Math.max(0, cp) }));
    }
    s = { ...s, meta: { ...s.meta, cpInit: side, cpShort } };
    const spent = state.sides[side].cp < 1 ? '; the CP to give back was already spent' : '';
    return log(s, `Initiative corrected: CP re-split. ${s.sides[side].name} has initiative (+1 / +2)${spent}`);
  }
  return s;
}

/** Kill grade from the enemies incapacitated, without those their datacard leaves out; set by hand when the enemy isn't tracked. */
export function kt24CountedGrade(state: MatchState, side: 0 | 1): number {
  const enemy = (1 - side) as 0 | 1;
  const start = state.sides[enemy].startingOperatives;
  if (!start) return state.sides[side].vp.killManual ?? 0;
  return killGrade(start, sideOperatives(state, enemy).filter((o) => o.incapacitated && !o.killOpIgnored).length);
}

const clampGrade = (g: number) => Math.min(5, Math.max(0, g));

/** Kill grades with the players' own correction (`vp.killAdjust`). */
export function kt24KillGrades(state: MatchState): [number, number] {
  const g = (side: 0 | 1) => clampGrade(kt24CountedGrade(state, side) + (state.sides[side].vp.killAdjust ?? 0));
  return [g(0), g(1)];
}

/** Correct a kill grade by hand: kept as the difference from the count, so later kills still add to it. */
export function kt24SetKillGrade(state: MatchState, side: 0 | 1, grade: number): MatchState {
  const tracked = state.sides[(1 - side) as 0 | 1].startingOperatives > 0;
  const g = clampGrade(grade);
  const change: Record<string, number> = tracked ? { killAdjust: g - kt24CountedGrade(state, side) } : { killManual: g };
  return updateSide(state, side, (x) => ({ ...x, vp: { ...x.vp, ...change } }));
}

/**
 * Why a side may not use a ploy now, by the sentence in the ploy's own text; undefined when it may.
 * Only the two limits the game can judge: the others ("You cannot use this ploy ..." about an operative, an item,
 * an earlier use) bar nothing, and tests/kt24.test.ts lists them. Setup counts as turning point 1, which comes next.
 */
export function kt24PloyBarred(state: MatchState, side: 0 | 1, ploy: Pick<Ploy, 'text'>): string | undefined {
  if (state.turn <= 1 && /you cannot use this ploy during the first turning point/i.test(ploy.text)) return 'Not in turning point 1';
  if (state.turn >= 1 && state.initiative === side && /you cannot use this ploy if you are the player with initiative/i.test(ploy.text)) return 'You have initiative';
  return undefined;
}

/**
 * Operatives not activated yet when the Firefight phase is about to end, else 0.
 * A side that has ticked none of its operatives is not keeping count, so it is left out.
 */
export function kt24LeftReady(state: MatchState): number {
  if (state.finished || state.turn < 1 || state.phase !== 'Firefight') return 0;
  return ([0, 1] as const).reduce<number>((sum, side) => {
    const ops = sideOperatives(state, side);
    return ops.some((o) => o.activated) ? sum + ops.filter((o) => !o.activated && !o.incapacitated).length : sum;
  }, 0);
}
