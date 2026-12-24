// KT21 distance shapes. Data keeps both the shape and the inch value so the UI can render either.
import type { MoveShape } from '../../core/types.ts';

export const SHAPE_INCHES: Record<MoveShape, number> = { triangle: 1, circle: 2, square: 3, pentagon: 6 };
export const SHAPE_GLYPH: Record<MoveShape, string> = { triangle: '▲', circle: '●', square: '■', pentagon: '⬟' };

const TOKEN_TO_SHAPE: Record<string, MoveShape> = { TRI: 'triangle', CIRCLE: 'circle', SQUARE: 'square', PENT: 'pentagon' };

/** Parse ktdash-style "3[CIRCLE]" (or "3●") into count/shape/inches. */
export function parseMove(raw: string): { count: number; shape: MoveShape; inches: number } {
  const s = raw.trim();
  const m = s.match(/^(\d+)\s*\[(TRI|CIRCLE|SQUARE|PENT)\]$/i);
  if (m) {
    const shape = TOKEN_TO_SHAPE[m[2].toUpperCase()];
    const count = Number(m[1]);
    return { count, shape, inches: count * SHAPE_INCHES[shape] };
  }
  const g = s.match(/^(\d+)\s*([▲●■⬟⬠])$/);
  if (g) {
    const shape = (Object.entries(SHAPE_GLYPH).find(([, v]) => v === g[2])?.[0] ?? 'pentagon') as MoveShape;
    const count = Number(g[1]);
    return { count, shape, inches: count * SHAPE_INCHES[shape] };
  }
  const inches = Number.parseInt(s, 10);
  if (Number.isFinite(inches)) return { count: Math.round(inches / 2), shape: 'circle', inches };
  return { count: 0, shape: 'circle', inches: 0 };
}

export function formatMove(count: number, shape: MoveShape): string {
  return `${count}${SHAPE_GLYPH[shape]}`;
}

/** A piece of a text: its words, or one of the four range shapes that stands there, with the distance it means. */
export type ShapePart = string | { shape: MoveShape; inches: number };

const GLYPH_TO_SHAPE: Record<string, MoveShape> = { '▲': 'triangle', '●': 'circle', '■': 'square', '⬟': 'pentagon' };

/**
 * A text cut at its range shapes: the tokens [TRI], [CIRCLE], [SQUARE] and [PENT], and with `glyphs` also the four characters
 * formatMove writes. A text without one comes back whole, as one piece.
 */
export function shapeParts(text: string, glyphs = false): ShapePart[] {
  const out: ShapePart[] = [];
  let at = 0;
  for (const m of text.matchAll(glyphs ? /\[(TRI|CIRCLE|SQUARE|PENT)\]|[▲●■⬟]/gi : /\[(TRI|CIRCLE|SQUARE|PENT)\]/gi)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const shape = m[1] ? TOKEN_TO_SHAPE[m[1].toUpperCase()] : GLYPH_TO_SHAPE[m[0]];
    out.push({ shape, inches: SHAPE_INCHES[shape] });
    at = m.index + m[0].length;
  }
  if (at < text.length || !out.length) out.push(text.slice(at));
  return out;
}

/** The inches of a Move as formatMove writes it: "3●" is 6. Undefined for anything else: no number is better than a wrong one. */
export function moveInches(printed: string): number | undefined {
  const m = printed.match(/^(\d+)([▲●■⬟])$/);
  return m ? Number(m[1]) * SHAPE_INCHES[GLYPH_TO_SHAPE[m[2]]] : undefined;
}

/** Replace [TRI]/[CIRCLE]/[SQUARE]/[PENT] tokens in text with glyphs. */
export function glyphify(text: string): string {
  return text.replace(/\[(TRI|CIRCLE|SQUARE|PENT)\]/gi, (_, t: string) => SHAPE_GLYPH[TOKEN_TO_SHAPE[t.toUpperCase()]]);
}
