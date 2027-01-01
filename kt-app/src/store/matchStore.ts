// Live match state with an undo/redo stack. Every change is persisted to IndexedDB.
import { create } from 'zustand';
import { db } from '../core/db.ts';
import { migrateMatch, MigrationError } from '../core/migrations.ts';
import { nowIso } from '../core/ids.ts';
import type { MatchState } from '../core/types.ts';
import { reasonOf } from '../data/packs.ts';
import { useApp } from './appStore.ts';

const MAX_HISTORY = 200;

/** The browser did not give out a stored game. Only reading failed: nothing is lost, and the words for it say so (App.tsx, main.tsx). */
export class GameNotRead extends Error {}

interface MatchStore {
  match: MatchState | null;
  /** The game that was asked for but isn't stored (any more). */
  missing: string | null;
  /** The game on screen is not stored as it is: this is the only copy. */
  unsaved: boolean;
  /** A stored game that the browser did not give out while the open one is not stored. The open one stays; the page of the other shows why. */
  failed: { id: string; why: GameNotRead } | null;
  past: MatchState[];
  future: MatchState[];
  load: (id: string) => Promise<void>;
  start: (m: MatchState) => Promise<void>;
  close: () => void;
  /** Apply a pure state transition; recorded for undo. */
  apply: (fn: (m: MatchState) => MatchState) => void;
  undo: () => void;
  redo: () => void;
  /** Try Again: store the game as it is now, after a write that failed. Says so when it fails again. True once nothing is left to store. */
  retry: () => Promise<boolean>;
  /** The same before a reload, where nobody tapped Try Again. */
  keep: () => Promise<boolean>;
}

/** Tells the app's other tabs which stored game changed; "*" is any of them. */
const tabs = typeof document === 'undefined' ? undefined : new BroadcastChannel('kt-app.matches');

export function announceMatch(id = '*'): void {
  tabs?.postMessage(id);
}

/** The state that was written last, until the browser answers: it may still fail. Not a count: one write that is never answered would stay in it for good. */
let unanswered: MatchState | undefined;

/** What is open may be only here: its last write failed, or has no answer yet. A stand-in (below) never is, and must never be stored. */
function onlyHere(): boolean {
  const { match, unsaved } = useMatch.getState();
  return !!match && (unsaved || unanswered === match) && !unreadable.has(match);
}

/** Why a full device refuses, in the words the person reads. */
const NO_ROOM = reasonOf(new DOMException('', 'QuotaExceededError'));

/** What was said about which game not being saved. Two games can share one message: the same words are shown once. */
let told: { id: string; words: string }[] = [];

/** `next`: what to do now, only after a tap on Try Again that found no room. */
function tell(id: string, e: unknown, next = ''): void {
  const words = `The game could not be saved: ${reasonOf(e)}${next}`;
  const { toast, waiting, notify } = useApp.getState();
  // One that was closed with its X speaks of no game any more
  if (toast !== words && !waiting.some((w) => w.words === words)) told = told.filter((x) => x.words !== words);
  told.push({ id, words });
  notify(words, true);
}

/** What was said about this game is no longer true, and would stand in front of "The game is saved." A message that also speaks of another game stays. */
function takeBack(id: string): void {
  const rest = told.filter((x) => x.id !== id);
  const gone = told.filter((x) => x.id === id && !rest.some((y) => y.words === x.words)).map((x) => x.words);
  told = rest;
  useApp.setState((s) => ({ waiting: s.waiting.filter((w) => !gone.includes(w.words)) }));
  const { toast, notify } = useApp.getState();
  if (toast && gone.includes(toast)) notify(null);
}

/**
 * Each write is the whole game, so the next one that works makes up for all that failed. `asked`: somebody waits for an answer, after
 * a tap on Try Again ('again') or on Reload ('reload').
 */
async function persist(m: MatchState, asked?: 'again' | 'reload'): Promise<void> {
  unanswered = m;
  try {
    await db.matches.put(m);
  } catch (e) {
    const { match, unsaved } = useMatch.getState();
    if (match?.id === m.id && match !== m) return; // a later change is on its way, and decides
    if (match === m) useMatch.setState({ unsaved: true });
    else takeBack(m.id); // it is no longer open, and its button Try Again is gone: only the loss is told
    if (asked === 'again' && match === m && reasonOf(e) === NO_ROOM) tell(m.id, e, ' Free some space on this device, then tap Try Again.');
    else if (match !== m || !unsaved || asked) tell(m.id, e); // once for the open game: the Dashboard keeps showing it
    return;
  } finally {
    if (unanswered === m) unanswered = undefined;
  }
  const { match } = useMatch.getState();
  if (match === m) useMatch.setState({ unsaved: false });
  if (match === m || match?.id !== m.id) takeBack(m.id); // not for an older state of the open game: the newer one decides
  announceMatch(m.id);
}

/** Before another game takes its place: a last try to store what isn't. */
function lastTry(): void {
  const { match, unsaved } = useMatch.getState();
  if (match && unsaved) void persist(match);
}

/** Stores the open game if its last write failed. True once nothing is left to store. */
async function storeOpen(asked: 'again' | 'reload'): Promise<boolean> {
  const { match, unsaved } = useMatch.getState();
  if (match && unsaved) await persist(match, asked);
  return !useMatch.getState().unsaved;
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
  failed: null,
  past: [],
  future: [],
  async load(id) {
    const before = get().match;
    asked = id;
    let m: MatchState | undefined;
    try {
      m = await db.matches.get(id);
    } catch (e) {
      const why = new GameNotRead(reasonOf(e));
      // Only a message (main.tsx) when something else has the screen: another game since, or this same game; or when another game was
      // asked for since, whose page waits for its own read
      if (get().match !== before || before?.id === id || asked !== id) throw why;
      if (onlyHere()) return set({ failed: { id, why } }); // and stays
      return set({ match: cannotBeShown(id, why), missing: null, past: [], future: [] });
    }
    if (get().match !== before) return; // changed by a tap in the meantime
    // Its last try. Not when this same game is only read anew, because another tab has stored it: that one is newer
    if (before && (get().unsaved || before.id !== id) && onlyHere()) void persist(before);
    let match: MatchState | null = null;
    try {
      match = m ? migrateMatch(m) : null;
    } catch (e) {
      if (!(e instanceof MigrationError)) throw e;
      match = cannotBeShown(id, e);
    }
    for (const x of told) if (x.id === id) x.id = ''; // what this game lost before stays lost, also when it is saved from now on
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
  retry: () => storeOpen('again'),
  keep: () => storeOpen('reload'),
}));

// On to another page: a stand-in goes, so that its game is read anew when it is opened again. By then the browser may give it out
useApp.subscribe((now, before) => {
  if (now.route === before.route) return;
  const { match, failed } = useMatch.getState();
  if (match && unreadable.has(match)) useMatch.setState({ match: null });
  if (failed) useMatch.setState({ failed: null });
});

// Back from another app: Safari may have closed the storage in the meantime, and opens it again now
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) lastTry(); });

// The same game in two tabs: show what the other one stored, else the next tap here would undo it
tabs?.addEventListener('message', (e: MessageEvent<string>) => {
  const { match, load, unsaved } = useMatch.getState();
  if (match && !unsaved && (e.data === '*' || e.data === match.id)) void load(match.id);
});
