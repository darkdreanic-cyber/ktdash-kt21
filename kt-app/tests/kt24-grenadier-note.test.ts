// WP-157, decisions M365 and M369: where a card's grenades already have the Hit its rule gives, the rule ends with a sentence of the site's own
// that says so. It stands in the box behind the rule's name and nowhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { elementsOf, type Made } from './fixtures/elements.ts';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { newMatch } from '../src/core/match.ts';
import type { DataPack, Kt24Operative, MatchOperative } from '../src/core/types.ts';

const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
const { RulesText } = await load<{ RulesText: unknown }>('ui/components/ui.tsx');
const { TrackedOp } = await load<{ TrackedOp: unknown }>('ui/screens/Dashboard.tsx');
const { useApp } = await load<{ useApp: { getState: () => { popup: { title: string; body: unknown } | null } } }>('store/appStore.ts');
const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const cards = pack.teams.flatMap((team) => (team.operatives as Kt24Operative[]).map((op) => ({ team, op })));
const counted = (op: Kt24Operative) => op.abilities.filter((a) => /^This operative can use [^.]*grenades \(see/i.test(a.text) && /improve the hit/i.test(a.text));
const note = (op: Kt24Operative) => `On this site's card, the Hit of the ${op.weapons.some((w) => w.name === 'Blight Grenade') ? 'blight' : 'frag'} and krak grenades already includes this. Do not improve it again.`;

test('kt24 grenadier note: it ends the rule of the eleven cards, as a paragraph of its own, and stands nowhere else in the pack', () => {
  const should = Object.fromEntries(cards.flatMap(({ op }) => counted(op).map((a) => [a.id, note(op)])));
  const at: Record<string, string> = {};
  (function look(x: unknown, id: string) {
    if (typeof x === 'string') { if (/site's card|improve it again/.test(x)) at[id] = x.split('\n\n').at(-1)!; }
    else if (x && typeof x === 'object') for (const y of Object.values(x)) look(y, (x as { id?: string }).id ?? id);
  })(pack, '');
  assert.deepEqual(at, should);
  assert.equal(Object.keys(should).length, 11);
  assert.deepEqual(cards.filter(({ op }) => op.notes).map(({ op }) => op.id), [], 'no line under the head of a card');
});

test('kt24 grenadier note: a tap on the rule shows it, on the kill team page, in a roster and in a game; the card itself does not', () => {
  const match = newMatch('kt24', 't', ['Firefight']);
  for (const { team, op } of cards.filter((c) => counted(c.op).length)) {
    const mine: MatchOperative = { uid: 'a', side: 0, typeId: op.id, name: op.name, maxWounds: op.stats.wounds, wounds: op.stats.wounds, incapacitated: false, activated: false, order: 'conceal' };
    const card = { edition: 'kt24', op, team, pack };
    for (const [where, component, props] of [
      ['kill team page', OpCard, card],
      ['roster, no grenade ticked', OpCard, { ...card, selectedWeapons: [], selectedOptions: [] }],
      ['game', TrackedOp, { index: 0, match: { ...match, operatives: [mine] }, op: mine, taken: { weaponIds: [], equipmentIds: [] }, team, pack, folded: false, onFold: () => {} }],
    ] as const) {
      let html = '';
      const name = counted(op)[0].name;
      const rule = elementsOf(() => { html = draw(component, props); }).filter((e: Made) => e.type === 'button' && e.props.children === name);
      assert.equal(rule.length, 1, `${op.id}, ${where}`);
      assert.ok(!html.includes('On this site'), `${op.id}, ${where}: the note stands on the card`);
      (rule[0].props.onClick as () => void)();
      const { title, body } = useApp.getState().popup!;
      assert.equal(title, name);
      const box = all(parse(draw(RulesText, { text: body })), (e) => has(e, 'kt-rules'));
      assert.equal(box.length, 1);
      assert.ok((box[0].kids.at(-1) as string).endsWith(`\n\n${note(op)}`), `${op.id}, ${where}: ${words(box[0])}`);
    }
  }
});
