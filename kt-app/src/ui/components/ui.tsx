// KTDash's building blocks (Bootstrap 5.1 classes from ../css) as React components.
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Dialog } from '@base-ui/react/dialog';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { create } from 'zustand';
import { boldParts } from '../../core/text.ts';
import type { Accent } from '../../data/teamAccents.ts';
import { shapeParts } from '../../rulesets/kt21/gauges.ts';
import { ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { Shape } from './Shapes.tsx';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

/** Font Awesome 5 icon, e.g. "users" or "far question-circle". Decorative: the control around it needs its own name. */
export function Icon({ name, className }: { name: string; className?: string }) {
  const [set, icon] = name.includes(' ') ? name.split(' ') : ['fas', name];
  return <i className={cx(set, `fa-${icon}`, 'fa-fw', className)} aria-hidden="true" />;
}

export function Button(props: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'secondary' | 'danger'; small?: boolean; disabled?: boolean; title?: string; className?: string;
}) {
  return (
    <button
      type="button" title={props.title} disabled={props.disabled} onClick={props.onClick}
      className={cx('btn', `btn-${props.kind ?? 'secondary'}`, props.small && 'btn-sm', props.className)}
    >
      {props.children}
    </button>
  );
}

export function Badge(props: { children: ReactNode; tone?: 'warn' | 'bad' | 'accent'; title?: string }) {
  const tone = props.tone === 'warn' ? 'bg-warning text-dark' : props.tone === 'bad' ? 'bg-danger' : props.tone === 'accent' ? 'orange' : 'bg-secondary';
  return <span title={props.title} className={cx('badge fw-normal me-1', tone)}>{props.children}</span>;
}

/** KTDash's orange title bar, with an optional "..." menu and a line under the title. */
export function TitleBar(props: { icon?: string; children: ReactNode; menu?: MenuItem[]; sub?: ReactNode }) {
  const title = <>{props.icon && <Icon name={props.icon} />} {props.children}</>;
  if (!props.menu && !props.sub) return <h1 className="orange">{title}</h1>;
  return (
    <div className="orange container-fluid">
      <div className="d-flex">
        <h1 className="m-0 p-0 flex-grow-1 text-break">{title}</h1>
        {props.menu && <div className="h3 m-0 p-0"><Menu label="More" items={props.menu} /></div>}
      </div>
      {props.sub && <div>{props.sub}</div>}
    </div>
  );
}

export interface MenuItem {
  icon: string;
  label: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
}

/** KTDash's "..." menu. */
export function Menu({ items, label }: { items: MenuItem[]; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    const all = [...(root.current?.querySelectorAll<HTMLElement>('.dropdown-item:not(:disabled)') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
      root.current?.querySelector('button')?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      all[(at + (e.key === 'ArrowDown' ? 1 : all.length - (at < 0 ? 0 : 1))) % all.length]?.focus();
    }
  };
  return (
    <div className="btn-group" ref={root} onKeyDown={onKeyDown}>
      <button type="button" className="kt-plain kt-tap kt-icon" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="ellipsis-h" />
      </button>
      {open && (
        <ul className="dropdown-menu dropdown-menu-dark dropdown-menu-end show" data-bs-popper="none">
          {items.map((i) => {
            const body = <><Icon name={i.icon} /> {i.label}</>;
            return (
              <li key={i.label}>
                {i.href
                  ? <a className="dropdown-item p-1" href={i.href} onClick={() => setOpen(false)}>{body}</a>
                  : <button type="button" className="dropdown-item p-1" disabled={i.disabled} onClick={() => { root.current?.querySelector('button')?.focus(); setOpen(false); i.onClick?.(); }}>{body}</button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <h3 className="center" role="status">
      <br />
      <i className="fas fa-undo-alt fa-fw rotate" aria-hidden="true" /><br />
      {children}
    </h3>
  );
}

/** A line of text where a list would be. */
export function Empty({ children }: { children: ReactNode }) {
  return <div className="p-2">{children}</div>;
}

/** − and + around a number. Our own and not Base UI's number field, which old iPhones cannot read (WP-83). */
export function Stepper(props: { value: number; onChange: (v: number) => void; label: string; min?: number; max?: number }) {
  const { value, min = 0, max = 99 } = props;
  const button = (by: number, icon: string, word: string) => (
    <button
      type="button" className="kt-plain small" aria-label={`${word} ${props.label}`} disabled={by < 0 ? value <= min : value >= max}
      onClick={() => props.onChange(Math.min(max, Math.max(min, value + by)))}
    >
      <Icon name={`far ${icon}`} />
    </button>
  );
  return (
    <span className="kt-count text-nowrap" style={{ touchAction: 'manipulation' }}>
      {button(-1, 'minus-square', 'Decrease')} <span aria-live="polite">{value}</span> {button(1, 'plus-square', 'Increase')}
    </span>
  );
}

export interface TabOption<T extends string> {
  value: T;
  label: ReactNode;
}

export function Tabs<T extends string>(props: { value: T; options: TabOption<T>[]; onChange: (v: T) => void; label: string }) {
  return (
    <ul className="nav nav-tabs" role="tablist" aria-label={props.label}>
      {props.options.map((o) => (
        <li key={o.value} className="nav-item m-0 p-0 dark" role="presentation">
          <button
            type="button" role="tab" aria-selected={props.value === o.value} onClick={() => props.onChange(o.value)}
            className={cx('nav-link', props.value === o.value ? 'active' : 'dark')}
          >
            {o.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The control tapped last. Safari gives a tapped button no focus, so the focus alone does not say what opened a box. */
let tapped: Element | null = null;
globalThis.document?.addEventListener('click', (e) => { tapped = (e.target as Element).closest('a, button, input, [role="button"]'); }, true);

/** A box that is or was open: what opened it, and when it opened and the dark around it was last pressed. */
interface Opened { opener: HTMLElement | null; at: number; pressed: number }

/** The box React takes away in this very step. One that comes in the same step takes its place. */
let leaving: Opened | undefined;

/** A press on the dark so soon after a box opened is a trembling second tap on what opened it. */
const TREMBLE = 350;

/**
 * What every box is: the dark, and over it the box, at the end of the page and above all of it. Screens draw one only while it is open, so
 * it opens itself once it is there, and tells `onClose` when it has gone. `first` gets the focus; what opened the box gets it back.
 */
function Box(props: {
  alert?: boolean; first: RefObject<HTMLElement | null>; className?: string; onClose: () => void; children: (close: () => void) => ReactNode;
  /** A press on the dark leaves it open. */ held?: boolean;
  /** It goes in one step: another box takes its place. */ atOnce?: boolean;
}) {
  const { Root, Portal, Backdrop, Popup } = props.alert ? AlertDialog : Dialog;
  const accent = useApp((s) => s.accent);
  const [open, setOpen] = useState(false);
  const [instead, setInstead] = useState(false);
  const me = useRef<Opened>({ opener: null, at: 0, pressed: Infinity });
  useLayoutEffect(() => {
    const own = me.current;
    if (leaving && leaving !== own) {
      own.opener = leaving.opener;
      setInstead(true);
    } else {
      const focused = document.activeElement;
      own.opener = (tapped && focused?.contains(tapped) ? tapped : focused) as HTMLElement | null;
    }
    own.at = performance.now();
    setOpen(true);
    return () => {
      leaving = own;
      queueMicrotask(() => { leaving = undefined; });
    };
  }, []);
  const close = () => { if (props.atOnce) props.onClose(); else setOpen(false); };
  const back = () => { const { opener } = me.current; return opener?.isConnected && opener !== document.body ? opener : false; };
  return (
    <Root
      open={open} onOpenChangeComplete={(now) => { if (!now) props.onClose(); }}
      onOpenChange={(_, why) => {
        if (why.reason === 'outside-press' && (props.held || me.current.pressed - me.current.at < TREMBLE)) why.cancel();
        else close();
      }}
    >
      <Portal {...accentProps(accent, 'kt-layer')}>
        {/* onClick, though it does nothing: an iPhone sends no click to what does not listen for one */}
        <Backdrop forceRender className={cx('kt-veil', instead && 'kt-instead')} onPointerDown={() => { me.current.pressed = performance.now(); }} onClick={() => {}} />
        <Popup className={cx('kt-modal', instead && 'kt-instead', props.className)} initialFocus={props.first} finalFocus={back}>{props.children(close)}</Popup>
      </Portal>
    </Root>
  );
}

export function Modal(props: {
  title: ReactNode; icon?: string; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; flush?: boolean;
  /** Something in this form was changed: a press on the dark no longer closes it. */ changed?: boolean;
  /** Closing it leads to another box, which takes its place at once. */ leadsBack?: boolean;
}) {
  const x = useRef<HTMLButtonElement>(null); // The focus goes there and not into a field, which would bring up a phone's keyboard
  return (
    <Box first={x} className={props.wide ? 'kt-wide' : undefined} held={props.changed} atOnce={props.leadsBack} onClose={props.onClose}>
      {(close) => (
        <div className="modal-content dark">
          <div className="modal-header orange">
            <Dialog.Title render={<h5 className="modal-title" />}>{props.icon && <Icon name={props.icon} />} {props.title}</Dialog.Title>
            <button ref={x} type="button" className="btn-close" aria-label="Close" onClick={close} />
          </div>
          {props.sub && <div className="kt-sub orange">{props.sub}</div>}
          <div className={cx('modal-body dark', props.flush ? 'p-0' : 'p-1')}>{props.children}</div>
          {props.footer && <div className="modal-footer dark p-1">{props.footer}</div>}
        </div>
      )}
    </Box>
  );
}

/** What `ask` asks. `yes` does it, `no` leaves everything as it is. `danger`: something is lost by it. */
export interface Question { title: string; body?: string; yes: string; no: string; danger?: boolean }

const useAsked = create<{ asked?: Question & { answer: (yes: boolean) => void } }>(() => ({}));

/** Asks before something is lost: true only for a tap on `yes`. Until the answer comes anything can have changed, so read it anew then. */
export function ask(question: Question): Promise<boolean> {
  useAsked.getState().asked?.answer(false); // never two at once
  return new Promise((answer) => { useAsked.setState({ asked: { ...question, answer } }); });
}

/** The question `ask` asks, drawn once for the whole app. */
export function QuestionHost() {
  const asked = useAsked((s) => s.asked);
  const no = useRef<HTMLButtonElement>(null);
  // Another page: the answer would be about something no longer in view. An answer that was given stays
  useEffect(() => useApp.subscribe((now, before) => {
    if (now.route === before.route) return;
    useAsked.getState().asked?.answer(false);
    useAsked.setState({ asked: undefined });
  }), []);
  if (!asked) return null;
  const { title, body, yes, danger, answer } = asked;
  const { Title, Description } = AlertDialog;
  return (
    <Box alert first={no} onClose={() => { answer(false); useAsked.setState((s) => (s.asked === asked ? { asked: undefined } : s)); }}>
      {(close) => {
        const button = (sure: boolean) => () => { answer(sure); close(); };
        return (
          <div className="modal-content dark">
            <div className="modal-header orange"><Title render={<h5 className="modal-title" />}>{title}</Title></div>
            {body && <Description className="modal-body dark m-0">{body}</Description>}
            <div className="modal-footer dark kt-answers">
              <button ref={no} type="button" className="btn btn-secondary kt-safe" onClick={button(false)}>{asked.no}</button>
              <Button kind={danger ? 'danger' : 'secondary'} onClick={button(true)}>{yes}</Button>
            </div>
          </div>
        );
      }}
    </Box>
  );
}

/** Puts a kill team's colour on everything in an element. Under names of its own: .kt-accent in index.css makes them the page's colours, on the screen only. */
export function accentProps(accent: Accent | undefined, className?: string): { className?: string; style?: CSSProperties } {
  return accent ? { className: cx('kt-accent', className), style: { '--team-colour': accent.colour, '--team-ink': accent.ink } as CSSProperties } : className ? { className } : {};
}

/** Shows what `showPopup` in the app store was given: a rule, or a picture. */
export function PopupHost() {
  const popup = useApp((s) => s.popup);
  const showPopup = useApp((s) => s.showPopup);
  if (!popup) return null;
  return (
    <Modal title={popup.title} icon={popup.image ? 'camera' : 'far question-circle'} wide={!!popup.image} flush={!!popup.image} onClose={() => showPopup(null)}>
      {popup.image
        ? <img src={popup.image} alt={popup.title} width="100%" onError={noImage} />
        : typeof popup.body === 'string' ? <RulesText text={popup.body} /> : popup.body}
    </Modal>
  );
}

/** Something that opens a popup, looking like the words it is made of. */
export function PopupButton(props: { title: string; body: ReactNode; children?: ReactNode; className?: string; /** Wraps like text; a <button> can't. */ inline?: boolean }) {
  const showPopup = useApp((s) => s.showPopup);
  const open = () => showPopup({ title: props.title, body: props.body });
  if (props.inline) {
    return (
      <span
        role="button" tabIndex={0} aria-haspopup="dialog" className={cx('pointer', props.className)} onClick={open}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
      >
        {props.children}
      </span>
    );
  }
  return (
    <button
      type="button" className={cx('kt-plain', !props.children && 'kt-icon', props.className)} aria-label={props.children ? undefined : `About ${props.title}`} aria-haspopup="dialog"
      onClick={open}
    >
      {props.children ?? <Icon name="far question-circle" />}
    </button>
  );
}

const NO_IMAGE = `${ROOT}img/noimg.jpg`;

function noImage(e: { currentTarget: HTMLImageElement }): void {
  if (!e.currentTarget.src.endsWith('/noimg.jpg')) e.currentTarget.src = NO_IMAGE;
}

export function portraitUrl(...choices: (string | undefined)[]): string {
  const path = choices.find(Boolean);
  return path ? `${ROOT}img/portraits/${path.split('/').map(encodeURIComponent).join('/')}` : NO_IMAGE;
}

/** A faction's or a kill team's picture. Its shape and its largest width are .kt-banner's in ../css/offline.css, the same on every page. */
export function Banner({ src, className }: { src: string; className?: string }) {
  return <img className={cx('kt-banner', className)} alt="" loading="lazy" src={src} onError={noImage} />;
}

/** The picture on top of a faction, kill team or roster card. */
export function CardImage({ src }: { src: string }) {
  return <Banner className="card-img-top" src={src} />;
}

/** An operative's picture; tapping it shows it in full. */
export function OpPortrait({ src, name, framed }: { src: string; name: string; framed?: boolean }) {
  const showPopup = useApp((s) => s.showPopup);
  return (
    <button type="button" className="kt-plain d-block w-100" aria-label={`Picture of ${name}`} onClick={() => showPopup({ title: name, image: src })}>
      <img className={cx('kt-portrait', framed && 'kt-framed')} src={src} alt="" loading="lazy" onError={noImage} />
    </button>
  );
}

/**
 * State for a text box whose value is stored asynchronously (IndexedDB). It shows what was typed while the box has
 * focus; without this the stored value comes back late, the caret jumps and fast typing loses letters.
 */
export function useDraft(value: string, onChange: (v: string) => void) {
  const [draft, setDraft] = useState<string | null>(null);
  return {
    value: draft ?? value,
    onChange: (e: { target: { value: string } }) => {
      setDraft(e.target.value);
      onChange(e.target.value);
    },
    onBlur: () => setDraft(null),
  };
}

export function DraftTextarea(props: { value: string; onChange: (v: string) => void; label: string; rows: number; placeholder?: string }) {
  return (
    <textarea
      {...useDraft(props.value, props.onChange)} aria-label={props.label} rows={props.rows} placeholder={props.placeholder}
      className="darkcard d-block" style={{ border: '1px solid #CCC', width: '100%', color: '#EEE' }}
    />
  );
}

/** Lets the person pick .json files; resolves with nothing when they cancel. */
export function pickFiles(multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.multiple = multiple;
    input.onchange = () => resolve([...(input.files ?? [])]);
    input.oncancel = () => resolve([]);
    input.click();
  });
}

export function TextInput(props: { value: string; onChange: (v: string) => void; label: string; hideLabel?: boolean; placeholder?: string; type?: 'search'; className?: string }) {
  return (
    <label className={cx('d-block', props.className)}>
      <span className={props.hideLabel ? 'visually-hidden' : 'h6 cinzel'}>{props.label}</span>
      <input
        type={props.type ?? 'text'} className="form-control" value={props.value} placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  );
}

export function Select<T extends string | number>(props: { value: T; onChange: (v: T) => void; options: { value: T; label: string; group?: string }[]; label: string; hideLabel?: boolean; className?: string }) {
  const option = (o: { value: T; label: string }) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>;
  const groups = [...new Set(props.options.map((o) => o.group).filter((g) => g !== undefined))];
  return (
    <label className={cx('d-block', props.className)}>
      <span className={props.hideLabel ? 'visually-hidden' : 'h6 cinzel'}>{props.label}</span>
      <select
        className="form-select" value={String(props.value)}
        onChange={(e) => {
          const opt = props.options.find((o) => String(o.value) === e.target.value);
          if (opt) props.onChange(opt.value);
        }}
      >
        {props.options.filter((o) => o.group === undefined).map(option)}
        {groups.map((g) => <optgroup key={g} label={g}>{props.options.filter((o) => o.group === g).map(option)}</optgroup>)}
      </select>
    </label>
  );
}

export function Checkbox(props: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="pointer">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} /> {props.children}
    </label>
  );
}

/**
 * A text with Kill Team 2021's range shapes drawn where it has their tokens ("[PENT]"), as on the Rules page; with `glyphs` also
 * where it has the characters of a card's Move ("3●"). A text without one comes back as the string it was.
 */
export function drawn(text: string, glyphs = false): ReactNode {
  const parts = shapeParts(text, glyphs);
  if (parts.length === 1 && typeof parts[0] === 'string') return parts[0];
  return parts.map((p, i) => (typeof p === 'string' ? p : <Shape key={i} name={p.shape} text={`${p.inches}"`} />));
}

/**
 * The words of a rules text: KT21's range shapes drawn, and the words between a pair of `**` in bold (boldParts in core/text.ts).
 * A text with neither comes back as the string it was, so it is drawn exactly as before.
 */
export function richText(text: string): ReactNode {
  const parts = boldParts(text);
  if (!parts.some((p) => p.bold)) return drawn(parts[0].text);
  return parts.map((p, i) => (p.bold ? <strong key={i}>{drawn(p.text)}</strong> : <Fragment key={i}>{drawn(p.text)}</Fragment>));
}

/** Render rules text: range shapes, bold words, and its line breaks kept. */
export function RulesText({ text }: { text: string }) {
  return <p className="kt-rules p-1 m-0">{richText(text)}</p>;
}

/** KTDash's ploy and equipment entries: a line above, the name left, its cost or type right, the text below. */
export function RuleEntry(props: { name: ReactNode; right?: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="mb-3">
      <div className="line-top-light d-flex justify-content-between">
        <h5 className="m-0">{props.name}</h5>
        {props.right && <span className="text-end ps-2 pe-2">{props.right}</span>}
      </div>
      <RulesText text={props.text} />
      {props.children}
    </div>
  );
}
