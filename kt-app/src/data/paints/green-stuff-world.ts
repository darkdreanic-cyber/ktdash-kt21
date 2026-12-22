// Green Stuff World: fluorescent paints and inks, the other inks, effects and liquid pigments. Colours from the open miniature-paints database (MIT, see NOTICE.md);
// fluorescents, effects and pigments as measured in Elminiaturista's guides, Fluor Blue and Turquoise Oxide as in the Hobby Desk data.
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
#455c0e Acid Green Dip
#642d0f Amberglow Dip
#094448 Azure Dip
#3e4639 Black Green Stone Dip
#53a7cb Blue Glacier Dip
#4f2330 Burgundy Dip
#387971 Cool Blue Dip
#252525 Deep Black Dip
#2c4655 Dusty Blue Dip
#4c361f Elfwood Brown Dip
#712f53 Garnet Purple Dip
#7a2e4a Glorious Magenta Dip
#632d2b Goth Skin Dip
#1d5113 Green Ghost Dip
#004542 Green Shark Skin Dip
#787878 Grey Mist Dip
#094625 Hulky Green Dip
#1c2f59 Indigo Blue Dip
#605a02 Limelight Dip
#8d611a Misted Yellow Dip
#786696 Morrow Purple Dip
#472d5a Nightshade Purple Dip
#de9390 Nude Skin Dip
#13331b Ork Flesh Dip
#6e4e1b Papyrus Dip
#392e56 Purple Vanity Dip
#844406 Radiant Orange Dip
#b2655d Red Cloak Dip
#bb2320 Red Opulence Dip
#bc6f51 Seraphim Flesh Dip
#4e3e25 Skeleton Brown Dip
#a2a19d Skull Linen Dip
#055145 Turquoise Ghost Dip
#9a82bc Violet Hint Dip
#bd9c0f Yellow Submarine Dip
#373b22 Zombie Dip` },
  { type: 'Shade', paints: `
#666ed0 Aether Blue (Wash Ink)
#aaa168 Ancient Sepia (Wash Ink)
#766b59 Andalusian Earth (Wash Ink)
#515151 Atramentum Black (Wash Ink)
#db746d Blush Red (Wash Ink)
#6eac56 Moss Green (Wash Ink)
#f4929f Pecatum Flesh (Wash Ink)
#8767ba Vicious Purple (Wash Ink)` },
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
