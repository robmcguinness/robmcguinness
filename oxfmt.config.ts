import { rm3Fmt } from '@rm3/oxfmt-config';
import { defineConfig } from 'oxfmt';

export default defineConfig({
  ...rm3Fmt,
  ignorePatterns: [
    ...rm3Fmt.ignorePatterns,
    '.astro',
    '.public',
    'artifacts',
    'playwright-report',
    'test-results',
    'blob-report',
  ],
});
