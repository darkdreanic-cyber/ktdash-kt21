// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const MISSIONS: RuleSection[] = [
  {
    id: 'critical-ops',
    title: 'Critical Ops',
    icon: 'trophy',
    hint: 'Matched play with the Critical Ops card pack',
    kind: 'defs',
    intro: 'Matched play with the Critical Ops card pack: the sequence above with these changes. The maps are on the [Maps page|page:maps], whose [Random tab|page:maps/random] picks a game.',
    items: [
      {
        key: 'co-setup',
        name: 'Set-up',
        text: [
          '3 CP each, with or without a LEADER. Three secret Tac Ops from one archetype, up to one faction Tac Op among them.',
          'Barricades more than {circle|2"} apart. Declare any set-up outside the drop zone, then set up operatives in three groups as even as possible, alternating, DEFENDER first.',
        ],
      },
      {
        key: 'co-scouting',
        name: 'Scouting',
        text: ['ATTACKER resolves first. Fortify\'s barricade can go on a [Vantage Point|terrain-vantage]; Recon\'s [Dash|action-dash] can use [FLY|rule-fly].'],
      },
      {
        key: 'co-scoring',
        name: 'Scoring',
        text: ['Mission: up to 4 VP a Turning Point, 16 in all. Each Tac Op up to 2 VP. Battle Ready painted roster 2 VP. 24 VP at most.'],
      },
      {
        key: 'co-loot',
        name: 'A · Loot (1AP)',
        text: ['While controlling an objective marker not looted this Turning Point: 1 VP. Each can be looted four times per battle.'],
      },
      {
        key: 'co-secure',
        name: 'B · Secure (1AP)',
        text: ['While controlling an objective marker: it is secured by you until the enemy secures it. 1 VP per secured marker at the end of each Turning Point.'],
      },
      {
        key: 'co-capture',
        name: 'C · Capture',
        text: ['At the end of each Turning Point, markers you control become captured and stay yours until enemy operatives control them. 1 VP per captured marker.'],
      },
    ],
  },
  {
    id: 'sentries',
    title: 'Sentries',
    icon: 'user-secret',
    hint: 'A lone intruder sneaks past two sentries: six missions',
    kind: 'defs',
    intro: 'Critical Operations: Sentries (White Dwarf 476, Annual 2022): before the battle a lone intruder sneaks past two sentries. Roll a D6 for the mission; maps on the [Maps page|page:maps/search=Sentries].',
    items: [
      {
        key: 'sen-setup',
        name: 'Set-up',
        text: [
          'DEFENDER: two sentries on [Engage|order-engage]. ATTACKER: one intruder on [Conceal|order-conceal]. Wholly within drop zones; no scouting, no VP until the alarm.',
        ],
      },
      {
        key: 'sen-patrol',
        name: 'Patrol rounds',
        text: [
          'Each sentry: roll off; a tie is a [Pass|action-pass], otherwise the winner moves it D6 × {triangle|1"}.',
          'Then the intruder stays on Conceal and can only [Dash|action-dash], [Move|action-move], [Pass|action-pass] or do mission actions (not Tac Op ones).',
        ],
      },
      {
        key: 'sen-alarm',
        name: 'Alarm',
        text: [
          'Intruder in a sentry\'s line of sight, or visible within {square|3"} of one, or within {pentagon|6"} of the DEFENDER\'s drop zone; or the ATTACKER\'s choice, or the mission\'s trigger.',
          'Then set up the rest (no set-up elsewhere), roll off for initiative; intruder and sentries may change order in Turning Point 1.',
        ],
      },
      {
        key: 'sen-missions',
        name: 'Missions',
        text: [
          'Every mission action: while controlling the objective marker.',
          '1 Secure the Approach: Secure Approach (1AP) activates a marker; 1 VP per active marker controlled each Turning Point (4 max). Alarm at three active.',
          '2 Advance Capture: after drop zones, the DEFENDER then the ATTACKER moves a different Alpha marker {circle|2"} towards its edge. Secure Asset (1AP) moves a marker up to {circle|2"} towards your edge, each marker once per Intruder phase and per Turning Point. Claim Asset (1AP, not in a patrol) claims it until the next Turning Point starts or the enemy claims it. At the end of each Turning Point and of the battle, 1 VP each for any claim, more claims, their Alpha. Alarm after three Secure Assets.',
          '3 Spike Data-Core: Access Terminal (1AP) once per marker per Turning Point: 1 VP, 2 VP on the alpha terminal, set by the ATTACKER\'s Breach Defence Layer (1AP; it raises the alarm).',
          '4 Designated Priorities: the intruder designates markers (1AP); at the end of the first Initiative phase the DEFENDER tops up to three, the rest are removed. 1 VP per marker controlled at the end of each Turning Point and of the battle. Alarm at three, or within 2{circle|2"} of the drop zone (instead of {pentagon|6"}).',
          '5 Secure Supplies: the ATTACKER\'s Sabotage Supplies (1AP) sabotages a marker for the battle. Secure Supplies (1AP, 2AP if sabotaged) once per marker per Turning Point: 1 VP (4 max a Turning Point).',
          '6 Initiate Transmission: Initiate Transmission (1AP) makes a marker transmit for you, Amplify (1AP, two at most) doubles it: 1 or 2 VP per marker controlled each Turning Point (4 max). Alarm after one Amplify or two Initiates.',
        ],
      },
    ],
  },
];
