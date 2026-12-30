// In a running game a trembling second tap changes nothing (M264), and a number swells only when it is the same player's that changed. The rule itself is
// in menus-lists-tabs.test.ts; here: every button of a game that has to keep it does. The buttons are pressed as they are drawn, on the real store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { elementsOf, type Made } from './fixtures/elements.ts';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { sheet } from './fixtures/styles.ts';
import { newMatch } from '../src/core/match.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, MatchOperative, MatchState } from '../src/core/types.ts';

const { db } = await load<{ db: { matches: { put: (m: MatchState) => Promise<void> } } }>('core/db.ts');
db.matches.put = async () => undefined; // node has no IndexedDB
const { useMatch } = await load<{ useMatch: { getState: () => { match: MatchState | null; start: (m: MatchState) => Promise<void> } } }>('store/matchStore.ts');
const { Ploys, TrackedOp, Tracker } = await load<Record<string, unknown>>('ui/screens/Dashboard.tsx');
const { Pulse, Stepper } = await load<Record<string, unknown>>('ui/components/ui.tsx');

const team = (id: string, name: string) => (JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url), 'utf8')) as DataPack).teams.find((t) => t.id === name) as AnyKillTeam;
const KASRKIN = team('kt24-ktdash', 'IMP-KAS');
const GUARD = team('kt18-battlescribe', 'astra-militarum');

/** A game in Setup with one operative of the first type, or of one that is not in the data, for each player. */
function game(edition: Edition, of: AnyKillTeam, unknown = false): MatchState {
  const type = of.operatives[0] as AnyOperative;
  const op = (side: 0 | 1): MatchOperative => ({ uid: `${side}-a`, side, typeId: unknown ? 'not-in-the-data' : type.id, name: 'Ann', maxWounds: 9, wounds: 6, incapacitated: false, activated: false, ...(edition === 'kt24' && { order: 'conceal' as const }) });
  const m = newMatch(edition, 't', ['Firefight']);
  return { ...m, sides: m.sides.map((s) => ({ ...s, cp: 5 })) as MatchState['sides'], operatives: [op(0), op(1)] };
}

type Press = (e: { timeStamp: number; detail: number }) => void;
const isButton = (e: Made) => e.type === 'button' && typeof e.props.onClick === 'function';

/** Presses one button at these times, each time in the same game, and gives what `read` finds after each press. */
function pressed(button: Made, read: (m: MatchState) => number, times: number[], detail = 1): number[] {
  return times.map((timeStamp) => { (button.props.onClick as Press)({ timeStamp, detail }); return read(useMatch.getState().match!); });
}

test('Wounds, the damage buttons and their plus: a second tap within a third of a second does nothing, a later one and a key do', async () => {
  for (const [edition, of, unknown] of [['kt24', KASRKIN, false], ['kt18', GUARD, false], ['kt24', KASRKIN, true]] as const) {
    const looked: string[] = [];
    for (const [name, by] of [['1 damage', -1], ['2 damage', -2], ['3 damage', -3], ['4 damage', -4], ['heal 1', 1]] as const) {
      const match = game(edition, of, unknown);
      await useMatch.getState().start(match);
      const op = { ...match.operatives[0], wounds: by > 0 ? 1 : 9 };
      await useMatch.getState().start({ ...match, operatives: [op, match.operatives[1]] });
      const buttons = elementsOf(() => { draw(TrackedOp, { index: 0, match, op, taken: { weaponIds: [], equipmentIds: [] }, team: of, folded: false, onFold: () => {} }); }).filter((e) => isButton(e) && e.props['aria-label'] === `Ann: ${name}`);
      assert.equal(buttons.length, 1, `${edition}: ${name}`);
      const wounds = (m: MatchState) => m.operatives[0].wounds;
      assert.deepEqual(pressed(buttons[0], wounds, [1000, 1200, 1360]), [op.wounds + by, op.wounds + by, op.wounds + 2 * by], `${edition}, ${name}: at 0, 0.2 and 0.36 s`);
      if (by === 1) assert.deepEqual(pressed(buttons[0], wounds, [1370, 1380], 0), [4, 5], 'a key');
      assert.equal(useMatch.getState().match!.operatives[1].wounds, 6, 'the other player\'s operative');
      looked.push(name);
    }
    assert.equal(looked.length, 5);
    const match = game(edition, of, unknown);
    await useMatch.getState().start(match);
    const buttons = elementsOf(() => { draw(TrackedOp, { index: 0, match, op: match.operatives[0], taken: { weaponIds: [], equipmentIds: [] }, team: of, folded: false, onFold: () => {} }); }).filter(isButton);
    const press = (name: string, at: number) => pressed(buttons.find((e) => e.props['aria-label'] === `Ann: ${name}`)!, (m) => m.operatives[0].wounds, [at])[0];
    assert.deepEqual([press('2 damage', 1000), press('1 damage', 1010), press('heal 1', 1020), press('2 damage', 1030)], [4, 3, 4, 4], 'each button has a wait of its own');
  }
});

test('"Use" on a ploy: in Setup, where it does not turn into "Used", two quick taps pay once', async () => {
  const match = game('kt24', KASRKIN);
  await useMatch.getState().start(match);
  const use = elementsOf(() => { draw(Ploys, { match, side: 0, team: KASRKIN }); }).filter((e) => isButton(e) && String(e.props.className).includes('kt-use'));
  assert.equal(use.length, KASRKIN.ploys.length);
  const cp = (m: MatchState) => m.sides[0].cp;
  assert.deepEqual(pressed(use[0], cp, [1000, 1200, 1360]), [4, 4, 3]);
  assert.deepEqual(pressed(use[1], cp, [1370]), [2], 'another ploy at once');
});

test('CP and the scores: a quick second tap does nothing, and each counter belongs to one player', async () => {
  for (const [edition, of, labels] of [
    ['kt24', KASRKIN, ['CP', 'Crit Op', 'Tac Op', 'Kill grade']],
    ['kt18', GUARD, ['CP', 'Mission VP', 'Bonus VP']],
  ] as const) {
    const match = game(edition, of);
    const all = elementsOf(() => { draw(Tracker, { match }); });
    const counters = all.filter((e) => e.type === Stepper);
    assert.deepEqual(counters.map((e) => e.props.label), labels, edition);
    // Without `game` every tap counts; without the key of the player the other one's number swells when his tab is opened
    for (const e of counters) assert.deepEqual([e.props.game, e.key], [true, 0], `${edition}: ${e.props.label as string}`);
    // The sums: a Pulse that is not inside a counter (`live`) nor on a card
    const inCards = new Set(match.operatives.map((o) => o.wounds));
    const sums = all.filter((e) => e.type === Pulse && !e.props.live && !inCards.has(e.props.value as number));
    assert.deepEqual(sums.map((e) => e.key), edition === 'kt24' ? [0, 0] : [0], `${edition}: VP, and Kill Op`);
    // A card, and the number of Wounds on it, belongs to one operative
    const [card] = all.filter((e) => e.type === TrackedOp);
    const around = all.find((e) => e.props.children !== undefined && (e.props.children as { type?: unknown }).type === card.type);
    assert.equal(around?.key, '0-a');
  }
  const heard = (more: object) => {
    const said: number[] = [];
    const [minus, plus] = elementsOf(() => { draw(Stepper, { label: 'CP', value: 5, onChange: (v: number) => { said.push(v); }, ...more }); }).filter(isButton);
    for (const [button, timeStamp] of [[plus, 1000], [plus, 1200], [minus, 1210], [plus, 1360]] as const) (button.props.onClick as Press)({ timeStamp, detail: 1 });
    return said;
  };
  assert.deepEqual(heard({ game: true }), [6, 4, 6], 'the second plus came too soon, the minus is another button');
  assert.deepEqual(heard({}), [6, 6, 4, 6], 'the Dice Calculator hears every tap');
});

test('two quick taps on a button of a game never make an iPhone zoom', () => {
  const calm = (html: string, label: string) => new RegExp(`style="touch-action:manipulation"[^>]*>(?:(?!</div>).)*?${label}`).test(html);
  const match = game('kt24', KASRKIN);
  const card = draw(TrackedOp, { index: 0, match, op: match.operatives[0], taken: { weaponIds: [], equipmentIds: [] }, team: KASRKIN, folded: false, onFold: () => {} });
  for (const label of ['1 damage', 'heal 1', '2 damage', '3 damage', '4 damage']) assert.ok(calm(card, `Ann: ${label}`), label);
  assert.ok(calm(draw(Tracker, { match }), 'Increase CP'));
  assert.match(sheet('index.css'), /\.kt-game \.kt-undo, \.btn\.kt-use \{\s*touch-action: manipulation;/);
});
