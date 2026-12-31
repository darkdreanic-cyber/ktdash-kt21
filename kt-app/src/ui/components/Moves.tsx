// Move Up and Move Down (M309): what was moved stays under the finger, and both neighbours glide to their new places.
import { Component, type ReactNode } from 'react';
import { still } from '../fade.ts';

export type Tapped = { current: { id: string; at: number } | null };
/** A new order that comes later than this after the tap, in ms, came from somewhere else (another tab): the window stays. */
const LATE = 3000;

interface Props {
  /** The ids of the things, in the order they stand in `list`, one element each. */ order: string[];
  /** The thing whose arrow or menu was used last, and when (`performance.now()`). */ tapped: Tapped;
  list: () => Element | null; /** The window goes along with it. */ follow?: boolean; children: ReactNode;
}

/** What the window moves when it goes along: the things in the list and all that stands beside it, up to the whole page. */
function page(list: Element): Element[] {
  const out = [...list.children];
  for (let e = list; e.parentElement && e.id !== 'root'; e = e.parentElement) out.push(...[...e.parentElement.children].filter((x) => x !== e));
  return out;
}

/** A class, for only a class can look at the page in the moment before React changes it: a hook would measure at the tap, some frames early. */
export class Moves extends Component<Props> {
  gliding: (() => void)[] = []; // how to end each glide
  getSnapshotBeforeUpdate(was: Props): Map<Element, DOMRect> | null {
    const { order, tapped, list, follow } = this.props;
    const el = list();
    const moved = was.order.length === order.length && was.order.some((id, i) => id !== order[i]) && was.order.every((id) => order.includes(id));
    if (!el || !moved || !tapped.current || !order.includes(tapped.current.id) || performance.now() - tapped.current.at > LATE) return null;
    return new Map((follow ? page(el) : [...el.children]).map((e) => [e, e.getBoundingClientRect()]));
  }
  componentDidUpdate(_was: Props, _state: unknown, places: Map<Element, DOMRect> | null) {
    const { order, tapped, list, follow } = this.props;
    const item = places && list()?.children[order.indexOf(tapped.current!.id)];
    const from = item && places.get(item);
    if (!from) return;
    for (const end of this.gliding.splice(0)) end(); // Its new place, not where it was on the way
    const to = item.getBoundingClientRect();
    // In another column, as on an iPad, the window stays. `instant`: Bootstrap makes every other jump of the page a smooth one
    if (follow && Math.abs(to.left - from.left) < 1) scrollBy({ top: to.top - from.top, behavior: 'instant' });
    if (still()) return;
    for (const [e, a] of places) {
      const b = e.getBoundingClientRect();
      const [x, y] = [a.left - b.left, a.top - b.top];
      const unseen = (r: DOMRect) => r.bottom < 0 || r.top > innerHeight;
      if ((e !== item && Math.abs(x) + Math.abs(y) < 1) || (unseen(a) && unseen(b))) continue;
      if (e === item) e.classList.add('kt-lifted');
      const g = e.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.16, 1, .3, 1)' });
      // Not by `oncancel`, which comes late and would take the class off the next glide
      const end = () => { g.onfinish = null; g.cancel(); e.classList.remove('kt-lifted'); };
      g.onfinish = end;
      this.gliding.push(end);
    }
  }
  render() { return this.props.children; }
}
