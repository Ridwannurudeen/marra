import { test, expect } from '@playwright/test';
import { readdir } from 'node:fs/promises';
import { encodeSetup, practiceAnchors } from '../../src/setup';
import { serialize, skeletonHash } from '../../../engine/ts/src/index';
import { seedScreens } from './seed';
import { installLocalVoiceFixture } from './local-voice';

async function practiceCode(): Promise<string> {
  const anchors = practiceAnchors('Marra Practice Bank');
  return encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId: 'offlinepracticeaaaaaaa',
    anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) });
}

test('360px reader keeps installed knowledge through offline hard reload and replays safely', async ({ page, context }) => {
  await page.addInitScript(installLocalVoiceFixture);
  const failedAssets: string[] = [];
  page.on('requestfailed', request => { if (new URL(request.url()).pathname.startsWith('/assets/')) failedAssets.push(request.url()); });
  await page.goto('/qr#' + await practiceCode());
  await expect(page.getByText('English · 1 template selected', { exact: true })).toBeVisible();
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/setup-preview-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/ready-offline-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const assets = (await readdir('dist/assets')).map(file => '/assets/' + file);
  const fonts = assets.filter(path => /\.woff2?$/.test(path));
  expect(fonts).toHaveLength(12);
  const missing = await page.evaluate(async paths => {
    const name = (await caches.keys()).find(key => key.startsWith('marra-shell-'))!;
    const cache = await caches.open(name);
    const present = await Promise.all(paths.map(async path => (await cache.match(path))?.ok === true));
    return paths.filter((_path, index) => !present[index]);
  }, assets);
  expect(missing).toEqual([]);
  await page.reload();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.goto('/reader/input');
  await expect(page.getByLabel('Alert', { exact: true })).toBeVisible();
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.reload();
  const loaded = await page.evaluate(async paths => Promise.all(paths.map(async (path, index) => {
    const font = await new FontFace('offline-font-' + index, `url("${path}")`).load();
    return font.status;
  })), fonts);
  expect(loaded).toEqual(fonts.map(() => 'loaded'));
  await page.getByLabel('Alert', { exact: true }).fill('Marra Practice Bank debit 10 to Kora balance 100 end');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.getByRole('button', { name: /Hear it(?: again)?/, exact: true })).toBeVisible();
  await expect(page.locator('.replay')).toHaveCount(1);
  await expect(page.locator('#reader-proof')).toHaveCount(1);
  await expect(page.getByText('₦10', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Money out', exact: true })).toBeVisible();
  await expect(page.locator('.band svg')).toBeVisible();
  await expect(page.locator('.reader-party')).toHaveText('Kora');
  await page.getByRole('button', { name: /Hear it(?: again)?/, exact: true }).click();
  await page.getByRole('button', { name: /Hear it(?: again)?/, exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const cached = await page.evaluate(async () => {
    const record = await caches.match('/__marra/setup'); return record?.text();
  });
  expect(cached).not.toContain('Kora');
  expect(cached).not.toContain('balance 100');
  expect(failedAssets).toEqual([]);
});

test('Ready offline waits for service worker installation', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(installLocalVoiceFixture);
  await page.addInitScript(() => {
    const worker = navigator.serviceWorker;
    const ready = worker.ready;
    const register = worker.register.bind(worker);
    const installation = new Promise<void>(resolve => { Reflect.set(window, 'finishShellInstallation', resolve); });
    Reflect.set(window, 'shellReadinessRequested', false);
    Object.defineProperty(worker, 'ready', { get: () => {
      Reflect.set(window, 'shellReadinessRequested', true);
      return ready;
    } });
    worker.register = async (...args) => { await installation; return register(...args); };
  });
  await page.goto('/qr#' + await practiceCode());
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'shellReadinessRequested'))).toBe(true);
  await expect(page.getByText('Ready offline', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save on this phone' })).toBeDisabled();
  await page.clock.runFor(30_001);
  await expect(page.locator('#setup-status')).toContainText('The operation was refused. Your input is still here.');
  await expect(page.getByRole('button', { name: 'Save on this phone' })).toBeEnabled();
  await page.evaluate(() => Reflect.get(window, 'finishShellInstallation')());
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.status)).toBe('loaded');
});

test('Ready offline rejects a missing unused font in the active shell cache', async ({ page }) => {
  await page.addInitScript(installLocalVoiceFixture);
  await page.goto('/qr#' + await practiceCode());
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const name = (await caches.keys()).find(key => key.startsWith('marra-shell-'))!;
    const cache = await caches.open(name);
    const font = (await cache.keys()).find(key => /noto-sans-devanagari-devanagari-700-normal-.*\.woff2$/.test(key.url))!;
    const response = (await cache.match(font))!;
    const unrelated = await caches.open('unrelated-font-cache');
    await unrelated.put(font, response.clone());
    await cache.delete(font);
    Reflect.set(window, 'restoreShellFont', () => cache.put(font, response));
  });
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.locator('#setup-status')).toContainText('The operation was refused. Your input is still here.');
  await expect(page.getByText('Ready offline', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save on this phone' })).toBeEnabled();
  await page.evaluate(() => Reflect.get(window, 'restoreShellFont')());
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
});

test('saving without a service worker preserves automatic local replay without claiming offline readiness', async ({ page }) => {
  const withoutWorker = (): void => {
    Reflect.deleteProperty(Navigator.prototype, 'serviceWorker');
    const spoken: string[] = [];
    Reflect.set(window, 'spokenWithoutShell', spoken);
    speechSynthesis.speak = utterance => { spoken.push(utterance.text); queueMicrotask(() => utterance.dispatchEvent(new Event('end'))); };
  };
  await page.addInitScript({ content: `(${installLocalVoiceFixture.toString()})();(${withoutWorker.toString()})();` });
  await page.goto('/qr#' + await practiceCode());
  expect(await page.evaluate(() => 'serviceWorker' in navigator)).toBe(false);
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'spokenWithoutShell') as string[]).length)).toBeGreaterThan(0);
  await expect(page.getByText('Ready offline', { exact: true })).toHaveCount(0);
  await expect(page.locator('.band h1')).toHaveText('Ready.');
});

test('OTP paste never enters speech or the reading DOM, including replay', async ({ page, context }) => {
  await page.goto('/reader/input');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.getByLabel('Alert', { exact: true }).fill('Your verification code is 482719');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.getByRole('heading', { name: 'Secret code. Tell no one.' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('482719');
  await page.getByRole('button', { name: /Hear it(?: again)?/, exact: true }).click();
  await expect(page.locator('body')).not.toContainText('482719');
});

test('no-Nano teacher hides alert input and makes zero AI Logic requests', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (/firebasevertexai|firebaseai|generativelanguage/.test(request.url())) requests.push(request.url()); });
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'LanguageModel'); });
  await page.goto('/teacher');
  await expect(page.getByRole('heading', { name: 'This browser has no Gemini Nano' })).toBeVisible();
  await expect(page.locator('textarea')).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('an in-progress Nano download never opens alert input', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.set(window, 'LanguageModel', { availability: async () => 'downloading' });
  });
  await page.goto('/teacher');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expect(page.getByText('Downloading Gemini Nano to this device', { exact: true })).toBeVisible();
  await expect(page.locator('textarea')).toHaveCount(0);
});

test('download preparation can exceed inference deadlines and remains cancellable', async ({ page }) => {
  await page.addInitScript(() => {
    let creates = 0;
    Object.defineProperty(window, 'downloadSessionCreates', { get: () => creates });
    Reflect.set(window, 'LanguageModel', { availability: async () => 'downloadable',
      create: (options: { signal: AbortSignal; monitor?: (target: EventTarget) => void }) => {
        creates++;
        const progress = new EventTarget();
        options.monitor?.(progress);
        queueMicrotask(() => progress.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded: 0.25 })));
        return new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
        });
      },
    });
  });
  await page.clock.install();
  await page.goto('/teacher');
  await page.getByRole('button', { name: /Download (?:Gemini )?Nano/ }).click();
  await expect(page.locator('#nano-percent')).toHaveText('25%');
  await page.clock.runFor(150_001);
  await expect(page.locator('#nano-percent')).toHaveText('25%');
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeEnabled();
  await expect(page.locator('textarea')).toHaveCount(0);
  await page.locator('#teacher-body').evaluate(element => element.insertAdjacentHTML('afterbegin', '<p class="test-data-tag">Browser preview · native download mocked</p>'));
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/teacher-downloading-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('Download cancelled. You can try again.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Download (?:Gemini )?Nano/ })).toBeEnabled();
  expect(await page.evaluate(() => Reflect.get(window, 'downloadSessionCreates'))).toBe(1);
});

test('private teacher results format money and labels through the real SDK with a mocked native model', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.set(window, 'LanguageModel', { availability: async () => 'available', create: async () => ({
      destroy: () => {},
      prompt: async (messages: unknown) => JSON.stringify(String(JSON.stringify(messages)).includes('Classify') ? { allowed: true } : {
        fields: { amount: '40', currency: 'NGN', direction: 'debit', counterparty: 'Zira', balance: '120', date: null,
          reference: null, account: null, holderName: null, time: null, fee: null, availableBalance: null, phone: null, branch: null, other: null },
        unsupportedComposite: false, moneyProfile: 'NGN_DOT',
      }),
    }) });
  });
  await page.goto('/teacher');
  await page.getByLabel('Sample alert', { exact: true }).fill('Kite Bank debit NGN 40 to Zira balance 120 end');
  await page.getByRole('button', { name: 'Read privately', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Private reading', exact: true })).toBeVisible();
  await expect(page.locator('#teacher-result')).toContainText('₦40');
  await expect(page.locator('#teacher-result')).toContainText('₦120');
  await expect(page.locator('#teacher-result dt')).toContainText(['Amount', 'Direction', 'Other party', 'Balance']);
  await page.locator('#teacher-result').evaluate(element => element.insertAdjacentHTML('afterbegin', '<p class="test-data-tag">Browser preview · native model mocked</p>'));
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/teacher-private-${width}.png`, fullPage: true });
  }
});

test('read and write disclosures name the dialog and default Enter to keeping data private', async ({ page, context }) => {
  const seeded = await seedScreens();
  try {
    await context.route(/^https:\/\/(?:unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
    await page.goto('/practice');
    const opened = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Sign in with Google' }).click();
    const popup = await opened;
    await popup.waitForLoadState('load');
    await popup.getByText('screens-first@example.test', { exact: true }).click();
    await expect(page.getByText('Google account connected', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Teach this practice template' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('pre')).toContainText('"phase": "read"');
    await expect(dialog.getByRole('heading', { name: 'Stays on this device', exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Leaves this device', exact: true })).toBeVisible();
    await expect(dialog).toContainText('Account ID ending');
    await expect(dialog.getByRole('button', { name: 'Keep private' })).toBeFocused();
    for (const width of [360, 320, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
      await page.screenshot({ path: `screenshots/outbound-read-${width}.png`, fullPage: true });
    }
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Lookup cancelled.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Teach this practice template' }).click();
    await dialog.getByRole('button', { name: /^Send [0-9]+ bytes$/ }).click();
    await expect(dialog.locator('pre')).toContainText('"phase": "write"');
    await expect(dialog.getByRole('button', { name: 'Keep private' })).toBeFocused();
    for (const width of [360, 320, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
      await page.screenshot({ path: `screenshots/outbound-write-${width}.png`, fullPage: true });
    }
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Write cancelled. The lookup you approved was sent.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Teach this practice template' }).click();
    await expect(dialog.locator('pre')).toContainText('"phase": "read"');
    await dialog.getByRole('button', { name: /^Send [0-9]+ bytes$/ }).click();
    await expect(dialog.locator('pre')).toContainText('"phase": "write"');
    await dialog.getByRole('button', { name: /^Send [0-9]+ bytes$/ }).click();
    await expect(page.getByText('Practice template saved', { exact: true })).toBeVisible();
    await expect(page.getByAltText('Reader setup QR code')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    for (const width of [360, 320, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
      await page.screenshot({ path: `screenshots/practice-created-${width}.png`, fullPage: true });
    }
  } finally { await seeded.cleanup(); }
});

test('malformed code-bearing input is never exposed in the reading DOM', async ({ page }) => {
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('Your verification code is 482719\uFEFF');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.getByRole('button', { name: /Hear it(?: again)?/, exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('482719');
});

test('paste-only intake has no share target and ignores legacy shared query data', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json() as Record<string, unknown>;
  expect(manifest).not.toHaveProperty('share_target');
  await page.goto('/reader?shared=Marra%20Practice%20Bank%20debit%2010%20to%20Tavi%20balance%20100%20end');
  await expect(page.getByRole('button', { name: 'Hear it', exact: true })).toBeEnabled();
  await expect(page.locator('body')).not.toContainText('Tavi');
  await expect(page.locator('.reader-amount')).toHaveCount(0);
  await page.goto('/reader/input');
  await expect(page.getByLabel('Alert', { exact: true })).toBeVisible();
});

test('QR camera can retry after permission is denied', async ({ page }) => {
  await page.addInitScript(() => {
    let attempts = 0;
    Object.defineProperty(window, 'cameraAttempts', { get: () => attempts });
    navigator.mediaDevices.getUserMedia = async () => { attempts++; throw new DOMException('Denied', 'NotAllowedError'); };
  });
  await page.goto('/qr');
  for (const attempts of [1, 2]) {
    await page.getByRole('button', { name: 'Open camera', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'cameraAttempts'))).toBe(attempts);
    await expect(page.getByRole('button', { name: 'Open camera', exact: true })).toBeEnabled();
  }
});

test('Arabic-script originals use RTL without moving or adding reader controls', async ({ page }) => {
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('رسالة خاصة من المصرف');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await page.locator('#reader-proof').click();
  await expect(page.locator('#reader-proof-dialog .reader-original p')).toHaveCSS('direction', 'rtl');
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('.reader-movement')).toHaveCount(0);
  await expect(page.locator('.reader-party')).toHaveCount(0);
  await expect(page.locator('.replay')).toHaveCount(1);
  await expect(page.locator('#reader-proof')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a stalled Nano call retries once while intake and navigation stay usable', async ({ page }) => {
  await page.addInitScript(() => {
    let creates = 0;
    Object.defineProperty(window, 'nanoSessionCreates', { get: () => creates });
    Object.defineProperty(window, 'LanguageModel', { configurable: true, value: {
      availability: async () => 'available',
      create: (options: { signal: AbortSignal }) => {
        creates++;
        return new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
        });
      },
    } });
  });
  await page.clock.install();
  await page.goto('/teacher');
  await expect(page.getByRole('button', { name: 'Read privately', exact: true })).toBeVisible();
  await page.locator('#teacher-body').evaluate(element => element.insertAdjacentHTML('afterbegin', '<p class="test-data-tag">Browser preview · native model mocked</p>'));
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/teacher-ready-${width}.png`, fullPage: true });
  }
  const sample = 'Marra Practice Bank debit 10 to Kora balance 100 end';
  await page.getByLabel('Sample alert', { exact: true }).fill(sample);
  await page.getByRole('button', { name: 'Read privately', exact: true }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'nanoSessionCreates'))).toBe(1);
  await page.getByLabel('Sample alert', { exact: true }).fill(sample + ' ');
  await page.clock.runFor(60_001);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'nanoSessionCreates'))).toBe(2);
  await page.clock.runFor(60_001);
  await expect(page.getByText('Nano took too long twice. Your input is still here. Try again when the device is ready.')).toBeVisible();
  await expect(page.getByLabel('Sample alert', { exact: true })).toHaveValue(sample + ' ');
  await page.getByRole('link', { name: 'Open reader', exact: true }).first().click();
  await expect(page.getByLabel('Alert', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, 'nanoSessionCreates'))).toBe(0);
});
