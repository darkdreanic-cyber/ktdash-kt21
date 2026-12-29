// The way back to the painting guide read last: the guide that remembers its part, and the row at the top of Painting that opens it there.
import { useEffect, useRef } from 'react';
import type { SchemeZone } from '../../core/paint.ts';
import { choice } from '../steady.ts';
import { askPlace, keepReading, lastRead, partAt, partNow, placeAsked, placeDone, wayOn, type Reading, type Way } from '../../store/reading.ts';
import { Guide, drawnZones } from './Paint.tsx';
import { Icon, cx } from './ui.tsx';

type Zone = Omit<SchemeZone, 'id' | 'steps'> & { steps: Omit<SchemeZone['steps'][number], 'id'>[] };

/** Between the title above and the part gone to. */
const GAP = 8;
/** A part is the one being read until its lower edge is this near the title. More than GAP, so that the part gone to is the one kept. */
const LINE = 32;
/** On the way up a page, a part is kept when the page has stood still for so long: "<- Painting" is at the top, and who goes there only passes the parts. In ms. */
const REST = 1000;
/** And it has turned round when it went down by more than this. A finger that goes back a little as it lets go sends the page down by up to 67 (measured). */
const TURN = 150;

/** The part to name in the row and to go to: undefined for the first one, where a guide starts anyway, and for one that is gone or empty now. */
export function partReached<T extends { name: string; steps: readonly unknown[]; notes: string }>(last: Reading, zones: readonly T[]): T | undefined {
  const zone = zones[partNow(last, zones)];
  const drawn = drawnZones(zones);
  return drawn.indexOf(zone) > 0 ? zone : undefined;
}

/** A guide that keeps which part is read. `own`: the parts in the order of the recipe, when `zones` has them in another one. */
export function ReadGuide({ kind, id, zones, own = zones, className }: Pick<Reading, 'kind' | 'id'> & { zones: Zone[]; own?: Zone[]; className: string }) {
  const root = useRef<HTMLDivElement>(null);
  const now = useRef({ zones, own });
  now.current = { zones, own };
  useEffect(() => {
    const el = root.current!;
    const box = el.closest<HTMLElement>('.kt-modal');
    const parts = () => [...el.querySelectorAll<HTMLElement>('.kt-guide > section')];
    // In a box its title stays in view, on a page the bar at the top: scroll-padding-top in index.css says how high
    const edge = () => box?.querySelector('.modal-header')?.getBoundingClientRect().bottom ?? parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    // Another page is on its way: while its file is fetched React keeps this one, hidden, and the window gets shorter, which is a scroll too.
    // Every part then stands at 0, and the last one would be kept
    const shown = () => el.getClientRects().length > 0;
    const place = () => (box ? box.scrollTop : scrollY);
    const keep = (at: number) => {
      const zone = drawnZones(now.current.zones)[at];
      if (zone) keepReading({ kind, id, part: now.current.own.indexOf(zone), name: zone.name });
    };
    const asked = placeAsked({ kind, id });
    const last = asked ?? lastRead();
    const known = last?.kind === kind && last.id === id ? partNow(last, now.current.own) : -1;
    const reached = asked && partReached(asked, now.current.own);
    const wanted = reached ? drawnZones(now.current.zones).indexOf(reached) : -1; // -1: the guide opens at its top
    if (known < 0) keep(0); // Opened again, it keeps its part until it is scrolled: an iPhone loads the page anew when it was away for long
    else if (asked) keep(Math.max(wanted, 0)); // another guide may have been opened since the row was drawn
    let from: number | undefined;
    let moved = false; // by the visitor
    let at = -1;
    let way: Way = { place: place(), up: false, turned: 0 };
    let resting: ReturnType<typeof setTimeout> | undefined;
    const goTo = () => {
      if (!shown()) return;
      const part = parts()[wanted];
      if (part) (box ?? window).scrollBy({ top: part.getBoundingClientRect().top - edge() - GAP, behavior: 'instant' });
      from = place();
      way = { place: from, up: false, turned: from };
    };
    // Not at once: the router puts a new page at its top in the next frame, and asked for it before this
    const frame = requestAnimationFrame(() => {
      placeDone(); // here and not above: while developing, React runs an effect twice
      goTo();
    });
    // Offline, a photograph never seen before goes when it fails, and the steps move up: go to the part again, unless the visitor has scrolled
    const above = new ResizeObserver(() => { if (from !== undefined && !moved) goTo(); });
    if (wanted >= 0 && el.previousElementSibling) above.observe(el.previousElementSibling);
    const read = () => {
      if (!shown() || from === undefined || (!moved && Math.abs(place() - from) < GAP)) return; // the visitor has not scrolled
      moved = true;
      way = wayOn(way, place(), TURN);
      clearTimeout(resting);
      if (!box && el.getBoundingClientRect().top > edge()) return; // what stands above the guide is in view: the way out, not its first part
      const next = partAt(parts().map((p) => p.getBoundingClientRect()), edge() + LINE);
      if (next === undefined || next === at) return;
      if (box || !way.up) keep(at = next);
      else resting = setTimeout(() => { if (shown()) keep(at = next); }, REST);
    };
    const what = box ?? document;
    what.addEventListener('scroll', read, { passive: true });
    return () => { cancelAnimationFrame(frame); clearTimeout(resting); above.disconnect(); what.removeEventListener('scroll', read); };
  }, [kind, id]);
  return <div ref={root} className={className}><Guide zones={zones} /></div>;
}

/** `title`: the guide's name today. Without it the row is still being looked up, and only its room is there. */
export function CarryOnRow({ last, title, part, href, onOpen }: { last: Reading; title?: string; part?: string; href?: string; onOpen?: () => void }) {
  const inside = (
    <>
      <span>
        <strong>Carry on: {title ?? '…'}</strong>
        {part && <span>{part}</span>}
      </span>
      <Icon name="arrow-right" />
    </>
  );
  const open = (e: { detail: number }) => {
    askPlace(last);
    // A trembling second tap would press what the page that opens has at this place: the tabs of a scheme. A box has a guard of its own
    if (href && e.detail) choice.chosen();
    onOpen?.();
  };
  const look = cx('kt-carry noprint', title === undefined && 'invisible');
  return href ? <a className={look} href={href} onClick={open}>{inside}</a> : <button type="button" className={look} onClick={open}>{inside}</button>;
}
