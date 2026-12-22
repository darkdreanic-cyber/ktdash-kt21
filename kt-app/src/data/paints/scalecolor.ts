// Scalecolor by Scale75: matte acrylics. Colours from the open miniature-paints database (MIT, see NOTICE.md), names as in
// the maker's shop (December 2026).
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
#566345 Ardenes Green
#d0b393 Basic Flesh
#6c8997 Bering Blue
#efd2b0 Birch
#2c2c2c Black
#004834 Black Forest Green
#422a2a Black Leather
#912727 Blood Red
#00563e Boreal Green
#7b7170 Brown Grey
#4d2c1d Brown Leather
#164765 Cantabric Blue
#75b6b0 Caribbean Blue
#2a4f58 Caspian Blue
#383b4a Deep Blue
#701b20 Deep Red
#583d22 Dubai Brown
#363636 Eclipse Grey
#c9d161 Fall Green
#66736c Field Grey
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
#4d73b2 Mediterranean Blue
#d2ceb5 Mojave White
#253b6d Navy Blue
#a06337 Orange Leather
#f1d9cf Pale Skin
#554d4b Petroleum Grey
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
#414d97 Tesla Blue
#b09f81 Thar Brown
#604673 Violet Blue
#7d6450 Walnut
#ffffff White
#f6e1c6 White Sands
` },
  { type: 'Air', paints: `
#8c1a1a Blood Red (Drop & Paint)
#6f4630 Brown Skin (Drop & Paint)
#7a7a45 Light Olive (Drop & Paint)
#a9c23a Lime (Drop & Paint)
#55622d Moss Green (Drop & Paint)
#3f2f22 Natural Shade (Drop & Paint)
#22304a Navy Blue (Drop & Paint)
#4b5231 Olive Green (Drop & Paint)
#5a1f2c Wine Red (Drop & Paint)
` },
  { type: 'Metallic', metallic: true, paints: `
#9b9f90 Nacre
` },
]);
