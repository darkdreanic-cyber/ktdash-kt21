// Bold marks in rules texts: how a text is cut at them, that KT18 and KT24 hold none, and that the two places that draw a rules text use them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boldParts } from '../src/core/text.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const bold = (text: string) => ({ text, bold: true as const });

test('bold marks: a pair on one line is bold, and anything else stays as it is written', () => {
  assert.deepEqual(boldParts('a **b** c'), [{ text: 'a ' }, bold('b'), { text: ' c' }]);
  assert.deepEqual(boldParts('**Gather Evidence (1 AP)**\nSelect one'), [bold('Gather Evidence (1 AP)'), { text: '\nSelect one' }]);
  assert.deepEqual(boldParts('**a** and **b c**'), [bold('a'), { text: ' and ' }, bold('b c')]);
  assert.deepEqual(boldParts('**Refractor Field:**This'), [bold('Refractor Field:'), { text: 'This' }]);
  // A star of the words' own: "*EMP" is the name of a rule
  assert.deepEqual(boldParts('***EMP:** Each time'), [bold('*EMP:'), { text: ' Each time' }]);
  // No pair: one piece, the text itself
  for (const plain of ['', 'Frag Grenade*', 'no marks', '**a\n**', '**a\nb**', '** a**', '**a **', 'a ** b', '****', '**', 'a\n**\nb', 'EMP*, Lim*']) {
    assert.deepEqual(boldParts(plain), [{ text: plain }], JSON.stringify(plain));
  }
  // A pair per line
  assert.deepEqual(boldParts('**a**\n**b**'), [bold('a'), { text: '\n' }, bold('b')]);
  assert.deepEqual(boldParts('**a**\n**b'), [bold('a'), { text: '\n**b' }]);
  // Put together again, the pieces are the text
  for (const text of ['a **b** c', '***EMP:** x', '**a**\n**b', '**a** **b**']) {
    assert.equal(boldParts(text).map((p) => (p.bold ? `**${p.text}**` : p.text)).join(''), text);
  }
});

test('bold marks: no text of the published KT18 and KT24 packs holds one, so they are drawn as before', () => {
  for (const [file, atLeast] of [['kt18-battlescribe.json', 30000], ['kt24-ktdash.json', 20000]] as const) {
    let strings = 0;
    JSON.parse(read(`../../data/${file}`), (_key, value: unknown) => {
      if (typeof value === 'string') {
        strings++;
        assert.ok(!value.includes('**'), `${file}: ${value.slice(0, 80)}`);
        assert.deepEqual(boldParts(value), [{ text: value }]);
      }
      return value;
    });
    assert.ok(strings > atLeast, `${file}: ${strings} strings`);
  }
});

test('bold marks: a rules text is drawn through richText in two places, and nowhere by itself', () => {
  const lines = (file: string, what: string) => read(`../src/${file}`).split('\n').map((l) => l.trim()).filter((l) => l.includes(what));
  assert.deepEqual(lines('ui/components/ui.tsx', 'richText('), [
    'export function richText(text: string): ReactNode {',
    'return <p className="kt-rules p-1 m-0">{richText(text)}</p>;',
  ]);
  assert.deepEqual(lines('ui/components/Datacard.tsx', 'richText('), [
    '<div className="kt-rules">{text ? richText(text) : <span className="small greytext">See your rulebook.</span>}</div>',
  ]);
  // The one place that cuts a text at its marks and draws the pieces
  assert.deepEqual(lines('ui/components/ui.tsx', 'boldParts(').length, 1);
  assert.deepEqual(lines('ui/components/ui.tsx', '<strong'), ['return parts.map((p, i) => (p.bold ? <strong key={i}>{drawn(p.text)}</strong> : <Fragment key={i}>{drawn(p.text)}</Fragment>));']);
  // A text without a pair goes to drawn(), which gives back a text without a range shape as the string it was: KT18 and KT24 get the node they got before
  assert.deepEqual(lines('ui/components/ui.tsx', 'parts[0].text'), ['if (!parts.some((p) => p.bold)) return drawn(parts[0].text);']);
  assert.deepEqual(lines('ui/components/ui.tsx', 'parts[0]'), [
    "if (parts.length === 1 && typeof parts[0] === 'string') return parts[0];",
    'if (!parts.some((p) => p.bold)) return drawn(parts[0].text);',
  ]);
});
