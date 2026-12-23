// The build published with KTDash KT21 (`npm run build:site`). KTDash itself covers Kill Team 2021 there, with newer
// data and its own rosters, so this app links to it instead of keeping a second copy of the KT21 teams and rosters.
export const HOSTED = import.meta.env.MODE === 'site';

/** KTDash's folder: its styles, fonts, icons and portraits. Other builds get a copy (see vite.config.ts). */
export const ROOT = HOSTED ? '../' : import.meta.env.BASE_URL;

/** Folder with index.json and the data packs. The published ones are in KTDash's own data folder. */
export const DATA_URL = `${ROOT}data/`;

/** KTDash pages, relative to app/index.html. */
export const KTDASH = {
  home: '../index.html',
  factions: '../compendium.html',
  rosters: '../rosters.html',
  dashboard: '../dashboard.html',
  maps: '../maps.html',
  rules: '../rules.html',
  names: '../name.html',
  about: '../about.html',
} as const;

/** The Maps page, showing one edition's maps. */
export const mapsOf = (edition: string) => `${KTDASH.maps}#${edition}`;

declare global {
  interface Window {
    /** ../js/kt21-pages.js, on the published site only: which Kill Team 2021 pages have moved into the app. */
    KT21Pages?: {
      isNew(pages: string | undefined): boolean;
      choose(which: 'old' | 'new'): void;
      /** Not shipped, but tried on this device. Optional: a phone can hold the new app and the old script for one page load. */
      onTrial?(pages: string | undefined): boolean;
    };
  }
}
