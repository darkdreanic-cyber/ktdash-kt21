// Sources: Kill Team Core Manual (2018) with its errata and designers' commentary of August 2019, Elites, Commanders, Arena, Rogue Trader, Annual 2019, Pariah Nexus, White Dwarf (Into the Fortress, Dreaded Ambull, Dispositions).
import type { RuleSection } from '../../types.ts';

export const MISSIONS: RuleSection[] = [
  {
    id: 'scouting',
    title: 'Scouting Phase',
    icon: 'binoculars',
    hint: 'The six scouting strategies and what they do to each other',
    kind: 'table',
    intro: 'With terrain in place but no models yet, everyone hides a D6 showing the number of a strategy, then all reveal.',
    note: '20% is rounded up: 1 model of 5, 2 of 6. Terrain pieces for 2 and 4: at most 8" high, long and wide.',
    items: [
      {
        key: 'scout-enemy',
        name: '1. Scout Out Enemy Forces',
        text: [
          'Keep back up to 20% of your models and place them after everyone else, still by the mission\'s set-up rules.',
          'Several players with a 1: [roll off|roll-off], only the winner gets it.',
        ],
      },
      {
        key: 'scout-traps',
        name: '2. Plant Traps',
        text: [
          'Before set-up, secretly note up to D3 terrain pieces, not impassable.',
          'An enemy that moves within 1" of one, or starts a move there, springs it: roll as for [dangerous terrain|terrain-dangerous]. With [FLY|move-fly], only if it starts or ends its move there.',
          'After that move the trap is spent, but for enemies the piece and open ground within 1" are now dangerous terrain.',
        ],
      },
      {
        key: 'scout-disarm',
        name: '3. Disarm Traps',
        text: ['One enemy\'s Plant Traps has no effect.'],
      },
      {
        key: 'scout-terrain',
        name: '4. Scout Out Terrain',
        text: ['Your models cross up to D3 pieces of [difficult|terrain-difficult] or dangerous terrain without penalty. A mortal wound from them is ignored on a 5+.'],
      },
      {
        key: 'scout-forward',
        name: '5. Take Forward Positions',
        text: ['After set-up, up to 20% of your models make a [normal move|move-normal]. Several with a 5: only the winner of a roll-off.'],
      },
      {
        key: 'scout-sentries',
        name: '6. Eliminate Sentries',
        text: ['Then up to 20% of your models can [shoot|shooting], only at models that just moved with a 5. Several with a 6: roll 2D6 each for the order, then alternate.'],
      },
    ],
  },
  {
    id: 'missions',
    title: 'Missions',
    icon: 'map-marked-alt',
    hint: 'Objective markers, types of play and how each mission is won',
    kind: 'defs',
    intro: 'The core missions and how to win them. VP are victory points. "Taken out" means by your models\' attacks or psychic powers. Where models can leave over an edge, the move must take them wholly over it; they take no further part, but are not out of action.',
    note: 'Maps, mission Tactics and campaign losses: see the mission in its book.',
    items: [
      {
        key: 'objectives',
        name: 'Objective markers',
        text: [
          'You **control** one with more models within 2" of it than there are enemies. [Shaken|shaken] models don\'t count.',
          'Measure to its centre. To other markers or the battlefield edge only the horizontal distance counts.',
          'If it can\'t go in its place, put it as near as possible.',
        ],
      },
      {
        key: 'mission-choice',
        name: 'Choosing a mission',
        text: [
          'Agree, or [roll off|roll-off] and the winner picks; the same for who attacks and who defends.',
          'Campaigns have a [mission table|campaign-mission].',
        ],
      },
      {
        key: 'mission-play',
        name: 'Types of play',
        text: [
          '**Open**: any models, with one of them as [Leader|leader]. 5 rounds, but [variable length|step-end] in Lines of Battle. Scouting phase only in Search and Rescue and Lines of Battle, or in Covert War if all agree.',
          '**Narrative**: 2 players in different roles, [Battle-forged|battle-forged] kill teams. Scouting phase, variable length. If VP are tied, the defender wins.',
          '**Matched**: 2-4 players, each with a [command roster|roster]. Scouting phase, variable length.',
        ],
      },
      {
        key: 'mission-covert-war',
        name: 'Open: Covert War',
        text: [
          'Scored at the end, by a D3 rolled before the battle. **1**: 2 VP per marker you control. **2**: as round 1 starts, keep one marker at random and remove the others; it is worth 6 VP to whoever controls it. **3**: 2 VP per marker you control in an enemy zone.',
          'Tie: least strategic advantage.',
        ],
      },
      {
        key: 'mission-aerial-strike',
        name: 'Open: Aerial Strike',
        text: [
          'Attacker: 2 VP per marker destroyed (as a round ends, D6 for each of its models within 1": a 5+ destroys it).',
          'Defender: 2 VP per marker left. Tie: defender.',
          'Both: 1 VP for each enemy specialist [out of action|out-of-action] at the end.',
        ],
      },
      {
        key: 'mission-rescue',
        name: 'Open: Search and Rescue',
        text: [
          'The player with more models within 2" of the target at the end wins. If it is a tie, or the target was not found, the rescuer wins.',
          'To find it, roll a D6 as each Movement phase ends for each marker with one of your models, but no enemy, within 1". If both players can roll, they take turns in initiative order. The first 6 finds the target: remove the other markers and roll no more.',
        ],
      },
      {
        key: 'mission-lines',
        name: 'Open: Lines of Battle',
        text: ['Attacker: 1 VP per model moved off the defender\'s edge. Defender: 1 VP for each other attacker. Tie: defender.'],
      },
      {
        key: 'mission-supply-lines',
        name: 'Narrative: Disrupt Supply Lines',
        text: [
          'Both: 3 VP per marker you control at the end, 1 VP if the enemy is [broken].',
          'Attacker: 1 VP per marker destroyed. As a battle round ends, they can pay 1 CP to destroy one they control, once per round.',
        ],
      },
      {
        key: 'mission-ambush',
        name: 'Narrative: Ambush',
        text: ['The defender may spend 20 more points, and wins if more of their models have escaped off the marked edge, in the Movement phase, than have not. Otherwise the attacker wins.', 'The battle also ends after a round in which every defending model is [shaken], [out of action|out-of-action] or escaped.'],
      },
      {
        key: 'mission-feint',
        name: 'Narrative: Feint',
        text: [
          'Defender: 2 VP per marker left.',
          'Attacker: 1 VP per marker destroyed, 1 VP for each enemy specialist [out of action|out-of-action] at the end, and 1 VP if the enemy is [broken].',
          'As a battle round ends, the attacker can pay 1 CP to destroy a marker they control. Here they can do it more than once per round.',
        ],
      },
      {
        key: 'mission-assassinate',
        name: 'Narrative: Assassinate',
        text: ['The battle ends at once if the defender\'s [Leader|leader] goes out of action. The attacker wins if they took the Leader out; otherwise the defender wins.'],
      },
      {
        key: 'mission-sweep',
        name: 'Matched: Sweep and Clear',
        text: ['You win at once if yours is the only unbroken kill team when a battle round ends. Otherwise, when the battle ends: 3 VP for each marker you control, 1 VP for each enemy taken out. Most VP wins.'],
      },
      {
        key: 'mission-prisoners',
        name: 'Matched: Take Prisoners',
        text: ['3 VP per captured Leader, 1 VP per other captured enemy: one that goes out of action during the battle, whatever the cause, within 1" of your unshaken model that has no other unshaken enemy within 2".'],
      },
      {
        key: 'mission-intelligence',
        name: 'Matched: Recover Intelligence',
        text: ['After **every** round, per marker you control: 3 VP in the centre, 1 VP closest to your zone, 2 VP elsewhere.'],
      },
      {
        key: 'mission-terror',
        name: 'Matched: Terror Tactics',
        text: ['2 VP per model moved off the edge opposite your zone in the Movement phase, 1 VP per enemy taken out.', 'A model that has left is still part of your kill team when you check if it is [broken], but not as a model with a flesh wound or out of action.'],
      },
    ],
  },
  {
    id: 'arena',
    title: 'Arena & Competitive Play',
    icon: 'dungeon',
    hint: 'Walls and doors, competitive missions, Arena Objectives',
    kind: 'defs',
    folded: true,
    addOn: 'arena',
    intro: '**Ultra-close confines** (indoors): the normal rules plus walls and doors.',
    items: [
      {
        key: 'arena-walls',
        name: 'Walls',
        text: [
          'Red lines stop all movement, sight and attacks, FLY too. Measure around them.',
          '**Visible**: only if a 1mm line between the two bases crosses no wall.',
          '**Obscured**: also if no point of the attacker\'s base has clear lines to all of the target\'s base.',
        ],
      },
      {
        key: 'arena-doors',
        name: 'Doors',
        text: [
          'Start shut; shut ones are walls.',
          'Infantry and Battlesuits within 1" open or shut one in the Movement phase: by staying put, or after a normal move if no enemy is within 1" of it. Not when Readied or within 1" of an enemy.',
          '**Held**: an unshaken enemy within 1" of it can stop this on a 5+.',
          'Stays open with models in the doorway: D6 for each, 1 is a mortal wound.',
        ],
      },
      {
        key: 'arena-overwatch',
        name: 'Point-blank Overwatch',
        cost: '1 CP',
        text: [
          'Your model waits with its [Overwatch|react-overwatch] for the charge roll. Too low: no shot.',
          'Otherwise halt the charger once, anywhere on its path, and shoot there before it goes on.',
        ],
      },
      {
        key: 'arena-muster',
        name: 'Competitive play',
        text: [
          'Mission known: 5 minutes to stack a [Battle-forged|battle-forged] kill team face down and pick [Arena Objectives|arena-objectives]. Not Battle-forged: your opponent takes cards out until it is.',
          '4 rounds, no Scouting phase or environment table. The loser of a roll-off picks a zone and places the first model.',
          'Tie: the mission\'s tie-break, then a draw.',
        ],
      },
      {
        key: 'arena-missions',
        name: 'Take and Hold',
        text: [
          'The usual main objective. After each round, 1 VP for each that is true: you control a marker; two or more; more than your opponent. 9 VP at most.',
          '**Ultima missions**: muster before you roll for killzone and map; both pick from the same six random objectives.',
        ],
      },
      {
        key: 'arena-objectives',
        name: 'Arena Objectives',
        text: [
          'Pick three of the mission\'s five; its own one can replace any. Secret until scored.',
          '1 VP each time, 3 at most each, at the **end of a round** unless noted.',
        ],
        grid: {
          head: ['Objective', 'Scored if'],
          rows: [
            ['Attrition', 'More enemies than friends went out of action this round'],
            ['Bounty Hunters', 'You end a move touching the token of an enemy that went out of action; remove it'],
            ['Cut Apart', 'End of a Fight phase in which you took out an enemy'],
            ['Cut Off the Head', 'Enemy Leader out of action: 5 VP minus the round'],
            ['Death From Afar', 'Enemy taken out by shooting at [long range|long-range]'],
            ['Domination', 'More unshaken models than the enemy within 3" of the centre'],
            ['Engage On All Fronts', 'Unshaken model wholly within each board quarter'],
            ['High-Profile Targets', 'Enemy specialist out of action, other than the Leader'],
            ['Proximity Alert', 'Enemy within 2" of two or more of your unshaken models'],
            ['Recon Sweep', 'Unshaken model wholly within the enemy zone'],
            ['Scout the Field', 'Unshaken models within 1" of three edges; in your own zone only an edge entirely in it counts'],
            ['Thin Their Ranks', 'Two or more enemies went out of action this round'],
          ],
        },
      },
    ],
  },
  {
    id: 'campaigns',
    title: 'Campaigns & Experience',
    icon: 'flag',
    hint: 'Resources, choosing missions, casualties, experience, fire teams and recruits',
    kind: 'defs',
    folded: true,
    intro: 'Linked [missions]. After each one settle resources, then casualties, then experience.',
    items: [
      {
        key: 'exp-roster',
        name: 'Campaign roster',
        text: [
          'A [command roster|roster] that starts with up to 12 models. New ones join by going along in a kill team, without limit.',
          'Kill teams are picked in secret, and can later grow to 150 points if all agree. Wargear never changes.',
        ],
      },
      {
        key: 'resources',
        name: 'Resources',
        text: [
          '**Intelligence**, **Materiel**, **Morale** and **Territory**, 8 of each to start with, or as agreed. The mission says what the loser loses.',
          'Any at 0 or less makes you a **guerrilla faction** for good: no resources, no recruits for fire teams. You play on, but can only win by [sudden death|campaign-end].',
        ],
      },
      {
        key: 'campaign-mission',
        name: 'Choosing the mission',
        text: ['No agreement: the winner of a [roll-off] rolls here. More Territory defends; tied, the winner of a roll-off attacks.'],
        grid: {
          head: ['2D6', '2 players', '3+ players'],
          rows: [
            ['2', 'Most total resources chooses (if tied, those players roll off)', 'Same'],
            ['3-4', 'Disrupt Supply Lines', 'Take Prisoners'],
            ['5', 'Ambush', 'Recover Intelligence'],
            ['6', 'Feint', 'Terror Tactics'],
            ['7', 'Assassinate or Sweep and Clear', 'Sweep and Clear'],
            ['8', 'Take Prisoners', 'Same'],
            ['9', 'Recover Intelligence', 'Same'],
            ['10-11', 'Terror Tactics', 'Same'],
            ['12', 'Fewest total resources chooses (if tied, those players roll off)', 'Same'],
          ],
        },
      },
      {
        key: 'campaign-withdrawal',
        name: 'Strategic withdrawal',
        text: ['After round 3 or later, before the roll for battle length, you can take your models off and lose the mission. Players decide in initiative order; if only one other player is left, that player wins. Roll for [flesh wounds|exp-casualties] at once.'],
      },
      {
        key: 'exp-casualties',
        name: 'Casualties',
        text: ['D6 for each model left with [flesh wounds|flesh-wound]: on a 4+ it goes out of action. Then a D10 for each of yours that is out of action, on the table below.', 'After these rolls, remove all flesh wounds.'],
        grid: {
          head: ['D10', 'Casualty roll'],
          rows: [
            ['1', '**Dead**: off the roster'],
            ['2', '**Convalescence**: misses your next mission'],
            ['3-8', '**Full Recovery**'],
            ['9-10', '**Hard Knocks**: recovers, and a specialist gains 1 experience'],
          ],
        },
      },
      {
        key: 'exp-specialists',
        name: 'Experience: specialists',
        text: [
          '**+1** for being in the kill team, **+1** if you used a Tactic of its specialism.',
          '[Level|spec-levels] 2 at 3 experience, level 3 at 7, level 4 at 12.',
        ],
      },
      {
        key: 'fire-teams',
        name: 'Experience: fire teams',
        text: [
          'All non-specialists from one datasheet share their experience, even those left at home. Not Drones and DS8 turrets.',
          '**+1** if two or more were in the kill team and are not Dead after the [Casualty rolls|exp-casualties], **+1** if one of them took an enemy out.',
        ],
      },
      {
        key: 'fire-advances',
        name: 'Fire team levels',
        text: ['As for specialists. Each new level: an advance for all its models (re-roll an advance the fire team already has), and +1 point each.'],
        grid: {
          head: ['D6', 'Advance'],
          rows: [
            ['1', '**Fleet**: +1" Move'],
            ['2', '**Lucky**: re-roll saves of 1'],
            ['3', '**Courageous**: re-roll failed [Nerve tests|nerve-test]'],
            ['4', '**Skilled**: re-roll hit rolls of 1, for shooting or for the Fight phase'],
            ['5', '**Lethal**: the same for wound rolls'],
            ['6', '**Die-hard**: -1 on [Injury rolls|injury-roll] for them'],
          ],
        },
      },
      {
        key: 'fire-recruits',
        name: 'New recruits',
        text: ['One for each experienced member of the fire team in the same kill team. No advances in the first mission, though it already costs the extra points; then a full member. If all members die, the experience is lost.', 'After a mission you can disband a fire team: take all its models off the roster. You can then start a new one from the same datasheet.'],
      },
      {
        key: 'campaign-end',
        name: 'Winning the campaign',
        text: [
          'The last player who isn\'t a guerrilla faction wins, unless you agreed on another goal.',
          '**Sudden death**: the last ones turn guerrilla after the same mission. All play one mission together; its winner wins the campaign. If nobody wins it, play another.',
        ],
      },
      {
        key: 'campaign-arena',
        name: 'Competitive missions',
        addOn: 'arena',
        text: ['Before choosing kill teams, roll on the table in Arena for what losers will lose. A draw costs nothing.'],
      },
    ],
  },
  {
    id: 'expansions',
    title: 'Other Expansions',
    icon: 'book-open',
    hint: 'Rogue Trader, Pariah Nexus, Annual 2019, Dispositions, Ambull and more',
    kind: 'defs',
    folded: true,
    items: [
      {
        key: 'exp-rogue-trader',
        name: 'Rogue Trader',
        text: [
          'Elucidian Starstriders and Gellerpox Infected, with Commanders, in two indoor [killzones|kz-rogue-trader]: the Truehawk and the Ministorum Shrine.',
          '[Walls|arena-walls] and [doors|arena-doors] as in the Arena, but only Infantry use doors, and a held one goes to the winner of a roll-off.',
          'For [visible] and [obscured], look only from the closest part of the attacker\'s base.',
          'Eleven missions for 2 players, no Scouting phase; narrative ones at 150 points with one Commander each.',
        ],
      },
      {
        key: 'exp-fortress',
        name: 'Into the Fortress',
        text: [
          'Battles on Blackstone Fortress tiles. Purple lines are [walls|arena-walls], and so are the edges of a chamber, except where it touches another chamber. A thick white line between two models makes the target obscured.',
          'Set up within 3" of your portal. Whoever doesn\'t fit comes out later, or is out of action when round 3 starts.',
          'Two missions, no Scouting phase.',
        ],
      },
      {
        key: 'exp-ambull',
        name: 'The Dreaded Ambull',
        text: [
          'A monster hostile to everyone, with a counter that starts in the centre.',
          'Start of each Movement phase: on a 6+ (D6 plus the round number) it surfaces 2D6" from there in a random direction, on a D3 roll of 2 or 3 with one or two Borewyrm Infestations.',
          'They move first, towards the closest model, and charge it within 12". They ignore morale.',
        ],
      },
      {
        key: 'exp-annual',
        name: 'Kill Team Annual 2019',
        text: [
          'Points values, Tactics, datasheets and 32 missions, each with a faction that has to take part.',
          '**Custom specialisms** for open play: one ability and one Tactic from each of the level 1, 2 and 3 lists, at level 4 one more ability.',
        ],
      },
      {
        key: 'exp-pariah',
        name: 'Pariah Nexus',
        text: [
          'Two Necron tomb [boards|kz-pariah]. No Scouting phase, at most 14 models.',
          'Markers go to the higher total of Wounds characteristics within 2", without shaken models.',
          'No penalty for [long range|long-range]. Random numbers of attacks: roll one more dice and drop one.',
          '**Command Node**: a marker worth 1 CP a round from round 2 on. It lets you open one door as the Movement phase ends (1 CP).',
        ],
      },
      {
        key: 'exp-pariah-missions',
        name: 'Pariah Nexus: matched play',
        text: [
          '2 players, 4 rounds. After each, 1 VP for controlling a marker, 1 VP for controlling more than your opponent, 1 VP if an enemy went out of action or all enemies are out of action. 9 VP at most.',
          'Plus three secret objectives from the book\'s own list, 3 VP at most each; the mission\'s own one can replace one of them. In the Crypt of Cynosure missions you can\'t choose Domination, in the Translocum Chamber missions not Recon Sweep. Nine have the names of [Arena Objectives|arena-objectives], but Death From Afar counts shooting at any distance, once at the end of the Shooting phase, and for Engage On All Fronts the models can\'t be within 3" of the centre.',
          'Two are new. **Area Secured**: at the end of the battle, 1 VP for each marker you control. **Break Them**: 3 VP if the enemy is [broken] by the end of round 3, or 2 VP by the end of round 4. Proximity Alert, Scout the Field and Thin Their Ranks are not in the list.',
          'Tie: more markers, then a draw.',
        ],
      },
      {
        key: 'exp-dispositions',
        name: 'Dispositions',
        text: [
          'Narrative play: your kill team is Ferocious, Guerrilla, Headhunter, Dread or Covert, which brings three Tactics (1 CP each, not for shaken models).',
          'Six missions for 2 players. If only one team has the Disposition named, it attacks.',
        ],
      },
      {
        key: 'exp-battle-brothers',
        name: 'Battle Brothers',
        addOn: 'arena',
        text: [
          'Two teams of two in [competitive play|arena-muster], Take and Hold with five markers. Partners share a keyword: Imperium, Chaos, Aeldari, Necrons, Ork, T\'au Empire or Tyranids.',
          'Your partner\'s models are neither friends nor enemies. Initiative, CP and [broken] are per kill team; markers and Arena Objectives per side.',
        ],
      },
    ],
  },
];
