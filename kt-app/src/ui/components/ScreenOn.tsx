// The button in the bar that keeps the screen on, and its place on the Settings page. What it does and says is in ../../../../js/screen-on.js,
// which KTDash's own pages load too. Only the published site has that script: other builds show neither.
import { useSyncExternalStore } from 'react';
import { useApp } from '../../store/appStore.ts';
import { Halves, Icon, cx } from './ui.tsx';

interface ScreenScript {
  WORDS: Record<'button' | 'tapOnce', string>;
  state(): 'off' | 'on' | 'waiting' | 'cannot';
  says(): string;
  set(on: boolean, say: (words: string) => void): void;
  press(tap: { timeStamp: number; detail: number }, say: (words: string) => void): void;
  watch(hear: () => void): () => void;
}
const script = () => (globalThis as { KTScreenOn?: ScreenScript }).KTScreenOn;
const watch = (hear: () => void) => script()?.watch(hear) ?? (() => {});
const state = () => script()?.state();
/** The long sentences wait for their X. */
const tell = (words: string) => useApp.getState().notify(words, words.length > 100);

export function ScreenOnButton() {
  const now = useSyncExternalStore(watch, state, state);
  const screen = script();
  if (!screen || !now) return null;
  const on = now === 'on' || now === 'waiting';
  const words = now === 'waiting' ? screen.WORDS.tapOnce : screen.WORDS.button;
  return (
    <button
      type="button" data-kt-screen="press" className={cx('kt-screen', `kt-screen-${now}`)} aria-pressed={on} aria-label={words} title={words}
      onClick={(e) => screen.press(e, tell)}
    >
      <Icon name={on ? 'lightbulb' : 'far lightbulb'} />
    </button>
  );
}

export function ScreenOnSetting() {
  const now = useSyncExternalStore(watch, state, state);
  const screen = script();
  if (!screen || !now) return null;
  return (
    <div className="col-12 col-md-6 p-0 pe-md-3 pb-4">
      <h5>Keep the Screen On</h5>
      For passing this device around the table. It counts for every page until you turn it off, and uses more battery. When you open a page or unlock the device, the screen can go dark until you tap once.
      {now !== 'cannot' && (
        <div className="pt-2">
          <Halves
            fill label="Keep the Screen On" value={now === 'off' ? 'off' : 'on'} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            onChange={(v) => screen.set(v === 'on', tell)}
          />
        </div>
      )}
      {now !== 'off' && <div className="pt-1" aria-live="polite">{screen.says()}</div>}
    </div>
  );
}
