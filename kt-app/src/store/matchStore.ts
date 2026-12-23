// Live match state with an undo/redo stack. Every change is persisted to IndexedDB.
import { create } from 'zustand';
import { db } from '../core/db.ts';
import { migrateMatch } from '../core/migrations.ts';
import { nowIso } from '../core/ids.ts';
import type { MatchState } from '../core/types.ts';
import { notSaved } from '../data/packs.ts';

const MAX_HISTORY = 200;

interface MatchStore {
  match: MatchState | null;
  /** The game that was asked for but isn't stored (any more). */
  missing: string | null;
  /** The game on screen is not stored as it is: this is the only copy. */
  unsaved: boolean;
  past: MatchState[];
  future: MatchState[];
  load: (id: string) => Promise<void>;
  start: (m: MatchState) => Promise<void>;
  close: () => void;
  /** Apply a pure state transition; recorded for undo. */
  apply: (fn: (m: MatchState) => MatchState) => void;
  undo: () => void;
  redo: () => void;
  /** Store the game as it is now, after a write that failed. */
  retry: () => void;
}

/** Tells the app's other tabs which stored game changed; "*" is any of them. */
const tabs = typeof document === 'undefined' ? undefined : new BroadcastChannel('kt-app.matches');

export function announceMatch(id = '*'): void {
  tabs?.postMessage(id);
}

/** Each write is the whole game, so the next one that works makes up for all that failed. */
async function persist(m: MatchState): Promise<void> {
  try {
    await db.matches.put(m);
  } catch (e) {
    const { match, unsaved } = useMatch.getState();
    if (match?.id === m.id && match !== m) return; // a later change is on its way, and decides
    if (match === m) useMatch.setState({ unsaved: true });
    if (!unsaved) notSaved('The game', e); // once: the Dashboard keeps showing it
    return;
  }
  if (useMatch.getState().match === m) useMatch.setState({ unsaved: false });
  announceMatch(m.id);
}

/** Before another game takes its place: a last try to store what isn't. */
function lastTry(): void {
  const { match, unsaved } = useMatch.getState();
  if (match && unsaved) void persist(match);
}

export const useMatch = create<MatchStore>((set, get) => ({
  match: null,
  missing: null,
  unsaved: false,
  past: [],
  future: [],
  async load(id) {
    const before = get().match;
    const m = await db.matches.get(id);
    if (get().match !== before) return; // changed by a tap in the meantime
    lastTry();
    set({ match: m ? migrateMatch(m) : null, unsaved: false, missing: m ? null : id, past: [], future: [] });
  },
  async start(m) {
    lastTry();
    set({ match: m, unsaved: false, past: [], future: [] });
    await persist(m); // the game goes on without storage too, with the warning
  },
  close() {
    lastTry();
    set({ match: null, unsaved: false, past: [], future: [] });
  },
  apply(fn) {
    const { match, past } = get();
    if (!match) return;
    const changed = fn(match);
    if (changed === match) return; // nothing to undo
    const next = { ...changed, updatedAt: nowIso() };
    set({ match: next, past: [...past, match].slice(-MAX_HISTORY), future: [] });
    void persist(next);
  },
  undo() {
    const { match, past, future } = get();
    if (!match || !past.length) return;
    const prev = past[past.length - 1];
    set({ match: prev, past: past.slice(0, -1), future: [match, ...future] });
    void persist(prev);
  },
  redo() {
    const { match, past, future } = get();
    if (!match || !future.length) return;
    const next = future[0];
    set({ match: next, past: [...past, match].slice(-MAX_HISTORY), future: future.slice(1) });
    void persist(next);
  },
  retry: lastTry,
}));

// Back from another app: Safari may have closed the storage in the meantime, and opens it again now
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) lastTry(); });

// The same game in two tabs: show what the other one stored, else the next tap here would undo it
tabs?.addEventListener('message', (e: MessageEvent<string>) => {
  const { match, load, unsaved } = useMatch.getState();
  if (match && !unsaved && (e.data === '*' || e.data === match.id)) void load(match.id);
});
