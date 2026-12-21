import type { ReactNode } from 'react';
import { create } from 'zustand';
import { uid } from '../core/ids.ts';
import { EDITIONS, type Edition } from '../core/types.ts';
import { HOSTED } from '../site.ts';
import { parseHash, routeHref, type Route } from './route.ts';

export interface Popup {
  title: string;
  /** Rules text, or anything else to show. */
  body?: ReactNode;
  /** A picture instead of text. */
  image?: string;
}

interface AppState {
  route: Route;
  popup: Popup | null;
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
  return { edition: edition ?? 'kt24', page: 'factions' };
}

export const useApp = create<AppState>((set) => ({
  route: startingRoute(),
  popup: null,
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

function show(route: Route): void {
  saveEdition(route.edition);
  useApp.setState({ route, popup: null });
}

/** Scroll places by history entry, so Back returns to where you were; browsers can't do it while the page still loads its data. */
const places = new Map<string, number>();

function restoreScroll(y: number): void {
  const until = performance.now() + 1500;
  const step = () => {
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
  history.scrollRestoration = 'manual';
  history.replaceState({ entry }, '', routeHref(route));
  saveEdition(route.edition);
  addEventListener('scroll', () => places.set(entry, scrollY), { passive: true });
  addEventListener('popstate', () => {
    const next = parseHash(location.hash);
    if (!next) return; // e.g. a link to a spot in the page
    const seen = (history.state as { entry?: string } | null)?.entry;
    entry = seen ?? uid();
    if (!seen) history.replaceState({ entry }, '');
    show(next);
    restoreScroll(places.get(entry) ?? 0);
  });
}
