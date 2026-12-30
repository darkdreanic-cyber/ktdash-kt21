// The picture of a faction or a kill team has one shape and one largest width on every page of every edition: .kt-banner in
// css/offline.css, which the old pages and the app both load. How it looks is shown in a browser only (WP-73).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { all, draw, has, parse } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { STYLES } from './fixtures/styles.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const { CardImage } = await load<{ CardImage: unknown }>('ui/components/ui.tsx');
const { Hero } = await load<{ Hero: unknown }>('ui/screens/Factions.tsx');
const count = (text: string, what: RegExp) => [...text.matchAll(what)].length;

test('one rule: shape and largest width stand once, in css/offline.css', () => {
  const css = read('css/offline.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(count(css, /--kt-banner:/g), 1);
  const width = Number(css.match(/--kt-banner: (\d+)px;/)?.[1]);
  assert.ok(width >= 400 && width <= 700, `the largest width is ${width}px`);
  const rule = css.match(/\n\.kt-banner \{([^}]*)\}/)?.[1] ?? '';
  for (const line of ['width: 100%;', 'max-width: var(--kt-banner);', 'height: 255px;', 'object-fit: cover;', 'object-position: center top;', 'flex: none;']) assert.ok(rule.includes(`\t${line}`), line);
  assert.match(css, /@supports \(aspect-ratio: 3 \/ 2\) \{\s*\.kt-banner \{\s*height: auto;\s*aspect-ratio: 3 \/ 2;\s*\}\s*\}/);
  assert.match(css, /\n\.kt-banner-col \{\s*max-width: var\(--kt-banner\);\s*\}/);
  assert.match(css, /\n\.kt-banner-row \{\s*justify-content: center;\s*\}/);
  assert.match(css, /\n\.kt-banner-beside \{\s*max-width: calc\(3 \* var\(--kt-banner\)\);\s*margin: 0 auto;\s*\}/);
  for (const other of ['css/styles.css', 'css/rules.css']) assert.doesNotMatch(read(other), /kt-banner/, other);
  assert.doesNotMatch(STYLES, /kt-banner/, 'the app');
});

test('the app: a card and the picture beside a description carry the class and no size of their own', () => {
  const pictures = (html: string) => all(parse(html), (e) => e.tag === 'img');
  const card = pictures(draw(CardImage, { src: 'a.jpg' }));
  const beside = draw(Hero, { portrait: 'a.jpg', description: 'Words' });
  for (const list of [card, pictures(beside)]) {
    assert.equal(list.length, 1);
    assert.ok(has(list[0], 'kt-banner'));
    assert.equal(list[0].attrs.src, 'a.jpg');
    assert.equal(list[0].attrs.alt, '');
    assert.equal(list[0].attrs.style, undefined);
  }
  assert.ok(has(card[0], 'card-img-top'));
  assert.doesNotMatch(beside, /style=/);
  assert.equal(all(parse(beside), (e) => has(e, 'kt-banner-beside')).length, 1);
});

test('the app: every CardImage stands in a capped column of a centred row', () => {
  for (const [file, cards, columns, rows] of [['Factions.tsx', 2, 2, 2], ['Rosters.tsx', 1, 2, 1]] as const) {
    const code = read(`kt-app/src/ui/screens/${file}`);
    assert.equal(count(code, /<CardImage src=\{[^{}]*\} \/>/g), cards, `${file}: cards without a height`);
    assert.equal(count(code, /<CardImage\b/g), cards, `${file}: cards`);
    assert.equal(count(code, /\bkt-banner-col\b/g), columns, `${file}: columns`);
    assert.equal(count(code, /\bkt-banner-row\b/g), rows, `${file}: rows`);
  }
});

test('the old pages: every faction, kill team or roster picture on a page carries the class and no size of its own', () => {
  const found: Record<string, number> = {};
  for (const page of readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html'))) {
    // A tag that asks for such a picture. Not these: the page's backdrop (body), the preview in the popup for a photo of one's own
    const tags = [...read(page).matchAll(/<[a-z][^<]*?(?:faction|killteam|roster)PortraitUrl\([^<]*?>/g)].map((m) => m[0]);
    const pictures = tags.filter((t) => !/^<body\b/.test(t) && !/id="rosterportraitpreview"/.test(t) && !/^<div [^>]*ng-click="showPhoto\([^"]*"[^>]*>$/.test(t));
    for (const t of pictures) {
      assert.match(t, /^<img\b/, `${page}: ${t}`);
      assert.match(t, /class="[^"]*\bkt-banner\b/, `${page}: ${t}`);
      assert.doesNotMatch(t, /\bstyle=|\bng-style=|\bheight=/, `${page}: ${t}`);
    }
    if (pictures.length) found[page] = pictures.length;
  }
  assert.deepEqual(found, { 'compendium.html': 1, 'faction.html': 2, 'gallery.html': 1, 'killteam.html': 1, 'rosters.html': 1 });
  for (const [page, name] of [['compendium.html', 'col'], ['faction.html', 'col'], ['rosters.html', 'col'], ['compendium.html', 'row'], ['faction.html', 'row'], ['rosters.html', 'row'], ['faction.html', 'beside'], ['killteam.html', 'beside']]) {
    assert.equal(count(read(page), new RegExp(`\\bkt-banner-${name}\\b`, 'g')), 1, `${page}: kt-banner-${name}`);
  }
});
