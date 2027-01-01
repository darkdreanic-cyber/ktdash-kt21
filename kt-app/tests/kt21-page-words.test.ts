// Our own words on the kill team page of Kill Team 2021 in the app (TeamScreen in ui/screens/Factions.tsx), agreed as M350 in DECISIONS:
// the size of four kill teams, the line about choices that are not listed, "Ancillary Support", "BS/WS", and where the rules were printed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import vm from 'node:vm';
import React, { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { all, draw, type El, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import type { AnyKillTeam, DataPack, Edition } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { kt21 } from '../src/rulesets/kt21/index.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const source = read('data/kt21.js');
const pack = convertKtdash21(parseKt21Data(source));
const LINES = parseKt21Data(read('data/kt21-sources.js'));

// The page once its data and the lines are there, with a tab open, as in kt21-team-tabs.test.ts. Each place must be found once.
const given = globalThis as Raw;
const PUT: [string, [string, string][]][] = [
  ['/src/ui/hooks.ts', [['useState<DataPack | null>()', 'useState<DataPack | null>((globalThis as any).PACK)'], ['useState<PrintedLines>()', 'useState<PrintedLines>((globalThis as any).LINES)']]],
  ['/src/ui/screens/Factions.tsx', [["useState('operatives')", 'useState(globalThis.TAB)']]],
];
registerHooks({
  // Kill Team 2018 and 2024 ask the database: it answers with STORED
  resolve: (name, context, next) => (name === 'dexie-react-hooks'
    ? { url: 'data:text/javascript,export const useLiveQuery = () => globalThis.STORED', shortCircuit: true } : next(name, context)),
  load(url, context, next) {
    const loaded = next(url, context);
    const put = PUT.find(([file]) => url.endsWith(file));
    if (!put) return loaded;
    let text = String(loaded.source instanceof Uint8Array ? new TextDecoder().decode(loaded.source) : loaded.source);
    for (const [from, to] of put[1]) {
      assert.equal(text.split(from).length, 2, `${put[0]}: ${from}`);
      text = text.replace(from, to);
    }
    return { ...loaded, source: text, shortCircuit: true };
  },
});
given.window ??= given;
given.PACK = pack;
const { TeamScreen, Operatives, EquipmentTab } = await load<Record<'TeamScreen' | 'Operatives' | 'EquipmentTab', unknown>>('ui/screens/Factions.tsx');
const { WeaponTable } = await load<{ WeaponTable: unknown }>('ui/components/Datacard.tsx');

function page(team: string, { tab = 'operatives', edition = 'kt21' as Edition, lines = LINES as unknown } = {}): El {
  given.TAB = tab;
  given.LINES = lines;
  return parse(draw(TeamScreen, { edition, id: team }));
}
const small = (p: El) => all(p, (e) => e.tag === 'p' && has(e, 'greytext')).map(words).filter((w) => w.startsWith('Rules printed'));
const sizeOf = (p: El) => all(p, (e) => e.tag === 'span' && has(e, 'oswald') && has(e, 'fs-6')).map(words);
const others = ['kt18-battlescribe', 'kt24-ktdash'].map((f) => JSON.parse(read(`data/${f}.json`)) as DataPack);

test('kt21 page words: the size line of four kill teams says what their list says, and the others keep the number of the ready-made team', () => {
  const own: Record<string, string> = {
    'IMP-VG': '10 operatives and 1 Ancillary Support option in a team',
    'ORK-KOM': '10 operatives in a team, or 11 with both a Bomb Squig and a Grot',
    'IMP-HC': '10 operatives in a team, or 11 with four Sicarians or fewer',
    'CHAOS-WC': '1 Sorcerer and 10 selections in a team',
  };
  let counted = 0;
  for (const t of pack.teams as AnyKillTeam[]) {
    const size = kt21.costs({ operatives: [], equipmentIds: [], settings: {} }, t as never).find((c) => c.key === 'ops');
    const expected = own[t.id] ?? (size?.limit ? `${size.limit} ${size.label.toLowerCase()} in a team` : undefined);
    if (expected && !own[t.id]) counted++;
    assert.deepEqual(sizeOf(page(t.id)), expected ? [expected] : [], t.id);
  }
  assert.equal(counted, 30);
  // Only the words: what a roster counts against and what "Fill My Team" gives are as they were
  const limits = Object.keys(own).map((id) => kt21.costs({ operatives: [], equipmentIds: [], settings: {} }, pack.teams.find((t) => t.id === id) as never).find((c) => c.key === 'ops')!.limit);
  assert.deepEqual(limits, [14, 11, 10, 12]);
  assert.deepEqual(Object.keys(own).map((id) => kt21.fillTeam({ operatives: [], settings: {} }, pack.teams.find((t) => t.id === id) as never).length), [14, 11, 10, 7]);
});

test('kt21 page words: each kill team with choices that the Equipment tab leaves out says so in one line at its top, and no other does', () => {
  const said: Record<string, string> = {
    'IMP-AES': 'Attack Patterns are not listed here. All three are on the card of the Arbites Leashmaster. You choose one for the Cyber-Mastiff when you select the Leashmaster for a battle.',
    'IMP-INQ': 'Consecrated Tomes are not listed here. Both are on the card of the Interrogator. You choose one for the Interrogator when you select it for a battle; the Tome-Skull has the other.',
    'IMP-INTS': 'Chapter Tactics are not listed here yet. You choose them when you build a roster.',
    'IMP-PHO': 'The rules the Custom Bolt Carbine can gain are not listed here. All six are on the card of the Infiltrator Veteran. You choose up to two when you select it for a battle.',
    'CHAOS-CULT': 'Accursed Gifts are not listed here. All six are on the cards of the Chaos Mutant and the Chaos Torment. You choose them during the battle.',
    'CHAOS-GPI': 'Engineered improvements are not listed here. All six are on the card of Vulgrar Thrice-Cursed. You choose up to two when you select Vulgrar for a battle.',
    'CHAOS-LEG': 'Chaos Blessings are not listed here yet. You choose them when you build a roster.',
    'CHAOS-WC': 'Disciplines and Boons of Tzeentch are not listed here yet. You choose them when you build a roster.',
    'NEC-HIER': 'Cryptek Actions are not listed here yet. You choose them when you build a roster.',
  };
  assert.deepEqual(pack.teams.filter((t) => t.equipment.some((e) => e.category !== 'Equipment')).map((t) => t.id).sort(), Object.keys(said).sort());
  for (const t of pack.teams) {
    const tab = page(t.id, { tab: 'equipment' });
    const lines = all(tab, (e) => e.tag === 'p' && /not listed here/.test(words(e))).map(words);
    assert.deepEqual(lines, said[t.id] ? [said[t.id]] : [], t.id);
    if (said[t.id]) assert.ok(draw(EquipmentTab, { edition: 'kt21', team: t, items: [], pack }).startsWith(`<p class="p-2 m-0">${said[t.id]}</p>`), `${t.id}: the first line of the tab`);
  }
});

/** js/app.js as roster.html runs it: what its box "Edit Operative" lists for an operative with nothing chosen. */
function oldOffer(): (team: { factionId: string; id: string }) => string[] {
  const noop = () => { /* nothing to do */ };
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  const module = { controller: (_: string, fn: (...args: unknown[]) => void) => { controller = fn; return chain; } };
  const win: Raw = {
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, console: { ...console, log: noop }, crypto, setTimeout: noop, clearTimeout: noop,
    setInterval: noop, addEventListener: noop, angular: { module: () => module }, $: chain, toast: noop, GetQS: () => null, navigator: {}, URLSearchParams,
    location: { search: '', href: 'http://localhost/roster.html', pathname: '/roster.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  win.window = win;
  win.self = win;
  vm.createContext(win);
  for (const f of ['data/kt21.js', 'js/local-api.js', 'js/app.js']) new vm.Script(read(f), { filename: f }).runInContext(win);
  const scope: Raw = {};
  controller?.(scope, {}, { get: () => ({ then: () => ({ catch: noop }) }) });
  return ({ factionId, id }) => {
    const killteam = win.KTLocal.getKillteam(factionId, id.slice(factionId.length + 1)) as Raw;
    const offered = (killteam.fireteams as Raw[]).flatMap((f) => (f.operatives as Raw[]).flatMap((o) => {
      scope.initEditOp({ ...o, baseoperative: o, wepids: '', eqids: '' }, { killteam });
      return (scope.tempeditop.equipments as Raw[]).map((e) => String(e.eqid));
    }));
    return [...new Set(offered)];
  };
}

test('kt21 page words: the old roster page offers every choice those lines speak of', () => {
  const offer = oldOffer();
  let choices = 0;
  for (const t of pack.teams) {
    const hidden = t.equipment.filter((e) => e.category !== 'Equipment').map((e) => e.id);
    if (!hidden.length) continue;
    const offered = offer(t);
    assert.deepEqual(hidden.filter((id) => !offered.includes(id)), [], t.id);
    choices += hidden.length;
  }
  assert.equal(choices, 66);
  // The box draws them: only battle honours, battle scars and rare equipment wait for a setting there
  const box = read('roster.html');
  assert.ok(box.includes(`ng-if="(settings['shownarrative'] == 'y' || (eq.eqcategory != 'Battle Honour' && eq.eqcategory != 'Battle Scar' && eq.eqcategory != 'Rare Equipment')) && (tempeditop.edition != 'kt24'`));
});

test('kt21 page words: each card a line names holds as many choices as the line says: those the tab leaves out, and Chaos Cult\'s two cards all six', () => {
  // How each card writes a choice: a bold heading with a bullet, a numbered bold heading, a bullet, or one comma list at the end
  const headed = (text: string) => [...text.matchAll(/^• \*\*([^:*]+):\*\*/gm)].map((m) => m[1]);
  const numbered = (text: string) => [...text.matchAll(/^\*\*\d+\. ([^*]+)\*\*/gm)].map((m) => m[1]);
  const bullets = (text: string) => [...text.matchAll(/^• (.+)$/gm)].map((m) => m[1]);
  const commas = (text: string) => text.split('\n').at(-1)!.replace(/\.$/, '').split(', ');
  const cards: [string, string, string, (text: string) => string[]][] = [
    ['IMP-AES', 'Arbites Leashmaster', 'Attack Pattern', headed],
    ['IMP-INQ', 'Interrogator', 'Consecrated Tome', headed],
    ['IMP-PHO', 'Infiltrator Veteran', '*Custom', commas],
    ['CHAOS-CULT', 'Chaos Mutant', 'Accursed Gifts', numbered],
    ['CHAOS-CULT', 'Chaos Torment', 'Accursed Gifts', numbered],
    ['CHAOS-GPI', 'Vulgrar Thrice-Cursed', '*Engineered', bullets],
  ];
  const counts: Record<string, number> = { Both: 2, 'All three': 3, 'All six': 6 };
  for (const [id, who, ability, choicesOf] of cards) {
    const team = pack.teams.find((t) => t.id === id)!;
    const said = counts[/(Both|All three|All six) are on the cards? of/.exec(kt21.choicesNote!(team as never)!)![1]];
    const card = choicesOf(team.operatives.find((o) => o.name === who)!.abilities.find((a) => a.name === ability)!.text);
    assert.equal(card.length, said, `${id} ${who}: on the card`);
    const hidden = [...new Set(team.equipment.filter((e) => e.category !== 'Equipment').map((e) => e.name.replace(/^.* - | \(.*\)$/g, '')))];
    assert.equal(hidden.length, said, `${id}: left out of the tab`);
    assert.deepEqual(hidden.filter((h) => card.filter((c) => c.includes(h)).length !== 1), [], `${id} ${who}`);
  }
});

test('kt21 page words: an Ancillary Support option is called so, in the box and in the title of its pop-up, and a fire team a fire team', () => {
  const kinds = (t: AnyKillTeam): string[] => {
    const titles: string[] = [];
    const visit = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(visit);
      const props = (node as Raw | null)?.props as Raw | undefined;
      if (!props) return;
      if (typeof props.title === 'string') titles.push(props.title);
      visit(props.children);
    };
    visit((Operatives as (p: Raw) => unknown)({ team: t, card: () => null }));
    return titles;
  };
  let [support, fire] = [0, 0];
  for (const t of pack.teams as AnyKillTeam[]) {
    for (const title of kinds(t)) {
      const isSupport = title.startsWith('Ancillary Support: ');
      assert.ok(isSupport || title.startsWith('Fire Team: '), title);
      if (isSupport) support++; else fire++;
      if (isSupport) assert.equal(t.id, 'IMP-INQ', title);
    }
  }
  assert.deepEqual([support, fire > 40], [6, true]);
  assert.deepEqual(kinds(pack.teams.find((t) => t.id === 'IMP-INQ')!), [
    'Fire Team: Inquisitorial Agents', 'Ancillary Support: Sisters of Silence', 'Ancillary Support: Tempestus Scions', 'Ancillary Support: Exaction Squad',
    'Ancillary Support: Imperial Navy Breachers', 'Ancillary Support: Kasrkin', 'Ancillary Support: Veteran Guardsmen',
  ]);
});

test('kt21 page words: the weapon table is headed BS/WS, and those of Kill Team 2018 and 2024 are as they were', () => {
  const heads = (edition: Edition, team: AnyKillTeam) => all(parse(draw(WeaponTable, { edition, weapons: (team.operatives as Raw[]).find((o) => o.weapons.length)!.weapons })), (e) => e.tag === 'th').map(words);
  assert.deepEqual(heads('kt21', pack.teams[0]), ['Weapons', 'A', 'BS/WS', 'D']);
  assert.deepEqual(others.map((p) => heads(p.edition, p.teams[0])), [['Weapons', 'Rng', 'S', 'AP', 'D'], ['Weapons', 'ATK', 'HIT', 'DMG']]);
  // "BS/WS" is wider than "BS": without space at its sides it takes no room from the weapon names. Only in Kill Team 2021
  const sides = (edition: Edition, team: AnyKillTeam) => all(parse(draw(WeaponTable, { edition, weapons: (team.operatives as Raw[]).find((o) => o.weapons.length)!.weapons })), (e) => e.tag === 'th')
    .map((e) => e.attrs.style ?? '');
  assert.deepEqual(sides('kt21', pack.teams[0]), ['', ...Array(3).fill('width:14%;padding-left:0;padding-right:0')]);
  assert.deepEqual(others.map((p) => sides(p.edition, p.teams[0])), [['', ...Array(4).fill('width:11%')], ['', ...Array(3).fill('width:14%')]]);
});

test('kt21 page words: a counted size line is drawn in pieces, as before there were words for some teams', () => {
  // One joined string draws the letters a hair differently. Only renderToString shows where one piece ends and the next begins
  const drawn = (id: string) => { given.TAB = 'operatives'; given.LINES = LINES; return renderToString(createElement(TeamScreen as never, { edition: 'kt21', id } as never)); };
  const line = (id: string) => [...drawn(id).matchAll(/<span class="[^"]*oswald[^"]*fs-6[^"]*">(.*?)<\/span>/g)].map((m) => m[1].split('<!-- -->'));
  assert.deepEqual(line('IMP-KAS'), [['10', ' ', 'operatives', ' in a team']]);
  assert.deepEqual(line('IMP-HC'), [['10 operatives in a team, or 11 with four Sicarians or fewer']]);
});

/** A component run once as React runs it, without a page: the hooks it calls, in order, and what it asks to run once it is drawn. */
function run(component: unknown, props: object): { called: string[]; effects: (() => unknown)[] } {
  const inside = (React as unknown as Raw).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE as Raw;
  const called: string[] = [];
  const effects: (() => unknown)[] = [];
  const hook = <T,>(name: string, value: T): T => { called.push(name); return value; };
  const was = inside.H;
  inside.H = {
    useState: (first: unknown) => hook('state', [typeof first === 'function' ? (first as () => unknown)() : first, () => {}]),
    useEffect: (effect: () => unknown) => { hook('effect', effects.push(effect)); },
    useMemo: (make: () => unknown) => hook('memo', make()),
    useCallback: (fn: unknown) => hook('callback', fn),
    useSyncExternalStore: (_: unknown, get: () => unknown) => hook('store', get()),
    useDebugValue: () => {},
  };
  try { (component as (p: object) => unknown)(props); } finally { inside.H = was; }
  return { called, effects };
}

test('kt21 page words: the faction screens of Kill Team 2018 and 2024 are drawn, call the same hooks before and after their data, and never ask for the file of the lines', async () => {
  const { FactionsScreen, FactionScreen } = await load<Record<'FactionsScreen' | 'FactionScreen', unknown>>('ui/screens/Factions.tsx');
  /** What the effects of one screen ask for. Every request is refused, so nothing is kept for a later test. */
  const asks = async (effects: (() => unknown)[]) => {
    const asked: string[] = [];
    const [fetched, page] = [globalThis.fetch, given.document];
    globalThis.fetch = (async (address: string) => { asked.push(address); return { ok: false, status: 404 }; }) as never;
    given.document = { title: '' };
    try {
      for (const effect of effects) effect();
      await new Promise((done) => { setTimeout(done, 0); });
    } finally { globalThis.fetch = fetched; given.document = page; }
    return asked.filter((a) => a.endsWith('kt21-sources.js'));
  };
  for (const p of others) {
    const faction = p.factions.find((f) => p.teams.some((t) => t.factionId === f.id))!;
    for (const [screen, props] of [[FactionsScreen, { edition: p.edition }], [FactionScreen, { edition: p.edition, id: faction.id }]] as const) {
      given.STORED = undefined; // the database has not answered yet
      const before = run(screen, props);
      given.STORED = { teams: p.teams.map((team) => ({ packId: p.id, team })), packs: [p] };
      const after = run(screen, props);
      // React breaks a page whose screen calls another number of hooks on its second run: "This page can't be shown"
      assert.deepEqual(after.called, before.called, p.edition);
      assert.ok(words(parse(draw(screen, props))).includes(p.teams.find((t) => t.factionId === faction.id)!.name), p.edition);
      assert.deepEqual(await asks([...before.effects, ...after.effects]), [], p.edition);
    }
  }
  // The same run for Kill Team 2021 does ask, so an empty list above means something
  given.STORED = undefined;
  assert.equal((await asks(run(FactionScreen, { edition: 'kt21', id: 'IMP' }).effects)).length, 1);
});

test('kt21 page words: "Rules printed in ..." stands under the description of a kill team that has a line, in the words of the old page', () => {
  let shown = 0;
  for (const t of pack.teams) {
    const line = LINES[`${t.factionId}/${t.id.slice(t.factionId.length + 1)}`] as string | undefined;
    const p = page(t.id);
    assert.deepEqual(small(p), line ? [`Rules printed in ${line}`] : [], t.id);
    if (!line) continue;
    shown++;
    const column = all(p, (e) => has(e, 'col-lg-8'))[0].kids as El[];
    assert.deepEqual(column.map((e) => has(e, 'kt-lede') ? 'description' : has(e, 'greytext') ? 'line' : e.tag), ['description', 'line'], t.id);
  }
  assert.equal(shown, Object.keys(LINES).length);
  assert.equal(shown, 50);
  assert.deepEqual(small(page('IMP-HC')), ['Rules printed in White Dwarf 468'], 'two kill teams share the id HC');
  assert.deepEqual(small(page('TAU-HC')), ['Rules printed in Kill Team: Compendium']);
  // Not read yet, could not be read, or something else in the file: no line and no empty one
  for (const lines of [null, {}, { 'IMP/HC': 468 }, { 'IMP/HC': null }, { __proto__: { 'IMP/HC': 'inherited' } }]) assert.deepEqual(small(page('IMP-HC', { lines })), []);
});

test('kt21 page words: the lines come from the file of the old page, read once; when that fails there are none, and the next page asks again', async () => {
  const { loadPrinted } = await load<{ loadPrinted(): Promise<Raw> }>('data/kt21Sources.ts');
  const asked: string[] = [];
  const was = globalThis.fetch;
  let up = false;
  globalThis.fetch = (async (address: string) => {
    asked.push(address);
    return { ok: up, status: up ? 200 : 404, text: async () => read('data/kt21-sources.js') };
  }) as never;
  try {
    assert.deepEqual(await loadPrinted(), {});
    up = true;
    assert.deepEqual(await loadPrinted(), LINES);
    await loadPrinted();
  } finally { globalThis.fetch = was; }
  assert.equal(asked.length, 2);
  assert.ok(asked.every((a) => a.endsWith('data/kt21-sources.js')), asked[0]);
  // Asked for in one place, and only where the edition is borrowed: the builds without the old pages have no such file
  const hooks = read('kt-app/src/ui/hooks.ts').split('\n').filter((l) => l.includes('loadPrinted('));
  assert.deepEqual(hooks.map((l) => l.trim()), ['useEffect(() => { if (wanted) void loadPrinted().then(setLines); }, [wanted]);']);
  // The two faction screens ask a page earlier: asked for on the kill team page alone, the line came late and pushed the tabs down
  const screens = read('kt-app/src/ui/screens/Factions.tsx').split(/^export function /m);
  for (const name of ['FactionsScreen', 'FactionScreen']) assert.match(screens.find((s) => s.startsWith(name + '(')) ?? '', /^  usePrinted\(edition\);/m, name);
});

test('kt21 page words: a page of Kill Team 2018 or 2024 has none of these lines', () => {
  for (const p of others) {
    for (const team of [p.teams[0], p.teams[p.teams.length - 1]]) {
      given.STORED = { pack: p, team };
      for (const tab of ['operatives', 'equipment']) {
        const drawn = words(page(team.id, { edition: p.edition, tab }));
        assert.ok(drawn.includes(team.name));
        assert.doesNotMatch(drawn, /Rules printed in|not listed here|Ancillary Support:|BS\/WS/, `${team.id} ${tab}`);
      }
    }
  }
});
