import { create } from 'zustand';
import { EDITIONS, type Edition } from '../core/types.ts';

export type Tab = 'teams' | 'rosters' | 'game' | 'rules' | 'maps' | 'data';
const TAB_IDS: readonly Tab[] = ['teams', 'rosters', 'game', 'rules', 'maps', 'data'];

interface AppState {
  edition: Edition;
  tab: Tab;
  /** Selected team in the Teams browser. */
  team: { packId: string; teamId: string } | null;
  /** Roster open in the editor; also the one a new game starts with. */
  rosterId: string | null;
  toast: string | null;
  /** The bundled kill team data is still being read. */
  syncing: boolean;
  setEdition: (e: Edition) => void;
  setTab: (t: Tab) => void;
  openTeam: (packId: string, teamId: string) => void;
  closeTeam: () => void;
  openRoster: (id: string | null) => void;
  notify: (msg: string | null) => void;
  syncDone: () => void;
}

const EDITION_KEY = 'kt-app.edition';

function saveEdition(edition: Edition): void {
  try {
    localStorage.setItem(EDITION_KEY, edition);
  } catch {
    /* storage unavailable: keep in memory */
  }
}

/** Where to start: a link such as #kt18 or #kt24/data, else the edition used last. */
function startingPoint(): { edition: Edition; tab: Tab } {
  const [e, t] = location.hash.slice(1).split('/');
  const linked = EDITIONS.find((x) => x === e);
  if (linked) {
    saveEdition(linked);
    history.replaceState(null, '', location.pathname + location.search);
  }
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(EDITION_KEY);
  } catch {
    /* storage unavailable */
  }
  return { edition: linked ?? EDITIONS.find((x) => x === saved) ?? 'kt24', tab: TAB_IDS.find((x) => x === t) ?? 'teams' };
}

export const useApp = create<AppState>((set) => ({
  ...startingPoint(),
  team: null,
  rosterId: null,
  toast: null,
  syncing: true,
  setEdition: (edition) => {
    saveEdition(edition);
    set({ edition, team: null, rosterId: null });
  },
  setTab: (tab) => set({ tab }),
  openTeam: (packId, teamId) => set({ team: { packId, teamId } }),
  closeTeam: () => set({ team: null }),
  openRoster: (rosterId) => set({ rosterId, tab: 'rosters' }),
  notify: (toast) => set({ toast }),
  syncDone: () => set({ syncing: false }),
}));
