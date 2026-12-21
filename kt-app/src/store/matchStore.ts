// Live match state with an undo/redo stack. Every change is persisted to IndexedDB.
import { create } from 'zustand';
import { db } from '../core/db.ts';
import { migrateMatch } from '../core/migrations.ts';
import { nowIso } from '../core/ids.ts';
import type { MatchState } from '../core/types.ts';

const MAX_HISTORY = 200;

interface MatchStore {
  match: MatchState | null;
  past: MatchState[];
  future: MatchState[];
  load: (id: string) => Promise<void>;
  start: (m: MatchState) => Promise<void>;
  close: () => void;
  /** Apply a pure state transition; recorded for undo. */
  apply: (fn: (m: MatchState) => MatchState) => void;
  undo: () => void;
  redo: () => void;
}

function persist(m: MatchState | null) {
  if (m) void db.matches.put(m);
}

export const useMatch = create<MatchStore>((set, get) => ({
  match: null,
  past: [],
  future: [],
  async load(id) {
    const m = await db.matches.get(id);
    set({ match: m ? migrateMatch(m) : null, past: [], future: [] });
  },
  async start(m) {
    await db.matches.put(m);
    set({ match: m, past: [], future: [] });
  },
  close() {
    set({ match: null, past: [], future: [] });
  },
  apply(fn) {
    const { match, past } = get();
    if (!match) return;
    const changed = fn(match);
    if (changed === match) return; // nothing to undo
    const next = { ...changed, updatedAt: nowIso() };
    set({ match: next, past: [...past, match].slice(-MAX_HISTORY), future: [] });
    persist(next);
  },
  undo() {
    const { match, past, future } = get();
    if (!match || !past.length) return;
    const prev = past[past.length - 1];
    set({ match: prev, past: past.slice(0, -1), future: [match, ...future] });
    persist(prev);
  },
  redo() {
    const { match, past, future } = get();
    if (!match || !future.length) return;
    const next = future[0];
    set({ match: next, past: [...past, match].slice(-MAX_HISTORY), future: future.slice(1) });
    persist(next);
  },
}));
