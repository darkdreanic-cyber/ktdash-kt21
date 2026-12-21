// KTDash's own Kill Team 2021 data file (data/kt21.js, `window.KT21DATA = {...}`) as a data pack: for the importer, and for the
// dice calculator on the published site, where KT21 stays on KTDash's pages.
import type {
  DataPack, EquipmentItem, Faction, Kt21Operative, Kt21Team, Kt21WeaponProfile, Ploy, RuleText, TacOp, Weapon,
} from '../core/types.ts';
import { DATA_SCHEMA_VERSION } from '../core/types.ts';
import { uniqueIds } from '../core/ids.ts';
import { parseMove } from '../rulesets/kt21/gauges.ts';
import { splitRules } from '../rulesets/kt21/weapons.ts';
import { decodeEntities } from '../core/text.ts';

type Raw = Record<string, any>;

export function htmlToText(html: string | undefined): string {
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

function n(v: unknown): number {
  const m = String(v ?? '').match(/-?\d+/);
  return m ? Number(m[0]) : 0;
}

function profile(p: Raw): Kt21WeaponProfile {
  const [d, dc] = String(p.D ?? '0/0').split('/');
  return { name: p.name || undefined, A: n(p.A), hit: n(p.BS), D: n(d), DC: n(dc || d), SR: splitRules(String(p.SR ?? '')) };
}

function weapon(w: Raw): Weapon<Kt21WeaponProfile> {
  return {
    id: String(w.wepid),
    name: String(w.wepname),
    type: w.weptype === 'M' ? 'melee' : 'ranged',
    profiles: (w.profiles ?? []).map(profile),
    isDefault: w.isdefault === 1 || w.isdefault === '1' || w.isselected === true,
  };
}

function equipmentItem(e: Raw): EquipmentItem<Kt21WeaponProfile> {
  return {
    id: String(e.eqid),
    name: String(e.eqname),
    text: htmlToText(e.eqdescription),
    cost: n(e.eqpts),
    category: e.eqcategory || 'Equipment',
    weapon: e.weapon ? weapon(e.weapon) : undefined,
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
  const universal: Record<string, Raw> = d.universaleq ?? {};
  const tacops: Record<string, Raw> = d.tacops ?? {};
  const factions: Faction[] = (d.factions ?? []).map((f: Raw) => ({
    id: String(f.factionid), name: String(f.factionname), description: htmlToText(f.description) || undefined, portrait: portrait(f.factionid, f.factionid),
  }));
  const teams: Kt21Team[] = [];
  for (const kt of d.killteams ?? []) {
    const fireteams = (kt.fireteams ?? []) as Raw[];
    const operatives: Kt21Operative[] = [];
    for (const ft of fireteams) {
      for (const op of ft.operatives ?? []) {
        const mv = parseMove(String(op.M ?? ''));
        const keywords = String(op.keywords ?? '').split(',').map((k: string) => k.trim()).filter(Boolean);
        const abilities: RuleText[] = [
          ...(op.abilities ?? []).map((a: Raw) => ({ id: String(a.abilityid), name: String(a.title), kind: 'ability' as const, text: htmlToText(a.description) })),
          ...(op.uniqueactions ?? []).map((a: Raw) => ({
            id: String(a.uniqueactionid ?? a.title), name: String(a.title), kind: 'action' as const, ap: n(a.AP), text: htmlToText(a.description),
          })),
        ];
        operatives.push({
          id: `${ft.fireteamid}-${op.opid}`,
          name: String(op.opname),
          stats: { M: mv.inches, mShape: mv.shape, mCount: mv.count, APL: n(op.APL), GA: n(op.GA), DF: n(op.DF), SV: n(op.SV), W: n(op.W) },
          keywords,
          weapons: uniqueIds((op.weapons ?? []).map(weapon)),
          abilities: uniqueIds(abilities),
          max: n(op.fireteammax) || undefined,
          isLeader: keywords.some((k) => k.toUpperCase() === 'LEADER'),
          fireteamId: fireteams.length > 1 ? String(ft.fireteamid) : undefined,
          specialisms: String(op.specialisms ?? '').split(',').map((s: string) => s.trim()).filter(Boolean),
          baseSize: n(op.basesize) || undefined,
          portrait: portrait(kt.factionid, kt.killteamid, ft.fireteamid, op.opid),
        });
      }
    }
    const ploys: Ploy[] = [
      ...(kt.ploys?.strat ?? []).map((p: Raw) => ({ id: `S-${p.ployid}`, name: String(p.ployname), kind: 'strategic' as const, cp: n(p.CP), text: htmlToText(p.description) })),
      ...(kt.ploys?.tac ?? []).map((p: Raw) => ({ id: `T-${p.ployid}`, name: String(p.ployname), kind: 'tactical' as const, cp: n(p.CP), text: htmlToText(p.description) })),
    ];
    const equipment = uniqueIds<EquipmentItem<Kt21WeaponProfile>>((kt.equipments ?? [])
      .map((e: Raw) => (e.u ? universal[e.u] : e))
      .filter((e: Raw | undefined): e is Raw => !!e)
      .filter((e: Raw) => e.eqcategory !== 'Battle Honour')
      .map(equipmentItem));
    const teamTacOps: TacOp[] = (kt.tacopids ?? [])
      .map((id: string) => tacops[id])
      .filter(Boolean)
      .map((t: Raw) => ({ id: String(t.tacopid), name: String(t.title), archetype: String(t.archetype), text: htmlToText(t.description) }));
    const archetypes = [...new Set(fireteams.flatMap((f) => String(f.archetype ?? '').split('/').map((s) => s.trim()).filter(Boolean)))];
    teams.push({
      id: `${kt.factionid}-${kt.killteamid}`,
      edition: 'kt21',
      factionId: String(kt.factionid),
      name: String(kt.killteamname),
      keyword: kt.customkeyword ? String(kt.customkeyword) : undefined,
      archetypes,
      composition: htmlToText(kt.killteamcomp),
      fireteams: fireteams.map((f) => ({
        id: String(f.fireteamid), name: String(f.fireteamname),
        archetypes: String(f.archetype ?? '').split('/').map((s) => s.trim()).filter(Boolean),
        max: n(f.killteammax) || undefined,
      })),
      operatives,
      ploys,
      equipment,
      rules: [],
      description: htmlToText(kt.description) || undefined,
      portrait: portrait(kt.factionid, kt.killteamid, kt.killteamid),
      tacOps: teamTacOps,
    });
  }
  const archetypeTacOps: TacOp[] = Object.values(tacops)
    .filter((t: Raw) => /^(Infiltration|Recon|Security|Seek (and|&) Destroy)$/i.test(String(t.archetype)))
    .map((t: Raw) => ({ id: String(t.tacopid), name: String(t.title), archetype: String(t.archetype), text: htmlToText(t.description) }));
  const universalEquipment = Object.values(universal)
    .filter((e: Raw) => e.eqcategory === 'Equipment' || e.eqcategory === 'Rare Equipment')
    .map(equipmentItem);
  return {
    id: 'kt21-ktdash', edition: 'kt21', schemaVersion: DATA_SCHEMA_VERSION, title: 'Kill Team 2021 (KTDash)',
    source: { kind: 'ktdash', label: String(d.source ?? 'KTDash offline data'), importedAt: new Date().toISOString(), files },
    factions, teams, universalEquipment, tacOps: archetypeTacOps,
  };
}
