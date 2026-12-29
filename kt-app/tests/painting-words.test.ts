// The words of Painting that Lawrence agreed (M135, M238, WP-116), and that no recipe or stored text was changed for them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { all, draw, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { ZONES, newScheme } from '../src/core/paint.ts';
import { PAINTS, RANGES, RANGE_NAMES, paintNamed } from '../src/data/paints/index.ts';
import { PRESETS } from '../src/data/presets/index.ts';

const { PaintingScreen, Source } = await load<{ PaintingScreen: unknown; Source: unknown }>('ui/screens/Painting.tsx');
const { SchemeView } = await load<{ SchemeView: unknown }>('ui/screens/Scheme.tsx');
const { RangePills, rangesChosen } = await load<{ RangePills: unknown; rangesChosen: (choice: string) => readonly { id: string }[] }>('ui/components/Paint.tsx');
const page = (id?: string, edition = 'kt24') => parse(draw(PaintingScreen, { edition, id }));
const buttons = (el: El) => all(el, (e) => e.tag === 'button');
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('painting words: the three buttons of a scheme and of a guide, and what a screen reader adds to them', () => {
  for (const [id, name] of [['orks.goffs', 'Goffs'], ['guides.orks', undefined]] as const) {
    const three = buttons(page(id)).filter((b) => /My Schemes|Read the painting guide/.test(b.attrs.title ?? '')).slice(0, 3);
    assert.deepEqual(three.map(words), ['Save', 'Save and change', 'Read']);
    if (name) assert.deepEqual(three.map((b) => b.attrs.title), [`Save ${name} to My Schemes and open its painting guide`, `Save ${name} to My Schemes and change it`, `Read the painting guide of ${name}`]);
    assert.ok(three.every((b) => b.attrs['aria-label'] === undefined), 'the name a screen reader says is the word on the button');
  }
});

test('painting words: one line tells scheme, guide and recipe apart, on the first page of Painting only', () => {
  const line = 'A colour scheme is the paints for a whole force. A painting guide is how one model was painted, step by step. A recipe is the steps for one part of a model.';
  for (const edition of ['kt18', 'kt21', 'kt24']) assert.ok(words(page(undefined, edition)).includes(line), edition);
  for (const id of ['orks', 'orks.goffs', 'guides', 'paints']) assert.ok(!words(page(id)).includes(line), id);
});

test('painting words: the scheme editor opens with a sentence, adds a part, and keeps its eight boxes', () => {
  const scheme = newScheme({}, 'Mine');
  const editor = parse(draw(SchemeView, { scheme, edition: 'kt24', guide: false }));
  assert.ok(words(editor).includes('One box for each part of the model. Add the paints for that part in the order you use them.'));
  assert.equal(buttons(editor).filter((b) => words(b) === 'Add a part').length, 1);
  assert.deepEqual(scheme.zones.map((z) => z.name), ['Primary Armour', 'Secondary / Trim', 'Accent / Details', 'Cloth / Undersuit', 'Weapon / Metallics', 'Shade / Wash', 'Highlight', 'Basing']);
  assert.equal(Object.keys(ZONES).length, 8);
});

test('painting words: a part of a scheme is called a part, in its menu and in its box, and never a zone', () => {
  // A menu and a box open only on a tap, so their words are read in the source
  const text = source('ui/screens/Scheme.tsx');
  assert.match(text, /title=\{zone \? 'Rename part' : 'Add a part'\}/);
  assert.match(text, /label: 'Rename part', onClick: props\.onRename \}/);
  assert.match(text, /label: 'Remove part', onClick: props\.onRemove \}/);
  assert.match(text, /<TextInput [^>]*label="Name of the part" /); // the label is also the field's name for a screen reader
  assert.doesNotMatch(text, /(Add|Rename|Remove) Zone|Zone Name/);
});

test('painting words: an empty My Schemes says "Save one from your faction", as the button does', () => {
  assert.match(source('ui/screens/Painting.tsx'), /You don't have any colour schemes yet\. Save one from <a [^>]+>your faction<\/a>, build a new scheme or import a scheme file\.<\/p>/);
});

test('painting words: the box for a new scheme says that the faction is picked from the list', () => {
  assert.match(source('ui/screens/Painting.tsx'), />Pick the faction from the list, or it won't be saved\.<\/p>\s*<PlacePicker stacked /);
});

/** The row of ranges as it is drawn with `value` chosen: each row of buttons in it. */
function rows(value: string) {
  const drawn = parse(draw(RangePills, { value, onChange: () => {}, all: 'All' }));
  return all(drawn, (e) => e.attrs.class?.split(' ').includes('kt-chips') === true).map((row) => ({
    words: buttons(row).map(words),
    titles: buttons(row).map((b) => b.attrs.title),
    pressed: buttons(row).filter((b) => b.attrs['aria-pressed'] === 'true').map(words),
    names: buttons(row).map((b) => b.attrs['aria-label']),
  }));
}
const MAKER_WORDS = ['All', 'Games Workshop 2', 'AK', 'Vallejo 3', 'Army Painter', 'Pro Acryl', 'Scale75 4', 'Green Stuff World', 'Two Thin Coats', 'P3', 'Ionic', 'TTCombat', 'Inks & Oils'];
const SECOND = {
  'Games Workshop': ['Citadel', 'Tone Pro'],
  Vallejo: ['Model Color', 'Game Color', 'Air'],
  Scale75: ['Scalecolor', 'Metal & Alchemy', 'Instant', 'Fantasy & Games'],
};

test('painting words: the row has one button for each maker, in the order of the ranges, with a number where a maker has several', () => {
  const [row, ...more] = rows('');
  assert.equal(more.length, 0, 'no second row before a maker is chosen');
  assert.deepEqual(row.words, MAKER_WORDS);
  assert.deepEqual(row.titles, ['All', 'Games Workshop: Citadel, Tone Pro', 'AK Interactive 3rd Gen', 'Vallejo: Model Color, Game Color, Air', 'The Army Painter', 'Monument Hobbies Pro Acryl',
    'Scale75: Scalecolor, Metal & Alchemy, Instant, Fantasy & Games', 'Green Stuff World', 'Trans Atlantis Games Two Thin Coats', 'Steamforged Games P3', 'AMMO by Mig and Big Child Creatives Ionic',
    'TTCombat Washes', 'Several makers: Inks, Oils & Pigments']);
  assert.deepEqual(row.pressed, ['All']);
  // The Paint Library uses this row
  assert.deepEqual(buttons(all(page('paints'), (e) => e.attrs['aria-label'] === 'Paint range')[0]).map(words), MAKER_WORDS);
  for (const text of ['AK: White', 'Vallejo MC: Ice Yellow', 'Vallejo GC: Velvet Red (Xpress)']) assert.ok(paintNamed(text), `recipes still find their paints by the short name: ${text}`);
});

test('painting words: a maker with several ranges opens them in a second row, "All" first; any other button closes it', () => {
  for (const [maker, names] of Object.entries(SECOND)) {
    const [row, second] = rows(`maker:${maker}`);
    assert.deepEqual(second.words, [`All ${maker}`, ...names], maker);
    assert.deepEqual(second.titles.slice(1), RANGES.filter((r) => r.brand === maker).map((r) => RANGE_NAMES[r.id]), maker);
    assert.equal(second.titles[0], `${maker}: ${names.join(', ')}`);
    assert.deepEqual(second.pressed, [`All ${maker}`], maker);
    assert.deepEqual(row.pressed, [`${maker} ${names.length}`], maker);
  }
  const [row, second] = rows('vallejo-game');
  assert.deepEqual([row.pressed, second.pressed], [['Vallejo 3'], ['Game Color']], 'the maker stays chosen while one of its ranges is');
  for (const [value, pressed] of [['', 'All'], ['ak', 'AK'], ['green-stuff-world', 'Green Stuff World']]) {
    const drawn = rows(value);
    assert.equal(drawn.length, 1, `no second row for "${value}"`);
    assert.deepEqual(drawn[0].pressed, [pressed]);
  }
});

test('painting words: a screen reader hears the fuller name of a maker or range, and it holds the words on the button (M292)', () => {
  const full = (maker: string) => RANGES.filter((r) => r.brand === maker).map((r) => RANGE_NAMES[r.id]);
  assert.deepEqual(rows('')[0].names, [undefined, 'Games Workshop, 2 ranges', 'AK Interactive 3rd Gen', 'Vallejo, 3 ranges', 'The Army Painter', 'Monument Hobbies Pro Acryl', 'Scale75, 4 ranges',
    'Green Stuff World', 'Trans Atlantis Games Two Thin Coats', 'Steamforged Games P3', 'AMMO by Mig and Big Child Creatives Ionic', 'TTCombat Washes',
    undefined], '"Inks & Oils" is not part of "Several makers: Inks, Oils & Pigments", so that button has none');
  for (const maker of Object.keys(SECOND)) assert.deepEqual(rows(`maker:${maker}`)[1].names, [undefined, ...full(maker)], maker);
  for (const value of ['', ...Object.keys(SECOND).map((maker) => `maker:${maker}`)]) {
    for (const row of rows(value)) {
      for (const [i, name] of row.names.entries()) if (name !== undefined) assert.ok(name.includes(row.words[i].replace(/ \d+$/, '')), `"${name}" does not hold the words "${row.words[i]}"`);
    }
  }
});

test('painting words: a chosen maker shows the paints of all its ranges, in the Paint Library and in Similar Paints', () => {
  const ids = (choice: string) => rangesChosen(choice).map((r) => r.id);
  assert.deepEqual(ids('maker:Games Workshop'), ['citadel', 'tone-pro']);
  assert.deepEqual(ids('maker:Vallejo'), ['vallejo-model', 'vallejo-game', 'vallejo-air']);
  assert.deepEqual(ids('maker:Scale75'), ['scalecolor', 'metal-alchemy', 'instant-colours', 'fantasy-games']);
  assert.deepEqual(ids('vallejo-air'), ['vallejo-air']);
  assert.deepEqual(ids(''), RANGES.map((r) => r.id));
  // What is chosen is kept in the two lists' own state, which a drawing cannot set: that both read it through rangesChosen is read in the source
  const text = source('ui/components/Paint.tsx');
  assert.match(text, /const ids = new Set\(rangesChosen\(range\)\.map\(/);
  assert.match(text, /similarPaints\(paint, rangesChosen\(range\)\.flatMap\(/);
});

test('painting words: "(digital edition)" stands beside the pages of three guides, and in no stored title', () => {
  const shown = PRESETS.filter((p) => words(parse(draw(Source, { source: p.source }))).endsWith(' (digital edition)'));
  const books = new Map<string, number>();
  for (const p of shown) { const book = p.source.title.replace(/, pp?\. .*/, ''); books.set(book, (books.get(book) ?? 0) + 1); }
  assert.deepEqual([...books].sort(), [['How to Paint Citadel Miniatures: Astra Militarum', 6], ['How to Paint Citadel Miniatures: Orks (2014)', 5], ['How to Paint Citadel Miniatures: Space Marines', 31]]);
  assert.ok(!PRESETS.some((p) => p.source.title.includes('digital')));
});

test('painting words: no recipe, paint or range changed for these words', () => {
  const mark = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
  assert.deepEqual([mark(PRESETS), mark(PAINTS), mark(RANGES.map(({ paints: _, ...r }) => r))], ['8dfea39246068d26', '241cb9ead314ddbf', '6e251356e7b62597'], 'a later package that corrects a recipe or a paint takes these marks again');
});
