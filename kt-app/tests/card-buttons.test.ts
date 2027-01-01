// Where the pencil and the dots of an operative's card stand, and the picture of the dice calculator (WP-169, M395). What wins among the rules of
// the style sheets is worked out here for the drawn card, as a browser does it; how it looks is for the eye.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { sheet } from './fixtures/styles.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import type { AnyOperative, DataPack } from '../src/core/types.ts';

const { OpCard, CardHead } = await load<Record<'OpCard' | 'CardHead', unknown>>('ui/components/Datacard.tsx');
const { CompendiumHeading } = await load<{ CompendiumHeading(p: { edition: string; op: AnyOperative; onEdit?: () => void }): object }>('ui/screens/Factions.tsx');
const { UnitPicker } = await load<{ UnitPicker: unknown }>('ui/components/UnitPicker.tsx');

type Way = 'paper' | 'mouse' | 'finger';
interface Rule { media: string[]; selector: string; body: string }

/** The rules of a style sheet, each with the @media around it. Nothing else may stand around a rule that is asked for here. */
function rulesOf(css: string, media: string[] = []): Rule[] {
  const rules: Rule[] = [];
  for (let at = 0; ;) {
    const open = css.indexOf('{', at);
    if (open < 0) return rules;
    let end = open + 1;
    for (let deep = 1; deep; end++) deep += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    const head = css.slice(at, open).trim().replace(/\s+/g, ' ');
    const body = css.slice(open + 1, end - 1);
    if (body.includes('{')) rules.push(...rulesOf(body, [...media, head]));
    else for (const selector of parts(head, ',')) rules.push({ media, selector, body });
    at = end;
  }
}

/** Cut at a sign that stands in no bracket. */
function parts(text: string, sign: string): string[] {
  const found = [''];
  let deep = 0;
  for (const c of text) {
    deep += c === '(' || c === '[' ? 1 : c === ')' || c === ']' ? -1 : 0;
    if (c === sign && !deep) found.push('');
    else found[found.length - 1] += c;
  }
  return found.map((x) => x.trim()).filter(Boolean);
}

const MEDIA: Record<string, Way[]> = {
  '@media screen': ['mouse', 'finger'],
  '@media screen and (max-width: 991.98px), screen and (pointer: coarse)': ['finger'],
  '@media print': ['paper'],
};
const NAMES = /kt-ch-edit|kt-ch-menu|kt-ch-row|kt-unit-picture|kt-icon|kt-tap/;
const RULES = ['index.css', 'card.css', 'last.css'].flatMap((name) => rulesOf(sheet(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(import|charset)[^;]*;/g, '')))
  .filter((r) => NAMES.test(r.selector));

/** Whether an element fits one link of a selector, and how much that weighs. What this cannot read counts as no fit, and is listed below. */
const unread = new Set<string>();
function fits(el: El, link: string): number {
  let weight = 0;
  for (const [bit] of link.matchAll(/:(?:is|not)\((?:[^()]|\([^()]*\))*\)|[.:>#]?[\w-]+(?:\([^)]*\))?|\[[^\]]*\]|::[\w-]+|./g)) {
    const inner = /^:(is|not)\((.*)\)$/s.exec(bit);
    if (inner) {
      const each = parts(inner[2], ',').map((x) => (/[ >+~]/.test(x) ? NaN : fits(el, x)));
      if (each.some(Number.isNaN)) { unread.add(link); return -1; }
      const any = each.some((w) => w >= 0);
      if (any === (inner[1] === 'not')) return -1;
      weight += Math.max(...parts(inner[2], ',').map((x) => (x.startsWith('.') ? 10 : 1)));
    } else if (bit.startsWith('.')) { if (!has(el, bit.slice(1))) return -1; weight += 10; }
    else if (/^[a-z]/.test(bit)) { if (el.tag !== bit) return -1; weight += 1; }
    else { unread.add(link); return -1; }
  }
  return weight;
}

/** What a property of an element is: the heaviest rule wins, and of two the later. `way` is the kind of window, or paper. */
function value(root: El, el: El, property: string, way: Way): string | undefined {
  const path: El[] = [];
  const find = (e: El): boolean => e === el || e.kids.some((k) => typeof k !== 'string' && find(k) && !!path.unshift(k));
  assert.ok(find(root));
  const weigh = (selector: string): number => {
    const links = parts(selector.replace(/\s*>\s*/g, ' > '), ' ');
    if (links.some((l) => /^[+~]$/.test(l))) return -1;
    const go = (link: number, at: number): number => { // links[link] has to fit path[at]
      const own = fits(path[at], links[link]);
      if (own < 0) return -1;
      if (!link) return own;
      const child = links[link - 1] === '>';
      const next = child ? link - 2 : link - 1;
      for (let up = at - 1; up >= 0; up--) {
        const rest = go(next, up);
        if (rest >= 0) return own + rest;
        if (child) break;
      }
      return -1;
    };
    return go(links.length - 1, path.length - 1);
  };
  let best: { weight: number; value: string } | undefined;
  for (const r of RULES) {
    const ways = r.media.map((m) => MEDIA[m] ?? []);
    if (!ways.every((w) => w.includes(way))) continue;
    const set = parts(r.body, ';').map((d) => d.split(/:(.*)/s)).filter(([p]) => p.trim() === property || (property.startsWith('padding-') && p.trim() === 'padding')).at(-1);
    if (!set) continue;
    const weight = weigh(r.selector);
    if (weight >= 0 && (!best || weight >= best.weight)) best = { weight, value: set[0].trim() === property ? set[1].trim() : set[1].trim().split(' ')[0] };
  }
  return best?.value;
}

const pack = (id: string) => JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url), 'utf8')) as DataPack;
const no = () => {};
const MENU = { label: 'More for Anna', items: [] };
const EDIT = { label: 'Edit Anna', title: 'Edit Operative', onEdit: no };
const cardOf = (edition: 'kt18' | 'kt24', head: unknown, more: object = {}) => {
  const p = pack(edition === 'kt18' ? 'kt18-battlescribe' : 'kt24-ktdash');
  const team = p.teams[0];
  return parse(draw(OpCard, { edition, op: team.operatives[0], team, pack: p, head, ...more }));
};
const part = (root: El, name: string) => { const [e, ...more] = all(root, (x) => has(x, name)); assert.ok(e && !more.length, `one ${name}`); return e; };
/** The same card as it is with the pictures turned off in the settings. */
const bare = (root: El): El => { const card = part(root, 'opcard'); return { ...root, kids: [{ ...card, attrs: { ...card.attrs, class: card.attrs.class.replace(' kt-pictured', '') } }] }; };
const px = (v: string | undefined) => (v === '0' ? 0 : Number(/^(\d+)px$/.exec(v ?? '')?.[1] ?? NaN));
const place = (root: El, name: string, way: Way) => ['top', 'left', 'right', 'position'].map((p) => value(root, part(root, name), p, way) ?? '').join(' ');

for (const edition of ['kt18', 'kt24'] as const) {
  const team = pack(edition === 'kt18' ? 'kt18-battlescribe' : 'kt24-ktdash').teams[0];
  const page = cardOf(edition, CompendiumHeading({ edition, op: team.operatives[0] as AnyOperative, onEdit: no }));
  const roster = cardOf(edition, { name: 'Anna', edit: EDIT, menu: MENU }, { selectedWeapons: [], selectedOptions: [] });

  test(`${edition}: on a kill team page the pencil stands at the top left of a card with a picture`, () => {
    assert.ok(has(part(page, 'opcard'), 'kt-pictured'));
    assert.equal(place(page, 'kt-ch-edit', 'mouse'), '12px 12px auto absolute');
    assert.equal(place(page, 'kt-ch-edit', 'finger'), '0 0 auto absolute');
  });

  test(`${edition}: in a roster the pencil stands there too, and the dots beside it, 8px apart under a finger`, () => {
    assert.equal(place(roster, 'kt-ch-edit', 'mouse'), '12px 12px auto absolute');
    assert.equal(place(roster, 'kt-ch-menu', 'mouse'), '12px 52px auto absolute');
    assert.equal(place(roster, 'kt-ch-edit', 'finger'), '0 0 auto absolute');
    assert.equal(place(roster, 'kt-ch-menu', 'finger'), '0 52px auto absolute');
    const button = part(roster, 'kt-ch-edit');
    const size = ['min-width', 'min-height'].map((p) => px(value(roster, button, p, 'finger')));
    assert.deepEqual(size, [44, 44], 'the button of a finger');
    const [left, next] = ['kt-ch-edit', 'kt-ch-menu'].map((n) => px(value(roster, part(roster, n), 'left', 'finger')));
    assert.ok(next - (left + size[0]) >= 8, `${next - left - size[0]}px between the two`);
  });

  test(`${edition}: the name begins under the two buttons, and nowhere else does it move`, () => {
    for (const [what, root] of [['kill team page', page], ['roster', roster]] as const) {
      for (const way of ['mouse', 'finger'] as const) assert.equal(value(root, part(root, 'kt-ch-row'), 'padding-top', way), '44px', `${what}, ${way}`);
      assert.equal(value(bare(root), part(bare(root), 'kt-ch-row'), 'padding-top', 'finger'), '12px', `${what} without pictures`);
      assert.equal(value(root, part(root, 'kt-ch-row'), 'padding-top', 'paper'), undefined, `${what} on paper`);
    }
    const plain = cardOf(edition, undefined);
    assert.equal(value(plain, part(plain, 'kt-ch-row'), 'padding-top', 'finger'), '12px', 'a card without a button');
  });

  test(`${edition}: without pictures both stand at the right as before, for the name has the left`, () => {
    assert.equal(place(bare(page), 'kt-ch-edit', 'mouse'), '12px  12px absolute');
    assert.equal(place(bare(page), 'kt-ch-edit', 'finger'), '0  0 absolute');
    assert.equal(place(bare(roster), 'kt-ch-edit', 'finger'), '0  52px absolute');
    assert.equal(place(bare(roster), 'kt-ch-menu', 'finger'), '0  0 absolute');
  });

  test(`${edition}: on paper neither has a place of its own`, () => {
    for (const name of ['kt-ch-edit', 'kt-ch-menu']) for (const p of ['top', 'left', 'right']) assert.equal(value(roster, part(roster, name), p, 'paper'), undefined, `${name} ${p}`);
  });

  test(`${edition}: a keyboard and a screen reader come to the name, the pencil, the dots and then the picture, each with its words`, () => {
    const order = (root: El) => all(root, (e) => ['h2', 'button'].includes(e.tag)).slice(0, 4).map((e) => (e.tag === 'h2' ? `name ${words(e)}` : e.attrs['aria-label']));
    assert.deepEqual(order(roster), ['name Anna', 'Edit Anna', 'More for Anna', `Picture of ${team.operatives[0].name}`]);
    assert.deepEqual(order(page).slice(1, 3), [`Edit datacard ${team.operatives[0].name}`, `Picture of ${team.operatives[0].name}`]);
    assert.equal(part(roster, 'kt-ch-edit').attrs.title, 'Edit Operative');
    assert.equal(part(roster, 'kt-ch-edit').attrs.type, 'button');
  });

  test(`${edition}: where a card is only read, or is in a game, it has no pencil`, () => {
    const read = cardOf(edition, 'none');
    const game = cardOf(edition, { name: 'Anna', fold: { folded: false, onFold: no }, mark: { icon: 'heartbeat', title: 'Injured' } }, { game: true });
    for (const root of [read, game]) assert.equal(all(root, (e) => has(e, 'kt-ch-edit') || has(e, 'kt-ch-menu')).length, 0);
    assert.equal(value(game, part(game, 'kt-ch-row'), 'padding-top', 'finger'), '4px', 'the lower head of a game');
  });
}

test('the menu of the dots opens to the right where they stand at the left, and only there', () => {
  const card = readFileSync(new URL('../src/ui/components/Datacard.tsx', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/ui/components/ui.tsx', import.meta.url), 'utf8');
  assert.match(card, /<HeadMenu \{\.\.\.menu\} align=\{pictured \? 'start' : undefined\} \/>/);
  assert.match(card, /<CardHead \{\.\.\.\(props\.head \?\? \{ name: op\.name \}\)\} pictured=\{pictured\} \/>/);
  assert.match(card, /<MenuButton [^>]*align=\{align\}/);
  assert.match(ui, /align=\{props\.align \?\? 'end'\}/);
  // `pictured` is not for the page: the head is drawn the same
  const head = { name: 'Anna', edit: EDIT, menu: MENU };
  const same = (html: string) => html.replace(/base-ui-[^"]*/g, '');
  assert.equal(same(draw(CardHead, { ...head, pictured: true })), same(draw(CardHead, head)));
});

test('the dice calculator shows an operative in the shape of its card, as high as before, and on paper as before', () => {
  const p = pack('kt24-ktdash');
  const team = p.teams[0];
  const op = team.operatives[0];
  const html = draw(UnitPicker, { who: 'Attacker', teams: { teams: [{ packId: p.id, team }], packs: [p], loading: false }, unit: { key: '', team, pack: p, op }, onPick: no });
  const root = parse(`<div class="kt-calc">${html}</div>`);
  const [img, ...more] = all(root, (e) => e.tag === 'img');
  assert.ok(img && !more.length);
  assert.deepEqual([img.attrs.width, img.attrs.height], ['100', '126'], 'the size in the markup, which paper goes by');
  assert.equal(value(root, img, 'width', 'paper'), undefined);
  assert.match(img.attrs.style, /object-fit:cover;object-position:50% 0%;border:1px solid/);
  for (const way of ['mouse', 'finger'] as const) {
    const width = px(value(root, img, 'width', way));
    assert.equal(width, 137);
    assert.equal(value(root, img, 'height', way), undefined);
    // Beside two lists with long names a picture that may shrink is squeezed on a narrow phone
    assert.equal(value(root, img, 'flex', way), 'none');
    // Inside its line of 1px. The card's own shape is 152 to 140 (card.css)
    assert.ok(Math.abs((width - 2) / (126 - 2) / (152 / 140) - 1) < 0.005, 'the shape of the card');
  }
  assert.match(sheet('card.css'), /\.opcard \.kt-portrait \{[^}]*aspect-ratio: 152 \/ 140;/);
  // The same component stands in the box of a running game (Dashboard.tsx), so there is one picture to change
  const dash = readFileSync(new URL('../src/ui/screens/Dashboard.tsx', import.meta.url), 'utf8');
  assert.ok(/<Modal title="Dice Calculator".*<Calculator /.test(dash), 'the box of the game holds the calculator');
});

test('no rule for these parts is written in a way this test cannot read', () => {
  const about = [...unread].filter((x) => /kt-ch-edit|kt-ch-menu|kt-ch-row|kt-unit-picture/.test(x));
  assert.deepEqual(about, []);
  const media = [...new Set(RULES.filter((r) => /kt-ch-edit|kt-ch-menu|kt-ch-row|kt-unit-picture/.test(r.selector)).flatMap((r) => r.media))].filter((m) => !(m in MEDIA));
  assert.deepEqual(media, []);
});

// The room at the sides of the figures in a weapons table (WP-169 step 3b, M396). Kill Team 2018 has four figures: with larger letters they stand
// closer, or a long weapon name breaks inside a word. The cells take their room from css/styles.css and the app's sheets; what wins is worked out here.
const CELLS = [readFileSync(new URL('../../css/styles.css', import.meta.url), 'utf8'), ...['index.css', 'card.css', 'last.css'].map(sheet)]
  .flatMap((css) => rulesOf(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(import|charset)[^;]*;/g, '')))
  .filter((r) => /(?:^|;)\s*padding(-left|-right)?\s*:/.test(r.body) && /\bt[dh]\b|kt-weapons|kt-arm/.test(r.selector));
const CELL_MEDIA: Record<string, Way[]> = { ...MEDIA, '@media screen and (pointer: coarse)': ['finger'] };
type Weight = [number, number]; // classes, attributes and pseudo-classes, then names of elements
const strange = new Set<string>();

/** Whether the last element of `path` (from the root down) fits a selector, and what the selector weighs. */
function matches(path: El[], selector: string): Weight | null {
  const links = parts(selector.replace(/\s*>\s*/g, ' > '), ' ');
  const go = (link: number, at: number): Weight | null => {
    const own = compound(path.slice(0, at + 1), links[link]);
    if (!own || !link) return own;
    const child = links[link - 1] === '>';
    for (let up = at - 1; up >= 0; up--) {
      const rest = go(child ? link - 2 : link - 1, up);
      if (rest) return [own[0] + rest[0], own[1] + rest[1]];
      if (child) break;
    }
    return null;
  };
  return go(links.length - 1, path.length - 1);
}

function compound(path: El[], link: string): Weight | null {
  const el = path[path.length - 1];
  const siblings = path.length > 1 ? path[path.length - 2].kids.filter((k): k is El => typeof k !== 'string') : [el];
  const sum: Weight = [0, 0];
  for (const [bit] of link.matchAll(/:(?:is|not|has)\((?:[^()]|\([^()]*\))*\)|\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?|\.[\w-]+|^[a-z][\w-]*|./g)) {
    const group = /^:(is|not|has)\((.*)\)$/s.exec(bit);
    const attr = /^\[style\*="([^"]*)"\]$/.exec(bit);
    const nth = /^:nth-child\((\d+)\)$/.exec(bit);
    if (group) {
      const below = (e: El, up: El[]): El[][] => e.kids.flatMap((k) => (typeof k === 'string' ? [] : [[...up, e, k], ...below(k, [...up, e])]));
      const tried = parts(group[2], ',');
      const found = tried.map((x) => (group[1] === 'has' ? below(el, path.slice(0, -1)).map((p) => matches(p, x)).find(Boolean) ?? null : matches(path, x)));
      if (found.some(Boolean) === (group[1] === 'not')) return null;
      // A browser counts the heaviest of the list, fitting or not: what each of ours weighs is read off its words
      const weights = tried.map((x): Weight => [(x.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) ?? []).length, (x.match(/(^|[ >])[a-z][\w-]*/g) ?? []).length]);
      const most = weights.sort((a, b) => b[0] - a[0] || b[1] - a[1])[0];
      sum[0] += most[0]; sum[1] += most[1];
    } else if (attr) { if (!(el.attrs.style ?? '').includes(attr[1])) return null; sum[0]++; }
    else if (nth) { if (siblings.indexOf(el) + 1 !== Number(nth[1])) return null; sum[0]++; }
    else if (bit === ':last-child') { if (siblings.at(-1) !== el) return null; sum[0]++; }
    else if (bit.startsWith('.')) { if (!has(el, bit.slice(1))) return null; sum[0]++; }
    else if (/^[a-z]/.test(bit)) { if (el.tag !== bit) return null; sum[1]++; }
    else { strange.add(link); return null; }
  }
  return sum;
}

/** The room at one side of a cell, in the shorthand or by itself; what the markup says for the element wins. */
function room(path: El[], side: 'left' | 'right', way: Way): string | undefined {
  const pick = (body: string) => parts(body, ';').map((d) => d.split(/:(.*)/s).map((x) => (x ?? '').trim())).map(([p, v]) => {
    const four = v.split(/\s+/);
    return p === `padding-${side}` ? v : p === 'padding' ? (side === 'left' ? four[3] ?? four[1] ?? four[0] : four[1] ?? four[0]) : undefined;
  }).filter((v): v is string => v !== undefined).at(-1);
  const own = pick(path[path.length - 1].attrs.style ?? '');
  if (own !== undefined) return own;
  let best: { weight: Weight; value: string } | undefined;
  for (const r of CELLS) {
    if (!r.media.every((m) => (CELL_MEDIA[m] ?? []).includes(way))) continue;
    const set = pick(r.body);
    const weight = set === undefined ? null : matches(path, r.selector);
    if (weight && (!best || weight[0] > best.weight[0] || (weight[0] === best.weight[0] && weight[1] >= best.weight[1]))) best = { weight, value: set! };
  }
  return best?.value;
}

/** The figure and name cells of the weapons tables of a card, each with the way down to it from <html>, whose attributes say how large the letters are. */
function weaponCells(card: El, larger: boolean) {
  const html: El = { tag: 'html', attrs: larger ? { style: '--text-scale: 1.35;' } : {}, kids: [{ tag: 'body', attrs: {}, kids: card.kids }] };
  const found: { path: El[]; name: boolean; last: boolean; heading: boolean }[] = [];
  const walk = (e: El, up: El[]) => {
    const path = [...up, e];
    const kids = e.kids.filter((k): k is El => typeof k !== 'string');
    if ((e.tag === 'td' || e.tag === 'th') && path.some((x) => has(x, 'kt-weapons'))) {
      const siblings = up.at(-1)!.kids.filter((k): k is El => typeof k !== 'string');
      found.push({ path, name: has(e, 'kt-arm-name'), last: siblings.at(-1) === e, heading: e.tag === 'th' });
    }
    for (const k of kids) walk(k, path);
  };
  walk(html, []);
  return found;
}

const kt21 = convertKtdash21(parseKt21Data(readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8')));
for (const edition of ['kt18', 'kt21', 'kt24'] as const) {
  const p = edition === 'kt21' ? kt21 : pack(edition === 'kt18' ? 'kt18-battlescribe' : 'kt24-ktdash');
  const team = p.teams[0];
  const op = team.operatives.find((o) => o.weapons.length > 1)!;
  const card = parse(draw(OpCard, { edition, op, team, pack: p }));
  const figures = edition === 'kt18' ? 4 : 3;

  test(`${edition}: the figures of a weapon ${figures === 4 ? 'stand closer with larger letters, on the screen only' : 'keep their room with larger letters'}`, () => {
    for (const way of ['mouse', 'finger', 'paper'] as const) for (const larger of [false, true]) {
      const cells = weaponCells(card, larger);
      assert.equal(cells.filter((c) => c.heading && !c.name).length, figures, 'the headings of the figures');
      const usual = figures === 4 && larger && way !== 'paper' ? '3px' : '5px';
      for (const c of cells.filter((x) => !x.name)) {
        const inline = c.heading && edition === 'kt21' ? '0' : undefined; // "BS/WS" takes no room at its sides
        const where = `${way}, ${larger ? 'larger' : 'usual'} letters, ${c.heading ? 'heading' : 'figure'}${c.last ? ', the last' : ''}`;
        assert.equal(room(c.path, 'left', way), inline ?? usual, `${where}: left`);
        assert.equal(room(c.path, 'right', way), inline ?? (c.last && way !== 'paper' ? '8px' : usual), `${where}: right`);
      }
      // The names keep theirs
      const names = (l: boolean) => weaponCells(card, l).filter((c) => c.name).map((c) => [room(c.path, 'left', way), room(c.path, 'right', way)]);
      assert.deepEqual(names(larger), names(false));
    }
  });
}

test('no rule for the cells of a weapons table is written in a way this test cannot read', () => {
  const about = CELLS.filter((r) => /kt-weapons|kt-arm/.test(r.selector));
  assert.ok(about.length > 5);
  assert.deepEqual([...strange].filter((x) => /kt-weapons|kt-arm|kt-setting|t[dh]\b|text-center|--text-scale/.test(x)), []);
  assert.deepEqual([...new Set(about.flatMap((r) => r.media))].filter((m) => !(m in CELL_MEDIA)), []);
});
