// Instant Colours by Scale75: one-coat paints for light undercoats. Colours from the open miniature-paints database (MIT, see NOTICE.md), names as in
// the maker's shop (December 2026).
// Since then most colours were measured from Stahly's swatches (see NOTICE.md); the rest is as above.
import { defineRange } from './define.ts';

export const INSTANT_COLOURS = defineRange('instant-colours', 'Scale75', 'Instant Colours', 'Instant', [
  { type: 'Instant', paints: `
#c7b952 #d8ce71>#8c7d28 Acid Green
#a8b2a3 #bfc6bf>#697561 Ancestral Blue
#9d587a #a86487>#080102 Arcane Purple
#647d7f #77959e>#111117 Basilisk Green
#ccce91 #d2d4a3>#7c7c37 Belladonna Green
#828748 #a3aa6a>#414229 Corrupted Stamina
#50646e #677e8b>#000000 Dark Kraken
#7e6665 #967d7b>#312021 Dead Flesh
#713034 #96434c>#0d0303 Demon Brown
#c52e2c #d33436>#410c11 Dragon Blood
#ea6e4b #f28761>#c13c28 Drain Life
#738783 #8da4a8>#171d1a Elixir Green
#673726 #854a2e>#080202 Endurance Brown
#e9a349 #eeb153>#cd7c34 Estus Yellow
#eb6256 #ee7a72>#c22d23 Evil Root
#725a7d #8c769a>#0f0510 Fairy Blood
#e46725 #f08234>#992718 Frenzy Orange
#fdc024 #fdc425>#fb9b1c Full Healing
#464846 #575c5a>#020203 Golem Grey
#bdabc3 #c6b6cd>#3e2136 Grey Spell
#983c44 #b6535f>#1e0b0b Grizzly Brown
#b0383b #d54c54>#4b1517 Health Red
#de8a6a #e7a489>#ae492f Human Flesh
#6a776c #87978e>#131611 Leviathan Blue
#dc321f #f03823>#6c1c17 Life Red
#e33b42 #ef4b59>#88231d Love Affair
#8d9a8a #a7b3a8>#414940 Magic Blue
#879795 #a8b6b7>#4a5651 Mana Regeneration
#d98320 #e39427>#883218 Ogre Brown
#738cb1 #839fc1>#455476 Paralyze Blue
#e6be91 #e8c6a2>#c27842 Phoenix Egg
#d07a67 #dd9a8b>#963627 Phoenix Feather
#873e3c #924744>#020000 Rage Brown
#f77334 #fa7f3b>#d1291b Ragweed Orange
#4c5f6a #718794>#000002 Remove Mana
#5a70a3 #7691be>#262854 Replenish Blue
#fcb632 #fdbe3b>#cd6516 Rotten Pus
#e25a64 #eb7a87>#b92a29 Salmon Fury
#ebd698 #eadaa9>#e3b354 Savage Beige
#363b4a #4d566b>#030306 Shadow Black
#a89086 #b19b93>#422b28 Spectral Wolf
#f9dc76 #f7df8a>#faca42 Sulfur Yellow
#817745 #9d9660>#0f0805 Toad Green
#c1ba9e #cdc9b1>#847a5b Undead Dragon
#7e6b74 #89757e>#170b10 Werewolf Brown
#ca7f52 #d28c5f>#733621 Wild Beast
#b49c53 #cbb66c>#715c2c Zombie Skin
#7e8246 #969d5f>#161312 Zucchini Skin [zucchini-green]
` },
]);
