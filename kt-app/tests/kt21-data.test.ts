// Kill Team 2021 data: what the app holds after converting data/kt21.js, against what the old pages show.
// The old side is KTLocal.getKillteam (js/local-api.js), which fills killteam.html; the app's side is convertKtdash21.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { convertKtdash21, htmlToText, parseKt21Data } from '../src/data/ktdash21.ts';
import { boldParts, decodeEntities } from '../src/core/text.ts';
import { fireteamsRequired, kt21 } from '../src/rulesets/kt21/index.ts';
import type { EquipmentItem, Kt21Operative, Kt21Team, Kt21WeaponProfile, Ploy, RuleText, Weapon } from '../src/core/types.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const source = read('../../data/kt21.js');

/** The old pages' own data layer, with nothing saved and nowhere to save to. */
function loadOldPages(): (factionId: string, killteamId: string) => Raw {
  const no = (what: string) => () => { throw new Error(`reading a kill team must not ${what}`); };
  const page: Raw = {
    localStorage: { getItem: () => null, setItem: no('save'), removeItem: no('delete') },
    crypto: { getRandomValues: no('make ids') },
    setTimeout: () => 0,
  };
  page.window = page;
  vm.createContext(page);
  for (const src of [source, read('../../js/local-api.js')]) vm.runInContext(src, page);
  // Through JSON: objects made in another context are never deepEqual to ours
  return (fa, kt) => JSON.parse(JSON.stringify(page.KTLocal.getKillteam(fa, kt))) as Raw;
}

const getKillteam = loadOldPages();
const data = parseKt21Data(source);
const pack = convertKtdash21(data);
const teams = pack.teams as Kt21Team[];
/** What a team earns or finds between the games of a campaign, by the file's categories. Everything else is bought or chosen for a game. */
const CAMPAIGN = /^(Battle Honour|Battle Scar|Rare Equipment)$/;
/** Shared items that carry rules of Kill Team 2024: kept for rosters that have one, offered to nobody. */
const UNLISTED = 'Universal Equipment';

// ---------- the same facts, once from the old page and once from the app ----------

const GLYPH: Record<string, string> = { '[TRI]': '▲', '[CIRCLE]': '●', '[SQUARE]': '■', '[PENT]': '⬟' };
const glyphs = (s: string) => s.replace(/\[[A-Z]+\]/g, (t) => GLYPH[t] ?? t);
const list = (s: string, by: string) => s.split(by).map((x) => x.trim()).filter(Boolean).join('|');
/** The words of a text, whatever its markup and spacing. */
const words = (s: string | undefined) => (s ?? '').replace(/<[^>]*>|&[a-z]+;|&#\d+;|[•\s\u00a0]/gi, '');
/** Special rules, whatever separates them. */
const rules = (s: string) => s.replace(/[\s,;.]/g, '');
/** The importer's rule for ids that repeat within a list: the second one gets "-2". */
function ids(raw: string[]): string[] {
  const seen: Record<string, number> = {};
  return raw.map((id) => ((seen[id] = (seen[id] ?? 0) + 1) > 1 ? `${id}-${seen[id]}` : id));
}
function withIds(items: Raw[], key: string, line: (x: Raw) => unknown[]): unknown[][] {
  const all = ids(items.map((x) => String(x[key])));
  return items.map((x, i) => [all[i], ...line(x)]);
}

const oldWeapon = (w: Raw) => [w.wepname, w.weptype, w.isdefault === 1, ...w.profiles.map((p: Raw) => [p.name, p.A, p.BS, p.D, rules(p.SR)].join(' / '))];
const kindLetter = (w: Weapon<Kt21WeaponProfile>) => (w.kind === 'equipment' ? 'E' : w.kind === 'psychic' ? 'P' : w.type === 'melee' ? 'M' : 'R');
function printed(p: Kt21WeaponProfile): string {
  const dash = (k: 'A' | 'hit' | 'D', v: string) => (p.blank?.includes(k) ? '-' : v);
  return [p.name ?? '', dash('A', String(p.A)), p.hitText ?? dash('hit', `${p.hit}+`), dash('D', `${p.D}/${p.DC}`), rules(p.SR.join())].join(' / ');
}
const newWeapon = (w: Weapon<Kt21WeaponProfile>) => [w.name, kindLetter(w), w.isDefault, ...w.profiles.map(printed)];

const oldOps = (k: Raw): Raw[] => k.fireteams.flatMap((f: Raw) => f.operatives);
const opLines = <T>(t: Kt21Team, line: (o: Kt21Operative) => T): T[] => t.operatives.map(line);
const ownItems = (k: Raw): Raw[] => k.equipments.filter((e: Raw) => !e.u && e.killteamid !== 'ALL');
/** A team's own items with the ids and the list they should have: numbered in the file's order first, then split. */
function oldItems(k: Raw): Raw[] {
  const own = ownItems(k);
  const all = ids(own.map((e) => String(e.eqid)));
  const listed = own.map((e, i): Raw => ({ ...e, id: all[i], list: CAMPAIGN.test(e.eqcategory) ? 'campaign' : 'equipment' }));
  return [...listed.filter((e) => e.list === 'equipment'), ...listed.filter((e) => e.list === 'campaign')];
}
type Item = EquipmentItem<Kt21WeaponProfile>;
const items = (t: Kt21Team): (Item & { list: string })[] => [
  ...t.equipment.map((e) => ({ ...e, list: 'equipment' })), ...(t.campaign ?? []).map((e) => ({ ...e, list: 'campaign' })),
];
const oldItem = (e: Raw) => [e.eqname, e.eqcategory, e.eqpts, !!words(e.eqdescription)];
const newItem = (e: EquipmentItem) => [e.name, e.category, e.costText ?? String(e.cost), !!words(e.text)];
const oldEffect = (e: Raw) => [e.eqtype === 'Abiity' ? 'Ability' : e.eqtype, e.eqvar1, e.eqvar2].join(' / ');
const newEffect = (e: EquipmentItem) => [e.effect?.type, e.effect?.target ?? '', e.effect?.change ?? ''].join(' / ');
const oldPloys = (k: Raw): Raw[] => [...k.ploys.strat, ...k.ploys.tac];
/** "Security 3": the old page numbers a Tac Op within its archetype, which is also its place in the list. */
function tacOpNumbers(archetypes: string[]): string[] {
  const n: Record<string, number> = {};
  return archetypes.map((a) => `${a} ${(n[a] = (n[a] ?? 0) + 1)}`);
}

const PARTS: [string, (k: Raw) => unknown[], (t: Kt21Team) => unknown[]][] = [
  ['kill team: ids, name, keyword and lore',
    (k) => [`${k.factionid}-${k.killteamid}`, k.factionid, k.killteamname, k.customkeyword, words(k.description)],
    (t) => [t.id, t.factionId, t.name, t.keyword ?? '', words(t.description)]],
  ['fire teams: ids, names, archetypes and how many',
    (k) => k.fireteams.map((f: Raw) => [f.fireteamid, f.fireteamname, list(f.archetype, '/'), f.killteammax]),
    (t) => t.fireteams!.map((f) => [f.id, f.name, f.archetypes!.join('|'), f.max ?? 0])],
  ['operatives: ids, names, keywords, specialisms and how many',
    (k) => oldOps(k).map((o) => [`${o.fireteamid}-${o.opid}`, k.fireteams.length > 1 ? o.fireteamid : '', o.opname, list(o.keywords, ','), list(o.specialisms, ','), o.fireteammax]),
    (t) => opLines(t, (o) => [o.id, o.fireteamId ?? '', o.name, o.keywords.join('|'), o.specialisms!.join('|'), o.max ?? 0])],
  ['operatives: the six stats as printed',
    (k) => oldOps(k).map((o) => [o.opname, glyphs(o.M), o.APL, o.GA, o.DF, o.SV, o.W]),
    (t) => opLines(t, (o) => [o.name, ...kt21.statColumns.map((c) => kt21.formatStat(o, c.key))])],
  ['weapons: ids, names, kinds and profiles as printed',
    (k) => oldOps(k).map((o) => [o.opname, ...withIds(o.weapons, 'wepid', oldWeapon)]),
    (t) => opLines(t, (o) => [o.name, ...o.weapons.map((w) => [w.id, ...newWeapon(w)])])],
  ['abilities and unique actions: ids, titles and AP',
    (k) => oldOps(k).map((o) => {
      const all = [...o.abilities.map((a: Raw) => [a.abilityid, a.title, '', !!words(a.description)]),
        ...o.uniqueactions.map((a: Raw) => [a.uniqueactionid, a.title, `${a.AP} AP`, !!words(a.description)])];
      const own = ids(all.map((a) => String(a[0])));
      return [o.opname, ...all.map((a, i) => [own[i], ...a.slice(1)])];
    }),
    (t) => opLines(t, (o) => [o.name, ...o.abilities.map((a: RuleText) => [a.id, a.name, a.kind === 'action' ? `${a.ap} AP` : '', !!words(a.text)])])],
  ['ploys: ids, names and CP as printed',
    (k) => oldPloys(k).map((p) => [`${p.ploytype}-${p.ployid}`, p.ployname, p.CP, !!words(p.description)]),
    (t) => t.ploys.map((p: Ploy) => [p.id, p.name, p.cpText ?? String(p.cp), !!words(p.text)])],
  ['equipment: the list it is in, ids, names, categories and EP as printed',
    (k) => oldItems(k).map((e) => [e.list, e.id, ...oldItem(e)]),
    (t) => items(t).map((e) => [e.list, e.id, ...newItem(e)])],
  ['equipment: effects',
    (k) => oldItems(k).map((e) => [e.list, e.eqname, oldEffect(e)]),
    (t) => items(t).map((e) => [e.list, e.name, newEffect(e)])],
  ['equipment: weapons, their kinds and profiles as printed',
    (k) => oldItems(k).filter((e) => e.weapon).map((e) => [e.list, e.eqname, e.weapon.wepid, ...oldWeapon(e.weapon)]),
    (t) => items(t).filter((e) => e.weapon).map((e) => [e.list, e.name, e.weapon!.id, ...newWeapon(e.weapon!)])],
  ['Tac Ops: ids, titles and numbers',
    (k) => k.tacops.map((o: Raw) => [o.tacopid, o.title, `${o.archetype} ${o.tacopseq}`, !!words(o.description)]),
    (t) => { const n = tacOpNumbers(t.tacOps!.map((o) => o.archetype)); return t.tacOps!.map((o, i) => [o.id, o.name, n[i], !!words(o.text)]); }],
];

/** "Team: old page | app" for every line that differs, so that one run names them all. */
function differences(oldSide: (k: Raw) => unknown[], newSide: (t: Kt21Team) => unknown[]): string[] {
  return data.killteams.flatMap((raw: Raw, i: number) => {
    const before = oldSide(getKillteam(raw.factionid, raw.killteamid));
    const after = newSide(teams[i]);
    return Array.from({ length: Math.max(before.length, after.length) }, (_, n) => [JSON.stringify(before[n]), JSON.stringify(after[n])])
      .filter(([a, b]) => a !== b)
      .map(([a, b]) => `${raw.killteamname}: old page ${a} | app ${b}`);
  });
}

test('kt21: nothing in data/kt21.js is lost', async (t) => {
  assert.equal(teams.length, data.killteams.length);
  for (const [name, oldSide, newSide] of PARTS) {
    await t.test(name, () => {
      const wrong = differences(oldSide, newSide);
      assert.equal(wrong.length, 0, `${wrong.length} lines differ, for example\n${wrong.slice(0, 5).join('\n')}`);
    });
  }
});

test('kt21: the totals of the pack are those of data/kt21.js', () => {
  const sum = (f: (t: Kt21Team) => number) => teams.reduce((n, x) => n + f(x), 0);
  const ops = teams.flatMap((x) => x.operatives);
  const count = (f: (o: Kt21Operative) => number) => ops.reduce((n, o) => n + f(o), 0);
  assert.deepEqual({
    factions: pack.factions.length,
    teams: teams.length,
    fireteams: sum((x) => x.fireteams!.length),
    compositions: sum((x) => x.fireteams!.filter((f) => f.composition).length),
    operatives: ops.length,
    weapons: count((o) => o.weapons.length),
    profiles: count((o) => o.weapons.reduce((n, w) => n + w.profiles.length, 0)),
    abilities: count((o) => o.abilities.filter((a) => a.kind === 'ability').length),
    actions: count((o) => o.abilities.filter((a) => a.kind === 'action').length),
    ploys: sum((x) => x.ploys.length),
    tacOps: sum((x) => x.tacOps!.length),
  }, {
    factions: 9, teams: 52, fireteams: 96, compositions: 90, operatives: 540, weapons: 1589, profiles: 1727,
    abilities: 858, actions: 275, ploys: 396, tacOps: 1004,
  });
  assert.deepEqual(pack.factions.map((f) => [f.id, f.name, words(f.description)]), data.factions.map((f: Raw) => [f.factionid, f.factionname, words(f.description)]));
});

const shared = Object.values(data.universaleq) as Raw[];
const campaign = (pack.campaign ?? []) as Item[];
const unlisted = (pack.unlisted ?? []) as Item[];

// ---------- the rules texts: every word and every table ----------

/** `text` is the app's text without its bold marks, `marked` is the text as the app holds it. */
interface Text { where: string; html: string; text: string; marked: string; weapon?: Raw; unlisted?: boolean }
/** The words of a text with its pairs of bold marks taken out. A mark without a partner stays, and fails the tests below. */
const unmarked = (s: string) => boldParts(s).map((p) => p.text).join('');
/** Every rules text of the file beside what the app holds for it. Descriptions (lore) are compared above. */
const TEXTS: Text[] = (() => {
  type Found = Omit<Text, 'marked'>;
  const byRaw = (list: Item[], raw: Raw[], where: string, unlisted = false): Found[] => {
    assert.equal(list.length, raw.length, where);
    return raw.map((e, i) => ({ where: `${where}: ${e.eqname}`, html: e.eqdescription, text: list[i].text, weapon: e.weapon, unlisted }));
  };
  const tacOp = (id: string, text: string, where: string): Found => ({ where: `${where}: ${data.tacops[id].title}`, html: data.tacops[id].description, text });
  const found: Found[] = [
    ...(data.killteams as Raw[]).flatMap((k, i): Found[] => {
      const t = teams[i];
      const name = k.killteamname;
      return [
        { where: `${name}: composition`, html: k.killteamcomp, text: t.composition ?? '' },
        ...k.fireteams.map((f: Raw, n: number) => ({ where: `${name}: composition of ${f.fireteamname}`, html: f.fireteamcomp, text: t.fireteams![n].composition ?? '' })),
        ...oldOps(k).flatMap((o, n) => [...o.abilities, ...o.uniqueactions].map((a: Raw, m: number) => (
          { where: `${name}: ${o.opname}: ${a.title}`, html: a.description, text: t.operatives[n].abilities[m].text }))),
        ...oldPloys(k).map((p, n) => ({ where: `${name}: ${p.ployname}`, html: p.description, text: t.ploys[n].text })),
        ...byRaw(items(t), oldItems(k), name),
        ...t.tacOps!.map((o) => tacOp(o.id, o.text, name)),
      ];
    }),
    ...byRaw(campaign, shared.filter((e) => CAMPAIGN.test(e.eqcategory)), 'shared'),
    ...byRaw(unlisted, shared.filter((e) => e.eqcategory === UNLISTED), 'unlisted', true),
    ...pack.tacOps!.map((o) => tacOp(o.id, o.text, 'archetype')),
  ];
  return found.map((x) => ({ ...x, marked: x.text, text: unmarked(x.text) }));
})();

/** A table runs to its end tag, or to the end of the text when it has none (Hunter Scarab*). */
const TABLE = /<table[\s\S]*?(?:<\/table>|$)/gi;
const HTML_TAG = /<\/?(?:ul|ol|li|br|hr|p|div|span|strong|em|b|i|sup|h\d)\b[^<>]*>/gi;
/** Letters only: no bullets, no white space. */
const letters = (s: string) => decodeEntities(s.replace(/&nbsp;/g, ' ')).replace(/[•\s\u00a0]/g, '');
/** The words around the tables. What is in angle brackets and is not HTML is a word (<MARK OF CHAOS>), but for three stray tags. */
const pieces = (html: string) => html.split(TABLE)
  .map((x) => letters(x.replace(/<sup>([12])<\/sup>/g, (_, d: string) => (d === '1' ? '¹' : '²')).replace(/<br\/(?=\s*<)/g, '').replace(HTML_TAG, '').replace(/<\/rm>|<\/list>|<\?li>/g, '')));

const cellText = (s: string) => decodeEntities(s.replace(/&nbsp;/g, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
/** Rows of cells of a table, whatever its end tags; empty rows and cells left out, but for a cell between others. */
const tableRows = (table: string): string[][] => table.split(/<tr\b/i).slice(1)
  .map((row) => [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)(?=<\/?t[a-z]|$)/gi)].map((m) => cellText(m[1])))
  .filter((cells) => cells.some(Boolean));

interface TableRow { name: string; A: string; label: string; hit: string; D: string; rules: string }
/** The weapons of a weapon table: its header is Name, A, BS or WS or both, D. Undefined for any other table. */
function weaponRows(rows: string[][]): TableRow[] | undefined {
  const [head, ...rest] = rows;
  if (!/^Name A (BS|WS|BS\/WS) D( SR)?$/.test(head.join(' ').trim())) return undefined;
  const at = rest.findIndex((r) => r.length === 1 && r[0] === 'Special Rules');
  const below = at < 0 ? '' : rest.slice(at + 1).flat().join(' ');
  return rest.slice(0, at < 0 ? undefined : at).filter((r) => r.length > 1)
    .map(([name, A, hit, D, SR]) => ({ name, A, label: head[2], hit, D, rules: SR || below }));
}
const weaponLine = (w: TableRow) => `${w.name}: A ${w.A}, ${w.label} ${w.hit}, D ${w.D}${w.rules ? `. ${w.rules}` : ''}`;

const SHORT: Record<string, string> = { lim: 'limited', ind: 'indirect', bal: 'balanced' };
const ruleSet = (s: string) => [...new Set(s.split(',').map((r) => r.replace(/\s/g, '').replace(/^\*|\*$/g, '').toLowerCase()).filter(Boolean).map((r) => SHORT[r] ?? r))].sort().join();
/** Whether an item's tables say what its own weapon says, so that the page need not print both. */
function saysTheSame(e: Text, rows: TableRow[]): boolean {
  const profiles: Raw[] = e.weapon?.profiles ?? [];
  return !e.unlisted && rows.length === profiles.length && rows.every((r, i) => {
    const p = profiles[i];
    return r.A === p.A.trim() && r.hit === p.BS.trim() && r.D === p.D.trim() && ruleSet(r.rules) === ruleSet(p.SR);
  });
}

test('kt21: every word of every rules text is in the app', () => {
  assert.equal(TEXTS.length, 52 + 96 + 858 + 275 + 396 + 432 + 379 + 42 + 12 + 1004 + 27);
  const wrong = TEXTS.filter(({ html, text }) => {
    const now = letters(text);
    const old = pieces(html);
    let from = 0;
    for (const piece of old) {
      const at = now.indexOf(piece, from);
      if (at < 0) return true;
      from = at + piece.length;
    }
    // Nothing before the first piece, after the last one, or added to a text without a table
    return !now.startsWith(old[0]) || !now.endsWith(old.at(-1)!) || (old.length === 1 && now !== old[0]);
  });
  assert.deepEqual(wrong.map((x) => x.where), []);
});

test('kt21: a table in a rules text reads as lines, or is left to the weapon the page draws', () => {
  const count = { texts: 0, tables: 0, weaponTables: 0, leftToWeapon: 0, itemsThatDiffer: 0 };
  const wrong: string[] = [];
  for (const x of TEXTS) {
    const { where, html, text } = x;
    const lines = text.split('\n').map((l) => l.trimStart()); // the tabs of a list inside a list: kt21-text-layout.test.ts
    if (/\bName\s*A\s*(BS\/WS|BS|WS)\s*D\b/.test(text)) wrong.push(`${where}: a table's header`);
    if (lines.includes('Special Rules')) wrong.push(`${where}: a line "Special Rules"`);
    if (text.includes('&nbsp;')) wrong.push(`${where}: &nbsp;`);
    const tables = (html.match(TABLE) ?? []).map(tableRows);
    if (!tables.length) continue;
    count.texts++;
    count.tables += tables.length;
    const weapons = tables.map(weaponRows);
    count.weaponTables += weapons.filter(Boolean).length;
    const left = !!x.weapon && weapons.every(Boolean) && saysTheSame(x, weapons.flat() as TableRow[]);
    if (left) count.leftToWeapon++;
    else if (x.weapon && !x.unlisted) count.itemsThatDiffer++;
    tables.forEach((rows, i) => {
      if (!weapons[i]) {
        for (const cell of rows.flat()) if (!text.includes(cell)) wrong.push(`${where}: no "${cell}"`);
        return;
      }
      for (const w of weapons[i]) if (lines.includes(weaponLine(w)) === left) wrong.push(`${where}: ${left ? 'twice' : 'no line'} "${weaponLine(w)}"`);
    });
    if (left && letters(text) !== pieces(html).join('')) wrong.push(`${where}: something of the table is left`);
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong, for example\n${wrong.slice(0, 8).join('\n')}`);
  // 89 and 32 (and the two unlisted items, which keep theirs) change when a weapon or a table is corrected in data/kt21.js
  assert.deepEqual(count, { texts: 152, tables: 168, weaponTables: 142, leftToWeapon: 89, itemsThatDiffer: 32 });
});

test('kt21: rules texts, letter for letter', () => {
  // Pictures of what a visitor reads: a change here is a change on a card. The first five hold no table
  const textOf = (where: string) => {
    const found = TEXTS.filter((x) => x.where === where);
    assert.equal(found.length, 1, where);
    return found[0].text;
  };
  assert.equal(textOf('Kasrkin: Seize The Initiative'), 'Use this Tactical Ploy after rolling off to determine initiative. You can re-roll your die.');
  assert.equal(textOf('Hernkyn Yaegir: Yaegir Tracker: Pan Spectral Visor'),
    "When determining Line of Sight for this operative, enemy operatives within [PENT] of it that aren't Ready:\n• Cannot be Obscured\n• Are treated as having an Engage order");
  assert.equal(textOf('Ecclesiarchy: Headhunter'),
    'Reveal this Tac Op when an enemy LEADER operative is incapacitated.\n• You score 1 VP\n• If it is the first or second Turning Point, you score 1 VP');
  assert.equal(textOf('Death Guard: composition'),
    'A DEATH GUARD kill team consists of two fire teams selected from the following list:\n• PLAGUE MARINE\n• POXWALKER (max one per kill team)');
  assert.equal(teams.find((t) => t.name === 'Kommandoz')!.description,
    'A Kommando is an Ork Boy specialist who prefers to rely on "kunning trikz" instead of fighting his opponents head-on like most other Greenskins.\n\n'
    + "Kommandoz serve as the Orks' infiltrators and saboteurs, and are masters of the arts of stealth, ambush, unconventional tactics and striking at the opponent from a totally unexpected quarter.");
  // Faulty markup: cells without their end, a table without its end. The page draws the weapon of the last two, so their text holds no line
  assert.equal(textOf('Thousand Sons (Outdated): Aspiring Sorcerer: Doombolt').split('\n')[2], 'Doombolt: A 4, BS 3+, D 3/3. Lethal 5+, MW2');
  assert.equal(textOf('Hierotek Circle: Hunter Scarab*'), 'Rare Equipment\nThe operative is equipped with the following ranged weapon for the battle:');
  assert.equal(textOf('Brood Brother: Frag Grenade*'), 'The operative is equipped with the following ranged weapon for the battle:');
});

test('kt21: a table that is left to the weapon is read as well as any other', () => {
  // The same file with no item having a weapon: every table must then be in the text
  const bare = structuredClone(data);
  for (const k of bare.killteams as Raw[]) for (const e of k.equipments) delete e.weapon;
  const bareTeams = convertKtdash21(bare).teams as Kt21Team[];
  const lineOf = (team: string, item: string) => items(bareTeams.find((t) => t.name === team)!).find((e) => e.name === item)!.text.split('\n').at(-1);
  assert.equal(lineOf('Hierotek Circle', 'Hunter Scarab*'), 'Hunter Scarab: A 5, BS 3+, D 1/1. Indirect, Limited, No Cover, MW1');
  assert.equal(lineOf('Brood Brother', 'Frag Grenade*'), 'Frag Grenade: A 4, BS 3+, D 2/3. Rng [PENT], Blast [CIRCLE], Indirect, Limited');
  const missing = (data.killteams as Raw[]).flatMap((k, i) => oldItems(k).flatMap((e, n) => {
    const lines = items(bareTeams[i])[n].text.split('\n');
    const rows = (e.eqdescription.match(TABLE) ?? []).flatMap((t: string) => weaponRows(tableRows(t)) ?? []) as TableRow[];
    return rows.map(weaponLine).filter((l) => !lines.includes(l)).map((l) => `${k.killteamname}: ${e.eqname}: ${l}`);
  }));
  assert.deepEqual(missing, []);
});

/** What the file prints bold: strong and b, and the headings h2 to h5. None is inside a table. */
const BOLD_TAG = /<(strong|b|h[2-5])\b[^>]*>([\s\S]*?)<\/\1>/gi;
/** The bold words of a text of the file, one entry per line of each: a mark never spans a line break. */
const boldOf = (html: string) => [...html.replace(/<br\/(?=\s*<)/g, '<br/>').matchAll(BOLD_TAG)].flatMap((m) => m[2].split(/\n|<br\s*\/?>/i)
  .map((line) => ({ heading: /^h/i.test(m[1]), words: decodeEntities(line.replace(/<[^>]*>/g, '')).replace(/[ \t]+/g, ' ').trim() }))
  .filter((x) => x.words));

test('kt21: the headings and bold words of the file are bold in the app, and nothing else is', () => {
  const count = { texts: 0, bold: 0, headings: 0 };
  const wrong: string[] = [];
  for (const { where, html, marked } of TEXTS) {
    const now = boldParts(marked).filter((p) => p.bold).map((p) => p.text);
    const old = boldOf(html);
    if ((html.match(TABLE) ?? []).some((table) => boldOf(table).length)) wrong.push(`${where}: bold inside a table`);
    if (now.join('|') !== old.map((x) => x.words).join('|')) wrong.push(`${where}: ${now.join('|')} instead of ${old.map((x) => x.words).join('|')}`);
    const lines = marked.split('\n');
    for (const h of old.filter((x) => x.heading)) if (!lines.includes(`**${h.words}**`)) wrong.push(`${where}: the heading "${h.words}" has no line of its own`);
    if (now.length) count.texts++;
    count.bold += now.length;
    count.headings += old.filter((x) => x.heading).length;
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong, for example\n${wrong.slice(0, 8).join('\n')}`);
  // In the pack, where a Tac Op is in every team that has it. The file itself has 796 bold elements and 91 headings in 460 texts
  assert.deepEqual(count, { texts: 492, bold: 871, headings: 91 });
});

test('kt21: every bold mark has its partner on its line, so that no star shows', () => {
  // A mark without a partner is drawn as two stars: boldParts leaves it in the words around the bold ones
  assert.deepEqual(TEXTS.filter((x) => x.text.includes('**')).map((x) => x.where), []);
  assert.deepEqual(TEXTS.filter((x) => boldParts(x.marked).map((p) => (p.bold ? `**${p.text}**` : p.text)).join('') !== x.marked).map((x) => x.where), []);
  // Lore is printed as plain words (Factions.tsx), and holds no mark
  const lore = [...teams, ...pack.factions].map((x) => ({ where: `${x.name}: lore`, text: x.description ?? '' }));
  assert.deepEqual(lore.filter((x) => x.text.includes('**')).map((x) => x.where), []);
  // Nothing but a rules text holds a mark: no name, no keyword, no weapon rule
  let marked = 0;
  JSON.stringify(pack, (key, value: unknown) => {
    if (typeof value === 'string' && value.includes('**')) {
      assert.ok(key === 'text' || key === 'composition', `${key}: ${value.slice(0, 60)}`);
      marked++;
    }
    return value;
  });
  assert.equal(marked, 492);
});

test('kt21: bold in rules texts, letter for letter', () => {
  const markedOf = (where: string) => {
    const found = TEXTS.filter((x) => x.where === where);
    assert.equal(found.length, 1, where);
    return found[0].marked;
  };
  // The file closes these two after the line break ("...(1 AP):<br/></strong>"): the mark closes before it. 72 Tac Ops of 46 teams are so.
  // It has no tag before the first, so a browser runs it on after the words before it, and so does the app
  assert.ok(markedOf('Kasrkin: Plant Transponder').split('\n')[4].endsWith(': **Plant Transponder (1 AP):**'));
  assert.equal(markedOf('Scout Squad: Scout Hunter: Grapnel Launcher').split('\n')[2], '**Climbing Equipment:**');
  // Three stars: the mark, then the star of the rule's own name
  assert.equal(markedOf('Pathfinders: EMP Grenade*').split('\n').at(-1)!.slice(0, 22), '***EMP:** Each time a ');
  // No space after the bold words in the file, and none here
  assert.equal(markedOf('Inquisitorial Agents: Refractor Field*').split('\n').at(-1), '**Refractor Field:**This operative has a 4+ Invulnerable Save for the battle');
  // Headings, each on its line
  const techniques = markedOf('Blades of Khaine: Dire Avenger Exarch: Dire Avenger Aspect Techniques').split('\n');
  assert.equal(techniques[0], '**Dire Avenger Aspect Techniques**');
  assert.deepEqual(techniques.filter((l) => l.startsWith('**')).length, 6);
  assert.ok(techniques.includes('**The Slicing Hurricane**'));
});

test('kt21: the roster check reads the same number of fire teams from the composition as from its plain words', () => {
  const now = teams.map(fireteamsRequired);
  assert.deepEqual(now, teams.map((t, i) => fireteamsRequired({ ...t, composition: htmlToText(data.killteams[i].killteamcomp) })));
  assert.deepEqual([1, 2, undefined].map((n) => now.filter((x) => x === n).length), [1, 15, 36]);
});

test('kt21: shared equipment is in the pack once, the items with Kill Team 2024 rules apart', () => {
  const row = (e: Raw) => [e.eqid, ...oldItem(e), oldEffect(e), e.weapon ? [e.weapon.wepid, ...oldWeapon(e.weapon)] : ''];
  const line = (e: Item) => [e.id, ...newItem(e), newEffect(e), e.weapon ? [e.weapon.id, ...newWeapon(e.weapon)] : ''];
  assert.deepEqual(campaign.map(line), shared.filter((e) => CAMPAIGN.test(e.eqcategory)).map(row));
  assert.deepEqual(unlisted.map(line), shared.filter((e) => e.eqcategory === UNLISTED).map(row));
  assert.deepEqual(pack.universalEquipment, []);
  // One list for all is right as long as the file gives every team the same campaign items
  for (const k of data.killteams as Raw[]) {
    const given = new Set(k.equipments.map((e: Raw) => e.u));
    assert.deepEqual(campaign.filter((e) => !given.has(e.id)).map((e) => e.name), [], k.killteamname);
  }
});

test('kt21: every item is in exactly one list', () => {
  assert.deepEqual({
    equipment: teams.flatMap((x) => x.equipment).length, campaign: teams.flatMap((x) => x.campaign ?? []).length,
    sharedCampaign: campaign.length, unlisted: unlisted.length,
  }, { equipment: 432, campaign: 379, sharedCampaign: 42, unlisted: 12 });
  const isShared = new Set(shared.map((e) => e.eqid));
  const sameId: string[] = [];
  for (const [i, x] of teams.entries()) {
    const all = items(x).map((e) => e.id);
    assert.equal(new Set(all).size, all.length, `${x.name}: an id twice`);
    assert.deepEqual([...all].sort(), ids(ownItems(data.killteams[i]).map((e) => e.eqid)).sort(), x.name);
    assert.deepEqual(items(x).map((e) => e.name).sort(), ownItems(data.killteams[i]).map((e) => e.eqname).sort(), `${x.name}: its own items only`);
    for (const e of items(x)) if (isShared.has(e.id)) sameId.push(`${x.name} ${e.id}: ${e.name}, shared: ${campaign.find((c) => c.id === e.id)?.name}`);
  }
  assert.equal(isShared.size, 54);
  assert.deepEqual([...campaign, ...unlisted].map((e) => e.id).sort(), [...isShared].sort());
  // The file gives two teams an item of their own with the id of a shared one. An id saved in a roster can mean either
  assert.deepEqual(sameId, ['Mandrakes RE-SS: Spirit Syphon, shared: Seeker Spirit', 'Hierotek Circle RE-RB: Resurrection Beam, shared: Rending Blade']);
});

test('kt21: the special choices of nine teams keep their category', () => {
  const special = teams.flatMap((x) => x.equipment.filter((e) => e.category !== 'Equipment').map((e) => `${x.name}: ${e.category}`));
  const count: Record<string, number> = {};
  for (const s of special) count[s] = (count[s] ?? 0) + 1;
  assert.deepEqual(count, {
    'Exaction Squad: Attack Pattern': 3, 'Inquisitorial Agents: Consecrated Tome': 4, 'Intercession Squad: Chapter Tactic': 12,
    'Phobos Strike Team: Custom Bolt Carbine': 6, 'Chaos Cult: Accursed Gift': 12, 'Gellerpox Infected: Engineered': 6,
    'Legionaries: Chaos Blessing': 5, 'Warp Coven: Discipline': 3, 'Warp Coven: Boon Of Tzeentch': 9, 'Hierotek Circle: Cryptek Action': 6,
  });
});

test('kt21: all 185 equipment effects can be read', () => {
  const lists = { equipment: teams.flatMap((x) => x.equipment), campaign: teams.flatMap((x) => x.campaign ?? []), sharedCampaign: campaign, unlisted };
  const isMod = (e: EquipmentItem) => /^(WepMod|OpMod)$/.test(e.effect?.type ?? '');
  assert.deepEqual(Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, (l as EquipmentItem[]).filter(isMod).length])),
    { equipment: 101, campaign: 67, sharedCampaign: 17, unlisted: 0 }); // 185
  assert.deepEqual([...new Set(Object.values(lists).flatMap((l) => (l as EquipmentItem[]).map((e) => e.effect?.type)))].sort(),
    ['Ability', 'Action', 'OpMod', 'Weapon', 'Weapon,Action', 'WepMod']);
});

test('kt21: each operative knows which equipment of its team it may take', () => {
  // The rule of the old roster editor: $scope.initEditOp in js/app.js, forOp() in js/specops.js
  // An item with a list of operatives is for those, whatever its two fields say (KTOffer.mayTake in js/app.js)
  const forOp = (op: Raw, e: Raw) => e.onlyfor?.length ? e.onlyfor.includes(`${op.fireteamid}/${op.opid}`)
    : (e.fireteamid === op.fireteamid && (e.opid === op.opid || e.opid === '')) || (e.fireteamid === '' && e.opid === '');
  const limited: string[] = [];
  let operatives = 0;
  (data.killteams as Raw[]).forEach((k, i) => {
    const own = ownItems(k);
    const all = ids(own.map((e) => e.eqid));
    const has = own.some((e) => e.fireteamid || e.opid || e.onlyfor?.length);
    if (has) limited.push(k.killteamname);
    const ops = k.fireteams.flatMap((f: Raw) => f.operatives.map((o: Raw) => ({ fireteamid: f.fireteamid, opid: o.opid })));
    ops.forEach((op: Raw, n: number) => {
      const o = teams[i].operatives[n];
      if (has) operatives++;
      assert.deepEqual(o.equipmentIds, has ? all.filter((_, j) => forOp(op, own[j])) : undefined, `${k.killteamname}: ${o.name}`);
    });
  });
  assert.equal(limited.length, 42);
  assert.equal(operatives, 484);
  assert.ok(shared.every((e) => !e.fireteamid && !e.opid && !('onlyfor' in e)), 'a shared item with a limit needs a place to say so');
  // One team with one fire team, where the pack does not name the fire team of an operative, and one with several
  const mayTake = (team: string, op: string) => {
    const x = teams.find((y) => y.name === team)!;
    const o = x.operatives.find((y) => y.name === op)!;
    return x.equipment.filter((e) => e.weapon && o.equipmentIds!.includes(e.id)).map((e) => e.name);
  };
  assert.ok(!mayTake('Warp Coven', 'Tzaangor Fighter').some((e) => /Discipline/.test(e)));
  assert.deepEqual(mayTake('Chaos Daemons', 'Bloodletter Fighter'), ['Scorched Skull']);
  assert.deepEqual(mayTake('Chaos Daemons', 'Pink Horror Fighter'), ['Ritual Dagger']);
  assert.deepEqual(mayTake('Warp Coven', 'Rubric Marine Warrior'), ['Gargoyle Bayonet']);
  assert.deepEqual(mayTake('Warp Coven', 'Tzaangor Fighter'), []);
});

// ---------- equipment that says who it is for ----------

/** 53 items that state one fire team or one operative, and the limit they carry for it: item, fire team/operative. */
const LIMITS: Record<string, string> = {
  'IMP/INB': 'RE-RC INB/SGT, RE-NC INB/SGT, RE-EEC INB/GNR',
  'IMP/INQ': 'ABS INQ/, RF INQ/, SS INQ/, MCAP INQ/, PK INQ/, RE-DL INQ/, RE-TSW INQ/',
  'IMP/KAS': 'RE-PAE KAS/DEMO, RE-TVN KAS/VOX, RE-DIAG KAS/MED, RE-KS KAS/REC',
  'IMP/NOV': 'RE-BI NOV/PRE, RE-STC NOV/REL', // not the Dialogus: the file gives her the Preceptor's keyword, the book does not
  'IMP/PHO': 'RE-ATA PHO/INFCOM',
  'IMP/SM': 'AGL INT/, GRP RVR/, GC RVR/, HM INC/WAR, HG INF/WAR, SHG RVR/',
  'IMP/TOE': 'MC CG/, POG SOS/, TFG CG/, VFP SOS/',
  'ORK/GSK': 'CN SPE/BUR, KFF SPE/SPN',
  'AEL/COR': 'RE-SPST COR/SW, RE-RWS COR/WS',
  'TAU/FSKB': 'RB FSKB/KB, RE-KB FSKB/KB',
  'TAU/HC': 'TL SBS/',
  'TAU/PF': 'RE-HB PF/SU',
  'CHAOS/BLD': 'RE-AB BLD/BRG, RE-CR BLD/CHIEF, RE-BF BLD/GNR',
  'CHAOS/CULT': 'TW CULT/DEV, CG CULT/DEV, RE-MF CULT/ICON',
  'CHAOS/FELL': 'RE-DT FELL/SHA',
  'CHAOS/WC': 'RE-WFM WC/SOR, RE-FH WC/SOR',
  'TYR/WB': 'RE-SBI WB/IB',
  'NEC/HIER': 'PO HIER/DM',
  'TYR/BC': 'HWB NH/HGNR, MTR AH/FTR',
  'CHAOS/CSM': 'BF CSM/, BFHB CSM/, GT CSM/, MR CSM/, SUS CSM/', // the book opens the other four to Chaos Cultists
};

test('kt21: 53 items carry the limit their own words state', () => {
  let n = 0;
  for (const [team, limits] of Object.entries(LIMITS)) {
    const k = data.killteams.find((x: Raw) => `${x.factionid}/${x.killteamid}` === team) as Raw;
    for (const [id, limit] of limits.split(', ').map((x) => x.split(' '))) {
      const found = ownItems(k).filter((e) => e.eqid === id);
      assert.deepEqual(found.map((e) => `${e.fireteamid}/${e.opid}`), [limit], `${team} ${id}`);
      const [ft, op] = limit.split('/');
      const fireteam = k.fireteams.find((f: Raw) => f.fireteamid === ft);
      assert.ok(fireteam && (!op || fireteam.operatives.some((o: Raw) => o.opid === op)), `${team} has ${limit}`);
      n++;
    }
  }
  assert.equal(n, 53);
});

/**
 * 46 items for several operatives, or for whoever can have a weapon, and the operatives they name in `onlyfor`:
 * item, then each fire team/operative. Checked in the books; Refractor Field of Hunter Clade follows the datacard, not
 * the file's keywords.
 */
const LISTS: Record<string, Record<string, string>> = {
  'IMP/ECC': {
    RS: 'BS/SUP REP/SUP',
  },
  'IMP/ESS': {
    CA: 'ESS/VMST ESS/VM',
  },
  'IMP/AES': {
    'RE-ER': 'AES/PE AES/CAST AES/CHI AES/LSH AES/MAL AES/VIG AES/VOX',
  },
  'IMP/FW': {
    UVF: 'SKR/ALP SKR/TRP SKR/GNR SKV/ALP SKV/TRP SKV/GNR',
  },
  'IMP/HC': {
    CU: 'HC/SKRD HC/SKVD',
    OG: 'HC/SIRP HC/SIRA',
    RF: 'HC/SKRA HC/SKVA HC/SIRP HC/SIIP',
    ULVF: 'HC/SKRA HC/SKVA HC/SKRM HC/SKRD HC/SKRG HC/SKRS HC/SKVST HC/SKVD HC/SKVG HC/SKVS',
    'RE-ADE': 'HC/SKRD HC/SKVD',
    'RE-OSA': 'HC/SKRS HC/SKVS',
  },
  'IMP/INB': {
    SLUGS: 'INB/SGT INB/ARM INB/GRN INB/SRV INB/VJ',
  },
  'IMP/KAS': {
    FG: 'KAS/SGT KAS/MED KAS/REC KAS/TRP KAS/VOX',
    LRS: 'KAS/SGT KAS/MED KAS/REC KAS/SS KAS/TRP KAS/VOX',
    'RE-EL': 'KAS/SGT KAS/MED KAS/REC KAS/TRP KAS/VOX',
  },
  'IMP/PHO': {
    GL: 'PHO/RVRSGT PHO/RVRWAR',
    GC: 'PHO/RVRSGT PHO/RVRWAR',
    'RE-AB': 'PHO/INCSGT PHO/RVRSGT PHO/INCMRK PHO/INCML PHO/INCWAR PHO/RVRWAR',
    'RE-EGS': 'PHO/INFSGT PHO/INFCOM PHO/INFHEL PHO/INFSAB PHO/INFVET PHO/INFVOX PHO/INFWAR',
    'RE-REAPR': 'PHO/RVRSGT PHO/RVRWAR',
  },
  'IMP/SM': {
    SG: 'INC/SGT INC/WAR INF/SGT INF/WAR RVR/SGT RVR/WAR SCT/SGT SCT/SNPSGT SCT/WAR SCT/SNP SCT/HGNR',
  },
  'ORK/GSK': {
    EA: 'BOY/FTR BOY/GNR CK/FTR SPE/SPN SPE/BUR SPE/LOO',
    BP: 'BOY/BN CK/NOB',
  },
  'AEL/BOK': {
    WP: 'BOK/DAX BOK/DAW',
    'RE-SOTDS': 'BOK/SSX BOK/SSW',
  },
  'AEL/COM': {
    PGL: 'KBL/SYB WYCH/HEK',
  },
  'AEL/COR': {
    'RE-RPW': 'COR/FA COR/WAR COR/KH COR/SW',
  },
  'AEL/CW': {
    CS: 'GD/LDR GD/WAR GD/HGNR SG/LDR SG/WAR SG/GNR',
  },
  'AEL/HOTA': {
    WB: 'HOTA/KAS HOTA/KAG HOTA/KDOY HOTA/KELX HOTA/KGNR HOTA/KHGNR HOTA/KSA',
  },
  'TAU/HC': {
    HR: 'FW/SU PF/SU SBS/SV',
  },
  'TAU/PF': {
    'RE-ACC': 'PF/MB3 PF/MV31 PF/MV33 PF/MV1 PF/MV4 PF/MV7',
  },
  'CHAOS/BLD': {
    'RE-DO': 'BLD/CHIEF BLD/COMMS',
  },
  'CHAOS/CULT': {
    'RE-AS': 'CULT/DEMA CULT/MW',
    'RE-AC': 'CULT/DEMA CULT/BLBL CULT/ICON CULT/MW',
  },
  'CHAOS/DAEM': {
    RD: 'PH/IR PH/FTR PH/IB PH/HB BH/BLUE',
    TOF: 'PH/IR PH/FTR PH/IB PH/HB BH/BLUE',
  },
  'CHAOS/LEG': {
    'RE-GOV': 'LEG/WAR LEG/GNR LEG/HGNR LEG/IB',
    'RE-RBP': 'LEG/CHO LEG/AC LEG/WAR LEG/IB LEG/ANO LEG/BUT LEG/BA LEG/STL',
  },
  'CHAOS/WC': {
    GB: 'WC/GNR WC/IB WC/WAR',
    GH: 'WC/TZC WC/TZFTR WC/TZHB WC/TZIB',
  },
  'NEC/HIER': {
    HB: 'HIER/ID HIER/IG',
    ASP: 'HIER/ID HIER/IG',
    PS: 'HIER/CHRON HIER/PSYCH HIER/TECH',
    'RE-RB': 'HIER/CHRON HIER/PSYCH HIER/TECH HIER/APP',
    'RE-TT': 'HIER/CHRON HIER/PSYCH HIER/TECH',
    'RE-TO': 'HIER/CHRON HIER/PSYCH HIER/TECH',
  },
  'NEC/TW': {
    SW: 'IMM/LDR DM/LDR',
  },
};

/** A team's own items that have a list of operatives. */
const withList = () => (data.killteams as Raw[])
  .flatMap((k) => ownItems(k).filter((e) => 'onlyfor' in e).map((e) => ({ k, e, team: `${k.factionid}/${k.killteamid}` })));

function checkList(k: Raw, e: Raw, wanted: string) {
  const who = `${k.factionid}/${k.killteamid} ${e.eqid}`;
  assert.deepEqual(e.onlyfor, wanted.split(' '), who);
  const all = k.fireteams.flatMap((f: Raw) => f.operatives.map((o: Raw) => `${f.fireteamid}/${o.opid}`)) as string[];
  // Each is an operative of the team, once, in the team's order
  assert.deepEqual(e.onlyfor, all.filter((x) => e.onlyfor.includes(x)), `${who}: operatives and order`);
  assert.ok(e.onlyfor.length > 0 && e.onlyfor.length < all.length, `${who}: some, not all`);
  // A page kept from before the lists then offers it to everyone, and never hides it from someone entitled
  assert.equal(`${e.fireteamid}/${e.opid}`, '/', `${who}: no other limit`);
}

test('kt21: the 46 lists of operatives are the ones in this file', () => {
  const listed = withList().filter(({ e }) => e.eqcategory !== 'Battle Honour'); // those are in the next test
  const wanted = Object.entries(LISTS).flatMap(([team, items]) => Object.keys(items).map((id) => `${team} ${id}`));
  assert.equal(wanted.length, 46);
  assert.deepEqual(listed.map(({ team, e }) => `${team} ${e.eqid}`).sort(), wanted.sort());
  for (const { k, e, team } of listed) {
    checkList(k, e, LISTS[team][e.eqid]);
    // So no Battle Scar either
    assert.ok(['Equipment', 'Rare Equipment'].includes(e.eqcategory), `${team} ${e.eqid}: ${e.eqcategory}`);
  }
  assert.ok(shared.every((e) => !('onlyfor' in e)), 'a shared item is for every team');
});

/** The Battle Honours for one kind of operative, by the tables of the books (named in kt21-specops.test.ts). */
const HONOUR_LISTS: Record<string, Record<string, string>> = {
  'CHAOS/WC': {
    'BH-WARD': 'WC/GNR WC/IB WC/WAR',
    'BH-UW': 'WC/GNR WC/IB WC/WAR',
    'BH-AU': 'WC/GNR WC/IB WC/WAR',
    'BH-AM': 'WC/TZC WC/TZFTR WC/TZHB WC/TZIB',
    'BH-MUT': 'WC/TZC WC/TZFTR WC/TZHB WC/TZIB',
    'BH-SAV': 'WC/TZC WC/TZFTR WC/TZHB WC/TZIB',
  },
  'NEC/HIER': {
    'BH-CRY-CON': 'HIER/CHRON HIER/PSYCH HIER/TECH',
    'BH-CRY-ING': 'HIER/CHRON HIER/PSYCH HIER/TECH',
    'BH-CRY-COLL': 'HIER/CHRON HIER/PSYCH HIER/TECH',
  },
};

test('kt21: the nine Battle Honour lists are the ones in this file', () => {
  const listed = withList().filter(({ e }) => e.eqcategory === 'Battle Honour');
  const wanted = Object.entries(HONOUR_LISTS).flatMap(([team, items]) => Object.keys(items).map((id) => `${team} ${id}`));
  assert.equal(wanted.length, 9);
  assert.deepEqual(listed.map(({ team, e }) => `${team} ${e.eqid}`).sort(), wanted.sort());
  for (const { k, e, team } of listed) checkList(k, e, HONOUR_LISTS[team][e.eqid]);

  const honours = (team: string, ...eqids: string[]) => eqids.map((id) => {
    const [e, ...more] = ownItems((data.killteams as Raw[]).find((k) => `${k.factionid}/${k.killteamid}` === team)!).filter((x) => x.eqid === id);
    assert.equal(more.length, 0, id);
    return [`${e.fireteamid}/${e.opid}`, 'onlyfor' in e, e.eqseq];
  });
  // The Sorcerer's three had their limit in the two fields from the start
  assert.deepEqual(honours('CHAOS/WC', 'BH-BN', 'BH-ST', 'BH-RA'), [['WC/SOR', false, 301], ['WC/SOR', false, 302], ['WC/SOR', false, 303]]);
  // The Hierotek table is for every operative of the team; its own ten of eqseq makes it a table of its own (teamTables in js/specops.js)
  assert.deepEqual(honours('NEC/HIER', 'BH-HIER-END', 'BH-HIER-REV', 'BH-HIER-UNR'), [['/', false, 211], ['/', false, 212], ['/', false, 213]]);
  assert.deepEqual(honours('NEC/HIER', 'BH-CRY-CON', 'BH-CRY-ING', 'BH-CRY-COLL'), [['/', true, 201], ['/', true, 202], ['/', true, 203]]);
});

/** Items that say who they are for and carry no limit, by the reason why. */
const NO_LIMIT: Record<string, Record<string, string>> = {
  'for whoever has a weapon that other equipment hands to anyone': { 'TAU/FSKB': 'PS TS', 'VOT/HKY': 'SS' }, // Kroot Pistol, Bolt Shotgun
  'for all but one operative, or all without another item': { 'IMP/INQ': 'FG KG SG SMK RE-TG', 'IMP/SCT': 'CAM', 'CHAOS/NC': 'FS GT', 'VOT/HKY': 'FBS' },
  'no limit by the book: every HIEROTEK CIRCLE operative may take it (SVA 64, A23 75)': { 'NEC/HIER': 'BH-HIER-END BH-HIER-REV BH-HIER-UNR' },
};
/** How the file words it, and how many items without a limit still do. */
const SAYS_WHO: [(text: string) => boolean, number][] = [
  [(x) => /^[^.]{0,220}?\bonly\b( \([^)]*\))?\./i.test(x) && !/^(Each time|For the)/.test(x), 3],
  [(x) => /^(Not available for|Excludes) /.test(x) || /\(excluding [A-Z]{3,}/.test(x.slice(0, 80)), 9],
  [(x) => /^(Rubric Marine|Tzaangor|Sorcerer) Specialist|^- (Cryptek|Hierotek)/.test(x), 3],
  [(x) => /\bthe [A-Z]{3,}[A-Z' -]* operative is equipped with/.test(x), 0],
];

test('kt21: an item that says who it is for has a limit, or a reason why not', () => {
  const open = (data.killteams as Raw[]).flatMap((k) => ownItems(k).filter((e) => !e.fireteamid && !e.opid && !e.onlyfor?.length).map((e) => ({
    key: `${k.factionid}/${k.killteamid} ${e.eqid}`,
    text: e.eqdescription.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(Rare Equipment|Battle Honour)\s*/, '') as string,
  })));
  const known = Object.values(NO_LIMIT).flatMap((why) => Object.entries(why).flatMap(([team, list]) => list.split(' ').map((id) => `${team} ${id}`)));
  assert.deepEqual(open.filter((e) => SAYS_WHO.some(([says]) => says(e.text))).map((e) => e.key).sort(), known.sort());
  assert.deepEqual(SAYS_WHO.map(([says]) => open.filter((e) => says(e.text)).length), SAYS_WHO.map(([, n]) => n));
});

// As in "rules: no edition uses the terms of another" (rules.test.ts), which reads the Rules pages only
const OTHER_EDITIONS = /\b(counteract\w*|Crit Ops?|control range|battle rounds?|flesh wounds?|injury rolls?|out of action|nerve tests?)\b/i;

test('kt21: no team is offered anything of Kill Team 2024', () => {
  assert.ok(read('./rules.test.ts').includes(`kt21: ${OTHER_EDITIONS},`), 'the terms in rules.test.ts changed: copy them here');
  assert.ok(unlisted.some((e) => OTHER_EDITIONS.test(e.text)), 'the pattern still finds what it is for');
  const shown = teams.flatMap((x) => [
    ...items(x).map((e) => [e.name, e.text]), ...x.ploys.map((p) => [p.name, p.text]), ...x.tacOps!.map((o) => [o.name, o.text]),
    ...x.operatives.flatMap((o) => o.abilities.map((a) => [a.name, a.text])),
  ].map(([name, text]) => [x.name, name, text]));
  const mixed = [...shown, ...campaign.map((e) => ['shared', e.name, e.text])].filter(([, name, text]) => OTHER_EDITIONS.test(name) || OTHER_EDITIONS.test(text));
  // Kill Team 2021 has a Tac Op of that name: it is about their Breach and Clear ability, not about the action of Kill Team 2024
  assert.deepEqual(mixed.map(([team, name]) => `${team}: ${name}`), ['Imperial Navy Breachers: Counteract']);
  // Those terms are in 5 of the 12 items only, so look for the items themselves too
  const offered = [...teams.flatMap(items), ...campaign, ...(pack.universalEquipment ?? [])];
  assert.deepEqual(offered.filter((e) => e.category === UNLISTED || e.id.startsWith('UE-')).map((e) => e.name), []);
});

test('kt21: a printed dash is a dash, and a 0 stays a 0', () => {
  const stats = (team: string, op: string) => {
    const o = teams.find((x) => x.name === team)!.operatives.find((x) => x.name === op)!;
    return kt21.statColumns.map((c) => kt21.formatStat(o, c.key)).join(' ');
  };
  assert.equal(stats('Elucidian Starstriders', 'Privateer Support Assets'), '- - - - - -');
  assert.equal(stats('Craftworld', 'Guardian Defender Heavy Weapon Platform'), '2● 0 1 3 3+ 12');
  assert.equal(stats('Hunter Cadre', 'DS8 Tactical Support Turret'), '- 1 1 3 4+ 9');
  const dashed = teams.flatMap((x) => x.operatives.filter((o) => o.stats.blank).map((o) => `${x.name}: ${o.name}`));
  assert.deepEqual(dashed, ['Elucidian Starstriders: Privateer Support Assets', 'Veteran Guardsmen: Tactical Assets',
    'Hunter Cadre: DS8 Tactical Support Turret', 'Brood Brother: Tactical Assets']);
});

test('kt21: the app states no base size, because the file has none', () => {
  assert.deepEqual([...new Set(data.killteams.flatMap(oldOps).map((o: Raw) => o.basesize))], [32], 'a real base size may be read');
  assert.ok(teams.every((x) => x.operatives.every((o) => o.baseSize === undefined)));
});

// Every field of the file is either compared above or left out for the reason given in src/data/ktdash21.ts.
// A new field in the file fails here until someone decides which.
const PARENTS = ['factionid', 'killteamid', 'fireteamid', 'opid', 'wepid'];
const FIELDS: Record<string, { rows: Raw[]; read: string[]; leftOut: string[] }> = (() => {
  const kts = data.killteams as Raw[];
  const ops = kts.flatMap(oldOps);
  const equipment = [...kts.flatMap(ownItems), ...shared];
  const weapons = [...ops.flatMap((o) => o.weapons), ...equipment.filter((e) => e.weapon).map((e) => e.weapon)] as Raw[];
  return {
    file: { rows: [data], read: ['source', 'factions', 'killteams', 'universaleq', 'tacops', 'portraits', 'portraitRenames'], leftOut: ['edition', 'captures', 'bookOrder', 'setaside'] },
    faction: { rows: data.factions, read: ['factionname', 'description'], leftOut: ['seq'] },
    killteam: { rows: kts, read: ['killteamname', 'description', 'customkeyword', 'killteamcomp', 'ploys', 'equipments', 'fireteams', 'tacopids'], leftOut: ['edition'] },
    fireteam: { rows: kts.flatMap((k) => k.fireteams), read: ['fireteamname', 'archetype', 'killteammax', 'fireteamcomp', 'operatives'], leftOut: ['seq', 'description'] },
    operative: { rows: ops, read: ['opname', 'M', 'APL', 'GA', 'DF', 'SV', 'W', 'keywords', 'weapons', 'uniqueactions', 'abilities', 'fireteammax', 'specialisms'], leftOut: ['opseq', 'description', 'edition', 'basesize', 'oldW'] },
    weapon: { rows: weapons, read: ['wepname', 'weptype', 'isdefault', 'isselected', 'profiles'], leftOut: ['wepseq'] },
    profile: { rows: weapons.flatMap((w) => w.profiles), read: ['name', 'A', 'BS', 'D', 'SR'], leftOut: ['profileid'] },
    ability: { rows: ops.flatMap((o) => o.abilities), read: ['abilityid', 'title', 'description'], leftOut: [] },
    action: { rows: ops.flatMap((o) => o.uniqueactions), read: ['uniqueactionid', 'title', 'description', 'AP'], leftOut: [] },
    ploy: { rows: kts.flatMap(oldPloys), read: ['ployid', 'ployname', 'CP', 'description'], leftOut: ['ploytype'] },
    equipment: { rows: equipment, read: ['eqid', 'eqname', 'eqdescription', 'eqpts', 'eqtype', 'eqvar1', 'eqvar2', 'eqcategory', 'fireteamid', 'opid', 'onlyfor', 'weapon'], leftOut: ['eqseq', 'eqvar3', 'eqvar4'] },
    tacop: { rows: Object.values(data.tacops), read: ['tacopid', 'archetype', 'title', 'description'], leftOut: ['tacopseq', 'edition'] },
  };
})();

test('kt21: every field of data/kt21.js is read, or left out on purpose', () => {
  const comment = read('../src/data/ktdash21.ts').split('\nimport ')[0];
  for (const [what, { rows, read: used, leftOut }] of Object.entries(FIELDS)) {
    const known = new Set([...PARENTS, ...used, ...leftOut]);
    assert.deepEqual([...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !known.has(k)), [], `${what}: new in the file`);
    for (const f of leftOut) assert.ok(comment.includes(f === 'description' ? 'lore' : f), `${what}.${f} is explained at the top of ktdash21.ts`);
  }
  // What makes leaving these out harmless
  const equipment = FIELDS.equipment.rows;
  assert.ok(equipment.every((e) => e.eqvar3 === '' && e.eqvar4 === ''));
  for (const what of ['killteam', 'operative', 'tacop']) assert.ok(FIELDS[what].rows.every((r) => r.edition === 'kt21'), what);
});

test('kt21: the one item that names an operative nobody has', () => {
  const nobody = data.killteams.flatMap((k: Raw) => {
    const own = new Set(oldOps(k).map((o) => `${o.fireteamid}/${o.opid}`));
    return k.equipments.flatMap((e: Raw) => [...(e.opid ? [`${e.fireteamid}/${e.opid}`] : []), ...(e.onlyfor ?? [])]
      .filter((who) => !own.has(who)).map((who) => `${k.killteamname}: ${e.eqname} (${who})`));
  });
  assert.deepEqual(nobody, ['Thousand Sons (Outdated): Mythic Scroll* (RUB/SR)']);
});
