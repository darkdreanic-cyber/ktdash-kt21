/** How long after a menu or list opened a second tap on its button is taken for a trembling hand, in ms. */
export const STEADY = 350;

/** What Base UI hands to `onOpenChange`, as far as it is needed here. */
interface Change { reason: string; cancel: () => void }

/**
 * For the `onOpenChange` of a menu or list: a second tap on the button that opened it, within 0.35 s, does not close it, nor does each
 * one after it, for the wait starts anew with every refused tap. A tap on an entry or beside the list and Escape close it at once.
 * Maps and About & Help do the same (threeLines in ../../../js/offline-boot.js).
 */
export function steady(now: () => number = () => performance.now()): (open: boolean, change: Change) => void {
  let last = -Infinity;
  return (open, change) => {
    if (open) last = now();
    else if (change.reason === 'trigger-press' && now() - last < STEADY) {
      last = now();
      change.cancel();
    }
  };
}
