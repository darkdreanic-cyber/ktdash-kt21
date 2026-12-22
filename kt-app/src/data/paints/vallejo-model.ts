// Vallejo Model Color. Colours from the open miniature-paints database (MIT, see NOTICE.md).
import { defineRange } from './define.ts';

export const VALLEJO_MODEL = defineRange('vallejo-model', 'Vallejo', 'Vallejo Model Color', 'Vallejo MC', [
  { type: 'Matte', paints: `
#d14e30 Amaranth Red
#0270af Andrea Blue
#5b6b9e Azure
#5c5a5d Basalt Grey
#e9ac8d Basic Skin Tone
#dfbe6f Beige
#816041 Beige Brown
#b06e4b Beige Red
#231d1d Black
#2a342b Black Green
#302722 Black Grey
#552f2c Black Red
#392a31 Black Violet
#372c4c Blue
#007a89 Blue Green
#808686 Blue Grey Pale
#59467e Blue Violet
#e05921 Bright Orange
#313a29 Bronze Green
#9c6560 Brown Rose
#906145 Brown Sand
#d7af4d Buff
#763c3a Burnt Red
#513b2e Burnt Umber
#403436 Camouflage Black Brown
#313129 Camouflage Black Green
#5c6a35 Camouflage Bright Green
#263025 Camouflage Dark Green
#513e20 Camouflage Middle Brown
#3c3d2f Camouflage Olive Green
#4d3e1f Canvas
#97211f Carmine Red
#84443a Cavalry Brown
#603f36 Chestnut Brown
#58443d Chocolate Brown
#f6f6f8 Cold White
#25242a Continental Blue
#a16f4e Cork Brown
#e3d1c3 Cream White
#273461 Dark Blue
#424345 Dark Blue Grey
#6d8589 Dark Blue Pale
#76563d Dark Brown
#d3933b Dark Flesh
#312f32 Dark Grey
#372741 Dark Prussian Blue
#452733 Dark Purple
#692f24 Dark Red
#805252 Dark Rose
#3b2625 Dark Rust
#cba868 Dark Sand
#262c38 Dark Sea Blue
#4b4545 Dark Sea Green
#6c6b69 Dark Sea Grey
#b52a27 Dark Vermilion
#90873a Dark Yellow
#aba390 Deck Tan
#1b4b33 Deep Green
#4d95c5 Deep Sky Blue
#f1c701 Deep Yellow
#ab8556 Desert Brown
#b6854a Desert Yellow
#00624b Emerald
#6f532b English Uniform
#282a14 Extra Dark Green
#475436 Fern Green
#4d5256 Field Blue
#3f4873 Flat Blue
#703f38 Flat Brown
#69442a Flat Earth
#e09959 Flat Flesh
#374b2f Flat Green
#a12b29 Flat Red
#f6ba36 Flat Yellow
#5f6772 French Mirage Blue
#796950 German Beige
#58523c German Fieldgrey
#2e2e2c German Grey
#ba6254 German Orange
#544a3e German Tank Crew
#434d42 German Uniform
#ceb65e German Yellow
#f5f3f4 Gloss White
#241e1e Glossy Black
#bf873c Gold Brown
#808145 Golden Olive
#f8a734 Golden Yellow
#816d32 Green Brown
#65624f Green Grey
#b5b6ae Green Grey (971)
#a17f35 Green Ochre
#7a9165 Green Sky
#6e653c Green Yellow
#596d85 Grey Blue
#5b4923 Grey Brown
#41403e Grey Green
#4c5840 Gunship Green
#5c383c Hull Red
#eecf72 Ice Yellow
#25212f Infantry Blue
#646d76 Intermediate Blue
#506544 Intermediate Green
#b49360 Iraqi Sand
#ebe2d1 Ivory
#9f7f2a Japanese Uniform
#6f5f3b Khaki
#7e6338 Khaki Grey
#7f6f6f Lavender Grey
#594335 Leather Brown
#e4d202 Lemon Yellow
#a25b31 Light Brown
#f3d4b8 Light Flesh
#007943 Light Green
#86958e Light Green Blue
#919294 Light Grey
#7c745d Light Mud
#ee7228 Light Orange
#a1b1b1 Light Sea Grey
#006989 Light Turquoise
#a893bc Light Violet
#f8d347 Light Yellow
#7f9435 Lime Green
#696363 London Grey
#393f25 Luftwaffe Green
#44404e Luftwaffe Uniform
#903153 Magenta
#79504a Mahogany Brown
#16416c Medium Blue
#5b483a Medium Brown
#b07940 Medium Fleshtone
#867259 Medium Grey
#779d92 Medium Grey Blue
#414e32 Medium Olive
#7d7b7c Medium Sea Grey
#937f42 Middle Stone
#434434 Military Green
#937626 Military Yellow
#9d714a Mustard Brown
#eaa432 Natural Wood Grain
#61615f Neutral Grey
#8a633c New Wood
#aa793e Ochre Brown
#f5ece7 Off-White
#bc6d70 Old Rose
#3f3126 Olive Brown
#526138 Olive Green
#40422d Olive Grey
#ad623a Orange Brown
#ac8035 Orange Ochre
#dc4319 Orange Red
#3e3a53 Oxford Blue
#90a3a9 Pale Blue
#9f8375 Pale Brown
#a7b6b3 Pale Grey Blue
#e3c28f Pale Sand
#21624a Park Green Flat
#607a93 Pastel Blue
#939870 Pastel Green
#b04f7c Pink
#3c405d Prussian Blue
#533152 Purple
#792825 Red
#95543e Red Leather
#474a35 Refractive Green
#1a427d Royal Blue
#4d2740 Royal Purple
#585336 Russian Uniform
#8c645c Saddle Brown
#e28f7f Salmon Rose
#eabf56 Sand Yellow
#c23d2e Scarlet
#d8cdc9 Silver Grey
#74b8cf Sky Blue
#aaabad Sky Grey
#456341 Splinter Green
#8c7c63 Stone Grey
#ed9646 Sunny Skin Tone
#c02b49 Sunset Red
#997457 Tan Earth
#c19b6e Tan Yellow
#0c425a Turquoise
#494b36 US Dark Green
#826545 US Field Drab
#59513c US Olive Drab
#2d559d Ultramarine
#4b5230 Uniform Green
#c42a28 Vermilion
#3c2c49 Violet
#5a5957 Violet Grey
#64353f Violet Red
#ffffff White
#e3e2e0 White Grey
#dede26 Yellow Green
#deaa47 Yellow Ochre
#383b32 Yellow Olive` },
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
#643b1d Brass
#533c1d Bronze
#803427 Copper
#996728 Gold
#352a2e Gunmetal
#282834 Gunmetal Blue
#535258 Natural Steel
#484246 Oily Steel
#55371d Old Gold
#939290 Silver` },
  { type: 'Transparent', paints: `
#383838 Black Glaze
#4e403d Brown Glaze
#cc4527 Clear Orange
#674641 Mahogany Ink
#5c4847 Smoke Ink
#d59335 Tan Glaze
#323d5d Transparent Blue
#007943 Transparent Green
#ea651a Transparent Orange
#b62336 Transparent Red
#f7a501 Transparent Yellow
#99d0ca Verdigris Glaze
#f4f4f6 White Glaze` },
]);
