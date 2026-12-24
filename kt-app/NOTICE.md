# Credits and sources

Paints and painting first, then the maps. The site's other credits are in [../README.md](../README.md).

## Paints

The paint lists in `src/data/paints/` were put together from:

- **miniature-paints** by Rick Fleuren (https://github.com/Arcturus5404/miniature-paints), under the MIT licence below: names and colours of the
  Pro Acryl and Scale75 paints, and of Citadel's metallic, gem and retired paints.
- **The makers' own shops**: which paints are sold and what they are called, and the colours of the other Citadel and Tone Pro paints
  (Games Workshop) and of the Pro Acryl 1-Step and AMP paints and Nova Orange (Monument Hobbies), read from the pictures of the paints in December 2026.
- **Stahly's swatches** (Tale of Painters, https://taleofpainters.com/paint-swatches/, sold at https://www.patreon.com/stahlytaleofpainters/shop):
  most colours were measured from his photographs of painted swatches; this app holds only the measured
  numbers, none of his pictures. Two Thin Coats, P3, Ionic, the TTCombat washes, Speedpaint, Xpress Color, Quick Gen and Deep Shade come from him alone.
  His dark tones are lightened a little and all are slightly less strong, as measured paint asks for; Citadel's pots, dry and Contrast paints and
  part of Quick Gen are halfway between his colour and the older one. Shades and one-coat paints also have the light and the dark tone of his swatch.
  For each paint on his charts the app also holds how it lies on his plate of raised tiles: how dark the grooves are beside the raised faces, how coarse
  the grain is, for shades and one-coat paints how far they cover the faces, and for metallics how they shine. Numbers only here too.
- **Corrections, December 2026**: all ranges were compared with the makers' current charts and pictures, other databases and painted samples.
  Citadel followed Games Workshop's 2026 chart, except where measured paint is closer to the old colour. In the other ranges a colour was
  replaced where the maker and another source agreed against it; a few single paints were set by hand from the maker's pictures. Used for this:
  - **Paint Commons** (https://github.com/paintcommons/catalog, CC0): its readings of Games Workshop's 2026 chart, for most Citadel paints still sold;
    others are averaged into some Pro Acryl and Vallejo Air colours.
  - **Paintdex** (https://github.com/s10-steve/paintdex, copyright (c) 2026 Paintdex contributors, MIT licence as below): the same chart, for Contrast paints.
  - **Hobby Desk**: paint data from hobby-desk-data by Alex Parlett (https://github.com/alexparlett/hobby-desk-data), licensed under CC BY 4.0
    (https://creativecommons.org/licenses/by/4.0/). Adapted: averaged into some AK, Army Painter and Scale75 colours; two Green Stuff World colours are unchanged.
  - **Oldhammer forum** (https://forum.oldhammer.org): paints measured with a spectrophotometer. They tested the other sources and give six old Citadel paints their colour.
  - **Tale of Painters** by Stahly (https://taleofpainters.com/paint-swatches/): the free swatches and review photos, to test the others before his full swatches came in.
- **The painters' guides**: the inks, oils, pigments and effects of other makers. Their colours are estimates.

A colour on a screen only comes near a paint. Paint names are trademarks of their makers, who have nothing to do with this app.

## Schemes and photos

- The recipes of **Elminiaturista** (https://www.patreon.com/elminiaturista) and **NRM Paint** (https://www.patreon.com/nrmpaint) are short summaries of their painting guides,
  in our own words. The photos on them show their painters' models and belong to them.
- The other recipes name the book or issue they come from. The photos on them come from there, or from the book named under the photo, and belong to Games Workshop.

## Painting words

The meanings on the Painting Words page (`src/data/glossary.ts`) are our own wording. They were written after comparing painting books and guides
by Games Workshop, by other paint makers and by independent painters, and public pages; where these differ, we took the reading most of them
share. A few describe how our own recipes use a word. No sentence is quoted from any of them. Product names belong to their makers.

## Community maps

The Maps page names the maker under each of these maps.

- **Squad-Games** (https://www.squad-games.net/downloads): 6 packs, 92 maps, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
  "Designed by Squad-Games - www.squad-games.net". Adapted: each map is cropped to the board, and the terrain templates are redrawn from the sizes on its sheets.
- **Turning Point Tactics**: 5 packs, 46 maps.
- **Can You Roll a Crit?** (CYRAC, https://canyourollacrit.com): 7 packs, 45 maps.
- **New England Kill Team** (Zach D'Andrea-Ward and Will York; map graphics by KTCards): 1 pack, 5 maps.

Each pack's credit, link and licence are in `../data/maps.js`. For 9 of these 19 packs they come from `scripts/import/maps/packs.json`; the credit of the
others (Turning Point Tactics, and the five `cyrac-` packs) is set in `scripts/import/maps/build_terrain.py`, without a link.

Three of the terrain sets (`squad-games`, `nekt-decima`, `crit-decima`) are made from these makers' maps or sheets too, and carry the same credit.

## MIT licence of miniature-paints

Copyright (c) 2022 Rick Fleuren

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
