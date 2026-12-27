// Page addresses, all after the "#" so the published site needs no server rules and Back works:
//   #kt24                      home
//   #kt24/factions             factions
//   #kt24/faction/IMP          one faction
//   #kt24/team/IMP-KAS         one kill team (+ /<pack id> when it isn't from the pack that comes with the app)
//   #kt24/rules/cover          the Rules page, at one rule or section
//   #kt24/settings/data        the Settings page, at one heading
//   #kt24/paint/orks.goffs     the Painting page with a faction chosen; /saved is My Schemes, /paints the Paint Library, /words the painting words
//   #kt24/scheme/<id>          one of your colour schemes (+ /guide to paint from)
//   #kt24/rosters, #kt24/roster/<id>, #kt24/dashboard/<game id>, #kt24/rules, #kt24/dice, #kt24/maps, #kt24/settings
import { EDITIONS, type Edition } from '../core/types.ts';

export const PAGES = ['home', 'factions', 'faction', 'team', 'rosters', 'roster', 'dashboard', 'maps', 'rules', 'dice', 'paint', 'scheme', 'settings'] as const;
export type Page = (typeof PAGES)[number];

export interface Route {
  edition: Edition;
  page: Page;
  id?: string;
  packId?: string;
  /** A colour scheme's painting guide instead of its editor. */
  view?: 'guide';
}

/** Page names used by links made before this app had an address for every page. */
const OLD_NAMES: Record<string, Page> = { teams: 'factions', game: 'dashboard', data: 'settings' };
/** Pages that show one thing, and where to go when no id is given. */
const DETAIL: Partial<Record<Page, Page>> = { faction: 'factions', team: 'factions', roster: 'rosters', scheme: 'paint' };

/** The address names a spot in a page that is the same without it, and that page goes there itself. */
export function isSpot(r: Route): boolean {
  return !!r.id && (r.page === 'rules' || r.page === 'settings');
}

function decode(s: string | undefined): string | undefined {
  try {
    return s ? decodeURIComponent(s) : undefined;
  } catch {
    return s;
  }
}

/** Null when the address doesn't start with an edition. */
export function parseHash(hash: string): Route | null {
  const [e, p = '', id, packId] = hash.replace(/^#/, '').split('/');
  const edition = EDITIONS.find((x) => x === e);
  if (!edition) return null;
  const page = PAGES.find((x) => x === p) ?? OLD_NAMES[p] ?? 'home';
  if (!id) return { edition, page: DETAIL[page] ?? page };
  if (page === 'scheme') return { edition, page, id: decode(id), ...(packId === 'guide' && { view: 'guide' }) };
  return { edition, page, id: decode(id), packId: decode(packId) };
}

export function routeHref(r: Route): string {
  const tail = [r.id, r.id && (r.view ?? r.packId)].filter((x): x is string => !!x).map(encodeURIComponent);
  return `#${[r.edition, ...(r.page === 'home' ? [] : [r.page]), ...tail].join('/')}`;
}

/**
 * Where the KT18, KT21 and KT24 buttons lead: to that edition's landing page. Rules, the Dice Calculator and Settings
 * stay on their page (at its top), and Painting, which is the same in all editions, on its scheme or place too.
 */
export function inEdition(r: Route, edition: Edition): Route {
  if (r.page === 'paint' || r.page === 'scheme') return { ...r, edition };
  return { edition, page: r.page === 'rules' || r.page === 'dice' || r.page === 'settings' ? r.page : 'home' };
}
