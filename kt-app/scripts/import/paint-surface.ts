// Writes how each paint lies on Stahly's plates of raised tiles: src/data/paints/surface-numbers.ts, a line for each paint on his charts.
//   node scripts/import/paint-surface.ts --stahly <dir>
// <dir> holds the measurements (numbers only, none of his pictures; they are not in this repository): stahly-surfaces-all.tsv,
// stahly-shine.tsv, matched.json, charts.json and a <chart>.json for each of the 13 charts. Run it again after a colour, a tone or the
// metallic mark of a measured paint was corrected, and never edit the file it writes. Read what it prints: a paint whose colour no
// longer comes from its swatch is not joined by name any more, and then tests/paint-surface.test.ts fails on the count.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { difference, lab, type Lab } from '../../src/core/colour.ts';
import { slug } from '../../src/core/ids.ts';
import type { Paint } from '../../src/core/paint.ts';
import { PAINTS, RANGES, paintById } from '../../src/data/paints/index.ts';

const at = process.argv.indexOf('--stahly');
const DIR = at < 0 ? undefined : process.argv[at + 1];
if (!DIR) throw new Error('Say where the measurements are: --stahly <dir>');
const text = (name: string) => readFileSync(join(DIR, name), 'utf8');
const json = <T>(name: string) => JSON.parse(text(name)) as T;
type Row = Record<string, string>;
const table = (name: string): Row[] => {
  const [head, ...rows] = text(name).trim().split(/\r?\n/).map((l) => l.split('\t'));
  return rows.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
};
/** A swatch goes by its chart and its place on it. */
const key = (r: Row | { chart: string; x: number; y: number }) => `${r.chart}|${r.x}|${r.y}`;

// The colours were corrected on 22 December 2026 before they were stored: darks lifted a little, all a little less strong
const hex = ([L, a, b]: Lab): string => {
  const y = (L + 16) / 116;
  const back = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : ((116 * t - 16) * 27) / 24389);
  const [X, Y, Z] = [0.95047 * back(y + a / 500), back(y), 1.08883 * back(y - b / 200)];
  return `#${[3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z, -0.969266 * X + 1.8760108 * Y + 0.041556 * Z, 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z]
    .map((c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join('')}`;
};
const corrected = ([L, a, b]: Lab): Lab => [L + (L < 62 ? 0.2 * (62 - L) * Math.min(1, L / 20) : 0), a * 0.94, b * 0.94];
interface Reading { name: string; hex: string; dark: string; x: number; y: number }
/** What the stored colour of a paint is when it was written from this swatch: its tile, or for a shade a third of it and two thirds of its dark tone. */
const written = (r: Reading): string[] => {
  const dark = lab(r.dark);
  return [hex(corrected(lab(r.hex))), hex(lab(r.hex).map((v, i) => v / 3 + (dark[i] * 2) / 3) as Lab)];
};

// The names were read from the charts by a machine, which takes y for g and i for l
const WORDS: Record<string, string> = {
  Ggzmo: 'Gyzmo', Rogal: 'Royal', Run: 'Ryn',
};
const NAMES: Record<string, string> = {
  Moonbeam: 'Moonbeam Yellow', 'Turion Navy': 'Tyrion Navy', 'Armor Green': 'Armour Green', 'Ork Flesh': 'Orc Flesh',
  Cerberus: 'Cerberus Brown', Mantichore: 'Mantichore Ochre', 'Dry Rust': 'Dry Rust Brown', 'Noble Steed': 'Noble Steed Brown',
  'Mgthril Blade': 'Mythril Blade', 'Evil Ege Red': 'Evil Eye Red', 'Serpent Ege Yellow': 'Serpent Eye Yellow', 'Cuber Pink': 'Cyber Pink',
  'Rag Gun Glow': 'Ray Gun Glow', 'Cggnar Blue': 'Cygnar Blue', 'Crux Green': 'Cryx Green', 'Pug Grey': 'Pyg Grey',
  'T harn Flesh': 'Tharn Flesh', 'I-gossan Flesh': 'Lyossan Flesh', 'Meatg Ochre': 'Meaty Ochre', 'losan Green': 'Iosan Green',
  'Coppu Penng': 'Copper Penny', 'Dark Marine': 'Dark Marine Green',
};
const cleaned = (s: string) => {
  const n = s.replace(/ ?JB\s?.?$|JB[1l2I?].*$/, '').replace(/^O (?=[A-Z])/, '').replace(/\(.*$/, '')
    .replace(/^(T TC|TTC|SP|QG|GQ|VX|TAP|COM|P3|AK|WPF|GSW|S75|AMP|GW|VGC) /, '').replace(/- ([a-z])/g, '$1').replace(/\.$/, '')
    .split(/\s+/).map((w) => WORDS[w] ?? w.replace(/^Greg/, 'Grey').replace(/Greg$/, 'Grey')).join(' ').replace(/(\S)-Greg/, '$1-Grey').trim();
  return NAMES[n] ?? n;
};
const RANGE: Record<string, string> = {
  ak: 'ak', fanatic: 'army-painter', vmc: 'vallejo-model', proacryl: 'pro-acryl', vgc: 'vallejo-game', ttc: 'two-thin-coats', p3: 'p3', ionic: 'ionic',
};
/** On the charts of several makers the first word says whose it is, and our name says which kind. */
const MAKERS: Record<string, Record<string, [range: string, kind: string]>> = {
  onecoat: { SP: ['army-painter', ' (Speedpaint)'], VX: ['vallejo-game', ' (Xpress)'], QG: ['ak', ' (Quick Gen)'], GQ: ['ak', ' (Quick Gen)'] },
  washes: { TAP: ['army-painter', ' (Warpaints)'], AK: ['ak', ' (Deep Shade)'], COM: ['ttcombat', ''], P3: ['p3', ''] },
};
/** The paint a swatch must be by its name: its range and the id made from the name. */
function named(r: Row): string | undefined {
  if (r.chart === 'washes' && r.name.includes('Oblivion')) return 'two-thin-coats:oblivion-black-wash';
  if (r.chart === 'washes' && r.name.includes('Thraka')) return 'citadel:old-thraka-green-wash';
  const [range, kind] = MAKERS[r.chart]?.[r.name.split(' ')[0]]
    ?? [r.chart === 'scale75' ? (/Alchemy|^(Speed|Heavy|Thrash)|Gold|Nacar/.test(r.name) ? 'metal-alchemy' : 'scalecolor') : RANGE[r.chart], ''];
  return range && `${range}:${slug(cleaned(r.name) + kind)}`;
}
/** Read by eye: the chart says "White AIR / PRIMER". */
const BY_HAND: Record<string, string> = { 'vgc|60|2690': 'vallejo-game:dead-white' };

const readings = new Map(Object.keys(json<object>('charts.json')).flatMap((chart) =>
  json<{ out: Reading[] }>(`${chart}.json`).out.map((r) => [key({ ...r, chart }), r] as const)));
const shine = new Map(table('stahly-shine.tsv').map((r) => [key(r), r]));
const matched = new Map(json<{ id: string; chart: string; x: number; y: number }[]>('matched.json').map((r) => [key(r), r.id]));
const matchedIds = new Set(matched.values());

interface Swatch { row: Row; reading: Reading; sheen: Row; by: 'matched' | 'name' | 'hand' }
const found = new Map<string, Swatch[]>();
const refused: string[] = [];
const rows = table('stahly-surfaces-all.tsv');
for (const row of rows) {
  const k = key(row);
  const reading = readings.get(k);
  const sheen = shine.get(k);
  if (!reading || !sheen || Number(sheen.grain) !== Number(row.grain)) throw new Error(`${k} ${row.name}: the two tables do not agree`);
  let id = matched.get(k) ?? BY_HAND[k];
  const by = matched.has(k) ? 'matched' : id ? 'hand' : 'name';
  if (!id) {
    const guess = named(row);
    const p = guess && !matchedIds.has(guess) ? paintById(guess) : undefined;
    if (!p) continue;
    // The proof that it is this paint: its colour was written from this swatch
    if (!written(reading).includes(p.hex)) { refused.push(`${p.id} (${k})`); continue; }
    id = p.id;
  }
  found.set(id, [...(found.get(id) ?? []), { row, reading, sheen, by }]);
}

const line = (p: Paint, { row, sheen }: Swatch): string => {
  const L = (h: string) => lab(h)[0];
  const [light, face, groove] = [L(row.light), L(row.face), L(row.groove)];
  const share = (n: number) => Math.min(99, Math.max(0, Math.round(100 * n))) / 100;
  const cover = p.tones ? (light - groove < 1 ? 0 : share((light - face) / (light - groove))) : '-';
  const out = [p.id, share(Number(row.grooveRatio)), cover, Number(Number(row.grain).toFixed(1))];
  if (p.metallic) {
    const [own, from, to] = [lab(p.hex), corrected(lab(row.face)), corrected(lab(row.bright))];
    out.push(Number(Number(sheen.sweep).toFixed(1)), Math.round(Number(sheen.edge)), hex(own.map((v, i) => v + to[i] - from[i]) as Lab));
  }
  return out.join(' ');
};

const lines: string[] = [];
const count: Record<string, number> = {};
const told = { several: 0, metallic: 0, far: [] as string[], dark: [] as string[], by: { matched: 0, name: 0, hand: 0 } };
for (const id of found.keys()) if (!paintById(id)) throw new Error(`No paint ${id}`);
for (const p of PAINTS) {
  const all = found.get(p.id);
  if (!all) continue;
  if (all.length > 1) told.several++;
  // On two charts: the one its colour came from. That is the chart of one-coat paints, then the swatch matched on 22 December, then the first
  const s = all.find((x) => x.row.chart === 'onecoat') ?? all.find((x) => x.by === 'matched') ?? all[0];
  // A varnish, a medium or a snow has no colour of its own to set these numbers on
  if (Math.min(...written(s.reading).map((h) => difference(lab(p.hex), lab(h)))) >= 12) { told.far.push(p.id); continue; }
  if (s.row.seen === '0') told.dark.push(p.id);
  if (p.metallic) told.metallic++;
  told.by[s.by]++;
  count[p.range] = (count[p.range] ?? 0) + 1;
  lines.push(line(p, s));
}
writeFileSync(new URL('../../src/data/paints/surface-numbers.ts', import.meta.url), `// Written by scripts/import/paint-surface.ts from Stahly's paint swatches (NOTICE.md). Do not edit. ./surface.ts says what the numbers are.
// <paint id> <groove> <cover, or -> <grain>, and for a paint marked metallic also <sweep> <edge> <bright>
export const SURFACE_NUMBERS = \`
${lines.join('\n')}
\`;
`);
console.log(`${rows.length} swatches, ${lines.length} paints, ${told.metallic} of them metallic; ${told.several} on two charts; joined:`, told.by);
for (const r of RANGES) console.log(`  ${r.id}: ${count[r.id] ?? 0} of ${r.paints.length}`);
console.log('Left out, colour of another kind:', told.far.join(', '), '\nName fits, colour does not:', refused.join(', '), `\nFrom tiles as dark as the page: ${told.dark.length}`);
