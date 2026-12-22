import { useEffect, useState } from 'react';
import { db } from './core/db.ts';
import { EDITIONS, EDITION_LABEL } from './core/types.ts';
import { syncBundledPacks } from './data/packs.ts';
import { ruleset } from './rulesets/index.ts';
import { HOSTED, KTDASH, ROOT } from './site.ts';
import { useApp } from './store/appStore.ts';
import { useMatch } from './store/matchStore.ts';
import { inEdition, routeHref, type Page, type Route } from './store/route.ts';
import { Icon, PopupHost, cx } from './ui/components/ui.tsx';
import { DashboardScreen } from './ui/screens/Dashboard.tsx';
import { FactionScreen, FactionsScreen, TeamScreen } from './ui/screens/Factions.tsx';
import { HomeScreen } from './ui/screens/Home.tsx';
import { MapsScreen } from './ui/screens/Maps.tsx';
import { RosterScreen, RostersScreen } from './ui/screens/Rosters.tsx';
import { DiceScreen, RulesScreen } from './ui/screens/Rules.tsx';
import { SettingsScreen } from './ui/screens/Settings.tsx';

const NAV: { page: Page; also?: Page[]; label: string; icon: string }[] = [
  { page: 'factions', also: ['faction', 'team'], label: 'Factions', icon: 'book-dead' },
  { page: 'dashboard', label: 'Dashboard', icon: 'dice' },
  { page: 'rosters', also: ['roster'], label: 'My Rosters', icon: 'users' },
  { page: 'maps', label: 'Maps', icon: 'map' },
  { page: 'rules', label: 'Rules', icon: 'book' },
  { page: 'dice', label: 'Dice', icon: 'dice-d6' },
  { page: 'settings', label: 'Settings', icon: 'cogs' },
];

/** On the published site KT21 and the maps are KTDash's, so they are links instead of a second copy. */
const KT21_PAGES: Partial<Record<Page, string>> = {
  factions: KTDASH.factions, dashboard: KTDASH.dashboard, rosters: KTDASH.rosters, maps: KTDASH.maps, rules: KTDASH.rules, settings: `${ROOT}settings.html`,
};

function Nav({ route }: { route: Route }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [route]);
  const { edition, page } = route;
  const match = useMatch((s) => s.match);
  // The dashboard link goes back to the game you were playing
  const hrefOf = (p: Page) => routeHref({ edition, page: p, id: p === 'dashboard' && page !== p && match?.edition === edition ? match.id : undefined });
  const inKtDash = HOSTED && edition === 'kt21';
  const items = NAV.filter((n) => !(HOSTED && n.page === 'maps' && edition === 'kt18'));
  return (
    <nav className="navbar navbar-expand-lg navbar-dark sticky-top dark noprint py-0 px-2 m-0">
      <a className="navbar-brand" href={inKtDash ? KTDASH.home : routeHref({ edition, page: 'home' })}>
        <h1 className="d-inline"><img style={{ height: '1.5em' }} alt="" src={`${ROOT}img/icons/icon-96x96.png`} /> KTDash</h1>
      </a>
      <span className="kt-editions h6 m-0 me-auto" role="group" aria-label="Edition">
        {EDITIONS.map((e) => (
          <a
            key={e} title={EDITION_LABEL[e]} aria-current={e === edition ? 'true' : undefined}
            href={HOSTED && e === 'kt21' && !inKtDash ? KTDASH.home : routeHref(HOSTED && inKtDash && page === 'dice' ? { edition: e, page: 'dice' } : inEdition(route, e))}
          >
            {ruleset(e).short}
          </a>
        ))}
      </span>
      <button type="button" className="navbar-toggler p-1 m-0 shadow-none" aria-controls="navbarNav" aria-expanded={open} aria-label="Toggle navigation" onClick={() => setOpen(!open)}>
        <Icon name="bars" />
      </button>
      <div className={cx('navbar-collapse collapse', open && 'show')} id="navbarNav">
        <ul className="navbar-nav ms-auto">
          {items.map((n) => {
            const active = n.page === page || !!n.also?.includes(page);
            const elsewhere = inKtDash ? KT21_PAGES[n.page] : HOSTED && n.page === 'maps' ? KTDASH.maps : undefined;
            return (
              <li key={n.page} className="nav-item">
                <a className={cx('nav-link', active && 'active')} aria-current={active ? 'page' : undefined} href={elsewhere ?? hrefOf(n.page)} onClick={() => setOpen(false)}>
                  <Icon name={n.icon} />&nbsp;{n.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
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
    case 'dice': return <DiceScreen edition={edition} />;
    case 'settings': return <SettingsScreen id={id} />;
    default: return <HomeScreen edition={edition} />;
  }
}

/** On the published site this app has no pages for KT21 but the dice calculator, and no maps. */
function shown(route: Route): Route {
  if (!HOSTED) return route;
  if (route.edition === 'kt21') return { edition: 'kt21', page: 'dice' };
  return route.page === 'maps' ? { edition: route.edition, page: 'home' } : route;
}

/** A new page starts afresh. These stay: the dashboard when its address gets the id of the game just started, the others when you go to another spot in them. */
const STAYS: Page[] = ['dashboard', 'rules', 'settings'];
/** Pages that need no saved data. */
const UNSAVED: Page[] = ['home', 'rules', 'dice'];

function Toast() {
  const toast = useApp((s) => s.toast);
  const notify = useApp((s) => s.notify);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(null), 3500);
    return () => clearTimeout(t);
  }, [toast, notify]);
  return <div role="status">{toast && <div className="kt-toast">{toast}</div>}</div>;
}

export function App() {
  const route = shown(useApp((s) => s.route));
  const notify = useApp((s) => s.notify);
  const syncDone = useApp((s) => s.syncDone);
  const blocked = useApp((s) => s.blocked);
  useEffect(() => {
    const sync = async () => {
      const first = !(await db.packs.count()); // a first visit needs no message: the kill teams simply appear
      const { changed } = await syncBundledPacks();
      if (changed.length && !(HOSTED && first)) notify(`Updated: ${changed.join(', ')}`);
    };
    sync()
      .catch((e: Error) => {
        if (db.isOpen()) notify(`Kill team data could not be saved: ${e.message}`);
        else useApp.setState({ blocked: true });
      })
      .finally(syncDone);
  }, [notify, syncDone]);
  return (
    <>
      <Nav route={route} />
      {blocked && (
        <p className="p-2 m-0" role="alert">
          <Icon name="exclamation-triangle" className="text-warning" /> This browser blocks saved data for this site, so the kill teams, rosters and games can't be
          shown. Allow cookies and site data for it, then reload the page. The <a href={routeHref({ edition: route.edition, page: 'rules' })}>rules</a> and
          the <a href={routeHref({ edition: route.edition, page: 'dice' })}>dice calculator</a> work without.
        </p>
      )}
      {(!blocked || UNSAVED.includes(route.page)) && <Screen key={STAYS.includes(route.page) ? `${route.edition}/${route.page}` : routeHref(route)} route={route} />}
      <div className="footer noprint">
        <br />
        <hr />
        <div className="container-fluid">
          {HOSTED && <><a href={KTDASH.about}><Icon name="far question-circle" /> About &amp; Help</a> &nbsp;&nbsp;&nbsp;</>}
          <a href={HOSTED && route.edition === 'kt21' ? `${ROOT}settings.html#backup` : routeHref({ edition: route.edition, page: 'settings' })}><Icon name="save" /> Backup &amp; Restore</a> &nbsp;&nbsp;&nbsp;
          <span className="greytext">KTDash {ruleset(route.edition).short} &middot; Unofficial {EDITION_LABEL[route.edition]} fan tool &middot; Your rosters stay in this browser</span>
        </div>
        <br />
      </div>
      <PopupHost />
      <Toast />
    </>
  );
}
