// Links between pages. On the published site some pages are KTDash's own: rulesets/kt21/oldPages.ts decides which, and
// nothing is decided here, because no test can load this file (site.ts needs Vite).
import { addressOf, isHere as shownHere, type IsNew } from '../rulesets/kt21/oldPages.ts';
import { HOSTED, ROOT } from '../site.ts';
import type { Route } from './route.ts';

// Asked each time: the visitor may choose the old pages while the app is open. Without the script nothing has moved.
const isNew: IsNew = (pages) => window.KT21Pages?.isNew(pages) ?? false;

/** Whether the app itself shows this page, or one of KTDash's own pages does. */
export const isHere = (route: Route): boolean => shownHere(route, HOSTED, isNew);

/** The address for a link to a page, wherever that page is. */
export const pageHref = (route: Route): string => addressOf(route, { hosted: HOSTED, root: ROOT, isNew });
