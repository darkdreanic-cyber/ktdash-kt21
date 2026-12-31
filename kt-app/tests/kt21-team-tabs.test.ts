// What the Ploys, Equipment and Tac Ops tabs of a Kill Team 2021 kill team show in the app (TeamScreen in ui/screens/Factions.tsx),
// against what the old page shows: KTLocal.getKillteam (js/local-api.js) with the conditions of killteam.html, which are pinned here too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import vm from 'node:vm';
import { all, draw, type El, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import type { DataPack, Edition } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const source = read('data/kt21.js');
const raw = parseKt21Data(source).killteams as Raw[];
const pack = convertKtdash21(parseKt21Data(source));

// The page as it is once its data is there, with a tab open: effects do not run here and nobody can tap. Each place must be found once.
const given = globalThis as Raw;
const PUT: [string, string, string][] = [
  ['/src/ui/hooks.ts', 'useState<DataPack | null>()', 'useState<DataPack | null>((globalThis as any).PACK)'],
  ['/src/ui/screens/Factions.tsx', "useState('operatives')", 'useState(globalThis.TAB)'],
];
registerHooks({
  // Kill Team 2018 and 2024 ask the database: it answers with STORED
  resolve: (name, context, next) => (name === 'dexie-react-hooks'
    ? { url: 'data:text/javascript,export const useLiveQuery = () => globalThis.STORED', shortCircuit: true } : next(name, context)),
  load(url, context, next) {
    const loaded = next(url, context);
    const put = PUT.find(([file]) => url.endsWith(file));
    if (!put) return loaded;
    const text = String(loaded.source instanceof Uint8Array ? new TextDecoder().decode(loaded.source) : loaded.source);
    assert.equal(text.split(put[1]).length, 2, `${put[0]}: ${put[1]}`);
    return { ...loaded, source: text.replace(put[1], put[2]), shortCircuit: true };
  },
});
given.window ??= given;
given.PACK = pack;
const { TeamScreen } = await load<{ TeamScreen: unknown }>('ui/screens/Factions.tsx');

const id = (k: Raw) => `${k.factionid}-${k.killteamid}`;
function page(team: string, tab: string, edition: Edition = 'kt21'): El {
  given.TAB = tab;
  return parse(draw(TeamScreen, { edition, id: team }));
}
const tabs = (p: El) => all(p, (e) => e.attrs.role === 'tab').map((t) => ['Operatives', 'Models', 'Ploys', 'Equipment', 'Wargear', 'Rules', 'Tac Ops'].find((n) => words(t).startsWith(n)));
/** Every entry of a page: its name, what stands to the right of it, and the heading above it ('' when it has none). */
function entries(p: El): [string, string, string][] {
  let heading = '';
  return all(p, (e) => e.tag === 'h3' || has(e, 'kt-ruling')).flatMap((e): [string, string, string][] => {
    if (e.tag === 'h3') { heading = words(e); return []; }
    const head = e.kids[0] as El;
    return [[words(head.kids[0]), head.kids[1] ? words(head.kids[1]) : '', heading]];
  });
}

/** The old page's data layer, with nothing saved. */
const old = (() => {
  const no = () => { throw new Error('reading a kill team must not save'); };
  const win: Raw = { localStorage: { getItem: () => null, setItem: no, removeItem: no }, setTimeout: () => 0 };
  win.window = win;
  vm.createContext(win);
  for (const src of [source, read('js/local-api.js')]) vm.runInContext(src, win);
  return (k: Raw) => JSON.parse(JSON.stringify(win.KTLocal.getKillteam(k.factionid, k.killteamid))) as Raw;
})();
const sp = (s: unknown) => String(s).replace(/\s+/g, ' ').trim();
const sum = (f: (k: Raw) => number) => raw.reduce((n, k) => n + f(k), 0);

test('kt21 team tabs: killteam.html still shows what this file compares with', () => {
  const html = read('killteam.html');
  for (const part of [
    `ng-if="eq.eqcategory == 'Equipment' && (settings['shownarrative']`, `ng-if="eq.eqpts > '0'">{{ eq.eqpts }} EP&nbsp;`,
    '{{ ploy.CP }} CP&nbsp;', '{{ tacop.archetype }} {{ tacop.tacopseq }}&nbsp;',
  ]) assert.ok(html.includes(part), part);
});

test('kt21 team tabs: Equipment lists the items of the old page, in its order and at its price, and nothing else', () => {
  for (const k of raw) {
    const before = old(k).equipments.filter((e: Raw) => e.eqcategory === 'Equipment').map((e: Raw) => [sp(e.eqname), e.eqpts > '0' ? `${e.eqpts} EP` : '', '']);
    const p = page(id(k), 'equipment');
    assert.equal(tabs(p).includes('Equipment'), before.length > 0, id(k));
    if (before.length) assert.deepEqual(entries(p), before, id(k));
  }
  assert.equal(raw.length, 52);
  assert.equal(sum((k) => old(k).equipments.filter((e: Raw) => e.eqcategory === 'Equipment').length), 366);
  // Kept in the data, not on the page yet (DECISIONS M23)
  assert.equal(pack.teams.flatMap((t) => t.equipment as Raw[]).filter((e) => e.category !== 'Equipment').length, 66);
  assert.deepEqual(raw.map(id).filter((t) => !tabs(page(t, 'operatives')).includes('Equipment')), ['IMP-SFJ', 'SPEC-ATP']);
});

test('kt21 team tabs: Ploys have the names, the order and the CP of the old page', () => {
  for (const k of raw) {
    const { strat, tac } = old(k).ploys;
    const side = (list: Raw[], heading: string) => list.map((p) => [sp(p.ployname), `${p.CP} CP`, heading]);
    assert.deepEqual(entries(page(id(k), 'ploys')), [...side(strat, 'Strategic Ploys'), ...side(tac, 'Tactical Ploys')], id(k));
  }
  assert.ok(entries(page('IMP-AES', 'ploys')).some(([name, cp]) => name === 'Execution Order' && cp === '0+ CP'));
});

test('kt21 team tabs: Tac Ops stand in the order of the old page, each archetype once under its own heading', () => {
  for (const k of raw) {
    const before = old(k).tacops.map((o: Raw) => [sp(o.title), `${o.archetype} ${o.tacopseq}`, o.archetype]);
    const p = page(id(k), 'tacops');
    assert.equal(tabs(p).includes('Tac Ops'), before.length > 0, id(k));
    if (!before.length) continue;
    assert.deepEqual(entries(p), before, id(k));
    const heads = all(p, (e) => e.tag === 'h3').map(words);
    assert.equal(new Set(heads).size, heads.length, `${id(k)}: a heading twice`);
  }
  assert.equal(sum((k) => old(k).tacops.length), 1004);
  assert.deepEqual(raw.map(id).filter((t) => !tabs(page(t, 'operatives')).includes('Tac Ops')), ['SPEC-ATP']);
});

test('kt21 team tabs: every ploy, item and Tac Op brings its text', () => {
  let seen = 0;
  for (const k of raw) for (const [tab, label] of [['ploys', 'Ploys'], ['equipment', 'Equipment'], ['tacops', 'Tac Ops']] as const) {
    if (!tabs(page(id(k), 'operatives')).includes(label)) continue;
    for (const e of all(page(id(k), tab), (x) => has(x, 'kt-ruling'))) {
      assert.ok(e.kids.slice(1).map(words).join('').trim(), `${id(k)} ${tab}: ${words(e)} has no text`);
      seen++;
    }
  }
  assert.equal(seen, 366 + 1004 + sum((k) => old(k).ploys.strat.length + old(k).ploys.tac.length));
});

test('kt21 team tabs: Kill Team 2018 and 2024 pages still list every item and every ploy of a kill team, at the plain price', () => {
  for (const [file, unit, count] of [['kt18-battlescribe', 'pts', 25], ['kt24-ktdash', 'EP', 56]] as const) {
    const other = JSON.parse(read(`data/${file}.json`)) as DataPack;
    assert.equal(other.teams.length, count);
    for (const team of other.teams) {
      given.STORED = { team, pack: other };
      const own = team.equipment as Raw[];
      const items = [...own, ...((other.universalEquipment ?? []) as Raw[]).filter((u) => !own.some((o) => o.id === u.id))];
      const line = (e: Raw) => [sp(e.name), e.cost ? `${e.cost} ${unit}` : ''].join(': ');
      const drawn = (tab: string) => entries(page(team.id, tab, other.edition)).map(([name, right]) => `${name}: ${right}`).sort();
      if (items.length) assert.deepEqual(drawn('equipment'), items.map(line).sort(), `${file} ${team.id}`);
      if (team.ploys.length) assert.deepEqual(drawn('ploys'), team.ploys.map((p) => `${sp(p.name)}: ${p.cp} CP`).sort(), `${file} ${team.id}`);
      assert.ok(!tabs(page(team.id, 'operatives', other.edition)).includes('Tac Ops'), `${file} ${team.id}: only Kill Team 2021 has Tac Ops on this page`);
    }
  }
});
