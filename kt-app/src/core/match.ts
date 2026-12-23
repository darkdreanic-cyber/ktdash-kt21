// Edition-agnostic match helpers. Edition reducers in rulesets/* build on these.
import type { Edition, MatchOperative, MatchSide, MatchState } from './types.ts';
import { MATCH_SCHEMA_VERSION } from './types.ts';
import { nowIso, uid } from './ids.ts';

export function emptySide(name: string): MatchSide {
  return { name, cp: 0, vp: {}, ployUsage: {}, startingOperatives: 0 };
}

export function newMatch(edition: Edition, title: string, phases: string[]): MatchState {
  const t = nowIso();
  return {
    id: uid('match'),
    edition,
    schemaVersion: MATCH_SCHEMA_VERSION,
    title,
    createdAt: t,
    updatedAt: t,
    turn: 0,
    phase: phases[0] ?? 'Setup',
    initiative: null,
    sides: [emptySide('Player 1'), emptySide('Player 2')],
    operatives: [],
    log: [],
    finished: false,
  };
}

export function log(state: MatchState, msg: string): MatchState {
  return { ...state, updatedAt: nowIso(), log: [...state.log, { at: nowIso(), turn: state.turn, msg }].slice(-500) };
}

export function updateOperative(state: MatchState, opUid: string, fn: (op: MatchOperative) => MatchOperative): MatchState {
  return { ...state, updatedAt: nowIso(), operatives: state.operatives.map((o) => (o.uid === opUid ? fn(o) : o)) };
}

export function updateSide(state: MatchState, side: 0 | 1, fn: (s: MatchSide) => MatchSide): MatchState {
  const sides = [...state.sides] as [MatchSide, MatchSide];
  sides[side] = fn(sides[side]);
  return { ...state, updatedAt: nowIso(), sides };
}

/** Injured (KT21/KT24): fewer than half of the starting wounds left. */
export function belowHalfWounds(wounds: number, maxWounds: number): boolean {
  return wounds > 0 && wounds < maxWounds / 2;
}

/** Damage (negative heals) in editions where an operative at 0 wounds is incapacitated straight away. */
export function applyWounds(state: MatchState, opUid: string, amount: number): MatchState {
  const before = state.operatives.find((o) => o.uid === opUid);
  if (!before) return state;
  const wounds = Math.max(0, Math.min(before.maxWounds, before.wounds - amount));
  if (wounds === before.wounds) return state;
  const s = updateOperative(state, opUid, (o) => ({ ...o, wounds, incapacitated: wounds === 0 }));
  return wounds === 0 ? log(s, `${before.name} incapacitated`) : s;
}

export function sideOperatives(state: MatchState, side: 0 | 1): MatchOperative[] {
  return state.operatives.filter((o) => o.side === side);
}

export function incapacitatedCount(state: MatchState, side: 0 | 1): number {
  return sideOperatives(state, side).filter((o) => o.incapacitated).length;
}

export function readyAll(state: MatchState): MatchState {
  return {
    ...state,
    operatives: state.operatives.map((o) => ({ ...o, activated: false, counteracted: false, readied: false })),
  };
}

/** Phase advance shared by all editions; `onNewTurn` applies CP gains etc. */
export function advancePhase(
  state: MatchState,
  phases: string[],
  maxTurns: number,
  onNewTurn: (s: MatchState) => MatchState,
): MatchState {
  if (state.finished) return state;
  if (state.turn === 0) return onNewTurn(log({ ...readyAll(state), turn: 1, phase: phases[0] }, 'Battle started'));
  const i = phases.indexOf(state.phase);
  if (i >= 0 && i < phases.length - 1) return log({ ...state, phase: phases[i + 1] }, `${phases[i + 1]} phase`);
  if (state.turn >= maxTurns) return log({ ...state, finished: true }, 'Battle ended');
  const next = { ...readyAll(state), turn: state.turn + 1, phase: phases[0] };
  return onNewTurn(log(next, `Turn ${next.turn} started`));
}

/** Victory points a side began with (Settings). */
export const startingVp = (vp: Record<string, number>): number => vp.start ?? 0;

export function sumVp(vp: Record<string, number>, keys: string[]): number {
  return keys.reduce((a, k) => a + (vp[k] ?? 0), 0);
}
