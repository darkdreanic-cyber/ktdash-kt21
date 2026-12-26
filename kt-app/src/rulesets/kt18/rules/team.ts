// Sources: Kill Team Core Manual (2018), Commanders and Elites with their errata, and the designers' commentary of August 2019.
import type { RuleSection } from '../../types.ts';

export const TEAM: RuleSection[] = [
  {
    id: 'choosing',
    title: 'Choosing a Kill Team',
    icon: 'users',
    hint: 'Command roster, Battle-forged limits, points and specialists',
    kind: 'defs',
    items: [
      {
        key: 'roster',
        name: 'Command roster',
        text: [
          'Matched play: up to **20 models** that share a Faction keyword, from which you pick each mission\'s kill team.',
          'No points limit and no Max; any number of [Leaders|leader] and of each specialist.',
        ],
      },
      {
        key: 'battle-forged',
        name: 'Battle-forged kill team',
        text: [
          '**3 to 20 models** that all share a [Faction keyword|page:factions].',
          'At most **100 points**, unless the mission says otherwise.',
          'Exactly one [Leader|leader], plus up to three other [specialists|team-specialists].',
          'No more of any model than the **Max** on its datasheet.',
          'Build and check yours under [Rosters|page:rosters].',
        ],
        extra: { addOn: 'elites', text: ['All Adeptus Custodes: 2 models are enough.'] },
      },
      {
        key: 'team-force',
        name: 'Points and Force',
        text: [
          'Weapons and wargear cost extra, even the standard ones (many cost 0).',
          'The total for the whole team is its **Force**.',
        ],
      },
      {
        key: 'team-specialists',
        name: 'Picking specialists',
        text: [
          'All of different [specialisms|specialists], from those on the datasheet.',
          'Chosen when the model joins the roster, and never changed.',
          'Matched play: level 1 only.',
        ],
      },
    ],
  },
  {
    id: 'tactics',
    title: 'Command Points & Tactics',
    icon: 'chess-knight',
    hint: 'Gaining and spending CP, limits, and the six Tactics everyone has',
    kind: 'actions',
    note: 'After a Decisive Tactic the model can\'t be picked again that phase. Several players use the same one: [roll off|roll-off], the winner goes first, the others right after.',
    items: [
      {
        key: 'cp',
        name: 'Command Points (CP)',
        text: [
          '[Battle-forged|battle-forged] teams gain **1** when each battle round starts, and one more from their [Leader|leader].',
          'First round: also 1 for each full 10 points of [Force|team-force] below the highest one.',
          'Unspent CP are kept.',
          'Open and narrative play: only if all agree to use them.',
        ],
      },
      {
        key: 'tactic-limits',
        name: 'Using Tactics',
        text: [
          'Each Tactic **once per phase**, unless it says otherwise. The start and end of a battle round are no phase: no limit there.',
          'You have the six here and those of the mission and [killzone|killzones].',
          '**Faction Tactics**: if all your models have that Faction keyword.',
          '**Specialist Tactics**: with such a [specialist|specialists] of that level or higher, neither [shaken] nor out of action.',
        ],
      },
      {
        key: 'tactic-decisive-move',
        name: 'Decisive Move',
        cost: '1 CP',
        text: ['Start of the Movement phase: one of your models moves before all others. It can also [Advance|move-advance], [Fall Back|move-fall-back] or [charge|move-charge].'],
      },
      {
        key: 'tactic-decisive-shot',
        name: 'Decisive Shot',
        cost: '2 CP',
        text: ['Start of the Shooting phase: one of your models that can shoot does so before all others.'],
      },
      {
        key: 'tactic-decisive-strike',
        name: 'Decisive Strike',
        cost: '2 CP',
        text: ['Start of the Fight phase: one of your models that can fight does so before all others, chargers included.'],
      },
      {
        key: 'tactic-reroll',
        name: 'Tactical Re-roll',
        cost: '1 CP',
        text: [
          '[Re-roll|re-rolls] one of your own rolls, with all its dice: Advance, charge, hit, wound, saving throw, Injury, Psychic test, Deny the Witch or Nerve test.',
          'No others, e.g. not Disgustingly Resilient.',
        ],
      },
      {
        key: 'tactic-insane-bravery',
        name: 'Insane Bravery',
        cost: '1 CP',
        text: ['Morale phase, before your first [Nerve test|nerve-test]: one of your models passes without rolling.'],
      },
      {
        key: 'tactic-gritted-teeth',
        name: 'Gritted Teeth',
        cost: '1 CP',
        text: ['When you pick a model to shoot or fight: its [flesh wounds|flesh-wound] don\'t lower its hit rolls this phase.'],
      },
    ],
  },
  {
    id: 'specialists',
    title: 'Specialists',
    icon: 'user-shield',
    hint: 'The ten specialisms with their level 1 abilities and Tactics',
    kind: 'table',
    intro: 'Ability and [Tactic|tactic-limits] (1 CP) at level 1; for higher levels see the Core Manual. Unless noted, use the Tactic as you pick the specialist to act.',
    items: [
      { key: 'leader', name: 'Leader', text: ['**Resourceful**: +1 [CP|cp] at the start of each battle round, while on the battlefield and not [shaken].', '**Lead by Example**: picked to fight, another of your models within 3" that can fight does so too, before the next player.'] },
      { key: 'spec-combat', name: 'Combat', text: ['**Expert Fighter**: +1 Attack.', '**Up and At \'Em!**: fights right after another of your models, if it hasn\'t fought yet.'] },
      { key: 'spec-comms', name: 'Comms', text: ['**Scanner**: once per Shooting phase, another of your models within 6" has +1 to hit when picked to shoot. Not while shaken.', '**Rousing Transmission**: before your [Nerve tests|nerve-test]: -1 on them for all your models, as if this one was within 2".'] },
      { key: 'spec-demolitions', name: 'Demolitions', text: ['**Breacher**: +1 to wound [obscured] targets.', '**Custom Ammo**: +1 to wound with its ranged weapons this phase.'] },
      { key: 'spec-heavy', name: 'Heavy', text: ['**Relentless**: no -1 to hit with Heavy weapons after moving, nor with Assault weapons after Advancing.', '**More Bullets**: +1 attack this phase with each ranged weapon that would make more than one.'] },
      { key: 'spec-medic', name: 'Medic', text: ['**Reassuring**: never counts as shaken when others take Nerve tests.', '**Stimm-shot**: start of the Movement phase, one of your models within 2": +1 on Advance and charge rolls and +1 Attack this round.'] },
      { key: 'spec-scout', name: 'Scout', text: ['**Swift**: re-roll its Advance rolls.', '**Quick March**: +2" Move this phase.'] },
      { key: 'spec-sniper', name: 'Sniper', text: ['**Marksman**: re-roll hit rolls of 1 when shooting.', '**Careful Aim**: +1 to hit when shooting this phase.'] },
      { key: 'spec-veteran', name: 'Veteran', text: ['**Grizzled**: ignores penalties to its Leadership and Nerve tests.', '**Adaptive Tactics**: once per battle, before the first Initiative phase: an extra normal move or Advance.'] },
      { key: 'spec-zealot', name: 'Zealot', text: ['**Frenzied**: +1 Attack and +1 Strength in a battle round in which it charged.', '**Killing Frenzy**: this Fight phase each hit roll of 6+ gives one more attack, same weapon and target. Those give no more.'] },
      {
        key: 'spec-levels',
        name: 'Levels 2 to 4',
        text: [
          'For [campaigns]. Each one adds 4 points to the model\'s cost.',
          'Level 2: one of two abilities. Level 3: one of the two that follow from it. Level 4: any other one.',
        ],
      },
    ],
  },
  {
    id: 'commanders',
    title: 'Commanders',
    icon: 'crown',
    hint: 'Including one, Traits, specialisms, Tactics, psychic powers and campaigns',
    kind: 'defs',
    folded: true,
    addOn: 'commanders',
    items: [
      {
        key: 'cmd-including',
        name: 'Including a Commander',
        text: [
          'A hero with more wounds, only for missions that allow one.',
          'Missions from Commanders mostly allow **200 points**.',
          'Its specialism takes none of the three [specialist|team-specialists] places, but no other model can have the same one.',
          'Level (1 to 4) and Traits are bought when you first include it and never change. Matched play: level 1.',
        ],
      },
      {
        key: 'cmd-traits',
        name: 'Commander Traits',
        text: ['Up to three different ones.'],
        grid: {
          head: ['Trait', 'Points', 'Effect'],
          rows: [
            ['Iron Will', '5', 'Always passes [Nerve tests|nerve-test]'],
            ['Stoic Hero', '10', 'No hit penalty for its flesh wounds'],
            ['Destined by Fate', '10', 'Ignores each mortal wound on a 6'],
            ['Tactical Planner', '15', 'D3 more CP in the first battle round'],
            ['Generalist', '15', 'Level 4 only: picks the level 1 ability of another specialism on its datasheet'],
            ['Master Specialist', '30', 'Level 4 only: picks two abilities, not one'],
          ],
        },
      },
      {
        key: 'cmd-specialisms',
        name: 'Specialisms',
        grid: {
          head: ['Specialism', 'Level 1 ability'],
          rows: [
            ['Ferocity', 'Can always fight with the chargers'],
            ['Fortitude', 'Ignores each lost wound on a 6. With a similar ability, use one and re-roll its 1s'],
            ['Leadership', 'While on the battlefield and not [shaken]: your models have -1 on Nerve tests'],
            ['Logistics', 'AP-1 has no effect on it'],
            ['Melee', '+1 Attack'],
            ['Psyker', '+1 on [Psychic tests|psychic-test]'],
            ['Shooting', 'Re-roll hit rolls of 1 when shooting'],
            ['Stealth', 'Counts as [Readied|move-ready] after staying still or a normal move of up to half its Move'],
            ['Strategist', '+1 CP per battle round, like a [Leader|leader]'],
            ['Strength', '+1 Strength'],
          ],
        },
      },
      {
        key: 'cmd-tactics',
        name: 'Commander Tactics',
        text: [
          'For an unshaken Commander on the battlefield; those with a datasheet\'s name only for that one.',
          '**Aura Tactics** on the datasheet give it an [aura] for the phase or battle round.',
        ],
        grid: {
          head: ['1 CP each', 'Effect'],
          rows: [
            ['Heroic Intervention', 'End of the Movement phase, enemy within 3": [pile in|pile-in]. Not after an Advance, Fall Back, Retreat or charge attempt'],
            ['Duel of Honour', 'Start of the Fight phase: only attacks enemy Commanders, re-rolling failed hits and wounds'],
            ['Look Out, Sir!', 'Failed [save|saving-throw]: on a 2+ another of your unshaken models within 2" takes the damage'],
          ],
        },
      },
      {
        key: 'cmd-psychic',
        name: 'Psychic powers',
        text: [
          'A COMMANDER PSYKER can swap [Psybolt|psybolt] and other powers it knows for these: choose, or roll for each (re-roll duplicates).',
          'They last until the next Psychic phase. 4 to 6 target a visible enemy within 12".',
        ],
        grid: {
          head: ['D6', 'Power', 'Warp', 'Effect'],
          rows: [
            ['1', 'Iron Arm', '7', 'Psyker: +2 Strength and Toughness'],
            ['2', 'Forewarning', '6', 'Psyker: 4+ invulnerable save'],
            ['3', 'Fire Shield', '6', 'A friendly model within 8" is [obscured]'],
            ['4', 'Psychic Shriek', '5', 'It takes a Nerve test at once'],
            ['5', 'Enfeeble', '7', '-1 on its close combat hit and wound rolls'],
            ['6', 'Misfortune', '7', 'AP against it is better by 1'],
          ],
        },
      },
      {
        key: 'cmd-campaign',
        name: 'Commanders in campaigns',
        text: [
          'At most one of each Commander model on the roster. No experience.',
          'Taking out an enemy one: +1 experience for the specialist or fire team. A specialist that a Commander took out also gets Hard Knocks on an 8.',
          'Yours goes out of action: -1 Morale ([resources]), and roll here instead of the Casualty roll.',
        ],
        grid: {
          head: ['D10', 'Next mission'],
          rows: [
            ['1', 'Flesh wound; -1 Move, Attacks, Leadership, Wounds and Strength'],
            ['2-3', 'Flesh wound; -1 Move, Attacks and Leadership'],
            ['4-5', 'Flesh wound'],
            ['6-10', 'Fully recovered'],
          ],
        },
      },
    ],
  },
  {
    id: 'elites',
    title: 'Elites',
    icon: 'medal',
    hint: 'Points limits, Reserves, Sub-factions and Legendary Hunters',
    kind: 'defs',
    folded: true,
    addOn: 'elites',
    items: [
      {
        key: 'elites-including',
        name: 'Using Elites',
        text: [
          'Its datasheets and Tactics work in any game, at the points printed with them.',
          'Its missions allow **125 points**, or **200** where each team can have a [Commander|commanders].',
          'A Tactic you own in two versions: pick one for the whole game.',
        ],
      },
      {
        key: 'elites-reserves',
        name: 'Reserves',
        text: [
          'At deployment, keep back up to half your models; Battle-forged: also at most half your [Force|team-force]. Not in ultra-close confines.',
          'At the end of any Movement phase, bring in as many as you like, players in initiative order, as [reinforcements].',
          'Within 1" of the battlefield edge, wholly in your zone (if any), more than 5" from enemies.',
          '**Outflank** (1 CP): one arriving model can ignore your zone.',
          'Still in Reserve after battle round 3: [out of action|out-of-action].',
        ],
      },
      {
        key: 'elites-subfactions',
        name: 'Sub-factions',
        text: [
          'A Chapter, craftworld, clan...: pick one per model as it joins the team or roster, as an extra keyword.',
          'Battle-forged and all from **one** Sub-faction: the models have its ability, and you its Tactics.',
          'Not in the book: use the one that suits yours best.',
          'Some models, e.g. Chaos Cultists or Kroot, belong to none. They get nothing, but don\'t spoil it for the rest.',
        ],
      },
      {
        key: 'elites-legendary-hunter',
        name: 'Legendary Hunters',
        text: ['A Commander specialism. The datasheet sets the level; they have every ability up to it, but no [Traits|cmd-traits].'],
        grid: {
          head: ['Level', 'Ability'],
          rows: [
            ['1', '**Hard Case**: no hit penalty for its flesh wounds'],
            ['2', '**Sudden Ambush**: arrives from Reserve anywhere more than 5" from enemies'],
            ['3', '**Stealthy Hunter**: shot at while [obscured], a further -1 to hit it and on its Injury rolls'],
            ['4', '**Like Fighting a Shadow**: once per battle, start of a Movement phase, goes into Reserve if it isn\'t shaken and no unshaken enemy is within 6"'],
          ],
        },
      },
    ],
  },
];
