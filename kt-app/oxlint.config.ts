import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  rules: {

    // Off only until each is looked at, one commit per rule
    '@nkzw/no-instanceof': 'off',
    curly: 'off',
    'import/consistent-type-specifier-style': 'off',
    'no-control-regex': 'off',
    'no-regex-spaces': 'off',
    'no-unused-expressions': 'off',
    'no-unused-vars': 'off',
    'no-useless-assignment': 'off',
    'no-useless-escape': 'off',
    'object-shorthand': 'off',
    'oxc/bad-bitwise-operator': 'off',
    'oxc/no-accumulating-spread': 'off',
    'prefer-arrow-callback': 'off',
    'prefer-const': 'off',
    'promise/no-multiple-resolved': 'off',
    'quality/no-array-filter-map': 'off',
    'quality/no-chained-type-assertions': 'off',
    'quality/no-conditional-empty-object-spread': 'off',
    'quality/no-reflect-get': 'off',
    'quality/no-unknown-returns': 'off',
    'quality/no-unknown-type-aliases': 'off',
    'quality/no-unsafe-dictionary-type': 'off',
    'react/immutability': 'off',
    'react/no-unescaped-entities': 'off',
    'react/preserve-manual-memoization': 'off',
    'react/purity': 'off',
    'react/set-state-in-effect': 'off',
    'typescript/array-type': 'off',
    'typescript/consistent-type-imports': 'off',
    'typescript/no-explicit-any': 'off',
    'typescript/no-misused-promises': 'off',
    'typescript/no-misused-spread': 'off',
    'typescript/no-non-null-assertion': 'off',
    'typescript/no-unnecessary-type-assertion': 'off',
    'typescript/no-unsafe-argument': 'off',
    'typescript/no-unsafe-assignment': 'off',
    'typescript/no-unsafe-call': 'off',
    'typescript/no-unsafe-member-access': 'off',
    'typescript/no-unsafe-return': 'off',
    'typescript/no-unsafe-type-assertion': 'off',
    'typescript/require-array-sort-compare': 'off',
    'typescript/unbound-method': 'off',
    'typescript/use-unknown-in-catch-callback-variable': 'off',
    'unicorn/catch-error-name': 'off',
    'unicorn/consistent-function-scoping': 'off',
    'unicorn/no-hex-escape': 'off',
    'unicorn/no-useless-spread': 'off',
    'unicorn/numeric-separators-style': 'off',
    'unicorn/prefer-array-flat-map': 'off',
    'unicorn/prefer-at': 'off',
    'unicorn/prefer-dom-node-append': 'off',
    'unicorn/prefer-import-meta-properties': 'off',
    'unicorn/prefer-number-properties': 'off',
    'unicorn/prefer-set-has': 'off',
    'unicorn/prefer-single-call': 'off',
    'unicorn/prefer-string-raw': 'off',
    'unicorn/prefer-string-replace-all': 'off',
    'unicorn/prefer-structured-clone': 'off',
    'unicorn/text-encoding-identifier-case': 'off',
  },
  overrides: [
    {
      // Off only until it is looked at; everywhere else it is on
      files: ['src/ui/screens/Rules.tsx'],
      rules: {
        'react/exhaustive-deps': 'off',
      },
    },
    {
      // test() of node:test gives a promise that nobody has to wait for
      files: ['**/*.{ts,tsx,js,mjs}'],
      rules: {
        'typescript/no-floating-promises': ['error', { allowForKnownSafeCalls: [{ from: 'package', package: 'node:test', name: ['test', 'describe', 'it', 'suite'] }] }],
      },
    },
    {
      // Whoever runs these two scripts waits for the promise they end with
      files: ['tools/check/kt18-game.js', 'tools/check/kt24-game.js'],
      rules: {
        'typescript/no-floating-promises': 'off',
      },
    },
  ],
});
