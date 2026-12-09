import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  rules: {
    // Temporarily disabled for the migration baseline; each rule gets its own
    // evaluation commit afterward.
    '@nkzw/no-instanceof': 'off',
    'eslint/no-console': 'off', // server entry + test/smoke.mjs log; see per-rule commit
    'eslint/no-unused-vars': 'off',
    'import/consistent-type-specifier-style': 'off',
    'quality/no-known-value-widening': 'off',
    'quality/no-unsafe-dictionary-type': 'off',
    'react/button-has-type': 'off',
    'react/set-state-in-effect': 'off',
    'typescript/array-type': 'off',
    'typescript/no-misused-promises': 'off',
    'typescript/no-non-null-assertion': 'off',
    'typescript/no-unsafe-argument': 'off',
    'typescript/no-unsafe-assignment': 'off',
    'typescript/no-unsafe-member-access': 'off',
    'typescript/no-unsafe-type-assertion': 'off',
    'unicorn/consistent-function-scoping': 'off',
  },
  ignorePatterns: cloudflare.ignorePatterns,
});