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

/** What a search would also find in the sections that start off and are off, so that no rule looks missing. */
export function hiddenMatches(book: RuleBook, words: string[], addOns: ReadonlySet<string>): { addOn: RuleAddOn; found: number }[] {
  if (!words.length) return [];
  return book.addOns.filter((a) => a.startsOff && !addOns.has(a.id)).flatMap((addOn) => {
    const found = book.sections.filter((s) => s.addOn === addOn.id).reduce((n, s) => (
      n + s.items.filter((i) => (!i.addOn || addOns.has(i.addOn)) && (titled(s, words) || matches(i, words, addOns))).length
    ), 0);
    return found ? [{ addOn, found }] : [];
  });
}
