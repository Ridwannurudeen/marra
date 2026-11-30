import { expect, test } from '@playwright/test';
import { installLocalVoiceFixture } from './local-voice';

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
});

test('a cold start offers both paths and reads the same practice alert offline with zero model calls', async ({ page, context, baseURL }, info) => {
  const backendOrigins: string[] = [];
  const origin = new URL(baseURL!).origin;
  context.on('request', request => {
    const requested = new URL(request.url()).origin;
    if (requested !== origin) backendOrigins.push(requested);
  });
  await page.addInitScript(installLocalVoiceFixture);
  await page.addInitScript(() => {
    Reflect.set(window, 'practiceModelCalls', 0);
    Reflect.set(window, 'LanguageModel', { create: () => {
      Reflect.set(window, 'practiceModelCalls', Reflect.get(window, 'practiceModelCalls') + 1);
      throw new Error('A practice alert requested a model');
    } });
  });
  await page.goto('/');
  const practice = page.getByRole('link', { name: 'Try a practice alert', exact: true });
  const setup = page.getByRole('link', { name: 'Set up a reader', exact: true });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hear your money alerts');
  await expect(page.getByText(/offline without AI/)).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('marra-reduced-sound', 'true'));
  for (const [width, height] of [[320, 568], [375, 812], [1280, 900]]) {
    await page.setViewportSize({ width, height });
    for (const choice of [practice, setup]) {
      await expect(choice).toBeInViewport({ ratio: 1 });
      expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('first-run-' + width + '.png') });
  }
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  expect(await page.evaluate(() => Reflect.get(window, 'practiceModelCalls'))).toBe(0);
  await context.setOffline(true);
  await practice.click();
  await expect(page.getByText('Practice data', { exact: true })).toBeVisible();
  await expect(page.locator('.reader-amount')).toHaveText('₦12.50');
  await expect(page.locator('.reader-party')).toHaveText('Vezqari');
  await page.getByRole('button', { name: /^Hear it/ }).click();
  await page.getByRole('button', { name: 'Proof', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Model calls here: 0');
  await expect(page.getByRole('checkbox', { name: 'Play message sounds' })).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, 'practiceModelCalls'))).toBe(0);
  await page.reload();
  await expect(page.locator('.reader-amount')).toHaveText('₦12.50');
  await expect(page.locator('.reader-party')).toHaveText('Vezqari');
  expect(await page.evaluate(async () => (await caches.match('/__marra/setup')) === undefined)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('marra-reduced-sound'))).toBe('true');
  expect(backendOrigins).toEqual([]);
  await page.goBack();
  await expect(setup).toBeVisible();
  await page.goto('/reader');
  await page.getByRole('button', { name: 'Proof', exact: true }).click();
  const sound = page.getByRole('checkbox', { name: 'Play message sounds' });
  await expect(sound).not.toBeChecked();
  await sound.check();
  expect(await page.evaluate(() => localStorage.getItem('marra-reduced-sound'))).toBe('false');
});

test('proof rejects CR and LF in the original query before a text field can strip them', async ({ page }) => {
  const hash = 'af'.repeat(32);
  for (const value of [hash + '%0A', hash.slice(0, 12) + '%0D' + hash.slice(12), hash + '%0D%0A']) {
    await page.goto('/proof?hash=' + value);
    await expect(page.getByLabel('Known template hash')).toHaveValue('');
    await expect(page.locator('#proof-data')).toContainText('Check this input and try again.');
  }
});

test('the first step opens the existing reader setup', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Set up a reader', exact: true }).click();
  await expect(page).toHaveURL(/\/setup$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Set up a phone');
  await expect(page.getByRole('heading', { name: 'Choose a language' })).toBeVisible();
});

test('the first step explains the app with safe download and source navigations', async ({ page }, info) => {
  await page.goto('/');
  const download = page.getByRole('link', { name: 'Download for Android', exact: true });
  const release = page.getByRole('link', { name: 'Release details and checksum', exact: true });
  const source = page.getByRole('link', { name: 'Source code', exact: true });
  await expect(download).toHaveAttribute('href', 'https://github.com/Ridwannurudeen/marra/releases/download/v0.1.3/marra-v0.1.3-sideload.apk');
  expect(await download.getAttribute('target')).toBeNull();
  await expect(download).toHaveAttribute('aria-describedby', 'android-note');
  await expect(page.locator('#android-note')).toHaveText('Android 8 or newer. Install outside the Play Store.');
  await expect(release).toHaveAttribute('href', 'https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.3');
  await expect(source).toHaveAttribute('href', 'https://github.com/Ridwannurudeen/marra');
  for (const link of [release, source]) await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.getByRole('heading', { name: 'Get the Android app', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How it works', level: 2 })).toBeVisible();
  await expect(page.locator('.first-step-about ol > li')).toHaveText([
    'A phone with Gemini Nano learns the shape of a money alert on the phone. The message never leaves it.',
    'A second, separate Google account confirms the same shape before it can be shared.',
    'Once set up, even a cheap phone with no AI reads matching alerts aloud, offline.',
  ]);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Try a practice alert', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(download).toBeFocused();
  expect(await download.evaluate(element => getComputedStyle(element).outlineStyle)).toBe('solid');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const link of [download, release, source]) {
        const bounds = (await link.boundingBox())!;
        expect(bounds.height).toBeGreaterThanOrEqual(48);
        expect(bounds.width).toBeGreaterThanOrEqual(48);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`first-step-${colorScheme}-${width}.png`), fullPage: true });
    }
  }
});

test('a French browser gets translated download and explanation copy', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: 'fr-FR' });
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  try {
    await page.goto(baseURL!);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByRole('link', { name: 'Télécharger pour Android', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Comment ça marche' })).toBeVisible();
    await expect(page.locator('.first-step-about ol > li')).toHaveCount(3);
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
});
