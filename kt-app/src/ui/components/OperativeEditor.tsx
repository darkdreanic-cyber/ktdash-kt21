// Edit a datacard (stats, weapon profiles, notes). Saved as a local override; the imported pack is untouched.
import { useState } from 'react';
import { db } from '../../core/db.ts';
import type { AnyOperative, Edition, Kt21Stats, MoveShape, Weapon } from '../../core/types.ts';
import { overrideId, saveOverride } from '../../data/packs.ts';
import { SHAPE_GLYPH, SHAPE_INCHES } from '../../rulesets/kt21/gauges.ts';
import { useApp } from '../../store/appStore.ts';
import { Button, Modal, Select, TextInput } from './ui.tsx';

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
    <label className={`flex flex-col text-[11px] uppercase text-zinc-500 ${kind === 'number' ? 'w-20' : kind === 'list' ? 'min-w-48 flex-1' : 'min-w-24'}`}>
      {k}
      <input
        inputMode={kind === 'number' ? 'numeric' : undefined}
        aria-invalid={!ok}
        title={ok ? undefined : 'Needs a whole number; the last valid value is kept'}
        value={text}
        onChange={(e) => change(e.target.value)}
        className={`min-h-9 rounded-md border bg-zinc-950 px-2 text-sm text-zinc-100 ${ok ? 'border-zinc-700' : 'border-red-500'}`}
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
      <Select label="SHAPE" value={stats.mShape} onChange={(s) => set(stats.mCount, s)} options={SHAPES} />
    </>
  );
}

export function OperativeEditor(props: { edition: Edition; packId: string; teamId: string; op: AnyOperative; onClose: () => void }) {
  const notify = useApp((s) => s.notify);
  const [op, setOp] = useState<AnyOperative>(() => structuredClone(props.op));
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
    await db.overrides.delete(overrideId(props.packId, props.teamId, op.id));
    notify(`Reverted ${op.name} to the imported card`);
    props.onClose();
  };
  const statFields = Object.entries(op.stats).filter(([k]) => props.edition !== 'kt21' || !['M', 'mShape', 'mCount'].includes(k));
  return (
    <Modal title={`Edit ${props.op.name}`} onClose={props.onClose} wide>
      <div className="space-y-4">
        <TextInput label="Name" value={op.name} onChange={(name) => patch({ name })} />
        <div>
          <div className="mb-1 text-xs font-semibold uppercase text-zinc-400">Stats</div>
          <div className="flex flex-wrap gap-2">
            {props.edition === 'kt21' && <MoveInput stats={op.stats as Kt21Stats} onChange={setStats} />}
            {statFields.map(([k, v]) => (
              <FieldInput key={k} k={k} v={v} onChange={(nv) => setStats({ [k]: nv })} />
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase text-zinc-400">Weapons</div>
          {weapons.map((w, wi) => (
            <div key={w.id} className="rounded-lg border border-zinc-800 p-2">
              <TextInput value={w.name} onChange={(name) => setWeapon(wi, (x) => ({ ...x, name }))} />
              {w.profiles.map((p, pi) => (
                <div key={pi} className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(p).map(([k, v]) => (
                    <FieldInput key={k} k={k} v={v} onChange={(nv) => setProfile(wi, pi, k, nv)} />
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
        <TextInput label="Notes" value={op.notes ?? ''} onChange={(notes) => patch({ notes })} />
        <div className="flex flex-wrap gap-2">
          <Button kind="primary" onClick={() => save(true)}>Save and mark checked</Button>
          <Button onClick={() => save(false)}>Save</Button>
          <Button kind="danger" onClick={revert}>Revert to imported</Button>
        </div>
      </div>
    </Modal>
  );
}
