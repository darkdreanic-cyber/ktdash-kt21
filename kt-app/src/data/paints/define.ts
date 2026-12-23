// How a paint range file is written: groups of paints of one type, a line per paint with its colour and name.
// To add a paint, add a line. To add a range, add a file, its id in core/paint.ts and its entry in index.ts.
import { slug } from '../../core/ids.ts';
import type { Paint, PaintRangeId, PaintType } from '../../core/paint.ts';

export interface PaintGroup {
  type: PaintType;
  /** When the range holds paints of several makers. */
  brand?: string;
  metallic?: true;
  /** No longer in the maker's shop. Kept, because older painting guides use them. */
  retired?: true;
  /** Put before the id when the range has the same name in several types, e.g. "air-". */
  prefix?: string;
  /** One paint per line: `#1f3d7b Macragge Blue`, or with its light and dark tone `#48342b #bd9a82>#241917 Agrax Earthshade`. A corrected name keeps its id: `#7e8246 Zucchini Skin [zucchini-green]` */
  paints: string;
}

export interface PaintRange {
  id: PaintRangeId;
  /** Full name, e.g. "Scalecolor Fantasy & Games". */
  label: string;
  /** For badges. */
  short: string;
  brand: string;
  paints: Paint[];
}

export function defineRange(id: PaintRangeId, brand: string, label: string, short: string, groups: PaintGroup[]): PaintRange {
  const paints = groups.flatMap((g) => g.paints.trim().split('\n').map((line): Paint => {
    const [, hex, light, dark, name, was] = line.trim().match(/^(#[0-9a-f]{6}) (?:(#[0-9a-f]{6})>(#[0-9a-f]{6}) )?([^#\s].*?)(?: \[([a-z0-9-]+)\])?$/) ?? [];
    if (!hex) throw new Error(`${label}: can't read the paint "${line.trim()}"`);
    return {
      id: `${id}:${g.prefix ?? ''}${was ?? slug(name)}`, name, brand: g.brand ?? brand, range: id, type: g.type, hex,
      ...(light && dark && { tones: [light, dark] as [string, string] }), ...(g.metallic && { metallic: true }), ...(g.retired && { retired: true }),
    };
  }));
  return { id, label, short, brand, paints };
}
