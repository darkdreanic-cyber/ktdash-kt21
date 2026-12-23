// Colour schemes and model guides from White Dwarf 525 to 527 (June to August 2026). How to write one: see define.ts.
import type { Preset, SchemeSource } from '../../core/paint.ts';
import { preset } from './define.ts';

const WD525 = (pages: string): SchemeSource => ({ kind: 'white-dwarf', title: `White Dwarf 525 (June 2026), ${pages}` });
const WD526 = (pages: string): SchemeSource => ({ kind: 'white-dwarf', title: `White Dwarf 526 (July 2026), ${pages}` });
const WD527 = (pages: string): SchemeSource => ({ kind: 'white-dwarf', title: `White Dwarf 527 (August 2026), ${pages}` });

const SCHEMES: Preset[] = [
  preset('Blood Ravens (Dawn of War)', ['space-marines.blood-ravens'], WD526('pp. 14-15'), [
    ['primary: red armour', ['Chaos Black (Spray) | Undercoat', 'Mephiston Red | Basecoat', 'Khorne Red | Wash / Recess Shade', 'Incubi Darkness | Wash / Recess Shade | recesses, built up in several layers for a gradient', 'Evil Sunz Scarlet | Edge Highlight', 'Squig Orange | Edge Highlight'], 'The blue-green shade dulls the red into natural shadows and a weathered look.'],
    ['secondary: bone shoulder pads', ['Wraithbone | Basecoat', 'Karak Stone | Wash / Recess Shade', 'Baneblade Brown | Wash / Recess Shade | recesses', 'Wraithbone | Glaze | highlight', 'White Scar | Edge Highlight']],
    ['Black trim', ['Abaddon Black | Basecoat', 'Corvus Black | Edge Highlight', 'Mechanicus Standard Grey | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['cloth: cloak', ['Rakarth Flesh | Basecoat', 'Karak Stone | Wash / Recess Shade', 'XV-88 | Wash / Recess Shade | recesses', 'Wraithbone | Glaze | highlight', 'White Scar | Edge Highlight']],
    ['Gold details', ['Retributor Armour | Basecoat', 'Canoptek Alloy | Edge Highlight', 'Coelia Greenshade | Wash / Recess Shade | recesses, for a tarnished look', 'Volupus Pink | Wash / Recess Shade | recesses', 'Stormhost Silver | Edge Highlight']],
    ['Stone Crux Terminatus', ['Dawnstone | Basecoat', 'Rhinox Hide | Glaze', 'Abaddon Black | Wash / Recess Shade | recesses', 'Administratum Grey | Edge Highlight', 'White Scar | Edge Highlight']],
    ['Dark skin', ['Dryad Bark | Basecoat', 'Abaddon Black | Glaze', 'Knight-Questor Flesh | Edge Highlight']],
  ]),
  preset('Blood Angels (Armageddon)', ['space-marines.blood-angels'], WD527('pp. 26-27'), [
    ['primary: red armour', ['Mephiston Red (Spray) | Undercoat', 'Mephiston Red | Basecoat | a thin coat over the spray', 'Agrax Earthshade | Wash / Recess Shade | recesses', 'Evil Sunz Scarlet | Edge Highlight | chunky, twice as wide as the next one', 'Fire Dragon Bright | Edge Highlight'], 'A slightly bigger brush helps with the chunky highlight.'],
    ['metal', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Black gun casing', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight', 'Stormhost Silver | Edge Highlight | dots on the rivets']],
    ['Leather straps', ['Dryad Bark | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses', 'Skavenblight Dinge | Edge Highlight', 'Stormvermin Fur | Edge Highlight']],
    ['Gold details', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Purity seals', ['Screamer Pink | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Pink Horror | Edge Highlight', 'Kislev Flesh | Edge Highlight']],
    ['Black details', ['Corvus Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Administratum Grey | Edge Highlight'], 'The soft joints and the knee.'],
    ['basing', ['Armageddon Dust + Agrellan Earth | Texture | both on the base, not mixed', 'Agrax Earthshade | Wash / Recess Shade', 'Ushabti Bone | Drybrush'], 'The ash wastes of Armageddon.'],
  ]),
  preset('Imperial Fists: box art yellow (display)', ['space-marines.imperial-fists'], WD526('p. 96'), [
    ['primary: yellow armour', ['Skrag Brown + Yriel Yellow | Basecoat | 1:4', 'Deathclaw Brown | Wash / Recess Shade | recesses', 'Doombull Brown | Wash / Recess Shade', 'Yriel Yellow | Glaze | highlight', 'Flash Gitz Yellow | Edge Highlight', 'Dorn Yellow | Edge Highlight'], 'Start from a smooth basecoat and thin the shades with Contrast Medium. Warm browns give depth.'],
    ['Battle damage', [], 'Keep it to a minimum.'],
  ]),
  preset('Order of the Argent Shroud Novitiates', ['adepta-sororitas.order-of-the-argent-shroud', 'adepta-sororitas.novitiates'], WD526('p. 116'), [
    ['primary: silver armour', ['Chaos Black (Spray) | Undercoat', 'Runefang Steel | Drybrush', 'Black Templar | Wash / Recess Shade | thinned', 'Runefang Steel | Edge Highlight']],
    ['accent: red details', ['Mephiston Red | Basecoat', 'Wild Rider Red | Edge Highlight', 'Troll Slayer Orange | Edge Highlight', 'Gal Vorbak Red + Rhinox Hide | Glaze | for the shading']],
    ['cloth: ivory cloth', ['Rakarth Flesh | Basecoat', 'Guilliman Flesh | Wash / Recess Shade', 'Rakarth Flesh | Layer', 'Wraithbone | Layer']],
    ['Dark leather', ['Corvus Black | Basecoat', 'Lupercal Green | Edge Highlight', 'Kabalite Green | Edge Highlight', 'Lothern Blue | Edge Highlight | fine', 'Abaddon Black | Wash / Recess Shade | to deepen the shadows']],
  ]),
  preset('Alpha Legion: blue-green armour (display)', ['chaos-space-marines.alpha-legion'], WD526('p. 96'), [
    ['primary: blue-green armour', ['Abaddon Black + Kantor Blue + Kabalite Green + Sotek Green | Basecoat | 1:2:2:2', 'Abaddon Black + Kantor Blue | Wash / Recess Shade | 1:1, recesses', 'Abaddon Black + Kantor Blue + Sybarite Green | Glaze | 1:1:2', 'Sybarite Green | Glaze | highlight', 'Gauss Blaster Green | Edge Highlight'], 'Deep glazes reach far up the armour panels, so that the colour seems to shift.'],
    ['metal: trim', [], 'Silver.'],
  ]),
  preset('Night Lords: midnight armour (display)', ['chaos-space-marines.night-lords', 'chaos-space-marines.nemesis-claw'], WD526('p. 97'), [
    ['primary: midnight blue armour', ['Kantor Blue + Caledor Sky | Basecoat | 3:1', 'Abaddon Black + Kantor Blue | Wash / Recess Shade | 1:1', 'Abaddon Black | Wash / Recess Shade | recesses', 'Caledor Sky | Edge Highlight', 'Teclis Blue | Edge Highlight', 'Lothern Blue | Edge Highlight', 'Blue Horror | Edge Highlight | dots on the corners']],
    ['Lightning', ['Caledor Sky | Layer', 'Teclis Blue | Layer', 'Lothern Blue | Layer', 'Blue Horror | Layer'], 'The highlight colours of the armour. Use it sparingly, on large empty plates such as greaves and knee pads, branching out downwards. Trim: warm gold.'],
  ]),
  preset('Goffs (Armageddon)', ['orks.goffs', 'orks.greenskins', 'orks.nobz-mob'], WD527('pp. 28-29'), [
    ['Skin', ['Death Guard Green (Spray) | Undercoat', 'Orruk Flesh | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Orruk Flesh | Layer', 'Ogryn Camo | Edge Highlight', 'Screaming Skull | Edge Highlight | dots on the highest points']],
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight', 'Stormhost Silver | Edge Highlight | dots on the rivets']],
    ['metal', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Brass', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['cloth: shirt', ['Rakarth Flesh | Basecoat', 'Seraphim Sepia | Wash / Recess Shade | recesses', 'Wraithbone | Edge Highlight', 'Pallid Wych Flesh | Edge Highlight'], 'Swap the colours of shirt, trousers and straps within a mob for a ragtag look.'],
    ['cloth: trousers', ['Steel Legion Drab | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | recesses', 'Baneblade Brown | Edge Highlight', 'Karak Stone | Edge Highlight']],
    ['Leather straps', ['Mournfang Brown | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | recesses', 'Skrag Brown | Edge Highlight', 'Deathclaw Brown | Edge Highlight']],
    ['White markings', ['Corax White | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | recesses', 'White Scar | Edge Highlight']],
  ]),
  preset('Hive Fleet Leviathan: white exoskeleton (display)', ['tyranids.hive-fleet-leviathan', 'tyranids.hive-fleet', 'tyranids.raveners'], WD526('p. 95'), [
    ['primary: white exoskeleton', ['Wraithbone | Basecoat', 'Screamer Pink + Wraithbone | Wash / Recess Shade | 1:1', 'Barak-Nar Burgundy | Wash / Recess Shade | recesses', 'Wraithbone + White Scar | Glaze | 1:1, highlight', 'White Scar | Edge Highlight'], 'Smooth and hard, unlike the striped carapace. Several very thin glazes are fine, with a little more pink for each shade.'],
    ['Joints', ['Volupus Pink | Glaze', 'Wraithbone + White Scar | Edge Highlight | 1:1']],
  ]),
];

/** Listed in MODEL_GUIDES (models.ts). */
const GUIDES: Preset[] = [
  preset('Sanguinary Guard: lightning blade', ['space-marines.blood-angels'], WD526('p. 94'), [
    ['Power sword blade', ['Abaddon Black + Kantor Blue | Basecoat | 1:1', 'Kantor Blue | Glaze | highlight', 'Sotek Green | Glaze | highlight', 'Baharroth Blue | Edge Highlight', 'Baharroth Blue + White Scar | Edge Highlight | 1:1', 'White Scar | Edge Highlight | dots'], 'Thin glazes give the crystal blade its gradient. The lightning comes after them.'],
    ['Power sword lightning', ['Baharroth Blue | Layer', 'Baharroth Blue + White Scar | Layer | 1:1', 'White Scar | Layer | dots'], 'The highlight colours of the blade. Vary the angles and add jagged spars: from one spot it looks like the branches of a tree.'],
  ]),
  preset('Imperial Fists Apothecary Biologis', ['space-marines.imperial-fists'], WD526('p. 124'), [
    ['primary: white armour', ['Corax White (Spray) | Undercoat', 'Apothecary White | Contrast / Slapchop | as a shade', 'Corax White | Edge Highlight', 'White Scar | Edge Highlight'], 'Paint the arms, backpack and base apart, so that drybrushing the base does not dirty the armour.'],
    ['Specimen flask windows', ['Leadbelcher | Basecoat', 'Dark Angels Green | Contrast / Slapchop | the silver below gives a metallic look']],
  ]),
  preset('Knight Defender: deep red armour', ['imperial-knights'], WD526('p. 97'), [
    ['primary: deep red armour', ['Abaddon Black + Khorne Red | Basecoat | 1:1, very smooth; an airbrush helps']],
    ['highlight: armour edges', ['Khorne Red | Edge Highlight', 'Wazdakka Red | Edge Highlight', 'Wazdakka Red + Wraithbone | Edge Highlight | 1:1', 'Wazdakka Red + Wraithbone | Edge Highlight | 1:2', 'Wraithbone | Edge Highlight | dots on the corners'], 'Keep the edges thin and tidy: brush strokes show on plates this large.'],
  ]),
  preset('Legio Honorum Warlord Titan', ['adeptus-mechanicus'], WD525('pp. 118-119'), [
    ['primary: red armour', ['Abaddon Black | Basecoat', 'Mephiston Red | Airbrush | leave the black showing at the edges']],
    ['Gold trim', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Liberator Gold | Edge Highlight', 'Stormhost Silver | Edge Highlight | also dots on the rivets']],
  ]),
  preset('Warsmith Kravek Morne', ['chaos-space-marines.iron-warriors'], WD526('p. 124'), [
    ['primary: oily metal armour', ['Leadbelcher | Basecoat', 'Nuln Oil + Ardcoat Gloss Varnish | Wash / Recess Shade | only a little Ardcoat, for a shiny, oily finish']],
    ['basing', ['Incubi Darkness | Basecoat', 'Thunderhawk Blue | Drybrush', 'Fenrisian Grey | Drybrush'], 'Kept matt, as a contrast to the metal.'],
  ]),
  preset('Evil Sunz Warboss', ['orks.evil-sunz'], WD527('p. 126'), [
    ['primary: red armour', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Khorne Red | Layer', 'Wazdakka Red | Edge Highlight', 'Wild Rider Red | Edge Highlight']],
    ['cloth: trousers', [], 'Blue, to set off the red.'],
  ]),
  preset('Ork Mega-mekaknight', ['orks'], WD525('pp. 120-121'), [
    ['Rust', ['Chaos Black (Spray) | Undercoat', 'Rhinox Hide | Airbrush', 'Mournfang Brown | Stipple', 'Skrag Brown | Stipple'], 'Salt weathering: over the finished rust, spray water and sprinkle salt. Let it dry, paint the blue and orange panels, then wash the model and gently brush the salt away.'],
    ['primary: blue armour', ['Russ Grey | Airbrush', 'Druchii Violet | Airbrush | shade', 'Fenrisian Grey | Airbrush | highlight']],
    ['secondary: orange armour', ['Troll Slayer Orange | Basecoat', 'Fuegan Orange | Wash / Recess Shade', 'Fire Dragon Bright | Stipple']],
    ['metal', ['Leadbelcher | Airbrush', 'Nuln Oil | Wash / Recess Shade', 'Ironbreaker | Stipple']],
  ]),
  preset('Genestealer Cults mining vehicle', ['genestealer-cults'], WD526('p. 35'), [
    ['primary: yellow armour with salt weathering', ['Dryad Bark | Airbrush | the rust colour', 'White Scar | Airbrush | after the salt and hairspray', 'Yriel Yellow | Airbrush', 'Ardcoat Gloss Varnish | Varnish | the page uses a gloss spray', 'Steel Legion Drab | Edge Highlight'], 'Salt weathering: once the brown is dry, spray water, sprinkle salt where rust should show, let it dry and seal it with hairspray. After the yellow and the transfers, scrub the salt away with a damp brush.'],
    ['metal', ['Leadbelcher | Basecoat', 'Stormhost Silver | Drybrush', 'Agrax Earthshade + Biel-Tan Green | Wash / Recess Shade | 1:1, on the pistons', 'Agrax Earthshade | Wash / Recess Shade']],
    ['Blue plasma coils', ['Temple Guard Blue | Basecoat', 'Ultramarines Blue | Drybrush | shade', 'Ultramarines Blue + Talassar Blue | Drybrush | 1:1, shade', 'Temple Guard Blue + White Scar | Wash / Recess Shade | 1:1, recesses, as a highlight', 'White Scar + Contrast Medium | Wash / Recess Shade | 1:1, recesses, as a highlight']],
    ['Dirt', [], 'Weathering powders and oil paints, sealed with a matt varnish spray.'],
  ]),
];

export const WHITE_DWARF_525_527_PRESETS: Preset[] = [...SCHEMES, ...GUIDES];
