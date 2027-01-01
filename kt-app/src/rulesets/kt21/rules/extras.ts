// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const EXTRAS: RuleSection[] = [
  {
    id: 'jungle',
    title: 'Jungle Warfare',
    icon: 'leaf',
    hint: 'Six jungle dangers to draw from before the game',
    kind: 'defs',
    draw: 'Jungle Card',
    intro: 'White Dwarf 495. Before the game the winner of a roll-off draws a card (or rolls a D6); it affects both sides all game. Variant: both players draw and both cards apply.',
    items: [
      {
        key: 'jg-brainleaf',
        name: '1 · Catachan Brainleaf',
        text: [
          'An operative that didn\'t [Move|action-move], [Charge|action-charge] or [Fall Back|action-fall-back] in its activation gets a token: next Turning Point it activates after all friendly operatives without one.',
        ],
      },
      {
        key: 'jg-devil',
        name: '2 · Catachan Devil',
        text: [
          'At the start of each Firefight phase, the player with the initiative rolls a D6. Count activations from the start of the phase, both players\' together: the operative activated at that number is attacked, or the last one if there are fewer. When it is activated, roll another D6: 1-2 nothing happens, 3-5 it suffers D3+2 mortal wounds, 6 it suffers D6+2.',
        ],
      },
      { key: 'jg-spiker', name: '3 · Spiker', text: ['After shooting, an operative gets a Spiker token; shots at it gain [MW1|rule-mwx] and remove the token.'] },
      { key: 'jg-traps', name: '4 · Hidden Traps', text: ['A [Move|action-move] and a [Dash|action-dash] in one activation: 1 mortal wound on a 3+.'] },
      {
        key: 'jg-creepers',
        name: '5 · Hanging Creepers',
        text: ['Ending an activation within {circle|2"} of an objective marker: on a 3+ its APL counts 1 less for it until its next activation.'],
      },
      {
        key: 'jg-ptera',
        name: '6 · Ptera-squirrel',
        text: ['Within {square|3"} of an objective marker: worsen BS and WS by 1. This is not added to the penalty for being [injured].'],
      },
    ],
  },
  {
    id: 'spec-ops',
    title: 'Spec Ops Campaign',
    icon: 'medal',
    hint: 'What to do before, during and after a campaign match',
    kind: 'steps',
    intro: 'A checklist for players who have these rules. XP, Battle Honours and Battle Scars are on each operative card (Show Spec Ops in a roster\'s menu); the Casualty and Recovery tests are in After the Battle on the [Play|page:dashboard] page.',
    items: [
      { key: 'so-before', name: 'Before a match', text: ['May remove an operative or strategic asset; buy pre-game requisitions; start a new Spec Op if needed.'] },
      {
        key: 'so-play',
        name: 'Play the match',
        text: [
          'As matched play, but: equipment only from your stash, Tac Ops from any one archetype (up to three faction ones), and your team can be smaller than its list says. Play your Spec Op\'s next operation.',
          'Each player adds up the Battle Honours of the operatives they are using and their strategic assets. For every 2 your total is lower than your opponent\'s, choose one: 1 more CP, or 2 more equipment points for this battle.',
          'After the battle, each operative gains 1 XP if it incapacitated any enemies (1 in all, not 1 for each), and 1 XP if it performed any mission action other than Operate Hatch or scored VP by controlling an objective marker (1 in all). Each time you met a Tac Op condition, one operative that scored it gains 1 XP.',
        ],
      },
      {
        key: 'so-update',
        name: 'Update dataslates',
        text: [
          'In order: a Casualty test for each incapacitated operative (on a 1, a Battle Scar; on a 2+, it gains 3 XP at most); XP and Battle Honours; a Recovery test for each operative with an older Battle Scar (roll a D6 and add 1 for each battle in a row it has rested, that is, was not picked: on a 5+, remove one older scar); complete your operation. Then +1 Requisition point (5 at most) and buy requisitions.',
          'For each MEDIC operative that you picked for the battle and that wasn\'t incapacitated in it, you can re-roll one Casualty test.',
        ],
      },
      { key: 'so-after', name: 'After a match', text: ['Buy post-game requisitions; may abandon a Spec Op.'] },
    ],
  },
  {
    id: 'allied-games',
    title: 'Allied Games (4 players)',
    icon: 'users',
    hint: 'Set-up and play for two teams of two',
    kind: 'defs',
    intro: 'A checklist for players who have these rules. Two teams of two with the Annual 2022 multiplayer rules.',
    items: [
      {
        key: 'ag-setup',
        name: 'Set-up',
        text: [
          'Mission: D3 on Annual 2022 Table 2. Each rolls a D6: the team with the higher total has initiative, each team\'s higher roller leads.',
          'Order: leaders first (initiative team first), then the others. In that order, each player picks a drop zone and sets up. The second player\'s can\'t be next to the first player\'s. The third player\'s must be next to the first player\'s (they are allies). The fourth player has the one that is left.',
        ],
      },
      {
        key: 'ag-play',
        name: 'Play',
        text: [
          'No Scouting and no Tac Ops; the team shares its VP, up to 18 per player from the mission.',
          'Activate in player order; each later Turning Point, roll again for initiative and swap leaders. Own CP each; ploys never target allies.',
        ],
      },
    ],
  },
  {
    id: 'house-rules',
    title: 'House Rules',
    icon: 'home',
    hint: 'Optional changes to agree on before the game',
    kind: 'defs',
    intro: 'A checklist for players who have these rules. Optional, from the KT21 House Rules sheet.',
    items: [
      {
        key: 'hr-house-rules',
        name: 'If agreed',
        text: ['Six Tac Ops from all your archetypes plus faction ones.', 'Dataslates of up to 24 operatives.', 'No 2 VP for painting (18 VP at most).'],
      },
    ],
  },
];
