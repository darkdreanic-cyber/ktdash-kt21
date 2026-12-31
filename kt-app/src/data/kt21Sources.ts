// Where the rules of a Kill Team 2021 kill team were printed: data/kt21-sources.js, the file the old kill team page reads too.
// Kept beside the pack and never put into a kill team, so nothing that saves can take a line along.
import type { AnyKillTeam } from '../core/types.ts';
import { DATA_URL } from '../site.ts';
import { parseKt21Data } from './ktdash21.ts';

export type PrintedLines = Record<string, unknown>;

let lines: Promise<PrintedLines> | undefined;

/** The file's lines, read once. None when it can't be read: the page then says nothing, and the next page asks again. */
export function loadPrinted(): Promise<PrintedLines> {
  lines ??= fetch(`${DATA_URL}kt21-sources.js`)
    .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.text(); })
    .then(parseKt21Data)
    .catch(() => { lines = undefined; return {}; });
  return lines;
}

/** The line of a kill team ("White Dwarf 468"), or '' for one that has none. As KTPrinted in ../js/app.js. */
export function printedIn(all: PrintedLines | undefined, team: AnyKillTeam): string {
  const key = `${team.factionId}/${team.id.slice(team.factionId.length + 1)}`;
  const line = all && Object.hasOwn(all, key) ? all[key] : '';
  return typeof line === 'string' ? line : '';
}
