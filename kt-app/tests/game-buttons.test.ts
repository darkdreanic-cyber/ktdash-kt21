// Every button of an operative's card in a game, and every sign over it, changes the stored game as its words say and touches nothing else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { elementsOf, type Made } from './fixtures/elements.ts';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { newMatch } from '../src/core/match.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, MatchOperative, MatchState } from '../src/core/types.ts';

const { db } = await load<{ db: { matches: { put: (m: MatchState) => Promise<void> } } }>('core/db.ts');
db.matches.put = async () => undefined;
const { useMatch } = await load<{ useMatch: { getState: () => { match: MatchState | null; start: (m: MatchState) => Promise<void> } } }>('store/matchStore.ts');
const { Ploys, TrackedOp, Tracker } = await load<Record<string, unknown>>('ui/screens/Dashboard.tsx');
const team = (id: string, name: string) => (JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url), 'utf8')) as DataPack).teams.find((t) => t.id === name) as AnyKillTeam;
const TEAMS = { kt24: team('kt24-ktdash', 'IMP-KAS'), kt18: team('kt18-battlescribe', 'astra-militarum') };
type E = keyof typeof TEAMS;

function game(edition: E, change: Partial<MatchOperative> = {}, more: Partial<MatchState> = {}): MatchState {
  const type = TEAMS[edition].operatives[0] as AnyOperative;
  const op = (side: 0 | 1): MatchOperative => ({ uid: `${side}-a`, side, typeId: type.id, name: 'Ann', maxWounds: 9, wounds: 9, incapacitated: false, activated: false, weaponIds: [], equipmentIds: [], ...(edition === 'kt24' && { order: 'conceal' as const }), ...change });
  return { ...newMatch(edition as Edition, 't', ['Firefight']), turn: 2, phase: 'Firefight', operatives: [op(0), op(1)], ...more };
}
const card = (m: MatchState) => ({ index: 0, match: m, op: m.operatives[0], taken: { weaponIds: [], equipmentIds: [] }, team: TEAMS[m.edition as E], folded: false, onFold: () => {} });
const words = (x: unknown): string => (Array.isArray(x) ? x.map(words).join('') : typeof x === 'string' ? x : '');
/** Presses the one control that says `label` on the card, and gives what changed on the stored operative. */
async function press(edition: E, change: Partial<MatchOperative>, label: string) {
  const m = game(edition, change);
  await useMatch.getState().start(m);
  const made: Made[] = elementsOf(() => { draw(TrackedOp, card(m)); });
  const hit = made.filter((e) => (e.type === 'button' && typeof e.props.onClick === 'function' && (words(e.props.children) === label || e.props['aria-label'] === label)) || (e.type === 'input' && e.props['aria-label'] === label));
  assert.equal(hit.length, 1, `${edition}: ${label}`);
  (((hit[0].props.onClick ?? hit[0].props.onChange)) as (e: object) => void)({ timeStamp: 1000, detail: 1 });
  const now = useMatch.getState().match!;
  assert.deepEqual(now.operatives[1], m.operatives[1], 'the other operative');
  const [a, b] = [m.operatives[0], now.operatives[0]] as unknown as Record<string, unknown>[];
  return Object.fromEntries(Object.keys(b).filter((k) => a[k] !== b[k]).map((k) => [k, b[k]]));
}

test('each button of a card changes what its words say', async () => {
  assert.deepEqual(await press('kt24', {}, 'Ann: activated'), { activated: true });
  assert.deepEqual(await press('kt24', { activated: true }, 'Counteract'), { counteracted: true });
  assert.deepEqual(await press('kt24', { activated: true, counteracted: true }, 'Counteracted'), { counteracted: false });
  assert.deepEqual(await press('kt18', {}, 'Ann: acted'), { activated: true });
  assert.deepEqual(await press('kt18', {}, 'Shaken'), { shaken: true });
  assert.deepEqual(await press('kt18', { shaken: true }, 'Shaken'), { shaken: false });
  assert.deepEqual(await press('kt18', {}, 'Readied'), { readied: true });
  assert.deepEqual(await press('kt18', { wounds: 0 }, 'Flesh Wound'), { wounds: 1, fleshWounds: 1 });
  assert.deepEqual(await press('kt18', { wounds: 0 }, 'Out of Action'), { incapacitated: true });
  for (const [to, from, label] of [['engage', 'conceal', 'Engage'], ['conceal', 'engage', 'Conceal']] as const) {
    const m = game('kt24', { order: from });
    await useMatch.getState().start(m);
    const list = elementsOf(() => { draw(TrackedOp, card(m)); }).filter((e) => typeof e.props.onChange === 'function' && e.props.label === 'Ann: order');
    const value = (list[0].props.options as { value: string; label: string }[]).find((o) => o.label === label)!.value;
    (list[0].props.onChange as (v: string) => void)(value);
    assert.equal(useMatch.getState().match!.operatives[0].order, to);
  }
});

test('Broken is stored as it is ticked', async () => {
  const m = game('kt18', { shaken: true });
  await useMatch.getState().start(m);
  const tick = elementsOf(() => { draw(Tracker, { match: m }); }).filter((e) => e.type === 'label' && JSON.stringify(e.props.children).includes('Broken'));
  assert.equal(tick.length, 1);
  const box = (tick[0].props.children as { props: { onChange: (e: object) => void } }[])[0];
  box.props.onChange({ target: { checked: true } });
  assert.deepEqual(useMatch.getState().match!.sides.map((s) => s.broken), [true, undefined]);
});

test('the signs of a card and of the bar', () => {
  const html = (e: E, c: Partial<MatchOperative>) => draw(TrackedOp, card(game(e, c)));
  // What stands in the box of the open card, in its order: `!` is red
  const box = (h: string) => [...h.slice(h.indexOf('kt-status')).split('kt-arms')[0].matchAll(/<(button|span)[^>]*class="(?:btn|badge)([^"]*)"[^>]*>([^<]*)</g)].map((m) => (m[1] === 'span' ? `${m[2].includes('danger') ? '!' : ''}${m[3]}` : `[${m[3]}]`)).slice(3);
  assert.deepEqual(box(html('kt24', { wounds: 3, activated: true, counteracted: true })), ['[Counteracted]', '!Injured: -2&quot; Move, HIT +1', 'Counteracted']);
  assert.deepEqual(box(html('kt18', { wounds: 0, fleshWounds: 1 })), ['[Shaken]', '[Readied]', '!Injury roll!', '1 flesh wound', '-1 to hit', '[Flesh Wound]', '[Out of Action]']);
  const bar = (e: E, more: Partial<MatchState>) => draw(Tracker, { match: game(e, {}, more) });
  assert.match(bar('kt24', { meta: { cpTurn: 1 } }), /Set initiative to gain CP/);
  assert.match(bar('kt24', { meta: { autoCp: false } }), />Set initiative</);
  assert.doesNotMatch(bar('kt24', { initiative: 0, meta: { cpTurn: 2 } }), /Set initiative/);
  assert.match(bar('kt18', { turn: 4, phase: 'Morale' }), /play on with 3\+/);
  const use = (m: MatchState) => draw(Ploys, { match: m, side: 0, team: TEAMS.kt24 });
  assert.match(use(game('kt24', {}, { turn: 1 })), />Not in turning point 1</);
  assert.doesNotMatch(use(game('kt24')), />Not in turning point 1</);
});
