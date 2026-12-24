// Writes src/data/glossary.ts from the owner's planning file, word for word, and says how many rows and which checksum
// tests/glossary.test.ts must pin. With --check it writes nothing and says whether the data file still holds the same words.
//   node scripts/import/glossary.ts "<path to Planning/painting-glossary.md>" [--check]
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { GlossaryWord } from '../../src/core/glossary.ts';
import { TECHNIQUES, type Technique } from '../../src/core/paint.ts';

const HEAD = ['word', 'also called', 'what it means', 'our recipe tag'];
const NONE = new Set(['', '-', '\u2013', '\u2014', 'none']);
const MARKS = /[*`_[\]<>\\]/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const isTag = (t: string): t is Technique => (TECHNIQUES as readonly string[]).includes(t);

/** The first table of the planning file with the four columns. Nothing after the table is read. It stops at anything it would have to guess. */
export function parseGlossary(markdown: string): GlossaryWord[] {
  const lines = markdown.split(/\r?\n/);
  const at = lines.findIndex((l) => l.trim().startsWith('|') && cells(l).map((c) => c.toLowerCase()).join('|') === HEAD.join('|'));
  if (at < 0) throw new Error(`No table with the columns ${HEAD.join(', ')}`);
  const rows: GlossaryWord[] = [];
  let i = at + 2;
  for (; i < lines.length && lines[i].trim().startsWith('|'); i++) {
    const where = `Row ${rows.length + 1} (line ${i + 1})`;
    const c = cells(lines[i]);
    if (c.length !== 4) throw new Error(`${where}: ${c.length} cells, not 4`);
    const [word, also, means, tag] = [c[0].replace(/\*\*/g, ''), NONE.has(c[1].toLowerCase()) ? '' : c[1], c[2], c[3].replace(/`/g, '')];
    if (!word || !means) throw new Error(`${where}: no word or no meaning`);
    if (MARKS.test(word + also + means)) throw new Error(`${where}: marks in the text. The words are copied as they stand: take the marks out of the planning file`);
    const tags = NONE.has(tag.toLowerCase()) ? [] : tag.split(/[;,]/).map((t) => t.trim());
    const unknown = tags.find((t) => !isTag(t));
    if (unknown !== undefined) throw new Error(`${where}: "${unknown}" is not a tag of TECHNIQUES`);
    if (rows.some((r) => r.word.toLowerCase() === word.toLowerCase())) throw new Error(`${where}: "${word}" is there twice`);
    rows.push({ word, also, means, tags: tags.filter(isTag) });
  }
  if (!rows.length) throw new Error('The table has no rows');
  return rows;
}

/** The wording as one text, and its sha256: a row a line, its four cells with a tab between them. */
export const wording = (rows: readonly GlossaryWord[]) => rows.map((r) => [r.word, r.also, r.means, r.tags.join('; ')].join('\t')).join('\n');
export const sumOf = (g: readonly GlossaryWord[]) => createHash('sha256').update(wording(g)).digest('hex');

/** The data file, as text. */
export function glossaryFile(rows: readonly GlossaryWord[]): string {
  const list = (all: readonly object[]) => all.map((x) => `  ${JSON.stringify(x)},\n`).join('');
  return `// Written by scripts/import/glossary.ts from the owner's planning file (painting-glossary.md). Do not edit: change the words
// there, run the script again and put the numbers it prints into tests/glossary.test.ts.
import type { GlossaryWord } from '../core/glossary.ts';

export const GLOSSARY: readonly GlossaryWord[] = [
${list(rows)}];
`;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [file, flag] = process.argv.slice(2);
  if (!file) throw new Error('Give the path of painting-glossary.md');
  const glossary = parseGlossary(readFileSync(file, 'utf8'));
  const out = new URL('../../src/data/glossary.ts', import.meta.url);
  if (flag !== '--check') writeFileSync(out, glossaryFile(glossary));
  else if (readFileSync(out, 'utf8') !== glossaryFile(glossary)) { console.error('✘ src/data/glossary.ts does not hold the words of the planning file'); process.exit(1); }
  console.log(`✔ ${glossary.length} rows, sha256 ${sumOf(glossary)}`);
}
