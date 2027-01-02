// KTDash's building blocks (Bootstrap 5.1 classes from ../css) as React components.
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Dialog } from '@base-ui/react/dialog';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Select as BaseSelect } from '@base-ui/react/select';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { create } from 'zustand';
import { boldParts } from '../../core/text.ts';
import type { Accent } from '../../data/teamAccents.ts';
import { shapeParts } from '../../rulesets/kt21/gauges.ts';
import { ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { still } from '../fade.ts';
import { choice, guard, mayClose, quickTaps, steady, wait } from '../steady.ts';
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
  children: ReactNode; onClick?: (e: MouseEvent) => void; kind?: 'primary' | 'secondary' | 'danger'; small?: boolean; disabled?: boolean; title?: string; className?: string;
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

/**
 * KTDash's orange title bar, with an optional "..." menu and a line under the title. `back`: a line above it that leads to the page's
 * section, on every page inside one whose title is not the section's own name: the app on the Home Screen has no Back button.
 */
export function TitleBar(props: { icon?: string; children: ReactNode; menu?: MenuItem[]; sub?: ReactNode; back?: { label: string; href: string } }) {
  const title = <>{props.icon && <Icon name={props.icon} />} {props.children}</>;
  const back = props.back && <div className="orange noprint kt-back"><a href={props.back.href}><Icon name="arrow-left" /> {props.back.label}</a></div>;
  if (!props.menu && !props.sub) return <>{back}<h1 className="orange">{title}</h1></>;
  return (
    <>
      {back}
      <div className="orange container-fluid">
        <div className="d-flex">
          <h1 className="m-0 p-0 flex-grow-1 text-break">{title}</h1>
          {props.menu && <div className="h3 m-0 p-0"><Menu label="More" items={props.menu} /></div>}
        </div>
        {props.sub && <div>{props.sub}</div>}
      </div>
    </>
  );
}

export interface MenuItem {
  icon: string;
  label: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  /** Shown when the pointer rests on the entry. */
  title?: string;
  /** The page you are on. */
  here?: boolean;
}

/** Room between a menu or list and the edge of the window, in px. */
const EDGE = 8;

/** A button and the menu it opens over the page. The page neither moves nor takes a tap while it is open. `align`: a button at the left opens it to the right. */
export function MenuButton(props: { items: MenuItem[]; label: string; icon: string; className: string; accent?: Accent; align?: 'start' }) {
  const button = useRef<HTMLButtonElement>(null);
  const [{ onOpenChange, entries }] = useState(() => steady());
  const outer = accentProps(props.accent);
  return (
    <BaseMenu.Root onOpenChange={onOpenChange}>
      <BaseMenu.Trigger ref={button} className={props.className} aria-label={props.label} title={props.label}><Icon name={props.icon} /></BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner {...outer} className={cx('kt-layer noprint', outer.className)} align={props.align ?? 'end'} sideOffset={4} collisionPadding={EDGE}>
          <BaseMenu.Popup className="kt-list" {...entries}>
            {props.items.map((i) => {
              // `label`: what a typed letter is looked for in. The words themselves begin with a space
              const body = <><Icon name={i.icon} /> <span>{i.label}</span></>;
              return i.href
                ? <BaseMenu.LinkItem key={i.label} label={i.label} className="kt-entry" href={i.href} title={i.title} aria-current={i.here ? 'page' : undefined} closeOnClick>{body}</BaseMenu.LinkItem>
                // The focus goes back to the button first: a pop-up that the entry opens gives it back to there
                : <BaseMenu.Item key={i.label} label={i.label} className="kt-entry" title={i.title} disabled={i.disabled} onClick={() => { button.current?.focus({ preventScroll: true }); i.onClick?.(); }}>{body}</BaseMenu.Item>;
            })}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

/** KTDash's "..." menu. */
export function Menu({ items, label }: { items: MenuItem[]; label: string }) {
  const accent = useApp((s) => s.accent);
  return <div className="btn-group"><MenuButton items={items} label={label} icon="ellipsis-h" className="kt-plain kt-tap kt-icon" accent={accent} /></div>;
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <h3 className="center kt-loading" role="status">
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

/**
 * A number of a running game that swells for a moment when it changes, on the screen it is on: 115% at once, held 0.08 s, back by 0.2 s.
 * The element stays, so that `live` tells a screen reader the new number. Give it a `key` by player or operative: another one's number is no change.
 */
export function Pulse({ value, live }: { value: number; live?: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useLayoutEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    if (!still()) el.current?.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1.15)', offset: 0.4, easing: 'ease-out' }, { transform: 'none' }], 200);
  }, [value]);
  return <span ref={el} className="kt-pulse" aria-live={live ? 'polite' : undefined}>{value}</span>;
}

/**
 * − and + around a number. Our own and not Base UI's number field, which old iPhones cannot read (WP-83). `game`: in a running game a quick
 * second tap on the same button does nothing (../steady.ts), and the number shows that it changed. Give it a `key` by player there.
 */
export function Stepper(props: { value: number; onChange: (v: number) => void; label: string; min?: number; max?: number; game?: boolean }) {
  const { value, min = 0, max = 99, game } = props;
  const [taps] = useState(quickTaps);
  const button = (by: number, icon: string, word: string) => (
    <button
      type="button" className="kt-plain small" aria-label={`${word} ${props.label}`} disabled={by < 0 ? value <= min : value >= max}
      onClick={(e) => { if (!game || taps.counts(word, e)) props.onChange(Math.min(max, Math.max(min, value + by))); }}
    >
      <Icon name={`far ${icon}`} />
    </button>
  );
  return (
    <span className="kt-count text-nowrap" style={{ touchAction: 'manipulation' }}>
      {button(-1, 'minus-square', 'Decrease')} {game ? <Pulse value={value} live /> : <span aria-live="polite">{value}</span>} {button(1, 'plus-square', 'Increase')}
    </span>
  );
}

export interface TabOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** Words that turn bold when they are chosen, in the room the bold ones need, so that nothing moves. The bold copy is never seen or read out. */
const Chosen = ({ children }: { children: ReactNode }) => (
  <span className="kt-chosen"><span aria-hidden="true">{children}</span><span>{children}</span></span>
);

/** Tabs with a line under the open one. A `value` that is not among the options leaves them all closed. */
export function Tabs<T extends string>(props: { value: T; options: TabOption<T>[]; onChange: (v: T) => void; label: string }) {
  return (
    <BaseTabs.Root value={props.value} onValueChange={(v) => props.onChange(v as T)} render={({ children }) => <>{children}</>}>
      <BaseTabs.List render={<ul className="nav nav-tabs" />} aria-label={props.label}>
        {props.options.map((o) => (
          <li key={o.value} className="nav-item m-0 p-0 dark" role="presentation">
            <BaseTabs.Tab value={o.value} className={cx('nav-link', props.value === o.value ? 'active' : 'dark')}><Chosen>{o.label}</Chosen></BaseTabs.Tab>
          </li>
        ))}
        <BaseTabs.Indicator className="kt-line" render={<li />} />
      </BaseTabs.List>
    </BaseTabs.Root>
  );
}

/**
 * Two joined halves for one choice of two. The orange glides to the chosen one; neither need be chosen. A tap on the chosen one does nothing.
 * `fill` makes it as wide as its place; a `picture` stands before the word.
 */
export function Halves<T extends string>(props: {
  value: T | undefined; onChange: (v: T) => void; label: string; fill?: boolean; className?: string;
  options: readonly [HalfOption<T>, HalfOption<T>];
}) {
  const { value, options } = props;
  // The orange comes at once where neither was chosen, and so do its words
  const [last, setLast] = useState({ value, glides: false });
  if (last.value !== value) setLast({ value, glides: last.value !== undefined && value !== undefined });
  const at = options.findIndex((o) => o.value === value);
  return (
    <ToggleGroup
      className={cx('btn-group kt-halves', at >= 0 && `kt-at-${at + 1}`, props.fill && 'kt-fill', last.glides && 'kt-glides', props.className)} aria-label={props.label}
      value={value === undefined ? [] : [value]} onValueChange={([v]) => { if (v !== undefined) props.onChange(v as T); }}
    >
      {options.map((o, n) => (
        <Toggle key={o.value} value={o.value} className={cx('btn', n === at ? 'btn-primary' : 'btn-secondary')}>
          {o.picture}{o.picture && ' '}<Chosen>{o.label}</Chosen>
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

export interface HalfOption<T extends string> {
  value: T;
  label: ReactNode;
  picture?: ReactNode;
}

/** The control tapped last. Safari gives a tapped button no focus, so the focus alone does not say what opened a box. */
let tapped: Element | null = null;
globalThis.document?.addEventListener('click', (e) => { tapped = (e.target as Element).closest('a, button, input, [role="button"]'); }, true);

// Before anything on the page hears a tap: is it the trembling second one of a choice?
for (const kind of ['mousedown', 'mouseup', 'click'] as const) globalThis.addEventListener?.(kind, choice.hear, true);

/** A box that is or was open: what opened it, and when the dark around it was last pressed. */
interface Opened { opener: HTMLElement | null; pressed: number }

/** The box React takes away in this very step. One that comes in the same step takes its place. */
let leaving: Opened | undefined;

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
  const me = useRef<Opened>({ opener: null, pressed: Infinity });
  const [own] = useState(() => wait());
  useLayoutEffect(() => {
    const mine = me.current;
    if (leaving && leaving !== mine) {
      mine.opener = leaving.opener;
      setInstead(true);
    } else {
      const focused = document.activeElement;
      mine.opener = (tapped && focused?.contains(tapped) ? tapped : focused) as HTMLElement | null;
    }
    own.begin();
    setOpen(true);
    return () => {
      leaving = mine;
      queueMicrotask(() => { leaving = undefined; });
    };
  }, [own]);
  const close = () => { if (props.atOnce) props.onClose(); else setOpen(false); };
  const back = () => { const { opener } = me.current; return opener?.isConnected && opener !== document.body ? opener : false; };
  return (
    <Root
      open={open} onOpenChangeComplete={(now) => { if (!now) props.onClose(); }}
      onOpenChange={(_, why) => { if (mayClose(own, why.reason, me.current.pressed, props.held)) close(); else why.cancel(); }}
    >
      <Portal {...accentProps(accent, 'kt-layer')}>
        {/* A tap so soon after the box opened is a trembling second one on what opened it, wherever it lands: on the dark, or on a Cancel or Delete that
            came under the finger. It does nothing (../steady.ts) */}
        {/* A press that leaves the box open takes no focus out of it. onClick, though it does nothing: an iPhone sends no click to what does not listen for one */}
        <Backdrop
          forceRender className={cx('kt-veil', instead && 'kt-instead')} onPointerDown={(e) => { me.current.pressed = e.timeStamp; }}
          onMouseDown={(e) => e.preventDefault()} onClick={() => {}}
        />
        <Popup
          className={cx('kt-modal', instead && 'kt-instead', props.className)} initialFocus={props.first} finalFocus={back}
          {...guard(own)}
        >
          {props.children(close)}
        </Popup>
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

/** A list to choose one thing from: a button with the chosen entry, and our own list under it. '' is an entry like any other. */
export function Select<T extends string | number | boolean>(props: { value: T; onChange: (v: T) => void; options: { value: T; label: string; group?: string }[]; label: string; hideLabel?: boolean; className?: string }) {
  const id = useId();
  const accent = useApp((s) => s.accent);
  const outer = accentProps(accent);
  const button = useRef<HTMLButtonElement | null>(null);
  const [{ onOpenChange, entries }] = useState(() => steady());
  const { options } = props;
  // A value that is not in the list shows the first entry, as a browser's own list does
  const chosen = options.find((o) => o.value === props.value) ?? options[0];
  const entry = (o: { value: T; label: string }) => (
    <BaseSelect.Item key={String(o.value)} className="kt-entry" value={o.value} label={o.label}>
      <BaseSelect.ItemText render={<span />}>{o.label}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="kt-tick"><Icon name="check" /></BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
  const groups = [...new Set(options.map((o) => o.group).filter((g) => g !== undefined))];
  return (
    <div className={cx('d-block', props.className)}>
      <span id={id} className={props.hideLabel ? 'visually-hidden' : 'h6 cinzel'} onClick={() => button.current?.focus()}>{props.label}</span>
      <BaseSelect.Root
        value={chosen?.value ?? null} onOpenChange={onOpenChange}
        onValueChange={(v) => { const to = options.find((o) => o.value === v); if (to && to !== chosen) props.onChange(to.value); }}
      >
        <BaseSelect.Trigger ref={button} className="form-select" aria-labelledby={id}>{chosen?.label}<i className="kt-arrow" aria-hidden="true" /></BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner
            {...outer} className={cx('kt-layer noprint', outer.className)}
            alignItemWithTrigger={false} align="start" sideOffset={4} collisionPadding={EDGE}
          >
            <BaseSelect.Popup className="kt-list kt-choices" {...entries}>
              {options.filter((o) => o.group === undefined).map(entry)}
              {groups.map((g) => (
                <BaseSelect.Group key={g}>
                  <BaseSelect.GroupLabel className="kt-group">{g}</BaseSelect.GroupLabel>
                  {options.filter((o) => o.group === g).map(entry)}
                </BaseSelect.Group>
              ))}
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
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
 * The words of a rules text: KT21's range shapes drawn, the words between a pair of `**` in bold (boldParts in core/text.ts), and a
 * line that begins with tabs (KT21's lists inside lists, htmlToText in data/ktdash21.ts) set in, one step for each.
 * A text with none of them comes back as the string it was, so it is drawn exactly as before.
 */
export function richText(text: string): ReactNode {
  if (!/^\t/m.test(text)) return boldText(text);
  // A line set in is a block of its own, so the line breaks beside it go. Two breaks after the words before it keep an empty line
  return text.split(/\n?^(\t+.*)$\n?/m).map((part, i) => {
    if (i % 2 === 0) return part && <Fragment key={i}>{boldText(part)}</Fragment>;
    const line = part.trimStart();
    return <span key={i} className="d-block" style={{ paddingLeft: `${(part.length - line.length) * 1.25}em` }}>{boldText(line)}</span>;
  });
}

function boldText(text: string): ReactNode {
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
    <div className="mb-3 kt-ruling">
      <div className="line-top-light d-flex justify-content-between">
        <h5 className="m-0">{props.name}</h5>
        {props.right && <span className="text-end ps-2 pe-2">{props.right}</span>}
      </div>
      <RulesText text={props.text} />
      {props.children}
    </div>
  );
}
