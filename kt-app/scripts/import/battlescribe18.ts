// Kill Team 2018 importer for BattleScribe (BSData) catalogues (.cat/.catz + .gst/.gstz).
import { readFileSync, readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import type { DataPack, EquipmentItem, Faction, Kt18Operative, Kt18Stats, Kt18Team, Kt18WeaponProfile, RuleText, Weapon } from '../../src/core/types.ts';
import { DATA_SCHEMA_VERSION } from '../../src/core/types.ts';
import { slug, uniqueIds } from '../../src/core/ids.ts';
import { invulnerableSave } from '../../src/rulesets/kt18/combat.ts';
import { child, kids, parseXml, walk, type XmlNode } from './xml.ts';
import { readZip } from './zip.ts';

export function loadBattleScribeFile(path: string): XmlNode {
  const buf = readFileSync(path);
  const ext = extname(path).toLowerCase();
  if (ext === '.catz' || ext === '.gstz') {
    const entry = readZip(buf).find((e) => /\.(cat|gst)$/i.test(e.name));
    if (!entry) throw new Error(`${path}: no .cat/.gst inside`);
    return parseXml(entry.data.toString('utf8'));
  }
  return parseXml(buf.toString('utf8'));
}

function num(s: string | undefined): number {
  if (!s) return 0;
  const m = s.match(/-?\d+/);
  return m ? Number(m[0]) : 0;
}

function chars(profile: XmlNode): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of kids(profile, 'characteristics', 'characteristic')) out[c.attrs.name] = c.text.trim();
  return out;
}

/** The catalogues' own id for points. */
const PTS = '5291-dc2c-cfa5-a77f';

function costOf(entry: XmlNode): number {
  const c = kids(entry, 'costs', 'cost').find((x) => x.attrs.name === 'pts');
  return c ? Math.round(Number(c.attrs.value) || 0) : 0;
}

/** What stands above an option while a model is walked: the option's price can depend on it. */
interface Above {
  ids: Set<string>;
  /** A group is no selection: "parent" in the catalogue means the nearest entry above it. */
  group?: boolean;
}

const above = (link: XmlNode, target: XmlNode, group = false): Above => ({
  ids: new Set([link, target].flatMap((n) => [n.attrs.id, ...kids(n, 'categoryLinks', 'categoryLink').map((c) => c.attrs.targetId)]).filter(Boolean)),
  group,
});

interface Place { catalogue: string; chain: Above[] }

function holds(c: XmlNode, at: Place): boolean {
  const { type, scope, childId } = c.attrs;
  // A count of what else is chosen is not judged: the price is that of one, with nothing else taken. A pair (lightning claws, killsaws)
  // has a price of its own in the books, but a roster holds a weapon once.
  if (type !== 'instanceOf' && type !== 'notInstanceOf') return false;
  // Only the abilities of a specialism's levels ask this. A Commander pays for his level, which the pack does not have yet: until it
  // does, those keep the price they had.
  if (scope === 'primary-category') return false;
  let is: boolean;
  if (scope === 'primary-catalogue') is = at.catalogue === childId;
  else if (scope === 'parent') is = !!at.chain.filter((a) => !a.group).at(-1)?.ids.has(childId);
  else if (scope === 'ancestor') is = at.chain.some((a) => a.ids.has(childId));
  else throw new Error(`a price depends on "${scope}", which this import does not know`);
  return is === (type === 'instanceOf');
}

function applies(n: XmlNode, at: Place): boolean {
  const all = [
    ...kids(n, 'conditions', 'condition').map((c) => holds(c, at)),
    ...kids(n, 'conditionGroups', 'conditionGroup').map((g) => applies(g, at)),
  ];
  return n.attrs.type === 'or' && n.tag === 'conditionGroup' ? all.some(Boolean) : all.every(Boolean);
}

/** What the wargear costs this model: the link's own price or the entry's, then the special cases of both. */
function priceOf(link: XmlNode, target: XmlNode, at: Place): number {
  const own = link !== target && kids(link, 'costs', 'cost').some((x) => x.attrs.name === 'pts');
  let pts = costOf(own ? link : target);
  for (const m of [target, ...(link === target ? [] : [link])].flatMap((n) => kids(n, 'modifiers', 'modifier'))) {
    if (m.attrs.field !== PTS || !applies(m, at)) continue;
    const by = Number(m.attrs.value) || 0;
    if (m.attrs.type === 'set') pts = by;
    else if (m.attrs.type === 'increment') pts += by;
    else if (m.attrs.type === 'decrement') pts -= by;
    else throw new Error(`a price is changed by "${m.attrs.type}", which this import does not know`);
  }
  return Math.round(pts);
}

class Index {
  byId = new Map<string, XmlNode>();
  add(root: XmlNode) {
    for (const n of walk(root)) if (n.attrs.id && !this.byId.has(n.attrs.id)) this.byId.set(n.attrs.id, n);
  }
  get(id: string | undefined) {
    return id ? this.byId.get(id) : undefined;
  }
}

/** Resolve an entryLink/infoLink to its target (keeping the link's constraints). */
function resolve(idx: Index, n: XmlNode): XmlNode | undefined {
  if (n.tag === 'entryLink' || n.tag === 'infoLink') return idx.get(n.attrs.targetId);
  return n;
}

function profilesOf(idx: Index, entry: XmlNode): XmlNode[] {
  const own = kids(entry, 'profiles', 'profile');
  const linked = kids(entry, 'infoLinks', 'infoLink')
    .filter((l) => l.attrs.type === 'profile')
    .map((l) => idx.get(l.attrs.targetId))
    .filter((x): x is XmlNode => !!x);
  return [...own, ...linked];
}

function rulesOf(idx: Index, entry: XmlNode): RuleText[] {
  const own = kids(entry, 'rules', 'rule');
  const linked = kids(entry, 'infoLinks', 'infoLink')
    .filter((l) => l.attrs.type === 'rule')
    .map((l) => idx.get(l.attrs.targetId))
    .filter((x): x is XmlNode => !!x);
  return [...own, ...linked].map((r) => ({
    id: r.attrs.id, name: r.attrs.name, kind: 'rule' as const, text: (child(r, 'description')?.text ?? '').trim(),
  }));
}

function hasMin(link: XmlNode): boolean {
  return kids(link, 'constraints', 'constraint').some((c) => c.attrs.type === 'min' && Number(c.attrs.value) >= 1);
}

function weaponProfile(p: XmlNode): Kt18WeaponProfile {
  const c = chars(p);
  const melee = /melee/i.test(c.Range ?? '') || /^mel+e/i.test(c.Type ?? ''); // "Mele" is in the catalogues too
  return { name: p.attrs.name, range: melee ? null : num(c.Range), type: melee ? 'Melee' : c.Type ?? '', S: c.S ?? '', AP: num(c.AP), D: c.D ?? '1', abilities: c.Abilities && c.Abilities !== '-' ? c.Abilities : undefined };
}

interface Collected {
  weapons: Weapon<Kt18WeaponProfile>[];
  wargear: EquipmentItem<Kt18WeaponProfile>[];
  /** What a piece of wargear costs this model, where that is not the item's usual price. */
  ownPrices: Record<string, number>;
  specialisms: string[];
}

/** Walk a model's options (entries, links and groups) collecting weapons, wargear and specialisms. */
function collectOptions(idx: Index, node: XmlNode, out: Collected, at: Place, depth = 0, inSpecialismGroup = false, seen = new Set<string>()) {
  if (depth > 6) return;
  const items = [
    ...kids(node, 'selectionEntries', 'selectionEntry'),
    ...kids(node, 'entryLinks', 'entryLink'),
    ...kids(node, 'selectionEntryGroups', 'selectionEntryGroup'),
  ];
  const defaultId = node.attrs.defaultSelectionEntryId;
  for (const raw of items) {
    const target = resolve(idx, raw);
    if (!target) continue;
    const key = `${raw.attrs.id}:${target.attrs.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const isGroup = target.tag === 'selectionEntryGroup' || raw.attrs.type === 'selectionEntryGroup';
    const name = target.attrs.name ?? raw.attrs.name ?? '';
    if (isGroup) {
      collectOptions(idx, target, out, { ...at, chain: [...at.chain, above(raw, target, true)] }, depth + 1, inSpecialismGroup || /speciali[sz]/i.test(name), seen);
      continue;
    }
    if (inSpecialismGroup) {
      if (!out.specialisms.includes(name)) out.specialisms.push(name);
      continue;
    }
    const profiles = profilesOf(idx, target);
    const weaponProfiles = profiles.filter((p) => p.attrs.typeName === 'Weapon');
    const isDefault = hasMin(raw) || hasMin(target) || (!!defaultId && (defaultId === raw.attrs.id || defaultId === target.attrs.id));
    if (weaponProfiles.length) {
      if (!out.weapons.some((w) => w.id === target.attrs.id)) {
        const profs = weaponProfiles.map(weaponProfile);
        out.weapons.push({
          id: target.attrs.id, name, cost: priceOf(raw, target, at),
          type: profs.every((p) => p.range === null) ? 'melee' : 'ranged',
          profiles: profs, isDefault,
        });
      }
    } else if (target.attrs.type === 'upgrade') {
      const gear = profiles.find((p) => p.attrs.typeName === 'Wargear' || p.attrs.typeName === 'Ability');
      if (gear && !out.wargear.some((w) => w.id === target.attrs.id)) {
        const c = chars(gear);
        out.wargear.push({ id: target.attrs.id, name, text: c.Ability ?? c.Description ?? '', cost: costOf(target), category: 'Wargear' });
        const own = priceOf(raw, target, at);
        if (own !== costOf(target)) out.ownPrices[target.attrs.id] = own;
      }
    }
    collectOptions(idx, target, out, { ...at, chain: [...at.chain, above(raw, target)] }, depth + 1, false, seen);
  }
}

/** BattleScribe's own name for a link nobody named: the category it points to has the real one. */
const UNNAMED = /^New CategoryLink$/i;

function modelOf(idx: Index, entry: XmlNode, at: Place): { op: Kt18Operative; wargear: EquipmentItem<Kt18WeaponProfile>[] } | undefined {
  const profiles = profilesOf(idx, entry);
  const model = profiles.find((p) => p.attrs.typeName === 'Model');
  if (!model) return undefined;
  const c = chars(model);
  const stats: Kt18Stats = {
    M: num(c.M), WS: num(c.WS), BS: num(c.BS), S: num(c.S), T: num(c.T), W: num(c.W), A: num(c.A), Ld: num(c.Ld), Sv: num(c.Sv),
  };
  const abilities: RuleText[] = profiles
    .filter((p) => p.attrs.typeName === 'Ability')
    .map((p) => ({ id: p.attrs.id, name: p.attrs.name, kind: 'ability' as const, text: chars(p).Description ?? '' }));
  abilities.push(...rulesOf(idx, entry));
  const inv = invulnerableSave(abilities.map((a) => a.text));
  if (inv) stats.inv = inv.save;
  const keywords = kids(entry, 'categoryLinks', 'categoryLink')
    .map((l) => (UNNAMED.test(l.attrs.name ?? '') ? idx.get(l.attrs.targetId)?.attrs.name : l.attrs.name) ?? '')
    .filter((n) => n && n !== 'Model' && !UNNAMED.test(n) && !/^Faction: /i.test(n))
    .map((n) => n.toUpperCase());
  const collected: Collected = { weapons: [], wargear: [], ownPrices: {}, specialisms: [] };
  collectOptions(idx, entry, collected, at);
  const max = num(c.Max) || undefined;
  return {
    op: {
      id: entry.attrs.id, name: entry.attrs.name, stats, keywords, weapons: collected.weapons, abilities: uniqueIds(abilities),
      cost: costOf(entry), max, specialisms: collected.specialisms.length ? collected.specialisms : undefined,
      equipmentIds: collected.wargear.map((w) => w.id),
      ...(Object.keys(collected.ownPrices).length && { equipmentCosts: collected.ownPrices }),
    },
    wargear: collected.wargear,
  };
}

export function importKt18Catalogs(dir: string): DataPack {
  const files = readdirSync(dir).filter((f) => /\.(cat|catz|gst|gstz)$/i.test(f));
  const gstFile = files.find((f) => /\.gstz?$/i.test(f));
  const idx = new Index();
  if (gstFile) idx.add(loadBattleScribeFile(join(dir, gstFile)));
  const catalogs = files.filter((f) => /\.catz?$/i.test(f)).map((f) => ({ file: f, root: loadBattleScribeFile(join(dir, f)) }));
  for (const c of catalogs) idx.add(c.root);
  const factions: Faction[] = [];
  const teams: Kt18Team[] = [];
  for (const { file, root } of catalogs) {
    const name = root.attrs.name ?? basename(file, extname(file));
    const id = slug(name);
    const tops: { entry: XmlNode; link?: XmlNode }[] = [
      ...kids(root, 'selectionEntries', 'selectionEntry').map((entry) => ({ entry })),
      ...kids(root, 'entryLinks', 'entryLink')
        .map((link) => ({ entry: idx.get(link.attrs.targetId), link }))
        .filter((x): x is { entry: XmlNode; link: XmlNode } => !!x.entry),
    ];
    const byId = new Map<string, Kt18Operative>();
    const operatives: Kt18Operative[] = [];
    const equipment: EquipmentItem<Kt18WeaponProfile>[] = [];
    const unitsSeen = new Set<string>();
    /** Options declared on the link (BattleScribe puts specialism groups there) are merged into the model. */
    const mergeLinkOptions = (op: Kt18Operative, at: Place, link?: XmlNode) => {
      if (!link) return;
      const extra: Collected = { weapons: [], wargear: [], ownPrices: {}, specialisms: [] };
      collectOptions(idx, link, extra, at);
      if (extra.specialisms.length) op.specialisms = [...new Set([...(op.specialisms ?? []), ...extra.specialisms])];
      for (const w of extra.weapons) if (!op.weapons.some((x) => x.id === w.id)) op.weapons.push(w);
    };
    const visit = (e: XmlNode, link?: XmlNode, up: Above[] = []) => {
      const at: Place = { catalogue: root.attrs.id, chain: [...up, above(link ?? e, e)] };
      if (e.attrs.type === 'model') {
        if (e.attrs.hidden === 'true') return;
        const existing = byId.get(e.attrs.id);
        if (existing) return mergeLinkOptions(existing, at, link);
        const m = modelOf(idx, e, at);
        if (!m) return;
        byId.set(e.attrs.id, m.op);
        operatives.push(m.op);
        mergeLinkOptions(m.op, at, link);
        for (const w of m.wargear) if (!equipment.some((x) => x.id === w.id)) equipment.push(w);
      } else if (e.attrs.type === 'unit') {
        if (unitsSeen.has(e.attrs.id)) return;
        unitsSeen.add(e.attrs.id);
        for (const n of walk(e)) {
          if (n.tag !== 'entryLink' && n.tag !== 'selectionEntry') continue;
          const t = resolve(idx, n);
          if (t?.attrs.type === 'model') visit(t, n.tag === 'entryLink' ? n : undefined, at.chain);
        }
      }
    };
    for (const t of tops) visit(t.entry, t.link);
    if (!operatives.length) continue;
    const rules = kids(root, 'rules', 'rule').map((r) => ({ id: r.attrs.id, name: r.attrs.name, kind: 'rule' as const, text: (child(r, 'description')?.text ?? '').trim() }));
    factions.push({ id, name });
    teams.push({ id, edition: 'kt18', factionId: id, name, operatives, ploys: [], equipment, rules });
  }
  teams.sort((a, b) => a.name.localeCompare(b.name));
  factions.sort((a, b) => a.name.localeCompare(b.name));
  return {
    id: 'kt18-battlescribe', edition: 'kt18', schemaVersion: DATA_SCHEMA_VERSION, title: 'Kill Team 2018 (BattleScribe)',
    source: { kind: 'battlescribe', label: 'BSData Kill Team (2018) catalogues', importedAt: new Date().toISOString(), files },
    factions, teams,
  };
}
