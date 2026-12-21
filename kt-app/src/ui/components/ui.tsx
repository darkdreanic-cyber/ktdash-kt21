// Small UI primitives tuned for tabletop use: big tap targets, high contrast, few modals.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { glyphify } from '../../rulesets/kt21/gauges.ts';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

type BtnKind = 'primary' | 'ghost' | 'danger' | 'subtle';

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  title?: string;
  className?: string;
  type?: 'button' | 'submit';
}) {
  const kind = props.kind ?? 'subtle';
  return (
    <button
      type={props.type ?? 'button'}
      title={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
      className={cx(
        'inline-flex min-h-10 items-center justify-center gap-1 rounded-lg px-3 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-40',
        kind === 'primary' && 'bg-accent text-black hover:brightness-110',
        kind === 'subtle' && 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700',
        kind === 'ghost' && 'text-zinc-300 hover:bg-zinc-800',
        kind === 'danger' && 'bg-red-900/60 text-red-100 hover:bg-red-800',
        props.className,
      )}
    >
      {props.children}
    </button>
  );
}

export function Chip(props: { children: ReactNode; tone?: 'default' | 'accent' | 'warn' | 'bad' | 'ok'; title?: string }) {
  const tone = props.tone ?? 'default';
  return (
    <span
      title={props.title}
      className={cx(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold',
        tone === 'default' && 'bg-zinc-800 text-zinc-300',
        tone === 'accent' && 'bg-accent/20 text-orange-300',
        tone === 'warn' && 'bg-yellow-900/50 text-yellow-200',
        tone === 'bad' && 'bg-red-900/50 text-red-200',
        tone === 'ok' && 'bg-green-900/40 text-green-200',
      )}
    >
      {props.children}
    </span>
  );
}

export function Card(props: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      onClick={props.onClick}
      className={cx('rounded-xl border border-zinc-800 bg-zinc-900/70 p-3', props.onClick && 'cursor-pointer hover:border-zinc-600', props.className)}
    >
      {props.children}
    </div>
  );
}

export function SectionTitle(props: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-4 flex items-center justify-between gap-2">
      <h2 className="font-display text-lg uppercase text-zinc-200">{props.children}</h2>
      {props.right}
    </div>
  );
}

export function Empty(props: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-zinc-700 p-6 text-center text-sm text-zinc-400">{props.children}</div>;
}

/** Big +/- stepper for wounds, CP and VP. */
export function Stepper(props: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string; size?: 'sm' | 'lg' }) {
  const { value, min = 0, max = 99 } = props;
  const big = props.size === 'lg';
  const step = (by: number) => {
    const next = Math.min(max, Math.max(min, value + by));
    if (next !== value) props.onChange(next);
  };
  return (
    <div className="flex items-center gap-1">
      {props.label && <span className="mr-1 text-xs uppercase text-zinc-400">{props.label}</span>}
      <button
        type="button"
        aria-label={`decrease ${props.label ?? ''}`}
        onClick={() => step(-1)}
        className={cx('rounded-lg bg-zinc-800 font-bold hover:bg-zinc-700 active:scale-95', big ? 'h-12 w-12 text-2xl' : 'h-9 w-9 text-lg')}
      >
        −
      </button>
      <span className={cx('tabular min-w-8 text-center font-display', big ? 'text-3xl' : 'text-xl')}>{value}</span>
      <button
        type="button"
        aria-label={`increase ${props.label ?? ''}`}
        onClick={() => step(1)}
        className={cx('rounded-lg bg-zinc-800 font-bold hover:bg-zinc-700 active:scale-95', big ? 'h-12 w-12 text-2xl' : 'h-9 w-9 text-lg')}
      >
        +
      </button>
    </div>
  );
}

export function Tabs<T extends string>(props: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-zinc-800 pb-1">
      {props.options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => props.onChange(o.value)}
          className={cx(
            'whitespace-nowrap rounded-t-lg px-3 py-2 text-sm font-semibold',
            props.value === o.value ? 'bg-zinc-800 text-accent' : 'text-zinc-400 hover:text-zinc-200',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1 text-xs text-zinc-500">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Modal(props: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [props]);
  // Close on a press that starts and ends on the backdrop, not on a text selection dragged out of the dialog.
  const pressedBackdrop = useRef(false);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
      onMouseDown={(e) => { pressedBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (pressedBackdrop.current && e.target === e.currentTarget) props.onClose(); }}
    >
      <div
        role="dialog" aria-modal="true" aria-label={props.title}
        className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-zinc-700 bg-zinc-900 p-4 sm:rounded-2xl', props.wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-xl uppercase">{props.title}</h3>
          <Button kind="ghost" onClick={props.onClose}>Close</Button>
        </div>
        {props.children}
      </div>
    </div>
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

export function DraftInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string; 'aria-label'?: string }) {
  return <input {...rest} {...useDraft(value, onChange)} />;
}

export function DraftTextarea({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string; 'aria-label'?: string }) {
  return <textarea {...rest} {...useDraft(value, onChange)} />;
}

/** A button that picks .json files. Clears itself, so the same file can be picked again after a change. */
export function FileButton(props: { children: ReactNode; multiple?: boolean; onFiles: (files: File[]) => void }) {
  return (
    <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-zinc-800 px-3 text-sm font-semibold focus-within:ring-2 focus-within:ring-accent hover:bg-zinc-700">
      {props.children}
      <input
        type="file" accept=".json,application/json" multiple={props.multiple} className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) props.onFiles(files);
        }}
      />
    </label>
  );
}

export function TextInput(props: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; label?: string }) {
  return (
    <label className={cx('flex flex-col gap-1 text-xs text-zinc-400', props.className)}>
      {props.label}
      <input
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
        className="min-h-10 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-accent"
      />
    </label>
  );
}

export function Select<T extends string | number>(props: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string; className?: string }) {
  return (
    <label className={cx('flex flex-col gap-1 text-xs text-zinc-400', props.className)}>
      {props.label}
      <select
        value={String(props.value)}
        onChange={(e) => {
          const raw = e.target.value;
          const opt = props.options.find((o) => String(o.value) === raw);
          if (opt) props.onChange(opt.value);
        }}
        className="min-h-10 rounded-lg border border-zinc-700 bg-zinc-950 px-2 text-sm text-zinc-100 outline-none focus:border-accent"
      >
        {props.options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Render rules text, turning KT21 [CIRCLE]-style tokens into glyphs and keeping line breaks. */
export function RulesText(props: { text: string; className?: string }) {
  return <p className={cx('whitespace-pre-line text-sm leading-relaxed text-zinc-300', props.className)}>{glyphify(props.text)}</p>;
}
