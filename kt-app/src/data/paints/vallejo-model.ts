// Vallejo Model Color. Colours from the open miniature-paints database (MIT, see NOTICE.md).
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const VALLEJO_MODEL = defineRange('vallejo-model', 'Vallejo', 'Vallejo Model Color', 'Vallejo MC', [
  { type: 'Matte', paints: `
#d55226 Amaranth Red
#2c9aed Andrea Blue
#617fbb Azure
#565c5f Basalt Grey
#f3ad8a Basic Skin Tone
#e6bc86 Beige
#885840 Beige Brown
#ba7760 Beige Red
#1c1c1c Black
#2c4f44 Black Green
#3f4042 Black Grey
#673832 Black Red
#32262d Black Violet
#2b3688 Blue
#24a6b3 Blue Green
#7d8b92 Blue Grey Pale
#735bb0 Blue Violet
#fb5521 Bright Orange
#515b55 Bronze Green
#ab6a6b Brown Rose
#986c54 Brown Sand
#d4b177 Buff
#793d34 Burnt Red
#6d5041 Burnt Umber
#4c3b34 Camouflage Black Brown
#40423c Camouflage Black Green
#5c6a35 Camouflage Bright Green
#435246 Camouflage Dark Green
#736151 Camouflage Middle Brown
#555844 Camouflage Olive Green
#71654e Canvas
#a42620 Carmine Red
#8d4339 Cavalry Brown
#7c574b Chestnut Brown
#624c3e Chocolate Brown
#e4e7e8 Cold White
#212029 Continental Blue
#a2745c Cork Brown
#e0cfbc Cream White
#3f4fb2 Dark Blue
#555a5e Dark Blue Grey
#6d8589 Dark Blue Pale
#76563d Dark Brown
#c98d55 Dark Flesh
#454b50 Dark Grey
#171a43 Dark Prussian Blue
#452239 Dark Purple
#7b3a2c Dark Red
#936367 Dark Rose
#4e3c3a Dark Rust
#d1ad79 Dark Sand
#22353a Dark Sea Blue
#455557 Dark Sea Green
#707475 Dark Sea Grey
#d13222 Dark Vermilion
#9b8c40 Dark Yellow
#bdbba7 Deck Tan
#226d50 Deep Green
#38b4ef Deep Sky Blue
#f9c13f Deep Yellow
#bc8b66 Desert Brown
#b88b57 Desert Yellow
#23867b Emerald
#7c5c30 English Uniform
#414841 Extra Dark Green
#456847 Fern Green
#53646c Field Blue
#415da9 Flat Blue
#674032 Flat Brown
#81582d Flat Earth
#d28e5f Flat Flesh
#3c6838 Flat Green
#bb2c1f Flat Red
#fab338 Flat Yellow
#5f6772 French Mirage Blue
#9a896e German Beige
#676656 German Fieldgrey
#3a4147 German Grey
#d8776a German Orange
#585b52 German Tank Crew
#4f665c German Uniform
#d2b96f German Yellow
#f5f3f4 Gloss White
#030303 Glossy Black
#c89045 Gold Brown
#808145 Golden Olive
#f9ae4e Golden Yellow
#896f3f Green Brown
#787967 Green Grey
#b3bbae Light Green Grey [green-grey-971]
#b1854e Green Ochre
#7eab85 Green Sky
#6b6634 Green Yellow
#6e89a6 Grey Blue
#866c47 Grey Brown
#505452 Grey Green
#476855 Gunship Green
#683f39 Hull Red
#f9dd8d Ice Yellow
#282a48 Infantry Blue
#646d76 Intermediate Blue
#417e52 Intermediate Green
#b69069 Iraqi Sand
#d6ceb5 Ivory
#a07b30 Japanese Uniform
#8f7d5d Khaki
#8d693a Khaki Grey
#75676c Lavender Grey
#6b5444 Leather Brown
#f8e54e Lemon Yellow
#b26b45 Light Brown
#eac1ad Light Flesh
#007943 Light Green
#a3c4ba Light Green Blue
#919aa1 Light Grey
#8d876f Light Mud
#f77726 Light Orange
#a1b1b1 Light Sea Grey
#2795be Light Turquoise
#b696d0 Light Violet
#f9d562 Light Yellow
#7e941e Lime Green
#575f64 London Grey
#424f36 Luftwaffe Green
#485364 Luftwaffe Uniform
#b72f66 Magenta
#834b3f Mahogany Brown
#2a6ca1 Medium Blue
#77573c Medium Brown
#ba7f4b Medium Fleshtone
#978672 Medium Grey
#8dc1bd Medium Grey Blue
#486535 Medium Olive
#7b7b7b Medium Sea Grey
#957b3c Middle Stone
#4b4e36 Military Green
#987331 Military Yellow
#9f6f3f Mustard Brown
#eaa432 Natural Wood Grain
#646d76 Neutral Grey
#9a633d New Wood
#d48b33 Ochre Brown
#d1d1c6 Off-White
#d57c86 Old Rose
#594841 Olive Brown
#5e8135 Olive Green
#565a45 Olive Grey
#ba6436 Orange Brown
#b28244 Orange Ochre
#dc4319 Orange Red
#343262 Oxford Blue
#aac3c2 Pale Blue
#8a6955 Pale Brown
#b8c7cd Pale Grey Blue
#dfc6a5 Pale Sand
#22926b Park Green Flat
#678cac Pastel Blue
#a0a68c Pastel Green
#de69af Pink
#274c74 Prussian Blue
#754384 Purple
#8a2a20 Red
#a24f36 Red Leather
#5c5a47 Refractive Green
#334bb3 Royal Blue
#623169 Royal Purple
#6d6c52 Russian Uniform
#8c554a Saddle Brown
#fa9e8f Salmon Rose
#dfae67 Sand Yellow
#cf3e20 Scarlet
#ccc6bb Silver Grey
#83d1fc Sky Blue
#a7aeb4 Sky Grey
#3c8c63 Splinter Green
#a79d7f Stone Grey
#e99566 Sunny Skin Tone
#c1345a Sunset Red
#a17965 Tan Earth
#c19b6e Tan Yellow
#256b86 Turquoise
#565f48 US Dark Green
#81664b US Field Drab
#5b5031 US Olive Drab
#2d559d Ultramarine
#486f32 Uniform Green
#e7312e Vermilion
#433370 Violet
#5f6263 Violet Grey
#6b2140 Violet Red
#f7f9f8 White
#cecece White Grey
#e0f654 Yellow Green
#e4a84f Yellow Ochre
#515645 Yellow Olive` },
  { type: 'Shade', paints: `
#2b2b2b Black Wash (Model Wash)
#3f2d22 Dark Brown Wash` },
  { type: 'Fluorescent', paints: `
#0370b1 Blue Fluorescent
#a8c958 Green Fluorescent
#e6418d Magenta Fluorescent
#e86016 Orange Fluorescent
#efe641 Yellow Fluorescent` },
  { type: 'Metallic', metallic: true, paints: `
#a27a20 Brass
#614f19 Bronze
#a7461f Copper
#a48633 Gold
#505558 Gunmetal
#1f4556 Gunmetal Blue
#7a7e83 Natural Steel
#656b6a Oily Steel
#7e6527 Old Gold
#bdc4cb Silver` },
  { type: 'Transparent', paints: `
#383838 Black Glaze
#4e403d Brown Glaze
#f54816 #f84a16>#e64115 Clear Orange
#744239 #a05a49>#291d1c Mahogany Ink
#654536 #905e41>#29201f Smoke Ink
#d59335 Tan Glaze
#323d5d Transparent Blue
#007943 Transparent Green
#ea651a Transparent Orange
#b62336 Transparent Red
#f7a501 Transparent Yellow
#99d0ca Verdigris Glaze
#f4f4f6 White Glaze` },
  { type: 'Matte', paints: `
#7fa474 Bright Green
#aa8b6e Desert Tan
#e76762 Faded Red
#37e5ef Light Blue Green
#26b3ab Light Emerald
#fba6d7 Light Pink
#97765c Old Wood
#649685 Pacific Green` },
]);
