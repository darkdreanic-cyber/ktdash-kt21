// Colour schemes for the Chaos and Xenos kill teams. How to write one: see define.ts.
import type { Preset } from '../../core/paint.ts';
import { preset } from './define.ts';

export const KILLTEAM_CHAOS_XENOS_PRESETS: Preset[] = [
  // Chaos
  preset('Night Lords (painted lightning)', ['killteam.chaos-space-marines.nemesis-claw', 'killteam.chaos-space-marines.murderwing', '40k.chaos-space-marines.night-lords'], { kind: 'white-dwarf', title: 'White Dwarf 521 (February 2026), pp. 10-11' }, [
    ['primary: blue armour', ['Chaos Black (Spray) | Undercoat', 'Kantor Blue | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Caledor Sky | Glaze | on the raised areas', 'Teclis Blue | Edge Highlight', 'Lothern Blue | Edge Highlight']],
    ['Lightning', ['Alaitoc Blue | Layer | very faint lines, easy to correct', 'Teclis Blue | Layer | thinner, inside the first lines', 'Baharroth Blue | Layer', 'Drakenhof Nightshade | Wash / Recess Shade', 'White Scar | Edge Highlight | only at the forks and tips'], 'Practise the pattern on a spare shoulder pad first.'],
    ['Gold trim', ['Runelord Brass | Basecoat', 'Gore-Grunta Fur | Wash / Recess Shade', 'Wyldwood | Wash / Recess Shade | recesses', 'Abaddon Black | Wash / Recess Shade | deepest recesses', 'Stormhost Silver | Edge Highlight']],
    ['metal: silver', ['Iron Warriors | Basecoat', 'Basilicanum Grey | Wash / Recess Shade', 'Abaddon Black | Wash / Recess Shade | recesses', 'Stormhost Silver | Edge Highlight']],
    ['Black details', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Thunderhawk Blue | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Flayed skin', ['Rakarth Flesh | Basecoat', 'Gorthor Brown | Wash / Recess Shade | thinned', 'Druchii Violet | Wash / Recess Shade', 'Khorne Red | Glaze', 'Pallid Wych Flesh | Edge Highlight']],
    ['accent: red details', ['Khorne Red | Basecoat', 'Incubi Darkness | Wash / Recess Shade | thinned', 'Mephiston Red | Glaze', 'Evil Sunz Scarlet | Edge Highlight', 'Troll Slayer Orange | Edge Highlight']],
  ]),
  preset('Alpha Legion (Covenant of Sylux)', ['killteam.chaos-space-marines.legionaries', 'killteam.chaos-space-marines.traitor-space-marines', '40k.chaos-space-marines.alpha-legion'], { kind: 'white-dwarf', title: 'White Dwarf 480 (September 2022), p. 69' }, [
    ['primary: metallic blue armour', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush', 'Terradon Turquoise | Contrast / Slapchop + Glaze']],
    ['metal: armour trim', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush'], 'The same steps as the armour, just without the turquoise.'],
    ['accent: green warp flames', ['Grey Seer | Basecoat', 'White Scar | Layer', 'Tesseract Glow | Glaze']],
  ]),
  preset('Prodigal Sons', ['killteam.thousand-sons.warp-coven', 'killteam.thousand-sons.thousand-sons', '40k.thousand-sons.prodigal-sons'], { kind: 'white-dwarf', title: 'White Dwarf 479 (August 2022), p. 66' }, [
    ['primary: teal armour', ['Chaos Black (Spray) | Undercoat', 'Sotek Green | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Sotek Green | Layer', 'Temple Guard Blue | Edge Highlight', 'Blue Horror | Edge Highlight'], 'Paint the armour before the trim. One or two highlights are enough if you are in a hurry.'],
    ['Bronze trim', ['Sycorax Bronze | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Sycorax Bronze | Layer', 'Stormhost Silver | Edge Highlight']],
    ['Tzaangor skin and Sorcerer robes', ['Screamer Pink | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Screamer Pink | Layer', "Emperor's Children | Edge Highlight"]],
    ['accent: green details', ['Moot Green | Basecoat', 'Flash Gitz Yellow | Edge Highlight']],
  ]),
  preset('Blood Pact', ['killteam.cults-and-renegades.blooded', 'killteam.cults-and-renegades.chaos-cult', '40k.chaos-space-marines.cultists-and-traitor-guard'], { kind: 'white-dwarf', title: 'White Dwarf 475 (April 2022), p. 93' }, [
    ['cloth: red uniforms', ['Khorne Red | Basecoat', 'Flesh Tearers Red | Wash / Recess Shade', 'Basilicanum Grey | Wash / Recess Shade | recesses only', 'Mephiston Red | Layer', 'Wild Rider Red | Edge Highlight', 'Karak Stone | Edge Highlight']],
    ['metal: armour', ['Iron Hands Steel | Basecoat', 'Basilicanum Grey | Wash / Recess Shade', 'Agrax Earthshade | Wash / Recess Shade | recesses only, for grease and dirt', 'Iron Hands Steel | Layer', 'Stormhost Silver | Edge Highlight']],
    ['Pallid skin', ['Rakarth Flesh | Basecoat', 'Guilliman Flesh | Wash / Recess Shade', 'Rakarth Flesh | Layer']],
  ]),
  preset('Fellgor Ravagers', ['killteam.cults-and-renegades.fellgor-ravagers'], { kind: 'white-dwarf', title: 'White Dwarf 512 (May 2025), p. 118' }, [
    ['Black fur', ['Chaos Black (Spray) | Undercoat', 'Dark Reaper | Drybrush', 'Dark Reaper | Drybrush | 1:1 with Grey Seer'], 'Give every beastman another fur colour so that no two look alike.'],
    ['Dark brown fur', ['Rhinox Hide | Drybrush', 'Gorthor Brown | Drybrush | lighter']],
    ['Light brown fur', ['Zandri Dust (Spray) | Undercoat', 'Zandri Dust | Drybrush | 1:1 with Grey Seer']],
    ['Blood splatter', ['Blood For The Blood God | Effect | last of all']],
  ]),
  preset('Traitor Guard (Contrast)', ['killteam.cults-and-renegades.blooded', 'killteam.chaos-space-marines.servants-of-the-abyss'], { kind: 'white-dwarf', title: 'White Dwarf 443 (June 2019), p. 144' }, [
    ['primary: armour plates', ['Militarum Green | Contrast / Slapchop']],
    ['cloth: fatigues', ['Aggaros Dunes | Contrast / Slapchop']],
    ['Capes and cloth', ['Basilicanum Grey | Contrast / Slapchop | dark pieces', 'Blood Angels Red | Contrast / Slapchop | red pieces']],
    ['Boots', ['Black Templar | Contrast / Slapchop']],
    ['Skin', ['Guilliman Flesh | Contrast / Slapchop']],
  ]),
  preset('Slaanesh: Daemonettes (blue skin)', ['killteam.chaos-daemons.chaos-daemons', '40k.chaos-daemons.slaanesh'], { kind: 'white-dwarf', title: 'White Dwarf 463 (April 2021), p. 89' }, [
    ['Skin', ['Chaos Black (Spray) | Undercoat', 'Night Lords Blue | Basecoat + Airbrush', 'Blue Horror | Layer + Airbrush', 'Blue Horror | Layer + Airbrush | mixed with Pallid Wych Flesh'], 'The airbrush gives a soft blend from dark limbs to a pale body.'],
    ['cloth: burgundy robes', ['Barak-Nar Burgundy | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Barak-Nar Burgundy | Layer', 'Screamer Pink | Layer', 'Fulgrim Pink | Edge Highlight']],
    ['Black leather', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
    ['metal: silver', ['Iron Hands Steel | Basecoat', 'Akhelian Green | Contrast / Slapchop | as a wash', 'Iron Hands Steel | Layer', 'Stormhost Silver | Edge Highlight']],
    ['Gold details', ['Warplock Bronze | Basecoat', 'Retributor Armour | Layer', 'Guilliman Flesh | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Gemstones', ['Khorne Red | Basecoat', 'Evil Sunz Scarlet | Layer | mixed with Troll Slayer Orange', 'Yriel Yellow | Layer', 'White Scar | Effect | reflection dot']],
    ['basing', ['Zandri Dust | Basecoat', 'Ushabti Bone | Drybrush']],
  ]),
  preset('Tzeentch: Blue and Brimstone Horrors', ['killteam.chaos-daemons.chaos-daemons', '40k.chaos-daemons.tzeentch'], { kind: 'white-dwarf', title: 'White Dwarf 415 (February 2017), p. 105' }, [
    ['Blue skin', ['Caledor Sky | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade', 'Druchii Violet | Wash / Recess Shade', 'Caledor Sky | Layer', 'Teclis Blue | Layer', 'Fenrisian Grey | Edge Highlight']],
    ['Tongue', ['Screamer Pink | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Pink Horror | Edge Highlight']],
    ['Teeth', ['Zandri Dust | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Ushabti Bone | Edge Highlight']],
    ['Gold bangles', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['metal: silver', ['Leadbelcher | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Brimstone flames', ['Corax White (Spray) | Undercoat', 'Lamenters Yellow | Glaze', 'White Scar | Layer | in the recesses', 'Troll Slayer Orange | Drybrush', 'Evil Sunz Scarlet | Drybrush', 'Abaddon Black | Drybrush | only the tips'], 'Fire works the other way round: the recesses are the hottest and lightest part, the tips the darkest.'],
    ['Brimstone teeth', ['Abaddon Black | Basecoat', 'Dawnstone | Edge Highlight']],
    ['Eyes', ['Flash Gitz Yellow | Layer | a tiny dot, Blue Horrors', 'Caliban Green | Basecoat | Brimstone Horrors', 'Moot Green | Layer | Brimstone Horrors']],
  ]),
  preset('Nurgle mutants (display)', ['killteam.cults-and-renegades.gellerpox-infected'], { kind: 'guide', title: "'Eavy Metal recipe sheet: Various Nurgle Recipes" }, [
    ['Pink flesh', ['Cadian Fleshtone | Basecoat | 1:1 with Ushabti Bone', 'Reikland Fleshshade | Wash / Recess Shade | 1:1 with Druchii Violet', 'Cadian Fleshtone | Layer | base mix again', 'Ushabti Bone | Edge Highlight | 2:1 with Cadian Fleshtone', 'White Scar | Edge Highlight | mixed 2:2:1 with Ushabti Bone and Cadian Fleshtone'], 'General Nurgle recipes, not made for one box; pick the parts you need.'],
    ['Yellow flesh', ['Zandri Dust | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Zandri Dust | Layer | 1:1 with Zamesi Desert', 'Zamesi Desert | Edge Highlight | 1:1 with Flayed One Flesh']],
    ['metal: old brass', ['Leadbelcher | Undercoat', 'Castellax Bronze | Basecoat | the sheet uses Army Painter Weapon Bronze', 'Wyldwood | Wash / Recess Shade', 'Castellax Bronze | Layer | 2:1 with Ironbreaker; the sheet uses Army Painter Plate Mail Metal', 'Runefang Steel | Edge Highlight']],
    ['cloth: red cloth', ['Mephiston Red | Basecoat', 'Khorne Red | Wash / Recess Shade', 'Khorne Red | Wash / Recess Shade | 1:1 with Abaddon Black, deepest recesses', 'Evil Sunz Scarlet | Layer', 'Wild Rider Red | Edge Highlight', 'Fire Dragon Bright | Edge Highlight', 'Ungor Flesh | Edge Highlight | last touches']],
    ['Horns', ['Ushabti Bone | Basecoat', 'XV-88 | Wash / Recess Shade', 'Mournfang Brown | Wash / Recess Shade', 'Doombull Brown | Wash / Recess Shade', 'Rhinox Hide | Wash / Recess Shade', 'Abaddon Black | Wash / Recess Shade | only the darkest parts', 'Ushabti Bone | Edge Highlight', 'Screaming Skull | Edge Highlight'], 'Thin the brown shades and cover a smaller area with each. Small horns need fewer steps.'],
    ['Fly wings', ['Deathworld Forest | Basecoat', 'Liche Purple (Old) | Glaze | mixed with Deathworld Forest', 'Liche Purple (Old) | Glaze', 'Mournfang Brown | Glaze | tips', 'Ogryn Camo | Edge Highlight', 'Ushabti Bone | Edge Highlight']],
    ['Fly carapace', ['Rhinox Hide | Basecoat', 'Abaddon Black | Wash / Recess Shade', 'Dryad Bark | Edge Highlight', 'Gorthor Brown | Edge Highlight', 'Baneblade Brown | Edge Highlight', 'Ushabti Bone | Edge Highlight']],
  ]),
  // Aeldari, Harlequins and Drukhari
  preset('The Midnight Sorrow', ['killteam.harlequins.void-dancer-troupe', '40k.harlequins.the-midnight-sorrow'], { kind: 'white-dwarf', title: 'White Dwarf 474 (March 2022), p. 61' }, [
    ['primary: black bodysuit', ['Chaos Black (Spray) | Undercoat', 'Dark Reaper | Layer', 'Fenrisian Grey | Edge Highlight'], 'Two quarters of the suit stay black, the other two get the diamonds.'],
    ['secondary: holo-suit diamonds', ['Caledor Sky | Basecoat', 'Lothern Blue | Layer', 'Abaddon Black | Layer | thin lines one way', 'Abaddon Black | Layer | then lines the other way, about 30 degrees off a square grid', 'Mephiston Red | Layer | every other diamond', 'Evil Sunz Scarlet | Edge Highlight | red diamonds', 'Baharroth Blue | Edge Highlight | blue diamonds']],
    ['Yellow armour', ['Averland Sunset | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Yriel Yellow | Layer', 'White Scar | Edge Highlight']],
    ['cloth: purple cloth', ['Screamer Pink | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Slaanesh Grey | Edge Highlight']],
    ['White mask', ['Celestra Grey | Basecoat', 'Drakenhof Nightshade | Wash / Recess Shade | with Lahmian Medium', 'White Scar | Layer | broad and smooth, not only the edges']],
  ]),
  preset('Kabal of the Black Myriad', ['killteam.drukhari.commorrites', 'killteam.drukhari.hand-of-the-archon', '40k.drukhari.kabal-of-the-black-myriad'], { kind: 'white-dwarf', title: 'White Dwarf Weekly 126 (25 June 2016), p. 22' }, [
    ['primary: dark green armour', ['Incubi Darkness | Basecoat', 'Coelia Greenshade | Wash / Recess Shade | heavy', 'Kabalite Green | Edge Highlight | outlines every plate', 'Sybarite Green | Edge Highlight | on tops and spikes, just outside the first line', 'Gauss Blaster Green | Edge Highlight | sharpest points', 'Coelia Greenshade | Glaze | thinned, to tie it together'], 'On vehicles the same colours were blended with an airbrush.'],
    ['Deathly pale skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade | thinned with water', 'Rakarth Flesh | Layer | paint the eyes before this step', 'Pallid Wych Flesh | Edge Highlight | nose and brows', 'White Scar | Edge Highlight']],
    ['Bone-white helmet masks', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade | thinned with water', 'Rakarth Flesh | Layer', 'Pallid Wych Flesh | Edge Highlight', 'White Scar | Edge Highlight'], 'Done on the Incubi in the same way as the skin, so that they fit in with the rest.'],
  ]),
  // Orks and the T'au Empire
  preset('Goffs (chipped armour)', ['killteam.orks.greenskins', 'killteam.orks.wrecka-krew', '40k.orks.goffs'], { kind: 'white-dwarf', title: 'White Dwarf 436 (November 2018), pp. 129-130' }, [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Eshin Grey | Layer', 'Administratum Grey | Edge Highlight', 'Ironbreaker | Drybrush | edges only, as if the paint had chipped off']],
    ['Skin', ['Averland Sunset | Basecoat | mixed with Skarsnik Green', 'Biel-Tan Green | Wash / Recess Shade', 'Coelia Greenshade | Wash / Recess Shade | recesses only', 'Skarsnik Green | Layer', 'Ogryn Camo | Layer', 'Krieg Khaki | Edge Highlight'], 'A lighter green than the Bad Moons in the same guide.'],
    ['metal: gunmetal', ['Leadbelcher | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Necron Compound (Dry) | Drybrush']],
    ['Brass gubbinz', ['Hashut Copper | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Leather straps', ['Rhinox Hide | Basecoat', 'Doombull Brown | Layer', 'Karak Stone | Edge Highlight'], 'Metal, brass and leather are the stages given for any Ork in the same guide.'],
  ]),
  preset("Vior'la Sept battlesuits", ['killteam.tau-empire.xv26-stealth-battlesuits', '40k.tau-empire.viorla-sept'], { kind: 'white-dwarf', title: 'White Dwarf 428 (March 2018), pp. 124-125' }, [
    ['primary: white armour', ['Corax White (Spray) | Undercoat', 'Ulthuan Grey | Basecoat | light and thin, on the large flat areas', 'Agrax Earthshade | Wash / Recess Shade | recesses only', 'Praxeti White (Dry) | Drybrush', 'Gorthor Brown | Stipple | battle damage on corners']],
    ['secondary: black exosuit', ['Abaddon Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight', 'Administratum Grey | Edge Highlight'], 'The fuel canister gets the same steps.'],
    ['accent: red head and sept markings', ['Khorne Red | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Evil Sunz Scarlet | Layer', 'Fire Dragon Bright | Edge Highlight'], 'Easier if the head is painted separately.'],
    ['White weapon casings', ['Ulthuan Grey | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | recesses only', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['Gold gyros', ['Retributor Armour | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Red lenses', ['Abaddon Black | Basecoat', 'Mephiston Red | Layer', 'Wild Rider Red | Layer', 'Fire Dragon Bright | Edge Highlight']],
    ['Green lens', ['Abaddon Black | Basecoat', 'Caliban Green | Layer', 'Warpstone Glow | Layer', 'Yriel Yellow | Edge Highlight', 'White Scar | Effect | reflection dot']],
  ]),
  preset('Kroot (pale skin, blue quills)', ['killteam.tau-empire.farstalker-kinband', 'killteam.tau-empire.cadre-mercenaries', 'killteam.tau-empire.kroot', '40k.tau-empire.kroot'], { kind: 'white-dwarf', title: 'White Dwarf 449 (December 2019), p. 9' }, [
    ['Skin', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Flayed One Flesh | Layer', 'Pallid Wych Flesh | Edge Highlight', 'The Fang | Glaze | with Lahmian Medium, to cool the skin down']],
    ['Skin markings', ['Rakarth Flesh | Layer | mixed with Khorne Red']],
    ['accent: blue quills', ['Lothern Blue | Basecoat', 'Kantor Blue | Glaze | fade into this colour']],
  ]),
  // Necrons
  preset('Szarekhan Dynasty', ['killteam.necrons.hierotek-circle', 'killteam.necrons.tomb-world', '40k.necrons.szarekhan'], { kind: 'white-dwarf', title: 'White Dwarf 456 (September 2020), pp. 26-27' }, [
    ['primary: brass armour', ['Runelord Brass | Undercoat + Basecoat | sold as a spray at the time', 'Cryptek Armourshade Gloss | Wash / Recess Shade', 'Druchii Violet | Wash / Recess Shade | lower third of the limbs and around damage', 'Canoptek Alloy | Glaze | thinned, top third of each panel', 'Stormhost Silver | Edge Highlight'], 'If glazing metallics is not for you, drybrush the Canoptek Alloy instead.'],
    ['metal: skeleton', ['Iron Warriors | Basecoat', 'Black Templar | Contrast / Slapchop', 'Administratum Grey | Edge Highlight']],
    ['secondary: shoulder plates', ['Canoptek Alloy | Basecoat', 'Reikland Fleshshade Gloss | Wash / Recess Shade', 'Canoptek Alloy | Glaze', 'Stormhost Silver | Edge Highlight']],
    ['Gun metal', ['Leadbelcher | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Ironbreaker | Layer', 'Stormhost Silver | Edge Highlight']],
    ['Gun casing', ['Abaddon Black | Basecoat', 'Dark Reaper | Layer', 'Administratum Grey | Edge Highlight', 'White Scar | Edge Highlight | corners']],
    ['accent: gauss glow', ['Corax White | Basecoat', 'Tesseract Glow | Effect', 'Biel-Tan Green | Wash / Recess Shade | around the edges', 'White Scar | Edge Highlight']],
    ['Weapon cable', ['Caliban Green | Basecoat', 'Warpstone Glow | Layer', 'Moot Green | Glaze', 'White Scar | Edge Highlight']],
    ['Internal cables', ['Barak-Nar Burgundy | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Daemonette Hide | Edge Highlight']],
  ]),
  // Tyranids and Genestealer Cults
  preset('Hive Fleet Leviathan', ['killteam.tyranids.hive-fleet', 'killteam.tyranids.raveners', '40k.tyranids.hive-fleet-leviathan'], { kind: 'white-dwarf', title: 'White Dwarf 468 (September 2021), p. 97' }, [
    ['primary: pale flesh', ['Corax White (Spray) | Undercoat | or Wraithbone', 'Screaming Skull | Basecoat', 'Screamer Pink | Wash / Recess Shade | with Lahmian Medium', 'Screaming Skull | Layer', 'Pallid Wych Flesh | Edge Highlight'], 'Volupus Pink does the same job as the pink wash.'],
    ['secondary: carapace', ['Abaddon Black | Basecoat', 'Xereus Purple | Layer | edges and middle ridge, then fine lines running up from the lower edge', 'Genestealer Purple | Edge Highlight', 'Slaanesh Grey | Edge Highlight']],
    ['accent: scything talons', ['Rhinox Hide | Basecoat', 'Khorne Red | Layer', 'Mephiston Red | Edge Highlight', 'Wild Rider Red | Edge Highlight']],
    ['Teeth', ['Karak Stone | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Screaming Skull | Edge Highlight']],
    ['Eyes', ['Yriel Yellow | Basecoat', 'Flash Gitz Yellow | Layer']],
    ['Tongue', ['Screamer Pink | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Cadian Fleshtone | Edge Highlight']],
  ]),
  preset('Hive Fleet Vega', ['killteam.tyranids.hive-fleet', 'killteam.tyranids.raveners', '40k.tyranids'], { kind: 'white-dwarf', title: 'White Dwarf 504 (September 2024), p. 36' }, [
    ['primary: dark flesh', ['Chaos Black (Spray) | Undercoat', 'Barak-Nar Burgundy | Drybrush', 'Daemonette Hide | Drybrush', 'Slaanesh Grey | Drybrush']],
    ['secondary: teal-black carapace', ['Abaddon Black | Basecoat', 'Stegadon Scale Green | Drybrush', 'Dark Reaper | Drybrush', 'Fenrisian Grey | Edge Highlight', 'Gauss Blaster Green | Stipple | mottled warning marks']],
    ['Fleshy innards', ["Bugman's Glow | Basecoat", 'Druchii Violet | Wash / Recess Shade', 'Cadian Fleshtone | Layer']],
  ]),
  preset('Wyrmblade (drab work clothes)', ['killteam.genestealer-cults.wyrmblade', '40k.genestealer-cults'], { kind: 'white-dwarf', title: 'White Dwarf 472 (January 2022), pp. 88-89' }, [
    ['cloth: fatigues', ['Chaos Black (Spray) | Undercoat', 'Zandri Dust | Basecoat', 'Steel Legion Drab | Wash / Recess Shade | thinned with water; deep recesses and along the hem', 'Karak Stone | Edge Highlight', 'Ushabti Bone | Edge Highlight']],
    ['primary: black armour', ['Abaddon Black | Basecoat', 'The Fang | Layer | along each rib', 'Administratum Grey | Edge Highlight | dots in the middle and at the ends of the ribs']],
    ['Boots and gloves', ['Rhinox Hide | Basecoat', 'Nuln Oil | Wash / Recess Shade | 1:1 with Lahmian Medium', 'Mournfang Brown | Edge Highlight', 'Balor Brown | Edge Highlight'], 'Wash boots, gloves, goggles and dynamite in one go with the same mix.'],
    ['metal: dirty metal', ['Leadbelcher | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | 1:1 with Reikland Fleshshade, two coats', 'Ironbreaker | Edge Highlight']],
    ['Gun casing', ['Deathworld Forest | Basecoat', 'Athonian Camoshade | Wash / Recess Shade', 'Elysian Green | Edge Highlight', 'Ogryn Camo | Edge Highlight']],
    ['Skin', ['Cadian Fleshtone | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade | 1:1 with Lahmian Medium', 'Kislev Flesh | Edge Highlight']],
    ['Goggles', ['Stegadon Scale Green | Basecoat', 'Nuln Oil | Wash / Recess Shade | 1:1 with Lahmian Medium', 'Temple Guard Blue | Edge Highlight', 'Baharroth Blue | Edge Highlight']],
    ['accent: blasting charges', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade | 1:1 with Lahmian Medium', 'Evil Sunz Scarlet | Edge Highlight', 'Wild Rider Red | Edge Highlight']],
  ]),
  preset('Wyrmblade (Contrast)', ['killteam.genestealer-cults.wyrmblade', '40k.genestealer-cults'], { kind: 'white-dwarf', title: 'White Dwarf 472 (January 2022), pp. 90-91' }, [
    ['cloth: fatigues', ['Wraithbone (Spray) | Undercoat', 'Skeleton Horde | Contrast / Slapchop', 'Ushabti Bone | Edge Highlight', 'Screaming Skull | Edge Highlight']],
    ['primary: black armour', ['Black Templar | Contrast / Slapchop | one coat', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight | dots on the ribs']],
    ['accent: red loincloth', ['Blood Angels Red | Contrast / Slapchop', 'Wild Rider Red | Edge Highlight', 'Troll Slayer Orange | Edge Highlight']],
    ['metal: rusty metal', ['Leadbelcher | Basecoat', 'Guilliman Flesh | Contrast / Slapchop | 1:1 with Contrast Medium; less medium means more rust', 'Ironbreaker | Edge Highlight']],
    ['Boots and gloves', ['Cygor Brown | Contrast / Slapchop', 'Mournfang Brown | Edge Highlight', 'Balor Brown | Edge Highlight']],
    ['Skin', ['Guilliman Flesh | Contrast / Slapchop', 'Ushabti Bone | Edge Highlight', 'Screaming Skull | Edge Highlight']],
    ['Goggles', ['Talassar Blue | Contrast / Slapchop']],
    ['Power pick', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Casandora Yellow | Wash / Recess Shade + Effect | over the coils, left Wraithbone, and the metal around them, for the glow', 'Ironbreaker | Edge Highlight']],
  ]),
  preset('Cult of the Writhing Shadow', ['killteam.genestealer-cults.wyrmblade', 'killteam.genestealer-cults.brood-coven', '40k.genestealer-cults'], { kind: 'white-dwarf', title: 'White Dwarf 476 (May 2022), p. 11' }, [
    ['primary: green armour', ['Incubi Darkness | Basecoat', 'Abaddon Black | Wash / Recess Shade | thinned', 'Lupercal Green | Layer', 'Kabalite Green | Edge Highlight | 1:1 with Wraithbone', 'White Scar | Edge Highlight | dots where the light catches']],
    ['secondary: purple cloth', ['Screamer Pink | Basecoat', 'Gal Vorbak Red | Wash / Recess Shade | mixed with Abaddon Black and thinned', 'Screamer Pink | Edge Highlight | 1:1 with Pink Horror', 'Screamer Pink | Edge Highlight | 1:1:1 with Pink Horror and Screaming Skull']],
    ['cloth: beige cloth', ['Ushabti Bone | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Screaming Skull | Edge Highlight']],
    ['metal: brass', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Hashut Copper | Edge Highlight', 'Canoptek Alloy | Edge Highlight']],
  ]),
  preset('Progeny of the Star Mind (Brood Brothers)', ['killteam.genestealer-cults.brood-brothers', 'killteam.genestealer-cults.brood-coven', '40k.genestealer-cults'], { kind: 'white-dwarf', title: 'White Dwarf 504 (September 2024), p. 36' }, [
    ['cloth: turquoise fatigues', ['Lupercal Green | Undercoat', 'Sons of Horus Green | Drybrush | a heavy overbrush', 'Sons of Horus Green | Edge Highlight | 1:1 with Ulthuan Grey']],
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Stormvermin Fur | Edge Highlight', 'Administratum Grey | Edge Highlight']],
    ['Purple skin', ['Daemonette Hide | Basecoat', 'Druchii Violet | Wash / Recess Shade | recesses only', 'Slaanesh Grey | Layer', 'Slaanesh Grey | Layer | 1:1 with Ulthuan Grey']],
    ['accent: pink graffiti', ['Pink Horror | Basecoat', 'Pink Horror | Layer | 1:1 with Ulthuan Grey'], 'Freehand cult signs, meant for the vehicles.'],
  ]),

  // Leagues of Votann

  // Standard schemes, for teams without a recipe in the books
  preset('Hernkyn Yaegirs', ['killteam.leagues-of-votann.hernkyn-yaegirs', '40k.leagues-of-votann.trans-hyperian-alliance'], { kind: 'standard', title: 'Usual colours' }, [
    ['primary: orange armour', ['Jokaero Orange | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Troll Slayer Orange | Layer', 'Fire Dragon Bright | Edge Highlight']],
    ['cloth: black undersuit and gun casings', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight | finer']],
    ['Grey-brown coats', ['Dryad Bark | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Stormvermin Fur | Edge Highlight', 'Baneblade Brown | Edge Highlight | finer']],
    ['Cream pouches', ['Rakarth Flesh | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Pallid Wych Flesh | Edge Highlight']],
    ['metal', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
  ]),
];
