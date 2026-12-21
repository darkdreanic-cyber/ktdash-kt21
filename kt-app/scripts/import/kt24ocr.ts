// Kill Team 2024 importer for draft JSON produced by tools/kt24_ocr.py from your printed-deck PDFs.
// OCR is imperfect: every team and operative is flagged needsReview and should be checked in the app.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type {
  DataPack, EquipmentItem, Faction, Kt24Operative, Kt24Team, Kt24WeaponProfile, Ploy, RuleText, Weapon,
} from '../../src/core/types.ts';
import { DATA_SCHEMA_VERSION } from '../../src/core/types.ts';
import { slug, uniqueIds } from '../../src/core/ids.ts';

interface OcrWeapon { name: string; type: 'ranged' | 'melee'; atk: number; hit: number; dmg: [number, number]; wr: string[] }
interface OcrBlock { kind: 'ability' | 'action'; name: string; text: string; ap?: number }
interface OcrDatacard {
  kind: 'datacard'; page: number; name: string;
  stats: { apl: number | null; move: number | null; save: number | null; wounds: number | null };
  weapons: OcrWeapon[]; blocks: OcrBlock[]; keywords: string[]; baseSize: number | null;
}
interface OcrCard { kind: 'card'; page: number; header: string; title: string; text: string }
interface OcrCover { kind: 'cover'; page: number; text: string }
interface OcrFile { team: string; group?: string; cards: (OcrDatacard | OcrCard | OcrCover | { kind: 'error' })[] }

const GROUP_FACTIONS: Record<string, string> = {
  aeldari: 'Aeldari', astartes: 'Adeptus Astartes', chaos: 'Chaos', imperium: 'Imperium', xenos: 'Xenos',
};
const ARCHETYPES: [RegExp, string][] = [
  [/INF\w*TRATION/i, 'Infiltration'], [/RECON/i, 'Recon'], [/SECUR\w*/i, 'Security'], [/SEEK\s*&?\s*(AND\s*)?DEST\w*/i, 'Seek & Destroy'],
];

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-'(])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase()).replace(/\bAp\b/g, 'AP');
}

function mostCommon(values: string[]): string | undefined {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * Team keyword: group near-identical OCR spellings, take the group with most votes, then pick the
 * spelling that is both common and closest to the team name (e.g. "ANGEL OF DEATH" over "ANGEL GF DEATHS").
 */
function pickKeyword(dcs: OcrDatacard[], team: string): string {
  const votes = dcs.map((d) => d.keywords[0]).filter((k): k is string => !!k && k.length > 2);
  if (!votes.length) return team.toUpperCase();
  const teamUpper = team.toUpperCase();
  const counts = new Map<string, number>();
  for (const v of votes) counts.set(v, (counts.get(v) ?? 0) + 1);
  const clusters: string[][] = [];
  for (const k of counts.keys()) {
    const c = clusters.find((cl) => cl.some((x) => levenshtein(x, k) <= 3));
    if (c) c.push(k);
    else clusters.push([k]);
  }
  const total = (cl: string[]) => cl.reduce((a, k) => a + (counts.get(k) ?? 0), 0);
  const best = clusters.sort((a, b) => total(b) - total(a))[0];
  const score = (k: string) => (counts.get(k) ?? 0) - 1.5 * Math.min(levenshtein(k, teamUpper), 6);
  return best.sort((a, b) => score(b) - score(a))[0];
}

function fixToken(token: string, canon: string[]): string {
  for (const c of canon) if (token !== c && token.length > 3 && levenshtein(token, c) <= 2) return c;
  return token;
}

function cleanText(t: string): string {
  return t
    .replace(/[®©]|@(?=\s|,|$)/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

/** Fix common misreads of standard weapon rules. Anything that can't be told for sure is kept as read. */
export function cleanWeaponRules(rules: string[]): string[] {
  return rules
    .map((r) => cleanText(r)
      .replace(/^Ranges"/, 'Range 8"')
      .replace(/^(Accurate|Blast|Devastating|Lethal|Limited|Piercing|Range|Torrent)(?=\d)/, '$1 ')
      .replace(/(\d"|\*)\s*[!:=']+$/, '$1')
      .replace(/^((?:Range|Blast|Torrent) \d+)'?$/, '$1"')
      .replace(/([a-z])'$/, '$1*')
      .replace('(Dash Only)', '(Dash only)'))
    .filter((r) => /[a-z]/i.test(r));
}

function cleanComposition(text: string): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out: string[] = [];
  for (let l of lines) {
    if (/^KILL TEAM$/i.test(l) || /ARCHETYPES?/i.test(l) || /^OPERATIVES$/i.test(l)) continue;
    if (out.length === 0 && /^[A-Z' \-]+$/.test(l)) continue; // team name heading
    l = l.replace(/[®©]|@/g, '').replace(/^(?:N[.y]?|»|>|\|)\s+(?=\d)/, '');
    l = l.replace(/^(?:°|e|«|\*?•)\s+(?=[A-Z])/, '• ').replace(/\s+(?:°|e|«)\s+(?=[A-Z]{2})/g, '\n• ');
    out.push(l);
  }
  return out.join('\n').replace(/\n(?!•|\d|\*|Other|These)/g, ' ').replace(/ {2,}/g, ' ').trim();
}

function archetypesOf(text: string): string[] {
  const line = text.split('\n').find((l) => /ARCHETYPE/i.test(l)) ?? '';
  return ARCHETYPES.filter(([re]) => re.test(line)).map(([, name]) => name);
}

function groupWeapons(ws: OcrWeapon[]): Weapon<Kt24WeaponProfile>[] {
  const out: Weapon<Kt24WeaponProfile>[] = [];
  for (const w of ws) {
    const m = w.name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    const base = cleanText(m ? m[1] : w.name);
    const profileName = m ? m[2] : undefined;
    const p: Kt24WeaponProfile = { name: profileName, atk: w.atk, hit: w.hit, dmg: w.dmg[0], crit: w.dmg[1], wr: cleanWeaponRules(w.wr) };
    const existing = out.find((x) => x.name.toLowerCase() === base.toLowerCase() && x.type === w.type);
    if (existing) existing.profiles.push(p); // also when OCR lost the profile name
    else out.push({ id: slug(w.name), name: base || w.name, type: w.type, profiles: [p], isDefault: true });
  }
  return uniqueIds(out);
}

function statsNote(s: OcrDatacard['stats']): string | undefined {
  const bad: string[] = [];
  if (!s.apl || s.apl < 1 || s.apl > 4) bad.push('APL');
  if (!s.move || s.move < 3 || s.move > 14) bad.push('Move');
  if (!s.save || s.save < 2 || s.save > 6) bad.push('Save');
  if (!s.wounds || s.wounds < 1 || s.wounds > 40) bad.push('Wounds');
  return bad.length ? `Check ${bad.join(', ')} (OCR could not read it reliably).` : undefined;
}

function equipmentWeapon(text: string): Weapon<Kt24WeaponProfile> | undefined {
  const lines = text.split('\n').map((l) => l.trim());
  const h = lines.findIndex((l) => /^NAME\s+ATK/i.test(l));
  if (h < 0) return undefined;
  const row = lines[h + 1]?.replace(/^[^A-Za-z]{1,4}\s+/, '');
  const m = row?.match(/^(.+?)\s+(\d+)\s+(\d)\s*\+\s+(\d+)\s*\/\s*(\d+)\s*(.*)$/);
  if (!m) return undefined;
  let wr = m[6];
  const wrIdx = lines.findIndex((l, i) => i > h && /^WR$/i.test(l));
  if (!wr && wrIdx > 0) wr = lines.slice(wrIdx + 1).join(' ');
  return {
    id: slug(m[1]), name: cleanText(m[1]), type: /range/i.test(wr) ? 'ranged' : 'melee', isDefault: false,
    profiles: [{ atk: Number(m[2]), hit: Number(m[3]), dmg: Number(m[4]), crit: Number(m[5]), wr: cleanWeaponRules(wr.split(/,\s*/)) }],
  };
}

export function convertOcrTeam(f: OcrFile): Kt24Team {
  const dcs = f.cards.filter((c): c is OcrDatacard => c.kind === 'datacard');
  const cards = f.cards.filter((c): c is OcrCard => c.kind === 'card');
  const cover = f.cards.find((c): c is OcrCover => c.kind === 'cover');
  const keyword = pickKeyword(dcs, f.team);
  const canon = keyword.split(/\s+/);
  const operatives: Kt24Operative[] = [];
  for (const d of dcs) {
    let tokens = d.name.split(/\s+/).filter(Boolean).map((t) => fixToken(t, canon));
    while (tokens.length > 1 && /^(\d+|[A-Z]{1,2})$/.test(tokens[tokens.length - 1])) tokens.pop();
    // Replace an OCR-garbled team keyword at the start of the name (e.g. "ANGEL GF DEATHS" -> keyword).
    for (const n of [canon.length, canon.length + 1, canon.length - 1]) {
      if (n > 0 && n < tokens.length && levenshtein(tokens.slice(0, n).join(' '), keyword) <= 3) {
        tokens = [...canon, ...tokens.slice(n)];
        break;
      }
    }
    let name = tokens.filter((t, i) => t !== tokens[i - 1]).join(' ').trim();
    const kws = d.keywords.map((k, i) => (i === 0 && levenshtein(k, keyword) <= 2 ? keyword : k));
    // Only rebuild names OCR clearly failed on (empty or one word); real names often differ from the team keyword.
    const typ = kws.filter((k) => k !== 'LEADER').at(-1);
    if (kws.length > 1 && typ && typ !== keyword && name.split(' ').filter(Boolean).length < 2) {
      const words = [...canon, ...typ.split(' ')];
      name = words.filter((t, i) => t !== words[i - 1]).join(' ');
    }
    const abilities: RuleText[] = d.blocks
      .filter((b) => b.text || b.name)
      .map((b, i) => ({ id: `${slug(b.name || 'rule')}-${i}`, name: cleanText(b.name), text: cleanText(b.text), kind: b.kind, ap: b.ap }));
    const nm = titleCase(name || 'Unknown operative');
    if (!d.weapons.length) {
      // Back of a two-sided card: attach to the matching (or previous) operative.
      const target = operatives.find((o) => o.name.toLowerCase() === nm.toLowerCase()) ?? operatives.at(-1);
      if (target) target.abilities.push(...abilities);
      continue;
    }
    if (operatives.some((o) => o.name === nm)) continue;
    const note = statsNote(d.stats);
    operatives.push({
      id: slug(nm),
      name: nm,
      stats: { APL: d.stats.apl ?? 0, move: d.stats.move ?? 0, save: d.stats.save ?? 0, wounds: d.stats.wounds ?? 0 },
      keywords: kws,
      weapons: groupWeapons(d.weapons),
      abilities,
      isLeader: kws.includes('LEADER'),
      baseSize: d.baseSize ?? undefined,
      needsReview: true,
      notes: note,
    });
  }
  const ploys: Ploy[] = [];
  const equipment: EquipmentItem<Kt24WeaponProfile>[] = [];
  const rules: RuleText[] = [];
  for (const c of cards) {
    const header = c.header.toUpperCase();
    const lines = c.text.split('\n').map(cleanText).filter(Boolean);
    const title = titleCase(cleanText(c.title));
    // No title was read: the first line is rules text, so keep it there and say the name is missing. The id still
    // comes from that line, so rosters made with an earlier import keep their picks.
    const id = slug(title || titleCase(lines[0] ?? 'Untitled'));
    const name = title || `Name not read: “${(lines[0] ?? 'blank card').slice(0, 45)}…”`;
    const text = lines.join('\n');
    if (/STRATEGY PLOY/.test(header)) ploys.push({ id: `S-${id}`, name, kind: 'strategy', cp: 1, text, needsReview: true });
    else if (/FIREFIGHT PLOY/.test(header)) ploys.push({ id: `F-${id}`, name, kind: 'firefight', cp: 1, text, needsReview: true });
    else if (/EQUIPMENT/.test(header)) equipment.push({ id, name, text, category: 'Faction Equipment', weapon: equipmentWeapon(c.text), needsReview: true });
    else if (/FACTION RULE|RULE/.test(header)) rules.push({ id, name, text, kind: 'rule' });
  }
  return {
    id: slug(f.team),
    edition: 'kt24',
    factionId: f.group ?? 'unknown',
    name: f.team,
    keyword,
    archetypes: cover ? archetypesOf(cover.text) : [],
    composition: cover ? cleanComposition(cover.text) : undefined,
    operatives: operatives.map((o) => ({ ...o, abilities: uniqueIds(o.abilities) })),
    ploys: uniqueIds(ploys),
    equipment: uniqueIds(equipment),
    rules: uniqueIds(rules),
    needsReview: true,
  };
}

export function importKt24Ocr(dir: string): DataPack {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const teams: Kt24Team[] = [];
  const groups = new Set<string>();
  for (const file of files) {
    const f = JSON.parse(readFileSync(join(dir, file), 'utf8')) as OcrFile;
    if (!f.team || !Array.isArray(f.cards)) continue;
    const t = convertOcrTeam(f);
    if (!t.operatives.length) continue;
    groups.add(t.factionId);
    teams.push(t);
  }
  const factions: Faction[] = [...groups].map((g) => ({ id: g, name: GROUP_FACTIONS[g] ?? titleCase(g) })).sort((a, b) => a.name.localeCompare(b.name));
  return {
    id: 'kt24-ocr', edition: 'kt24', schemaVersion: DATA_SCHEMA_VERSION, title: 'Kill Team 2024 (read from your card PDFs)',
    source: { kind: 'ocr', label: 'OCR of printed deck PDFs — review before relying on it', importedAt: new Date().toISOString(), files },
    factions, teams,
  };
}
