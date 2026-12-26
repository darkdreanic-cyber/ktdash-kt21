// Kill Team 2021's six extra sections are off until ticked, and Into the Dark, which is on, has its tick in the same folded line
// (Lawrence, 24 December 2026): which they are, what a search says about them, and that the Rules pages of the other two editions are
// drawn with their ticks in that line too (M68), all on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { addOnOf, findRule, foundIn, hiddenMatches } from '../src/rulesets/book.ts';
import { KT18_RULES } from '../src/rulesets/kt18/rules.ts';
import { KT21_EXTRAS, KT21_RULES } from '../src/rulesets/kt21/rules.ts';
import { KT24_RULES } from '../src/rulesets/kt24/rules.ts';

const SIX = ['sentries', 'killzone-register', 'jungle', 'spec-ops', 'allied-games', 'house-rules'];
const SEVEN = ['itd', ...SIX];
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
    // The ticks in the folded line, in order: the words of those that are on
    ticks: [...(/<details class="rules-extras[^>]*>(.*?)<\/details>/.exec(html)?.[1] ?? '').matchAll(/<li><label[^>]*><input type="checkbox"( checked="")?\/> ([^<]+)<\/label>/g)].map((m) => `${m[2]}${m[1] ? ' (on)' : ''}`),
  };
};

test('kt21 extra rules: the six sections that start off, each an add-on with the id of its section', () => {
  assert.deepEqual(KT21_EXTRAS, SIX);
  // Its tick stands with theirs, but it must not start off: whoever never chose would lose it
  assert.deepEqual(KT21_RULES.addOns[0], { id: 'itd', label: 'Into the Dark rules', badge: 'ITD', hint: 'What changes in the Gallowdark killzone', underExtras: true });
  assert.deepEqual(KT21_RULES.addOns.slice(1).map((a) => a.id), SIX);
  for (const a of KT21_RULES.addOns.slice(1)) {
    const section = KT21_RULES.sections.find((s) => s.id === a.id);
    assert.ok(section, a.id);
    assert.deepEqual(a, { id: a.id, label: section.title, hint: section.hint, underExtras: true, startsOff: true }, a.id);
    assert.equal(section.addOn, a.id);
    // Every address of the section and of its rules switches it on (reveal in Rules.tsx asks addOnOf)
    for (const key of [section.id, ...section.items.map((i) => i.key)]) assert.equal(addOnOf(findRule(KT21_RULES, key)!), a.id, key);
    for (const i of section.items) assert.ok(!i.addOn && !i.extra, i.key);
  }
  // Matched play and the killzones of the boxes are always shown; Into the Dark is on until unticked
  const others = KT21_RULES.sections.filter((s) => !SIX.includes(s.id));
  assert.deepEqual(others.filter((s) => s.addOn).map((s) => `${s.id} ${s.addOn}`), ['into-the-dark itd']);
  assert.equal(others.length, 14);
  assert.equal(KT21_RULES.sections.filter((s) => SIX.includes(s.id)).flatMap((s) => s.items).length, 33);
});

test('kt18 and kt24 rules: no add-on starts off, each has its badge, and its tick stands under "Extra rules" (M68)', () => {
  assert.deepEqual(KT18_RULES.addOns, [
    { id: 'elites', label: 'Elites rules', badge: 'Elites', hint: 'Show the rules of Kill Team: Elites', underExtras: true },
    { id: 'commanders', label: 'Commanders rules', badge: 'Cmd', hint: 'Show the rules of Kill Team: Commanders', underExtras: true },
    { id: 'arena', label: 'Arena rules', badge: 'Arena', hint: 'Show the rules of Kill Team: Arena', underExtras: true },
  ]);
  assert.deepEqual(KT24_RULES.addOns, [{ id: 'cq', label: 'Close quarters rules', badge: 'CQ', hint: 'Show the rules for Gallowdark and Tomb World', underExtras: true }]);
});

test('kt21 extra rules: a search says what it would find in a section that is off', () => {
  const said = (q: string, on: string[] = []) => hiddenMatches(KT21_RULES, q.split(' ').filter(Boolean), new Set(['itd', ...on])).map((h) => `${h.addOn.id} ${h.found}`);
  assert.deepEqual(said(''), []);
  assert.deepEqual(said('jungle'), ['jungle 6'], 'the title names the whole section');
  assert.deepEqual(said('jungle', ['jungle']), []);
  assert.deepEqual(said('sentry'), ['sentries 2']);
  assert.deepEqual(said('painting'), ['house-rules 1']);
  assert.deepEqual(said('xp'), ['spec-ops 2']);
  assert.deepEqual(said('zzz'), []);
  assert.deepEqual(said('the', SIX), []);
  assert.deepEqual(said('vp'), ['sentries 2', 'spec-ops 1', 'allied-games 1', 'house-rules 1'], 'in the order of the page');
  // The other editions' ticks are folded away too, so a search names them when they are off, and only then
  const named = (book: typeof KT18_RULES, q: string, on: string[] = []) => hiddenMatches(book, [q], new Set(on)).map((h) => `${h.addOn.id} ${h.found} ${h.first}`);
  assert.deepEqual(named(KT18_RULES, 'commander'), ['elites 2 elites', 'commanders 8 tok-wound']);
  assert.deepEqual(named(KT24_RULES, 'hatchway'), ['cq 6 close-quarters']);
  assert.deepEqual([...named(KT18_RULES, 'the', ['elites', 'commanders', 'arena']), ...named(KT24_RULES, 'the', ['cq'])], []);
});

test('kt21 extra rules: a search names Into the Dark when it is off, with the rules it adds anywhere on the page', () => {
  const six = new Set(SIX);
  const said = (q: string, on: ReadonlySet<string> = six) => hiddenMatches(KT21_RULES, q.split(' '), on).map((h) => `${h.addOn.id} ${h.found} ${h.first}`);
  const shown = (q: string, on: ReadonlySet<string>) => KT21_RULES.sections.flatMap((s) => foundIn(s, q.split(' '), on)).length;
  assert.equal(shown('hatchway', six), 0, 'found nowhere else');
  assert.deepEqual(said('hatchway'), ['itd 5 action-hatchway-fight'], 'single rules of other sections, the first of them to go to');
  assert.deepEqual(said('into the dark'), ['itd 7 into-the-dark'], 'its whole section, by its title');
  assert.deepEqual(said('hatchway', new Set(SEVEN)), []);
  assert.deepEqual(said('jungle', NONE), ['jungle 6 jungle'], 'only what has the words');
  // Barricades is a rule of the core rules: only the part that Into the Dark adds to it has these words
  const barricades = findRule(KT21_RULES, 'step-barricades')!.item!;
  assert.ok(!barricades.addOn && barricades.extra?.addOn === 'itd');
  const { section } = findRule(KT21_RULES, 'step-barricades')!;
  assert.ok(!foundIn(section, ['access', 'territory'], six).includes(barricades));
  assert.ok(foundIn(section, ['access', 'territory'], new Set(SEVEN)).includes(barricades));
  assert.equal(said('access territory')[0].split(' ')[2], 'step-barricades');
  // The number is always how many more rules the search shows once it is on
  const all = new Set(SEVEN);
  for (const q of ['hatchway', 'hatch', 'guard', 'wall', 'dark', 'cover', 'barricade', 'blast', 'c', 'the', 'zzz']) {
    const n = hiddenMatches(KT21_RULES, [q], six).find((h) => h.addOn.id === 'itd')?.found ?? 0;
    assert.equal(n, shown(q, all) - shown(q, six), q);
  }
});

test('kt21 rules page: with nothing stored the six are hidden, under one folded line', () => {
  const p = page('kt21');
  assert.deepEqual(p.hidden, SIX);
  assert.equal(p.contents.length, 14);
  assert.ok(!p.contents.some((id) => SIX.includes(id)));
  assert.deepEqual(p.boxes, [], 'every tick for a set of rules is in one place');
  assert.ok(p.extras);
  assert.match(p.extras, /^<summary>Extra rules <span class="greytext">\(1 of 7 shown\)<\/span><\/summary>/);
  assert.deepEqual(p.ticks, ['Into the Dark rules (on)', ...SIX.map((id) => KT21_RULES.sections.find((s) => s.id === id)!.title)]);
  assert.deepEqual([...p.extras.matchAll(/<a href="([^"]*)">Go to it<\/a>/g)].map((m) => m[1]), ['#kt21/rules/into-the-dark']);
  for (const s of KT21_RULES.sections.filter((x) => SIX.includes(x.id))) assert.ok(p.extras.includes(`/> ${s.title}</label> <span class="small greytext">${s.hint}</span>`), s.id);
  assert.ok(p.extras.includes('untick it to take it off. Into the Dark is on until you untick it. What a link'), 'M68');
  assert.match(p.html, /The parts marked <span><span class="rbadge-itd">ITD<\/span><\/span> can be switched off under &quot;Extra rules&quot;\./);
  assert.equal(p.html.split('class="rbadge-itd"').length - 1, 15, 'no section or rule gets a new badge (the last was the close-quarters line of step-scouting, WP-77)');
});

test('kt21 rules page: each of the six is shown when its own key says 1, and only then', () => {
  for (const id of SIX) {
    const p = page('kt21', { [`kt-app.rules.kt21.${id}`]: '1' });
    assert.deepEqual(p.hidden, SIX.filter((x) => x !== id), id);
    assert.ok(p.contents.includes(id), id);
    assert.match(p.extras ?? '', /\(2 of 7 shown\)/, id);
    assert.deepEqual(p.ticks.map((x) => x.endsWith(' (on)')), SEVEN.map((x) => x === 'itd' || x === id), id);
    assert.deepEqual([...(p.extras ?? '').matchAll(/<a href="([^"]*)">Go to it<\/a>/g)].map((m) => m[1]), ['#kt21/rules/into-the-dark', `#kt21/rules/${id}`], id);
  }
  assert.deepEqual(page('kt21', Object.fromEntries(SIX.map((id) => [`kt-app.rules.kt21.${id}`, '1']))).hidden, []);
  assert.deepEqual(page('kt21', Object.fromEntries(SIX.map((id) => [`kt-app.rules.kt21.${id}`, '0']))).hidden, SIX);
  // The Into the Dark tick and the old page's switch do not reach them
  assert.deepEqual(page('kt21', { 'kt-app.rules.kt21.itd': '1', 'ktdash21.rules.itd': '1' }).hidden, SIX);
});

test('kt21 rules page: Into the Dark is on until its own key, or without one the old page\'s, says 0', () => {
  const OWN = 'kt-app.rules.kt21.itd', OLD = 'ktdash21.rules.itd';
  const cases: [Record<string, string>, boolean][] = [
    [{}, true], [{ [OWN]: '1' }, true], [{ [OWN]: '0' }, false], [{ [OLD]: '1' }, true], [{ [OLD]: '0' }, false], [{ [OWN]: '1', [OLD]: '0' }, true], [{ [OWN]: '0', [OLD]: '1' }, false],
  ];
  for (const [stored, on] of cases) {
    const p = page('kt21', stored), what = JSON.stringify(stored);
    assert.deepEqual(p.hidden, on ? SIX : ['into-the-dark', ...SIX], what);
    assert.equal(p.ticks[0], on ? 'Into the Dark rules (on)' : 'Into the Dark rules', what);
    assert.ok(p.extras?.includes(on ? '(1 of 7 shown)' : '(0 of 7 shown)'), what);
    assert.equal(p.extras?.includes('Go to it'), on, what);
    assert.equal(p.html.includes('id="rule-action-hatchway-fight"'), on, what); // a single rule of another section
    assert.deepEqual(Object.fromEntries(kept), stored, 'nothing is written by looking');
  }
});

test('kt18 and kt24 rules pages: their ticks stand where Kill Team 2021 has them, all on, and each keeps its own key (M68)', () => {
  const kt18 = page('kt18'), kt24 = page('kt24');
  assert.deepEqual([kt18.boxes, kt24.boxes], [[], []], 'none is left beside the search');
  assert.deepEqual(kt18.ticks, ['Elites rules (on)', 'Commanders rules (on)', 'Arena rules (on)']);
  assert.deepEqual(kt24.ticks, ['Close quarters rules (on)']);
  assert.match(kt18.extras ?? '', /\(3 of 3 shown\)/);
  assert.match(kt24.extras ?? '', /\(1 of 1 shown\)/);
  // Each says in the line that its sets are on from the start, behind the words all three editions share (M93)
  assert.ok(kt18.extras?.includes('Not needed for a first game. Tick one to add it to this page, untick it to take it off. All of these are on until you untick them. What a link'), 'kt18');
  assert.ok(kt24.extras?.includes('Not needed for a first game. Tick one to add it to this page, untick it to take it off. This is on until you untick it. What a link'), 'kt24');
  assert.deepEqual([kt18.hidden, kt18.contents.length, kt24.hidden, kt24.contents.length], [[], 24, [], 20]);
  assert.match(kt18.html, /The parts marked <span><span class="rbadge-itd">Elites<\/span><\/span><span>, <span class="rbadge-itd">Cmd<\/span><\/span><span> or <span class="rbadge-itd">Arena<\/span><\/span> can be switched off under &quot;Extra rules&quot;\./);
  // What a visitor ticked or unticked before is read from the same key as before, and looking writes nothing
  for (const [e, id, label] of [['kt18', 'elites', 'Elites rules'], ['kt18', 'commanders', 'Commanders rules'], ['kt18', 'arena', 'Arena rules'], ['kt24', 'cq', 'Close quarters rules']]) {
    for (const [value, on] of [['0', false], ['1', true]] as const) {
      const stored = { [`kt-app.rules.${e}.${id}`]: value }, p = page(e, stored);
      assert.deepEqual(p.ticks.filter((t) => t.startsWith(label)), [on ? `${label} (on)` : label], `${e} ${id} ${value}`);
      assert.equal(p.ticks.filter((t) => !t.endsWith(' (on)')).length, on ? 0 : 1, `${e} ${id} ${value}`);
      assert.deepEqual(Object.fromEntries(kept), stored);
    }
  }
  for (const p of [kt18, kt24]) assert.ok(!p.html.includes('rules-hidden') && !p.html.includes('Into the Dark is on'));
});

test('rules page: a link or a search shows a hidden part for the visit and stores nothing; only a tick is kept', async () => {
  const { readFileSync } = await import('node:fs');
  const screen = readFileSync(new URL('../src/ui/screens/Rules.tsx', import.meta.url), 'utf8');
  // setAddOn(id, show, keep): reveal and the search's button pass keep = false, the boxes go through toggleAddOn, which keeps
  assert.match(screen, /for \(const a of \[hit\.section\.addOn, addOnOf\(hit\)\]\) if \(a && !addOns\.has\(a\)\) setAddOn\(a, true, false\);/);
  assert.deepEqual([...screen.matchAll(/setAddOn\(([^)]*)\)/g)].map((m) => m[1]), ['addOn.id, true, false', 'a, true, false', 'a, on']);
  assert.deepEqual([...screen.matchAll(/onChange=\{\(on\) => (\w+)\(/g)].map((m) => m[1]), ['toggleAddOn', 'toggleAddOn']);
  assert.equal(screen.split('showAddOn(').length - 1, 1, 'written in one place: useAddOns');
  assert.match(screen, /const set = \(id: string, show: boolean, keep = true\) => \{[^}]*\n    if \(keep\) showAddOn\(edition, id, show\);\n  \};/, 'a tick is stored');
  // The notice is drawn, each of its buttons goes to what it found, and "Nothing found" alone is not said beside it
  assert.match(screen, /\{hidden\.length > 0 && \(\s*<div className="rules-hidden /);
  assert.match(screen, /\{hidden\.map\(\(h\) => <Button [^>]*onClick=\{\(\) => showHidden\(h\)\}>\{h\.addOn\.label\} \(\{h\.found\}\)<\/Button>\)\}/);
  assert.match(screen, /const showHidden = [^\n]*\n    const hit = findRule\(book, first\);\n[^\n]*\n    if \(hit\) setFolded\(\(c\) => without\(c, hit\.section\.id\)\);\n    setSpot\(\{ key: first \}\);/);
  assert.ok(screen.includes("hidden.length ? 'Nothing found in the rules shown' : 'Nothing found'"));
  // Unticked while the address names one of its rules: the address goes back to the page, or a reload would switch it on again
  assert.match(screen, /setAddOn\(a, on\);\n    const hit = !on && id \? findRule\(book, id\) : undefined;\n    if \(hit && addOnOf\(hit\) === a\) go\(\{ edition, page: 'rules' \}, true\);/);
});
