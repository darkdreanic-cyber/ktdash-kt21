// Which of KTDash's random names (../js/names.js) suit a kill team of KT18 or KT24.

/** By faction; without one, operatives keep the name of their type. */
const FACTIONS: Record<string, string> = {
  AEL: 'AELDARI', CHAOS: 'CHAOSMARINES', IMP: 'HUMAN', NEC: 'NECRON', ORK: 'ORK', TAU: 'TAU-FIRE', TYR: 'TYRANID', VOT: 'HEARTHKYN',
};

/** Kill teams that differ from their faction; '' has operatives with names of their own, or none at all. */
const TEAMS: Record<string, string> = {
  'Adepta Sororitas': 'SISTERSOFBATTLE', 'Celestian Insidiants': 'SISTERSOFBATTLE', Novitiates: 'SISTERSOFBATTLE', 'Sisters of Silence': 'HUMAN-F',
  'Adeptus Astartes': 'SPACEMARINES', 'Adeptus Custodes': 'SPACEMARINES', Deathwatch: 'SPACEMARINES', 'Grey Knights': 'SPACEMARINES', 'Angels of Death': 'SPACEMARINES',
  'Legion of the Damned': 'SPACEMARINES', 'Phobos Strike Team': 'SPACEMARINES', 'Scout Squad': 'SPACEMARINES', 'Wolf Scouts': 'SPACEMARINES',
  'Adeptus Mechanicus': 'ADMECH', Battleclade: 'ADMECH', 'Hunter Clade': 'ADMECH', Kasrkin: 'KASRKIN',
  Drukhari: 'DARKAELDARI', 'Hand of the Archon': 'DARKAELDARI', Mandrakes: 'DARKAELDARI',
  Blooded: 'HUMAN', 'Chaos Cult': 'HUMAN', Goremongers: 'HUMAN', 'Servants of the Abyss': 'HUMAN',
  'Chaos Daemons': 'DAEMON', 'Gellerpox Infected': 'DAEMON', 'Fellgor Ravagers': 'BEASTMEN',
  'Brood Brothers': 'HUMAN', 'Genestealer Cults': 'HUMAN', Wyrmblade: 'HUMAN',
  'Farstalker Kinband': 'KROOT', Kroot: 'KROOT',
  'Elucidian Starstriders': '', 'Strike Force Variel': '', 'Vespid Stingwings': '',
};
const BOTH = ['AELDARI', 'DARKAELDARI', 'HUMAN'];

export function nameType(team: { name: string; factionId: string }, random = Math.random): string | undefined {
  const t = TEAMS[team.name] ?? FACTIONS[team.factionId];
  return t && BOTH.includes(t) ? `${t}-${random() < 0.5 ? 'F' : 'M'}` : t || undefined;
}
