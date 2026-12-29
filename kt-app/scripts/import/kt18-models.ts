// The models of Kill Team 2018 against their datasheets and cards (decision M139): what the import leaves out or the catalogues have
// wrong. Applied on every import and by --models, after the texts and before our own cards. Prices of wargear and texts with a mere
// typing slip have lists of their own (kt18-prices.json, kt18-texts.json).
//
// A row: `at` the place, `from` the value that stands there, `to` the right one, `seen` the page or card. null: nothing there. The last
// step of `at` is a field, or an entry of a list: by its id (abilities), or the word itself (keywords, equipmentIds).
// A value that is right already stays. Any other value stops the import: somebody has to look at the page.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { invulnerableSave } from '../../src/rulesets/kt18/combat.ts';
import type { DataPack, Kt18Team } from '../../src/core/types.ts';

export interface ModelFix { at: string; what: string; from: unknown; to: unknown; seen: string }

export const readModelFixes = (): ModelFix[] => JSON.parse(readFileSync(join(import.meta.dirname, 'kt18-models.json'), 'utf8')) as ModelFix[];

type Raw = Record<string, unknown>;
const keyOf = (x: unknown): unknown => (x && typeof x === 'object' ? (x as Raw).id : x);

/** What a place holds, and how to put something else there. */
function place(root: unknown, at: string): { value: unknown; put: (v: unknown) => void } | undefined {
  const steps = at.split('/');
  const last = steps.pop()!;
  if (last === 'id') throw new Error(`${at}: an id is never changed`);
  let x: unknown = root;
  for (const s of steps) {
    x = Array.isArray(x) ? (x.find((y) => keyOf(y) === s) ?? (/^\d+$/.test(s) ? x[Number(s)] : undefined)) : (x as Raw | undefined)?.[s];
    if (!x || typeof x !== 'object') return undefined;
  }
  if (Array.isArray(x)) {
    const list = x as unknown[];
    const i = list.findIndex((y) => keyOf(y) === last);
    return { value: list[i], put: (v) => { if (v === null) list.splice(i, 1); else if (i < 0) list.push(v); else list[i] = v; } };
  }
  const o = x as Raw;
  return { value: o[last], put: (v) => { if (v === null) delete o[last]; else o[last] = v; } };
}

/** `pack` with every row put right. The invulnerable save of the calculator is read from the abilities again, as the import does. */
export function withRightModels(pack: DataPack, fixes: ModelFix[] = readModelFixes()): DataPack {
  if (pack.id !== 'kt18-battlescribe') return pack;
  const next = structuredClone(pack);
  const odd: string[] = [];
  const all = (p: DataPack) => (p.teams as Kt18Team[]).flatMap((t) => t.operatives.map((o) => [`teams/${t.id}/operatives/${o.id}/`, o] as const));
  for (const f of fixes) {
    const to = structuredClone(f.to);
    const p = place(next, f.at);
    // A word of a list may stand there under its right name already (a fresh import brings more keywords)
    const list = typeof f.to === 'string' && typeof f.from === 'string' && f.to !== f.from ? place(next, [...f.at.split('/').slice(0, -1), f.to].join('/')) : undefined;
    const isWord = f.from === f.at.split('/').at(-1);
    if (p && isDeepStrictEqual(p.value ?? null, f.to)) continue;
    if (p && isWord && p.value === undefined && list?.value === f.to) continue;
    if (p && isDeepStrictEqual(p.value ?? null, f.from)) p.put(to);
    else odd.push(`${f.what} (${f.at}): ${p ? `${JSON.stringify(p.value ?? null)?.slice(0, 200)} is neither the old nor the right value` : 'is not there'}`);
  }
  if (odd.length) throw new Error(`kt18-models.json: ${odd.length} do not fit. Look at the page, then change the list.\n${odd.join('\n')}`);
  const touched = new Set(fixes.filter((f) => f.at.includes('/abilities')).map((f) => f.at.split('/').slice(0, 4).join('/') + '/'));
  for (const [key, o] of all(next)) {
    if (!touched.has(key)) continue;
    const inv = invulnerableSave(o.abilities.map((a) => a.text));
    if (inv) o.stats.inv = inv.save;
    else delete o.stats.inv;
  }
  return next;
}
