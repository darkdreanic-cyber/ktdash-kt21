// "Fill my team" and the "X of X" counts for Kill Team 2021: what js/fill-team.js (repository root) does on the old roster pages.
import type { Kt21Operative, Kt21Team, Roster, RosterOperative } from '../../core/types.ts';
import { byName, readStarter, withPackNames, type Starter } from '../starters.ts';
import { KT21_ALSO, KT21_SELECTIONS, KT21_SIZES, KT21_STARTERS } from './starters.ts';

/** One line of the count: a fire team, or the whole kill team where it has one fire team. */
export interface Kt21Count {
  /** Fire team id. */
  id: string;
  name: string;
  /** Selections taken: the operatives, by what each counts. */
  value: number;
  /** Selections it can have, for as many fire teams of this kind as `value` needs; undefined where the text gives no size. */
  limit?: number;
}

type Part = { fireteamId: string; ops: Starter<Kt21Operative>[] };
type Have = Pick<Roster, 'operatives'>;

const fireteamOf = (team: Kt21Team, type: Kt21Operative | undefined): string => type?.fireteamId ?? team.fireteams?.[0]?.id ?? '';
const leads = (t: Kt21Operative | undefined): boolean => !!t && (t.isLeader || t.keywords.some((k) => k.toUpperCase() === 'LEADER'));
const weightOf = (team: Kt21Team, typeId: string): number => KT21_SELECTIONS[team.id]?.[typeId] ?? 1;
const isAlso = (team: Kt21Team, typeId: string): boolean => !!KT21_ALSO[team.id]?.includes(typeId);

/** Its default weapons, and its first ranged or close combat weapon where the card marks no default of that kind. Not equipment or psychic weapons. */
export function usualWeaponIds(type: Kt21Operative): string[] {
  const out = type.weapons.filter((w) => w.isDefault);
  for (const kind of ['ranged', 'melee'] as const) {
    const own = type.weapons.filter((w) => w.type === kind && !w.kind);
    if (own.length && !out.some((w) => w.type === kind && !w.kind)) out.push(own[0]);
  }
  return out.map((w) => w.id);
}

/** The ready-made team by fire team; undefined where there is none, or where the cards no longer fit its text. */
export function kt21Starter(edited: Kt21Team): Part[] | undefined {
  const text = KT21_STARTERS[edited.id];
  if (!text) return undefined;
  const fireteams = edited.fireteams ?? [];
  const cards = edited.operatives.map(withPackNames);
  try {
    return text.split('|').map((part) => {
      const at = part.indexOf(':');
      const ft = fireteams.length > 1 ? byName(fireteams, part.slice(0, at)) : fireteams[0];
      if (!ft) throw new Error(`No fire team "${part.slice(0, at)}"`);
      const own = cards.filter((o) => fireteamOf(edited, o) === ft.id);
      const ops = part.replace(/^[^;=]*:/, '').split(';').flatMap((entry) => {
        const all = / = all\s*$/.test(entry);
        return readStarter(all ? entry.replace(/ = all\s*$/, '') : entry, own)
          .map((s) => (all ? { ...s, weaponIds: s.type.weapons.map((w) => w.id) } : s));
      });
      return { fireteamId: ft.id, ops };
    });
  } catch {
    return undefined; // the cards no longer fit the text: no ready-made team to offer, but the page still opens
  }
}

interface Row { id: string; name: string; size: number; n: number; also: number }

function rows(roster: Have, team: Kt21Team, parts: Part[] | undefined): Row[] {
  const fireteams = team.fireteams ?? [];
  const row = (id: string): Row => ({ id, name: fireteams.find((f) => f.id === id)?.name ?? team.name, size: KT21_SIZES[team.id]?.[id] ?? 0, n: 0, also: 0 });
  const list = (parts ?? [{ fireteamId: fireteams[0]?.id ?? '' }]).map((p) => row(p.fireteamId));
  for (const o of roster.operatives) {
    const type = team.operatives.find((t) => t.id === o.typeId);
    // An operative whose card the team no longer has still counts, in the first line
    const id = type ? fireteamOf(team, type) : list[0].id;
    let at = list.find((x) => x.id === id);
    if (!at) list.push((at = row(id)));
    if (isAlso(team, o.typeId)) at.also++;
    else at.n += weightOf(team, o.typeId);
  }
  return list;
}

const teamsOf = (r: Row): number => (r.n || r.also ? Math.max(1, Math.ceil(Math.ceil(r.n) / (r.size || Math.ceil(r.n) || 1))) : 0);

/** How many selections each fire team of a roster has, and how many it can have. The ready-made team's fire teams come first. */
export function kt21Counts(roster: Have, team: Kt21Team): Kt21Count[] {
  // Only a kill team made of fire teams can take one twice
  const twice = (team.fireteams?.length ?? 0) > 1;
  return rows(roster, team, kt21Starter(team)).map((r) => ({
    id: r.id, name: r.name, value: Math.ceil(r.n) + r.also,
    ...(r.size && { limit: r.size * (twice ? Math.max(1, teamsOf(r)) : 1) + Math.min(r.also, 1) }),
  }));
}

/** Whether some operative of the team counts as more or less than one selection. */
export const kt21Weighted = (team: Kt21Team): boolean => team.id in KT21_SELECTIONS;

/** What finishes a roster: the ready-made team without what the roster already has, as far as there is room. */
export function kt21Fill(roster: Have, team: Kt21Team, make: (type: Kt21Operative) => RosterOperative): RosterOperative[] {
  const parts = kt21Starter(team);
  if (!parts) return [];
  const have = roster.operatives.map((o) => o.typeId);
  const leaders = parts.reduce((n, p) => n + p.ops.filter((o) => leads(o.type)).length, 0);
  const led = leaders === 1 && roster.operatives.some((o) => leads(team.operatives.find((t) => t.id === o.typeId)));
  const list = rows(roster, team, parts);
  let free = parts.length - list.reduce((sum, r) => sum + teamsOf(r), 0);
  const out: RosterOperative[] = [];
  parts.forEach((p, i) => {
    const row = list[i];
    let room = row.size - row.n;
    if (!row.n && !row.also && free-- <= 0) return;
    for (const { type, weaponIds } of p.ops) {
      const at = have.indexOf(type.id);
      if (at >= 0) { have.splice(at, 1); continue; }
      if (led && leads(type)) continue;
      if (isAlso(team, type.id)) {
        if (row.also) continue;
        row.also++;
      } else {
        const weight = weightOf(team, type.id);
        if (weight > room) continue;
        room -= weight;
      }
      // The pack's own card, not the copy with the pack's names
      const card = team.operatives.find((t) => t.id === type.id)!;
      out.push({ ...make(card), ...(weaponIds && { weaponIds }) });
    }
  });
  return out;
}
