// Colour schemes for the Aeldari craftworlds and aspect shrines, the Harlequins and the Drukhari. How to write one: see define.ts.
import type { Preset, SchemeSource } from '../../core/paint.ts';
import { preset } from './define.ts';

const eavyMetal = (sheet: string): SchemeSource => ({ kind: 'guide', title: `'Eavy Metal recipe sheet: ${sheet}` });
const eldarGuide = (pages: string): SchemeSource => ({ kind: 'guide', title: `How to Paint Citadel Miniatures: Eldar, ${pages}` });
const harlequinGuide = (pages: string): SchemeSource => ({ kind: 'guide', title: `Warriors of the Laughing God: Harlequins Painting Guide, ${pages}` });
const darkEldarGuide = (pages: string): SchemeSource => ({ kind: 'guide', title: `Raiders of Commorragh: Dark Eldar Painting Guide, ${pages}` });
const whiteDwarf = (issue: string): SchemeSource => ({ kind: 'white-dwarf', title: `White Dwarf ${issue}` });
const visions = (issue: string): SchemeSource => ({ kind: 'white-dwarf', title: `Warhammer Visions ${issue}` });
const codex = (title: string): SchemeSource => ({ kind: 'book', title: `Codex: ${title}` });
const USUAL: SchemeSource = { kind: 'standard', title: 'Usual colours' };

const CRAFTWORLDS: Preset[] = [
  // Ulthwé
  preset('Ulthwé (display)', ['40k.aeldari.ulthwe'], eavyMetal('Ulthwe - Darren Latham'), [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Thunderhawk Blue | Edge Highlight', 'Fenrisian Grey | Edge Highlight', 'Blue Horror | Edge Highlight | dots on the sharpest points']],
    ['Yellow helmet', ['Yriel Yellow | Basecoat', 'Averland Sunset | Wash / Recess Shade | mixed with Skrag Brown', 'Skrag Brown | Wash / Recess Shade', 'Doombull Brown | Wash / Recess Shade | deepest recesses', 'Flash Gitz Yellow | Edge Highlight', 'Dorn Yellow | Edge Highlight'], 'Works over a white undercoat. Over black, paint Averland Sunset before the Yriel Yellow.'],
    ['Wraithbone guns', ['Zandri Dust | Basecoat', 'Ushabti Bone | Layer', 'Fyreslayer Flesh | Wash / Recess Shade', 'Wyldwood | Contrast / Slapchop + Wash / Recess Shade', 'Screaming Skull | Edge Highlight', 'White Scar | Edge Highlight'], 'The same steps give a bone helmet instead of a yellow one.'],
    ['metal: brass', ['Balthasar Gold | Basecoat', 'Runelord Brass | Layer', 'Wyldwood | Contrast / Slapchop + Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['accent: red details', ['Khorne Red | Basecoat', 'Mephiston Red | Layer', 'Evil Sunz Scarlet | Edge Highlight', 'Wild Rider Red | Edge Highlight', 'Troll Slayer Orange | Edge Highlight', 'Lugganath Orange | Edge Highlight']],
    ['Turquoise gems and lenses', ['Sotek Green | Basecoat', 'Temple Guard Blue | Layer', 'Baharroth Blue | Layer', 'Blue Horror | Edge Highlight', 'White Scar | Layer | dot']],
    ['Purple lenses', ['Screamer Pink | Basecoat', 'Screamer Pink | Layer | mixed with Blue Horror', 'Blue Horror | Edge Highlight', 'White Scar | Layer | dot']],
    ['basing', ['Zamesi Desert | Basecoat', 'Skrag Brown | Wash / Recess Shade', 'Doombull Brown | Wash / Recess Shade | in spots', 'Zamesi Desert | Drybrush', 'Ushabti Bone | Drybrush', 'Mournfang Brown | Basecoat | rim']],
  ]),
  preset('Ulthwé Black Guardians', ['40k.aeldari.ulthwe', 'killteam.aeldari.craftworld'], whiteDwarf('424 (November 2017), p. 124'), [
    ['primary: black armour', ['Chaos Black (Spray) | Undercoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Bone helmet', ['Corax White (Spray) | Undercoat', 'Ushabti Bone | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Ushabti Bone | Layer', 'White Scar | Edge Highlight'], 'Paint the heads apart from the bodies.'],
    ['Black faceplate, turquoise eyes and brow gem', ['Abaddon Black | Basecoat | faceplate only', 'Stegadon Scale Green | Basecoat | eyes and brow gem', 'Sotek Green | Layer', 'Baharroth Blue | Edge Highlight']],
    ['Wraithbone weapons', ['Zandri Dust | Basecoat', 'Ushabti Bone | Layer', 'Seraphim Sepia | Wash / Recess Shade', 'Ushabti Bone | Layer', 'White Scar | Edge Highlight']],
    ['accent: red plume', ['Mephiston Red | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Evil Sunz Scarlet | Layer', 'Kindleflame (Dry) | Drybrush']],
  ]),
  preset('Ulthwé Wraithknight', ['40k.aeldari.ulthwe'], whiteDwarf('402 (June 2013), p. 120'), [
    ['primary: black armour', ['Chaos Black (Spray) | Undercoat', 'Kantor Blue | Edge Highlight', 'Macragge Blue | Edge Highlight', 'Calgar Blue | Edge Highlight', 'Baharroth Blue | Edge Highlight'], 'Undercoat the legs, torso and arms apart, with putty on the joints so that they stay free of paint for the glue.'],
    ['secondary: yellow markings', ['Averland Sunset | Basecoat', 'Yriel Yellow | Layer', 'Flash Gitz Yellow | Layer', 'Dorn Yellow | Edge Highlight'], 'Three or four thin coats at each stage; let each one dry. Tape gives straight chevrons.'],
    ['Wraithbone head and guns', ['Mournfang Brown | Basecoat', 'Mournfang Brown | Layer | mixed with Ushabti Bone', 'Ushabti Bone | Layer', 'Screaming Skull | Edge Highlight | mixed with White Scar']],
  ]),

  // Biel-Tan
  preset('Biel-Tan Guardians', ['40k.aeldari.biel-tan', 'killteam.aeldari.craftworld'], whiteDwarf('462 (March 2021), p. 68'), [
    ['primary: white armour', ['Chaos Black (Spray) | Undercoat', 'Celestra Grey | Basecoat | 1:1 with Ulthuan Grey', 'Dark Reaper | Wash / Recess Shade | thinned, recesses only', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight'], 'Guardians are white with green details; vehicles and wraith constructs are green with white details.'],
    ['secondary: green helmet', ['Caliban Green | Basecoat | mixed with Warpstone Glow', 'Abaddon Black | Wash / Recess Shade | thinned', 'Warboss Green | Layer', 'Nurgling Green | Edge Highlight']],
    ['Black weapon', ['Abaddon Black | Basecoat', 'Eshin Grey | Layer', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Red spirit stones', ['Khorne Red | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Fire Dragon Bright | Layer', 'White Scar | Layer | dot'], 'Real spirit stones sit in a setting. The other bumps are armour.'],
  ]),
  preset('Biel-Tan Wraithguard', ['40k.aeldari.biel-tan'], eldarGuide('p. 31'), [
    ['primary: green body', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer', 'Biel-Tan Green | Wash / Recess Shade']],
    ['secondary: white head', ['Ulthuan Grey | Basecoat', 'Russ Grey | Wash / Recess Shade | thinned with Lahmian Medium', 'White Scar | Layer']],
    ['Gun glow', ['Sotek Green | Basecoat', 'Ulthuan Grey | Layer', 'Coelia Greenshade | Wash / Recess Shade']],
  ]),

  // Iyanden
  preset('Iyanden Storm Guardians', ['40k.aeldari.iyanden', 'killteam.aeldari.craftworld'], eldarGuide('pp. 34-60'), [
    ['primary: yellow armour', ['White Scar (Spray) | Undercoat | the guide uses Skull White spray', 'Casandora Yellow | Wash / Recess Shade', 'White Scar | Edge Highlight'], 'The wash straight over white is the yellow.'],
    ['secondary: blue armour', ['Kantor Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Alaitoc Blue | Edge Highlight', 'Hoeth Blue | Edge Highlight']],
    ['cloth: blue sash', ['Macragge Blue | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Hoeth Blue | Edge Highlight']],
    ['Helmet and faceplate', ['Chaos Black (Spray) | Undercoat | helmet', 'White Scar | Basecoat | faceplate; the guide uses Ceramite White', 'The Fang | Wash / Recess Shade | thinned with Lahmian Medium', 'White Scar | Layer'], 'The finished models have a blue helmet, painted like the blue armour.'],
    ['Tiger stripes', ['Averland Sunset | Basecoat', 'Yriel Yellow | Layer | thinner'], 'On the blue armour and the helmet.'],
    ['Spirit stones', ['Naggaroth Night | Basecoat', 'Genestealer Purple | Layer', 'White Scar | Layer | a curve along the lower edge', 'Druchii Violet | Glaze', 'White Scar | Layer | dot']],
    ['metal: sword blade', ['Leadbelcher | Basecoat', 'Ironbreaker | Layer', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Sword hilt and guns', ['Abaddon Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight']],
  ]),
  preset('Iyanden Wraithblades', ['40k.aeldari.iyanden'], eldarGuide('pp. 3-28'), [
    ['primary: yellow body', ['White Scar (Spray) | Undercoat | the guide uses Skull White spray', 'Casandora Yellow | Wash / Recess Shade', 'White Scar | Edge Highlight']],
    ['secondary: blue head, shoulder plates and sash', ['Macragge Blue | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Alaitoc Blue | Edge Highlight', 'Hoeth Blue | Edge Highlight'], 'The head gets Chaos Black spray first.'],
    ['Black grilles, ribbing and sword hilts', ['Abaddon Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight']],
    ['metal: ghostswords', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight', 'Druchii Violet | Wash / Recess Shade | thinned with Lahmian Medium']],
    ['Gold rune and gem settings', ["Gehenna's Gold | Basecoat", 'Agrax Earthshade | Wash / Recess Shade', 'Sycorax Bronze | Edge Highlight']],
    ['Spirit stones', ['Naggaroth Night | Basecoat', 'Genestealer Purple | Layer', 'White Scar | Layer | a curve along the lower edge', 'Druchii Violet | Wash / Recess Shade', 'White Scar | Layer | dot']],
  ]),
  preset('Iyanden Farseer', ['40k.aeldari.iyanden'], whiteDwarf('488 (May 2023), p. 7'), [
    ['primary: yellow parts', ['Averland Sunset | Basecoat | 1:1 with Yriel Yellow', 'Skrag Brown | Wash / Recess Shade | thinned', 'Doombull Brown | Wash / Recess Shade | recesses only', 'Yriel Yellow | Edge Highlight', 'Yriel Yellow | Edge Highlight | 1:1 with White Scar']],
    ['secondary: black armour', ['Abaddon Black | Basecoat', 'Abaddon Black | Edge Highlight | 1:1 with Kantor Blue', 'Kantor Blue | Edge Highlight | 1:1 with Dark Reaper', 'Thunderhawk Blue | Edge Highlight', 'Thunderhawk Blue | Edge Highlight | 1:1 with Blue Horror', 'Blue Horror | Edge Highlight']],
    ['cloth: black cloth', ['Abaddon Black | Basecoat', 'Abaddon Black | Edge Highlight | 1:1 with Eshin Grey', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Crystal blades', ['Ahriman Blue | Basecoat | 2:1 with Blue Horror', 'Sotek Green | Wash / Recess Shade | thinned', 'Abaddon Black | Wash / Recess Shade | 1:1 with Kantor Blue, recesses only', 'Blue Horror | Edge Highlight', 'Blue Horror | Edge Highlight | 1:1 with White Scar', 'White Scar | Edge Highlight']],
  ]),

  // Saim-Hann
  preset('Saim-Hann (Battle Ready)', ['40k.aeldari.saim-hann'], codex('Aeldari (10th edition), pp. 96-97'), [
    ['primary: red armour and cloth', ['Mephiston Red (Spray) | Undercoat', 'Mephiston Red | Basecoat | thin coats, over the spray too', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Evil Sunz Scarlet | Edge Highlight']],
    ['White helmets and cloth', ['Corax White | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only']],
    ['Black faceplate, boots and weapon shafts', ['Abaddon Black | Basecoat']],
    ['Gold trim and staff', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Gems last: red like the armour, or Alaitoc Blue, Nuln Oil and Hoeth Blue.'],
    ['metal: blades and weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Tassels, crests and robe lining', ['Corax White | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade']],
    ["Spiritseer's blade", ['Hoeth Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Corax White | Edge Highlight']],
    ['basing', ['Astrogranite | Texture', 'Nuln Oil | Wash / Recess Shade', 'Corax White | Drybrush', 'Abaddon Black | Basecoat | rim'], 'Rubble: Corax White, then Reikland Fleshshade.'],
  ]),
  preset('Saim-Hann Windriders', ['40k.aeldari.saim-hann'], whiteDwarf('424 (November 2017), pp. 125-127'), [
    ['primary: red armour', ['Mephiston Red (Spray) | Undercoat', 'Agrax Earthshade | Wash / Recess Shade', 'Mephiston Red | Layer', 'Evil Sunz Scarlet | Edge Highlight', 'Fire Dragon Bright | Edge Highlight'], 'On the canopy the wash goes into the recesses only. Its stripes are Abaddon Black between strips of masking tape.'],
    ['White helmet', ['Corax White (Spray) | Undercoat', 'Drakenhof Nightshade | Wash / Recess Shade | recesses only', 'White Scar | Layer']],
    ['Black faceplate and frame', ['Abaddon Black | Basecoat | the bike frame gets Chaos Black spray', 'Dark Reaper | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Spirit stones', ['Abaddon Black | Basecoat', 'Caliban Green | Layer', 'Warpstone Glow | Layer', 'Moot Green | Layer'], "Paint the setting first: Rhinox Hide, then Gehenna's Gold."],
    ['metal: exhausts', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush']],
    ['Leather pouch', ['Rhinox Hide | Basecoat', 'Doombull Brown | Layer']],
    ['Brass knuckles', ['Abaddon Black | Basecoat', "Gehenna's Gold | Layer"]],
    ['Jetbike controls', ['Kantor Blue | Basecoat', 'Temple Guard Blue | Layer | the lower edge', 'White Scar | Edge Highlight']],
    ['Rune armour (Farseer)', ["Gehenna's Gold | Basecoat", 'Auric Armour Gold | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Witchblade (Farseer)', ['Celestra Grey | Basecoat', 'Guilliman Blue | Glaze | thinned, let it pool', 'White Scar | Edge Highlight']],
  ]),
  preset('Saim-Hann (display)', ['40k.aeldari.saim-hann'], eavyMetal('Saim Hann Spirit Seer'), [
    ['primary: red armour', ['Mephiston Red | Basecoat', 'Khorne Red | Wash / Recess Shade | 2:1 with Abaddon Black', 'Mephiston Red | Layer | tidy up', 'Evil Sunz Scarlet | Edge Highlight | wide', 'Troll Slayer Orange | Edge Highlight', 'Fire Dragon Bright | Edge Highlight', 'Lugganath Orange | Edge Highlight']],
    ['cloth: red robes', ['Evil Sunz Scarlet | Basecoat', 'Mephiston Red | Wash / Recess Shade', 'Mephiston Red | Wash / Recess Shade | mixed with Incubi Darkness', 'Evil Sunz Scarlet | Layer', 'Wild Rider Red | Edge Highlight', 'Troll Slayer Orange | Edge Highlight', 'Troll Slayer Orange | Edge Highlight | 1:1 with Tau Light Ochre', 'Tau Light Ochre | Edge Highlight | 1:1 with Ushabti Bone, or use Ungor Flesh'], 'Thin glazes of Mephiston Red and Evil Sunz Scarlet smooth the steps.'],
    ['Robe lining', ['Screaming Skull | Basecoat', 'Ushabti Bone | Glaze | 2:1 with XV-88; start with little XV-88', 'Screaming Skull | Glaze', 'Screaming Skull | Glaze | mixed with White Scar', 'XV-88 | Wash / Recess Shade | only if needed; add Rhinox Hide for the deepest folds', 'Screaming Skull | Edge Highlight | mixed with White Scar', 'White Scar | Edge Highlight | only if needed'], 'Go back and forth between the shade mix and Screaming Skull until the change is smooth.'],
  ]),

  // Alaitoc
  preset('Alaitoc Guardians', ['40k.aeldari.alaitoc', 'killteam.aeldari.craftworld'], eldarGuide('p. 63'), [
    ['primary: blue armour', ['Kantor Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Russ Grey | Edge Highlight', 'Fenrisian Grey | Edge Highlight'], 'Paint the camouflage before the edges.'],
    ['Camouflage pattern', ['Alaitoc Blue | Layer', 'Russ Grey | Layer']],
    ['secondary: yellow helmet', ['White Scar | Basecoat | the guide uses Ceramite White', 'Casandora Yellow | Wash / Recess Shade', 'White Scar | Edge Highlight']],
  ]),
  preset('Alaitoc Hemlock Wraithfighter', ['40k.aeldari.alaitoc'], eldarGuide('p. 151'), [
    ['primary: blue hull', ['Macragge Blue | Basecoat', 'Alaitoc Blue | Layer', 'Hoeth Blue | Edge Highlight']],
    ['secondary: yellow parts', ['White Scar | Basecoat | the guide uses Ceramite White', 'Yriel Yellow | Layer', 'White Scar | Edge Highlight']],
    ['Black parts', ['Abaddon Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
  ]),

  // Altansar
  preset('Altansar', ['40k.aeldari.altansar', 'killteam.aeldari.craftworld'], whiteDwarf('473 (February 2022), pp. 110-113'), [
    ['primary: magenta armour', ['Chaos Black (Spray) | Undercoat', 'Gal Vorbak Red | Basecoat | 1:1 with Screamer Pink', 'Gal Vorbak Red | Wash / Recess Shade | the base mix 1:1 with Incubi Darkness, thinned', 'Screamer Pink | Edge Highlight | 1:1 with Evil Sunz Scarlet, wide', 'Evil Sunz Scarlet | Edge Highlight | 1:1 with Ushabti Bone, fine'], 'Mix a whole pot of each colour, so that the army matches. The Broken Chain on the canopy is thinned Ulthuan Grey, painted before the edges.'],
    ['Bone helmet', ['Wraithbone (Spray) | Undercoat', 'Ushabti Bone | Basecoat | two thin coats', 'Balor Brown | Wash / Recess Shade | thinned, recesses only', 'Screaming Skull | Edge Highlight'], 'A black helmet is right as well: paint it like the seat.'],
    ['White faceplate', ['Corax White | Basecoat', 'Dawnstone | Wash / Recess Shade | thinned, recesses only', 'White Scar | Edge Highlight']],
    ['Eye lenses', ['Macragge Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Calgar Blue | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Black seat', ['Abaddon Black | Basecoat', 'Dawnstone | Edge Highlight']],
    ['Jetbike screen', ['Kantor Blue | Basecoat', 'Abaddon Black | Wash / Recess Shade | with Lahmian Medium, darkest at the top', 'Calgar Blue | Edge Highlight']],
    ['metal: engine', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Spirit stones', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer | the lower half, on a slant', 'Moot Green | Edge Highlight | only the lower curve', 'White Scar | Layer | dot in the opposite top corner', 'Ardcoat Gloss Varnish | Varnish']],
  ]),
  preset('Altansar Guardians', ['40k.aeldari.altansar', 'killteam.aeldari.craftworld'], eldarGuide('p. 64'), [
    ['primary: purple armour', ['Screamer Pink | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Pink Horror | Edge Highlight']],
    ['Bone faceplate', ['Rakarth Flesh | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Pallid Wych Flesh | Edge Highlight']],
    ['Blue spirit stone', ['Teclis Blue | Basecoat', 'Ulthuan Grey | Layer', 'Waywatcher Green | Glaze']],
  ]),

  // The smaller craftworlds
  preset('Il-Kaithe Guardians', ['40k.aeldari.il-kaithe', 'killteam.aeldari.craftworld'], eldarGuide('p. 66'), [
    ['primary: green armour', ['Caliban Green | Basecoat', 'Warboss Green | Layer', 'Skarsnik Green | Edge Highlight']],
    ['secondary: purple helmet', ['Naggaroth Night | Basecoat', 'Xereus Purple | Layer', 'Genestealer Purple | Edge Highlight']],
    ['Bone shuriken catapult', ['Zandri Dust | Basecoat', 'Ushabti Bone | Layer', 'Screaming Skull | Edge Highlight']],
  ]),
  preset('Lugganath', ['40k.aeldari.lugganath', 'killteam.aeldari.craftworld'], whiteDwarf('522 (March 2026), p. 55'), [
    ['primary: orange armour', ['Zandri Dust (Spray) | Undercoat', 'Squig Orange | Basecoat | 1:1 with Troll Slayer Orange', 'Gal Vorbak Red | Wash / Recess Shade | thinned', 'Troll Slayer Orange | Edge Highlight', 'Fire Dragon Bright | Edge Highlight | 1:1 with Lugganath Orange']],
    ['Black details', ['Corvus Black | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Eshin Grey | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Grey weapons', ['Dark Reaper | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Thunderhawk Blue | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Fire Dragons: orange helmets', ['Troll Slayer Orange | Basecoat', 'Gal Vorbak Red | Wash / Recess Shade | thinned', 'Fire Dragon Bright | Edge Highlight', 'Lugganath Orange | Edge Highlight']],
    ['Striking Scorpions: green armour', ['Sons of Horus Green | Basecoat | 1:1 with Kabalite Green', 'Abaddon Black | Wash / Recess Shade | 1:1 with Incubi Darkness, thinned', 'Sybarite Green | Edge Highlight', 'Gauss Blaster Green | Edge Highlight']],
    ['Fire Dragons: black armour', ['Abaddon Black | Basecoat', 'Stegadon Scale Green | Edge Highlight', 'Stegadon Scale Green | Edge Highlight | 1:1 with Wraithbone']],
  ]),
  preset('Lugganath Guardians', ['40k.aeldari.lugganath', 'killteam.aeldari.craftworld'], eldarGuide('p. 68'), [
    ['primary: orange armour', ['Jokaero Orange | Basecoat', 'Troll Slayer Orange | Layer', 'Fire Dragon Bright | Edge Highlight']],
    ['Orange faceplate', ['White Scar | Basecoat | the guide uses Ceramite White', 'Casandora Yellow | Wash / Recess Shade', 'Bloodletter | Glaze']],
    ['Grey shuriken catapult', ['The Fang | Basecoat', 'Russ Grey | Layer', 'Fenrisian Grey | Edge Highlight']],
  ]),
  preset('Mymeara', ['40k.aeldari.mymeara'], whiteDwarf('408 (December 2013), p. 123'), [
    ['primary: blue body', ['Kantor Blue | Basecoat', 'Sotek Green | Layer', 'Sotek Green | Layer | mixed with Temple Guard Blue', 'Temple Guard Blue | Edge Highlight']],
    ['secondary: white face, guns, vanes and shield', ['Celestra Grey | Basecoat', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['Green gems', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer', 'Moot Green | Layer', 'White Scar | Layer | dot', 'Ardcoat Gloss Varnish | Varnish']],
    ['Freehand swirls', ['Temple Guard Blue | Layer'], 'Use a fine brush and pull it towards you. Curl each swirl around the last one; they never touch, and no two patterns are the same.'],
  ]),
  preset('Yme-Loc Guardians', ['40k.aeldari.yme-loc', 'killteam.aeldari.craftworld'], eldarGuide('p. 69'), [
    ['primary: grey armour', ['Mechanicus Standard Grey | Basecoat', 'Dawnstone | Layer', 'Administratum Grey | Edge Highlight']],
    ['secondary: orange armour', ['Jokaero Orange | Basecoat', 'Troll Slayer Orange | Layer', 'Fire Dragon Bright | Edge Highlight']],
    ['Gold trim', ['Balthasar Gold | Basecoat', 'Sycorax Bronze | Layer', 'Agrax Earthshade | Wash / Recess Shade']],
  ]),
  preset('Yme-Loc Hemlock Wraithfighter', ['40k.aeldari.yme-loc'], eldarGuide('p. 152'), [
    ['primary: grey hull', ['Mechanicus Standard Grey | Basecoat', 'Dawnstone | Layer', 'Administratum Grey | Edge Highlight']],
    ['secondary: orange front hull', ['Jokaero Orange | Basecoat', 'Fire Dragon Bright | Layer', 'Kislev Flesh | Edge Highlight'], 'The inner edges of the wings are orange too.'],
    ['Black nose, wing tips and canopy frame', ['Abaddon Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
  ]),
  preset('Iybraesil Windriders', ['40k.aeldari.iybraesil'], whiteDwarf('420 (July 2017), p. 43'), [
    ['primary: turquoise armour', ['Macragge Blue (Spray) | Undercoat', 'Sotek Green | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Temple Guard Blue | Drybrush', 'Temple Guard Blue | Edge Highlight', 'Etherium Blue (Dry) | Drybrush', 'Blue Horror | Edge Highlight'], 'If the drybrushing gets messy, tidy up with Sotek Green.'],
    ['secondary: white armour', ['Corax White (Spray) | Undercoat', 'Ulthuan Grey | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'White Scar | Layer | the magazine uses Ceramite White']],
    ['Black faceplate', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Eyes', ['Yriel Yellow | Basecoat', 'Blood For The Blood God | Effect'], 'Paint them before the black faceplate.'],
    ['Spirit stones', ['Troll Slayer Orange | Basecoat', 'Abaddon Black | Layer | the dark top part', 'Flash Gitz Yellow | Layer | the lower edge', 'White Scar | Layer | dot']],
    ['Wraithbone underside of the jetbike', ['Ushabti Bone | Basecoat', 'Seraphim Sepia | Wash / Recess Shade | mixed with Mournfang Brown', 'Praxeti White (Dry) | Drybrush']],
    ['basing', ['Dryad Bark | Basecoat', 'Agrellan Earth | Texture'], 'Glue on patches of sand first. Agrellan Earth goes where there is no sand; the brown shows in the cracks.'],
  ]),
  preset('Iybraesil Guardians', ['40k.aeldari.iybraesil', 'killteam.aeldari.craftworld'], eldarGuide('p. 67'), [
    ['primary: blue armour', ['Stegadon Scale Green | Basecoat', 'Sotek Green | Layer', 'Temple Guard Blue | Edge Highlight']],
    ['secondary: white helmet', ['Ulthuan Grey | Basecoat', 'Russ Grey | Wash / Recess Shade | thinned with Lahmian Medium', 'White Scar | Layer']],
    ['Dark blue faceplate', ['Kantor Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Russ Grey | Edge Highlight']],
  ]),
  preset('Craftworld Telennar (orange and black)', ['40k.aeldari'], whiteDwarf('498 (March 2024), p. 16'), [
    ['primary: orange armour', ['Wild Rider Red | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Troll Slayer Orange | Edge Highlight', 'Fire Dragon Bright | Edge Highlight']],
    ['secondary: black armour', ['Corvus Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight']],
    ['accent: turquoise details', ['Sotek Green | Basecoat', 'Stegadon Scale Green | Wash / Recess Shade | thinned', 'Lothern Blue | Edge Highlight', 'Baharroth Blue | Edge Highlight']],
    ['Grey wraithbone', ['Dawnstone | Basecoat', 'Sotek Green | Wash / Recess Shade | thinned', 'Administratum Grey | Edge Highlight']],
  ]),
];

const HOSTS_AND_SHRINES: Preset[] = [
  // Ynnari
  preset('Ynnari', ['40k.aeldari.ynnari', 'killteam.aeldari.blades-of-khaine'], whiteDwarf('442 (May 2019), pp. 56-57'), [
    ['primary: crimson armour', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade | all over', 'Evil Sunz Scarlet | Edge Highlight', 'Fire Dragon Bright | Edge Highlight'], 'The page shows a Dire Avenger, but the red suits any Aeldari who joins them. Paint it before the rest. For a brighter red, layer the Evil Sunz Scarlet over the whole panel.'],
    ['secondary: black armour', ['Abaddon Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['cloth: cream tabard', ['Zandri Dust | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Ushabti Bone | Layer', 'White Scar | Edge Highlight', 'Abaddon Black | Layer | rune and stripes']],
    ['Gold details', ['Retributor Armour | Basecoat', 'Reikland Fleshshade Gloss | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['metal: ghostly blades', ['Celestra Grey | Basecoat', 'Coelia Greenshade | Wash / Recess Shade', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['Blue tassels and belts', ['Kantor Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Altdorf Guard Blue | Edge Highlight', 'Calgar Blue | Edge Highlight']],
    ['White banner and faceplate', ['Ulthuan Grey | Basecoat', 'White Scar | Edge Highlight']],
    ['Plume', ['Averland Sunset | Basecoat', 'Screamer Pink | Layer | bands', 'Fuegan Orange | Wash / Recess Shade', 'Ushabti Bone | Drybrush']],
    ['Purple gems', ['Naggaroth Night | Basecoat', 'Xereus Purple | Layer', 'Genestealer Purple | Layer', 'Fenrisian Grey | Layer | dot']],
  ]),
  preset('The Yncarne', ['40k.aeldari.ynnari'], whiteDwarf('442 (May 2019), pp. 58-59'), [
    ['Ectoplasm', ['Corax White (Spray) | Undercoat', 'Baharroth Blue | Basecoat', 'Nihilakh Oxide | Wash / Recess Shade', 'Coelia Greenshade | Wash / Recess Shade | thin, recesses only', 'Ulthuan Grey | Drybrush | several very light passes'], 'Do this first: the drybrushing goes everywhere. Paint the body and the swirl as two parts.'],
    ['Hair', ['Ulthuan Grey | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['Wraithbone shards on the base', ['Ushabti Bone | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Ushabti Bone | Layer', 'Screaming Skull | Edge Highlight', 'White Scar | Edge Highlight']],
    ['primary: purple body', ['Xereus Purple | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Xereus Purple | Layer', 'Genestealer Purple | Layer', 'Dechala Lilac | Edge Highlight']],
    ['secondary: dark armour', ['Naggaroth Night | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Pink Horror | Edge Highlight', 'Fulgrim Pink | Edge Highlight']],
    ['Gold filigree', ['Retributor Armour | Basecoat', 'Liberator Gold | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Liberator Gold | Layer', 'Stormhost Silver | Edge Highlight']],
    ['Face', ['Slaanesh Grey | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Slaanesh Grey | Layer', 'Pallid Wych Flesh | Edge Highlight']],
    ['Horns', ['Ulthuan Grey | Basecoat', 'Baharroth Blue | Glaze | with Lahmian Medium', 'Druchii Violet | Wash / Recess Shade | towards the tip', 'Nuln Oil | Wash / Recess Shade | the tip', 'White Scar | Edge Highlight']],
    ['metal: sword', ['Ironbreaker | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Ironbreaker | Layer', 'Stormhost Silver | Edge Highlight']],
    ['Spirit stones', ['Abaddon Black | Basecoat', 'Sotek Green | Layer', 'Temple Guard Blue | Layer', 'Baharroth Blue | Layer', 'White Scar | Layer | dot']],
  ]),

  // Corsairs
  preset('Corsairs: Eldritch Raiders', ['40k.aeldari.corsairs', 'killteam.aeldari.corsair-voidscarred'], whiteDwarf('522 (March 2026), pp. 26-27'), [
    ['primary: blue armour', ['Chaos Black (Spray) | Undercoat', 'Night Lords Blue | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Stegadon Scale Green | Glaze', 'Sotek Green | Edge Highlight', 'Grey Seer | Edge Highlight']],
    ['cloth: turquoise bodysuit', ['Stegadon Scale Green | Basecoat', 'Night Lords Blue | Wash / Recess Shade | with Contrast Medium, recesses only', 'Sotek Green | Glaze', 'Temple Guard Blue | Edge Highlight', 'Gauss Blaster Green | Edge Highlight']],
    ['Cream helmet and gun', ['Screaming Skull | Basecoat', 'Zandri Dust | Wash / Recess Shade | thinned', 'Steel Legion Drab | Wash / Recess Shade | recesses only', 'White Scar | Glaze', 'White Scar | Edge Highlight']],
    ['Red cloth', ['Khorne Red | Basecoat', 'Incubi Darkness | Wash / Recess Shade | thinned', 'Mephiston Red | Glaze', 'Evil Sunz Scarlet | Edge Highlight', 'Fire Dragon Bright | Edge Highlight']],
    ['Gold trim', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Crystal blades', ['Ahriman Blue | Basecoat', 'Kantor Blue | Glaze', 'Blue Horror | Glaze', 'Sotek Green | Wash / Recess Shade | thinned', 'White Scar | Edge Highlight']],
    ['Black details', ['Corvus Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Administratum Grey | Edge Highlight']],
  ]),
  preset('Corsairs: Void Dragons', ['40k.aeldari.corsairs', 'killteam.aeldari.corsair-voidscarred'], whiteDwarf('522 (March 2026), pp. 28-29'), [
    ['primary: red armour', ['Chaos Black (Spray) | Undercoat', 'Mephiston Red | Basecoat', 'Incubi Darkness | Wash / Recess Shade | thinned', 'Evil Sunz Scarlet | Glaze', 'Troll Slayer Orange | Edge Highlight', 'Dorn Yellow | Edge Highlight']],
    ['cloth: black bodysuit', ['Abaddon Black | Basecoat', 'Corvus Black | Glaze', 'Incubi Darkness | Glaze', 'Sons of Horus Green | Edge Highlight', 'Deepkin Flesh | Edge Highlight']],
    ['Cream mask and weapons', ['Screaming Skull | Basecoat', 'Zandri Dust | Wash / Recess Shade | thinned', 'Steel Legion Drab | Wash / Recess Shade | recesses only', 'White Scar | Glaze', 'White Scar | Edge Highlight']],
    ['Green cloth', ['Kabalite Green | Basecoat', 'Incubi Darkness | Wash / Recess Shade | thinned', 'Warpstone Glow | Glaze', 'Sybarite Green | Edge Highlight', 'Ogryn Camo | Edge Highlight']],
    ['Crystal blade', ['Kabalite Green | Basecoat', 'Caliban Green | Wash / Recess Shade | thinned', 'Sybarite Green | Glaze', 'Gauss Blaster Green | Edge Highlight', 'White Scar | Edge Highlight']],
    ['Skin', ['Kislev Flesh | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Knight-Questor Flesh | Layer', 'Flayed One Flesh | Glaze', 'Pallid Wych Flesh | Edge Highlight']],
    ['Yellow gems', ['Squig Orange | Basecoat', 'Yriel Yellow | Glaze', 'Dorn Yellow | Edge Highlight', 'White Scar | Layer | dot']],
    ['Pink spirit stone', ['Khorne Red | Basecoat', 'Screamer Pink | Glaze', 'Fulgrim Pink | Edge Highlight', 'White Scar | Layer | dot']],
  ]),
  preset('Corsairs: Sunblitz Brotherhood', ['40k.aeldari.corsairs', 'killteam.aeldari.corsair-voidscarred'], whiteDwarf('522 (March 2026), p. 55'), [
    ['primary: yellow armour', ['Zandri Dust (Spray) | Undercoat', 'Averland Sunset | Basecoat | 1:1 with Yriel Yellow', 'Skrag Brown | Glaze', 'Yriel Yellow | Glaze', 'Doombull Brown | Wash / Recess Shade | thinned, recesses only', 'Dorn Yellow | Edge Highlight'], 'The guns are bone white and the swords turquoise. The magazine gives no recipe for them.'],
    ['Black details', ['Corvus Black | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Eshin Grey | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['cloth: red cloaks', ['Gal Vorbak Red | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Khorne Red | Edge Highlight', 'Wazdakka Red | Edge Highlight', 'Wazdakka Red | Edge Highlight | 1:1 with Squig Orange']],
    ['Red helmets', ['Khorne Red | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Wazdakka Red | Edge Highlight', 'Squig Orange | Edge Highlight']],
  ]),

  // The Avatar and the aspect shrines
  preset('Avatar of Khaine (flames and lava)', ['40k.aeldari.avatar-of-khaine'], eavyMetal('Avatar - Flames/Lava'), [
    ['primary: hot areas', ['Averland Sunset | Basecoat', 'Fire Dragon Bright | Wash / Recess Shade', 'Wild Rider Red | Wash / Recess Shade'], 'Start bright and work towards the dark ends of the flames.'],
    ['Cooler areas', ['Wild Rider Red | Wash / Recess Shade | 1:1 with Khorne Red', 'Khorne Red | Wash / Recess Shade', 'Khorne Red | Wash / Recess Shade | 3:1 with Abaddon Black', 'Khorne Red | Wash / Recess Shade | 1:1 with Abaddon Black']],
    ['highlight: brightest points', ['Fire Dragon Bright | Edge Highlight | 1:1 with White Scar', 'Fire Dragon Bright | Edge Highlight | 7:3; the sheet leaves out the second paint, probably White Scar']],
  ]),
  preset('Dark Reapers', ['40k.aeldari.dark-reapers'], whiteDwarf('483 (December 2022), pp. 88-89'), [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Abaddon Black | Edge Highlight | 1:1:1 with Kantor Blue and Dark Reaper', 'Dark Reaper | Edge Highlight', 'Dark Reaper | Edge Highlight | 1:1 with Grey Seer', 'Dark Reaper | Edge Highlight | 1:2 with Grey Seer', 'Grey Seer | Edge Highlight']],
    ['Warm bone mask and shoulder skull', ['Rakarth Flesh | Basecoat | 1:1 with Wraithbone', 'Dryad Bark | Glaze | 1:1 with Baneblade Brown', 'Dryad Bark | Wash / Recess Shade | thinned, recesses only', 'Ushabti Bone | Glaze', 'Wraithbone | Edge Highlight', 'Wraithbone | Edge Highlight | 1:1 with White Scar', 'White Scar | Edge Highlight']],
    ['accent: burgundy tassels and launchers', ['Abaddon Black | Basecoat | 1:1 with Barak-Nar Burgundy', 'Barak-Nar Burgundy | Edge Highlight | 1:1 with Khorne Red', 'Khorne Red | Edge Highlight', 'Khorne Red | Edge Highlight | 1:1 with Grey Seer'], "These are the steps for Maugan Ra's robes. The magazine gives his Dark Reapers the same colour in these places."],
    ['Teal spirit stones', ['Sotek Green | Basecoat', 'Incubi Darkness | Glaze', 'Sotek Green | Layer | 1:1 with Sybarite Green', 'Sybarite Green | Layer', 'White Scar | Layer | dot']],
  ]),
  preset('Maugan Ra', ['40k.aeldari.dark-reapers'], whiteDwarf('483 (December 2022), pp. 88-89'), [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Abaddon Black | Edge Highlight | 1:1:1 with Kantor Blue and Dark Reaper', 'Dark Reaper | Edge Highlight', 'Dark Reaper | Edge Highlight | 1:1 with Grey Seer', 'Dark Reaper | Edge Highlight | 1:2 with Grey Seer', 'Grey Seer | Edge Highlight']],
    ['Warm bone armour', ['Rakarth Flesh | Basecoat | 1:1 with Wraithbone', 'Dryad Bark | Glaze | 1:1 with Baneblade Brown', 'Dryad Bark | Wash / Recess Shade | thinned, recesses only', 'Ushabti Bone | Glaze', 'Wraithbone | Edge Highlight', 'Wraithbone | Edge Highlight | 1:1 with White Scar', 'White Scar | Edge Highlight']],
    ['Cold bone shoulders and buckle', ['Rakarth Flesh | Basecoat | 1:1 with Wraithbone', 'Corvus Black | Glaze | 1:1:1 with Rakarth Flesh and Wraithbone', 'Corvus Black | Wash / Recess Shade | thinned, recesses only', 'Wraithbone | Edge Highlight', 'Wraithbone | Edge Highlight | 1:1 with White Scar', 'White Scar | Edge Highlight']],
    ['cloth: black robes', ['Abaddon Black | Basecoat', 'Abaddon Black | Edge Highlight | in equal parts with Kantor Blue, Barak-Nar Burgundy and Dark Reaper', 'Barak-Nar Burgundy | Glaze | 1:1:1 with Dark Reaper and Grey Seer', 'Grey Seer | Edge Highlight']],
    ['cloth: burgundy robes', ['Abaddon Black | Basecoat | 1:1 with Barak-Nar Burgundy', 'Barak-Nar Burgundy | Edge Highlight | 1:1 with Khorne Red', 'Khorne Red | Edge Highlight', 'Khorne Red | Edge Highlight | 1:1 with Grey Seer']],
    ['metal: gun casing', ['Corvus Black | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned, recesses only', 'Mechanicus Standard Grey | Edge Highlight', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight', 'Administratum Grey | Edge Highlight | 1:1 with White Scar', 'White Scar | Edge Highlight']],
    ['Scythe blade', ['Ionrach Skin | Basecoat', 'Sotek Green | Wash / Recess Shade | 1:1 with Baneblade Brown, thinned', 'Incubi Darkness | Wash / Recess Shade | 1:1:1 with Sotek Green and Baneblade Brown, recesses only', 'Deepkin Flesh | Edge Highlight', 'Deepkin Flesh | Edge Highlight | 1:1 with White Scar', 'White Scar | Edge Highlight']],
    ['Teal spirit stones', ['Sotek Green | Basecoat', 'Incubi Darkness | Glaze', 'Sotek Green | Layer | 1:1 with Sybarite Green', 'Sybarite Green | Layer', 'White Scar | Layer | dot']],
    ['Red spirit stones', ['Evil Sunz Scarlet | Basecoat', 'Gal Vorbak Red | Glaze', 'Evil Sunz Scarlet | Layer | 1:1 with Wraithbone', 'Evil Sunz Scarlet | Layer | 2:1 with Wraithbone', 'White Scar | Layer | dot']],
  ]),
  preset('Dire Avengers of the Sun Blade', ['40k.aeldari.dire-avengers', 'killteam.aeldari.blades-of-khaine'], whiteDwarf('424 (November 2017), pp. 128-129'), [
    ['primary: blue armour', ['Macragge Blue (Spray) | Undercoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Macragge Blue | Layer', 'Calgar Blue | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['White helmet', ['Corax White (Spray) | Undercoat', 'Drakenhof Nightshade | Wash / Recess Shade | only around the lenses and grille', 'White Scar | Layer'], 'Paint the head apart from the blue body.'],
    ["Exarch's red crest", ['Mephiston Red | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Evil Sunz Scarlet | Layer', 'Kindleflame (Dry) | Drybrush | outer edge only, away from the white'], 'The black bands on it: Abaddon Black, then edges of Dark Reaper and Administratum Grey.'],
    ['metal: shuriken catapult', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Administratum Grey | Edge Highlight'], 'Magazine: Leadbelcher, a Nuln Oil wash, then Runefang Steel on the edges.'],
    ['cloth: white robes', ['Celestra Grey | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['Yellow straps', ['Averland Sunset | Basecoat', 'Casandora Yellow | Wash / Recess Shade', 'Yriel Yellow | Layer', 'Dorn Yellow | Edge Highlight']],
    ['Sun blade', ['Balthasar Gold | Basecoat', 'Auric Armour Gold | Layer', 'Casandora Yellow | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Golden tokens', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', "Gehenna's Gold | Layer"]],
    ['Spirit stones', ['Abaddon Black | Basecoat', 'Xereus Purple | Layer', 'Genestealer Purple | Layer', 'Fenrisian Grey | Layer', 'White Scar | Layer | dot']],
  ]),
  preset('Dire Avengers (Battle Ready)', ['40k.aeldari.dire-avengers'], codex('Aeldari (10th edition), pp. 96-97'), [
    ['primary: blue armour', ['Chaos Black (Spray) | Undercoat', 'Alaitoc Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Hoeth Blue | Edge Highlight']],
    ['White helmet and cloth', ['Corax White | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only']],
    ['Black faceplate, crest stripes and weapon grip', ['Abaddon Black | Basecoat']],
    ['Cream tassels and crest bands', ['Corax White | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade'], 'A stripe of plain Corax White goes on the banner.'],
    ['Gold trim', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Gems last: Mephiston Red, a Nuln Oil shade, then Evil Sunz Scarlet. The crest has stripes in the same red.'],
    ['metal: blades and weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['basing', ['Astrogranite | Texture', 'Nuln Oil | Wash / Recess Shade', 'Corax White | Drybrush', 'Abaddon Black | Basecoat | rim']],
  ]),
  preset('Dire Avengers (black helmets)', ['40k.aeldari.dire-avengers'], eldarGuide('pp. 87-94'), [
    ['primary: blue armour', ['Macragge Blue | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Altdorf Guard Blue | Edge Highlight']],
    ['secondary: black helmet and gun', ['Abaddon Black | Basecoat', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Yellow plume', ['Averland Sunset | Basecoat', 'Yriel Yellow | Layer', 'Screaming Skull | Edge Highlight']],
    ['Gold trim', ['Balthasar Gold | Basecoat', "Gehenna's Gold | Layer", 'Agrax Earthshade | Wash / Recess Shade', 'Sycorax Bronze | Edge Highlight']],
  ]),
  preset('Fire Dragons', ['40k.aeldari.fire-dragons'], eldarGuide('pp. 96-106'), [
    ['primary: orange armour', ['White Scar (Spray) | Undercoat | the guide uses Skull White spray', 'Casandora Yellow | Wash / Recess Shade', 'Bloodletter | Glaze', 'Yriel Yellow | Edge Highlight']],
    ['secondary: red helmet', ['Mephiston Red | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Evil Sunz Scarlet | Layer', 'Wild Rider Red | Edge Highlight']],
    ['metal: black weapons', ['Abaddon Black | Basecoat', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight'], 'The black gun recipe from the Dire Avenger pages of the same guide (p. 93); the Fire Dragon pages only show the finished gun.'],
    ['Blue eyes and spirit stones', ['Kantor Blue | Basecoat', 'Teclis Blue | Layer', 'Ulthuan Grey | Layer | dot'], 'From the last example on p. 106.'],
  ]),
  preset('Fire Dragons (yellow helmets)', ['40k.aeldari.fire-dragons'], eldarGuide('pp. 105-106'), [
    ['primary: orange armour', ['Jokaero Orange | Basecoat', 'Troll Slayer Orange | Layer', 'Fire Dragon Bright | Edge Highlight']],
    ['secondary: yellow helmet', ['White Scar | Basecoat | the guide uses Ceramite White', 'Casandora Yellow | Wash / Recess Shade', 'White Scar | Edge Highlight']],
    ['cloth: blue sash', ['Dark Reaper | Basecoat', 'Thunderhawk Blue | Layer', 'Ulthuan Grey | Edge Highlight']],
    ['metal: blue weapons', ['Kantor Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Altdorf Guard Blue | Edge Highlight'], 'From the example on p. 106. Its orange armour is another mix: Averland Sunset, a Carroburg Crimson wash, then Yriel Yellow.'],
    ['Blue eyes and spirit stones', ['Kantor Blue | Basecoat', 'Teclis Blue | Layer', 'Ulthuan Grey | Layer | dot']],
  ]),
  preset('Howling Banshees (display)', ['40k.aeldari.howling-banshees', 'killteam.aeldari.blades-of-khaine'], { kind: 'guide', title: "'Eavy Metal recipe sheets: Howling Banshees (two sheets)" }, [
    ['primary: bone armour', ['Corax White (Spray) | Undercoat', 'Screaming Skull | Basecoat | thin', 'Skeleton Horde | Contrast / Slapchop + Wash / Recess Shade | with Contrast Medium', 'Snakebite Leather | Contrast / Slapchop + Wash / Recess Shade | with Contrast Medium, for the shadows', 'Screaming Skull | Layer | where needed', 'White Scar | Edge Highlight']],
    ['Bone armour, other method', ['Screaming Skull | Basecoat | mixed with White Scar', 'Ushabti Bone | Glaze', 'Ushabti Bone | Glaze | mixed with Gorthor Brown', 'Gorthor Brown | Wash / Recess Shade | deepest recesses', 'White Scar | Edge Highlight'], 'From the second sheet. Use one method or the other.'],
    ['Red hair', ['Mephiston Red | Basecoat | mixed with Evil Sunz Scarlet', 'Khorne Red | Wash / Recess Shade | thinned', 'Khorne Red | Wash / Recess Shade | mixed with Abaddon Black, deepest parts', 'Evil Sunz Scarlet | Edge Highlight', 'Wild Rider Red | Edge Highlight', 'Fire Dragon Bright | Edge Highlight', 'Fire Dragon Bright | Edge Highlight | mixed with White Scar']],
    ['accent: red helmet and sash', ['Khorne Red | Basecoat', 'Khorne Red | Wash / Recess Shade | mixed with Abaddon Black', 'Mephiston Red | Edge Highlight', 'Evil Sunz Scarlet | Edge Highlight', 'Wild Rider Red | Edge Highlight', 'Troll Slayer Orange | Edge Highlight', 'Lugganath Orange | Edge Highlight']],
    ['Black plume and weapons', ['Abaddon Black | Basecoat', 'Incubi Darkness | Edge Highlight', 'Thunderhawk Blue | Edge Highlight', 'Fenrisian Grey | Edge Highlight', 'Blue Horror | Edge Highlight']],
    ['Crystal blades', ['Sotek Green | Basecoat', 'Temple Guard Blue | Glaze', 'Baharroth Blue | Glaze', 'Blue Horror | Edge Highlight', 'White Scar | Edge Highlight']],
  ]),
  preset('Warp Spiders (Battle Ready)', ['40k.aeldari.warp-spiders'], codex('Aeldari (10th edition), pp. 96-97'), [
    ['primary: red armour', ['Mephiston Red (Spray) | Undercoat', 'Mephiston Red | Basecoat | thin coats, over the spray too', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Evil Sunz Scarlet | Edge Highlight']],
    ['White helmet', ['Corax White | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only']],
    ['Black jump pack and death spinner', ['Abaddon Black | Basecoat'], 'The panels near the muzzle are red.'],
    ["metal: Exarch's blades", ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Gold trim', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['basing', ['Astrogranite | Texture', 'Nuln Oil | Wash / Recess Shade', 'Corax White | Drybrush', 'Abaddon Black | Basecoat | rim']],
  ]),
  preset('Rangers and Shroud Runners (display)', ['40k.aeldari.shroud-runners-and-rangers', '40k.aeldari.biel-tan'], { kind: 'guide', title: "'Eavy Metal recipe sheets: Camo Cloaks and Eldar Ranger" }, [
    ['primary: camouflage cloak', ['Castellan Green | Basecoat', 'Castellan Green | Layer | 4:1 with Abaddon Black, large diamonds', 'Elysian Green | Layer | thinner, brighter diamonds', 'Caliban Green | Glaze | into the shadows', 'Loren Forest | Edge Highlight | ridges and edges', 'Nurgling Green | Edge Highlight']],
    ['cloth: cloak lining', ['Karak Stone | Basecoat | 1:1 with Nurgling Green', 'Karak Stone | Wash / Recess Shade | the base mix 3:1 with Castellan Green', 'Karak Stone | Edge Highlight | the base mix 3:1 with White Scar', 'Karak Stone | Edge Highlight | the base mix 1:1 with White Scar']],
    ['White armour (Biel-Tan)', ['Celestra Grey | Basecoat | 1:1 with Ulthuan Grey', 'Dark Reaper | Wash / Recess Shade', 'Ulthuan Grey | Edge Highlight', 'Ulthuan Grey | Edge Highlight | adding more and more White Scar', 'White Scar | Edge Highlight'], "The armour is Biel-Tan's. A Ranger from another craftworld wears that craftworld's colours."],
    ['Green armour (Biel-Tan)', ['Caliban Green | Basecoat | 1:1 with Warpstone Glow', 'Caliban Green | Wash / Recess Shade | 1:1 with Abaddon Black', 'Warpstone Glow | Wet Blend', 'Warboss Green | Edge Highlight', 'Nurgling Green | Edge Highlight', 'Nurgling Green | Edge Highlight | 1:1 with Screaming Skull']],
  ]),
  preset('Shining Spears', ['40k.aeldari.shining-spears'], USUAL, [
    ['primary: white armour and jetbike', ['Corax White (Spray) | Undercoat', 'Apothecary White | Contrast / Slapchop + Wash / Recess Shade | with Contrast Medium, recesses only', 'White Scar | Edge Highlight']],
    ['secondary: blue helmet and stripes', ['Stegadon Scale Green | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Sotek Green | Layer', 'Temple Guard Blue | Edge Highlight'], 'The nose of the jetbike is blue too. The faceplate and the crest of the helmet stay white.'],
    ['metal: laser lances', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight | the point'], 'Shaft: Rhinox Hide, then Nuln Oil.'],
    ['Black engine and cockpit', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['accent: red helmet ribbon', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Evil Sunz Scarlet | Edge Highlight']],
  ]),
  preset('Striking Scorpions', ['40k.aeldari.striking-scorpions'], USUAL, [
    ['primary: green armour', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Edge Highlight']],
    ['secondary: yellow stripes', ['Averland Sunset | Basecoat', 'Yriel Yellow | Layer', 'Dorn Yellow | Edge Highlight'], 'On the shoulders, shins and boots, with black between them or straight on the green.'],
    ['Black mask, tendrils and chainsword', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight'], 'The tendrils have yellow rings and gold ends.'],
    ['metal: chainsword teeth', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Gold trim and pistols', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['accent: red spirit stones', ['Khorne Red | Basecoat', 'Evil Sunz Scarlet | Layer', 'Fire Dragon Bright | Layer', 'White Scar | Layer | dot']],
  ]),
  preset('Swooping Hawks', ['40k.aeldari.swooping-hawks'], USUAL, [
    ['primary: sky blue armour', ['Sotek Green | Basecoat', 'Coelia Greenshade | Wash / Recess Shade', 'Temple Guard Blue | Layer', 'Baharroth Blue | Edge Highlight']],
    ['White helmet', ['Corax White | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade | thinned, recesses only', 'White Scar | Edge Highlight']],
    ['Wing feathers', ['Corax White | Basecoat', 'Temple Guard Blue | Layer | every other feather, or fading to the tips', 'Coelia Greenshade | Wash / Recess Shade | between the feathers', 'White Scar | Edge Highlight']],
    ['secondary: green wing frame', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer', 'Moot Green | Edge Highlight'], 'The mouth guard of the helmet is the same green.'],
    ['metal: black lasblaster', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
    ['accent: red spirit stones', ['Khorne Red | Basecoat', 'Evil Sunz Scarlet | Layer', 'Fire Dragon Bright | Layer', 'White Scar | Layer | dot']],
  ]),
];

const HARLEQUINS: Preset[] = [
  preset('Harlequins (display)', ['40k.harlequins', 'killteam.harlequins.void-dancer-troupe'], eavyMetal('Harlequins'), [
    ['primary: red and blue diamonds', ['Evil Sunz Scarlet | Basecoat | red diamonds; 1:1 with Mephiston Red', 'Troll Slayer Orange | Edge Highlight | red diamonds', 'Temple Guard Blue | Basecoat | blue diamonds', 'Blue Horror | Edge Highlight | blue diamonds', 'Abaddon Black | Layer | thin lines between them']],
    ['cloth: black jumpsuit', ['Abaddon Black | Basecoat', 'Stegadon Scale Green | Edge Highlight', 'Stegadon Scale Green | Edge Highlight | mixed with Blue Horror', 'Blue Horror | Edge Highlight']],
    ['Yellow cloth', ['Flash Gitz Yellow | Basecoat | mixed with Averland Sunset', 'Mournfang Brown | Wash / Recess Shade', 'Doombull Brown | Wash / Recess Shade', 'Flash Gitz Yellow | Edge Highlight | the base mix with White Scar']],
    ['Masks', ['White Scar | Basecoat | 1:1 with Blue Horror', 'Thunderhawk Blue | Wash / Recess Shade | very thin and very little', 'White Scar | Edge Highlight']],
    ['Magenta sashes', ['Screamer Pink | Basecoat', 'Screamer Pink | Wash / Recess Shade | mixed with Abaddon Black', 'Screamer Pink | Edge Highlight | mixed with Blue Horror'], 'Other sash colours on the sheet: lilac (Slaanesh Grey 2:1 with Xereus Purple) and warm red (Evil Sunz Scarlet 1:1 with Tau Light Ochre).'],
    ['Turquoise sashes', ['Sotek Green | Basecoat', 'Sotek Green | Edge Highlight | mixed with Temple Guard Blue', 'Temple Guard Blue | Edge Highlight', 'Temple Guard Blue | Edge Highlight | mixed with Blue Horror']],
    ['Red gems', ['Abaddon Black | Basecoat', 'Mephiston Red | Wet Blend', 'Evil Sunz Scarlet | Layer', 'Fire Dragon Bright | Layer', 'Flash Gitz Yellow | Layer', 'White Scar | Layer | dot'], 'Blue gems: Abaddon Black, then Kantor Blue, Teclis Blue, Temple Guard Blue, Blue Horror and a dot of White Scar.'],
    ['metal: gold guns and chainswords', ["Gehenna's Gold | Basecoat", 'Reikland Fleshshade | Wash / Recess Shade', 'Abaddon Black | Wash / Recess Shade | 1:1 with Doombull Brown, deepest recesses', 'Auric Armour Gold | Layer', 'Auric Armour Gold | Edge Highlight | 1:1 with Runefang Steel', 'Runefang Steel | Edge Highlight']],
    ['metal: silver guns and swords', ['Ironbreaker | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Ironbreaker | Layer', 'Runefang Steel | Edge Highlight']],
  ]),
  preset('Harlequins in purple and blue (display)', ['40k.harlequins', 'killteam.harlequins.void-dancer-troupe'], eavyMetal('Harlequins'), [
    ['primary: blue and purple diamonds', ['Baharroth Blue | Basecoat | blue diamonds', 'Blue Horror | Edge Highlight | blue diamonds', 'Genestealer Purple | Basecoat | purple diamonds; mixed with Slaanesh Grey', 'Slaanesh Grey | Edge Highlight | purple diamonds', 'Abaddon Black | Layer | thin lines between them']],
    ['cloth: dark purple jumpsuit', ['Abaddon Black | Basecoat | 1:1 with Xereus Purple', 'Abaddon Black | Wash / Recess Shade', 'Xereus Purple | Edge Highlight', 'Xereus Purple | Edge Highlight | mixed with Slaanesh Grey', 'Slaanesh Grey | Edge Highlight']],
    ['Masks', ['Slaanesh Grey | Basecoat | 1:1 with White Scar', 'Xereus Purple | Wash / Recess Shade', 'White Scar | Edge Highlight']],
    ['Lilac sashes', ['Genestealer Purple | Basecoat', 'Xereus Purple | Wash / Recess Shade', 'Xereus Purple | Wash / Recess Shade | mixed with Abaddon Black', 'Genestealer Purple | Layer | tidy up', 'Genestealer Purple | Edge Highlight | mixed with Blue Horror', 'Blue Horror | Edge Highlight'], 'Pale blue sashes: Baharroth Blue mixed with Blue Horror, a Thunderhawk Blue shade, then Blue Horror and White Scar on the edges.'],
    ['Magenta sashes', ['Screamer Pink | Basecoat', 'Screamer Pink | Wash / Recess Shade | mixed with Abaddon Black', 'Screamer Pink | Edge Highlight | mixed with more and more Ushabti Bone', 'Ushabti Bone | Edge Highlight']],
    ['Hair crests', ['Sybarite Green | Layer', 'Sotek Green | Layer', 'Sotek Green | Layer | mixed with Xereus Purple'], 'One of these colours, or a change from one to the next along the crest.'],
    ['Green gems', ['Abaddon Black | Basecoat', 'Caliban Green | Layer', 'Warpstone Glow | Layer', 'Moot Green | Layer', 'White Scar | Layer | dot']],
    ['metal: gold guns and chainswords', ["Gehenna's Gold | Basecoat", 'Reikland Fleshshade | Wash / Recess Shade', 'Abaddon Black | Wash / Recess Shade | 1:1 with Doombull Brown, deepest recesses', 'Auric Armour Gold | Layer', 'Auric Armour Gold | Edge Highlight | 1:1 with Runefang Steel', 'Runefang Steel | Edge Highlight']],
    ['metal: silver guns and swords', ['Ironbreaker | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Nuln Oil | Wash / Recess Shade | deepest recesses', 'Ironbreaker | Layer', 'Runefang Steel | Edge Highlight']],
    ['Sculpted stone', ['Abaddon Black | Basecoat', 'Stegadon Scale Green | Edge Highlight', 'Stegadon Scale Green | Edge Highlight | adding Baharroth Blue']],
    ['basing', ['Mournfang Brown | Basecoat', 'Balor Brown | Drybrush', 'Ushabti Bone | Drybrush']],
  ]),

  // The Midnight Sorrow
  preset('The Midnight Sorrow', ['40k.harlequins.the-midnight-sorrow', 'killteam.harlequins.void-dancer-troupe'], harlequinGuide('pp. 87-89'), [
    ['primary: black holo-suit', ['Chaos Black (Spray) | Undercoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Red and blue diamonds', ['Caledor Sky | Basecoat', 'Lothern Blue | Layer', 'Abaddon Black | Layer | diagonal lines, one way and then the other', 'Mephiston Red | Layer | every other diamond', 'Evil Sunz Scarlet | Edge Highlight | red diamonds', 'Baharroth Blue | Edge Highlight | blue diamonds']],
    ['secondary: yellow armour', ['Averland Sunset | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Yriel Yellow | Layer', 'White Scar | Edge Highlight']],
    ['cloth: purple sashes', ['Screamer Pink | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Slaanesh Grey | Edge Highlight']],
    ['White mask', ['Celestra Grey | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade | recesses only', 'White Scar | Layer']],
    ['Hair', ['Xereus Purple | Basecoat', 'Sotek Green | Layer | towards the tips', 'Nuln Oil | Wash / Recess Shade', 'Slaanesh Grey | Edge Highlight | on the purple', 'Baharroth Blue | Edge Highlight | on the blue']],
    ['metal: sword', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Ironbreaker | Layer', 'Runefang Steel | Edge Highlight']],
    ['Gold trim', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', "Gehenna's Gold | Layer", 'Runefang Steel | Edge Highlight']],
    ['Blue gems', ['Kantor Blue | Basecoat', 'Lothern Blue | Layer', 'Baharroth Blue | Layer', 'White Scar | Layer | dot']],
  ]),
  preset('Midnight Sorrow Starweaver', ['40k.harlequins.the-midnight-sorrow'], harlequinGuide('pp. 84-85'), [
    ['primary: black hull', ['Chaos Black (Spray) | Undercoat', 'Screamer Pink | Edge Highlight', 'Slaanesh Grey | Edge Highlight']],
    ['Canopy checks', ['Khorne Red | Basecoat | draw the lines, then fill every other check', 'Mephiston Red | Layer | part of each upper check', 'Evil Sunz Scarlet | Layer | the same checks, so that they fade upwards', 'Fire Dragon Bright | Edge Highlight | topmost checks only']],
    ['metal: cannon', ['Mechanicus Standard Grey | Edge Highlight | over the black', 'Dawnstone | Edge Highlight']],
    ['Gold mirage launchers', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', "Gehenna's Gold | Layer", 'Runefang Steel | Edge Highlight']],
    ['Afterburner', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
  ]),
  preset('Midnight Sorrow Death Jester', ['40k.harlequins.the-midnight-sorrow'], whiteDwarf('Weekly 56 (21 February 2015), pp. 59-64'), [
    ['primary: black clothing', ['Dark Reaper | Edge Highlight | over black', 'Fenrisian Grey | Edge Highlight'], 'Most of the model is black; the colours of the masque are small touches.'],
    ['cloth: turquoise edges of the cloak', ['Stegadon Scale Green | Basecoat', 'Sotek Green | Layer', 'Temple Guard Blue | Edge Highlight']],
    ['Purple edges of the lapels', ['Screamer Pink | Basecoat', 'Slaanesh Grey | Edge Highlight']],
    ['Black and white checks', ['Ulthuan Grey | Layer | outline the checks', 'Ulthuan Grey | Layer | fill every other one', 'White Scar | Layer'], 'On black trousers.'],
    ['Skull mask and bones', ['Rakarth Flesh | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['Yellow knee pad', ['Averland Sunset | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Yriel Yellow | Layer', 'White Scar | Edge Highlight']],
    ['metal: shuriken cannon', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Gold gun parts', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', "Gehenna's Gold | Layer", 'Runefang Steel | Edge Highlight']],
  ]),

  // The Veiled Path
  preset('The Veiled Path', ['40k.harlequins.the-veiled-path', 'killteam.harlequins.void-dancer-troupe'], harlequinGuide('pp. 157-164'), [
    ['primary: green holo-suit', ['Chaos Black (Spray) | Undercoat', 'Incubi Darkness | Basecoat', 'Warpstone Glow | Layer', 'Moot Green | Edge Highlight'], 'Black parts: Dark Reaper, then Fenrisian Grey along the edges.'],
    ['Light green torso', ['Deathworld Forest | Basecoat', 'Ogryn Camo | Layer', 'Biel-Tan Green | Wash / Recess Shade', 'Dorn Yellow | Edge Highlight']],
    ['Green, pink and yellow checks', ['Averland Sunset | Basecoat', 'Incubi Darkness | Layer | a lattice of lines', 'Warpstone Glow | Layer | some of the checks', 'Screamer Pink | Layer | others; leave the rest yellow', 'Incubi Darkness | Layer | thicken the lines', 'Moot Green | Edge Highlight | green checks', 'Russ Grey | Edge Highlight | pink checks', 'Dorn Yellow | Edge Highlight | yellow checks']],
    ['cloth: yellow sash', ['Averland Sunset | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Averland Sunset | Layer', 'Dorn Yellow | Edge Highlight']],
    ['Purple sash and hair', ['Screamer Pink | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Russ Grey | Edge Highlight']],
    ['Brass mask and trim', ['Brass Scorpion | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Sycorax Bronze | Layer', 'Runefang Steel | Edge Highlight'], 'The spare mask on the belt is white: Celestra Grey, a Drakenhof Nightshade wash, then White Scar on the raised parts.'],
    ['metal: blade', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['metal: shuriken pistol', ['Warplock Bronze | Basecoat', 'Brass Scorpion | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Sycorax Bronze | Layer', 'Runefang Steel | Edge Highlight'], 'Barrel: Leadbelcher, a Nuln Oil wash, then Runefang Steel on the edges.'],
    ['Blue crystals', ['Abaddon Black | Basecoat', 'Kantor Blue | Edge Highlight', 'Caledor Sky | Edge Highlight', 'Lothern Blue | Edge Highlight']],
    ['Turquoise gem', ['Abaddon Black | Basecoat', 'Sotek Green | Layer', 'Temple Guard Blue | Layer | one side', 'White Scar | Layer | thin line']],
    ['Skin', ["Bugman's Glow | Basecoat", 'Cadian Fleshtone | Layer', 'Flayed One Flesh | Edge Highlight']],
    ['basing', ['Dryad Bark | Basecoat | over sand', 'Balor Brown | Drybrush | heavy', 'Tyrant Skull (Dry) | Drybrush', 'Steel Legion Drab | Basecoat | rim'], 'Rocks: Skavenblight Dinge, Agrax Earthshade, then a drybrush of Longbeard Grey. Carved stone: Mechanicus Standard Grey, a Druchii Violet wash, then Russ Grey on the edges.'],
  ]),
  preset('Veiled Path Starweaver', ['40k.harlequins.the-veiled-path'], visions('14, pp. 198-199'), [
    ['primary: green hull', ['Chaos Black (Spray) | Undercoat', 'Warpstone Glow | Basecoat + Airbrush', 'Coelia Greenshade | Wash / Recess Shade', 'Moot Green | Edge Highlight'], 'The front of the prow stays black.'],
    ['secondary: light green fin', ['Ogryn Camo | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Dorn Yellow | Edge Highlight']],
    ['Purple and yellow fin plates', ['Screamer Pink | Basecoat | purple plates', 'Russ Grey | Edge Highlight | purple plates', 'Averland Sunset | Basecoat | yellow plates', 'Reikland Fleshshade | Wash / Recess Shade | yellow plates', 'Dorn Yellow | Edge Highlight | yellow plates']],
    ['Gold mask', ['Brass Scorpion | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Sycorax Bronze | Layer', 'Runefang Steel | Edge Highlight']],
    ["Crew's breastplates", ['Deathworld Forest | Basecoat', 'Ogryn Camo | Layer', 'Biel-Tan Green | Wash / Recess Shade | recesses only', 'Dorn Yellow | Edge Highlight']],
    ["Crew's diamonds", ['Abaddon Black | Layer | the lines, over yellow', 'Screamer Pink | Layer | every other diamond', 'Russ Grey | Edge Highlight']],
    ['cloth: yellow sash', ['Averland Sunset | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Dorn Yellow | Edge Highlight']],
    ['metal: blades', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
  ]),

  // The Frozen Stars
  preset('The Frozen Stars', ['40k.harlequins.the-frozen-stars', 'killteam.harlequins.void-dancer-troupe'], harlequinGuide('pp. 109-112'), [
    ['primary: white cloth', ['Chaos Black (Spray) | Undercoat', 'Celestra Grey | Basecoat', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight'], 'One leg is white, the other black.'],
    ['secondary: black cloth', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Gold mask', ['Balthasar Gold | Basecoat', 'Druchii Violet | Wash / Recess Shade', "Gehenna's Gold | Layer", 'Runefang Steel | Edge Highlight']],
    ['Pink sash', ['Screamer Pink | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Pink Horror | Layer', "Emperor's Children | Edge Highlight"]],
    ['Yellow and blue sashes', ['Averland Sunset | Basecoat | yellow', 'Casandora Yellow | Wash / Recess Shade | yellow', 'Yriel Yellow | Layer | yellow', 'Flash Gitz Yellow | Edge Highlight | yellow', 'Stegadon Scale Green | Basecoat | blue', 'Sotek Green | Layer | blue', 'Temple Guard Blue | Layer | blue', 'Baharroth Blue | Edge Highlight | blue']],
    ['Hair', ['Naggaroth Night | Basecoat', 'Genestealer Purple | Layer', 'Fulgrim Pink | Edge Highlight']],
    ['metal: silver', ['Leadbelcher | Basecoat', 'Ironbreaker | Layer', 'Drakenhof Nightshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Power sword', ['Abaddon Black | Basecoat', 'Sotek Green | Edge Highlight', 'Baharroth Blue | Edge Highlight', 'White Scar | Edge Highlight']],
    ['Green gem', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer', 'Moot Green | Layer', 'White Scar | Layer | dot']],
  ]),
  preset('Frozen Stars Starweaver', ['40k.harlequins.the-frozen-stars'], harlequinGuide('pp. 126-127'), [
    ['primary: black hull', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['secondary: white prow', ['Celestra Grey | Basecoat', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['Purple and yellow fin plates', ['Naggaroth Night | Basecoat | three plates', 'Xereus Purple | Edge Highlight | the same three', 'Averland Sunset | Basecoat | the last plate', 'Yriel Yellow | Layer | the last plate', 'Flash Gitz Yellow | Edge Highlight | the last plate']],
    ['Gold masks', ['Balthasar Gold | Basecoat', 'Druchii Violet | Wash / Recess Shade', "Gehenna's Gold | Layer", 'Runefang Steel | Edge Highlight']],
    ['metal: silver', ['Leadbelcher | Basecoat', 'Ironbreaker | Layer', 'Drakenhof Nightshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Targeting rune', ['Ulthuan Grey | Basecoat', 'Guilliman Blue | Glaze', 'White Scar | Layer']],
  ]),

  // The Soaring Spite
  preset('The Soaring Spite', ['40k.harlequins.the-soaring-spite', 'killteam.harlequins.void-dancer-troupe'], whiteDwarf('421 (August 2017), p. 124'), [
    ['primary: blue holo-suit', ['Lothern Blue | Layer'], 'White Dwarf only names the main colours of this masque, without steps. Shade and highlight them to taste.'],
    ['secondary: purple holo-suit', ['Genestealer Purple | Layer']],
    ['Black clothing', ['Genestealer Purple | Edge Highlight | over black']],
    ['Helmet plumes', ['Kabalite Green | Layer']],
  ]),

  // The Dreaming Shadow
  preset('The Dreaming Shadow', ['40k.harlequins.the-dreaming-shadow', 'killteam.harlequins.void-dancer-troupe'], harlequinGuide('pp. 95-97'), [
    ['primary: red cloth', ['Chaos Black (Spray) | Undercoat', 'Khorne Red | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Bestigor Flesh | Edge Highlight']],
    ['secondary: green cloth', ['Caliban Green | Basecoat', 'Kabalite Green | Edge Highlight', 'Sybarite Green | Edge Highlight | finer']],
    ['cloth: yellow sashes', ['Averland Sunset | Basecoat', 'Casandora Yellow | Wash / Recess Shade', 'Ushabti Bone | Edge Highlight']],
    ['Mask, dark half', ['Dark Reaper | Edge Highlight | over black', 'Thunderhawk Blue | Edge Highlight']],
    ['Mask, light half', ['White Scar | Basecoat | the guide uses Ceramite White', 'Carroburg Crimson | Wash / Recess Shade | with Lahmian Medium', 'White Scar | Layer', 'Wazdakka Red | Layer | freehand marks']],
    ['metal: sword', ['Leadbelcher | Basecoat | blade', 'Brass Scorpion | Basecoat | hilt', 'Nuln Oil | Wash / Recess Shade', 'Druchii Violet | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['metal: pistol', ['Balthasar Gold | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Druchii Violet | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Stone ruins', ['Zandri Dust | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Agrax Earthshade | Wash / Recess Shade', 'Screaming Skull | Edge Highlight']],
    ['basing', ['Zandri Dust | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Tyrant Skull (Dry) | Drybrush', 'Agrax Earthshade | Wash / Recess Shade', 'Steel Legion Drab | Basecoat | rim']],
  ]),
  preset('Dreaming Shadow Starweaver', ['40k.harlequins.the-dreaming-shadow'], visions('14, pp. 202-203'), [
    ['primary: red half of the hull', ['Khorne Red | Basecoat + Airbrush', 'Squig Orange | Edge Highlight', 'Rhinox Hide | Wash / Recess Shade | thin lines in the recesses']],
    ['secondary: green half of the hull', ['Caliban Green | Basecoat + Airbrush', 'Kabalite Green | Edge Highlight']],
    ['Yellow fins', ['Averland Sunset | Basecoat', 'Ushabti Bone | Edge Highlight']],
    ['cloth: yellow pilot', ['Averland Sunset | Basecoat', 'Casandora Yellow | Wash / Recess Shade', 'Averland Sunset | Layer', 'Ushabti Bone | Edge Highlight', 'Abaddon Black | Basecoat | straps', 'Thunderhawk Blue | Edge Highlight | straps']],
    ['metal: controls', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Display screen', ['Kantor Blue | Basecoat', 'Temple Guard Blue | Layer | lines', 'White Scar | Layer | thin lines on top']],
    ['Standing plates', ['Balthasar Gold | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Druchii Violet | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush', 'Runefang Steel | Edge Highlight']],
  ]),

  // The Silent Shroud
  preset('The Silent Shroud', ['40k.harlequins.the-silent-shroud', 'killteam.harlequins.void-dancer-troupe'], whiteDwarf('474 (March 2022), pp. 58-60'), [
    ['primary: cream holo-suit', ['Corax White (Spray) | Undercoat', 'Skeleton Horde | Contrast / Slapchop', 'Screaming Skull | Edge Highlight', 'Screaming Skull | Edge Highlight | 1:1 with White Scar']],
    ['cloth: red scarf', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Evil Sunz Scarlet | Edge Highlight', 'Wild Rider Red | Edge Highlight']],
    ['Orange hair', ['Gryph-Hound Orange | Contrast / Slapchop', 'Mephiston Red | Glaze | with Lahmian Medium, from the roots to half way', 'Fire Dragon Bright | Edge Highlight']],
    ['White mask', ['Gryph-Charger Grey | Contrast / Slapchop + Wash / Recess Shade | 1:1 with Contrast Medium, over Corax White', 'Corax White | Layer', 'White Scar | Edge Highlight']],
    ['Orange checks', ['Troll Slayer Orange | Layer | lines both ways on white, then fill every other check and tidy the white ones', 'Fire Dragon Bright | Edge Highlight']],
    ['Brown boots', ['Wyldwood | Contrast / Slapchop', 'Mournfang Brown | Edge Highlight', 'Balor Brown | Edge Highlight']],
    ['metal: silver and gold', ['Leadbelcher | Basecoat | sword', 'Nuln Oil | Wash / Recess Shade | sword', 'Stormhost Silver | Edge Highlight | sword', 'Retributor Armour | Basecoat | belt', 'Reikland Fleshshade | Wash / Recess Shade | belt', 'Retributor Armour | Edge Highlight | belt; 1:1 with Stormhost Silver', 'Stormhost Silver | Edge Highlight | belt']],
    ['Green gem', ['Creed Camo | Contrast / Slapchop | two coats, the second on the lower half', 'Ogryn Camo | Edge Highlight', 'White Scar | Layer | dot']],
    ['basing', ['Astrogranite | Texture', 'Mournfang Brown | Basecoat', 'Balor Brown | Drybrush']],
  ]),
];

const DRUKHARI: Preset[] = [
  // Schemes for any Kabal, Cult or Coven
  preset('Haemonculus', ['40k.drukhari'], visions('9, pp. 212-213'), [
    ['primary: pale skin', ['Rakarth Flesh | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['cloth: robes and trousers', ['Rhinox Hide | Basecoat | trousers', 'Karak Stone | Edge Highlight | trousers', 'Skavenblight Dinge | Edge Highlight | robes, over black', 'Karak Stone | Edge Highlight | robes']],
    ['Cloak of flayed skin', ['Rakarth Flesh | Basecoat', 'Cadian Fleshtone | Layer | some patches', "Bugman's Glow | Layer | other patches", 'Reikland Fleshshade | Wash / Recess Shade', 'Rakarth Flesh | Layer', 'Cadian Fleshtone | Layer', "Bugman's Glow | Layer", 'Pallid Wych Flesh | Layer | palest patches', 'Screaming Skull | Layer | stitches']],
    ['Brass', ['Hashut Copper | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Green vials', ['Warpstone Glow | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Edge Highlight', 'Yriel Yellow | Layer | small spots']],
    ['Red vials', ['Mephiston Red | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Wild Rider Red | Edge Highlight']],
  ]),
  preset('Succubus', ['40k.drukhari', 'killteam.drukhari.commorrites'], visions('9, pp. 214-215'), [
    ['primary: black leather', ['Skavenblight Dinge | Layer | over black', 'Stormvermin Fur | Edge Highlight', 'Karak Stone | Edge Highlight']],
    ['secondary: blue armour edges', ['Sotek Green | Edge Highlight | over black', 'Temple Guard Blue | Edge Highlight']],
    ['Skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Agrax Earthshade | Wash / Recess Shade | recesses only', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['Red hair', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Mephiston Red | Layer', 'Ungor Flesh | Edge Highlight']],
    ['Exotic fur', ['Jokaero Orange | Basecoat', 'Yriel Yellow | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Doombull Brown | Layer | spots', 'Yriel Yellow | Layer', 'Troll Slayer Orange | Layer', 'White Scar | Edge Highlight']],
    ['metal: blade', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Agoniser', ['Incubi Darkness | Basecoat', 'Kabalite Green | Layer', 'Sybarite Green | Layer', 'Gauss Blaster Green | Edge Highlight']],
  ]),
  preset('Kabal of the Lords of Iron Thorn', ['40k.drukhari.kabal-of-the-lords-of-iron-thorn', 'killteam.drukhari.commorrites'], darkEldarGuide('pp. 113-115'), [
    ['primary: steel armour', ['Chaos Black (Spray) | Undercoat', 'Leadbelcher | Basecoat + Airbrush', 'Druchii Violet | Wash / Recess Shade', 'Runefang Steel | Layer']],
    ['cloth: bodysuit', ['Incubi Darkness | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Incubi Darkness | Layer', 'Dawnstone | Edge Highlight']],
    ['secondary: chipped red helmet stripe and faceplate', ['Khorne Red | Basecoat', 'Runefang Steel | Effect | flecks of bare metal', 'Agrax Earthshade | Wash / Recess Shade | recesses only']],
    ['Red armour (Trueborn)', ['Khorne Red | Basecoat', 'Evil Sunz Scarlet | Edge Highlight', 'Bestigor Flesh | Edge Highlight', 'Agrax Earthshade | Wash / Recess Shade | around the studs']],
    ['metal: gold gun', ['Balthasar Gold | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Pink loincloth', ['Screamer Pink | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Screamer Pink | Layer', 'Pink Horror | Edge Highlight']],
    ['Glowing eyes', ['Sotek Green | Basecoat | thinned', 'Temple Guard Blue | Layer', 'Pallid Wych Flesh | Layer | dot']],
    ['Agoniser', ['Incubi Darkness | Basecoat', 'Sotek Green | Layer | some parts only', 'Temple Guard Blue | Layer | some parts only', 'Pallid Wych Flesh | Layer | the tip and thin lightning', 'Waywatcher Green | Glaze | all over']],
  ]),

  // Kabals
  preset('Kabal of the Black Heart', ['40k.drukhari.kabal-of-the-black-heart', 'killteam.drukhari.commorrites'], USUAL, [
    ['primary: green-black armour', ['Chaos Black (Spray) | Undercoat', 'Incubi Darkness | Layer | thin, so that the armour stays nearly black', 'Nuln Oil | Wash / Recess Shade', 'Kabalite Green | Edge Highlight', 'Sybarite Green | Edge Highlight | the sharpest edges']],
    ['Brass weapon parts and trim', ['Brass Scorpion | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Hashut Copper | Layer', 'Stormhost Silver | Edge Highlight'], 'The casing of the rifle is black with Dawnstone edges.'],
    ['cloth: flayed skin loincloth', ['Cadian Fleshtone | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Edge Highlight']],
    ['metal: blades', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['accent: red icons and hair', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Evil Sunz Scarlet | Edge Highlight'], 'The badge is a black heart on red. Raiders have white sails.'],
  ]),
  preset('Kabal of the Poisoned Tongue', ['40k.drukhari.kabal-of-the-poisoned-tongue', 'killteam.drukhari.commorrites'], visions('9, pp. 220-221'), [
    ['primary: black armour', ['Sotek Green | Edge Highlight | wide, over black', 'Temple Guard Blue | Edge Highlight', 'Baharroth Blue | Edge Highlight | fine']],
    ['metal: weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['cloth: flayed skin loincloth', ['Cadian Fleshtone | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Edge Highlight']],
    ['accent: green hair', ['Warpstone Glow | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Edge Highlight']],
    ['Glowing eyes', ['White Scar | Basecoat | the magazine uses Ceramite White', 'Waywatcher Green | Glaze']],
    ['Green vials', ['Warpstone Glow | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Edge Highlight', 'Yriel Yellow | Layer | small spots']],
    ['Poisoned sword blade', ['Leadbelcher | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Bone', ['Karak Stone | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Screaming Skull | Edge Highlight']],
  ]),
  preset('Archon of the Poisoned Tongue', ['40k.drukhari.kabal-of-the-poisoned-tongue'], whiteDwarf('Weekly 36 (4 October 2014), pp. 53-58'), [
    ['primary: black armour', ['Chaos Black (Spray) | Undercoat', 'Sotek Green | Edge Highlight', 'Temple Guard Blue | Edge Highlight', 'Baharroth Blue | Edge Highlight']],
    ['cloth: undersuit', ['Abaddon Black | Basecoat', 'Dawnstone | Edge Highlight']],
    ['Cloak of flayed skin', ["Bugman's Glow | Basecoat", 'Cadian Fleshtone | Layer | some patches', 'Rakarth Flesh | Layer | other patches', 'Reikland Fleshshade | Wash / Recess Shade', 'Carroburg Crimson | Wash / Recess Shade', 'Druchii Violet | Wash / Recess Shade'], 'The three washes tint the patches differently.'],
    ['Cloak highlights and stitches', ['Cadian Fleshtone | Layer', 'Rakarth Flesh | Layer', 'Agrax Earthshade | Wash / Recess Shade | along the stitches', 'Karak Stone | Layer | stitches']],
    ['Bone huskblade', ['Karak Stone | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Ushabti Bone | Layer', 'Pallid Wych Flesh | Edge Highlight']],
    ['Skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Rakarth Flesh | Layer', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['Brass', ['Brass Scorpion | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Hashut Copper | Layer', 'Runefang Steel | Edge Highlight']],
  ]),
  preset('Kabal of the Flayed Skull', ['40k.drukhari.kabal-of-the-flayed-skull'], darkEldarGuide('pp. 75-77'), [
    ['primary: red armour', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Khorne Red | Layer', 'Evil Sunz Scarlet | Edge Highlight', 'Jokaero Orange | Edge Highlight']],
    ['cloth: green bodysuit', ['Incubi Darkness | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Incubi Darkness | Layer', 'Kabalite Green | Edge Highlight', 'Sybarite Green | Edge Highlight']],
    ['Bone helmet and plates', ['Ushabti Bone | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | recesses only', 'Pallid Wych Flesh | Edge Highlight', 'Khorne Red | Layer | markings']],
    ['Flayed skin loincloth', ['Cadian Fleshtone | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Layer', 'Blood For The Blood God | Effect | flecks']],
    ['Skin', ['Cadian Fleshtone | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Layer', 'Pallid Wych Flesh | Edge Highlight', 'White Scar | Edge Highlight']],
    ['Green hair', ['Kabalite Green | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Sybarite Green | Layer | streaks']],
    ['Glowing eyes', ['Baharroth Blue | Glaze | thinned', 'Guilliman Blue | Glaze', 'Blue Horror | Layer']],
    ['basing', ['Rhinox Hide | Basecoat | thinned, over sand', 'Balor Brown | Drybrush', 'Ushabti Bone | Drybrush', 'Screaming Skull | Drybrush'], 'Finish with dead grass and clumps of snow.'],
  ]),
  preset('Flayed Skull Raider', ['40k.drukhari.kabal-of-the-flayed-skull'], darkEldarGuide('p. 83'), [
    ['primary: red hull', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Evil Sunz Scarlet | Edge Highlight', 'Jokaero Orange | Edge Highlight']],
    ['secondary: green hull', ['Incubi Darkness | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Kabalite Green | Edge Highlight', 'Sybarite Green | Edge Highlight']],
    ['Brass', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush']],
    ['metal: steel', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush']],
  ]),
  preset('Kabal of the Obsidian Rose', ['40k.drukhari.kabal-of-the-obsidian-rose'], USUAL, [
    ['primary: dark red armour', ['Chaos Black (Spray) | Undercoat', 'Gal Vorbak Red | Layer | the middle of each plate, black in the recesses', 'Khorne Red | Edge Highlight | wide', 'Wazdakka Red | Edge Highlight', 'Squig Orange | Edge Highlight | corners']],
    ['secondary: black shoulder plates, hands and boots', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
    ['metal: dark steel weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Keep them clean: no rust or blood on the weapons of this Kabal.'],
    ['Pale loincloth', ['Rakarth Flesh | Basecoat', 'Carroburg Crimson | Wash / Recess Shade | thinned', 'Pallid Wych Flesh | Edge Highlight']],
    ['Bone helmet tip and hooks', ['Ushabti Bone | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Screaming Skull | Edge Highlight']],
  ]),
  preset('Kabal of the Dying Sun', ['40k.drukhari.kabal-of-the-dying-sun'], USUAL, [
    ['primary: midnight blue armour', ['Chaos Black (Spray) | Undercoat', 'Night Lords Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Thunderhawk Blue | Edge Highlight', 'Skrag Brown | Layer | thin rust red lines on some plates'], 'Taken from the painting of a Sybarite in the 2018 codex.'],
    ['secondary: greenish steel shoulders', ['Leadbelcher | Basecoat', 'Athonian Camoshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Pale gold hair', ['Zandri Dust | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Screaming Skull | Layer', 'White Scar | Edge Highlight']],
    ['Skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade | thinned', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['accent: red badge', ['Khorne Red | Basecoat', 'Abaddon Black | Layer | a spiked sun', 'Screaming Skull | Layer | the skull in it']],
  ]),
  preset('Kabal of the Last Hatred', ['40k.drukhari.kabal-of-the-last-hatred'], USUAL, [
    ['primary: midnight purple armour', ['Naggaroth Night | Basecoat', 'Nuln Oil | Wash / Recess Shade | all over', 'Xereus Purple | Layer | first highlight', 'Xereus Purple | Edge Highlight | with a drop of White Scar'], 'The four steps a collector gives for this Kabal in White Dwarf 415 (February 2017).'],
    ['Brass armour parts', ['Hashut Copper | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Only a few plates, on Trueborn and other veterans.'],
    ['accent: turquoise hair', ['Sotek Green | Basecoat', 'Coelia Greenshade | Wash / Recess Shade', 'Temple Guard Blue | Layer', 'Baharroth Blue | Edge Highlight']],
    ['cloth: flayed skin loincloth', ['Cadian Fleshtone | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Kislev Flesh | Edge Highlight']],
    ['metal: blades', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'The guns are black with brass fittings, or mostly brass for Trueborn.'],
    ['Skulls', ['Rakarth Flesh | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Pallid Wych Flesh | Edge Highlight']],
  ]),

  // Wych Cults
  preset('Cult of Strife', ['40k.drukhari.cult-of-strife', 'killteam.drukhari.commorrites'], darkEldarGuide('pp. 85-89'), [
    ['primary: black wychsuit', ['Chaos Black (Spray) | Undercoat | the guide starts on a black model', 'Skavenblight Dinge | Edge Highlight', 'Dawnstone | Edge Highlight']],
    ['secondary: green armour edges', ['Kabalite Green | Edge Highlight | over black', 'Sybarite Green | Edge Highlight'], 'Vehicle hulls are painted the same way: black with these two greens on the edges, and red patterns of Wazdakka Red and Wild Rider Red.'],
    ['Skin', ['Celestra Grey | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Pallid Wych Flesh | Layer', 'Wazdakka Red | Layer | tattoos']],
    ['Red hair', ['Mephiston Red | Basecoat', 'Deathclaw Brown | Layer | streaks', 'Carroburg Crimson | Wash / Recess Shade', 'Deathclaw Brown | Layer', 'Fire Dragon Bright | Edge Highlight'], 'Hairpin: Rakarth Flesh bone and a Thunderhawk Blue cord, an Agrax Earthshade wash, then Karak Stone on the bone and Russ Grey on the cord.'],
    ['Brass', ['Sycorax Bronze | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Nuln Oil | Wash / Recess Shade | recesses only', 'Ironbreaker | Edge Highlight']],
    ['metal: blast pistol', ['Leadbelcher | Basecoat', 'Warplock Bronze | Basecoat | barrel', 'Nuln Oil | Wash / Recess Shade', 'Runelord Brass | Edge Highlight | barrel', 'Ironbreaker | Edge Highlight | steel parts']],
    ['Agoniser', ['Ironbreaker | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Drakenhof Nightshade | Wash / Recess Shade | lower half']],
    ['Flayed skin', ['Rakarth Flesh | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Agrax Earthshade | Wash / Recess Shade', 'Karak Stone | Layer']],
    ['Blue-black fur', ['Kantor Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Dark Reaper | Layer', 'Sotek Green | Edge Highlight | outer tufts']],
    ['Trophy rack', ['Leadbelcher | Basecoat | spikes', 'Rakarth Flesh | Basecoat | skull', 'Mechanicus Standard Grey | Basecoat | its hair', 'Agrax Earthshade | Wash / Recess Shade', 'Karak Stone | Layer | skull', 'Dawnstone | Layer | its hair', 'Ironbreaker | Layer | spikes', "Gehenna's Gold | Layer | rings"]],
    ['accent: green vials and tubes', ['Moot Green | Layer']],
    ['basing', ['Mournfang Brown | Basecoat', 'Balor Brown | Drybrush', 'Screaming Skull | Drybrush'], 'Finish with dead grass.'],
  ]),
  preset('Cult of the Cursed Blade', ['40k.drukhari.cult-of-the-cursed-blade'], USUAL, [
    ['primary: purple-black wychsuit', ['Abaddon Black | Basecoat', 'Naggaroth Night | Layer | thin', 'Xereus Purple | Edge Highlight', 'Slaanesh Grey | Edge Highlight | corners']],
    ['secondary: dark red bracers and blades', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Wazdakka Red | Edge Highlight']],
    ['Skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['accent: green hair', ['Warpstone Glow | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Edge Highlight']],
    ['Brass', ['Hashut Copper | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
  ]),
  preset('Cult of the Red Grief', ['40k.drukhari.cult-of-the-red-grief'], USUAL, [
    ['primary: red armour plates', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Wazdakka Red | Layer', 'Evil Sunz Scarlet | Edge Highlight'], 'On one shoulder, arm and leg. Their skyboards and aircraft are the same dark red.'],
    ['cloth: black wychsuit', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
    ['accent: turquoise hair', ['Sotek Green | Basecoat', 'Coelia Greenshade | Wash / Recess Shade', 'Temple Guard Blue | Layer', 'Baharroth Blue | Edge Highlight']],
    ['Skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight']],
    ['metal: weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Pistol barrel and grip: Hashut Copper, then Agrax Earthshade.'],
  ]),

  // Haemonculus Covens
  preset('The Prophets of Flesh (Battle Ready)', ['40k.drukhari.the-prophets-of-flesh'], codex('Drukhari (10th edition), pp. 79-80'), [
    ['primary: pale skin', ['Chaos Black (Spray) | Undercoat', 'Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Rakarth Flesh | Drybrush', 'Pallid Wych Flesh | Drybrush']],
    ['secondary: black armour', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight']],
    ['cloth: dark brown cloth', ['Rhinox Hide | Basecoat', 'Nuln Oil | Wash / Recess Shade | recesses only']],
    ['metal: blades and weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['accent: green tubes and vials', ['Moot Green | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Moot Green | Layer'], 'The slits in the masks get the same green.'],
    ['Bone and hair', ['Rakarth Flesh | Basecoat', 'Nuln Oil | Wash / Recess Shade']],
    ['Aged copper drums', ['Hashut Copper | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Layer | thinned']],
    ['basing', ['Astrogranite | Texture', 'Nuln Oil | Wash / Recess Shade', 'Pallid Wych Flesh | Drybrush', 'Abaddon Black | Basecoat | rim']],
  ]),
  preset('Prophets of Flesh Wracks', ['40k.drukhari.the-prophets-of-flesh'], darkEldarGuide('pp. 95-97'), [
    ['primary: pale skin', ['Rakarth Flesh | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Rakarth Flesh | Layer', 'Pallid Wych Flesh | Edge Highlight']],
    ['secondary: black armour', ['Dark Reaper | Edge Highlight | over black', 'Fenrisian Grey | Edge Highlight']],
    ['cloth: robe', ['Skavenblight Dinge | Edge Highlight | over black', 'Karak Stone | Edge Highlight'], 'The topknot is black with the same two highlights.'],
    ['Flayed skin loincloth', ['Cadian Fleshtone | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Edge Highlight', 'Pallid Wych Flesh | Edge Highlight']],
    ['metal: tools', ['Leadbelcher | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Carroburg Crimson | Wash / Recess Shade | on the teeth', 'Runefang Steel | Edge Highlight']],
    ['Bone racks', ['Karak Stone | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Screaming Skull | Layer']],
    ['Brass', ['Hashut Copper | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['accent: green vials', ['Warpstone Glow | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Edge Highlight', 'Yriel Yellow | Layer | small spot'], 'Crackle on a baton: Caliban Green lines over black, then Warpstone Glow, and Moot Green on the angles.'],
    ['Red syringe', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Evil Sunz Scarlet | Layer']],
  ]),
  preset('Prophets of Flesh Raider', ['40k.drukhari.the-prophets-of-flesh'], darkEldarGuide('pp. 103-106'), [
    ['primary: black hull', ['Chaos Black (Spray) | Undercoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight | finer']],
    ['Aethersail', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade | recesses only', 'Pallid Wych Flesh | Layer', 'White Scar | Edge Highlight'], 'For the sigil, paint a disc of Abaddon Black, varnish it with Ardcoat and put the transfer on it.'],
    ['Copper prow', ['Brass Scorpion | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Hashut Copper | Layer', 'Runefang Steel | Edge Highlight']],
    ['metal: platform', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Runefang Steel | Drybrush | the middle']],
    ['Skin of the Wrack crew', ['Rakarth Flesh | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Rakarth Flesh | Drybrush', 'Pallid Wych Flesh | Edge Highlight']],
    ["cloth: crew's flayed skin aprons", ['Cadian Fleshtone | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Layer', 'Pallid Wych Flesh | Edge Highlight'], 'The black skirts get edges of Skavenblight Dinge, then Karak Stone.'],
    ["Crew's tools", ['Leadbelcher | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ["accent: crew's green tubes", ['Warpstone Glow | Basecoat', 'Biel-Tan Green | Wash / Recess Shade', 'Moot Green | Layer | one side', 'Yriel Yellow | Edge Highlight']],
  ]),
  preset('The Dark Creed', ['40k.drukhari.the-dark-creed'], USUAL, [
    ['primary: greenish pale skin', ['Rakarth Flesh | Basecoat', 'Athonian Camoshade | Wash / Recess Shade', 'Screaming Skull | Layer', 'Pallid Wych Flesh | Edge Highlight']],
    ['secondary: yellowed gold armour', ['Retributor Armour | Basecoat', 'Casandora Yellow | Wash / Recess Shade', 'Agrax Earthshade | Wash / Recess Shade | recesses only', 'Stormhost Silver | Edge Highlight']],
    ['cloth: dark brown leather', ['Rhinox Hide | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Doombull Brown | Edge Highlight', 'Skrag Brown | Edge Highlight']],
    ['accent: yellow vials', ['Averland Sunset | Basecoat', 'Casandora Yellow | Wash / Recess Shade', 'Flash Gitz Yellow | Layer', 'White Scar | Layer | dot']],
  ]),
  preset('The Coven of Twelve', ['40k.drukhari.the-coven-of-twelve'], USUAL, [
    ['primary: raw red flesh', ['Khorne Red | Basecoat', 'Carroburg Crimson | Wash / Recess Shade', 'Wazdakka Red | Layer', 'Wild Rider Red | Edge Highlight', 'Kislev Flesh | Edge Highlight | sinews'], 'Their Wracks are flayed: the muscles lie bare.'],
    ['secondary: gold mask and armour', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Auric Armour Gold | Layer', 'Stormhost Silver | Edge Highlight']],
    ['cloth: olive brown robe', ['Dryad Bark | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Baneblade Brown | Edge Highlight']],
    ['accent: turquoise vials', ['Sotek Green | Basecoat', 'Coelia Greenshade | Wash / Recess Shade', 'Temple Guard Blue | Layer', 'White Scar | Layer | dot']],
    ['Horns and bone', ['Rhinox Hide | Basecoat', 'Gorthor Brown | Layer', 'Ushabti Bone | Edge Highlight | towards the tips']],
  ]),

  // Mandrakes
  preset('Mandrakes', ['40k.drukhari.mandrakes', 'killteam.drukhari.mandrakes'], darkEldarGuide('pp. 81-82'), [
    ['primary: black flesh', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Glowing sigils', ['Ulthuan Grey | Layer | thinned', 'Guilliman Blue | Glaze']],
    ['Balefire', ['Stegadon Scale Green | Basecoat', 'Temple Guard Blue | Layer', 'Guilliman Blue | Glaze', 'Baharroth Blue | Layer', 'Blue Horror | Edge Highlight']],
    ['cloth: robes of flayed skin', ["Bugman's Glow | Basecoat", 'Cadian Fleshtone | Layer', 'Carroburg Crimson | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Layer', 'Flayed One Flesh | Edge Highlight']],
    ['Hair', ['Celestra Grey | Basecoat', 'Ulthuan Grey | Layer', 'Guilliman Blue | Glaze', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['metal: sword', ['Balthasar Gold | Basecoat | hilt', 'Leadbelcher | Basecoat | blade', 'Agrax Earthshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight', 'Blood For The Blood God | Effect']],
    ['Rope', ['Rhinox Hide | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Gorthor Brown | Edge Highlight']],
  ]),
];

export const AELDARI_PRESETS: Preset[] = [...CRAFTWORLDS, ...HOSTS_AND_SHRINES, ...HARLEQUINS, ...DRUKHARI];
