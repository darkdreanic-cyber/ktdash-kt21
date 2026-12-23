// Small helpers for text: XML/HTML entities to characters, and the bold marks of rules texts.
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** A piece of a text: plain words, or words to draw bold. */
export interface TextPart { text: string; bold?: true }

// "No space just inside" is checked by ending the words on \S. No lookbehind: Safari before 16.4 refuses a script that has one.
const BOLD = /\*\*(?!\s)([^\n]*?\S)\*\*/g;

/**
 * A text cut at its bold words: `**words**`, the pair on one line and no space just inside it. A `**` without a partner on
 * its line stays as it is written. A text without a pair comes back whole, as one piece.
 */
export function boldParts(text: string): TextPart[] {
  const out: TextPart[] = [];
  let at = 0;
  for (const m of text.matchAll(BOLD)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[1], bold: true });
    at = m.index + m[0].length;
  }
  if (at < text.length || !out.length) out.push({ text: text.slice(at) });
  return out;
}
