// Vallejo Game Color, with its inks, washes, effects and Xpress Color. Colours from the open miniature-paints database (MIT, see NOTICE.md); metallics as in the Game Air versions.
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const VALLEJO_GAME = defineRange('vallejo-game', 'Vallejo', 'Vallejo Game Color', 'Vallejo GC', [
  { type: 'Matte', paints: `
#a7e8e4 Verdigris
#243e4a Abyssal Turquoise
#7163b0 Alien Purple
#3d6239 Angel Green
#259fa9 Aquamarine
#ffffff Arctic White
#dc796d Athena Skin
#a9836c Barbarian Skin
#825327 Beasty Brown
#ebf56e Bile Green
#1a191a Black
#db3728 Bloody Red
#c5b398 Bone White
#d88c41 Bronze Brown
#9e8c3f Camouflage Green
#5e5a40 Cayman Green
#414040 Charcoal
#4c382f Charred Brown
#464775 Dark Blue
#643831 Dark Fleshtone
#2f4638 Dark Green
#c6b576 Dead Flesh
#e6e6e5 Dead White
#6d3456 Deep Magenta
#ab8647 Desert Yellow
#69664b Dirty Grey
#d99169 Dwarf Skin
#7d613c Earth
#2d9ec7 Electric Blue
#e9a779 Elf Skin Tone
#627dc7 Elfic Blue
#efd7bb Elfic Flesh
#2c1b1e Evil Red
#e99300 Filthy Brown
#23a68b Foul Green
#86c7ab Ghost Green
#c2cbd4 Ghost Grey
#c3cbec Glacier Blue
#6d844c Goblin Green
#fa9130 Gold Yellow
#704d42 Gorgon Brown
#7a352e Gory Red
#9f553f Grunge Brown
#3e4943 Heavy Black Green
#405b78 Heavy Blue
#cbcac8 Heavy Bluegrey
#7b674e Heavy Brown
#b68644 Heavy Gold Brown
#566637 Heavy Green
#b49f50 Heavy Khaki
#ae7727 Heavy Ochre
#ea5e0f Heavy Orange
#8d363c Heavy Red
#5e483b Heavy Siena
#ad8468 Heavy Skin Tone
#484069 Heavy Violet
#4e375d Hexed Lichen
#e24629 Hot Orange
#2e446a Imperial Blue
#23886f Jade Green
#ac8769 Khaki
#9c6c37 Leather Brown
#9dc451 Livery Green
#a587c7 Lustful Purple
#2d77bd Magic Blue
#30232d Midnight Purple
#f4bb35 Moon Yellow
#4c7650 Mutation Green
#818586 Neutral Grey
#2e2738 Night Blue
#603334 Nocturnal Red
#efe5c5 Off-White
#f7642f Orange Fire
#edb9a5 Pale Flesh
#ebce7e Pale Yellow
#b46339 Parasite Brown
#d89a40 Plague Brown
#f59785 Rosy Flesh
#f0eeef Rotten White
#433760 Royal Purple
#cb2919 Scarlet Blood
#812f32 Scarlet Red
#67a83c Scorpy Green
#cf7a33 Scrofulous Brown
#225f56 Scurvy Green
#46864c Sick Green
#fab796 Skin Tone
#493632 Smokey Ink
#5b6a7c Sombre Grey
#d77dbd Squid Pink
#6b8eaf Steel Grey
#9d9d9d Stonewall Grey
#413f57 Stormy Blue
#9e5f5e Succubus Skin
#f4a72b Sun Yellow
#7fc8f8 Sunrise Blue
#f9a062 Sunset Orange
#a76659 Tan
#693e38 Terracotta
#f2d97f Toxic Yellow
#26768a Turquoise
#3e508a Ultramarine Blue
#9d345d Warlord Purple
#a78687 Warm Grey
#bdcfda Wolf Grey
#1e4f39 Yellow Olive` },
  { type: 'Fluorescent', paints: `
#15aedd Fluorescent Blue
#0ca798 Fluorescent Cold Green
#29eb4b Fluorescent Green
#f1369b Fluorescent Magenta
#fe8e53 Fluorescent Orange
#fe3d61 Fluorescent Red
#891993 Fluorescent Violet
#dcf167 Fluorescent Yellow` },
  { type: 'Metallic', metallic: true, paints: `
#a76642 Brassy Brass
#b26b48 Bright Bronze
#7e868f Chainmail
#414144 Dark Gunmetal
#bb742d Glorious Gold
#794939 Hammered Copper
#c19440 Polished Gold
#b2bac4 Silver
#492d21 Tinny Tin` },
  { type: 'Transparent', paints: `
#65955b #7aa76c>#232e22 Black Green Ink
#414040 #585858>#1b1a1a Black Ink
#2f75c1 #2e8ccf>#283c7a Blue Ink
#9a632a Brown Ink
#288d9e #32adbc>#1c444b Dark Turquoise Ink
#31b76d #56cc8f>#205f2e Green Ink
#ce5592 #db86b8>#93263a Magenta Ink
#d94f50 #e46669>#ab2c31 Red Ink
#674e39 #7c5e44>#231d19 Sepia Ink
#874432 #a9583e>#3b241e Skin Ink
#6e538f #957bb6>#281c2e Violet Ink
#d0d9dc #eaedee>#a5b2b9 White Ink
#fbc52a #fdcb2c>#ef9e27 Yellow Ink` },
  { type: 'Shade', paints: `
#585351 #b4b2b1>#484341 Black Wash
#488fd6 #9fd9f7>#2e77c9 Blue Wash
#99716c #ddc0bd>#855d58 Flesh Wash
#72b25b Green Wash
#cacad2 Pale Grey Wash
#ef4343 #fa8e94>#e93833 Red Wash
#7a4e27 #e5af6b>#633d24 Sepia Wash
#715d53 #c9b8ae>#5e4b44 Umber Wash
#673978 #c793dd>#512b5f Violet Wash
#f9fb96 Yellow Wash` },
  { type: 'Technical', paints: `
#539e5d Acid (Effect)
#e2e66c Bile (Effect)
#735146 Corrosion (Effect)
#4b346a Demon Blood (Effect)
#622a1d Dried Blood
#5e332d Dry Rust
#ce3631 Fresh Blood (Effect) [flesh-blood-effect]
#7e2b19 Fresh Blood (Weathering)
#8ac9e3 Frost (Effect)
#85533b Galvanic Corrosion (Effect)
#8cc5b2 Green Rust (Effect) [green-rush-effect]
#d1a127 Moss and Lichen (Effect)
#64504b Rust (Effect)
#e45314 Rust (Weathering)
#954e43 Thick Blood (Effect)
#e6c33c Vomit (Effect)` },
  { type: 'Contrast', paints: `
#576c45 #718957>#21251d Armour Green (Xpress)
#ceaa66 #e1c688>#6c4b2a Bag of Bones (Xpress)
#906d43 #ae8855>#261c17 Battledress Brown (Xpress)
#60777e #7d979e>#1d2225 Black Lotus (Xpress)
#706338 #9d8d49>#343022 Camouflage Green (Xpress)
#d73961 #e94a80>#972932 Cardinal Purple (Xpress)
#259ba2 #35c9ce>#15383b Caribbean Turquoise (Xpress)
#fa6733 #fb7937>#dc3729 Chameleon Orange (Xpress)
#6b663d #928c4e>#27241b Commando Green (Xpress)
#a36143 #c87d4e>#4e3025 Copper Brown (Xpress)
#93426f #aa4d83>#241119 Deep Purple (Xpress)
#bd7c71 #d6a296>#6a3832 Demonic Skin (Xpress)
#d7963f #e7af50>#7d4327 Desert Ochre (Xpress)
#fca626 #fdaf29>#f0601e Dreadnought Yellow (Xpress)
#e39b7a #f0b494>#7e3e2d Dwarf Skin (Xpress)
#e49487 #eeafa4>#b75d57 Fairy Skin (Xpress)
#ec6ece #fa8ee5>#a9377f Fluid Pink (Xpress)
#519e5d #73b979>#1f452a Forest Green (Xpress)
#8d5dc7 #a77bdb>#45256e Gloomy Violet (Xpress)
#726555 #948674>#26201c Greasy Black (Xpress)
#23756d #249086>#1b4544 Heretic Turquoise (Xpress)
#484545 #615d5d>#171515 Hospitallier Black (Xpress)
#8194a6 #9baebe>#3f4754 Iceberg Grey (Xpress)
#fdbc2d #fdc130>#f69222 Imperial Yellow (Xpress)
#e5c07c #ecca8a>#804f2a Khaki Drills (Xpress)
#5b5849 #7f7e67>#22201b Landser Grey (Xpress)
#454487 #585ead>#131027 Legacy Blue (Xpress)
#50804f #639a61>#233427 Lizard Green (Xpress)
#7f4a3b #965b48>#211512 Mahogany (Xpress)
#fa754a #fb7f51>#df3c35 Martian Orange (Xpress)
#a97e36 #c9a04a>#442e1b Military Yellow (Xpress)
#2d6d45 #358755>#0f1b15 Monastic Green (Xpress)
#7f5644 #986b52>#2b1e19 Muddy Ground (Xpress)
#dbc5a2 #e1d0b3>#8d6b4f Mummy White (Xpress)
#35a3f1 #3bb4f9>#313e94 Mystic Blue (Xpress)
#f9af4b #fab95a>#e66330 Nuclear Yellow (Xpress)
#5b6cd0 #687ce1>#2b275c Omega Blue (Xpress)
#d0d454 #e0e270>#74831e Orc Skin (Xpress)
#f74532 #fc4d35>#d22e28 Phoenix Orange (Xpress)
#7b835a #959e73>#25261a Plague Green (Xpress)
#c93c2d #df4a38>#80251b Plasma Red (Xpress)
#d0b75a #dbc469>#684c25 Rotten Flesh (Xpress)
#932f29 #af3c3b>#410f13 Seraph Red (Xpress)
#259982 #31bfa5>#133632 Snake Green (Xpress)
#85adba #a6c8d3>#456472 Space Grey (Xpress)
#8fa7aa #adc1c5>#404e50 Starship Steel (Xpress)
#636ca5 #7a85be>#333556 Storm Blue (Xpress)
#a96a4b #c2845e>#41221a Tanned Skin (Xpress)
#cacfd1 #d6dadc>#869195 Templar White (Xpress)
#2b9850 #3ac168>#1e5131 Troll Green (Xpress)
#ae699a #c987b8>#4b2036 Twilight Rose (Xpress)
#854fa7 #9f68c0>#341444 Vampiric Purple (Xpress)
#a2393e #c14855>#441114 Velvet Red (Xpress)
#7f879f #97a0b8>#444a5b Viking Grey (Xpress)
#546d8e #6c8aad>#252d41 Wagram Blue (Xpress)
#a66439 #c47f46>#4f2d1d Wasteland Brown (Xpress)
#bcacb8 #c8bbc5>#53404d Wicked Purple (Xpress)
#6d5242 #836350>#1f1815 Willow Bark (Xpress)
#a88067 #c49e83>#654a3f Zombie Flesh (Xpress)` },
]);
