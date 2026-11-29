import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e',
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173', browserName: 'chromium', viewport: { width: 360, height: 800 }, reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run build && npm run preview', env: { VITE_FIREBASE_MODE: 'emulator' }, url: 'http://127.0.0.1:4173', timeout: 30_000, reuseExistingServer: !process.env.CI },
});
