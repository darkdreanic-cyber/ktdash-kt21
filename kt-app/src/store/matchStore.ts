// Live match state with an undo/redo stack. Every change is persisted to IndexedDB.
import { create } from 'zustand';
import { db } from '../core/db.ts';
import { migrateMatch, MigrationError } from '../core/migrations.ts';
import { nowIso } from '../core/ids.ts';
import type { MatchState } from '../core/types.ts';
import { notSaved, reasonOf } from '../data/packs.ts';
import { useApp } from './appStore.ts';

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

/** The stand-ins for stored games that cannot be shown. No change is ever made to one, so none is ever stored. */
const unreadable = new WeakSet<MatchState>();
const GAME_FIELDS = ['schemaVersion', 'title', 'createdAt', 'updatedAt', 'turn', 'phase', 'initiative', 'sides', 'operatives', 'log', 'finished', 'meta'];

/**
 * In place of a stored game that the browser does not give out, or that the check refuses: damaged, or saved by a newer version of
 * the app. It has the id of the game and nothing to show: whatever else is read from it throws the reason. So the tracker cannot draw
 * it, and the page shows "This Page Can't Be Shown" with its ways out (ErrorBoundary.tsx), not "Loading…" for ever. The stored record
 * is not touched.
 * `edition` is not among the fields that throw: the menu (Nav in App.tsx) reads it on every other page, outside the page's error
 * boundary, and an error there would blank the whole app. It reads as undefined, so the menu does not link to this game.
 */
function cannotBeShown(id: string, reason: Error): MatchState {
  const standIn = { id } as MatchState;
  for (const key of GAME_FIELDS) Object.defineProperty(standIn, key, { get: () => { throw reason; } });
  unreadable.add(standIn);
  return standIn;
}

/** The game that was asked for last. */
let asked = '';

export const useMatch = create<MatchStore>((set, get) => ({
  match: null,
  missing: null,
  unsaved: false,
  past: [],
  future: [],
  async load(id) {
    const before = get().match;
    asked = id;
    let m: MatchState | undefined;
    try {
      m = await db.matches.get(id);
    } catch (e) {
      // As ever, with a message (main.tsx), when something else has the screen: another game since, this same game, or one that is
      // not stored and so the only copy; or when another game was asked for since, whose page waits for its own read
      if (get().match !== before || before?.id === id || get().unsaved || asked !== id) throw e;
      return set({ match: cannotBeShown(id, new Error(reasonOf(e))), missing: null, past: [], future: [] });
    }
    if (get().match !== before) return; // changed by a tap in the meantime
    lastTry();
    let match: MatchState | null = null;
    try {
      match = m ? migrateMatch(m) : null;
    } catch (e) {
      if (!(e instanceof MigrationError)) throw e;
      match = cannotBeShown(id, e);
    }
    set({ match, unsaved: false, missing: m ? null : id, past: [], future: [] });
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
    if (!match || unreadable.has(match)) return;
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

// On to another page: a stand-in goes, so that its game is read anew when it is opened again. By then the browser may give it out
useApp.subscribe((now, before) => {
  const { match } = useMatch.getState();
  if (now.route !== before.route && match && unreadable.has(match)) useMatch.setState({ match: null });
});

// Back from another app: Safari may have closed the storage in the meantime, and opens it again now
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) lastTry(); });

// The same game in two tabs: show what the other one stored, else the next tap here would undo it
tabs?.addEventListener('message', (e: MessageEvent<string>) => {
  const { match, load, unsaved } = useMatch.getState();
  if (match && !unsaved && (e.data === '*' || e.data === match.id)) void load(match.id);
});
