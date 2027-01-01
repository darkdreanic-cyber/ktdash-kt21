import type { Issue, Kt24Operative, Kt24Team, MatchState } from '../../core/types.ts';
import { advancePhase, applyWounds, belowHalfWounds, log, sideOperatives, startingVp, updateSide } from '../../core/match.ts';
import { uid } from '../../core/ids.ts';
import { optionTaken } from '../../core/options.ts';
import { displaySettings, switchOptions, settingsFrom, upTo, type AnySetting } from '../../core/settings.ts';
import type { RulesetAdapter } from '../types.ts';
import { missingFrom, readStarter, withPackNames, type Starter } from '../starters.ts';
import { selections, startingLoadout, teamSize, typeLimit } from './composition.ts';
import { KT24_STARTERS } from './starters.ts';
import { KT24_START_CP, killOpVp, kt24CpWaiting, kt24KillGrades, kt24LeftReady, kt24PloyBarred, kt24SetInitiative, primaryBonus } from './game.ts';
import { KT24_RULES } from './rules.ts';
import { kt24Shown } from './shown.ts';

export const KT24_EQUIPMENT_LIMIT = 4;
const PHASES = ['Strategy', 'Firefight'];

const SETTINGS: AnySetting[] = [
  ...displaySettings('operative', 'Operative'),
  {
    key: 'injuries', group: 'game', title: 'Auto-Apply Injuries', initial: false, options: switchOptions(['magic', 'bars']),
    about: 'In a game, shows an injured operative with 2" less Move and its Hit 1 worse. It doesn\'t know the rules that ignore injuries.',
  },
  {
    key: 'closeQuarters', group: 'game', title: 'Close Quarters', initial: false, options: switchOptions(),
    about: 'Gallowdark and Tomb World: adds Lethal 5+ to weapons with Blast x, Torrent x or a Devastating with a distance.',
  },
  {
    key: 'startVp', group: 'dashboard', title: 'Starting VP', initial: 0, options: upTo(6),
    about: 'Victory Points both players start a game with. The rules start at 0; more is a head start you agree on.',
  },
  {
    key: 'startCp', group: 'dashboard', title: 'Starting CP', initial: KT24_START_CP, options: upTo(6),
    about: `Command Points both players start a game with. The rules start at ${KT24_START_CP}, before the first Strategy phase adds 1.`,
  },
  {
    key: 'autoCp', group: 'dashboard', title: 'Auto-Increment CP', initial: true, options: switchOptions(),
    about: 'Adds 1 CP every turning point; from the second, 2 for the player without initiative.',
  },
];

function typeOf(team: Kt24Team, typeId: string): Kt24Operative | undefined {
  return team.operatives.find((o) => o.id === typeId);
}

export function isLeader(t: Kt24Operative | undefined): boolean {
  return !!t && (t.isLeader || t.keywords.some((k) => k.toUpperCase() === 'LEADER'));
}

/** Expendable and the like: left out of the opponent's kill op, both when incapacitated and in the starting number. */
export function ignoredForKillOp(t: Kt24Operative | undefined): boolean {
  return !!t?.abilities.some((a) => /ignored for your opponent.s kill/i.test(a.text));
}

function derived(state: MatchState, side: 0 | 1): Record<string, number> {
  const grades = kt24KillGrades(state);
  const kill = killOpVp(grades[side], grades[1 - side], state.finished);
  const vp = state.sides[side].vp;
  const byOp: Record<string, number> = { crit: Math.min(6, vp.crit ?? 0), tac: Math.min(6, vp.tac ?? 0), kill };
  const p = state.sides[side].primaryOp;
  return { kill, killGrade: grades[side], primary: p ? primaryBonus(byOp[p]) : 0 };
}

export const kt24: RulesetAdapter<Kt24Team> = {
  edition: 'kt24',
  label: 'Kill Team 2024',
  short: 'KT24',
  rosterIs: 'A roster is your saved team.',
  figure: 'operative',
  turnLabel: 'Turning point',
  maxTurns: 4,
  phases: PHASES,
  vpCategories: [
    { key: 'crit', label: 'Crit Op', max: 6 },
    { key: 'tac', label: 'Tac Op', max: 6 },
  ],
  maxVp: 21,
  statColumns: [
    { key: 'APL', label: 'APL' }, { key: 'move', label: 'MOVE' }, { key: 'save', label: 'SAVE' }, { key: 'wounds', label: 'WOUNDS' },
  ],
  formatStat(op, key) {
    const s = op.stats;
    if (!s[key as keyof typeof s] && op.needsReview) return '?'; // not read from the card
    if (key === 'move') return `${s.move}"`;
    if (key === 'save') return s.save ? `${s.save}+` : '-';
    return String(s[key as keyof typeof s]);
  },
  settings: SETTINGS,
  shownAs: (type, settings, injured) => kt24Shown(type, settings.closeQuarters, injured && settings.injuries),
  defaultRosterSettings: () => ({}),
  newRosterOperative(type, team) {
    return { uid: uid('op'), typeId: type.id, weaponIds: startingLoadout(type, team), equipmentIds: [] };
  },
  fillTeam(roster, edited) {
    const text = KT24_STARTERS[edited.name];
    if (!text) return [];
    let team: Kt24Team;
    let starter: Starter<Kt24Operative>[];
    try {
      team = { ...edited, operatives: edited.operatives.map(withPackNames) };
      starter = readStarter(text, team.operatives);
    } catch {
      return []; // the cards no longer fit the text: no ready-made team to offer, but the page still opens
    }
    const have = roster.operatives.map((o) => typeOf(team, o.typeId));
    const led = have.some(isLeader);
    const missing = missingFrom(starter, have).filter((s) => !(led && isLeader(s.type)));
    const size = teamSize(team)?.count ?? Infinity;
    const added: Kt24Operative[] = [];
    return missing.flatMap(({ type, weaponIds }) => {
      if (selections([...have, ...added, type], team) > size) return [];
      added.push(type);
      return [{ ...kt24.newRosterOperative(type, team), ...(weaponIds && { weaponIds }) }];
    });
  },
  typeLimit: (type, team) => type.max ?? typeLimit(type, team),
  costs(roster, team) {
    const size = teamSize(team);
    return [
      ...(size?.weighted ? [{ key: 'models', label: 'Operatives', value: roster.operatives.length }] : []),
      { key: 'ops', label: size?.weighted ? 'Selections' : 'Operatives', value: selections(roster.operatives.map((o) => typeOf(team, o.typeId)), team), ...(size && { limit: size.count }) },
      { key: 'equipment', label: 'Equipment', value: roster.equipmentIds.length, limit: KT24_EQUIPMENT_LIMIT },
    ];
  },
  validate(roster, team) {
    const issues: Issue[] = [];
    if (roster.equipmentIds.length > KT24_EQUIPMENT_LIMIT) issues.push({ level: 'error', code: 'equipment', message: `At most ${KT24_EQUIPMENT_LIMIT} equipment selections.` });
    if (new Set(roster.equipmentIds).size !== roster.equipmentIds.length) issues.push({ level: 'error', code: 'equipment-dup', message: 'Each equipment option can be selected once.' });
    const leaders = roster.operatives.filter((o) => isLeader(typeOf(team, o.typeId)));
    // Brood Brothers: a Primus, Magus or Patriarch takes over from the Commander
    const second = /loses the Leader keyword/i.test(team.composition ?? '') ? 1 : 0;
    if (leaders.length > 1 + second) issues.push({ level: 'error', code: 'leader', message: 'Only one LEADER operative is allowed.' });
    if (leaders.length === 0 && team.operatives.some(isLeader)) issues.push({ level: 'warn', code: 'leader', message: 'No LEADER operative selected.' });
    const size = teamSize(team);
    const n = selections(roster.operatives.map((o) => typeOf(team, o.typeId)), team);
    if (size && n && n !== size.count) {
      issues.push(size.exact
        ? { level: 'warn', code: 'size', message: `${n} of ${size.count} ${size.weighted ? 'selections used' : 'operatives chosen'}.` }
        : { level: 'info', code: 'size', message: `${n} operatives chosen. This kill team usually has ${size.count}: see its composition.` });
    }
    const counts = new Map<string, number>();
    for (const o of roster.operatives) counts.set(o.typeId, (counts.get(o.typeId) ?? 0) + 1);
    for (const [id, n] of counts) {
      const t = typeOf(team, id);
      if (!t) issues.push({ level: 'error', code: 'unknown', message: `Unknown operative type ${id}.` });
      else {
        const max = t.max ?? typeLimit(t, team);
        if (max && n > max) issues.push({ level: t.max ? 'error' : 'warn', code: 'max', message: `${t.name}: ${n} taken, max ${max}.` });
      }
    }
    if (team.needsReview) issues.push({ level: 'info', code: 'review', message: 'This kill team was read from card images; check stats against your cards.' });
    return issues;
  },
  matchOperatives(roster, team, side) {
    return roster.operatives.map((ro) => {
      const t = typeOf(team, ro.typeId);
      const extra = t?.options?.reduce((a, o) => a + (optionTaken(o, ro.equipmentIds) ? o.wounds ?? 0 : 0), 0) ?? 0;
      const w = (t?.stats.wounds || 1) + extra;
      return {
        uid: `${side}-${ro.uid}`, side, typeId: ro.typeId, name: ro.name || t?.name || 'Operative',
        maxWounds: w, wounds: w, incapacitated: false, activated: false, counteracted: false, order: 'conceal' as const,
        weaponIds: ro.weaponIds, equipmentIds: ro.equipmentIds,
        ...(ignoredForKillOp(t) && { killOpIgnored: true }),
      };
    });
  },
  startMatch(state, teams, settings = settingsFrom(SETTINGS)) {
    let s = state;
    for (const side of [0, 1] as const) {
      s = updateSide(s, side, (x) => ({
        ...x, cp: settings.startCp, vp: { ...x.vp, ...(settings.startVp && { start: settings.startVp }) }, teamName: teams[side]?.name ?? x.teamName,
        startingOperatives: sideOperatives(state, side).filter((o) => !o.killOpIgnored).length,
      }));
    }
    return { ...s, meta: { ...s.meta, cpTurn: 0, autoCp: settings.autoCp } };
  },
  nextPhase(state) {
    const last = state.phase === PHASES[PHASES.length - 1];
    // Never stopped here: the Dashboard asks for initiative, and the log keeps what was missed
    const from = last && kt24CpWaiting(state) ? log(state, 'No initiative set this turning point: its CP was not added') : state;
    return advancePhase(from, PHASES, kt24.maxTurns, (s) => {
      if (s.meta?.autoCp === false) return s.turn === 1 ? s : log({ ...s, initiative: null }, 'Roll off for initiative');
      if (s.turn === 1) {
        let out = s;
        for (const side of [0, 1] as const) out = updateSide(out, side, (x) => ({ ...x, cp: x.cp + 1 }));
        return log({ ...out, meta: { ...out.meta, cpTurn: 1 } }, 'Both players gain 1 CP');
      }
      return log({ ...s, initiative: null }, 'Roll off for initiative (CP is gained when you set it)');
    });
  },
  applyDamage: applyWounds,
  rounds: () => kt24.maxTurns,
  setInitiative: kt24SetInitiative,
  ployBarred: kt24PloyBarred,
  pending(state) {
    const unset = state.turn >= 2 && !state.finished && state.initiative === null;
    return { ready: kt24LeftReady(state), initiative: kt24CpWaiting(state) ? 'cp' : unset ? 'unset' : undefined };
  },
  operativeState(op, _type, settings) {
    if (op.incapacitated) return { out: true, injured: false, badges: [{ text: 'Incapacitated', bad: true }] };
    const injured = belowHalfWounds(op.wounds, op.maxWounds);
    const badges = [];
    if (injured) badges.push({ text: settings?.injuries ? 'Injured: Move and Hit changed' : 'Injured: -2" Move, HIT +1', bad: true });
    if (op.counteracted) badges.push({ text: 'Counteracted', bad: false });
    return { out: false, injured, badges };
  },
  derivedVp: derived,
  totalVp(state, side) {
    const vp = state.sides[side].vp;
    const d = derived(state, side);
    return startingVp(vp) + Math.min(6, vp.crit ?? 0) + Math.min(6, vp.tac ?? 0) + d.kill + (state.finished ? d.primary : 0);
  },
  rules: KT24_RULES,
};
