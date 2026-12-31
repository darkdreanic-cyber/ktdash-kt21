// The kill team page of Kill Team 2021 against the old one (killteam.html, filled by KTLocal.getKillteam in js/local-api.js): one block
// for each fire team, the box "Kill Team Composition" and the line with the four range shapes. A page of Kill Team 2018 or 2024 has none of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import type { AnyKillTeam, AnyOperative, DataPack } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { findRule } from '../src/rulesets/book.ts';
import { KT21_RULES } from '../src/rulesets/kt21/rules.ts';
import { load } from './fixtures/browser.ts';
import { all, draw, element, has, parse, words, type El } from './fixtures/draw.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const { Operatives, Composition, ShapeLegend } = await load<Record<'Operatives' | 'Composition' | 'ShapeLegend', unknown>>('ui/screens/Factions.tsx');
const { OpGrid } = await load<{ OpGrid: unknown }>('ui/components/Datacard.tsx');
const { RulesText } = await load<{ RulesText: unknown }>('ui/components/ui.tsx');

const source = read('../../data/kt21.js');
const data = parseKt21Data(source);
const { teams } = convertKtdash21(data);
const packs = ['kt18-battlescribe', 'kt24-ktdash'].map((id) => JSON.parse(read(`../../data/${id}.json`)) as DataPack);

/** The old pages' own data layer, with nothing saved (as in card-drawn.test.ts). */
const old = (() => {
  const no = () => { throw new Error('reading a kill team must not save'); };
  const page: Raw = { localStorage: { getItem: () => null, setItem: no, removeItem: no }, crypto: { getRandomValues: no }, setTimeout: () => 0 };
  page.window = page;
  vm.createContext(page);
  for (const src of [source, read('../../js/local-api.js')]) vm.runInContext(src, page);
  return (k: Raw) => JSON.parse(JSON.stringify(page.KTLocal.getKillteam(k.factionid, k.killteamid))) as Raw;
})();

const isTag = (tag: string) => (e: El) => e.tag === tag;
const one = (s: string) => s.replace(/\s+/g, ' ').trim();
/** A card that says only which operative it is. */
const card = (op: AnyOperative) => element('i', { key: op.id, children: op.name });
const page = (team: AnyKillTeam) => draw(Operatives, { team, card });

/** What stands on the page: a fire team's name, then the operatives under it. */
const blocks = (html: string) => all(parse(html), (e) => e.tag === 'section').map((s) => ({
  name: words(all(s, isTag('h2'))[0]), opens: all(s, isTag('button')).length, operatives: all(s, isTag('i')).filter((e) => !has(e, 'far')).map(words),
}));

test('kt21 fire teams: every kill team of several shows the blocks of the old page, names, cards and order', () => {
  let several = 0;
  (data.killteams as Raw[]).forEach((raw, n) => {
    const fireteams = old(raw).fireteams as Raw[];
    const drawn = blocks(page(teams[n]));
    if (fireteams.length < 2) return assert.deepEqual(drawn, [], raw.killteamname);
    several++;
    assert.deepEqual(drawn, fireteams.map((f) => ({
      name: one(f.fireteamname), opens: f.fireteamcomp ? 1 : 0, operatives: (f.operatives as Raw[]).map((o) => one(o.opname)),
    })), raw.killteamname);
  });
  assert.ok(several > 10, `${several} kill teams of several fire teams`);
});

test('kt21 fire teams: Inquisitorial Agents has its seven, with 11, 3, 4, 11, 10, 7 and 9 cards', () => {
  const inq = teams.find((t) => t.id === 'IMP-INQ')!;
  assert.deepEqual(blocks(page(inq)).map((b) => [b.name, b.operatives.length]), [
    ['Inquisitorial Agents', 11], ['Sisters of Silence', 3], ['Tempestus Scions', 4], ['Exaction Squad', 11],
    ['Imperial Navy Breachers', 10], ['Kasrkin', 7], ['Veteran Guardsmen', 9],
  ]);
});

test('kt21 fire teams: a team of one, and every team of Kill Team 2018 and 2024, is the one grid it was', () => {
  const single = teams.filter((t) => t.fireteams!.length === 1);
  assert.ok(single.length > 20);
  const others = packs.flatMap((p) => p.teams);
  assert.ok(others.length > 50);
  // A pack with fire teams would not change that: the headings are Kill Team 2021's
  const made = { ...others[0], fireteams: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] } as AnyKillTeam;
  for (const team of [...single, ...others, made]) {
    assert.equal(page(team), draw(OpGrid, { children: (team.operatives as AnyOperative[]).map(card) }), team.name);
  }
});

test('kt21 composition: the kill team\'s text, then each fire team the old box names, with its own', () => {
  let named = 0;
  (data.killteams as Raw[]).forEach((raw, n) => {
    const team = teams[n];
    const k = old(raw);
    // As getKillTeamComp() in js/app.js
    const shown = k.fireteams.length > 1 ? (k.fireteams as Raw[]).filter((f) => f.fireteamcomp !== '' && f.fireteamcomp !== k.killteamcomp) : [];
    const box = draw(Composition, { team });
    const heads = all(parse(box), isTag('h6')).map(words);
    assert.deepEqual(heads, shown.map((f) => `${/^ANC-/.test(f.fireteamid) ? 'Ancillary Support' : 'Fire Team'}: ${one(f.fireteamname)}`), team.name);
    named += heads.length;
    let at = 0;
    for (const text of [team.composition!, ...shown.map((f) => team.fireteams!.find((x) => x.id === f.fireteamid)!.composition!)]) {
      const found = box.indexOf(draw(RulesText, { text }), at);
      assert.ok(found >= at, `${team.name}: ${text.slice(0, 40)}`);
      at = found + 1;
    }
  });
  assert.ok(named > 40, `${named} fire teams named`);
  for (const team of packs.flatMap((p) => p.teams)) assert.doesNotMatch(draw(Composition, { team }), /Fire Team:|Ancillary Support:/, team.name);
});

test('kt21 shapes: one line with the four, read out in words, which leads to the rule on the Rules page', () => {
  const line = (isNew: boolean) => {
    Object.assign(globalThis, { window: { KT21Pages: { isNew: () => isNew } } });
    try { return parse(draw(ShapeLegend, {})); } finally { delete (globalThis as { window?: unknown }).window; }
  };
  const [link] = all(line(true), isTag('a'));
  assert.match(words(link), /^Distances /);
  assert.deepEqual(all(link, (e) => e.tag === 'span' && !has(e, 'rsym')).map(words), ['[TRI] 1"', '[CIRCLE] 2"', '[SQUARE] 3"', '[PENT] 6"']);
  assert.equal(link.attrs['aria-label'], 'Distances: triangle 1", circle 2", square 3", pentagon 6"');
  assert.equal(link.attrs.href, '#kt21/rules/distances');
  assert.ok(findRule(KT21_RULES, 'distances'), 'the rule is there');
  // Whoever chose the old pages gets the old Rules page
  assert.equal(all(line(false), isTag('a'))[0].attrs.href, '../rules.html#distances');
  // Only on a page of Kill Team 2021, under the tabs. The screen itself cannot be drawn here: it waits for its data
  const screen = read('../src/ui/screens/Factions.tsx');
  assert.equal(screen.split('\n').filter((l) => l.trim() === '<Operatives').length, 1, 'the screen hands its cards to Operatives');
  assert.deepEqual(screen.split('\n').filter((l) => l.includes('<ShapeLegend')).map((l) => l.trim()), ["{edition === 'kt21' && <ShapeLegend />}"]);
});
