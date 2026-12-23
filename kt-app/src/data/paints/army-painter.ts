// The Army Painter Warpaints Fanatic, Speedpaint, the older washes, and the Warpaints Air that Elminiaturista uses. Colours from the open miniature-paints database (MIT) with corrections (see NOTICE.md).
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const ARMY_PAINTER = defineRange('army-painter', 'The Army Painter', 'Warpaints Fanatic', 'Army Painter', [
  { type: 'Matte', paints: `
#2e5e72 Abyssal Blue
#82bed3 Aegis Aqua
#d9daa0 Afterglow
#d07c72 Agate Skin
#755d8d Alien Purple
#6f75bc Alpha Blue
#c6a284 Amber Skin
#7ddbc8 Amulet Aqua
#cdbaaa Ancient Stone
#355951 Angel Green
#eb4d42 Angelic Red
#3dbdac Aqua Alchemy
#76c3ce Aquamarine
#52a5e9 Arctic Gem
#67725c Army Green
#99a1a4 Ash Grey
#b9c2e8 Augur Blue
#90a89a Autumn Sage
#d98f79 Barbarian Flesh
#8891c9 Baron Blue
#dab881 Barren Dune
#833341 Basilisk Red
#d24651 Blood Chalice
#e0cbb8 Boney Spikes
#6c5954 Bootstrap Brown
#e7e6db Brainmatter Beige
#d3d7dc Brigade Grey
#615b59 Brigadine Brown
#8ec5e3 Bright Sapphire
#ce8577 Buffed Hide
#f25e34 Burning Ore
#c7a265 Burnt Turf
#747e66 Camouflage Green
#6a4445 Carnelian Skin
#bc9988 Command Khaki
#bbc3ca Company Grey
#2f77d2 Crystal Blue
#906ca6 Cultist Purple
#eeb838 Daemonic Yellow
#258089 Deep Azure
#565763 Deep Grey
#3f5362 Deep Ocean Blue
#c88149 Demigod Flames
#9c7f50 Desert Yellow
#6e4474 Diabolic Plum
#e5a1cd Diviner Light
#dfc5d9 Doomfire Drab
#d7b9a7 Dorado Skin
#b72c33 Dragon Red
#77514a Dryad Brown
#96856e Dusty Skull
#ba6b8c Elder Flower
#b9ce3f Electric Lime
#5eb45b Emerald Forest
#be5c9e Enchanted Pink
#49925c Eternal Hunt
#496661 Evergreen Fog
#98d09c Ferocious Green
#de9b42 Fiendish Yellow
#d8a9bd Figgy Pink
#e97936 Flickering Flame
#cd95ad Forbidden Fruit
#a2beac Forest Faun
#b0bad4 Frost Blue
#975a52 Fur Brown
#a5a191 Gargoyle Grey
#f09035 Glowing Inferno
#485188 Gothic Blue
#bbb9aa Great Hall Grey
#2f764d Greenskin
#95968c Grey Castle
#bcbc9a Grotesque Green
#36604f Guardian Green
#b093c2 Hexed Violet
#249fac Hydra Turquoise
#f0dea8 Ice Yellow
#355176 Imperial Navy
#da529b Impish Rouge
#f9ae44 Inner Light
#cc817d Jasper Skin
#f3ddfc Kraken Lavender
#e96d3a Lava Orange
#85c14f Leafy Green
#7e5f52 Leather Brown
#f16051 Legendary Red
#eab9bb Leopard Stone Skin
#733e7a Magecast Magenta
#acdad7 Marine Mist
#222022 Matt Black
#f5f8f6 Matt White
#6a8477 Medieval Forest
#977b6f Mocca Skin
#854e5a Moldy Wine
#ef5131 Molten Lava
#ca7368 Moonstone Skin
#bfd2c6 Mossy Green
#74454f Mulled Berry
#aca98b Necrotic Flesh
#98d3dc Neptune Glow
#444f60 Night Sky
#5c4744 Oak Brown
#675e5f Obsidian Skin
#7a836d Olive Drab
#846a67 Onyx Skin
#efc6c0 Opal Skin
#ebdacb Pale Sand
#a77f6d Paratrooper Tan
#849788 Patagon Pine
#fddfe1 Pearl Skin
#4293ab Phalanx Blue
#379385 Pharaoh Guard
#e8a5d1 Pink Potion
#e36faf Pixie Pink
#877550 Prairie Ochre
#de2b2e Pure Red
#dac6b8 Quartz Skin
#e7536b Raging Rose
#f89184 Raging Rouge
#a6cc45 Rainforest
#3859a1 Regal Blue
#c54940 Resplendent Red
#315db7 Royal Blue
#df9f98 Ruby Skin
#be7261 Ruddy Umber
#93a6c3 Runic Cobalt
#f96359 Sacred Scarlet
#3c5759 Scarab Green
#5da7be Shieldwall Blue
#c4b79e Skeleton Bone
#fad779 Space Dust
#b04790 Spellbound Fuchsia
#607491 Stratos Blue
#22a590 Talisman Teal
#33736d Temple Gate Teal
#4a4550 Terrestial Titan
#545f78 Thunderous Blue
#36768e Tidal Blue
#90595b Tiger's Eye Skin
#b1a388 Tomb King Tan
#c6685e Topaz Skin
#dc9993 Tourmaline Skin
#644945 Tree Ancient
#485070 Triumphant Navy
#746b56 Tundra Taupe
#3baabc Turquoise Siren
#495b9d Ultramarine Blue
#737f89 Uniform Grey
#cfad9f Urban Buff
#f97c6e Violent Vermillion
#c2a9cf Violet Coven
#dee25e Vivid Volt
#8a4187 Warlock Magenta
#f3c54c Warped Yellow
#b78b4d Wasteland Clay
#e690c1 Weird Elixir
#c33976 Wicked Pink
#67b174 Wild Green
#d5aebb Wilted Rose
#758aa8 Wolf Grey
#646b58 Woodland Camo
#d0cebf Worn Stone
#a1323e Wyvern Fury` },
  { type: 'Shade', paints: `
#6a8995 #bcd0d6>#547481 Blue Tone
#535352 #b6babb>#4a4948 Dark Blue Tone
#7a5354 #d2bdbe>#6e4949 Dark Red Tone
#492a20 #774c3e>#492a20 Dark Rust
#583b35 #af928e>#4a302c Dark Skin Shade
#514640 #b1ada9>#4c413c Dark Tone
#51d85e #b7f4b3>#32c94e Data System Glow
#adea34 #d5f587>#a3e32e Disgusting Slime
#67141f #bd4b58>#67141f Dry Blood
#8b2f16 #c95633>#8b2f16 Fresh Rust
#7d876e #c2cdbc>#6b735a Green Tone
#ccef68 #d9f788>#caea6a Lens Flare Glow
#b88855 #e0c9a9>#a97646 Light Tone
#c15781 #ecb8d4>#b3406b Magenta Tone
#6d6451 #c7c7b9>#594f3f Military Shade
#1d1310 #a39790>#1d1310 Oil Stains
#6d5512 #c3b054>#644b1b Oozing Vomit
#d6774b #ebbda2>#cc673d Orange Tone
#2d90d2 #86cae5>#2c81cb Plasma Coil Glow
#df1450 #f472aa>#df1450 Power Node Glow
#76517a #ccbad2>#6d496f Purple Tone
#f97641 #fdcda8>#f2683f Radiation Glow
#965558 #dbb0b4>#89494c Red Tone
#5c3318 #c49863>#4d291a Rust Tone
#896547 #d6c1ad>#79553b Sepia Tone
#96714b #d6c3ab>#8b6643 Soft Tone
#79543d #c7a78f>#6f4c39 Strong Skin Shade
#614c3d #bcab97>#523f34 Strong Tone
#8e0c1e #ed5c5a>#8e0c1e True Blood
#47c4a3 #7be0c3>#41b899 Verdigris` },
  { type: 'Metallic', metallic: true, paints: `
#cd9a39 Bright Gold
#9cb2c4 Cobalt Metal
#727c60 Dark Emerald
#5b5144 Death Metal
#ca9388 Evil Chrome
#b84f4f Gemstone Red
#63a369 Glittering Green
#b0712b Greedy Gold
#9ea0a8 Gun Metal
#bcc0c5 Mithril
#aab1b6 Plate Mail Metal
#db9aa2 Red Copper
#7a5c59 Rough Iron
#b9bfc4 Shining Silver
#938b67 Tainted Gold
#bdb3a0 True Brass
#cd7f5d True Copper
#de9b63 Weapon Bronze` },
  { type: 'Air', paints: `
#20321d Angel Green (Air)
#f23316 Archangel Red
#abbe55 Canopy Green
#5d6b19 Drab Green
#d7752a Incursion Orange
#d75a2b Lava Orange (Air)
#7d3222 Molten Orange
#ffab61 Orange Magma
#de8f58 Safety Orange
#63b0b5 Toxic Mist` },
  { type: 'Air', metallic: true, paints: `
#20130e Rough Iron (Air)
#bd5225 True Copper (Air)` },
  { type: 'Contrast', paints: `
#948d35 #b0b047>#493e29 Charming Chartreuse` },
  { type: 'Matte', paints: `
#45302e Banshee Brown
#603339 Blanched Berry
#33473f Blighted Green
#e62c22 Fiery Vermilion
#414049 Ironclad Grey
#f7e1ce Ivory White
#4c5045 Midnight Olive
#fca728 Moonbeam Yellow
#b6563f Ruddy Terra
#af6031 Sunburst Ochre
#655c41 Tainted Garden
#373e48 The Darkness` },
  { type: 'Metallic', metallic: true, paints: `
#9a6144 Emperor Gold
#6f6b6b Heavy Metal` },
  { type: 'Technical', paints: `
#9d501c Grim Rust` },
  { type: 'Shade', paints: `
#332b23 #8b8170>#1e1714 Grimdark Shadow
#705636 #bcab8d>#694e32 Voodoo Shade
#8a4a35 #cc9d86>#7e3e2d Warm Skin Shade` },
  { type: 'Contrast', paints: `
#25593e #286f49>#0c100e Absolution Green (Speedpaint)
#ca645e #e58e88>#86312d Aged Hide (Speedpaint)
#59633b #6e7643>#272922 Algae Green (Speedpaint)
#e79a2b #efb43d>#bf4722 Ancient Honey (Speedpaint)
#a9abba #c0c4d1>#656371 Ashen Stone (Speedpaint)
#b4c7d5 #c5d4de>#67849a Battleship Grey (Speedpaint)
#475298 #5a65b6>#26243f Beowulf Blue (Speedpaint)
#d1d4df #e2e5ee>#9699aa Blinding Light (Speedpaint)
#cf393b #ed494b>#742120 Blood Red (Speedpaint)
#b33125 #c74634>#5e1a18 Bloodmoon Red (Speedpaint)
#b49688 #c7b1a7>#67483e Bony Matter (Speedpaint)
#d44231 #ed5138>#8c281f Bright Red (Speedpaint)
#674f38 #876944>#15110f Brownish Decay (Speedpaint)
#593635 #794342>#1a1415 Burnished Red (Speedpaint)
#464c4a #5a635f>#1c1b1c Burnt Moss (Speedpaint)
#464c3d #596149>#191918 Camo Cloak (Speedpaint)
#48b6ca #74d0e0>#267188 Caribbean Ocean (Speedpaint)
#ee3653 #f73e68>#ba2a2e Carmine Dragon (Speedpaint)
#37435b #435777>#0d0d13 Cloudburst Blue (Speedpaint)
#d89785 #e4b5a8>#a85243 Crusader Skin (Speedpaint)
#533832 #6a483e>#110e0e Dark Wood (Speedpaint)
#6e6342 #8e8256>#201d1a Desolate Brown (Speedpaint)
#6a4042 #905257>#0c0b0b Dusk Red (Speedpaint)
#e257a6 #eb83c9>#bb2c56 Familiar Pink (Speedpaint)
#713f32 #93533f>#190b0b Fire Drake (Speedpaint)
#d6543b #ea6d44>#952c29 Fire Giant Orange (Speedpaint)
#627640 #7d9c4a>#2b2e26 Forest Spite (Speedpaint)
#68862a #8ba531>#3a472a Ghillie Dew (Speedpaint)
#37895b #4bac7a>#29523c Ghoul Green (Speedpaint)
#9c6164 #b67a7f>#3d2425 Goddess Glow (Speedpaint)
#676365 #797679>#282425 Gravelord Grey (Speedpaint)
#4b4f54 #5a6268>#0c0b0d Grim Black (Speedpaint)
#2a3332 #3a4b46>#18191a Gunner Camo (Speedpaint)
#a4583a #c36d42>#3d2120 Hardened Leather (Speedpaint)
#4669ae #6081c0>#292d5b Highlord Blue (Speedpaint)
#423148 #5b4463>#0b050b Hive Dweller Purple (Speedpaint)
#afb4b6 #bcc2c4>#727578 Holy White (Speedpaint)
#cab188 #d9caaa>#9d7c56 Howling Sand (Speedpaint)
#2c7383 #358a9b>#245160 Lizardfolk Cyan (Speedpaint)
#b6b46f #cccd90>#8b884e Maggot Skin (Speedpaint)
#2d83c7 #2ea9dc>#294684 Magic Blue (Speedpaint)
#f3bf34 #f6cc41>#e39727 Maize Yellow (Speedpaint)
#c2aa4f #d7ca74>#9f7b31 Malignant Green (Speedpaint)
#733260 #8d3f7b>#200b15 Moody Mauve (Speedpaint)
#9f437b #b95b9b>#522231 Moonlake Coral (Speedpaint)
#76655a #9e887a>#2b211f Mummified Grime (Speedpaint)
#572e34 #743a46>#110e0e Murder Scene (Speedpaint)
#594c47 #736058>#181415 Noble Skin (Speedpaint)
#ea744f #f6936b>#a53727 Nuclear Sunrise (Speedpaint)
#4d4f5d #63677a>#1c1b21 Occultist Cloak (Speedpaint)
#916c33 #ba953b>#38261d Ochre Clay (Speedpaint)
#248438 #23aa3e>#204f2b Orc Skin (Speedpaint)
#c79862 #d0a977>#905936 Pallid Bone (Speedpaint)
#a6bdee #c5d7f5>#6076d1 Pastel Indigo (Speedpaint)
#b99cd5 #cebede>#9b74c1 Pastel Lavender (Speedpaint)
#f4a894 #f5c1b5>#e27c67 Pastel Salmon (Speedpaint)
#89dad1 #aee1dd>#3bc0ac Pastel Seafoam (Speedpaint)
#ecbb58 #f0cc7b>#dd9636 Pastel Yellow (Speedpaint)
#ecab84 #f5c6ab>#aa5d3b Peachy Flesh (Speedpaint)
#6464a4 #8184bf>#312a46 Periwinkle Purple (Speedpaint)
#55cbbd #7bd7ce>#23826e Plasmatic Bolt (Speedpaint)
#e2323d #f63c50>#a02627 Poppy Red (Speedpaint)
#e293bc #e7b2d0>#d45487 Princess Pink (Speedpaint)
#933551 #b03f68>#3f1520 Purple Alchemy (Speedpaint)
#8a48a0 #b274c6>#492653 Purple Swarm (Speedpaint)
#257788 #26a0ad>#112b3c Raging Sea (Speedpaint)
#d2ac8d #dbbca2>#9d7258 Rigor Mortis (Speedpaint)
#5381dc #71a0e4>#4347bd Royal Robes (Speedpaint)
#8e4b3b #b9674e>#361817 Ruddy Fur (Speedpaint)
#7f93aa #93aabf>#444d5c Runic Grey (Speedpaint)
#b56331 #cc7f35>#612f25 Sand Golem (Speedpaint)
#4c3531 #6d463d>#0a0606 Satchel Brown (Speedpaint)
#25af3a #30c545>#22452a Shamrock Green (Speedpaint)
#b13a46 #db485c>#40151a Slaughter Red (Speedpaint)
#24a785 #34cca9>#216954 Thunderbird Blue (Speedpaint)
#3e8ad5 #74bdf1>#2e4693 Tidal Wave (Speedpaint)
#3f4648 #4d6061>#211e1f Turnbull Turquoise (Speedpaint)
#37414b #3e4e5b>#0f1014 Tyrion Navy (Speedpaint)
#905c51 #b17c70>#351b1a Warrior Skin (Speedpaint)
#fc9d35 #fdb53c>#e3502a Zealot Yellow (Speedpaint)` },
  { type: 'Contrast', metallic: true, paints: `
#87713c #a8925c>#554120 Aztec Gold (Speedpaint)
#984d4b #c8797c>#390e12 Brazen Copper (Speedpaint)
#686a78 #949ba8>#131014 Broadsword Silver (Speedpaint)
#606c75 #8c989f>#242a31 Enchanted Steel (Speedpaint)
#b5742a #d39c46>#8c4618 Glittering Loot (Speedpaint)
#a06132 #c38f57>#6e331b Golden Armour (Speedpaint)
#7d5136 #ae7b4d>#1e1312 Hoard Bronze (Speedpaint)
#906d47 #b79566>#604329 Hoplite Gold (Speedpaint)
#76717d #a09fac>#383139 Polished Silver (Speedpaint)
#b76456 #d99b8e>#581e1a Talos Bronze (Speedpaint)` },
  { type: 'Shade', retired: true, paints: `
#213a55 #5689b3>#1c283c Blue Tone (Warpaints)
#624545 #c1a09f>#493131 Dark Skin Wash (Warpaints)
#413636 #9c9392>#2b2121 Dark Tone (Warpaints)
#824328 #dfa27c>#713722 Flesh Wash (Warpaints)
#6c9862 #c5e4c2>#57834e Green Tone (Warpaints)
#a46232 #e5b98b>#96532a Light Tone (Warpaints)
#915041 #dfaea2>#7f3c2d Mid Brown (Warpaints)
#5f5242 #c5c0a8>#4a3d31 Military Shader (Warpaints)
#54355d #ab84ba>#4b3151 Purple Tone (Warpaints)
#8b3f47 #e596a3>#793a3e Red Tone (Warpaints)
#a37651 #eed9be>#8d5c37 Soft Skin Wash (Warpaints)
#936440 #dcb997>#825131 Soft Tone (Warpaints)
#855e40 #d6c1ad>#7a563d Strong Skin Wash (Warpaints)
#594035 #b99c8a>#4a332b Strong Tone (Warpaints)` },
]);
