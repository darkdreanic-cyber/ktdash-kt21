// The Kill Team 2021 Rules page says what the books say (WP-77): every condition, limit, timing and distance of the corrected entries
// is there, the old words are gone, and each rule is told once. A distance is a gauge symbol, never a bare sign or inches.
// It reads ../js/rules.js, the source of both Rules pages; kt21-rules.test.ts holds the app's copy against it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oldRulesJs, readFlows, readSections } from '../scripts/import/kt21-rules.ts';

const js = oldRulesJs();
const SECTIONS = readSections(js);
const LOS = readFlows(js).los;

/** The words alone, but with the symbols as they are written: {tri} {circle} {square} {pent}. */
const bare = (s: string): string => s.replace(/\[([^\]|]+)(?:\|[^\]]+)?\]/g, '$1').replaceAll('**', '');

/** Every text of the page, with the key it stands under. */
const TEXTS: { key: string; section: string; text: string }[] = SECTIONS.flatMap((s) => [
  ...[s.intro, s.note].flatMap((text) => (text === undefined ? [] : [{ key: s.id, section: s.id, text }])),
  ...s.items.flatMap((i) => [i.name, ...(i.text ?? []), ...(i.itd ?? [])].map((text) => ({ key: i.key, section: s.id, text }))),
]);
for (const [id, n] of Object.entries(LOS.nodes)) {
  const all = 'q' in n ? [n.short, n.q, n.help ?? ''] : 'title' in n ? [n.title, ...(typeof n.text === 'string' ? [n.text] : [n.text('engage'), n.text('conceal')])] : [];
  for (const text of all) TEXTS.push({ key: `check-${id}`, section: 'line-of-sight', text });
}
const wordsOf = (key: string): string => TEXTS.filter((t) => t.key === key).map((t) => bare(t.text)).join('\n');

/** What each corrected entry must say, one piece for each condition, and the words of the old line that must not come back. */
const CORRECTED: Record<string, { has: string[]; gone: string[] }> = {
  'first-turn': { has: ['Ready all operatives and roll for initiative.', "In the first Turning Point don't roll", 'the Attacker decides who goes first'], gone: [] },
  'first-activation': { has: ['Choose its order', 'in the first Turning Point it keeps the one it was set up with', 'spend its APL on different actions'], gone: ['Choose its order, then'] },
  'first-fight': { has: ['Attacker first', 'using one hit', 'strike for damage', 'only a critical hit can parry a critical hit'], gone: ['parry one of theirs.'] },
  'step-drop-zone': { has: ['The players roll off.', 'The winner decides who is the ATTACKER and who is the DEFENDER.', 'The DEFENDER picks a drop zone.', 'The ATTACKER has the other one.'], gone: ['Roll off, winner'] },
  'step-kill-team': { has: ['You gain 2 CP if your team has a LEADER.'], gone: ['Gain +2 CP'] },
  'step-tac-ops': { has: ['In secret', 'a deck of six', "up to three of your faction's Tac Ops", 'the rest from one of your archetypes', 'Shuffle it.', 'Three times, draw two, keep one and discard the other.'], gone: ['six cards of same archetype'] },
  'step-barricades': {
    has: ['Two barricades each', 'within {pent} of your own drop zone and not on terrain', 'Insignificant terrain is fine', 'Take turns, DEFENDER first.',
      'In close quarters', 'instead', 'anywhere in the killzone', "more than {pent} from your opponent's drop zone", 'more than {circle} from access points', 'more than {circle} from other barricades', 'not on terrain unless it is Insignificant',
      'With the Critical Ops cards', "within your own territory in place of the distance to your opponent's drop zone", 'the other limits stay', "Fortify's extra barricade follows the same rules"],
    gone: ['only in your territory', 'must be {circle}', 'all within {pent} of drop zone'],
  },
  'itd-barricades': { has: ['set up by rules of their own'], gone: ['only in your territory', '{circle}'] },
  'step-operatives': { has: ['DEFENDER sets up all of theirs, then ATTACKER.', 'wholly within your drop zone', 'gets an order'], gone: ['DEFENDER goes first'] },
  'step-scouting': {
    has: ['Each player secretly picks Fortify, Infiltrate or Recon', 'both reveal together', 'The DEFENDER carries out their choice first.', 'Fortify: set up one more barricade, within {pent} of your drop zone',
      'Infiltrate: once during Turning Point 1', 'when you pick a ready operative to activate', 'you can change its order', 'Recon: one of your operatives', 'that is wholly within your drop zone', 'makes a free Dash'],
    gone: ['1 die', '2 dice', '3 dice'],
  },
  'step-battle': { has: ['Turning Point 1', 'Fortify beats Infiltrate, Infiltrate beats Recon, Recon beats Fortify', 'The winner decides who has the initiative.', 'If both chose the same, the ATTACKER decides.'], gone: ['1>2'] },
  'step-victor': { has: ['Most victory points wins', 'a tie is a draw', 'At most 12 from the mission', '2 from each Tac Op', '2 for a fully painted roster', '20 in all'], gone: ['Player with most'] },
  'phase-initiative': { has: ['Ready operatives.', 'Roll off: the winner decides who has the initiative.', "On a tie, the player who didn't have it last time has it.*"], gone: ['Roll for initiative'] },
  'phase-strategy': {
    has: ['Each player gains 1 CP.', 'starting with the player who has the initiative', 'take turns to use a Strategic Ploy or pass', 'until both of you pass in a row', "You can't use the same one twice in a phase.",
      'Then Target Reveal: in the same way, take turns to reveal a Tac Op or pass.', 'Each Tac Op says when it can be revealed.'],
    gone: ['Gain +1 CP', 'Play Strategic Ploys'],
  },
  'phase-firefight': { has: ['The player with the initiative goes first', 'take turns to activate one ready operative', 'With a GA of 2, activate two of that type, one after the other.', 'No more than two activations in a row'], gone: ['Select ready operative'] },
  'engagement-range': { has: ['Within {tri} of an enemy operative', 'if one of the two can see the other'], gone: ['enemy operative.'] },
  'itd-large-operatives': { has: ['Roll one less attack dice (one in all)', 'if a cover line crosses any operative', 'on an Engage order', 'a Wounds characteristic of 6 or more', 'Ignore your own operatives touching the shooter.'], gone: ['unless in base contact'] },
  injured: { has: ['fewer than half its wounds left', 'give it an injury token', 'Worsen its BS and WS by 1', 'reduce its Movement by {circle}', 'Movement never goes below 2{circle}.'], gone: ['50%', 'move characteristic'] },
  'command-reroll': { has: ['After rolling', 're-roll one of your attack or defence dice', 'more than once in a Turning Point'], gone: ['Re-roll attack or defence dice'] },
  'check-cone': { has: ['Into the Dark: count a wall only where the cone crosses its end or corner.', "If the whole cone crosses a wall, the target can't be shot."], gone: [] },
  'tk-ap': { has: ['1 higher or lower', 'until the end of its current or next activation', 'e.g. Stun', 'Never more than 1 in all.'], gone: ['until the effect ends'] },
  'tk-tacop-banner': { has: ['(Core Book)', 'a secretly chosen operative carries it', 'reveal the Tac Op when it drops it', 'At the end, 1 VP if it is within {pent} of the enemy drop zone', '2 VP if wholly within it', 'The enemy can destroy it (1AP, within {tri})'], gone: ['1 VP near'] },
  'tk-tacop-transponder': {
    has: ['(Critical Ops, Recon; 1AP)', 'from Turning Point 2', 'under an operative wholly in enemy territory', 'more than {circle} from terrain', 'more than {pent} from your others', 'not within engagement range', '1 VP each Turning Point you plant one', '2 at most', 'Plant Signal Beacon (Core Book)'],
    gone: ['Plant Transponder (Recon)'],
  },
  'tk-tacop-item': { has: ['(Critical Ops, Recon)', 'you place it in enemy territory', 'only your operatives can pick it up', '1 VP at the end of each Turning Point you control it', '2 at most', 'Retrieval (Core Book)'], gone: ['Recover Item (Recon)'] },
  'tk-tacop-device': { has: ['(Critical Ops, Infiltration; 1AP)', 'an objective marker you control', 'in enemy territory or on the centre line', '1 VP for each whole Turning Point it is there', '2 at most', 'Removed if the enemy controls that marker.'], gone: ['Install Device (Infiltration)', 'it stays'] },
};

for (const [key, { has, gone }] of Object.entries(CORRECTED)) {
  test(`kt21 by the book: ${key} says all of it`, () => {
    const words = wordsOf(key);
    assert.ok(words, `${key}: not on the page`);
    for (const piece of has) assert.ok(words.includes(piece), `${key}: "${piece}" is missing in: ${words}`);
    for (const piece of gone) assert.ok(!words.includes(piece), `${key}: "${piece}" is back in: ${words}`);
  });
}

/** Words only this rule needs, and the one place that has them. The first-game section is a shorter telling on purpose. */
const ONCE: [string, RegExp, string][] = [
  ['the close-quarters barricade distances', /from access points/i, 'step-barricades'],
  ['the initiative circle', /\bbeats\b|1>2/, 'step-battle'],
  ['the tie rule for initiative', /on a tie\b.*\blast time/i, 'phase-initiative'],
  ['the limit of 1 on APL', /never more than 1\b/i, 'tk-ap'],
];

test('kt21 by the book: each rule is told once', () => {
  const page = TEXTS.filter((t) => t.section !== 'first-game');
  for (const [what, words, key] of ONCE) assert.deepEqual(page.filter((t) => words.test(bare(t.text))).map((t) => t.key), [key], what);
  const seen = new Map<string, string>();
  for (const { key, text } of TEXTS.filter((t) => !t.key.startsWith('check-') && bare(t.text).length > 40)) {
    assert.ok(!seen.has(bare(text)), `${key} repeats a line of ${seen.get(bare(text))}: ${text}`);
    seen.set(bare(text), key);
  }
});

test('kt21 by the book: every distance is a gauge symbol', () => {
  // The four entries that are the key to the symbols
  const key = ['dist-tri', 'dist-circle', 'dist-square', 'dist-pent'];
  assert.equal(TEXTS.filter((t) => key.includes(t.key) && /\d"/.test(t.text)).length, 4);
  for (const t of TEXTS.filter((x) => !key.includes(x.key))) assert.doesNotMatch(t.text, /[▲△●○■□⬟⬠]|\binch(?:es)?\b|\d\s*["″”]/i, t.key);
});
