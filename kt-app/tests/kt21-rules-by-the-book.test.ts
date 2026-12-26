// The Kill Team 2021 Rules page says what the books say (WP-77): every condition, limit, timing and distance of the corrected entries
// is there, the old words are gone, and each rule is told once. A distance is a gauge symbol, never a bare sign or inches.
// It reads ../js/rules.js, the source of both Rules pages; kt21-rules.test.ts holds the app's copy against it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oldRulesJs, readFlows, readSections } from '../scripts/import/kt21-rules.ts';

const js = oldRulesJs();
const SECTIONS = readSections(js);
const LOS = readFlows(js).los;

/** The words alone, but with the symbols as they are written: {tri} {circle} {square} {pent}. */
const bare = (s: string): string => s.replace(/\[([^\]|]+)(?:\|[^\]]+)?\]/g, '$1').replaceAll('**', '');

/** Every text of the page, with the key it stands under. */
const TEXTS: { key: string; section: string; text: string }[] = SECTIONS.flatMap((s) => [
  ...[s.intro, s.note].flatMap((text) => (text === undefined ? [] : [{ key: s.id, section: s.id, text }])),
  ...s.items.flatMap((i) => [i.name, ...(i.text ?? []), ...(i.itd ?? [])].map((text) => ({ key: i.key, section: s.id, text }))),
]);
for (const [id, n] of Object.entries(LOS.nodes)) {
  const all = 'q' in n ? [n.short, n.q, n.help ?? ''] : 'title' in n ? [n.title, ...(typeof n.text === 'string' ? [n.text] : [n.text('engage'), n.text('conceal')])] : [];
  for (const text of all) TEXTS.push({ key: `check-${id}`, section: 'line-of-sight', text });
}
const wordsOf = (key: string): string => TEXTS.filter((t) => t.key === key).map((t) => bare(t.text)).join('\n');

/** What each corrected entry must say, one piece for each condition, and the words of the old line that must not come back. */
const CORRECTED: Record<string, { has: string[]; gone: string[] }> = {
  'first-turn': { has: ['Ready all operatives and roll for initiative.', "In the first Turning Point don't roll", 'the Attacker decides who goes first'], gone: [] },
  'first-activation': { has: ['Choose its order', 'in the first Turning Point it keeps the one it was set up with', 'spend its APL on different actions'], gone: ['Choose its order, then'] },
  'first-fight': { has: ['Attacker first', 'using one hit', 'strike for damage', 'only a critical hit can parry a critical hit'], gone: ['parry one of theirs.'] },
};

for (const [key, { has, gone }] of Object.entries(CORRECTED)) {
  test(`kt21 by the book: ${key} says all of it`, () => {
    const words = wordsOf(key);
    assert.ok(words, `${key}: not on the page`);
    for (const piece of has) assert.ok(words.includes(piece), `${key}: "${piece}" is missing in: ${words}`);
    for (const piece of gone) assert.ok(!words.includes(piece), `${key}: "${piece}" is back in: ${words}`);
  });
}

/** Words only this rule needs, and the one place that has them. The first-game section is a shorter telling on purpose. */
const ONCE: [string, RegExp, string][] = [
];

test('kt21 by the book: each rule is told once', () => {
  const page = TEXTS.filter((t) => t.section !== 'first-game');
  for (const [what, words, key] of ONCE) assert.deepEqual(page.filter((t) => words.test(bare(t.text))).map((t) => t.key), [key], what);
  const seen = new Map<string, string>();
  for (const { key, text } of TEXTS.filter((t) => !t.key.startsWith('check-') && bare(t.text).length > 40)) {
    assert.ok(!seen.has(bare(text)), `${key} repeats a line of ${seen.get(bare(text))}: ${text}`);
    seen.set(bare(text), key);
  }
});

test('kt21 by the book: every distance is a gauge symbol', () => {
  // The four entries that are the key to the symbols
  const key = ['dist-tri', 'dist-circle', 'dist-square', 'dist-pent'];
  assert.equal(TEXTS.filter((t) => key.includes(t.key) && /\d"/.test(t.text)).length, 4);
  for (const t of TEXTS.filter((x) => !key.includes(x.key))) assert.doesNotMatch(t.text, /[▲△●○■□⬟⬠]|\binch(?:es)?\b|\d\s*["″”]/i, t.key);
});
