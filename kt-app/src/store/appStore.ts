import type { ReactNode } from 'react';
import { create } from 'zustand';
import { uid } from '../core/ids.ts';
import { EDITIONS, type Edition } from '../core/types.ts';
import type { Accent } from '../data/teamAccents.ts';
import { HOSTED } from '../site.ts';
import { isSpot, parseHash, routeHref, type Route } from './route.ts';

export interface Popup {
  title: string;
  /** Rules text, or anything else to show. */
  body?: ReactNode;
  /** A picture instead of text. */
  image?: string;
}

interface AppState {
  route: Route;
  /** Back or Forward led here, to a place on the page that is known: it goes there, not to the spot in the address. */
  returning: boolean;
  popup: Popup | null;
  /** The colour of the kill team whose page is open, for the popup. TeamPage sets and clears it; it is not stored. */
  accent: Accent | undefined;
  toast: string | null;
  /** The bundled kill team data is still being read. */
  syncing: boolean;
  /** The browser refuses to store anything, so there are no kill teams, rosters or games. */
  blocked: boolean;
  showPopup: (p: Popup | null) => void;
  notify: (msg: string | null) => void;
  syncDone: () => void;
}

const EDITION_KEY = 'kt-app.edition';

function saveEdition(edition: Edition): void {
  if (HOSTED && edition === 'kt21') return; // KTDash's own edition: this app isn't opened for it
  try {
    localStorage.setItem(EDITION_KEY, edition);
  } catch {
    /* storage unavailable: keep in memory */
  }
}

/** Where to start: the address, such as #kt18 or #kt24/settings, else the edition used last. */
function startingRoute(): Route {
  const linked = parseHash(location.hash);
  if (linked) return linked;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(EDITION_KEY);
  } catch {
    /* storage unavailable */
  }
  const edition = EDITIONS.find((x) => x === saved && !(HOSTED && x === 'kt21'));
  return { edition: edition ?? 'kt24', page: 'home' };
}

export const useApp = create<AppState>((set) => ({
  route: startingRoute(),
  returning: false,
  popup: null,
  accent: undefined,
  toast: null,
  syncing: true,
  blocked: false,
  showPopup: (popup) => set({ popup }),
  notify: (toast) => set({ toast }),
  syncDone: () => set({ syncing: false }),
}));

export function useEdition(): Edition {
  return useApp((s) => s.route.edition);
}

/** Open a page; `replace` leaves no step for the Back button. */
export function go(route: Route, replace = false): void {
  if (!replace) location.hash = routeHref(route);
  else {
    history.replaceState(history.state, '', routeHref(route));
    show(route);
  }
}

function show(route: Route, returning = false): void {
  saveEdition(route.edition);
  useApp.setState({ route, returning, popup: null });
}

/** Scroll places by history entry, so Back returns to where you were; browsers can't do it while the page still loads its data. */
const places = new Map<string, number>();

/** Counts up to call off a restoreScroll that is still waiting. */
let scrolls = 0;

function restoreScroll(y: number): void {
  const mine = ++scrolls;
  const until = performance.now() + 1500;
  const step = () => {
    if (mine !== scrolls) return;
    const ready = document.documentElement.scrollHeight >= y + innerHeight;
    if (ready || performance.now() > until) scrollTo({ top: y, behavior: 'instant' });
    else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Follow the address bar. Call once, before the first render. */
export function startRouting(): void {
  const { route } = useApp.getState();
  let entry = uid();
  places.set(entry, 0); // no scroll event comes while the page stays at its top
  history.scrollRestoration = 'manual';
  history.replaceState({ entry }, '', routeHref(route));
  saveEdition(route.edition);
  addEventListener('scroll', () => places.set(entry, scrollY), { passive: true });
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => { scrolls++; }, { passive: true });
  addEventListener('popstate', () => {
    const next = parseHash(location.hash);
    if (!next) return; // e.g. a link to a spot in the page
    const seen = (history.state as { entry?: string } | null)?.entry;
    entry = seen ?? uid();
    if (!seen) history.replaceState({ entry }, '');
    const y = places.get(entry); // unknown after a reload
    if (y === undefined) places.set(entry, 0);
    show(next, y !== undefined);
    if (y !== undefined || !isSpot(next)) return restoreScroll(y ?? 0);
    scrolls++;
    scrollTo({ top: 0, behavior: 'instant' }); // the page goes to the spot, if it has it
  });
}
