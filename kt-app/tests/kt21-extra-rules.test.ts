// Kill Team 2021's six extra sections are off until ticked (Lawrence, 24 December 2026): which they are, what a search says about them,
// and that the Rules pages of the other two editions are drawn as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { addOnOf, findRule, hiddenMatches } from '../src/rulesets/book.ts';
import { KT18_RULES } from '../src/rulesets/kt18/rules.ts';
import { KT21_EXTRAS, KT21_RULES } from '../src/rulesets/kt21/rules.ts';
import { KT24_RULES } from '../src/rulesets/kt24/rules.ts';

const SIX = ['sentries', 'killzone-register', 'jungle', 'spec-ops', 'allied-games', 'house-rules'];
const NONE: ReadonlySet<string> = new Set();

// What the page needs of a browser to be drawn once
const kept = new Map<string, string>();
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false }),
  history: { state: null },
  window: { KT21Pages: { isNew: () => true, onTrial: () => false, choose: () => undefined } },
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
});
const { RulesScreen } = await load<{ RulesScreen: unknown }>('ui/screens/Rules.tsx');
const page = (edition: string, stored: Record<string, string> = {}) => {
  kept.clear();
  for (const [k, v] of Object.entries(stored)) kept.set(k, v);
  const html = draw(RulesScreen, { edition });
  return {
    html,
    contents: [...html.matchAll(/class="rtoc-link"[^>]*href="#\w+\/rules\/([a-z0-9-]+)"/g)].map((m) => m[1]),
    hidden: [...html.matchAll(/<details id="rule-([a-z0-9-]+)" hidden=""/g)].map((m) => m[1]),
    boxes: [...html.matchAll(/<span class="rules-itd-toggle" title="[^"]*"><label[^>]*><input type="checkbox"( checked="")?\/> ([^<]+)<\/label>/g)].map((m) => `${m[2]}${m[1] ? ' (on)' : ''}`),
    extras: /<details class="rules-extras[^>]*>(.*?)<\/details>/.exec(html)?.[1],
  };
};

test('kt21 extra rules: the six sections that start off, each an add-on with the id of its section', () => {
  assert.deepEqual(KT21_EXTRAS, SIX);
  assert.deepEqual(KT21_RULES.addOns[0], { id: 'itd', label: 'Into the Dark rules', badge: 'ITD', hint: 'Show the Into the Dark (Gallowdark) rules' });
  assert.deepEqual(KT21_RULES.addOns.slice(1).map((a) => a.id), SIX);
  for (const a of KT21_RULES.addOns.slice(1)) {
    const section = KT21_RULES.sections.find((s) => s.id === a.id);
    assert.ok(section, a.id);
    assert.deepEqual(a, { id: a.id, label: section.title, hint: section.hint, startsOff: true }, a.id);
    assert.equal(section.addOn, a.id);
    // Every address of the section and of its rules switches it on (reveal in Rules.tsx asks addOnOf)
    for (const key of [section.id, ...section.items.map((i) => i.key)]) assert.equal(addOnOf(findRule(KT21_RULES, key)!), a.id, key);
    for (const i of section.items) assert.ok(!i.addOn && !i.extra, i.key);
  }
  // Matched play and the killzones of the boxes are always shown; Into the Dark keeps its own box
  const others = KT21_RULES.sections.filter((s) => !SIX.includes(s.id));
  assert.deepEqual(others.filter((s) => s.addOn).map((s) => `${s.id} ${s.addOn}`), ['into-the-dark itd']);
  assert.equal(others.length, 14);
  assert.equal(KT21_RULES.sections.filter((s) => SIX.includes(s.id)).flatMap((s) => s.items).length, 33);
});

test('kt18 and kt24 rules: no add-on starts off, and each has its badge', () => {
  assert.deepEqual(KT18_RULES.addOns, [
    { id: 'elites', label: 'Elites rules', badge: 'Elites', hint: 'Show the rules of Kill Team: Elites' },
    { id: 'commanders', label: 'Commanders rules', badge: 'Cmd', hint: 'Show the rules of Kill Team: Commanders' },
    { id: 'arena', label: 'Arena rules', badge: 'Arena', hint: 'Show the rules of Kill Team: Arena' },
  ]);
  assert.deepEqual(KT24_RULES.addOns, [{ id: 'cq', label: 'Close quarters rules', badge: 'CQ', hint: 'Show the rules for Gallowdark and Tomb World' }]);
});

test('kt21 extra rules: a search says what it would find in a section that is off', () => {
  const said = (q: string, on: string[] = []) => hiddenMatches(KT21_RULES, q.split(' ').filter(Boolean), new Set(on)).map((h) => `${h.addOn.id} ${h.found}`);
  assert.deepEqual(said(''), []);
  assert.deepEqual(said('jungle'), ['jungle 6'], 'the title names the whole section');
  assert.deepEqual(said('jungle', ['jungle']), []);
  assert.deepEqual(said('sentry'), ['sentries 2']);
  assert.deepEqual(said('painting'), ['house-rules 1']);
  assert.deepEqual(said('xp'), ['spec-ops 2']);
  assert.deepEqual(said('zzz'), []);
  assert.deepEqual(said('the', SIX), []);
  assert.deepEqual(said('vp'), ['sentries 2', 'spec-ops 1', 'allied-games 1', 'house-rules 1'], 'in the order of the page');
  // Into the Dark, switched off, is not spoken of: its box works as before
  assert.deepEqual(said('hatchway'), []);
  for (const book of [KT18_RULES, KT24_RULES]) assert.deepEqual(hiddenMatches(book, ['the'], NONE), []);
});

test('kt21 rules page: with nothing stored the six are hidden, under one folded line', () => {
  const p = page('kt21');
  assert.deepEqual(p.hidden, SIX);
  assert.equal(p.contents.length, 14);
  assert.ok(!p.contents.some((id) => SIX.includes(id)));
  assert.deepEqual(p.boxes, ['Into the Dark rules (on)']);
  assert.ok(p.extras);
  assert.match(p.extras, /^<summary>Extra rules <span class="greytext">\(0 of 6 shown\)<\/span><\/summary>/);
  assert.equal(p.extras.split('<input type="checkbox"/>').length - 1, 6);
  assert.ok(!p.extras.includes('checked'));
  assert.ok(!p.extras.includes('Go to it'));
  for (const s of KT21_RULES.sections.filter((x) => SIX.includes(x.id))) assert.ok(p.extras.includes(`/> ${s.title}</label> <span class="small greytext">${s.hint}</span>`), s.id);
  assert.match(p.html, /The parts marked <span><span class="rbadge-itd">ITD<\/span><\/span> can be switched off above\./);
  assert.equal(p.html.split('class="rbadge-itd"').length - 1, 14, 'no section or rule gets a new badge');
});

test('kt21 rules page: each of the six is shown when its own key says 1, and only then', () => {
  for (const id of SIX) {
    const p = page('kt21', { [`kt-app.rules.kt21.${id}`]: '1' });
    assert.deepEqual(p.hidden, SIX.filter((x) => x !== id), id);
    assert.ok(p.contents.includes(id), id);
    assert.match(p.extras ?? '', /\(1 of 6 shown\)/, id);
    assert.equal((p.extras ?? '').split('checked=""').length - 1, 1, id);
    assert.deepEqual([...(p.extras ?? '').matchAll(/<a href="([^"]*)">Go to it<\/a>/g)].map((m) => m[1]), [`#kt21/rules/${id}`], id);
  }
  assert.deepEqual(page('kt21', Object.fromEntries(SIX.map((id) => [`kt-app.rules.kt21.${id}`, '1']))).hidden, []);
  assert.deepEqual(page('kt21', Object.fromEntries(SIX.map((id) => [`kt-app.rules.kt21.${id}`, '0']))).hidden, SIX);
  // The Into the Dark box and the old page's switch do not reach them
  assert.deepEqual(page('kt21', { 'kt-app.rules.kt21.itd': '1', 'ktdash21.rules.itd': '1' }).hidden, SIX);
  assert.deepEqual(page('kt21', { 'kt-app.rules.kt21.itd': '0' }).hidden, ['into-the-dark', ...SIX.slice(0, 1), ...SIX.slice(1)].sort((a, b) => KT21_RULES.sections.findIndex((s) => s.id === a) - KT21_RULES.sections.findIndex((s) => s.id === b)));
});

test('kt18 and kt24 rules pages: their boxes beside the search as before, and no "Extra rules"', () => {
  const kt18 = page('kt18');
  assert.deepEqual(kt18.boxes, ['Elites rules (on)', 'Commanders rules (on)', 'Arena rules (on)']);
  assert.deepEqual([kt18.hidden, kt18.contents.length, kt18.extras], [[], 24, undefined]);
  assert.match(kt18.html, /The parts marked <span><span class="rbadge-itd">Elites<\/span><\/span><span>, <span class="rbadge-itd">Cmd<\/span><\/span><span> or <span class="rbadge-itd">Arena<\/span><\/span> can be switched off above\./);
  const kt24 = page('kt24');
  assert.deepEqual(kt24.boxes, ['Close quarters rules (on)']);
  assert.deepEqual([kt24.hidden, kt24.contents.length, kt24.extras], [[], 20, undefined]);
  assert.deepEqual(page('kt18', { 'kt-app.rules.kt18.arena': '0' }).boxes, ['Elites rules (on)', 'Commanders rules (on)', 'Arena rules']);
  for (const e of ['kt18', 'kt24']) assert.ok(!page(e).html.includes('rules-hidden'), e);
});

test('rules page: a link or a search shows a hidden part for the visit and stores nothing; only a tick is kept', async () => {
  const { readFileSync } = await import('node:fs');
  const screen = readFileSync(new URL('../src/ui/screens/Rules.tsx', import.meta.url), 'utf8');
  // setAddOn(id, show, keep): reveal and the search's button pass keep = false, the boxes go through toggleAddOn, which keeps
  assert.match(screen, /for \(const a of \[hit\.section\.addOn, addOnOf\(hit\)\]\) if \(a && !addOns\.has\(a\)\) setAddOn\(a, true, false\);/);
  assert.deepEqual([...screen.matchAll(/setAddOn\(([^)]*)\)/g)].map((m) => m[1]), ['a, true, false', 'a, on', 'a.id, true, false']);
  assert.deepEqual([...screen.matchAll(/onChange=\{\(on\) => (\w+)\(/g)].map((m) => m[1]), ['toggleAddOn', 'toggleAddOn']);
  assert.equal(screen.split('showAddOn(').length - 1, 1, 'written in one place: useAddOns');
});
