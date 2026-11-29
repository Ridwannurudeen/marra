import { test, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { emptyFields, speechEvents } from '../../../engine/ts/src/index';
import { readerSlip, fitReaderAmount } from '../../src/reader/view';
import type { SlipOptions } from '../../src/reader/view';
import type { ReaderLanguage, ReaderResult } from '../../src/reader';

const viewports = [{ width: 360, height: 640 }, { width: 320, height: 568 }, { width: 1280, height: 900 }];
const languages = ['en', 'ha', 'hi'] as const;
const states = ['in', 'out', 'fee', 'failed', 'reversal', 'unknown-sender', 'balance-mismatch', 'secret-code', 'no-template', 'repeat', 'ready', 'no-voice', 'pasted'] as const;
type State = typeof states[number];

function fixture(state: State, language: ReaderLanguage): ReaderResult | null {
  if (state === 'ready') return null;
  const fields = { ...emptyFields(state === 'out' ? 'debit' : 'credit'), amount: '840000', currency: language === 'hi' ? 'INR' : 'NGN',
    counterparty: language === 'ha' ? 'Ɗanladi Ƙofar' : language === 'hi' ? 'रीना शर्मा' : 'Kora' };
  const base: ReaderResult = { status: 'matched', kind: state === 'out' ? 'debit' : 'credit', hash: 'A'.repeat(64), fields,
    warnings: [], balance: null, modelCalls: 0,
    events: speechEvents({ kind: state === 'out' ? 'debit' : 'credit', fields, verified: true, sender: 'Kite Bank', action: 'replay', offlineNameVoice: false }) };
  if (state === 'fee' || state === 'failed' || state === 'reversal') {
    base.kind = state;
    if (state === 'fee') base.fields = { ...fields, amount: null, fee: '5000' };
    base.events = speechEvents({ kind: state, fields: base.fields!, verified: true, sender: 'Kite Bank', action: 'replay', offlineNameVoice: false });
  }
  if (state === 'unknown-sender' || state === 'pasted') return { ...base, status: 'unknown', kind: 'unknown', warnings: ['unknown-sender'], events: [{ phrase: 'unknown-sender' }, { phrase: 'private-message' }] };
  if (state === 'balance-mismatch') return { ...base, warnings: ['balance-mismatch'] };
  if (state === 'secret-code') return { ...base, status: 'secret', kind: 'unknown', hash: null, fields: null, events: [{ phrase: 'secret-code' }] };
  if (state === 'no-template') return { ...base, status: 'unmatched', kind: 'unknown', hash: null, fields: null, warnings: ['no-match'], events: [{ phrase: 'private-message' }] };
  if (state === 'repeat') return { ...base, status: 'duplicate', events: [] };
  return base;
}

test('every reader state fits the real Counterfoil stylesheet in English, Hausa and Hindi', async ({ page }) => {
  test.setTimeout(120_000);
  await mkdir('screenshots', { recursive: true });
  const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8')) as Record<string, { css?: string[] }>;
  const css = manifest['index.html'].css![0];
  await page.goto('/reader');
  const captures: { file: string; state: string; language: string; viewport: { width: number; height: number }; evidence: string }[] = [];
  for (const language of languages) for (const state of states) for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const options: SlipOptions = { source: state === 'pasted' ? 'paste' : 'listener', practice: true, offline: false, noVoice: state === 'no-voice' };
    const html = readerSlip(fixture(state, language), language, options);
    await page.setContent(`<!doctype html><html lang="${language}"><head><link rel="stylesheet" href="/${css}"></head><body>${html}</body></html>`);
    await page.locator('.wordmark').evaluate((element, android) => { element.append(android ? ' · Android preview' : ' · Preview'); }, state === 'balance-mismatch');
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.evaluate(fitReaderAmount);
    const geometry = await page.evaluate(() => {
      const replay = document.querySelector('#replay')!.getBoundingClientRect();
      const band = document.querySelector('.band')!.getBoundingClientRect();
      const title = document.querySelector('.band h1')!.getBoundingClientRect();
      const amount = document.querySelector('.reader-amount');
      const string = document.querySelector('.amount-string');
      const amountStyle = amount ? getComputedStyle(amount) : null;
      const content = Array.from(document.querySelector('.slip-body')!.children).map(element => element.getBoundingClientRect());
      return { overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
        replayBottom: replay.bottom, replayTop: replay.top, bandBottom: band.bottom, titleBottom: title.bottom,
        contentTop: Math.min(...content.map(rect => rect.top)), contentBottom: Math.max(...content.map(rect => rect.bottom)),
        footTop: document.querySelector('.reader-foot')!.getBoundingClientRect().top,
        amountOverflow: amount && string && amountStyle ? string.getBoundingClientRect().width > amount.clientWidth - parseFloat(amountStyle.paddingLeft) - parseFloat(amountStyle.paddingRight) + 1 : false };
    });
    expect(geometry.overflow, `${state}/${language}/${viewport.width}: page reflow`).toBe(false);
    expect(geometry.replayBottom, `${state}/${language}/${viewport.width}: Replay below fold`).toBeLessThanOrEqual(viewport.height);
    expect(geometry.replayTop).toBeGreaterThan(geometry.bandBottom);
    expect(geometry.titleBottom, `${state}/${language}/${viewport.width}: band phrase clipped`).toBeLessThanOrEqual(geometry.bandBottom);
    expect(geometry.amountOverflow, `${state}/${language}/${viewport.width}: amount overflow`).toBe(false);
    expect(geometry.contentTop, `${state}/${language}/${viewport.width}: content touches the state band`).toBeGreaterThanOrEqual(geometry.bandBottom + 6);
    expect(geometry.contentBottom, `${state}/${language}/${viewport.width}: content touches the playback area`).toBeLessThanOrEqual(geometry.footTop - 6);
    const filename = `reader-${state}-${language}-${viewport.width}.png`;
    await page.screenshot({ path: 'screenshots/' + filename, fullPage: true });
    captures.push({ file: filename, state, language, viewport, evidence: state === 'balance-mismatch' ? 'Synthetic Android-listener design preview; web paste cannot produce balance warnings.' : 'Synthetic design preview using actual shared reader renderer and built stylesheet; no source authentication or live voice claim.' });
  }
  await writeFile('screenshots/reader-states.json', JSON.stringify(captures, null, 2) + '\n');
});

test('amount fitting handles seven digits, CFA suffix, fractions, Arabic names and reduced motion', async ({ page }) => {
  const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8')) as Record<string, { css?: string[] }>;
  await page.goto('/reader');
  await page.setViewportSize({ width: 320, height: 568 });
  for (const [currency, amount, language] of [['NGN', '125000000', 'ha'], ['XOF', '1250000', 'fr'], ['INR', '125000050', 'hi']] as const) {
    const result = fixture('in', language)!;
    result.fields = { ...result.fields!, amount, currency, counterparty: 'فاطمة محمد' };
    await page.setContent(`<html lang="${language}"><head><link rel="stylesheet" href="/${manifest['index.html'].css![0]}"></head><body>${readerSlip(result, language, { source: 'listener', practice: true, offline: false })}</body></html>`);
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.evaluate(fitReaderAmount);
    await expect(page.locator('.reader-amount')).toHaveCSS('direction', 'ltr');
    await expect(page.locator('.reader-party bdi')).toHaveCSS('direction', 'rtl');
    const widths = await page.evaluate(() => ({ content: document.querySelector('.amount-string')!.getBoundingClientRect().width, box: document.querySelector('.reader-amount')!.clientWidth }));
    expect(widths.content).toBeLessThanOrEqual(widths.box);
  }
  await page.locator('.replay').evaluate(element => element.classList.add('playing'));
  await expect(page.locator('.replay')).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.replay')).toHaveCSS('animation-name', 'replay-response');
});

test('font gate specimen shows the shipped hooked letters, currency signs and plain zero', async ({ page }) => {
  const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8')) as Record<string, { css?: string[] }>;
  await page.goto('/reader');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.setContent(`<html lang="en"><head><link rel="stylesheet" href="/${manifest['index.html'].css![0]}"></head><body class="input-page"><h1>Font gate</h1><p>Andika 400</p><p style="font-size:30px">ɓ ɗ ƙ ƴ Ɓ Ɗ Ƙ Ƴ<br>₦ ₹ 0 8400</p><p>Andika 700</p><p style="font-size:30px;font-weight:700">ɓ ɗ ƙ ƴ Ɓ Ɗ Ƙ Ƴ<br>₦ ₹ 0 8400</p><p>Noto Sans Devanagari</p><p lang="hi" style="font-size:30px">पैसे आए ₹8,400</p></body></html>`);
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.screenshot({ path: 'screenshots/font-gate-360.png', fullPage: true });
});
