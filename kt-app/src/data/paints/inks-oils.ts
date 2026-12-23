// The artist inks, oils, pigments and other effects that Elminiaturista and NRM Paint use beside their acrylics.
// Colours as measured in Elminiaturista's guides, or by eye where those show no swatch; the magenta oil from AK's shop.
import { defineRange } from './define.ts';

export const INKS_OILS = defineRange('inks-oils', 'Several makers', 'Inks, Oils & Pigments', 'Inks & Oils', [
  { type: 'Transparent', brand: 'Liquitex', paints: `
#0a0a0a Liquitex Carbon Black Ink
#001595 Liquitex Phthalo Blue Ink
#fefefe Liquitex Titanium White Ink` },
  { type: 'Fluorescent', brand: 'Daler Rowney', paints: `
#00f04f Daler Rowney Fluorescent Green Ink
#d608b3 Daler Rowney Fluorescent Magenta Ink
#fe7e00 Daler Rowney Fluorescent Orange Ink
#fe6158 Daler Rowney Fluorescent Red Ink
#f3fe62 Daler Rowney Fluorescent Yellow Ink` },
  { type: 'Transparent', brand: 'Schmincke', paints: `
#c4007a Schmincke Aero Color Magenta
#00899b Schmincke Aero Color Turquoise` },
  { type: 'Contrast', brand: 'AMMO by Mig and Big Child Creatives', paints: `
#dc1f19 Ionic Red` },
  { type: 'Fluorescent', brand: 'AK Interactive', paints: `
#2f6bff AK Blue Fluor Enamel
#38f53c AK Green Fluor Enamel
#febd01 AK Light Orange Fluor Enamel
#fe7200 AK Orange-Yellow Fluor Enamel
#fe3a2a AK Red Fluor Enamel
#f6fb1e AK Yellow Fluor Enamel` },
  { type: 'Technical', brand: 'Ammo by Mig', paints: `
#141414 Oilbrusher Black
#17264a Oilbrusher Dark Blue
#4f2526 Oilbrusher Dark Brown
#558247 Oilbrusher Grass Green
#003630 Oilbrusher Mecha Dark Green
#5d946a Oilbrusher Mecha Light Green
#c6041c Oilbrusher Red
#8d351f Oilbrusher Rust
#3b233c Oilbrusher Space Purple
#fefefe Oilbrusher White
#0d0d12 Ammo Black Night Wash
#0c0c0c Ammo Black Wash
#1d1000 Ammo Dark Brown Wash
#342a21 Ammo Fresh Engine Oil
#a2562b Ammo Light Rust Wash
#3c2b1e Ammo Track Wash` },
  { type: 'Technical', brand: 'Abteilung 502', paints: `
#9d1e52 Abteilung Magenta Oil
#521719 Abteilung Track Rust Pigment` },
  { type: 'Technical', brand: 'Rembrandt', paints: `
#17150f Rembrandt Ivory Black Oil` },
  { type: 'Technical', brand: 'Scale75', paints: `
#8e1a1c Scale75 Paris Red Oil
#0e2a47 Scale75 Prussian Blue Oil
#6b2a45 Scale75 Red Mauve Oil` },
  { type: 'Technical', brand: 'Dirty Down', paints: `
#5c6b2a Dirty Down Moss
#8a4a1f Dirty Down Rust
#6fae9a Dirty Down Verdigris` },
  { type: 'Technical', brand: 'AK Interactive', paints: `
#6a210e AK Burnt Rust Red Pigment
#3a2a1c AK Dark Mud Enamel
#38270d AK Dark Rust Pigment
#984229 AK Medium Rust Pigment
#c8702f AK Light Rust Pigment
#ffffff AK Gloss Varnish` },
  { type: 'Technical', brand: 'Ammo by Mig', paints: `
#5c5346 Ammo Factory Dirt Ground Pigment
#7f3333 Ammo Primer Red Pigment
#a94b29 Ammo Vietnam Earth Pigment` },
  { type: 'Technical', brand: 'Vallejo', paints: `
#63341c Vallejo Burnt Siena Pigment
#715348 Vallejo Burnt Umber Pigment
#9f7c5a Vallejo Dark Yellow Ochre Pigment
#ffffff Vallejo Gloss Varnish` },
]);
