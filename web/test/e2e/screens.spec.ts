import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { seedScreens } from './seed';
import { encodeSetup, practiceAnchors } from '../../src/setup';
import { serialize, skeletonHash } from '../../../engine/ts/src/index';
import { create } from 'qrcode';
import { locale } from '../../src/locales';
import { installLocalVoiceFixture } from './local-voice';

test('screenshots of every screen at 360px, 320px and 1280px', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(installLocalVoiceFixture);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'LanguageModel');
  });
  const seeded = await seedScreens();
  await mkdir('screenshots', { recursive: true });
  try {
    for (const width of [360, 320, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
      for (const screen of ['teacher', 'library', 'proof', 'practice', 'setup', 'qr', 'reader/input', 'privacy']) {
        await page.goto('/' + screen + (screen === 'proof' ? `?hash=${seeded.hash}` : ''));
        if (screen === 'library') {
          await expect(page.locator('.template-row')).toHaveCount(1);
          await expect(page.getByText('Emulator test data, not production proof', { exact: true })).toBeVisible();
        }
        if (screen === 'proof') {
          await page.getByText('Raw records', { exact: true }).click();
          await expect(page.getByRole('heading', { name: 'Reading confirmations' })).toBeVisible();
          await expect(page.locator('#proof-data pre')).toContainText('"version": "TYPING-A"');
          await expect(page.locator('#proof-data pre')).toContainText('\\u001f');
          await expect(page.getByText('Emulator test data, not production proof', { exact: true })).toBeVisible();
          await page.getByText('Raw records', { exact: true }).click();
        }
        if (screen === 'setup') {
          await expect(page.locator('input[name=template]')).toHaveCount(1);
          await page.locator('.language-tile[data-reader-language=hi]').click();
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(locale('hi').ui.setupTitle);
          await expect(page.getByText(locale('hi').ui.setupIntro, { exact: true })).toBeVisible();
          await expect(page.getByRole('button', { name: locale('hi').ui.generateQr, exact: true })).toBeVisible();
          await expect(page.locator('input[name=language][value=hi]')).toBeChecked();
          await expect(page.locator('input[name=language][value=hi]')).toBeDisabled();
          await expect(page.locator('input[name=language][value=en]')).toBeDisabled();
          await page.locator('.language-tile[data-reader-language=en]').click();
          await expect(page.locator('input[name=language][value=hi]')).toBeEnabled();
          await page.getByText('More languages', { exact: true }).click();
          await page.locator('input[name=language][value=hi]').uncheck();
          await page.getByRole('button', { name: 'Make setup QR' }).click();
          const fullscreen = page.locator('dialog.qr-fullscreen');
          await expect(fullscreen).toBeVisible();
          await expect(fullscreen).toHaveAttribute('aria-label', 'Reader setup QR code');
          await expect(fullscreen.getByAltText('Reader setup QR code')).toBeVisible();
          await page.screenshot({ path: `screenshots/setup-fullscreen-${width}.png`, fullPage: false });
          await fullscreen.getByRole('button', { name: 'Close', exact: true }).click();
          await expect(fullscreen).toHaveCount(0);
          await expect(page.getByAltText('Reader setup QR code')).toBeVisible();
          const link = await page.getByRole('link', { name: 'Open this setup', exact: true }).getAttribute('href');
          expect(link).not.toBeNull();
          const image = page.getByAltText('Reader setup QR code');
          const pixels = await image.evaluate((element: HTMLImageElement) => element.naturalWidth);
          await expect(image).toHaveAttribute('width', String(pixels));
          expect(await image.evaluate(element => element.getBoundingClientRect().width)).toBe(pixels);
          const moduleWidths = ['M', 'L'].map(level => pixels / (create(link!, { errorCorrectionLevel: level as 'M' | 'L' }).modules.size + 8));
          expect(moduleWidths.some(value => Number.isInteger(value) && value >= 3)).toBe(true);
          expect(pixels).toBeLessThanOrEqual(width < 1280 ? width - 32 : 520);
          await expect(page.getByText('Emulator test data, not production proof', { exact: true })).toBeVisible();
          await expect(page.getByRole('link', { name: 'Open this setup', exact: true })).toBeVisible();
          await expect(page.getByRole('link', { name: 'Scan setup', exact: true })).toHaveCount(0);
        }
        if (screen === 'teacher') {
          await expect(page.locator('#teacher-body')).toBeVisible();
          await expect(page.getByText('Checking this device…')).toHaveCount(0);
        }
        await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0); });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: `screenshots/${screen.replace('/', '-')}-${width}.png`, fullPage: true });
        if (screen === 'teacher') await page.screenshot({ path: `screenshots/teacher-no-nano-${width}.png`, fullPage: true });
      }
      const anchors = practiceAnchors('Marra Practice Bank');
      const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en',
        sessionId: 'screenspracticeaaaaaaa', anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) });
      await page.goto('/qr#' + code);
      await page.getByRole('button', { name: 'Save on this phone' }).click();
      await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
      await page.goto('/reader/input');
      await page.getByLabel('Alert', { exact: true }).fill('Marra Practice Bank debit 40 to Zira balance 120 end');
      await page.getByRole('button', { name: 'Open reading' }).click();
      await expect(page.getByRole('button', { name: /Hear it(?: again)?/, exact: true })).toBeVisible();
      await expect(page.locator('.reader-slip')).toHaveAttribute('data-reader-kind', 'out');
      await expect(page.getByRole('heading', { name: 'Money out', exact: true })).toBeVisible();
      await page.screenshot({ path: `screenshots/reader-${width}.png`, fullPage: true });
    }
  } finally { await seeded.cleanup(); }
});
