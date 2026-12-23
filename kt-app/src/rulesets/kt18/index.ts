import type { Issue, Kt18Operative, Kt18Team, MatchOperative, MatchState, Roster } from '../../core/types.ts';
import { advancePhase, log, sideOperatives, sumVp, updateOperative, updateSide } from '../../core/match.ts';
import { uid } from '../../core/ids.ts';
import type { RulesetAdapter } from '../types.ts';
import { startingWeaponIds } from '../../core/roster.ts';
import { KT18_SPECIALISTS, kt18Fill } from './fill.ts';
import { KT18_RULES, KT18_SPECIALISMS } from './rules.ts';

export const KT18_POINTS_PRESETS = [
  { label: 'Core (100)', value: 100 },
  { label: 'Elites (125)', value: 125 },
  { label: 'Commanders (200)', value: 200 },
];
export const KT18_MAX_MODELS = 20;
export { KT18_SPECIALISTS as KT18_MAX_SPECIALISTS };
export const KT18_CP_PER_ROUND = 1;
const PHASES = ['Initiative', 'Movement', 'Psychic', 'Shooting', 'Fight', 'Morale'];
const VP_KEYS = ['mission', 'bonus'];

function typeOf(team: Kt18Team, typeId: string): Kt18Operative | undefined {
  return team.operatives.find((o) => o.id === typeId);
}

export function kt18ModelCost(team: Kt18Team, ro: Roster['operatives'][number]): number {
  const t = typeOf(team, ro.typeId);
  if (!t) return 0;
  let pts = t.cost ?? 0;
  for (const wid of ro.weaponIds) pts += t.weapons.find((w) => w.id === wid)?.cost ?? 0;
  for (const eid of ro.equipmentIds) pts += team.equipment.find((e) => e.id === eid)?.cost ?? 0;
  return pts;
}

export function kt18Points(roster: Pick<Roster, 'operatives'>, team: Kt18Team): number {
  return roster.operatives.reduce((a, ro) => a + kt18ModelCost(team, ro), 0);
}

const COMMANDER_SPECIALISMS = ['Ferocity', 'Fortitude', 'Leadership', 'Logistics', 'Melee', 'Psyker', 'Shooting', 'Stealth', 'Strategist', 'Strength'];

/** By keyword or, as many catalogue entries lack it, by having only the specialisms that commanders choose from. */
export function isCommander(t: Kt18Operative | undefined): boolean {
  if (!t) return false;
  return t.keywords.some((k) => k.toUpperCase() === 'COMMANDER') || (!!t.specialisms?.length && t.specialisms.every((s) => COMMANDER_SPECIALISMS.includes(s)));
}

/** What a model can be: its specialisms, and Leader, which the catalogue leaves out. */
export function kt18Choices(t: Kt18Operative): string[] {
  const own = t.specialisms?.length ? t.specialisms : KT18_SPECIALISMS;
  return isCommander(t) || own.includes('Leader') ? own : ['Leader', ...own];
}

export type BrokenCheck = { kind: 'auto' | 'test' | 'none'; target?: number; affected: number; total: number };

/** What the morale phase broken check requires for one side. */
export function kt18BrokenCheck(state: MatchState, side: 0 | 1, ldOf: (op: MatchOperative) => number): BrokenCheck {
  const ops = sideOperatives(state, side);
  const affected = ops.filter((o) => o.incapacitated || o.shaken || (o.fleshWounds ?? 0) > 0).length;
  const total = ops.length;
  if (total === 0) return { kind: 'none', affected, total };
  if (affected === total) return { kind: 'auto', affected, total };
  if (affected * 2 > total) {
    const lds = ops.filter((o) => !o.incapacitated && !o.shaken).map(ldOf);
    return { kind: 'test', target: Math.max(0, ...lds), affected, total };
  }
  return { kind: 'none', affected, total };
}

/** Resolve an injury roll result picked by the player in the tracker. */
export function kt18ResolveInjury(state: MatchState, opUid: string, result: 'flesh' | 'ooa'): MatchState {
  const s = updateOperative(state, opUid, (o) => {
    if (result === 'ooa' || (o.fleshWounds ?? 0) >= 3) return { ...o, wounds: 0, incapacitated: true };
    return { ...o, wounds: 1, fleshWounds: (o.fleshWounds ?? 0) + 1 };
  });
  const op = s.operatives.find((o) => o.uid === opUid);
  return log(s, `${op?.name}: ${op?.incapacitated ? 'out of action' : `flesh wound (${op?.fleshWounds})`}`);
}

export const kt18: RulesetAdapter<Kt18Team> = {
  edition: 'kt18',
  label: 'Kill Team 2018',
  short: 'KT18',
  turnLabel: 'Battle round',
  maxTurns: 7,
  phases: PHASES,
  vpCategories: [
    { key: 'mission', label: 'Mission VP' },
    { key: 'bonus', label: 'Bonus VP' },
  ],
  statColumns: ['M', 'WS', 'BS', 'S', 'T', 'W', 'A', 'Ld', 'Sv'].map((k) => ({ key: k, label: k })),
  formatStat(op, key) {
    const s = op.stats as unknown as Record<string, number | undefined>;
    const v = s[key];
    if (v === undefined || v === null) return '-';
    if (key === 'M') return `${v}"`;
    if (key === 'WS' || key === 'BS' || key === 'Sv') return v ? `${v}+` : '-';
    return String(v);
  },
  defaultRosterSettings: () => ({ pointsLimit: 100 }),
  newRosterOperative(type) {
    return { uid: uid('op'), typeId: type.id, weaponIds: startingWeaponIds(type), equipmentIds: [] };
  },
  fillTeam(roster, team) {
    return kt18Fill(team, roster.operatives, roster.settings.pointsLimit ?? 100, KT18_MAX_MODELS, (ro) => kt18ModelCost(team, ro));
  },
  typeLimit: (type) => type.max,
  costs(roster, team) {
    return [
      { key: 'points', label: 'Points', value: kt18Points(roster, team), limit: roster.settings.pointsLimit ?? 100 },
      { key: 'models', label: 'Models', value: roster.operatives.length, limit: KT18_MAX_MODELS },
      {
        key: 'specialists', label: 'Specialists',
        value: roster.operatives.filter((o) => o.specialism && !isCommander(typeOf(team, o.typeId))).length,
        limit: KT18_SPECIALISTS,
      },
    ];
  },
  validate(roster, team) {
    const issues: Issue[] = [];
    const limit = roster.settings.pointsLimit ?? 100;
    const pts = kt18Points(roster, team);
    if (pts > limit) issues.push({ level: 'error', code: 'points', message: `${pts} points is over the ${limit} point limit.` });
    if (roster.operatives.length > KT18_MAX_MODELS) issues.push({ level: 'error', code: 'models', message: `A command roster holds at most ${KT18_MAX_MODELS} models.` });
    const leaders = roster.operatives.filter((o) => o.specialism === 'Leader');
    if (leaders.length === 0) issues.push({ level: 'error', code: 'leader', message: 'Pick one model as the Leader.' });
    if (leaders.length > 1) issues.push({ level: 'error', code: 'leader', message: 'Only one Leader is allowed.' });
    const specs = roster.operatives.filter((o) => o.specialism && !isCommander(typeOf(team, o.typeId)));
    if (specs.length > KT18_SPECIALISTS) issues.push({ level: 'error', code: 'specialists', message: 'At most a Leader and three other specialists.' });
    const seen = new Map<string, number>();
    for (const o of specs) seen.set(o.specialism!, (seen.get(o.specialism!) ?? 0) + 1);
    for (const [s, n] of seen) if (n > 1) issues.push({ level: 'error', code: 'specialism-dup', message: `${s} is taken ${n} times; each specialism once.` });
    const counts = new Map<string, number>();
    for (const o of roster.operatives) counts.set(o.typeId, (counts.get(o.typeId) ?? 0) + 1);
    for (const [id, n] of counts) {
      const t = typeOf(team, id);
      if (!t) issues.push({ level: 'error', code: 'unknown', message: `Unknown model type ${id}.` });
      else if (t.max && n > t.max) issues.push({ level: 'error', code: 'max', message: `${t.name}: ${n} taken, max ${t.max}.` });
    }
    const commanders = roster.operatives.filter((o) => isCommander(typeOf(team, o.typeId)));
    if (commanders.length > 0 && limit < 200) issues.push({ level: 'warn', code: 'commander', message: 'Commanders are normally used in Commanders games (200 points).' });
    for (const o of roster.operatives) {
      const t = typeOf(team, o.typeId);
      if (o.specialism && o.specialism !== 'Leader' && t?.specialisms?.length && !t.specialisms.includes(o.specialism))
        issues.push({ level: 'warn', code: 'specialism', uid: o.uid, message: `${t.name} can't normally take ${o.specialism}.` });
    }
    return issues;
  },
  matchOperatives(roster, team, side) {
    return roster.operatives.map((ro) => {
      const t = typeOf(team, ro.typeId);
      const w = t?.stats.W ?? 1;
      return {
        uid: `${side}-${ro.uid}`, side, typeId: ro.typeId, name: ro.name || t?.name || 'Model',
        maxWounds: w, wounds: w, incapacitated: false, activated: false, fleshWounds: 0, shaken: false, readied: false,
        weaponIds: ro.weaponIds, equipmentIds: ro.equipmentIds,
      };
    });
  },
  startMatch(state, teams) {
    let s = state;
    for (const side of [0, 1] as const) {
      s = updateSide(s, side, (x) => ({ ...x, cp: 0, startingOperatives: sideOperatives(state, side).length, teamName: teams[side]?.name ?? x.teamName }));
    }
    return s;
  },
  nextPhase(state) {
    const next = advancePhase(state, PHASES, kt18.maxTurns, (s) => {
      let out = s;
      for (const side of [0, 1] as const) out = updateSide(out, side, (x) => ({ ...x, cp: x.cp + KT18_CP_PER_ROUND }));
      return log(out, `Both players gain ${KT18_CP_PER_ROUND} CP`);
    });
    // Models act once in every phase, not once per battle round.
    return next === state || next.finished ? next : { ...next, operatives: next.operatives.map((o) => ({ ...o, activated: false })) };
  },
  applyDamage(state, opUid, amount) {
    const op = state.operatives.find((o) => o.uid === opUid);
    if (!op) return state;
    const wounds = Math.max(0, Math.min(op.maxWounds, op.wounds - amount));
    if (wounds === op.wounds) return state;
    return updateOperative(state, opUid, (o) => ({ ...o, wounds, incapacitated: amount < 0 ? false : o.incapacitated }));
  },
  statusBadges(op, type) {
    const b: string[] = [];
    if (op.incapacitated) return ['Out of action'];
    if (op.wounds === 0) b.push('Injury roll!');
    if (op.fleshWounds) b.push(`${op.fleshWounds} flesh wound${op.fleshWounds > 1 ? 's' : ''}`);
    if (op.shaken) b.push('Shaken');
    if (op.readied) b.push('Readied');
    if (type && op.fleshWounds) b.push(`-${op.fleshWounds} to hit`);
    return b;
  },
  totalVp(state, side) {
    return sumVp(state.sides[side].vp, VP_KEYS);
  },
  rules: KT18_RULES,
};

export { KT18_SPECIALISMS };
