// The Kill Team 2018 Rules page says what the books say (WP-93): every condition, limit, timing and distance of the corrected entries
// is there, the old words are gone, the links of an entry stay, and each rule is told once. Fragments of our own words, never a book's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkup, plainText } from '../src/core/markup.ts';
import { findRule, ruleLines, sectionLines } from '../src/rulesets/book.ts';
import { KT18_RULES } from '../src/rulesets/kt18/rules.ts';

/** Every line of an entry; for a section its intro, note and check. */
function linesOf(key: string): string[] {
  const hit = findRule(KT18_RULES, key);
  assert.ok(hit, `no entry "${key}"`);
  return hit.item ? ruleLines(hit.item) : sectionLines(hit.section);
}
const linksOf = (key: string): string[] => [...new Set(linesOf(key).flatMap((l) => parseMarkup(l)).flatMap((m) => (m.type === 'rule' ? [m.key] : [])))].sort();

/** has: one piece for each condition; gone: words of the old line that must not come back; links: every rule the entry leads to. */
const CORRECTED: Record<string, { has: string[]; gone: string[]; links: string[] }> = {
  'first-goal': { has: ['Taking out the whole enemy team only wins if the mission says so.'], gone: ['wins nothing by itself'], links: ['missions', 'objectives'] },
  'first-target': {
    has: ['1. Can the shooter see any part of the model?', '2. Is it within the weapon\'s Range?', '3. Is an enemy within 1" of the shooter?', 'it can only fire a Pistol', 'at the closest enemy', 'not even that if it charged or was charged this round', '4. Is the model within 1" of one of your other models?', 'unless the shooter fires a Pistol as in step 3', 'over half the Range away'],
    gone: ['one of your models?'], links: ['obscured', 'visible', 'wt-pistol'],
  },
  'step-deploy': { has: ['Everyone rolls 2D6', 'Players who tie roll again.', 'Most advantage picks a zone first.', 'Least sets up first'], gone: ['ties again'], links: ['elites-reserves'] },
  'step-victory': { has: ['Wiping out the enemy only wins if the mission says so.', 'lower Force, then a draw'], gone: ['wins nothing'], links: ['missions', 'team-force'] },
  'phase-initiative': { has: ['Everyone rolls 2D6.', 'Players who tie roll again.', 'The highest has the initiative', 'first in every phase', 'the others follow in order'], gone: ['ties again'], links: [] },
  'move-basics': { has: ['the base that travels furthest', 'or of the model if it has no base', 'Even a pivot is a move.'], gone: [], links: [] },
  'move-charge': { has: ['within 12", visible or not', 'They can React.', 'several opponents', 'one after the other, in initiative order', 'Roll 2D6', 'within 1" of at least one target', 'no Reactions, no shooting this round'], gone: [], links: ['react'] },
  'move-charge-failed': { has: ['as close to one as the roll allows', 'not within 1" of any enemy', "If no target is left on the battlefield, it can't move.", "The model hasn't charged."], gone: [], links: [] },
  'react-overwatch': { has: ['before it moves', 'in Range and visible', 'when the charge is declared', 'Only a 6 hits', 'against every charge'], gone: [], links: ['arena-overwatch', 'shooting', 'visible'] },
  'react-retreat': { has: ["hasn't moved or tried to charge this phase", 'if it fired Overwatch at an earlier charge', 'Up to 3"', 'further from the charger', 'more than 1" from other enemies'], gone: [], links: ['move-fly'] },
  'move-fly': { has: ["as if they weren't there", 'except impassable terrain', 'Height is free.', 'not on a model', 'after a Fall Back or Retreat'], gone: ["weren't there, height"], links: ['terrain-impassable'] },
  'shoot-target': { has: ['others within 2" of that one', 'if it could target those too', 'before rolling to hit', 'two halves of a combi-weapon share one first target'], gone: [], links: ['visible'] },
  'saving-throw': { has: ['you may use it in place of the normal save', 'never in addition to it', "AP doesn't change it", 'nothing else does unless it says so', 'uses only one of them'], gone: ['not as well'], links: [] },
  'wt-pistol': { has: ['an enemy within 1"', 'only at the closest one', 'your choice if two are equally close', "your own models near it don't matter", 'Not if the model was charged this battle round.'], gone: [], links: [] },
  'injury-roll': { has: ["ignores lost wounds doesn't remove dice", "one that lowers the attack's Damage does", 'One dice per point of Damage'], gone: ["Wounds ignored by an ability don't"], links: ['flesh-wound', 'mortal-wounds', 'out-of-action', 'terrain-dangerous'] },
  'dice-measuring': { has: ['at any time', 'closest points of the bases', 'or of the model, if it has no base', 'diagonally', '"Within" a distance means that distance or less.'], gone: [], links: [] },
  'roll-off': { has: ['a D6 (2D6 with three or more players)', 'Highest wins.', 'Players who tie roll again.'], gone: ['ties again'], links: [] },
  'dice-modifiers': { has: ['never drop below 1', 'A characteristic of "-" never changes', 'with a WS of "-" a model can\'t make close combat attacks', 'with a BS of "-" it can\'t shoot'], gone: [], links: [] },
  'kz-choosing': {
    has: ['Once the battlefield is set up', 'before the Scouting phase', 'before any model is set up', 'Sectors Mechanicus, Munitorum, Fronteris and Sanctoris, Death World Forest, Wall of Martyrs', "On the killzone's own card", 'a rule for its shrine wall'],
    gone: ['All others', 'None'], links: ['arena', 'kz-sector-imperialis', 'roll-off', 'scouting'],
  },
  'kz-sector-imperialis': {
    has: ['At the start of your turn in the Movement phase', 'not shaken', 'within 1" of a manhole', 'more than 1" from all enemies can go into the tunnels', 'take it off the battlefield', "At the end of your turn in the next round's Movement phase", 'any manhole up to 24" from the first, more than 1" from all enemies', 'counts as a normal move', 'out of action for Nerve tests', 'whether your kill team is broken', 'still there when the battle ends, it is out of action'],
    gone: ['In: unshaken', 'Out: at the end'], links: ['broken', 'move-normal', 'nerve-test', 'out-of-action', 'resources', 'shaken', 'terrain-dangerous', 'wt-grenade'],
  },
  'kz-pariah': { has: ['leaves an enemy within 1" of your model', 'your model can still Fall Back when you pick it to move that round', 'unless a different enemy charged it that phase', "can cross it, but can't end a move in it", 'Point-blank Overwatch (1 CP) is different here', "could have reacted to a charge but didn't", 'once the charge has ended within 1" of it', 'five more Tactics for indoor boards'], gone: [], links: ['exp-pariah', 'move-fall-back', 'react-overwatch'] },
  'scout-traps': { has: ['up to D3 terrain pieces', 'moves within 1" of one, or starts a move there', 'With FLY, only if it starts or ends its move there.', 'the trap is spent'], gone: [], links: ['move-fly', 'terrain-dangerous'] },
  missions: { has: ['the move must take them wholly over it', 'they take no further part', 'are not out of action'], gone: [], links: [] },
  'mission-play': { has: ['If VP are tied, the defender wins.'], gone: ['Tie: defender'], links: ['battle-forged', 'leader', 'roster', 'step-end'] },
  'mission-covert-war': { has: ['1: 2 VP per marker you control', 'as round 1 starts', 'keep one marker at random and remove the others', '6 VP to whoever controls it', 'in an enemy zone', 'Tie: least strategic advantage.'], gone: ['only marker left'], links: [] },
  'mission-aerial-strike': { has: ['1 VP for each enemy specialist out of action at the end', 'a 5+ destroys it'], gone: ['specialist out.'], links: ['out-of-action'] },
  'mission-rescue': { has: ['more models within 2" of the target at the end wins', 'a tie, or the target was not found, the rescuer wins', 'as each Movement phase ends', 'no enemy, within 1"', 'If both players can roll, they take turns in initiative order.', 'The first 6 finds the target', 'remove the other markers and roll no more'], gone: ['Tie or not found'], links: [] },
  'mission-supply-lines': { has: ['3 VP per marker you control at the end', '1 VP if the enemy is broken', 'pay 1 CP to destroy one they control', 'once per round'], gone: ['After a round, 1 CP'], links: ['broken'] },
  'mission-ambush': { has: ['may spend 20 more points', 'more of their models have escaped off the marked edge', 'in the Movement phase', 'Otherwise the attacker wins.', 'also ends after a round', 'every defending model is shaken, out of action or escaped'], gone: ["escape than don't"], links: ['out-of-action', 'shaken'] },
  'mission-feint': { has: ['2 VP per marker left', '1 VP per marker destroyed', '1 VP for each enemy specialist out of action at the end', '1 VP if the enemy is broken', 'pay 1 CP to destroy a marker they control', 'more than once per round'], gone: ['as in Disrupt', 'specialist out,'], links: ['broken', 'out-of-action'] },
  'mission-assassinate': { has: ["ends at once if the defender's Leader goes out of action", 'if they took the Leader out', 'otherwise the defender wins'], gone: ['Attacker, at once'], links: ['leader'] },
  'mission-sweep': { has: ['the only unbroken kill team when a battle round ends', '3 VP for each marker you control', '1 VP for each enemy taken out', 'Most VP wins.'], gone: ['as a round ends'], links: [] },
  'mission-prisoners': { has: ['3 VP per captured Leader', '1 VP per other captured enemy', 'during the battle, whatever the cause', 'within 1" of your unshaken model', 'no other unshaken enemy within 2"'], gone: [], links: [] },
  'mission-terror': { has: ['off the edge opposite your zone in the Movement phase', '1 VP per enemy taken out', 'still part of your kill team', 'not as a model with a flesh wound or out of action'], gone: [], links: ['broken'] },
  'arena-objectives': { has: ['More enemies than friends went out of action this round', 'an enemy that went out of action; remove it', 'Enemy Leader out of action: 5 VP minus the round', 'Enemy specialist out of action, other than the Leader', 'Two or more enemies went out of action this round'], gone: ['friends out', 'went out;', 'Leader out:', 'specialist out,', 'enemies out'], links: ['long-range'] },
  'campaign-mission': { has: ['Most total resources chooses (if tied, those players roll off)', 'Fewest total resources chooses (if tied, those players roll off)'], gone: [], links: ['roll-off'] },
  'campaign-withdrawal': { has: ['After round 3 or later', 'before the roll for battle length', 'lose the mission', 'in initiative order', 'if only one other player is left, that player wins', 'at once'], gone: [], links: ['exp-casualties'] },
  'exp-casualties': { has: ['on a 4+ it goes out of action', 'a D10 for each of yours that is out of action', 'After these rolls, remove all flesh wounds.'], gone: [], links: ['flesh-wound'] },
  'fire-teams': { has: ['two or more were in the kill team', 'not Dead after the Casualty rolls', 'if one of them took an enemy out'], gone: ['and survived'], links: ['exp-casualties'] },
  'fire-advances': { has: ['re-roll an advance the fire team already has', '+1 point each'], gone: ['repeats again'], links: ['injury-roll', 'nerve-test'] },
  'fire-recruits': { has: ['One for each experienced member', 'No advances in the first mission', 'it already costs the extra points', 'If all members die, the experience is lost.', 'After a mission you can disband a fire team', 'off the roster', 'a new one from the same datasheet'], gone: [], links: [] },
  'campaign-end': { has: ['after the same mission', 'its winner wins the campaign', 'If nobody wins it, play another.'], gone: [], links: [] },
  'exp-fortress': { has: ['Purple lines are walls', 'so are the edges of a chamber, except where it touches another chamber', 'A thick white line', 'makes the target obscured'], gone: ['outlines of chambers'], links: ['arena-walls'] },
  'exp-pariah': { has: ['roll one more dice and drop one'], gone: ['one more die '], links: ['kz-pariah', 'long-range'] },
  'exp-pariah-missions': {
    has: ['1 VP if an enemy went out of action or all enemies are out of action', '9 VP at most', "three secret objectives from the book's own list", '3 VP at most each', "the mission's own one can replace one of them", "In the Crypt of Cynosure missions you can't choose Domination", 'in the Translocum Chamber missions not Recon Sweep', 'Nine have the names', 'shooting at any distance, once at the end of the Shooting phase', 'can\'t be within 3" of the centre', 'Area Secured: at the end of the battle, 1 VP for each marker you control', 'Break Them: 3 VP if the enemy is broken by the end of round 3, or 2 VP by the end of round 4', 'Proximity Alert, Scout the Field and Thin Their Ranks are not in the list', 'Tie: more markers, then a draw.'],
    gone: ['most of them', 'enemy went out.'], links: ['arena-objectives', 'broken'],
  },
  'cmd-psychic': { has: ['re-roll duplicates', 'until the next Psychic phase'], gone: ['duplicates again'], links: ['obscured', 'psybolt'] },
  'cmd-campaign': { has: ['+1 experience for the specialist or fire team', 'A specialist that a Commander took out also gets Hard Knocks on an 8.'], gone: [], links: ['resources'] },
};

for (const [key, { has, gone, links }] of Object.entries(CORRECTED)) {
  test(`kt18 rules by the book: ${key}`, () => {
    const words = linesOf(key).map(plainText).join('\n');
    for (const piece of has) assert.ok(words.includes(piece), `${key} no longer says: ${piece}`);
    for (const piece of gone) assert.ok(!words.includes(piece), `${key} says again: ${piece}`);
    assert.deepEqual(linksOf(key), links);
  });
}

/** Every line of the page but the guide at its top, which is a shorter telling on purpose. */
const TOLD = KT18_RULES.sections.filter((s) => s.id !== 'first-game').flatMap((s) => [...sectionLines(s).map((l) => ({ key: s.id, l })), ...s.items.flatMap((i) => ruleLines(i).map((l) => ({ key: i.key, l })))]);

test('kt18 rules by the book: each rule is told once', () => {
  const once: Record<string, string> = {
    'take them wholly over it': 'missions', 'If VP are tied, the defender wins': 'mission-play', 'if one of them took an enemy out': 'fire-teams', 'remove all flesh wounds': 'exp-casualties',
    'share one first target': 'shoot-target', 'means that distance or less': 'dice-measuring', 'before the Scouting phase': 'kz-choosing', 'on an 8': 'cmd-campaign',
  };
  for (const [piece, key] of Object.entries(once)) assert.deepEqual(TOLD.filter(({ l }) => plainText(l).includes(piece)).map((t) => t.key), [key], piece);
});

test('kt18 rules by the book: no clipped "again" and no "die" for one dice', () => {
  for (const { key, l } of TOLD) assert.doesNotMatch(plainText(l), /\b(ties|duplicates|repeats) again\b|\bone (more )?die\b/, key);
});
