// The Kill Team 2021 menu is written by hand in thirteen root pages and once here. kt-app/tests/nav.test.ts holds them
// together: change an entry on both sides in one commit.
//
// The menu, as one list for each edition. It holds no JSX and does not touch the browser or site.ts, so that the test
// can compare it with the menu of KTDash's own pages (../../../index.html and its neighbours). For Kill Team 2021 those
// pages are the model: the app follows them.
import type { Edition } from '../core/types.ts';
import type { Page, Route } from '../store/route.ts';

export interface NavEntry {
  /** The app's page. Names has none yet: `old` names its page among KTDash's own. */
  page?: Page;
  /** Pages that mark the entry as well, as the one you are on. */
  also?: Page[];
  /** A page only the published site has, as a file of KTDash's own folder. The entry is left out of other builds. */
  old?: string;
  label: string;
  icon: string;
  /** Shown when the pointer rests on the entry. */
  title?: string;
}

const FACTIONS: NavEntry = { page: 'factions', also: ['faction', 'team'], label: 'Factions', icon: 'book-dead' };
const DASHBOARD: NavEntry = { page: 'dashboard', label: 'Dashboard', icon: 'dice' };
const ROSTERS: NavEntry = { page: 'rosters', also: ['roster'], label: 'My Rosters', icon: 'users' };
const PAINTING: NavEntry = { page: 'paint', also: ['scheme'], label: 'Painting', icon: 'palette' };
const MAPS: NavEntry = { page: 'maps', label: 'Maps', icon: 'map' };
const RULES: NavEntry = { page: 'rules', label: 'Rules', icon: 'book' };
const DICE: NavEntry = { page: 'dice', label: 'Dice', icon: 'dice-d6' };
const SETTINGS: NavEntry = { page: 'settings', label: 'Settings', icon: 'cogs' };
const NAMES: NavEntry = { old: 'name.html', label: 'Names', icon: 'signature' };

/** Kill Team 2018 and 2024. */
const APP: readonly NavEntry[] = [FACTIONS, DASHBOARD, ROSTERS, PAINTING, MAPS, RULES, DICE, SETTINGS];
/** Kill Team 2021: the entries, order, words and icons of KTDash's own pages. tests/nav.test.ts holds the two together. */
const KT21: readonly NavEntry[] = [
  FACTIONS, DASHBOARD, ROSTERS, MAPS, RULES, NAMES,
  { ...PAINTING, title: 'Colour schemes, painting recipes and paints' }, DICE, SETTINGS,
];

export const navOf = (edition: Edition): readonly NavEntry[] => (edition === 'kt21' ? KT21 : APP);

export interface NavLink { key: string; label: string; icon: string; title?: string; href: string; active: boolean }

/**
 * The menu as it is drawn on a page. `href` gives the address of one of the app's pages, wherever that page is
 * (pageHref); `root` leads to KTDash's own folder; `game` is the game being played in this edition, if any: the
 * Dashboard entry leads back to it from every other page.
 */
export function navLinks(route: Route, { hosted, root, href }: { hosted: boolean; root: string; href: (to: Route) => string }, game?: string): NavLink[] {
  const { edition, page } = route;
  const links: NavLink[] = [];
  for (const { page: to, also, old, label, icon, title } of navOf(edition)) {
    if (to) {
      const id = to === 'dashboard' && page !== to ? game : undefined;
      links.push({ key: to, label, icon, title, href: href({ edition, page: to, id }), active: to === page || !!also?.includes(page) });
    } else if (old && hosted) {
      links.push({ key: old, label, icon, title, href: root + old, active: false });
    }
  }
  return links;
}
