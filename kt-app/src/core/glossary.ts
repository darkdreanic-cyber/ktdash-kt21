// The painting words a newcomer meets in a recipe, and which of them explain a technique tag. The words themselves are data
// (src/data/glossary.ts), written from the owner's planning file by scripts/import/glossary.ts: no component words a meaning.
import type { Technique } from './paint.ts';

export interface GlossaryWord {
  word: string;
  /** Other names for the same thing, as one text; empty when there are none. */
  also: string;
  /** One or two plain sentences, in our own words. */
  means: string;
  /** The technique tags of a recipe step that this word explains. */
  tags: readonly Technique[];
}

/** The words a first painter needs, open on the Painting Words page; the others wait behind one line. */
export const EVERYDAY: readonly string[] = [
  'Undercoat', 'Primer', 'Basecoat', 'Recess', 'Wash', 'Recess shade', 'Layer', 'Highlight', 'Edge highlight', 'Drybrush', 'Glaze',
  'Thinning your paint', 'Two thin coats', 'Contrast paint', 'Base', 'Basing', 'Varnish',
];

/** The words that explain a tag, in the glossary's order. None: the tag is drawn as plain words. */
export function wordsFor(rows: readonly GlossaryWord[], tag: Technique): GlossaryWord[] {
  return rows.filter((r) => r.tags.includes(tag));
}

/**
 * How a word stands inside another word's meaning, and the word it opens. Written by hand: "shade", "thinner" and "effect" also stand there
 * in their everyday sense, and "Base colours" are paints, not the stand under the model.
 */
export const LINKS: readonly (readonly [string, string])[] = [
  ['undercoat', 'Undercoat'], ['basecoat', 'Basecoat'], ['basecoats', 'Basecoat'], ['basecoat colour', 'Basecoat'], ['recesses', 'Recess'], ['wash', 'Wash'], ['washes', 'Wash'],
  ['layer', 'Layer'], ['layers', 'Layer'], ['layering', 'Layer'], ['highlight', 'Highlight'], ['highlights', 'Highlight'], ['edge highlight', 'Edge highlight'],
  ['drybrush', 'Drybrush'], ['drybrushed', 'Drybrush'], ['drybrushing', 'Drybrush'], ['glaze', 'Glaze'], ['glazes', 'Glaze'], ['palette', 'Palette'], ['wet blending', 'Wet blend'],
  ['base', 'Base'], ['bases', 'Base'], ['base paint', 'Base paint'], ['base colours', 'Base paint'], ['texture paint', 'Texture paint'], ['texture paints', 'Texture paint'],
  ['contrast paint', 'Contrast paint'], ['metallic paint', 'Metallic paint'], ['mediums', 'Medium'], ["maker's own thinner", 'Thinner'], ['enamel or oil paints', 'Enamel and oil paints'], ['varnish', 'Varnish'], ['varnishes', 'Varnish'], ['transfer', 'Transfer'],
];

const OPENS = new Map(LINKS);
// The longest form first, so that "base colours" is not taken for "base". No lookbehind: older iPhones cannot read one
const FORMS = new RegExp(`\\b(${[...OPENS.keys()].sort((a, b) => b.length - a.length).join('|')})\\b`, 'i');

/** A meaning in pieces: plain text, and the words that open another word. `shown`: the words the reader already sees, which open nothing. Each word once. */
export function pieces(text: string, shown: readonly string[]): (string | { text: string; word: string })[] {
  const seen = new Set(shown);
  return text.split(FORMS).map((t, i) => {
    const word = i % 2 ? OPENS.get(t.toLowerCase()) : undefined;
    if (!word || seen.has(word)) return t;
    seen.add(word);
    return { text: t, word };
  });
}
