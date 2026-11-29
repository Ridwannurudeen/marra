import { test, expect } from '@playwright/test';
import { startUnknownServers } from './unknown-server';
import { locale } from '../../src/locales';

let parentOrigin: string;
let childOrigin: string;
let closeServers: (() => Promise<void>) | undefined;
let unexpectedRequests: string[];

test.beforeAll(async () => {
  const fixture = await startUnknownServers();
  parentOrigin = fixture.parentOrigin;
  childOrigin = fixture.childOrigin;
  closeServers = fixture.close;
});

test.afterAll(async () => { await closeServers?.(); });

test.beforeEach(async ({ context }) => {
  unexpectedRequests = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const fixturePath = ['/', '/entry.js', '/flow.js', '/flow.css'].includes(url.pathname) ||
      /^\/(flow|flow-blocked|flow-pending)\/(en|ha|sw|hi|fr)$/.test(url.pathname);
    if (![parentOrigin, childOrigin].includes(url.origin) || !fixturePath ||
        url.search || url.hash || request.method() !== 'GET') {
      unexpectedRequests.push(request.method() + ' ' + request.url());
      await route.abort();
    } else await route.continue();
  });
});
test.afterEach(() => { expect(unexpectedRequests).toEqual([]); });

test('two real origins exchange only a closed shape and reconstruct values in the parent', async ({ page }) => {
  await page.goto(parentOrigin);
  await page.waitForFunction(() => window.unknownParent !== undefined);
  const result = await page.evaluate(async () => {
    const reading = await window.unknownParent.start();
    return { kind: reading.kind, amount: reading.localFields.amount, trusted: reading.trusted,
      numericSpeech: reading.speechPolicy.numericBlankSpeech, origin: reading.origin, bytes: reading.payloadBytes };
  });
  expect(result).toEqual({ kind: 'unknown', amount: '1975', trusted: false, numericSpeech: false, origin: 'in_cloud', bytes: 19 });
  const child = page.frames().find(frame => frame.url() === childOrigin + '/')!;
  const isolated = await child.evaluate(() => window.unknownChild);
  expect(isolated).toMatchObject({ parentDomDenied: true, parentStorageAbsent: true, parentDatabaseAbsent: true });
  expect(isolated.requests).toHaveLength(1);
  expect(isolated.requests[0].shape).toBe('{WORD} {NUM} {WORD}');
  expect(Object.keys(isolated.requests[0]).sort()).toEqual(['locale', 'requestId', 'shape', 'version']);
  expect(isolated.windowMessages.length).toBeGreaterThan(0);
  expect(isolated.portMessages.length).toBeGreaterThan(0);
  expect(JSON.stringify(isolated)).not.toMatch(/Notice|Virelcanary|19\.75/);
  expect((await fetch(childOrigin + '/reader')).status).toBe(404);
  expect((await fetch(childOrigin + '/sw.js')).status).toBe(404);
  await expect(page.evaluate(() => window.unknownParent.start())).rejects.toThrow();
  expect(await child.evaluate(() => window.unknownChild.requests.length)).toBe(1);
});

test('cancelling an in-flight cross-origin request aborts generation and discards its result', async ({ page }) => {
  await page.goto(parentOrigin);
  await page.waitForFunction(() => window.unknownParent !== undefined);
  await page.evaluate(() => { void window.unknownParent.start('fr').catch(() => { window.unknownParent.rejected = true; }); });
  const child = page.frames().find(frame => frame.url() === childOrigin + '/')!;
  await expect.poll(() => child.evaluate(() => window.unknownChild.requests.length)).toBe(1);
  await page.evaluate(() => window.unknownParent.cancel());
  await expect.poll(() => child.evaluate(() => window.unknownChild.aborted)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.unknownParent.rejected)).toBe(true);
  expect(JSON.stringify(await child.evaluate(() => window.unknownChild))).not.toMatch(/Notice|Virelcanary|19\.75/);
});

test('unrelated widget ports remain usable while the companion waits for its own request', async ({ page }) => {
  await page.goto(parentOrigin);
  await page.waitForFunction(() => window.unknownParent !== undefined);
  const child = page.frames().find(frame => frame.url() === childOrigin + '/')!;
  await child.waitForFunction(() => window.unknownChild !== undefined);
  const fromParent = await page.evaluate(childOrigin => new Promise<string>((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error('Widget port closed')); }, 2000);
    channel.port1.onmessage = event => { clearTimeout(timer); channel.port1.close(); resolve(String(event.data)); };
    document.querySelector('iframe')!.contentWindow!.postMessage({ type: 'fixture-widget' }, childOrigin, [channel.port2]);
    channel.port1.postMessage('ping');
  }), childOrigin);
  expect(fromParent).toBe('widget-ack');
  const fromSelf = await child.evaluate(() => new Promise<string>((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error('Widget port closed')); }, 2000);
    channel.port1.onmessage = event => { clearTimeout(timer); channel.port1.close(); resolve(String(event.data)); };
    window.postMessage({ type: 'fixture-widget' }, location.origin, [channel.port2]);
    channel.port1.postMessage('ping');
  }));
  expect(fromSelf).toBe('widget-ack');
  expect(await child.evaluate(() => window.unknownChild.requests.length)).toBe(0);
  expect(await page.evaluate(async () => (await window.unknownParent.start()).trusted)).toBe(false);
});

const flowCases = [
  { language: 'en', affirmative: 'yes', recognition: 'en-US' },
  { language: 'fr', affirmative: 'oui', recognition: 'fr-FR' },
  { language: 'ha', affirmative: 'i', recognition: 'ha-NG' },
  { language: 'sw', affirmative: 'ndiyo', recognition: 'sw-KE' },
  { language: 'hi', affirmative: 'हाँ', recognition: 'hi-IN' },
] as const;

for (const { language, affirmative, recognition } of flowCases) {
  test(`localized ${language} flow waits for completed speech and local voice before disclosure`, async ({ page }) => {
    const ui = locale(language).ui;
    await page.goto(parentOrigin + '/flow/' + language);
    await page.waitForFunction(() => window.unknownFlow !== undefined);
    await page.locator('footer button').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveAttribute('lang', language);
    await expect(dialog.locator('pre')).toHaveText('{WORD} {WORD} {NUM} {WORD}');
    await expect(page.locator('iframe')).toHaveCount(0);
    await dialog.locator('[data-unknown-approve]').click();
    await expect.poll(() => page.evaluate(() => window.unknownFlow.spoken.length)).toBeGreaterThan(0);
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await page.evaluate(() => window.unknownFlow.requests)).toBe(0);
    await page.evaluate(() => window.unknownFlow.completePrompt());
    await expect.poll(() => page.evaluate(() => window.unknownFlow.listening)).toBe(true);
    expect(await page.evaluate(() => window.unknownFlow.recognitionLanguage)).toBe(recognition);
    expect(await page.evaluate(() => window.unknownFlow.localRecognition)).toBe(true);
    expect(await page.evaluate(() => window.unknownFlow.requests)).toBe(0);
    await page.evaluate(word => window.unknownFlow.answer(word), affirmative);
    await expect(dialog.locator('[data-unknown-source]')).toHaveAttribute('data-unknown-source', 'in_cloud');
    await expect(dialog.getByText(ui.unknownUnconfirmed, { exact: true })).toBeVisible();
    await expect(dialog.locator('[data-unknown-fields]')).toContainText(/19[.,]75/);
    expect(await page.evaluate(() => window.unknownFlow.requests)).toBe(1);
    expect(await page.evaluate(() => window.unknownFlow.settled)).toBe(1);
    expect(await page.evaluate(() => window.unknownFlow.stopped)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.unknownFlow.spoken.join(' '))).not.toMatch(/19\.75|Virelcanary/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await dialog.locator('[data-unknown-close]').click();
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(page.locator('iframe')).toHaveCount(0);
  });
}

test('all five blocked locales remain local and translated', async ({ page }) => {
  for (const { language } of flowCases) {
    await page.goto(parentOrigin + '/flow-blocked/' + language);
    await page.waitForFunction(() => window.unknownFlow !== undefined);
    await expect(page.locator('footer button')).toHaveText(locale(language).ui.unknownReview);
    await page.locator('footer button').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveAttribute('lang', language);
    const approval = dialog.locator('[data-unknown-approve]');
    if (await approval.count()) await expect(approval).toBeDisabled();
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await page.evaluate(() => window.unknownFlow.spoken.length)).toBe(0);
    expect(await page.evaluate(() => window.unknownFlow.requests)).toBe(0);
  }
});

test('a spoken denial sends nothing', async ({ page }) => {
  await page.goto(parentOrigin + '/flow/en');
  await page.waitForFunction(() => window.unknownFlow !== undefined);
  await page.locator('footer button').click();
  await page.locator('[data-unknown-approve]').click();
  await expect.poll(() => page.evaluate(() => window.unknownFlow.spoken.length)).toBeGreaterThan(0);
  await page.evaluate(() => window.unknownFlow.completePrompt());
  await expect.poll(() => page.evaluate(() => window.unknownFlow.listening)).toBe(true);
  await page.evaluate(() => window.unknownFlow.answer('no'));
  await expect.poll(() => page.evaluate(() => window.unknownFlow.listening)).toBe(false);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await page.evaluate(() => window.unknownFlow.requests)).toBe(0);
  await expect(page.locator('[data-unknown-result]')).not.toBeVisible();
});

test('a replaced reading ignores late speech completion', async ({ page }) => {
  await page.goto(parentOrigin + '/flow/en');
  await page.waitForFunction(() => window.unknownFlow !== undefined);
  await page.locator('footer button').click();
  await page.locator('[data-unknown-approve]').click();
  await expect.poll(() => page.evaluate(() => window.unknownFlow.spoken.length)).toBeGreaterThan(0);
  await page.evaluate(() => { window.unknownFlow.invalidate(); window.unknownFlow.completePrompt(); });
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await page.evaluate(() => window.unknownFlow.requests)).toBe(0);
  expect(await page.evaluate(() => window.unknownFlow.listening)).toBe(false);
});

test('closing an in-flight explanation aborts transport and removes the child', async ({ page }) => {
  await page.goto(parentOrigin + '/flow-pending/fr');
  await page.waitForFunction(() => window.unknownFlow !== undefined);
  await page.locator('footer button').click();
  await page.locator('[data-unknown-approve]').click();
  await expect.poll(() => page.evaluate(() => window.unknownFlow.spoken.length)).toBeGreaterThan(0);
  await page.evaluate(() => window.unknownFlow.completePrompt());
  await expect.poll(() => page.evaluate(() => window.unknownFlow.listening)).toBe(true);
  await page.evaluate(() => window.unknownFlow.answer('oui'));
  await expect.poll(() => page.evaluate(() => window.unknownFlow.requests)).toBe(1);
  await page.locator('[data-unknown-close]').click();
  await expect.poll(() => page.evaluate(() => window.unknownFlow.settled)).toBe(1);
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
});
