// The rule for a trembling hand: a second tap that comes right after one that opened or closed something does nothing.
// Times are those of the finger (`timeStamp`), not of the page, which on a slow phone hears a tap only once it has drawn what the first one
// opened. The clock is the page's own; a test brings another.

/** How long after a box, menu or list came, or an entry was chosen, a tap is taken for a trembling hand, in ms. */
export const STEADY = 350;

/** How far a trembling finger strays from the entry it chose, in px. */
const NEAR = 34;

type Clock = () => number;
const page: Clock = () => performance.now();

/** A press or click as the browser tells it. A key's or a script's has no `detail`. */
export interface Tap { timeStamp: number; detail: number; preventDefault: () => void; stopPropagation: () => void }

/** The wait of one box, menu or list. `refuses` a tap made before it was over, and starts it anew with each. */
export function wait(now: Clock = page) {
  let from = -Infinity;
  return {
    begin(): void { from = now(); },
    /** Refuses every tap until `begin`. */
    hold(): void { from = Infinity; },
    refuses(at: number): boolean {
      if (at - from >= STEADY) return false;
      from = Math.max(from, at);
      return true;
    },
  };
}
export type Wait = ReturnType<typeof wait>;

/**
 * For the buttons that change a number of a running game (M264): a second tap on the same one within `STEADY` of the last that counted is a
 * trembling hand and does nothing. Unlike `wait`, a refused tap does not start the time anew: who taps on steadily counts on. A key or a
 * script (no `detail`) always counts. `button` names one button of one player or operative; each has a time of its own.
 */
export function quickTaps() {
  const last = new Map<string, number>();
  return {
    counts(button: string, tap: { timeStamp: number; detail: number }): boolean {
      if (!tap.detail) return true;
      if (tap.timeStamp - (last.get(button) ?? -Infinity) < STEADY) return false;
      last.set(button, tap.timeStamp);
      return true;
    },
  };
}

function refuse(tap: Tap): void {
  tap.preventDefault();
  tap.stopPropagation();
}

/** For the element that holds what came: nothing in it hears a tap within its wait. The release counts too, for a menu chooses with it. */
export function guard(own: Wait) {
  const early = (tap: Tap) => { if (tap.detail && own.refuses(tap.timeStamp)) refuse(tap); };
  return { onMouseDownCapture: early, onMouseUpCapture: early, onClickCapture: early };
}

/**
 * Whether what asked a box to close may do so. `pressed` is when the dark around it was pressed: too soon, and it stays; `held`, and no
 * press on the dark closes it at all. Its X, its buttons and Escape always do.
 */
export function mayClose(own: Wait, reason: string, pressed: number, held = false): boolean {
  if (reason !== 'outside-press') return true;
  return !own.refuses(pressed) && !held;
}

/** A tap as the whole page hears it, before anything on it does. */
export interface PageTap extends Tap { isTrusted: boolean; clientX: number; clientY: number }

/**
 * After an entry of a menu or list was chosen by tap: they are gone, and a second tap on the same spot would press what lay under them.
 * A tap elsewhere and every key work at once.
 */
export function afterChoice(now: Clock = page) {
  const own = wait(now);
  let last = { x: NaN, y: NaN };
  let spot = last;
  return {
    /** The tap heard last chose an entry. */
    chosen(this: void): void {
      spot = last;
      own.begin();
    },
    /** The list of an old page led here with a tap at this place (./listTap.ts): shut until `drawn`, and then for one wait. */
    came(x: number, y: number): void {
      spot = { x, y };
      own.hold();
    },
    drawn(): void { own.begin(); },
    /** Every tap of the page comes through here. Base UI makes a click of its own when a mouse is let go over an entry: that one has no place. */
    hear(this: void, tap: PageTap): void {
      if (!tap.detail || !tap.isTrusted) return;
      const { clientX: x, clientY: y } = tap;
      if (Math.hypot(x - spot.x, y - spot.y) <= NEAR && own.refuses(tap.timeStamp)) refuse(tap);
      else last = { x, y };
    },
  };
}
export const choice = afterChoice();

/** What Base UI hands to `onOpenChange`, as far as it is needed here. */
interface Change { reason: string; event?: { timeStamp: number; detail?: number }; cancel: () => void }

/**
 * For a menu or list. `onOpenChange`: a second tap on the button that opened it does not close it; a tap beside it and Escape close it at
 * once. `entries` goes on the element that holds the entries: a trembling second tap chooses none of them.
 */
export function steady(now: Clock = page, onChoice: () => void = choice.chosen) {
  const own = wait(now);
  return {
    entries: guard(own),
    onOpenChange(this: void, open: boolean, change: Change): void {
      const { reason, event } = change;
      if (open) own.begin();
      else if (reason === 'trigger-press' && own.refuses(event?.timeStamp ?? now())) change.cancel();
      else if ((reason === 'item-press' || reason === 'link-press') && event?.detail) onChoice();
    },
  };
}

/**
 * For the arrows that move a thing in a list (M309). Where the window could not go along, the arrow of another thing lies under the finger:
 * a second tap within `STEADY` of the last one that counted does nothing there. On the thing just moved every tap counts, and so does every key.
 */
export function sameThing() {
  let last = { id: '', at: -Infinity };
  return (id: string, tap: { timeStamp: number; detail: number }): boolean => {
    if (tap.detail && id !== last.id && tap.timeStamp - last.at < STEADY) return false;
    last = { id, at: tap.timeStamp };
    return true;
  };
}
