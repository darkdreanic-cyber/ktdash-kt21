// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';
import { LINE_OF_SIGHT_CHECK } from './line-of-sight-check.ts';

export const CORE: RuleSection[] = [
  {
    id: 'sequence',
    title: 'Matched Play Sequence',
    icon: 'list-ol',
    hint: 'A matched play game, step by step',
    kind: 'steps',
    items: [
      { key: 'step-mission', name: 'Determine mission' },
      { key: 'step-briefing', name: 'Read mission briefing' },
      { key: 'step-killzone', name: 'Determine killzone' },
      { key: 'step-objectives', name: 'Set up objective markers' },
      { key: 'step-setup-killzone', name: 'Set up the killzone' },
      {
        key: 'step-drop-zone',
        name: 'Select drop zone',
        text: ['The players roll off. The winner decides who is the ATTACKER and who is the DEFENDER. The DEFENDER picks a drop zone. The ATTACKER has the other one.'],
      },
      { key: 'step-kill-team', name: 'Select a kill team', text: ['You gain 2 CP if your team has a LEADER.'] },
      {
        key: 'step-tac-ops',
        name: 'Select Tac Ops',
        text: [
          'In secret, build a deck of six: up to three of your faction\'s Tac Ops, the rest from one of your archetypes. Shuffle it. Three times, draw two, keep one and discard the other.',
        ],
      },
      {
        key: 'step-equipment',
        name: 'Select equipment',
        text: [
          'Up to 10 points worth of equipment.',
          'Each [Indirect|rule-indirect] equipment (e.g. krak grenade) can be selected only once; an operative already equipped with it counts.',
        ],
      },
      {
        key: 'step-barricades',
        name: 'Set up barricades',
        text: [
          'Two [barricades|terrain-barricades] each, within {pentagon|6"} of your own drop zone and not on terrain ([Insignificant|terrain-insignificant] terrain is fine). Take turns, DEFENDER first.',
        ],
        extra: {
          addOn: 'itd',
          text: [
            'In close quarters, set them up by these rules instead: anywhere in the killzone that is more than {pentagon|6"} from your opponent\'s drop zone, more than {circle|2"} from [access points|terrain-hatchway], more than {circle|2"} from other barricades, and not on terrain unless it is Insignificant.',
            'With the [Critical Ops|critical-ops] cards, they go within your own territory in place of the distance to your opponent\'s drop zone; the other limits stay.',
            '[Fortify|step-scouting]\'s extra barricade follows the same rules.',
          ],
        },
      },
      {
        key: 'step-operatives',
        name: 'Set up operatives within drop zone',
        text: ['DEFENDER sets up all of theirs, then ATTACKER. Each operative goes wholly within your drop zone and gets an [order|orders].'],
      },
      {
        key: 'step-scouting',
        name: 'Scouting',
        text: [
          'Each player secretly picks Fortify, Infiltrate or Recon, and both reveal together. To choose in secret, hide dice in your hand: 1 for Fortify, 2 for Infiltrate, 3 for Recon. The DEFENDER carries out their choice first.',
          '**Fortify:** set up one more [barricade|terrain-barricades], within {pentagon|6"} of your drop zone.',
          '**Infiltrate:** once during Turning Point 1, when you pick a ready operative to activate, you can change its [order|orders].',
          '**Recon:** one of your operatives that is wholly within your drop zone makes a free [Dash|action-dash].',
        ],
        extra: { addOn: 'itd', text: ['In close quarters, Fortify\'s barricade follows the rules under [Set up barricades|step-barricades] instead.'] },
      },
      {
        key: 'step-battle',
        name: 'Begin battle and play Turning Point 1',
        text: [
          'Your [scouting|step-scouting] choices settle Turning Point 1: Fortify beats Infiltrate, Infiltrate beats Recon, Recon beats Fortify. The winner decides who has the [initiative|phase-initiative]. If both chose the same, the ATTACKER decides.',
        ],
      },
      { key: 'step-end', name: 'End battle' },
      {
        key: 'step-victor',
        name: 'Determine victor',
        text: ['Most victory points wins; a tie is a draw. At most 12 from the mission, 2 from each Tac Op and 2 for a fully painted roster: 20 in all.'],
      },
    ],
  },
  {
    id: 'turning-points',
    title: 'Turning Points',
    icon: 'sync-alt',
    hint: 'What happens in the Initiative, Strategy and Firefight phases',
    kind: 'phases',
    note: '4 Turning Points per battle. * Skip for Turning Point 1.',
    items: [
      {
        key: 'phase-initiative',
        name: 'Initiative Phase',
        text: ['Ready operatives.', 'Roll off: the winner decides who has the initiative. On a tie, the player who didn\'t have it last time has it.*'],
      },
      {
        key: 'phase-strategy',
        name: 'Strategy Phase',
        text: [
          'Each player gains 1 CP.',
          'Then, starting with the player who has the [initiative|phase-initiative], take turns to use a Strategic Ploy or pass, until both of you pass in a row. You can\'t use the same one twice in a phase.',
          'Then Target Reveal: in the same way, take turns to reveal a Tac Op or pass. Each Tac Op says when it can be revealed.',
        ],
      },
      {
        key: 'phase-firefight',
        name: 'Firefight Phase',
        text: [
          'The player with the [initiative|phase-initiative] goes first, then take turns to activate one ready operative. With a GA of 2, activate two of that type, one after the other.',
          'Choose [order|orders].*',
          'Perform [actions].',
          'No more than two activations in a row before the opponent activates or [Overwatches|action-overwatch].',
        ],
      },
    ],
  },
  {
    id: 'distances',
    title: 'Distances',
    icon: 'ruler',
    hint: 'The four range symbols and engagement range',
    kind: 'distances',
    items: [
      { key: 'dist-tri', name: '{triangle|1"}', text: ['1"'] },
      { key: 'dist-circle', name: '{circle|2"}', text: ['2"'] },
      { key: 'dist-square', name: '{square|3"}', text: ['3"'] },
      { key: 'dist-pent', name: '{pentagon|6"}', text: ['6"'] },
      { key: 'engagement-range', name: 'Engagement range', text: ['Within {triangle|1"} of an enemy operative, if one of the two can [see|visible] the other.'] },
    ],
  },
  {
    id: 'orders',
    title: 'Orders',
    icon: 'flag',
    hint: 'What Conceal and Engage allow',
    kind: 'tokens',
    items: [
      {
        key: 'order-conceal',
        name: 'Conceal order',
        img: ['conceal-ready'],
        text: ['Can\'t [Charge|action-charge] or [Shoot|action-shoot].', 'Can\'t be shot in [cover].'],
      },
      { key: 'order-engage', name: 'Engage order', img: ['engage-ready'], text: ['Can do any action.', 'Can be shot even in [cover].'] },
    ],
  },
  {
    id: 'line-of-sight',
    title: 'Line of Sight & Cover',
    icon: 'eye',
    hint: 'Who can be shot, with a step-by-step check',
    kind: 'defs',
    note: 'Step through it above. After "L.O.S. rules for humans" (© 2022 BoldlyRolling); talk your intentions through with your opponent.',
    check: LINE_OF_SIGHT_CHECK,
    items: [
      {
        key: 'los-engage',
        name: 'Enemy on [Engage|order-engage] order',
        text: ['Can be shot if visible, not [obscured], and none of your operatives is within [engagement range] of it.'],
      },
      {
        key: 'los-conceal',
        name: 'Enemy on [Conceal|order-conceal] order',
        text: ['Can be shot if visible, not [obscured], not [in cover|cover], and none of your operatives is within [engagement range] of it.'],
      },
      { key: 'visible', name: 'Visible', text: ['The shooter\'s head can see part of the target\'s model (not its base). Bases and its own model never block the view.'] },
      {
        key: 'cover',
        name: 'In cover',
        text: [
          'Within {triangle|1"} of a point where a cover line crosses terrain or another operative\'s base (an operative only if it is itself in line of sight).',
          'Not while the operatives are within {circle|2"} of each other.',
        ],
      },
      {
        key: 'obscured',
        name: 'Obscured',
        text: ['A cover line crosses [heavy terrain|terrain-heavy] at any point more than {circle|2"} from the target and more than {triangle|1"} from the shooter.'],
      },
      {
        key: 'itd-large-operatives',
        name: 'Shooting past large operatives',
        addOn: 'itd',
        text: [
          'Roll one less attack dice (one in all) if a cover line crosses any operative on an [Engage|order-engage] order with a Wounds characteristic of 6 or more. Ignore your own operatives touching the shooter. With [Blast|rule-blast], only the attack on the first target loses the dice.',
        ],
      },
    ],
  },
  {
    id: 'wounds',
    title: 'Injured, Re-rolls & Objectives',
    icon: 'dice-d6',
    hint: 'Injured operatives, Command Re-roll and objective control',
    kind: 'defs',
    items: [
      {
        key: 'injured',
        name: 'Injured',
        text: [
          'When an operative has fewer than half its wounds left, give it an injury token.',
          'Worsen its BS and WS by 1, and reduce its Movement by {circle|2"}.',
          'Movement never goes below 2{circle|2"}.',
        ],
      },
      {
        key: 'command-reroll',
        name: 'Command Re-roll (1 CP)',
        text: ['After rolling, re-roll one of your attack or defence dice. You can use this ploy more than once in a Turning Point.'],
      },
      {
        key: 'objective-control',
        name: 'Objective markers',
        text: ['Controlled by the side with the greater total APL within {circle|2"} of it.', 'During activations, check control at the start and end of each action.'],
      },
    ],
  },
  {
    id: 'tokens',
    title: 'Tokens',
    icon: 'coins',
    hint: 'What each token is for',
    kind: 'tokens',
    intro: 'The Kill Team 2021 token sheet; each player uses one colour. The Core Book leaves the status and Tac Op tokens to you: the uses given for them are suggestions.',
    items: [
      { key: 'tk-initiative', name: 'Initiative', img: ['initiative'], text: ['Shows who has the [initiative|phase-initiative] this Turning Point.'] },
      {
        key: 'tk-engage',
        name: 'Engage order',
        img: ['engage-ready', 'engage-activated'],
        text: ['The operative\'s [Engage|order-engage] order: coloured side up while ready, grey once it has been activated.'],
      },
      {
        key: 'tk-conceal',
        name: 'Conceal order',
        img: ['conceal-ready', 'conceal-activated'],
        text: ['The operative\'s [Conceal|order-conceal] order, the same way. All flip back to ready in the [Initiative phase|phase-initiative].'],
      },
      {
        key: 'tk-ap',
        name: '+1 / −1 Action Point',
        img: ['ap-plus-blue', 'ap-minus-red'],
        text: ['The operative\'s APL is 1 higher or lower until the end of its current or next activation (e.g. [Stun|rule-stun-shoot]). Never more than 1 in all.'],
      },
      { key: 'tk-injured', name: 'Injured', img: ['injured-red', 'injured-blue'], text: ['The operative is [injured].'] },
      {
        key: 'tk-objective',
        name: 'Objective marker',
        img: ['objective', 'objective-back'],
        text: [
          'Numbered 1 to 6 as on the map cards. [Controlled|objective-control] by the greater total APL within {circle|2"} of its centre; carried with [Pick Up|action-pick-up] where the mission allows. The grey side can show a status the mission gives it.',
        ],
      },
      {
        key: 'tk-status-target',
        name: 'Status: target',
        img: ['status-crosshair-red', 'status-crosshair-blue'],
        text: ['Marks on enemy operatives, e.g. Markerlight (Pathfinders, Hunter Cadre), Grudge (Hearthkyn Salvagers).'],
      },
      {
        key: 'tk-status-alert',
        name: 'Status: alert',
        img: ['status-alert-red', 'status-alert-blue'],
        text: ['A state of one of your operatives, e.g. Frenzy (Fellgor Ravagers), Reanimation (Hierotek Circle, Tomb World).'],
      },
      {
        key: 'tk-status-hazard',
        name: 'Status: hazard',
        img: ['status-hazard-red', 'status-hazard-blue'],
        text: ['Mines and charges, e.g. Melta Mine (Kasrkin), Mine (Veteran Guardsmen), Haywire Mine and Saboteur Explosives (Phobos Strike Team).'],
      },
      {
        key: 'tk-status-area',
        name: 'Status: area',
        img: ['status-flame-red', 'status-flame-blue'],
        text: ['Areas and markers on the killzone, e.g. smoke grenades, Utility Grenade (Hearthkyn Salvagers), Pech\'ra (Farstalker Kinband).'],
      },
      {
        key: 'tk-tacop-banner',
        name: 'Tac Op: banner',
        img: ['tacop-banner-red', 'tacop-banner-blue'],
        text: [
          'Plant Banner (Core Book): a secretly chosen operative carries it; reveal the Tac Op when it drops it. Once dropped, your operatives can [pick it up|action-pick-up] again. At the end, 1 VP if it is within {pentagon|6"} of the enemy drop zone, or 2 VP if wholly within it. The enemy can destroy it (1AP, within {triangle|1"}), but not while one of your operatives is within {circle|2"} of the one doing it.',
        ],
      },
      {
        key: 'tk-tacop-transponder',
        name: 'Tac Op: transponder',
        img: ['tacop-beacon-red', 'tacop-beacon-blue'],
        text: [
          'Plant Transponder ([Critical Ops|critical-ops], Recon; 1AP): from Turning Point 2, under an operative wholly in enemy territory, more than {circle|2"} from terrain (barricades count, [Insignificant|terrain-insignificant] terrain doesn\'t), more than {pentagon|6"} from your others and not within [engagement range]. 1 VP each Turning Point you plant one, 2 at most. Also Plant Signal Beacon (Core Book).',
        ],
      },
      {
        key: 'tk-tacop-item',
        name: 'Tac Op: item',
        img: ['tacop-item-red', 'tacop-item-blue'],
        text: [
          'Recover Item ([Critical Ops|critical-ops], Recon): reveal it in the first Turning Point. You place it in enemy territory, and only your operatives can [pick it up|action-pick-up]. 1 VP at the end of each Turning Point you control it, 2 at most. Also Retrieval (Core Book).',
        ],
      },
      {
        key: 'tk-tacop-device',
        name: 'Tac Op: device',
        img: ['tacop-device-red', 'tacop-device-blue'],
        text: [
          'Install Device ([Critical Ops|critical-ops], Infiltration; 1AP): put it on an objective marker you control in enemy territory or on the centre line, but not while your device is already in the killzone. 1 VP for each whole Turning Point it is there, 2 at most. Removed if the enemy controls that marker.',
        ],
      },
      {
        key: 'tk-tacop-scan',
        name: 'Tac Op: scan',
        img: ['tacop-scan-red', 'tacop-scan-blue'],
        text: ['Spare, e.g. for Scan (Hearthkyn Salvagers) or Surveillance (Imperial Navy Breachers) tokens.'],
      },
    ],
  },
];
