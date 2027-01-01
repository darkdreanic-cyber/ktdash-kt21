// Kill Team 2024 importer for vjosset's KTDash data (https://ktdash.app). He allows reuse with clear credit, so the
// pack carries his name and link and the app shows them. Needs clones of two repositories in one folder:
//   ktdash-v4-public/prisma/seed-data.json   every kill team, kept up to date
//   killteamjson/kt24_v4.json                only used for the universal equipment, which the seed file leaves out
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack, EquipmentItem, Kt24Operative, Kt24Team, Kt24WeaponProfile, OperativeOption, RuleText, Weapon } from '../../src/core/types.ts';
import { DATA_SCHEMA_VERSION } from '../../src/core/types.ts';
import { slug, uniqueIds } from '../../src/core/ids.ts';

interface Team { killteamId: string; factionId: string; killteamName: string; description?: string; composition: string; archetypes: string; isPublished?: boolean }
interface OpType { opTypeId: string; killteamId: string; opTypeName: string; MOVE: string; APL: number; SAVE: string; WOUNDS: number; keywords: string; basesize: number }
interface Wep { wepId: string; opTypeId: string; wepName: string; wepType: string; isDefault: boolean }
interface Profile { wepId: string; profileName: string; ATK: string; HIT: string; DMG: string; WR: string }
interface Ability { abilityId: string; opTypeId: string; abilityName: string; description: string; AP: number | null; isFactionRule: boolean }
interface Option { optionId: string; opTypeId: string; optionName: string; description: string; effects: string }
interface Equipment { eqId: string; killteamId: string | null; eqName: string; description: string; effects: string }
interface RawPloy { ployId: string; killteamId: string; ployType: string; ployName: string; description: string }
export interface KtdashSeed {
  factions: { factionId: string; factionName: string; description?: string }[];
  killteams: Team[]; optypes: OpType[]; weapons: Wep[]; weaponprofiles: Profile[]; abilities: Ability[]; options: Option[];
  equipments: Equipment[]; ploys: RawPloy[];
  weaponrules?: { ruleName: string; description: string }[];
}

function n(v: unknown): number {
  return Number(String(v ?? '').match(/\d+/)?.[0] ?? 0);
}

/** "Hand Of The Archon" -> "Hand of the Archon" */
function name(s: string): string {
  return s.trim().replace(/(?<=\S )(Of|The|And|In|To|For|From|With|At|On)(?= )/g, (w) => w.toLowerCase());
}

/** Markdown to plain text: line breaks where Markdown shows them, "•" lists, "·" between table cells. */
export function markdownToText(md: string): string {
  const out: string[] = [];
  let joinable = false; // the last line is a paragraph or list item that the next plain line continues
  for (const raw of md.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').split('\n')) {
    const line = raw.trim();
    const hardBreak = / {2,}$/.test(raw);
    const item = raw.match(/^( *)(?:[-*]|(\d+\.)) +(.*)$/);
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      out.push('');
      joinable = false;
    } else if (line.startsWith('|')) {
      if (!/^[|:\-\s]+$/.test(line)) out.push(line.split('|').map((c) => c.trim()).filter(Boolean).join(' · '));
      joinable = false;
    } else if (item) {
      out.push(`${'\u2003'.repeat(Math.floor(item[1].length / 2))}${item[2] ?? '•'} ${item[3].trim()}`);
      joinable = !hardBreak;
    } else {
      const text = line.replace(/^#+\s*/, '');
      if (joinable && text === line) out[out.length - 1] += ` ${text}`;
      else out.push(text);
      joinable = text === line && !hardBreak;
    }
  }
  return out.join('\n')
    .replace(/<\/?[a-z]+>/gi, '')
    .replaceAll('**', '')
    .replace(/(^|[\s(])\*(?=\S)([^*\n]*[^*\s])\*(?=$|[\s.,;:)])/gm, '$1$2')
    .replace(/(^|[\s(])_(?=\S)([^_\n]*[^_\s])_(?=$|[\s.,;:)])/gm, '$1$2')
    .replace(/[ \u00a0]+/g, ' ')
    .replace(/ +$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const RULE_NAMES: [RegExp, string][] = [
  [/^(\d" ?)?Dev(?:astating)? ?(\d+)$/i, '$1Devastating $2'],
  [/^(Minimum )?Rng ?(\d+)"?$/i, '$1Range $2"'],
  [/^Blast ?(\d+)"?$/i, 'Blast $1"'],
  [/^Tor(?:rent)? ?(\d+)"?$/i, 'Torrent $1"'],
  [/^PrcCrit ?(\d+)$/i, 'Piercing Crits $1'],
  [/^Prc ?(\d+)$/i, 'Piercing $1'],
  [/^Acc(?:urate)? ?(\d+)$/i, 'Accurate $1'],
  [/^Lim(?:ited)? ?(\d+)$/i, 'Limited $1'],
  [/^Lethal ?(\d)\+?$/i, 'Lethal $1+'],
  [/^(?:Hvy|Heavy) ?\(Repos(?:ition)?(?: ?only)?\)$/i, 'Heavy (Reposition only)'],
  [/^(?:Hvy|Heavy) ?\(Dash(?: ?only)?\)$/i, 'Heavy (Dash only)'],
  [/^Hvy$/i, 'Heavy'], [/^Lim$/i, 'Limited'], [/^Rnd$|^Rend$/i, 'Rending'], [/^Sat$/i, 'Saturate'], [/^Bal$/i, 'Balanced'],
  [/^Sev$/i, 'Severe'], [/^Sil$/i, 'Silent'], [/^Psychic$/i, 'Psychic'],
];

/** 'Rng 8", PrcCrit1, *Poison' -> ['Range 8"', 'Piercing Crits 1', 'Poison*'] */
export function weaponRules(wr: string): string[] {
  if (/^\w+: /.test(wr)) return [wr.trim()]; // a sentence, not a list
  return wr.split(',').map((r) => r.trim()).filter(Boolean).map((r) => {
    const own = r.includes('*'); // explained by a rule of that name on the datacard
    const bare = r.replaceAll('*', '').trim();
    const known = RULE_NAMES.find(([re]) => re.test(bare));
    return (known ? bare.replace(...known) : bare) + (own ? '*' : '');
  });
}

function profile(p: Omit<Profile, 'wepId'>): Kt24WeaponProfile {
  const [dmg, crit] = p.DMG.split('/');
  // "*" or "-" in place of the damage. Beside a dash for the Atk the dash needs no mark: the card draws both by itself
  const mark = n(p.ATK) && !/\d/.test(p.DMG) ? p.DMG.trim() : '';
  return { name: p.profileName.trim() || undefined, atk: n(p.ATK), hit: n(p.HIT), dmg: n(dmg), crit: n(crit ?? dmg), wr: weaponRules(p.WR), ...(mark && { dmgText: mark }) };
}

function weaponType(type: string, wr: string): 'ranged' | 'melee' {
  return type === 'M' || (type === 'P' && !/Rng|Range/i.test(wr)) ? 'melee' : 'ranged';
}

function equipment(e: Equipment, category: string): EquipmentItem<Kt24WeaponProfile> {
  // "ADDWEP:Name|R|ATK|HIT|DMG|rules": shown as a weapon, so its table is left out of the text
  const [wepName, type, ATK, HIT, DMG, WR = ''] = e.effects?.startsWith('ADDWEP:') ? e.effects.slice(7).split('|') : [];
  const text = wepName ? e.description.replace(/\r\n?/g, '\n').replace(/^ *\|.*$/gm, '') : e.description;
  return {
    id: e.eqId, name: name(e.eqName), text: markdownToText(text), category,
    weapon: wepName
      ? { id: `${e.eqId}-W`, name: name(wepName), type: weaponType(type, WR), profiles: [profile({ profileName: '', ATK, HIT, DMG, WR })] }
      : undefined,
  };
}

function groupBy<T>(items: T[], key: (x: T) => string): (k: string) => T[] {
  const m = new Map<string, T[]>();
  for (const x of items) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return (k) => m.get(k) ?? [];
}

/** In vjosset's list, but not KT24 weapon rules. */
const NOT_KT24 = /^(Armor Piercing|Mortal Wounds)/;

/** His short explanations, once per rule. */
function explanations(rules: KtdashSeed['weaponrules'] = []): DataPack['weaponRules'] {
  const byName = new Map(rules.filter((r) => !NOT_KT24.test(r.ruleName)).map((r) => [r.ruleName, markdownToText(r.description)]));
  return byName.size ? [...byName].map(([rule, text]) => ({ name: rule, text })) : undefined;
}

const OPTION_GROUPS: Record<string, string> = { '[CT]': 'Chapter Tactic:', '[BOT]': 'Boon of Tzeentch:' };

export function convertKtdash24(seed: KtdashSeed, universal: Equipment[]): Pick<DataPack, 'factions' | 'teams' | 'universalEquipment' | 'weaponRules'> {
  const opsOf = groupBy(seed.optypes, (o) => o.killteamId);
  const weaponsOf = groupBy(seed.weapons, (w) => w.opTypeId);
  const profilesOf = groupBy(seed.weaponprofiles, (p) => p.wepId);
  const abilitiesOf = groupBy(seed.abilities, (a) => a.opTypeId);
  const optionsOf = groupBy(seed.options, (o) => o.opTypeId);
  const ploysOf = groupBy(seed.ploys, (p) => p.killteamId);
  const equipmentOf = groupBy(seed.equipments, (e) => e.killteamId ?? '');

  const rule = (a: Ability): RuleText => ({
    id: a.abilityId,
    name: a.abilityName.startsWith('*') ? `${name(a.abilityName.slice(1))}*` : name(a.abilityName),
    text: markdownToText(a.description),
    kind: a.isFactionRule ? 'rule' : a.AP === null ? 'ability' : 'action',
    ap: a.AP ?? undefined,
  });
  const option = (o: Option): OperativeOption => ({
    id: o.optionId,
    name: name(o.optionName.replace(/^\[\w+\]/, (g) => OPTION_GROUPS[g] ?? g)),
    text: markdownToText(o.description),
    wounds: n(o.effects?.match(/^W\|\+(\d+)$/)?.[1]) || undefined,
  });
  const operative = (o: OpType): Kt24Operative => {
    const keywords = o.keywords.split(',').map((k) => k.trim()).filter(Boolean);
    const rules = abilitiesOf(o.opTypeId).map(rule);
    const options = optionsOf(o.opTypeId).map(option);
    const weapons = weaponsOf(o.opTypeId).map((w): Weapon<Kt24WeaponProfile> => {
      const profiles = profilesOf(w.wepId);
      return { id: w.wepId, name: name(w.wepName), type: weaponType(w.wepType, profiles[0]?.WR ?? ''), profiles: profiles.map(profile), isDefault: w.isDefault };
    });
    return {
      id: o.opTypeId, name: name(o.opTypeName),
      stats: { APL: o.APL, move: n(o.MOVE), save: n(o.SAVE), wounds: o.WOUNDS },
      keywords, weapons,
      // Own abilities first, the faction rules shared by the kill team after them
      abilities: uniqueIds([...rules.filter((r) => r.kind !== 'rule'), ...rules.filter((r) => r.kind === 'rule')]),
      options: options.length ? options : undefined,
      isLeader: keywords.includes('LEADER'),
      baseSize: o.basesize || undefined,
    };
  };

  const teams = seed.killteams.filter((k) => k.isPublished !== false && opsOf(k.killteamId).length).map((k): Kt24Team => {
    const operatives = opsOf(k.killteamId).map(operative);
    const rules = new Map<string, RuleText>();
    for (const r of operatives.flatMap((o) => o.abilities)) {
      if (r.kind === 'rule' && !rules.has(`${r.name}\n${r.text}`)) rules.set(`${r.name}\n${r.text}`, { ...r, id: slug(r.name) });
    }
    return {
      id: k.killteamId, edition: 'kt24', factionId: k.factionId, name: name(k.killteamName),
      keyword: operatives[0].keywords[0],
      archetypes: k.archetypes.split('/').map((a) => a.trim().replace(' And ', ' & ')).filter(Boolean),
      composition: markdownToText(k.composition) || undefined,
      description: markdownToText(k.description ?? '') || undefined,
      operatives,
      ploys: ploysOf(k.killteamId).map((p) => ({
        id: p.ployId, name: name(p.ployName), kind: p.ployType === 'S' ? 'strategy' as const : 'firefight' as const, cp: 1, text: markdownToText(p.description),
      })),
      equipment: equipmentOf(k.killteamId).map((e) => equipment(e, 'Faction Equipment')),
      rules: uniqueIds([...rules.values()]),
    };
  });
  return {
    factions: seed.factions.filter((f) => teams.some((t) => t.factionId === f.factionId)).map((f) => ({
      id: f.factionId, name: name(f.factionName), description: markdownToText(f.description ?? '') || undefined,
    })),
    teams,
    universalEquipment: universal.map((e) => equipment(e, 'Universal Equipment')),
    weaponRules: explanations(seed.weaponrules),
  };
}

/** Date of the last data update, from the clone's history. */
function dataDate(repo: string): string {
  try {
    return execFileSync('git', ['-C', repo, 'log', '-1', '--format=%cs', '--', 'prisma/seed-data.json'], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

export function importKtdash24(dir: string): DataPack {
  const repo = join(dir, 'ktdash-v4-public');
  const seed = JSON.parse(readFileSync(join(repo, 'prisma', 'seed-data.json'), 'utf8')) as KtdashSeed;
  const dataset = JSON.parse(readFileSync(join(dir, 'killteamjson', 'kt24_v4.json'), 'utf8')) as { equipments: Equipment[] }[];
  const universal = dataset[0].equipments.filter((e) => !e.killteamId);
  const date = dataDate(repo);
  return {
    id: 'kt24-ktdash', edition: 'kt24', schemaVersion: DATA_SCHEMA_VERSION, title: 'Kill Team 2024 (KTDash)',
    source: {
      kind: 'ktdash', label: `KTDash by vjosset${date && `, data of ${date}`}`, url: 'https://ktdash.app',
      importedAt: new Date().toISOString(), files: ['ktdash-v4-public/prisma/seed-data.json', 'killteamjson/kt24_v4.json'],
    },
    ...convertKtdash24(seed, universal),
  };
}
