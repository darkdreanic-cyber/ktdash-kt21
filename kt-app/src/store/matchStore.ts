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
  /** The game on screen is not stored as it is, or the browser has not said so for long: this is the only copy. */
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
  /** The same before a reload, where nobody tapped Try Again. Also for a change that has no answer yet. */
  keep: () => Promise<boolean>;
}

/** Tells the app's other tabs which stored game changed; "*" is any of them. */
const tabs = typeof document === 'undefined' ? undefined : new BroadcastChannel('kt-app.matches');

export function announceMatch(id = '*'): void {
  tabs?.postMessage(id);
}

/** The state of the open game that the browser has: read from it, or stored by it. Not a count of writes: one that is never answered would stay in it for good. */
let confirmed: MatchState | null = null;

/** The browser refused to store the open game: only then is it newer than what any other tab stores. `unsaved` may also mean that no answer came. */
let refused = false;

/** The state that was written last. Another one begins a new round: an answer to an earlier round says nothing about the state that is stored now. */
let written: MatchState | null = null;
let round = 0;

/** The last write, and how long its answer takes at most when nothing is wrong. In ms. */
let latest: Promise<boolean> = Promise.resolve(true);
const MOMENT = 300;

/** What is open may be only here: its last write failed, or has no answer yet. A stand-in (below) never is, and must never be stored. */
function onlyHere(): boolean {
  const { match, unsaved } = useMatch.getState();
  return !!match && (unsaved || match !== confirmed) && !unreadable.has(match);
}

/** Nothing would be lost if this page of the app went now. */
export const allKept = (): boolean => !onlyHere();

/** Why a full device refuses, in the words the person reads. */
const NO_ROOM = reasonOf(new DOMException('', 'QuotaExceededError'));

/** The open game that was last said not to be saved. The words have no name in them, so they are for the open game alone. */
let told = '';
const UNSAVED = 'The game could not be saved: ';

/** The game that was closed unsaved last, and what was said of it. A try that was still on its way may save it after all. */
let lost = { id: '', words: '' };

/** Takes away the messages that begin so, on screen and behind it. */
function unsay(begin: string): void {
  useApp.setState((s) => ({ waiting: s.waiting.filter((w) => !w.words.startsWith(begin)) }));
  const { toast, notify } = useApp.getState();
  if (toast?.startsWith(begin)) notify(null);
}

/** That is no longer true of this game, and would stand in front of "The game is saved." */
function takeBack(id: string): void {
  if (told === id) unsay(UNSAVED);
  if (lost.id === id) unsay(lost.words);
  if (told === id) told = '';
}

/**
 * Each write is the whole game, so the next one that works makes up for all that failed. `asked`: somebody waits for an answer, after
 * a tap on Try Again ('again') or on Reload ('reload'). True when this state is stored, whatever is open by then.
 */
function persist(m: MatchState, asked?: 'again' | 'reload'): Promise<boolean> {
  if (m !== written) { // Undo also writes a state that was stored before, and is not now
    written = m;
    round++;
    confirmed = null;
  }
  latest = write(m, asked);
  return latest;
}

async function write(m: MatchState, asked?: 'again' | 'reload'): Promise<boolean> {
  const mine = round;
  /** The game is open, and a later change of it is on its way: that one decides. */
  const older = (match: MatchState | null) => match?.id === m.id && (match !== m || mine !== round);
  try {
    await db.matches.put(m);
  } catch (e) {
    const { match, unsaved } = useMatch.getState();
    if (older(match)) return false;
    const { notify } = useApp.getState();
    const why = reasonOf(e);
    if (match !== m) { // closed meanwhile, by its button or by another game: its changes are lost, and this message waits for its X
      takeBack(m.id);
      lost = { id: m.id, words: `The game "${m.title}" could not be saved before it was closed: ${why}` };
      notify(lost.words, true);
      return false;
    }
    refused = true;
    useMatch.setState({ unsaved: true });
    if (unsaved && told === m.id && !asked) return false; // told once: the Dashboard keeps showing it
    told = m.id;
    // What to do now: only after a tap on Try Again, and only when there is no room
    notify(`${UNSAVED}${why}${asked === 'again' && why === NO_ROOM ? ' Free some space on this device, then tap Try Again.' : ''}`, true);
    return false;
  }
  const { match } = useMatch.getState();
  if (!older(match)) {
    if (match === m) {
      confirmed = m;
      refused = false;
      useMatch.setState({ unsaved: false });
    }
    takeBack(m.id);
  }
  announceMatch(m.id);
  return true;
}

/** Before another game takes its place: a last try to store what isn't. */
function lastTry(): void {
  const { match, unsaved } = useMatch.getState();
  if (match && unsaved) void persist(match);
}

/** Stores the open game if the browser may not have it as it is. True once that game is stored and nothing else is only here. */
async function storeOpen(asked: 'again' | 'reload'): Promise<boolean> {
  return !onlyHere() || (await persist(useMatch.getState().match!, asked) && !onlyHere());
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
      if (onlyHere()) {
        // As a rule the browser answers a save at once: then it was only a moment, and no warning may flash up for it
        if (!get().unsaved) await Promise.race([latest, new Promise((over) => { setTimeout(over, MOMENT); })]);
        if (get().match !== before || asked !== id) throw why;
        // The open one stays, as not saved: also when no answer came. Its page then has the warning and the button Try Again, to which the other page leads
        if (onlyHere()) return set({ failed: { id, why }, unsaved: true });
      }
      return set({ match: cannotBeShown(id, why), missing: null, past: [], future: [] });
    }
    if (get().match !== before) return; // changed by a tap in the meantime
    // Its last try. Not when this same game is only read anew, because another tab has stored it: that one is newer
    if (before && (refused || before.id !== id) && onlyHere()) void persist(before);
    let match: MatchState | null = null;
    try {
      match = m ? migrateMatch(m) : null;
    } catch (e) {
      if (!(e instanceof MigrationError)) throw e;
      match = cannotBeShown(id, e);
    }
    if (match && !unreadable.has(match)) confirmed = match;
    refused = false;
    if (lost.id === id) lost.id = ''; // what it lost stays lost, also when it is saved from now on
    set({ match, unsaved: false, missing: m ? null : id, past: [], future: [] });
  },
  async start(m) {
    lastTry();
    refused = false;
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

// Back from another app: Safari may have closed the storage in the meantime, and opens it again now. Not for a save without an answer:
// another tab may have stored the game since, and its message may not be here yet
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && refused) lastTry(); });

// The same game in two tabs: show what the other one stored, else the next tap here would undo it
tabs?.addEventListener('message', (e: MessageEvent<string>) => {
  const { match, load, unsaved } = useMatch.getState();
  if (!match || refused || (e.data !== '*' && e.data !== match.id)) return;
  if (e.data === match.id) { // what is open here is the older one from now on, also when the other cannot be read: nothing may store it by itself
    confirmed = match;
    if (unsaved) useMatch.setState({ unsaved: false });
  }
  void load(match.id);
});
