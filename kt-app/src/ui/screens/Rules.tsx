// KTDash's Rules page (../css/rules.css) with this app's own short summaries, and the dice calculator.
import { useMemo, useState } from 'react';
import type { Edition } from '../../core/types.ts';
import { ruleset } from '../../rulesets/index.ts';
import { HOSTED, KTDASH } from '../../site.ts';
import { routeHref } from '../../store/route.ts';
import { Calculator } from '../components/Calculator.tsx';
import { Button, Icon, TitleBar } from '../components/ui.tsx';
import { useTitle } from '../hooks.ts';

const ICONS: Record<string, string> = {
  roster: 'users', sequence: 'sync-alt', orders: 'flag', shooting: 'crosshairs', 'weapon-rules': 'fire', scoring: 'trophy', injury: 'heartbeat', morale: 'skull', cp: 'coins',
};

export function RulesScreen({ edition }: { edition: Edition }) {
  const all = ruleset(edition).rules;
  const [q, setQ] = useState('');
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState(0); // counts Expand All, also for sections folded during a search
  useTitle('Rules');
  const n = q.trim().toLowerCase();
  const sections = useMemo(
    () => all.map((s) => ({ ...s, items: s.items.filter((i) => `${i.term} ${i.text}`.toLowerCase().includes(n)) })).filter((s) => s.items.length),
    [all, n],
  );
  const jump = (id: string) => {
    setClosed((c) => new Set([...c].filter((x) => x !== id)));
    const section = document.getElementById(id) as HTMLDetailsElement | null;
    if (!section) return;
    section.open = true; // it may have been folded during a search
    section.scrollIntoView();
  };
  return (
    <>
      <TitleBar icon="book">Rules</TitleBar>
      <div className="container rules-page">
        <div className="rules-toolbar noprint">
          <input id="rulesSearch" className="form-control form-control-sm" type="search" placeholder="Search the rules" aria-label="Search the rules" value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="rules-buttons">
            <Button small onClick={() => { setClosed(new Set()); setExpanded(expanded + 1); }}><Icon name="expand-alt" /> Expand All</Button>
            <Button small onClick={() => setClosed(new Set(all.map((s) => s.id)))}><Icon name="compress-alt" /> Collapse All</Button>
          </span>
        </div>
        <nav className="rules-toc noprint" aria-label="Sections">
          {sections.map((s) => <button key={s.id} type="button" className="rtoc-link" onClick={() => jump(s.id)}><Icon name={ICONS[s.id] ?? 'book'} /> {s.title}</button>)}
          <a className="rtoc-link" href={routeHref({ edition, page: 'dice' })}><Icon name="dice-d6" /> Dice Calculator</a>
        </nav>
        <p className="small greytext">
          Short summaries written for this app, so the edition's mechanics never mix. Your rulebook, FAQs and balance dataslates take precedence.
        </p>
        {!sections.length && <p>No rules match “{q}”.</p>}
        {sections.map((s) => (
          <details
            key={`${s.id}/${!!n}/${expanded}`} id={s.id} className="rsection" open={!!n || !closed.has(s.id)}
            onToggle={(e) => {
              const open = e.currentTarget.open;
              if (!n && open === closed.has(s.id)) setClosed((c) => { const next = new Set(c); if (open) next.delete(s.id); else next.add(s.id); return next; });
            }}
          >
            <summary className="rsection-head"><Icon name={ICONS[s.id] ?? 'book'} /> {s.title} <span className="rcount">{s.items.length}</span></summary>
            <div className="rsection-body">
              <div className="rtable">
                {s.items.map((i) => (
                  <div key={i.term} className="rrow"><div className="rname">{i.term}</div><div className="rdesc">{i.text}</div></div>
                ))}
              </div>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}

export function DiceScreen({ edition }: { edition: Edition }) {
  useTitle('Dice Calculator');
  return (
    <>
      <TitleBar icon="dice-d6">Dice Calculator</TitleBar>
      <div className="container">
        {HOSTED && edition === 'kt21' && (
          <p className="pt-2">
            Shooting and fighting odds with the KT21 weapon rules. Everything else for Kill Team 2021 is on the KTDash pages:{' '}
            <a href={KTDASH.factions}>Factions</a>, <a href={KTDASH.rosters}>My Rosters</a>, <a href={KTDASH.dashboard}>Dashboard</a> and <a href={KTDASH.rules}>Rules</a>.
          </p>
        )}
        <div className="pt-2" style={{ maxWidth: 720 }}><Calculator edition={edition} /></div>
      </div>
    </>
  );
}
