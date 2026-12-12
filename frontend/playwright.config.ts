import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 240_000,
  expect: {
    timeout: 20_000,
  },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL || 'https://test.residenza.company',
    viewport: { width: 1440, height: 900 },
    locale: 'ar-EG',
    ignoreHTTPSErrors: true,
    trace: 'off',
    screenshot: 'off',
  },
});
