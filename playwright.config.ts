import { defineConfig, devices } from '@playwright/test';
import { env } from 'node:process';

const isCI = Boolean(env.CI);

export default defineConfig({
  forbidOnly: isCI,
  fullyParallel: true,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  reporter: isCI
    ? [
        ['github'],
        ['list'],
        ['html', { open: 'never' }],
        ['./tests/support/github-summary-reporter.ts'],
      ]
    : 'line',
  retries: isCI ? 2 : 0,
  testDir: './tests',
  use: {
    baseURL: 'http://localhost:3000/',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm preview',
    reuseExistingServer: !isCI,
    url: 'http://localhost:3000',
  },
  workers: isCI ? 4 : undefined,
});
