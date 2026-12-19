// E2E tests drive the real app against the local Supabase stack.
// Prereqs: `npm run db:start` and `npm run db:reset` (schema + demo data).
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    locale: 'ar',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, grepInvert: /@mobile|@preview/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
    // A non-local hostname makes js/config.js use the (placeholder) production
    // settings, i.e. preview mode, exactly as on GitHub Pages before go-live.
    {
      name: 'preview',
      grep: /@preview/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://sakan-preview.test:3000',
        launchOptions: { args: ['--host-resolver-rules=MAP sakan-preview.test 127.0.0.1'] },
      },
    },
  ],
  webServer: {
    command: 'node scripts/serve.mjs 3000',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
  },
});
