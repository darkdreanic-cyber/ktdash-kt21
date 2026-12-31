// How a line or a section slides open and shut on a tap (the movement table of the new look; M309).
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { still } from './fade.ts';

/** The time to open and to shut, in ms. last.css has the same two for the arrows. */
export const SLIDES = { open: 240, shut: 160 };
/** The one curve for what travels: --kt-glide of index.css. */
export const GLIDE = 'cubic-bezier(.16, 1, .3, 1)';

/**
 * How far a slide goes: the whole height, but no further than just under the lower edge of the window. What lies below is not seen, and
 * travelling there too would fill the window within a frame or two. `top` is where the thing that slides begins, from the top of the window.
 */
export const reach = (whole: number, top: number, view: number): number => Math.min(whole, Math.max(80, view - top + 20));

/** `reach` for an element on the page. */
export function reachOf(el: Element, whole = el.getBoundingClientRect().height): number {
  return reach(whole, el.getBoundingClientRect().top, Math.max(innerHeight, document.documentElement.clientHeight));
}

/** Something that unfolds under a button. Put `body` and `data-moves={moves}` on a plain element of class kt-unfold, drawn while `shown`. `may()` false: one step. */
export function useUnfold(first = false, may: () => boolean = () => true) {
  const [open, setOpen] = useState(first);
  const [moves, setMoves] = useState<keyof typeof SLIDES>();
  const body = useRef<HTMLDivElement>(null);
  const slide = useRef<Animation | null>(null);
  const turn = () => {
    if (!still() && may()) setMoves(open ? 'shut' : 'open');
    setOpen(!open);
  };
  useLayoutEffect(() => {
    const el = body.current;
    if (!moves || !el) return;
    const live = slide.current && el.getBoundingClientRect().height; // From where it is, when a second tap turns it round
    slide.current?.cancel();
    const far = reachOf(el);
    const [from, to] = moves === 'open' ? [live ?? 0, far] : [live ?? far, 0];
    const going = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: SLIDES[moves], easing: GLIDE, fill: 'forwards' });
    slide.current = going;
    going.onfinish = () => {
      if (slide.current !== going) return;
      flushSync(() => setMoves(undefined)); // Off the page first, or it would show whole for a moment
      going.cancel();
      slide.current = null;
    };
  }, [moves]);
  return { open, shown: open || moves === 'shut', moves, body, turn };
}
