// The words a visitor reads have the one sign … and never three dots (WP-133). The old pages keep theirs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);

test('the sign … stands where three dots would', () => {
  const files = readdirSync(SRC, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => /^(App\.tsx$|(ui|rulesets)\/.*\.tsx?$)/.test(f));
  assert.ok(files.length >= 60, `only ${files.length} files were read: has a folder moved?`);
  const dots = files.flatMap((f) => readFileSync(new URL(f, SRC), 'utf8').split('\n').flatMap((line, i) => {
    const code = /^\s*(\/\/|\/?\*)/.test(line) ? '' : line.replace(/\s\/\/ .*$/, ''); // comments may have them
    return /\w\.\.\.(?=['"`<:])/.test(code) ? [`${f}:${i + 1}`] : [];
  }));
  assert.deepEqual(dots, [], 'write … (one sign) for three dots in words a visitor reads');
});
