// Kill Team 2021 moves into the app one page at a time. On the published site ../js/kt21-pages.js says which pages have
// moved; this file says what that means for an address of the app: is it shown here, and if not, which old page has it.
// It decides everything and touches nothing (no window, no site.ts), so that tests/kt21-pages.test.ts can try every address.
import { routeHref, type Page, type Route } from '../../store/route.ts';

/** The old pages that move together, as js/kt21-pages.js names them. */
export type OldPages = 'rules' | 'factions';
export type IsNew = (pages: OldPages | undefined) => boolean;

/** Which entry of the switch a page belongs to; none for the pages that can't move yet. */
export function switchOf(page: Page): OldPages | undefined {
  if (page === 'rules') return 'rules';
  return ['factions', 'faction', 'team'].includes(page) ? 'factions' : undefined;
}

/** The old page's name and what to look up in it. */
function oldAddress({ edition, page, id }: Route): { name: string; query?: string; hash?: string } {
  switch (page) {
    // The map tool looks for the words as they are (#kt21/search=Sentries), so this id alone isn't encoded
    case 'maps': return { name: 'maps', hash: id ? `${edition}/${id}` : edition };
    case 'rules': return { name: 'rules', hash: id && encodeURIComponent(id) };
    case 'faction': return id ? { name: 'faction', query: `fa=${encodeURIComponent(id)}` } : { name: 'compendium' };
    case 'team': {
      const [, fa, kt] = /^([^-]+)-(.+)$/s.exec(id ?? '') ?? []; // IMP-KAS: the faction, then the kill team
      return fa ? { name: 'killteam', query: `fa=${encodeURIComponent(fa)}&kt=${encodeURIComponent(kt)}` } : { name: 'compendium' };
    }
    case 'factions': return { name: 'compendium' };
    case 'rosters': case 'roster': return { name: 'rosters' };
    case 'dashboard': return { name: 'dashboard' };
    case 'settings': return { name: 'settings' };
    default: return { name: 'index' };
  }
}

/**
 * The old page for an address, from the site's own folder. `stay` is for sending someone there: with old=1 the page never
 * hands them back to the app, so the two can't go in circles. Only pages that can hand over get it: the others would keep
 * it in their address.
 */
export function oldPage(route: Route, stay = false): string {
  const { name, query, hash } = oldAddress(route);
  const search = [query, stay && switchOf(route.page) && 'old=1'].filter(Boolean).join('&');
  return `${name}.html${search && `?${search}`}${hash ? `#${hash}` : ''}`;
}

/** Whether the app itself shows this page. `hosted`: on the published site, which has the old pages beside the app. */
export function isHere({ edition, page }: Route, hosted: boolean, isNew: IsNew): boolean {
  if (!hosted) return true;
  if (page === 'maps') return false;
  return edition !== 'kt21' || ['dice', 'paint', 'scheme'].includes(page) || isNew(switchOf(page));
}

/** The address of a link: in the app, or of the old page. `root` leads from the app to the site's own folder. */
export function addressOf(route: Route, { hosted, root, isNew }: { hosted: boolean; root: string; isNew: IsNew }): string {
  return isHere(route, hosted, isNew) ? routeHref(route) : root + oldPage(route);
}
