import { test, expect } from '@playwright/test';
import { deleteApp } from 'firebase/app';
import { doc, getDoc, terminate } from 'firebase/firestore';
import { googleMember, initializeDataFirebase } from '../../src/data';
import { skeletonHash } from '../../../engine/ts/src/index';
import { google, seedDocuments } from '../emulator/seed';
import readingKinds from '../emulator/reading-kinds.json' with { type: 'json' };

// Real local SDK protocol flow; the native model is a deterministic synthetic fixture.
test('paste confirmation refuses missing hash before Nano and commits then votes through reviewed emulator writes', async ({ page, context }) => {
  test.setTimeout(60_000);
  const first = initializeDataFirebase({ persistentCache: false, appName: 'confirmation-first' });
  const second = initializeDataFirebase({ persistentCache: false, appName: 'confirmation-second' });
  const anchors = ['', ' Bank posted debit NGN ', ' to ', ' balance ', ' end'];
  const hash = await skeletonHash(anchors);
  try {
    await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web/databases/(default)/documents', { method: 'DELETE' });
    await Promise.all([google(first.auth, 'confirmation-first'), google(second.auth, 'confirmation-second')]);
    await seedDocuments({ 'settings/security': { version: 'security-a', writesEnabled: true },
      'settings/contracts': { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en', 'ha', 'sw', 'hi', 'fr'], modelKey: 'fixture-model', verifiedSenderNames: {}, readingKinds } });
    await first.client.startTemplate({ hash, source: 'listener', onDeviceAudit: true });
    await page.addInitScript(() => {
      let creates = 0, prompts = 0;
      Object.defineProperty(window, 'confirmationModelCalls', { get: () => ({ creates, prompts }) });
      Reflect.set(window, 'LanguageModel', { availability: async () => 'available', create: async () => {
        creates++;
        return { destroy: () => {}, prompt: async (messages: { content: { type: string; value: string }[] }[]) => {
          prompts++;
          const prompt = messages.flatMap(message => message.content).filter(part => part.type === 'text').map(part => part.value).join('');
          if (prompt.includes('Classify')) return JSON.stringify({ allowed: true });
          if (prompt.includes('Assign a semantic')) throw new Error('Resolved extractions must not request typing');
          const match = prompt.match(/Kite Bank posted debit (NGN) (\d+) to (\w+) balance (\d+) end/);
          if (!match) throw new Error('Unexpected synthetic prompt');
          return JSON.stringify({ fields: { amount: match[2], currency: match[1], direction: 'debit', counterparty: match[3], balance: match[4], date: null, reference: null, account: null, holderName: null, time: null, fee: null, availableBalance: null, phone: null, branch: null, other: ['Kite'] }, unsupportedComposite: false, moneyProfile: 'NGN_DOT' });
        } };
      } });
    });
    const aiRequests: string[] = [];
    page.on('request', request => { if (/generativelanguage|firebasevertexai|firebaseai|aiplatform/.test(request.url())) aiRequests.push(request.url()); });
    await context.route(/^https:\/\/(?:unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
    // Auth boundary fixture: real emulator credentials restored through native session persistence.
    await page.goto('/icon.svg');
    await page.evaluate(user => {
      sessionStorage.setItem('firebase:authUser:demo-marra-web-placeholder:[DEFAULT]', JSON.stringify(user));
    }, second.auth.currentUser!.toJSON());
    await page.goto('/teacher');
    await expect(page.locator('#account-chip')).toBeVisible();
    await page.locator('#teacher-samples').fill([
      'Kite Bank posted debit NGN 10 to Ada balance 100 end', 'Kite Bank posted debit NGN 20 to Bo balance 110 end',
      'Kite Bank posted debit NGN 30 to Cy balance 120 end', 'Kite Bank posted debit NGN 40 to Eko balance 130 end',
    ].join('\n'));
    await page.locator('#prepare').click();
    await expect(page.locator('#teacher-result')).not.toBeEmpty();
    await expect(page.locator('#cancel-nano')).toBeDisabled();
    expect(await page.evaluate(() => Reflect.get(window, 'confirmationModelCalls'))).toEqual({ creates: 0, prompts: 0 });
    await page.locator('#teacher-existing-hash').fill(hash);
    await page.locator('#select-existing').click();
    await approve('read');
    await expect(page.locator('#existing-status')).toHaveText('Check this commitment');
    await page.locator('#prepare').click();
    await expect(page.locator('#contribute')).toBeVisible();
    expect(await page.evaluate(() => Reflect.get(window, 'confirmationModelCalls'))).toEqual({ creates: 5, prompts: 5 });
    await page.evaluate(() => {
      const label = document.createElement('p');
      label.className = 'test-data-tag'; label.id = 'synthetic-native-capture';
      label.textContent = 'Synthetic native-model fixture (emulator only)';
      document.querySelector('#teacher-result')!.prepend(label);
    });
    for (const [width, height] of [[360, 640], [320, 568], [1280, 900]]) {
      await page.setViewportSize({ width, height });
      await page.screenshot({ path: `screenshots/teacher-four-alert-${width}.png`, fullPage: true });
    }
    await page.locator('#synthetic-native-capture').evaluate(element => element.remove());
    async function approve(phase: 'read' | 'write'): Promise<string> {
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect.poll(async () => JSON.parse(await dialog.locator('pre').innerText()).phase).toBe(phase);
      const serialized = await dialog.locator('pre').innerText();
      for (const original of ['debit NGN 10 to Ada', 'debit NGN 20 to Bo', 'debit NGN 30 to Cy', 'debit NGN 40 to Eko']) expect(serialized).not.toContain(original);
      await dialog.locator('#send-fields').click();
      return serialized;
    }
    await page.locator('#contribute').click(); await approve('read');
    await expect(page.locator('#contribute')).toBeEnabled();
    await page.locator('#contribute').click(); await approve('read'); await approve('read');
    const commit = JSON.parse(await approve('write')) as { operations: { data: { source?: string } }[] };
    expect(commit.operations.some(operation => operation.data.source === 'paste')).toBe(true);
    await expect.poll(async () => (await first.client.getTemplate(hash))?.teacherCount).toBe(2);
    await expect(page.locator('#contribute')).toBeEnabled();
    await page.locator('#contribute').click(); await approve('read'); await approve('read'); await approve('write');
    const teacherPath = `templates/${hash}/teachers/${await googleMember('confirmation-second')}`;
    await expect.poll(async () => (await getDoc(doc(second.db, teacherPath))).data()?.typeVote?.digest).toMatch(/^[0-9A-F]{64}$/);
    expect((await getDoc(doc(second.db, teacherPath))).data()?.source).toBe('paste');
    expect(await first.client.getTemplate(hash)).toMatchObject({ revealed: true, teacherCount: 2 });
    expect(aiRequests).toEqual([]);
  } finally { await Promise.all([first, second].map(async runtime => { await terminate(runtime.db); await deleteApp(runtime.app); })); }
});
