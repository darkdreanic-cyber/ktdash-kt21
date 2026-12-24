// What the box behind a weapon's rules says (explain in ui/components/Datacard.tsx): in Kill Team 2021 nearly every rule has a text,
// from the card itself or from rulesets/kt21/weapon-rules.ts, and in Kill Team 2024 every text is the one it was before that file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import type { AnyOperative, DataPack, Edition, Kt21WeaponProfile, Kt24WeaponProfile, Weapon } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { findRule } from '../src/rulesets/book.ts';
import { KT21_RULES } from '../src/rulesets/kt21/rules.ts';

interface Explained { text: string; key?: string }
const { explain, WeaponRules } = await load<{
  explain(edition: Edition, rule: string, op?: AnyOperative, pack?: DataPack): Explained | undefined;
  WeaponRules(props: { edition: Edition; title: string; rules: string[]; op?: AnyOperative; pack?: DataPack }): { props: { children: unknown[] } };
}>('ui/components/Datacard.tsx');
const { GENERAL, ONE_TEAM, explainWeaponRule } = await load<{
  GENERAL: { on: RegExp; key: string }[]; ONE_TEAM: Record<string, string>; explainWeaponRule(rule: string): Explained | undefined;
}>('rulesets/kt21/weapon-rules.ts');

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const pack = convertKtdash21(parseKt21Data(read('../../data/kt21.js')));

/** Rules that keep "See your rulebook.", each with its reason. A data package brings their texts (DECISIONS M46). */
const WITHOUT: Record<string, string> = {
  'bomb squig': 'the old page names Engagement Range, the book a circle (Octarius, PDF page 66)',
  'combi-boltgun': 'the old page says it can be combined with a boltgun, the book that the operative also has one (Compendium, PDF pages 20, 26 and 56)',
  'combi-dwbg': 'as Combi-Boltgun',
  'kombi-shoota': 'the old page has no text; the same rule for a shoota (Compendium, PDF page 124)',
  'psychic power': 'the old page has no text, and no book was found to have a rule of that name',
};
/** A spelling without its star, its number and its range shape. */
const level = (rule: string) => rule.replace(/^[!*]+|\*$/g, '').replace(/\d/g, '#').replace(/\[(TRI|CIRCLE|SQUARE|PENT)\]/g, '[]').toLowerCase();

interface Use { rule: string; op?: AnyOperative; where: string }
const usesOf = <P>(teams: DataPack['teams'], rulesOf: (p: P) => string[], shared: DataPack['universalEquipment'] = []): Use[] => [
  ...teams.flatMap((team) => [
    ...(team.operatives as AnyOperative[]).flatMap((op) => (op.weapons as Weapon<P>[]).flatMap((w) => w.profiles.flatMap(rulesOf).map((rule) => ({ rule, op, where: `${team.name}, ${op.name}, ${w.name}` })))),
    // The Equipment tab knows no operative
    ...team.equipment.flatMap((e) => ((e.weapon as Weapon<P> | undefined)?.profiles ?? []).flatMap(rulesOf).map((rule) => ({ rule, where: `${team.name}, ${e.name}` }))),
  ]),
  ...shared.flatMap((e) => ((e.weapon as Weapon<P> | undefined)?.profiles ?? []).flatMap(rulesOf).map((rule) => ({ rule, where: e.name }))),
];
const uses = usesOf<Kt21WeaponProfile>(pack.teams, (p) => [...p.SR, ...(p.crit ?? []).map((c) => `!${c}`)], pack.universalEquipment);
const said = (rule: string) => explainWeaponRule(rule)?.text;

test('kt21 weapon rules: every use on a card or an equipment item has a text, or its rule is in the short list', () => {
  assert.equal(pack.teams.length, 52);
  assert.ok(uses.length > 2000 && uses.some((u) => !u.op));
  const without = uses.filter((u) => !explain('kt21', u.rule, u.op, pack)?.text);
  assert.deepEqual(without.filter((u) => !(level(u.rule) in WITHOUT)).map((u) => `${u.rule}: ${u.where}`), []);
  // An entry that has a text by now, or stands on no weapon, does not belong in the list
  assert.deepEqual([...new Set(without.map((u) => level(u.rule)))].sort(), Object.keys(WITHOUT).sort());
  for (const u of uses.filter((x) => level(x.rule) in WITHOUT)) assert.equal(explain('kt21', u.rule, u.op, pack), undefined, `${u.rule}: ${u.where}`);
  assert.ok(Object.keys(WITHOUT).length <= 10 && Object.values(WITHOUT).every(Boolean));
});

test('kt21 weapon rules: each spelling of a general rule leads to its entry on the Rules page', () => {
  const keys: Record<string, string[]> = {
    'rule-apx': ['AP1', 'AP2'], 'rule-px': ['P1'], 'rule-mwx': ['MW3'], 'rule-lethal': ['Lethal 5+', 'Lethal5+', 'Lethal 5+ (CQ)'],
    'rule-rng': ['Rng [PENT]', 'Rang [PENT]', 'Rng 2[CIRCLE]', 'Rng [PENT]+[SQUARE]'], 'rule-torrent': ['Tor [CIRCLE]', 'Torrent [CIRCLE]'],
    'rule-blast': ['Blast [TRI]'], 'rule-splash': ['Splash 1'], 'rule-reap': ['Reap 2'], 'rule-balanced': ['Bal', 'Balanced'],
    'rule-heavy': ['Hvy', 'Heavy'], 'rule-limited': ['Lim', 'Limited'], 'rule-indirect': ['Ind', 'Indirect'], 'rule-silent': ['Sil', 'Silent'],
    'rule-fusillade': ['Fus', 'Fusillade'], 'rule-stun-shoot': ['Stun'], 'rule-barrage': ['Barrage'], 'rule-brutal': ['Brutal'],
    'rule-ceaseless': ['Ceaseless'], 'rule-hot': ['Hot'], 'rule-no-cover': ['No Cover'], 'rule-relentless': ['Relentless'],
    'rule-rending': ['Rending'], 'rule-unwieldy': ['Unwieldy'], 'action-overwatch': ['No Overwatch'],
  };
  for (const [key, spellings] of Object.entries(keys)) {
    for (const s of spellings) for (const rule of [s, `*${s}`, `${s}*`, s.toUpperCase(), s.toLowerCase()]) assert.equal(explainWeaponRule(rule)?.key, key, rule);
  }
  for (const key of [...GENERAL.map((g) => g.key), ...uses.flatMap((u) => explain('kt21', u.rule, u.op, pack)?.key ?? [])]) {
    assert.ok(findRule(KT21_RULES, key)?.item, `the Rules page has no entry ${key}`);
  }
  // What no weapon has is not explained as something near it
  for (const rule of ['', '*', 'AP', 'Rng', 'Rng [HEX]', 'Lim 2', 'Heavy (Dash only)', 'Accurate 1', 'Piercing 1', 'constructor']) assert.equal(explainWeaponRule(rule), undefined, rule);
});

test('kt21 weapon rules: the number or distance of the card is in the text', () => {
  assert.match(said('AP2')!, /\b2 defence dice/);
  assert.match(said('P1')!, /\bAP1\b.*[^,]\.$/);
  assert.doesNotMatch(said('P1')!, /where/);
  assert.match(said('MW3')!, /\b3 mortal wounds/);
  for (const rule of ['Lethal 5+', 'Lethal5+', 'Lethal 5+ (CQ)']) assert.match(said(rule)!, /\b5\+ instead of 6\+/);
  assert.match(said('Reap 2')!, /\bMW2\b/);
  assert.match(said('Splash 1')!, /\bMW1\b/);
  for (const [distance, inches] of [['[TRI]', 1], ['[CIRCLE]', 2], ['[SQUARE]', 3], ['[PENT]', 6], ['2[CIRCLE]', 4], ['[PENT]+[SQUARE]', 9]] as const) {
    assert.equal(said(`Rng ${distance}`), `Range limit of the weapon: ${inches}".`);
    for (const rule of ['Blast', 'Tor', 'Torrent']) assert.ok(said(`${rule} ${distance}`)!.includes(`within ${inches}" of`), `${rule} ${distance}`);
  }
  const stun = said('Stun')!.split('\n');
  assert.equal(stun.length, 2);
  assert.ok(stun[0].startsWith('Shooting: ') && stun[1].startsWith('Fighting: '));
  assert.match(said('Lim')!, /once per battle/);
});

test('kt21 weapon rules: a general text is the words of the Rules page, and no mark of any kind is left in a text', () => {
  const texts = [...new Set(uses.map((u) => u.rule))].flatMap((rule) => { const x = explainWeaponRule(rule); return x ? [{ rule, ...x }] : []; });
  const general = texts.filter((t) => t.key?.startsWith('rule-'));
  assert.ok(general.length > 20);
  for (const { rule, text } of general) assert.doesNotMatch(text, /\b(AP|MW|P)?x\b|[[\]{}|]/, rule);
  for (const { rule, text } of texts) assert.doesNotMatch(text, /<|''|\*\*/, rule);
  const entry = (key: string) => findRule(KT21_RULES, key)!.item!.text!;
  for (const [rule, key] of [['Barrage', 'rule-barrage'], ['Hot', 'rule-hot'], ['Limited', 'rule-limited'], ['Rending', 'rule-rending']]) assert.equal(said(rule), entry(key).join('\n'));
  // Into the Dark's part of an entry stays on the Rules page
  assert.ok(findRule(KT21_RULES, 'rule-blast')!.item!.extra);
  assert.doesNotMatch(said('Blast [CIRCLE]')!, /Lethal/);
});

// As in "rules: no edition uses the terms of another" (rules.test.ts), which reads the Rules pages only
const OTHER_EDITIONS = /\b(counteract\w*|Crit Ops?|control range|battle rounds?|flesh wounds?|injury rolls?|out of action|nerve tests?)\b/i;

test('kt21 weapon rules: nothing of Kill Team 2024 came over from the old page\'s list', () => {
  assert.ok(read('./rules.test.ts').includes(`kt21: ${OTHER_EDITIONS},`), 'the terms in rules.test.ts changed: copy them here');
  const texts = [...Object.values(ONE_TEAM), ...uses.flatMap((u) => said(u.rule) ?? [])];
  assert.deepEqual(texts.filter((t) => OTHER_EDITIONS.test(t)), []);
  // Those terms miss most weapon rules of Kill Team 2024: so a rule of one team must stand on a weapon of Kill Team 2021
  const used = new Set(uses.map((u) => level(u.rule).replace(/ #$/, '')));
  assert.deepEqual(Object.keys(ONE_TEAM).filter((name) => !used.has(name.toLowerCase())), []);
});

test('kt21 weapon rules: a rule on the same card answers first, with or without stars and the critical mark', () => {
  const op = { abilities: [{ id: 'a', name: '*Detonate', text: 'own words' }, { id: 'b', name: 'Grav*', text: 'own grav' }] } as unknown as AnyOperative;
  for (const rule of ['*Detonate', 'Detonate*', 'detonate', '!Detonate', '!*Detonate']) assert.deepEqual(explain('kt21', rule, op, pack), { text: 'own words' }, rule);
  assert.deepEqual(explain('kt21', '*Grav', op, pack), { text: 'own grav' });
  assert.deepEqual(explain('kt21', '*Grav', undefined, pack), { text: ONE_TEAM.Grav });
  assert.equal(explain('kt21', '!MW2', undefined, pack)?.key, 'rule-mwx');
});

test('kt21 weapon rules: where the box sends the reader to the equipment\'s own text, that item has the rule', () => {
  const sent = pack.teams.flatMap((team) => team.equipment.flatMap((e) => ((e.weapon as Weapon<Kt21WeaponProfile> | undefined)?.profiles ?? [])
    .flatMap((p) => p.SR).filter((rule) => /equipment's own text/.test(said(rule) ?? '')).map((rule) => ({ rule: level(rule), item: e.name, text: `${e.name} ${e.text}`.toLowerCase() }))));
  assert.ok(sent.length > 0);
  assert.deepEqual(sent.filter((s) => !s.text.includes(s.rule)).map((s) => `${s.item}: ${s.rule}`), []);
});

// ---------- Kill Team 2024: as it was ----------

const pack24 = JSON.parse(read('../../data/kt24-ktdash.json')) as DataPack;

/** explain() as it was before Kill Team 2021 had texts of its own (main at 1a5b6b5). */
function before(rule: string, op?: AnyOperative, from?: DataPack): string | undefined {
  const bare = rule.replace(/\*$/, '');
  const own = op?.abilities.find((a) => a.name.replace(/\*$/, '').toLowerCase() === bare.toLowerCase())?.text;
  if (own) return own;
  for (const r of from?.weaponRules ?? []) {
    const [head, tail] = r.name.split('_');
    const re = new RegExp(`^${head.replace(/[()*+?.]/g, '\\$&')}${tail === undefined ? '' : `(\\S+)${tail}`}$`, 'i');
    const m = bare.match(re);
    if (m) return r.text.replaceAll('_', m[1] ?? '_');
  }
  return undefined;
}

test('kt24 weapon rules: every rule of every weapon has the text it had, and no link', () => {
  const uses24 = usesOf<Kt24WeaponProfile>(pack24.teams, (p) => p.wr, pack24.universalEquipment);
  assert.ok(uses24.length > 2000 && uses24.some((u) => !u.op));
  let texts = 0;
  for (const u of uses24) {
    const then = before(u.rule, u.op, pack24);
    if (then) texts++;
    assert.deepEqual(explain('kt24', u.rule, u.op, pack24), then === undefined ? undefined : { text: then }, `${u.rule}: ${u.where}`);
  }
  assert.ok(texts > 2000, `${texts} texts`);
});

// ---------- The box ----------

/** The inside of the box that a tap on the rules of a weapon line opens. */
function box(edition: Edition, from: DataPack, op: AnyOperative, rules: string[]) {
  const line = WeaponRules({ edition, title: 'x', rules, op, pack: from });
  const button = line.props.children.find((c) => (c as { props?: { body?: unknown } })?.props?.body) as { props: { body: unknown } };
  return parse(draw(() => button.props.body, {})).kids.map((k) => {
    assert.ok(typeof k !== 'string');
    const [link, ...more] = all(k, (e) => e.tag === 'a');
    assert.deepEqual(more, []);
    return {
      title: words(all(k, (e) => e.tag === 'h6')[0]), text: words(all(k, (e) => has(e, 'kt-rules'))[0]),
      ...(link && { link: [words(link), link.attrs.href] }),
    };
  });
}
const kasrkin = (from: DataPack) => {
  const team = from.teams.find((x) => /^Kasrkin$/i.test(x.name))!;
  return team.operatives as AnyOperative[];
};

test('weapon rules box: Kill Team 2021 has title, text and a link to the rule; Kill Team 2024 title and text', () => {
  const kt21 = { isNew: () => true };
  Object.assign(globalThis, { window: { KT21Pages: kt21 } });
  try {
    const [op] = kasrkin(pack);
    assert.deepEqual(box('kt21', pack, op, ['Rng [PENT]', 'AP1', 'Psychic Power']), [
      { title: 'Rng [PENT]', text: 'Range limit of the weapon: 6".', link: ['Show in the rules', '#kt21/rules/rule-rng'] },
      { title: 'AP1', text: said('AP1'), link: ['Show in the rules', '#kt21/rules/rule-apx'] },
      { title: 'Psychic Power', text: 'See your rulebook.' },
    ]);
    // Whoever chose the old pages gets the old Rules page
    kt21.isNew = () => false;
    assert.deepEqual(box('kt21', pack, op, ['AP1'])[0].link, ['Show in the rules', '../rules.html#rule-apx']);
    kt21.isNew = () => true;
    // A rule this file has the text of, but the Rules page does not
    assert.deepEqual(box('kt21', pack, op, ['*Grav']), [{ title: '*Grav', text: ONE_TEAM.Grav }]);

    const op24 = kasrkin(pack24).find((o) => (o.weapons as Weapon<Kt24WeaponProfile>[]).some((w) => w.profiles.some((p) => p.wr.length)))!;
    const { wr } = (op24.weapons as Weapon<Kt24WeaponProfile>[]).flatMap((w) => w.profiles).find((p) => p.wr.length)!;
    assert.deepEqual(box('kt24', pack24, op24, wr), wr.map((rule) => ({ title: rule, text: before(rule, op24, pack24)!.replace(/\s+/g, ' ').trim() })));
  } finally {
    delete (globalThis as { window?: unknown }).window;
  }
});
