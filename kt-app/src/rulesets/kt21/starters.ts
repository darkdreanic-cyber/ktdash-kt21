// The ready-made kill teams of Kill Team 2021 and how many selections each fire team has: data only, fill.ts works with it.
//
// KT21_STARTERS is a copy of the texts in js/fill-team.js (repository root), by the app's team id. A correction goes into both files:
// tests/kt21-starters.test.ts compares every line with the old one.

/**
 * One line per kill team: "Fire team: operatives | Fire team: operatives", or only the operatives where there is one fire team.
 * "2 Trooper" is two of them; "Gunner = Meltagun, Bayonet" gives it those weapons instead of its usual ones ("all" for everything
 * it can have). Names may be shortened to their last words.
 */
export const KT21_STARTERS: Record<string, string> = {
  'IMP-ECC': 'Battle Sisters: Superior; Icon Bearer; Battle Sister Gunner; 2 Battle Sister Warrior | Repentia: 5 Sister Repentia',
  'IMP-ESS': 'Elucia Vhane = all; Canid; Death Cult Executioner; Lectro-Maester; Rejuvenat Adept; Voidmaster = all; Voidsman = Rotor Cannon, Gun Butt; 3 Voidsman = Lasgun, Gun Butt',
  'IMP-AES': 'Proctor-Exactant; Castigator; Chirurgant; Leashmaster; Cyber-Mastiff; Malocator; Marksman; Revelatum; Vox-Signifier; Arbites Gunner; Subductor',
  'IMP-FW': 'Skitarii Rangers: Alpha; Gunner; 4 Trooper | Skitarii Vanguard: Gunner; 4 Trooper',
  'IMP-GK': 'Justicar = Storm Bolter, Nemesis Force Weapon; Grey Knight Gunner = Psycannon, Fists; 4 Grey Knight Warrior = Storm Bolter, Nemesis Force Weapon',
  'IMP-HC': 'Ranger Alpha; Ranger Diktat; Vanguard Surveyor; Ranger Gunner = Transuranic Arquebus, Gun Butt; Vanguard Gunner = Plasma Caliver, Gun Butt; Ranger Marksman; Vanguard Shocktrooper; 2 Ruststalker Assassin; Infiltrator Tracker = Flechette Blaster, Taser Goad',
  'IMP-IG': 'Guardsman: Sergeant; Comms; Gunner = Plasma Gun, Bayonet; Gunner = Meltagun, Bayonet; 3 Trooper | Tempestus Scions: Comms; Gunner = Hot-Shot Volley Gun, Gun Butt; Gunner = Plasma Gun, Gun Butt; 2 Trooper',
  'IMP-INB': 'Sergeant-At-Arms; Axejack; Endurant; Grenadier = all; Navis Gunner = Meltagun, Gun Butt; Navis Gunner = Plasma Gun, Gun Butt; Hatchcutter; Surveyor; C.A.T. Unit; Void-Jammer = all; Gheistskull; Armsman',
  'IMP-INQ': 'Inquisitorial Agents: Interrogator; Tome-Skull; Autosavant; Questkeeper; Deathworld Veteran; Enlightener; Hexorcist; Mystic; Penal Legionnaire; Pistolier; Gun Servitor = Heavy Bolter, Servo-Claw; Gun Servitor = Plasma Cannon, Servo-Claw',
  'IMP-INTS': 'Intercessor Sergeant = Bolt Rifle, Power Weapon; Assault Intercessor Grenadier = all; Intercessor Gunner = Bolt Rifle, Auxiliary Grenade Launcher, Fists; Assault Intercessor Warrior; 2 Intercessor Warrior = Bolt Rifle, Fists',
  'IMP-KAS': 'Sergeant = Plasma Pistol, Chainsword; Combat Medic; Demo-Trooper = all; Recon-Trooper; Vox-Trooper; Sharpshooter; Gunner = Hot-Shot Volley Gun, Gun Butt; Gunner = Meltagun, Gun Butt; Gunner = Plasma Gun, Gun Butt; Kasrkin Trooper',
  'IMP-NOV': 'Superior = Plasma Pistol, Power Weapon; Condemnor; Dialogus; Duellist; Exactor; Hospitaller; Pronatus; 2 Purgatus; Militant',
  'IMP-PHO': 'Incursor Sergeant; Helix Adept; Saboteur; Voxbreaker; Marksman; Minelayer',
  'IMP-SCT': 'Sergeant = Bolt Pistol, Chainsword; Heavy Gunner = Heavy Bolter, Bolt Pistol, Fists; Heavy Gunner = Missile Launcher, Bolt Pistol, Fists; Hunter = all; Sniper = all; Tracker = all; 2 Warrior = Boltgun, Fists; 2 Warrior = Bolt Pistol, Combat Blade',
  'IMP-SM': 'Intercessors: Sergeant; 5 Warrior',
  'IMP-SFJ': 'Captain Justian; Brother Acules; Brother Decian; Brother Flavian; Brother Thysor; Brother Vignius',
  'IMP-TOE': 'Custodian Guard: Leader; Warrior | Sisters of Silence: 2 Prosecutor; Witchseeker; 2 Vigilator',
  'IMP-VG': 'Sergeant Veteran = Plasma Pistol, Chainsword; Medic Veteran; Comms Veteran; Demolition Veteran = all; Hardened Veteran = all; Sniper Veteran; Spotter Veteran = all; Zealot Veteran; Gunner Veteran = Meltagun, Bayonet; Gunner Veteran = Plasma Gun, Bayonet; 4 Trooper Veteran',
  'ORK-GSK': 'Boyz: Boss Nob = Slugga, Power Klaw; Boy Gunner = Rokkit Launcha, Fists; 4 Boy Fighter = Slugga, Choppa | Clan Kommandoz: 5 Fighter',
  'ORK-KOM': 'Kommando Nob; Bomb Squig; Grot; Breacha Boy; Burna Boy; Comms Boy; Dakka Boy; Rokkit Boy; Slasha Boy; Snipa Boy; Kommando Boy',
  'AEL-BOK': 'Dire Avenger Exarch = Shuriken Pistol, Diresword; 3 Dire Avenger Warrior; 2 Howling Banshee Warrior; 2 Striking Scorpion Warrior',
  'AEL-COM': 'Kabalites: Sybarite = Splinter Rifle, Array of Blades; Kabalite Gunner; Heavy Gunner; 2 Kabalite Warrior | Wych: Fighter; 4 Wych Warrior',
  'AEL-COR': 'Felarch = Shuriken Rifle, Shuriken Pistol, Power Weapon; Fate Dealer; Voidscarred Gunner = Blaster, Shuriken Pistol, Fists; Kurnathi; Kurnite Hunter; Shade Runner; Soul Weaver; Starstorm Duellist; Way Seeker',
  'AEL-CW': 'Guardian Defenders: Leader; Heavy Gunner; Heavy Weapon Platform; 3 Warrior | Rangers: 5 Ranger Warrior = all',
  'AEL-HOTA': 'Archsybarite = Splinter Rifle, Array of Blades; Crimson Duellist; Disciple Of Yaelindra; Elixicant; Flayer; Kabalite Gunner; Kabalite Heavy Gunner; Skysplinter Assassin; Agent',
  'AEL-MND': 'Nightfiend; Abyssal; Chooser Of The Flesh; Dirgemaw; Shadeweaver; 4 Warrior',
  'AEL-TRP': "Player Leader = Shuriken Pistol, Power Weapon; 2 Player Gunner = Fusion Pistol, Harlequin's Blade; 5 Player Warrior = Shuriken Pistol, Harlequin's Blade",
  'AEL-VDT': 'Lead Player = Shuriken Pistol, Power Weapon; Death Jester; Shadowseer = Shuriken Pistol, Miststave; Player = Fusion Pistol, Blade; 2 Player = Shuriken Pistol, Blade; Player = Shuriken Pistol, Caress; Player = Shuriken Pistol, Kiss',
  'TAU-CM': 'Kroot Carnivore Leader; Krootox; 3 Kroot Hound; 7 Kroot Carnivore Warrior',
  'TAU-FSKB': 'Kill-Broker; Bow-Hunter; Cold-Blood = all; Cut-Skin; Heavy Gunner; 2 Hound; Long-Sight; Pistolier; Stalker; Tracker; Warrior',
  'TAU-HC': "Fire Warriors: Shas'Ui = Pulse Rifle, Gun Butt; 5 Shas'La = Pulse Rifle, Gun Butt | Pathfinders: Heavy Gunner; 5 Shas'La",
  'TAU-PF': "Shas'Ui Pathfinder; Assault Grenadier Pathfinder = all; Blooded Pathfinder; Communications Specialist Pathfinder; Drone Controller Pathfinder; Marksman Pathfinder; Medical Technician Pathfinder; Transpectral Interference Pathfinder; Weapons Expert Pathfinder = Ion Rifle, Fists; Weapons Expert Pathfinder = Rail Rifle, Fists; MV1 Gun Drone; MV4 Shield Drone",
  'CHAOS-BLD': 'Chieftain = Plasma Pistol, Improvised Blade; Brimstone Grenadier = all; Butcher; Commsman; Corpseman = all; Flenser; Gunner = Flamer, Bayonet; Gunner = Meltagun, Bayonet; Thug; Trench Sweeper; Enforcer; Ogryn',
  'CHAOS-CULT': 'Demagogue; 2 Blessed Blade; Iconarch; Mindwitch; 9 Devotee',
  'CHAOS-DAEM': 'Bloodletters: Bloodreaper; Icon Bearer; Horn Bearer; 3 Fighter | Daemonettes: Icon Bearer; Horn Bearer; 4 Fighter',
  'CHAOS-DG': 'Plague Marines: Champion = Plasma Pistol, Plague Sword; Plague Marine Gunner; Icon Bearer | Poxwalkers: 8 Poxwalker',
  'CHAOS-FELL': 'Ironhorn; Deathknell; Fluxbray; Gnarlscar; Gorehorn; Herd-Goad; Mangler; Shaman; Toxhorn; Vandal',
  'CHAOS-GPI': 'Gellerpox Infected: Vulgrar Thrice-Cursed; Bloatspawn; Fleshscreamer; Lumberghast; Mutant = Frag Grenade, Heavy Axe; 2 Mutant = Frag Grenade, Improvised Weapon & Mutated Limb; 4 Glitchling',
  'CHAOS-LEG': 'Aspiring Champion; Anointed; Balefire Acolyte; Butcher; Legionary Gunner = Plasma Gun, Fists; Shrivetalon',
  'CHAOS-NC': 'Visionary = Plasma Pistol, Nostraman Chainblade; Fearmonger; Night Lord Gunner = Plasma Gun, Fists; Screecher; Skinthief; Ventrilokar',
  'CHAOS-TS': 'Rubric Marines: Aspiring Sorcerer; Rubric Marine Gunner; Rubric Marine Warrior | Tzaangor: Icon Bearer; Horn Bearer; 4 Fighter',
  'CHAOS-CSM': 'Chaos Space Marines: Aspiring Champion; Chaos Space Marine Gunner; Icon Bearer | Chaos Cultists: 2 Gunner; 6 Fighter = Autogun, Gun Butt',
  'CHAOS-WC': '2 Sorcerer; Rubric Marine Gunner; Rubric Marine Icon Bearer; Rubric Marine Warrior; Tzaangor Champion; Tzaangor Horn Bearer',
  'TYR-BBRO': 'Commander = Bolt Pistol, Chainsword and Claw; Agitator; Gunner = Meltagun, Bayonet; Gunner = Plasma Gun, Bayonet; Iconward; Knife Fighter; Medic; Sapper; Sniper; Vox Operator; 3 Trooper',
  'TYR-BC': 'Neophyte Hybrid: Leader = Bolt Pistol, Chainsword; Neophyte Hybrid Gunner; Heavy Gunner; Icon Bearer; 3 Trooper | Acolyte Hybrid: Gunner; Fighter; 3 Trooper',
  'TYR-HF': 'Tyranid Warriors: Leader = Deathspitter, Scything Talons; Heavy Gunner = Venom Cannon, Scything Talons; Fighter = Deathspitter, Scything Talons | Genestealers: 5 Fighter = Double Rending Claws',
  'TYR-WB': 'Neophyte Leader = Bolt Pistol, Chainsword; Kelermorph; Sanctus Sniper; Neophyte Gunner = Grenade Launcher, Gun Butt; Neophyte Gunner = Webber, Gun Butt; Heavy Gunner = Heavy Stubber, Gun Butt; Heavy Gunner = Mining Laser, Gun Butt; Icon Bearer; 4 Brood-Adept',
  'NEC-HIER': 'Chronomancer; Plasmacyte Accelerator; Plasmacyte Reanimator; Apprentek; Immortal Despotek; Deathmark; 2 Immortal Guardian',
  'NEC-TW': 'Immortals: Leader; 3 Warrior | Necrons: 5 Necron Warrior',
  'VOT-HKS': 'Theyn; Dozr; Field Medic; Grenadier; Hearthkyn Gunner; Jump Pack Warrior; Kinlynk; Kognitaar; Lokatr; Lugger',
  'VOT-HKY': 'Theyn; Bladekyn; Bombast; Gunner; Ironbraek; Riflekyn; Tracker; 3 Warrior',
  'SPEC-ATP': 'Prisoner = all; 6 Thrall = Firearm, Gun Butt; 4 Thrall = Pistol, Crude Melee Weapon',
  'HBR-AEF': 'Vindicare Assassin; Culexus Assassin; Eversor Assassin; Callidus Assassin',
  'HBR-SHV': 'Veteran Sergeant; Veteran Gunner; Veteran Fighter; Veteran Warrior',
  'HBR-WDR': '2 Warpdiver Veteran; Breacher; Marksman; Specialist; 3 Trooper',
};

/**
 * Selections in each fire team, by team id and fire team id, read by hand from the composition texts in data/kt21.js.
 * A kill team with one fire team has its whole size here. Where a text gives a choice, this is the size of the ready-made team.
 * Two fire teams have no size, because their text gives none: Hunter Cadre's Drones and Gellerpox Infected's Mutoid Vermin.
 * Those texts are the books' with the Balance Dataslate (Q2 2024) worked in: one more WARRIOR in every Grey Knights, Craftworld and
 * Plague Marines fire team, and in the Space Marines' except Tactical Marines and Scouts.
 *
 * Five are the ready-made team's choice among sizes that are all legal: Veteran Guardsmen (14 with four Trooper Veterans, 10 with
 * tactical assets), Kommandoz (11 with Bomb Squig and Grot, else 10), Hunter Clade (10, or 11 with at most four Sicarians),
 * Inquisitorial Agents (12, or 7 and an Ancillary Support team) and Brood Brother (13, down to 10 with tactical assets).
 * Warp Coven's 12 is "1 Sorcerer and 10 selections" with that Sorcerer counted as two, like every other.
 */
export const KT21_SIZES: Record<string, Record<string, number>> = {
  'IMP-ECC': { BS: 5, REP: 5, AF: 5 },
  'IMP-ESS': { ESS: 10 },
  'IMP-AES': { AES: 11 },
  'IMP-FW': { SKR: 5, SKV: 5, SIC: 4 },
  'IMP-GK': { GK: 6 },
  'IMP-HC': { HC: 10 },
  'IMP-IG': { GM: 7, TS: 5 },
  'IMP-INB': { INB: 12 },
  'IMP-INQ': { INQ: 12, 'ANC-SOS': 5, 'ANC-TS': 5, 'ANC-AES': 5, 'ANC-INB': 6, 'ANC-KAS': 5, 'ANC-VG': 6 },
  'IMP-INTS': { INTS: 6 },
  'IMP-KAS': { KAS: 10 },
  'IMP-NOV': { NOV: 10 },
  'IMP-PHO': { PHO: 6 },
  'IMP-SCT': { SCT: 10 },
  'IMP-SM': { INT: 6, AINT: 6, INC: 6, INF: 6, RVR: 6, HINT: 5, TAC: 6, SCT: 10, DW: 6 },
  'IMP-SFJ': { SFJ: 6 },
  'IMP-TOE': { CG: 2, SOS: 5 },
  'IMP-VG': { VG: 14 },
  'ORK-GSK': { BOY: 5, CK: 5, SPE: 4 },
  'ORK-KOM': { KOM: 11 },
  'AEL-BOK': { BOK: 8 },
  'AEL-COM': { KBL: 5, WYCH: 5 },
  'AEL-COR': { COR: 9 },
  'AEL-CW': { GD: 6, SG: 6, RNGR: 5, DA: 5 },
  'AEL-HOTA': { HOTA: 9 },
  'AEL-MND': { MND: 9 },
  'AEL-TRP': { TRP: 8 },
  'AEL-VDT': { VDT: 8 },
  'TAU-CM': { CM: 13 },
  'TAU-FSKB': { FSKB: 12 },
  'TAU-HC': { FW: 6, PF: 6, SBS: 3 },
  'TAU-PF': { PF: 12 },
  'CHAOS-BLD': { BLD: 14 },
  'CHAOS-CULT': { CULT: 14 },
  'CHAOS-DAEM': { BL: 6, DETTE: 6, PB: 6, PH: 6, BH: 8 },
  'CHAOS-DG': { PM: 3, PW: 8 },
  'CHAOS-FELL': { FELL: 10 },
  'CHAOS-GPI': { GPI: 11 },
  'CHAOS-LEG': { LEG: 6 },
  'CHAOS-NC': { NC: 6 },
  'CHAOS-TS': { RUB: 2, TZA: 6 },
  'CHAOS-CSM': { CSM: 3, CC: 8 },
  'CHAOS-WC': { WC: 12 },
  'TYR-BBRO': { BBRO: 13 },
  'TYR-BC': { NH: 7, AH: 5, HM: 5 },
  'TYR-HF': { TW: 3, GS: 5, TS: 8 },
  'TYR-WB': { WB: 14 },
  'NEC-HIER': { HIER: 8 },
  'NEC-TW': { NC: 5, IMM: 4, FLO: 5, DM: 4 },
  'VOT-HKS': { HKS: 10 },
  'VOT-HKY': { HKY: 10 },
  'SPEC-ATP': { ATP: 11 },
  'HBR-AEF': { AEF: 4 },
  'HBR-SHV': { SHV: 4 },
  'HBR-WDR': { WDR: 8 },
};

/** Operatives that count as more or less than one selection, by team id and operative id. Half a selection: two of them count as one. */
export const KT21_SELECTIONS: Record<string, Record<string, number>> = {
  'TAU-CM': { 'CM-KTX': 2 },
  'CHAOS-BLD': { 'BLD-ENF': 2, 'BLD-OGR': 2 },
  'CHAOS-WC': { 'WC-SOR': 2, 'WC-GNR': 2, 'WC-IB': 2, 'WC-WAR': 2 },
  'TYR-WB': { 'WB-KLM': 2, 'WB-LOC': 2, 'WB-SNP': 2, 'WB-TAL': 2 },
  'TYR-BBRO': { 'BBRO-PAT': 3, 'BBRO-MAG': 2, 'BBRO-PRIM': 2, 'BBRO-PF': 0.5 },
  'ORK-GSK': { 'BOY-GRE': 0.5 },
};

/** A Leader that one fire team "can also include": the fire team that has it is one selection larger. */
export const KT21_ALSO: Record<string, string[]> = {
  'IMP-FW': ['SKR-ALP', 'SKV-ALP'],
  'ORK-GSK': ['BOY-BN'],
  'TAU-HC': ['PF-SU'],
  'CHAOS-TS': ['RUB-SOR'],
};
