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
        text: ['Each Turning Point the player with initiative rolls a D6: that activation (or the last) is attacked. D6: 3-5 D3+2 mortal wounds, 6 D6+2.'],
      },
      { key: 'jg-spiker', name: '3 · Spiker', text: ['After shooting, an operative gets a Spiker token; shots at it gain [MW1|rule-mwx] and remove the token.'] },
      { key: 'jg-traps', name: '4 · Hidden Traps', text: ['A [Move|action-move] and a [Dash|action-dash] in one activation: 1 mortal wound on a 3+.'] },
      {
        key: 'jg-creepers',
        name: '5 · Hanging Creepers',
        text: ['Ending an activation within {circle|2"} of an objective marker: on a 3+ its APL counts 1 less for it until its next activation.'],
      },
      { key: 'jg-ptera', name: '6 · Ptera-squirrel', text: ['Within {square|3"} of an objective marker: worsen BS and WS by 1 (not with [injured]).'] },
    ],
  },
  {
    id: 'spec-ops',
    title: 'Spec Ops Campaign',
    icon: 'medal',
    hint: 'What to do before, during and after a campaign match',
    kind: 'steps',
    intro: 'XP, Battle Honours and Battle Scars are on each operative card (Show Spec Ops in a roster\'s menu); the Casualty and Recovery tests are in After the Battle on the [Dashboard|page:dashboard].',
    items: [
      { key: 'so-before', name: 'Before a match', text: ['May remove an operative or strategic asset; buy pre-game requisitions; start a new Spec Op if needed.'] },
      {
        key: 'so-play',
        name: 'Play the match',
        text: [
          'Narrative sequence; play your Spec Op\'s next operation.',
          'LEADER: +2 CP. For every two Battle Honours (deployed operatives only) and strategic assets behind: +1 CP or +2 equipment points.',
          'Per battle: 1 XP for any enemies incapacitated, 1 XP for any mission actions (not Operate Hatch) or objective VP; 1 XP per Tac Op condition (to an operative that scored it).',
        ],
      },
      {
        key: 'so-update',
        name: 'Update dataslates',
        text: [
          'Casualty tests (Battle Scar on a fail); XP and Battle Honours (3 XP at most if incapacitated); Recovery tests; +1 Requisition point (5 at most); buy requisitions.',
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
    intro: 'Two teams of two with the Annual 2022 multiplayer rules.',
    items: [
      {
        key: 'ag-setup',
        name: 'Set-up',
        text: [
          'Mission: D3 on Annual 2022 Table 2. Each rolls a D6: the team with the higher total has initiative, each team\'s higher roller leads.',
          'Order: leaders first (initiative team first), then the others. Drop zones in that order: the 2nd not next to the 1st, the 3rd next to it.',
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
    intro: 'Optional, from the KT21 House Rules sheet.',
    items: [
      {
        key: 'hr-house-rules',
        name: 'If agreed',
        text: ['Six Tac Ops from all your archetypes plus faction ones.', 'Dataslates of up to 24 operatives.', 'No 2 VP for painting (18 VP at most).'],
      },
    ],
  },
];
