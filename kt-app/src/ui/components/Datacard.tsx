import type {
  AnyOperative, Edition, Kt18Operative, Kt18WeaponProfile, Kt21Operative, Kt21WeaponProfile, Kt24WeaponProfile, RuleText, Weapon,
} from '../../core/types.ts';
import { ruleset } from '../../rulesets/index.ts';
import { glyphify } from '../../rulesets/kt21/gauges.ts';
import { Chip, RulesText, cx } from './ui.tsx';

function StatBar({ edition, op }: { edition: Edition; op: AnyOperative }) {
  const rs = ruleset(edition);
  return (
    <div className="flex flex-wrap gap-1">
      {rs.statColumns.map((c) => (
        <div key={c.key} className="min-w-12 rounded-md bg-zinc-950 px-2 py-1 text-center">
          <div className="text-[10px] font-semibold uppercase text-zinc-500">{c.label}</div>
          <div className="tabular font-display text-lg leading-tight text-zinc-50">{rs.formatStat(op as never, c.key)}</div>
        </div>
      ))}
    </div>
  );
}

function Th({ children, className }: { children: string; className?: string }) {
  return <th className={cx('px-1 py-1 text-left text-[11px] font-semibold uppercase text-zinc-500', className)}>{children}</th>;
}

export function WeaponTable({ edition, weapons, selected }: { edition: Edition; weapons: Weapon<unknown>[]; selected?: string[] }) {
  const shown = selected ? weapons.filter((w) => selected.includes(w.id)) : weapons;
  if (!shown.length) return null;
  const icon = (w: Weapon<unknown>) => (w.type === 'melee' ? '⚔' : '⌖');
  if (edition === 'kt18') {
    return (
      <table className="w-full text-sm">
        <thead><tr><Th>Weapon</Th><Th>Range</Th><Th>Type</Th><Th>S</Th><Th>AP</Th><Th>D</Th></tr></thead>
        <tbody>
          {(shown as Weapon<Kt18WeaponProfile>[]).flatMap((w) =>
            w.profiles.map((p, i) => (
              <tr key={`${w.id}-${i}`} className="border-t border-zinc-800 align-top">
                <td className="px-1 py-1">
                  <span className="mr-1 text-zinc-500">{icon(w)}</span>
                  {w.profiles.length > 1 && p.name ? p.name : w.name}
                  {!!w.cost && <span className="ml-1 text-xs text-zinc-500">{w.cost}pts</span>}
                  {p.abilities && <div className="text-xs text-zinc-400">{p.abilities}</div>}
                </td>
                <td className="tabular px-1">{p.range === null ? 'Melee' : `${p.range}"`}</td>
                <td className="px-1">{p.type}</td>
                <td className="tabular px-1">{p.S}</td>
                <td className="tabular px-1">{p.AP}</td>
                <td className="tabular px-1">{p.D}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    );
  }
  if (edition === 'kt21') {
    return (
      <table className="w-full text-sm">
        <thead><tr><Th>Weapon</Th><Th>A</Th><Th>BS/WS</Th><Th>D</Th><Th>Special rules</Th></tr></thead>
        <tbody>
          {(shown as Weapon<Kt21WeaponProfile>[]).flatMap((w) =>
            w.profiles.map((p, i) => (
              <tr key={`${w.id}-${i}`} className="border-t border-zinc-800 align-top">
                <td className="px-1 py-1"><span className="mr-1 text-zinc-500">{icon(w)}</span>{w.name}{p.name ? ` – ${p.name}` : ''}</td>
                <td className="tabular px-1">{p.A}</td>
                <td className="tabular px-1">{p.hit}+</td>
                <td className="tabular px-1">{p.D}/{p.DC}</td>
                <td className="px-1 text-xs text-zinc-300">{glyphify([...p.SR, ...(p.crit ?? []).map((c) => `!${c}`)].join(', ')) || '-'}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    );
  }
  return (
    <table className="w-full text-sm">
      <thead><tr><Th>Name</Th><Th>ATK</Th><Th>HIT</Th><Th>DMG</Th><Th>WR</Th></tr></thead>
      <tbody>
        {(shown as Weapon<Kt24WeaponProfile>[]).flatMap((w) =>
          w.profiles.map((p, i) => (
            <tr key={`${w.id}-${i}`} className="border-t border-zinc-800 align-top">
              <td className="px-1 py-1"><span className="mr-1 text-zinc-500">{icon(w)}</span>{w.name}{p.name ? ` (${p.name})` : ''}</td>
              <td className="tabular px-1">{p.atk || '-'}</td>
              <td className="tabular px-1">{p.hit ? `${p.hit}+` : '-'}</td>
              <td className="tabular px-1">{p.crit ? `${p.dmg}/${p.crit}` : p.atk ? '*' : '-'}</td>
              <td className="px-1 text-xs text-zinc-300">{p.wr.join(', ') || '-'}</td>
            </tr>
          )),
        )}
      </tbody>
    </table>
  );
}

/** Rules the whole kill team shares, or choices not made: there when needed, out of the way otherwise. */
function FoldedRules({ title, rules }: { title: string; rules: RuleText[] }) {
  if (!rules.length) return null;
  return (
    <details>
      <summary className="cursor-pointer text-sm font-semibold text-zinc-300">
        {title}: <span className="font-normal text-zinc-400">{rules.map((r) => r.name).join(', ')}</span>
      </summary>
      <div className="mt-2 space-y-2 border-l border-zinc-800 pl-3">
        {rules.map((r) => (
          <div key={r.id}>
            <div className="text-sm font-semibold text-zinc-100">{r.name}</div>
            <RulesText text={r.text} />
          </div>
        ))}
      </div>
    </details>
  );
}

export function Datacard(props: {
  edition: Edition;
  op: AnyOperative;
  selectedWeapons?: string[];
  /** KT24 options chosen for this operative. */
  selectedOptions?: string[];
  title?: string;
  onEdit?: () => void;
  compact?: boolean;
}) {
  const { op, edition } = props;
  const k18 = edition === 'kt18' ? (op as Kt18Operative) : undefined;
  const k21 = edition === 'kt21' ? (op as Kt21Operative) : undefined;
  const chosen = op.options?.filter((o) => props.selectedOptions?.includes(o.id)) ?? [];
  const open = op.options?.filter((o) => !chosen.includes(o)) ?? [];
  return (
    <article className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-800 bg-zinc-950/60 p-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl uppercase leading-tight text-zinc-50">{props.title ?? op.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            {k18?.cost !== undefined && <Chip tone="accent">{k18.cost} pts</Chip>}
            {op.max && <Chip>max {op.max}</Chip>}
            {op.baseSize && <Chip>⌀{op.baseSize}mm</Chip>}
            {op.needsReview && <Chip tone="warn" title="Read from card images by OCR">Check vs card</Chip>}
            {props.onEdit && (
              <button type="button" onClick={props.onEdit} className="text-xs font-semibold text-accent hover:underline">Edit</button>
            )}
          </div>
        </div>
        <StatBar edition={edition} op={op} />
      </header>
      <div className="space-y-3 p-3">
        {op.notes && <p className="rounded-md bg-yellow-900/30 px-2 py-1 text-xs text-yellow-200">{op.notes}</p>}
        <WeaponTable edition={edition} weapons={op.weapons as Weapon<unknown>[]} selected={props.selectedWeapons} />
        {!props.compact &&
          [...op.abilities.filter((a) => a.kind !== 'rule'), ...chosen].map((a) => (
            <div key={a.id}>
              <div className="text-sm font-semibold text-zinc-100">
                {a.name || 'Rule'}
                {a.kind === 'action' && <span className="ml-1 text-xs text-accent">{a.ap ?? 1}AP</span>}
              </div>
              <RulesText text={a.text} />
            </div>
          ))}
        {!props.compact && <FoldedRules title="Faction rules" rules={op.abilities.filter((a) => a.kind === 'rule')} />}
        {!props.compact && <FoldedRules title={chosen.length ? 'Other options' : 'Options'} rules={open} />}
        {k18?.specialisms?.length ? <div className="text-xs text-zinc-400">Specialisms: {k18.specialisms.join(', ')}</div> : null}
        {k21?.specialisms?.length ? <div className="text-xs text-zinc-400">Specialisms: {k21.specialisms.join(', ')}</div> : null}
        <div className="text-[11px] uppercase tracking-wide text-zinc-500">{op.keywords.join(', ')}</div>
      </div>
    </article>
  );
}

