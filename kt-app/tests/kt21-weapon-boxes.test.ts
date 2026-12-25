// The box behind a weapon's special rules on the old Kill Team 2021 cards ($scope.initwepsr in js/app.js): its sentences are its own,
// so the rules corrected on the Rules page (js/rules.js) are held here too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

interface Scope { wepsr: { rules: { rulename: string; ruletext: string }[] }; initwepsr(edition: string, weapon: object, profile: { SR: string }): void }

/** The page's controller, with AngularJS, jQuery and the store replaced by something that accepts any call. */
function controllerScope(): Scope {
  const noop = () => { /* nothing to do */ };
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  const module = { controller: (_: string, fn: (...args: unknown[]) => void) => { controller = fn; return chain; } };
  const win: Record<string, unknown> = {
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, console, setTimeout: noop, clearTimeout: noop, setInterval: noop, Promise, URL,
    URLSearchParams, addEventListener: noop, angular: { module: () => module }, $: chain, toast: noop, GetQS: () => null, navigator: {},
    location: { search: '', href: 'http://localhost/killteam.html', pathname: '/killteam.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  win.window = win;
  win.self = win;
  vm.createContext(win);
  vm.runInContext(read('js/app.js'), win);
  const scope = {} as Scope;
  controller!(scope, {}, { get: () => ({ then: () => ({ catch: noop }) }) });
  return scope;
}

const scope = controllerScope();
/** What the box says for the rules of one profile: name and sentence, with a shape as its inches. */
function box(edition: string, SR: string): string[] {
  scope.initwepsr(edition, {}, { SR });
  return [...scope.wepsr.rules].map((r) => `${r.rulename}: ${r.ruletext}`.replace(/<svg.*?<title>(\d)\D.*?<\/svg>/gi, '$1"').replace(/\s+/g, ' '));
}
/** A shape as the page puts it into a card. */
const CIRCLE = "<svg class='ktsym' viewBox='0 0 24 24'><title>2″</title><circle cx='12' cy='12' r='9'/></svg>";

test('kt21 weapon boxes: Barrage and Limited say what the Core Rules say (PDF page 143)', () => {
  const [barrage] = box('kt21', 'Barrage');
  assert.equal(barrage, "Barrage: The target can retain its automatic success for cover only if terrain hides any part of its base from directly above. Valid targets are chosen as usual.");
  for (const spelled of ['Lim', 'Limited', 'Lim \t\t']) {
    const [limited] = box('kt21', spelled);
    assert.equal(limited, "Limited: Can only be used once per battle, in one action. Extra attacks from a special rule of the weapon (e.g. Blast) are part of that use. A rule that repeats the attack can use it again; a second Shoot or Fight action can't, unless a card gives the weapon more uses.", spelled);
  }
  // Right before WP-62 already: they must stay
  assert.match(box('kt21', 'AP1')[0], /Multiple APs do not stack/);
  assert.match(box('kt21', 'Stun')[0], /First critical strike .*Second critical strike /);
});

test('kt21 weapon boxes: Torrent reads the same in both spellings, without a stray "rent"', () => {
  const [short, full] = [box('kt21', `Tor ${CIRCLE}`)[0], box('kt21', `Torrent ${CIRCLE}`)[0]];
  assert.match(short, /^Torrent 2": /);
  assert.equal(full, short);
});

test('weapon boxes: the Kill Team 2024 words in the same function are untouched', () => {
  assert.deepEqual(box('kt24', 'Lim2'), ['Limited 2: After an operative uses this weapon 2 times, they no longer have it. If it is used multiple times in one action (e.g. Blast) treat this as one use.']);
  assert.match(box('kt24', 'Lim')[0], /^Limited 1: After an operative uses this weapon 1 times, /);
  assert.match(box('kt24', 'Tor2"')[0], /^Torrent 2": .* within 2" of the original target\.$/);
});
