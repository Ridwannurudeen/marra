import { test, expect } from '@playwright/test';
import { encodeSetup, practiceAnchors } from '../../src/setup';
import { serialize, skeletonHash } from '../../../engine/ts/src/index';
import { installLocalVoiceFixture } from './local-voice';

test('a fresh reader invites one tap, and unmatched results keep the full slip and speaker geometry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(installLocalVoiceFixture);
  await page.goto('/reader');
  await expect(page.locator('.replay')).toHaveClass(/invite/);
  const invitation = await page.locator('.replay').evaluate(element => {
    const style = getComputedStyle(element, '::after');
    return { name: style.animationName, iterations: style.animationIterationCount };
  });
  expect(invitation).toEqual({ name: 'replay-invite', iterations: '1' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.locator('.replay').evaluate(element => getComputedStyle(element, '::after').animationName)).toBe('none');
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('Unmatched invented message');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.locator('.reader-slip')).toHaveAttribute('data-reader-kind', 'empty');
  for (const width of [320, 360, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    const geometry = await page.evaluate(() => {
      const slip = document.querySelector('.reader-slip')!.getBoundingClientRect();
      const band = document.querySelector('.band')!.getBoundingClientRect();
      const strip = document.querySelector('.strip')!.getBoundingClientRect();
      const replay = document.querySelector('.replay')!.getBoundingClientRect();
      const glyph = document.querySelector('.replay svg')!.getBoundingClientRect();
      return { width: slip.width, bandWidth: band.width, stripWidth: strip.width, stripTop: strip.top,
        glyphRatio: glyph.width / replay.width, replayCenter: replay.x + replay.width / 2, slipCenter: slip.x + slip.width / 2 };
    });
    expect(geometry.stripTop).toBe(0);
    expect(geometry.bandWidth).toBeCloseTo(geometry.width);
    expect(geometry.stripWidth).toBeCloseTo(geometry.width);
    expect(Math.abs(geometry.replayCenter - geometry.slipCenter)).toBeLessThanOrEqual(1);
    expect(geometry.glyphRatio).toBeCloseTo(0.46, 2);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const width of [320, 360, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.goto('/reader');
    await expect(page.locator('.replay')).toHaveClass(/invite/);
    await page.locator('.replay').evaluate(element => {
      for (const animation of element.getAnimations({ subtree: true })) { animation.pause(); animation.currentTime = 180; }
    });
    await page.locator('.band').evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished)); });
    await page.screenshot({ path: `screenshots/reader-invitation-${width}.png`, fullPage: true });
  }
});

test('actual offline playback follows the slip and Replay keeps the local read count unchanged', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const controlledPlayback = (): void => {
    localStorage.setItem('marra-reduced-sound', 'true');
    const spoken: string[] = [];
    const vibrations: (number | number[])[] = [];
    let current: SpeechSynthesisUtterance | null = null;
    speechSynthesis.cancel = () => { current = null; };
    speechSynthesis.speak = utterance => { current = utterance; spoken.push(utterance.text); };
    navigator.vibrate = pattern => { vibrations.push(typeof pattern === 'number' ? pattern : Array.from(pattern)); return true; };
    Reflect.set(window, 'spokenParts', spoken);
    Reflect.set(window, 'tappedVibrations', vibrations);
    Reflect.set(window, 'finishLocalSpeech', () => { const utterance = current; current = null; utterance?.dispatchEvent(new Event('end')); });
  };
  await page.addInitScript({ content: `(${installLocalVoiceFixture.toString()})();(${controlledPlayback.toString()})();` });
  const anchors = practiceAnchors('Marra Practice Bank');
  const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId: 'readalongpracticeaaaaa',
    anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) });
  await page.goto('/qr#' + code);
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('Marra Practice Bank debit 10 to Kora balance 100 end');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.locator('.reader-sender')).toHaveClass(/speaking-now/);
  await expect(page.locator('.replay')).toHaveClass(/speaking/);
  expect(await page.evaluate(() => Reflect.get(window, 'tappedVibrations'))).toEqual([]);
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/reader-readalong-${width}.png`, fullPage: true });
  }
  await page.evaluate(() => Reflect.get(window, 'finishLocalSpeech')());
  await expect(page.locator('.reader-amount')).toHaveClass(/speaking-now/);
  await expect(page.locator('.reader-sender')).not.toHaveClass(/speaking-now/);
  await page.evaluate(() => Reflect.get(window, 'finishLocalSpeech')());
  await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'spokenParts') as string[]).length)).toBe(3);
  await expect(page.locator('.reader-amount')).toHaveClass(/speaking-now/);
  await page.evaluate(() => Reflect.get(window, 'finishLocalSpeech')());
  await expect(page.locator('.speaking-now')).toHaveCount(0);
  await expect(page.locator('.reader-party')).not.toHaveClass(/speaking-now/);
  expect(await page.evaluate(() => Reflect.get(window, 'spokenParts'))).toEqual([
    'Marra Practice Bank', 'Money left your account.', 'ten Nigerian nairas',
  ]);
  await expect(page.locator('.replay')).not.toHaveClass(/speaking/);
  await page.getByRole('button', { name: 'Hear it again', exact: true }).click();
  await expect(page.locator('.reader-sender')).toHaveClass(/speaking-now/);
  expect(await page.evaluate(() => Reflect.get(window, 'tappedVibrations'))).toEqual([[220]]);
  await page.locator('#reader-proof').click();
  await expect(page.getByRole('dialog')).toContainText('Read here: 1');
  await expect(page.getByRole('dialog').getByRole('checkbox')).not.toBeChecked();
  const storedCounts = await page.evaluate(async () => {
    const cache = await caches.open('marra-knowledge-a');
    const keys = (await cache.keys()).filter(key => new URL(key.url).pathname.startsWith('/__marra/read-count/'));
    return Promise.all(keys.map(async key => (await cache.match(key))!.json()));
  });
  expect(storedCounts).toEqual([1]);
});

test('actual no-voice fallback stays visible and respects reduced motion and reduced sound', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('marra-reduced-sound', 'true');
    speechSynthesis.getVoices = () => [{ localService: false, lang: 'en-NG' } as SpeechSynthesisVoice];
    Reflect.set(window, 'unexpectedSpeech', 0);
    Reflect.set(window, 'unexpectedVibration', 0);
    speechSynthesis.speak = () => Reflect.set(window, 'unexpectedSpeech', Number(Reflect.get(window, 'unexpectedSpeech')) + 1);
    navigator.vibrate = () => { Reflect.set(window, 'unexpectedVibration', Number(Reflect.get(window, 'unexpectedVibration')) + 1); return true; };
  });
  await page.goto('/reader');
  await page.getByRole('button', { name: 'Hear it', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cannot speak', exact: true })).toBeVisible();
  await expect(page.locator('.reader-message')).toBeVisible();
  await expect(page.locator('.reader-slip')).toHaveAttribute('data-reader-kind', 'no-voice');
  await page.getByRole('button', { name: 'Hear it again', exact: true }).click();
  expect(await page.evaluate(() => Reflect.get(window, 'unexpectedSpeech'))).toBe(0);
  expect(await page.evaluate(() => Reflect.get(window, 'unexpectedVibration'))).toBe(0);
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await page.screenshot({ path: `screenshots/reader-no-voice-live-${width}.png`, fullPage: true });
  }
});

for (const failure of ['constructor', 'resume', 'ended', 'close-reject', 'close-hang'] as const) {
  test(`earcon ${failure} failure preserves the slip and allows automatic speech and Replay`, async ({ page }) => {
    await page.addInitScript(installLocalVoiceFixture);
    await page.addInitScript(mode => {
      localStorage.removeItem('marra-reduced-sound');
      const spoken: string[] = [];
      Reflect.set(window, 'spokenParts', spoken);
      speechSynthesis.speak = utterance => { spoken.push(utterance.text); queueMicrotask(() => utterance.dispatchEvent(new Event('end'))); };
      class Context {
        currentTime = 0;
        destination = {};
        constructor() { if (mode === 'constructor') throw new Error('Audio unavailable'); }
        resume(): Promise<void> { return mode === 'resume' ? new Promise(() => {}) : Promise.resolve(); }
        close(): Promise<void> {
          if (mode === 'close-reject') return Promise.reject(new Error('Audio close failed'));
          return mode === 'close-hang' ? new Promise(() => {}) : Promise.resolve();
        }
        createOscillator() {
          const node = { type: '', frequency: { setValueAtTime: () => {} }, connect: () => {}, start: () => {},
            onended: null as (() => void) | null, stop: () => { if (mode !== 'ended') queueMicrotask(() => node.onended?.()); } };
          return node;
        }
        createGain() { return { gain: { setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} }; }
      }
      Reflect.set(window, 'AudioContext', Context);
    }, failure);
    const anchors = practiceAnchors('Marra Practice Bank');
    const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId: 'earconfailurepracticea',
      anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) });
    await page.goto('/qr#' + code);
    await page.getByRole('button', { name: 'Save on this phone' }).click();
    await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
    await page.goto('/reader/input');
    await page.getByLabel('Alert', { exact: true }).fill('Marra Practice Bank debit 10 to Kora balance 100 end');
    await page.getByRole('button', { name: 'Open reading' }).click();
    await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'spokenParts') as string[]).length)).toBe(3);
    await expect(page.locator('.reader-amount')).toContainText('10');
    await expect(page.locator('.reader-party')).toContainText('Kora');
    await expect(page.locator('.reader-slip')).not.toHaveAttribute('data-reader-kind', 'no-voice');
    await page.getByRole('button', { name: 'Hear it again', exact: true }).click();
    await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'spokenParts') as string[]).length)).toBe(6);
    await expect(page.locator('.reader-amount')).toContainText('10');
    await expect(page.locator('.reader-party')).toContainText('Kora');
  });
}

test('setup tests the real voice path and marks an unavailable offline voice before saving', async ({ page }) => {
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => [{ localService: false, lang: 'en-NG' } as SpeechSynthesisVoice];
  });
  const anchors = practiceAnchors('Marra Practice Bank');
  const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId: 'voicepreviewpracticeaa',
    anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) });
  await page.goto('/qr#' + code);
  await page.getByRole('button', { name: /Hear a sample/ }).click();
  await expect(page.locator('#preview-voice-status')).toHaveText('No offline voice for this language is installed. Ask your helper to install one.');
  await expect(page.locator('#preview-voice svg path')).toHaveAttribute('d', 'M3 9h4l5-4v14l-5-4H3zM17 9l5 6m0-6-5 6');
  await expect(page.getByRole('button', { name: 'Save on this phone' })).toBeEnabled();
  for (const width of [360, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : width === 320 ? 568 : 640 });
    await page.screenshot({ path: `screenshots/setup-no-voice-${width}.png`, fullPage: true });
  }
});
