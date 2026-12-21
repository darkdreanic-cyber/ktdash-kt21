// Live match state with an undo/redo stack. Every change is persisted to IndexedDB.
import { create } from 'zustand';
import { db } from '../core/db.ts';
import { migrateMatch } from '../core/migrations.ts';
import { nowIso } from '../core/ids.ts';
import type { MatchState } from '../core/types.ts';

const MAX_HISTORY = 200;

interface MatchStore {
  match: MatchState | null;
  /** The game that was asked for but isn't stored (any more). */
  missing: string | null;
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

/** Tells the app's other tabs which stored game changed; "*" is any of them. */
const tabs = typeof document === 'undefined' ? undefined : new BroadcastChannel('kt-app.matches');

export function announceMatch(id = '*'): void {
  tabs?.postMessage(id);
}

function persist(m: MatchState) {
  void db.matches.put(m).then(() => announceMatch(m.id));
}

export const useMatch = create<MatchStore>((set, get) => ({
  match: null,
  missing: null,
  past: [],
  future: [],
  async load(id) {
    const before = get().match;
    const m = await db.matches.get(id);
    if (get().match !== before) return; // changed by a tap in the meantime
    set({ match: m ? migrateMatch(m) : null, missing: m ? null : id, past: [], future: [] });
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

// The same game in two tabs: show what the other one stored, else the next tap here would undo it
tabs?.addEventListener('message', (e: MessageEvent<string>) => {
  const { match, load } = useMatch.getState();
  if (match && (e.data === '*' || e.data === match.id)) void load(match.id);
});
