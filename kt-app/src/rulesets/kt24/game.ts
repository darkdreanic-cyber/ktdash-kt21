// KT24 scoring and command point helpers (Approved Ops style missions).
import type { MatchState } from '../../core/types.ts';
import { incapacitatedCount, log, updateSide } from '../../core/match.ts';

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

/** Set initiative and grant this turning point's CP once. */
export function kt24SetInitiative(state: MatchState, side: 0 | 1): MatchState {
  let s: MatchState = { ...state, initiative: side };
  const granted = Number(state.meta?.cpTurn ?? 0);
  if (state.turn >= 2 && granted < state.turn && state.meta?.autoCp !== false) {
    for (const x of [0, 1] as const) s = updateSide(s, x, (sd) => ({ ...sd, cp: sd.cp + kt24CpGain(state.turn, x, side) }));
    s = { ...s, meta: { ...s.meta, cpTurn: state.turn } };
    s = log(s, `${s.sides[side].name} has initiative; CP gained (+1 / +2)`);
  }
  return s;
}

export function kt24KillGrades(state: MatchState): [number, number] {
  const g = (side: 0 | 1) => {
    const enemy = (1 - side) as 0 | 1;
    const start = state.sides[enemy].startingOperatives;
    if (!start) return state.sides[side].vp.killManual ?? 0;
    return killGrade(start, incapacitatedCount(state, enemy));
  };
  return [g(0), g(1)];
}
