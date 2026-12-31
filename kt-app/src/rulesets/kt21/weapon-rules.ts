// What a weapon's special rule means, for the box a tap on it opens (explain in ui/components/Datacard.tsx).
// 1. General rules: a card's spelling leads to an entry of the Rules page. The words are read from that entry each time and never
//    copied here, so a correction of the Rules page corrects the box too.
// 2. Rules of one team, from the old kill team page ($scope.initwepsr in ../js/app.js), word for word. That list mixes editions:
//    nothing of Kill Team 2024 comes over.
// 3. Sentences of our own, where there was no text to bring over.
import { plainText } from '../../core/markup.ts';
import { findRule } from '../book.ts';
import { parseMove } from './gauges.ts';
import { KT21_RULES } from './rules.ts';

export interface WeaponRuleText {
  text: string;
  /** The entry of the Rules page that has the rule. */
  key?: string;
}

interface GeneralRule {
  /** The spellings on the cards. Its group is the number, or the distance when `distance` says so. */
  on: RegExp;
  key: string;
  distance?: true;
}

export const GENERAL: GeneralRule[] = [
  { on: /^AP\s*(\d+)$/i, key: 'rule-apx' },
  { on: /^P\s*(\d+)$/i, key: 'rule-px' },
  { on: /^MW\s*(\d+)$/i, key: 'rule-mwx' },
  // "Lethal5+" comes from the effects of items, "(CQ)" from the Close Quarters setting
  { on: /^Lethal\s*(\d)\+(?:\s*\(CQ\))?$/i, key: 'rule-lethal' },
  // "Rang [PENT]" is a slip of the data (Scout Sniper)
  { on: /^(?:Rng|Rang)\s*(.+)$/i, key: 'rule-rng', distance: true },
  { on: /^(?:Torrent|Tor)\s*(.+)$/i, key: 'rule-torrent', distance: true },
  { on: /^Blast\s*(.+)$/i, key: 'rule-blast', distance: true },
  { on: /^Splash\s*(\d+)$/i, key: 'rule-splash' },
  { on: /^Reap\s*(\d+)$/i, key: 'rule-reap' },
  { on: /^(?:Bal|Balanced)$/i, key: 'rule-balanced' },
  { on: /^(?:Hvy|Heavy)$/i, key: 'rule-heavy' },
  { on: /^(?:Lim|Limited)$/i, key: 'rule-limited' },
  { on: /^(?:Ind|Indirect)$/i, key: 'rule-indirect' },
  { on: /^(?:Sil|Silent)$/i, key: 'rule-silent' },
  { on: /^(?:Fus|Fusillade)$/i, key: 'rule-fusillade' },
  { on: /^Stun$/i, key: 'rule-stun-shoot' },
  { on: /^Barrage$/i, key: 'rule-barrage' },
  { on: /^Brutal$/i, key: 'rule-brutal' },
  { on: /^Ceaseless$/i, key: 'rule-ceaseless' },
  { on: /^Hot$/i, key: 'rule-hot' },
  { on: /^No Cover$/i, key: 'rule-no-cover' },
  { on: /^Relentless$/i, key: 'rule-relentless' },
  { on: /^Rending$/i, key: 'rule-rending' },
  { on: /^Unwieldy$/i, key: 'rule-unwieldy' },
];

/** "[PENT]" is 6", "2[CIRCLE]" 4", "[PENT]+[SQUARE]" 9". Undefined for anything else. */
function inches(distance: string): string | undefined {
  let sum = 0;
  for (const part of distance.split('+')) {
    const m = part.trim().match(/^(\d*)(\[(?:TRI|CIRCLE|SQUARE|PENT)\])$/i);
    if (!m) return undefined;
    sum += parseMove(`${m[1] || 1}${m[2]}`).inches;
  }
  return `${sum}"`;
}

const entry = (key: string): string | undefined => findRule(KT21_RULES, key)?.item?.text?.map(plainText).join('\n');

/** The Rules page's words for a general rule, with the card's number or distance where they say x. */
function general(key: string, x: string | undefined): string | undefined {
  const text = entry(key);
  if (!text) return undefined;
  if (key === 'rule-stun-shoot') return `Shooting: ${text}\nFighting: ${entry('rule-stun-fight')}`;
  if (x === undefined) return text;
  if (key === 'rule-rng') return `${text.replace(/\.$/, '')}: ${x}.`;
  const words = key === 'rule-px' ? text.replace(/, where x is .*$/, '.') : text;
  return words.replace(/\b(AP|MW|P)?x\b/g, (_, letters: string | undefined) => `${letters ?? ''}${x}`);
}

/**
 * The words are the old page's; only their form is ours: breaks and "• " for tags, a range shape as its token, x for the number.
 * "Seen": compared with the printed page as a picture on 24 December 2026, and the rule is the same (PDF pages).
 */
export const ONE_TEAM: Record<string, string> = {
  // Seen, on 31 December 2026: Octarius, 66, as changed by the Q2 Balance Dataslate, 2 (Engagement Range in place of the circle)
  'Bomb Squig': 'This operative can perform a Shoot action with this weapon if it is within Engagement Range of an enemy operative. When this operative performs a Shoot action and selects this ranged weapon, make a shooting attack against each other operative within its Engagement Range. Each of them is a valid target and cannot be in Cover. After all of those shooting attacks have been made, this operative is incapacitated and do not roll for its BOOM! ability. This operative cannot make a shooting attack with this weapon by performing an Overwatch action.',
  // Seen: Expansion Nachmund, 46
  'Daemonic Energies': 'Each time this operative fights in combat, in the Roll Attack Dice step of that combat, each time you retain a critical hit, the target suffers 2 Mortal Wounds.',
  // Seen: Expansion Chalnath, 49
  'Expert Riposte': 'Each time this operative fights in combat using its duelling blades, in the Resolve Successful Hits step of that combat, each time you parry with a critical hit, also inflict damage equal to the weapon\'s Critical Damage characteristic.',
  // Seen: Compendium, 19 and 25
  Grav: 'Each time this operative makes a shooting attack with this weapon, if the target has an unmodified Save characteristic of 3+ or better, this weapon has the Lethal 4+ special rule for that attack.',
  // Seen: Annual 2022, 148
  'Humbling Cruelty': 'Each time a friendly operative makes a shooting attack with this weapon, in the Resolve Successful hits step of that shooting attack, if the target loses any wounds, the target is injured until the end of the Turning Point',
  // Seen: Expansion Chalnath, 41
  Inferno: 'Each time a friendly operative fights in combat or makes a shooting attack with this weapon, in the Roll Attack Dice step of that combat or shooting attack, if you retain any critical hits, the target gains x Inferno tokens. At the end of each Turning Point, roll one D6 for each Inferno token an enemy operative has: on a 4+, that enemy operative suffers 1 mortal wound. After rolling, remove all Inferno tokens that operative has.',
  // Seen: Compendium, 155
  'Lash Whip': 'While an enemy operative is within Engagement Range of friendly operatives equipped with this weapon, subtract 1 from that enemy operative\'s Attacks characteristics.',
  // Seen: Expansion Nachmund, 48
  'Parry Hook': 'Each time a friendly operative fights in combat with this weapon, in the Resolve Successful Hits step of that combat, each time you parry with a normal hit, you can select one of your opponent\'s critical hits to be discarded instead.',
  // Seen, with its shape: Expansion Nachmund, 40
  'Siphon Life Force': 'Each time a friendly operative makes a shooting attack with this weapon, in the Resolve Successful Hits step of that shooting attack, if you resolve two or more attack dice, you can select one friendly LEGIONARY operative within [PENT] of the target to regain 1D3 lost wounds.',
  // Seen: Compendium, 146
  'Smart Targeting': 'Each time this operative makes a shooting attack with this weapon, you can use this special rule. If you do so, for that shooting attack:\n\n• Enemy operatives with an Engage order that are not within Engagement Range of friendly operatives are valid targets and cannot be in Cover.\n• In the Roll Attack Dice step of that shooting attack, attack dice results of 6 are successful normal hits. All other attack dice results are failed hits.',
  // Seen: Compendium, 25. "Kill Team 2021FAQ.pdf" answers how its parry discards hits; that answer is not in this text
  'Storm Shield': 'If this operative is equipped with a storm shield:\n• It has a 4+ Invulnerable Save\n• Each time it fights in combat, in the Resolve Successful Hits step of that combat, each time it parries, two of your opponent\'s successful hits are discarded (instead of one).',
  // Seen, with its shape: Octarius, 63
  'Unload Slugs': 'Each time this operative makes a shooting attack with this weapon, in the Roll Attack Dice step of that shooting attack, if the target is within [PENT] of it, you can re-roll any or all of your attack dice.',
  // Seen: Expansion Nachmund, 45
  'Vicious Blows': 'Each time this operative fights in combat:\n• If this operative is the Attacker, this weapon gains the Ceaseless special rule for that combat\n• If this operative performed a Charge action during this activation, this weapon gains the Relentless special rule for that combat',
};

const IN_THE_EQUIPMENT: WeaponRuleText = { text: 'The equipment\'s own text explains this rule.' };
const OUR_OWN: Record<string, WeaponRuleText> = {
  'No Overwatch': { text: 'This weapon cannot be used for Overwatch.', key: 'action-overwatch' },
  'Psyk-Out': IN_THE_EQUIPMENT,
  Haywire: IN_THE_EQUIPMENT,
  EMP: IN_THE_EQUIPMENT,
  Detonate: IN_THE_EQUIPMENT,
  'Destiny Discipline': IN_THE_EQUIPMENT,
  'Tempyric Discipline': IN_THE_EQUIPMENT,
  'Warpfire Discipline': IN_THE_EQUIPMENT,
};

const named = <T>(list: Record<string, T>, name: string): T | undefined => Object.entries(list).find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1];

/** What a special rule means, as it is written on a card ("Rng [PENT]", "*Grav"). Undefined when there is no text for it. */
export function explainWeaponRule(rule: string): WeaponRuleText | undefined {
  const bare = rule.trim().replace(/^\*|\*$/g, '');
  for (const { on, key, distance } of GENERAL) {
    const m = bare.match(on);
    if (!m) continue;
    const x = distance ? inches(m[1]) : m[1];
    const text = distance && !x ? undefined : general(key, x);
    return text ? { text, key } : undefined;
  }
  const inferno = bare.match(/^Inferno\s*(\d+)$/i);
  if (inferno) return { text: ONE_TEAM.Inferno.replace(/\bx\b/, inferno[1]) };
  const text = bare.toLowerCase() === 'inferno' ? undefined : named(ONE_TEAM, bare);
  return text ? { text } : named(OUR_OWN, bare);
}
