// The painting words: the data holds what the owner's planning file holds, every technique tag is explained or named here as
// not explained, and a recipe draws a tag as something to tap only when the glossary has its meaning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { EVERYDAY, LINKS, pieces, wordsFor, type GlossaryWord } from '../src/core/glossary.ts';
import { TECHNIQUES, type Technique } from '../src/core/paint.ts';
import { GLOSSARY } from '../src/data/glossary.ts';
import { glossaryFile, parseGlossary, sumOf } from '../scripts/import/glossary.ts';

/** What `Meaning` gives: text, and the controls that open another word, each with the box it opens. */
type Said = string | { props: { title: string; children: string; className: string; body: { props: { rows: GlossaryWord[]; box: string; all?: boolean } } } };
interface Words {
  Guide: unknown; Meanings: unknown;
  Meaning(props: { row: GlossaryWord; shown: readonly string[]; all?: boolean }): Said[];
  ZoneName(props: { name: string; words: readonly GlossaryWord[] }): Said[];
  wordsFound(rows: readonly GlossaryWord[], query: string): GlossaryWord[];
}
const { Guide, Meaning, Meanings, ZoneName, wordsFound } = await load<Words>('ui/components/Paint.tsx');
const { PaintingScreen } = await load<{ PaintingScreen: unknown }>('ui/screens/Painting.tsx');

/** What scripts/import/glossary.ts printed when it last wrote the data file. */
const ROWS = 53;
const SUM = '02834cc98995274b6c5836a5c77b44ca375cb1428284e69a8560dcc7e3c4ea6f';
/** Tags the glossary does not explain. A tag is here or has a row, never both. */
const WITHOUT: Technique[] = [];

const HEAD = '| Word | Also called | What it means | Our recipe tag |\n| :-- | :-- | :-- | :-- |\n';

test('painting words: the data file holds the words the script last wrote', () => {
  assert.equal(GLOSSARY.length, ROWS);
  assert.equal(sumOf(GLOSSARY), SUM, 'A word changed: run scripts/import/glossary.ts on the planning file, never edit src/data/glossary.ts');
  const again = `${HEAD}${GLOSSARY.map((r) => `| ${r.word} | ${r.also} | ${r.means} | ${r.tags.join(', ')} |`).join('\n')}\n\n## Next`;
  assert.deepEqual(parseGlossary(again), GLOSSARY);
});

test('painting words: short, plain, no quotation, no word twice', () => {
  const seen = new Set<string>();
  for (const r of GLOSSARY) {
    const n = r.means.trim().split(/\s+/).length;
    assert.ok(n <= 30, `${r.word}: ${n} words, and 30 is the most`);
    // A mark that opens a quotation. An apostrophe inside or behind a word is none
    assert.doesNotMatch([r.word, r.also, r.means].join(' '), /["“”„«»‘]|(^|\s)['’]/, `${r.word}: a quotation mark`);
    assert.ok(!seen.has(r.word.toLowerCase()), `"${r.word}" is there twice`);
    seen.add(r.word.toLowerCase());
    for (const t of r.tags) assert.ok(TECHNIQUES.includes(t), `${r.word}: ${t}`);
  }
});

test('painting words: every technique tag has a row, or is on the list of tags without one', () => {
  for (const t of TECHNIQUES) assert.notEqual(wordsFor(GLOSSARY, t).length > 0, WITHOUT.includes(t), `${t}: explained and on the list, or neither`);
  for (const w of EVERYDAY) assert.ok(GLOSSARY.some((r) => r.word === w), `${w} is open on the page and not in the glossary`);
  assert.deepEqual(WITHOUT.filter((t) => !TECHNIQUES.includes(t)), []);
  assert.deepEqual(wordsFor(GLOSSARY, 'Texture').map((r) => r.word), ['Texture paint']);
  assert.deepEqual(wordsFor(GLOSSARY, 'Effect').map((r) => r.word), ['Effect', 'Technical paint']);
});

test('painting words: the script copies, and stops at what it would have to guess', () => {
  const table = (row: string, after = '') => `${HEAD}| Blob | dab; dot (some makers), speck | A made-up meaning. | Stipple |\n${row}\n${after}`;
  assert.deepEqual(parseGlossary(table('| **Smear** | - | Another one. | `Effect`, Texture |', '\n**Under the table** nothing is read.\n\n- **Stipple** and **Glaze.** Nor here.\n\n## Sources\n\n- **Not a tag** is no note down here.\n\n| Word | What differs |')), [{ word: 'Blob', also: 'dab; dot (some makers), speck', means: 'A made-up meaning.', tags: ['Stipple'] }, { word: 'Smear', also: '', means: 'Another one.', tags: ['Effect', 'Texture'] }]);
  assert.throws(() => parseGlossary(table('| Smear | | Another one. | Smearing |')), /Row 2 \(line 4\): "Smearing" is not a tag/);
  assert.throws(() => parseGlossary(table('| Smear | | Another **one**. | |')), /Row 2 .*marks/);
  assert.throws(() => parseGlossary(table('| blob | | Another one. | |')), /twice/);
  assert.throws(() => parseGlossary(table('| Smear | | | |')), /no word or no meaning/);
  assert.throws(() => parseGlossary(table('| Smear | Another one. | |')), /3 cells/);
  assert.throws(() => parseGlossary('| Word | Meaning |\n|:--|:--|\n| Blob | x |'), /No table/);
  assert.match(glossaryFile(parseGlossary(table(''))), /\n {2}\{"word":"Blob","also":"dab; dot \(some makers\), speck","means":"A made-up meaning\.","tags":\["Stipple"\]\},\n/);
});

const one = (techniques: Technique[], note = '') => ({ paintId: 'citadel:mephiston-red', techniques, note });
const zones = [{ name: 'Armour', notes: '', steps: [...TECHNIQUES.map((t) => one([t])), one([TECHNIQUES[1], TECHNIQUES[2]], 'thin'), one([])] }];

test('painting words: a recipe draws a tag to tap only when the glossary explains it', () => {
  const html = draw(Guide, { zones });
  const taps = all(parse(html), (e) => e.attrs.role === 'button');
  const explained = TECHNIQUES.filter((t) => wordsFor(GLOSSARY, t).length);
  assert.deepEqual(taps.map((e) => words(e)), [...explained, ...[TECHNIQUES[1], TECHNIQUES[2]].filter((t) => explained.includes(t))]);
  for (const e of taps) assert.deepEqual([e.tag, e.attrs.tabindex, e.attrs['aria-haspopup']], ['span', '0', 'dialog']);
  assert.match(html, /Tap an underlined word/);
  // One row of the glossary explains only this tag: with that row alone, the other tags are plain words
  const alone = all(parse(draw(Guide, { zones, words: GLOSSARY.filter((r) => r.word === 'Glaze') })), (e) => e.attrs.role === 'button');
  assert.deepEqual(alone.map((e) => words(e)), ['Glaze']);
});

test('painting words: without the glossary a recipe is drawn exactly as before', () => {
  const html = draw(Guide, { zones, words: [] });
  assert.equal(all(parse(html), (e) => e.attrs.role === 'button').length, 0);
  assert.doesNotMatch(html, /Tap an underlined word/);
  // The tags of each step are words and nothing else: "Basecoat + Wash: "
  const tags = all(parse(html), (e) => has(e, 'orangetext'));
  assert.deepEqual(tags.map((e) => e.kids), zones[0].steps.filter((s) => s.techniques.length).map((s) => [`${s.techniques.join(' + ')}: `]));
});

test('painting words: the box of a tag holds its words, then the way to all', () => {
  for (const t of TECHNIQUES) {
    const rows = wordsFor(GLOSSARY, t);
    const box = parse(draw(Meanings, { rows, box: t, all: true }));
    assert.deepEqual(all(box, (e) => e.tag === 'p').map((e) => words(e)), [], t);
    assert.deepEqual(all(box, (e) => e.tag === 'dd').map((e) => words(e)), rows.map((r) => r.means), t);
    assert.deepEqual(all(box, (e) => e.tag === 'a').map((e) => [words(e), e.attrs.href]), [['All painting words', '#kt24/paint/words']], t);
    // A box whose one word is its title does not say it twice; a screen reader still gets it
    const named = rows.length === 1 && rows[0].word.toLowerCase() === t.toLowerCase();
    assert.deepEqual(all(box, (e) => has(e, 'visually-hidden')).map((e) => words(e)), named ? [rows[0].word] : [], t);
  }
});

test('painting words: the page lists the everyday words, then the rest behind one line, Painting leads to it, and its search finds a word by any of its names', () => {
  const page = parse(draw(PaintingScreen, { edition: 'kt24', id: 'words' }));
  // The everyday words open, the rest behind one line, each part in the glossary's order
  const ordered = [...GLOSSARY.filter((r) => EVERYDAY.includes(r.word)), ...GLOSSARY.filter((r) => !EVERYDAY.includes(r.word))];
  assert.deepEqual(all(page, (e) => e.tag === 'dt').map((e) => words(e)), ordered.map((r) => (r.also ? `${r.word} Also called: ${r.also}` : r.word)));
  assert.deepEqual(all(page, (e) => e.tag === 'dd').map((e) => words(e)), ordered.map((r) => r.means));
  const [more, ...others] = all(page, (e) => e.tag === 'details');
  assert.ok(more && !others.length && !('open' in more.attrs));
  assert.equal(all(more, (e) => e.tag === 'dt').length, GLOSSARY.length - EVERYDAY.length);
  assert.equal(words(all(more, (e) => e.tag === 'summary')[0]), `${GLOSSARY.length - EVERYDAY.length} more painting words`);
  assert.deepEqual(all(page, (e) => e.attrs.role === 'tab').map((e) => e.attrs['aria-selected']), ['false', 'false', 'false', 'false']);
  assert.equal(all(page, (e) => e.tag === 'a' && /paint\/words/.test(e.attrs.href ?? '')).length, 0, 'the page does not link to itself');
  for (const [edition, id] of [['kt24', undefined], ['kt21', 'paints'], ['kt18', 'guides']] as const) {
    const links = all(parse(draw(PaintingScreen, { edition, id })), (e) => e.tag === 'a' && e.attrs.href === `#${edition}/paint/words`);
    assert.equal(links.length, 1, `${edition} ${id}`);
  }
  const rows: GlossaryWord[] = [{ word: 'Blob', also: 'dab; dot', means: 'A made-up meaning.', tags: [] }, { word: 'Smear', also: '', means: 'Another one, with a blob.', tags: [] }];
  assert.deepEqual([wordsFound(rows, ''), wordsFound(rows, '  '), wordsFound(rows, 'DOT'), wordsFound(rows, 'blob'), wordsFound(rows, 'another one'), wordsFound(rows, 'zzz')].map((f) => f.map((r) => r.word)),
    [['Blob', 'Smear'], ['Blob', 'Smear'], ['Blob'], ['Blob', 'Smear'], ['Smear'], []]);
});

test('painting words: a painting word inside a meaning opens its own meaning, and only a word the reader does not see yet', () => {
  const word = (name: string) => { const row = GLOSSARY.find((r) => r.word === name); assert.ok(row, `${name} is not in the glossary`); return row; };
  const opens = (name: string) => pieces(word(name).means, [name]).filter((p) => typeof p !== 'string').map((p) => [p.text, p.word]);
  for (const [form, target] of LINKS) {
    word(target);
    assert.ok(GLOSSARY.some((r) => new RegExp(`\\b${form}\\b`, 'i').test(r.means)), `"${form}" stands in no meaning: take it out of LINKS, or mend it when a sentence changed`);
  }
  for (const r of GLOSSARY) {
    assert.equal(pieces(r.means, [r.word]).map((p) => (typeof p === 'string' ? p : p.text)).join(''), r.means, r.word);
    const to = opens(r.word).map(([, target]) => target);
    assert.ok(!to.includes(r.word) && new Set(to).size === to.length, `${r.word}: ${to}`);
  }
  // Words that look like painting words and are none where they stand
  assert.deepEqual(opens('Layer paint'), [['Base paint', 'Base paint'], ['layers', 'Layer'], ['highlights', 'Highlight']], '"Base colours" are not the stand');
  assert.deepEqual(opens('Contrast paint'), [['undercoat', 'Undercoat'], ['recesses', 'Recess']], '"to tint or shade" is no Shade');
  assert.deepEqual(opens('Medium'), [['glazes', 'Glaze'], ['washes', 'Wash']], '"paint thinner" is no Thinner');
  assert.deepEqual(opens('Technical paint'), [['mediums', 'Medium'], ['varnishes', 'Varnish']], '"one effect" is no Effect');
  assert.deepEqual(opens('Enamel and oil paints'), [["maker's own thinner", 'Thinner']]);
  // In the box of a tag: no word that already stands there, and each box it opens keeps the way to the page
  const controls = (row: GlossaryWord, shown: string[], every?: boolean) => Meaning({ row, shown, all: every }).filter((p) => typeof p !== 'string').map((p) => p.props);
  for (const t of TECHNIQUES) {
    const rows = wordsFor(GLOSSARY, t);
    const drawn = all(parse(draw(Meanings, { rows, box: t, all: true })), (e) => e.attrs.role === 'button').map((e) => words(e));
    const expected = rows.flatMap((r) => controls(r, rows.map((x) => x.word), true));
    assert.deepEqual(drawn, expected.map((c) => c.children), t);
    for (const c of expected) {
      assert.ok(!rows.some((r) => r.word === c.title), `${t}: ${c.title} is in the box already`);
      assert.deepEqual([c.body.props.rows, c.body.props.box, c.body.props.all, c.className], [[word(c.title)], c.title, true, 'kt-wordin dottedline'], t);
    }
  }
  // On the page: every word but the row's own, and the box it opens does not lead to the page the reader is on
  const drawn = all(parse(draw(Meanings, { rows: GLOSSARY })), (e) => e.attrs.role === 'button').map((e) => words(e));
  assert.deepEqual(drawn, GLOSSARY.flatMap((r) => opens(r.word).map(([form]) => form)));
  const [first] = controls(word('Primer'), ['Primer']);
  assert.equal(all(parse(draw(Meanings, first.body.props)), (e) => e.tag === 'a').length, 0);
});

test('painting words: a part of a recipe called by a painting word opens its meaning', () => {
  const step = one([]);
  const part = (name: string, more = {}) => ({ name, notes: '', steps: [step], ...more });
  /** The controls in the headings of a guide, the headings as a reader sees them, and whether the grey line is there. */
  const drawn = (parts: ReturnType<typeof part>[], more = {}) => {
    const html = draw(Guide, { zones: parts, ...more });
    const heads = all(parse(html), (e) => e.tag === 'h5');
    return [heads.flatMap((h) => all(h, (e) => e.attrs.role === 'button')).map((e) => words(e)), heads.map((h) => words(h)), /Tap an underlined word/.test(html)];
  };
  // The word alone, or with a remark in brackets behind it, which is no part of the link (decision M76)
  for (const [name, word] of [['Basing', 'Basing'], ['basing', 'basing'], [' Basing ', 'Basing'], ['Basing (rocks)', 'Basing'], ['basing (snow)', 'basing']]) {
    assert.deepEqual(drawn([part(name)]), [[word], [name.trim()], true], name);
  }
  // Any other heading is plain, and so is Mask: there it is the mask a model wears
  for (const name of ['Basing and details', 'Basing(rocks)', 'Basing (rocks) and mud (wet)', 'Basing (rocks (grey))', 'Skull (Basing)', 'Mask', 'Mask (red)', 'Armour']) {
    assert.deepEqual(drawn([part(name)]), [[], [name], false], name);
  }
  assert.deepEqual(drawn([part('Basing')], { words: [] }), [[], ['Basing'], false]);
  // A part without steps and notes is not drawn, so it does not bring the grey line; every new scheme has an empty "Basing"
  assert.deepEqual(drawn([part('Armour'), part('Basing', { steps: [] })]), [[], ['Armour'], false]);
  // The box
  const row = GLOSSARY.find((r) => r.word === 'Basing')!;
  const [control, remark] = ZoneName({ name: 'basing (rocks)', words: GLOSSARY });
  assert.ok(typeof control !== 'string');
  assert.equal(remark, ' (rocks)');
  assert.equal(control.props.title, 'Basing');
  assert.deepEqual(control.props.body.props, { rows: [row], box: 'Basing', all: true });
  const box = parse(draw(Meanings, control.props.body.props));
  assert.deepEqual(all(box, (e) => e.tag === 'dd').map((e) => words(e)), [row.means]);
});
