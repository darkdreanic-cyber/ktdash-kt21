import type { RuleSection } from '../types.ts';

// Short summaries written for this app. Check the current Core Rules, Approved Ops and balance dataslate for exact wording.
export const KT24_RULES: RuleSection[] = [
  {
    id: 'roster',
    title: 'Kill team selection',
    items: [
      { term: 'Operatives', text: 'Each kill team\'s first card lists what you can take: usually one leader plus a set number of operatives, often with "each only once" limits.' },
      { term: 'Equipment', text: 'Select up to four equipment options per battle from your faction equipment and the universal equipment, each option once.' },
    ],
  },
  {
    id: 'sequence',
    title: 'Turning point',
    items: [
      { term: 'Battle length', text: 'Four turning points, each with a Strategy phase and a Firefight phase.' },
      { term: 'Initiative', text: 'Turning point 1 follows the mission sequence; afterwards players roll off and the winner decides who has initiative.' },
      { term: 'Command points', text: 'Players start with 2 CP. In turning point 1 each gains 1 CP; later, the player with initiative gains 1 CP and the other gains 2.' },
      { term: 'Strategic gambits', text: 'Starting with initiative, players alternate using one strategic gambit (strategy ploys count) or passing until both pass in succession. Each gambit once per turning point.' },
      { term: 'Firefight phase', text: 'Players alternate activating a ready operative, starting with initiative. An activation spends APL on actions; then the operative is expended.' },
      { term: 'Counteract', text: 'When all your operatives are expended but your opponent still has ready ones, you may have one expended Engage-order operative perform a free 1AP action (not Guard), moving no more than 2". Once per operative per turning point.' },
      { term: 'Ploys', text: 'Firefight ploys cost 1 CP. Each ploy once per turning point, except Command Re-roll.' },
    ],
  },
  {
    id: 'orders',
    title: 'Orders and control',
    items: [
      { term: 'Engage', text: 'The operative can perform any action and is a valid target when visible.' },
      { term: 'Conceal', text: 'The operative isn\'t a valid target while in cover, but can\'t Charge or Shoot (other than with Silent weapons) unless a rule allows it.' },
      { term: 'Control range', text: 'Within 1" of an operative and visible to it.' },
    ],
  },
  {
    id: 'shooting',
    title: 'Shooting and fighting',
    items: [
      { term: 'Attack dice', text: 'Roll ATK dice; each result at or above HIT is a normal success, a 6 is a critical success, a 1 always fails.' },
      { term: 'Defence dice', text: 'Always three. Results at or above SAVE are normal successes, 6s critical. In cover, one is retained as a normal success without rolling.' },
      { term: 'Blocking', text: 'A normal save blocks a normal success; a critical save blocks either; two normal saves block a critical success.' },
      { term: 'Obscured', text: 'The attacker discards one success, and critical successes count as normal successes.' },
      { term: 'Fight', text: 'Both roll. Starting with the attacker, alternate resolving one die: strike to deal damage or block an enemy success (critical blocks anything, normal blocks normal).' },
      { term: 'Injured', text: 'Below half starting wounds: Move -2" and weapons\' HIT worsens by 1.' },
    ],
  },
  {
    id: 'weapon-rules',
    title: 'Weapon rules',
    items: [
      { term: 'Accurate x', text: 'Retain up to x attack dice as normal successes without rolling them.' },
      { term: 'Balanced / Ceaseless / Relentless', text: 'Re-roll one attack die / re-roll all dice showing one chosen result / re-roll any attack dice.' },
      { term: 'Lethal x+', text: 'Critical successes on x or better.' },
      { term: 'Piercing x / Piercing Crits x', text: 'The defender collects x fewer defence dice (Crits: only if you retain a critical success).' },
      { term: 'Devastating x', text: 'Each retained critical success immediately inflicts x damage (some versions also hit operatives within a distance).' },
      { term: 'Rending / Severe / Punishing', text: 'With a crit, upgrade one normal to critical / without a crit, upgrade one normal to critical / with a crit, keep one fail as a normal success.' },
      { term: 'Brutal / Shock', text: 'Melee: the opponent can only block with crits / your first critical strike also discards an enemy normal success.' },
      { term: 'Saturate / Seek', text: 'The defender can\'t retain cover saves / (light) terrain can\'t stop you selecting a target, but the target keeps its cover save.' },
      { term: 'Heavy / Hot / Limited x', text: 'Can\'t move in the same activation (variants allow some moves) / risks damaging the user / usable x times per battle.' },
      { term: 'Range x / Blast x / Torrent x', text: 'Max range / also shoot operatives within x of the target / also shoot other valid targets within x of the first.' },
      { term: 'Silent / Stun', text: 'Shoot on a Conceal order / a crit worsens the target\'s APL.' },
    ],
  },
  {
    id: 'scoring',
    title: 'Approved Ops scoring',
    items: [
      { term: 'Crit Op', text: 'Shared mission objective scored from turning point 2, up to 6 VP.' },
      { term: 'Tac Op', text: 'Secretly chosen from one of your archetypes, up to 6 VP.' },
      { term: 'Kill Op', text: '1 VP each time your kill grade rises (max 5), plus 1 VP at the end if your kill grade beats your opponent\'s.' },
      { term: 'Primary Op', text: 'Secretly choose Crit, Tac or Kill in turning point 1; at the end score extra VP equal to half of that op\'s VP, rounding up.' },
    ],
  },
];
