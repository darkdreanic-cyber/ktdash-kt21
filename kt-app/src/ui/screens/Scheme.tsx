// One of your colour schemes: the picker, where each zone gets its paints and recipe notes, and the painting guide.
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { db } from '../../core/db.ts';
import {
  TECHNIQUES, changed, moved, newStep, newZone, paintsOf, suggestTechnique, withPaint, type ColourScheme, type Paint, type PaintStep, type SchemeZone,
} from '../../core/paint.ts';
import type { Edition } from '../../core/types.ts';
import { paintById } from '../../data/paints/index.ts';
import { placeName } from '../../data/schemes.ts';
import { updateScheme } from '../../store/schemes.ts';
import { go, useApp } from '../../store/appStore.ts';
import { routeHref } from '../../store/route.ts';
import { ReadGuide } from '../components/CarryOn.tsx';
import { Moves, type Tapped } from '../components/Moves.tsx';
import { PaintHead, PaintPicker, PaletteBar, SimilarPaints, StepNames, StepSwatch, Techniques, isExplained } from '../components/Paint.tsx';
import { Button, DraftTextarea, Empty, Icon, Loading, Menu, Modal, Tabs, TextInput, TitleBar, ask, useDraft } from '../components/ui.tsx';
import { useTitle } from '../hooks.ts';
import { useUnfold } from '../slide.ts';
import { sameThing } from '../steady.ts';
import { Example, SchemeDetails, Source, deleteScheme, schemeMenu } from './Painting.tsx';

export function SchemeScreen({ edition, id, guide }: { edition: Edition; id: string; guide: boolean }) {
  const scheme = useLiveQuery(async () => (await db.schemes.get(id)) ?? null, [id]);
  if (scheme === undefined) return <Loading>Loading Scheme…</Loading>;
  if (scheme) return <SchemeView scheme={scheme} edition={edition} guide={guide} />;
  return (
    <>
      <TitleBar icon="palette">My Schemes</TitleBar>
      <Empty>This colour scheme was deleted. <a href={routeHref({ edition, page: 'paint', id: 'saved' })}>Show all schemes</a>.</Empty>
    </>
  );
}

/** The one dialog that is open. */
type Dialog =
  | { kind: 'details' }
  | { kind: 'zone'; zoneId?: string }
  | { kind: 'add'; zoneId: string; added: string[] }
  /** `at`: which paint of a mix. `back`: opened from the step dialog, so cancelling returns to it. */
  | { kind: 'step' | 'change' | 'similar'; zoneId: string; stepId: string; at?: number; back?: true };

export function SchemeView({ scheme, edition, guide }: { scheme: ColourScheme; edition: Edition; guide: boolean }) {
  const { id, zones } = scheme;
  const notify = useApp((s) => s.notify);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const tapped = useRef<Tapped['current']>(null);
  const [counts] = useState(sameThing);
  useTitle(scheme.name);
  const close = () => setDialog(null);
  const cancel = () => setDialog(dialog && 'back' in dialog && dialog.back ? { kind: 'step', zoneId: dialog.zoneId, stepId: dialog.stepId } : null);
  const setZones = (fn: (z: SchemeZone[]) => SchemeZone[]) => void updateScheme(id, (s) => ({ ...s, zones: fn(s.zones) }));
  const setZone = (zoneId: string, fn: (z: SchemeZone) => SchemeZone) => setZones((all) => changed(all, zoneId, fn));
  const setSteps = (zoneId: string, fn: (s: PaintStep[]) => PaintStep[]) => setZone(zoneId, (z) => ({ ...z, steps: fn(z.steps) }));

  const at = dialog && 'zoneId' in dialog ? zones.find((z) => z.id === dialog.zoneId) : undefined;
  const step = dialog && 'stepId' in dialog ? at?.steps.find((s) => s.id === dialog.stepId) : undefined;
  const place = dialog && 'at' in dialog ? dialog.at ?? 0 : 0;
  const current = step && paintById(paintsOf(step)[place] ?? '');
  const swap = (zoneId: string, stepId: string, p: Paint) => {
    const old = current;
    setSteps(zoneId, (all) => changed(all, stepId, (s) => withPaint(s, place, p.id)));
    if (old && old.id !== p.id) notify(`${old.name} is now ${p.name}`);
    setDialog({ kind: 'step', zoneId, stepId });
  };
  const show = (view: 'edit' | 'guide') => go({ edition, page: 'scheme', id, ...(view === 'guide' && { view }) }, true);
  const empty = !zones.some((z) => z.steps.length || z.notes.trim());
  return (
    <>
      <TitleBar
        icon="palette" sub={placeName(scheme)} back={{ label: 'Painting', href: routeHref({ edition, page: 'paint', id: 'saved' }) }}
        menu={[
          { icon: 'edit', label: 'Edit Name & Faction', onClick: () => setDialog({ kind: 'details' }) },
          { icon: 'print', label: 'Print Painting Guide', onClick: () => { show('guide'); setTimeout(() => print(), 300); } },
          ...schemeMenu(scheme, edition),
          { icon: 'trash-alt', label: 'Delete Scheme', onClick: () => void deleteScheme(scheme).then((gone) => { if (gone) go({ edition, page: 'paint', id: 'saved' }, true); }) },
        ]}
      >
        {scheme.name}
      </TitleBar>
      <div className="noprint">
        <Tabs label="View" value={guide ? 'guide' : 'edit'} onChange={show} options={[{ value: 'edit', label: 'Colour Scheme' }, { value: 'guide', label: 'Painting Guide' }]} />
      </div>
      <div className="p-1">
        {guide ? <Example presetId={scheme.presetId} name={scheme.name}><PaletteBar zones={zones} others /></Example> : <PaletteBar zones={zones} />}
        {scheme.source && <p className="small greytext m-0 pt-1">Started from: <Source source={scheme.source} /></p>}
      </div>
      {guide ? empty ? (
        <div className="p-2">No paints yet: add them under <button type="button" className="kt-plain text-decoration-underline" onClick={() => show('edit')}>Colour Scheme</button>.</div>
      ) : <ReadGuide kind="scheme" id={id} zones={zones} className="p-2" /> : (
        <div className="p-1">
          <p className="px-1 pb-2 m-0 noprint">One box for each part of the model. Add the paints for that part in the order you use them.</p>
          <Moves order={zones.map((z) => z.id)} tapped={tapped} list={() => list.current} follow>
          <div className="kt-zones" ref={list}>
            {zones.map((z, i) => (
              <ZoneCard
                key={z.id} zone={z} first={i === 0} last={i === zones.length - 1}
                onMove={(by, tap) => { if (!counts(z.id, tap)) return; tapped.current = { id: z.id, at: performance.now() }; setZones((all) => moved(all, z.id, by)); }}
                onRename={() => setDialog({ kind: 'zone', zoneId: z.id })}
                onRemove={async () => { if ((!z.steps.length && !z.notes.trim()) || await ask({ title: `Remove "${z.name}" with its paints and notes?`, yes: 'Remove', no: 'Keep It', danger: true })) setZones((all) => all.filter((x) => x.id !== z.id)); }}
                onAdd={() => setDialog({ kind: 'add', zoneId: z.id, added: [] })}
                onNotes={(notes) => setZone(z.id, (x) => ({ ...x, notes }))}
                onOpen={(kind, stepId) => setDialog({ kind, zoneId: z.id, stepId })}
                onMoveStep={(stepId, by) => setSteps(z.id, (all) => moved(all, stepId, by))}
                onRemoveStep={(stepId) => setSteps(z.id, (all) => all.filter((s) => s.id !== stepId))}
              />
            ))}
          </div>
          </Moves>
          <Button onClick={() => setDialog({ kind: 'zone' })}><Icon name="far plus-square" /> Add a part</Button>
        </div>
      )}
      {dialog?.kind === 'details' && <SchemeDetails edition={edition} scheme={scheme} onClose={close} />}
      {dialog?.kind === 'zone' && (
        <ZoneName
          zone={at} onClose={close}
          onSave={(name) => { if (at) setZone(at.id, (z) => ({ ...z, name })); else setZones((all) => [...all, newZone(name)]); close(); }}
        />
      )}
      {dialog?.kind === 'add' && at && (
        <PaintPicker
          title={`Add Paints: ${at.name}`} added={dialog.added} onClose={close}
          onPick={(p) => {
            setSteps(at.id, (all) => [...all, newStep(p.id, [suggestTechnique(p, all.length === 0)])]);
            setDialog({ ...dialog, added: [...dialog.added, p.id] });
          }}
        />
      )}
      {dialog?.kind === 'step' && at && step && (
        <StepDialog
          step={step} zone={at.name} onClose={close}
          onChange={(fn) => setSteps(at.id, (all) => changed(all, step.id, fn))}
          onPaint={(at) => setDialog({ ...dialog, kind: 'change', at, back: true })} onSimilar={(at) => setDialog({ ...dialog, kind: 'similar', at, back: true })}
        />
      )}
      {dialog?.kind === 'change' && at && step && (
        <PaintPicker title={`${current ? 'Change Paint' : 'Mix In a Paint'}: ${at.name}`} onClose={cancel} leadsBack={dialog.back} onPick={(p) => swap(at.id, step.id, p)} />
      )}
      {dialog?.kind === 'similar' && at && step && current && (
        <Modal title="Find Similar Paint" icon="exchange-alt" onClose={cancel} leadsBack={dialog.back}>
          <PaintHead paint={current} />
          <SimilarPaints paint={current} onUse={(p) => swap(at.id, step.id, p)} />
        </Modal>
      )}
    </>
  );
}

function ZoneCard(props: {
  zone: SchemeZone; first: boolean; last: boolean;
  onMove: (by: -1 | 1, tap: { timeStamp: number; detail: number }) => void; onRename: () => void; onRemove: () => void; onAdd: () => void; onNotes: (notes: string) => void;
  onOpen: (kind: 'step' | 'change' | 'similar', stepId: string) => void; onMoveStep: (stepId: string, by: -1 | 1) => void; onRemoveStep: (stepId: string) => void;
}) {
  const { zone: z } = props;
  // Side by side the browser shares the boxes out anew while one grows, and some would jump to and fro: one step there
  const notes = useUnfold(false, () => new Set([...document.querySelectorAll('.kt-zones > *')].map((z) => Math.round(z.getBoundingClientRect().left))).size < 2);
  const list = useRef<HTMLOListElement>(null);
  const tapped = useRef<Tapped['current']>(null);
  const moveStep = (id: string, by: -1 | 1) => { tapped.current = { id, at: performance.now() }; props.onMoveStep(id, by); };
  const hasNotes = !!z.notes.trim();
  return (
    <section className="card darkcard kt-zone" aria-label={z.name}>
      <div className="orange d-flex align-items-center p-1 gap-2">
        <h5 className="m-0 flex-grow-1 text-break">{z.name}</h5>
        <button type="button" className="kt-plain kt-tap kt-icon" aria-label={`Move ${z.name} up`} title="Move up" disabled={props.first} onClick={(e) => props.onMove(-1, e)}><Icon name="arrow-up" /></button>
        <button type="button" className="kt-plain kt-tap kt-icon" aria-label={`Move ${z.name} down`} title="Move down" disabled={props.last} onClick={(e) => props.onMove(1, e)}><Icon name="arrow-down" /></button>
        <Menu
          label={`More for ${z.name}`}
          items={[
            { icon: 'edit', label: 'Rename part', onClick: props.onRename },
            { icon: 'far plus-square', label: 'Add Paint', onClick: props.onAdd },
            { icon: 'trash-alt', label: 'Remove part', onClick: props.onRemove },
          ]}
        />
      </div>
      <div className="p-1">
        {z.steps.length > 0 && (
          <Moves order={z.steps.map((s) => s.id)} tapped={tapped} list={() => list.current}>
          <ol className="kt-steps" ref={list}>
            {z.steps.map((s, i) => {
              const p = paintById(s.paintId);
              return (
                <li key={s.id}>
                  <button type="button" className="kt-plain kt-step" title="Technique, note and paint of this step" onClick={() => props.onOpen('step', s.id)}>
                    <StepSwatch step={s} tiles />
                    <span>
                      <StepNames step={s} tags={!s.mix} />
                      {(s.techniques.length > 0 || s.note) && (
                        <span className="small d-block"><span className="orangetext">{s.techniques.join(' + ')}</span>{s.techniques.length > 0 && s.note && ': '}{s.note}</span>
                      )}
                    </span>
                  </button>
                  <Menu
                    label={`More for ${p?.name ?? 'this step'}`}
                    items={[
                      { icon: 'edit', label: 'Technique & Note', onClick: () => props.onOpen('step', s.id) },
                      { icon: 'exchange-alt', label: 'Find Similar Paint', onClick: () => props.onOpen('similar', s.id), disabled: !p },
                      { icon: 'palette', label: 'Change Paint', onClick: () => props.onOpen('change', s.id) },
                      { icon: 'arrow-up', label: 'Move Up', onClick: () => moveStep(s.id, -1), disabled: i === 0 },
                      { icon: 'arrow-down', label: 'Move Down', onClick: () => moveStep(s.id, 1), disabled: i === z.steps.length - 1 },
                      { icon: 'trash-alt', label: 'Remove', onClick: () => props.onRemoveStep(s.id) },
                    ]}
                  />
                </li>
              );
            })}
          </ol>
          </Moves>
        )}
        <div className="d-flex align-items-center justify-content-between pt-1">
          <Button small onClick={props.onAdd}><Icon name="far plus-square" /> Add Paint</Button>
          <button type="button" className="kt-plain kt-tap small" aria-expanded={notes.open} onClick={notes.turn}>
            <Icon name={hasNotes ? 'sticky-note' : 'far sticky-note'} className={hasNotes ? 'orangetext' : undefined} /> Recipe Notes{hasNotes && <span className="visually-hidden"> (written)</span>}{' '}
            <Icon name="caret-down" />
          </button>
        </div>
        {notes.shown && (
          <div ref={notes.body} className="kt-unfold" data-moves={notes.moves}><div className="pt-1">
            <DraftTextarea label={`Recipe notes for ${z.name}`} rows={4} value={z.notes} onChange={props.onNotes} placeholder="Thinning, paint mixes, brush or airbrush tips, order of work…" />
          </div></div>
        )}
      </div>
    </section>
  );
}

function StepDialog(props: { step: PaintStep; zone: string; onChange: (fn: (s: PaintStep) => PaintStep) => void; onPaint: (at: number) => void; onSimilar: (at: number) => void; onClose: () => void }) {
  const { step: s, onChange } = props;
  const paints = paintsOf(s);
  const note = useDraft(s.note, (text) => onChange((x) => ({ ...x, note: text })));
  return (
    <Modal
      title={props.zone} icon="paint-brush" onClose={props.onClose}
      footer={<><Button onClick={() => props.onPaint(paints.length)}><Icon name="palette" /> Mix In a Paint</Button><Button kind="primary" onClick={props.onClose}>Done</Button></>}
    >
      {paints.map((id, i) => {
        const paint = paintById(id);
        const name = <span className="visually-hidden"> {paint?.name ?? 'unknown paint'}</span>;
        return (
          <div key={id} className={i ? 'line-top-light' : undefined}>
            {paint && <PaintHead paint={paint} />}
            <div className="px-1 pb-1">
              <Button small disabled={!paint} onClick={() => props.onSimilar(i)}><Icon name="exchange-alt" /> Find Similar Paint{name}</Button>{' '}
              <Button small onClick={() => props.onPaint(i)}>Change{name}</Button>
              {paints.length > 1 && <>{' '}<Button small onClick={() => onChange((x) => withPaint(x, i))}>Leave Out{name}</Button></>}
            </div>
          </div>
        );
      })}
      <div className="p-1">
        <h6 className="m-0 pb-1">Technique</h6>
        <div className="kt-chips" role="group" aria-label="Technique">
          {TECHNIQUES.map((t) => (
            <button
              key={t} type="button" className="kt-chip" aria-pressed={s.techniques.includes(t)}
              onClick={() => onChange((x) => ({ ...x, techniques: x.techniques.includes(t) ? x.techniques.filter((y) => y !== t) : TECHNIQUES.filter((y) => y === t || x.techniques.includes(y)) }))}
            >
              {t}
            </button>
          ))}
        </div>
        {isExplained(s.techniques) && <p className="kt-wordsof small">What it means: <Techniques tags={s.techniques} /></p>}
        <label className="d-block">
          <span className="h6 cinzel">Note</span>
          <input type="text" className="form-control" placeholder="e.g. 1:1 with Lahmian Medium" {...note} />
        </label>
      </div>
    </Modal>
  );
}

function ZoneName({ zone, onSave, onClose }: { zone?: SchemeZone; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(zone?.name ?? '');
  return (
    <Modal
      title={zone ? 'Rename part' : 'Add a part'} icon={zone ? 'edit' : 'far plus-square'} onClose={onClose} changed={name !== (zone?.name ?? '')}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" disabled={!name.trim()} onClick={() => onSave(name.trim())}>{zone ? 'Save' : 'Add'}</Button></>}
    >
      <TextInput className="p-1" label="Name of the part" value={name} onChange={setName} placeholder="e.g. Skin, Leather, Eye lenses" />
    </Modal>
  );
}
