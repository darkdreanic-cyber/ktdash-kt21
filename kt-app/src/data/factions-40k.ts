// Warhammer 40,000 factions and their subfactions, for the colour schemes. To add a subfaction, add its name to the list: its id
// is made from the name ("Hive Fleet Leviathan" is hive-fleet-leviathan). Presets and saved schemes refer to these ids, so to
// rename one, keep the old id: { id: 'old-id', name: 'New Name' }.
import { slug } from '../core/ids.ts';
import type { PaintFaction, Subfaction } from '../core/paint.ts';

function faction(group: string, id: string, name: string, subfactions: (string | Subfaction)[]): PaintFaction {
  return { id, name, group, subfactions: subfactions.map((s) => (typeof s === 'string' ? { id: slug(s), name: s } : s)) };
}

export const FACTIONS_40K: PaintFaction[] = [
  faction('Imperium', 'space-marines', 'Space Marines', [
    'Ultramarines', 'Imperial Fists', 'White Scars', 'Raven Guard', 'Salamanders', 'Iron Hands', 'Blood Angels', 'Dark Angels', 'Space Wolves',
    'Black Templars', 'Crimson Fists', 'Deathwatch', 'Characters, Scouts and Phobos',
    // Successors
    'Angels Encarmine', 'Angels of Absolution', 'Angels of Redemption', 'Angels of Vengeance', 'Angels Penitent', 'Angels Sanguine',
    'Angels Vermillion', 'Astral Claws', 'Aurora Chapter', 'Black Dragons', 'Black Guard', 'Blood Drinkers', 'Blood Ravens', 'Brazen Claws',
    'Carcharodons', 'Celestial Lions', 'Consecrators', 'Dark Krakens', 'Death Spectres', 'Disciples of Caliban', 'Doom Eagles', 'Doom Legion',
    'Eagle Warriors', "Emperor's Spears", 'Excoriators', 'Executioners', 'Exorcists', 'Fire Hawks', 'Fists Exemplar', 'Flesh Tearers',
    'Genesis Chapter', 'Guardians of the Covenant', 'Hawk Lords', 'Howling Griffons', 'Imperial Heralds', 'Invaders', 'Iron Knights', 'Iron Lords',
    'Iron Ravens', 'Iron Snakes', 'Keepers of the Chalice', 'Lamenters', 'Legion of the Damned', 'Libators', 'Mantis Warriors', 'Marauders',
    'Marines Errant', 'Marines Malevolent', 'Mentor Legion', 'Minotaurs', 'Mortifactors', 'Novamarines', 'Patriarchs of Ulixis', 'Penumbral Talons',
    'Praetors of Orpheus', 'Rainbow Warriors', 'Rampagers', 'Raptors', 'Red Hunters', 'Red Scorpions', 'Red Talons', 'Red Templars', 'Relictors',
    'Revilers', 'Rift Stalkers', 'Scythes of the Emperor', 'Silver Skulls', 'Silver Templars', 'Sons of Medusa', 'Sons of Orar', 'Soul Drinkers',
    'Star Phantoms', 'Storm Giants', 'Storm Lords', 'Storm Reapers', 'Tome Keepers', 'White Consuls', 'White Minotaurs', 'White Templars',
    'Wolfspear',
  ]),
  faction('Imperium', 'grey-knights', 'Grey Knights', [
    'Swordbearers', 'Blades of Victory', 'Wardmakers', 'Prescient Brethren', 'Preservers', 'Rapiers', 'Exactors', 'Silver Blades',
  ]),
  faction('Imperium', 'adeptus-custodes', 'Adeptus Custodes', [
    "Emperor's Chosen", 'Shadowkeepers', 'Dread Host', 'Aquilan Shield', 'Solar Watch', 'Emissaries Imperatus', 'Sisters of Silence',
  ]),
  faction('Imperium', 'adepta-sororitas', 'Adepta Sororitas', [
    'Order of Our Martyred Lady', 'Order of the Valorous Heart', 'Order of the Bloody Rose', 'Order of the Ebon Chalice', 'Order of the Argent Shroud',
    'Order of the Sacred Rose',
  ]),
  faction('Imperium', 'adeptus-mechanicus', 'Adeptus Mechanicus', ['Mars', 'Lucius', 'Agripinaa', 'Graia', 'Metalica', 'Ryza', 'Stygies VIII']),
  faction('Imperium', 'astra-militarum', 'Astra Militarum', [
    'Cadian Shock Troops', 'Catachan Jungle Fighters', 'Death Korps of Krieg', 'Armageddon Steel Legion', 'Attilan Rough Riders', 'Elysian Drop Troops',
    'Mordian Iron Guard', 'Tallarn Desert Raiders', "Tanith First and Only", 'Valhallan Ice Warriors', 'Vostroyan Firstborn', 'Praetorian Guard',
    'Savlar Chem Dogs',
    'Ventrillian Nobles', 'Militarum Tempestus', 'Ogryns and Ratlings',
  ]),
  faction('Imperium', 'imperial-knights', 'Imperial Knights', [
    'House Terryn', 'House Griffith', 'House Hawkshroud', 'House Cadmus', 'House Mortan', 'House Raven', 'House Taranis', 'House Krast', 'House Vulker',
    'House Makabius', 'House Vornherr', 'Freeblades',
  ]),
  faction('Imperium', 'imperial-agents', 'Imperial Agents', [
    'Ordo Hereticus', 'Ordo Malleus', 'Ordo Xenos', 'Adeptus Arbites', 'Imperial Navy', 'Rogue Traders', 'Officio Assassinorum',
  ]),

  faction('Chaos', 'chaos-space-marines', 'Chaos Space Marines', [
    'Black Legion', 'Word Bearers', 'Iron Warriors', 'Alpha Legion', 'Night Lords', 'Red Corsairs', 'Creations of Bile', 'Crimson Slaughter',
    'The Purge',
    'The Scourged', 'The Flawless Host', 'Brazen Beasts', 'Sons of Horus', 'The Fallen', 'Cultists and Traitor Guard',
  ]),
  faction('Chaos', 'world-eaters', 'World Eaters', ['Khorne Berzerkers', 'Jakhals']),
  faction('Chaos', 'death-guard', 'Death Guard', [
    'The Harbingers', 'The Inexorable', "Mortarion's Anvil", 'The Wretched', 'The Poxmongers', 'The Ferrymen', "Mortarion's Chosen Sons", 'Poxwalkers',
  ]),
  faction('Chaos', 'thousand-sons', 'Thousand Sons', [
    'Cult of Prophecy', 'Cult of Time', 'Cult of Scheming', 'Cult of Magic', 'Cult of Knowledge', 'Cult of Change', 'Cult of Mutation',
    'Cult of Duplicity',
    'Cult of Manipulation', 'Prodigal Sons', 'Tzaangors',
  ]),
  faction('Chaos', 'emperors-children', "Emperor's Children", ['Noise Marines', 'Flawless Blades']),
  faction('Chaos', 'chaos-daemons', 'Chaos Daemons', ['Khorne', 'Tzeentch', 'Nurgle', 'Slaanesh', 'Shadow Legion']),
  faction('Chaos', 'chaos-knights', 'Chaos Knights', [
    'House Lucaris', 'House Herpetrax', 'House Khymere', 'House Vextrix', 'House Korvax', 'House Khomentis', 'House Makabius', 'House Malinax',
    'Dreadblades',
  ]),

  faction('Xenos', 'aeldari', 'Aeldari', [
    'Ulthwé', 'Biel-Tan', 'Iyanden', 'Saim-Hann', 'Alaitoc', 'Altansar', 'Il-Kaithe', 'Iybraesil', 'Lugganath', 'Mymeara', 'Yme-Loc', 'Ynnari',
    'Corsairs', 'Exodites',
    'Avatar of Khaine', 'Dark Reapers', 'Dire Avengers', 'Fire Dragons', 'Howling Banshees', 'Shining Spears', 'Shroud Runners and Rangers',
    'Striking Scorpions', 'Swooping Hawks', 'Warp Spiders',
  ]),
  faction('Xenos', 'harlequins', 'Harlequins', [
    'The Midnight Sorrow', 'The Veiled Path', 'The Frozen Stars', 'The Soaring Spite', 'The Dreaming Shadow', 'The Silent Shroud',
  ]),
  faction('Xenos', 'drukhari', 'Drukhari', [
    'Kabal of the Black Heart', 'Kabal of the Poisoned Tongue', 'Kabal of the Flayed Skull', 'Kabal of the Obsidian Rose', 'Kabal of the Dying Sun',
    'Kabal of the Last Hatred', 'Kabal of the Lords of Iron Thorn', 'Kabal of the Black Myriad', 'Cult of Strife', 'Cult of the Cursed Blade',
    'Cult of the Red Grief', 'The Prophets of Flesh', 'The Dark Creed',
    'The Coven of Twelve', 'Mandrakes',
  ]),
  faction('Xenos', 'necrons', 'Necrons', [
    'Szarekhan', 'Sautekh', 'Mephrit', 'Nephrekh', 'Nihilakh', 'Novokh', 'Thokt', 'Maynarkh', 'Ogdobekh', 'Charnovokh', 'Nekthyst', 'Oruscar',
  ]),
  faction('Xenos', 'orks', 'Orks', [
    'Goffs', 'Bad Moons', 'Blood Axes', 'Deathskulls', 'Evil Sunz', 'Snakebites', 'Freebooterz', 'Beast Snaggas', 'Gretchin',
  ]),
  faction('Xenos', 'tau-empire', "T'au Empire", [
    "T'au Sept", "Vior'la Sept", "Dal'yth Sept", "Sa'cea Sept", "Bork'an Sept", 'Farsight Enclaves', "D'yanoi Sept", "Fal'shia Sept", "Ke'lshan Sept",
    "T'au'n Sept", "Tash'var Sept", "Vash'ya Sept", "Au'taal Sept", "N'dras Sept", "T'olku Sept", "Elsy'eir Sept", 'Kroot', 'Vespid',
  ]),
  faction('Xenos', 'tyranids', 'Tyranids', [
    'Hive Fleet Behemoth', 'Hive Fleet Kraken', 'Hive Fleet Leviathan', 'Hive Fleet Gorgon', 'Hive Fleet Jormungandr', 'Hive Fleet Hydra',
    'Hive Fleet Kronos', 'Hive Fleet Ouroboris', 'Hive Fleet Tiamet', 'Hive Fleet Magalodon', 'Court of the Nephilim King', 'The Skarok Swarm',
  ]),
  faction('Xenos', 'genestealer-cults', 'Genestealer Cults', [
    'Cult of the Four-armed Emperor', 'The Rusted Claw', 'The Pauper Princes', 'The Hivecult', 'The Bladed Cog', 'The Twisted Helix',
    'The Blessed Wormlings', 'Sons of Jormungandr', 'The Cult Hydraic',
  ]),
  faction('Xenos', 'leagues-of-votann', 'Leagues of Votann', [
    'Greater Thurian League', 'Trans-Hyperian Alliance', 'Kronus Hegemony', 'Ymyr Conglomerate', 'Urani-Surtr Regulates',
  ]),
];
