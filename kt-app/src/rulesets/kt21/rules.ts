import type { RuleSection } from '../types.ts';

// Short summaries written for this app. Check your own Core Book and balance dataslates for exact wording.
export const KT21_RULES: RuleSection[] = [
  {
    id: 'roster',
    title: 'Kill team selection',
    items: [
      { term: 'Bespoke and compendium teams', text: 'Bespoke teams list their operatives directly. Compendium teams are built from one or more fire teams; the kill team\'s composition text says how many.' },
      { term: 'Leader', text: 'Matched play teams normally include one LEADER operative; doing so adds 2 CP to the starting pool.' },
      { term: 'Equipment', text: 'Up to 10 equipment points (EP) per battle. An operative can\'t take the same item twice. Rare equipment is limited further in Spec Ops.' },
    ],
  },
  {
    id: 'sequence',
    title: 'Turning point',
    items: [
      { term: 'Initiative phase', text: 'Ready every operative, then roll off. On a tie, the player who didn\'t have initiative last turning point takes it.' },
      { term: 'Strategy phase', text: 'Each player gains 1 CP. Starting with the player with initiative, alternate using strategic ploys until both pass.' },
      { term: 'Firefight phase', text: 'Alternate activating ready operatives (group activation lets some teams activate several at once). Each activation spends APL on actions.' },
      { term: 'Battle length', text: 'Four turning points.' },
    ],
  },
  {
    id: 'orders',
    title: 'Orders and actions',
    items: [
      { term: 'Engage', text: 'The operative can act freely and is a valid target when visible.' },
      { term: 'Conceal', text: 'The operative can\'t Shoot or Charge (unless a rule says otherwise) and isn\'t a valid target while in cover.' },
      { term: 'Movement', text: 'Normal Move up to M; Dash moves ■ (3"); Charge moves M plus ● and must end within engagement range ▲ of an enemy; Fall Back costs 2 AP.' },
      { term: 'Shapes', text: '▲ 1", ● 2", ■ 3", ⬟ 6".' },
    ],
  },
  {
    id: 'shooting',
    title: 'Shooting and fighting',
    items: [
      { term: 'Attack dice', text: 'Roll A dice; each result at or above BS is a normal hit, a 6 is a critical hit, a 1 always fails.' },
      { term: 'Defence dice', text: 'The target rolls DF dice; at or above SV is a normal save, a 6 is a critical save. In cover, one die is retained as a normal save without rolling.' },
      { term: 'Saves vs hits', text: 'A normal save cancels a normal hit; a critical save cancels any hit; two normal saves cancel a critical hit. Remaining hits deal normal/critical damage.' },
      { term: 'Obscured', text: 'Heavy terrain that a cover line crosses, more than ● from the target and with the shooter not within ▲ of it. An obscured operative can\'t be selected as a target.' },
      { term: 'Fight', text: 'Both roll attack dice. Starting with the attacker, alternate resolving one success: strike to deal damage or parry to cancel an enemy success (critical parries can cancel anything).' },
      { term: 'Injured', text: 'Below half starting wounds, an operative moves ● (2") less and its BS/WS worsen by 1.' },
    ],
  },
  {
    id: 'weapon-rules',
    title: 'Weapon special rules',
    items: [
      { term: 'APx', text: 'The target rolls x fewer defence dice.' },
      { term: 'Px', text: 'If any critical hit is retained, the weapon gains APx.' },
      { term: 'Lethal x+', text: 'Critical hits on x or better.' },
      { term: 'Rending', text: 'If any critical hit is retained, one normal hit becomes critical.' },
      { term: 'MWx', text: 'Each retained critical hit also inflicts x mortal wounds.' },
      { term: 'Balanced / Ceaseless / Relentless', text: 'Re-roll one attack die / re-roll attack dice showing 1 / re-roll any attack dice.' },
      { term: 'Brutal', text: 'The opponent can only parry with critical successes.' },
      { term: 'Stun', text: 'Critical hits reduce the target\'s APL (shooting and fighting work differently).' },
      { term: 'Heavy', text: 'Can\'t be used in an activation in which the operative moved (other than limited exceptions).' },
      { term: 'Hot', text: 'Attack dice results of 1 hurt the shooter.' },
      { term: 'Indirect / No Cover', text: 'Targets are not treated as in cover / can\'t retain cover saves.' },
      { term: 'Limited', text: 'Usable once per battle.' },
      { term: 'Silent', text: 'Can shoot while on a Conceal order.' },
      { term: 'Blast x / Torrent x', text: 'Also attack other operatives within x of the target (Torrent chains from each target).' },
      { term: 'Splash x / Reap x', text: 'Critical hits/strikes inflict x mortal wounds on other operatives nearby.' },
      { term: 'Fusillade', text: 'Split the attack dice between targets close together.' },
      { term: 'Unwieldy', text: 'Costs an extra AP to shoot.' },
    ],
  },
  {
    id: 'scoring',
    title: 'Matched play scoring',
    items: [
      { term: 'Primary', text: 'Mission objectives, up to 12 VP.' },
      { term: 'Tac Ops', text: 'Three Tac Ops chosen from your archetype (one may be a faction Tac Op), up to 2 VP each.' },
      { term: 'Painted', text: '2 VP if every operative on the roster is painted to a battle-ready standard. 20 VP maximum.' },
      { term: 'Ploys', text: 'Each ploy can be used once per turning point, except Command Re-roll.' },
    ],
  },
];
