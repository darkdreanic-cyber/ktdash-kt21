// Two Thin Coats by Duncan Rhodes and Trans Atlantis Games, waves 1 to 3. Colours measured from Stahly's swatches (see NOTICE.md).
import { defineRange } from './define.ts';

export const TWO_THIN_COATS = defineRange('two-thin-coats', 'Trans Atlantis Games', 'Two Thin Coats', 'Two Thin Coats', [
  { type: 'Matte', paints: `
#414763 Abyss Blue
#daba84 Ambush Yellow
#463863 Amethyst Rayne
#4f282c Amphora Red
#a58fc8 Amulet Purple
#67544e Ancient Forest
#226466 Antiquity Green
#af392f Apocalypse Sky
#ad8669 Ares Flesh
#8b6d5a Argonaut Skin
#4b4a4a Ashen Grey
#783d3f Asmodeus Red
#915c53 Barbarian Brawn
#845e5b Bard Skin
#553633 Berserker Red
#6b3629 Boar Hide
#885946 Boot Strap Brown
#878f90 Carcharodon Grey
#5a88c4 Celestial Blue
#d73a31 Centurion Red
#d4905f Cerberus Brown
#434a52 Cold Corpse Blue
#7a8a73 Contagion Green
#f4d744 Craven Yellow
#3f2c27 Cuirass Leather
#267089 Cursed Blue
#b94f83 Cyber Pink
#ba8245 Dark Sun Yellow
#444348 Death Reaper
#a293b4 Decadent Purple
#dc3e39 Demon Red
#343434 Doom Death Black
#aa8c6f Dragon Fang
#523735 Dread Red
#5b4845 Druid Flesh
#97583d Dry Rust Brown
#4f585b Dungeon Stone Grey
#776151 Dust Bowl
#b87960 Dwarven Skin
#56524e Eidolon Grey
#2f4d94 Eldar Robe
#73e0ae Elixir Green
#c4916e Elven Skin
#4e70b6 Elysium Blue
#29523a Emerald Green
#923236 Emperor Red
#3f2e48 Enchantress Purple
#746580 Enticing Purple
#408c33 Ethereal Green
#95463e Evil Eye Red
#db5333 Fanatic Orange
#303943 Faust Blue
#54544d Field Grey
#c2a46c Flak Gun Yellow
#ed7f37 Flaming Forge Orange
#6c8997 Frost Blue
#934a40 Fur Cloak
#655e4e Fury Green
#349987 Ghoul Green
#2d95f0 Gigawatt Blue
#964f70 Glistening Gums
#709363 Goblinoid Green
#708599 Gravestone Blue
#877a59 Green Beret
#95837a Griffon Claw
#6d664e Gung-ho Green
#87654c Gyzmo Fur
#d53334 Hellspawn Red
#cb6188 Hot Pink
#3d4951 Hydra Green
#5d505b Incubus Purple
#cf4836 Inferno Orange
#a4bace Ion Blue
#c9bcb7 Ivory Tusk
#255d5a Jade Green
#908972 Kobold Grey
#9e755a Kronos Flesh
#3c6769 Legion Green
#3c64c3 Leviathan Blue
#c47a45 Mantichore Ochre
#373864 Marine Blue
#4f8f99 Mythic Turquoise
#eba7db Neo Pink
#764d3c Noble Steed Brown
#ef7139 Orange Flame
#61785d Orc Hide
#222b37 Oxidation Green
#6b504f Paladin Flesh
#c79d85 Pale Skin
#987c4a Panzer Yellow
#af505b Perisher Pink
#c4cc9a Pestilence Green
#65665f Ranger Cloak
#37b7cf Ray Gun Glow
#793e33 Red Rage
#2e6ebe Relic Blue
#5e5c58 Rodent Grey
#473239 Royal Cloak
#977cb4 Runic Purple
#b34e39 Rust Orange
#907a69 Sandstone
#8e3531 Sanguine Scarlet
#b76a4b Satyr Brown
#654439 Scabbard Brown
#4e4444 Scorched Earth
#3695dc Seafarer Blue
#245870 Sentient Turquoise
#8da128 Septic Green
#edb925 Serpent Eye Yellow
#43545f Shadow Blue
#c3a781 Skeleton Legion
#f5992c Skulker Yellow
#e88026 Solar Flare
#6c5287 Sorceror's Cloak
#76457a Spectral Purple
#ecc969 Sun Bleach Yellow
#6f2f42 Sword Hilt Burgundy
#71b539 Talisman Green
#a18c77 Temple Stone
#344b4c Traitor Green
#94a877 Troll Snot Green
#e2e1db Trooper White
#d8cca6 Twin Suns Yellow
#9a6954 Vambrace Brown
#ccb798 Vampire Fang
#2b1d24 Von Evile Purple
#2f343a War Master Green
#7a6155 Wasteland Brown
#e7e9e5 White Star
#3e4c9f Witching Hour Blue
#5f6264 Wizard Grey
#576c88 Wolf Grey
#253832 Wyvern Green
#f5a930 Yellow Flame
#9ba27a Zombie Rot` },
  { type: 'Metallic', metallic: true, paints: `
#74613f Ancient Gold
#be9b8b Battle Axe Brass
#513a32 Bitz O'Tin
#768492 Blue Steel
#489864 Carapace Green
#7d5c4e Chaos Bronze
#342c2a Doom Metal
#aa682e Dragon's Gold
#535251 Dwarven Iron
#5c3165 Emperor's Purple
#456fac Enchantment Blue
#ab4b20 Fire Opal
#ab7747 Glistening Gold
#a97447 Heirloom Gold
#b0b3b4 Mythril Blade
#4a9eab Omega Blue
#d3724b Overlord Brass
#878682 Plate Armour
#ac9f92 Platinum Crown
#9d4143 Scarab Red
#80807d Sir Coates Silver
#834725 Spartan Bronze
#9d644e Steampunk Copper
#bc9c8d Top Brass` },
  { type: 'Shade', paints: `
#a46c3a #eac88f>#92552e Archaic Sepia Wash
#20282a #658b8f>#1a1b1c Aztec Turquoise Wash
#5e4c3b #ceb996>#483930 Battle Mud Wash
#793524 #cd9267>#6f2f27 Bone Wash
#814b39 #dca789>#6e3d32 Flesh Wash
#d26e22 #e4b048>#cc5f29 Hazard Yellow Wash
#663a3c #cd999d>#5a3536 Hellion Red Wash
#442d41 #ab82b0>#32232e Magi Purple Wash
#60522e #c9c08c>#4d3e25 Necrosis Green Wash
#4a4240 #bfbbb8>#413a39 Oblivion Black Wash
#40834b #abe1b9>#2a6934 Orc Flesh Wash
#8d807b #c6bfba>#7f716d Smoke Grey Wash
#30374d #8294b6>#282a3a Tempest Blue Wash` },
  { type: 'Glaze', paints: `
#588adc #78a4e4>#3431a0 Blue Glaze
#9fdd6b #b4e688>#27901c Green Glaze
#f9752e #f97f31>#e74a29 Orange Glaze
#a463a5 #ba7abe>#4b2542 Purple Glaze
#f85445 #f87464>#e42c1d Red Glaze
#fddb3f #fddf4a>#f8c025 Yellow Glaze` },
  { type: 'Technical', paints: `
#bc372e Desert Rust
#fb6139 Iron Oxide
#7cb7a6 Light Verdigris
#826538 Toxic Goo
#1a1323 Troll Blood
#ad3136 Vampire Thirst
#48b2bb Verdigris
#743433 Zombie Gore` },
]);
