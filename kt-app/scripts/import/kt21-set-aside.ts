// The home-made Kill Team 2021 teams, taken off the site for now (DECISIONS M47) and kept in kt21-set-aside.json beside this
// file: the faction Homebrew (HBR) with Assassin Execution Force, Space Hulk Veterans and Warpdivers. No page loads that file.
// takeOut() and putBack() are each other's reverse, value for value and in the same order; tests/kt21-set-aside.test.ts pins it.
// It was run once:   node scripts/import/kt21-set-aside.ts --take-out   (rewrites ../data/kt21.js and writes kt21-set-aside.json)
// To bring the teams back, a package runs putBack() the same way, and puts the three lines of `starters` back into
// ../js/fill-team.js and src/rulesets/kt21/starters.ts. No id may change on the way: saved rosters hold them.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

type Json = unknown;
interface Row { factionid: string; killteamid?: string; killteamname?: string }
export interface Kt21File {
  factions: Row[]; killteams: Row[]; tacops: Record<string, Json>; captures: Record<string, Json>;
  portraits: string[]; portraitRenames: Record<string, string>; setaside?: Record<string, string>;
  [key: string]: Json;
}
/** [where it stood, its key (a list has none), the value] */
type Kept = [number, string | null, Json];
export interface SetAside {
  about: string;
  factions: Kept[]; killteams: Kept[]; tacops: Kept[]; captures: Kept[]; portraits: Kept[]; portraitRenames: Kept[];
  /** The ready-made teams of js/fill-team.js and src/rulesets/kt21/starters.ts, by 'faction/team'. */
  starters: Record<string, string>;
}

export const FACTION = 'HBR';
/** Each kill team's own JSON text must have this SHA-256, or nothing is taken out. */
export const EXPECTED: Record<string, string> = {
  'HBR/AEF': 'fc417e497be243819376bd9663496bfeb5ec757732beeb3ab682aab11563193d',
  'HBR/SHV': '0b753dcaca266a08e6c4127f5ae5cdea89a7eb7172340dcbde7ead34b6c5fa82',
  'HBR/WDR': '1827fc64b253749cd76ad84519913a3f6cb64ca7e23e7527398fc4e6f86da048',
};
export const STARTERS: Record<string, string> = {
  'HBR/AEF': 'Vindicare Assassin; Culexus Assassin; Eversor Assassin; Callidus Assassin',
  'HBR/SHV': 'Veteran Sergeant; Veteran Gunner; Veteran Fighter; Veteran Warrior',
  'HBR/WDR': '2 Warpdiver Veteran; Breacher; Marksman; Specialist; 3 Trooper',
};
const HEAD = '/* KTDash Offline: Kill Team 2021 game data (see README.md) */\nwindow.KT21DATA = ';
const LISTS = ['factions', 'killteams', 'portraits'] as const;
const MAPS = ['tacops', 'captures', 'portraitRenames'] as const;
export const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

export function parse(text: string): Kt21File {
  if (!text.startsWith(HEAD) || !text.endsWith(';\n')) throw new Error('data/kt21.js does not start and end as expected');
  return JSON.parse(text.slice(HEAD.length, -2)) as Kt21File;
}
export const write = (data: Kt21File): string => `${HEAD}${JSON.stringify(data)};\n`;

const own = (key: string) => key === FACTION || key.startsWith(`${FACTION}/`) || key.startsWith(`${FACTION}-`);
const keyOf = (list: string, row: Json): string => (list === 'portraits' ? (row as string) : (row as Row).factionid);

/** The data without the home-made teams, and what was taken out. Changes nothing it is given. */
export function takeOut(data: Kt21File): { data: Kt21File; kept: SetAside } {
  const teams = data.killteams.filter((k) => k.factionid === FACTION);
  const found = Object.fromEntries(teams.map((k) => [`${k.factionid}/${k.killteamid}`, sha(JSON.stringify(k))]));
  if (JSON.stringify(found) !== JSON.stringify(EXPECTED)) throw new Error(`The home-made teams are not as expected: ${JSON.stringify(found)}`);
  if (data.setaside) throw new Error('They are taken out already');
  const kept: SetAside = { about: 'Kill Team 2021 teams taken off KTDash for now (M47). See kt21-set-aside.ts.', factions: [], killteams: [], tacops: [], captures: [], portraits: [], portraitRenames: [], starters: STARTERS };
  const out: Kt21File = { ...data };
  for (const list of LISTS) {
    const rows = data[list] as Json[];
    rows.forEach((row, at) => { if (own(keyOf(list, row))) kept[list].push([at, null, row]); });
    out[list] = rows.filter((row) => !own(keyOf(list, row))) as never;
  }
  for (const map of MAPS) {
    const entries = Object.entries(data[map]);
    entries.forEach(([key, value], at) => { if (own(key)) kept[map].push([at, key, value]); });
    out[map] = Object.fromEntries(entries.filter(([key]) => !own(key))) as never;
  }
  out.setaside = Object.fromEntries(teams.map((k) => [`${k.factionid}/${k.killteamid}`, k.killteamname!]));
  return { data: out, kept };
}

/** The reverse of takeOut(). Changes nothing it is given. */
export function putBack(data: Kt21File, kept: SetAside): Kt21File {
  const out: Kt21File = { ...data };
  delete out.setaside;
  for (const list of LISTS) {
    const rows = [...(data[list] as Json[])];
    for (const [at, , row] of kept[list]) rows.splice(at, 0, row);
    out[list] = rows as never;
  }
  for (const map of MAPS) {
    const entries = Object.entries(data[map]);
    for (const [at, key, value] of kept[map]) entries.splice(at, 0, [key!, value as never]);
    out[map] = Object.fromEntries(entries) as never;
  }
  return out;
}

/** The file as it is kept: one thing on a line. */
const PARTS = ['factions', 'killteams', 'tacops', 'captures', 'portraits', 'portraitRenames'] as const;
export const lines = (kept: SetAside): string => `{"about":${JSON.stringify(kept.about)},\n${PARTS
  .map((name) => `"${name}":[\n${kept[name].map((k) => JSON.stringify(k)).join(',\n')}\n]`).join(',\n')},\n"starters":${JSON.stringify(kept.starters)}}\n`;

export const KEPT = new URL('./kt21-set-aside.json', import.meta.url);
export const readKept = (): SetAside => JSON.parse(readFileSync(KEPT, 'utf8')) as SetAside;

if (process.argv.includes('--take-out')) {
  const file = new URL('../../../data/kt21.js', import.meta.url);
  const before = readFileSync(file, 'utf8');
  const was = parse(before);
  if (write(was) !== before) throw new Error('data/kt21.js does not come back the same through parse and write');
  const { data, kept } = takeOut(was);
  if (write(putBack(data, JSON.parse(lines(kept)) as SetAside)) !== before) throw new Error('Putting back does not give the file as it was');
  writeFileSync(KEPT, lines(kept));
  writeFileSync(file, write(data));
  console.log(`data/kt21.js: ${Buffer.byteLength(before)} bytes before, ${Buffer.byteLength(write(data))} after, sha256 ${sha(write(data))}`);
  console.log(`kt21-set-aside.json: ${Buffer.byteLength(lines(kept))} bytes, sha256 ${sha(lines(kept))}`);
}
