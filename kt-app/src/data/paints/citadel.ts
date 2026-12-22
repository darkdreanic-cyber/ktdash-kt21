// Citadel Colour. The colours are the swatches of Games Workshop's shop (December 2026); metallics, gems and paints no longer
// sold come from the open miniature-paints database (MIT, see NOTICE.md). Shades show their strongest tone. The first
// Contrast paints are halfway between the shop's thin swatch and the paint in the pot, which is how they look on a model.
// "Classic" are the paints sold before 2012, under the names older painting guides use.
import { defineRange } from './define.ts';

export const CITADEL = defineRange('citadel', 'Games Workshop', 'Citadel Colour', 'Citadel', [
  { type: 'Base', paints: `
#000000 Abaddon Black
#f3b733 Averland Sunset
#430f25 Barak-Nar Burgundy
#7c4b44 Bugman's Glow
#426698 Caledor Sky
#103c18 Caliban Green
#2b4717 Castellan Green
#442825 Catachan Fleshtone
#8fa3a4 Celestra Grey
#ffffff Corax White
#171314 Corvus Black
#655f81 Daemonette Hide
#6f7750 Death Guard Green
#3f4539 Death Korps Drab
#55622d Deathworld Forest
#2b2a25 Dryad Bark
#612e3d Gal Vorbak Red
#a1a5a8 Grey Seer
#9c8132 Hobgrot Hide
#112e32 Incubi Darkness
#98a385 Ionrach Skin
#af300d Jokaero Orange
#09134e Kantor Blue
#5f0004 Khorne Red
#0a2c2b Lupercal Green
#1f3d7b Macragge Blue
#3a4849 Mechanicus Standard Grey
#8e020f Mephiston Red
#bda976 Morghast Bone
#440d08 Mournfang Brown
#3b2b50 Naggaroth Night
#0f2b5b Night Lords Blue
#1a2a29 Nocturne Green
#93c27a Orruk Flesh
#410052 Phoenician Purple
#9b998d Rakarth Flesh
#a16549 Ratskin Flesh
#432f30 Rhinox Hide
#720944 Screamer Pink
#574e2f Steel Legion Drab
#19465d Stegadon Scale Green
#455b70 The Fang
#502f2a Thondia Brown
#1d506f Thousand Sons Blue
#163a36 Waaagh! Flesh
#dad1b4 Wraithbone
#674716 XV-88
#958e58 Zandri Dust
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
#b36e4f Warplock Bronze
` },
  { type: 'Layer', paints: `
#999c95 Administratum Grey
#297189 Ahriman Blue
#384f83 Alaitoc Blue
#354694 Altdorf Guard Blue
#6abec9 Baharroth Blue
#835313 Balor Brown
#8d7c6a Baneblade Brown
#674748 Bloodreaver Flesh
#a3b5cd Blue Horror
#bc7555 Cadian Fleshtone
#32497d Calgar Blue
#394d4c Dark Reaper
#6a6f68 Dawnstone
#a76252 Deathclaw Brown
#b498c9 Dechala Lilac
#aab8a1 Deepkin Flesh
#520006 Doombull Brown
#fcf566 Dorn Yellow
#6d8c3e Elysian Green
#ae3d71 Emperor's Children
#484c4f Eshin Grey
#b50519 Evil Sunz Scarlet
#7594b1 Fenrisian Grey
#eb8554 Fire Dragon Bright
#fcf334 Flash Gitz Yellow
#eac388 Flayed One Flesh
#eca9c8 Fulgrim Pink
#89c1a6 Gauss Blaster Green
#7458a3 Genestealer Purple
#5d4640 Gorthor Brown
#5579ad Hoeth Blue
#2f8963 Kabalite Green
#8669ac Kakophoni Purple
#b2945e Karak Stone
#cca473 Kislev Flesh
#946464 Knight-Questor Flesh
#bbba81 Krieg Khaki
#4c6c29 Loren Forest
#4a9ccb Lothern Blue
#ec9a84 Lugganath Orange
#54b04b Moot Green
#809761 Nurgling Green
#98a64f Ogryn Camo
#cacdbc Pallid Wych Flesh
#f9e232 Phalanx Yellow
#8e2657 Pink Horror
#557085 Russ Grey
#bac09c Screaming Skull
#608f6b Skarsnik Green
#44413c Skavenblight Dinge
#844711 Skrag Brown
#8b8893 Slaanesh Grey
#1b545d Sons of Horus Green
#276270 Sotek Green
#9f4a43 Squig Orange
#6c655f Stormvermin Fur
#5d8026 Straken Green
#17a166 Sybarite Green
#9b731b Tallarn Sand
#b46a1f Tau Light Ochre
#4879be Teclis Blue
#419588 Temple Guard Blue
#436a71 Thunderhawk Blue
#e5692d Troll Slayer Orange
#7f3033 Tuskgor Fur
#c8ddd6 Ulthuan Grey
#cba463 Ungor Flesh
#a9a075 Ushabti Bone
#2d3f33 Vulkan Green
#407e59 Warboss Green
#66656d Warpfiend Grey
#28702e Warpstone Glow
#7f0009 Wazdakka Red
#ffffff White Scar
#dc2623 Wild Rider Red
#5b0007 Word Bearers Red
#451159 Xereus Purple
#f9d930 Yriel Yellow
#c19630 Zamesi Desert
` },
  { type: 'Layer', metallic: true, paints: `
#ffc451 Auric Armour Gold
#a65d2c Brass Scorpion
#c3b2ac Canoptek Alloy
#c68351 Castellax Bronze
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
#d08951 Bestigor Flesh
` },
  { type: 'Shade', paints: `
#46462e Agrax Earthshade
#4a672d Athonian Camoshade
#922344 Berserker Bloodshade
#1a774b Biel-Tan Green
#85235e Carroburg Crimson
#b59231 Casandora Yellow
#196660 Coelia Greenshade
#1b507a Drakenhof Nightshade
#60346d Druchii Violet
#8f552f Fuegan Orange
#649373 Kroak Green
#858018 Mortarion Grime
#414149 Nuln Oil
#4a7a7e Poxwalker
#8e362c Reikland Fleshshade
#9c5d34 Seraphim Sepia
#867a84 Soulblight Grey
#5e4a63 Targor Rageshade
#1b6e9a Tyran Blue
` },
  { type: 'Shade', retired: true, paints: `
#b4aa9e Agrax Earthshade Gloss
#856a67 Cryptek Armourshade Gloss
#b3afae Nuln Oil Gloss
#c2a896 Reikland Fleshshade Gloss
` },
  { type: 'Contrast', paints: `
#227a6a Aeldari Emerald
#0e7d8d Aethermatic Blue
#a08e58 Aggaros Dunes
#006a83 Akhelian Green
#cadce9 Apothecary White
#1975a4 Asurmen Blue
#ad2e39 Baal Red
#c3b21a Bad Moon Yellow
#595b5c Basilicanum Grey
#282828 Black Legion
#171717 Black Templar
#910608 Blood Angels Red
#6f99a5 Briar Queen Chill
#2e5986 Celestium Blue
#0a7049 Creed Camo
#563230 Cygor Brown
#00352c Dark Angels Green
#b87a6f Darkoath Flesh
#b7197a Doomfire Magenta
#b0a2af Dreadful Visage
#720e0c Flesh Tearers Red
#244b5c Frostheart
#7e5a42 Fyreslayer Flesh
#7e5f29 Garaghak's Sewer
#7a3a14 Gore-Grunta Fur
#6097b2 Gryph-Charger Grey
#c34e28 Gryph-Hound Orange
#b87064 Guilliman Flesh
#779571 Gutrippa Flesh
#26944d Hexwraith Flame
#fcac17 Imperial Fist
#c2a24f Ironjawz Yellow
#eda325 Iyanden Yellow
#188e54 Karandras Green
#18828f Kroxigor Scales
#001f3b Leviadon Blue
#1f1f5b Leviathan Purple
#4b2c72 Luxion Purple
#d94d29 Magmadroth Flame
#986e94 Magos Purple
#78934c Mantis Warriors Green
#7e8831 Militarum Green
#a4720a Nazdreg Yellow
#48777d Nighthaunt Gloom
#60925f Ork Flesh
#9ea966 Plaguebearer Flesh
#5998b9 Pylar Glacier
#7f7573 Ratling Grime
#3f255a Shyish Purple
#771c59 Sigvald Burgundy
#c8ba94 Skeleton Horde
#8e5a24 Snakebite Leather
#49708e Space Wolves Grey
#1a617f Stormfiend
#229659 Striking Scorpion Green
#005f9e Talassar Blue
#007687 Terradon Turquoise
#173668 Ultramarines Blue
#780030 Volupus Pink
#008042 Warp Lightning
#533b36 Wyldwood
` },
  { type: 'Dry', prefix: 'dry-', paints: `
#a9311e Astorath Red
#697068 Dawnstone
#e8c07f Eldar Flesh
#9eb5ce Etherium Blue
#8f502a Golgfag Brown
#fff55a Hexos Palesun
#4c78af Hoeth Blue
#208abf Imrik Blue
#dbdcc6 Longbeard Grey
#b598c9 Lucius Lilac
#378c35 Niblet Green
#7e975e Nurgling Green
#ffffff Praxeti White
#f16c23 Ryza Rust
#54bdca Skink Blue
#5a7fa3 Stormfang
#4e483b Sylvaneth Bark
#c8b79d Terminatus Stone
#c8c483 Tyrant Skull
#bcbb7e Underhive Ash
#d3d0cf Wrack White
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
#8b8893 Slaanesh Grey
#396a70 Thunderhawk Blue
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
#9d9d9d Astrogranite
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
#9d9d9d Astrogranite Debris
#171314 Mordant Earth
#70490d Stirland Battlemire
` },
  { type: 'Air', prefix: 'air-', paints: `
#000000 Abaddon Black
#9da49d Administratum Grey
#f67e88 Angron Red Clear
#f3b733 Averland Sunset
#917e6d Baneblade Brown
#00401e Caliban Green
#0097dc Calth Blue Clear
#2b4717 Castellan Green
#171314 Corvus Black
#6a6f68 Dawnstone
#55622d Deathworld Forest
#775ba6 Eidolon Purple Clear
#6d8c3e Elysian Green
#b50519 Evil Sunz Scarlet
#7594b1 Fenrisian Grey
#fff301 Flash Gitz Yellow
#09134e Kantor Blue
#5f0004 Khorne Red
#cca473 Kislev Flesh
#4a9ccb Lothern Blue
#0e407d Macragge Blue
#3a4849 Mechanicus Standard Grey
#8e020f Mephiston Red
#54b04b Moot Green
#40a970 Mortarion Green Clear
#440d08 Mournfang Brown
#003463 Night Lords Blue
#98a64f Ogryn Camo
#f9e232 Phalanx Yellow
#420258 Phoenician Purple
#557085 Russ Grey
#419588 Temple Guard Blue
#455b70 The Fang
#e5692d Troll Slayer Orange
#e7d8c3 Typhon Ash
#c8ddd6 Ulthuan Grey
#a9a075 Ushabti Bone
#ffffff White Scar
#958e58 Zandri Dust
` },
  { type: 'Air', metallic: true, prefix: 'air-', paints: `
#a77353 Balthasar Gold
#b0bdc6 Grey Knights Steel
#969696 Leadbelcher
#c2c8cc Runefang Steel
#e88f47 Thallax Gold
` },
  { type: 'Air', retired: true, prefix: 'air-', paints: `
#875408 Balor Brown
#366699 Caledor Sky
#2a497f Calgar Blue
#4f356c Chemos Purple
#3d4539 Death Korps Drab
#af634f Deathclaw Brown
#1c1c1b Deathshroud Clear
#2b2a24 Dryad Bark
#4b213c Gal Vorbak Red
#7658a5 Genestealer Purple
#8869ae Kakophoni Purple
#b7945c Karak Stone
#002c2b Lupercal Green
#162a29 Nocturne Green
#ed8022 Pyroclast Orange Clear
#ffe32f Sigismund Yellow Clear
#00545e Sons of Horus Green
#584e2d Steel Legion Drab
#597f1c Straken Green
#17a166 Sybarite Green
#a07409 Tallarn Sand
#bc6b10 Tau Light Ochre
#c8b79d Terminatus Stone
#863231 Tuskgor Fur
#223c2e Vulkan Green
#317e57 Warboss Green
#620104 Word Bearers Red
#6c4811 XV-88
` },
  { type: 'Air', metallic: true, retired: true, prefix: 'air-', paints: `
#c68351 Castellax Bronze
#b2a79f Iron Hands Steel
#899092 Ironbreaker
#eac58f Relictor Gold
#ce8d51 Valdor Gold
` },
  { type: 'Spray', prefix: 'spray-', paints: `
#000000 Chaos Black
#556229 Death Guard Green
#a2a5a7 Grey Seer
#0f3d7c Macragge Blue
#39484a Mechanicus Standard Grey
#960c09 Mephiston Red
#ffffff White Scar
#dbd1b2 Wraithbone
#988e56 Zandri Dust
` },
  { type: 'Spray', metallic: true, prefix: 'spray-', paints: `
#868686 Leadbelcher
#edc06a Retributor Armour
` },
  { type: 'Spray', retired: true, prefix: 'spray-', paints: `
#ffffff Corax White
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
#001522 Chaos Black
#463f39 Charadon Granite
#808285 Codex Grey
#9a8c7b Commando Khaki
#19553c Dark Angels Green
#683b31 Dark Flesh
#9c8855 Desert Yellow
#b8aca0 Dheneb Stone
#da9382 Dwarf Flesh
#edae74 Elf Flesh
#0071b7 Enchanted Blue
#2c4363 Fenrys Grey
#f47920 Fiery Orange
#bcbdc0 Fortress Grey
#c3c6cd Ghostly Grey
#3d9353 Goblin Green
#ffc20e Golden Yellow
#665238 Graveyard Earth
#7e6930 Gretchin Green
#008194 Hawk Turquoise
#54496b Hormagaunt Purple
#81d3eb Ice Blue
#562f7e Imperial Purple
#ad852e Iyanden Darksun
#069b7d Jade Green
#73614d Khemri Brown
#48563c Knarloc Green
#9b8c7b Kommando Khaki
#d88e2d Leprous Brown
#2c2d8b Liche Purple
#8bb9dd Lightning Bolt Blue
#b94023 Macharius Solar Orange
#a82014 Mechrite Red
#002561 Midnight Blue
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
#a43e8b Warlock Purple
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
