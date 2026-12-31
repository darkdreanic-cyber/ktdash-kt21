// What only one edition has on the Dashboard, each drawn by its own panel. What every edition can answer is asked of its ruleset instead.
import { setBroken, setPrimaryOp, toggleFlag, type OperativeFlag } from '../../core/match.ts';
import type { AnyKillTeam, AnyOperative, Kt18Operative, MatchOperative, MatchState } from '../../core/types.ts';
import { kt18BrokenCheck, kt18ResolveInjury } from '../../rulesets/kt18/index.ts';
import { kt24CountedGrade, kt24SetKillGrade } from '../../rulesets/kt24/game.ts';
import { kt24 } from '../../rulesets/kt24/index.ts';
import { useMatch } from '../../store/matchStore.ts';
import { Badge, Button, Icon, Pulse, Select, Stepper, cx } from '../components/ui.tsx';

type Side = 0 | 1;

/** Kill Op, the Kill Grade behind it, and the primary op with what it is worth. */
export function Kt24KillOp({ match, side }: { match: MatchState; side: Side }) {
  const apply = useMatch((x) => x.apply);
  const s = match.sides[side];
  const derived = kt24.derivedVp!(match, side);
  const counted = kt24CountedGrade(match, side);
  return (
    <>
      <span className="h5 cinzel m-0 text-nowrap kt-words">Kill Op <Pulse key={side} value={derived.kill} /></span>
      <span className="h5 cinzel m-0 kt-words">
        Kill Grade <Stepper key={side} game label="Kill grade" value={derived.killGrade} max={5} onChange={(v) => apply((m) => kt24SetKillGrade(m, side, v))} />
        {derived.killGrade !== counted && <small style={{ textTransform: 'none' }}> (counted {counted})</small>}
      </span>
      <Select
        label="Primary op" hideLabel value={s.primaryOp ?? ''}
        onChange={(v) => apply((m) => setPrimaryOp(m, side, (v || undefined) as typeof s.primaryOp))}
        options={[{ value: '', label: 'Primary op: secret' }, { value: 'crit', label: 'Primary: Crit Op' }, { value: 'tac', label: 'Primary: Tac Op' }, { value: 'kill', label: 'Primary: Kill Op' }]}
      />
      {s.primaryOp && <Badge>{match.finished ? `+${derived.primary} VP` : `+${derived.primary} VP at the end`}</Badge>}
    </>
  );
}

/** The Broken test, once a model is affected, and the tick that stores how it went. */
export function Kt18Broken({ match, side, team }: { match: MatchState; side: Side; team?: AnyKillTeam }) {
  const apply = useMatch((x) => x.apply);
  const s = match.sides[side];
  const ldOf = (o: MatchOperative) => ((team?.operatives as AnyOperative[] | undefined)?.find((t) => t.id === o.typeId) as Kt18Operative | undefined)?.stats.Ld ?? 0;
  const broken = kt18BrokenCheck(match, side, ldOf);
  if (broken.kind === 'none' && !s.broken) return null;
  return (
    <div className="p-1">
      <Icon name="exclamation-triangle" className={broken.kind === 'auto' || s.broken ? 'text-danger' : 'text-warning'} />{' '}
      {s.broken
        ? 'This kill team is broken.'
        : broken.kind === 'auto'
        ? 'Every model is flesh-wounded, shaken or out of action: the kill team is broken.'
        : `Broken test: ${broken.affected}/${broken.total} models affected. Roll 2D6; above ${broken.target} means broken.`}{' '}
      <label className="pointer"><input type="checkbox" checked={!!s.broken} onChange={(e) => { const v = e.target.checked; apply((m) => setBroken(m, side, v)); }} /> Broken</label>
    </div>
  );
}

/** A button that stays pressed while its flag stands on the card. */
function Flag({ op, flag, label }: { op: MatchOperative; flag: OperativeFlag; label: string }) {
  const apply = useMatch((x) => x.apply);
  return <button type="button" aria-pressed={!!op[flag]} className={cx('btn', op[flag] ? 'btn-primary' : 'btn-secondary')} onClick={() => apply((m) => toggleFlag(m, op.uid, flag))}>{label}</button>;
}

/** Counteract: only for one that is activated. */
export function Kt24Counteract({ op }: { op: MatchOperative }) {
  return op.activated ? <div className="d-flex kt-even"><Flag op={op} flag="counteracted" label={op.counteracted ? 'Counteracted' : 'Counteract'} /></div> : null;
}

/** Shaken and Readied. The Dashboard draws the badges between this row and Kt18Injury. */
export function Kt18Flags({ op }: { op: MatchOperative }) {
  return <div className="d-flex gap-2 kt-even"><Flag op={op} flag="shaken" label="Shaken" /><Flag op={op} flag="readied" label="Readied" /></div>;
}

/** How the Injury roll at 0 Wounds ended. */
export function Kt18Injury({ op }: { op: MatchOperative }) {
  const apply = useMatch((x) => x.apply);
  if (op.wounds !== 0) return null;
  return (
    <div className="d-flex gap-2 kt-even">
      <Button onClick={() => apply((m) => kt18ResolveInjury(m, op.uid, 'flesh'))}>Flesh Wound</Button>
      <Button kind="danger" onClick={() => apply((m) => kt18ResolveInjury(m, op.uid, 'ooa'))}>Out of Action</Button>
    </div>
  );
}
