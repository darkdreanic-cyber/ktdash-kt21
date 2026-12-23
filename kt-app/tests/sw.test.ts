// The offline cache name has to change when a cached file does, or installed phones keep the old copy.
// Uses a small made-up site in a temporary folder: the committed sw.js is out of date on a work branch, so it isn't checked here.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { computeSw } from '../scripts/site-sw.ts';

const made: string[] = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function site(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'ktdash-sw-'));
  made.push(root);
  const all = {
    'sw.js': "var CACHE = 'ktdash21-000000000000';\nvar CORE = [\n \"index.html\",\n \"js/app.js\"\n];\n",
    'index.html': '<script src="js/app.js"></script>',
    'js/app.js': 'var a = 1;',
    'app/index.html': '<p>app</p>',
    'data/index.json': '{}',
    ...files,
  };
  for (const [name, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

test('the same files give the same cache name, and nothing is written', () => {
  const root = site();
  const before = readFileSync(join(root, 'sw.js'), 'utf8');
  const first = computeSw(root);
  assert.deepEqual(computeSw(root), first);
  assert.match(first.cache, /^ktdash21-[0-9a-f]{12}$/);
  assert.deepEqual(first.core, ['app/index.html', 'data/index.json', 'index.html', 'js/app.js']);
  assert.equal(readFileSync(join(root, 'sw.js'), 'utf8'), before);
});

test('one changed file in the list gives a new cache name', () => {
  const root = site();
  const before = computeSw(root).cache;
  writeFileSync(join(root, 'js/app.js'), 'var a = 1; ');
  assert.notEqual(computeSw(root).cache, before);
});

test('a page that uses a file missing from the list stops the build', () => {
  for (const file of ['js/new.js', 'css/new.css', 'vendor/new.js', 'data/new.js']) {
    const root = site({ 'index.html': `<script src="${file}"></script>` });
    assert.throws(() => computeSw(root), new RegExp(`index\\.html uses ${file.replaceAll('.', '\\.')}`));
  }
});
