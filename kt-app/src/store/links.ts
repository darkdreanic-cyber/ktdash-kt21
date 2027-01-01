// Links between pages. On the published site some pages are KTDash's own: rulesets/kt21/oldPages.ts decides which, and
// nothing is decided here, because no test can load this file (site.ts needs Vite).
import { addressOf, isHere as shownHere } from '../rulesets/kt21/oldPages.ts';
import { HOSTED, ROOT } from '../site.ts';
import type { Route } from './route.ts';

/** Whether the app itself shows this page, or one of KTDash's own pages does. */
export const isHere = (route: Route): boolean => shownHere(route, HOSTED);

/** The address for a link to a page, wherever that page is. */
export const pageHref = (route: Route): string => addressOf(route, { hosted: HOSTED, root: ROOT });
