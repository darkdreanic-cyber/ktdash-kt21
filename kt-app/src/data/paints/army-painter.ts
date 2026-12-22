// The Army Painter Warpaints Fanatic, and the Warpaints Air and Speedpaints that Elminiaturista uses. Colours from the open miniature-paints database (MIT) with corrections (see NOTICE.md).
import { defineRange } from './define.ts';

export const ARMY_PAINTER = defineRange('army-painter', 'The Army Painter', 'Warpaints Fanatic', 'Army Painter', [
  { type: 'Matte', paints: `
#00506c Abyssal Blue
#32b3d5 Aegis Aqua
#e4ea8d Afterglow
#d7877b Agate Skin
#6154a3 Alien Purple
#667dc0 Alpha Blue
#c4a083 Amber Skin
#68c5b6 Amulet Aqua
#d0c3a3 Ancient Stone
#173e31 Angel Green
#d42c39 Angelic Red
#24bba6 Aqua Alchemy
#56c4cd Aquamarine
#1995d4 Arctic Gem
#5d7554 Army Green
#84878f Ash Grey
#acbce2 Augur Blue
#75ad98 Autumn Sage
#f69b7f Barbarian Flesh
#7c95cc Baron Blue
#debb72 Barren Dune
#6c2539 Basilisk Red
#db4b50 Blood Chalice
#e6d4c1 Boney Spikes
#5d4d4d Bootstrap Brown
#dedbd3 Brainmatter Beige
#d0d0d2 Brigade Grey
#2a1f1e Brigadine Brown
#84cef0 Bright Sapphire
#b3756a Buffed Hide
#f2653e Burning Ore
#be9859 Burnt Turf
#6e8358 Camouflage Green
#5d3e46 Carnelian Skin
#b49488 Command Khaki
#bcbec2 Company Grey
#0273bc Crystal Blue
#6962ab Cultist Purple
#fece2a Daemonic Yellow
#006b79 Deep Azure
#4b5164 Deep Grey
#1b3044 Deep Ocean Blue
#d17b41 Demigod Flames
#856d45 Desert Yellow
#562d74 Diabolic Plum
#d59fc5 Diviner Light
#f9d9e6 Doomfire Drab
#eec79e Dorado Skin
#bf283b Dragon Red
#613630 Dryad Brown
#8b7c68 Dusty Skull
#a8577b Elder Flower
#bdd532 Electric Lime
#5bbb4d Emerald Forest
#b66cae Enchanted Pink
#279a4c Eternal Hunt
#396360 Evergreen Fog
#75c377 Ferocious Green
#ec9a44 Fiendish Yellow
#e3afc9 Figgy Pink
#f58b3d Flickering Flame
#cd88a9 Forbidden Fruit
#a1c7af Forest Faun
#9abede Frost Blue
#774544 Fur Brown
#a8a292 Gargoyle Grey
#f79d42 Glowing Inferno
#2e3e79 Gothic Blue
#bbb4a6 Great Hall Grey
#1f7843 Greenskin
#929286 Grey Castle
#b3c29d Grotesque Green
#226248 Guardian Green
#8d81be Hexed Violet
#149398 Hydra Turquoise
#ffedad Ice Yellow
#063565 Imperial Navy
#d957a0 Impish Rouge
#fdcb5f Inner Light
#ba7372 Jasper Skin
#d5cae5 Kraken Lavender
#f5792c Lava Orange
#76c045 Leafy Green
#7c5b54 Leather Brown
#ef4b3e Legendary Red
#e7b4b1 Leopard Stone Skin
#704099 Magecast Magenta
#94d6d7 Marine Mist
#000000 Matt Black
#ffffff Matt White
#437c6d Medieval Forest
#81655a Mocca Skin
#7d3451 Moldy Wine
#f05a3e Molten Lava
#c57b74 Moonstone Skin
#b1dcc0 Mossy Green
#623348 Mulled Berry
#9aa984 Necrotic Flesh
#75ced4 Neptune Glow
#304358 Night Sky
#39262a Oak Brown
#4a4046 Obsidian Skin
#7a905f Olive Drab
#664a4d Onyx Skin
#ffd2c8 Opal Skin
#efead3 Pale Sand
#9a776c Paratrooper Tan
#63917f Patagon Pine
#ffe3d8 Pearl Skin
#048bae Phalanx Blue
#0c7c61 Pharaoh Guard
#f4b9d4 Pink Potion
#d96fae Pixie Pink
#696242 Prairie Ochre
#cd151c Pure Red
#f0d0b4 Quartz Skin
#e96663 Raging Rose
#f68f82 Raging Rouge
#8bc63e Rainforest
#004f88 Regal Blue
#96272f Resplendent Red
#0162af Royal Blue
#fbb99d Ruby Skin
#985951 Ruddy Umber
#7496b4 Runic Cobalt
#f1634c Sacred Scarlet
#193c44 Scarab Green
#08a1cc Shieldwall Blue
#c2b293 Skeleton Bone
#ffe388 Space Dust
#ad4da0 Spellbound Fuchsia
#33658f Stratos Blue
#1fae91 Talisman Teal
#046154 Temple Gate Teal
#303149 Terrestial Titan
#34577b Thunderous Blue
#026b93 Tidal Blue
#904d52 Tiger's Eye Skin
#a29278 Tomb King Tan
#b25a53 Topaz Skin
#e3988b Tourmaline Skin
#513430 Tree Ancient
#1a2c53 Triumphant Navy
#4b4d3e Tundra Taupe
#29b3b9 Turquoise Siren
#284d8e Ultramarine Blue
#6b707c Uniform Grey
#dbb9ab Urban Buff
#f37964 Violent Vermillion
#a999c7 Violet Coven
#cfdc51 Vivid Volt
#834d9f Warlock Magenta
#fed548 Warped Yellow
#a38755 Wasteland Clay
#e092bf Weird Elixir
#ce0886 Wicked Pink
#46b758 Wild Green
#ecc5d7 Wilted Rose
#4f78a3 Wolf Grey
#4b6149 Woodland Camo
#c4bfb1 Worn Stone
#993243 Wyvern Fury` },
  { type: 'Shade', paints: `
#132b47 Blue Tone
#17202e Dark Blue Tone
#2e131a Dark Red Tone
#290f12 Dark Rust
#443638 Dark Skin Shade
#1f1f1f Dark Tone
#87c866 Data System Glow
#a5c345 Disgusting Slime
#24000e Dry Blood
#c25428 Fresh Rust
#1f3625 Green Tone
#fff464 Lens Flare Glow
#7f5216 Light Tone
#590135 Magenta Tone
#23270e Military Shade
#1d252b Oil Stains
#7b5c1d Oozing Vomit
#64300f Orange Tone
#5ecdf4 Plasma Coil Glow
#f286b5 Power Node Glow
#241c31 Purple Tone
#fbb375 Radiation Glow
#531f28 Red Tone
#452a11 Rust Tone
#734014 Sepia Tone
#563d2a Soft Tone
#442824 Strong Skin Shade
#211913 Strong Tone
#8d0422 True Blood
#61b89b Verdigris` },
  { type: 'Metallic', metallic: true, paints: `
#987b1a Bright Gold
#2e4249 Cobalt Metal
#3b4a25 Dark Emerald
#2b2b2b Death Metal
#5b3b2f Evil Chrome
#821d23 Gemstone Red
#2e794a Glittering Green
#a06f0e Greedy Gold
#4f5053 Gun Metal
#9e9fa3 Mithril
#686a6e Plate Mail Metal
#4d2c30 Red Copper
#352d25 Rough Iron
#86888c Shining Silver
#575235 Tainted Gold
#7f786a True Brass
#6b4731 True Copper
#955610 Weapon Bronze` },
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
#c9cf47 Charming Chartreuse` },
]);
