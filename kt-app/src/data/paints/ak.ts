// AK Interactive 3rd Generation acrylics, with the inks, the figure colours, and the Punch and Quick Gen paints that Elminiaturista uses.
// Colours from the open miniature-paints database (MIT, see NOTICE.md); Punch colours as measured in his guides, Quick Gen by eye.
import { defineRange } from './define.ts';

export const AK = defineRange('ak', 'AK Interactive', 'AK 3rd Gen', 'AK', [
  { type: 'Matte', paints: `
#555e1b Alga Green
#cf4e27 Amaranth Red
#332a47 Amethyst Blue
#1c2a2b Anthracite Grey
#006557 Aquatic Turquoise
#003839 Archaic Turquoise
#42423a Ash Grey
#5b605a Basalt Grey
#f7b57b Basic Skin Tone
#e2b848 Beige
#de935a Beige Red
#101207 Black
#131e0d Black Green
#42271e Black Red
#c52219 Blood Red
#c7d0cd Blue Grey
#886da4 Blue Violet
#358578 Blue-green
#a13b2f Bordeaux Red
#9e4429 Brick Red
#654d1f British Khaki
#d78464 Brown Rose
#57460e Brownish Green
#d1ac5c Buff
#db5e30 Burn Orange
#533125 Burnt Red
#2d1e01 Burnt Umber
#e9582c Cadmium Red
#4f411c Camouflage Green
#b83e26 Carmine
#331e09 Chocolate (chipping)
#0d265c Clear Blue
#029837 Clear Green
#eb5d0b Clear Orange
#c61215 Clear Red
#734c21 Clear Smoke
#f49401 Clear Yellow
#312e0d Command Green
#8f6b4c Cork
#1e2d4c Dark Blue
#4a5e53 Dark Blue-grey
#533914 Dark Brown
#eba43a Dark Flesh
#224618 Dark Green
#3b4d3d Dark Green-grey
#494a45 Dark Grey
#0a0c1b Dark Prussian Blue
#542303 Dark Rust
#e6bc56 Dark Sand
#0d1814 Dark Sea Blue
#7b7873 Dark Sea Grey
#f54949 Dead Red
#ccc4af Deck Tan
#b7a261 Decomposed Flesh
#1a4067 Deep Blue
#854a2a Deep Brown
#1c6128 Deep Green
#fe5e14 Deep Orange
#7a4967 Deep Purple
#dc211a Deep Red
#69b4c7 Deep Sky Blue
#74536e Deep Violet
#fdc500 Deep Yellow
#7f190d Dirty Red
#eca71c Dirty Yellow
#3a889f Ducat Blue
#036242 Emerald
#6d6d65 English Grey
#243128 Extra Dark Green
#7c8872 Faded Green
#545653 French Blue
#97b821 Frog Green
#423e23 German Field Grey
#383830 German Grey
#ab7602 Golden Brown
#737b26 Golden Olive
#feb449 Golden Yellow
#6c6e60 Graphite
#62832c Grass Green
#a68236 Green Ochre
#8bb283 Green Sky
#705923 Green-brown
#dfe4bc Green-grey
#e4eecc Greenish White
#808064 Grey Green
#5f6772 Grey-blue
#705b3c Grey-brown
#211404 Grim Brown
#dfc998 Grimy Grey
#485335 Gunship Green
#381a02 Hull Red
#feee8e Ice Yellow
#192152 Imperial Blue
#e9748f Intense Pink
#aca300 Interior Yellow Green
#676966 Intermediate Blue
#506e32 Intermediate Green
#f3eec8 Ivory
#966d1b Japanese Brown
#6b102f Laser Magenta
#f5ef2b Laser Yellow
#464741 Lead Grey
#46311e Leather Brown
#ffe121 Lemon Yellow
#cf8139 Light Brown
#d0b580 Light Earth
#ffdfb6 Light Flesh
#59922b Light Green
#f07a3c Light Orange
#132a38 Light Prussian Blue
#db5615 Light Rust
#656074 Lilac
#819f1d Lime Green
#175a31 Lizard Green
#edc180 Luminous Flesh
#cdd742 Luminous Green
#f18700 Luminous Orange
#b1325f Magenta
#622a05 Mahogany Brown
#b5311c Matt Red
#163a48 Medium Blue
#c98230 Medium Flesh Tone
#b6b8a3 Medium Grey
#3e501c Medium Olive Green
#fa682c Medium Orange
#9c4b30 Medium Rust
#cc9b35 Medium Sand
#a19b81 Medium Sea Grey
#8b7029 Middle Stone
#008c5f Mint Green
#705331 Mud Brown
#334352 Navy Blue 5-N
#696e68 Neutral Grey
#1e3636 Ocean Blue
#f5a75f Ocher Orange
#c7932d Ochre
#ebebe1 Offwhite
#fe9679 Old Rose
#4b5f20 Olive Green
#b1581e Orange Brown
#353942 Oxford
#b4c4b7 Pale Blue
#aeafb4 Pale Grey
#efd581 Pale Sand
#fedd58 Pale Yellow
#bdddb8 Pastel Blue
#a9d099 Pastel Green
#f59a54 Pastel Peach
#f9c1aa Pastel Pink
#fee6f4 Pastel Violet
#fdda76 Pastel Yellow
#dcd225 Pistachio
#58444f Purple
#ebd03b Purulent Yellow
#feb254 Radiant Flesh
#ffd409 Radiant Yellow
#7b6b52 Reddish Grey
#352e11 Reflective Green
#c1b897 Rock Grey
#29251a Rubber Black
#cf4747 Ruby
#292907 Russian Green
#683a2b Saddle Brown
#b1930d Sahara Yellow
#f5a175 Salmon
#e9bd3a Sand Yellow
#d03b27 Scarlet Red
#f6af91 Sickly Pink
#e2d7b7 Silver Grey
#88c2cd Sky Blue
#bbbab6 Sky Grey
#2b2b21 Smoke Black
#cae4e1 Snow Blue
#b4bebf Spectrum Blue
#014760 Star Blue
#04151f Strong Dark Blue
#ffa84f Sunny Skin Tone
#7d5c33 Tan Earth
#d19849 Tan Yellow
#302c21 Tenebrous Grey
#004a4d Turquoise
#423910 US Dark Green
#1e357b Ultramarine
#cfbc81 Vampiric Flesh
#c44c33 Vermillion
#573536 Violet Red
#f09218 Volcanic Yellow
#b6a88b Warm Grey
#ffffff White
#f5f5ed White Grey
#69140d Wine Red
#fab711 Yellow` },
  { type: 'Matte', paints: `
#824c30 Base Flesh
#10100e Black Uniform Base
#70542f British Uniform Base
#8c682a British Uniform Lights
#23160d Brown Black
#52492a Canvas Tone
#212f22 Dark Green (Figures)
#2a3513 Dark Olive Green
#5d2c27 Dark Shadow Flesh
#8f6c46 Denison Tan Base
#9a6a15 Desert Uniform Base
#554631 Dot44 Brown Base
#7c5836 Field Drab
#423e25 Field Grey Base 1 (Green Uniform)
#424437 Field Grey Base 2 (Grey Uniform)
#415057 French Greyish Blue
#303821 Green Uniform Base
#747879 Grey Blue (Figures)
#9b9352 Grey Green (Figures)
#fbcfa2 Highlight Flesh
#d1957b Light Flesh (Figures)
#788e43 Light Green (Figures)
#575f2c Light Green Uniform
#2b3b1e Medium Green
#a3853c Ocher Khaki
#ca8b48 Orange Tan
#7a4231 Red Brown
#3c2221 Reddish Black
#12161f Russian Blue Base
#222836 Russian Blue Lights
#595f23 Russian Uniform Base
#6e7321 Russian Uniform Lights
#90433b Shadow Flesh
#756c45 Splittermuster Base
#303e27 Splittermuster Green Spots
#544c1e US Olive Base Uniform
#634427 Waffen Brown
#4a392f Waffen Brown Grey
#323f23 Waffen Green
#4b2d25 Waffen Red Brown` },
  { type: 'Fluorescent', paints: `
#004064 Fluorescent Blue
#98c31e Fluorescent Green
#ff4c69 Fluorescent Magenta
#fe5102 Fluorescent Orange
#f6f101 Fluorescent Yellow` },
  { type: 'Metallic', metallic: true, paints: `
#afafaf Aluminium
#9d8696 Anodized Violet
#799e8d Astral Beryllium
#a55d09 Brass
#7f5405 Bronze
#331702 Burnt Tin
#012136 Cobalt Blue
#bd500b Copper
#787878 Dark Aluminium
#21753a Emerald Metallic Green
#c53733 Foundry Red
#9e6806 Gold
#4e4e4c Gun Metal
#829c99 Metallic Blue
#a7a6a1 Natural Steel
#a7a491 Oily Steel
#b89402 Old Gold
#f5efd5 Pearl
#a04d0b Rusty Brass
#734b03 Rusty Gold
#a0aaac Silver` },
  { type: 'Transparent', paints: `
#1d1405 Burnt Umber Ink
#110801 Carbon Black Ink
#01663e Dark Green Ink
#73b72c Luminous Green Ink
#0b1c26 Night Blue Ink
#b64026 Penetrating Red Ink
#b47c89 Purple Ink
#230d00 Sepia Ink
#943718 Skin Ink
#5f5d48 Sooty Black Ink
#ffffff Titanium White Ink
#005e5e Turquoise Ink` },
  { type: 'Contrast', paints: `
#241503 Afro Shadow
#00653d Cold Green
#573536 Dragon Blood
#234417 Greenskin Punch
#b8714f Human Flesh
#35164a King Purple
#6d3f22 Leather
#1b2a4a Night Blue (Quick Gen)
#c7807d Pink Flesh
#8a5a76 Purple Flesh
#381a02 Redskin Shadow
#cad541 Slime Green
#d99a1e Space Yellow
#f9672b Sun Orange
#da5c25 Sun Red
#2b1f2f Black Purple
#3b3f43 German Grey (Quick Gen)
#552a73 Necromancer Purple
#12161f Blue Black (Quick Gen)
#7f93a3 Winter Grey
#6b4a2b Wood` },
]);
