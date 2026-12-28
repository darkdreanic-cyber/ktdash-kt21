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
      'Infiltrate: once during Turning Point 1', 'when you pick a ready operative to activate', 'you can change its order', 'Recon: one of your operatives', 'that is wholly within your drop zone', 'makes a free Dash', 'To choose in secret, hide dice in your hand: 1 for Fortify, 2 for Infiltrate, 3 for Recon.', "In close quarters, Fortify's barricade follows the rules under Set up barricades instead."],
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
  'itd-large-operatives': { has: ['Roll one less attack dice (one in all)', 'if a cover line crosses any operative', 'on an Engage order', 'a Wounds characteristic of 6 or more', 'Ignore your own operatives touching the shooter.', 'With Blast, only the attack on the first target loses the dice.'], gone: ['unless in base contact'] },
  injured: { has: ['fewer than half its wounds left', 'give it an injury token', 'Worsen its BS and WS by 1', 'reduce its Movement by {circle}', 'Movement never goes below 2{circle}.'], gone: ['50%', 'move characteristic'] },
  'command-reroll': { has: ['After rolling', 're-roll one of your attack or defence dice', 'more than once in a Turning Point'], gone: ['Re-roll attack or defence dice'] },
  'check-cone': { has: ['Into the Dark: count a wall only where the cone crosses its end or corner.', "If the whole cone crosses a wall, the target can't be shot."], gone: [] },
  'tk-ap': { has: ['1 higher or lower', 'until the end of its current or next activation', 'e.g. Stun', 'Never more than 1 in all.'], gone: ['until the effect ends'] },
  'tk-tacop-banner': { has: ['(Core Book)', 'a secretly chosen operative carries it', 'reveal the Tac Op when it drops it', 'Once dropped, your operatives can pick it up again', 'At the end, 1 VP if it is within {pent} of the enemy drop zone', '2 VP if wholly within it', 'The enemy can destroy it (1AP, within {tri})', 'but not while one of your operatives is within {circle} of the one doing it'], gone: ['1 VP near', 'within {tri}).'] },
  'tk-tacop-transponder': {
    has: ['(Critical Ops, Recon; 1AP)', 'from Turning Point 2', 'under an operative wholly in enemy territory', 'more than {circle} from terrain', "barricades count, Insignificant terrain doesn't", 'more than {pent} from your others', 'not within engagement range', '1 VP each Turning Point you plant one', '2 at most', 'Plant Signal Beacon (Core Book)'],
    gone: ['Plant Transponder (Recon)', 'from terrain, more'],
  },
  'tk-tacop-item': { has: ['(Critical Ops, Recon)', 'You place it in enemy territory', 'only your operatives can pick it up', '1 VP at the end of each Turning Point you control it', '2 at most', 'Retrieval (Core Book)', 'reveal it in the first Turning Point'], gone: ['Recover Item (Recon)'] },
  'tk-tacop-device': { has: ['(Critical Ops, Infiltration; 1AP)', 'an objective marker you control', 'in enemy territory or on the centre line', '1 VP for each whole Turning Point it is there', '2 at most', 'Removed if the enemy controls that marker.', 'not while your device is already in the killzone'], gone: ['Install Device (Infiltration)', 'it stays'] },
  actions: { has: ["An operative can't perform the same action twice in one activation", 'except Pass', 'or when a rule says it can', 'A free action counts too.'], gone: ['Cannot repeat'] },
  'action-move': {
    has: ['Move up to your Move', 'in straight lines', 'a stretch shorter than {tri} counts as {tri}', "You can't move through other operatives.", 'Not after Fall Back or Charge', 'not if within engagement range',
      "You can't enter an enemy's engagement range", 'unless another of yours is already within it', "then you can't end there"],
    gone: ['move characteristic'],
  },
  'action-charge': { has: ['Move up to your Move +{circle}.', 'Must finish within engagement range.', 'an enemy that none of your others is engaging', 'you must finish within range of that enemy', 'not if on a Conceal order'], gone: ['move characteristic'] },
  'action-fall-back': { has: ['Move up to its Movement.', 'Must start within engagement range.', 'It can pass through the engagement range of enemies on the way', 'but must finish outside the engagement range of every enemy'], gone: ['move characteristic', 'start within and finish'] },
  'action-pick-up': { has: ['a marker or token you control within {tri}', 'if a rule says it can be picked up', 'One at a time.', 'Drop it within {tri}', 'in a spot visible to the operative', 'at any point in your activation, for free', 'also dropped if the operative is removed', 'Not within engagement range.', 'If there is no such spot, put it in the closest one the operative can see.'], gone: ['Remove objective marker', 'within {tri} at any point'] },
  'action-shoot': { has: ["It can't Shoot while on a Conceal order", 'or while within engagement range of an enemy', 'unless a rule, such as Silent, says it can'], gone: ['Not on a Conceal'] },
  'action-fight': { has: ['Attacker first, take turns to use one hit.', 'Strike: do its damage.', 'Parry: discard one enemy hit', 'a normal hit can only cancel a normal hit', 'a critical hit cancels either', 'Stop when no hits are left', 'or one of the two is incapacitated'], gone: ['Alternate either'] },
  'action-overwatch': {
    has: ['When it is your turn to activate', 'none of your operatives is ready', 'your opponent still has some to activate', 'one of your operatives can make a shooting attack', 'its BS worsened by 1', 'on an Engage order', 'not within engagement range of an enemy', 'once per Turning Point'],
    gone: ['Perform a shooting attack'],
  },
  'action-guard': {
    has: ['Only on an Engage order', 'not within engagement range.', "Counts as a Shoot action, so you can't do both.", 'Once in each enemy activation', 'after the enemy operative performs an action', 'one operative on guard can interrupt', 'Overwatch, a free Fight or point-blank overwatch',
      'made while within engagement range of an enemy, and that enemy is the target', "For the rest of the interrupted enemy's activation", 'rolls no dice if it is in a combat', "it can still be attacked, but it can't strike or parry",
      'makes a guard attack', 'performs any action but Pass', 'an enemy ends an action within engagement range of it', 'it makes no guard attack in answer', 'its order changes to Conceal', 'at the end of the Turning Point', "An operative that interrupts but can't complete a guard attack", 'for example because it has no valid target', 'stays on guard'],
    gone: ['After an enemy action', 'loses the ability', 'ends when an enemy is within'],
  },
  'action-operate-hatch': { has: ['whose access point is within {tri}', 'Not within engagement range', "you can't close it while an enemy is within {tri} of the access point", 'during a Move or Dash', 'if opening it puts you within engagement range, that move ends', 'unless a rule such as FLY lets it go on'], gone: ['Hatchway within {tri}', 'that move ends.'] },
  'rule-brutal': { has: ['Opponent can only parry with critical hits.'], gone: ['crits'] },
  'rule-lethal': { has: ['Inflict critical hits with x+ instead of 6+.'], gone: ['crits'] },
  'rule-px': { has: ["if you retain a critical hit, where x is your weapon's Px"], gone: ['crit,'] },
  'rule-reap': { has: ['For each successful strike with a critical hit', 'visible to the bearer and within {tri} of the bearer or the target'], gone: ['crit strike'] },
  'rule-rending': { has: ['If you retain any critical hits retain 1 normal hit as a critical hit too.'], gone: ['crits', 'crit too'] },
  'rule-splash': { has: ['For each critical hit inflict MWx', 'visible to the target and within {circle} of it'], gone: ['crit inflict'] },
  'rule-stun-shoot': { has: ['For each critical hit subtract 1 from APL of target', 'max 1 per operative'], gone: ['crit subtract'] },
  'rule-stun-fight': { has: ['1st strike with a critical hit: discard 1 normal hit of the enemy.', '2nd strike with a critical hit: subtract 1 from APL of target.'], gone: ['crit strike'] },
  'terrain-traversable': { has: ['Costs {circle} to cross', "you can't end on top of it", 'On terrain, operatives can end a move only on a Vantage Point.'], gone: ['to move through', 'operatives can only end'] },
  'terrain-climb': { has: ['Within {tri} of climbable part of terrain.', 'UP to nearest {circle}', 'then add the distance across', "You can't stop partway", 'can Dash during it'], gone: [] },
  'terrain-jump': { has: ['From within {tri} of the edge', 'straight across a gap between two terrain features', 'up to {square} horizontally and {circle} vertically', 'Only the horizontal distance counts.', 'No roll needed.'], gone: ['apart horizontally'] },
  'terrain-wall': { has: ["You can't see through it", "can't be targeted if every cover line to it crosses a wall", 'only where a cover line crosses its end or corner', 'Cannot be moved over or through'], gone: ['but provides obscuring'] },
  'terrain-hatchway': { has: ['Starts the battle closed.', 'When open, the access point is Accessible', 'the opened hatch itself still counts as a Wall'], gone: ['Accessible when the hatch is open'] },
  'terrain-accessible': { has: ['Move through the opening and up to {tri} of the wall beside it.', "You can't end in the opening.", 'Part of the base must move through'], gone: ['{tri} adjacent'] },
  'itd-tac-ops': {
    has: ["Core Book Tac Ops: don't use Seize Ground, Hold the Line, Sabotage or Vantage.", "If you can't fill your six, take the missing cards from one other of your own archetypes.", 'Only in matched play, and only if you have no other, take them from any one other archetype.', 'Critical Ops cards: Seize Access Point replaces Seize Ground, and Secure Unexplored Rooms replaces Secure Vantage.'],
    gone: ['Seize Ground for Seize', 'missing cards from one other archetype'],
  },
  'kz-bheta-decima': {
    has: ["no part of an operative's base can touch it", 'An operative with FLY can cross it', 'also with two moves together', "its base can't touch it at the start or at the end", 'their floors are Vantage Points and their pillars are Heavy', 'can start a climb to a floor when its base is within {tri} of that floor, measured across, at any height', 'it need not be near a pillar', "move up or down through a floor as if it weren't there", 'must end where it can be placed', 'its roof is a Vantage Point', 'the battlements on the roof are Light and Traversable', 'all the rest is Heavy and Scalable', 'up or down through the roof as through a gantry floor, but not through the battlements', 'From a gantry floor it can start a climb to the roof', 'from the killzone floor it must climb the furnace itself', 'objective markers on terrain go on its Vantage Points, not underneath them', 'Restricted line of sight, both on the killzone floor: the target is not visible if a cover line crosses 2{circle} of a hazardous area.', 'Between a Vantage Point and the killzone floor: the target is not visible if a cover line goes into and out of the footprint of a gantry that neither operative is on.', 'Vantage Point to Vantage Point: neither applies.', 'Barricades can be set up on Vantage Points here.', 'wholly within 2{circle} of it', 'Gantries whose floors touch each other count as one terrain feature.', 'Distances to areas of this killzone', 'such as its centre or a drop zone', "are measured across only: height doesn't count."],
    gone: ['obscured'],
  },
  'kz-octarius': {
    has: ['Ramshackle walls Heavy, with Light, Traversable battlements; platform a Vantage Point.', 'Barricades Light, Traversable.', 'Oil pump Heavy, platform a Vantage Point.', 'Doors and hatches: agree before the battle', "the book doesn't say", 'Scrap piles are Light', 'to end within {tri} of the pile'],
    gone: ['tap Insignificant', 'doors and hatches can be moved through'],
  },
  'kz-chalnath': {
    has: ['Ruined buildings Heavy and Scalable', 'roof a Punishing Vantage Point', 'ruined walls Heavy', 'doors and hatches can be moved through'],
    gone: ['roof a Vantage Point'],
  },
  'kz-nachmund': {
    has: ['Furnace Heavy, its top a Vantage Point, its ladders Heavy and Scalable.', 'Regulator Heavy, its platform a Vantage Point.', 'Ramparts on both are Light and Traversable.', 'Crane, reservoirs and smog stacks Heavy; pipes and vents Light and Traversable.', 'smoke reaches {circle} out from the vent, with no limit upwards', 'not visible if a cover line goes into the smoke and out again', 'inside it, it is in cover', 'Close Vent (1AP, within {tri}, not within engagement range) stops it for the rest of the battle.', 'at the start of each Turning Point', "a stack that isn't smoking starts on a 5+", 'within {square} of a smoking stack have 1 less DF', 'Shut Off Stack (1AP, within {tri}, not within engagement range) stops it for the rest of the battle.', "move across them as if they weren't there", "can't be set up on them or end a move on them", 'The power relay substation is Light and Traversable.', 'Salvage Power Core (1AP, within {tri} of its power cores, not within engagement range)', 'On a 3+ you gain 1 CP', 'that substation has no more to give'],
    gone: ['from their centre', 'ladders Insignificant', 'Furnace Heavy, Scalable', 'stops it.', 'once per battle'],
  },
  'kz-moroch': {
    has: ['Everything here is Heavy unless a line below says otherwise.', 'Landing pad: its roof is a Vantage Point.', 'Climbing on or dropping off counts as {circle}.', 'Its steps are Light, and climbing them costs no height', 'their handrails are Insignificant', 'Hab-bunker: its roof is a Vantage Point.', 'Agree before the battle whether operatives can move through its doors', "the book doesn't say", 'Auspex shrine: its base is Insignificant, and its pipe is Light and Traversable.', 'Vox-antenna: its platform is a Vantage Point that holds only one operative.', 'Its ladder is Heavy and Scalable, and its handrails are Insignificant.', 'climbing over one costs 2{circle} ({circle} up and {circle} down)', "They don't obscure if the base of the shooter or of the target is higher than their top.", 'They are Defendable.'],
    gone: ['antenna console', 'doors can be moved through'],
  },
  'itd-terrain': {
    has: ['Wall, Hatchway and Accessible.', 'Ancient Apparatus is Heavy and Traversable.', 'Overhead pipes are Insignificant.', 'Broken pipes are Light and Traversable.'],
    gone: [],
  },
  'kr-volatile': {
    has: ['Before the battle, agree a distance from it', '{tri} for a barrel or up to {square} for machinery', 'against an operative within that distance gains Lethal 5+', 'If the weapon already has Lethal x, x improves by 1 instead (5+ becomes 4+).'],
    gone: ['a set distance'],
  },
  'kr-punishing': {
    has: ['It is a Vantage Point.', 'shoots at a target that is not in cover', 'can retain one attack dice as a normal hit without rolling it', 'shot at while in cover and at least 2{circle} higher than the shooter', 'can retain one extra dice as a normal save from cover'],
    gone: ['in cover and 2{circle}'],
  },
  'kr-protection': {
    has: ['Before the battle, agree which area it protects', 'standing on it, or being within a set distance, such as {square}', 'An operative in that area has a 4+ invulnerable save against shooting.'],
    gone: ['Protected by it'],
  },
  'kr-dangerous': {
    has: ['is activated within {tri} of this terrain', 'or moves within {tri} of it', '1-2 nothing', '3-4 it suffers 1 mortal wound', '5-6 it suffers 3', 'Roll only once in each activation.', 'If the terrain has an area with clear edges that operatives can stand on', 'you can agree before the battle to use that area in place of {tri}', 'is activated with its base touching the area', 'or moves so that its base touches it'],
    gone: ['First time'],
  },
  'kr-gun-emplacement': {
    has: ['Before the battle, agree which area counts as in it.', 'When an operative in it makes a shooting attack', 'Overwatch included', 'can re-roll one attack dice', "hasn't moved and won't move in the current activation"],
    gone: ['not moving this activation'],
  },
  'kr-scalable': {
    has: ['As the Scalable rule under Terrain.'],
    gone: ['As Scalable'],
  },
  'co-scouting': {
    has: ['ATTACKER resolves first.', "Fortify's barricade goes wholly within your territory", 'can stand on a Vantage Point', "Recon's Dash can use FLY"],
    gone: ['barricade can go'],
  },
  'sen-patrol': {
    has: ['Each round has two parts', 'the rounds go on until the alarm is raised', 'Sentry phase: for each sentry, the players roll off.', 'On a tie it does a Pass', 'the winner makes a Normal Move with it of up to D6 × {tri}', 'Intruder phase: the intruder stays on Conceal', 'can only Dash, Move, Pass or do mission actions (not Tac Op ones)'],
    gone: ['moves it D6'],
  },
  'sen-alarm': {
    has: ['The alarm is raised when any of these happens:', "the intruder is in a sentry's line of sight", 'visible to a sentry and within {square} of it', "within {pent} of the DEFENDER's drop zone", 'the ATTACKER chooses to raise it', "the mission's own trigger happens", 'Then set up the rest (no set-up elsewhere), roll off for initiative', 'may change order in Turning Point 1', "A sentry's line of sight is checked before and after each action, not during it.", "in line of sight only in the middle of an action doesn't raise the alarm that way"],
    gone: ['Intruder in a'],
  },
  'sen-missions': {
    has: ['Every mission action: while controlling the objective marker.', 'Secure Approach (1AP) activates a marker.', '1 VP per active marker controlled each Turning Point (4 max)', 'Alarm: at three active markers.', 'first the DEFENDER and then the ATTACKER picks an Alpha marker (not the same one) and moves it {circle} towards their own edge', 'After drop zones', 'moves a marker up to {circle} towards your edge', 'once per Intruder phase and once per Turning Point', 'Claim Asset (1AP, not in a patrol)', 'until the next Turning Point starts or the enemy claims it', 'at the end of each Turning Point, and again at the end of the battle, you score 1 VP for each', 'you have claimed at least one marker', 'you have claimed more markers than your opponent', "you have claimed your opponent's Alpha marker", 'Alarm: after three Secure Assets.', 'Access Terminal (1AP), once per marker per Turning Point.', "The ATTACKER's Breach Defence Layer (1AP) makes a marker the alpha terminal.", 'Access Terminal scores 1 VP, or 2 VP on the alpha terminal.', 'Alarm: after Breach Defence Layer.', 'At the end of the first Initiative phase the DEFENDER designates more markers until there are three, and the rest are removed.', 'the intruder designates a marker (1AP)', '1 VP per marker controlled at the end of each Turning Point, and again at the end of the battle.', 'Alarm: at three designated markers', "within 2{circle} of the DEFENDER's drop zone (instead of {pent})", "the ATTACKER's Sabotage Supplies (1AP) sabotages a marker for the battle", 'Secure Supplies (1AP, or 2AP if the marker is sabotaged), once per marker per Turning Point.', 'Secure Supplies scores 1 VP (4 max a Turning Point)', 'Initiate Transmission (1AP) makes a marker transmit for you', 'Amplify (1AP, two markers at most) doubles what a marker scores', '1 VP per marker you control that transmits for you, or 2 VP if it is amplified, each Turning Point (4 max)', 'Alarm: after one Amplify or two Initiates.', "Breach Defence Layer can't be done once there is an alpha terminal."],
    gone: ['their Alpha.', 'any claim, more claims', 'different Alpha'],
  },
  'jg-devil': {
    has: ['At the start of each Firefight phase, the player with the initiative rolls a D6.', "Count activations from the start of the phase, both players' together", 'the operative activated at that number is attacked', 'or the last one if there are fewer', 'When it is activated, roll another D6', '1-2 nothing happens', '3-5 it suffers D3+2 mortal wounds', '6 it suffers D6+2'],
    gone: ['(or the last)'],
  },
  'jg-ptera': {
    has: ['Within {square} of an objective marker', 'worsen BS and WS by 1', 'This is not added to the penalty for being injured.'],
    gone: ['(not with injured)'],
  },
  'so-play': {
    has: ['As matched play, but', 'equipment only from your stash', 'Tac Ops from any one archetype (up to three faction ones)', 'your team can be smaller than its list says', "Play your Spec Op's next operation.", 'the Battle Honours of the operatives they are using and their strategic assets', "For every 2 your total is lower than your opponent's, choose one", '1 more CP, or 2 more equipment points for this battle', 'After the battle', '1 XP if it incapacitated any enemies (1 in all, not 1 for each)', 'any mission action other than Operate Hatch', 'or scored VP by controlling an objective marker (1 in all)', 'Each time you met a Tac Op condition, one operative that scored it gains 1 XP.'],
    gone: ['Narrative sequence', 'behind', 'LEADER'],
  },
  'so-update': {
    has: ['In order: a Casualty test for each incapacitated operative', 'on a 1, a Battle Scar; on a 2+, it gains 3 XP at most', 'XP and Battle Honours', 'a Recovery test for each operative with an older Battle Scar', 'add 1 for each battle in a row it has rested', 'on a 5+, remove one older scar', 'complete your operation', '+1 Requisition point (5 at most) and buy requisitions', 'For each MEDIC operative', 'that you picked for the battle', "that wasn't incapacitated in it", 'you can re-roll one Casualty test'],
    gone: ['on a fail'],
  },
  'ag-setup': {
    has: ['the team with the higher total has initiative', 'Order: leaders first (initiative team first), then the others.', 'In that order, each player picks a drop zone and sets up.', "The second player's can't be next to the first player's.", "The third player's must be next to the first player's (they are allies).", 'The fourth player has the one that is left.'],
    gone: ['the 2nd not'],
  },
  'spec-ops': { has: ['A checklist for players who have these rules.'], gone: [] },
  'allied-games': { has: ['A checklist for players who have these rules.'], gone: [] },
  'house-rules': { has: ['A checklist for players who have these rules.'], gone: [] },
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
  ['the same action twice', /\bsame action\b/i, 'actions'],
  ['what can parry what', /cancels? either|only cancel a normal hit|can only parry a normal/i, 'action-fight'],
  ['no stopping partway up', /\bpartway\b/i, 'terrain-climb'],
  ['what a Punishing Vantage Point does', /normal hit without rolling/i, 'kr-punishing'],
  ['passing through engagement range', /pass through the engagement range/i, 'action-fall-back'],
  ['hatchways start closed', /\b(?:start|begin)s?\b.*\bclosed\b/i, 'terrain-hatchway'],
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
