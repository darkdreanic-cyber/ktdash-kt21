// Pictures for the datacards: photos of the painted miniatures from Games Workshop's free Kill Team downloads (MINIS/),
// photos and artwork from its books (BOOKS/), and
// vjosset's original KTDash portraits (https://github.com/vjosset/ktdash), the same ones this site's KT21 pages use.
// portraits.json says which picture goes with which operative; the choices were made by eye.
// It also puts the KT18 kill teams under KTDash's factions, with the descriptions of the matching KT21 kill teams.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { AnyKillTeam, AnyOperative, DataPack, Portrait } from '../../src/core/types.ts';
import { decodeEntities } from '../../src/core/text.ts';
import { readKt21Data } from './ktdash21.ts';

interface TeamPictures {
  /** KT18 only: KTDash's faction, and the KT21 kill team that describes the same army. */
  faction?: string;
  description?: string | null;
  portrait: Portrait;
  operatives: Record<string, Portrait>;
}
export interface Pictures {
  factions: Record<string, Portrait>;
  kt18: Record<string, TeamPictures>;
  kt24: Record<string, TeamPictures>;
}
/** From kt21.js. */
export interface Descriptions {
  factions: { factionid: string; factionname: string; description?: string }[];
  killteams: { factionid: string; killteamid: string; description?: string }[];
}

const SITE = resolve(import.meta.dirname, '../../..');

export function readPictures(): Pictures {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'portraits.json'), 'utf8')) as Pictures;
}

/**
 * A description as the packs of Kill Team 2018 and 2024 have held it since the first import: every line break of the source kept.
 * Not htmlToText of src/data/ktdash21.ts, which sets Kill Team 2021's texts anew: with it the next import would change these packs.
 */
function descriptionText(html: string | undefined): string {
  if (!html) return '';
  return decodeEntities(
    html
      .replace(/\r/g, '')
      .replace(/<br\s*\/?\s*>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/(p|div|ul|ol|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/(^|\n)•\s*\n/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Adds pictures and descriptions. Ids stay as they are, except the factions of KT18. */
export function decorate(pack: DataPack, pictures: Pictures, kt21: Descriptions): DataPack {
  if (pack.edition === 'kt21') return pack;
  const byTeam = pictures[pack.edition];
  const teams = pack.teams.map((team): AnyKillTeam => {
    const own = byTeam[team.id];
    if (!own) return team;
    const about = own.description && kt21.killteams.find((k) => `${k.factionid}/${k.killteamid}` === own.description)?.description;
    return {
      ...team,
      factionId: own.faction ?? team.factionId,
      description: about ? descriptionText(about) : team.description,
      portrait: own.portrait,
      operatives: (team.operatives as AnyOperative[]).map((o) => ({ ...o, portrait: own.operatives[o.id] })),
    } as AnyKillTeam;
  });
  const factions = pack.edition === 'kt18'
    ? kt21.factions.map((f) => ({ id: f.factionid, name: f.factionname, description: descriptionText(f.description) || undefined }))
    : pack.factions;
  // Teams that have no pictures yet keep the faction they came with
  const known = [...factions, ...pack.factions.filter((f) => !factions.some((x) => x.id === f.id))];
  return {
    ...pack, teams,
    factions: known.filter((f) => teams.some((t) => t.factionId === f.id)).map((f) => ({ ...f, portrait: pictures.factions[f.id] })),
  };
}

const DECORATED = ['kt18-battlescribe', 'kt24-ktdash'];

/** Pictures and descriptions for the packs that portraits.json is about. */
export function withPictures(pack: DataPack): DataPack {
  return DECORATED.includes(pack.id) ? decorate(pack, readPictures(), readKt21Data(join(SITE, 'data', 'kt21.js')) as Descriptions) : pack;
}

/** Copies the pictures the packs use and this site doesn't have yet from a clone of vjosset/ktdash. */
export function copyPictures(ktdash: string): number {
  const p = readPictures();
  const teams = [...Object.values(p.kt18), ...Object.values(p.kt24)];
  const used = new Set([...Object.values(p.factions), ...teams.flatMap((t) => [t.portrait, ...Object.values(t.operatives)])]);
  let copied = 0;
  for (const path of used) {
    const to = join(SITE, 'img', 'portraits', path);
    if (existsSync(to)) continue;
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(ktdash, 'img', 'portraits', path), to);
    copied++;
  }
  return copied;
}
