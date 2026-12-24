// For WP-55: put test S8 at the end of kt-app/tests/paint-surface.test.ts (it needs the createHash import), or keep this file in kt-app/tests/.
// S1 to S7 do not see two paints that swap their numbers. This one sees any change to any number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SURFACE_NUMBERS } from '../src/data/paints/surface-numbers.ts';

/** sha256 of the text SURFACE_NUMBERS (of the text, not of the file: its heading may change). */
const PINNED = 'bd6aaa83f9d4c827846dfbc12dc8574c7527a1e84890ba84306dc25b444e9c7c';

test('S8 the numbers are the ones the script wrote', () => {
  const now = createHash('sha256').update(SURFACE_NUMBERS).digest('hex');
  assert.equal(now, PINNED, `surface-numbers.ts holds other numbers than when this mark was taken. If you did not mean to change them, put the file back. If a paint was corrected or measured again, run scripts/import/paint-surface.ts, read in git diff that only the paints you meant have moved, and then set PINNED to ${now}`);
});
