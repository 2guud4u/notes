import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  rules: {
    'typescript/array-type': 'off',
  },
  ignorePatterns: cloudflare.ignorePatterns,
  overrides: [
    {
      // The server entry logs its bind address; the smoke test reports results.
      files: ['server/index.ts', 'test/smoke.mjs'],
      rules: { 'no-console': 'off' },
    },
    {
      // Wire-trust boundary: request<T>/uploadArtifact cast the parsed JSON body
      // to the caller-named wire type. Runtime validation would mean a schema
      // dependency for shapes the server already guarantees (shared/wire.ts).
      files: ['client/services/api.ts'],
      rules: { 'typescript/no-unsafe-type-assertion': 'off' },
    },
  ],
});