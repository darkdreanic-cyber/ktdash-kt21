// Citadel Colour (sources: NOTICE.md). Most paints still sold have the colour of Games Workshop's 2026 chart, which is closer to
// measured paint than the swatches of its shop. The shop's are used for what the chart lacks and where they are the closer ones;
// of the first Contrast paints, those kept are halfway between the shop's thin swatch and the pot. Shades have the hue of the chart
// and the depth of the shop's strongest tone. An air or spray paint follows its pot. The chart readings of Flash Gitz and Yriel
// Yellow are swapped; here they are the right way round. Metallics (but for Warplock and Castellax Bronze), gems and paints no longer
// sold come from the open miniature-paints database, six old ones from measurements.
// "Classic" are the paints sold before 2012, under the names older painting guides use.
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const CITADEL = defineRange('citadel', 'Games Workshop', 'Citadel Colour', 'Citadel', [
  { type: 'Base', paints: `
#1a1919 Abaddon Black
#d28b38 Averland Sunset
#422834 Barak-Nar Burgundy
#93625c Bugman's Glow
#235a99 Caledor Sky
#2b403d Caliban Green
#3f4436 Castellan Green
#48302c Catachan Fleshtone
#93a3a5 Celestra Grey
#bec2c6 Corax White
#1c2025 Corvus Black
#605977 Daemonette Hide
#727355 Death Guard Green
#40413a Death Korps Drab
#59563d Deathworld Forest
#3f3634 Dryad Bark
#5f2b35 Gal Vorbak Red
#a0a4a6 Grey Seer
#a6874a Hobgrot Hide
#21343b Incubi Darkness
#9ea287 Ionrach Skin
#c26a44 Jokaero Orange
#27354e Kantor Blue
#6f2e31 Khorne Red
#214446 Lupercal Green
#31437b Macragge Blue
#4e5760 Mechanicus Standard Grey
#942e2a Mephiston Red
#b89f7a Morghast Bone
#5d3a2a Mournfang Brown
#2d2540 Naggaroth Night
#22293a Night Lords Blue
#1c342f Nocturne Green
#8a9659 Orruk Flesh
#493f61 Phoenician Purple
#9d8c83 Rakarth Flesh
#ad6648 Ratskin Flesh
#312524 Rhinox Hide
#6a2c3d Screamer Pink
#6f5846 Steel Legion Drab
#2b414e Stegadon Scale Green
#44526e The Fang
#453732 Thondia Brown
#1a6184 Thousand Sons Blue
#41574a Waaagh! Flesh
#cec5b4 Wraithbone
#886446 XV-88
#a08566 Zandri Dust
` },
  { type: 'Base', metallic: true, paints: `
#885344 Balthasar Gold
#8fa3b2 Grey Knights Steel
#8d8d8c Iron Hands Steel
#504e4d Iron Warriors
#787776 Leadbelcher
#c2833a Retributor Armour
#a3836f Runelord Brass
#94442a Screaming Bell
#261717 Warplock Bronze
` },
  { type: 'Layer', paints: `
#909497 Administratum Grey
#197588 Ahriman Blue
#335281 Alaitoc Blue
#2e508a Altdorf Guard Blue
#31b7c4 Baharroth Blue
#a0702f Balor Brown
#7b6b5d Baneblade Brown
#644443 Bloodreaver Flesh
#a0c2d9 Blue Horror
#b6765d Cadian Fleshtone
#5179b9 Calgar Blue
#394951 Dark Reaper
#6b7074 Dawnstone
#ab653e Deathclaw Brown
#aa97d0 Dechala Lilac
#b1bba8 Deepkin Flesh
#5c281f Doombull Brown
#f5dd85 Dorn Yellow
#73733c Elysian Green
#e06b9d Emperor's Children
#45484c Eshin Grey
#c23332 Evil Sunz Scarlet
#7193ac Fenrisian Grey
#f47c39 Fire Dragon Bright
#f6bd2a Flash Gitz Yellow
#d3bb98 Flayed One Flesh
#edacd4 Fulgrim Pink
#87d3bf Gauss Blaster Green
#8059a0 Genestealer Purple
#6f554e Gorthor Brown
#3a77b2 Hoeth Blue
#175e55 Kabalite Green
#a373a7 Kakophoni Purple
#9a8972 Karak Stone
#ca9c73 Kislev Flesh
#80584f Knight-Questor Flesh
#b6b37f Krieg Khaki
#54644d Loren Forest
#449fca Lothern Blue
#f6916c Lugganath Orange
#619c3c Moot Green
#88916c Nurgling Green
#a69c67 Ogryn Camo
#d8d0cb Pallid Wych Flesh
#fad435 Phalanx Yellow
#c3515e Pink Horror
#5f7b99 Russ Grey
#dbcaaf Screaming Skull
#71935b Skarsnik Green
#464544 Skavenblight Dinge
#9d522f Skrag Brown
#8e839c Slaanesh Grey
#3a5f60 Sons of Horus Green
#266475 Sotek Green
#c15d53 Squig Orange
#68645f Stormvermin Fur
#778161 Straken Green
#309f7e Sybarite Green
#8d7457 Tallarn Sand
#bd7639 Tau Light Ochre
#1f77b7 Teclis Blue
#1894aa Temple Guard Blue
#405a6a Thunderhawk Blue
#ed612f Troll Slayer Orange
#99473e Tuskgor Fur
#c4cac9 Ulthuan Grey
#d8975e Ungor Flesh
#c0ab87 Ushabti Bone
#394a3f Vulkan Green
#4c7546 Warboss Green
#6d6782 Warpfiend Grey
#176c37 Warpstone Glow
#ac3546 Wazdakka Red
#f5f6f7 White Scar
#de4d3d Wild Rider Red
#6f2c2c Word Bearers Red
#442c56 Xereus Purple
#f7aa2a Yriel Yellow
#b1803d Zamesi Desert
` },
  { type: 'Layer', metallic: true, paints: `
#c08c38 Auric Armour Gold
#a96446 Brass Scorpion
#c3ae9d Canoptek Alloy
#654635 Castellax Bronze
#c77c47 Fulgurite Copper
#a25a20 Gehenna's Gold
#b06b3f Hashut Copper
#96979a Ironbreaker
#b18d5e Liberator Gold
#a1a6ac Runefang Steel
#c58640 Skullcrusher Brass
#b0b5ba Stormhost Silver
#ab7e6c Sycorax Bronze
` },
  { type: 'Layer', retired: true, paints: `
#e7935d Bestigor Flesh
` },
  { type: 'Shade', paints: `
#48342b #bd9a82>#241917 Agrax Earthshade
#5e4d2c #ccc196>#55442e Athonian Camoshade
#613630 #cdaaa3>#5d3732 Berserker Bloodshade
#3d7741 #abd9b1>#346538 Biel-Tan Green
#4f222b #cb93a3>#452429 Carroburg Crimson
#e57b1a #f8cb75>#dd6f27 Casandora Yellow
#305150 #a2c8c8>#2a4342 Coelia Greenshade
#323d46 #9db0bd>#272c33 Drakenhof Nightshade
#603962 #ceb1d4>#553555 Druchii Violet
#dd5927 #fabd99>#d4532b Fuegan Orange
#6b724c #ced7b5>#555a3b Kroak Green
#ba9868 #ede1ca>#a57e4c Mortarion Grime
#625956 #c8c3c0>#4d4341 Nuln Oil
#396350 #a7cfc0>#305141 Poxwalker
#975c44 #e8c2ac>#844936 Reikland Fleshshade
#b26d3f #eecdaa>#a15933 Seraphim Sepia
#847e7d #d5d3d2>#746f6f Soulblight Grey
#5e4746 #d0b8bb>#3f2c2a Targor Rageshade
#3b5fb7 #abcbef>#324eac Tyran Blue
` },
  { type: 'Shade', retired: true, paints: `
#816051 #dbc1b3>#6a4a3c Agrax Earthshade Gloss
#382720 #9f7461>#191311 Cryptek Armourshade Gloss
#6c5f5b #c9c0bd>#584b46 Nuln Oil Gloss
#9d5d47 #eec3ae>#854430 Reikland Fleshshade Gloss
` },
  { type: 'Contrast', paints: `
#238a71 #2dcdaa>#10302b Aeldari Emerald
#6ac7bf #abefec>#239a8b Aethermatic Blue
#a0804b #cfb579>#3e2c1f Aggaros Dunes
#186e84 #2795af>#0d1417 Akhelian Green
#a1a8a6 #ccd2d3>#606565 Apothecary White
#1c65a3 #289fdb>#242c61 Asurmen Blue
#c42a2d #e83230>#a92723 Baal Red
#f2c424 #fed225>#fcb120 Bad Moon Yellow
#615d5b #9d999d>#1e1b1c Basilicanum Grey
#363535 #524f4e>#181617 Black Legion
#2e3131 #616d6d>#010001 Black Templar
#a61d19 #e1322b>#4e1418 Blood Angels Red
#77a4a1 #a9d1d0>#588a8c Briar Queen Chill
#363e8d #4c65cb>#211c48 Celestium Blue
#5f7656 #799d6a>#2e322c Creed Camo
#46322b #554644>#010000 Cygor Brown
#193f38 #325e4f>#04090b Dark Angels Green
#af7457 #dcb293>#69372b Darkoath Flesh
#c92244 #e72a53>#9f251f Doomfire Magenta
#b5a8b2 #d7d6d9>#6a555e Dreadful Visage
#812228 #c7313a>#26080b Flesh Tearers Red
#1a90bd #31c2e1>#264e75 Frostheart
#a06953 #cf8c6e>#452a25 Fyreslayer Flesh
#48362b #7e5a44>#100a08 Garaghak's Sewer
#854224 #b9623e>#331f1b Gore-Grunta Fur
#79959a #afc8ca>#3c4a4c Gryph-Charger Grey
#cd4e24 #ed6a2c>#722018 Gryph-Hound Orange
#b67657 #daa185>#5e3429 Guilliman Flesh
#879c69 #bec886>#566637 Gutrippa Flesh
#60d17d #adfbbf>#259436 Hexwraith Flame
#fcb11c #fdbf22>#fb981b Imperial Fist
#e4ba31 #f0cb3e>#e29129 Ironjawz Yellow
#f1a626 #f9bf30>#da561f Iyanden Yellow
#1d9842 #4dd95f>#1d4d2c Karandras Green
#1f8a95 #29b6be>#163a3f Kroxigor Scales
#1a2a42 #3a455f>#06060a Leviadon Blue
#301e3d #46295a>#0a030a Leviathan Purple
#58398e #8b5ccb>#2d1a44 Luxion Purple
#e74620 #fb4418>#dd2a14 Magmadroth Flame
#a8789c #d6b1cc>#733756 Magos Purple
#899f38 #b8c641>#435b32 Mantis Warriors Green
#696d41 #8a935d>#313229 Militarum Green
#be7634 #db9133>#6c3121 Nazdreg Yellow
#538086 #7cacb0>#3f575f Nighthaunt Gloom
#236437 #3a9a50>#112319 Ork Flesh
#beaa5d #e1d696>#745531 Plaguebearer Flesh
#a5ced9 #d7ebf1>#4dbbdc Pylar Glacier
#5d5145 #8b8376>#0a0808 Ratling Grime
#4e3767 #735990>#000000 Shyish Purple
#5b2332 #8a2a4d>#120304 Sigvald Burgundy
#b68f5b #e5ca9d>#7b4b2a Skeleton Horde
#96622d #cb9046>#271d18 Snakebite Leather
#72858f #b3c6d1>#444b58 Space Wolves Grey
#1b4f6c #29769d>#0a1a2f Stormfiend
#48a63a #92d832>#22702c Striking Scorpion Green
#2b95d9 #2ebaec>#2b3585 Talassar Blue
#186b69 #2e9394>#131b1d Terradon Turquoise
#33476b #4d6d9a>#1b1d29 Ultramarines Blue
#831f3f #b84b76>#150304 Volupus Pink
#168240 #29b854>#11341c Warp Lightning
#45342d #6f5248>#110c0b Wyldwood
` },
  { type: 'Dry', prefix: 'dry-', paints: `
#b63127 Astorath Red
#696f6f Dawnstone
#e2b68c Eldar Flesh
#a3bed6 Etherium Blue
#8f5132 Golgfag Brown
#f9e679 Hexos Palesun
#3f73ad Hoeth Blue
#2287c2 Imrik Blue
#b5b3bc Longbeard Grey
#b49ed3 Lucius Lilac
#478a2c Niblet Green
#84935f Nurgling Green
#f8f9f9 Praxeti White
#ed5e24 Ryza Rust
#50bccf Skink Blue
#6480a2 Stormfang
#635347 Sylvaneth Bark
#d6c7b2 Terminatus Stone
#cbbc8a Tyrant Skull
#bcba7e Underhive Ash
#dcdad6 Wrack White
` },
  { type: 'Dry', metallic: true, prefix: 'dry-', paints: `
#c2a174 Golden Griffon
#a2abb3 Necron Compound
` },
  { type: 'Dry', retired: true, prefix: 'dry-', paints: `
#e9a5ce Changeling Pink
#5a89c7 Chronus Blue
#82c8ae Hellion Green
#f99a79 Kindleflame
#8e839c Slaanesh Grey
#405a6a Thunderhawk Blue
#723531 Verminlord Hide
` },
  { type: 'Dry', metallic: true, retired: true, prefix: 'dry-', paints: `
#a98237 Sigmarite
` },
  { type: 'Technical', paints: `
#694f41 Agrellan Badland
#7d6659 Agrellan Earth
#f3f3f3 Ardcoat Gloss Varnish
#725f3d Armageddon Dust
#4b5259 Astrogranite
#9c2620 Blood For The Blood God
#f3f3f3 Contrast Medium
#f3f3f3 Lahmian Medium
#783f38 Martian Ironcrust
#7a3f38 Martian Ironearth
#5bbaa3 Nihilakh Oxide
#9a8b26 Nurgle's Rot
#2e7aca Soulstone Blue
#e53220 Spiritstone Red
#392f2f Stirland Mud
#f3f3f3 Stormshield Satin Varnish
#a1dc47 Tesseract Glow
#664c42 Typhus Corrosion
#ffffff Valhallan Blizzard
#238c54 Waystone Green
` },
  { type: 'Technical', prefix: 'air-', paints: `
#ffffff Air Caste Thinner
` },
  { type: 'Technical', retired: true, paints: `
#705d3b Armageddon Dunes
#404548 Astrogranite Debris
#030303 Mordant Earth
#3e312f Stirland Battlemire
` },
  { type: 'Air', prefix: 'air-', paints: `
#1a1919 Abaddon Black
#909497 Administratum Grey
#e74d49 #f18483>#bf2816 Angron Red Clear
#d28b38 Averland Sunset
#7b6b5d Baneblade Brown
#2b403d Caliban Green
#348cc6 #5cc6e8>#263778 Calth Blue Clear
#3f4436 Castellan Green
#1c2025 Corvus Black
#6b7074 Dawnstone
#59563d Deathworld Forest
#8f61ac #be9fd8>#270a35 Eidolon Purple Clear
#777741 Elysian Green
#c23332 Evil Sunz Scarlet
#7193ac Fenrisian Grey
#f6bd2a Flash Gitz Yellow
#27354e Kantor Blue
#6f2e31 Khorne Red
#ca9c73 Kislev Flesh
#449fca Lothern Blue
#31437b Macragge Blue
#4e5760 Mechanicus Standard Grey
#942e2a Mephiston Red
#619c3c Moot Green
#539960 #a1dab0>#103616 Mortarion Green Clear
#5d3a2a Mournfang Brown
#22293a Night Lords Blue
#a69c67 Ogryn Camo
#fad435 Phalanx Yellow
#493f61 Phoenician Purple
#5f7b99 Russ Grey
#1894aa Temple Guard Blue
#44526e The Fang
#ed612f Troll Slayer Orange
#d7c6a9 Typhon Ash
#c4cac9 Ulthuan Grey
#c0ab87 Ushabti Bone
#f5f6f7 White Scar
#a08566 Zandri Dust
` },
  { type: 'Air', metallic: true, prefix: 'air-', paints: `
#885344 Balthasar Gold
#8fa3b2 Grey Knights Steel
#787776 Leadbelcher
#a1a6ac Runefang Steel
#9d5a21 Thallax Gold
` },
  { type: 'Air', retired: true, prefix: 'air-', paints: `
#a0702f Balor Brown
#235a99 Caledor Sky
#5179b9 Calgar Blue
#4a2f66 Chemos Purple
#40413a Death Korps Drab
#ab653e Deathclaw Brown
#57514e #cccdca>#39322f Deathshroud Clear
#3f3634 Dryad Bark
#5f2b35 Gal Vorbak Red
#8059a0 Genestealer Purple
#a373a7 Kakophoni Purple
#9a8972 Karak Stone
#214446 Lupercal Green
#1c342f Nocturne Green
#ee9252 #f0c397>#df4516 Pyroclast Orange Clear
#eab54d #eace87>#d86917 Sigismund Yellow Clear
#3a5f60 Sons of Horus Green
#6f5846 Steel Legion Drab
#778161 Straken Green
#309f7e Sybarite Green
#8d7457 Tallarn Sand
#bd7639 Tau Light Ochre
#d5c6b0 Terminatus Stone
#99473e Tuskgor Fur
#394a3f Vulkan Green
#4c7546 Warboss Green
#6f2c2c Word Bearers Red
#886446 XV-88
` },
  { type: 'Air', metallic: true, retired: true, prefix: 'air-', paints: `
#654635 Castellax Bronze
#8c8c8b Iron Hands Steel
#96979a Ironbreaker
#bf9b5e Relictor Gold
#9d806b Valdor Gold
` },
  { type: 'Spray', prefix: 'spray-', paints: `
#000000 Chaos Black
#727355 Death Guard Green
#a0a4a6 Grey Seer
#31437b Macragge Blue
#4e5760 Mechanicus Standard Grey
#942e2a Mephiston Red
#f5f6f7 White Scar
#cec5b4 Wraithbone
#a08566 Zandri Dust
` },
  { type: 'Spray', metallic: true, prefix: 'spray-', paints: `
#787776 Leadbelcher
#c2833a Retributor Armour
` },
  { type: 'Spray', retired: true, prefix: 'spray-', paints: `
#bec2c6 Corax White
#fafafa Munitorum Varnish
` },
  { type: 'Glaze', retired: true, paints: `
#f56f56 #f97f6c>#e64639 Bloodletter
#57a6df #86bfee>#3261c4 Guilliman Blue
#ffe551 #ffe551>#f4bb23 Lamenters Yellow
#9cd68b #d0f0bc>#84ca58 Waywatcher Green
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
#2c3c4e #95b3c7>#29313f Asurmen Blue Wash
#85303c #e6a4b3>#7c3538 Baal Red Wash
#3c3634 #aba4a2>#2f2a2a Badab Black Wash
#000000 Black Ink
#108473 Dark Green Ink
#392922 #a99a86>#312520 Devlan Mud Wash
#925735 #d8b38e>#874e31 Gryphonne Sepia Wash
#4a2b51 #a779b4>#3d2542 Leviathan Purple Wash
#de007b Magenta Ink
#643328 #c99a8c>#5b3027 Ogryn Flesh Wash
#842994 Purple Ink
` },
  { type: 'Shade', retired: true, prefix: 'old-', paints: `
#2f5a34 #a6cba7>#305133 Thraka Green Wash` },
]);
