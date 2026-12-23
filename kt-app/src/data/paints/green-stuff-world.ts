// Green Stuff World: fluorescent paints and inks, the other inks, effects and liquid pigments. Colours from the open miniature-paints database (MIT, see NOTICE.md);
// fluorescents, effects and pigments as measured in Elminiaturista's guides, Fluor Blue and Turquoise Oxide as in the Hobby Desk data.
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const GREEN_STUFF_WORLD = defineRange('green-stuff-world', 'Green Stuff World', 'Green Stuff World', 'GSW', [
  { type: 'Fluorescent', paints: `
#1246c0 Fluor Blue
#2bd45a Fluor Green
#4efd72 Fluor Lime
#f86d32 Fluor Orange
#ef3b24 Fluor Red
#f470a1 Fluor Rose
#bd67e2 Fluor Violet
#f9fa47 Fluor Yellow
#f79c67 Fluor Yellow-Orange` },
  { type: 'Fluorescent', paints: `
#2baa35 Fluor Green Ink
#ee156c Fluor Magenta Ink
#fe4c06 Fluor Orange Ink
#ff2b2b Fluor Red Ink
#fef51e Fluor Yellow Ink` },
  { type: 'Transparent', paints: `
#ff5a94 Crimson Magenta Ink
#6ea87f Gorgon Dark Green Ink
#f5f092 Hydromiel Yellow Ink
#515151 Opulentus Black Ink
#f1a760 Phoenix Orange Ink
#8869b9 Sacra Purple Ink
#ff6050 Sanguinem Red Ink
#aba269 Sepia Vetus Ink
#a85d46 Swamp Brown Ink
#676fd1 Tenebris Blue Ink
#3b185a Transparent Purple Ink
#4f2a8f Transparent Violet Ink
#2f7d32 Transparent Warm Green Ink
#009aa6 Turquoise Ink
#5aa38f Viridis Green Ink
#fefefe White Ink
#776c5a Walnut Brown Ink` },
  { type: 'Contrast', paints: `
#839d3c #afc44d>#45592d Acid Green Dip
#d86b33 #e8843b>#9a361d Amberglow Dip
#2d99b5 #40bad2>#1f4657 Azure Dip
#978d82 #b8b1a9>#5b534b Black Green Stone Dip
#b8dfeb #c9e4ec>#82c6e0 Blue Glacier Dip
#d16479 #dd7a92>#7f3237 Burgundy Dip
#77d9d5 #9fe3e1>#24a29f Cool Blue Dip
#53504f #787473>#1d1a1b Deep Black Dip
#4a89a5 #6eafc7>#29404e Dusty Blue Dip
#7c6a4d #937d5b>#3a3227 Elfwood Brown Dip
#d873b7 #f9a2e1>#793657 Garnet Purple Dip
#f26a9f #f695c6>#cf2d48 Glorious Magenta Dip
#bf716f #d28785>#663837 Goth Skin Dip
#58d33f #71e74d>#22772c Green Ghost Dip
#577a81 #7099a0>#374c54 Green Shark Skin Dip
#b6aca4 #c5beb8>#90857f Grey Mist Dip
#27b86c #2fd084>#1c4c2b Hulky Green Dip
#456ed1 #5282dc>#2c3274 Indigo Blue Dip
#b5a532 #c8b537>#605f28 Limelight Dip
#eea648 #f2bd5e>#ce632c Misted Yellow Dip
#9d97b1 #c1bccf>#65637b Morrow Purple Dip
#7357c0 #886cd0>#33225b Nightshade Purple Dip
#d3938d #deb3ac>#ba6565 Nude Skin Dip
#416c57 #4b8268>#111613 Ork Flesh Dip
#e3a449 #f0ba5a>#985c2e Papyrus Dip
#7b779b #9491b4>#45425c Purple Vanity Dip
#f98630 #fb9836>#e05020 Radiant Orange Dip
#f86867 #fa8c8a>#d22e2e Red Cloak Dip
#f14c51 #f96d74>#d72d2f Red Opulence Dip
#ddb7a0 #e5ccbb>#be6553 Seraphim Flesh Dip
#be8761 #e8ae84>#604734 Skeleton Brown Dip
#d4ccc1 #d6d0c9>#c6b7a4 Skull Linen Dip
#2ca193 #47ccc0>#133633 Turquoise Ghost Dip
#d5c0de #e0d3e5>#aa8cbe Violet Hint Dip
#fdce31 #fed53a>#f6bb2c Yellow Submarine Dip
#7d7d5f #999a76>#2d2a20 Zombie Dip` },
  { type: 'Shade', paints: `
#317db5 #87cce5>#2b69a7 Aether Blue (Wash Ink)
#6b461f #d7b276>#5e3e23 Ancient Sepia (Wash Ink)
#65361e #daab77>#5f3828 Andalusian Earth (Wash Ink)
#3b3433 #a9a7a5>#352f2e Atramentum Black (Wash Ink)
#a12d40 #f29eb2>#943039 Blush Red (Wash Ink)
#234535 #9ec9b7>#234535 Moss Green (Wash Ink)
#8a4133 #eab9a8>#7e3c32 Pecatum Flesh (Wash Ink)
#7b549f #d2bae6>#6f4992 Vicious Purple (Wash Ink)` },
  { type: 'Transparent', metallic: true, paints: `
#f4b11a Amber Orange (Candy Ink)
#d7a7f1 Amethyst Purple (Candy Ink)
#fff64f Citrine Yellow (Candy Ink)
#9bffd4 Jade Green (Candy Ink)
#ea86aa Quartz Magenta (Candy Ink)
#f5904c Ruby Red (Candy Ink)
#acc9ff Sapphire Blue (Candy Ink)
#e8c196 Tiger Eye Brown (Candy Ink)` },
  { type: 'Technical', paints: `
#4e0405 Coagulated Blood
#342a21 Fresh Engine Oil
#a40000 True Blood
#02aeba Turquoise Oxide
#e6e6e6 White Dust` },
]);
