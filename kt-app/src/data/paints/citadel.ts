// Citadel Colour (sources: NOTICE.md). Most paints still sold have the colour of Games Workshop's 2026 chart, which is closer to
// measured paint than the swatches of its shop. The shop's are used for what the chart lacks and where they are the closer ones;
// of the first Contrast paints, those kept are halfway between the shop's thin swatch and the pot. Shades have the hue of the chart
// and the depth of the shop's strongest tone. An air or spray paint follows its pot. The chart readings of Flash Gitz and Yriel
// Yellow are swapped; here they are the right way round. Metallics (but for Warplock and Castellax Bronze), gems and paints no longer
// sold come from the open miniature-paints database, six old ones from measurements.
// "Classic" are the paints sold before 2012, under the names older painting guides use.
import { defineRange } from './define.ts';

export const CITADEL = defineRange('citadel', 'Games Workshop', 'Citadel Colour', 'Citadel', [
  { type: 'Base', paints: `
#111111 Abaddon Black
#de8f30 Averland Sunset
#3e2230 Barak-Nar Burgundy
#935e58 Bugman's Glow
#13598d Caledor Sky
#2e4241 Caliban Green
#3a4235 Castellan Green
#442825 Catachan Fleshtone
#8fa3a4 Celestra Grey
#c3c7ca Corax White
#13181e Corvus Black
#655f81 Daemonette Hide
#757657 Death Guard Green
#42453c Death Korps Drab
#54523b Deathworld Forest
#362e2c Dryad Bark
#6a2a3a Gal Vorbak Red
#a1a5a8 Grey Seer
#ae8e41 Hobgrot Hide
#1f333c Incubi Darkness
#98a385 Ionrach Skin
#c36a3e Jokaero Orange
#2a3d5b Kantor Blue
#68262a Khorne Red
#1a4647 Lupercal Green
#2d437c Macragge Blue
#4c565f Mechanicus Standard Grey
#831b1c Mephiston Red
#b29a6c Morghast Bone
#532e1e Mournfang Brown
#2c2340 Naggaroth Night
#282f41 Night Lords Blue
#013a31 Nocturne Green
#8f9a58 Orruk Flesh
#4f486a Phoenician Purple
#a3928a Rakarth Flesh
#a16549 Ratskin Flesh
#362c2a Rhinox Hide
#652536 Screamer Pink
#684f3b Steel Legion Drab
#274150 Stegadon Scale Green
#465572 The Fang
#473835 Thondia Brown
#006786 Thousand Sons Blue
#3f5548 Waaagh! Flesh
#d0c7b6 Wraithbone
#8b6443 XV-88
#9f8564 Zandri Dust
` },
  { type: 'Base', metallic: true, paints: `
#a77353 Balthasar Gold
#b0bdc6 Grey Knights Steel
#b2a79f Iron Hands Steel
#706e6b Iron Warriors
#969696 Leadbelcher
#edc169 Retributor Armour
#8d806f Runelord Brass
#d18a5e Screaming Bell
#62544f Warplock Bronze
` },
  { type: 'Layer', paints: `
#93979a Administratum Grey
#007886 Ahriman Blue
#384f83 Alaitoc Blue
#1b5086 Altdorf Guard Blue
#00b6b9 Baharroth Blue
#9e722b Balor Brown
#756858 Baneblade Brown
#674748 Bloodreaver Flesh
#aacde0 Blue Horror
#bc7555 Cadian Fleshtone
#4779aa Calgar Blue
#35484f Dark Reaper
#717574 Dawnstone
#a86838 Deathclaw Brown
#a492c6 Dechala Lilac
#aab8a1 Deepkin Flesh
#5f2519 Doombull Brown
#f7df7b Dorn Yellow
#707138 Elysian Green
#d76998 Emperor's Children
#484c4f Eshin Grey
#c12529 Evil Sunz Scarlet
#7ca4be Fenrisian Grey
#f88840 Fire Dragon Bright
#f8c02f Flash Gitz Yellow
#d5bc93 Flayed One Flesh
#eca9c8 Fulgrim Pink
#89d0c0 Gauss Blaster Green
#8157a3 Genestealer Purple
#725b55 Gorthor Brown
#4784ba Hoeth Blue
#086258 Kabalite Green
#a871a8 Kakophoni Purple
#9a8c72 Karak Stone
#cca473 Kislev Flesh
#83574c Knight-Questor Flesh
#bfbd80 Krieg Khaki
#556b54 Loren Forest
#37a2ce Lothern Blue
#f78f6a Lugganath Orange
#599938 Moot Green
#879476 Nurgling Green
#aaa472 Ogryn Camo
#ddd9d6 Pallid Wych Flesh
#fcd52f Phalanx Yellow
#c44b5a Pink Horror
#6485a8 Russ Grey
#e2d2b8 Screaming Skull
#688d57 Skarsnik Green
#44413c Skavenblight Dinge
#a15428 Skrag Brown
#8f839b Slaanesh Grey
#315e5b Sons of Horus Green
#276270 Sotek Green
#c55a50 Squig Orange
#6c655f Stormvermin Fur
#7c8b6e Straken Green
#21a784 Sybarite Green
#bb9662 Tallarn Sand
#b46a1f Tau Light Ochre
#006ead Teclis Blue
#008e9c Temple Guard Blue
#405b6c Thunderhawk Blue
#f46e39 Troll Slayer Orange
#973c37 Tuskgor Fur
#c4c9c5 Ulthuan Grey
#d49663 Ungor Flesh
#bfab88 Ushabti Bone
#3f5549 Vulkan Green
#42713d Warboss Green
#6a6786 Warpfiend Grey
#006930 Warpstone Glow
#a4183d Wazdakka Red
#ffffff White Scar
#db4e3a Wild Rider Red
#602227 Word Bearers Red
#3b2053 Xereus Purple
#fbb12e Yriel Yellow
#ae7929 Zamesi Desert
` },
  { type: 'Layer', metallic: true, paints: `
#ffc451 Auric Armour Gold
#a65d2c Brass Scorpion
#c3b2ac Canoptek Alloy
#846758 Castellax Bronze
#ce8d51 Fulgurite Copper
#c96b18 Gehenna's Gold
#ba885f Hashut Copper
#899092 Ironbreaker
#e1ba7f Liberator Gold
#c2c8cc Runefang Steel
#f4cb7a Skullcrusher Brass
#dadddf Stormhost Silver
#bb9f84 Sycorax Bronze
` },
  { type: 'Layer', retired: true, paints: `
#f9a976 Bestigor Flesh
` },
  { type: 'Shade', paints: `
#5b3e2b Agrax Earthshade
#6b5e2c Athonian Camoshade
#5b4b47 Berserker Bloodshade
#36753b Biel-Tan Green
#743847 Carroburg Crimson
#c38c29 Casandora Yellow
#376262 Coelia Greenshade
#3d4f56 Drakenhof Nightshade
#5a3869 Druchii Violet
#8f552f Fuegan Orange
#818c71 Kroak Green
#baa576 Mortarion Grime
#48403b Nuln Oil
#4a7c67 Poxwalker
#76472f Reikland Fleshshade
#9c5d34 Seraphim Sepia
#807c7a Soulblight Grey
#664a45 Targor Rageshade
#3f67a9 Tyran Blue
` },
  { type: 'Shade', retired: true, paints: `
#5b3e2b Agrax Earthshade Gloss
#856a67 Cryptek Armourshade Gloss
#48403b Nuln Oil Gloss
#76472f Reikland Fleshshade Gloss
` },
  { type: 'Contrast', paints: `
#227a6a Aeldari Emerald
#5db0a6 Aethermatic Blue
#907243 Aggaros Dunes
#006a83 Akhelian Green
#969c9a Apothecary White
#075085 Asurmen Blue
#ad242e Baal Red
#e6bf25 Bad Moon Yellow
#4e4b44 Basilicanum Grey
#282828 Black Legion
#171717 Black Templar
#910608 Blood Angels Red
#6f9690 Briar Queen Chill
#293172 Celestium Blue
#5d7054 Creed Camo
#503022 Cygor Brown
#00352c Dark Angels Green
#9f6347 Darkoath Flesh
#bd1a4a Doomfire Magenta
#b0a2af Dreadful Visage
#6a191f Flesh Tearers Red
#008abb Frostheart
#8e6554 Fyreslayer Flesh
#35281f Garaghak's Sewer
#7a3a14 Gore-Grunta Fur
#69868d Gryph-Charger Grey
#c34e28 Gryph-Hound Orange
#b1724f Guilliman Flesh
#779571 Gutrippa Flesh
#4cb76b Hexwraith Flame
#fcac17 Imperial Fist
#d9b026 Ironjawz Yellow
#eda325 Iyanden Yellow
#008742 Karandras Green
#18828f Kroxigor Scales
#001f3b Leviadon Blue
#2f1e40 Leviathan Purple
#442e76 Luxion Purple
#d94d29 Magmadroth Flame
#986e94 Magos Purple
#819734 Mantis Warriors Green
#646635 Militarum Green
#ba782f Nazdreg Yellow
#48777d Nighthaunt Gloom
#18532d Ork Flesh
#b6a555 Plaguebearer Flesh
#83b7c4 Pylar Glacier
#584839 Ratling Grime
#3f255a Shyish Purple
#4d2434 Sigvald Burgundy
#a07a47 Skeleton Horde
#8e5a24 Snakebite Leather
#5f7279 Space Wolves Grey
#0c4a69 Stormfiend
#309748 Striking Scorpion Green
#1a6b9b Talassar Blue
#006c67 Terradon Turquoise
#273b5e Ultramarines Blue
#780030 Volupus Pink
#00713d Warp Lightning
#403229 Wyldwood
` },
  { type: 'Dry', prefix: 'dry-', paints: `
#ac312a Astorath Red
#6f746d Dawnstone
#ebbe83 Eldar Flesh
#a2b8cf Etherium Blue
#935232 Golgfag Brown
#fff35f Hexos Palesun
#4e7db1 Hoeth Blue
#1090c1 Imrik Blue
#dfdeca Longbeard Grey
#b69fcd Lucius Lilac
#488e36 Niblet Green
#849b63 Nurgling Green
#ffffff Praxeti White
#f36e2d Ryza Rust
#59bfcd Skink Blue
#6084a8 Stormfang
#524b3b Sylvaneth Bark
#cabaa1 Terminatus Stone
#cdc586 Tyrant Skull
#bfbd80 Underhive Ash
#d7d3d2 Wrack White
` },
  { type: 'Dry', metallic: true, prefix: 'dry-', paints: `
#e1ba7f Golden Griffon
#dadddf Necron Compound
` },
  { type: 'Dry', retired: true, prefix: 'dry-', paints: `
#f3abca Changeling Pink
#4b90cf Chronus Blue
#7fc1a5 Hellion Green
#f69c82 Kindleflame
#8f839b Slaanesh Grey
#405b6c Thunderhawk Blue
#7e3331 Verminlord Hide
` },
  { type: 'Dry', metallic: true, retired: true, prefix: 'dry-', paints: `
#d6ac57 Sigmarite
` },
  { type: 'Technical', paints: `
#a39276 Agrellan Badland
#a39276 Agrellan Earth
#f3f3f3 Ardcoat Gloss Varnish
#e3d374 Armageddon Dust
#7b8081 Astrogranite
#600106 Blood For The Blood God
#f3f3f3 Contrast Medium
#f3f3f3 Lahmian Medium
#b86554 Martian Ironcrust
#b86554 Martian Ironearth
#72b39b Nihilakh Oxide
#9a8b26 Nurgle's Rot
#142758 Soulstone Blue
#8a2a1e Spiritstone Red
#6c4816 Stirland Mud
#f3f3f3 Stormshield Satin Varnish
#5aae3c Tesseract Glow
#373b24 Typhus Corrosion
#ffffff Valhallan Blizzard
#23513d Waystone Green
` },
  { type: 'Technical', prefix: 'air-', paints: `
#ffffff Air Caste Thinner
` },
  { type: 'Technical', retired: true, paints: `
#e8d36f Armageddon Dunes
#7b8081 Astrogranite Debris
#171314 Mordant Earth
#70490d Stirland Battlemire
` },
  { type: 'Air', prefix: 'air-', paints: `
#111111 Abaddon Black
#93979a Administratum Grey
#f67e88 Angron Red Clear
#de8f30 Averland Sunset
#756858 Baneblade Brown
#2e4241 Caliban Green
#73b1e1 Calth Blue Clear
#3a4235 Castellan Green
#13181e Corvus Black
#717574 Dawnstone
#54523b Deathworld Forest
#8f78af Eidolon Purple Clear
#777a43 Elysian Green
#c12529 Evil Sunz Scarlet
#7ca4be Fenrisian Grey
#f8c02f Flash Gitz Yellow
#2a3d5b Kantor Blue
#68262a Khorne Red
#cca473 Kislev Flesh
#37a2ce Lothern Blue
#2d437c Macragge Blue
#4c565f Mechanicus Standard Grey
#831b1c Mephiston Red
#599938 Moot Green
#6b9271 Mortarion Green Clear
#532e1e Mournfang Brown
#282f41 Night Lords Blue
#aaa472 Ogryn Camo
#fcd52f Phalanx Yellow
#4f486a Phoenician Purple
#6485a8 Russ Grey
#008e9c Temple Guard Blue
#465572 The Fang
#f46e39 Troll Slayer Orange
#c9ba9d Typhon Ash
#c4c9c5 Ulthuan Grey
#bfab88 Ushabti Bone
#ffffff White Scar
#9f8564 Zandri Dust
` },
  { type: 'Air', metallic: true, prefix: 'air-', paints: `
#a77353 Balthasar Gold
#b0bdc6 Grey Knights Steel
#969696 Leadbelcher
#c2c8cc Runefang Steel
#e88f47 Thallax Gold
` },
  { type: 'Air', retired: true, prefix: 'air-', paints: `
#9e722b Balor Brown
#13598d Caledor Sky
#4779aa Calgar Blue
#4f356c Chemos Purple
#42453c Death Korps Drab
#a86838 Deathclaw Brown
#1c1c1b Deathshroud Clear
#362e2c Dryad Bark
#6a2a3a Gal Vorbak Red
#8157a3 Genestealer Purple
#a871a8 Kakophoni Purple
#9a8c72 Karak Stone
#1a4647 Lupercal Green
#013a31 Nocturne Green
#ed8022 Pyroclast Orange Clear
#ffe32f Sigismund Yellow Clear
#315e5b Sons of Horus Green
#684f3b Steel Legion Drab
#7c8b6e Straken Green
#21a784 Sybarite Green
#bb9662 Tallarn Sand
#b46a1f Tau Light Ochre
#c8b79d Terminatus Stone
#973c37 Tuskgor Fur
#3f5549 Vulkan Green
#42713d Warboss Green
#602227 Word Bearers Red
#8b6443 XV-88
` },
  { type: 'Air', metallic: true, retired: true, prefix: 'air-', paints: `
#846758 Castellax Bronze
#b2a79f Iron Hands Steel
#899092 Ironbreaker
#eac58f Relictor Gold
#ce8d51 Valdor Gold
` },
  { type: 'Spray', prefix: 'spray-', paints: `
#000000 Chaos Black
#757657 Death Guard Green
#a1a5a8 Grey Seer
#2d437c Macragge Blue
#4c565f Mechanicus Standard Grey
#831b1c Mephiston Red
#ffffff White Scar
#d0c7b6 Wraithbone
#9f8564 Zandri Dust
` },
  { type: 'Spray', metallic: true, prefix: 'spray-', paints: `
#868686 Leadbelcher
#edc169 Retributor Armour
` },
  { type: 'Spray', retired: true, prefix: 'spray-', paints: `
#c3c7ca Corax White
#fafafa Munitorum Varnish
` },
  { type: 'Glaze', retired: true, paints: `
#f37355 Bloodletter
#2f9ad6 Guilliman Blue
#fff56b Lamenters Yellow
#6dc066 Waywatcher Green
` },
  { type: 'Classic', retired: true, prefix: 'old-', paints: `
#4a4c58 Adeptus Battlegrey
#93abaf Astronomicon Grey
#fff200 Bad Moon Yellow
#7b4a39 Bestial Brown
#a9d171 Bilious Green
#e65925 Blazing Orange
#eed5ac Bleached Bone
#d2223e Blood Red
#ec9a36 Bronzed Flesh
#b89142 Bubonic Brown
#7a4231 Calthan Brown
#878d52 Camo Green
#455440 Catachan Green
#111111 Chaos Black
#463f39 Charadon Granite
#808285 Codex Grey
#9a8c7b Commando Khaki
#153324 Dark Angels Green
#683b31 Dark Flesh
#9c8855 Desert Yellow
#b8aca0 Dheneb Stone
#da9382 Dwarf Flesh
#edae74 Elf Flesh
#0071b7 Enchanted Blue
#2c4363 Fenrys Grey
#f47920 Fiery Orange
#898c8c Fortress Grey
#c3c6cd Ghostly Grey
#3d9353 Goblin Green
#ffc20e Golden Yellow
#665238 Graveyard Earth
#7e6930 Gretchin Green
#008194 Hawk Turquoise
#54496b Hormagaunt Purple
#0098c1 Ice Blue
#562f7e Imperial Purple
#ad852e Iyanden Darksun
#069b7d Jade Green
#73614d Khemri Brown
#48563c Knarloc Green
#9b8c7b Kommando Khaki
#d88e2d Leprous Brown
#4b264d Liche Purple
#8bb9dd Lightning Bolt Blue
#b94023 Macharius Solar Orange
#a82014 Mechrite Red
#302b41 Midnight Blue
#244882 Mordian Blue
#412a7a Nauseating Blue
#1a213d Necron Abyss
#26372d Orkhide Shade
#eec8c7 Pallid Flesh
#9d2b3f Red Gore
#003f70 Regal Blue
#b8c39e Rotting Flesh
#90263d Scab Red
#006063 Scaly Green
#5a422f Scorched Brown
#65b345 Scorpion Green
#106993 Shadow Grey
#ffffff Skull White
#8c6c40 Snakebite Leather
#006f45 Snot Green
#91bfdc Space Wolves Grey
#27357e Storm Blue
#ffd400 Sunburst Yellow
#b27b67 Tallarn Flesh
#a95c3e Tanned Flesh
#a06e3b Tausept Ochre
#dc9dc6 Tentacle Pink
#793721 Terracotta
#0066b3 Ultramarines Blue
#843910 Vermin Brown
#904f2e Vermin Fur
#82c59c Vile Green
#ce8b3c Vomit Brown
#8a1f4c Warlock Purple
` },
  { type: 'Classic', metallic: true, retired: true, prefix: 'old-', paints: `
#73372d Beaten Copper
#888789 Boltgun Metal
#966747 Brazen Brass
#e0c068 Burnished Gold
#8e8c91 Chainmail
#a26840 Dwarf Bronze
#b7bec5 Mithril Silver
#efb736 Shining Gold
#473f39 Tin Bitz
` },
  { type: 'Shade', retired: true, prefix: 'old-', paints: `
#273e51 Asurmen Blue Wash
#630808 Baal Red Wash
#000000 Badab Black Wash
#000000 Black Ink
#108473 Dark Green Ink
#393121 Devlan Mud Wash
#843910 Gryphonne Sepia Wash
#842994 Leviathan Purple Wash
#de007b Magenta Ink
#ce8c42 Ogryn Flesh Wash
#842994 Purple Ink
` },
]);
