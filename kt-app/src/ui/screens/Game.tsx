import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../core/db.ts';
import { log, newMatch, updateOperative, updateSide } from '../../core/match.ts';
import type { AnyKillTeam, AnyOperative, Edition, Kt18Operative, MatchOperative, MatchState, Roster } from '../../core/types.ts';
import { loadTeam } from '../../data/packs.ts';
import { ruleset } from '../../rulesets/index.ts';
import { kt18BrokenCheck, kt18ResolveInjury } from '../../rulesets/kt18/index.ts';
import { kt24SetInitiative } from '../../rulesets/kt24/game.ts';
import { useApp } from '../../store/appStore.ts';
import { useMatch } from '../../store/matchStore.ts';
import { Calculator } from '../components/Calculator.tsx';
import { Datacard } from '../components/Datacard.tsx';
import { Button, Card, Chip, Empty, Modal, SectionTitle, Select, Stepper, TextInput, cx } from '../components/ui.tsx';

export function GameScreen() {
  const match = useMatch((s) => s.match);
  return match ? <Tracker match={match} /> : <GameSetup />;
}

function GameSetup() {
  const edition = useApp((s) => s.edition);
  const notify = useApp((s) => s.notify);
  const rosters = useLiveQuery(() => db.rosters.where('edition').equals(edition).toArray(), [edition]) ?? [];
  const matches = useLiveQuery(() => db.matches.where('edition').equals(edition).reverse().sortBy('updatedAt'), [edition]) ?? [];
  const { start, load } = useMatch();
  const openRosterId = useApp((s) => s.rosterId);
  const [pickedA, setA] = useState<string | null>(null);
  const [b, setB] = useState('');
  // Until you choose: the roster you had open, else the first one. "None" stays a real choice.
  const a = pickedA ?? (rosters.find((r) => r.id === openRosterId) ?? rosters[0])?.id ?? '';
  const [names, setNames] = useState(['Player 1', 'Player 2']);
  const begin = async () => {
    const rs = ruleset(edition);
    const picked: (Roster | undefined)[] = [rosters.find((r) => r.id === a), rosters.find((r) => r.id === b)];
    const teams = (await Promise.all(picked.map(async (r) => (await loadTeam(r?.packId, r?.teamId)).team))) as [AnyKillTeam | undefined, AnyKillTeam | undefined];
    const missing = picked.find((r, i) => r && !teams[i]);
    if (missing) return notify(`The kill team for ${missing.name} isn't loaded. Load its data in the Data tab first.`);
    let m = newMatch(edition, picked.map((r) => r?.name ?? 'Opponent').join(' vs '), rs.phases);
    const ops: MatchOperative[] = [];
    picked.forEach((r, i) => {
      if (r && teams[i]) ops.push(...rs.matchOperatives(r, teams[i]!, i as 0 | 1));
    });
    m = { ...m, operatives: ops };
    for (const side of [0, 1] as const) m = updateSide(m, side, (s) => ({
      ...s, name: names[side] || s.name, rosterId: picked[side]?.id, packId: picked[side]?.packId, teamId: picked[side]?.teamId,
    }));
    m = rs.startMatch(m, teams);
    await start(m);
    notify(`Game started. Set up, then tap Begin battle to start ${rs.turnLabel.toLowerCase()} 1.`);
  };
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-display text-xl uppercase">New game</h2>
        {!rosters.length && <p className="mt-2 text-sm text-zinc-400">Build a roster first (Rosters tab). You can still track an untracked opponent.</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <TextInput label="You" value={names[0]} onChange={(v) => setNames([v, names[1]])} />
            <Select label="Your roster" value={a} onChange={setA} options={[{ value: '', label: '— none —' }, ...rosters.map((r) => ({ value: r.id, label: r.name }))]} />
          </div>
          <div className="space-y-2">
            <TextInput label="Opponent" value={names[1]} onChange={(v) => setNames([names[0], v])} />
            <Select label="Opponent roster (optional)" value={b} onChange={setB} options={[{ value: '', label: '— not tracked —' }, ...rosters.map((r) => ({ value: r.id, label: r.name }))]} />
          </div>
        </div>
        <Button kind="primary" className="mt-3" onClick={begin}>Start game</Button>
      </Card>
      <SectionTitle>Resume</SectionTitle>
      {!matches.length && <Empty>No saved games for this edition.</Empty>}
      <div className="grid gap-2 sm:grid-cols-2">
        {matches.map((m) => (
          <Card key={m.id} onClick={() => load(m.id)}>
            <div className="font-semibold">{m.title}</div>
            <div className="text-xs text-zinc-400">
              {m.finished ? 'Finished' : m.turn === 0 ? 'Setup' : `${ruleset(m.edition).turnLabel} ${m.turn} · ${m.phase}`} · {m.updatedAt.slice(0, 16).replace('T', ' ')}
            </div>
            <div className="mt-1 text-sm">{m.sides[0].name} {ruleset(m.edition).totalVp(m, 0)} – {ruleset(m.edition).totalVp(m, 1)} {m.sides[1].name}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function useMatchTeams(match: MatchState): [AnyKillTeam | undefined, AnyKillTeam | undefined] {
  const data = useLiveQuery(async () => {
    const out: (AnyKillTeam | undefined)[] = [];
    for (const s of match.sides) {
      // Games saved before the kill team was stored with them: look it up through the roster.
      const from = s.teamId ? s : s.rosterId ? await db.rosters.get(s.rosterId) : undefined;
      out.push((await loadTeam(from?.packId, from?.teamId)).team);
    }
    return out as [AnyKillTeam | undefined, AnyKillTeam | undefined];
  }, [match.id]);
  return data ?? [undefined, undefined];
}

function Tracker({ match }: { match: MatchState }) {
  const { apply, undo, redo, past, future, close } = useMatch();
  const teams = useMatchTeams(match);
  const rs = ruleset(match.edition);
  const [calc, setCalc] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const setInitiative = (side: 0 | 1) =>
    apply((m) => (m.edition === 'kt24' ? kt24SetInitiative(m, side) : log({ ...m, initiative: side }, `${m.sides[side].name} has initiative`)));
  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 -mx-3 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <div className="font-display text-xl uppercase leading-tight">
              {match.finished ? 'Battle over' : match.turn === 0 ? 'Setup' : `${rs.turnLabel} ${match.turn}`}
              {!match.finished && match.turn > 0 && <span className="ml-2 text-accent">{match.phase}</span>}
            </div>
            <div className="text-xs text-zinc-400">{match.title}</div>
          </div>
          <Button onClick={undo} disabled={!past.length} title="Undo">↶</Button>
          <Button onClick={redo} disabled={!future.length} title="Redo">↷</Button>
          <Button onClick={() => setCalc(true)}>Dice calc</Button>
          {!match.finished && <Button kind="primary" onClick={() => apply((m) => rs.nextPhase(m))}>{match.turn === 0 ? 'Begin battle' : 'Next phase →'}</Button>}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-400">Initiative:</span>
          {([0, 1] as const).map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setInitiative(s)}
              className={cx('min-h-9 rounded-md px-3 font-semibold', match.initiative === s ? 'bg-accent text-black' : 'bg-zinc-800 text-zinc-300')}
            >
              {match.sides[s].name}
            </button>
          ))}
          {match.edition === 'kt24' && match.turn >= 2 && match.initiative === null && <Chip tone="warn">Set initiative to gain CP</Chip>}
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {([0, 1] as const).map((side) => (
          <SidePanel key={side} match={match} side={side} team={teams[side]} />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setShowLog(!showLog)}>{showLog ? 'Hide log' : 'Show log'}</Button>
        {!match.finished && <Button onClick={() => apply((m) => log({ ...m, finished: true }, 'Battle ended'))}>End battle</Button>}
        <Button kind="ghost" onClick={close}>Close game</Button>
      </div>
      {showLog && (
        <ol className="max-h-64 overflow-y-auto rounded-lg border border-zinc-800 p-2 text-xs text-zinc-400">
          {[...match.log].reverse().map((l, i) => <li key={i}>{l.turn ? `${rs.turnLabel} ${l.turn}` : 'Setup'} · {l.msg}</li>)}
        </ol>
      )}
      {calc && <Modal title="Dice calculator" onClose={() => setCalc(false)} wide><Calculator edition={match.edition} /></Modal>}
    </div>
  );
}

function SidePanel({ match, side, team }: { match: MatchState; side: 0 | 1; team?: AnyKillTeam }) {
  const apply = useMatch((s) => s.apply);
  const rs = ruleset(match.edition);
  const s = match.sides[side];
  const ops = match.operatives.filter((o) => o.side === side);
  const derived = rs.derivedVp?.(match, side);
  const setVp = (key: string, v: number) => apply((m) => updateSide(m, side, (x) => ({ ...x, vp: { ...x.vp, [key]: v } })));
  const spendPloy = (id: string, name: string, cp: number) =>
    apply((m) => log(updateSide(m, side, (x) => ({ ...x, cp: Math.max(0, x.cp - cp), ployUsage: { ...x.ployUsage, [id]: m.turn } })), `${sideName(m, side)} used ${name} (${cp} CP)`));
  const typeOf = (id: string) => (team?.operatives as AnyOperative[] | undefined)?.find((o) => o.id === id);
  const broken = match.edition === 'kt18' ? kt18BrokenCheck(match, side, (o) => (typeOf(o.typeId) as Kt18Operative | undefined)?.stats.Ld ?? 0) : undefined;
  return (
    <section className={cx('rounded-xl border p-3', match.initiative === side ? 'border-accent/60' : 'border-zinc-800')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {/* Saved when you leave the box, so renaming a player is one undo step */}
          <input
            key={s.name}
            aria-label="Player name"
            defaultValue={s.name}
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== s.name) apply((m) => updateSide(m, side, (x) => ({ ...x, name }))); }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            className="bg-transparent font-display text-xl uppercase outline-none"
          />
          <div className="text-xs text-zinc-400">{s.teamName ?? 'Untracked team'}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase text-zinc-500">VP</div>
          <div className="tabular font-display text-4xl text-accent">{rs.totalVp(match, side)}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <Stepper size="lg" label="CP" value={s.cp} onChange={(v) => apply((m) => updateSide(m, side, (x) => ({ ...x, cp: v })))} />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rs.vpCategories.map((c) => (
          <Stepper key={c.key} label={c.label} value={s.vp[c.key] ?? 0} max={c.max ?? 99} onChange={(v) => setVp(c.key, v)} />
        ))}
      </div>
      {match.edition === 'kt24' && derived && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <Chip tone="accent">Kill grade {derived.killGrade} → {derived.kill} VP</Chip>
          {!match.sides[1 - side].startingOperatives && (
            <Stepper label="Kill grade (manual)" value={s.vp.killManual ?? 0} max={5} onChange={(v) => setVp('killManual', v)} />
          )}
          <Select
            value={s.primaryOp ?? ''}
            onChange={(v) => apply((m) => updateSide(m, side, (x) => ({ ...x, primaryOp: (v || undefined) as typeof x.primaryOp })))}
            options={[{ value: '', label: 'Primary op: secret' }, { value: 'crit', label: 'Primary: Crit Op' }, { value: 'tac', label: 'Primary: Tac Op' }, { value: 'kill', label: 'Primary: Kill Op' }]}
          />
          {s.primaryOp && <Chip>{match.finished ? `+${derived.primary} primary` : `+${derived.primary} at end`}</Chip>}
        </div>
      )}
      {broken && (broken.kind !== 'none' || s.broken) && (
        <div className={cx('mt-2 rounded-md p-2 text-sm', broken.kind === 'auto' || s.broken ? 'bg-red-950 text-red-200' : 'bg-yellow-950 text-yellow-200')}>
          {s.broken
            ? 'This kill team is broken.'
            : broken.kind === 'auto'
            ? 'Every model is flesh-wounded, shaken or out of action: the kill team is broken.'
            : `Broken test: ${broken.affected}/${broken.total} models affected. Roll 2D6; above ${broken.target} means broken.`}
          <label className="ml-2 inline-flex items-center gap-1">
            <input type="checkbox" checked={!!s.broken} onChange={(e) => apply((m) => updateSide(m, side, (x) => ({ ...x, broken: e.target.checked })))} /> Broken
          </label>
        </div>
      )}
      {team && team.ploys.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-semibold uppercase text-zinc-400">Ploys</summary>
          <div className="mt-1 flex flex-wrap gap-1">
            {team.ploys.map((p) => {
              const used = s.ployUsage[p.id] === match.turn && match.turn > 0;
              return (
                <button
                  type="button"
                  key={p.id}
                  title={p.text}
                  disabled={used || s.cp < p.cp}
                  onClick={() => spendPloy(p.id, p.name, p.cp)}
                  className={cx('min-h-9 rounded-md px-2 text-sm', used ? 'bg-zinc-900 text-zinc-600 line-through' : 'bg-zinc-800 hover:bg-zinc-700', s.cp < p.cp && !used && 'opacity-40')}
                >
                  {p.name} · {p.cp}CP
                </button>
              );
            })}
          </div>
        </details>
      )}
      <div className="mt-3 space-y-2">
        {ops.length === 0 && <p className="text-sm text-zinc-500">Operatives aren't tracked for this side.</p>}
        {ops.map((o) => <OperativeTracker key={o.uid} match={match} op={o} type={typeOf(o.typeId)} />)}
      </div>
    </section>
  );
}

function sideName(m: MatchState, side: 0 | 1) {
  return m.sides[side].name;
}

function OperativeTracker({ match, op, type }: { match: MatchState; op: MatchOperative; type?: AnyOperative }) {
  const apply = useMatch((s) => s.apply);
  const [card, setCard] = useState(false);
  const rs = ruleset(match.edition);
  const edition: Edition = match.edition;
  const badges = rs.statusBadges(op, type);
  const pct = op.maxWounds ? (op.wounds / op.maxWounds) * 100 : 0;
  const set = (fn: (o: MatchOperative) => MatchOperative) => apply((m) => updateOperative(m, op.uid, fn));
  return (
    <div className={cx('rounded-lg border p-2', op.incapacitated ? 'border-zinc-900 bg-zinc-950 opacity-50' : op.activated ? 'border-zinc-800 bg-zinc-900/40' : 'border-zinc-700 bg-zinc-900')}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setCard(true)} className="min-w-0 flex-1 truncate text-left font-semibold hover:text-accent">
          {op.name}
        </button>
        {badges.map((b) => <Chip key={b} tone={/Injur|Out|Incap|Shaken/.test(b) ? 'bad' : 'warn'}>{b}</Chip>)}
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded bg-zinc-800">
        <div className={cx('h-full', pct > 50 ? 'bg-green-500' : pct > 0 ? 'bg-yellow-500' : 'bg-red-600')} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => apply((m) => rs.applyDamage(m, op.uid, 1))} className="h-10 w-10 rounded-lg bg-red-900/70 text-xl font-bold">−</button>
          <span className="tabular min-w-14 text-center font-display text-2xl">{op.wounds}<span className="text-sm text-zinc-500">/{op.maxWounds}</span></span>
          <button type="button" onClick={() => apply((m) => rs.applyDamage(m, op.uid, -1))} className="h-10 w-10 rounded-lg bg-green-900/60 text-xl font-bold">+</button>
        </div>
        {[2, 3, 4].map((d) => (
          <button type="button" key={d} onClick={() => apply((m) => rs.applyDamage(m, op.uid, d))} className="h-10 rounded-lg bg-zinc-800 px-2 text-sm">−{d}</button>
        ))}
        {(edition === 'kt21' || edition === 'kt24') && (
          <button
            type="button"
            onClick={() => set((o) => ({ ...o, order: o.order === 'engage' ? 'conceal' : 'engage' }))}
            className={cx('h-10 rounded-lg px-3 text-sm font-semibold', op.order === 'engage' ? 'bg-orange-700 text-white' : 'bg-sky-900 text-sky-100')}
          >
            {op.order === 'engage' ? 'Engage' : 'Conceal'}
          </button>
        )}
        <button
          type="button"
          onClick={() => set((o) => ({ ...o, activated: !o.activated }))}
          className={cx('h-10 rounded-lg px-3 text-sm font-semibold', op.activated ? 'bg-zinc-700 text-zinc-300' : 'bg-zinc-800 text-white ring-1 ring-zinc-600')}
        >
          {edition === 'kt18' ? (op.activated ? 'Acted' : 'To act') : op.activated ? 'Expended' : 'Ready'}
        </button>
        {edition === 'kt24' && op.activated && !op.incapacitated && (
          <button type="button" onClick={() => set((o) => ({ ...o, counteracted: !o.counteracted }))} className={cx('h-10 rounded-lg px-3 text-sm', op.counteracted ? 'bg-zinc-700' : 'bg-zinc-800')}>
            {op.counteracted ? 'Counteracted' : 'Counteract'}
          </button>
        )}
        {edition === 'kt18' && (
          <>
            <button type="button" onClick={() => set((o) => ({ ...o, shaken: !o.shaken }))} className={cx('h-10 rounded-lg px-3 text-sm', op.shaken ? 'bg-yellow-700' : 'bg-zinc-800')}>Shaken</button>
            <button type="button" onClick={() => set((o) => ({ ...o, readied: !o.readied }))} className={cx('h-10 rounded-lg px-3 text-sm', op.readied ? 'bg-sky-800' : 'bg-zinc-800')}>Readied</button>
            {op.wounds === 0 && !op.incapacitated && (
              <>
                <Button onClick={() => apply((m) => kt18ResolveInjury(m, op.uid, 'flesh'))}>Flesh wound</Button>
                <Button kind="danger" onClick={() => apply((m) => kt18ResolveInjury(m, op.uid, 'ooa'))}>Out of action</Button>
              </>
            )}
          </>
        )}
      </div>
      {card && type && (
        <Modal title={op.name} onClose={() => setCard(false)} wide>
          <Datacard edition={edition} op={type} title={op.name} />
        </Modal>
      )}
    </div>
  );
}
