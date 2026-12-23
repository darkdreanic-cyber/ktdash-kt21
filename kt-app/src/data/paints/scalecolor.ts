// Scalecolor by Scale75: matte acrylics. Colours from the open miniature-paints database (MIT) with corrections (see NOTICE.md), names as in
// the maker's shop (December 2026).
// Drop & Paint: the maker's colour card of 2024.
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const SCALECOLOR = defineRange('scalecolor', 'Scale75', 'Scalecolor', 'Scalecolor', [
  { type: 'Matte', paints: `
#3c3c42 Abyssal Blue
#2691a8 Adriatic Blue
#58404c African Shadow
#e5422d Aldebaran Red
#d43625 Antares Red
#485a67 Anthracite Grey
#8e6943 Arabic Shadow
#bac0d8 Arctic Blue
#595f45 Ardenes Green
#ca8f74 Basic Flesh
#5b849b Bering Blue
#d2c0a2 Birch
#282626 Black
#2a4e44 Black Forest Green
#48343c Black Leather
#9e3430 Blood Red
#20615b Boreal Green
#6e6362 Brown Grey
#6b4435 Brown Leather
#334b69 Cantabric Blue
#50aeae Caribbean Blue
#415e70 Caspian Blue
#393645 Deep Blue
#7b312e Deep Red
#6e5039 Dubai Brown
#3f3a3f Eclipse Grey
#c7c572 Fall Green
#647061 Field Grey
#c44059 Fuchsia
#625742 Gobi Brown
#fbb27a Golden Skin
#464a50 Graphene Grey
#818082 Graphite
#7d474a Indian Shadow
#23a041 Irati Green
#a28959 Iroko
#ab432b Kalahari Orange
#f0b684 Light Skin
#dc6832 Mars Orange
#2d6eba Mediterranean Blue
#ddccb4 Mojave White
#252b4b Navy Blue
#9f6341 Orange Leather
#e3c3b1 Pale Skin
#3e3b3b Petroleum Grey
#d6826e Pink Flesh
#8e8181 Rainy Grey
#583f44 Red Leather
#d3a248 Sahara Yellow
#b18a83 Sandalwood
#82873f Sherwood Green
#3c95d8 Sky Blue
#f6d05b Sol Yellow
#73d16a Spring Green
#6d3760 Sunset Purple
#f9db90 Tenere Yellow
#314ba7 Tesla Blue
#c0a785 Thar Brown
#564173 Violet Blue
#7b6259 Walnut
#f6f5f6 White
#eee4d5 White Sands
` },
  { type: 'Air', paints: `
#d41135 Blood Red (Drop & Paint)
#b36947 Brown Skin (Drop & Paint)
#68a130 Light Olive (Drop & Paint)
#c1d100 Lime (Drop & Paint)
#345424 Moss Green (Drop & Paint)
#6e3b10 Natural Shade (Drop & Paint)
#005071 Navy Blue (Drop & Paint)
#778728 Olive Green (Drop & Paint)
#80224e Wine Red (Drop & Paint)
` },
  { type: 'Metallic', metallic: true, paints: `
#cec3b8 Nacre
` },
]);
