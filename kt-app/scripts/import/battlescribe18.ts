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

function costOf(entry: XmlNode): number {
  const c = kids(entry, 'costs', 'cost').find((x) => x.attrs.name === 'pts');
  return c ? Math.round(Number(c.attrs.value) || 0) : 0;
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
  specialisms: string[];
}

/** Walk a model's options (entries, links and groups) collecting weapons, wargear and specialisms. */
function collectOptions(idx: Index, node: XmlNode, out: Collected, depth = 0, inSpecialismGroup = false, seen = new Set<string>()) {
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
      collectOptions(idx, target, out, depth + 1, inSpecialismGroup || /speciali[sz]/i.test(name), seen);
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
          id: target.attrs.id, name, cost: costOf(target),
          type: profs.every((p) => p.range === null) ? 'melee' : 'ranged',
          profiles: profs, isDefault,
        });
      }
    } else if (target.attrs.type === 'upgrade') {
      const gear = profiles.find((p) => p.attrs.typeName === 'Wargear' || p.attrs.typeName === 'Ability');
      if (gear && !out.wargear.some((w) => w.id === target.attrs.id)) {
        const c = chars(gear);
        out.wargear.push({ id: target.attrs.id, name, text: c.Ability ?? c.Description ?? '', cost: costOf(target), category: 'Wargear' });
      }
    }
    collectOptions(idx, target, out, depth + 1, false, seen);
  }
}

/** BattleScribe's own name for a link nobody named: the category it points to has the real one. */
const UNNAMED = /^New CategoryLink$/i;

function modelOf(idx: Index, entry: XmlNode): { op: Kt18Operative; wargear: EquipmentItem<Kt18WeaponProfile>[] } | undefined {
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
  const collected: Collected = { weapons: [], wargear: [], specialisms: [] };
  collectOptions(idx, entry, collected);
  const max = num(c.Max) || undefined;
  return {
    op: {
      id: entry.attrs.id, name: entry.attrs.name, stats, keywords, weapons: collected.weapons, abilities: uniqueIds(abilities),
      cost: costOf(entry), max, specialisms: collected.specialisms.length ? collected.specialisms : undefined,
      equipmentIds: collected.wargear.map((w) => w.id),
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
    const mergeLinkOptions = (op: Kt18Operative, link?: XmlNode) => {
      if (!link) return;
      const extra: Collected = { weapons: [], wargear: [], specialisms: [] };
      collectOptions(idx, link, extra);
      if (extra.specialisms.length) op.specialisms = [...new Set([...(op.specialisms ?? []), ...extra.specialisms])];
      for (const w of extra.weapons) if (!op.weapons.some((x) => x.id === w.id)) op.weapons.push(w);
    };
    const visit = (e: XmlNode, link?: XmlNode) => {
      if (e.attrs.type === 'model') {
        if (e.attrs.hidden === 'true') return;
        const existing = byId.get(e.attrs.id);
        if (existing) return mergeLinkOptions(existing, link);
        const m = modelOf(idx, e);
        if (!m) return;
        byId.set(e.attrs.id, m.op);
        operatives.push(m.op);
        mergeLinkOptions(m.op, link);
        for (const w of m.wargear) if (!equipment.some((x) => x.id === w.id)) equipment.push(w);
      } else if (e.attrs.type === 'unit') {
        if (unitsSeen.has(e.attrs.id)) return;
        unitsSeen.add(e.attrs.id);
        for (const n of walk(e)) {
          if (n.tag !== 'entryLink' && n.tag !== 'selectionEntry') continue;
          const t = resolve(idx, n);
          if (t?.attrs.type === 'model') visit(t, n.tag === 'entryLink' ? n : undefined);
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
