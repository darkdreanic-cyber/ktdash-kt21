// The old Kill Team 2021 pages also serve devices that stop at iOS 12. What a browser of that age lacks must not stand unasked in their scripts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f: string) => readFileSync(new URL(f, root), 'utf8');
/** The site's own scripts that a root page loads. Libraries (*.min.js) are left out: jQuery has a method of its own called replaceAll. */
const scripts = [...new Set(readdirSync(root).filter((f) => f.endsWith('.html')).flatMap((f) => [...read(f).matchAll(/<script[^>]+src="((?:js|data)\/[^"?]+\.js)/g)].map((m) => m[1]!)))].filter((f) => !f.endsWith('.min.js') && existsSync(new URL(f, root)));

test('old devices: no script of the old pages uses replaceAll, which browsers before iOS 13.4 lack', () => {
  assert.ok(scripts.includes('js/app.js') && scripts.length >= 5, `only ${scripts.length} scripts found`);
  const pages = readdirSync(root).filter((f) => f.endsWith('.html')); // for the scripts that stand in a page itself
  assert.deepEqual([...scripts, ...pages].filter((f) => /\breplaceAll\b/.test(read(f))), [], 'My Rosters would load for ever on such a device: use split(a).join(b)');
});

test('old devices: the signs for distances are still put into every text, each time they occur', () => {
  const app = read('js/app.js');
  const from = app.indexOf('$scope.PlaceHolders = {'), to = app.indexOf('$scope.RevPlaceHolders = {');
  const fn = /\$scope\.replacePlaceholders = function\(input\) \{[\s\S]*?return input;\s*\}/.exec(app)?.[0] ?? '';
  assert.ok(from > 0 && to > from && fn, 'the list of signs or its function is not where it was');
  const $scope = vm.runInNewContext(`delete String.prototype.replaceAll; var $scope = {}; ${app.slice(from, to)}; ${fn}; $scope`) as { PlaceHolders: Record<string, string>; replacePlaceholders(s: string): string };
  const keys = Object.keys($scope.PlaceHolders);
  assert.deepEqual(keys.join(), '[TRI],[CIRCLE],[SQUARE],[PENT]');
  const text = `a [PENT] ${keys.join(' and ')} b ${keys.join('')} [OTHER]`;
  let wanted = text;
  for (const k of keys) wanted = wanted.replaceAll(k, () => $scope.PlaceHolders[k]!);
  assert.equal($scope.replacePlaceholders(text), wanted);
});
