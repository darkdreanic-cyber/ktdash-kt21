// Kill Team factions and their kill teams from all three editions, for the colour schemes. The faction ids are those of
// factions-40k.ts. `like` names 40k factions or subfactions whose schemes suit the kill team too, as "faction" or
// "faction.subfaction". Ids are made from the names; see factions-40k.ts before renaming one.
import { slug } from '../core/ids.ts';
import type { PaintFaction } from '../core/paint.ts';

function faction(group: string, id: string, name: string, teams: Record<string, string[]>): PaintFaction {
  return { id, name, group, subfactions: Object.entries(teams).map(([team, like]) => ({ id: slug(team), name: team, like: like.map((l) => `40k.${l}`) })) };
}

export const FACTIONS_KILLTEAM: PaintFaction[] = [
  faction('Imperium', 'space-marines', 'Space Marines', {
    'Angels of Death': ['space-marines'],
    'Intercession Squad': ['space-marines'],
    'Phobos Strike Team': ['space-marines'],
    'Scout Squad': ['space-marines'],
    'Deathwatch': ['space-marines.deathwatch'],
    'Legion of the Damned': ['space-marines.legion-of-the-damned'],
    'Space Hulk Veterans': ['space-marines'],
    'Space Marines': ['space-marines'],
    'Strike Force Justian': ['space-marines.ultramarines'],
    'Strike Force Variel': ['space-marines.dark-angels'],
    'Titus': ['space-marines.ultramarines'],
    'Wolf Scouts': ['space-marines.space-wolves'],
  }),
  faction('Imperium', 'grey-knights', 'Grey Knights', { 'Grey Knights': ['grey-knights'] }),
  faction('Imperium', 'adeptus-custodes', 'Adeptus Custodes', {
    'Adeptus Custodes': ['adeptus-custodes'],
    'Sisters of Silence': ['adeptus-custodes.sisters-of-silence'],
    'Talons of the Emperor': ['adeptus-custodes'],
  }),
  faction('Imperium', 'adepta-sororitas', 'Adepta Sororitas', {
    'Celestian Insidiants': ['adepta-sororitas'],
    'Ecclesiarchy': ['adepta-sororitas'],
    'Novitiates': ['adepta-sororitas'],
    'Sanctifiers': ['adepta-sororitas'],
  }),
  faction('Imperium', 'adeptus-mechanicus', 'Adeptus Mechanicus', {
    'Battleclade': ['adeptus-mechanicus'],
    'Forge World': ['adeptus-mechanicus'],
    'Hunter Clade': ['adeptus-mechanicus'],
  }),
  faction('Imperium', 'astra-militarum', 'Astra Militarum', {
    'Death Korps': ['astra-militarum.death-korps-of-krieg'],
    'Imperial Guard': ['astra-militarum'],
    'Kasrkin': ['astra-militarum.cadian-shock-troops', 'astra-militarum.militarum-tempestus'],
    'Ratlings': [],
    'Spectre Squad': ['astra-militarum'],
    'Tempestus Aquilons': ['astra-militarum.militarum-tempestus'],
    'Veteran Guardsmen': ['astra-militarum.death-korps-of-krieg'],
    'Warpdivers': ['astra-militarum'],
  }),
  faction('Imperium', 'imperial-agents', 'Imperial Agents', {
    'Assassin Execution Force': ['imperial-agents.officio-assassinorum'],
    'Elucidian Starstriders': ['imperial-agents.rogue-traders'],
    'Exaction Squad': ['imperial-agents.adeptus-arbites'],
    'Imperial Navy Breachers': ['imperial-agents.imperial-navy'],
    'Inquisitorial Agents': ['imperial-agents.ordo-hereticus', 'imperial-agents.ordo-malleus', 'imperial-agents.ordo-xenos'],
  }),
  faction('Chaos', 'chaos-space-marines', 'Chaos Space Marines', {
    'Legionaries': ['chaos-space-marines'],
    'Murderwing': ['chaos-space-marines'],
    'Nemesis Claw': ['chaos-space-marines.night-lords'],
    'Servants of the Abyss': ['chaos-space-marines.black-legion'],
    'Traitor Space Marines': ['chaos-space-marines'],
  }),
  faction('Chaos', 'cults-and-renegades', 'Cults and Renegades', {
    'Blooded': ['chaos-space-marines.cultists-and-traitor-guard'],
    'Chaos Cult': ['chaos-space-marines.cultists-and-traitor-guard'],
    'Fellgor Ravagers': [],
    'Gellerpox Infected': ['death-guard.poxwalkers'],
  }),
  faction('Chaos', 'world-eaters', 'World Eaters', { 'Goremongers': ['world-eaters'] }),
  faction('Chaos', 'death-guard', 'Death Guard', { 'Death Guard': ['death-guard'], 'Plague Marines': ['death-guard'] }),
  faction('Chaos', 'thousand-sons', 'Thousand Sons', { 'Thousand Sons': ['thousand-sons'], 'Warp Coven': ['thousand-sons'] }),
  faction('Chaos', 'chaos-daemons', 'Chaos Daemons', { 'Chaos Daemons': ['chaos-daemons'] }),
  faction('Xenos', 'aeldari', 'Aeldari', {
    'Blades of Khaine': ['aeldari.dire-avengers', 'aeldari.howling-banshees', 'aeldari.striking-scorpions'],
    'Corsair Voidscarred': ['aeldari.corsairs'],
    'Craftworld': ['aeldari'],
    'Exodite Dragon Masters': ['aeldari.exodites'],
  }),
  faction('Xenos', 'harlequins', 'Harlequins', { 'Void-Dancer Troupe': ['harlequins'] }),
  faction('Xenos', 'drukhari', 'Drukhari', {
    'Commorrites': ['drukhari'],
    'Hand of the Archon': ['drukhari'],
    'Mandrakes': ['drukhari.mandrakes'],
  }),
  faction('Xenos', 'necrons', 'Necrons', { 'Canoptek Circle': ['necrons'], 'Hierotek Circle': ['necrons'], 'Tomb World': ['necrons'] }),
  faction('Xenos', 'orks', 'Orks', {
    'Greenskins': ['orks'],
    'Kommandos': ['orks.blood-axes'],
    'Nobz Mob': ['orks'],
    'Wrecka Krew': ['orks'],
  }),
  faction('Xenos', 'tau-empire', "T'au Empire", {
    'Cadre Mercenaries': ['tau-empire.kroot'],
    'Farstalker Kinband': ['tau-empire.kroot'],
    'Hunter Cadre': ['tau-empire'],
    'Kroot': ['tau-empire.kroot'],
    'Pathfinders': ['tau-empire'],
    'Vespid Stingwings': ['tau-empire.vespid'],
    'XV26 Stealth Battlesuits': ['tau-empire'],
  }),
  faction('Xenos', 'tyranids', 'Tyranids', { 'Hive Fleet': ['tyranids'], 'Raveners': ['tyranids'] }),
  faction('Xenos', 'genestealer-cults', 'Genestealer Cults', {
    'Brood Brothers': ['genestealer-cults'],
    'Brood Coven': ['genestealer-cults'],
    'Wyrmblade': ['genestealer-cults'],
  }),
  faction('Xenos', 'leagues-of-votann', 'Leagues of Votann', { 'Hearthkyn Salvagers': ['leagues-of-votann'], 'Hernkyn Yaegirs': ['leagues-of-votann'] }),
];
