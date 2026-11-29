import { test, expect, type Page } from '@playwright/test';
import { deleteApp } from 'firebase/app';
import { Timestamp, terminate } from 'firebase/firestore';
import { googleMember, initializeDataFirebase } from '../../src/data';
import { skeletonHash } from '../../../engine/ts/src/index';
import { locale } from '../../src/locales';
import { encodeSetup, type ProductionSetup } from '../../src/setup';
import type { LibraryHealth } from '../../src/storage';
import { google, seedDocuments } from '../emulator/seed';
import { installLocalVoiceFixture } from './local-voice';
import { seedScreens } from './seed';

interface SavedReader {
  setup: ProductionSetup;
  savedAt: string;
  health: LibraryHealth;
  verifiedSource: string;
}
async function savedReader(page: Page): Promise<SavedReader> {
  return page.evaluate(async () => {
    const response = await caches.match('/__marra/setup');
    if (!response) throw new Error('Reader setup was not saved');
    return response.json() as Promise<SavedReader>;
  });
}
async function refreshReader(page: Page, code: string): Promise<SavedReader> {
  await page.goto('/qr#' + code);
  await page.getByRole('button', { name: 'Save on this phone', exact: true }).click();
  await expect(page.locator('.reader-slip')).toBeVisible();
  await expect(page).toHaveURL('/reader');
  return savedReader(page);
}

test('Rules 6.2 reader quarantines a retirement, preserves offline last-sync and recovers only after fresh quorum checks', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.addInitScript(installLocalVoiceFixture);
  const seeded = await seedScreens();
  const third = initializeDataFirebase({ persistentCache: false, appName: 'retirement-browser-third' });
  try {
    await google(third.auth, 'retirement-browser-third');
    const code = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot: seeded.snapshot });
    const original = await refreshReader(page, code);
    expect(original.setup.snapshot.templates.map(template => template.hash)).toEqual([seeded.hash]);
    expect(original.verifiedSource).toBe('unverified');
    expect(original.health.quarantined).toEqual([]);
    const usage = await seeded.first.client.getOwnUsage();
    await seeded.first.client.withdrawTeacher(seeded.hash);
    expect(await seeded.first.client.getOwnUsage()).toEqual(usage);

    const retired = await refreshReader(page, code);
    expect(retired.setup.snapshot.templates).toEqual([]);
    expect(retired.setup.snapshot.bindings).toEqual([]);
    expect(retired.health.quarantined).toEqual([{ hash: seeded.hash, reason: 'retired' }]);
    await expect(page.getByText(locale('en').ui.templateRetired, { exact: false })).toBeVisible();
    for (const [width, height] of [[375, 667], [1280, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `screenshots/rev62-reader-retired-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 375, height: 667 });

    await context.setOffline(true);
    await page.reload();
    expect((await savedReader(page)).savedAt).toBe(retired.savedAt);
    await page.locator('#reader-proof').click();
    await expect(page.locator('.reader-sync')).toContainText(locale('en').ui.lastSync);
    await expect(page.locator('.reader-sync')).toContainText(locale('en').ui.noLiveRevocation);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await context.setOffline(false);

    await third.client.commitTemplate({ hash: seeded.hash, source: 'listener', onDeviceAudit: true });
    expect(await third.client.getRetirementMarker(seeded.hash)).toBeUndefined();
    expect((await refreshReader(page, code)).setup.snapshot.templates).toEqual([]);
    const frame = seeded.snapshot.templates[0];
    await third.client.castTypeVote(seeded.hash, frame.typing);
    expect((await refreshReader(page, code)).setup.snapshot.bindings).toEqual([]);
    await third.client.castSenderVote(seeded.hash, 'app:com.kite.bank', seeded.snapshot.bindings[0].plan);
    const restored = await refreshReader(page, code);
    expect(restored.setup.snapshot.templates.map(template => template.hash)).toEqual([seeded.hash]);
    expect(restored.setup.snapshot.bindings[0].plan).toEqual(seeded.snapshot.bindings[0].plan);
    expect(restored.health.quarantined).toEqual([]);
    expect(restored.verifiedSource).toBe('unverified');
    await expect(page.getByText(locale('en').ui.templateRetired, { exact: false })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: 'screenshots/rev62-reader-restored-375.png', fullPage: true });
  } finally {
    await context.setOffline(false);
    await terminate(third.db); await deleteApp(third.app);
    await seeded.cleanup();
  }
});

test('Rules 6.2 desk warns on an Admin marker and commits no join or charge', async ({ page, context }) => {
  test.setTimeout(90_000);
  const seeded = await seedScreens();
  const joining = initializeDataFirebase({ persistentCache: false, appName: 'retirement-browser-admin' });
  try {
    await google(joining.auth, 'retirement-browser-admin');
    await seedDocuments({ [`retired/${seeded.hash}`]: { retiredAt: Timestamp.fromMillis(2000), admin: true } });
    const before = await seeded.second.client.getTemplate(seeded.hash);
    await page.addInitScript(() => { Reflect.set(window, 'LanguageModel', { availability: async () => 'available' }); });
    await context.route(/^https:\/\/(?:unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
    await page.goto('/icon.svg');
    await page.evaluate(user => { sessionStorage.setItem('firebase:authUser:demo-marra-web-placeholder:[DEFAULT]', JSON.stringify(user)); }, joining.auth.currentUser!.toJSON());
    await page.goto('/teacher');
    await expect(page.locator('#account-chip')).toBeVisible();
    await page.locator('#teacher-existing-hash').fill(seeded.hash);
    await page.locator('#select-existing').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const disclosure = JSON.parse(await dialog.locator('pre').innerText()) as { phase: string; requests: { path: string }[] };
    expect(disclosure.phase).toBe('read');
    expect(disclosure.requests.map(request => request.path)).toContain(`retired/${seeded.hash}`);
    await dialog.locator('#send-fields').click();
    await expect(page.locator('#existing-status')).toHaveText(locale('en').ui.adminRetired);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#contribute')).toHaveCount(0);
    await expect(page.locator('#teacher-result')).toBeEmpty();
    expect(await seeded.second.client.getTemplate(seeded.hash)).toEqual(before);
    expect(await joining.client.getOwnTeacher(seeded.hash)).toBeNull();
    expect(await joining.client.getOwnUsage()).toBeUndefined();
    expect(await joining.client.getRetirementMarker(seeded.hash)).toEqual({ retiredAt: Timestamp.fromMillis(2000), admin: true });
    for (const [width, height] of [[375, 667], [1280, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `screenshots/rev62-admin-retired-warning-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 375, height: 667 });
  } finally {
    await terminate(joining.db); await deleteApp(joining.app);
    await seeded.cleanup();
  }
});

test('Rules 6.2 desk starts a zero-support retired quorum only through a separately reviewed action', async ({ page, context }) => {
  test.setTimeout(90_000);
  const seeded = await seedScreens();
  const joining = initializeDataFirebase({ persistentCache: false, appName: 'retirement-browser-start' });
  const anchors = ['', ' Bank posted debit NGN ', ' to ', ' balance ', ' end'];
  const hash = await skeletonHash(anchors);
  try {
    await google(joining.auth, 'retirement-browser-start');
    await seeded.first.client.startTemplate({ hash, source: 'listener', onDeviceAudit: true });
    await seeded.second.client.commitTemplate({ hash, source: 'listener', anchors, onDeviceAudit: true });
    await seeded.first.client.withdrawTeacher(hash);
    await seeded.second.client.withdrawTeacher(hash);
    const marker = await seeded.second.client.getRetirementMarker(hash);
    const before = await seeded.second.client.getTemplate(hash);
    expect(before).toMatchObject({ teacherCount: 0, trusted: false });
    await page.addInitScript(() => {
      Reflect.set(window, 'LanguageModel', { availability: async () => 'available', create: async () => ({ destroy: () => {}, prompt: async (messages: { content: { type: string; value: string }[] }[]) => {
        const prompt = messages.flatMap(message => message.content).filter(part => part.type === 'text').map(part => part.value).join('');
        if (prompt.includes('Classify')) return JSON.stringify({ allowed: true });
        if (prompt.includes('Assign a semantic')) throw new Error('Resolved extractions must not request typing');
        const match = prompt.match(/Kite Bank posted debit (NGN) (\d+) to (\w+) balance (\d+) end/);
        if (!match) throw new Error('Unexpected synthetic prompt');
        return JSON.stringify({ fields: { amount: match[2], currency: match[1], direction: 'debit', counterparty: match[3], balance: match[4], date: null, reference: null, account: null, holderName: null, time: null, fee: null, availableBalance: null, phone: null, branch: null, other: ['Kite'] }, unsupportedComposite: false, moneyProfile: 'NGN_DOT' });
      } }) });
    });
    await context.route(/^https:\/\/(?:unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
    await page.goto('/icon.svg');
    await page.evaluate(user => { sessionStorage.setItem('firebase:authUser:demo-marra-web-placeholder:[DEFAULT]', JSON.stringify(user)); }, joining.auth.currentUser!.toJSON());
    await page.goto('/teacher');
    await expect(page.locator('#account-chip')).toBeVisible();
    const reviews: { phase: string; operations?: { path: string; data: Record<string, unknown>; delete?: boolean }[] }[] = [];
    async function approve(phase: 'read' | 'write') {
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const review = JSON.parse(await dialog.locator('pre').innerText()) as typeof reviews[number];
      expect(review.phase).toBe(phase);
      reviews.push(review);
      await dialog.locator('#send-fields').click();
      return review;
    }
    await page.locator('#teacher-existing-hash').fill(hash);
    await page.locator('#select-existing').click(); await approve('read');
    await expect(page.locator('#existing-status')).toHaveText(locale('en').ui.templateRetired);
    await page.locator('#teacher-samples').fill([
      'Kite Bank posted debit NGN 10 to Ada balance 100 end', 'Kite Bank posted debit NGN 20 to Bo balance 110 end',
      'Kite Bank posted debit NGN 30 to Cy balance 120 end', 'Kite Bank posted debit NGN 40 to Eko balance 130 end',
    ].join('\n'));
    await page.locator('#prepare').click();
    await expect(page.locator('#contribute')).toBeVisible();
    await page.locator('#contribute').click(); await approve('read');
    await expect(page.locator('#start-retired-quorum')).toHaveText('Start a new quorum');
    await page.locator('#teacher-result').evaluate(element => element.insertAdjacentHTML('afterbegin', '<p class="test-data-tag">Synthetic native-model fixture (emulator only)</p>'));
    for (const [width, height] of [[375, 667], [1280, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `screenshots/rev62-start-retired-quorum-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 375, height: 667 });

    await page.locator('#contribute').click(); await approve('read'); await approve('read');
    const denied = await approve('write');
    expect(denied.operations).toHaveLength(4);
    expect(denied.operations![0].data).toMatchObject({ teacherCount: 2, trusted: true });
    await expect(page.locator('#contribution-status')).toHaveText(locale('en').ui.requestFailed);
    expect(await seeded.second.client.getTemplate(hash)).toEqual(before);
    expect(await joining.client.getOwnTeacher(hash)).toBeNull();
    expect(await joining.client.getOwnUsage()).toBeUndefined();
    expect(reviews.filter(review => review.phase === 'write')).toHaveLength(1);

    await page.locator('#start-retired-quorum').click(); await approve('read'); await approve('read');
    const accepted = await approve('write');
    const member = await googleMember('retirement-browser-start');
    expect(accepted.operations!.map(operation => operation.path)).toEqual([`templates/${hash}`, `templates/${hash}/teachers/${member}`, `usage/${member}`]);
    expect(accepted.operations![0].data).toMatchObject({ teacherCount: 1, trusted: false });
    await expect(page.locator('#start-retired-quorum')).toHaveCount(0);
    await expect.poll(() => seeded.second.client.getTemplate(hash)).toMatchObject({ teacherCount: 1, trusted: false });
    expect(await joining.client.getRetirementMarker(hash)).toEqual(marker);
    expect(await joining.client.getOwnUsage()).toMatchObject({ used: 1, action: 'commit', tagSalt: expect.stringMatching(/^[0-9A-F]{64}$/) });
    expect(await joining.client.getOwnTeacher(hash)).toMatchObject({ source: 'paste', withdrawn: false, typeVote: null, senderVote: null });
    expect(reviews.filter(review => review.phase === 'write')).toHaveLength(2);
    await expect(page.locator('#contribution-status')).toHaveText('Your account committed this template. Confirm blank types separately after reveal.');
    await page.locator('#teacher-result').evaluate(element => element.insertAdjacentHTML('afterbegin', '<p class="test-data-tag">Synthetic native-model fixture (emulator only)</p>'));
    for (const [width, height] of [[375, 667], [1280, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `screenshots/rev62-first-retired-support-${width}.png`, fullPage: true });
    }
  } finally {
    await terminate(joining.db); await deleteApp(joining.app);
    await seeded.cleanup();
  }
});
