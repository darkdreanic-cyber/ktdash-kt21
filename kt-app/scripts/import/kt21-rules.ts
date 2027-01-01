// Copies the rules of KTDash's Kill Team 2021 Rules page (../js/rules.js) into the app: node scripts/import/kt21-rules.ts
// It writes src/rulesets/kt21/rules/*.ts, except line-of-sight-check.ts, which is written by hand. Correct a rule in js/rules.js and run
// this again; tests/kt21-rules.test.ts compares the two. The old page itself is gone; js/rules.js stays as the source until the rules are kept here.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { plainText } from '../../src/core/markup.ts';
import type { RuleItem, RuleKind, RuleSection } from '../../src/rulesets/types.ts';

const ROOT = resolve(import.meta.dirname, '../../..');

/** An entry as js/rules.js has it. */
export interface OldItem {
  key: string;
  name: string;
  text?: string[];
  ap?: string;
  img?: string[];
  icon?: string;
  itdOnly?: boolean;
  itd?: string[];
  nodraw?: boolean;
}

export interface OldSection {
  id: string;
  title: string;
  icon: string;
  kind: string;
  intro?: string;
  note?: string;
  itdOnly?: boolean;
  draw?: string;
  flow?: string;
  items: OldItem[];
}

export type OldNode =
  /** An answer is its label, the next node and, for the question about the order, the order it sets. */
  | { short: string; q: string; help?: string; answers: [string, string, string?][] }
  | { auto: (order: string) => string }
  | { result: 'yes' | 'no'; title: string; text: string | ((order: string) => string) };

export interface OldFlow {
  start: string;
  nodes: Record<string, OldNode>;
}

export const oldRulesJs = () => readFileSync(resolve(ROOT, 'js/rules.js'), 'utf8');

/** Where a marker is, which must be there exactly once: js/rules.js needs a page to run, so only pieces of it are run. */
function at(js: string, marker: string): number {
  const i = js.indexOf(marker);
  if (i < 0 || js.indexOf(marker, i + 1) >= 0) throw new Error(`js/rules.js: "${marker}" should be there exactly once`);
  return i;
}

export function readSections(js: string): OldSection[] {
  // The piece starts with the opening of the function the whole file is in
  const sections: unknown = vm.runInNewContext(`${js.slice(0, at(js, 'var ITD_KEY'))}\nreturn SECTIONS; })()`);
  return JSON.parse(JSON.stringify(sections)) as OldSection[]; // plain objects of this side, which can be compared
}

/** The question flows. They hold functions, so they stay objects of the other side: compare their words only. */
export function readFlows(js: string): Record<string, OldFlow> {
  const piece = js.slice(at(js, 'var FLOWS'), at(js, 'function flowState'));
  return vm.runInNewContext(`(function () { ${piece}\nreturn FLOWS; })()`) as Record<string, OldFlow>;
}

/** The files, each with a run of sections in the old page's order. */
const GROUPS: { file: string; name: string; ids: string[] }[] = [
  { file: 'first-game', name: 'FIRST_GAME', ids: ['first-game'] },
  { file: 'core', name: 'CORE', ids: ['sequence', 'turning-points', 'distances', 'orders', 'line-of-sight', 'wounds', 'tokens'] },
  { file: 'actions', name: 'ACTIONS', ids: ['actions', 'special-rules'] },
  { file: 'terrain', name: 'TERRAIN', ids: ['terrain', 'into-the-dark'] },
  { file: 'missions', name: 'MISSIONS', ids: ['critical-ops', 'sentries'] },
  { file: 'killzones', name: 'KILLZONES', ids: ['killzone-terrain', 'killzone-register'] },
  { file: 'extras', name: 'EXTRAS', ids: ['jungle', 'spec-ops', 'allied-games', 'house-rules'] },
];

/** The old page has no hints: these are the only words that are not its own. */
const HINTS: Record<string, string> = {
  'first-game': 'The short version: goal, turns, shooting and fighting',
  sequence: 'A matched play game, step by step',
  'turning-points': 'What happens in the Initiative, Strategy and Firefight phases',
  distances: 'The four range symbols and engagement range',
  orders: 'What Conceal and Engage allow',
  'line-of-sight': 'Who can be shot, with a step-by-step check',
  wounds: 'Injured operatives, Command Re-roll and objective control',
  tokens: 'What each token is for',
  actions: 'What each action costs and does',
  'special-rules': 'What the special rules of weapons do',
  terrain: 'Types of terrain, and climbing, dropping and jumping',
  'into-the-dark': 'What changes in the Gallowdark killzone',
  'critical-ops': 'Matched play with the Critical Ops card pack',
  sentries: 'A lone intruder sneaks past two sentries: six missions',
  'killzone-terrain': 'The terrain of Octarius, Chalnath, Nachmund and other killzones',
  'killzone-register': 'Traits for the terrain of your own killzones',
  jungle: 'Six jungle dangers to draw from before the game',
  'spec-ops': 'What to do before, during and after a campaign match',
  'allied-games': 'Set-up and play for two teams of two',
  'house-rules': 'Optional changes to agree on before the game',
};

const SYMBOLS: Record<string, string> = { tri: '{triangle|1"}', circle: '{circle|2"}', square: '{square|3"}', pent: '{pentagon|6"}' };
const PAGES: Record<string, string> = {
  'maps.html': 'page:maps',
  'maps.html#random': 'page:maps/random',
  'maps.html#search=Sentries': 'page:maps/search=Sentries',
  'dashboard.html': 'page:dashboard',
};
const KINDS: Record<string, RuleKind> = {
  defs: 'defs', steps: 'steps', phases: 'phases', actions: 'actions', table: 'table', tokens: 'tokens', distances: 'distances', orders: 'tokens',
};
/** Pictures in place of the icons the old page draws for the two orders. */
const ICON_PICTURES: Record<string, string> = { conceal: 'conceal-ready', engage: 'engage-ready' };
/** The checks written by hand, by the name of their old flow. */
const CHECKS: Record<string, { name: string; file: string }> = { los: { name: 'LINE_OF_SIGHT_CHECK', file: './line-of-sight-check.ts' } };

/** Looks a word up in one of the tables above; an unknown one stops the script. */
function known<T>(table: Record<string, T>, word: string, what: string, where: string): T {
  if (!Object.hasOwn(table, word)) throw new Error(`${where}: unknown ${what} "${word}"`);
  return table[word];
}

function nothingElse(rest: object, where: string): void {
  if (Object.keys(rest).length) throw new Error(`${where}: unknown field ${Object.keys(rest).join(', ')}`);
}

/** A line in the app's markup. `where` is the entry or section it is in, for the errors. */
export function mapLine(line: string, where: string): string {
  const out = line
    .replace(/\{([^{}]*)\}/g, (_, name: string) => known(SYMBOLS, name, 'symbol', where))
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, (link, words: string, target: string) => (
      /^[a-z0-9-]+$/.test(target) ? link : `[${words}|${known(PAGES, target, 'link', where)}]`
    ));
  if (/[[\]{}|]|\*\*/.test(plainText(out))) throw new Error(`${where}: markup the app can't read in: ${line}`);
  return out;
}

export function mapItem({ key, name, text, ap, img, icon, itdOnly, itd, nodraw, ...rest }: OldItem): RuleItem {
  nothingElse(rest, key);
  const lines = (all: string[]) => all.map((l) => mapLine(l, key));
  const pictures = icon === undefined ? img : [known(ICON_PICTURES, icon, 'icon', key)];
  return {
    key,
    name: mapLine(name, key),
    ...(ap !== undefined && { cost: ap }),
    ...(itdOnly && { addOn: 'itd' }),
    ...(pictures && { img: pictures }),
    ...(text && { text: lines(text) }),
    ...(itd && { extra: { addOn: 'itd', text: lines(itd) } }),
    ...(nodraw && { noDraw: true }),
  };
}

/** A section with the name of its check in place of the check itself. */
export type MappedSection = Omit<RuleSection, 'check'> & { check?: string };

export function mapSection({ id, title, icon, kind, intro, note, itdOnly, draw, flow, items, ...rest }: OldSection): MappedSection {
  nothingElse(rest, id);
  if (!icon.startsWith('fa-')) throw new Error(`${id}: unknown icon "${icon}"`);
  return {
    id,
    title,
    icon: icon.slice(3),
    hint: known(HINTS, id, 'section', 'HINTS'),
    kind: known(KINDS, kind, 'kind', id),
    ...(itdOnly && { addOn: 'itd' }),
    ...(draw !== undefined && { draw }),
    ...(intro !== undefined && { intro: mapLine(intro, id) }),
    ...(note !== undefined && { note: mapLine(note, id) }),
    ...(flow !== undefined && { check: known(CHECKS, flow, 'flow', id).name }),
    items: items.map(mapItem),
  };
}

const WIDTH = 170;

/** A value as TypeScript: on one line if it fits, else one property or element per line. */
function code(value: unknown, indent: string): string {
  if (typeof value === 'string') return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n')}'`;
  if (typeof value !== 'object' || value === null) return String(value);
  const list = Array.isArray(value);
  const [open, close] = list ? ['[', ']'] : ['{', '}'];
  const parts = (inner: string) => (list ? value.map((v) => code(v, inner)) : Object.entries(value).map(([k, v]) => `${k}: ${code(v, inner)}`));
  const flat = parts('').join(', ');
  const line = list ? `[${flat}]` : `{ ${flat} }`;
  if (!line.includes('\n') && indent.length + line.length <= WIDTH) return line;
  const inner = `${indent}  `;
  return `${open}\n${parts(inner).map((p) => `${inner}${p},\n`).join('')}${indent}${close}`;
}

/** A section always has a line per property and per entry. */
function sectionCode({ check, items, ...head }: MappedSection): string {
  const lines = [
    ...Object.entries(head).map(([k, v]) => `    ${k}: ${code(v, '    ')},`),
    ...(check ? [`    check: ${check},`] : []),
    '    items: [',
    ...items.map((i) => `      ${code(i, '      ')},`),
    '    ],',
  ];
  return `  {\n${lines.join('\n')}\n  },\n`;
}

/** The text of every file, by its name. */
export function rulesFiles(sections: OldSection[]): Record<string, string> {
  const ids = GROUPS.flatMap((g) => g.ids).join(' ');
  if (sections.map((s) => s.id).join(' ') !== ids) throw new Error(`js/rules.js has other sections, or in another order, than GROUPS: ${ids}`);
  return Object.fromEntries(GROUPS.map((g) => {
    const mapped = sections.filter((s) => g.ids.includes(s.id)).map(mapSection);
    const checks = Object.values(CHECKS).filter((c) => mapped.some((s) => s.check === c.name));
    return [`${g.file}.ts`, [
      "// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.",
      "import type { RuleSection } from '../../types.ts';",
      ...checks.map((c) => `import { ${c.name} } from '${c.file}';`),
      '',
      `export const ${g.name}: RuleSection[] = [\n${mapped.map(sectionCode).join('')}];\n`,
    ].join('\n')];
  }));
}

// Only when run as a script, not when a test imports the readers
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const sections = readSections(oldRulesJs());
  const files = rulesFiles(sections); // all of them first: an error leaves every file as it was
  for (const [name, text] of Object.entries(files)) writeFileSync(resolve(ROOT, 'kt-app/src/rulesets/kt21/rules', name), text);
  console.log(`✔ ${Object.keys(files).length} files: ${sections.length} sections, ${sections.flatMap((s) => s.items).length} entries`);
}
