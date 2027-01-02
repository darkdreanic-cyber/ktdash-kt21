// Edit a datacard (stats, weapon profiles, notes). Saved as a local override; the imported pack is untouched.
import { useState } from 'react';
import { db } from '../../core/db.ts';
import type { AnyOperative, Edition, Kt21Stats, MoveShape, Weapon } from '../../core/types.ts';
import { overrideId, saveOverride } from '../../data/packs.ts';
import { SHAPE_GLYPH, SHAPE_INCHES } from '../../rulesets/kt21/gauges.ts';
import { useApp } from '../../store/appStore.ts';
import { Button, Modal, Select, TextInput, ask, cx } from './ui.tsx';

type Profile = Record<string, unknown>;

const SHAPES = (Object.keys(SHAPE_INCHES) as MoveShape[]).map((s) => ({ value: s, label: `${SHAPE_GLYPH[s]} ${SHAPE_INCHES[s]}"` }));

/** A box for one value. It keeps the text as typed and passes on a value only when the text is one. */
function FieldInput({ k, v, onChange }: { k: string; v: unknown; onChange: (v: unknown) => void }) {
  const isList = Array.isArray(v);
  const [kind] = useState(isList ? 'list' : typeof v === 'number' || v === null ? 'number' : 'text');
  const [text, setText] = useState(isList ? v.join(', ') : String(v ?? ''));
  const nullable = k === 'range'; // KT18: no range = melee
  const ok = kind !== 'number' || /^-?\d+$/.test(text.trim()) || (nullable && !text.trim());
  const change = (t: string) => {
    setText(t);
    if (kind === 'text') onChange(t);
    else if (kind === 'list') onChange(t.split(',').map((x) => x.trim()).filter(Boolean));
    else if (/^-?\d+$/.test(t.trim())) onChange(Number(t));
    else if (nullable && !t.trim()) onChange(null);
  };
  return (
    <label style={kind === 'number' ? { width: '4.5rem' } : { minWidth: '6.875rem', flex: kind === 'list' ? '1 1 13.75rem' : '1 1 6.875rem' }}>
      <span className="small greytext text-uppercase">{k}</span>
      <input
        type="text" inputMode={kind === 'number' ? 'numeric' : undefined} aria-invalid={!ok}
        title={ok ? undefined : 'Needs a whole number; the last valid value is kept'}
        className={cx('form-control form-control-sm', !ok && 'is-invalid')} value={text} onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}

/** KT21 move is a count of shapes; its value in inches follows from them. */
function MoveInput({ stats, onChange }: { stats: Kt21Stats; onChange: (s: Partial<Kt21Stats>) => void }) {
  const set = (mCount: number, mShape: MoveShape) => onChange({ mCount, mShape, M: mCount * SHAPE_INCHES[mShape] });
  return (
    <>
      <FieldInput k="move" v={stats.mCount} onChange={(n) => set(n as number, stats.mShape)} />
      <Select label="Shape" value={stats.mShape} onChange={(s) => set(stats.mCount, s)} options={SHAPES} />
    </>
  );
}

export function OperativeEditor(props: { edition: Edition; packId: string; teamId: string; op: AnyOperative; onClose: () => void }) {
  const notify = useApp((s) => s.notify);
  const [op, setOp] = useState<AnyOperative>(() => structuredClone(props.op));
  const [first] = useState(op);
  const patch = (p: object) => setOp((o) => ({ ...o, ...p }) as AnyOperative);
  const setStats = (s: object) => setOp((o) => ({ ...o, stats: { ...o.stats, ...s } }) as AnyOperative);
  const weapons = op.weapons as unknown as Weapon<Profile>[];
  const setWeapon = (wi: number, fn: (w: Weapon<Profile>) => Weapon<Profile>) =>
    setOp((o) => ({ ...o, weapons: (o.weapons as unknown as Weapon<Profile>[]).map((w, i) => (i === wi ? fn(w) : w)) }) as unknown as AnyOperative);
  const setProfile = (wi: number, pi: number, k: string, v: unknown) =>
    setWeapon(wi, (w) => ({ ...w, profiles: w.profiles.map((p, j) => (j === pi ? { ...p, [k]: v } : p)) }));
  const save = async (reviewed: boolean) => {
    await saveOverride(props.packId, props.teamId, reviewed ? { ...op, needsReview: false } : op);
    notify(`Saved ${op.name}`);
    props.onClose();
  };
  const revert = async () => {
    if (!await ask({ title: 'Take back all your corrections to this card?', yes: 'Take Back', no: 'Keep Them', danger: true })) return;
    await db.overrides.delete(overrideId(props.packId, props.teamId, op.id));
    notify(`Reverted ${op.name} to the imported card`);
    props.onClose();
  };
  const statFields = Object.entries(op.stats).filter(([k]) => props.edition !== 'kt21' || !['M', 'mShape', 'mCount'].includes(k));
  return (
    <Modal
      title={props.op.name} icon="edit" sub="Your corrections are kept on this device." onClose={props.onClose} changed={op !== first}
      footer={(
        <>
          <Button kind="danger" className="me-auto" onClick={revert}>Revert</Button>
          <Button onClick={props.onClose}>Cancel</Button>
          {props.op.needsReview && <Button onClick={() => save(true)}>Save and Mark Checked</Button>}
          <Button kind="primary" onClick={() => save(false)}>Save</Button>
        </>
      )}
    >
      <TextInput label="Name" value={op.name} onChange={(name) => patch({ name })} />
      <h6 className="line-top-light mt-3 pt-1">Stats</h6>
      <div className="d-flex flex-wrap gap-1">
        {props.edition === 'kt21' && <MoveInput stats={op.stats as Kt21Stats} onChange={setStats} />}
        {statFields.map(([k, v]: [string, unknown]) => <FieldInput key={k} k={k} v={v} onChange={(nv) => setStats({ [k]: nv })} />)}
      </div>
      <h6 className="line-top-light mt-3 pt-1">Weapons</h6>
      {weapons.map((w, wi) => (
        <div key={w.id} className="mb-3">
          <TextInput label="Weapon name" hideLabel value={w.name} onChange={(name) => setWeapon(wi, (x) => ({ ...x, name }))} />
          {/* No box for APText: it says how the page prints the number, and gives way to one typed here */}
          {w.profiles.map((p, pi) => (
            <div key={pi} className="d-flex flex-wrap gap-1">
              {Object.entries(p).filter(([k]) => k !== 'APText').map(([k, v]) => <FieldInput key={k} k={k} v={v} onChange={(nv) => setProfile(wi, pi, k, nv)} />)}
            </div>
          ))}
        </div>
      ))}
      <TextInput label="Notes" value={op.notes ?? ''} onChange={(notes) => patch({ notes })} />
    </Modal>
  );
}
