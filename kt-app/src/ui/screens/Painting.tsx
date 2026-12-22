// The Painting page: colour schemes by faction, your own schemes, and all paints.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../../core/db.ts';
import {
  CUSTOM, SYSTEM_LABEL, newScheme, palette, parseSelector, selectorKey, type ColourScheme, type GameSystem, type Paint, type Preset, type SchemeSource,
} from '../../core/paint.ts';
import type { Edition } from '../../core/types.ts';
import { RANGES, paintById, rangeOf } from '../../data/paints/index.ts';
import { PRESETS } from '../../data/presets/index.ts';
import { FACTIONS, factionOf, partWord, placeFor, placeName, presetGroups, rangesIn, subfactionOf, type PresetGroup } from '../../data/schemes.ts';
import { copyScheme, importScheme } from '../../store/schemes.ts';
import { go, useApp } from '../../store/appStore.ts';
import { routeHref } from '../../store/route.ts';
import { Guide, PaintBrowser, PaintHead, PaletteBar, PaletteStrip, SearchSelect, SimilarPaints, Swatch, finds, plain, type Choice } from '../components/Paint.tsx';
import { Badge, Button, Empty, Icon, Loading, Menu, Modal, Select, Tabs, TextInput, TitleBar, pickFiles } from '../components/ui.tsx';
import { download } from '../files.ts';
import { useTitle } from '../hooks.ts';

type Tab = 'factions' | 'saved' | 'paints';
const SYSTEMS = Object.keys(SYSTEM_LABEL) as GameSystem[];

export const schemeHref = (edition: Edition, id: string, guide = false) => routeHref({ edition, page: 'scheme', id, ...(guide && { view: 'guide' }) });
const saveFile = (s: ColourScheme) => download(`${s.name}.ktscheme.json`, s);

export async function deleteScheme(s: ColourScheme): Promise<boolean> {
  if (!confirm(`Delete colour scheme "${s.name}"? This can't be undone.`)) return false;
  await db.schemes.delete(s.id);
  return true;
}

export function schemeMenu(s: ColourScheme, edition: Edition) {
  return [
    { icon: 'share-square', label: 'Save Scheme File', onClick: () => saveFile(s) },
    { icon: 'far copy', label: 'Duplicate Scheme', onClick: () => void copyScheme(s).then((c) => go({ edition, page: 'scheme', id: c.id })) },
  ];
}

export function PaintingScreen({ edition, id }: { edition: Edition; id?: string }) {
  const tab: Tab = id === 'saved' || id === 'paints' ? id : 'factions';
  useTitle('Painting');
  return (
    <>
      <TitleBar icon="palette">Painting</TitleBar>
      <Tabs
        label="Painting" value={tab} onChange={(t) => go({ edition, page: 'paint', id: t === 'factions' ? undefined : t })}
        options={[{ value: 'factions', label: 'Factions' }, { value: 'saved', label: 'My Schemes' }, { value: 'paints', label: 'Paint Library' }]}
      />
      {tab === 'factions' && <Factions edition={edition} selected={id} />}
      {tab === 'saved' && <MySchemes edition={edition} />}
      {tab === 'paints' && <Library />}
    </>
  );
}

const presetCount = new Map<string, number>();
for (const p of PRESETS) {
  const under = new Set(p.for.flatMap((k) => k.split('.').map((_, i, all) => all.slice(0, i + 1).join('.'))));
  for (const k of under) presetCount.set(k, (presetCount.get(k) ?? 0) + 1);
}
const count = (n = 0) => (n ? `${n} scheme${n === 1 ? '' : 's'}` : '');

/** Game system, faction and subfaction or kill team. Typing a subfaction's name in the faction box finds it too. */
export function PlacePicker(props: {
  system: GameSystem; factionId?: string; subfactionId?: string; customName: string;
  onChange: (system: GameSystem, factionId?: string, subfactionId?: string) => void; onCustomName: (name: string) => void; stacked?: boolean; children?: React.ReactNode;
}) {
  const { system, factionId, subfactionId, onChange } = props;
  const faction = factionOf(system, factionId);
  const choices = useMemo(() => ({
    factions: FACTIONS[system].map((f): Choice => ({ value: f.id, label: f.name, group: f.group, hint: count(presetCount.get(selectorKey(system, f.id))) })),
    all: FACTIONS[system].flatMap((f) => f.subfactions.map((s): Choice => ({ value: `${f.id}.${s.id}`, label: s.name, group: `In ${f.name}` }))),
  }), [system]);
  const parts = useMemo((): Choice[] => [
    { value: CUSTOM, label: 'Custom / Homebrew' },
    ...(faction?.subfactions ?? []).map((s) => ({ value: s.id, label: s.name, hint: count(presetCount.get(selectorKey(system, faction!.id, s.id))) })),
  ], [system, faction]);
  const cell = props.stacked ? 'col-12' : 'col-12 col-md';
  return (
    <div className="row m-0 p-1 g-2">
      <div className={props.stacked ? cell : 'col-12 col-md-auto text-nowrap'}>
        <span className="h6 cinzel d-block m-0" id="kt-system">Game System</span>
        <div className="btn-group w-100" role="group" aria-labelledby="kt-system">
          {SYSTEMS.map((s) => (
            <button key={s} type="button" style={{ flex: '1 1 0' }} className={`btn ${s === system ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={s === system} onClick={() => s !== system && onChange(s, factionOf(s, factionId)?.id)}>
              {SYSTEM_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
      <SearchSelect
        className={cell} label="Faction" placeholder="Choose or type a faction" value={factionId} options={choices.factions} more={choices.all}
        onChange={(v) => onChange(system, ...((v?.split('.') ?? []) as [string?, string?]))}
      />
      <SearchSelect
        className={cell} label={partWord(system)} placeholder={faction ? `Choose or type a ${partWord(system).toLowerCase()}` : 'Choose a faction first'} disabled={!faction}
        value={subfactionId} options={parts} onChange={(v) => onChange(system, factionId, v)}
      />
      {props.children && <div className="col-12 col-md-auto align-self-end">{props.children}</div>}
      {subfactionId === CUSTOM && (
        <TextInput
          className={cell} label={`Name of Your ${partWord(system)}`} value={props.customName} onChange={props.onCustomName}
          placeholder={system === '40k' ? 'e.g. Sons of the Comet' : 'e.g. The Ash Hounds'}
        />
      )}
    </div>
  );
}

/** The name you last gave your own subfaction: still there when you come back for another scheme. */
let lastCustomName = '';

function Factions({ edition, selected }: { edition: Edition; selected?: string }) {
  const notify = useApp((s) => s.notify);
  const { system, factionId, subfactionId: asked } = parseSelector(selected);
  const [customName, setCustomName] = useState(lastCustomName);
  const [preview, setPreview] = useState<Preset | null>(null);
  useEffect(() => setPreview(null), [selected]); // the browser's Back button
  const faction = factionOf(system, factionId);
  const part = subfactionOf(faction, asked);
  const subfactionId = part?.id ?? (faction && asked === CUSTOM ? CUSTOM : undefined);
  const groups = useMemo(() => presetGroups(PRESETS, system, factionId, subfactionId), [system, factionId, subfactionId]);
  const place = { system, factionId: faction?.id, subfactionId, ...(subfactionId === CUSTOM && customName.trim() && { customName: customName.trim() }) };
  const here = subfactionId === CUSTOM ? customName.trim() || `your own ${partWord(system).toLowerCase()}` : part?.name ?? faction?.name;
  const open = async (s: ColourScheme, guide: boolean) => {
    try {
      await db.schemes.put(s);
      go({ edition, page: 'scheme', id: s.id, ...(guide && { view: 'guide' }) });
    } catch (e) {
      notify(`The scheme could not be saved: ${(e as Error).message}`);
    }
  };
  const load = (p: Preset, guide: boolean) => void open(newScheme(placeFor(p, system, faction?.id, subfactionId, place.customName), place.customName ?? p.name, p), guide);
  const scratch = () => void open(newScheme(place, place.customName ?? part?.name ?? faction?.name ?? 'New Scheme'), false);
  const actions = (p: Preset) => (
    <>
      <Button small kind="primary" title={`Save ${p.name} to My Schemes and open its painting guide`} onClick={() => load(p, true)}>Load Scheme</Button>{' '}
      <Button small title={`Save ${p.name} to My Schemes and change it`} onClick={() => load(p, false)}>Customize</Button>
    </>
  );
  const exact = groups[0]?.kind === 'exact';
  const other = groups.find((g) => g.kind === 'other');
  const [allOf, setAllOf] = useState(''); // the choice whose other schemes are shown too
  const showOther = !exact || allOf === selected;
  const card = (g: PresetGroup) => g.presets.map((p) => <PresetCard key={p.id} preset={p} suits={g.kind === 'exact' ? undefined : g.title} actions={actions(p)} onPreview={() => setPreview(p)} />);
  return (
    <>
      <PlacePicker
        system={system} factionId={faction?.id} subfactionId={subfactionId} customName={customName} onCustomName={(name) => setCustomName(lastCustomName = name)}
        onChange={(...to) => go({ edition, page: 'paint', id: selectorKey(...to) }, true)}
      >
        {exact && <Button onClick={scratch}><Icon name="far plus-square" /> Build From Scratch</Button>}
      </PlacePicker>
      {!faction ? <FactionList edition={edition} system={system} /> : (
        <>
          {!exact && (
            <div className="px-2 pb-1">
              <p className="m-0 pb-1">
                <Icon name="paint-brush" className="orangetext" /> There is no ready-made scheme for {here}{subfactionId === CUSTOM ? '' : ' yet'}. Build one from
                scratch{groups.length ? ', or start from one below' : ''}.
              </p>
              <Button kind="primary" onClick={scratch}><Icon name="far plus-square" /> Build From Scratch</Button>
            </div>
          )}
          <div className="row p-0 m-0">
            {groups.filter((g) => g !== other).map(card)}
            {other && showOther && card(other)}
          </div>
          {other && !showOther && (
            <div className="p-2"><Button onClick={() => setAllOf(selected ?? '')}><Icon name="caret-down" /> Show {other.presets.length} Other {faction.name} Scheme{other.presets.length === 1 ? '' : 's'}</Button></div>
          )}
        </>
      )}
      {preview && (
        <Modal title={preview.name} icon="palette" wide sub={<Source source={preview.source} />} onClose={() => setPreview(null)} footer={actions(preview)}>
          <PaletteBar zones={preview.zones} />
          <div className="p-1 pt-2"><Guide zones={preview.zones} /></div>
        </Modal>
      )}
    </>
  );
}

function FactionList({ edition, system }: { edition: Edition; system: GameSystem }) {
  return (
    <div className="px-2" style={{ columnWidth: 260 }}>
      {[...new Set(FACTIONS[system].map((f) => f.group))].map((group) => (
        <div key={group} className="pb-2">
          <h5 className="m-0 orangetext" style={{ breakAfter: 'avoid' }}>{group}</h5>
          {FACTIONS[system].filter((f) => f.group === group).map((f) => (
            <div key={f.id} className="line-top-light d-flex justify-content-between py-1" style={{ breakInside: 'avoid' }}>
              <a href={routeHref({ edition, page: 'paint', id: selectorKey(system, f.id) })}>{f.name}</a>
              <span className="small greytext">{count(presetCount.get(selectorKey(system, f.id)))}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const SOURCE_ICON: Record<SchemeSource['kind'], string> = { 'white-dwarf': 'newspaper', book: 'book', guide: 'paint-brush', standard: 'shield-alt' };

export function Source({ source }: { source: SchemeSource }) {
  return <span><Icon name={SOURCE_ICON[source.kind]} /> {source.kind === 'standard' ? 'Usual colours of this force, not a recipe from a book' : source.title}</span>;
}

/** The zones of a scheme, each with its colours. */
function ZoneList({ zones }: { zones: { name: string; steps: { paintId: string }[] }[] }) {
  return (
    <ul className="kt-zonelist">
      {zones.filter((z) => z.steps.length).map((z, i) => (
        <li key={i}><span>{z.name}</span><span>{palette([z]).map((p) => <Swatch key={p.paintId} hex={paintById(p.paintId)?.hex} className="kt-small" />)}</span></li>
      ))}
    </ul>
  );
}

const CARD = 'col-12 col-md-6 col-lg-4 col-xl-3 m-0 p-1';

function PresetCard({ preset: p, suits, actions, onPreview }: { preset: Preset; suits?: string; actions: React.ReactNode; onPreview: () => void }) {
  return (
    <div className={CARD}>
      <div className="card darkcard h-100">
        <h4 className="orange m-0 p-1 text-break">{p.name}</h4>
        <PaletteStrip zones={p.zones} />
        <div className="p-1 flex-grow-1"><ZoneList zones={p.zones} /></div>
        {suits && <div className="px-1 small greytext"><Icon name="users" /> {suits}</div>}
        <div className="p-1 small greytext"><Source source={p.source} /></div>
        <div className="p-1">{actions}{' '}<Button small title={`Read the painting guide of ${p.name}`} onClick={onPreview}>View</Button></div>
      </div>
    </div>
  );
}

/** Newest first; undefined while they are being read. */
export function useSchemes(): ColourScheme[] | undefined {
  return useLiveQuery(() => db.schemes.orderBy('updatedAt').reverse().toArray(), []);
}

function MySchemes({ edition }: { edition: Edition }) {
  const schemes = useSchemes();
  const notify = useApp((s) => s.notify);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ColourScheme | null>(null);
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState('');
  const [faction, setFaction] = useState('');
  const [part, setPart] = useState('');
  const [range, setRange] = useState('');
  const importFile = async () => {
    const [f] = await pickFiles();
    if (!f) return;
    try {
      notify(`Imported ${(await importScheme(f)).name}`);
    } catch (e) {
      notify(`Couldn't import: ${(e as Error).message}`);
    }
  };
  if (!schemes) return <Loading>Loading Schemes...</Loading>;
  // Each box offers what the ones before it leave, so no choice leads to an empty list
  const inSystem = schemes.filter((s) => !system || s.system === system);
  const factions = [...new Map(inSystem.filter((s) => s.factionId).map((s) => [s.factionId!, factionOf(s.system, s.factionId)?.name ?? s.factionId!]))].sort((a, b) => a[1].localeCompare(b[1]));
  const factionId = factions.some(([id]) => id === faction) ? faction : '';
  const inFaction = inSystem.filter((s) => !factionId || s.factionId === factionId);
  const partKey = (s: ColourScheme) => (s.subfactionId === CUSTOM ? `${CUSTOM}:${s.customName ?? ''}` : s.subfactionId);
  const partName = (s: ColourScheme) => (s.subfactionId === CUSTOM ? s.customName || 'Custom / Homebrew' : subfactionOf(factionOf(s.system, s.factionId), s.subfactionId)?.name ?? s.subfactionId!);
  const parts = [...new Map(inFaction.filter((s) => s.subfactionId).map((s) => [partKey(s)!, partName(s)]))].sort((a, b) => a[1].localeCompare(b[1]));
  const partId = parts.some(([id]) => id === part) ? part : '';
  const inPart = inFaction.filter((s) => !partId || partKey(s) === partId);
  const ranges = RANGES.filter((r) => inPart.some((s) => rangesIn(s).includes(r.id)));
  const rangeId = ranges.some((r) => r.id === range) ? range : '';
  const shown = inPart.filter((s) => (!rangeId || rangesIn(s).some((r) => r === rangeId)) && (!query.trim() || finds(plain(`${s.name} ${placeName(s)}`), query.trim())));
  const any = (label: string, list: [string, string][]) => [{ value: '', label }, ...list.map(([value, name]) => ({ value, label: name }))];
  return (
    <>
      <div className="p-2">
        {schemes.length ? (
          <>
            <Button kind="primary" onClick={() => setCreating(true)}><Icon name="far plus-square" /> New Scheme</Button>{' '}
            <Button onClick={() => void importFile()}><Icon name="file-import" /> Import Scheme File</Button>
          </>
        ) : (
          <>
            You don't have any colour schemes yet. Load one from <a href={routeHref({ edition, page: 'paint' })}>your faction</a>, build a{' '}
            <button type="button" className="kt-plain text-decoration-underline" onClick={() => setCreating(true)}>new scheme</button> or{' '}
            <button type="button" className="kt-plain text-decoration-underline" onClick={() => void importFile()}>import a scheme file</button>.
          </>
        )}
      </div>
      {(schemes.length > 1 || query || system) && (
        <div className="row m-0 p-1 pt-0 g-2">
          <TextInput className="col-12 col-md-4 col-xl" type="search" label="Search" value={query} onChange={setQuery} placeholder="Name of a scheme" />
          <Select className="col-6 col-md-4 col-xl" label="Game System" value={system} onChange={setSystem} options={any('Both', SYSTEMS.map((s) => [s, SYSTEM_LABEL[s]]))} />
          <Select className="col-6 col-md-4 col-xl" label="Faction" value={factionId} onChange={setFaction} options={any('All', factions)} />
          <Select className="col-6 col-md-6 col-xl" label="Subfaction / Kill Team" value={partId} onChange={setPart} options={any('All', parts)} />
          <Select className="col-6 col-md-6 col-xl" label="Paint Range" value={rangeId} onChange={setRange} options={any('All', ranges.map((r) => [r.id, r.label]))} />
        </div>
      )}
      <div className="row p-0 m-0">
        {shown.map((s) => <SchemeCard key={s.id} scheme={s} edition={edition} onDetails={() => setEditing(s)} />)}
      </div>
      {schemes.length > 0 && !shown.length && <Empty>No scheme matches these filters.</Empty>}
      {creating && <SchemeDetails edition={edition} onClose={() => setCreating(false)} />}
      {editing && <SchemeDetails edition={edition} scheme={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function SchemeCard({ scheme: s, edition, onDetails }: { scheme: ColourScheme; edition: Edition; onDetails: () => void }) {
  const href = schemeHref(edition, s.id);
  return (
    <div className={CARD}>
      <div className="card darkcard h-100">
        <div className="orange d-flex p-1">
          <h4 className="m-0 flex-grow-1 text-break"><a href={href}>{s.name}</a></h4>
          <Menu
            label={`More for ${s.name}`}
            items={[
              { icon: 'palette', label: 'Edit Scheme', href },
              { icon: 'paint-brush', label: 'Painting Guide', href: schemeHref(edition, s.id, true) },
              { icon: 'edit', label: 'Edit Name & Faction', onClick: onDetails },
              ...schemeMenu(s, edition),
              { icon: 'trash-alt', label: 'Delete Scheme', onClick: () => void deleteScheme(s) },
            ]}
          />
        </div>
        <a href={href} tabIndex={-1} aria-hidden="true"><PaletteStrip zones={s.zones} height={56} /></a>
        <div className="p-1">{placeName(s)}{factionOf(s.system, s.factionId) && <> <span className="small greytext">{SYSTEM_LABEL[s.system]}</span></>}</div>
        <div className="p-1 flex-grow-1"><ZoneList zones={s.zones} /></div>
        <div className="p-1">
          {rangesIn(s).map((r) => <Badge key={r}>{rangeOf(r).short}</Badge>)}
          {s.zones.some((z) => z.notes.trim()) && <span className="small greytext"><Icon name="sticky-note" /> Recipe notes</span>}
        </div>
      </div>
    </div>
  );
}

/** Name and faction of a new scheme, or of one you have. */
export function SchemeDetails({ edition, scheme, onClose }: { edition: Edition; scheme?: ColourScheme; onClose: () => void }) {
  const [name, setName] = useState(scheme?.name ?? '');
  const [place, setPlace] = useState<Pick<ColourScheme, 'system' | 'factionId' | 'subfactionId'>>({ system: scheme?.system ?? 'killteam', factionId: scheme?.factionId, subfactionId: scheme?.subfactionId });
  const [customName, setCustomName] = useState(scheme?.customName ?? '');
  const at = { ...place, customName: place.subfactionId === CUSTOM && customName.trim() ? customName.trim() : undefined };
  const fallback = at.customName ?? subfactionOf(factionOf(at.system, at.factionId), at.subfactionId)?.name ?? factionOf(at.system, at.factionId)?.name ?? 'New Scheme';
  const save = async () => {
    if (scheme) {
      await db.schemes.update(scheme.id, { ...at, name: name.trim() || scheme.name, updatedAt: new Date().toISOString() });
      return onClose();
    }
    const s = newScheme(at, name.trim() || fallback);
    await db.schemes.put(s);
    go({ edition, page: 'scheme', id: s.id });
  };
  return (
    <Modal
      title={scheme ? 'Edit Scheme' : 'New Scheme'} icon={scheme ? 'edit' : 'far plus-square'} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={() => void save()}>{scheme ? 'Save' : 'Create'}</Button></>}
    >
      <TextInput className="p-2 pb-0" label="Scheme Name" value={name} onChange={setName} placeholder={scheme?.name ?? fallback} />
      <PlacePicker stacked {...place} customName={customName} onCustomName={setCustomName} onChange={(system, factionId, subfactionId) => setPlace({ system, factionId, subfactionId })} />
    </Modal>
  );
}

function Library() {
  const [paint, setPaint] = useState<Paint | null>(null);
  return (
    <>
      <PaintBrowser onPick={setPaint} verb="Show" />
      {paint && (
        <Modal title="Similar Paints" icon="palette" onClose={() => setPaint(null)}>
          <PaintHead paint={paint} />
          <SimilarPaints key={paint.id} paint={paint} />
        </Modal>
      )}
    </>
  );
}
