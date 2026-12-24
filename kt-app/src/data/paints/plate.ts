// The colours of a paint's swatch when it is drawn as Stahly's plate of nine raised tiles (index.css, .kt-plate). The look is the
// one the owner accepted on 24 December 2026; the numbers are in ./surface.ts. Everything is worked out here, as plain colours:
// the oldest Safari the app runs on cannot mix colours in a style.
import { lab, rgb } from '../../core/colour.ts';
import type { Paint, PaintType } from '../../core/paint.ts';
import { PAINTS } from './index.ts';
import { surfaceOf, type PaintSurface } from './surface.ts';

/** `wash`: a shade or one-coat paint. `metal`: a paint marked metallic, and only it. */
export interface Plate { kind: 'paint' | 'metal' | 'wash'; grain: boolean; style: Record<`--${string}`, string | number> }

type Surface = Pick<PaintSurface, 'groove' | 'grain' | 'cover'> & { sheen?: { sweep: number; edge: number; bright?: string } };

/** The least a groove is darker than the face, in L*: under it nine tiles read as one. */
const LEAST = 6;
/** The least shine of a metallic, as strengths: a sweep of 2.2 and an edge of 45. A smooth metallic, and one that was not measured, shines too. */
const SWEEP = 0.25;
const EDGE = 0.3;
const GRAIN = 3;
/** Shades and one-coat paints get no grain (decision M62), also where a paint has no tones. */
const NO_GRAIN: ReadonlySet<PaintType> = new Set(['Shade', 'Contrast', 'Glaze', 'Instant', 'Transparent']);
/** From here a one-coat paint lies on the tile as its dark tone, as an ink does. */
const INK = 0.8;

const hex = (c: number[]) => `#${c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: string, b: string, t: number) => { const [p, q] = [rgb(a), rgb(b)]; return hex(p.map((x, i) => x + t * (q[i] - x))); };
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
/** The colour with `times` its light. */
const light = (h: string, times: number) => hex(rgb(h).map((c) => 255 * fromLinear(Math.min(1, toLinear(c / 255) * times))));
const Y = (L: number) => (L > 8 ? ((L + 16) / 116) ** 3 : (L * 27) / 24389);
/** The colour `by` L* lighter, or with a minus darker, in its own hue. */
const lift = (h: string, by: number) => { const [L] = lab(h); return L <= 0 ? h : light(h, Y(clamp(L + by, 0, 100)) / Y(L)); };

/** The groove: of a shade or one-coat paint its dark tone, else the share of the face's light that it keeps; at least LEAST darker than the face. Black has nothing darker. */
function grooveOf(p: Paint, keeps: number): string {
  const g = p.tones ? p.tones[1] : light(p.hex, keeps);
  return lab(p.hex)[0] - lab(g)[0] < LEAST ? lift(p.hex, -LEAST) : g;
}

const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const keys = (p: Paint) => [`${p.brand}|${p.type}|${!!p.metallic}`, `${p.type}|${!!p.metallic}`, `${!!p.metallic}`];
let middles: Map<string, Surface> | undefined;
/**
 * For a paint that is not on the charts: the middle groove and grain of its brand and type, else of its type, else of all; metallics apart
 * (decision M62). Made once, from three paints or more.
 */
function middleOf(p: Paint): Surface {
  // A varnish, a medium, a white: that middle comes from rusts and blood. The measured paints this light keep this much, smooth (decision M65)
  if (!p.metallic && lab(p.hex)[0] > 90) return { groove: 0.86, grain: 0 };
  if (!middles) {
    const groups = new Map<string, PaintSurface[]>();
    for (const q of PAINTS) {
      const s = q.tones ? undefined : surfaceOf(q.id);
      if (s) for (const k of keys(q)) groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    middles = new Map([...groups].filter(([, l]) => l.length >= 3).map(([k, l]) => [k, { groove: middle(l.map((s) => s.groove)), grain: middle(l.map((s) => s.grain)) }]));
  }
  return middles.get(keys(p).find((k) => middles!.has(k))!)!;
}

const plates = new Map<string, Plate>();
/** Worked out once for each paint that is shown. */
export function plateOf(p: Paint): Plate {
  let plate = plates.get(p.id);
  if (!plate) plates.set(p.id, plate = make(p));
  return plate;
}

function make(p: Paint): Plate {
  const s: Surface = surfaceOf(p.id) ?? middleOf(p);
  const face = p.hex;
  const groove = grooveOf(p, s.groove);
  // The bright colour of a paint without the mark is not stored: 1.4 L* for each point of grain is the middle of those measured with grain
  const bright = p.metallic ? s.sheen?.bright ?? lift(face, 13) : lift(face, 1.4 * s.grain);
  const grain = !p.tones && !NO_GRAIN.has(p.type) && s.grain >= GRAIN;
  const style: Plate['style'] = { '--f': face, '--g': groove };
  if (p.metallic) {
    style['--s'] = mix(face, bright, clamp((s.sheen?.sweep ?? 0) / 9, SWEEP, 0.75));
    style['--e'] = mix(face, bright, clamp((s.sheen?.edge ?? 0) / 150, EDGE, 0.95));
  } else if (p.tones) {
    const ink = (s.cover ?? 0) >= INK;
    style['--a'] = ink ? face : p.tones[0];
    style['--m'] = ink ? '55%' : '70%';
    style['--c'] = ink ? p.tones[0] : mix(face, groove, 0.35);
  }
  if (grain) {
    style['--b'] = bright;
    style['--hi'] = +clamp(s.grain / 30, 0, 0.6).toFixed(2);
    style['--lo'] = +clamp(s.grain / 42, 0, 0.45).toFixed(2);
  }
  return { kind: p.metallic ? 'metal' : p.tones ? 'wash' : 'paint', grain, style };
}
