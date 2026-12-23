// The app's Kill Team 2021 rules say word for word what the old Rules page (../js/rules.js, ../rules.html) says. It stays until that
// page is retired. The old text is read by the import script, but taken apart here, not by the script's own mapping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { oldRulesJs, readFlows, readSections, type OldItem, type OldSection } from '../scripts/import/kt21-rules.ts';
import { parseMarkup, plainText } from '../src/core/markup.ts';
import { ruleLines, sectionLines } from '../src/rulesets/book.ts';
import { KT21_RULES } from '../src/rulesets/kt21/rules.ts';
import type { RuleItem, RuleSection } from '../src/rulesets/types.ts';

const js = oldRulesJs();
const OLD = readSections(js);
const NEW = KT21_RULES.sections;

const SYMBOLS: Record<string, string> = { tri: 'triangle 1"', circle: 'circle 2"', square: 'square 3"', pent: 'pentagon 6"' };
/** The page: address of every link to another page; all other links name a rule or a section. */
const PAGE_LINKS: Record<string, string> = {
  'maps.html': 'page:maps',
  'maps.html#random': 'page:maps/random',
  'maps.html#search=Sentries': 'page:maps/search=Sentries',
  'dashboard.html': 'page:dashboard',
};
/** The only differences there may be: these two were drawn as icons, and now have a picture. */
const ORDER_PICTURES: Record<string, string[]> = { 'order-conceal': ['conceal-ready'], 'order-engage': ['engage-ready'] };

interface Line {
  /** Plain words, with a symbol as its inches */
  words: string;
  bold: string[];
  /** Shape and inches */
  symbols: string[];
  /** Words and target, as written (the old page showed three links to a section as plain words) */
  links: string[];
}

function oldLine(s: string): Line {
  const line: Line = { words: '', bold: [], symbols: [], links: [] };
  let end = 0;
  for (const m of s.matchAll(/\*\*(.+?)\*\*|\{(\w+)\}|\[([^\]|]+)(?:\|([^\]]+))?\]/g)) {
    line.words += s.slice(end, m.index);
    end = m.index + m[0].length;
    const [, bold, symbol, words, target = words?.toLowerCase().replaceAll(' ', '-')] = m;
    if (bold) line.bold.push(bold);
    else if (symbol) line.symbols.push(SYMBOLS[symbol] ?? `unknown ${symbol}`);
    else line.links.push(`${words} > ${target.includes('.html') ? (PAGE_LINKS[target] ?? `unknown ${target}`) : target}`);
    line.words += bold ?? (symbol ? SYMBOLS[symbol]?.split(' ')[1] : words);
  }
  line.words += s.slice(end);
  return line;
}

function newLine(s: string): Line {
  const marks = parseMarkup(s);
  return {
    words: plainText(s),
    bold: marks.flatMap((m) => (m.type === 'bold' ? [m.text] : [])),
    symbols: marks.flatMap((m) => (m.type === 'symbol' ? [`${m.name} ${m.text}`] : [])),
    links: marks.flatMap((m) => (m.type === 'rule' ? [`${m.text} > ${m.key}`] : m.type === 'page' ? [`${m.text} > page:${m.page}${m.spot ? `/${m.spot}` : ''}`] : [])),
  };
}

const each = (lines: string[] | undefined, read: (s: string) => Line) => lines?.map(read);
const one = (line: string | undefined, read: (s: string) => Line) => (line === undefined ? undefined : read(line));

// Both sides as the same plain facts. What is left over (`rest`) is a field this test doesn't know, and must be empty.
function oldEntry({ key, name, text, ap, img, icon, itdOnly, itd, nodraw, ...rest }: OldItem) {
  const picture = ORDER_PICTURES[key];
  assert.equal(icon, picture && key.replace('order-', ''), `${key}: icon`);
  return {
    key, name: oldLine(name), text: each(text, oldLine), cost: ap, img: picture ?? img, addOn: itdOnly && 'itd',
    extra: itd && { addOn: 'itd', text: each(itd, oldLine) }, noDraw: nodraw, rest,
  };
}
function newEntry({ key, name, text, cost, img, addOn, extra, noDraw, ...rest }: RuleItem) {
  return { key, name: newLine(name), text: each(text, newLine), cost, img, addOn, extra: extra && { addOn: extra.addOn, text: each(extra.text, newLine) }, noDraw, rest };
}
function oldHead({ id, title, icon, kind, intro, note, itdOnly, draw, flow, items: _, ...rest }: OldSection) {
  return {
    id, title, icon: icon.replace('fa-', ''), kind: id === 'orders' && kind === 'orders' ? 'tokens' : kind, intro: one(intro, oldLine), note: one(note, oldLine),
    addOn: itdOnly && 'itd', draw, check: flow !== undefined, rest,
  };
}
function newHead({ id, title, icon, kind, intro, note, addOn, draw, check, hint: _, items: __, ...rest }: RuleSection) {
  return { id, title, icon, kind, intro: one(intro, newLine), note: one(note, newLine), addOn, draw, check: check !== undefined, rest };
}

test('kt21 rules: the 20 sections and 161 entries of the old page, in its order', () => {
  assert.equal(OLD.length, 20);
  assert.equal(OLD.flatMap((s) => s.items).length, 161);
  assert.deepEqual(NEW.map((s) => `${s.id} (${s.items.length})`), OLD.map((s) => `${s.id} (${s.items.length})`));
  assert.deepEqual(NEW.flatMap((s) => s.items.map((i) => i.key)), OLD.flatMap((s) => s.items.map((i) => i.key)));
});

for (const old of OLD) {
  test(`kt21 rules: "${old.id}" says what the old page says`, () => {
    const now = NEW.find((s) => s.id === old.id);
    assert.ok(now, `section ${old.id} is missing`);
    assert.deepEqual(newHead(now), oldHead(old), `section ${old.id} differs`);
    for (const i of old.items) {
      const entry: RuleItem | undefined = now.items.find((x) => x.key === i.key);
      assert.ok(entry, `entry ${i.key} is missing`);
      assert.deepEqual(newEntry(entry), oldEntry(i), `entry ${i.key} differs`);
    }
  });
}

test('kt21 rules: all 190 links and 70 symbols, and no markup left over', () => {
  const lines = NEW.flatMap((s) => [s.intro ?? '', s.note ?? '', ...s.items.flatMap(ruleLines)]).map(newLine);
  assert.equal(lines.flatMap((l) => l.links).length, 190);
  const count: Record<string, number> = {};
  for (const s of lines.flatMap((l) => l.symbols)) count[s] = (count[s] ?? 0) + 1;
  assert.deepEqual(count, { 'triangle 1"': 22, 'circle 2"': 33, 'square 3"': 10, 'pentagon 6"': 5 });
  for (const s of NEW) {
    for (const [key, all] of [[s.id, sectionLines(s)], ...s.items.map((i) => [i.key, ruleLines(i)])] as [string, string[]][]) {
      for (const l of all) assert.ok(!plainText(l).includes('{'), `${key}: symbol left over in: ${l}`);
    }
  }
});

test('kt21 rules: every way through the line of sight check asks and says the same', () => {
  type Step = { short: Line; q: Line; help?: Line; answer: string } | { result: string; title: string; text: Line };
  const ways = (oldWays: boolean): Step[][] => {
    const out: Step[][] = [];
    const flow = readFlows(js).los;
    const check = NEW.find((s) => s.id === 'line-of-sight')?.check;
    assert.ok(check, 'line-of-sight has no check');
    const oldWalk = (id: string, order: string, path: Step[]) => {
      const n = flow.nodes[id];
      if ('auto' in n) oldWalk(n.auto(order), order, path);
      else if ('result' in n) out.push([...path, { result: n.result, title: n.title, text: oldLine(typeof n.text === 'string' ? n.text : n.text(order)) }]);
      else for (const [answer, next, sets] of n.answers) oldWalk(next, sets ?? order, [...path, { short: oldLine(n.short), q: oldLine(n.q), help: one(n.help, oldLine), answer }]);
    };
    const newWalk = (id: string, path: Step[]) => {
      const n = check.nodes[id];
      if ('result' in n) out.push([...path, { result: n.result, title: n.title, text: newLine(n.text) }]);
      else for (const a of n.answers) newWalk(a.next, [...path, { short: newLine(n.short), q: newLine(n.q), help: one(n.help, newLine), answer: a.label }]);
    };
    if (oldWays) oldWalk(flow.start, '', []);
    else newWalk(check.start, []);
    return out;
  };
  const [old, now] = [ways(true), ways(false)];
  const answers = (way: Step[]) => way.map((s) => ('answer' in s ? s.answer : s.title)).join(', ');
  assert.equal(old.length, 15);
  assert.deepEqual(now.map(answers), old.map(answers), 'line-of-sight check: other ways through it');
  old.forEach((way, i) => assert.deepEqual(now[i], way, `line-of-sight check: ${answers(way)}`));
  assert.equal(NEW.find((s) => s.id === 'line-of-sight')?.check?.tally, undefined);
});

test('kt21 rules: the source is the paragraph at the foot of the old page', () => {
  const html = readFileSync(new URL('../../rules.html', import.meta.url), 'utf8');
  const paragraphs = [...html.matchAll(/<p class="[^"]*\brules-source\b[^"]*">([\s\S]*?)<\/p>/g)];
  assert.equal(paragraphs.length, 1);
  const text = paragraphs[0][1].replace(/\s+/g, ' ').trim();
  const words = text.replace(/<\/?em>/g, '');
  assert.doesNotMatch(words, /[<&]/, 'rules-source: HTML this test does not read');
  const now = newLine(KT21_RULES.source);
  assert.equal(now.words, words, 'rules-source');
  assert.deepEqual(now.bold, [...text.matchAll(/<em>(.*?)<\/em>/g)].map((m) => m[1]), 'rules-source');
  assert.equal(now.bold.length, 3);
});
