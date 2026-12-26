// Our own corrections of the kill team texts (decision M136): words that are typed or read wrongly in the source, put right on every
// import, so that a fresh one does not bring them back. One list for each edition: kt18-texts.json, kt21-texts.json, kt24-texts.json.
// Only words of a text or a name: ids, numbers, prices and pictures are never touched. Names of operatives and prices have lists of
// their own (kt24-names.json, kt18-prices.json), applied before this one.
//
// A row: `at` the places (a keyword goes by its list, `.../keywords`, since an import may bring more of them), `from` the words that stand there, `to` the right ones, `seen` where the right words were read: a page, or
// "the sentence" for a word that is none and can only be one. The words stand exactly once in each place.
// To correct a place again (a rule, say), change its row: put today's `to` behind the old words in `from`, which may be a list, and the
// new words in `to`. Two rows for the same words cannot both hold.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { invulnerableSave } from '../../src/rulesets/kt18/combat.ts';
import type { DataPack, Kt18Team } from '../../src/core/types.ts';

export type TextEdition = 'kt18' | 'kt21' | 'kt24';
export interface TextFix { from: string | string[]; to: string; seen: string; at: string[] }

export const readTextFixes = (edition: TextEdition): TextFix[] =>
  JSON.parse(readFileSync(join(import.meta.dirname, `${edition}-texts.json`), 'utf8')) as TextFix[];

type Raw = Record<string, unknown>;

/** What an entry of a list goes by in a place: its id in the packs or in data/kt21.js. A profile of a weapon goes by its number in the list. */
function keyOf(x: unknown, i: number): string {
  if (!x || typeof x !== 'object') return String(i);
  const o = x as Raw;
  if (o.profileid !== undefined) return String(i);
  if (o.killteamid && o.killteamname) return `${o.factionid}-${o.killteamid}`;
  return String(o.wepid ?? o.eqid ?? o.ployid ?? o.abilityid ?? o.uniqueactionid ?? o.opid ?? o.fireteamid ?? o.tacopid ?? o.id ?? i);
}

/** The fields a correction may touch. Anything else (an id, a number, a picture) stops it. */
const WORDS = /^(name|text|abilities|composition|description|killteamcomp|fireteamcomp|opname|wepname|eqname|eqdescription|ployname|title|keywords)$/;

/** The object or list that holds a place, and the last step to it. */
function find(root: unknown, place: string): [Raw, string] | undefined {
  const steps = place.split('/');
  const last = steps.pop()!;
  if (!WORDS.test(last)) throw new Error(`${place} is not a text`);
  let x: unknown = root;
  for (const s of steps) {
    if (Array.isArray(x)) {
      const all = x.filter((y, i) => keyOf(y, i) === s);
      if (all.length !== 1) return undefined;
      x = all[0];
    } else x = (x as Raw | undefined)?.[s];
    if (!x || typeof x !== 'object') return undefined;
  }
  const value = (x as Raw)[last];
  return typeof value === 'string' || (last === 'keywords' && Array.isArray(value)) ? [x as Raw, last] : undefined;
}

/** How often the words stand in a text, not counting where they are only a part of `longer`. */
const times = (text: string, words: string, longer: string[]): number =>
  longer.filter((l) => l !== words && l.includes(words)).reduce((t, l) => t.replaceAll(l, '\0'), text).split(words).length - 1;

/** The text (or the list of keywords) with the right words, or undefined when it holds neither the old nor the right ones exactly once. */
function put(text: string | string[], olds: string[], to: string): string | string[] | undefined {
  if (Array.isArray(text)) return text.filter((w) => w === to || olds.includes(w)).length === 1 ? text.map((w) => (olds.includes(w) ? to : w)) : undefined;
  const all = [...olds, to];
  const found = all.flatMap((w) => Array<string>(times(text, w, all)).fill(w));
  return found.length === 1 ? text.replace(found[0], () => to) : undefined;
}

/** `data` with the right words. A place that is right already stays. Any other place stops it: somebody has to look at the page. */
export function withTexts<T>(data: T, fixes: TextFix[], list: string): T {
  const next = structuredClone(data);
  const odd: string[] = [];
  for (const f of fixes) {
    const olds = [f.from].flat();
    for (const place of f.at) {
      const at = find(next, place);
      const right = at && put(at[0][at[1]] as string | string[], olds, f.to);
      if (right === undefined) odd.push(`${place} ${at ? `says neither "${olds.join('" nor "')}" nor "${f.to}" exactly once` : 'is not there'}`);
      else at![0][at![1]] = right;
    }
  }
  if (odd.length) throw new Error(`${list}: ${odd.length} ${odd.length === 1 ? 'place does' : 'places do'} not fit. Look at the card or the page, then change the list.\n${odd.join('\n')}`);
  return next;
}

/** The packs the lists are about, by id. Not the Kill Team 2021 one: it is made from data/kt21.js, where its texts are put right. */
const LISTED = ['kt18-battlescribe', 'kt24-ktdash'];

/** A pack of Kill Team 2018 or 2024 with the right words. The invulnerable save is read from the texts again, as the import does. */
export function withRightTexts(pack: DataPack, fixes?: TextFix[]): DataPack {
  if (!LISTED.includes(pack.id)) return pack;
  const next = withTexts(pack, fixes ?? readTextFixes(pack.edition), `${pack.edition}-texts.json`);
  if (next.edition === 'kt18') {
    for (const [i, t] of (next.teams as Kt18Team[]).entries()) {
      for (const [j, o] of t.operatives.entries()) {
        const [was, now] = [(pack.teams[i] as Kt18Team).operatives[j], o].map((x) => JSON.stringify(invulnerableSave(x.abilities.map((a) => a.text))));
        if (was !== now) throw new Error(`kt18-texts.json: a correction changes the invulnerable save of ${t.name}, ${o.name}`);
      }
    }
  }
  return next;
}

/** Puts the texts of data/kt21.js right, in place. The file is one line, `window.KT21DATA = {...}`. True when something was changed. */
export function correctKt21File(path: string, fixes: TextFix[] = readTextFixes('kt21')): boolean {
  const src = readFileSync(path, 'utf8');
  const [at, end] = [src.indexOf('{'), src.lastIndexOf('}') + 1];
  const whole = (data: unknown) => src.slice(0, at) + JSON.stringify(data) + src.slice(end);
  const data = JSON.parse(src.slice(at, end)) as unknown;
  if (whole(data) !== src) throw new Error(`${path}: reading and writing it does not give the same file`);
  const out = whole(withTexts(data, fixes, 'kt21-texts.json'));
  if (out === src) return false;
  writeFileSync(path, out);
  return true;
}
