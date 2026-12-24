// Safari before iOS and iPadOS 16.4 has no lookbehind in patterns: one in a file makes it refuse the whole script.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('old Safari: no lookbehind in the app source or the old pages\' scripts', () => {
  for (const dir of ['../src', '../../js']) {
    const root = fileURLToPath(new URL(dir, import.meta.url));
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => join(root, f)).filter((f) => statSync(f).isFile());
    assert.ok(files.length > 10, `${dir}: ${files.length} files`);
    for (const file of files) {
      const found = readFileSync(file, 'utf8').match(/\(\?<[=!]/);
      assert.ok(!found, `${file} holds ${found?.[0]}`);
    }
  }
});
