import { nodeTestRulesOff, rm3Config } from '@robmcguinness/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  env: { node: true },
  extends: [rm3Config],
  ignorePatterns: [
    '.astro/**',
    '.public/**',
    'dist/**',
    'artifacts/**',
    'playwright-report/**',
    'test-results/**',
    'blob-report/**',
  ],
  overrides: [
    {
      env: { browser: true },
      files: ['src/**/*.astro'],
      rules: {
        'no-implicit-globals': 'off',
        'unicorn/filename-case': 'off',
        'unicorn/prefer-array-index-of': 'off',
      },
    },
    { files: ['tests/**/*.ts'], rules: { ...nodeTestRulesOff } },
  ],
});
