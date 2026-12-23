// Vallejo for the airbrush: Model Air, Game Air and Metal Color. Colours from the open miniature-paints database (MIT) with corrections (see NOTICE.md).
// Game Air paints follow the Game Color pot, measured from Stahly's swatches.
import { defineRange } from './define.ts';

export const VALLEJO_AIR = defineRange('vallejo-air', 'Vallejo', 'Vallejo Air', 'Vallejo Air', [
  { type: 'Air', paints: `
#474946 3B Russian Green
#4d4c4a 6K Russian Brown
#787059 7K Russian Tan
#697271 A-14 Steel Grey
#575944 A-24M Camouflage Green
#719f92 A-28M Greyish Blue
#7cc5d6 AII SV. Gol Light Blue
#958b81 AMT-1 Light Grey Brown
#5a616b AMT-11 Blue Grey
#43484c AMT-12 Dark Grey
#645d40 AMT-4 Camouflage Green
#628b9f AMT-7 Greyish Blue
#e3d3af Aged White
#7b7c7e Aggressor Gray
#4e4f54 Anthracite Grey
#4f4140 Armour Brown
#6c5b41 BS Dark Earth
#444631 BS Dark Green
#80888b BS Medium Sea Grey
#e4c082 Beige
#2d2e30 Black
#444d4c Black Green
#444645 Black Green RLM70
#505153 Black Grey RLM66
#2c4063 Blue
#454952 Blue Grey
#545648 Bronze Green
#906f4e Brown Green
#62615f Brown Grey
#844138 Brown RLM26
#635a49 Brown Violet RLM81
#483e34 Burnt Umber
#ae906e Camouflage Brown
#4b4e47 Camouflage Dark Green
#6a6c69 Camouflage Gray
#867966 Camouflage Grey
#7a694b Camouflage Grey Green
#5f4e3e Camouflage Medium Brown
#796453 Camouflage Pale Brown
#91948b Cement Grey
#46857a Cockpit Emerald Green Faded
#776d61 Concrete
#2e4861 Dark Blue RLM24
#484745 Dark Brown RLM61
#5e5544 Dark Earth
#8a97a0 Dark Ghost Gray
#515352 Dark Gray RLM42
#5d5e56 Dark Green
#544c3f Dark Green RLM71
#4e4e46 Dark Green RLM83
#535a64 Dark Grey
#484d51 Dark Grey Blue
#828385 Dark Gull Gray
#2a3551 Dark Mediterranean Blue
#4c535d Dark Sea Gray
#5d5e56 Dark Slate Grey
#957a45 Dark Yellow
#35415b Deep Sky
#7a6240 Dirt
#c2c89c Eau de Nil Duck Egg Green
#555962 Engine Gray
#496570 Faded P.R.U. Blue
#af3532 Ferrari Red
#863e30 Fire Red
#91aeb4 Flanker Blue
#b1c4c8 Flanker Light Blue
#9da6a5 Flanker Light Gray
#1f4e7a French Blue
#464942 German Grey
#674239 German Red Brown
#846e49 German Yellow Brown
#242b35 Glossy Sea Blue
#876343 Golden Brown
#a2a39b Gray Blue RLM84
#535554 Gray Green RLM74
#646663 Gray Violet
#71746b Green
#504b45 Green Brown
#586257 Green Grey
#595c47 Green RLM62
#474948 Green RLM72
#444d4c Green RLM73
#565d3b Green Zinc Chromate
#555c66 Grey
#424854 Grey Blue
#787e7a Grey Green
#7a7c67 Grey RLM02
#616362 Grey Violet RLM75
#555f54 Gunship Green
#817964 Hemp
#483d39 Hull Red
#c4b29a IAF Sand
#59758a IDF Blue
#aa9f83 IDF Sand Grey 73
#7b726d IDF Sinai Grey 82
#79866c IDF/IAF Green
#f4a900 IJA Chrome Yellow
#52543f IJA Dark Green
#78644b IJA Earth Brown
#bbb39e IJA Grey Green
#695940 IJA Khaki Brown
#a5aa93 IJA Light Grey Green
#3e483d IJA Midouri Green
#544c3f IJA Olive Green
#89816c IJN Ash Grey
#3e483d IJN Black Green
#434542 IJN Dark Black Green
#36504d IJN Deep Dark Green
#b9b0ab IJN Medium Grey
#e3e3db Insignia White
#645d40 Interior Green
#96a28a Interior Grey Green
#5e707e Intermediate Blue
#c1af89 Ivory
#c8b269 Ivory RLM05
#70665c JGSD Brown 3606
#917957 Khaki Brown
#554b42 Khaki Green No. 3
#c6c9c0 Light Blue
#899d9c Light Blue RLM65
#96aba4 Light Blue RLM76
#809590 Light Blue RLM78
#ae9169 Light Brown
#8c909b Light Gray
#5f6644 Light Green Chromate
#497868 Light Green RLM25
#4b4f3e Light Green RLM82
#6b6f60 Light Grey RLM63
#a9aaa2 Light Gull Gray
#68604d Light Olive
#e04622 Light Red
#915e43 Light Rust
#02a4d5 Light Sea Blue
#988864 Loam Beige
#9c998a M495 Light Gray
#4a3b38 Mahogany
#687e8b Medium Gray
#5a616b Medium Gunship Gray
#505443 Medium Olive
#f9b202 Medium Yellow
#997c50 Middle Stone
#8d6448 Mud Brown
#38383a NATO Black
#5c4e45 NATO Brown
#525a4f NATO Green
#70777f Neutral Gray
#544c3f No. 41 Dark Olive Drab
#6e757f Ocean Gray
#77693a Ochre
#e8d8be Off-White
#343a38 Olive Green
#4c4f3a Olive Green RLM80
#586056 Olive Grey
#e14c24 Orange
#c76832 Orange Rust
#759496 Pale Blue
#969da5 Pale Blue Grey
#75845b Pale Green
#434544 Panzer Dark Gray
#9f3d34 Red
#c71f1c Red RLM23
#008eb4 Russian AF Blue
#4b4835 Russian AF Dark Green
#a3acab Russian AF Grey Blue
#858e8d Russian AF Grey No. 3
#aaa794 Russian AF Grey No. 4
#739cb0 Russian AF Grey No. 7
#a1b5be Russian AF Grey No. 8
#b3cbd7 Russian AF Grey Protective Coat
#aac9c4 Russian AF Light Blue
#52543f Russian Green 4BO
#75544b Rust
#9e887a Sand
#b5a48a Sand Beige
#946b4f Sand Brown
#a48d6e Sand Yellow
#97744e Sand Yellow RLM79
#63686c Sea Grey
#555756 Seaplane Gray
#383641 Signal Blue
#f8c492 Skin Tone
#c2d5d9 Sky Blue
#a2a48c Sky Type S
#195770 Steel Blue
#a68167 Tan Earth
#505153 Tire Black
#728cad UK Azure Blue
#ccbd96 UK BSC 64 Portland Stone
#87806e UK Light Mud
#b29b69 UK Light Stone
#575944 US Dark Green
#ae9b7d US Desert Armour 686
#a98e79 US Desert Sand
#65594d US Earth Brown
#7b604f US Earth Red
#ba915d US Earth Yellow
#695940 US Field Drab
#8e6a4a US Flat Brown
#54544c US Forest Green
#cba552 US Interior Yellow
#67633e US Light Green
#565751 US Loam
#594f43 US Olive Drab
#96866d US Sand
#bcbcb4 USAAF Light Gray
#8a715b USAF Brown
#4c5b58 USAF Green
#526778 USAF Light Blue
#c3c5c2 USAF Light Gray
#828385 USAF Medium Gray
#635b46 USAF Olive Drab
#be9869 USAF Tan
#43484c USN Sea Blue
#c4d4d1 Underside Blue Faded
#f9f9f7 White
#dad6ca White Grey
#ab743b Wood
#978674 Yellow Brown
#d8932e Yellow Ochre
#434542 Yellow Olive
#e7a221 Yellow RLM04` },
  { type: 'Air', paints: `
#243e4a Abyssal Turquoise
#7163b0 Alien Purple
#3d6239 Angel Green
#dc796d Athena Skin
#a9836c Barbarian Skin
#818586 Neutral Grey (Game Air)
#9e5f5e Succubus Skin (Game Air)
#825327 Beasty Brown
#ebf56e Bile Green
#1a191a Black (Game Air)
#db3728 Bloody Red
#c5b398 Bone White
#d88c41 Bronze Brown
#9e8c3f Camouflage Green
#4c382f Charred Brown
#c6b576 Dead Flesh
#e6e6e5 Dead White
#ab8647 Desert Yellow
#7d613c Earth
#2d9ec7 Electric Blue
#e9a779 Elf Skin Tone
#86c7ab Ghost Green
#fa9130 Gold Yellow
#9f553f Grunge Brown
#2e446a Imperial Blue
#23886f Jade Green
#9c6c37 Leather Brown
#a587c7 Lustful Purple
#2d77bd Magic Blue
#30232d Midnight Purple
#f4bb35 Moon Yellow
#2e2738 Night Blue
#603334 Nocturnal Red
#f7642f Orange Fire
#edb9a5 Pale Flesh
#b46339 Parasite Brown
#f59785 Rosy Flesh
#433760 Royal Purple
#812f32 Scarlet Red
#67a83c Scorpy Green
#225f56 Scurvy Green
#5b6a7c Sombre Grey
#d77dbd Squid Pink
#9d9d9d Stonewall Grey
#f4a72b Sun Yellow
#7fc8f8 Sunrise Blue
#f2d97f Toxic Yellow
#26768a Turquoise
#3e508a Ultramarine Blue
#9d345d Warlord Purple
#bdcfda Wolf Grey` },
  { type: 'Primer', paints: `
#141414 Black Primer
#0c0c0c Gloss Black Primer
#5e6a72 Steel Grey Primer` },
  { type: 'Fluorescent', paints: `
#ea624c Fluorescent Red` },
  { type: 'Air', metallic: true, paints: `
#acacb6 Aluminum
#373c4f Arctic Blue
#625e6c Black (Metallic)
#9f8f5b Bright Brass
#a8a8b2 Chrome
#8c5c48 Copper
#9e8155 Gold
#7a7b80 Gunmetal
#755445 Rust (Metallic)
#cb5970 Signal Red
#adadb9 Silver RLM01
#bbbbc7 Steel` },
  { type: 'Air', metallic: true, paints: `
#aeaeae Aluminium
#6b5f58 Burnt Iron
#afafaf Chrome (Metal Color)
#b0714f Copper (Metal Color)
#949496 Dark Aluminium
#bbbbbb Dull Aluminium
#a4a4a4 Duraluminium
#7a6a60 Exhaust Manifold
#b8975a Gold (Metal Color)
#737373 Gunmetal Grey
#6e625c Jet Exhaust
#858585 Magnesium
#a59a90 Pale Burnt Metal
#c0c1c3 Semi Matt Aluminium
#a0a0a0 Silver
#757573 Steel (Metal Color)
#bab9be White Aluminium` },
]);
