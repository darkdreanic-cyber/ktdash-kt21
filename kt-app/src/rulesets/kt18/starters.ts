// Models for each faction in the order "Fill my team" adds them, up to the points limit: a Leader (@Leader), three other
// specialists and some variety. Those after "|" are then taken in turn for as long as they fit.
// "Ork Boy Gunner = Big Shoota" gives it that weapon, with its usual grenades, instead of its usual ones.
export const KT18_STARTERS: Record<string, string> = {
  'Adepta Sororitas': 'Sister Superior @Leader; Battle Sister Gunner = Heavy bolter, Bolt pistol @Heavy; Battle Sister @Comms; Battle Sister @Medic; Battle Sister Gunner = Storm bolter, Bolt pistol | Battle Sister',
  'Adeptus Astartes': 'Intercessor Sergeant @Leader; Tactical Marine Gunner = Heavy bolter, Bolt pistol @Heavy; Intercessor @Comms; Scout = Scout sniper rifle, Bolt pistol @Sniper; Intercessor | Intercessor; Reiver; Scout = Boltgun, Bolt pistol',
  'Adeptus Custodes': 'Custodian Guard = Guardian spear @Leader; Custodian Guard = Guardian spear @Combat; Custodian Guard = Guardian spear @Veteran | Custodian Guard = Guardian spear',
  'Adeptus Mechanicus': 'Skitarii Ranger Alpha @Leader; Skitarii Ranger Gunner = Transuranic arquebus @Sniper; Skitarii Vanguard Gunner = Plasma caliver @Heavy; Skitarii Vanguard @Comms; Sicarian Ruststalker = Transonic blades | Skitarii Vanguard; Skitarii Ranger; Sicarian Ruststalker = Transonic blades',
  'Astra Militarum': 'Sergeant @Leader; Special Weapons Gunner = Sniper Rifle @Sniper; Special Weapons Gunner = Plasma gun @Veteran; Guardsman @Comms; Guardsman Gunner = Plasma gun; Special Weapons Gunner = Meltagun; Scion Gunner = Hot-shot volley gun | Guardsman; Guardsman; Scion',
  Asuryani: 'Dire Avenger Exarch @Leader; Ranger @Sniper; Striking Scorpion @Combat; Dire Avenger @Comms | Guardian Defender; Howling Banshee; Dire Avenger; Ranger',
  'Chaos Daemons': 'Bloodreaper @Leader; Bloodletter Icon Bearer @Comms; Bloodletter @Combat; Daemonette @Scout | Bloodletter; Daemonette; Pink Horror; Plaguebearer',
  'Death Guard': 'Plague Champion = Plasma pistol, Plague knife @Leader; Plague Marine Gunner = Plague spewer, Plague knife @Heavy; Plague Marine Fighter = Flail of corruption, Plague knife @Combat; Plague Marine @Veteran; Plague Marine | Poxwalker; Poxwalker; Plague Marine',
  Deathwatch: 'Watch Sergeant = Boltgun, Power sword @Leader; Deathwatch Veteran Gunner = Infernus heavy bolter @Heavy; Deathwatch Veteran = Boltgun, Power sword @Comms; Reiver @Combat | Deathwatch Veteran = Boltgun, Power sword; Intercessor',
  Drukhari: 'Sybarite @Leader; Kabalite Gunner = Dark lance @Sniper; Wych Fighter = Razorflails @Combat; Kabalite Warrior @Veteran; Kabalite Gunner = Blaster | Kabalite Warrior; Wych; Kabalite Warrior; Incubus',
  'Elucidian Starstriders': 'Elucia Vhane @Leader; Voidsman Gunner @Heavy; Voidsmaster Nitsch @Veteran; Voidsman @Demolitions; Sanistasia Minst; Aximillion | Voidsman',
  'Gellerpox Infected': 'Gnasher-Screamer @Leader; Gellerpox Mutant @Demolitions; Gellerpox Mutant @Combat; Glitchling @Scout; Nightmare Hulk | Gellerpox Mutant; Glitchling; Cursemite; Eyestinger Swarm; Sludge-grub; Nightmare Hulk',
  'Genestealer Cults': 'Neophyte Leader @Leader; Neophyte Gunner = Mining Laser, Autopistol @Heavy; Acolyte Fighter = Heavy Rock Saw, Autopistol @Combat; Neophyte Hybrid = Autogun, Autopistol @Medic; Aberrant = Power Pick, Rending Claw; Neophyte Gunner = Grenade Launcher, Autopistol | Neophyte Hybrid = Autogun, Autopistol; Acolyte Hybrid; Hybrid Metamorph',
  'Grey Knights': 'Justicar @Leader; Grey Knight Gunner = Psilencer @Heavy; Grey Knight = Pair of Nemesis Falchions, Storm bolter @Combat; Grey Knight @Comms | Grey Knight',
  Harlequins: "Player = Harlequin's kiss, Shuriken pistol @Leader; Player = Fusion pistol, Harlequin's blade @Veteran; Player = Harlequin's caress, Shuriken pistol @Combat; Player @Scout; Player = Harlequin's embrace, Shuriken pistol | Player",
  'Heretic Astartes': 'Aspiring Champion = Boltgun, Power sword @Leader; Chaos Space Marine Gunner = Heavy bolter, Bolt pistol @Heavy; Chaos Space Marine = Chainsword, Bolt pistol @Combat; Chaos Space Marine @Veteran; Chaos Space Marine Gunner = Plasma gun, Bolt pistol | Chaos Cultist; Chaos Space Marine',
  Kroot: 'Kroot Carnivore @Leader; Kroot Carnivore @Sniper; Kroot Carnivore @Combat; Kroot Carnivore @Scout; Krootox Rider | Kroot Carnivore; Kroot Hound',
  Necrons: 'Immortal @Leader; Deathmark @Sniper; Flayed One @Combat; Necron Warrior = Gauss flayer @Veteran | Necron Warrior = Gauss flayer; Flayed One; Immortal',
  Orks: 'Boss Nob (Boyz) = Slugga, Power Klaw @Leader; Loota @Heavy; Ork Boy Gunner = Rokkit Launcha @Demolitions; Kommando @Combat; Burna Boy; Ork Boy Gunner = Big Shoota | Ork Boy = Slugga, Choppa; Ork Boy = Shoota; Gretchin',
  'Servants of the Abyss': 'Black Legionnaire @Leader; Traitor Guardsman Gunner = Flamer @Demolitions; Negavolt Cultist @Combat; Traitor Guardsman @Sniper; Chaos Beastman | Traitor Guardsman; Cultist of the Abyss; Chaos Beastman; Negavolt Cultist',
  'Sisters of Silence': 'Prosecutor Superior @Leader; Witchseeker @Demolitions; Vigilator @Combat; Prosecutor @Sniper | Prosecutor; Vigilator; Witchseeker',
  "T'au Empire": "Fire Warrior Shas'ui @Leader; XV25 Stealth Battlesuit Shas'ui @Heavy; Pathfinder Gunner = Rail rifle @Sniper; Fire Warrior Shas'la = Pulse rifle @Comms | Fire Warrior Shas'la = Pulse rifle; Pathfinder; MV1 Gun Drone",
  'Thousand Sons': 'Aspiring Sorcerer @Leader; Rubric Marine Gunner = Soulreaper Cannon @Heavy; Tzaangor @Combat; Rubric Marine @Veteran; Rubric Marine | Tzaangor; Rubric Marine',
  Tyranids: 'Tyranid Warrior = Deathspitter, Boneswords @Leader; Tyranid Warrior Gunner = Venom cannon, Scything talons @Heavy; Genestealer @Combat; Hormagaunt @Scout | Genestealer; Termagant; Hormagaunt',
};
