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
/** The six sections that are off until ticked: each is its own add-on. The old page shows them always. */
const EXTRAS = ['sentries', 'killzone-register', 'jungle', 'spec-ops', 'allied-games', 'house-rules'];
/** The only other differences there may be: these two were drawn as icons, and now have a picture. */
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
    addOn: itdOnly ? 'itd' : EXTRAS.includes(id) ? id : undefined, draw, check: flow !== undefined, rest,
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

test('kt21 rules: all 248 links and 94 symbols, and no markup left over', () => {
  const lines = NEW.flatMap((s) => [s.intro ?? '', s.note ?? '', ...s.items.flatMap(ruleLines)]).map(newLine);
  assert.equal(lines.flatMap((l) => l.links).length, 248);
  const count: Record<string, number> = {};
  for (const s of lines.flatMap((l) => l.symbols)) count[s] = (count[s] ?? 0) + 1;
  assert.deepEqual(count, { 'triangle 1"': 34, 'circle 2"': 39, 'square 3"': 13, 'pentagon 6"': 8 });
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
  assert.equal(old.length, 16);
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

test('kt21 rules: no way through the line of sight check says "Valid target" without asking about your own operatives', () => {
  const check = NEW.find((s) => s.id === 'line-of-sight')?.check;
  assert.ok(check);
  let valid = 0;
  const walk = (id: string, asked: string[]): void => {
    const n = check.nodes[id];
    if ('result' in n) {
      if (n.result !== 'yes') return;
      valid++;
      assert.ok(asked.includes('friendly No'), asked.join(', '));
      return;
    }
    for (const a of n.answers) walk(a.next, [...asked, `${id} ${a.label}`]);
  };
  walk(check.start, []);
  assert.equal(valid, 9);
  const friendly = check.nodes.friendly;
  assert.ok('q' in friendly);
  assert.ok(friendly.q.includes('[engagement range]'));
  assert.ok(friendly.q.includes('the shooter included'));
  const next = friendly.answers.find((a) => a.label === 'Yes')?.next;
  assert.ok(next);
  const no = check.nodes[next];
  assert.ok('result' in no && no.result === 'no');
  const nodes = readFlows(js).los.nodes;
  const to = (id: string): string => {
    const n = nodes[id];
    return 'answers' in n ? n.answers.map((a) => a[1]).join(' ') : '';
  };
  assert.equal(to('visible'), 'friendly r-not-visible');
  assert.equal(to('friendly'), 'order r-friendly');
});

test('kt21 rules: the points corrected against the books stay corrected (WP-24)', () => {
  const lines = (key: string): Line[] => {
    const i = NEW.flatMap((s) => s.items).find((x) => x.key === key);
    assert.ok(i, key);
    return ruleLines(i).map(newLine);
  };
  const links = (key: string): string[] => lines(key).flatMap((l) => l.links.map((x) => x.split(' > ')[1]));
  const words = (key: string): string => lines(key).map((l) => l.words).join(' ');
  for (const k of ['order-conceal', 'order-engage']) {
    assert.ok(links(k).includes('cover'), k);
    assert.ok(!links(k).includes('terrain-light'), k);
  }
  assert.doesNotMatch(words('order-engage'), /visible/i);
  for (const k of ['los-engage', 'los-conceal']) {
    assert.ok(links(k).includes('engagement-range'), k);
    assert.doesNotMatch(words(k), /your other operatives/i, k);
  }
  assert.ok(words('cover').includes('a point where a cover line crosses'));
  assert.ok(words('obscured').includes('any point more than 2" from the target and more than 1" from the shooter'));
  assert.ok(words('terrain-vantage').includes('at least 2" lower') && words('terrain-vantage').includes('shot at'));
  for (const w of ['hazardous area', 'gantry', 'killzone floor']) assert.ok(words('kz-bheta-decima').includes(w), w);
  // WP-124: the Q2 2024 Balance Dataslate, page 1
  assert.ok(links('kz-bheta-decima').includes('visible') && !links('kz-bheta-decima').includes('obscured'), 'kz-bheta-decima links to visible');
  for (const l of NEW.flatMap((s) => [...sectionLines(s), ...s.items.flatMap(ruleLines)])) assert.doesNotMatch(newLine(l).words, /2024-edition|light cover/i);
  const check = NEW.find((s) => s.id === 'line-of-sight')?.check;
  assert.ok(check);
  for (const n of Object.values(check.nodes)) {
    for (const l of 'q' in n ? [n.short, n.q, n.help ?? ''] : [n.text]) assert.doesNotMatch(newLine(l).words, /centre line|that point|that terrain|another of your/i);
  }
  const incover = check.nodes.incover;
  assert.ok('q' in incover && incover.q.includes('a point where a cover line crosses'));
  // WP-60: Core Rules, PDF page 144
  assert.match(words('rule-torrent'), /other valid targets, each within x of the original target and of all the others/);
  assert.doesNotMatch(words('rule-torrent'), /previous target/);
  assert.match(words('rule-reap'), /visible to the bearer and within 1" of the bearer or the target/);
  assert.match(words('rule-splash'), /any other operative visible to the target and within 2" of it/);
  // WP-62, whole sentences: Core Rules, PDF pages 62 and 76 (Fly), 143 and 144 (the others); update 2.1, page 5 (Limited)
  for (const [key, said] of Object.entries({
    'rule-fly': 'Can cross terrain, gaps and other operatives in any kind of move, not only a Normal Move. Height has no cost and no limit: only the horizontal distance counts. Must end where that move allows, never on another operative.',
    'rule-stun-fight': '1st strike with a critical hit: discard 1 normal hit of the enemy. 2nd strike with a critical hit: subtract 1 from APL of target.',
    'rule-invuln': "Can use x+ instead of normal Sv. While you do, changes to Sv don't count and APx removes no defence dice.",
    'rule-apx': "Remove x defence dice from target before roll. Two AP values don't add up: the attacker picks one.",
    'rule-barrage': 'Target can retain the autosuccess for cover only if terrain hides any part of its base from directly above. Valid targets are chosen as usual.',
    'rule-limited': "Can only be used once per battle, in one action. Extra attacks from a special rule of the weapon (e.g. Blast) are part of that use. A rule that repeats the attack can use it again; a second Shoot or Fight action can't, unless a card gives the weapon more uses.",
  })) assert.ok(words(key).endsWith(` ${said}`), `${key}: ${words(key)}`);
});
