// Look-ups in an edition's rules summaries, for the Rules page and its tests.
import { plainText } from '../core/markup.ts';
import type { RuleAddOn, RuleBook, RuleGrid, RuleItem, RuleSection } from './types.ts';

export interface RuleHit {
  section: RuleSection;
  /** Missing when the key names the whole section. */
  item?: RuleItem;
}

export function findRule(book: RuleBook, key: string): RuleHit | undefined {
  for (const section of book.sections) {
    if (section.id === key) return { section };
    const item = section.items.find((i) => i.key === key);
    if (item) return { section, item };
  }
  return undefined;
}

/** The add-on that must be on to see a rule or section. */
export function addOnOf({ section, item }: RuleHit): string | undefined {
  return section.addOn ?? item?.addOn;
}

const gridText = (g?: RuleGrid): string[] => (g ? [g.caption ?? '', ...g.head, ...g.rows.flat()] : []);

/** Every marked-up line of a rule. */
export function ruleLines(i: RuleItem): string[] {
  return [i.name, ...(i.text ?? []), ...(i.extra?.text ?? []), ...gridText(i.grid)];
}

/** Every marked-up line of a section that isn't in one of its rules. */
export function sectionLines(s: RuleSection): string[] {
  const check = Object.values(s.check?.nodes ?? {}).flatMap((n) => ('q' in n ? [n.short, n.q, n.help ?? ''] : [n.text]));
  return [s.intro ?? '', s.note ?? '', ...gridText(s.grid), ...check];
}

/** Whether the section's title has all the words searched for (lower case), or their beginnings. */
export function titled(s: RuleSection, words: string[]): boolean {
  const title = s.title.toLowerCase().split(/\W+/);
  return words.length > 0 && words.every((w) => title.some((t) => t.startsWith(w)));
}

/** Whether a rule has all the words searched for (lower case), also in its add-on's part when that is shown. */
export function matches(i: RuleItem, words: string[], addOns: ReadonlySet<string>): boolean {
  if (!words.length) return true;
  const shown = i.extra && !addOns.has(i.extra.addOn) ? { ...i, extra: undefined } : i;
  const text = [i.cost ?? '', ...ruleLines(shown)].map(plainText).join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
}

/** The rules of a section that a search finds (all of them without a search), with only the add-ons that are on. */
export function foundIn(s: RuleSection, words: string[], addOns: ReadonlySet<string>): RuleItem[] {
  const on = (a?: string) => !a || addOns.has(a);
  const whole = titled(s, words);
  return on(s.addOn) ? s.items.filter((i) => on(i.addOn) && (whole || matches(i, words, addOns))) : [];
}

export interface HiddenMatch {
  addOn: RuleAddOn;
  /** How many more rules the search finds with it on: its own, and those that match only in the part it adds to them. */
  found: number;
  /** The first of them, to go to: the section when all of that belongs to the add-on. */
  first: string;
}

/** What a search would also find with an add-on whose tick is folded away and off, so that no rule looks missing. */
export function hiddenMatches(book: RuleBook, words: string[], addOns: ReadonlySet<string>): HiddenMatch[] {
  if (!words.length) return [];
  const shown = new Set(book.sections.flatMap((s) => foundIn(s, words, addOns)));
  return book.addOns.filter((a) => a.underExtras && !addOns.has(a.id)).flatMap((addOn) => {
    const more = new Set([...addOns, addOn.id]);
    const hits = book.sections.flatMap((s) => foundIn(s, words, more).filter((i) => !shown.has(i)).map((i) => (s.addOn === addOn.id ? s.id : i.key)));
    return hits.length ? [{ addOn, found: hits.length, first: hits[0] }] : [];
  });
}
