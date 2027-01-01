// WP-157, Kill Team 2024: three rules hold a table of weapons inside their text. Its weapon rules are written out as on the weapon lines of a
// card, and the rule says the same on every card that carries it and on the Rules tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { DataPack } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const texts: [string, string][] = [];
const onCards = new Set<string>();
const kind = (wr: string) => wr.replace(/\d+/g, 'N');
(function look(x: unknown, id: string) {
  if (!x || typeof x !== 'object') return;
  for (const [k, y] of Object.entries(x)) {
    const at = (x as { id?: string }).id ?? id;
    if (k === 'text' && typeof y === 'string') texts.push([at, y]);
    else if (k === 'wr') (y as string[]).forEach((w) => onCards.add(kind(w)));
    else look(y, at);
  }
})(pack, '');

/** The weapons of a table in a text: "name · ATK · HIT · DMG", then the weapon rules, sometimes under a line that only says "Weapon Rules" or "WR". */
const table = (text: string): [string, string][] => {
  const lines = text.split('\n');
  return lines.flatMap((l, i) => {
    const name = l.match(/^(.+?) · \d+ · \d\+ · /)?.[1];
    return name ? [[name, lines[/^(Weapon Rules|WR)$/.test(lines[i + 1]) ? i + 2 : i + 1] ?? ''] as [string, string]] : [];
  });
};

/** The rule, the texts that hold it, its weapon rules as printed. */
const RULES: [string, string[], Record<string, string>][] = [
  ['Privateer Support Assets', ['IMP-ESS-CAN-A-PSA', 'IMP-ESS-EV-A-PSA', 'IMP-ESS-VM-A-PSA', 'IMP-ESS-VMST-A-PSA', 'privateer-support-assets'], {
    'Archeotech Beam': 'Heavy (Reposition only), Piercing 2, Silent',
    'Plasma Battery': 'Heavy (Reposition only), Lethal 5+, Piercing 1, Silent',
    Macrocannon: 'Heavy (Reposition only), Piercing Crits 1, Saturate, Silent, Torrent 2"',
    'Guided Shell': 'Blast 2", Heavy (Reposition only), Silent',
    'Cluster Bomb': 'Blast 3", Heavy (Reposition only), Silent',
  }],
  ['Shriek-That-Kills', ['AEL-BOK-HBW-A-HBAT', 'AEL-BOK-HBX-A-HBAT', 'aspect-techniques-2'], { 'Shriek-That-Kills': 'Range 6", Saturate, Seek Light, Stun, Torrent 1"' }],
  ['Earthen Wrath', ['AEL-EXO-SS-UPG-5'], { 'Earthen Wrath': 'Devastating 2, Saturate, Earthen Wrath*' }],
];

test('kt24 written out: the weapon rules of three rules as printed, and every copy of a rule is the same', () => {
  for (const [rule, ids, lines] of RULES) {
    const copies = texts.filter(([, t]) => table(t).some(([name]) => name in lines));
    assert.deepEqual(copies.map(([id]) => id).sort(), ids, rule);
    for (const [id, t] of copies) {
      assert.deepEqual(Object.fromEntries(table(t)), lines, `${rule}: ${id}`);
      assert.equal(t, copies[0][1], `${rule}: ${id} reads otherwise than ${copies[0][0]}`);
    }
  }
});

test('kt24 written out: no table in a text of the pack has a weapon rule that no card writes so', () => {
  const odd: string[] = [];
  let n = 0;
  for (const [id, t] of texts) for (const [name, rules] of table(t)) for (const wr of rules.split(', ')) {
    n++;
    // A rule of the weapon's own has a star and is explained in the same text
    if (!onCards.has(kind(wr)) && !(wr.endsWith('*') && t.includes(`\n*${wr.slice(0, -1)}: `))) odd.push(`${id}, ${name}: ${wr}`);
  }
  assert.deepEqual(odd, []);
  assert.ok(n > 50, `${n} weapon rules read`);
  for (const [id, t] of texts) assert.doesNotMatch(t, /\b(?:Hvy|Repos|Prc(?:Crit)?\d*|Tor|Dev|Rng)\b/, id);
});
