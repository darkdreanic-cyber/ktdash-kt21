// Kill Team 2021 on the published site: KTDash is the place for it, plus the one tool KTDash doesn't have.
import { KTDASH } from '../../site.ts';
import { Calculator } from '../components/Calculator.tsx';
import { SectionTitle } from '../components/ui.tsx';

const PAGES = [
  { href: KTDASH.factions, name: 'Factions', text: 'Kill teams, datacards, ploys and equipment' },
  { href: KTDASH.rosters, name: 'My Rosters', text: 'Build, print and share rosters' },
  { href: KTDASH.dashboard, name: 'Dashboard', text: 'Play a game' },
  { href: KTDASH.maps, name: 'Maps', text: 'Killzone maps with measuring tools' },
  { href: KTDASH.rules, name: 'Rules', text: 'Searchable rules reference' },
];

export function KtDashScreen() {
  return (
    <div>
      <p className="text-sm text-zinc-300">Kill Team 2021 is on the KTDash pages of this site. Your KT21 rosters and games are saved there.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PAGES.map((p) => (
          <a key={p.name} href={p.href} className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 hover:border-zinc-600">
            <div className="font-display text-lg uppercase text-accent">{p.name}</div>
            <div className="text-sm text-zinc-400">{p.text}</div>
          </a>
        ))}
      </div>
      <SectionTitle>KT21 dice calculator</SectionTitle>
      <Calculator edition="kt21" />
    </div>
  );
}
