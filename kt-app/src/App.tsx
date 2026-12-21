import { useEffect } from 'react';
import { EDITIONS, EDITION_LABEL, type Edition } from './core/types.ts';
import { ruleset } from './rulesets/index.ts';
import { HOSTED, KTDASH } from './site.ts';
import { syncBundledPacks } from './data/packs.ts';
import { useApp, type Tab } from './store/appStore.ts';
import { useMatch } from './store/matchStore.ts';
import { cx } from './ui/components/ui.tsx';
import { DataScreen } from './ui/screens/Data.tsx';
import { GameScreen } from './ui/screens/Game.tsx';
import { KtDashScreen } from './ui/screens/KtDash.tsx';
import { MapsScreen } from './ui/screens/Maps.tsx';
import { RostersScreen } from './ui/screens/Rosters.tsx';
import { RulesScreen } from './ui/screens/Rules.tsx';
import { TeamsScreen } from './ui/screens/Teams.tsx';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'teams', label: 'Teams', icon: '◈' },
  { id: 'rosters', label: 'Rosters', icon: '☰' },
  { id: 'game', label: 'Game', icon: '⚔' },
  { id: 'rules', label: 'Rules', icon: '§' },
  { id: 'maps', label: 'Maps', icon: '▦' },
  { id: 'data', label: 'Data', icon: '⇅' },
];

export function App() {
  const { edition, setEdition, tab, setTab, toast, notify, syncDone } = useApp();
  const match = useMatch((s) => s.match);
  const closeMatch = useMatch((s) => s.close);
  useEffect(() => {
    syncBundledPacks()
      .then((changed) => { if (changed.length) notify(`Loaded ${changed.join(', ')}`); })
      .catch((e: Error) => notify(`Kill team data could not be saved: ${e.message}`))
      .finally(syncDone);
  }, [notify, syncDone]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(null), 3500);
    return () => clearTimeout(t);
  }, [toast, notify]);
  // On the published site KT21 and the maps are KTDash's, so they are links instead of a second copy.
  const inKtDash = HOSTED && edition === 'kt21';
  const tabs = inKtDash ? [] : HOSTED ? TABS.filter((t) => t.id !== 'maps') : TABS;
  const mapsLink = HOSTED && edition === 'kt24';
  const screen = HOSTED && tab === 'maps' ? 'teams' : tab;
  const switchEdition = (e: Edition) => {
    if (match && match.edition !== e) closeMatch();
    setEdition(e);
  };
  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-zinc-800 bg-zinc-950 px-3 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 py-2">
          {HOSTED ? (
            <a href={KTDASH.home} className="font-display text-xl uppercase tracking-wider text-accent">← KTDash</a>
          ) : (
            <div className="font-display text-xl uppercase tracking-wider text-accent">KT App</div>
          )}
          <div className="ml-auto flex rounded-lg bg-zinc-900 p-1" role="group" aria-label="Edition">
            {EDITIONS.map((e) => (
              <button
                type="button"
                key={e}
                title={EDITION_LABEL[e]}
                aria-pressed={edition === e}
                onClick={() => switchEdition(e)}
                className={cx('min-h-9 rounded-md px-3 text-sm font-bold', edition === e ? 'bg-accent text-black' : 'text-zinc-400 hover:text-zinc-100')}
              >
                {ruleset(e).short}
              </button>
            ))}
          </div>
          <nav className="hidden w-full gap-1 md:flex">
            {tabs.map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cx('rounded-t-lg px-4 py-2 text-sm font-semibold', screen === t.id ? 'bg-zinc-900 text-accent' : 'text-zinc-400 hover:text-zinc-100')}
              >
                {t.label}
              </button>
            ))}
            {mapsLink && <a href={KTDASH.maps} className="rounded-t-lg px-4 py-2 text-sm font-semibold text-zinc-400 hover:text-zinc-100">Maps ↗</a>}
          </nav>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto px-3 pb-24 pt-3 md:pb-6">
        <div className="mx-auto max-w-6xl">
          {inKtDash ? <KtDashScreen /> : (
            <>
              {screen === 'teams' && <TeamsScreen />}
              {screen === 'rosters' && <RostersScreen />}
              {screen === 'game' && <GameScreen key={edition} />}
              {screen === 'rules' && <RulesScreen />}
              {screen === 'maps' && <MapsScreen />}
              {screen === 'data' && <DataScreen />}
            </>
          )}
        </div>
      </main>
      <nav className={cx('safe-bottom fixed inset-x-0 bottom-0 grid auto-cols-fr grid-flow-col border-t border-zinc-800 bg-zinc-950 md:hidden', !tabs.length && 'hidden')}>
        {tabs.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cx('flex min-h-14 flex-col items-center justify-center text-[11px] font-semibold', screen === t.id ? 'text-accent' : 'text-zinc-400')}
          >
            <span className="text-lg leading-none">{t.icon}</span>
            {t.label}
          </button>
        ))}
        {mapsLink && (
          <a href={KTDASH.maps} className="flex min-h-14 flex-col items-center justify-center text-[11px] font-semibold text-zinc-400">
            <span className="text-lg leading-none">▦</span>
            Maps
          </a>
        )}
      </nav>
      {toast && (
        <div className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm shadow-xl md:bottom-6" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
