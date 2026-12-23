// Kill Team 2021 data: what the app holds after converting data/kt21.js, against what the old pages show.
// The old side is KTLocal.getKillteam (js/local-api.js), which fills killteam.html; the app's side is convertKtdash21.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { kt21 } from '../src/rulesets/kt21/index.ts';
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
const HONOUR = 'Battle Honour';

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
const oldItems = (k: Raw): Raw[] => k.equipments.filter((e: Raw) => e.eqcategory !== HONOUR);
const items = (t: Kt21Team) => t.equipment as EquipmentItem<Kt21WeaponProfile>[];
const oldEffect = (e: Raw) => [e.eqtype === 'Abiity' ? 'Ability' : e.eqtype, e.eqvar1, e.eqvar2].join(' / ');
const newEffect = (e: EquipmentItem) => [e.effect?.type, e.effect?.target ?? '', e.effect?.change ?? ''].join(' / ');
const oldPloys = (k: Raw): Raw[] => [...k.ploys.strat, ...k.ploys.tac];
/** "Security 3": the old page numbers a Tac Op within its archetype, which is also its place in the list. */
function tacOpNumbers(archetypes: string[]): string[] {
  const n: Record<string, number> = {};
  return archetypes.map((a) => `${a} ${(n[a] = (n[a] ?? 0) + 1)}`);
}

const PARTS: [string, (k: Raw) => unknown[], (t: Kt21Team) => unknown[]][] = [
  ['kill team: ids, name, keyword, composition and lore',
    (k) => [`${k.factionid}-${k.killteamid}`, k.factionid, k.killteamname, k.customkeyword, words(k.killteamcomp), words(k.description)],
    (t) => [t.id, t.factionId, t.name, t.keyword ?? '', words(t.composition), words(t.description)]],
  ['fire teams: ids, names, archetypes and how many',
    (k) => k.fireteams.map((f: Raw) => [f.fireteamid, f.fireteamname, list(f.archetype, '/'), f.killteammax]),
    (t) => t.fireteams!.map((f) => [f.id, f.name, f.archetypes!.join('|'), f.max ?? 0])],
  ['fire teams: composition',
    (k) => k.fireteams.map((f: Raw) => words(f.fireteamcomp)),
    (t) => t.fireteams!.map((f) => words(f.composition))],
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
  ['equipment: ids, names, categories and EP as printed',
    (k) => withIds(oldItems(k), 'eqid', (e) => [e.eqname, e.eqcategory, e.eqpts, !!words(e.eqdescription)]),
    (t) => items(t).map((e) => [e.id, e.name, e.category, e.costText ?? String(e.cost), !!words(e.text)])],
  ['equipment: effects',
    (k) => oldItems(k).map((e) => [e.eqname, oldEffect(e)]),
    (t) => items(t).map((e) => [e.name, newEffect(e)])],
  ['equipment: weapons, their kinds and profiles as printed',
    (k) => oldItems(k).filter((e) => e.weapon).map((e) => [e.eqname, e.weapon.wepid, ...oldWeapon(e.weapon)]),
    (t) => items(t).filter((e) => e.weapon).map((e) => [e.name, e.weapon!.id, ...newWeapon(e.weapon!)])],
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
    factions: 10, teams: 55, fireteams: 99, compositions: 91, operatives: 553, weapons: 1636, profiles: 1776,
    abilities: 884, actions: 290, ploys: 419, tacOps: 1058,
  });
  assert.deepEqual(pack.factions.map((f) => [f.id, f.name, words(f.description)]), data.factions.map((f: Raw) => [f.factionid, f.factionname, words(f.description)]));
});

/** Every item once, although the shared ones are listed by many teams. */
function distinctItems(p: { teams: unknown[] }): EquipmentItem[] {
  const seen = new Map<string, EquipmentItem>();
  (p.teams as Kt21Team[]).forEach((x, i) => {
    const raw = data.killteams[i].equipments as Raw[];
    const carried = raw.filter((e) => p !== pack || (e.u ? data.universaleq[e.u] : e).eqcategory !== HONOUR);
    assert.equal(carried.length, x.equipment.length, x.name);
    x.equipment.forEach((e, n) => seen.set(carried[n].u ? `shared ${carried[n].u}` : `${x.id} ${e.id}`, e));
  });
  return [...seen.values()];
}
const isMod = (e: EquipmentItem) => /^(WepMod|OpMod)$/.test(e.effect?.type ?? '');

test('kt21: all 186 equipment effects can be read; the 23 of Battle Honours still wait for a list of their own', () => {
  // Battle Honours are not in the pack yet. Under another name they are, which shows that they convert too.
  const renamed = structuredClone(data);
  for (const e of [...renamed.killteams.flatMap((k: Raw) => k.equipments), ...Object.values(renamed.universaleq)] as Raw[]) {
    if (e.eqcategory === HONOUR) e.eqcategory = 'Honour, renamed by the test';
  }
  const all = distinctItems(convertKtdash21(renamed));
  assert.equal(all.length, 834 + 54);
  assert.equal(all.filter(isMod).length, 186);
  assert.deepEqual([...new Set(all.map((e) => e.effect?.type))].sort(), ['Ability', 'Action', 'OpMod', 'Weapon', 'Weapon,Action', 'WepMod']);
  assert.equal(distinctItems(pack).filter(isMod).length, 186 - 23);
  assert.ok(teams.every((x) => x.equipment.every((e) => e.category !== HONOUR)));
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
  const shared = Object.values(data.universaleq) as Raw[];
  const equipment = [...kts.flatMap((k) => k.equipments.filter((e: Raw) => !e.u)), ...shared] as Raw[];
  const weapons = [...ops.flatMap((o) => o.weapons), ...equipment.filter((e) => e.weapon).map((e) => e.weapon)] as Raw[];
  return {
    file: { rows: [data], read: ['source', 'factions', 'killteams', 'universaleq', 'tacops', 'portraits', 'portraitRenames'], leftOut: ['edition', 'captures', 'bookOrder'] },
    faction: { rows: data.factions, read: ['factionname', 'description'], leftOut: ['seq'] },
    killteam: { rows: kts, read: ['killteamname', 'description', 'customkeyword', 'killteamcomp', 'ploys', 'equipments', 'fireteams', 'tacopids'], leftOut: ['edition'] },
    fireteam: { rows: kts.flatMap((k) => k.fireteams), read: ['fireteamname', 'archetype', 'killteammax', 'fireteamcomp', 'operatives'], leftOut: ['seq', 'description'] },
    operative: { rows: ops, read: ['opname', 'M', 'APL', 'GA', 'DF', 'SV', 'W', 'keywords', 'weapons', 'uniqueactions', 'abilities', 'fireteammax', 'specialisms'], leftOut: ['opseq', 'description', 'edition', 'basesize'] },
    weapon: { rows: weapons, read: ['wepname', 'weptype', 'isdefault', 'isselected', 'profiles'], leftOut: ['wepseq'] },
    profile: { rows: weapons.flatMap((w) => w.profiles), read: ['name', 'A', 'BS', 'D', 'SR'], leftOut: ['profileid'] },
    ability: { rows: ops.flatMap((o) => o.abilities), read: ['abilityid', 'title', 'description'], leftOut: [] },
    action: { rows: ops.flatMap((o) => o.uniqueactions), read: ['uniqueactionid', 'title', 'description', 'AP'], leftOut: [] },
    ploy: { rows: kts.flatMap(oldPloys), read: ['ployid', 'ployname', 'CP', 'description'], leftOut: ['ploytype'] },
    equipment: { rows: equipment, read: ['eqid', 'eqname', 'eqdescription', 'eqpts', 'eqtype', 'eqvar1', 'eqvar2', 'eqcategory', 'weapon'], leftOut: ['eqseq', 'eqvar3', 'eqvar4'] },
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
    return k.equipments.filter((e: Raw) => e.opid && !own.has(`${e.fireteamid}/${e.opid}`)).map((e: Raw) => `${k.killteamname}: ${e.eqname} (${e.fireteamid}/${e.opid})`);
  });
  assert.deepEqual(nobody, ['Thousand Sons (Outdated): Mythic Scroll* (RUB/SR)']);
});
