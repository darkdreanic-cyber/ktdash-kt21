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
      { key: 'step-drop-zone', name: 'Select drop zone', text: ['Roll off, winner decides who is ATTACKER, then DEFENDER selects drop zone.'] },
      { key: 'step-kill-team', name: 'Select a kill team', text: ['Gain +2 CP if LEADER on team.'] },
      { key: 'step-tac-ops', name: 'Select Tac Ops', text: ['Choose six cards of same archetype, then three times draw two and pick one.'] },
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
        text: ['Two [barricades|terrain-barricades] each, all within {pentagon|6"} of drop zone. Alternate setting up, DEFENDER goes first.'],
        extra: {
          addOn: 'itd',
          text: ['[Barricades|itd-barricades] can be set up only in your territory, and must be {circle|2"} from access points and from other barricades.'],
        },
      },
      { key: 'step-operatives', name: 'Set up operatives within drop zone', text: ['DEFENDER goes first, give all operatives an [order|orders].'] },
      {
        key: 'step-scouting',
        name: 'Scouting',
        text: [
          'Reveal scouting dice simultaneously:',
          '1 die: set up additional [barricade|terrain-barricades].',
          '2 dice: change an [order|orders] during Turning Point 1.',
          '3 dice: one free [Dash|action-dash] action.',
        ],
      },
      { key: 'step-battle', name: 'Begin battle and play Turning Point 1', text: ['Decide initiative: 1>2, 2>3, 3>1 or attacker decides.'] },
      { key: 'step-end', name: 'End battle' },
      { key: 'step-victor', name: 'Determine victor', text: ['Player with most victory points wins.'] },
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
      { key: 'phase-initiative', name: 'Initiative Phase', text: ['Ready operatives.', 'Roll for initiative.*'] },
      { key: 'phase-strategy', name: 'Strategy Phase', text: ['Gain +1 CP.', 'Play Strategic Ploys.', 'Target Reveal.'] },
      {
        key: 'phase-firefight',
        name: 'Firefight Phase',
        text: [
          'Select ready operative.',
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
      { key: 'engagement-range', name: 'Engagement range', text: ['Within {triangle|1"} of an enemy operative.'] },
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
        text: ['Roll one less attack dice when shooting crosses operatives on [Engage|order-engage] order with a Wounds characteristic of 6 or more, unless in base contact.'],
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
        text: ['Place injury token when wounds below 50%.', 'Worsen BS/WS by 1 and move characteristic by {circle|2"}.', 'Movement never goes below 2{circle|2"}.'],
      },
      { key: 'command-reroll', name: 'Command Re-roll (1 CP)', text: ['Re-roll attack or defence dice.'] },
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
        text: ['The operative\'s APL is 1 higher or lower until the effect ends (e.g. [Stun|rule-stun-shoot]).'],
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
        text: ['Plant Banner (Core Book): a secretly chosen operative carries it; at the end, 1 VP near or 2 VP wholly within the enemy drop zone.'],
      },
      {
        key: 'tk-tacop-transponder',
        name: 'Tac Op: transponder',
        img: ['tacop-beacon-red', 'tacop-beacon-blue'],
        text: [
          'Plant Transponder (Recon): placed under an operative wholly in enemy territory, more than {circle|2"} from terrain and {pentagon|6"} from your others; 1 VP each Turning Point you plant one. Also Plant Signal Beacon (Core Book).',
        ],
      },
      {
        key: 'tk-tacop-item',
        name: 'Tac Op: item',
        img: ['tacop-item-red', 'tacop-item-blue'],
        text: [
          'Recover Item (Recon): placed in enemy territory; only your operatives can [Pick Up|action-pick-up] it; 1 VP each Turning Point you control it. Also Retrieval (Core Book).',
        ],
      },
      {
        key: 'tk-tacop-device',
        name: 'Tac Op: device',
        img: ['tacop-device-red', 'tacop-device-blue'],
        text: [
          'Install Device (Infiltration): put on an objective marker you control in enemy territory or on the centre line; 1 VP each Turning Point it stays; removed if the enemy controls that marker.',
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
