// Reads a kill team's composition text ("1 ... operative with one of the following options: ...") for how many operatives it takes,
// and which weapons an operative can start with. Only what it is sure of: anything else is left for the player to choose.
import type { Kt24Operative, Kt24Team } from '../../core/types.ts';
import { startingWeaponIds } from '../../core/roster.ts';
import { KT24_SELECTIONS } from './starters.ts';

export interface TeamSize {
  count: number;
  /** False when some operatives count as half or two, or can be swapped for something else. */
  exact: boolean;
  /** Some operatives count as half a selection or as several. */
  weighted?: true;
}

const lines = (team: Kt24Team): string[] => (team.composition ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
/** Teams for missions and co-op, without a composition of their own. */
export const isSpecialTeam = (team: { factionId: string }): boolean => team.factionId === 'SPEC';

/** How many operatives the kill team has, unless its text is of another kind. */
export function teamSize(team: Kt24Team): TeamSize | undefined {
  if (isSpecialTeam(team)) return undefined;
  const text = team.composition ?? '';
  const whole = /composed of (\d+)\b/i.exec(text);
  // Only lines that aren't indented: the others are choices within them
  const counts = text.split('\n').map((l) => /^•\s*(\d+)\s+\S/.exec(l)?.[1]).filter((n) => n !== undefined).map(Number);
  const count = whole ? Number(whole[1]) : counts.reduce((a, b) => a + b, 0);
  if (!count) return undefined;
  return { count, exact: !/instead of|requisitioned|if you selected/i.test(text), ...(KT24_SELECTIONS[team.name] && { weighted: true }) };
}

/** How many of the team's selections these operatives take; most take one each. */
export function selections(types: (Kt24Operative | undefined)[], team: Kt24Team): number {
  const weights = KT24_SELECTIONS[team.name];
  if (!weights) return types.length;
  return types.reduce((sum, t) => sum + (Object.entries(weights).find(([name]) => t && (t.name === name || t.name.endsWith(` ${name}`)))?.[1] ?? 1), 0);
}

const plain = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const FILLER = new Set(['operative', 'operatives', 'the']);

/** Letters to change to make one word of the other, up to 3. */
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return Math.min(3, row[b.length]);
}

/** The weapon of that name: two where it both shoots and fights. */
function weapon(op: Kt24Operative, name: string): string[] | undefined {
  const n = plain(name);
  if (!n) return undefined;
  const near = (max: number) => op.weapons.filter((w) => distance(plain(w.name), n) <= max).map((w) => w.id);
  const found = near(0).length || n.length <= 6 ? near(0) : near(2);
  if (found.length) return found;
  return n === 'fists' ? op.weapons.filter((w) => plain(w.name) === 'gun butt').map((w) => w.id).slice(0, 1) : undefined; // the text and the card differ
}

const clean = (text: string): string => text.replace(/\([^)]*\)|\*/g, '');
const parts = (text: string, by: RegExp): string[] => text.split(by).map((s) => s.trim()).filter(Boolean);
/** All of the lists together, unless one is missing. */
const together = (all: (string[] | undefined)[]): string[] | undefined => (all.length && all.every((x) => x?.length) ? (all as string[][]).flat() : undefined);

/** "Bolt pistol, fists" or "Bolt pistol; fists": all of them, or undefined if one isn't a weapon of the operative. */
function allOf(op: Kt24Operative, text: string): string[] | undefined {
  if (/^[^;]*,[^;,]* or [^;,]*$/i.test(text) && !/ or .*,/i.test(text)) return firstOf(op, text); // "a, b or c"
  return together(parts(clean(text), /[;,]/).map((part) => weapon(op, part) ?? firstChoice(op, part) ?? together(parts(part, /&| and /i).map((x) => weapon(op, x) ?? firstChoice(op, x)))));
}

/** "Boltgun or lasgun": the first. */
function firstChoice(op: Kt24Operative, text: string): string[] | undefined {
  const choices = parts(text, / or /i);
  return choices.length > 1 ? choices.map((x) => weapon(op, x)).find(Boolean) : undefined;
}

/** One the operative has marked as its usual weapons, else the first. */
const usual = (op: Kt24Operative, options: string[][]): string[] | undefined =>
  options.find((ids) => ids.every((id) => op.weapons.some((w) => w.id === id && w.isDefault))) ?? options[0];

/** "Bolt pistol, plasma pistol or relic laspistol": one of them. */
function firstOf(op: Kt24Operative, text: string): string[] | undefined {
  const choices = parts(clean(text), /,| or /i).map((x) => weapon(op, x) ?? together(parts(x, /&| and /i).map((y) => weapon(op, y))));
  return choices.length && choices.every(Boolean) ? usual(op, choices as string[][]) : undefined;
}

/** How many words the end of a line's operative has in common with the operative's name; 0 if it is another one. */
function named(op: Kt24Operative, team: Kt24Team, line: string): number {
  if (!line.startsWith('•')) return 0;
  const head = plain(line.replace(/^•\s*\d*\s*/, '').split(/ with\b|:|\(|\*/i)[0]).split(' ').filter((w) => !FILLER.has(w));
  const known = new Set(`${plain(team.name)} ${plain(team.keyword ?? '')}`.split(' ').flatMap((w) => [w, w.replace(/s$/, '')]));
  const name = plain(op.name).split(' ').filter((w) => !FILLER.has(w));
  while (name.length > 1 && known.has(name[name.length - 1])) name.pop(); // Weapons Expert Pathfinder
  let n = 0;
  const same = (a: string, b: string) => a === b || (a.length > 6 && distance(a, b) === 1); // Chieftan
  while (n < head.length && n < name.length && same(head[head.length - 1 - n], name[name.length - 1 - n])) n++;
  if (!n) return 0;
  return head.slice(0, head.length - n).every((w) => known.has(w)) ? n : 0;
}

const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };

/** How many of an operative the team can have, if its text says: "Other than TROOPER operatives, ... each operative on this list once." */
export function typeLimit(op: Kt24Operative, team: Kt24Team): number | undefined {
  if (isSpecialTeam(team)) return undefined;
  const all = lines(team);
  const cut = all.findIndex((l) => /^INQUISITORIAL REQUISITION$/i.test(l)); // lists of other forces after it
  const text = cut < 0 ? all : all.slice(0, cut);
  const found = text.map((line) => ({ line, n: named(op, team, line) })).filter((x) => x.n);
  const most = Math.max(0, ...found.map((x) => x.n));
  const own = found.filter((x) => x.n === most).map((x) => x.line);
  if (/composed of \d+ different operatives/i.test(team.composition ?? '')) return 1;
  if (!own.length) return undefined;
  const counted = own.map((l) => Number(/^•\s*(\d+)\s/.exec(l)?.[1] ?? 0));
  if (counted.every(Boolean)) return counted.reduce((a, b) => a + b, 0);
  const head = (line: string) => plain(line.split(/ with\b|:|\(|\*/i)[0]);
  const isNamed = (list: string) => parts(list, /,| and /i).some((x) => {
    const name = plain(x.replace(/ operatives?$/i, ''));
    if (text.some((l) => head(l) === name)) return own.some((l) => head(l) === name); // TROOPER, not RECON-TROOPER
    return plain(op.name).split(' ').at(-1) === name || named(op, team, `• ${name}`) > 0;
  });
  for (const m of text.join(' ').matchAll(/up to (one|two|three|four|five) ([^.,(]+?) operatives?\b(?! with)/gi)) if (isNamed(m[2])) return NUMBERS[m[1].toLowerCase()];
  const rule = /(?:Other than ([^.]*?)(?: operatives?)?,? )?your kill ?team can only include each (?:operative|option)[^.]*? once/i.exec(text.join(' '));
  if (!rule) return isLeaderChoice(own, text) ? 1 : undefined;
  return rule[1] && isNamed(rule[1]) ? undefined : own.length;
}

/** One of the operatives to choose the leader from. */
function isLeaderChoice(own: string[], text: string[]): boolean {
  const before = text.slice(0, text.indexOf(own[0])).reverse().find((l) => /^•\s*\d+ /.test(l));
  return !!before && /^•\s*1 /.test(before);
}

const EACH = /(one option|one) from each|each of the following/i;
const ONE = /with (one|either)|following( option)?s?:?$|with:?$/i;

/** The first set of weapons the composition offers an operative. */
function firstLoadout(op: Kt24Operative, team: Kt24Team): string[] | undefined {
  const text = lines(team);
  const found = text.map((l, at) => ({ at, n: named(op, team, l) })).filter((x) => x.n);
  const most = Math.max(0, ...found.map((x) => x.n));
  for (const { at, n } of found) {
    const ids = n === most ? loadoutAt(op, text, at) : undefined;
    if (ids) return ids;
  }
  return undefined;
}

function loadoutAt(op: Kt24Operative, text: string[], start: number): string[] | undefined {
  const line = text[start];
  const withText = / with (.*)$/i.exec(line)?.[1] ?? '';
  const inline = withText && !/following/i.test(withText) ? allOf(op, withText) : undefined;
  if (inline) return inline;
  const base = allOf(op, / with (?:the following: )?(.*?) and one of/i.exec(line)?.[1] ?? '') ?? [];
  let at = start;
  // "(1): With force stave, PSYCHIC weapons on their datacard and one of the following options:"
  const note = /\((\d)\)$/.exec(line)?.[1];
  const noted = note ? text.findIndex((l) => new RegExp(`^\\(${note}\\):? with .*one of the following`, 'i').test(l)) : -1;
  if (noted >= 0) at = noted;
  else if (!withText) {
    if (!line.includes('*') && !line.endsWith(':')) return op.weapons.map((w) => w.id); // no choice: everything on its card
    // A footnote: "*With one of the following options:"
    at = line.includes('*') ? text.findIndex((l) => /^\*\s*with one/i.test(l)) : -1;
    if (at < 0) return undefined;
  }
  const each = EACH.test(text[at]);
  if (noted < 0 && !each && !ONE.test(text[at])) return undefined;
  const options: string[][] = [];
  for (const l of text.slice(at + 1)) {
    const option = l.replace(/^•\s*/, '');
    const ids = each ? firstOf(op, option) : allOf(op, option);
    if (!ids) break;
    options.push(ids);
  }
  if (!options.length) return undefined;
  return [...base, ...(each ? options.flat() : usual(op, options)!)];
}

/** The weapons a new operative starts with: what it always has, and the first choice its kill team's text offers. */
export function startingLoadout(op: Kt24Operative, team?: Kt24Team): string[] {
  const choice = team && firstLoadout(op, team);
  if (!choice) return startingWeaponIds(op);
  const fixed = op.weapons.filter((w) => w.isDefault).map((w) => w.id);
  return op.weapons.map((w) => w.id).filter((id) => fixed.includes(id) || choice.includes(id));
}
