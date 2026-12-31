// KTDash's own Kill Team 2021 data file (data/kt21.js, `window.KT21DATA = {...}`) as a data pack: for the importer, and for the
// dice calculator on the published site, where KT21 stays on KTDash's pages.
//
// Left out on purpose (tests/kt21-data.test.ts fails when the file has a field that is neither read nor listed here):
// - basesize: 32 for all 540 operatives, from a Kroot Hound to a Custodian Guard: a filler, not a fact.
// - lore of operatives and fire teams (their `description`): no page of KTDash shows it. That of kill teams and factions is read.
// - opseq, wepseq, eqseq, tacopseq and the seq of factions and fire teams: the pages use the order of the lists, and so does this.
//   opseq even contradicts it in places. A Tac Op's number ("Security 3") is its place among the team's Tac Ops of that archetype.
// - oldW: the Wounds of a corrected card on 23 December 2026, for rosters saved before that day (settleWounds in ../js/app.js). The app
//   has no such rosters: a game in progress does not move into it (M34).
// - captures, bookOrder: about how the file was made.
// - setaside: the names of kill teams taken off the site for now (kt21-set-aside.json), for the old roster list. The app has none of them.
// - edition: always kt21. ploytype: the list a ploy is in says it. profileid: nothing refers to it. eqvar3, eqvar4: always empty.
// Equipment goes by its eqcategory: Battle Honours, Battle Scars and Rare Equipment to `campaign` (a team's own to the team, the shared
// ones once to the pack), the shared "Universal Equipment", which has Kill Team 2024 rules, to `unlisted`, the rest to the team's `equipment`.
import type {
  DataPack, EquipmentItem, Faction, Kt21Operative, Kt21Stats, Kt21Team, Kt21WeaponProfile, Ploy, RuleText, TacOp, Weapon,
} from '../core/types.ts';
import { DATA_SCHEMA_VERSION } from '../core/types.ts';
import { uniqueIds } from '../core/ids.ts';
import { parseMove } from '../rulesets/kt21/gauges.ts';
import { splitRules } from '../rulesets/kt21/weapons.ts';
import { decodeEntities } from '../core/text.ts';

type Raw = Record<string, any>;

/** A break, a list or an entry of one, or another block of the file's HTML. (`</br>` is a break to a browser.) */
const LAYOUT = /<(\/?)(br|hr|ul|ol|li|p|div|h\d)\b[^>]*>/i;
const RAISED: Record<string, string> = { 1: '¹', 2: '²', 3: '³' };

/**
 * The file's HTML as plain lines, laid out as a browser does it: a line break of the source is a space, and only tags end a line.
 * An entry of a list begins with "• ", and every line of a list inside a list with one tab for each list around it: richText
 * (ui/components/ui.tsx) draws the tabs as a step to the right. No text of the other editions has a tab.
 */
export function htmlToText(html: string | undefined): string {
  if (!html) return '';
  const lines: string[] = [];
  let depth = 0;
  let words = '';
  let dot = '';
  const endLine = () => {
    const line = decodeEntities(words.replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').trim();
    words = '';
    if (!line) return false;
    lines.push('\t'.repeat(Math.max(depth - 1, 0)) + dot + line);
    dot = '';
    return true;
  };
  const parts = html
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/<sup>([123])<\/sup>/gi, (_, digit: string) => RAISED[digit])
    .split(LAYOUT);
  // The words, then by turns: the slash of an end tag, the tag's name, the words after it
  words = parts[0];
  for (let i = 1; i < parts.length; i += 3) {
    const [slash, name] = [parts[i], parts[i + 1].toLowerCase()];
    const ended = endLine();
    if (name === 'br' && !ended) lines.push('');
    if (name === 'li') dot = slash ? '' : '• ';
    if (name === 'ul' || name === 'ol') {
      depth = Math.max(depth + (slash ? -1 : 1), 0);
      dot = '';
      if (!depth) lines.push(''); // the space under a list
    }
    words = parts[i + 2];
  }
  endLine();
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** A table with the line breaks before it: to its end tag, or to the end of the text when it has none. */
const TABLE = /(?:\s|<br\s*\/?>)*<table\b[\s\S]*?(?:<\/table>|$)/gi;
const encode = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isRulesHead = (cells: string[]) => cells.length === 1 && /^special rules$/i.test(cells[0]);
const textLine = (html: string) => htmlToText(html).replace(/\s+/g, ' ');

/** One row of a weapon table, as printed. */
interface TableWeapon { A: string; hit: string; D: string; rules: string }

/**
 * A table of a rules text as lines, and its weapons when it is a weapon table (header Name, A, BS or WS or both, D).
 * The file's end tags can't be trusted: a row runs to the next <tr>, a cell to the next tag of a table, closed or not.
 */
function readTable(html: string): { lines: string[]; weapons?: TableWeapon[] } {
  const rows = html.split(/<tr\b/i).slice(1)
    .map((row) => row.split(/<t[hd]\b[^>]*>/i).slice(1).map((cell) => textLine(cell.split(/<\/?t(?:able|body|r|h|d)\b/i)[0])))
    .filter((cells) => cells.some(Boolean));
  const plain = (cells: string[]) => cells.filter(Boolean).join(' - ');
  const [name, attacks, hitLabel, damage, rulesLabel] = rows[0] ?? [];
  if (name !== 'Name' || attacks !== 'A' || !/^(BS|WS|BS\/WS)$/.test(hitLabel) || damage !== 'D') return { lines: rows.map(plain) };

  const at = rows.findIndex(isRulesHead);
  const shared = at < 0 ? '' : plain(rows[at + 1] ?? []);
  const weapons: TableWeapon[] = [];
  const lines = rows.slice(1).filter((_, i) => at < 0 || (i + 1 !== at && i + 1 !== at + 1)).map((cells) => {
    if (cells.length < 4) return plain(cells); // the name of a weapon whose profiles follow
    const [weaponName, A, hit, D, own] = cells;
    const rules = (rulesLabel === 'SR' && own) || shared;
    weapons.push({ A, hit, D, rules });
    return `${weaponName}: A ${A}, ${hitLabel} ${hit}, D ${D}${rules ? `. ${rules}` : ''}`;
  });
  return { lines, weapons };
}

/** The short names of rules that parseKt21Rules (rulesets/kt21/weapons.ts) takes for the long ones too. */
const LONG_RULE: Record<string, string> = { lim: 'limited', ind: 'indirect', bal: 'balanced' };

function sameRules(a: string, b: string): boolean {
  const [x, y] = [a, b].map((rules) => new Set(rules.split(',')
    .map((r) => r.replace(/\s/g, '').replace(/^\*|\*$/g, '').toLowerCase()).filter(Boolean).map((r) => LONG_RULE[r] ?? r)));
  return x.size === y.size && [...x].every((r) => y.has(r));
}

/** Whether the tables of an item say what its own weapon says. Names are not compared. */
function sameWeapon(rows: TableWeapon[], profiles: Raw[]): boolean {
  const same = (a: string, b: unknown) => a === String(b ?? '').trim();
  return rows.length === profiles.length && rows.every((r, i) => {
    const p = profiles[i];
    return same(r.A, p.A) && same(r.hit, p.BS) && same(r.D, p.D) && sameRules(r.rules, String(p.SR ?? ''));
  });
}

/** What the file prints bold: strong and b, and its headings h2 to h5. None is inside a table. */
const BOLD = /<(strong|b|h[2-5])\b[^>]*>([\s\S]*?)<\/\1>/gi;
const LINE_BREAK = /(\n|<br\s*\/?>)/i;

/**
 * The bold words and headings of a text between pairs of `**`, as boldParts (core/text.ts) reads them: a pair on one line, no
 * space just inside it. The file often closes bold after a line break: every line of the words gets its own pair, and spaces
 * and breaks keep their place. A heading starts a line, and keeps its end tag, which htmlToText turns into the break after it.
 */
function marked(html: string): string {
  return html.replace(BOLD, (_, tag: string, inner: string) => {
    const lines = inner.split(LINE_BREAK).map((part, i) => (i % 2 ? part : part.replace(/\S(?:[\s\S]*\S)?/, '**$&**'))).join('');
    return /^h/i.test(tag) ? `<br/>${lines}</${tag}>` : lines;
  });
}

/**
 * A rules text of the file as plain words. A table becomes lines: one per weapon ("Slugga: A 4, BS 5+, D 3/4. Rng [PENT]"),
 * or one per row, its cells joined with " - ". `weapon` is the item's own weapon, which the page draws below the text:
 * tables that say the same are left out, tables that differ stay. Headings and bold words stand between pairs of `**` (see `marked`).
 */
function rulesText(html: string | undefined, weapon?: Raw): string {
  const clean = marked((html ?? '')
    .replace(/[ \t\r\n]+/g, ' ') // a line break of the source is a space, inside bold words too
    .replace(/&nbsp;/g, ' ')
    .replace(/<br\/(?=\s*<)/gi, '<br/>') // one lacks its end
    .replace(/<([A-Z][A-Z' -]*)>/g, '&lt;$1&gt;')); // a keyword such as <MARK OF CHAOS>: the file's HTML is all in small letters
  const tables = (clean.match(TABLE) ?? []).map(readTable);
  const drawn = !!weapon && tables.length > 0 && tables.every((t) => t.weapons)
    && sameWeapon(tables.flatMap((t) => t.weapons!), weapon.profiles ?? []);
  let i = 0;
  return htmlToText(clean.replace(TABLE, () => {
    const { lines } = tables[i++];
    return drawn ? '<br/>' : `<br/>${lines.map(encode).join('<br/>')}<br/>`;
  }));
}

function n(v: unknown): number {
  const m = String(v ?? '').match(/-?\d+/);
  return m ? Number(m[0]) : 0;
}

const isDash = (v: unknown) => String(v ?? '').trim() === '-';

/** The text of a cost that a number can't hold, e.g. "2/3" or "0+". */
function unlessNumber(v: unknown): string | undefined {
  const s = String(v ?? '').trim();
  return s && !/^\d+$/.test(s) ? s : undefined;
}

const STATS = ['M', 'APL', 'GA', 'DF', 'SV', 'W'] as const;

function stats(op: Raw): Kt21Stats {
  const mv = parseMove(String(op.M ?? ''));
  const blank = STATS.filter((k) => isDash(op[k]));
  return {
    M: mv.inches, mShape: mv.shape, mCount: mv.count, APL: n(op.APL), GA: n(op.GA), DF: n(op.DF), SV: n(op.SV), W: n(op.W),
    ...(blank.length ? { blank } : {}),
  };
}

function profile(p: Raw): Kt21WeaponProfile {
  const [d, dc] = String(p.D ?? '0/0').split('/');
  const blank = ([['A', p.A], ['hit', p.BS], ['D', p.D]] as const).filter(([, v]) => isDash(v)).map(([k]) => k);
  const bs = String(p.BS ?? '').trim();
  return {
    name: p.name || undefined, A: n(p.A), hit: n(p.BS), D: n(d), DC: n(dc || d), SR: splitRules(String(p.SR ?? '')),
    ...(blank.length ? { blank } : {}),
    ...(bs && !isDash(bs) && !/\d/.test(bs) ? { hitText: bs } : {}),
  };
}

const KINDS: Record<string, Weapon<unknown>['kind']> = { E: 'equipment', P: 'psychic' };

function weapon(w: Raw): Weapon<Kt21WeaponProfile> {
  return {
    id: String(w.wepid),
    name: String(w.wepname),
    type: w.weptype === 'M' ? 'melee' : 'ranged',
    kind: KINDS[w.weptype],
    profiles: (w.profiles ?? []).map(profile),
    isDefault: w.isdefault === 1 || w.isdefault === '1' || w.isselected === true,
  };
}

function effect(e: Raw): EquipmentItem['effect'] {
  if (!e.eqtype) return undefined;
  const type = String(e.eqtype) === 'Abiity' ? 'Ability' : String(e.eqtype); // misspelt once in the file
  return { type, target: e.eqvar1 || undefined, change: e.eqvar2 || undefined };
}

/** The category of the shared items that have Kill Team 2024 rules. */
const UNLISTED = 'Universal Equipment';

function equipmentItem(e: Raw): EquipmentItem<Kt21WeaponProfile> {
  return {
    id: String(e.eqid),
    name: String(e.eqname),
    // The unlisted items keep their tables whatever their weapon says
    text: rulesText(e.eqdescription, e.eqcategory === UNLISTED ? undefined : e.weapon),
    cost: n(e.eqpts),
    costText: unlessNumber(e.eqpts),
    category: e.eqcategory || 'Equipment',
    weapon: e.weapon ? weapon(e.weapon) : undefined,
    effect: effect(e),
  };
}

/** For campaigns, not for a single game. */
const isCampaign = (e: EquipmentItem) => ['Battle Honour', 'Battle Scar', 'Rare Equipment'].includes(e.category!);

/**
 * Whether an operative may take an item: the rule of the old roster editor (KTOffer.mayTake in js/app.js).
 * A list of operatives ("fireteamid/opid") decides alone; without one, the item's own two fields do.
 */
function mayTake(e: Raw, fireteamid: string, opid: string): boolean {
  if (e.onlyfor?.length) return e.onlyfor.includes(`${fireteamid}/${opid}`);
  return (e.fireteamid === fireteamid && (e.opid === opid || e.opid === '')) || (e.fireteamid === '' && e.opid === '');
}

function ploy(p: Raw, kind: 'strategic' | 'tactical'): Ploy {
  return {
    id: `${kind === 'strategic' ? 'S' : 'T'}-${p.ployid}`, name: String(p.ployname), kind,
    cp: n(p.CP), cpText: unlessNumber(p.CP), text: rulesText(p.description),
  };
}

export function parseKt21Data(src: string): Raw {
  const start = src.indexOf('{');
  const end = src.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('no JSON object found');
  return JSON.parse(src.slice(start, end + 1));
}

export function convertKtdash21(d: Raw, files: string[] = []): DataPack {
  const pictures = new Set<string>(d.portraits ?? []);
  const portrait = (...ids: unknown[]) => {
    const p = ids.join('/');
    return pictures.has(p) ? `${d.portraitRenames?.[p] ?? p}.jpg` : undefined;
  };
  const tacops: Record<string, Raw> = d.tacops ?? {};
  const factions: Faction[] = (d.factions ?? []).map((f: Raw) => ({
    id: String(f.factionid), name: String(f.factionname), description: htmlToText(f.description) || undefined, portrait: portrait(f.factionid, f.factionid),
  }));
  const teams: Kt21Team[] = [];
  for (const kt of d.killteams ?? []) {
    const fireteams = (kt.fireteams ?? []) as Raw[];
    const operatives: Kt21Operative[] = [];
    const ownItems = ((kt.equipments ?? []) as Raw[]).filter((e) => !e.u);
    // Numbered before the split into two lists, so that an id never depends on it
    const own = uniqueIds(ownItems.map(equipmentItem));
    const limited = ownItems.some((e) => e.fireteamid || e.opid || e.onlyfor?.length);
    for (const ft of fireteams) {
      for (const op of ft.operatives ?? []) {
        const keywords = String(op.keywords ?? '').split(',').map((k: string) => k.trim()).filter(Boolean);
        const abilities: RuleText[] = [
          ...(op.abilities ?? []).map((a: Raw) => ({ id: String(a.abilityid), name: String(a.title), kind: 'ability' as const, text: rulesText(a.description) })),
          ...(op.uniqueactions ?? []).map((a: Raw) => ({
            id: String(a.uniqueactionid ?? a.title), name: String(a.title), kind: 'action' as const, ap: n(a.AP), text: rulesText(a.description),
          })),
        ];
        operatives.push({
          id: `${ft.fireteamid}-${op.opid}`,
          name: String(op.opname),
          stats: stats(op),
          keywords,
          weapons: uniqueIds((op.weapons ?? []).map(weapon)),
          abilities: uniqueIds(abilities),
          max: n(op.fireteammax) || undefined,
          isLeader: keywords.some((k) => k.toUpperCase() === 'LEADER'),
          fireteamId: fireteams.length > 1 ? String(ft.fireteamid) : undefined,
          specialisms: String(op.specialisms ?? '').split(',').map((s: string) => s.trim()).filter(Boolean),
          equipmentIds: limited ? own.filter((_, i) => mayTake(ownItems[i], ft.fireteamid, op.opid)).map((e) => e.id) : undefined,
          portrait: portrait(kt.factionid, kt.killteamid, ft.fireteamid, op.opid),
        });
      }
    }
    const ploys: Ploy[] = [
      ...(kt.ploys?.strat ?? []).map((p: Raw) => ploy(p, 'strategic')),
      ...(kt.ploys?.tac ?? []).map((p: Raw) => ploy(p, 'tactical')),
    ];
    const teamTacOps: TacOp[] = (kt.tacopids ?? [])
      .map((id: string) => tacops[id])
      .filter(Boolean)
      .map((t: Raw) => ({ id: String(t.tacopid), name: String(t.title), archetype: String(t.archetype), text: rulesText(t.description) }));
    const archetypes = [...new Set(fireteams.flatMap((f) => String(f.archetype ?? '').split('/').map((s) => s.trim()).filter(Boolean)))];
    teams.push({
      id: `${kt.factionid}-${kt.killteamid}`,
      edition: 'kt21',
      factionId: String(kt.factionid),
      name: String(kt.killteamname),
      keyword: kt.customkeyword ? String(kt.customkeyword) : undefined,
      archetypes,
      composition: rulesText(kt.killteamcomp),
      fireteams: fireteams.map((f) => ({
        id: String(f.fireteamid), name: String(f.fireteamname),
        archetypes: String(f.archetype ?? '').split('/').map((s) => s.trim()).filter(Boolean),
        max: n(f.killteammax) || undefined,
        composition: rulesText(f.fireteamcomp) || undefined,
      })),
      operatives,
      ploys,
      equipment: own.filter((e) => !isCampaign(e)),
      campaign: own.filter(isCampaign),
      rules: [],
      description: htmlToText(kt.description) || undefined,
      portrait: portrait(kt.factionid, kt.killteamid, kt.killteamid),
      tacOps: teamTacOps,
    });
  }
  const archetypeTacOps: TacOp[] = Object.values(tacops)
    .filter((t: Raw) => /^(Infiltration|Recon|Security|Seek (and|&) Destroy)$/i.test(String(t.archetype)))
    .map((t: Raw) => ({ id: String(t.tacopid), name: String(t.title), archetype: String(t.archetype), text: rulesText(t.description) }));
  const shared = Object.values((d.universaleq ?? {}) as Record<string, Raw>).map(equipmentItem);
  return {
    id: 'kt21-ktdash', edition: 'kt21', schemaVersion: DATA_SCHEMA_VERSION, title: 'Kill Team 2021 (KTDash)',
    source: { kind: 'ktdash', label: String(d.source ?? 'KTDash offline data'), importedAt: new Date().toISOString(), files },
    factions, teams, universalEquipment: [], campaign: shared.filter(isCampaign), unlisted: shared.filter((e) => !isCampaign(e)), tacOps: archetypeTacOps,
  };
}
