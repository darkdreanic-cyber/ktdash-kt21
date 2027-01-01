// Kill Team 2021's texts on the app's pages stand in the lines and the lists the old pages show: a browser reads the file's HTML
// there. This file reads that HTML a second time, by a small tree of its own, and compares line by line with htmlToText and RulesText.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { DataPack } from '../src/core/types.ts';
import { convertKtdash21, htmlToText, parseKt21Data } from '../src/data/ktdash21.ts';
import { load } from './fixtures/browser.ts';
import { all, draw, has, parse, words, type El } from './fixtures/draw.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const { RulesText } = await load<{ RulesText: unknown }>('ui/components/ui.tsx');
const data = parseKt21Data(read('../../data/kt21.js'));
const pack = convertKtdash21(data);

/** A line as a reader sees it: how far in it stands (0 and 1 look the same in the app, so both are 1), its dot, its words. */
interface Line { level: number; dot: boolean; words: string }
interface Node { tag: string; kids: (Node | string)[] }
const LISTS = ['ul', 'ol'];

/** The tree a browser makes of the file's HTML: an open entry ends at the next one of its list, an end tag without a start counts for nothing. */
function tree(html: string): Node {
  const open: Node[] = [{ tag: '', kids: [] }];
  const cut = (at: number) => { if (at > 0) open.length = at; };
  // A keyword in angle brackets is a word of the text: the file's HTML is all in small letters
  for (const m of html.replace(/<([A-Z][A-Z' -]*)>/g, '&lt;$1&gt;').matchAll(/<(\/?)([a-z]\w*)[^>]*>|[^<]+/g)) {
    const [whole, slash, tag] = m;
    if (!tag) { open.at(-1)!.kids.push(whole); continue; }
    if (tag === 'br' || tag === 'hr') { open.at(-1)!.kids.push({ tag, kids: [] }); continue; }
    if (slash) { cut(open.findLastIndex((n) => n.tag === tag)); continue; }
    if (tag === 'li') {
      const last = open.findLastIndex((n) => n.tag === 'li' || LISTS.includes(n.tag));
      if (open[last]?.tag === 'li') cut(last);
    }
    const node: Node = { tag, kids: [] };
    open.at(-1)!.kids.push(node);
    open.push(node);
  }
  return open[0];
}

const RAISED: Record<string, string> = { 1: '¹', 2: '²' };
const ENTITY: Record<string, string> = { nbsp: ' ', lt: '<', gt: '>', quot: '"', amp: '&', '#39': "'", apos: "'" };
const plain = (s: string) => s.replace(/&(\w+|#39);/g, (all, e: string) => ENTITY[e] ?? all).replace(/\s+/g, ' ').trim();

/** The lines of the old page. */
function oldLines(html: string): Line[] {
  const lines: Line[] = [];
  let text = '', dot = false, level = 0;
  const end = () => {
    if (plain(text)) { lines.push({ level: Math.max(level, 1), dot, words: plain(text) }); dot = false; }
    text = '';
  };
  const walk = (node: Node, depth: number) => {
    for (const k of node.kids) {
      if (typeof k === 'string') { level = depth; text += k; continue; }
      if (k.tag === 'sup') { text += RAISED[k.kids.join('')]; continue; }
      const block = ['br', 'hr', 'li', 'div', ...LISTS].includes(k.tag) || /^h\d$/.test(k.tag);
      if (!block) { walk(k, depth); continue; }
      end();
      if (k.tag === 'li') dot = true;
      walk(k, depth + (LISTS.includes(k.tag) ? 1 : 0));
      end();
      if (k.tag === 'li') dot = false;
    }
  };
  walk(tree(html), 0);
  end();
  return lines;
}

/** The lines of a text as the app holds it. */
const newLines = (text: string): Line[] => text.replaceAll('**', '').split('\n').filter(Boolean).map((line) => {
  const [, tabs, dot, rest] = /^(\t*)(• )?(.*)$/.exec(line)!;
  return { level: tabs.length + 1, dot: !!dot, words: rest };
});

/** Every text of the file beside the app's: where it stands, the HTML, the text. */
const TEXTS: { where: string; html: string; text: string }[] = (data.killteams as Raw[]).flatMap((k, i) => {
  const t = pack.teams[i] as Raw;
  const items = [...t.equipment, ...t.campaign] as Raw[];
  const pair = (what: string, html: string | undefined, text: string | undefined) => ({ where: `${k.killteamname}: ${what}`, html: html ?? '', text: text ?? '' });
  return [
    pair('lore', k.description, t.description),
    pair('composition', k.killteamcomp, t.composition),
    ...k.fireteams.map((f: Raw, n: number) => pair(`composition of ${f.fireteamname}`, f.fireteamcomp, t.fireteams[n].composition)),
    ...k.fireteams.flatMap((f: Raw) => f.operatives).flatMap((o: Raw, n: number) => [...o.abilities ?? [], ...o.uniqueactions ?? []]
      .map((a: Raw, m: number) => pair(`${o.opname}: ${a.title}`, a.description, t.operatives[n].abilities[m].text))),
    ...[...k.ploys?.strat ?? [], ...k.ploys?.tac ?? []].map((p: Raw, n: number) => pair(p.ployname, p.description, t.ploys[n].text)),
    ...(k.equipments ?? []).filter((e: Raw) => !e.u).map((e: Raw) => pair(e.eqname, e.eqdescription, items.find((x) => x.name === e.eqname && x.id.startsWith(e.eqid))?.text)),
    ...t.tacOps.map((o: Raw) => pair(o.name, data.tacops[o.id].description, o.text)),
  ];
});
const show = (l: Line) => `${'>'.repeat(l.level)}${l.dot ? '•' : ''} ${l.words}`;

test('kt21 layout: every text has the lines of the old page, each as far in and with its dot', () => {
  const plainTexts = TEXTS.filter((x) => !/<table/.test(x.html)); // a table is lines in the app, on purpose: kt21-data.test.ts
  assert.ok(plainTexts.length > 3300, `${plainTexts.length} texts`);
  const wrong = plainTexts.flatMap(({ where, html, text }) => {
    const [before, now] = [oldLines(html).map(show), newLines(text).map(show)];
    const at = before.findIndex((l, i) => l !== now[i]);
    return at < 0 && before.length === now.length ? [] : [`${where}: "${before[at]?.slice(0, 60)}" | "${now[at]?.slice(0, 60)}"`];
  });
  assert.equal(wrong.length, 0, `${wrong.length} differ, for example (old page | app)\n${wrong.slice(0, 8).join('\n')}`);
});

test('kt21 layout: the lists inside lists of Kill Team Composition are there, and the Marksman is no weapon of the Weapons Expert', () => {
  const boxes = TEXTS.filter((x) => /: composition/.test(x.where));
  const deep = boxes.filter((x) => newLines(x.text).some((l) => l.level > 1));
  // Changes when a composition in data/kt21.js does
  assert.deepEqual([boxes.length, deep.length, Math.max(...boxes.flatMap((x) => newLines(x.text).map((l) => l.level)))], [148, 80, 3]);
  const lines = newLines(boxes.find((x) => x.where === 'Pathfinders: composition')!.text);
  const level = (start: string) => lines.filter((l) => l.words.startsWith(start)).map((l) => [l.level, l.dot]);
  assert.deepEqual(['WEAPONS EXPERT', 'Rail rifle', 'Ion rifle', 'MARKSMAN', 'MB3'].map((s) => level(s)[0]), [[2, true], [3, true], [3, true], [2, true], [2, true]]);
});

test('kt21 layout: html as a browser lays it out', () => {
  assert.equal(htmlToText('One\ntwo<br/>\nthree</br>four<br/><br/>five'), 'One two\nthree\nfour\n\nfive');
  assert.equal(htmlToText('A:\n<ul>\n <li>\n  B:\n  <ul>\n   <li>C</li>\n  </ul>\n <li>D</li>\n</ul>\nE'), 'A:\n• B:\n\t• C\n• D\n\nE');
  assert.equal(htmlToText('A<ul><li>B<ul><li>C<br/>c</li></ul>b</li></ul></ul>D'), 'A\n• B\n\t• C\n\tc\nb\n\nD');
  assert.equal(htmlToText('A</ul>B<ul><li>C<ul><li>D</li></ul></li></ul>'), 'A\n\nB\n• C\n\t• D'); // an end without a start
  assert.equal(htmlToText('A<hr/>B<h5>C</h5>D<div>E</div><li>F</li><li></li>'), 'A\nB\nC\nD\nE\n• F');
  assert.equal(htmlToText('M<sup>1</sup> &lt;br&gt;'), 'M¹ <br>');
});

test('kt21 layout: a line set in is drawn one step further in for each tab, and no word or empty line is lost', () => {
  const set = (el: El) => all(el, (e) => has(e, 'd-block')).map((e) => [e.attrs.style, words(e)]);
  const drawn = parse(draw(RulesText, { text: 'A\n• B\n\t• **C** [PENT]\n\t\t• D\n\nE' }));
  assert.deepEqual(set(drawn), [['padding-left:1.25em', '• C [PENT]'], ['padding-left:2.5em', '• D']]);
  assert.equal(all(drawn, (e) => e.tag === 'strong').length, 1);
  assert.deepEqual(drawn.kids[0], { ...(drawn.kids[0] as El), attrs: { class: 'kt-rules p-1 m-0' } });
  const flat = (drawn.kids[0] as El).kids.filter((k): k is string => typeof k === 'string');
  assert.deepEqual(flat, ['A\n• B', '\nE'], 'the break beside a line set in goes, an empty line stays');
  const letters = (x: El | string) => words(x).replaceAll(' ', ''); // a line that is a block needs no space before it
  for (const { where, text } of TEXTS) {
    const el = parse(draw(RulesText, { text }));
    assert.equal(letters(el), letters(text.replaceAll('**', '')), where);
    assert.equal(set(el).length, text.split('\n').filter((l) => l.startsWith('\t')).length, where);
  }
});

test('kt21 layout: no text of Kill Team 2018 or 2024 has a tab, so none is drawn another way', () => {
  for (const id of ['kt18-battlescribe', 'kt24-ktdash']) {
    const file = read(`../../data/${id}.json`);
    assert.ok(!file.includes('\\t'), id);
    let seen = 0;
    JSON.stringify(JSON.parse(file) as DataPack, (key, value: unknown) => {
      if (typeof value !== 'string' || !['text', 'composition'].includes(key) || value.includes('**') || /\[(TRI|CIRCLE|SQUARE|PENT)\]/.test(value)) return value;
      seen++;
      assert.deepEqual((parse(draw(RulesText, { text: value })).kids[0] as El).kids, value ? [value] : [], `${id}: ${value.slice(0, 40)}`);
      return value;
    });
    assert.ok(seen > 500, `${id}: ${seen} texts`);
  }
});
