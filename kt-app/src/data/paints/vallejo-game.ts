// Vallejo Game Color, with its inks, washes and effects. Colours from the open miniature-paints database (MIT, see NOTICE.md); metallics as in the Game Air versions.
import { defineRange } from './define.ts';

export const VALLEJO_GAME = defineRange('vallejo-game', 'Vallejo', 'Vallejo Game Color', 'Vallejo GC', [
  { type: 'Matte', paints: `
#1b3e54 Abyssal Turquoise
#7161a8 Alien Purple
#324d2c Angel Green
#007c74 Aquamarine
#ffffff Arctic White
#c85b54 Athena Skin
#926641 Barbarian Skin
#7f5525 Beasty Brown
#d5d900 Bile Green
#000000 Black
#d41c1c Bloody Red
#bea374 Bone White
#b16921 Bronze Brown
#8b7732 Camouflage Green
#59542a Cayman Green
#363638 Charcoal
#422a26 Charred Brown
#464775 Dark Blue
#603429 Dark Fleshtone
#1f3727 Dark Green
#c3aa4d Dead Flesh
#ffffff Dead White
#622640 Deep Magenta
#996732 Desert Yellow
#675f30 Dirty Grey
#d99169 Dwarf Skin
#775730 Earth
#4399b2 Electric Blue
#ca8854 Elf Skin Tone
#50617d Elfic Blue
#ead7b9 Elfic Flesh
#461e26 Evil Red
#e99300 Filthy Brown
#00a27d Foul Green
#83c192 Ghost Green
#c2cbd4 Ghost Grey
#cdd9f1 Glacier Blue
#576033 Goblin Green
#d67419 Gold Yellow
#5a2e23 Gorgon Brown
#7d1f1f Gory Red
#864326 Grunge Brown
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
#4b2753 Hexed Lichen
#e23922 Hot Orange
#262a47 Imperial Blue
#007155 Jade Green
#9a7b4c Khaki
#8d5e2a Leather Brown
#9dc451 Livery Green
#b78bbc Lustful Purple
#0069aa Magic Blue
#2d1e33 Midnight Purple
#eeb800 Moon Yellow
#4c7650 Mutation Green
#6f6d61 Neutral Grey
#202430 Night Blue
#551c22 Nocturnal Red
#fef3dd Off-White
#eb5b1e Orange Fire
#cba37f Pale Flesh
#ebce7e Pale Yellow
#a35c1e Parasite Brown
#ab7131 Plague Brown
#e58a6b Rosy Flesh
#f0eeef Rotten White
#302337 Royal Purple
#c22222 Scarlet Blood
#761e1d Scarlet Red
#4f8436 Scorpy Green
#a7691c Scrofulous Brown
#1f4d43 Scurvy Green
#406037 Sick Green
#e5ab85 Skin Tone
#493632 Smokey Ink
#535d69 Sombre Grey
#c778a5 Squid Pink
#7b92a2 Steel Grey
#9c9384 Stonewall Grey
#413f57 Stormy Blue
#933d46 Succubus Skin
#f6a300 Sun Yellow
#73c9ec Sunrise Blue
#f4973a Sunset Orange
#95604e Tan
#693e38 Terracotta
#e8d457 Toxic Yellow
#016160 Turquoise
#383967 Ultramarine Blue
#862351 Warlord Purple
#b29e9d Warm Grey
#c3d1d1 Wolf Grey
#1e4f39 Yellow Olive` },
  { type: 'Fluorescent', paints: `
#0082cd Fluorescent Blue
#007074 Fluorescent Cold Green
#74b72c Fluorescent Green
#e8348d Fluorescent Magenta
#e84e10 Fluorescent Orange
#dd2f52 Fluorescent Red
#6f257a Fluorescent Violet
#f0e639 Fluorescent Yellow` },
  { type: 'Metallic', metallic: true, paints: `
#a15323 Brassy Brass
#95664c Bright Bronze
#aeaeae Chainmail
#6e6f71 Dark Gunmetal
#c4905e Glorious Gold
#794436 Hammered Copper
#b8860b Polished Gold
#a7acb0 Silver
#5b4a42 Tinny Tin` },
  { type: 'Transparent', paints: `
#3d634a Black Green Ink
#000000 Black Ink
#00528e Blue Ink
#9a632a Brown Ink
#01708b Dark Turquoise Ink
#007133 Green Ink
#a62355 Magenta Ink
#cd1316 Red Ink
#563d27 Sepia Ink
#5c2d27 Skin Ink
#6e3d74 Violet Ink
#ffffff White Ink
#eba90c Yellow Ink` },
  { type: 'Shade', paints: `
#343235 Black Wash
#1a5b9b Blue Wash
#b67c78 Flesh Wash
#72b25b Green Wash
#cacad2 Pale Grey Wash
#d55e86 Red Wash
#8b622c Sepia Wash
#766053 Umber Wash
#886ca7 Violet Wash
#e9e85c Yellow Wash` },
  { type: 'Technical', paints: `
#539e5d Acid (Effect)
#a4c600 Bile (Effect)
#572922 Corrosion (Effect)
#66477e Demon Blood (Effect)
#622a1d Dried Blood
#5e332d Dry Rust
#f27466 Flesh Blood (Effect)
#7e2b19 Fresh Blood (Weathering)
#8ac9e3 Frost (Effect)
#eeae76 Galvanic Corrosion (Effect)
#8cc5b2 Green Rush (Effect)
#dad76c Moss and Lichen (Effect)
#64504b Rust (Effect)
#e45314 Rust (Weathering)
#954e43 Thick Blood (Effect)
#91cbcc Verdigris
#faac42 Vomit (Effect)` },
]);
