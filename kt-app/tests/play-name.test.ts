// The page a game is played on is called Play (M135, M136), on the old pages and in the app. "Dashboard" stays a word of the code:
// addresses, ids, file names and comments. The root pages say "tap", not "click" (M237). This test reads what a visitor can read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');
const under = (dir: string): string[] => readdirSync(new URL(dir, ROOT), { withFileTypes: true })
  .flatMap((f) => (f.isDirectory() ? under(`${dir}${f.name}/`) : [`${dir}${f.name}`]));
const OLD_WORDS = /\bDashboard\b|\bDeploy\b|\bwhen deployed\b|\bdashboard (?:defaults|if enabled)\b|resetting (?:the )?dashboard/;

/** What an old page shows: its text, and the names in title, alt and aria-label. */
function shown(html: string): string[] {
  const page = html.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '');
  return [...page.matchAll(/ (?:title|alt|aria-label|placeholder)="([^"]*)"/g)].map((m) => m[1])
    .concat(page.replace(/<[^>]*>/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean));
}
/** The strings and the text between tags of a source file, without its comments and the names in code. */
function said(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1').replace(/^import [^\n]*$/gm, '');
  return code.split('\n').filter((l) => OLD_WORDS.test(l.replace(/<DashboardScreen/g, '')));
}

test('play: no old page shows the words Dashboard, Deploy and click any more', () => {
  const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  assert.ok(pages.length >= 15, `${pages.length} pages`);
  for (const f of pages) assert.deepEqual(shown(read(f)).filter((l) => OLD_WORDS.test(l)), [], f);
  for (const f of pages) assert.deepEqual(shown(read(f)).filter((l) => /(?<!ng-)\bclick/i.test(l)), [], `${f}: tap, not click`);
  // What a script shows: messages, and the text of the old Rules page
  assert.deepEqual([...read('js/app.js').matchAll(/^(?!\s*\/\/).*\btoast\((.*)$/gm)].map((m) => m[1]).filter((l) => /dashboard/i.test(l)), []);
  assert.doesNotMatch(read('js/rules.js'), /\[Dashboard\|/);
});

test('play: the app does not say them either', () => {
  const files = under('kt-app/src/').filter((f) => /\.tsx?$/.test(f) && !f.includes('/data/'));
  assert.ok(files.length > 50, `${files.length} files`);
  for (const f of files) assert.deepEqual(said(read(f)), [], f);
});

test('play: the tile on Home, the button on a roster and the hint under the map have the words he agreed', () => {
  const home = read('kt-app/src/ui/screens/Home.tsx');
  assert.equal(home.split('Play a game: the app keeps the score and tracks each operative\'s wounds and turns.').length, 3, 'Kill Team 2021 and 2024');
  assert.equal(home.split('Play a game: the app keeps the score and tracks each model\'s wounds and turns.').length, 2, 'Kill Team 2018');
  assert.ok(read('index.html').includes('Play a game: the app keeps the score and tracks each operative\'s wounds and turns.'));
  assert.ok(read('maps.html').includes('Double-tap a token or ring to remove it.'));
  assert.ok(/If you don't open the site for a week,\s+Safari may delete what it has saved\./.test(read('about.html')));
});

// M302: the button says "Play" and is named in full; the menus keep the full words
test('play: the button on a roster says Play, the menus and the name of the button keep the full words', () => {
  const old = read('roster.html');
  assert.equal(old.split('</i> Play with this roster</a>').length, 2, 'the menu of a roster');
  assert.match(old, /<button type="button" [^>]*title="Play with this roster" aria-label="Play with this roster" ng-click="deploy\(myRoster\);"><i class="fas fa-dice fa-fw"><\/i> Play<\/button>/);
  const app = read('kt-app/src/ui/screens/Rosters.tsx');
  assert.equal(app.split("label: 'Play with this roster'").length, 3, 'the menu of a roster and of the list');
  assert.ok(app.includes('href={deploy} aria-label="Play with this roster"><Icon name="dice" /> Play</a>'));
  // What tells a visitor what to tap follows the button
  assert.ok(read('dashboard.html').includes('<a class="navloader" href="rosters.html">Build a roster</a> first, then tap <em>Play</em> on it.'));
  assert.ok(read('about.html').includes('<li>Tap <em>Play</em> to start a game: the page says what is still missing,'));
  assert.ok(read('about.html').includes('<li>On a roster, tap <em>Play</em>. The page <a href="dashboard.html">Play</a> opens:'));
});
