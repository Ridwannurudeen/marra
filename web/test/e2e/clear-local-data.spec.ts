import { expect, test } from '@playwright/test';
import { preparePractice } from '../../../engine/ts/src/index';
import { encodeSetup } from '../../src/setup';
import { installLocalVoiceFixture } from './local-voice';

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.addInitScript(installLocalVoiceFixture);
});

test('a reader can cancel, then clear local data offline after another tab releases IndexedDB', async ({ page, context }) => {
  const template = await preparePractice('credit');
  const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en',
    sessionId: 'clearpracticeaaaaaaaaa', hash: template.hash, canonical: template.canonical, anchors: template.anchors });
  await page.goto('/qr#' + code);
  await page.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(page.getByText('Ready offline', { exact: true })).toBeVisible();
  await page.goto('/reader/input');
  await page.getByLabel('Alert', { exact: true }).fill('Kite Practice Bank credit 12.50 from Vezqari balance 100 end');
  await page.getByRole('button', { name: 'Open reading' }).click();
  await expect(page.locator('.reader-party')).toHaveText('Vezqari');
  const holder = await context.newPage();
  await holder.goto('/privacy-policy.html');
  await holder.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('fictional-held-reader', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('example');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { Reflect.set(window, 'heldDatabase', request.result); resolve(); };
  }));
  await page.evaluate(async () => {
    localStorage.setItem('marra-reduced-sound', 'true');
    sessionStorage.setItem('marra-call-evidence-a', 'synthetic');
    const current = (await caches.keys()).find(key => key.startsWith('marra-shell-'))!;
    await (await caches.open(current)).put('/private-test', new Response('fictional'));
    await (await caches.open('marra-shell-old')).put('/private-test', new Response('fictional'));
    const setup = (await caches.match('/__marra/setup', { cacheName: 'marra-knowledge-a' }))!;
    await (await caches.open('another-app')).put('/__marra/setup', setup.clone());
    await (await caches.open('marra-knowledge-old')).put('/__marra/setup', setup);
  });
  await page.getByRole('button', { name: 'Proof', exact: true }).click();
  await page.getByRole('link', { name: 'Clear local data', exact: true }).click();
  await page.getByRole('button', { name: 'Clear local data', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(await page.evaluate(async () => (await caches.match('/__marra/setup', { cacheName: 'marra-knowledge-a' }))?.ok)).toBe(true);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Clear local data', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear local data', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Close other Marra tabs');
  await expect(page).toHaveURL(/\/privacy/);
  await holder.evaluate(() => (Reflect.get(window, 'heldDatabase') as IDBDatabase).close());
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Try a practice alert' })).toBeVisible();
  const state = await page.evaluate(async () => {
    const keys = await caches.keys();
    const current = keys.find(key => key.startsWith('marra-shell-'))!;
    return { knowledge: keys.filter(key => key.startsWith('marra-knowledge-')), oldShell: keys.includes('marra-shell-old'),
      privateEntry: !!await caches.match('/private-test', { cacheName: current }), foreign: !!await caches.match('/__marra/setup', { cacheName: 'another-app' }),
      local: localStorage.length, session: sessionStorage.length, databases: (await indexedDB.databases()).map(db => db.name) };
  });
  expect(state).toEqual({ knowledge: [], oldShell: false, privateEntry: false, foreign: true, local: 0, session: 0, databases: [] });
  await page.goto('/reader/input');
  await expect(page.getByRole('button', { name: 'Use a practice alert' })).toHaveCount(0);
  await expect(page.getByLabel('Alert', { exact: true })).toBeVisible();
});

test('clearing from the desk retires an open reader and Back cannot revive its earlier reading', async ({ page, context }) => {
  const reader = await context.newPage();
  const template = await preparePractice('credit');
  const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en',
    sessionId: 'clearpracticeaaaaaaaaa', hash: template.hash, canonical: template.canonical, anchors: template.anchors });
  await reader.goto('/qr#' + code);
  await reader.getByRole('button', { name: 'Save on this phone' }).click();
  await expect(reader.getByText('Ready offline', { exact: true })).toBeVisible();
  await reader.goto('/reader/input');
  await reader.getByLabel('Alert', { exact: true }).fill('Kite Practice Bank credit 12.50 from Vezqari balance 100 end');
  await reader.getByRole('button', { name: 'Open reading' }).click();
  await expect(reader.locator('.reader-party')).toHaveText('Vezqari');
  await reader.getByRole('button', { name: 'Proof', exact: true }).click();
  await expect(reader.getByRole('dialog')).toContainText('Vezqari');
  const witness = await context.newPage();
  await witness.goto('/privacy-policy.html');
  await witness.evaluate(() => {
    const result = new BroadcastChannel('fixture-reader-retirement');
    result.onmessage = event => { document.title = String(event.data); result.close(); };
  });
  await reader.evaluate(() => {
    const app = document.querySelector('#app')!;
    const dialog = document.querySelector('#reader-proof-dialog')!;
    const result = new BroadcastChannel('fixture-reader-retirement');
    const observer = new MutationObserver(() => {
      if (app.hasChildNodes()) return;
      result.postMessage(dialog.isConnected ? 'Private dialog present' : 'Private dialog removed');
      observer.disconnect(); result.close();
    });
    observer.observe(app, { childList: true });
  });
  await page.goto('/setup');
  await page.getByRole('link', { name: 'Clear local data', exact: true }).click();
  await page.getByRole('button', { name: 'Clear local data', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear local data', exact: true }).click();
  await expect(witness).toHaveTitle('Private dialog removed');
  await expect(page).toHaveURL(/\/$/);
  await expect(reader).toHaveURL(/\/$/);
  await reader.goBack();
  await expect(reader.locator('body')).not.toContainText('Vezqari');
  await expect(reader.getByRole('button', { name: 'Use a practice alert' })).toHaveCount(0);
  expect(await reader.evaluate(async () => !!await caches.match('/__marra/setup', { cacheName: 'marra-knowledge-a' }))).toBe(false);
});

test('an incomplete offline shell still erases private data and can reopen after reconnecting', async ({ page, context }) => {
  await page.goto('/privacy');
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  const missing = await page.evaluate(async () => {
    const current = (await caches.keys()).find(key => key.startsWith('marra-shell-'))!;
    const shell = await caches.open(current);
    const asset = (await shell.keys()).find(request => request.url.endsWith('.woff2'))!;
    await shell.delete(asset);
    await (await caches.open('marra-knowledge-a')).put('/__marra/setup', new Response('fictional'));
    localStorage.setItem('example', 'fixture');
    return asset.url;
  });
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Clear local data', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear local data', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Local data cleared');
  await expect(page.getByRole('status')).toContainText('Reconnect');
  expect(await page.evaluate(async () => ({ names: (await caches.keys()).filter(key => key.startsWith('marra-knowledge-')),
    preferences: localStorage.length }))).toEqual({ names: [], preferences: 0 });
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Open Marra', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(async path => (await caches.match(path))?.ok, missing)).toBe(true);
});

test.describe('without a controlling worker', () => {
  test.use({ serviceWorkers: 'block' });
  test('waits for the public first-run document when the browser reports online', async ({ page, context, baseURL }) => {
    let reachable = false, attempts = 0;
    await context.route(new URL(baseURL!).origin + '/?*', route => {
      if (new URL(route.request().url()).searchParams.has('marra-reopen')) {
        attempts++;
        if (!reachable) return route.abort();
      }
      return route.continue();
    });
    await page.goto('/privacy');
    expect(await page.evaluate(() => navigator.onLine && !navigator.serviceWorker.controller)).toBe(true);
    await page.evaluate(() => localStorage.setItem('fixture', 'private'));
    await page.getByRole('button', { name: 'Clear local data', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Clear local data', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Reconnect');
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    reachable = true;
    await page.getByRole('button', { name: 'Open Marra', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Try a practice alert' })).toBeVisible();
    expect(attempts).toBe(2);
  });
});
