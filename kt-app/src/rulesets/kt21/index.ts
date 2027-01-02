import type { Issue, Kt21Operative, Kt21Team, Roster } from '../../core/types.ts';
import { advancePhase, applyWounds, belowHalfWounds, log, setInitiative, sideOperatives, updateSide } from '../../core/match.ts';
import { uid } from '../../core/ids.ts';
import { displaySettings } from '../../core/settings.ts';
import type { CostLine, RulesetAdapter } from '../types.ts';
import { kt21Counts, kt21Fill, kt21Starter, kt21Weighted, usualWeaponIds } from './fill.ts';
import { formatMove } from './gauges.ts';
import { CHOICES_NOTE, TEAM_SIZES } from './pageWords.ts';
import { KT21_RULES } from './rules.ts';
import { explainWeaponRule } from './weapon-rules.ts';

export const KT21_EP_LIMIT = 10;
/** What the asterisk behind an item's name means (DECISIONS M140), and in the three kill teams whose book gives it another meaning (M144). The old page has the same lines: KTOnce in js/app.js, with the pages */
const MARK = '* You can select this equipment only once per battle. An operative that already carries it counts as that selection.';
const OWN_MARK: Record<string, string> = {
  'AEL-COM': '* An operative can have only one of the marked items that are not grenades. Each marked grenade can be selected only once per battle.',
  'IMP-NOV': '* You can select this equipment up to twice, but a Frag Grenade or a Krak Grenade only once per battle.',
  'ORK-KOM': '* You can select this equipment up to twice, but a Stikkbomb or Dynamite only once per battle.',
};
export const KT21_LEADER_CP = 2;
export const KT21_CP_PER_TP = 1;
const PHASES = ['Initiative', 'Strategy', 'Firefight'];
const VP = [
  { key: 'primary', label: 'Primary', max: 12 },
  { key: 'tac1', label: 'Tac Op 1', max: 2 },
  { key: 'tac2', label: 'Tac Op 2', max: 2 },
  { key: 'tac3', label: 'Tac Op 3', max: 2 },
  { key: 'painted', label: 'Painted', max: 2 },
];

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };

function typeOf(team: Kt21Team, typeId: string): Kt21Operative | undefined {
  return team.operatives.find((o) => o.id === typeId);
}

export function isLeader(t: Kt21Operative | undefined): boolean {
  return !!t && (t.isLeader || t.keywords.some((k) => k.toUpperCase() === 'LEADER'));
}

export function kt21Ep(roster: Pick<Roster, 'operatives'>, team: Kt21Team): number {
  let ep = 0;
  for (const o of roster.operatives) for (const id of o.equipmentIds) ep += team.equipment.find((e) => e.id === id)?.cost ?? 0;
  return ep;
}

/** Number of fire teams the composition text asks for ("consists of two fire teams"), if stated. */
export function fireteamsRequired(team: Kt21Team): number | undefined {
  const m = team.composition?.match(/\b(one|two|three|four|five|\d)\s+fire\s?teams?\b/i);
  if (!m) return undefined;
  const w = m[1].toLowerCase();
  return NUMBER_WORDS[w] ?? Number(w);
}

/** The "X of X" lines: one for a kill team with one fire team, one per fire team in use otherwise. */
function operativeLines(roster: Pick<Roster, 'operatives'>, team: Kt21Team): CostLine[] {
  const all = { key: 'ops', label: 'Operatives', value: roster.operatives.length };
  if (!kt21Starter(team)) return [all];
  const counts = kt21Counts(roster, team);
  if ((team.fireteams?.length ?? 0) <= 1) {
    const [{ value, limit }] = counts;
    return kt21Weighted(team) ? [{ ...all, key: 'models' }, { key: 'ops', label: 'Selections', value, limit }] : [{ ...all, value, limit }];
  }
  const used = counts.filter((c) => c.value);
  // Nothing taken yet: no fire team is chosen, so no size is claimed
  if (!used.length) return [all];
  return used.map((c) => ({ key: `ft-${c.id}`, label: c.name, value: c.value, limit: c.limit }));
}

export const kt21: RulesetAdapter<Kt21Team> = {
  edition: 'kt21',
  label: 'Kill Team 2021',
  short: 'KT21',
  rosterIs: 'A roster is your saved list of operatives. For each battle you pick your kill team from it.',
  figure: 'operative',
  turnLabel: 'Turning point',
  maxTurns: 4,
  phases: PHASES,
  vpCategories: VP,
  maxVp: 20,
  statColumns: [
    { key: 'M', label: 'M' }, { key: 'APL', label: 'APL' }, { key: 'GA', label: 'GA' },
    { key: 'DF', label: 'DF' }, { key: 'SV', label: 'SV' }, { key: 'W', label: 'W' },
  ],
  formatStat(op, key) {
    const s = op.stats;
    if (s.blank?.some((k) => k === key)) return '-';
    if (key === 'M') return s.mCount ? formatMove(s.mCount, s.mShape) : `${s.M}"`;
    if (key === 'SV') return `${s.SV}+`;
    return String((s as unknown as Record<string, number>)[key] ?? '-');
  },
  settings: displaySettings('operative', 'Operative'), // KTDash's own pages have all of this edition's (../settings.html)
  defaultRosterSettings: () => ({}),
  newRosterOperative(type) {
    return { uid: uid('op'), typeId: type.id, weaponIds: usualWeaponIds(type), equipmentIds: [] };
  },
  fillTeam: (roster, team) => kt21Fill(roster, team, (type) => kt21.newRosterOperative(type)),
  costs(roster, team) {
    return [
      { key: 'ep', label: 'Equipment points', value: kt21Ep(roster, team), limit: KT21_EP_LIMIT },
      ...operativeLines(roster, team),
    ];
  },
  validate(roster, team) {
    const issues: Issue[] = [];
    const ep = kt21Ep(roster, team);
    if (ep > KT21_EP_LIMIT) issues.push({ level: 'error', code: 'ep', message: `${ep} EP of equipment; the limit is ${KT21_EP_LIMIT}.` });
    const leaders = roster.operatives.filter((o) => isLeader(typeOf(team, o.typeId)));
    if (leaders.length > 1) issues.push({ level: 'error', code: 'leader', message: 'Only one LEADER operative is allowed.' });
    if (leaders.length === 0 && team.operatives.some(isLeader)) issues.push({ level: 'warn', code: 'leader', message: 'No LEADER selected (matched play gives +2 CP for one).' });
    const counts = new Map<string, number>();
    for (const o of roster.operatives) {
      counts.set(o.typeId, (counts.get(o.typeId) ?? 0) + 1);
      const dup = o.equipmentIds.filter((id, i, a) => a.indexOf(id) !== i);
      if (dup.length) issues.push({ level: 'error', code: 'eq-dup', uid: o.uid, message: 'An operative can\'t take the same equipment twice.' });
      if (!o.weaponIds.length) issues.push({ level: 'warn', code: 'weapons', uid: o.uid, message: `${typeOf(team, o.typeId)?.name ?? 'Operative'} has no weapons selected.` });
    }
    for (const [id, n] of counts) {
      const t = typeOf(team, id);
      if (!t) issues.push({ level: 'error', code: 'unknown', message: `Unknown operative type ${id}.` });
      else if (t.max && n > t.max) issues.push({ level: 'error', code: 'max', message: `${t.name}: ${n} taken, max ${t.max}.` });
    }
    const rare = new Map<string, number>();
    for (const o of roster.operatives) for (const id of o.equipmentIds) {
      const e = team.equipment.find((x) => x.id === id);
      if (e?.category === 'Rare Equipment') rare.set(id, (rare.get(id) ?? 0) + 1);
    }
    for (const [id, n] of rare) if (n > 1) issues.push({ level: 'warn', code: 'rare', message: `${team.equipment.find((e) => e.id === id)?.name}: rare equipment taken ${n} times.` });
    if ((team.fireteams?.length ?? 0) > 1) {
      const used = new Set(roster.operatives.map((o) => typeOf(team, o.typeId)?.fireteamId).filter(Boolean));
      const need = fireteamsRequired(team);
      if (need && used.size > need) issues.push({ level: 'error', code: 'fireteams', message: `Operatives come from ${used.size} fire teams; this kill team uses ${need}.` });
    }
    return issues;
  },
  matchOperatives(roster, team, side) {
    return roster.operatives.map((ro) => {
      const t = typeOf(team, ro.typeId);
      const w = t?.stats.W ?? 1;
      return {
        uid: `${side}-${ro.uid}`, side, typeId: ro.typeId, name: ro.name || t?.name || 'Operative',
        maxWounds: w, wounds: w, incapacitated: false, activated: false, order: 'conceal' as const,
        weaponIds: ro.weaponIds, equipmentIds: ro.equipmentIds,
      };
    });
  },
  startMatch(state, teams) {
    let s = state;
    for (const side of [0, 1] as const) {
      const team = teams[side];
      const hasLeader = !!team && sideOperatives(state, side).some((o) => isLeader(typeOf(team, o.typeId)));
      s = updateSide(s, side, (x) => ({
        ...x,
        cp: hasLeader ? KT21_LEADER_CP : 0,
        teamName: team?.name ?? x.teamName,
        startingOperatives: sideOperatives(state, side).length,
      }));
    }
    return s;
  },
  nextPhase(state) {
    return advancePhase(state, PHASES, kt21.maxTurns, (s) => {
      let out = s;
      for (const side of [0, 1] as const) out = updateSide(out, side, (x) => ({ ...x, cp: x.cp + KT21_CP_PER_TP }));
      return log(out, `Both players gain ${KT21_CP_PER_TP} CP`);
    });
  },
  applyDamage: applyWounds,
  rounds: () => kt21.maxTurns,
  setInitiative,
  ployBarred: () => undefined, // not judged yet: the Kill Team 2021 move brings it (game-5)
  pending: () => ({ ready: 0 }),
  operativeState(op) {
    if (op.incapacitated) return { out: true, injured: false, badges: [{ text: 'Incapacitated', bad: true }] };
    const injured = belowHalfWounds(op.wounds, op.maxWounds);
    return { out: false, injured, badges: injured ? [{ text: 'Injured: -● M, BS/WS +1', bad: true }] : [] };
  },
  totalVp(state, side) {
    const vp = state.sides[side].vp;
    return VP.reduce((a, c) => a + Math.min(c.max ?? Infinity, vp[c.key] ?? 0), 0);
  },
  rules: KT21_RULES,
  explainWeaponRule,
  equipmentNote(team) {
    return team.equipment.some((e) => e.category === 'Equipment' && e.name.endsWith('*')) ? OWN_MARK[team.id] ?? MARK : undefined;
  },
  choicesNote: (team) => CHOICES_NOTE[team.id],
  teamSize: (team) => TEAM_SIZES[team.id],
};
