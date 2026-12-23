// KTDash's own Kill Team 2021 data file (data/kt21.js, `window.KT21DATA = {...}`) as a data pack: for the importer, and for the
// dice calculator on the published site, where KT21 stays on KTDash's pages.
//
// Left out on purpose (tests/kt21-data.test.ts fails when the file has a field that is neither read nor listed here):
// - basesize: 32 for all 553 operatives, from a Kroot Hound to a Custodian Guard: a filler, not a fact.
// - lore of operatives and fire teams (their `description`): no page of KTDash shows it. That of kill teams and factions is read.
// - opseq, wepseq, eqseq, tacopseq and the seq of factions and fire teams: the pages use the order of the lists, and so does this.
//   opseq even contradicts it in places. A Tac Op's number ("Security 3") is its place among the team's Tac Ops of that archetype.
// - captures, bookOrder: about how the file was made.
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

function equipmentItem(e: Raw): EquipmentItem<Kt21WeaponProfile> {
  return {
    id: String(e.eqid),
    name: String(e.eqname),
    text: htmlToText(e.eqdescription),
    cost: n(e.eqpts),
    costText: unlessNumber(e.eqpts),
    category: e.eqcategory || 'Equipment',
    weapon: e.weapon ? weapon(e.weapon) : undefined,
    effect: effect(e),
  };
}

/** For campaigns, not for a single game. */
const isCampaign = (e: EquipmentItem) => ['Battle Honour', 'Battle Scar', 'Rare Equipment'].includes(e.category!);

/** Whether an operative may take an item: the rule of the old roster editor (initEditOp in js/app.js). */
function mayTake(e: Raw, fireteamid: string, opid: string): boolean {
  return (e.fireteamid === fireteamid && (e.opid === opid || e.opid === '')) || (e.fireteamid === '' && e.opid === '');
}

function ploy(p: Raw, kind: 'strategic' | 'tactical'): Ploy {
  return {
    id: `${kind === 'strategic' ? 'S' : 'T'}-${p.ployid}`, name: String(p.ployname), kind,
    cp: n(p.CP), cpText: unlessNumber(p.CP), text: htmlToText(p.description),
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
    const limited = ownItems.some((e) => e.fireteamid || e.opid);
    for (const ft of fireteams) {
      for (const op of ft.operatives ?? []) {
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
        composition: htmlToText(f.fireteamcomp) || undefined,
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
    .map((t: Raw) => ({ id: String(t.tacopid), name: String(t.title), archetype: String(t.archetype), text: htmlToText(t.description) }));
  const shared = Object.values((d.universaleq ?? {}) as Record<string, Raw>).map(equipmentItem);
  return {
    id: 'kt21-ktdash', edition: 'kt21', schemaVersion: DATA_SCHEMA_VERSION, title: 'Kill Team 2021 (KTDash)',
    source: { kind: 'ktdash', label: String(d.source ?? 'KTDash offline data'), importedAt: new Date().toISOString(), files },
    factions, teams, universalEquipment: [], campaign: shared.filter(isCampaign), unlisted: shared.filter((e) => !isCampaign(e)), tacOps: archetypeTacOps,
  };
}
