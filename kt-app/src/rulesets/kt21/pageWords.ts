// Words of a kill team page that belong to one kill team, by its id: data only. Agreed as M350 in DECISIONS.

/** The size of a team as its own list gives it, where the size of the ready-made team is another number. Octarius, PDF pages 43, 44 and 59; Annual 2022, PDF pages 86 and 104. */
export const TEAM_SIZES: Record<string, string> = {
  'IMP-VG': '10 operatives and 1 Ancillary Support option in a team',
  'ORK-KOM': '10 operatives in a team, or 11 with both a Bomb Squig and a Grot',
  'IMP-HC': '10 operatives in a team, or 11 with four Sicarians or fewer',
  'CHAOS-WC': '1 Sorcerer and 10 selections in a team',
};

/** The kill teams with choices that the Equipment tab leaves out (M23), each with one line that says so. Whoever shows the choices takes the line out. */
export const CHOICES_NOTE: Record<string, string> = {
  'IMP-AES': 'Attack Patterns are not listed here. All three are on the card of the Arbites Leashmaster. You choose one for the Cyber-Mastiff when you select the Leashmaster for a battle.',
  'IMP-INQ': 'Consecrated Tomes are not listed here. Both are on the card of the Interrogator. You choose one for the Interrogator when you select it for a battle; the Tome-Skull has the other.',
  'IMP-INTS': 'Chapter Tactics are not listed here yet. You choose them when you build a roster.',
  'IMP-PHO': 'The rules the Custom Bolt Carbine can gain are not listed here. All six are on the card of the Infiltrator Veteran. You choose up to two when you select it for a battle.',
  'CHAOS-CULT': 'Accursed Gifts are not listed here. All six are on the cards of the Chaos Mutant and the Chaos Torment. You choose them during the battle.',
  'CHAOS-GPI': 'Engineered improvements are not listed here. All six are on the card of Vulgrar Thrice-Cursed. You choose up to two when you select Vulgrar for a battle.',
  'CHAOS-LEG': 'Chaos Blessings are not listed here yet. You choose them when you build a roster.',
  'CHAOS-WC': 'Disciplines and Boons of Tzeentch are not listed here yet. You choose them when you build a roster.',
  'NEC-HIER': 'Cryptek Actions are not listed here yet. You choose them when you build a roster.',
};
