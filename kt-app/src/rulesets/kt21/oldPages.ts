// Kill Team 2021 moves into the app one page at a time. This file says which of its addresses the app shows itself on the published
// site, and which of KTDash's own pages has the others. The old addresses of the pages that have moved hand over to the app
// (../js/kt21-pages.js and the four tiny pages beside it), so nothing here may lead to one: the two would go in circles.
// It decides everything and touches nothing (no window, no site.ts), so that tests/kt21-pages.test.ts can try every address.
import { routeHref, type Page, type Route } from '../../store/route.ts';

/** The pages of Kill Team 2021 that are the app's own. */
const OWN: Page[] = ['rules', 'factions', 'faction', 'team', 'dice', 'paint', 'scheme'];

/** KTDash's own page for an address the app does not show, from the site's own folder. */
export function oldPage({ edition, page, id }: Route): string {
  switch (page) {
    // The map tool looks for the words as they are (#kt21/search=Sentries), so this id isn't encoded
    case 'maps': return `maps.html#${id ? `${edition}/${id}` : edition}`;
    case 'rosters': case 'roster': return 'rosters.html';
    case 'dashboard': return 'dashboard.html';
    case 'settings': return 'settings.html';
    default: return 'index.html';
  }
}

/** Whether the app itself shows this page. `hosted`: on the published site, which has KTDash's own pages beside the app. */
export function isHere({ edition, page }: Route, hosted: boolean): boolean {
  if (!hosted) return true;
  if (page === 'maps') return false;
  return edition !== 'kt21' || OWN.includes(page);
}

/** The address of a link: in the app, or of KTDash's own page. `root` leads from the app to the site's own folder. */
export function addressOf(route: Route, { hosted, root }: { hosted: boolean; root: string }): string {
  return isHere(route, hosted) ? routeHref(route) : root + oldPage(route);
}
