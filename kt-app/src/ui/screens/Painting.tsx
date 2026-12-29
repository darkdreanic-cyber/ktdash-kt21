// The Painting page: colour schemes by faction, painting guides for single models, your own schemes, and all paints.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../../core/db.ts';
import {
  CUSTOM, SOURCE_KINDS, newScheme, palette, parseSelector, selectorKey, type ColourScheme, type Paint, type PaintStep, type PaintFaction, type Place, type Preset, type SchemeSource, type SourceKind, type Subfaction,
} from '../../core/paint.ts';
import { EVERYDAY, type GlossaryWord } from '../../core/glossary.ts';
import type { Edition } from '../../core/types.ts';
import { GLOSSARY } from '../../data/glossary.ts';
import { RANGES, paintById, rangeOf } from '../../data/paints/index.ts';
import { PRESETS } from '../../data/presets/index.ts';
import { ARMY_SCHEMES, GUIDES, TOPICS, zonesOn, type Topic } from '../../data/presets/models.ts';
import { photoOf } from '../../data/presets/photos.ts';
import { sourceTitle } from '../../data/presets/source-title.ts';
import { FACTIONS, factionOf, isUnder, partsByName, placeFor, placeName, presetGroups, rangesIn, subfactionOf } from '../../data/schemes.ts';
import { copyScheme, importScheme } from '../../store/schemes.ts';
import { go, useApp } from '../../store/appStore.ts';
import { lastRead, type Reading } from '../../store/reading.ts';
import { routeHref } from '../../store/route.ts';
import { CarryOnRow, ReadGuide, partReached } from '../components/CarryOn.tsx';
import { ExamplePhoto, Meanings, PaintBrowser, PaintHead, PaintSwatch, PaletteBar, PaletteStrip, SearchSelect, SimilarPaints, drawnZones, finds, plain, wordsFound, wordsHref, type Choice } from '../components/Paint.tsx';
import { Badge, Button, Empty, Icon, Loading, Menu, Modal, Select, Tabs, TextInput, TitleBar, ask, cx, pickFiles } from '../components/ui.tsx';
import { download } from '../files.ts';
import { useTitle } from '../hooks.ts';

type Tab = 'factions' | 'guides' | 'saved' | 'paints' | 'words';
const PART = 'Subfaction / Kill Team';

export const schemeHref = (edition: Edition, id: string, guide = false) => routeHref({ edition, page: 'scheme', id, ...(guide && { view: 'guide' }) });
const saveFile = (s: ColourScheme) => download(`${s.name}.ktscheme.json`, s);

export async function deleteScheme(s: ColourScheme): Promise<boolean> {
  if (!await ask({ title: `Delete colour scheme "${s.name}"?`, body: "This can't be undone.", yes: 'Delete', no: 'Keep It', danger: true })) return false;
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
  const guides = id?.match(/^guides(?:\.(.+))?$/);
  const tab: Tab = guides ? 'guides' : id === 'saved' || id === 'paints' || id === 'words' ? id : 'factions';
  useTitle(tab === 'words' ? 'Painting Words' : 'Painting');
  return (
    <>
      <>{/* One place for the two: another place in this list would give every field below a new id */}
        <TitleBar icon="palette">Painting</TitleBar>
        {tab !== 'words' && <CarryOn edition={edition} at={id} />}
      </>
      <Tabs
        label="Painting" value={tab} onChange={(t) => go({ edition, page: 'paint', id: t === 'factions' ? undefined : t })}
        options={[{ value: 'factions', label: 'Factions' }, { value: 'guides', label: 'Painting Guides' }, { value: 'saved', label: 'My Schemes' }, { value: 'paints', label: 'Paint Library' }]}
      />
      {tab !== 'words' && <p className="px-2 m-0 noprint"><a className="kt-wordslink" href={wordsHref(edition)}><Icon name="far question-circle" /> Painting words explained</a></p>}
      {tab === 'words' && <Words />}
      {tab === 'factions' && <Factions edition={edition} selected={id} />}
      {guides && <Guides edition={edition} selected={guides[1]} />}
      {tab === 'saved' && <MySchemes edition={edition} />}
      {tab === 'paints' && <Library />}
    </>
  );
}

const isEveryday = (r: GlossaryWord) => EVERYDAY.includes(r.word);

/** Every painting word of the glossary, in its order, with a search: the Home Screen app has no "find on page". */
function Words() {
  const [query, setQuery] = useState('');
  const found = wordsFound(GLOSSARY, query);
  return (
    <div className="kt-wordspage">
      <h4 className="m-0">Painting Words</h4>
      <p className="m-0 pb-1">What the words of a painting recipe mean. Tap an underlined word, here or in a recipe, to read its meaning.</p>
      <TextInput type="search" label="Search painting words" hideLabel placeholder="Search: wash, primer, flock..." value={query} onChange={setQuery} />
      {query.trim() ? <Meanings rows={found} /> : (
        <>
          <Meanings rows={GLOSSARY.filter(isEveryday)} />
          <details className="kt-wordsmore">
            <summary>{GLOSSARY.length - EVERYDAY.length} more painting words</summary>
            <Meanings rows={GLOSSARY.filter((r) => !isEveryday(r))} />
          </details>
        </>
      )}
      {!found.length && <Empty>No word matches. <button type="button" className="kt-plain text-decoration-underline" onClick={() => setQuery('')}>Show all</button></Empty>}
    </div>
  );
}

const presetCount = new Map<string, number>();
for (const p of ARMY_SCHEMES) {
  const under = new Set(p.for.flatMap((k) => k.split('.').map((_, i, all) => all.slice(0, i + 1).join('.'))));
  for (const k of under) presetCount.set(k, (presetCount.get(k) ?? 0) + 1);
}
const count = (n = 0) => (n ? `${n} scheme${n === 1 ? '' : 's'}` : '');

const FACTION_CHOICES = FACTIONS.map((f): Choice => ({ value: f.id, label: f.name, group: f.group, hint: count(presetCount.get(f.id)) }));
const PART_CHOICES = FACTIONS.flatMap((f) => partsByName(f).map((s): Choice => ({ value: selectorKey(f.id, s.id), label: s.name, group: `In ${f.name}` })));

/** Faction, and its subfaction or kill team. Typing a subfaction's name in the faction box finds it too. */
export function PlacePicker(props: {
  factionId?: string; subfactionId?: string; customName: string;
  onChange: (factionId?: string, subfactionId?: string) => void; onCustomName: (name: string) => void; stacked?: boolean; children?: React.ReactNode;
}) {
  const { factionId, subfactionId, onChange } = props;
  const faction = factionOf(factionId);
  const parts = useMemo((): Choice[] => [
    { value: CUSTOM, label: 'Custom / Homebrew' },
    ...(faction ? partsByName(faction) : []).map((s) => ({
      value: s.id, label: s.name, hint: [s.killTeam && 'Kill Team', count(presetCount.get(selectorKey(faction!.id, s.id)))].filter(Boolean).join(' · '),
    })),
  ], [faction]);
  const cell = props.stacked ? 'col-12' : 'col-12 col-md';
  return (
    <div className={cx('row m-0 p-1 g-2', !props.stacked && 'kt-fields')}>
      <SearchSelect
        className={cell} label="Faction" placeholder="Choose or type a faction" value={factionId} options={FACTION_CHOICES} more={PART_CHOICES}
        onChange={(v) => onChange(...((v?.split('.') ?? []) as [string?, string?]))}
      />
      <SearchSelect
        className={cell} label={PART} placeholder={faction ? 'Choose or type one' : 'Choose a faction first'} disabled={!faction}
        value={subfactionId} options={parts} onChange={(v) => onChange(factionId, v)}
      />
      {props.children && <div className="col-12 col-md-auto align-self-end">{props.children}</div>}
      {subfactionId === CUSTOM && (
        <TextInput
          className={cell} label="Name of Your Subfaction" value={props.customName} onChange={props.onCustomName}
          placeholder="e.g. Sons of the Comet"
        />
      )}
    </div>
  );
}

/** How many schemes a page shows at first. */
const PAGE = 24;

/** The name you last gave your own subfaction: still there when you come back for another scheme. */
let lastCustomName = '';

/** Saves a scheme and opens it. */
function useOpen(edition: Edition) {
  const notify = useApp((s) => s.notify);
  return async (s: ColourScheme, guide: boolean) => {
    try {
      await db.schemes.put(s);
      go({ edition, page: 'scheme', id: s.id, ...(guide && { view: 'guide' }) });
    } catch (e) {
      notify(`The scheme could not be saved: ${(e as Error).message}`, true);
    }
  };
}

function LoadButtons({ name, load }: { name: string; load: (guide: boolean) => void }) {
  return (
    <>
      <Button small kind="primary" title={`Save ${name} to My Schemes and open its painting guide`} onClick={() => load(true)}>Save</Button>{' '}
      <Button small title={`Save ${name} to My Schemes and change it`} onClick={() => load(false)}>Save and change</Button>
    </>
  );
}

function Preview({ preset: p, topic, actions, onClose }: { preset: Preset; topic?: Topic; actions: React.ReactNode; onClose: () => void }) {
  const first = topic ? zonesOn(p, topic) : [];
  return (
    <Modal title={p.name} icon="palette" wide sub={<Source source={p.source} />} onClose={onClose} footer={actions}>
      <Example presetId={p.id} name={p.name}><PaletteBar zones={p.zones} others /></Example>
      <ReadGuide kind="recipe" id={p.id} zones={[...first, ...p.zones.filter((z) => !first.includes(z))]} own={p.zones} className="p-1 pt-2" />
    </Modal>
  );
}

/** The row at the top of Painting: back to the guide read last. It is looked up when an address of Painting opens, not under an open box: the page would move. */
function CarryOn({ edition, at }: { edition: Edition; at?: string }) {
  const [closed, setClosed] = useState(0);
  const last = useMemo(lastRead, [at, closed]);
  if (!last) return null;
  // The key closes the box of the row when the address changes under it, as with the browser's Back button
  return last.kind === 'scheme'
    ? <CarryOnScheme key={last.id} edition={edition} last={last} />
    : <CarryOnRecipe key={at ?? ''} edition={edition} last={last} onClosed={() => setClosed((n) => n + 1)} />;
}

function CarryOnScheme({ edition, last }: { edition: Edition; last: Reading }) {
  // Where the browser refuses to store schemes there is no row, and Painting works without
  const s = useLiveQuery(() => db.schemes.get(last.id).then((x) => x ?? null, () => null), [last.id]);
  if (s === null || (s && !drawnZones(s.zones).length)) return null;
  return <CarryOnRow last={last} title={s?.name} part={s ? partReached(last, s.zones)?.name : last.part > 0 ? last.name : undefined} href={schemeHref(edition, last.id, true)} />;
}

function CarryOnRecipe({ edition, last, onClosed }: { edition: Edition; last: Reading; onClosed: () => void }) {
  const [shown, setShown] = useState(false);
  const open = useOpen(edition);
  const p = PRESETS.find((x) => x.id === last.id);
  if (!p) return null;
  const load = (guide: boolean) => void open(newScheme(placeFor(p, parseSelector(p.for[0]).factionId), p.name, p), guide);
  return (
    <>
      <CarryOnRow last={last} title={p.name} part={partReached(last, p.zones)?.name} onOpen={() => setShown(true)} />
      {shown && <Preview preset={p} actions={<LoadButtons name={p.name} load={load} />} onClose={() => { setShown(false); onClosed(); }} />}
    </>
  );
}

const guidesHref = (edition: Edition, key: string) => routeHref({ edition, page: 'paint', id: key ? `guides.${key}` : 'guides' });

/** The way to the painting guides of the models of a faction or subfaction. */
function GuidesLink({ edition, place, name }: { edition: Edition; place: string; name: string }) {
  const n = GUIDES.filter((p) => p.for.some((k) => isUnder(k, place))).length;
  if (!n) return null;
  return <div className="p-2"><a className="btn btn-secondary" href={guidesHref(edition, place)}><Icon name="paint-brush" /> {n} Painting Guide{n === 1 ? '' : 's'} for {name} Models</a></div>;
}

/** The subfactions and the kill teams of a faction, each with the colours of its first scheme. */
function Parts({ edition, faction }: { edition: Edition; faction: PaintFaction }) {
  const parts = partsByName(faction);
  const lists: [string, Subfaction[]][] = [['Subfactions', parts.filter((s) => !s.killTeam)], ['Kill Teams', parts.filter((s) => s.killTeam)]];
  return lists.filter(([, list]) => list.length).map(([title, list]) => (
    <section key={title} className="px-2 pb-2">
      <h4 className="m-0 py-1">{title}</h4>
      <div className="kt-parts">
        {list.map((s) => {
          const key = selectorKey(faction.id, s.id);
          const scheme = ARMY_SCHEMES.find((p) => p.for.includes(key)) ?? ARMY_SCHEMES.find((p) => s.like?.some((like) => p.for.includes(like)));
          return (
            <a key={s.id} href={routeHref({ edition, page: 'paint', id: key })}>
              <span>{s.name}</span>
              {scheme ? <PaletteStrip zones={scheme.zones} height={14} /> : <span className="small greytext">{GUIDES.some((p) => p.for.includes(key)) ? 'Painting guide only' : 'No scheme yet'}</span>}
            </a>
          );
        })}
      </div>
    </section>
  ));
}

function Factions({ edition, selected }: { edition: Edition; selected?: string }) {
  const { factionId, subfactionId: asked } = parseSelector(selected);
  const [customName, setCustomName] = useState(lastCustomName);
  const [preview, setPreview] = useState<Preset | null>(null);
  useEffect(() => { setPreview(null); setQuery(''); }, [selected]); // another faction, or the browser's Back button
  const faction = factionOf(factionId);
  const part = subfactionOf(faction, asked);
  const subfactionId = part?.id ?? (faction && asked === CUSTOM ? CUSTOM : undefined);
  const groups = useMemo(() => presetGroups(ARMY_SCHEMES, factionId, subfactionId), [factionId, subfactionId]);
  const place: Place = { factionId: faction?.id, subfactionId, ...(subfactionId === CUSTOM && customName.trim() && { customName: customName.trim() }) };
  const here = subfactionId === CUSTOM ? customName.trim() || 'your own subfaction' : part?.name ?? faction?.name;
  const open = useOpen(edition);
  const load = (p: Preset, guide: boolean) => void open(newScheme(placeFor(p, faction?.id, subfactionId, place.customName), place.customName ?? p.name, p), guide);
  const scratch = () => void open(newScheme(place, place.customName ?? part?.name ?? faction?.name ?? 'New Scheme'), false);
  const actions = (p: Preset) => <LoadButtons name={p.name} load={(guide) => load(p, guide)} />;
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<SourceKind | ''>('');
  const all = useMemo(() => groups.flatMap((g) => g.presets), [groups]);
  const kinds = (Object.keys(SOURCE_KINDS) as SourceKind[]).filter((k) => all.some((p) => p.source.kind === k));
  const wanted = kinds.includes(kind as SourceKind) ? kind : '';
  const filtering = !!wanted || !!query.trim();
  const shown = !filtering ? groups : groups
    .map((g) => ({ ...g, presets: g.presets.filter((p) => (!wanted || p.source.kind === wanted) && (!query.trim() || finds(plain(`${p.name} ${p.source.title}`), query.trim()))) }))
    .filter((g) => g.presets.length);
  const exact = groups[0]?.kind === 'exact';
  // A faction by itself lists its subfactions, then only the schemes for any of its armies. A subfaction leaves out the others,
  // unless there is nothing of its own to start from.
  const overview = !!faction && !subfactionId && faction.subfactions.length > 0 && !filtering;
  const cards = shown.filter((g) => g.kind !== 'other' || !exact || filtering)
    .flatMap((g) => g.presets.map((p) => ({ p, suits: g.kind === 'exact' ? undefined : g.title })))
    .filter(({ p }) => !overview || p.for.includes(faction.id));
  const choice = `${selected}|${wanted}|${query}`;
  const [more, setMore] = useState({ choice, count: PAGE });
  const limit = more.choice === choice ? more.count : PAGE;
  return (
    <>
      <PlacePicker
        factionId={faction?.id} subfactionId={subfactionId} customName={customName} onCustomName={(name) => setCustomName(lastCustomName = name)}
        onChange={(...to) => go({ edition, page: 'paint', id: selectorKey(...to) }, true)}
      >
        {(exact || overview) && <Button onClick={scratch}><Icon name="far plus-square" /> Build From Scratch</Button>}
      </PlacePicker>
      {!faction ? (
        <>
          <p className="px-2 pt-1 pb-3 m-0 noprint">A colour scheme is the paints for a whole force. A painting guide is how one model was painted, step by step. A recipe is the steps for one part of a model.</p>
          <FactionList edition={edition} />
        </>
      ) : (
        <>
          {!exact && !overview && (
            <div className="px-2 pb-1">
              <p className="m-0 pb-1">
                <Icon name="paint-brush" className="orangetext" /> There is no ready-made scheme for {here}{subfactionId === CUSTOM ? '' : ' yet'}. Build one from
                scratch{groups.length ? ', or start from one below' : ''}.
              </p>
              <Button kind={groups.length ? 'secondary' : 'primary'} onClick={scratch}><Icon name="far plus-square" /> Build From Scratch</Button>
            </div>
          )}
          {all.length > 8 && (
            <div className="d-flex flex-wrap align-items-center gap-2 px-2 pb-1">
              <TextInput type="search" label="Search schemes" hideLabel placeholder="Search schemes" value={query} onChange={setQuery} />
              {kinds.length > 1 && !overview && (
                <div className="kt-chips" role="group" aria-label="Source of the recipe">
                  {(['', ...kinds] as const).map((k) => (
                    <button key={k} type="button" className="kt-chip" aria-pressed={wanted === k} onClick={() => setKind(k)}>{k ? SOURCE_KINDS[k] : 'All'}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          {overview && <Parts edition={edition} faction={faction} />}
          {overview && cards.length > 0 && <h4 className="m-0 px-2 py-1">Colour Schemes for Any {faction.name} Force</h4>}
          <div className="kt-cards">
            {cards.slice(0, limit).map(({ p, suits }) => <PresetCard key={p.id} preset={p} suits={suits} actions={actions(p)} onPreview={() => setPreview(p)} />)}
          </div>
          {cards.length > limit && (
            <div className="p-2">
              <Button onClick={() => setMore({ choice, count: limit + PAGE * 2 })}><Icon name="caret-down" /> Show More</Button>{' '}
              <span className="small greytext">{limit} of {cards.length} schemes</span>
            </div>
          )}
          {filtering && !shown.length && <Empty>No scheme matches. <button type="button" className="kt-plain text-decoration-underline" onClick={() => { setQuery(''); setKind(''); }}>Show all</button></Empty>}
          {subfactionId && <div className="px-2 pt-1"><a href={routeHref({ edition, page: 'paint', id: faction.id })}><Icon name="arrow-left" /> All {faction.name}</a></div>}
          {subfactionId !== CUSTOM && <GuidesLink edition={edition} place={selectorKey(faction.id, subfactionId)} name={here!} />}
        </>
      )}
      {preview && <Preview preset={preview} actions={actions(preview)} onClose={() => setPreview(null)} />}
    </>
  );
}

/** The painting guides of single models, by faction and by the part or effect they show. */
function Guides({ edition, selected }: { edition: Edition; selected?: string }) {
  const { factionId, subfactionId } = parseSelector(selected);
  const faction = factionOf(factionId);
  const part = subfactionOf(faction, subfactionId);
  const place = selectorKey(faction?.id, part?.id);
  const [topicId, setTopic] = useState('');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<Preset | null>(null);
  const open = useOpen(edition);
  const topic = TOPICS.find((t) => t.id === topicId);
  const inPlace = useMemo(() => (place ? GUIDES.filter((p) => p.for.some((k) => isUnder(k, place))) : GUIDES), [place]);
  const found = useMemo(() => (query.trim() ? inPlace.filter((p) => finds(guideText(p), query.trim())) : inPlace), [inPlace, query]);
  const shown = topic ? found.filter((p) => zonesOn(p, topic).length) : found;
  const choice = `${place}|${topicId}|${query}`;
  const [more, setMore] = useState({ choice, count: PAGE });
  const limit = more.choice === choice ? more.count : PAGE;
  const has = (key: string) => GUIDES.some((p) => p.for.some((k) => isUnder(k, key)));
  const to = (key: string) => go({ edition, page: 'paint', id: key ? `guides.${key}` : 'guides' }, true);
  const actions = (p: Preset) => <LoadButtons name={p.name} load={(guide) => void open(newScheme(placeFor(p, faction?.id, part?.id), p.name, p), guide)} />;
  return (
    <>
      <p className="px-2 pt-2 m-0">How single models were painted, step by step. Pick a part or an effect to see only how that was done, on any model.</p>
      <div className="row m-0 p-1 g-2 kt-fields">
        <TextInput className="col-12 col-md" type="search" label="Search" placeholder="e.g. power sword, Commissar, NRM" value={query} onChange={setQuery} />
        <Select
          className="col-6 col-md" label="Faction" value={faction?.id ?? ''} onChange={to}
          options={[{ value: '', label: 'All' }, ...FACTIONS.filter((f) => has(f.id)).map((f) => ({ value: f.id, label: f.name, group: f.group }))]}
        />
        <Select
          className="col-6 col-md" label={PART} value={part?.id ?? ''} onChange={(v) => to(selectorKey(faction?.id, v))}
          options={[{ value: '', label: 'All' }, ...(faction ? partsByName(faction) : []).filter((s) => has(selectorKey(faction!.id, s.id))).map((s) => ({ value: s.id, label: s.name }))]}
        />
      </div>
      <div className="kt-chips px-2 pt-1" role="group" aria-label="Part or effect">
        <button type="button" className="kt-chip" aria-pressed={!topic} onClick={() => setTopic('')}>Whole Models <span className="small">{found.length}</span></button>
        {TOPICS.map((t) => {
          const n = found.filter((p) => zonesOn(p, t).length).length;
          return (
            <button key={t.id} type="button" className="kt-chip" aria-pressed={topic === t} disabled={!n && topic !== t} onClick={() => setTopic(t.id)}>
              <Icon name={t.icon} /> {t.label} <span className="small">{n}</span>
            </button>
          );
        })}
      </div>
      <div className="kt-cards">
        {shown.slice(0, limit).map((p) => <PresetCard key={p.id} preset={p} topic={topic} actions={actions(p)} onPreview={() => setPreview(p)} />)}
      </div>
      {shown.length > limit && (
        <div className="p-2">
          <Button onClick={() => setMore({ choice, count: limit + PAGE * 2 })}><Icon name="caret-down" /> Show More</Button>{' '}
          <span className="small greytext">{limit} of {shown.length} guides</span>
        </div>
      )}
      {!shown.length && <Empty>No guide matches. <button type="button" className="kt-plain text-decoration-underline" onClick={() => { setQuery(''); setTopic(''); to(''); }}>Show all</button></Empty>}
      {faction && <div className="px-2 pb-2"><a href={routeHref({ edition, page: 'paint', id: place })}><Icon name="palette" /> {part?.name ?? faction.name} colour schemes</a></div>}
      {preview && <Preview preset={preview} topic={topic} actions={actions(preview)} onClose={() => setPreview(null)} />}
    </>
  );
}

const texts = new Map<string, string>();
/** What a search looks through: the name, the source, the parts, and the notes. */
function guideText(p: Preset): string {
  let text = texts.get(p.id);
  if (text === undefined) texts.set(p.id, text = plain([p.name, p.source.title, ...p.zones.flatMap((z) => [z.name, z.notes, ...z.steps.map((s) => s.note)])].join(' ')));
  return text;
}

function FactionList({ edition }: { edition: Edition }) {
  return (
    <div className="kt-factions px-2">
      {[...new Set(FACTIONS.map((f) => f.group))].map((group) => (
        <div key={group} className="pb-2">
          <h5 className="m-0 orangetext" style={{ breakAfter: 'avoid' }}>{group}</h5>
          {FACTIONS.filter((f) => f.group === group).map((f) => (
            <div key={f.id} className="line-top-light d-flex justify-content-between py-1" style={{ breakInside: 'avoid' }}>
              <a href={routeHref({ edition, page: 'paint', id: f.id })}>{f.name}</a>
              <span className="small greytext">{count(presetCount.get(f.id))}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const SOURCE_ICON: Record<SourceKind, string> = {
  'white-dwarf': 'newspaper', book: 'book', guide: 'paint-brush', elminiaturista: 'paint-brush', nrm: 'paint-brush', standard: 'shield-alt',
};
/** The painters whose guides are schemes here, and where they publish them. */
const PAINTER: Partial<Record<SourceKind, string>> = { elminiaturista: 'https://www.patreon.com/elminiaturista', nrm: 'https://www.patreon.com/nrmpaint' };

export function Source({ source }: { source: SchemeSource }) {
  const url = PAINTER[source.kind];
  return (
    <span>
      <Icon name={SOURCE_ICON[source.kind]} />{' '}
      {url ? <>Painting guide by <a href={url} target="_blank" rel="noreferrer">{source.title}</a></> : source.kind === 'standard' ? 'Usual colours of this force, not a recipe from a book' : sourceTitle(source.title)}
    </span>
  );
}

/** The photo of a preset's model, if there is one, beside the palette. */
export function Example({ presetId, name, children }: { presetId?: string; name: string; children: React.ReactNode }) {
  const photo = photoOf(presetId);
  return photo ? <div className="kt-example"><ExamplePhoto photo={photo} name={name} />{children}</div> : children;
}

/** The zones of a scheme, each with its colours. */
function ZoneList({ zones }: { zones: { name: string; steps: Pick<PaintStep, 'paintId' | 'mix'>[] }[] }) {
  return (
    <ul className="kt-zonelist">
      {zones.filter((z) => z.steps.length).map((z, i) => (
        <li key={i}><span>{z.name}</span><span>{palette([z]).map((p) => <PaintSwatch key={p.paintId} paints={[paintById(p.paintId)]} className="kt-small" />)}</span></li>
      ))}
    </ul>
  );
}

/** With a topic, only the zones that show it. */
export function PresetCard({ preset: p, suits, topic, actions, onPreview }: { preset: Preset; suits?: string; topic?: Topic; actions: React.ReactNode; onPreview: () => void }) {
  const photo = photoOf(p.id);
  const zones = topic ? zonesOn(p, topic) : p.zones;
  return (
    <div className="card darkcard kt-preset">
      <h4 className="orange m-0 p-1 text-break">{p.name}</h4>
      {photo && <button type="button" className="kt-plain" aria-label={`Painting guide of ${p.name}`} onClick={onPreview}><ExamplePhoto photo={photo} name={p.name} /></button>}
      <PaletteStrip zones={zones} />
      <div className="p-1 flex-grow-1"><ZoneList zones={zones} /></div>
      {suits && <div className="px-1 small greytext"><Icon name="users" /> {suits}</div>}
      <div className="p-1 small greytext"><Source source={p.source} /></div>
      <div className="p-1">{actions}{' '}<Button small title={`Read the painting guide of ${p.name}`} onClick={onPreview}>Read</Button></div>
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
  const [faction, setFaction] = useState('');
  const [part, setPart] = useState('');
  const [range, setRange] = useState('');
  const importFile = async () => {
    const [f] = await pickFiles();
    if (!f) return;
    try {
      notify(`Imported ${(await importScheme(f)).name}`);
    } catch (e) {
      notify(`Couldn't import: ${(e as Error).message}`, true);
    }
  };
  if (!schemes) return <Loading>Loading Schemes...</Loading>;
  // Each box offers what the ones before it leave, so no choice leads to an empty list
  const factions = [...new Map(schemes.filter((s) => s.factionId).map((s) => [s.factionId!, factionOf(s.factionId)?.name ?? s.factionId!]))].sort((a, b) => a[1].localeCompare(b[1]));
  const factionId = factions.some(([id]) => id === faction) ? faction : '';
  const inFaction = schemes.filter((s) => !factionId || s.factionId === factionId);
  const partKey = (s: ColourScheme) => (s.subfactionId === CUSTOM ? `${CUSTOM}:${s.customName ?? ''}` : s.subfactionId);
  const partName = (s: ColourScheme) => (s.subfactionId === CUSTOM ? s.customName || 'Custom / Homebrew' : subfactionOf(factionOf(s.factionId), s.subfactionId)?.name ?? s.subfactionId!);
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
        {!schemes.length && <p className="mb-2">You don't have any colour schemes yet. Save one from <a href={routeHref({ edition, page: 'paint' })}>your faction</a>, build a new scheme or import a scheme file.</p>}
        <Button kind="primary" onClick={() => setCreating(true)}><Icon name="far plus-square" /> New Scheme</Button>{' '}
        <Button onClick={() => void importFile()}><Icon name="file-import" /> Import Scheme File</Button>
      </div>
      {(schemes.length > 1 || query) && (
        <div className="row m-0 p-1 pt-0 g-2 kt-fields">
          <TextInput className="col-12 col-md-6 col-xl" type="search" label="Search" value={query} onChange={setQuery} placeholder="Name of a scheme" />
          <Select className="col-12 col-md-6 col-xl" label="Faction" value={factionId} onChange={setFaction} options={any('All', factions)} />
          <Select className="col-6 col-md-6 col-xl" label={PART} value={partId} onChange={setPart} options={any('All', parts)} />
          <Select className="col-6 col-md-6 col-xl" label="Paint Range" value={rangeId} onChange={setRange} options={any('All', ranges.map((r) => [r.id, r.label]))} />
        </div>
      )}
      <div className="kt-cards">
        {shown.map((s) => <SchemeCard key={s.id} scheme={s} edition={edition} onDetails={() => setEditing(s)} />)}
      </div>
      {schemes.length > 0 && !shown.length && <Empty>No scheme matches these filters.</Empty>}
      {creating && <SchemeDetails edition={edition} onClose={() => setCreating(false)} />}
      {editing && <SchemeDetails edition={edition} scheme={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

export function SchemeCard({ scheme: s, edition, onDetails }: { scheme: ColourScheme; edition: Edition; onDetails: () => void }) {
  const href = schemeHref(edition, s.id);
  return (
    <div className="card darkcard">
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
      <div className="p-1">{placeName(s)}</div>
      <div className="p-1 flex-grow-1"><ZoneList zones={s.zones} /></div>
      <div className="p-1">
        {rangesIn(s).map((r) => <Badge key={r}>{rangeOf(r).short}</Badge>)}
        {s.zones.some((z) => z.notes.trim()) && <span className="small greytext"><Icon name="sticky-note" /> Recipe notes</span>}
      </div>
    </div>
  );
}

/** Name and faction of a new scheme, or of one you have. */
export function SchemeDetails({ edition, scheme, onClose }: { edition: Edition; scheme?: ColourScheme; onClose: () => void }) {
  const [name, setName] = useState(scheme?.name ?? '');
  const [place, setPlace] = useState<Place>({ factionId: scheme?.factionId, subfactionId: scheme?.subfactionId });
  const [customName, setCustomName] = useState(scheme?.customName ?? '');
  const at = { ...place, customName: place.subfactionId === CUSTOM && customName.trim() ? customName.trim() : undefined };
  const fallback = at.customName ?? subfactionOf(factionOf(at.factionId), at.subfactionId)?.name ?? factionOf(at.factionId)?.name ?? 'New Scheme';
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
      changed={name !== (scheme?.name ?? '') || customName !== (scheme?.customName ?? '') || place.factionId !== scheme?.factionId || place.subfactionId !== scheme?.subfactionId}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={() => void save()}>{scheme ? 'Save' : 'Create'}</Button></>}
    >
      <TextInput className="p-2 pb-0" label="Scheme Name" value={name} onChange={setName} placeholder={scheme?.name ?? fallback} />
      <p className="px-2 pt-2 m-0">Pick the faction from the list, or it won't be saved.</p>
      <PlacePicker stacked {...place} customName={customName} onCustomName={setCustomName} onChange={(factionId, subfactionId) => setPlace({ factionId, subfactionId })} />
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
