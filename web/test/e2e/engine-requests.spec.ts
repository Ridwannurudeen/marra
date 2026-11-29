import { test, expect } from '@playwright/test';
import { preparePractice } from '../../../engine/ts/src/index';
import { encodeSetup } from '../../src/setup';
import { installLocalVoiceFixture } from './local-voice';

test('ER3 credit practice reads and speaks offline through the engine', async ({ page, context }) => {
  await page.addInitScript(installLocalVoiceFixture);
  await page.addInitScript(() => {
    localStorage.setItem('marra-reduced-sound', 'true');
    const spoken: string[] = [];
    Reflect.set(window, 'spokenParts', spoken);
    speechSynthesis.speak = utterance => { spoken.push(utterance.text); queueMicrotask(() => utterance.dispatchEvent(new Event('end'))); };
  });
  const credit = await preparePractice('credit');
  const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en',
    sessionId: 'creditpracticeaaaaaaaa', anchors: credit.anchors, canonical: credit.canonical, hash: credit.hash });
  await page.goto('/qr#' + code);
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  await page.goto('/reader/input');
  await expect(page.getByLabel('Alert', { exact: true })).toBeVisible();
  await page.evaluate(async () => { await document.fonts.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Alert', { exact: true }).fill('Kite Practice Bank credit 12.50 from Kora balance 100 end');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.getByRole('heading', { name: 'Money in', exact: true })).toBeVisible();
  await expect(page.locator('.reader-amount')).toContainText('12.50');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenParts'))).toEqual([
    'Kite Practice Bank', 'Money came into your account.', 'twelve Nigerian nairas and fifty kobo', 'The other party.',
  ]);
  await page.setViewportSize({ width: 375, height: 667 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'screenshots/rev61-practice-credit-375.png', fullPage: true });
});

test('ER4 pasted alerts speak the provenance warning and quarantine codes first', async ({ page }) => {
  await page.addInitScript(installLocalVoiceFixture);
  await page.addInitScript(() => {
    localStorage.setItem('marra-reduced-sound', 'true');
    const spoken: string[] = [];
    Reflect.set(window, 'spokenParts', spoken);
    speechSynthesis.speak = utterance => { spoken.push(utterance.text); queueMicrotask(() => utterance.dispatchEvent(new Event('end'))); };
  });
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('Invented account credit 12.50 from Kora balance 100 end');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenParts'))).toEqual([
    'This message was pasted. Its sender cannot be checked.', 'Private message. View it privately.',
  ]);
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('Your verification code is 123456');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenParts'))).toEqual(['Secret code. Tell no one.']);
  await expect(page.locator('body')).not.toContainText('123456');
});
