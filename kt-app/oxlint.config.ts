import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  rules: {
    // One of several names taken apart in one go may change, then the line stays let
    'prefer-const': ['error', { destructuring: 'all' }],
    // A tap may start something that takes time: src/main.tsx tells the visitor when it fails
    'typescript/no-misused-promises': ['error', { checksVoidReturn: { attributes: false, properties: false } }],
    // It also reports assertions the types need, as in core/migrations.ts: its own fix does not compile
    'typescript/no-unnecessary-type-assertion': 'off',
    // For the React Compiler, which this app does not use; the places it names are meant
    'react/set-state-in-effect': 'off',
    // For the React Compiler, which this app does not use
    'react/immutability': 'off',
    // For the React Compiler, which this app does not use
    'react/preserve-manual-memoization': 'off',
    // For the React Compiler, which this app does not use
    'react/purity': 'off',
    // An apostrophe in a sentence is easier to read and to search for than &apos;
    'react/no-unescaped-entities': 'off',
    // Its remedy, iterator helpers, is missing in the oldest Safari the app has to run in
    'quality/no-array-filter-map': 'off',
    // Edition types meet in shared code, and tests build damaged records
    'quality/no-chained-type-assertions': 'off',
    // A matter of taste: spreading {} and null give the same
    'quality/no-conditional-empty-object-spread': 'off',
    // One test stands in for a table and has to pass every read on
    'quality/no-reflect-get': 'off',
    // Saved data and files come in as unknown on purpose, then core/migrations.ts checks them
    'quality/no-unknown-returns': 'off',
    // One import script names unknown Json, which says more
    'quality/no-unknown-type-aliases': 'off',
    // Records from storage and files are Record<string, unknown> until they are checked
    'quality/no-unsafe-dictionary-type': 'off',
    // Most of its places are where the types of the three editions meet or a test builds a record
    'typescript/no-unsafe-type-assertion': 'off',
    // Its places know more than the type says; each would need a branch that never runs
    'typescript/no-non-null-assertion': 'off',
    // It only moves the Error type from the parameter to a cast
    'typescript/use-unknown-in-catch-callback-variable': 'off',
    // instanceof is how our own error classes and page elements are told apart
    '@nkzw/no-instanceof': 'off',
    // The code writes short bodies on one line
    curly: 'off',
    // The code writes T[]
    'typescript/array-type': 'off',
    // verbatimModuleSyntax already sees to types, and the code writes them inline
    'import/consistent-type-specifier-style': 'off',
    // Small helpers stand beside the one place that uses them
    'unicorn/consistent-function-scoping': 'off',
    // replace with /g does the same
    'unicorn/prefer-string-replace-all': 'off',
    // A matter of taste
    'unicorn/numeric-separators-style': 'off',
    // The code writes e
    'unicorn/catch-error-name': 'off',
    // parseInt and Number.parseInt are the same function
    'unicorn/prefer-number-properties': 'off',
    // A matter of taste
    'unicorn/prefer-string-raw': 'off',
    // The lists are short
    'unicorn/prefer-set-has': 'off',
    // The JSON round trip is meant: it makes plain objects of what comes out of another script context
    'unicorn/prefer-structured-clone': 'off',
    // at() may give undefined, so every place would need a check that never fails
    'unicorn/prefer-at': 'off',
    // filter, then flatMap reads better in the one place
    'unicorn/prefer-array-flat-map': 'off',
    // fileURLToPath(import.meta.url) does the same
    'unicorn/prefer-import-meta-properties': 'off',
    // One push for each kind of damage keeps the list readable
    'unicorn/prefer-single-call': 'off',
    // \x1b is how a colour code is known
    'unicorn/no-hex-escape': 'off',
    // Copying a list before walking it is meant where the loop changes it, and the rule cannot tell
    'unicorn/no-useless-spread': 'off',
    // Stand-ins that get called with new, or read this, have to be functions
    'prefer-arrow-callback': 'off',
  },
  overrides: [
    {
      // test() of node:test gives a promise that nobody has to wait for
      files: ['**/*.{ts,tsx,js,mjs}'],
      rules: {
        'typescript/no-floating-promises': ['error', { allowForKnownSafeCalls: [{ from: 'package', package: 'node:test', name: ['test', 'describe', 'it', 'suite'] }] }],
      },
    },
    {
      // Scripts for a page: whoever runs one waits for the promise it ends with
      files: ['tools/check/*.js'],
      rules: {
        'typescript/no-floating-promises': 'off',
      },
    },
    {
      // Names and addresses are sorted there and lists are spread, and without types the rules cannot tell
      files: ['**/*.mjs'],
      rules: {
        'typescript/require-array-sort-compare': 'off',
        'typescript/no-misused-spread': 'off',
      },
    },
    {
      // The tests spread a list into an object on purpose, to damage it
      files: ['tests/**'],
      rules: {
        'typescript/no-misused-spread': 'off',
      },
    },
    {
      // The old site's data file has no types: these two files are where it gets them
      files: ['src/data/ktdash21.ts', 'scripts/import/maps.ts'],
      rules: {
        'typescript/no-explicit-any': 'off',
        'typescript/no-unsafe-assignment': 'off',
        'typescript/no-unsafe-call': 'off',
        'typescript/no-unsafe-member-access': 'off',
        'typescript/no-unsafe-return': 'off',
        'typescript/no-unsafe-argument': 'off',
      },
    },
    {
      // Tests read data files and old scripts that have no types
      files: ['tests/**'],
      rules: {
        'typescript/no-unsafe-call': 'off',
        'typescript/no-unsafe-return': 'off',
      },
    },
    {
      // Names and ids of saved records, or rows that begin with one, whose type is not known there; and the app's messages, which are texts
      files: ['src/data/oldRosters.ts', 'tests/kt21-old-rosters.test.ts', 'tests/painting-words.test.ts', 'tests/unsaved-game.test.ts'],
      rules: {
        'typescript/require-array-sort-compare': 'off',
      },
    },
    {
      // The guide's own listeners have to find the parts as they were drawn last
      files: ['src/ui/components/CarryOn.tsx'],
      rules: {
        'react/refs': 'off',
      },
    },
    {
      // The guide read last is looked up again when the address changes or a box closes, which it cannot name itself
      files: ['src/ui/screens/Painting.tsx'],
      rules: {
        'react/use-memo': 'off',
      },
    },
    {
      // It runs in an old Kill Team 2021 page, which has these
      files: ['tools/check/kt21-rosters.js'],
      globals: { KT21DATA: 'readonly', KTFill: 'readonly', KTLocal: 'readonly' },
    },
    {
      // The records copied there have a handful of fields
      files: ['src/rulesets/kt21/shown.ts'],
      rules: {
        'oxc/no-accumulating-spread': 'off',
      },
    },
    {
      // They look for lines of source with their indent
      files: ['tests/kt18-cards.test.ts', 'tests/kt21-extra-rules.test.ts', 'tests/kt21-page-words.test.ts', 'tests/menus-lists-tabs.test.ts', 'tools/check/selftest.mjs'],
      rules: {
        'no-regex-spaces': 'off',
      },
    },
    {
      // It takes the colour codes out of npm's answer
      files: ['tools/release/publish.mjs'],
      rules: {
        'no-control-regex': 'off',
      },
    },
    {
      // A promise keeps its first answer, and the pipe is closed after it
      files: ['tools/check/serve.mjs'],
      rules: {
        'promise/no-multiple-resolved': 'off',
      },
    },
    {
      // pdftotext wants its encoding written UTF-8
      files: ['tools/books/compare.mjs'],
      rules: {
        'unicorn/text-encoding-identifier-case': 'off',
      },
    },
    {
      // The page of this test is a stand-in that has only what AngularJS calls
      files: ['tests/kt21-pages.test.ts'],
      rules: {
        'unicorn/prefer-dom-node-append': 'off',
      },
    },
  ],
});
