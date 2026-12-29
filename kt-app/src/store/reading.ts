// The painting guide read last on this device, and its part, for the row "Carry on" at the top of Painting. For every edition. Not in the
// backup file: a place in a guide is worth nothing on another device.
export interface Reading {
  /** One of the recipes that come with the app, or one of your own schemes. */
  kind: 'recipe' | 'scheme';
  id: string;
  /** Its part: the place in the guide's own list, from 0, and the name it had. Both, because your own parts can be moved and renamed. */
  part: number;
  name: string;
}
type Parts = readonly { name: string }[];

const KEY = 'kt-app.paint.last';

/** Undefined when nothing was read yet, or when what is stored is damaged or from a version that writes it another way. */
export function lastRead(): Reading | undefined {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Reading> | null;
    if (!x || (x.kind !== 'recipe' && x.kind !== 'scheme') || typeof x.id !== 'string' || !x.id) return undefined;
    if (typeof x.name !== 'string' || !Number.isInteger(x.part) || x.part! < 0) return undefined;
    return { kind: x.kind, id: x.id, part: x.part!, name: x.name };
  } catch {
    return undefined;
  }
}

export function keepReading({ kind, id, part, name }: Reading): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ kind, id, part, name }));
  } catch {
    /* storage unavailable: there is no row next time */
  }
}

/** Where the part stands in the guide as it is now, or -1: then the guide opens at its top. */
export const partNow = (r: Pick<Reading, 'part' | 'name'>, parts: Parts): number =>
  parts[r.part]?.name === r.name ? r.part : parts.findIndex((p) => p.name === r.name);

/** The first part, in the order of the guide, that reaches below the line; the last one when none does. Undefined in columns: nobody can say
 *  which part is read there. */
export function partAt(parts: readonly { left: number; bottom: number }[], line: number): number | undefined {
  if (parts.some((p) => Math.abs(p.left - parts[0].left) > 1)) return undefined;
  const at = parts.findIndex((p) => p.bottom > line);
  return at < 0 ? parts.length - 1 : at;
}

/** How a page is being scrolled: `up`, and the `place` it is at. `turned`: where it last went up. */
export interface Way { place: number; up: boolean; turned: number }
/** The way on to the next place. Up it stays until it has gone down by more than `turn`: a finger that trembles sends the page down a little on its way up. */
export const wayOn = ({ place, up, turned }: Way, next: number, turn: number): Way =>
  next < place ? { place: next, up: true, turned: next } : { place: next, up: up && next - turned <= turn, turned };

let asked: Reading | undefined;
/** The row was tapped: the next guide that opens goes to the part the row named, if it is this one. The whole entry, because another guide
 *  may have been opened since the row was drawn: what is kept is then that one's. */
export const askPlace = (r: Reading): void => { asked = r; };
export const placeAsked = (r: Pick<Reading, 'kind' | 'id'>): Reading | undefined => (asked?.kind === r.kind && asked.id === r.id ? asked : undefined);
/** A guide has opened: whatever was asked for is over. */
export const placeDone = (): void => { asked = undefined; };
