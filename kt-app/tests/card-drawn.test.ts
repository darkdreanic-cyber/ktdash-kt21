// The operative card as it is drawn. Kill Team 2021: every card of data/kt21.js against what the old kill team page shows
// (killteam.html, filled by KTLocal.getKillteam in js/local-api.js). KT18 and KT24: every card and list of the published packs
// against the marks in fixtures/cards-drawn.json, taken before Kill Team 2021 got its own drawing.
// To take the marks again: node tests/card-drawn.test.ts --pin. Do that only in a commit that means to change a KT18 or KT24
// card, or that changes their packs, and say so in its message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { all, draw, element, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { sheet } from './fixtures/styles.ts';
import { newMatch } from '../src/core/match.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, EquipmentItem, Kt21Stats, MatchOperative } from '../src/core/types.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

const { OpCard, CardHead, CardNotes, OpGrid, WeaponTable } = await load<Record<'OpCard' | 'CardHead' | 'CardNotes' | 'OpGrid' | 'WeaponTable', unknown>>('ui/components/Datacard.tsx');
const { TrackedOp } = await load<{ TrackedOp: unknown }>('ui/screens/Dashboard.tsx');
const { CompendiumHeading, EquipmentList, Composition } = await load<{ CompendiumHeading(p: { edition: Edition; op: AnyOperative; onEdit?: () => void }): object; EquipmentList: unknown; Composition: unknown }>('ui/screens/Factions.tsx');
const { RulesText } = await load<{ RulesText: unknown }>('ui/components/ui.tsx');
const { equipmentFor } = await load<{ equipmentFor(team: AnyKillTeam, pack?: DataPack): EquipmentItem[] }>('ui/hooks.ts');
const gauges = await load<{
  shapeParts?(text: string, glyphs?: boolean): (string | { shape: string; inches: number })[];
  moveInches?(printed: string): number | undefined;
}>('rulesets/kt21/gauges.ts');

/** A datacard as a kill team page draws it. */
const card = (edition: Edition, pack: DataPack, team: AnyKillTeam, op: AnyOperative) => draw(OpCard, { edition, op, team, pack, head: CompendiumHeading({ edition, op }) });

// ---------- KT18 and KT24: drawn as before ----------

const PINS = new URL('./fixtures/cards-drawn.json', import.meta.url);
const PACKS = ['kt18-battlescribe', 'kt24-ktdash'];

/** All that a kill team page draws of a team with these components, and its cards once more as a roster draws them. */
function drawnTeam(pack: DataPack, team: AnyKillTeam): string {
  const edition = pack.edition;
  const ops = team.operatives as AnyOperative[];
  return [
    ...ops.map((op) => card(edition, pack, team, op)),
    ...ops.map((op) => draw(OpCard, { edition, op, team, pack, selectedWeapons: op.weapons.filter((w) => w.isDefault).map((w) => w.id), selectedOptions: [] })),
    draw(EquipmentList, { edition, items: equipmentFor(team, pack), pack, team }),
    draw(Composition, { team }),
  ].join('\n');
}

function marks(): Record<string, Record<string, string>> {
  return Object.fromEntries(PACKS.map((id) => {
    const pack = JSON.parse(read(`../../data/${id}.json`)) as DataPack;
    return [id, Object.fromEntries(pack.teams.map((team) => [team.id, createHash('sha256').update(drawnTeam(pack, team)).digest('hex').slice(0, 16)]))];
  }));
}

if (process.argv.includes('--pin')) writeFileSync(PINS, `${JSON.stringify(marks(), null, 1)}\n`);

test('cards drawn: every KT18 and KT24 card, equipment list and composition is drawn as it was', () => {
  const now = marks();
  const then = JSON.parse(readFileSync(PINS, 'utf8')) as Record<string, Record<string, string>>;
  assert.deepEqual(Object.keys(now), PACKS);
  assert.deepEqual([Object.keys(now[PACKS[0]]).length, Object.keys(now[PACKS[1]]).length], [25, 56]);
  for (const id of PACKS) {
    const changed = Object.keys({ ...then[id], ...now[id] }).filter((team) => then[id]?.[team] !== now[id][team]);
    assert.deepEqual(changed, [], `${id}: drawn differently`);
  }
});

test('cards drawn: no KT18 or KT24 card draws a range shape, a weapon of Kill Team 2021\'s own kinds or an inch line', () => {
  for (const id of PACKS) {
    const pack = JSON.parse(read(`../../data/${id}.json`)) as DataPack;
    const html = pack.teams.map((team) => drawnTeam(pack, team)).join('\n');
    for (const mark of ['rsym', 'ktsym', 'kt-inches', 'weptypeE', 'weptypeP']) assert.ok(!html.includes(mark), `${id}: ${mark}`);
    assert.ok(html.includes('weptypeR') && html.includes('weptypeM'));
  }
});

// ---------- The head: its parts, and the style sheet that goes by their names ----------

/** The names of the head in a text: kt-ch and kt-ch-..., not kt-chip, kt-choices or kt-chosen. */
const bare = (name: string) => sheet(name).replace(/\/\*[\s\S]*?\*\//g, '');
const headNames = (text: string) => new Set(text.match(/(?<![\w-])kt-ch(?:-[a-z]+)*(?![\w-])/g));

test('cards: each part of a head has a class of its own, and the card\'s block of the style sheet names those and no others', () => {
  const pack = JSON.parse(read('../../data/kt24-ktdash.json')) as DataPack;
  const team = pack.teams[0];
  const op = team.operatives[0] as AnyOperative;
  const no = () => {};
  const edit = { label: 'Edit it', title: 'Edit', onEdit: no };
  const mark = { icon: 'heartbeat', title: 'Injured' };
  const inCard = (head?: unknown) => draw(OpCard, { edition: 'kt24', op, team, pack, head });
  const alone = (head: object) => draw(CardHead, head);
  const page = { edition: 'kt24' as const, op };
  // Per head: the parts it is to have, and the state of the head that moves one of them
  const heads: [string, string, string[], string[]][] = [
    ['kill team page', inCard(CompendiumHeading(page)), ['row name', 'note'], ['note']],
    ['kill team page with the pencil', inCard(CompendiumHeading({ ...page, onEdit: no })), ['row name', 'edit', 'note'], ['edit', 'note']],
    ['read from a card', alone(CompendiumHeading({ edition: 'kt24', op: { ...op, needsReview: true } })), ['row name', 'note'], ['note']],
    ['Kill Team 2021', alone(CompendiumHeading({ edition: 'kt21', op })), ['row name'], []],
    ['roster', alone({ name: 'A', edit, menu: { label: 'More for A', items: [] } }), ['row', 'name', 'edit', 'menu'], ['edit', 'menu']],
    ['game, ready', alone({ name: 'A', tone: 'ready', fold: { folded: false, onFold: no }, orders: 'x' }), ['row', 'name', 'fold', 'orders'], ['orders']],
    ['game, injured', alone({ name: 'A', fold: { folded: true, onFold: no }, mark, orders: 'x' }), ['row', 'name', 'fold', 'mark', 'orders'], ['orders']],
    ['game, out of action', alone({ name: 'A', tone: 'down', fold: { folded: false, onFold: no }, mark: { icon: 'skull' } }), ['row', 'name', 'fold', 'mark'], []],
    ['the name alone', inCard(), ['row name'], []],
    ['none', inCard('none'), ['row'], ['none']],
  ];
  const drawn = new Set<string>();
  for (const [what, html, parts, states] of heads) {
    const boxes = all(parse(html), (e) => has(e, 'kt-ch'));
    assert.equal(boxes.length, 1, what);
    assert.ok(has(boxes[0], 'card-title'), what);
    const names = (e: El) => [...headNames(e.attrs.class ?? '')].map((n) => n.slice('kt-ch-'.length));
    assert.deepEqual(names(boxes[0]).filter(Boolean).map((n) => n.replace(/^with-/, '')), states, `${what}: its states`);
    assert.deepEqual(all(boxes[0], (e) => names(e).length > 0).map((e) => names(e).sort().reverse().join(' ')).sort(), [...parts].sort(), `${what}: its parts`);
    for (const n of headNames(html)) drawn.add(n);
  }
  assert.match(heads[2][1], />Check vs card</);
  assert.ok(!heads[0][1].includes('Check vs card'));
  // A title or a colour that a player goes by
  assert.match(heads[6][1], /<span class="kt-ch-mark" title="Injured">/);
  assert.match(heads[7][1], /<h2 class="[^"]*\bgreytext"/);
  assert.match(heads[5][1], /<h2 class="[^"]*\borangetext"/);

  assert.deepEqual([...headNames(bare('card.css'))].sort(), [...drawn].sort(), 'the names in card.css, and the names that are drawn');
});

// ---------- The rest of the card: its parts, and what the style sheets may do to them ----------

const kasrkin = (JSON.parse(read('../../data/kt24-ktdash.json')) as DataPack).teams.find((t) => t.id === 'IMP-KAS')!;

/** One operative of Kasrkin in a game. */
const tracked = (changed: Partial<MatchOperative>) => {
  const type = kasrkin.operatives[0] as AnyOperative;
  const op: MatchOperative = { uid: 'a', side: 0, typeId: type.id, name: type.name, maxWounds: 8, wounds: 8, incapacitated: false, activated: false, order: 'engage', ...changed };
  return draw(TrackedOp, { index: 0, match: { ...newMatch('kt24', 't', ['Firefight']), operatives: [op] }, op, taken: { weaponIds: type.weapons.map((w) => w.id), equipmentIds: [] }, team: kasrkin, folded: false, onFold: () => {} });
};

/** The names of the parts under the head, one each. A new part joins the list. */
const PARTS = ['kt-look', 'kt-look-stats', 'kt-remark', 'kt-status', 'kt-tally', 'kt-tally-most', 'kt-arms', 'kt-arm-name', 'kt-arm-figure', 'kt-arm-tick', 'kt-ticked', 'kt-names-list', 'kt-names-one'];
const partNames = (text: string) => [...new Set(text.match(/(?<![\w-])kt-(?:look|remark|status|tally|arms?|ticked|names-)[\w-]*/g))].sort();

test('cards: each part under the head has a class of its own, drawn on a card and named in card.css', () => {
  const op = { ...(kasrkin.operatives[0] as AnyOperative), notes: 'A note.' } as AnyOperative;
  const roster = element(OpCard, { edition: 'kt24', op, team: kasrkin, selectedWeapons: [], selectedOptions: [], children: element(CardNotes, { filled: false }) });
  const drawn = draw(OpGrid, { children: [roster] }) + tracked({ wounds: 1 }) + draw(WeaponTable, { edition: 'kt24', weapons: op.weapons, op, selected: [], onToggle: () => {} });
  assert.deepEqual(partNames(drawn), [...PARTS].sort(), 'drawn');
  assert.deepEqual(partNames(bare('card.css')), [...PARTS].sort(), 'named in card.css');
});

/** The rules of a style sheet: each selector by itself, and what it sets. */
function rulesOf(name: string): { selectors: string[]; body: string }[] {
  return [...bare(name).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, head, body]) => {
    const selectors = [''];
    let deep = 0;
    for (const c of head) {
      deep += c === '(' ? 1 : c === ')' ? -1 : 0;
      if (c === ',' && !deep) selectors.push('');
      else selectors[selectors.length - 1] += c;
    }
    return { selectors: selectors.map((x) => x.trim().replace(/\s+/g, ' ')), body };
  });
}

test('cards: card.css forces nothing but two things, and no other style sheet reaches into a card but by the rules named here', () => {
  // A part that has one name needs no !important. Before one joins this list: is there an old class on the part that can go?
  const forced = [
    '.opcard: border-color', // over .card in css/styles.css, which is !important itself
    '.opcard: border-top', // the same
  ];
  const found = rulesOf('card.css').flatMap(({ selectors, body }) => [...body.matchAll(/([\w-]+)\s*:[^;]*!important/g)].map((m) => `${selectors.join(', ')}: ${m[1]}`));
  assert.deepEqual(found, forced);

  const outside = [
    'index.css: .opcard .dropdown-menu', // the menu over the card below
    'index.css: .opcard thead button', // no "Show all" on paper
    'index.css: .kt-status .badge', // 14px, like the other badges of a game (WP-87 a)
    'last.css: .kt-names-one > button.kt-plain:active', // the pressed look, which has to come last
  ];
  const card = new RegExp(`(?<![\\w-])(?:kt-ch(?:-[a-z-]+)?|opcard|kt-band(?:-kt\\d\\d)?|kt-weapons|kt-names|${PARTS.join('|')})(?![\\w-])`);
  assert.deepEqual(['index.css', 'last.css'].flatMap((f) => rulesOf(f).flatMap((r) => r.selectors.filter((x) => card.test(x)).map((x) => `${f}: ${x}`))), outside);
});

test('a game hands the head of a card its colour, its mark, its tick and its orders', () => {
  const cases: [string, Partial<MatchOperative>, tone: string, mark: string | undefined, orders: boolean][] = [
    ['ready', {}, 'orangetext', undefined, true],
    ['activated', { activated: true }, '', undefined, true],
    ['one wound left, ready', { wounds: 1 }, 'orangetext', 'Injured', true],
    ['out of action', { wounds: 0, incapacitated: true }, 'greytext', 'Incapacitated', false],
    ['type not in the data, ready', { typeId: 'not-in-the-data' }, 'orangetext', undefined, true],
  ];
  for (const [what, changed, tone, mark, orders] of cases) {
    const root = parse(tracked(changed));
    const known = !changed.typeId;
    const [name, ...others] = all(root, isTag('h2'));
    assert.deepEqual(others, [], what);
    assert.deepEqual(['orangetext', 'greytext'].filter((c) => has(name, c)).join(), tone, `${what}: the colour of the name`);
    const marks = all(root, (e) => e.tag === 'span' && !!e.attrs.title);
    assert.deepEqual(marks.map((e) => e.attrs.title), mark ? [mark] : [], `${what}: the mark`);
    assert.equal(marks.some((e) => has(e, 'greytext')), tone === 'greytext', `${what}: the colour of the mark`);
    assert.equal(all(root, (e) => e.attrs.type === 'checkbox').length, orders ? 1 : 0, `${what}: the tick`);
    // A half of the switch holds its word twice (`Chosen` in ui.tsx): the last one is read out
    const word = (e: El) => words(all(e, (x) => x.tag === 'span' && !x.kids.some((k) => typeof k !== 'string')).at(-1) ?? '');
    assert.deepEqual(all(root, (e) => e.tag === 'button' && /^(Engage|Conceal)$/.test(word(e))).map((e) => `${word(e)} ${e.attrs['aria-pressed']}`), orders ? ['Engage true', 'Conceal false'] : [], `${what}: the orders`);
    assert.equal(all(root, (e) => has(e, 'kt-ch')).length, known ? 1 : 0, `${what}: the head`);
  }
});

test('a Kill Team 2018 game: the card has the look of a game, its own states, and at 0 Wounds the two results of the injury roll', () => {
  const kt18 = JSON.parse(read('../../data/kt18-battlescribe.json')) as DataPack;
  const team = kt18.teams.find((t) => t.operatives.some((o) => Number((o as AnyOperative & { stats: { W: number } }).stats.W) > 1))!;
  const type = team.operatives.find((o) => Number((o as AnyOperative & { stats: { W: number } }).stats.W) > 1) as AnyOperative;
  const drawn = (changed: Partial<MatchOperative>) => {
    const op: MatchOperative = { uid: 'a', side: 0, typeId: type.id, name: type.name, maxWounds: 3, wounds: 3, incapacitated: false, activated: false, ...changed };
    return parse(draw(TrackedOp, { index: 0, match: { ...newMatch('kt18', 't', ['Movement']), operatives: [op] }, op, taken: { weaponIds: [], equipmentIds: [] }, team, pack: kt18, folded: false, onFold: () => {} }));
  };
  const buttons = (root: El) => all(all(root, (e) => has(e, 'kt-status'))[0], isTag('button')).map(words);
  const whole = drawn({});
  assert.equal(all(whole, (e) => e.tag === 'article' && has(e, 'kt-playing')).length, 1);
  assert.deepEqual(buttons(whole), ['−2', '−3', '−4', 'Shaken', 'Readied']);
  assert.deepEqual(all(whole, isTag('label')).map(words), ['Acted']);
  assert.equal(all(whole, (e) => e.attrs.role === 'group').length, 0, 'no orders in Kill Team 2018');
  assert.equal(all(whole, (e) => has(e, 'kt-tally-most')).length, 0, 'the Wounds stand alone');
  assert.deepEqual(buttons(drawn({ wounds: 0 })), ['−2', '−3', '−4', 'Shaken', 'Readied', 'Flesh Wound', 'Out of Action']);
  assert.deepEqual(buttons(drawn({ wounds: 0, incapacitated: true })), []);
  // Outside a game the card does not know this look
  assert.ok(!draw(OpCard, { edition: 'kt18', op: type, team, pack: kt18, selectedWeapons: [], selectedOptions: [] }).includes('kt-playing'));
});

// ---------- All three editions: the lines of the weapons, and what opens a rule ----------

test('cards: weapon lines are black and grey by turns, and what opens a rule can be pressed and has the line under it', () => {
  const packs = [...PACKS.map((id) => JSON.parse(read(`../../data/${id}.json`)) as DataPack), convertKtdash21(parseKt21Data(read('../../data/kt21.js')))];
  const seen: Record<string, Record<string, number>> = {};
  for (const pack of packs) {
    const n = seen[pack.edition] = { cards: 0, lines: 0, rules: 0, names: 0, types: 0 };
    for (const team of pack.teams) {
      for (const op of team.operatives as AnyOperative[]) {
        const root = parse(card(pack.edition, pack, team, op));
        const at = `${pack.edition}, ${team.name}, ${op.name}`;
        n.cards++;
        // Through all bodies of the table: each weapon is one, so a rule in the style sheet would start again at every weapon
        const lines = all(root, (e) => has(e, 'kt-weapons')).flatMap((t) => all(t, isTag('tbody'))).flatMap((b) => all(b, isTag('tr')));
        assert.equal(lines.length > 0, op.weapons.length > 0, at);
        assert.deepEqual(lines.map((l) => [has(l, 'kt-dark'), has(l, 'kt-light')]), lines.map((_, i) => [i % 2 === 0, i % 2 === 1]), at);
        n.lines += lines.length;
        const opens = (e: El) => (e.tag === 'button' || (e.attrs.role === 'button' && e.attrs.tabindex === '0')) && has(e, 'kt-opens');
        for (const l of lines) {
          for (const em of all(l, isTag('em'))) {
            if (pack.edition === 'kt18') { // A weapon type opens nothing
              assert.match(words(em), /^\(.+\)$/, at);
              assert.deepEqual([em, ...all(em, () => true)].filter((e) => e.tag === 'button' || !!e.attrs.role || has(e, 'kt-opens')), [], `${at}: ${words(em)}`);
              n.types++;
            } else {
              const parts = em.kids.filter((k) => typeof k !== 'string');
              assert.ok(parts.length === 1 && opens(parts[0]), `${at}: ${words(em)}`);
              n.rules++;
            }
          }
          for (const below of all(l, (e) => has(e, 'kt-oneline'))) {
            assert.ok(opens(below), `${at}: ${words(below)}`);
            n.rules++;
          }
        }
        for (const list of all(root, (e) => has(e, 'kt-names') && e.kids.some((k) => typeof k !== 'string' && has(k, 'row')))) {
          const names = (list.kids[0] as El).kids.slice(1) as El[];
          assert.ok(names.length > 0 && names.every((d) => d.kids.length === 1 && opens(d.kids[0] as El)), `${at}: ${words(list)}`);
          n.names += names.length;
        }
      }
    }
  }
  assert.deepEqual(Object.keys(seen), ['kt18', 'kt24', 'kt21']);
  for (const [edition, n] of Object.entries(seen)) {
    const { types, ...every } = n;
    assert.ok(Object.values(every).every((v) => v > 400) && (types > 400) === (edition === 'kt18'), `${edition}: ${JSON.stringify(n)}`);
  }
});

// ---------- Kill Team 2021: the card against the old kill team page ----------

const source = read('../../data/kt21.js');

/** The old pages' own data layer, with nothing saved and nowhere to save to (as in kt21-data.test.ts). */
function loadOldPages(): (factionId: string, killteamId: string) => Raw {
  const no = (what: string) => () => { throw new Error(`reading a kill team must not ${what}`); };
  const page: Raw = { localStorage: { getItem: () => null, setItem: no('save'), removeItem: no('delete') }, crypto: { getRandomValues: no('make ids') }, setTimeout: () => 0 };
  page.window = page;
  vm.createContext(page);
  for (const src of [source, read('../../js/local-api.js')]) vm.runInContext(src, page);
  return (fa, kt) => JSON.parse(JSON.stringify(page.KTLocal.getKillteam(fa, kt))) as Raw;
}

const getKillteam = loadOldPages();
const data = parseKt21Data(source);
const pack = convertKtdash21(data);

const INCHES: Record<string, number> = { TRI: 1, CIRCLE: 2, SQUARE: 3, PENT: 6 };
const KIND: Record<string, string> = { R: 'Ranged', M: 'Melee', E: 'Equipment', P: 'Psychic' };
const one = (s: string) => s.replace(/\s+/g, ' ').trim();
/** A range shape that is written and not drawn. */
const LEFT = /\[(TRI|CIRCLE|SQUARE|PENT)\]|[▲●■⬟]/i;
const isTag = (tag: string) => (e: El) => e.tag === tag;

/** Move as the new card prints it: what the old card prints, and under it the inches it stands for. */
function move(printed: string): string {
  if (printed === '-') return '-';
  const m = printed.match(/^(\d+)\[(TRI|CIRCLE|SQUARE|PENT)\]$/);
  assert.ok(m, `a Move this test cannot read: ${printed}`);
  return `${printed} = ${Number(m[1]) * INCHES[m[2]]}"`;
}

/** The rules of a weapon line. The card puts ", " between two rules; the file has ",", " ," or ". " in places. */
const rules = (sr: string) => (sr ? ` (${one(sr).replace(/ ?[,.] ?(?=[*A-Z])/g, ', ')})` : '');

/** The keyword line. The card puts ", " between two keywords; the file lacks the space in places. */
const keywords = (line: string) => line.split(',').map(one).join(', ').toUpperCase();

/**
 * The lines of a weapon as killteam.html writes them: one line, or its name and a line for each profile. A weapon without a
 * profile is its name alone: no operative has one, six equipment items do.
 */
function oldRows(w: Raw): string[][] {
  const numbers = (p: Raw) => [p.A, p.BS, p.D];
  const first = `{${KIND[w.weptype]}} ${w.wepname}`;
  const rows = w.profiles.length === 1
    ? [[first + rules(w.profiles[0].SR), ...numbers(w.profiles[0])]]
    : [[first], ...(w.profiles as Raw[]).map((p) => [`- ${p.name}${rules(p.SR)}`, ...numbers(p)])];
  return rows.map((row) => row.map(one));
}

/** The lines of a weapon table the app has drawn. */
const newRows = (table: El) => all(table, isTag('tbody')).flatMap((body) => all(body, isTag('tr')).map((row) => all(row, isTag('td')).map(words)));

interface Reading { title: string; stats: string[][]; weapons: string[][]; lists: string[][]; keywords: string; all: string }

/** What killteam.html shows of an operative in its mode "Compendium", in the order of its card. */
function oldCard(o: Raw): Reading {
  const weapons = (o.weapons as Raw[]).flatMap(oldRows);
  const lists = [
    ...(o.abilities.length ? [['Abilities', ...(o.abilities as Raw[]).map((a) => a.title)]] : []),
    ...(o.uniqueactions.length ? [['Unique Actions', ...(o.uniqueactions as Raw[]).map((a) => `${a.title} (${a.AP} AP)`)]] : []),
  ];
  const stats = [['M', move(o.M)], ['APL', o.APL], ['GA', o.GA], ['DF', o.DF], ['SV', o.SV], ['W', o.W]];
  const said = { title: o.opname, stats, weapons, lists: lists.map((l) => l.map(one)), keywords: keywords(o.keywords) };
  // The old page heads this column "BS", the app "BS/WS" as the printed cards do (M350)
  const table = weapons.length ? [['Weapons', 'A', 'BS/WS', 'D'], ...said.weapons] : [];
  // Every word of the card, in its order: the stats row by row, three to a row
  const rows = [stats.slice(0, 3), stats.slice(3)].flatMap((row) => [row.map((s) => s[0]), row.map((s) => s[1])]);
  return { ...said, all: one([said.title, ...rows.flat(), ...table.flat(), ...said.lists.flat(), said.keywords].join(' ')).replace(/ /g, '') };
}

/** The same of a card the app has drawn. */
function newCard(html: string): Reading {
  const root = parse(html);
  const [title] = all(root, (e) => has(e, 'card-title'));
  const [statTable, weaponTable] = all(root, isTag('table'));
  const heads = all(statTable, isTag('th')).map(words);
  const values = all(statTable, isTag('td')).map(words);
  const weapons = weaponTable ? newRows(weaponTable) : [];
  const lists = all(root, (e) => has(e, 'row') && e.kids.some((k) => typeof k !== 'string' && k.tag === 'h6')).map((row) => row.kids.map(words));
  const [foot] = all(root, (e) => has(e, 'card-footer'));
  return {
    title: words(title), stats: heads.map((h, i) => [h, values[i]]), weapons, lists, keywords: words(foot).toUpperCase(),
    all: words(root).toUpperCase().replace(/ /g, ''),
  };
}

test('kt21 card: all 540 datacards show what the old kill team page shows, field by field, and nothing else', () => {
  const wrong: string[] = [];
  let cards = 0;
  (data.killteams as Raw[]).forEach((raw, i) => {
    const team = pack.teams[i];
    const old = (getKillteam(raw.factionid, raw.killteamid).fireteams as Raw[]).flatMap((f) => f.operatives as Raw[]);
    assert.equal(old.length, team.operatives.length, team.name);
    old.forEach((o, n) => {
      cards++;
      const before = oldCard(o);
      const after = newCard(card('kt21', pack, team, team.operatives[n] as AnyOperative));
      for (const field of ['title', 'stats', 'weapons', 'lists', 'keywords'] as const) {
        if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) wrong.push(`${team.name}, ${o.opname}, ${field}: old page ${JSON.stringify(before[field])} | app ${JSON.stringify(after[field])}`);
      }
      if (before.all.toUpperCase() !== after.all) wrong.push(`${team.name}, ${o.opname}: the card has other words than these fields: ${after.all}`);
    });
  });
  assert.equal(cards, 540);
  assert.equal(wrong.length, 0, `${wrong.length} differences, for example\n${wrong.slice(0, 8).join('\n')}`);
});

test('kt21 card: a weapon has the picture of its kind, a drawn shape says its inches, and each card has one portrait', () => {
  const kinds: Record<string, number> = {};
  const shapes: Record<string, number> = {};
  for (const team of pack.teams) {
    for (const op of team.operatives as AnyOperative[]) {
      const html = card('kt21', pack, team, op);
      assert.doesNotMatch(html, LEFT, `${op.name}: a shape is left as a token or a character`);
      const root = parse(html);
      const icons = all(root, (e) => e.tag === 'img' && /weptype/.test(e.attrs.src));
      assert.equal(icons.length, op.weapons.length, op.name);
      icons.forEach((img, i) => {
        const w = op.weapons[i];
        const letter = w.kind === 'equipment' ? 'E' : w.kind === 'psychic' ? 'P' : w.type === 'melee' ? 'M' : 'R';
        assert.deepEqual([img.attrs.src, img.attrs.alt, img.attrs.width, img.attrs.height], [`../img/icons/weptype${letter}.png`, KIND[letter], '13', '13'], `${op.name}: ${w.name}`);
        kinds[letter] = (kinds[letter] ?? 0) + 1;
      });
      for (const shape of all(root, (e) => has(e, 'rsym'))) {
        const token = words(shape).slice(1, -1);
        assert.deepEqual([shape.attrs.role, shape.attrs['aria-label'], shape.attrs.tabindex], ['img', `${INCHES[token]}"`, undefined], `${op.name}: ${token}`);
        assert.equal(all(shape, (e) => has(e, 'ktsym')).length, 1);
        shapes[token] = (shapes[token] ?? 0) + 1;
      }
      assert.equal(all(root, (e) => has(e, 'kt-portrait')).length, 1, op.name);
      assert.equal(all(root, (e) => has(e, 'kt-inches')).length, (op.stats as Kt21Stats).blank?.includes('M') ? 0 : 1, op.name);
    }
  }
  assert.ok(kinds.R > 0 && kinds.M > 0 && kinds.E > 0 && kinds.P > 0, JSON.stringify(kinds));
  assert.ok(shapes.TRI > 0 && shapes.CIRCLE > 0 && shapes.SQUARE > 0 && shapes.PENT > 0, JSON.stringify(shapes));
});

test('kt21 card: the weapon of an equipment item has the numbers and the kind the old page\'s data gives it', () => {
  const wrong: string[] = [];
  let weapons = 0;
  (data.killteams as Raw[]).forEach((raw, i) => {
    const team = pack.teams[i];
    // What the Equipment tab of the app lists: a team's own items that are not for campaigns (kt21-data.test.ts pins that list)
    const names = new Set(team.equipment.filter((e) => e.weapon).map((e) => e.name));
    const old = (getKillteam(raw.factionid, raw.killteamid).equipments as Raw[]).filter((e) => !e.u && e.killteamid !== 'ALL' && e.weapon && names.has(e.eqname));
    const tables = all(parse(draw(EquipmentList, { edition: 'kt21', items: equipmentFor(team, pack), pack })), isTag('table'));
    assert.equal(tables.length, old.length, team.name);
    old.forEach((e, n) => {
      weapons++;
      const [before, after] = [JSON.stringify(oldRows(e.weapon)), JSON.stringify(newRows(tables[n]))];
      if (before !== after) wrong.push(`${team.name}, ${e.eqname}: old page ${before} | app ${after}`);
    });
  });
  assert.ok(weapons > 100, `${weapons} weapons`);
  assert.equal(wrong.length, 0, `${wrong.length} differences, for example\n${wrong.slice(0, 8).join('\n')}`);
});

test('kt21 card: a rules text draws each of its range shapes, in bold words too, and leaves none written', () => {
  const texts = pack.teams.flatMap((team) => [
    team.composition ?? '', ...(team.fireteams ?? []).map((f) => f.composition ?? ''),
    ...(team.operatives as AnyOperative[]).flatMap((op) => op.abilities.map((a) => a.text)),
    ...team.ploys.map((p) => p.text), ...team.equipment.map((e) => e.text), ...(team.tacOps ?? []).map((o) => o.text),
  ]);
  let shapes = 0;
  for (const text of new Set(texts)) {
    const html = draw(RulesText, { text });
    const tokens = text.match(/\[(TRI|CIRCLE|SQUARE|PENT)\]/g) ?? [];
    assert.doesNotMatch(html, LEFT, text.slice(0, 60));
    assert.deepEqual(all(parse(html), (e) => has(e, 'rsym')).map(words), tokens, text.slice(0, 60));
    shapes += tokens.length;
  }
  assert.ok(shapes > 500, `${shapes} shapes`);
  const inBold = parse(draw(RulesText, { text: '**Blast [CIRCLE]**\nwithin [TRI] of it' }));
  assert.deepEqual(all(inBold, isTag('strong')).map(words), ['Blast [CIRCLE]']);
  assert.equal(words(inBold), 'Blast [CIRCLE] within [TRI] of it');
  // A text without one is drawn as the string it is
  assert.equal(draw(RulesText, { text: 'Range 6"' }), '<p class="kt-rules p-1 m-0">Range 6&quot;</p>');
});

test('kt21 card: a text is cut at its range shapes, and a text without one stays whole', () => {
  const { shapeParts, moveInches } = gauges;
  assert.ok(shapeParts && moveInches, 'gauges.ts has shapeParts and moveInches');
  const pent = { shape: 'pentagon', inches: 6 };
  assert.deepEqual(shapeParts('Rng [PENT], AP1'), ['Rng ', pent, ', AP1']);
  assert.deepEqual(shapeParts('[TRI][circle] and [SQUARE]'), [{ shape: 'triangle', inches: 1 }, { shape: 'circle', inches: 2 }, ' and ', { shape: 'square', inches: 3 }]);
  assert.deepEqual(shapeParts('Rng 2[CIRCLE]'), ['Rng 2', { shape: 'circle', inches: 2 }]);
  // No token: one piece, the text itself. A shape typed as a character is a character, in every edition's texts
  for (const plain of ['', 'Lethal 5+', 'Range 6"', '[PENTAGON]', '[TRI', '● a bullet, ▲ and ⬟']) assert.deepEqual(shapeParts(plain), [plain], plain);
  // Only where the caller says so, and that is the Move of a Kill Team 2021 card
  assert.deepEqual(shapeParts('3●', true), ['3', { shape: 'circle', inches: 2 }]);
  assert.deepEqual(shapeParts('2▲+■⬟', true), ['2', { shape: 'triangle', inches: 1 }, '+', { shape: 'square', inches: 3 }, pent]);
  assert.deepEqual(shapeParts('6"', true), ['6"']);
  // Put together again, the pieces are the text
  for (const text of ['Rng [PENT], AP1', 'within [TRI] of it, or [SQUARE]']) {
    const token: Record<string, string> = { triangle: '[TRI]', circle: '[CIRCLE]', square: '[SQUARE]', pentagon: '[PENT]' };
    assert.equal(shapeParts(text).map((p) => (typeof p === 'string' ? p : token[p.shape])).join(''), text);
  }
  // No text of the published KT18 and KT24 packs holds a token, so their texts and pop-ups are the strings they were
  for (const id of PACKS) {
    let strings = 0;
    JSON.parse(read(`../../data/${id}.json`), (_key, value: unknown) => {
      if (typeof value === 'string') {
        strings++;
        assert.deepEqual(shapeParts(value), [value], `${id}: ${value.slice(0, 80)}`);
      }
      return value;
    });
    assert.ok(strings > 20000, `${id}: ${strings} strings`);
  }
  assert.deepEqual(['3●', '2●', '4●', '1⬟', '5▲', '2■'].map((m) => moveInches(m)), [6, 4, 8, 6, 5, 6]);
  // Anything else gets no number: none is better than a wrong one
  for (const other of ['-', '', '6"', '3●+▲', '2●*', '3 ●', '●', '3[CIRCLE]']) assert.equal(moveInches(other), undefined, other);
});
