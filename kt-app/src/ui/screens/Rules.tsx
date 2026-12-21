import { useMemo, useState } from 'react';
import { ruleset } from '../../rulesets/index.ts';
import { useApp } from '../../store/appStore.ts';
import { Calculator } from '../components/Calculator.tsx';
import { Card, Empty, SectionTitle, Tabs, TextInput } from '../components/ui.tsx';

export function RulesScreen() {
  const edition = useApp((s) => s.edition);
  const [tab, setTab] = useState<'rules' | 'calc'>('rules');
  const [q, setQ] = useState('');
  const sections = useMemo(() => {
    const rs = ruleset(edition).rules;
    if (!q) return rs;
    const n = q.toLowerCase();
    return rs
      .map((s) => ({ ...s, items: s.items.filter((i) => `${i.term} ${i.text}`.toLowerCase().includes(n)) }))
      .filter((s) => s.items.length);
  }, [edition, q]);
  return (
    <div>
      <Tabs value={tab} onChange={setTab} options={[{ value: 'rules', label: 'Rules reference' }, { value: 'calc', label: 'Dice calculator' }]} />
      {tab === 'calc' ? (
        <div className="mt-3"><Calculator edition={edition} /></div>
      ) : (
        <div className="mt-3">
          <TextInput value={q} onChange={setQ} placeholder="Search rules" />
          <p className="mt-2 text-xs text-zinc-500">
            Short summaries written for this app, so the edition's mechanics never mix. Your rulebook, FAQs and balance dataslates take precedence.
          </p>
          {!sections.length && <div className="mt-3"><Empty>No rules match “{q}”.</Empty></div>}
          {sections.map((s) => (
            <section key={s.id}>
              <SectionTitle>{s.title}</SectionTitle>
              <div className="grid gap-2 md:grid-cols-2">
                {s.items.map((i) => (
                  <Card key={i.term}>
                    <div className="font-semibold text-zinc-100">{i.term}</div>
                    <p className="text-sm text-zinc-300">{i.text}</p>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
