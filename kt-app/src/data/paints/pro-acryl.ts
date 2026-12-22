// Pro Acryl by Monument Hobbies: the standard, 1-Step (Contrast-like), Signature Series and AMP Colors paints of its shop
// (December 2026). Colours from the open miniature-paints database (MIT) with corrections (see NOTICE.md); 1-Step, AMP and Nova Orange are
// newer than that and were read from the maker's bottle pictures, so they are approximate.
import { defineRange } from './define.ts';

export const PRO_ACRYL = defineRange('pro-acryl', 'Monument Hobbies', 'Pro Acryl', 'Pro Acryl', [
  { type: 'Matte', paints: `
#e7e9e4 Bold Titanium White
#18191b Coal Black
#a90f0f Bold Pyrrole Red
#16864e Green
#0855a3 Blue
#e9d035 Golden Yellow
#e56b20 Orange
#783132 Burnt Red
#4e3c39 Mahogany
#7f4f7e Purple
#a14d6f Magenta
#248ccb Sky Blue
#638ac1 Faded Ultramarine
#184366 Dark Grey Blue
#bbc0ac Bright Warm Grey
#464c4c Dark Warm Grey
#be9953 Golden Brown
#5e4433 Light Umber
#423431 Dark Umber
#51604b Camo Green
#03535a Jade
#e7e8c8 Bright Ivory
#d5d0b3 Ivory
#c39f85 Tan Flesh
#142038 Dark Blue
#1d2347 Dark Purple
#3c4036 Dark Camo Green
#9c473b Burnt Orange
#d09c4a Yellow Ochre
#88b423 Bright Yellow Green
#353130 Black Brown
#c6b49d Olive Flesh
#8d5345 Shadow Flesh
#fad8d5 Pale Pink
#2a3235 Dark Neutral Grey
#abaea7 Bright Neutral Grey
#13a2b3 Turquoise
#7fa2c0 Grey Blue
#30353c Blue Black
#333c36 Black Green
#d8f4e8 Bright Pale Green
#6d2f23 Burnt Sienna
#fdf1b1 Pale Yellow
#ac9e6b Khaki
#5f481b Dark Golden Brown
#c8b5d5 Faded Plum
#879245 Yellow Green
#9aa37f Faded Green
#3ba08c Bright Jade
#674137 Dark Flesh
#733739 Burgundy
#8e5384 Plum
#f2a0ad Pink
#f6c847 Warm Yellow
#f6c67c Warm Flesh
#54544a Warm Grey
#5e5e5e Neutral Grey
` },
  { type: 'Metallic', metallic: true, paints: `
#9a9e9d Silver
#9c8d64 Light Bronze
#925b38 Copper
#b47a30 Rich Gold
#9e9b8a White Gold
#25292c Dark Silver
#bc9866 Bright Gold
#5e4935 Bronze
` },
  { type: 'Transparent', paints: `
#09125d Transparent Blue
#90111c Transparent Red
#194631 Transparent Green
#e6b802 Transparent Yellow
#a22207 Transparent Orange
#16172b Transparent Purple
#372525 Transparent Brown
#1d1e22 Transparent Black
#f5f5f5 Transparent White
` },
  { type: 'Shade', paints: `
#080505 Black Wash
#2c170e Brown Wash
#734238 Flesh Wash
` },
  { type: 'Contrast', paints: `
#1f367f 1-Step Blue
#692064 1-Step Royal Purple
#a62021 1-Step Crimson
#1e1e1f 1-Step Dark Blue Black
#d39c1f 1-Step Warm Yellow
#1c2e1d 1-Step Dark Green
#b35142 1-Step Shadow Flesh
#265c4f 1-Step Graphite Green
#3f3f3f 1-Step Graphite Grey
#23201c 1-Step Dark Green Brown
#49211e 1-Step Warm Brown
#c32220 1-Step Orange
#71231c 1-Step Rust
#803a38 1-Step Scarlet Red
#807735 1-Step Olive Yellow
#36384f 1-Step Dark Purple
#493836 1-Step Dark Brown
#374e54 1-Step Dark Green Blue
#74868b 1-Step Bright Slate Grey
#788a35 1-Step Yellow Green
#353a7c 1-Step Deep Blue
#866e3b 1-Step Bronze Yellow
#385a67 1-Step Dark Turquoise
#393939 1-Step Black
#906322 1-Step Dark Golden Brown
#a99049 1-Step Khaki
#9b4a21 1-Step Burnt Orange
#546a38 1-Step Camo Green
#3d1e22 1-Step Dark Plum
#807e95 1-Step Faded Lavender
#2e4b6b 1-Step Dark Grey Blue
#1c6460 1-Step Jade
#755d4d 1-Step Bright Brown Grey
#c49b7d 1-Step Tan Flesh
#b04281 1-Step Magenta
#7a9759 1-Step Faded Green
` },
  { type: 'Matte', paints: `
#2c4855 Dark Jade
#262a3f Payne's Grey
#3b3053 Royal Purple
#c4e8ed White Blue
#a68e86 Beige Red
#6a7546 Dark Yellow Green
#b7b4a6 Dark Ivory
#e0b16f Dark Warm Flesh
#703e2f Warm Brown
#80303f Dark Magenta
#3b2229 Dark Plum
#715d60 Red Grey
#09202e Dark Sea Ben
#3b2313 Petroleum Brown
#2e1b1b Dark Burgundy
#296155 Green Oxide
#8f5d4c Advanced Flesh Tone
#f1d0a1 Heavy Warm White
#3e1714 Dark Crimson
#194245 Dark Emerald
#e6e6e6 Heavy Titanium White
#4b4945 Brown Grey
#8d857e Bone
#403120 Dark Green Brown
#5b4028 Dark Orange Brown
#8e5c27 Orange Brown
#7e603e Caramel Brown
#dda55b Bright Yellow Ochre
#fff7cc Bright Pale Yellow
#e53941 Orange Red
#c32c5b Dark Hot Pink
#12a361 Bright Green
#167d94 Dark Turquoise
#3d5eab Ultramarine
#f9d967 Bismuth Yellow
#863531 Red Oxide
#804c31 Orange Oxide
#131212 Satin Black
#4e3e28 Drab Brown
#f79b7d Bright Shadow Flesh
#f4702a Nova Orange
` },
  { type: 'Metallic', metallic: true, paints: `
#3f311f Dark Bronze
#463d2f Magnesium
` },
  { type: 'Matte', prefix: 'amp-', paints: `
#646566 Cool Grey
#492221 Black Red
#202028 Dark Navy Blue
#7f5d45 Beige Grey
#cb7a21 Orange Yellow
#ca9471 Peach Flesh
#75847f Bright Green Blue
#303036 Slate Grey
#c43020 Red Orange
#633425 Burnt Umber
#715037 Green Brown
#6e5e53 Bright Brown Grey
#4b443b Grey Green
` },
  { type: 'Metallic', metallic: true, prefix: 'amp-', paints: `
#4b4b4c Steel
` },
  { type: 'Shade', prefix: 'amp-', paints: `
#661f22 Magenta Wash
#2b211e Petroleum Brown Wash
#2c2522 Brown Grey Wash
#202122 Payne's Grey Wash
` },
  { type: 'Fluorescent', paints: `
#ef3a37 Fluorescent Red
#f04d26 Fluorescent Orange
#f2dd26 Fluorescent Yellow
#3fb549 Fluorescent Green
#a32388 Fluorescent Purple
#ee387c Fluorescent Pink
` },
  { type: 'Primer', paints: `
#18191b Primer Black
#e7e9e4 Primer White
#303839 Primer Dark Neutral Grey
#3a3f39 Primer Dark Camo Green
#404240 Primer Black Brown
` },
  { type: 'Technical', paints: `
#d3d4cc Metallic Medium
#f3f3f3 Glaze & Wash Medium
#f3f3f3 1-Step Special Sauce Medium
#f3f3f3 Gloss Varnish
#f3f3f3 Matte Varnish
` },
]);
