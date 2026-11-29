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
