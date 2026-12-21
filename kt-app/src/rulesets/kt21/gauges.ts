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

/** Replace [TRI]/[CIRCLE]/[SQUARE]/[PENT] tokens in text with glyphs. */
export function glyphify(text: string): string {
  return text.replace(/\[(TRI|CIRCLE|SQUARE|PENT)\]/gi, (_, t: string) => SHAPE_GLYPH[TOKEN_TO_SHAPE[t.toUpperCase()]]);
}
