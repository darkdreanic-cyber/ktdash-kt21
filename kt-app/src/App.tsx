import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { db } from './core/db.ts';
import { EDITIONS, EDITION_LABEL } from './core/types.ts';
import { isBorrowed, syncBundledPacks } from './data/packs.ts';
import { ruleset } from './rulesets/index.ts';
import { oldPage } from './rulesets/kt21/oldPages.ts';
import { HOSTED, KTDASH, ROOT } from './site.ts';
import { useApp } from './store/appStore.ts';
import { isHere, pageHref } from './store/links.ts';
import { GameNotRead, useMatch } from './store/matchStore.ts';
import { inEdition, routeHref, type Page, type Route } from './store/route.ts';
import { ErrorBoundary, PageError } from './ui/components/ErrorBoundary.tsx';
import { ScreenOnButton } from './ui/components/ScreenOn.tsx';
import { Empty, Icon, Loading, MenuButton, PopupHost, QuestionHost, accentProps, cx } from './ui/components/ui.tsx';
import { fadeIn } from './ui/fade.ts';
import { navLinks } from './ui/nav.ts';
import { DashboardScreen } from './ui/screens/Dashboard.tsx';
import { FactionScreen, FactionsScreen, TeamScreen } from './ui/screens/Factions.tsx';
import { HomeScreen } from './ui/screens/Home.tsx';
import { MapsScreen } from './ui/screens/Maps.tsx';
import { RosterScreen, RostersScreen } from './ui/screens/Rosters.tsx';
import { DiceScreen, RulesScreen } from './ui/screens/Rules.tsx';
import { SettingsScreen } from './ui/screens/Settings.tsx';

/** The painting pages load when first opened: their paints and presets are large. */
const lateScreen = <P,>(load: () => Promise<React.ComponentType<P>>) => lazy<React.ComponentType<P>>(() => load().then(
  (screen) => ({ default: screen }),
  () => ({ default: () => <Empty>This page could not be loaded. Check your connection, then reload the page.</Empty> }),
));
const PaintingScreen = lateScreen(() => import('./ui/screens/Painting.tsx').then((m) => m.PaintingScreen));
const SchemeScreen = lateScreen(() => import('./ui/screens/Scheme.tsx').then((m) => m.SchemeScreen));

/** The bar on top of every page. The sections stand behind the three lines at every width (M181). */
function Nav({ route }: { route: Route }) {
  const { edition } = route;
  const match = useMatch((s) => s.match);
  // The dashboard link goes back to the game you were playing
  const links = navLinks(route, { hosted: HOSTED, root: ROOT, href: pageHref }, match?.edition === edition ? match.id : undefined);
  return (
    <nav className="navbar navbar-dark sticky-top dark noprint py-0 px-2 m-0">
      <a className="navbar-brand" href={HOSTED && edition === 'kt21' ? KTDASH.home : routeHref({ edition, page: 'home' })}>
        <h1><img style={{ height: '1.5em' }} alt="" src={`${ROOT}img/icons/icon-96x96.png`} /> <span className="kt-brand">KT&nbsp;Primer</span></h1>
      </a>
      <span className="kt-editions h6 m-0 me-auto" role="group" aria-label="Edition">
        {EDITIONS.map((e) => (
          <a key={e} title={EDITION_LABEL[e]} aria-current={e === edition ? 'true' : undefined} href={pageHref(inEdition(route, e))}>
            {ruleset(e).short}
          </a>
        ))}
      </span>
      <ScreenOnButton />
      <MenuButton
        label="Menu" icon="bars" className="navbar-toggler p-1 m-0 shadow-none"
        items={links.map((n) => ({ icon: n.icon, label: n.label, href: n.href, title: n.title, here: n.active }))}
      />
    </nav>
  );
}

function Screen({ route }: { route: Route }) {
  const { edition, id, packId } = route;
  switch (route.page) {
    case 'factions': return <FactionsScreen edition={edition} />;
    case 'faction': return <FactionScreen edition={edition} id={id!} />;
    case 'team': return <TeamScreen edition={edition} id={id!} packId={packId} />;
    case 'rosters': return <RostersScreen edition={edition} />;
    case 'roster': return <RosterScreen edition={edition} id={id!} />;
    case 'dashboard': return <DashboardScreen edition={edition} id={id} />;
    case 'maps': return <MapsScreen edition={edition} />;
    case 'rules': return <RulesScreen edition={edition} id={id} />;
    case 'paint': return <PaintingScreen edition={edition} id={id} />;
    case 'scheme': return <SchemeScreen edition={edition} id={id!} guide={route.view === 'guide'} />;
    case 'dice': return <DiceScreen edition={edition} />;
    case 'settings': return <SettingsScreen edition={edition} id={id} />;
    default: return <HomeScreen edition={edition} />;
  }
}

/** A page. With a `key` of its own for each, so that every new one fades in. */
function Sheet({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => fadeIn(box.current!), []);
  return <div ref={box}>{children}</div>;
}

/** On the published site the maps are KTDash's. (KT21's address for them is handed over, see `away` in App.) */
function shown(route: Route): Route {
  return HOSTED && route.edition !== 'kt21' && route.page === 'maps' ? { edition: route.edition, page: 'home' } : route;
}

/** A new page starts afresh. These stay: the dashboard when its address gets the id of the game just started, the others when you go to another spot, tab or faction in them. */
const STAYS: Page[] = ['dashboard', 'rules', 'settings', 'paint'];
/** Pages that need no saved data. */
const UNSAVED: Page[] = ['home', 'rules', 'dice', 'paint'];
/** The kill team pages. A borrowed edition reads them from KTDash's file, so there they need no saved data either. */
const TEAM_PAGES: Page[] = ['factions', 'faction', 'team'];
const needsSaved = (r: Route): boolean => {
  if (isBorrowed(r.edition) && TEAM_PAGES.includes(r.page)) return false;
  return !UNSAVED.includes(r.page) || (r.page === 'paint' && r.id === 'saved');
};

function screenKey(r: Route): string {
  if (r.page === 'scheme') return `scheme/${r.id}`; // its editor and its guide are one page
  return STAYS.includes(r.page) ? `${r.edition}/${r.page}` : routeHref(r);
}

/** How long a message stands, in ms. One that `stays` waits for its X. */
const TOLD = 6000;

/** The message at the foot of the window, above every box. */
function Toast() {
  const { toast, toastStays, toastNo, accent, notify } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ words: string; no: number }>(); // also while it goes
  useEffect(() => {
    if (!toast || toastStays) return;
    const t = setTimeout(() => notify(null), TOLD);
    return () => clearTimeout(t);
  }, [toast, toastStays, toastNo, notify]);
  useLayoutEffect(() => {
    if (toast) return setShown({ words: toast, no: toastNo });
    let still = true;
    void Promise.allSettled(box.current?.getAnimations().map((a) => a.finished) ?? []).then(() => { if (still) setShown(undefined); });
    return () => { still = false; };
  }, [toast, toastNo]);
  // An open box, and the warning in a game, end above the message: --kt-told is the height it takes at the foot of the window
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !toast) return;
    const { style } = document.documentElement;
    const measure = () => style.setProperty('--kt-told', `${Math.ceil(innerHeight - el.parentElement!.getBoundingClientRect().top) + 8}px`);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    addEventListener('resize', measure);
    return () => { watch.disconnect(); removeEventListener('resize', measure); style.removeProperty('--kt-told'); };
  }, [toast, shown]);
  // On the page from the start with aria-live, or an open box would keep a screen reader from it
  return createPortal(
    <div {...accentProps(accent, 'kt-message')} role="status" aria-live="polite">
      {shown && (
        <div key={shown.no} className={cx('kt-toast', !toast && 'kt-going')} ref={box}>
          <span>{shown.words}</span>
          {/* The press takes no focus: it stays in the box that is open */}
          <button type="button" className="kt-plain" aria-label="Close this message" onMouseDown={(e) => e.preventDefault()} onClick={() => notify(null)}><Icon name="times" /></button>
        </div>
      )}
    </div>, document.body,
  );
}

export function App() {
  const route = shown(useApp((s) => s.route));
  const notify = useApp((s) => s.notify);
  const syncDone = useApp((s) => s.syncDone);
  const blocked = useApp((s) => s.blocked);
  // A Kill Team 2021 page that hasn't moved into the app: KTDash's own page takes over
  const away = HOSTED && route.edition === 'kt21' && !isHere(route);
  useEffect(() => {
    if (away) location.replace(ROOT + oldPage(route)); // no step for Back, which would only lead here again
  }, [away, route]);
  const teamsWork = isBorrowed(route.edition);
  const painting = ['paint', 'scheme'].includes(route.page);
  // KTDash backs up the KT21 rosters, but the colour schemes are in this app's own backup
  const backup = HOSTED && route.edition === 'kt21'
    ? painting ? routeHref({ edition: 'kt24', page: 'settings', id: 'backup' }) : `${ROOT}settings.html#backup`
    : routeHref({ edition: route.edition, page: 'settings' });
  // Where the error screen leads
  const ktDashs = HOSTED && route.edition === 'kt21';
  const ways = {
    rosters: ktDashs ? KTDASH.rosters : routeHref({ edition: route.edition, page: 'rosters' }),
    backup: ktDashs ? backup : routeHref({ edition: route.edition, page: 'settings', id: 'backup' }),
    games: route.page === 'dashboard' && route.id ? routeHref({ edition: route.edition, page: 'dashboard' }) : undefined,
  };
  // A game that could not be stored is only in this page of the app: the error screen says so, and leads back to it
  const openGame = useMatch((s) => (s.unsaved && s.match ? routeHref({ edition: s.match.edition, page: 'dashboard', id: s.match.id }) : undefined));
  const retry = useMatch((s) => s.retry);
  const keep = useMatch((s) => s.keep);
  const held = openGame ? { game: openGame, here: openGame === routeHref(route), retry } : undefined;
  useEffect(() => {
    const sync = async () => {
      const first = !(await db.packs.count()); // a first visit needs no message: the kill teams simply appear
      const { changed } = await syncBundledPacks();
      if (changed.length && !(HOSTED && first)) notify(`Updated: ${changed.join(', ')}`);
    };
    sync()
      .catch((e: Error) => {
        if (db.isOpen()) notify(`Kill team data could not be saved: ${e.message}`, true);
        else useApp.setState({ blocked: true });
      })
      .finally(syncDone);
  }, [notify, syncDone]);
  return (
    <>
      <Nav route={route} />
      {blocked && (
        <p className="p-2 m-0" role="alert">
          <Icon name="exclamation-triangle" className="text-warning" /> This browser blocks saved data for this site, so {!teamsWork && 'the kill teams, '}rosters, games and your colour
          schemes can't be shown. Allow cookies and site data for it, then reload the page. The{' '}
          {teamsWork && <><a href={routeHref({ edition: route.edition, page: 'factions' })}>kill teams</a>, the </>}<a href={pageHref({ edition: route.edition, page: 'rules' })}>rules</a>,
          the <a href={routeHref({ edition: route.edition, page: 'dice' })}>dice calculator</a>, and the <a href={routeHref({ edition: route.edition, page: 'paint' })}>painting guides and paints</a> work without.
        </p>
      )}
      {away ? <Loading>Loading…</Loading> : (!blocked || !needsSaved(route)) && (
        // Any other address clears an error, also one that keeps the same screen
        <ErrorBoundary resetKey={routeHref(route)} fallback={(error) => <PageError error={error} {...ways} unread={error instanceof GameNotRead} keep={keep} held={held} />}>
          <Suspense fallback={<Loading>Loading…</Loading>}><Sheet key={screenKey(route)}><Screen route={route} /></Sheet></Suspense>
        </ErrorBoundary>
      )}
      <div className="footer noprint">
        <br />
        <hr />
        <div className="container-fluid kt-footline">
          <div>
            {HOSTED && <a href={KTDASH.about}><Icon name="far question-circle" /> About &amp; Help</a>}{' '}
            <a href={backup}><Icon name="save" /> Backup &amp; Restore</a>
          </div>
          {/* Breaks only between its three parts, and on a phone no dot is left at the end of a line (but with much larger text) */}
          <span className="greytext">
            <span className="d-inline-block">KT Primer &middot; {EDITION_LABEL[route.edition]} &middot;</span>{' '}
            <span className="d-inline-block">Unofficial fan tool<span className="d-none d-md-inline"> &middot;</span></span>{' '}
            <span className="d-block d-md-inline-block">Your {painting ? 'colour schemes' : 'rosters'} stay in this browser</span>
          </span>
        </div>
        <br />
      </div>
      <PopupHost />
      <QuestionHost />
      <Toast />
    </>
  );
}
