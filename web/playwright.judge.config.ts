import { defineConfig } from '@playwright/test';
import { join } from 'node:path';

const browserEnv: Record<string, string> = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
for (const name of ['HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'])
  if (browserEnv['MARRA_JUDGE_CHROME_' + name]) browserEnv[name] = browserEnv['MARRA_JUDGE_CHROME_' + name];

export default defineConfig({
  testDir: './test/judge', workers: 1, retries: 0, timeout: 180_000, expect: { timeout: 12_000 },
  reporter: 'list', outputDir: join(process.env.MARRA_JUDGE_WORK!, 'playwright-results'), preserveOutput: 'never',
  use: { browserName: 'chromium', channel: 'chrome', headless: true, locale: 'en-US', launchOptions: { env: browserEnv, ignoreDefaultArgs: ['--mute-audio'] },
    viewport: { width: 375, height: 812 }, reducedMotion: 'reduce', trace: 'off', screenshot: 'off', video: 'off' },
});
