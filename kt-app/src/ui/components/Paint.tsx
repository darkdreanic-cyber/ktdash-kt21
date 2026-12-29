// Building blocks of the painting pages: swatches, the palette bar, the paint picker, Find Similar Paint and the painting guide.
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { colourFamily, inkOn } from '../../core/colour.ts';
import { pieces, wordsFor, type GlossaryWord } from '../../core/glossary.ts';
import { matchWord, paintsOf, palette, similarPaints, type Match, type Paint, type PaintRangeId, type PaintStep, type PaintType, type Technique } from '../../core/paint.ts';
import type { Edition } from '../../core/types.ts';
import { GLOSSARY } from '../../data/glossary.ts';
import { alternatives, type Alternative } from '../../data/paints/alternatives.ts';
import { FINISHES, PAINTS, RANGES, RANGE_NAMES, hasFinish, paintById, rangeOf } from '../../data/paints/index.ts';
import { plateOf } from '../../data/paints/plate.ts';
import type { Photo } from '../../data/presets/photos.ts';
import { ROOT } from '../../site.ts';
import { useEdition } from '../../store/appStore.ts';
import { routeHref } from '../../store/route.ts';
import { showTiles, useTiles } from '../../store/settings.ts';
import { Badge, Button, Checkbox, Icon, Modal, PopupButton, Select, TextInput, cx } from './ui.tsx';

/** Lower case without accents and apostrophes, so "vashya" finds "Vash'ya". */
export function plain(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();
}

export function finds(text: string, query: string): boolean {
  return plain(query).split(/\s+/).every((word) => text.includes(word));
}

/** The painting words a search finds: by the word, its other names and its meaning. */
export function wordsFound(rows: readonly GlossaryWord[], query: string): readonly GlossaryWord[] {
  return query.trim() ? rows.filter((r) => finds(plain(`${r.word} ${r.also} ${r.means}`), query.trim())) : rows;
}

export function RangeBadge({ paint }: { paint: Paint }) {
  const r = rangeOf(paint.range);
  return <Badge title={`${r.label} by ${r.brand}`}>{r.short}</Badge>;
}

function TypeBadge({ paint }: { paint: Paint }) {
  return <span className="badge fw-normal me-1 kt-type">{paint.type}{paint.metallic && paint.type !== 'Metallic' ? ' metallic' : ''}</span>;
}

/** The types that change what you buy or how you use it. A Base, Layer or Matte pot needs no word. */
const TOLD: ReadonlySet<PaintType> = new Set(['Spray', 'Primer', 'Air', 'Dry', 'Shade', 'Contrast', 'Instant', 'Technical']);

/** The type in the guide, the palette and its stand-ins, which have no room for every one. Not when the range's badge already says it. */
function KindBadge({ paint }: { paint: Paint }) {
  return TOLD.has(paint.type) && paint.type !== rangeOf(paint.range).short ? <TypeBadge paint={paint} /> : null;
}

export function PaintTags({ paint }: { paint: Paint }) {
  return (
    <>
      <RangeBadge paint={paint} />
      <TypeBadge paint={paint} />
      {paint.retired && <span className="badge fw-normal me-1 kt-type" title="No longer in the maker's shop: use Find Similar Paint for one that is">Not sold now</span>}
    </>
  );
}

/** A paint's colour as a CSS background: shades and one-coat paints run from their light tone to the dark one. */
export function paintFill(p: Paint | undefined, direction = '135deg'): string {
  if (!p) return 'transparent';
  return p.tones ? `linear-gradient(${direction}, ${p.tones[0]} 10%, ${p.hex}, ${p.tones[1]} 90%)` : p.hex;
}

/**
 * The box of colour of a paint, or side by side those of a mix. A saved scheme can hold a paint that is gone: its place stays empty.
 * `tiles`: draw one paint as a plate of raised tiles, unless that is switched off. Only for a box the styles have a plate for: 38 px,
 * and 64 px with kt-large. `flat`: also give the plate the flat box's colours, for print.
 */
export function PaintSwatch({ paints, className, tiles, flat }: { paints: (Paint | undefined)[]; className?: string; tiles?: boolean; flat?: boolean }) {
  const on = useTiles();
  if (tiles && on && paints.length === 1 && paints[0]) {
    const { kind, grain, style } = plateOf(paints[0]);
    return <span className={cx('kt-swatch kt-plate', kind !== 'paint' && `kt-${kind}`, grain && 'kt-grain', className)} style={(flat ? { ...style, '--flat': paintFill(paints[0]) } : style) as CSSProperties} aria-hidden="true" />;
  }
  const hexes = paints.map((p) => p?.hex ?? 'transparent');
  const fill = paints.length === 1 ? paintFill(paints[0]) : `linear-gradient(90deg, ${hexes.map((h, i) => `${h} ${(i / hexes.length) * 100}% ${((i + 1) / hexes.length) * 100}%`).join(', ')})`;
  return <span className={cx('kt-swatch', className)} style={{ background: fill }} aria-hidden="true" />;
}

type StepPaints = Pick<PaintStep, 'paintId' | 'mix'>;

/** The colour of a step's paint, or those of its mix. */
export function StepSwatch({ step, className, tiles, flat }: { step: StepPaints; className?: string; tiles?: boolean; flat?: boolean }) {
  return <PaintSwatch paints={paintsOf(step).map(paintById)} className={className} tiles={tiles} flat={flat} />;
}

/** "Mephiston Red + Abaddon Black", each with its range; with `kind` also the type where it matters, with `tags` always. */
export function StepNames({ step, tags, kind }: { step: StepPaints; tags?: boolean; kind?: boolean }) {
  return paintsOf(step).map((id, i) => {
    const p = paintById(id);
    return <Fragment key={id}>{i > 0 && ' + '}<strong>{p?.name ?? 'Unknown paint'}</strong>{' '}{p && (tags ? <PaintTags paint={p} /> : <><RangeBadge paint={p} />{kind && <KindBadge paint={p} />}</>)}</Fragment>;
  });
}

type Zones = { name: string; steps: StepPaints[] }[];

/** Every paint of a scheme as a band of colour. */
export function PaletteStrip({ zones, height = 36 }: { zones: Zones; height?: number }) {
  const paints = palette(zones).map((p) => paintById(p.paintId)).filter((p) => p !== undefined);
  return (
    <div className="kt-strip" style={{ height }} role="img" aria-label={paints.length ? `Colours: ${paints.map((p) => p.name).join(', ')}` : 'No colours yet'}>
      {paints.map((p) => <span key={p.id} style={{ background: paintFill(p, 'to bottom') }} title={p.name} />)}
    </div>
  );
}

/** A stand-in for a paint, or the mix that makes one. */
function Stand({ paints, ratio, distance, why, thin }: Alternative) {
  return (
    <li title={why ?? (distance === undefined ? 'The stand-in NRM Paint names' : `${matchWord(distance)} (colour difference ${distance.toFixed(1)})`)}>
      <StepSwatch step={{ paintId: paints[0].id, mix: paints.slice(1).map((p) => p.id) }} className="kt-small" />
      {/* An Air paint is thin already */}
      <span>{paints.map((p) => p.name).join(' + ')}{ratio && ` ${ratio}`}{thin && paints[0].type !== 'Air' && ' thinned'} <RangeBadge paint={paints[0]} /><KindBadge paint={paints[0]} /></span>
    </li>
  );
}

/** The live preview: each paint with its colour, name, range and the zones it is on, and `others`: what to use in its place. */
export function PaletteBar({ zones, others }: { zones: Zones; others?: boolean }) {
  const used = palette(zones);
  if (!used.length) return null;
  return (
    <div className={cx('kt-palette', others && 'kt-others')} role="list" aria-label="Palette" tabIndex={0}>
      {used.map(({ paintId, zones: on }) => {
        const p = paintById(paintId);
        return (
          <div key={paintId} role="listitem" title={on.join(', ')}>
            <span className="kt-hex" style={p && { background: p.tones ? `${paintFill(p, '90deg')} bottom / 100% 45% no-repeat, ${p.hex}` : p.hex, color: inkOn(p.hex) }}>{p?.hex.toUpperCase() ?? '?'}</span>
            <span>
              <strong>{p?.name ?? 'Unknown paint'}{p?.type === 'Spray' && ' spray can'}</strong>
              <span>{p && <><RangeBadge paint={p} /><KindBadge paint={p} /></>}<span className="small greytext">{on.join(', ')}</span></span>
              {others && p && alternatives(p).length > 0 && <ul className="kt-stands" aria-label={`In place of ${p.name}`}>{alternatives(p).map((a, i) => <Stand key={i} {...a} />)}</ul>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** An example model in these colours. The edges are filled with the picture itself, blurred. */
export function ExamplePhoto({ photo, name, className }: { photo: Photo; name: string; className?: string }) {
  const src = `${ROOT}img/painting/${photo.file}.webp`;
  const [broken, setBroken] = useState(false); // offline, and not seen before
  if (broken) return null;
  return (
    <span className={cx('kt-photo', className)}>
      <img src={src} alt="" loading="lazy" aria-hidden="true" />
      <img src={src} alt={`Example model: ${name}`} loading="lazy" onError={() => setBroken(true)} />
      {photo.credit && <span className="small">{photo.credit}</span>}
    </span>
  );
}

/** The address of the Painting Words page. */
export const wordsHref = (edition: Edition) => routeHref({ edition, page: 'paint', id: 'words' });

/** A meaning. A painting word in it opens its own meaning: from the page in a box, in a box in place of what the box shows. */
export function Meaning({ row, shown, all }: { row: GlossaryWord; shown: readonly string[]; all?: boolean }) {
  return pieces(row.means, shown).map((p, i) => {
    const to = typeof p === 'string' ? undefined : GLOSSARY.find((r) => r.word === p.word);
    if (typeof p === 'string' || !to) return typeof p === 'string' ? p : p.text;
    return <PopupButton key={i} inline title={to.word} body={<Meanings rows={[to]} box={to.word} all={all} />} className="kt-wordin dottedline">{p.text}</PopupButton>;
  });
}

/**
 * Painting words with their meanings. `box`: the title of the box they stand in; none on the Painting Words page. `all`: that box, and
 * every box opened from it, ends with the way to the page; a box opened on the page has none.
 */
export function Meanings({ rows, box, all }: { rows: readonly GlossaryWord[]; box?: string; all?: boolean }) {
  const edition = useEdition();
  const list = useRef<HTMLDListElement>(null);
  // Another word in the same box: React keeps the box, so nothing else brings it to its top or keeps the focus that stood on the tapped word
  useLayoutEffect(() => {
    const box = list.current?.closest('.kt-modal');
    if (!box) return;
    box.scrollTop = 0;
    box.querySelector<HTMLElement>('.btn-close')?.focus({ preventScroll: true });
  }, [rows]);
  const named = rows.length === 1 && rows[0].word.toLowerCase() === box?.toLowerCase(); // the title says the word already
  return (
    <>
      <dl className="kt-words" ref={list}>
        {rows.map((r) => (
          <div key={r.word}>
            <dt>{named ? <span className="visually-hidden">{r.word}</span> : r.word}{r.also && <span className="small greytext"> Also called: {r.also}</span>}</dt>
            <dd><Meaning row={r} shown={box === undefined ? [r.word] : rows.map((x) => x.word)} all={all} /></dd>
          </div>
        ))}
      </dl>
      {all && <a className="kt-wordslink" href={wordsHref(edition)}>All painting words</a>}
    </>
  );
}

/** Whether the glossary explains any of these tags. */
export const isExplained = (tags: readonly Technique[], words: readonly GlossaryWord[] = GLOSSARY) => tags.some((t) => wordsFor(words, t).length > 0);

/** The technique tags of a step. A tag the glossary explains opens its meaning; any other is plain words, as before. */
export function Techniques({ tags, words = GLOSSARY }: { tags: readonly Technique[]; words?: readonly GlossaryWord[] }) {
  return tags.map((t, i) => {
    const rows = wordsFor(words, t);
    return <Fragment key={t}>{i > 0 && ' + '}{rows.length ? <PopupButton inline title={t} body={<Meanings rows={rows} box={t} all />} className="kt-word dottedline">{t}</PopupButton> : t}</Fragment>;
  });
}

/** Painting words that stay plain as the name of a part: there Mask is the mask a model wears, not masking before a spray. */
const NOT_A_HEADING: readonly string[] = ['mask'];

/** The painting word a part's name is, alone or with a remark in brackets behind it: "Basing", "Basing (rocks)". */
function wordOfZone(name: string, words: readonly GlossaryWord[]): { row: GlossaryWord; text: string; remark?: string } | undefined {
  const [, text, remark] = /^(.+) (\([^()]+\))$/.exec(name.trim()) ?? [undefined, name.trim()];
  const word = text.toLowerCase();
  const row = NOT_A_HEADING.includes(word) ? undefined : words.find((r) => r.word.toLowerCase() === word);
  return row && { row, text, remark };
}

/** The name of a part. A painting word in it opens its meaning; the remark behind the word stays plain. */
export function ZoneName({ name, words }: { name: string; words: readonly GlossaryWord[] }) {
  const found = wordOfZone(name, words);
  if (!found) return [name];
  const { row, text, remark } = found;
  const link = <PopupButton key="word" inline title={row.word} body={<Meanings rows={[row]} box={row.word} all />} className="kt-word dottedline">{text}</PopupButton>;
  return remark ? [link, ` ${remark}`] : [link];
}

/** The parts a guide draws: those with a step or a note. */
export const drawnZones = <T extends { steps: readonly unknown[]; notes: string }>(zones: readonly T[]): T[] => zones.filter((z) => z.steps.length || z.notes.trim());

/** The recipe zone by zone, to paint from. `words`: the glossary, which a test may leave empty. */
export function Guide({ zones, words = GLOSSARY }: { zones: { name: string; steps: Omit<PaintStep, 'id'>[]; notes: string }[]; words?: readonly GlossaryWord[] }) {
  const tiled = useTiles();
  const drawn = drawnZones(zones);
  const explained = drawn.some((z) => wordOfZone(z.name, words) || z.steps.some((s) => isExplained(s.techniques, words)));
  return (
    <>
    {explained && <p className="small greytext noprint m-0 pb-1">Tap an underlined word to see what it means.</p>}
    <div className={cx('kt-guide', tiled && 'kt-tiled')}>
      {drawn.map((z, n) => (
        <section key={n} className="line-top-light">
          <h5 className="m-0 pt-1"><ZoneName name={z.name} words={words} /></h5>
          <ol>
            {z.steps.map((s, i) => (
              <li key={i}>
                <StepSwatch step={s} tiles flat />
                <div>
                  {s.techniques.length > 0 && <span className="orangetext"><Techniques tags={s.techniques} words={words} />: </span>}
                  <StepNames step={s} kind />
                  {s.note && <div className="small">{s.note}</div>}
                </div>
              </li>
            ))}
          </ol>
          {z.notes.trim() && <p className="kt-notes small">{z.notes}</p>}
        </section>
      ))}
    </div>
    </>
  );
}

export interface Choice {
  value: string;
  label: string;
  group?: string;
  /** Small text on the right. */
  hint?: string;
}

/** On a touch screen, show what was chosen instead of the keyboard. */
function hideKeyboard() {
  if (matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
}

/** A select box you can type in. `more` are choices that only turn up in a search. */
export function SearchSelect(props: {
  label: string; value: string | undefined; options: Choice[]; more?: Choice[]; onChange: (value: string | undefined) => void; placeholder?: string; disabled?: boolean; className?: string;
}) {
  const { label, value, options, more, onChange, placeholder, disabled } = props;
  const id = useId();
  const [query, setQuery] = useState<string | null>(null); // null: closed
  const [at, setAt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const open = query !== null;
  // Close on the click elsewhere, not already when its press takes the focus: in a dialog the buttons move up as the list goes
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setQuery(null); };
    document.addEventListener('click', away);
    return () => document.removeEventListener('click', away);
  }, [open]);
  const current = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    if (!query) return options;
    const hit = (o: Choice) => finds(plain(`${o.label} ${o.group ?? ''}`), query);
    return [...options.filter(hit), ...(more ?? []).filter((o) => finds(plain(o.label), query)).slice(0, 40)];
  }, [options, more, query]);
  useEffect(() => { if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [open, at]);
  const show = () => {
    if (open || disabled) return;
    setQuery('');
    setAt(Math.max(0, options.findIndex((o) => o.value === value)));
  };
  const choose = (o: Choice | undefined) => {
    if (!o) return;
    setQuery(null);
    if (o.value !== value) onChange(o.value);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) show();
      else setAt((at + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % Math.max(1, shown.length));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      choose(shown[at]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setQuery(null);
    } else if (e.key === 'Tab') setQuery(null);
  };
  const onBlur = () => {
    if (!document.documentElement.matches(':active')) setTimeout(() => setQuery(null), 100); // no press: another window, or a phone's keyboard closed
  };
  let group: string | undefined;
  return (
    <div ref={root} className={cx('kt-search', props.className)}>
      <label className="h6 cinzel d-block m-0" htmlFor={id}>{label}</label>
      <div className="position-relative">
        <input
          id={id} type="text" className="form-select" autoComplete="off" spellCheck={false} disabled={disabled}
          role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && shown[at] ? `${id}-${at}` : undefined}
          placeholder={open ? current?.label ?? 'Type to search' : placeholder} value={query ?? current?.label ?? ''}
          onClick={show} onBlur={onBlur} onKeyDown={onKeyDown}
          // Typing in the closed box, which shows the choice, starts a new search
          onChange={(e) => { setQuery(open ? e.target.value : (e.nativeEvent as InputEvent).data ?? ''); setAt(0); }}
        />
        {value !== undefined && !open && !disabled && (
          <button type="button" className="kt-plain kt-tap kt-icon kt-clear" aria-label={`Clear ${label}`} title="Clear" onClick={() => onChange(undefined)}><Icon name="times" /></button>
        )}
        {open && (
          <ul ref={list} tabIndex={-1} id={`${id}-list`} role="listbox" aria-label={label} className="dropdown-menu dropdown-menu-dark show" onMouseDown={(e) => e.preventDefault()}>
            {shown.map((o, i) => {
              const head = o.group !== group ? (group = o.group) : undefined;
              return [
                head && <li key={`g-${head}`} role="presentation" className="dropdown-header">{head}</li>,
                <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === at} className={cx('dropdown-item', i === at && 'active')} onClick={() => { choose(o); hideKeyboard(); }}>
                  <span>{o.label}</span>{o.hint && <span className="small">{o.hint}</span>}
                </li>,
              ];
            })}
            {!shown.length && <li className="dropdown-item disabled" role="presentation">Nothing found</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

/** What a paint can be found by: name, range, maker, type and colour family. */
const WORDS = new Map(PAINTS.map((p) => {
  const r = rangeOf(p.range);
  return [p.id, plain(`${p.name} ${r.label} ${r.brand} ${p.type} ${colourFamily(p.hex, p.metallic)} ${p.metallic ? 'metallic' : ''} ${p.hex}`)];
}));

const PAGE = 150;
const MORE = 300;

/** What the row of ranges has chosen: all of them (''), one range, or all the ranges of one maker. */
type RangeChoice = PaintRangeId | '' | `maker:${string}`;

/** The makers in the order of their first range, each with its ranges. */
const MAKERS = [...new Set(RANGES.map((r) => r.brand))].map((brand) => ({ brand, ranges: RANGES.filter((r) => r.brand === brand) }));

export function rangesChosen(choice: RangeChoice) {
  return choice ? RANGES.filter((r) => r.id === choice || `maker:${r.brand}` === choice) : RANGES;
}

/** A range among its maker's others: "Model Color" where the short name repeats the maker ("Vallejo MC"), else the short name. */
function besideOthers(r: (typeof RANGES)[number]): string {
  return r.short.startsWith(`${r.brand} `) ? r.label.slice(r.brand.length + 1) : r.short;
}

/** One button for each maker; a maker with several ranges opens them in a second row. */
export function RangePills(props: { value: RangeChoice; onChange: (r: RangeChoice) => void; all: string }) {
  const maker = props.value ? rangesChosen(props.value)[0].brand : '';
  const open = MAKERS.find((m) => m.brand === maker && m.ranges.length > 1);
  // `name`: what a screen reader says in place of the button's words (M292)
  const chip = (value: RangeChoice, title: string, pressed: boolean, word: ReactNode, name?: string) => (
    <button key={value} type="button" className="kt-chip" aria-pressed={pressed} aria-label={name} title={title} onClick={() => props.onChange(value)}>{word}</button>
  );
  // A range is said by its full name only where that holds the words on the button, so that voice control still finds the button by them
  const rangeChip = (id: PaintRangeId, pressed: boolean, word: string) => chip(id, RANGE_NAMES[id], pressed, word, RANGE_NAMES[id].includes(word) ? RANGE_NAMES[id] : undefined);
  const together = (m: (typeof MAKERS)[number]) => `${m.brand}: ${m.ranges.map(besideOthers).join(', ')}`;
  return (
    <div role="group" aria-label="Paint range">
      <div className="kt-chips gap-2">
        {chip('', props.all, !props.value, props.all)}
        {MAKERS.map((m) => {
          const [r] = m.ranges;
          return m.ranges.length > 1
            ? chip(`maker:${m.brand}`, together(m), maker === m.brand, <>{m.brand} <small className={maker === m.brand ? undefined : 'opacity-75'}>{m.ranges.length}</small></>, `${m.brand}, ${m.ranges.length} ranges`)
            // A range named like its maker is written out ("Green Stuff World", not "GSW")
            : rangeChip(r.id, maker === m.brand, r.label === m.brand ? r.label : r.short);
        })}
      </div>
      {open && (
        <div className="ps-2 ms-1" style={{ borderLeft: '3px solid var(--maincolor)' }}>
          <div className="kt-chips gap-2">
            {chip(`maker:${open.brand}`, together(open), props.value === `maker:${open.brand}`, `All ${open.brand}`)}
            {open.ranges.map((r) => rangeChip(r.id, props.value === r.id, besideOthers(r)))}
          </div>
        </div>
      )}
    </div>
  );
}

/** All paints with search and filters. */
export function PaintBrowser({ onPick, picked = [], verb }: { onPick: (p: Paint) => void; picked?: string[]; verb: string }) {
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<RangeChoice>('');
  const [finish, setFinish] = useState('');
  const [retired, setRetired] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const tiles = useTiles();
  const top = useRef<HTMLDivElement>(null);
  // Type at once; on a touch screen that would only bring up the keyboard
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) top.current?.querySelector('input')?.focus({ preventScroll: true }); }, []);
  const inRange = useMemo(() => {
    const ids = new Set(rangesChosen(range).map((r) => r.id));
    return PAINTS.filter((p) => ids.has(p.range) && (retired || !p.retired));
  }, [range, retired]);
  const finishes = FINISHES.filter((f) => inRange.some((p) => hasFinish(p, f.id)));
  const chosen = finishes.some((f) => f.id === finish) ? finish : '';
  const found = useMemo(
    () => inRange.filter((p) => (!chosen || hasFinish(p, chosen)) && (!query.trim() || finds(WORDS.get(p.id)!, query.trim()))),
    [inRange, chosen, query],
  );
  const filter = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLimit(PAGE); };
  return (
    <>
      <div ref={top} className="p-1">
        <div className="d-flex flex-wrap gap-2 pb-2">
          <TextInput className="kt-query" type="search" label="Search paints" hideLabel placeholder="Name, range or colour: teal, bone, gold..." value={query} onChange={filter(setQuery)} />
          <Select label="Paint type" hideLabel value={chosen} onChange={filter(setFinish)} options={[{ value: '', label: 'All types' }, ...finishes.map((f) => ({ value: f.id, label: f.label }))]} />
        </div>
        <RangePills value={range} onChange={filter(setRange)} all="All" />
        <div className="d-flex flex-wrap align-items-center gap-3">
          <span className="small greytext" role="status">{found.length} paint{found.length === 1 ? '' : 's'}</span>
          <span className="small"><Checkbox checked={retired} onChange={filter(setRetired)}>Also paints no longer sold</Checkbox></span>
          <span className="small"><Checkbox checked={tiles} onChange={showTiles}>Draw swatches as tiles</Checkbox></span>
        </div>
      </div>
      <div className="kt-paints p-1">
        {found.slice(0, limit).map((p) => (
          <button key={p.id} type="button" className={cx('kt-plain kt-paint', picked.includes(p.id) && 'kt-picked')} title={`${verb} ${p.name}`} onClick={() => onPick(p)}>
            <PaintSwatch paints={[p]} tiles />
            <span><strong>{p.name}</strong><br /><PaintTags paint={p} /></span>
          </button>
        ))}
      </div>
      {found.length > limit && (
        <div className="p-1 center">
          <Button onClick={() => setLimit(limit + MORE)}><Icon name="caret-down" /> Show More</Button>{' '}
          <span className="small greytext">{limit} of {found.length} paints</span>
        </div>
      )}
      {!found.length && <p className="p-2 m-0">No paint matches. Try another word{(range || chosen) && ', or the filter All'}{!retired && ', or tick "Also paints no longer sold"'}.</p>}
    </>
  );
}

/** What was added so far, and Done. */
export function PickerFoot({ added, onDone }: { added: string[]; onDone: () => void }) {
  return (
    <>
      <span className="flex-grow-1 d-flex flex-wrap align-items-center gap-1" role="status">
        {added.length ? <>Added: {added.map((id, i) => <PaintSwatch key={i} paints={[paintById(id)]} className="kt-small" />)} {paintById(added[added.length - 1])?.name}</> : 'Tap paints in the order you use them.'}
      </span>
      <Button kind="primary" onClick={onDone}>Done</Button>
    </>
  );
}

/** Choose one paint, or with `added` as many as you like. */
export function PaintPicker(props: { title: string; onPick: (p: Paint) => void; onClose: () => void; added?: string[]; leadsBack?: boolean }) {
  const { added } = props;
  return (
    <Modal title={props.title} icon="palette" wide onClose={props.onClose} leadsBack={props.leadsBack} footer={added && <PickerFoot added={added} onDone={props.onClose} />}>
      <PaintBrowser onPick={props.onPick} picked={added} verb={added ? 'Add' : 'Use'} />
    </Modal>
  );
}

/** The closest paints in the other ranges, or in one of them. With `onUse` each can be taken. */
export function SimilarPaints({ paint, onUse }: { paint: Paint; onUse?: (p: Paint) => void }) {
  const [range, setRange] = useState<RangeChoice>('');
  const matches = useMemo((): Match[] => {
    if (range) return similarPaints(paint, rangesChosen(range).flatMap((r) => r.paints));
    return RANGES.filter((r) => r.id !== paint.range || paint.retired).flatMap((r) => similarPaints(paint, r.paints, 1)).sort((a, b) => Number(b.sameJob) - Number(a.sameJob) || a.distance - b.distance);
  }, [paint, range]);
  return (
    <>
      <div className="p-1"><RangePills value={range} onChange={setRange} all="Best of Each" /></div>
      <div className="p-1">
        {matches.map(({ paint: p, distance, sameJob }) => (
          <div key={p.id} className="line-top-light d-flex align-items-center gap-2 py-1">
            <span className="kt-pair" role="img" aria-label={`${paint.name} beside ${p.name}`}><span style={{ background: paintFill(paint, 'to bottom') }} /><span style={{ background: paintFill(p, 'to bottom') }} /></span>
            <div className="flex-grow-1">
              <strong>{p.name}</strong><br /><PaintTags paint={p} />
              <span className="small" title={`Colour difference ${distance.toFixed(1)} (CIEDE2000): under 2.5 looks the same, over 12 clearly different`}>
                {matchWord(distance)}{!sameJob && ', another kind of paint'}
              </span>
            </div>
            {onUse && <Button small onClick={() => onUse(p)}>Use<span className="visually-hidden"> {p.name}</span></Button>}
          </div>
        ))}
        {!matches.length && <p className="m-0">This range has nothing like it.</p>}
      </div>
    </>
  );
}

/** A paint in large, on top of a dialog about it. */
export function PaintHead({ paint, children }: { paint: Paint; children?: ReactNode }) {
  return (
    <div className="d-flex align-items-center gap-2 p-1">
      <PaintSwatch paints={[paint]} className="kt-large" tiles />
      <div><strong>{paint.name}</strong> <span className="small greytext">{paint.hex.toUpperCase()}</span><br /><PaintTags paint={paint} />{children}</div>
    </div>
  );
}
