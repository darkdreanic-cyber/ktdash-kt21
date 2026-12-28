// Parts of the Rules page, looking and working like KTDash's (../js/rules.js, ../css/rules.css).
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { parseMarkup, plainText } from '../../core/markup.ts';
import type { Edition } from '../../core/types.ts';
import { addOnOf, findRule } from '../../rulesets/book.ts';
import type { RuleBook, RuleCheck, RuleGrid, RuleItem, RuleSection } from '../../rulesets/types.ts';
import { ROOT } from '../../site.ts';
import { pageHref } from '../../store/links.ts';
import { routeHref, type Page } from '../../store/route.ts';
import { still } from '../fade.ts';
import { Shape } from './Shapes.tsx';
import { Button, Icon, cx } from './ui.tsx';

interface BookState {
  edition: Edition;
  book: RuleBook;
  /** The expansions whose rules are shown. */
  addOns: ReadonlySet<string>;
  /** Shows a rule next to the words that name it. */
  explain: (key: string, words: HTMLElement) => void;
}

export const BookContext = createContext<BookState | null>(null);

function useBook(): BookState {
  const state = useContext(BookContext);
  if (!state) throw new Error('BookContext is missing');
  return state;
}

/** The id of a rule or section in the page. */
export const spotId = (key: string) => `rule-${key}`;

/** Clicks that open a link in a new tab or window. */
export const newTab = (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => e.ctrlKey || e.metaKey || e.shiftKey;

/** Rules text with its bold words, symbols and links. */
export function Marked({ text, plain }: { text: string; /** No links or symbols, e.g. in a link. */ plain?: boolean }) {
  const { edition, explain } = useBook();
  return parseMarkup(text).map((m, i) => {
    if (m.type === 'bold') return <strong key={i}>{m.text}</strong>;
    if (m.type === 'text' || plain) return m.text;
    if (m.type === 'symbol') return <Shape key={i} name={m.name} text={m.text} tab />;
    if (m.type === 'page') return <a key={i} href={pageHref({ edition, page: m.page as Page, id: m.spot })}>{m.text}</a>;
    return (
      <a
        key={i} className="rterm" href={routeHref({ edition, page: 'rules', id: m.key })} aria-haspopup="dialog"
        onClick={(e) => {
          if (newTab(e)) return;
          e.preventDefault();
          explain(m.key, e.currentTarget);
        }}
      >
        {m.text}
      </a>
    );
  });
}

function AddOnBadge({ id }: { id?: string }) {
  const addOn = useBook().book.addOns.find((a) => a.id === id);
  return addOn?.badge ? <span className="rbadge-itd" title={addOn.label}>{addOn.badge}</span> : null;
}

function Lines({ item }: { item: RuleItem }) {
  if (!item.text?.length) return null;
  return <ul className="rtext">{item.text.map((t, i) => <Line key={i} text={t} />)}</ul>;
}

/** The number of a step and the rest of its bold opening: "**1.** Roll off", "**2. Ready:** ...". Not "**1**:", the result of a die. */
const STEP = /^\*\*(\d+\.)(.*?)\*\*/;

function Line({ text }: { text: string }) {
  const [opening, number, name] = STEP.exec(text) ?? [];
  if (!opening) return <li><Marked text={text} /></li>;
  return <li className="rnumbered"><strong><span>{number}</span>{name}</strong><Marked text={text.slice(opening.length)} /></li>;
}

/** What an expansion changes about a rule. */
function Extra({ item }: { item: RuleItem }) {
  const { addOns } = useBook();
  if (!item.extra || !addOns.has(item.extra.addOn)) return null;
  return (
    <div className="ritd-note">
      <AddOnBadge id={item.extra.addOn} />
      {item.extra.text.map((t, i) => <span key={i} className={i > 0 ? 'd-block' : undefined}><Marked text={t} /></span>)}
    </div>
  );
}

function Grid({ grid }: { grid?: RuleGrid }) {
  if (!grid) return null;
  return (
    <div className="kt-rgrid">
      <table>
        {grid.caption && <caption><Marked text={grid.caption} /></caption>}
        <thead><tr>{grid.head.map((h, i) => <th key={i} scope="col"><Marked text={h} /></th>)}</tr></thead>
        <tbody>{grid.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Marked text={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Copies of the app without the token pictures just show the names. */
const hideImage = (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.hidden = true; };

/** Class of the list and of one rule in it. */
const LOOKS: Record<RuleSection['kind'], [string, string]> = {
  defs: ['rdefs', 'rdef'], steps: ['rsteps', 'rstep'], phases: ['rphases', 'rphase'],
  actions: ['ractions', 'raction'], table: ['rtable', 'rrow'], tokens: ['rtokens', 'rtoken'], distances: ['rdistances', 'rdist'],
};

function RuleBody({ item, kind }: { item: RuleItem; kind: RuleSection['kind'] }) {
  const name = <><Marked text={item.name} /><AddOnBadge id={item.addOn} /></>;
  const cost = item.cost && <span className="rap-small">{item.cost}</span>;
  const rest = <><Lines item={item} /><Grid grid={item.grid} /><Extra item={item} /></>;
  switch (kind) {
    case 'phases': return <><div className="rphase-name">{name}</div>{rest}</>;
    case 'actions': return <><div className="raction-head"><span className="rname">{name}</span><span className="rap">{item.cost}</span></div>{rest}</>;
    case 'table':
      return (
        <>
          <div className="rname">{name} {cost}</div>
          <div className="rdesc">{item.text?.map((t, i) => <span key={i}><Marked text={t} /> </span>)}<Grid grid={item.grid} /><Extra item={item} /></div>
        </>
      );
    case 'tokens':
      return (
        <>
          <div className="rtoken-imgs">{item.img?.map((f) => <img key={f} className="rtoken-img" src={`${ROOT}img/tokens/${f}.webp`} alt="" loading="lazy" onError={hideImage} />)}</div>
          <div><div className="rname">{name}</div>{rest}</div>
        </>
      );
    case 'distances': return <><span className="rname">{name}</span> <span className="rdist-value">{item.text?.map((t, i) => <span key={i}>{i > 0 && ' '}<Marked text={t} /></span>)}</span></>;
    default: return <><div className="rname">{name} {cost}</div>{rest}</>;
  }
}

/** One or two of the rules at random, e.g. the Crit Op of the game. */
function Draw({ what, from, drawn, onDraw }: { what: string; from: RuleItem[]; drawn: RuleItem[]; onDraw: (items: RuleItem[]) => void }) {
  const pick = (n: number) => {
    const left = [...from];
    onDraw(Array.from({ length: Math.min(n, left.length) }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]));
  };
  return (
    <div className="rdraw noprint">
      <Button small onClick={() => pick(1)}><Icon name="dice" /> Draw a {what}</Button>
      <Button small onClick={() => pick(2)}>Draw Two</Button>
      <span className="rdraw-result" role="status">{drawn.map((i, n) => <span key={i.key}>{n > 0 && ' + '}<Marked text={i.name} plain /></span>)}</span>
    </div>
  );
}

function Check({ check }: { check: RuleCheck }) {
  const [path, setPath] = useState<{ node: string; answer: string; add: number }[]>([]);
  const [node, setNode] = useState(check.start);
  const root = useRef<HTMLDivElement>(null);
  const answered = useRef(false);
  const question = useId();
  useEffect(() => {
    if (answered.current) root.current?.querySelector<HTMLElement>('.rflow-answer, .rflow-restart')?.focus({ preventScroll: true });
    answered.current = false;
  }, [node, path]);
  const n = check.nodes[node];
  const total = path.reduce((a, p) => a + p.add, 0);
  const goto = (next: string, to: typeof path) => { answered.current = true; setNode(next); setPath(to); };
  return (
    <div className="rflow" ref={root}>
      {path.length > 0 && (
        <ol className="rflow-path">
          {path.map((p, i) => {
            const asked = check.nodes[p.node];
            return <li key={i}>{'q' in asked && <Marked text={asked.short} />} <span className="rflow-a">{p.answer}{p.add !== 0 && ` (${signed(p.add)})`}</span></li>;
          })}
        </ol>
      )}
      {'q' in n ? (
        <>
          <div className="rflow-q" id={question}><Marked text={n.q} /></div>
          {n.help && <div className="rflow-help"><Marked text={n.help} /></div>}
          <div key={path.length} className="rflow-answers flex-wrap" role="group" aria-labelledby={question}>
            {n.answers.map((a) => (
              <button
                key={a.label} type="button" className="btn btn-secondary btn-sm rflow-answer"
                onClick={() => goto(a.next, [...path, { node, answer: a.label, add: a.add ?? 0 }])}
              >
                {a.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className={cx('rflow-result', `rflow-${n.result}`)} role="status">
          <Icon name={n.result === 'yes' ? 'crosshairs' : 'ban'} /> <strong>{n.title}.</strong> <Marked text={n.text} />
          {check.tally && n.result === 'yes' && <div><strong>{check.tally}: {total ? signed(total) : 'none'}</strong></div>}
        </div>
      )}
      {path.length > 0 && (
        <div className="rflow-tools">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => goto(path[path.length - 1].node, path.slice(0, -1))}><Icon name="undo" /> Back</button>{' '}
          <button type="button" className="btn btn-secondary btn-sm rflow-restart" onClick={() => goto(check.start, [])}><Icon name="redo" /> Start Again</button>
        </div>
      )}
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** How a section slides on a tap on its head: closed, and the time in ms to open and to close it. The curve is --kt-glide of index.css. */
const SHUT = { height: '0px', paddingTop: '0px', paddingBottom: '0px' };
const SLIDES = { open: 240, shut: 160 };
const GLIDE = 'cubic-bezier(.16, 1, .3, 1)';

export function Section(props: {
  section: RuleSection; items: RuleItem[]; searching: boolean; open: boolean; onToggle: (open: boolean) => void;
  /** The rule or section just gone to, anew each time. */ spot: { key: string } | null;
}) {
  const { section: s, items, searching, spot } = props;
  const { edition, addOns } = useBook();
  const [drawn, setDrawn] = useState<RuleItem[]>([]);
  const body = useRef<HTMLDivElement>(null);
  const slide = useRef<Animation | null>(null);
  const tapped = useRef(false);
  const [moves, setMoves] = useState<keyof typeof SLIDES>();
  // Only a tap or a key on its own head slides it. The search, a link, Expand All and the browser's own search open it at once, so
  // that the page lands on its rule. It stays open in the page until it has slid shut
  const tap = (e: MouseEvent) => {
    if (still() || !body.current?.animate) return; // The browser opens and closes it
    e.preventDefault();
    tapped.current = true;
    setMoves(props.open ? 'shut' : 'open');
    props.onToggle(!props.open);
  };
  const land = () => {
    slide.current?.cancel();
    slide.current = null;
    setMoves(undefined);
  };
  useLayoutEffect(() => {
    const el = body.current;
    if (!tapped.current || !el) return land();
    tapped.current = false;
    const now = () => { const { height, paddingTop, paddingBottom } = getComputedStyle(el); return { height, paddingTop, paddingBottom }; };
    const from = slide.current || !props.open ? now() : SHUT; // From where it is, also when a second tap turns it round
    slide.current?.cancel();
    const going = el.animate([from, props.open ? now() : SHUT], { duration: SLIDES[props.open ? 'open' : 'shut'], easing: GLIDE, fill: 'forwards' });
    slide.current = going;
    going.onfinish = () => {
      if (slide.current !== going) return;
      flushSync(() => setMoves(undefined)); // Out of the page first, or it would show whole for a moment
      going.cancel();
      slide.current = null;
    };
  }, [props.open]);
  useLayoutEffect(() => {
    if (spot && (spot.key === s.id || s.items.some((i) => i.key === spot.key))) land();
  }, [spot, s]);
  const flash = spot?.key;
  const List = s.kind === 'steps' ? 'ol' : 'div';
  const Item = s.kind === 'steps' ? 'li' : 'div';
  const [list, one] = LOOKS[s.kind];
  return (
    <details
      id={spotId(s.id)} hidden={!items.length} className={cx('rsection', `kt-book-${edition}`, flash === s.id && 'rflash')} data-moves={moves}
      open={props.open || moves === 'shut'} onToggle={(e) => { if (moves !== 'shut') props.onToggle(e.currentTarget.open); }}
    >
      <summary className="rsection-head" onClick={tap}>
        <Icon name={s.icon} /> <h2>{s.title}</h2><AddOnBadge id={s.addOn} />{searching && <span className="rcount"> ({items.length})</span>}
      </summary>
      <div className="rsection-body" ref={body}>
        {s.intro && <p className="rintro"><Marked text={s.intro} /></p>}
        {s.draw && <Draw what={s.draw} from={s.items.filter((i) => !i.noDraw && (!i.addOn || addOns.has(i.addOn)))} drawn={drawn} onDraw={setDrawn} />}
        <List className={list}>
          {items.map((i) => (
            <Item
              key={i.key} id={spotId(i.key)} {...(s.kind === 'steps' ? { value: s.items.indexOf(i) + 1 } : {})}
              className={cx('ritem', one, searching && 'rmatch', drawn.includes(i) && 'rdrawn', flash === i.key && 'rflash')}
            >
              <RuleBody item={i} kind={s.kind} />
            </Item>
          ))}
        </List>
        <Grid grid={s.grid} />
        {s.check && <Check check={s.check} />}
        {s.note && <div className="rnote"><Marked text={s.note} /></div>}
      </div>
    </details>
  );
}

export interface Explained {
  key: string;
  /** Where the words that were clicked are in the page. */
  at: { left: number; top: number; bottom: number };
  /** Gets the focus back. */
  words: HTMLElement;
}

/** How long the box takes to go, in ms: as long as the fade of .kt-rpop in index.css. */
const GOES = 120;

/** The rule behind an underlined term, in a box next to it. */
export function Explanation({ shown, onClose: gone, onGo }: { shown: Explained; onClose: () => void; onGo: (key: string) => void }) {
  const { edition, book, addOns } = useBook();
  const box = useRef<HTMLDivElement>(null);
  const { key, at, words } = shown;
  const hit = findRule(book, key);
  // It stays drawn while it fades out. Another word tapped meanwhile opens it anew
  const [left, setLeft] = useState<Explained | null>(null);
  const leaves = left === shown;
  const onClose = useCallback(() => (still() ? gone() : setLeft(shown)), [gone, shown]);
  useEffect(() => {
    if (!leaves) return;
    const t = setTimeout(gone, GOES);
    return () => clearTimeout(t);
  }, [leaves, gone]);
  // It moves when it opens at a word, not when a link in it puts another rule in the same place
  const [last, setLast] = useState({ shown, comes: true });
  if (last.shown !== shown) setLast({ shown, comes: last.shown.at !== at });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const view = document.documentElement;
    const { offsetWidth: w, offsetHeight: h } = el;
    const below = at.bottom - scrollY + h + 12 <= view.clientHeight || at.top - scrollY <= h + 12;
    el.style.left = `${Math.max(8, Math.min(Math.max(8, at.left - 20), scrollX + view.clientWidth - w - 8))}px`;
    // A tall box with the words mid-screen fits neither side of them: it then ends at the foot of the screen, over them
    el.style.top = `${below ? Math.min(at.bottom + 6, scrollY + view.clientHeight - h - 6) : at.top - h - 6}px`;
    el.dataset.side = below ? 'bottom' : 'top';
    el.querySelector<HTMLElement>('.rpop-close')?.focus({ preventScroll: true });
  }, [key, at]);
  useEffect(() => {
    const outside = (e: Event) => { if (!(e.target as Element).closest('.rpop, .rterm')) onClose(); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      onClose();
      words.focus({ preventScroll: true });
    };
    document.addEventListener('click', outside);
    document.addEventListener('keydown', escape);
    const { innerWidth: width } = window; // phones also resize the window when they hide the address bar
    const resized = () => { if (innerWidth !== width) onClose(); };
    addEventListener('resize', resized);
    return () => {
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', escape);
      removeEventListener('resize', resized);
    };
  }, [onClose, words]);
  if (!hit) return null;
  const { section, item } = hit;
  let body: ReactNode;
  if (item) {
    body = (
      <>
        <div className="rpop-title"><Marked text={item.name} plain /> {item.cost && <span className="rap-small">{item.cost}</span>}<AddOnBadge id={addOnOf(hit)} /></div>
        <div className="kt-rpop-body">
          <Lines item={item} /><Grid grid={item.grid} /><Extra item={item} />
          <div className="rpop-foot"><span className="greytext">{section.title}</span></div>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <div className="rpop-title">{section.title}<AddOnBadge id={section.addOn} /></div>
        <ul className="rtext kt-rpop-body">
          {section.items.filter((i) => !i.addOn || addOns.has(i.addOn)).map((i) => (
            <li key={i.key}><Marked text={`[${plainText(i.name).replace(/[[\]|]/g, '')}|${i.key}]`} />{i.cost && <span className="rap-small"> {i.cost}</span>}</li>
          ))}
        </ul>
      </>
    );
  }
  return createPortal(
    <div key={key} className={cx('rpop kt-rpop', last.comes && 'kt-comes')} data-ending-style={leaves ? '' : undefined} role="dialog" aria-label={item ? plainText(item.name) : section.title} ref={box}>
      <button type="button" className="rpop-close" aria-label="Close" onClick={() => { onClose(); words.focus({ preventScroll: true }); }}>&times;</button>
      {body}
      <div className="rpop-actions">
        <a className="rpop-goto" href={routeHref({ edition, page: 'rules', id: key })} onClick={(e) => { if (newTab(e)) return; e.preventDefault(); onGo(key); }}><Icon name="arrow-right" /> Show in the rules</a>
      </div>
    </div>,
    document.body,
  );
}
