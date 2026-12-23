// The light markup of the rules summaries (RuleItem in src/rulesets/types.ts): **bold**, [words|key], [key], [words|page:dice],
// [words|page:maps/spot] for a part of a page, and {name|words} for a named symbol (drawn by ui/components/Shapes.tsx).
// Nothing nests: a symbol can't be inside bold or a link's words.

export type Mark =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  /** A rule or a section, by its key. */
  | { type: 'rule'; text: string; key: string }
  /** A page of the app, or of KTDash's site (page:maps). */
  | { type: 'page'; text: string; page: string; spot?: string }
  /** A named symbol and the words that stand for it where it isn't drawn. */
  | { type: 'symbol'; text: string; name: string };

const TOKENS = /\*\*(.+?)\*\*|\{([^{}|]+)\|([^{}|]+)\}|\[([^\]|]+)(?:\|([^\]]+))?\]/g;

export function parseMarkup(s: string): Mark[] {
  const out: Mark[] = [];
  let at = 0;
  for (const m of s.matchAll(TOKENS)) {
    if (m.index > at) out.push({ type: 'text', text: s.slice(at, m.index) });
    at = m.index + m[0].length;
    const [, bold, name, words, text, target] = m;
    if (bold !== undefined) out.push({ type: 'bold', text: bold });
    else if (name !== undefined) out.push({ type: 'symbol', text: words, name });
    else if (target?.startsWith('page:')) {
      const [page, ...rest] = target.slice(5).split('/');
      const spot = rest.join('/');
      out.push({ type: 'page', text, page, ...(spot && { spot }) });
    } else out.push({ type: 'rule', text, key: target ?? text.toLowerCase().replace(/\s+/g, '-') });
  }
  if (at < s.length) out.push({ type: 'text', text: s.slice(at) });
  return out;
}

/** The words alone, for searching. */
export function plainText(s: string): string {
  return parseMarkup(s).map((m) => m.text).join('');
}
