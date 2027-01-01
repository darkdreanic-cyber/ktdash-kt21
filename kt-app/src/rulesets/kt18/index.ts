import type { EquipmentItem, Issue, Kt18Operative, Kt18Team, MatchOperative, MatchState, Roster } from '../../core/types.ts';
import { advancePhase, log, setInitiative, sideOperatives, startingVp, sumVp, updateOperative, updateSide } from '../../core/match.ts';
import { uid } from '../../core/ids.ts';
import { displaySettings, switchOptions, settingsFrom, upTo, type AnySetting } from '../../core/settings.ts';
import type { RulesetAdapter } from '../types.ts';
import { startingWeaponIds } from '../../core/roster.ts';
import { KT18_SPECIALISTS, kt18Fill } from './fill.ts';
import { KT18_RULES, KT18_SPECIALISMS } from './rules.ts';
import { asPrinted } from './shown.ts';

export const KT18_POINTS_PRESETS = [
  { label: 'Core (100)', value: 100 },
  { label: 'Elites (125)', value: 125 },
  { label: 'Commanders (200)', value: 200 },
];
export const KT18_MAX_MODELS = 20;
export { KT18_SPECIALISTS as KT18_MAX_SPECIALISTS };
export const KT18_CP_PER_ROUND = 1;
/** The last round of a battle of variable length. */
export const KT18_VARIABLE = 6;
const PHASES = ['Initiative', 'Movement', 'Psychic', 'Shooting', 'Fight', 'Morale'];
const VP_KEYS = ['mission', 'bonus'];

const SETTINGS: AnySetting[] = [
  ...displaySettings('model', 'Model'),
  {
    key: 'pointsLimit', group: 'game', title: 'Points Limit', initial: 100, options: KT18_POINTS_PRESETS,
    about: 'What a new roster starts with. Each roster can still have its own.',
  },
  {
    key: 'rounds', group: 'game', title: 'Battle Length', initial: KT18_VARIABLE,
    options: [{ value: 4, label: '4 battle rounds' }, { value: 5, label: '5 battle rounds' }, { value: KT18_VARIABLE, label: 'Variable, 4 to 6' }],
    about: 'As your mission says. With a variable length, the game screen reminds you to roll after rounds 4 and 5.',
  },
  {
    key: 'startVp', group: 'dashboard', title: 'Starting VP', initial: 0, options: upTo(6),
    about: 'Victory Points both players start a game with. The rules start at 0; more is a head start you agree on.',
  },
  {
    key: 'startCp', group: 'dashboard', title: 'Starting CP', initial: 0, options: upTo(6),
    about: 'Command Points both players start a game with. The rules start at 0, before the first battle round adds some.',
  },
  {
    key: 'autoCp', group: 'dashboard', title: 'Auto-Increment CP', initial: true, options: switchOptions(),
    about: 'Adds 1 CP every battle round, and 1 more while your Leader is in action and not shaken.',
  },
];

/** The last battle round of a game. */
export const kt18Rounds = (state: MatchState): number => Number(state.meta?.rounds ?? KT18_VARIABLE);

/** What a D6 has to show for the battle to go on after this round, if its length is variable. */
export function kt18PlayOn(state: MatchState): number | undefined {
  if (state.finished || kt18Rounds(state) !== KT18_VARIABLE || state.phase !== PHASES.at(-1)) return undefined;
  return { 4: 3, 5: 4 }[state.turn];
}

function typeOf(team: Kt18Team, typeId: string): Kt18Operative | undefined {
  return team.operatives.find((o) => o.id === typeId);
}

/** What a piece of wargear costs this model: some models have a price of their own for it. */
export function kt18GearCost(type: Kt18Operative, item: Pick<EquipmentItem, 'id' | 'cost'>): number {
  return type.equipmentCosts?.[item.id] ?? item.cost ?? 0;
}

/** The models that may take a piece of wargear at another price than its usual one. One that always carries it pays for it in its own points. */
export function kt18OwnPrices(team: Kt18Team, item: Pick<EquipmentItem, 'id' | 'cost'>): { name: string; cost: number }[] {
  return team.operatives.filter((o) => o.equipmentCosts?.[item.id] !== undefined && (!o.equipmentIds || o.equipmentIds.includes(item.id))).map((o) => ({ name: o.name, cost: kt18GearCost(o, item) }));
}

/** Whether what a model carries can be read. A damaged record can lack a list. */
export const kt18Readable = (ro: Roster['operatives'][number]): boolean => Array.isArray(ro.weaponIds) && Array.isArray(ro.equipmentIds);

/** Throws for a damaged model: its card then says so, inside the guard around each card. */
export function kt18ModelCost(team: Kt18Team, ro: Roster['operatives'][number]): number {
  const t = typeOf(team, ro.typeId);
  if (!t) return 0;
  if (!kt18Readable(ro)) throw new Error('damaged model');
  let pts = t.cost ?? 0;
  for (const wid of ro.weaponIds) pts += t.weapons.find((w) => w.id === wid)?.cost ?? 0;
  for (const eid of ro.equipmentIds) {
    const item = team.equipment.find((e) => e.id === eid);
    if (item) pts += kt18GearCost(t, item);
  }
  return pts;
}

/** What a model adds to a roster's points. A damaged one adds nothing: this is asked outside the guard around each card, where an error takes the page down. */
const costInRoster = (team: Kt18Team, ro: Roster['operatives'][number]): number => (kt18Readable(ro) ? kt18ModelCost(team, ro) : 0);

export function kt18Points(roster: Pick<Roster, 'operatives'>, team: Kt18Team): number {
  return roster.operatives.reduce((a, ro) => a + costInRoster(team, ro), 0);
}

const COMMANDER_SPECIALISMS = ['Ferocity', 'Fortitude', 'Leadership', 'Logistics', 'Melee', 'Psyker', 'Shooting', 'Stealth', 'Strategist', 'Strength'];

/** By keyword or, as many catalogue entries lack it, by having only the specialisms that commanders choose from. */
export function isCommander(t: Kt18Operative | undefined): boolean {
  if (!t) return false;
  return t.keywords.some((k) => k.toUpperCase() === 'COMMANDER') || (!!t.specialisms?.length && t.specialisms.every((s) => COMMANDER_SPECIALISMS.includes(s)));
}

/** What a model can be: its specialisms, and Leader, which the catalogue leaves out, unless its datasheet does too. */
export function kt18Choices(t: Kt18Operative): string[] {
  const own = t.specialisms ?? KT18_SPECIALISMS;
  return isCommander(t) || !own.length || t.isLeader === false || own.includes('Leader') ? own : ['Leader', ...own];
}

/** The Specialisms line of a datacard: the same choices in the same order. Empty where the source gives no list. */
export const kt18Listed = (t: Kt18Operative): string[] => (t.specialisms ? kt18Choices(t) : []);

/** The Specialism box: None, what the model can be, and what a saved roster gave it before its datasheet was put right, so that it can be seen and taken away. */
export function kt18Offered(t: Kt18Operative, stored?: string): { value: string; label: string }[] {
  const own = kt18Choices(t);
  return [{ value: '', label: 'None' }, ...own.map((s) => ({ value: s, label: s })), ...(stored && !own.includes(stored) ? [{ value: stored, label: `${stored} (not on its datasheet)` }] : [])];
}

/** Commanders, and models with Specialist Retainer, take none of the four specialist places. */
function takesNoPlace(t: Kt18Operative | undefined): boolean {
  return isCommander(t) || !!t?.abilities.some((a) => a.name === 'Specialist Retainer');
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
  rosterIs: 'A roster here is your saved kill team. (In the book, a command roster is the larger pool you pick a kill team from.)',
  figure: 'model',
  turnLabel: 'Battle round',
  maxTurns: KT18_VARIABLE,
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
    return asPrinted(v, op.statText?.[key]);
  },
  settings: SETTINGS,
  defaultRosterSettings: () => ({ pointsLimit: 100 }),
  newRosterOperative(type) {
    return { uid: uid('op'), typeId: type.id, weaponIds: startingWeaponIds(type), equipmentIds: [] };
  },
  fillTeam(roster, team) {
    return kt18Fill(team, roster.operatives, roster.settings.pointsLimit ?? 100, KT18_MAX_MODELS, (ro) => costInRoster(team, ro));
  },
  typeLimit: (type) => type.max,
  costs(roster, team) {
    return [
      { key: 'points', label: 'Points', value: kt18Points(roster, team), limit: roster.settings.pointsLimit ?? 100 },
      { key: 'models', label: 'Models', value: roster.operatives.length, limit: KT18_MAX_MODELS },
      {
        key: 'specialists', label: 'Specialists',
        value: roster.operatives.filter((o) => o.specialism && !takesNoPlace(typeOf(team, o.typeId))).length,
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
    const specs = roster.operatives.filter((o) => o.specialism); // Commanders and retainers too: only the count of four leaves them out
    if (specs.filter((o) => !takesNoPlace(typeOf(team, o.typeId))).length > KT18_SPECIALISTS) issues.push({ level: 'error', code: 'specialists', message: 'At most a Leader and three other specialists.' });
    const seen = new Map<string, number>();
    for (const o of specs) seen.set(o.specialism!, (seen.get(o.specialism!) ?? 0) + 1);
    for (const [s, n] of seen) if (n > 1) issues.push({ level: 'error', code: 'specialism-dup', message: `${s} is taken ${n} times; each specialism once.` });
    const counts = new Map<string, number>();
    for (const o of roster.operatives) counts.set(o.typeId, (counts.get(o.typeId) ?? 0) + 1);
    for (const [id, n] of counts) {
      const t = typeOf(team, id);
      if (!t) issues.push({ level: 'error', code: 'unknown', message: `Unknown model type ${id}.` });
      else if (t.max !== undefined && n > t.max) issues.push({ level: 'error', code: 'max', message: `${t.name}: ${n} taken, max ${t.max}.` });
    }
    const commanders = roster.operatives.filter((o) => isCommander(typeOf(team, o.typeId)));
    if (commanders.length > 0 && limit < 200) issues.push({ level: 'warn', code: 'commander', message: 'Commanders are normally used in Commanders games (200 points).' });
    for (const o of roster.operatives) {
      const t = typeOf(team, o.typeId);
      // A named Commander pays for each level on its own, and has the abilities of all levels up to his (M139)
      const levels = (kt18Readable(o) ? o.equipmentIds : []).flatMap((id) => Number(/^Level (\d)\b/.exec(team.equipment.find((e) => e.id === id)?.name ?? '')?.[1]) || []);
      const lacking = [1, 2, 3].filter((l) => l < Math.max(0, ...levels) && !levels.includes(l));
      if (t && lacking.length) issues.push({ level: 'warn', code: 'level', uid: o.uid, message: `${t.name}: also tick level${lacking.length > 1 ? 's' : ''} ${lacking.join(', ').replace(/, (?=\d$)/, ' and ')}. A Commander has every level up to the highest, and the points count each one.` });
      if (o.specialism === 'Leader' && t && !kt18Choices(t).includes('Leader')) issues.push({ level: 'warn', code: 'specialism', uid: o.uid, message: `${t.name} can't normally be the Leader.` });
      if (o.specialism && o.specialism !== 'Leader' && t?.specialisms && !t.specialisms.includes(o.specialism))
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
        weaponIds: ro.weaponIds, equipmentIds: ro.equipmentIds, specialism: ro.specialism,
      };
    });
  },
  startMatch(state, teams, settings = settingsFrom(SETTINGS)) {
    let s = state;
    for (const side of [0, 1] as const) {
      s = updateSide(s, side, (x) => ({
        ...x, cp: settings.startCp, vp: { ...x.vp, ...(settings.startVp && { start: settings.startVp }) },
        startingOperatives: sideOperatives(state, side).length, teamName: teams[side]?.name ?? x.teamName,
      }));
    }
    return { ...s, meta: { ...s.meta, autoCp: settings.autoCp, rounds: settings.rounds } };
  },
  nextPhase(state) {
    const next = advancePhase(state, PHASES, kt18Rounds(state), (s) => {
      if (s.meta?.autoCp === false) return s;
      let out = s;
      const gains = ([0, 1] as const).map((side) => {
        const led = sideOperatives(s, side).some((o) => o.specialism === 'Leader' && !o.incapacitated && !o.shaken);
        const gain = KT18_CP_PER_ROUND + (led ? 1 : 0); // Resourceful
        out = updateSide(out, side, (x) => ({ ...x, cp: x.cp + gain }));
        return gain;
      });
      return log(out, gains[0] === gains[1] ? `Both players gain ${gains[0]} CP` : gains.map((g, i) => `${s.sides[i].name} gains ${g} CP`).join(', '));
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
  rounds: kt18Rounds,
  setInitiative,
  ployBarred: () => undefined, // a Tactic's own limits are not judged here
  pending: (state) => ({ ready: 0, playOn: kt18PlayOn(state) }),
  operativeState(op, type) {
    if (op.incapacitated) return { out: true, injured: false, badges: [{ text: 'Out of action', bad: true }] };
    const badges = [];
    if (op.wounds === 0) badges.push({ text: 'Injury roll!', bad: true });
    if (op.fleshWounds) badges.push({ text: `${op.fleshWounds} flesh wound${op.fleshWounds > 1 ? 's' : ''}`, bad: false });
    if (op.shaken) badges.push({ text: 'Shaken', bad: true });
    if (op.readied) badges.push({ text: 'Readied', bad: false });
    if (type && op.fleshWounds) badges.push({ text: `-${op.fleshWounds} to hit`, bad: false });
    return { out: false, injured: op.wounds === 0 || !!op.fleshWounds, badges };
  },
  totalVp(state, side) {
    return startingVp(state.sides[side].vp) + sumVp(state.sides[side].vp, VP_KEYS);
  },
  rules: KT18_RULES,
};

export { KT18_SPECIALISMS };
