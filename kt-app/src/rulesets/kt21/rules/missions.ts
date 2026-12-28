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
        text: [
          'ATTACKER resolves first. Fortify\'s barricade goes wholly within your territory, and can stand on a [Vantage Point|terrain-vantage]; Recon\'s [Dash|action-dash] can use [FLY|rule-fly].',
        ],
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
          'Each round has two parts, and the rounds go on until the alarm is raised.',
          '**Sentry phase:** for each sentry, the players roll off. On a tie it does a [Pass|action-pass]; otherwise the winner makes a [Normal Move|action-move] with it of up to D6 × {triangle|1"}.',
          '**Intruder phase:** the intruder stays on Conceal and can only [Dash|action-dash], [Move|action-move], [Pass|action-pass] or do mission actions (not Tac Op ones).',
        ],
      },
      {
        key: 'sen-alarm',
        name: 'Alarm',
        text: [
          'The alarm is raised when any of these happens: the intruder is in a sentry\'s line of sight; it is visible to a sentry and within {square|3"} of it; it is within {pentagon|6"} of the DEFENDER\'s drop zone; the ATTACKER chooses to raise it; the mission\'s own trigger happens.',
          'A sentry\'s line of sight is checked before and after each action, not during it. An intruder that is in line of sight only in the middle of an action doesn\'t raise the alarm that way.',
          'Then set up the rest (no set-up elsewhere), roll off for initiative; intruder and sentries may change order in Turning Point 1.',
        ],
      },
      {
        key: 'sen-missions',
        name: 'Missions',
        text: [
          'Every mission action: while controlling the objective marker.',
          '**1 Secure the Approach**',
          '**Actions:** Secure Approach (1AP) activates a marker.',
          '**Scoring:** 1 VP per active marker controlled each Turning Point (4 max).',
          '**Alarm:** at three active markers.',
          '**2 Advance Capture.** After drop zones, first the DEFENDER and then the ATTACKER picks an Alpha marker (not the same one) and moves it {circle|2"} towards their own edge.',
          '**Actions:** Secure Asset (1AP) moves a marker up to {circle|2"} towards your edge, each marker once per Intruder phase and once per Turning Point. Claim Asset (1AP, not in a patrol) claims a marker until the next Turning Point starts or the enemy claims it.',
          '**Scoring:** at the end of each Turning Point, and again at the end of the battle, you score 1 VP for each of these that is true: you have claimed at least one marker; you have claimed more markers than your opponent; you have claimed your opponent\'s Alpha marker.',
          '**Alarm:** after three Secure Assets.',
          '**3 Spike Data-Core**',
          '**Actions:** Access Terminal (1AP), once per marker per Turning Point. The ATTACKER\'s Breach Defence Layer (1AP) makes a marker the alpha terminal. Breach Defence Layer can\'t be done once there is an alpha terminal.',
          '**Scoring:** Access Terminal scores 1 VP, or 2 VP on the alpha terminal.',
          '**Alarm:** after Breach Defence Layer.',
          '**4 Designated Priorities.** At the end of the first Initiative phase the DEFENDER designates more markers until there are three, and the rest are removed.',
          '**Actions:** the intruder designates a marker (1AP).',
          '**Scoring:** 1 VP per marker controlled at the end of each Turning Point, and again at the end of the battle.',
          '**Alarm:** at three designated markers, or when the intruder is within 2{circle|2"} of the DEFENDER\'s drop zone (instead of {pentagon|6"}).',
          '**5 Secure Supplies**',
          '**Actions:** the ATTACKER\'s Sabotage Supplies (1AP) sabotages a marker for the battle. Secure Supplies (1AP, or 2AP if the marker is sabotaged), once per marker per Turning Point.',
          '**Scoring:** Secure Supplies scores 1 VP (4 max a Turning Point).',
          '**6 Initiate Transmission**',
          '**Actions:** Initiate Transmission (1AP) makes a marker transmit for you. Amplify (1AP, two markers at most) doubles what a marker scores.',
          '**Scoring:** 1 VP per marker you control that transmits for you, or 2 VP if it is amplified, each Turning Point (4 max).',
          '**Alarm:** after one Amplify or two Initiates.',
        ],
      },
    ],
  },
];
