// Scalecolor by Scale75: matte acrylics. Colours from the open miniature-paints database (MIT) with corrections (see NOTICE.md), names as in
// the maker's shop (December 2026).
// Drop & Paint: the maker's colour card of 2024.
import { defineRange } from './define.ts';

export const SCALECOLOR = defineRange('scalecolor', 'Scale75', 'Scalecolor', 'Scalecolor', [
  { type: 'Matte', paints: `
#292a2f Abyssal Blue
#128a9b Adriatic Blue
#56424b African Shadow
#be331e Aldebaran Red
#c11e21 Antares Red
#42424c Anthracite Grey
#7c6833 Arabic Shadow
#9fb3bc Arctic Blue
#45503a Ardenes Green
#b37c5f Basic Flesh
#6c8997 Bering Blue
#c6c1a9 Birch
#111011 Black
#004834 Black Forest Green
#422a2a Black Leather
#912727 Blood Red
#00563e Boreal Green
#594f51 Brown Grey
#4d2c1d Brown Leather
#164765 Cantabric Blue
#75b6b0 Caribbean Blue
#2c404d Caspian Blue
#383b4a Deep Blue
#701b20 Deep Red
#583d22 Dubai Brown
#363636 Eclipse Grey
#c9d161 Fall Green
#576255 Field Grey
#aa336b Fuchsia
#6e5a3f Gobi Brown
#edc89c Golden Skin
#4a515b Graphene Grey
#8b8c87 Graphite
#673d3f Indian Shadow
#008721 Irati Green
#b28f4d Iroko
#a3563c Kalahari Orange
#e2b890 Light Skin
#af6631 Mars Orange
#2b5a96 Mediterranean Blue
#d2ceb5 Mojave White
#253b6d Navy Blue
#a06337 Orange Leather
#f1d9cf Pale Skin
#3e3737 Petroleum Grey
#d1928d Pink Flesh
#8b8683 Rainy Grey
#5f3634 Red Leather
#aa852d Sahara Yellow
#b89086 Sandalwood
#7d853a Sherwood Green
#2496c8 Sky Blue
#eccb00 Sol Yellow
#7fb953 Spring Green
#622e54 Sunset Purple
#e5c76f Tenere Yellow
#3138a0 Tesla Blue
#b09f81 Thar Brown
#604673 Violet Blue
#7d6450 Walnut
#ffffff White
#f6e1c6 White Sands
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
#9b9f90 Nacre
` },
]);
