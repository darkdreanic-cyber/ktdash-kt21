// Colour schemes for the Imperial kill teams. How to write one: see define.ts.
import type { Preset, SchemeSource } from '../../core/paint.ts';
import { preset } from './define.ts';

const USUAL: SchemeSource = { kind: 'standard', title: 'Usual colours' };

export const KILLTEAM_IMPERIUM_PRESETS: Preset[] = [
  // Space Marines
  preset('Raven Guard Reivers', ['killteam.space-marines.phobos-strike-team', '40k.space-marines.raven-guard'], { kind: 'white-dwarf', title: 'White Dwarf 440 (March 2019), p. 113' }, [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Rhinox Hide | Wash / Recess Shade | thinned', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight']],
    ['Skull mask', ['Mechanicus Standard Grey | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Mechanicus Standard Grey | Layer', 'Mechanicus Standard Grey | Layer | mixed with Screaming Skull', 'Screaming Skull | Edge Highlight']],
    ['metal', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade | mixed with Nuln Oil Gloss', 'Leadbelcher | Layer', 'Stormhost Silver | Edge Highlight']],
  ]),
  preset('Raven Guard Scouts', ['killteam.space-marines.scout-squad', '40k.space-marines.raven-guard'], USUAL, [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Dawnstone | Edge Highlight | fine, on the sharpest edges']],
    ['cloth: grey fatigues', ['Skavenblight Dinge | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Skavenblight Dinge | Layer', 'Stormvermin Fur | Edge Highlight']],
    ['White chest eagle and markings', ['Celestra Grey | Basecoat', 'Nuln Oil | Wash / Recess Shade | in the recesses only', 'White Scar | Layer']],
    ['metal: guns', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Gun casings are black like the armour.'],
    ['Leather', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight'], 'Holsters, belts and pouches.'],
    ['Skin', ["Bugman's Glow | Basecoat", 'Cadian Fleshtone | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Kislev Flesh | Edge Highlight'], 'Vary the skin tones across the squad.'],
    ['basing', ['Khorne Red | Basecoat | metal deck', 'Nuln Oil | Wash / Recess Shade', 'Abaddon Black | Layer | base rim']],
  ]),

  // Grey Knights

  // Adeptus Custodes

  // Adepta Sororitas
  preset('Novitiates (box colours)', ['killteam.adepta-sororitas.novitiates', '40k.adepta-sororitas'], USUAL, [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight | fine'], 'Shoulder pads, bodice, gauntlets, knee pads and boots.'],
    ['cloth: tan tabard and sleeves', ['Steel Legion Drab | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Tallarn Sand | Layer', 'Karak Stone | Edge Highlight'], 'The Superior wears a red cloak and tabard instead: Mephiston Red, Nuln Oil, Evil Sunz Scarlet.'],
    ['secondary: dark blue trousers', ['Dark Reaper | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Thunderhawk Blue | Edge Highlight']],
    ['White cowl and tabard lining', ['Celestra Grey | Basecoat', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight']],
    ['metal: weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Gun casings are black like the armour.'],
    ['Gold headbands and icons', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Leather', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight'], 'Belts, holsters and pouches.'],
    ['basing', ['Stirland Mud | Texture', 'Balor Brown | Drybrush', 'Screaming Skull | Drybrush | lightly', 'Steel Legion Drab | Layer | base rim']],
  ]),
  preset('Sanctifiers (box colours)', ['killteam.adepta-sororitas.sanctifiers', '40k.adepta-sororitas'], USUAL, [
    ['primary: tan robes', ['Baneblade Brown | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Karak Stone | Layer', 'Ushabti Bone | Edge Highlight'], 'Vary the brown from model to model; the Preacher wears ochre (XV-88, then Balor Brown).'],
    ['secondary: cream hoods and shawls', ['Ushabti Bone | Basecoat', 'Seraphim Sepia | Wash / Recess Shade', 'Screaming Skull | Layer', 'White Scar | Edge Highlight | fine']],
    ['accent: red robes and capes', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Mephiston Red | Layer', 'Evil Sunz Scarlet | Edge Highlight']],
    ['metal: weapons', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Gold icons and flamer nozzles', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Books and parchment', ['Rakarth Flesh | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Pallid Wych Flesh | Layer', 'Rhinox Hide | Layer | thin lines for the text']],
    ['Flames', ['White Scar | Basecoat', 'Flash Gitz Yellow | Layer | leave white at the root', 'Fire Dragon Bright | Layer | upper half', 'Evil Sunz Scarlet | Edge Highlight | only the tips']],
    ['basing', ['Stirland Mud | Texture', 'Balor Brown | Drybrush | lightly', 'Abaddon Black | Layer | base rim']],
  ]),

  // Adeptus Mechanicus
  preset('Battleclade (box colours)', ['killteam.adeptus-mechanicus.battleclade', '40k.adeptus-mechanicus.mars'], USUAL, [
    ['primary: black bodysuits', ['Corvus Black | Basecoat', 'Eshin Grey | Layer', 'Dawnstone | Edge Highlight | fine']],
    ['accent: red robes and weapon casings', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Evil Sunz Scarlet | Edge Highlight', 'Fire Dragon Bright | Edge Highlight | only the sharpest corners'], 'The Technoarcheologist and the Servitor Underseer wear the red robes.'],
    ['metal: steel limbs and guns', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Brass chest plates', ['Runelord Brass | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Runefang Steel | Edge Highlight']],
    ['Pale skin', ['Rakarth Flesh | Basecoat', 'Druchii Violet | Wash / Recess Shade | thinned, mostly where flesh meets metal', 'Pallid Wych Flesh | Layer']],
    ['Blue coils', ['Temple Guard Blue | Basecoat', 'Baharroth Blue | Layer', 'White Scar | Edge Highlight']],
    ['basing', ['Eshin Grey | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Dawnstone (Dry) | Drybrush', 'Abaddon Black | Layer | base rim']],
  ]),

  // Astra Militarum
  preset('Veteran Guardsmen (box colours)', ['killteam.astra-militarum.veteran-guardsmen', 'killteam.astra-militarum.death-korps', '40k.astra-militarum.death-korps-of-krieg'], USUAL, [
    ['primary: dark blue greatcoats', ['Night Lords Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Night Lords Blue | Layer', 'Thunderhawk Blue | Edge Highlight']],
    ['cloth: teal cuffs and trousers', ['Thunderhawk Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Thunderhawk Blue | Layer', 'Fenrisian Grey | Edge Highlight | thinned']],
    ['secondary: black helmets and shoulder plates', ['Abaddon Black | Basecoat', 'Leadbelcher | Edge Highlight | a little uneven, like paint worn off the metal', 'Stormhost Silver | Edge Highlight | only the corners']],
    ['Gas masks', ['Rakarth Flesh | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Pallid Wych Flesh | Layer'], 'The lenses are red: Mephiston Red with Fire Dragon Bright on the lower half.'],
    ['metal: lasguns', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Stocks and casings are black, edged with Dawnstone.'],
    ['Leather and boots', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight']],
    ['Puttees and bedrolls', ['Zandri Dust | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Tallarn Sand | Layer', 'Karak Stone | Edge Highlight']],
    ['Copper badges', ['Screaming Bell | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Hashut Copper | Edge Highlight']],
    ['basing', ['Stirland Mud | Texture', 'Balor Brown | Drybrush', 'Screaming Skull | Drybrush | lightly', 'Steel Legion Drab | Layer | base rim']],
  ]),
  preset('Death Korps of Krieg 48th Siege Regiment', ['killteam.astra-militarum.death-korps', 'killteam.astra-militarum.veteran-guardsmen', '40k.astra-militarum.death-korps-of-krieg'], { kind: 'white-dwarf', title: 'White Dwarf 480 (September 2022), p. 65' }, [
    ['primary: tan greatcoats', ['Zandri Dust | Basecoat', 'Snakebite Leather | Contrast / Slapchop | as an all-over wash', 'Wyldwood | Wash / Recess Shade | in the recesses', 'Ushabti Bone | Edge Highlight']],
    ['secondary: dark blue armour', ['Incubi Darkness | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Kabalite Green | Edge Highlight', 'Russ Grey | Edge Highlight']],
    ['Orange glow', ['Troll Slayer Orange | Glaze | power sword, plasma coils and other reflective parts']],
  ]),
  preset('Kasrkin (box colours)', ['killteam.astra-militarum.kasrkin', '40k.astra-militarum.cadian-shock-troops'], USUAL, [
    ['primary: green armour', ['Castellan Green | Basecoat', 'Nuln Oil | Wash / Recess Shade | in the recesses only', 'Loren Forest | Edge Highlight | broad', 'Straken Green | Edge Highlight | fine']],
    ['Camouflage patches', ['Gorthor Brown | Basecoat | angular patches, spread over the armour', 'Karak Stone | Edge Highlight | a thin outline around each patch'], 'Paint them once the green is finished. Unit numbers in White Scar go on a shoulder pad.'],
    ['cloth: sand fatigues', ['Baneblade Brown | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Karak Stone | Layer', 'Ushabti Bone | Edge Highlight']],
    ['secondary: black guns, gloves and boots', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight | fine']],
    ['metal: barrels and fittings', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Blue visors', ['Caledor Sky | Basecoat', 'Temple Guard Blue | Layer | lower half', 'White Scar | Effect | one dot of reflected light']],
    ['basing', ['Mechanicus Standard Grey | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Dawnstone (Dry) | Drybrush', 'Abaddon Black | Layer | base rim']],
  ]),
  preset('Tempestus Aquilons (box colours)', ['killteam.astra-militarum.tempestus-aquilons', '40k.astra-militarum.militarum-tempestus'], USUAL, [
    ['primary: black armour', ['Corvus Black | Basecoat', 'Mechanicus Standard Grey | Edge Highlight', 'Dawnstone | Edge Highlight | only the sharpest corners']],
    ['cloth: teal fatigues', ['Incubi Darkness | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Kabalite Green | Layer | thinned', 'Sybarite Green | Edge Highlight | thinned']],
    ['Bone armour edging', ['Karak Stone | Basecoat | edges of the chest and shoulder plates', 'Screaming Skull | Edge Highlight']],
    ['accent: red harness', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Wazdakka Red | Edge Highlight']],
    ['metal: guns and jump packs', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Casings and turbine housings are black like the armour.'],
    ['Brown boots', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight']],
    ['Gold helmet eagles', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Green eye lenses', ['Caliban Green | Basecoat', 'Moot Green | Layer | lower half', 'White Scar | Effect | one dot of reflected light']],
    ['basing', ['Mechanicus Standard Grey | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Dawnstone (Dry) | Drybrush', 'Abaddon Black | Layer | base rim']],
  ]),
  preset('Tempestus Aquilons (night fighters)', ['killteam.astra-militarum.tempestus-aquilons', '40k.astra-militarum.militarum-tempestus'], { kind: 'white-dwarf', title: 'White Dwarf 513 (June 2025), p. 114' }, [
    ['primary: blue armour', ['Grey Seer (Spray) | Undercoat', 'Leviadon Blue | Contrast / Slapchop', 'Ulthuan Grey | Edge Highlight', 'Tyran Blue | Glaze | darkens the highlights again']],
    ['cloth: black fatigues', ['Black Templar | Contrast / Slapchop', 'Ulthuan Grey | Edge Highlight', 'Nuln Oil | Glaze | darkens the highlights again']],
    ['shade: whole model', ['Agrax Earthshade | Wash / Recess Shade | the article uses thin umber oil paint instead'], 'With oil paint: cover the finished model, but not the base, then wipe the excess off with a cotton swab dipped in white spirit.'],
  ]),
  preset('Cadian Shock Troops (red and grey)', ['killteam.astra-militarum.imperial-guard', '40k.astra-militarum.cadian-shock-troops'], { kind: 'white-dwarf', title: 'White Dwarf 417 (April 2017), p. 114' }, [
    ['cloth: grey fatigues', ['Mechanicus Standard Grey | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Dawnstone | Edge Highlight', 'Administratum Grey | Edge Highlight'], 'Start here, then the armour, then the guns: the work gets neater as you go.'],
    ['primary: red armour', ['Khorne Red | Basecoat', 'Evil Sunz Scarlet | Edge Highlight | sharper than on the cloth', 'Fire Dragon Bright | Edge Highlight', 'Seraphim Sepia | Wash / Recess Shade | the magazine lists it last']],
    ['Green weapon casings', ['Incubi Darkness | Basecoat', 'Kabalite Green | Edge Highlight', 'Sybarite Green | Edge Highlight']],
  ]),
  preset('Ratlings (box colours)', ['killteam.astra-militarum.ratlings', '40k.astra-militarum.ogryns-and-ratlings'], USUAL, [
    ['primary: light green shirts', ['Deathworld Forest | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Elysian Green | Layer', 'Ogryn Camo | Edge Highlight']],
    ['cloth: dark blue trousers', ['Dark Reaper | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Thunderhawk Blue | Edge Highlight']],
    ['Skin', ["Bugman's Glow | Basecoat", 'Cadian Fleshtone | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Kislev Flesh | Edge Highlight'], 'Bare feet and faces.'],
    ['Leather packs and webbing', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight']],
    ['secondary: dark green rifles', ['Caliban Green | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Straken Green | Edge Highlight'], 'Stocks, scopes and muzzles are black, edged with Eshin Grey.'],
    ['metal: barrels and knives', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['basing', ['Mechanicus Standard Grey | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Dawnstone (Dry) | Drybrush', 'Abaddon Black | Layer | base rim']],
  ]),
  preset('Spectre Squad (box colours)', ['killteam.astra-militarum.spectre-squad'], USUAL, [
    ['primary: rust orange jackets', ['Skrag Brown | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Deathclaw Brown | Layer', 'Ungor Flesh | Edge Highlight', 'Rhinox Hide | Layer | short dark strokes as camouflage']],
    ['cloth: dark green trousers and hoods', ['Caliban Green | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Caliban Green | Layer', 'Straken Green | Edge Highlight']],
    ['secondary: black guns', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight | fine']],
    ['metal: barrels and fittings', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Leather', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight'], 'Boots, gloves, pouches, holsters and straps.'],
    ['Skin', ["Bugman's Glow | Basecoat", 'Cadian Fleshtone | Layer', 'Reikland Fleshshade | Wash / Recess Shade', 'Kislev Flesh | Edge Highlight'], 'Vary the skin tones across the squad.'],
    ['basing', ['Stirland Mud | Texture', 'Balor Brown | Drybrush', 'Screaming Skull | Drybrush | lightly', 'Steel Legion Drab | Layer | base rim']],
  ]),

  // Imperial Agents
  preset('Inquisitorial Agents (Darktide warband)', ['killteam.imperial-agents.inquisitorial-agents', '40k.imperial-agents'], { kind: 'white-dwarf', title: 'White Dwarf 482 (November 2022), pp. 20-23' }, [
    ['cloth: Zealot, dark red robes', ['Khorne Red | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Wazdakka Red | Edge Highlight', 'Squig Orange | Edge Highlight']],
    ['cloth: Veteran, green tunic', ['Castellan Green | Basecoat', 'Loren Forest | Layer', 'Elysian Green | Edge Highlight', 'Ogryn Camo | Edge Highlight']],
    ['cloth: Veteran, camouflage fatigues', ['Kabalite Green | Basecoat', 'Eshin Grey | Layer | camouflage pattern', 'Abaddon Black | Layer | camouflage pattern', 'Loren Forest | Layer | camouflage pattern']],
    ['cloth: Ogryn, dark green fatigues', ['Kabalite Green | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Kabalite Green | Edge Highlight | 1:1 with Dawnstone', 'Elysian Green | Edge Highlight']],
    ['cloth: Psyker, red tunic', ['Gal Vorbak Red | Basecoat', 'Druchii Violet | Wash / Recess Shade', 'Khorne Red | Layer', 'Wazdakka Red | Layer']],
    ['Black leather', ['Corvus Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight']],
    ['Ogryn skin', ["Bugman's Glow | Basecoat", 'Reikland Fleshshade | Wash / Recess Shade', 'Cadian Fleshtone | Layer', 'Kislev Flesh | Edge Highlight']],
    ['metal', ['Leadbelcher | Basecoat', 'Agrax Earthshade | Wash / Recess Shade | 1:1 with Nuln Oil', 'Stormhost Silver | Edge Highlight']],
  ]),
  preset('Exaction Squad (box colours)', ['killteam.imperial-agents.exaction-squad', '40k.imperial-agents.adeptus-arbites'], USUAL, [
    ['primary: black armour', ['Abaddon Black | Basecoat', 'Dark Reaper | Edge Highlight', 'Fenrisian Grey | Edge Highlight | fine']],
    ['accent: red gun casings', ['Mephiston Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Evil Sunz Scarlet | Edge Highlight', 'Fire Dragon Bright | Edge Highlight | only the sharpest corners'], 'The right shoulder pad and the helmet visor are red too.'],
    ['Gold left shoulder pad and eagles', ['Retributor Armour | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['White helmet stripe and symbols', ['Celestra Grey | Basecoat', 'White Scar | Layer']],
    ['metal: barrels and fittings', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight']],
    ['Leather', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight'], 'Holsters, straps and pouches.'],
    ['basing', ['Mechanicus Standard Grey | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Dawnstone (Dry) | Drybrush', 'Abaddon Black | Layer | base rim']],
  ]),
  preset('Imperial Navy Breachers (box colours)', ['killteam.imperial-agents.imperial-navy-breachers', '40k.imperial-agents.imperial-navy'], USUAL, [
    ['primary: bronze armour', ['Balthasar Gold | Basecoat', 'Agrax Earthshade | Wash / Recess Shade', 'Sycorax Bronze | Layer', 'Stormhost Silver | Edge Highlight | fine']],
    ['cloth: dark blue coats and trousers', ['Night Lords Blue | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Night Lords Blue | Layer', 'Thunderhawk Blue | Edge Highlight']],
    ['secondary: pale green coat trim', ['Sybarite Green | Basecoat', 'Gauss Blaster Green | Layer']],
    ['White faceplates', ['Celestra Grey | Basecoat', 'Nuln Oil | Wash / Recess Shade | in the recesses only', 'White Scar | Layer']],
    ['accent: red visors', ['Mephiston Red | Basecoat', 'Evil Sunz Scarlet | Layer', 'Fire Dragon Bright | Edge Highlight']],
    ['metal: shotguns', ['Leadbelcher | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Stormhost Silver | Edge Highlight'], 'Casings are black, edged with Eshin Grey and Administratum Grey.'],
    ['basing', ['Abaddon Black | Basecoat', 'Leadbelcher | Drybrush | lightly, on the deck', 'Typhus Corrosion | Effect | on rubble', 'Ryza Rust (Dry) | Drybrush | on rubble', 'Abaddon Black | Layer | base rim']],
  ]),
  preset('Elucidian Starstriders (box colours)', ['killteam.imperial-agents.elucidian-starstriders', '40k.imperial-agents.rogue-traders'], USUAL, [
    ['primary: bronze armour', ['Hashut Copper | Basecoat', 'Reikland Fleshshade | Wash / Recess Shade', 'Hashut Copper | Edge Highlight | 1:1 with Stormhost Silver', 'Stormhost Silver | Edge Highlight | fine']],
    ['cloth: blue-grey tunics', ['Russ Grey | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Russ Grey | Layer', 'Fenrisian Grey | Edge Highlight'], 'For the Voidsmen. Voidmaster Nitsch wears darker blue: Kantor Blue edged with Russ Grey.'],
    ['accent: red cloth', ['Khorne Red | Basecoat', 'Nuln Oil | Wash / Recess Shade', 'Mephiston Red | Layer', 'Evil Sunz Scarlet | Edge Highlight'], "Elucia Vhane's skirt and Knosso Prond's loincloth."],
    ['Golden embroidery', ['Averland Sunset | Basecoat', 'Yriel Yellow | Layer', 'White Scar | Edge Highlight | fine dots, mixed with Yriel Yellow'], 'The beasts and scrolls on the hems.'],
    ['White helmets and coat', ['Celestra Grey | Basecoat', 'Ulthuan Grey | Layer', 'White Scar | Edge Highlight'], 'The helmets of the Voidsmen (with a red visor) and the coat of Sanistasia Minst.'],
    ['Black guns and boots', ['Abaddon Black | Basecoat', 'Eshin Grey | Edge Highlight', 'Dawnstone | Edge Highlight | fine'], 'Barrels in Leadbelcher, washed with Nuln Oil.'],
    ['Leather', ['Rhinox Hide | Basecoat', 'Mournfang Brown | Layer', 'Skrag Brown | Edge Highlight']],
    ['basing', ['Stirland Mud | Texture', 'Balor Brown | Drybrush', 'Screaming Skull | Drybrush | lightly', 'Mournfang Brown | Layer | base rim']],
  ]),
];
