// Rows that put a number, a word of a list, a weapon or an ability of a pack right against the page, for the lists that have them
// (kt18-models.json, kt24-models.json). Nothing here belongs to one edition.
//
// A row: `at` the place, `from` the value that stands there, `to` the right one, `seen` the page or card. null: nothing there. The last
// step of `at` is a field, or an entry of a list: by its id (abilities), or the word itself (keywords, equipmentIds). `or`: a second old
// value, for a place where the source and our published pack differ.
// A value that is right already stays. Any other value stops the import, and so does a list that holds the old word and the right one:
// somebody has to look at the page.
import { isDeepStrictEqual } from 'node:util';

export interface ModelFix { at: string; what: string; from: unknown; or?: unknown; to: unknown; seen: string }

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

/** Puts every row right in `next` itself. `file` is the list's name, for the message when a row does not fit. */
export function putRight(next: unknown, fixes: ModelFix[], file: string): void {
  const odd: string[] = [];
  for (const f of fixes) {
    const to = structuredClone(f.to);
    const p = place(next, f.at);
    // A word of a list may stand there under its right name already (a fresh import brings more keywords)
    const list = typeof f.to === 'string' && typeof f.from === 'string' && f.to !== f.from ? place(next, [...f.at.split('/').slice(0, -1), f.to].join('/')) : undefined;
    const isWord = f.from === f.at.split('/').at(-1);
    if (p && isDeepStrictEqual(p.value ?? null, f.to)) continue;
    if (p && isWord && p.value === undefined && list?.value === f.to) continue;
    if (p && isWord && p.value === f.from && list?.value === f.to) odd.push(`${f.what} (${f.at}): the list holds "${f.from}" and "${f.to}"`);
    else if (p && [f.from, ...(f.or === undefined ? [] : [f.or])].some((old) => isDeepStrictEqual(p.value ?? null, old))) p.put(to);
    else odd.push(`${f.what} (${f.at}): ${p ? `${JSON.stringify(p.value ?? null)?.slice(0, 200)} is neither the old nor the right value` : 'is not there'}`);
  }
  if (odd.length) throw new Error(`${file}: ${odd.length} do not fit. Look at the page, then change the list.\n${odd.join('\n')}`);
}
