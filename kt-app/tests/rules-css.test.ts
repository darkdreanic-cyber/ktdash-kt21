// The style sheet of the Rules pages (../css/rules.css): room for a finger, and linked words on paper. What a finger really hits, and
// how paper looks, only a browser and a PDF show.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STYLES } from './fixtures/styles.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const RULES_CSS = read('css/rules.css');

// ---------- room for a finger (css/rules.css, which the app's three Rules pages load) ----------

/** The declarations of the rule with exactly this selector, outside any @media. */
function rule(selector: string): string {
  const plain = RULES_CSS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const found = plain.split('}').map((r) => r.split('{')).filter(([s]) => s.trim() === selector);
  assert.equal(found.length, 1, `${selector} is once in css/rules.css, outside @media`);
  return found[0][1].replace(/\s+/g, ' ').trim();
}

test('rules pages: the check\'s answers, Back, Start Again and the draw buttons are 44 px high on every screen', () => {
  assert.equal(rule('.rflow-answer, .rflow-tools .btn, .rdraw .btn'), 'min-height: 44px;');
  assert.equal(rule('.rflow-answer'), 'min-width: 6em;');
});

test('rules pages: the close cross, "Show in the rules", Expand All, Collapse All and the add-on label take a tap in a larger place, and look as before', () => {
  assert.equal(rule('.rpop-close::after'), 'content: \'\'; position: absolute; top: -10px; right: -12px; width: 44px; height: 44px;');
  assert.equal(rule('.rpop-goto::after'), 'content: \'\'; position: absolute; left: 0; right: 0; top: -2px; bottom: -12px;');
  assert.equal(rule('.rules-buttons .btn::after'), 'content: \'\'; position: absolute; left: 0; right: 0; top: -8px; bottom: -8px;');
  assert.equal(rule('.rpop-goto, .rules-buttons .btn'), 'position: relative;');
  assert.equal(rule('label.rules-itd-toggle, .rules-itd-toggle > label'), 'display: inline-block; padding: 10px 0; margin: -10px 0;');
  // What draws them is as it was
  assert.equal(rule('.rpop-close'), 'position: absolute; top: 0.1em; right: 0.35em; border: 0; background: none; color: var(--white); font-size: 1.3em; line-height: 1;');
  assert.equal(rule('.rpop-goto'), 'color: var(--maintext);');
  assert.equal(rule('.rules-buttons .btn'), 'margin-right: 0.25em;');
  assert.equal(rule('.rules-itd-toggle'), 'white-space: nowrap; cursor: pointer;');
});

// ---------- linked words on paper (css/styles.css, css/rules.css, and the app's own in the app) ----------

interface Tag { tag: string; classes: string[]; href?: boolean }
const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const sheet = (p: string) => bare(read(p));

/** The `color` that wins on the last of these nested elements, by weight and then by place, as in a browser. It knows
    tags, classes, [href] and states, and reads > as a space; a selector with anything else in it (:not, +, #id) is passed over. */
function colourOf(sheets: string[], path: Tag[], medium: 'screen' | 'print', state: string): string {
  const fits = (part: string, el: Tag) => (part.match(/\[href\]|[.:]*[\w-]+/g) ?? []).every((p) => (
    p === '[href]' ? !!el.href : p[0] === ':' ? el.tag === 'a' && ((p === ':link' && state !== ':visited') || p === state)
      : p[0] === '.' ? el.classes.includes(p.slice(1)) : p === el.tag));
  const reaches = (parts: string[], at: number): boolean => fits(parts[parts.length - 1], path[at])
    && (parts.length === 1 || path.slice(0, at).some((_, i) => reaches(parts.slice(0, -1), i)));
  let won = '';
  let most = -1;
  const walk = (css: string) => {
    for (const [, head, body] of css.matchAll(/([^{}]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)) {
      if (head.trim().startsWith('@')) {
        if (medium === 'print' ? /^@media (?!screen[^,]*$)/.test(head.trim()) : head.trim() === '@media screen') walk(body); // paper: every size of window too
        continue;
      }
      const colour = /(?:^|;)\s*color:\s*([^;]+)/.exec(body)?.[1].trim();
      if (!colour) continue;
      for (const selector of head.split(',').map((s) => s.trim().replace(/\s*>\s*/g, ' '))) {
        if (!/^(?:\[href\]|[\w.:\s-])+$/.test(selector) || !reaches(selector.split(/\s+/), path.length - 1)) continue;
        const weight = (colour.includes('!important') ? 10000 : 0) + 100 * (selector.match(/[.[:]/g) ?? []).length + (selector.match(/(?:^|\s)\w/g) ?? []).length;
        if (weight >= most) { most = weight; won = colour; }
      }
    }
  };
  for (const s of sheets) walk(s);
  return won;
}

test('rules pages: on paper a linked word has the colour of its sentence', () => {
  const sentence: Tag[] = [
    { tag: 'body', classes: ['rules-itd'] }, { tag: 'div', classes: ['container', 'rules-page'] }, { tag: 'details', classes: ['rsection'] },
    { tag: 'div', classes: ['rsection-body'] }, { tag: 'ul', classes: ['rtext'] }, { tag: 'li', classes: [] },
  ];
  const sheets = [...['css/styles.css', 'css/offline.css', 'css/rules.css'].map(sheet), bare(STYLES)]; // in the order of vite.config.ts
  for (const classes of [['rterm'], []]) { // a word that opens its rule, and a link to another page
    const word = [...sentence, { tag: 'a', classes, href: true }];
    for (const state of ['', ':visited', ':hover', ':focus']) {
      const what = `a.${classes.join('.')}${state}`;
      assert.equal(colourOf([...sheets], word, 'print', state), 'inherit', `${what} on paper`);
    }
  }
});
