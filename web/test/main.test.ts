import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readingDigest, serialize, skeletonHash } from '../../engine/ts/src/index';
import { locale } from '../src/locales';
import { escape } from '../src/ui';
import { syntheticSnapshot } from './reader/fixture';

const io = vi.hoisted(() => ({ stop: vi.fn(), replay: vi.fn(), showDesk: vi.fn(), sync: vi.fn(), review: vi.fn() }));
vi.mock('../src/reader/speech', async original => ({
  ...await original<typeof import('../src/reader/speech')>(),
  OfflinePlayback: class { stop = io.stop; replay = io.replay; },
}));
vi.mock('../src/desk', () => ({ showDesk: io.showDesk }));
vi.mock('../src/sync', () => ({ syncProductionSetup: io.sync }));
vi.mock('../src/reader/unknown-view', () => ({ addUnknownReview: io.review }));

class PageElement {
  innerHTML = '';
  textContent = '';
  value = '';
  disabled = false;
  readonly classList = { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() };
  private readonly handlers = new Map<string, ((event: Event) => void)[]>();
  addEventListener(kind: string, handler: (event: Event) => void): void {
    this.handlers.set(kind, [...this.handlers.get(kind) ?? [], handler]);
  }
  setAttribute = vi.fn();
  click(): void { this.handlers.get('click')?.forEach(handler => handler(new Event('click'))); }
  requestSubmit(): void { this.handlers.get('submit')?.forEach(handler => handler(new Event('submit'))); }
  input(): void { this.handlers.get('input')?.forEach(handler => handler(new Event('input'))); }
  insertAdjacentHTML(_position: string, markup: string): void { this.innerHTML += markup; }
}

const entries = new Map<string, Response>();
let app: PageElement;
let elements: Map<string, PageElement>;
function query(selector: string): PageElement | null {
  if (selector === '#app') return app;
  const id = /^#([\w-]+)$/.exec(selector)?.[1];
  const className = /^\.([\w-]+)$/.exec(selector)?.[1];
  const descendant = selector === '.band h1' && app.innerHTML.includes('class="band"') && app.innerHTML.includes('<h1') ||
    selector === '.band .picto' && app.innerHTML.includes('class="band"') && app.innerHTML.includes('class="picto"') ||
    selector === '#intake button[type=submit]' && app.innerHTML.includes('id="intake"') && app.innerHTML.includes('type="submit"');
  if (!(id && app.innerHTML.includes(`id="${id}"`)) &&
      !(className && new RegExp(`class="[^"]*\\b${className}\\b`).test(app.innerHTML)) && !descendant) return null;
  let element = elements.get(selector);
  if (!element) { element = new PageElement(); elements.set(selector, element); }
  return element;
}
function rendered(): string { return [app.innerHTML, ...Array.from(elements.values(), element => element.innerHTML + element.textContent)].join(''); }

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  entries.clear();
  elements = new Map();
  app = new PageElement();
  io.showDesk.mockRejectedValue(new Error('Desk unavailable'));
  io.replay.mockResolvedValue('finished');
  vi.stubGlobal('caches', {
    open: async () => ({ put: async (key: string, response: Response) => { entries.set(key, response.clone()); },
      delete: async (key: string) => entries.delete(key) }),
    match: async (key: string) => entries.get(key)?.clone(),
  });
  vi.stubGlobal('navigator', { onLine: true, userActivation: { hasBeenActive: false }, storage: { persist: async () => true } });
  vi.stubGlobal('document', { querySelector: query, querySelectorAll: () => [], fonts: { ready: Promise.resolve() },
    documentElement: { lang: 'en' }, referrer: '', title: '' });
  vi.stubGlobal('window', { addEventListener: vi.fn() });
  vi.stubGlobal('self', {});
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); disconnect = vi.fn(); });
  vi.stubGlobal('history', { replaceState: (_data: unknown, _unused: string, path: string) => { location.href = new URL(path, location.href).href; } });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each([
  { browser: 'en-NG', language: 'en', practice: 'Try a practice alert', setup: 'Set up a reader' },
  { browser: 'fr-SN', language: 'fr', practice: 'Essayer une alerte fictive', setup: 'Configurer un lecteur' },
])('opens the $language first step on / without loading account or reader data', async ({ browser, language, practice, setup }) => {
  const storage = await import('../src/storage');
  const load = vi.spyOn(storage, 'loadSetupState');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('navigator', { ...navigator, language: browser });
  vi.stubGlobal('location', new URL('https://marra.example/'));
  await import('../src/main');
  await vi.waitFor(() => expect(app.innerHTML).toContain(practice));
  expect(app.innerHTML).toContain(setup);
  expect(app.innerHTML).toContain('href="/reader/practice"');
  expect(app.innerHTML).toContain('href="/setup"');
  expect(app.innerHTML).not.toContain('known-hash');
  expect(document.documentElement.lang).toBe(language);
  expect(io.showDesk).not.toHaveBeenCalled();
  expect(load).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

it.each(['/', '/reader/practice', '/privacy'])('keeps a failed local-only entry at %s isolated from stored reader data', async path => {
  const raw = await unusableCache('legacy');
  entries.set('/__marra/setup', new Response(raw));
  const storage = await import('../src/storage');
  const load = vi.spyOn(storage, 'loadSetupState');
  if (path === '/') vi.stubGlobal('navigator', { ...navigator, get language() { throw new Error('Locale unavailable'); } });
  else if (path === '/privacy') vi.stubGlobal('document', { ...document, get referrer() { throw new Error('Referrer unavailable'); } });
  else vi.spyOn(await import('../../engine/ts/src/index'), 'readPractice').mockRejectedValueOnce(new Error('Practice unavailable'));
  vi.stubGlobal('location', new URL('https://marra.example' + path));
  await import('../src/main');
  await vi.waitFor(() => expect(app.innerHTML).toContain(locale().ui.errorTitle));
  expect(load).not.toHaveBeenCalled();
  expect(rendered()).not.toContain(escape(locale().ui.resyncRequired));
  expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
});

it('removes dialogs outside the reader before a private document can be frozen in history', async () => {
  const hidden = new EventTarget();
  const dialog = { remove: vi.fn() };
  const clear = vi.fn();
  Object.assign(app, { replaceChildren: clear });
  vi.stubGlobal('document', { ...document, querySelectorAll: (selector: string) => selector === 'dialog' ? [dialog] : [] });
  vi.stubGlobal('window', { BroadcastChannel, addEventListener: hidden.addEventListener.bind(hidden) });
  const storage = { getItem: () => null, setItem: vi.fn() };
  vi.stubGlobal('localStorage', storage); vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('location', new URL('https://marra.example/reader'));
  await import('../src/main');
  await vi.waitFor(() => expect(app.innerHTML).toContain('class="reader-page'));
  hidden.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
  expect(clear).toHaveBeenCalledOnce();
  expect(dialog.remove).toHaveBeenCalledOnce();
});

it('reads the fixed practice alert offline without touching installed knowledge or model services', async () => {
  const storage = await import('../src/storage');
  const snapshot = await syntheticSnapshot();
  await storage.saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'fr', snapshot });
  const saved = await entries.get('/__marra/setup')!.clone().text();
  const hash = snapshot.templates[0].hash;
  await storage.recordLocalRead(hash);
  const countPath = '/__marra/read-count/' + hash;
  const savedCount = await entries.get(countPath)!.clone().text();
  const savedKeys = [...entries.keys()];
  const load = vi.spyOn(storage, 'loadSetupState');
  const count = vi.spyOn(storage, 'recordLocalRead');
  const audio = vi.spyOn(storage, 'loadPublicAudio');
  const engine = await import('../../engine/ts/src/index');
  const read = vi.spyOn(engine, 'readPractice');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('navigator', { ...navigator, onLine: false });
  vi.stubGlobal('location', new URL('https://marra.example/reader/practice'));
  await import('../src/main');
  await vi.waitFor(() => expect(app.innerHTML).toContain('data-reader-kind="in"'));
  expect(app.innerHTML).toContain(locale().ui.practiceNotice);
  expect(app.innerHTML).toContain('Vezqari');
  expect(read).toHaveBeenCalledOnce();
  query('#replay')!.click();
  await vi.waitFor(() => expect(io.replay).toHaveBeenCalledOnce());
  expect(io.replay.mock.calls[0][0]).toContainEqual(expect.objectContaining({ text: 'Kite Practice Bank' }));
  for (const mock of [load, count, audio, io.showDesk, io.sync, io.review, fetch]) expect(mock).not.toHaveBeenCalled();
  expect(await entries.get('/__marra/setup')!.clone().text()).toBe(saved);
  expect(await entries.get(countPath)!.clone().text()).toBe(savedCount);
  expect([...entries.keys()]).toEqual(savedKeys);
});

async function unusableCache(kind: 'legacy' | 'corrupt-json' | 'corrupt-snapshot'): Promise<string> {
  if (kind === 'corrupt-json') return '{ broken cache';
  if (kind === 'corrupt-snapshot') return JSON.stringify({ setup: { version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot: {} },
    savedAt: '2026-11-20T08:00:00.000Z' });
  const current = await syntheticSnapshot();
  return JSON.stringify({ setup: { version: 'MARRA-SETUP-A', namespace: 'production', language: 'en', snapshot: {
    version: 'MARRA-READER-A', generatedAt: current.generatedAt, languages: current.languages, templates: current.templates,
    bindings: current.bindings.map(binding => ({ senderKey: 'app:com.kite.bank', verifiedNames: binding.verifiedNames, hash: binding.hash, plan: binding.plan })),
  } }, savedAt: '2026-11-20T08:00:00.000Z', verifiedSource: 'firestore-rules' });
}

describe.each(['legacy', 'corrupt-json', 'corrupt-snapshot'] as const)('routing with %s saved knowledge', kind => {
  it.each([
    { path: '/qr', marker: 'id="camera"' },
    { path: '/reader', marker: 'class="reader-page reader-slip' },
    { path: '/reader/input', marker: 'id="intake"' },
    { path: '/privacy', marker: `<h1>${locale().ui.privacyTitle}</h1>` },
    { path: '/error', marker: `<h1>${locale().ui.errorTitle}</h1>` },
  ])('renders $path without using or replacing the saved record', async ({ path, marker }) => {
    const raw = await unusableCache(kind);
    entries.set('/__marra/setup', new Response(raw));
    vi.stubGlobal('location', new URL('https://marra.example' + path));
    await import('../src/main');
    await vi.waitFor(() => {
      expect(app.innerHTML).toContain(marker);
      if (['/reader', '/reader/input', '/error'].includes(path)) {
        expect(rendered()).toContain('role="status"');
        expect(rendered()).toMatch(/\b(rescan|scan)\b/i);
        expect(rendered()).toContain('href="/qr"');
      }
    }, { timeout: 500, interval: 10 });
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
    expect(io.replay).not.toHaveBeenCalled();
  });
  it('keeps the rescan status and recovery link when replay has no offline voice', async () => {
    entries.set('/__marra/setup', new Response(await unusableCache(kind)));
    io.replay.mockResolvedValue('offline-voice-unavailable');
    vi.stubGlobal('location', new URL('https://marra.example/reader'));
    await import('../src/main');
    await vi.waitFor(() => {
      expect(query('.slip-body')?.innerHTML).toContain('href="/qr"');
      expect(window.addEventListener).toHaveBeenCalledTimes(2);
    });
    query('#replay')!.click();
    await vi.waitFor(() => {
      const body = query('.slip-body')!.innerHTML;
      expect(body).toContain(locale().ui.speechUnavailable);
      expect(body).toContain(escape(locale().ui.resyncRequired));
      expect(body).toContain('role="status"');
      expect(body).toContain('href="/qr"');
    });
    expect(io.replay).toHaveBeenCalledOnce();
    expect(io.replay.mock.calls[0][0]).toEqual([{ text: locale().ui.resyncRequired }]);
  });
});

it.each(['success', 'failure'])('reloads quarantined stored knowledge immediately after save %s', async outcome => {
  const storage = await import('../src/storage');
  const { encodeSetup } = await import('../src/setup');
  const setup = { version: 'MARRA-SETUP-B' as const, namespace: 'production' as const, language: 'en' as const, snapshot: await syntheticSnapshot() };
  const initial = await storage.saveSetup(setup);
  const staleSetupRead = vi.fn();
  const stale = { ...initial, get setup() { staleSetupRead(); return initial.setup; } };
  const loadState = vi.spyOn(storage, 'loadSetupState');
  io.sync.mockImplementation(async () => {
    await storage.invalidateStoredKnowledge([setup.snapshot.templates[0].hash]);
    if (outcome === 'failure') throw new Error('Save unavailable after quarantine');
    return { stored: stale, audioUnavailable: false };
  });
  vi.stubGlobal('location', new URL('https://marra.example/qr#' + await encodeSetup(setup)));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#save-setup')).not.toBeNull());
  const beforeSave = loadState.mock.calls.length;
  query('#save-setup')!.click();
  await vi.waitFor(() => {
    if (outcome === 'success') expect(app.innerHTML).toContain('class="reader-page reader-slip');
    else expect(query('#setup-status')?.innerHTML).toContain(locale().ui.requestFailed);
  });
  expect(io.sync).toHaveBeenCalledOnce();
  expect(loadState).toHaveBeenCalledTimes(beforeSave + 1);
  const refreshed = await loadState.mock.results.at(-1)!.value;
  expect(refreshed).toMatchObject({ status: 'ready', stored: { setup: { namespace: 'production', snapshot: { templates: [], bindings: [] } },
    health: { quarantined: [{ hash: setup.snapshot.templates[0].hash, reason: 'invalidated' }] } } });
  expect(staleSetupRead).not.toHaveBeenCalled();
});

it('restores a legacy reader by rescanning its existing A setup code', async () => {
  const raw = await unusableCache('legacy');
  entries.set('/__marra/setup', new Response(raw));
  const snapshot = await syntheticSnapshot();
  // Frozen Rev 5 selection: en and the original S10 public hash, with no inline trust.
  const marker = 'MARRA1-H4sIAAAAAAAACk3KvQ6CMBRA4Xe5MyTl9o-yXVrYTAzqZBgabIBEgVBxMb67IS6O58t5wyuscZwnKOBATUPpqTpfjilBApN_hLj4LkAByzrftu65jwnc_dRvvt89_HeE4rpLm8Dg4_BrIzmVUiMXtualRlXVNcsNUYYZOiOkzdAJqxlTlXGoHZeaZC60Usoyi9B-vsYsNjKlAAAA';
  io.sync.mockImplementation(async selection => {
    expect(selection).toEqual({ version: 'MARRA-SETUP-A', namespace: 'production', language: 'en', languages: ['en'], hashes: [snapshot.templates[0].hash] });
    const storage = await import('../src/storage');
    const { issueVerifiedLibrary } = await import('../src/reader/provenance');
    return { stored: await storage.saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot },
      issueVerifiedLibrary(snapshot)), audioUnavailable: false };
  });
  vi.stubGlobal('location', new URL('https://marra.example/qr#' + marker));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#save-setup')).not.toBeNull());
  expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  query('#save-setup')!.click();
  await vi.waitFor(() => expect(location.pathname).toBe('/reader'));
  expect(io.sync).toHaveBeenCalledOnce();
  const restored = await (await import('../src/storage')).loadSetupState();
  expect(restored).toMatchObject({ status: 'ready', stored: { setup: { version: 'MARRA-SETUP-B', snapshot: { version: 'MARRA-READER-B' } } } });
  const archive = [...entries.keys()].find(key => key.startsWith('/__marra/setup/resync-required/'));
  expect(archive).toBeTruthy();
  expect(await entries.get(archive!)!.clone().text()).toBe(raw);
});

it.each(['MARRA1-abc', 'MARRA1-'])('shows a clear error for a bad setup URL fragment: %s', async marker => {
  const raw = await unusableCache('legacy');
  entries.set('/__marra/setup', new Response(raw));
  vi.stubGlobal('location', new URL('https://marra.example/qr#' + marker));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#scan-status')?.innerHTML).toContain(escape(locale().ui.badQr)));
  expect(location.pathname + location.hash).toBe('/qr');
  expect(query('#scan-status')?.innerHTML).toContain('role="status"');
  expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  expect(io.sync).not.toHaveBeenCalled();
});

it('keeps the bad-code message when checking camera permission also fails', async () => {
  const queryPermission = vi.fn().mockRejectedValue(new Error('Permission query unavailable'));
  vi.stubGlobal('navigator', { ...navigator, permissions: { query: queryPermission } });
  vi.stubGlobal('location', new URL('https://marra.example/qr#MARRA1-abc'));
  await import('../src/main');
  await vi.waitFor(() => expect(queryPermission).toHaveBeenCalledOnce());
  expect(query('#scan-status')?.innerHTML).toContain(escape(locale().ui.badQr));
  expect(query('#scan-status')?.textContent).not.toBe(locale().ui.startCamera);
});

it('saves an A practice QR as a B stored record', async () => {
  const { encodeSetup, practiceAnchors } = await import('../src/setup');
  const anchors = practiceAnchors('Kite Practice Bank');
  const setup = { version: 'MARRA-SETUP-B' as const, namespace: 'practice' as const, language: 'en' as const,
    sessionId: 'abcdefghijklmnopqrstuv', anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) };
  vi.stubGlobal('location', new URL('https://marra.example/qr#' + await encodeSetup(setup)));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#save-setup')).not.toBeNull());
  query('#save-setup')!.click();
  await vi.waitFor(() => expect(location.pathname).toBe('/reader'));
  expect((await (await import('../src/storage')).loadSetup())?.setup).toEqual(setup);
  expect(io.sync).not.toHaveBeenCalled();
});

it.each(['/reader', '/reader/input', '/qr'])('identifies blocked storage on %s without blaming saved knowledge', async path => {
  vi.stubGlobal('caches', { match: async () => { throw new Error('Storage access denied'); } });
  vi.stubGlobal('location', new URL('https://marra.example' + path));
  await import('../src/main');
  await vi.waitFor(() => expect(rendered()).toContain('Storage is blocked. Allow site storage, then try again.'));
  expect(rendered()).not.toContain(escape(locale().ui.resyncRequired));
  expect(rendered()).toContain('role="status"');
  if (path === '/reader') expect(query('.band h1')?.textContent).toBe('Storage blocked');
});

it('speaks the storage-blocked recovery message from the ready reader', async () => {
  vi.stubGlobal('caches', { match: async () => { throw new Error('Storage access denied'); } });
  vi.stubGlobal('location', new URL('https://marra.example/reader'));
  await import('../src/main');
  await vi.waitFor(() => expect(window.addEventListener).toHaveBeenCalledTimes(2));
  query('#replay')!.click();
  await vi.waitFor(() => expect(io.replay).toHaveBeenCalledOnce());
  expect(io.replay.mock.calls[0][0]).toEqual([{ text: 'Storage is blocked. Allow site storage, then try again.' }]);
});

it('shows a suspended pasted frame without counting or replaying it as a reading', async () => {
  const { saveSetup } = await import('../src/storage');
  const { issueVerifiedLibrary } = await import('../src/reader/provenance');
  const snapshot = await syntheticSnapshot();
  const hash = snapshot.templates[0].hash;
  await saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot }, issueVerifiedLibrary(snapshot),
    { quarantined: [], suspended: [{ hash, reason: 'consecutive-skips' }], unchecked: [hash], skipCounts: { [hash]: 3 } });
  vi.stubGlobal('location', new URL('https://marra.example/reader/input'));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#intake')).not.toBeNull());
  query('#alert')!.value = 'Kite Bank posted debit 10 to Example balance 100 end';
  query('#intake')!.requestSubmit();
  await vi.waitFor(() => {
    expect(app.innerHTML).toContain('Reading suspended');
    expect(window.addEventListener).toHaveBeenCalledTimes(2);
  });
  expect(entries.has('/__marra/read-count/' + hash)).toBe(false);
  expect(app.innerHTML).not.toContain('reader-amount');
  expect(io.review).not.toHaveBeenCalled();
  query('#replay')!.click();
  await vi.waitFor(() => expect(io.replay).toHaveBeenCalledOnce());
  expect(io.replay.mock.calls[0][0]).toEqual([]);
});

it.each([
  ['unfamiliar format', 'Notice PreviewCanary 74194', true],
  ['matched frame', 'Kite Bank posted debit 10 to Example balance 100 end', false],
  ['ambiguous frames', 'Kite Bank posted debit 10 to Dr Example balance 100 end', false],
  ['practice format', 'Marra Practice Bank debit 10', false],
  ['secret code', 'Your code is 741941', false],
  ['invalid input', '\uFEFFNotice PreviewCanary 74194', false],
] as const)('opens the local review only for an eligible paste: %s', async (_name, text, eligible) => {
  const { saveSetup } = await import('../src/storage');
  const snapshot = await syntheticSnapshot();
  const second = structuredClone(snapshot.templates[0]);
  const anchors = ['Kite Bank posted debit ', ' to Dr ', ' balance ', ' end'];
  second.canonical = serialize(anchors);
  second.hash = await skeletonHash(anchors);
  const reading = second.readings[0];
  reading.payload.hash = second.hash;
  reading.digest = await readingDigest(reading.payload, second.typing, second.context);
  snapshot.templates.push(second);
  await saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'fr', snapshot });
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('location', new URL('https://marra.example/reader/input'));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#intake')).not.toBeNull());
  query('#alert')!.value = text;
  query('#intake')!.requestSubmit();
  await vi.waitFor(() => expect(query('#replay')).not.toBeNull());
  if (eligible) {
    const shape = '{WORD} {WORD} {NUM}';
    expect(io.review).toHaveBeenCalledOnce();
    expect(io.review).toHaveBeenCalledWith(query('.reader-foot'), {
      request: { version: 'MARRA-UNKNOWN-1', requestId: expect.any(String), shape, locale: 'fr' },
      byteCount: new TextEncoder().encode(shape).length,
    }, expect.objectContaining({ release: null, signal: expect.any(AbortSignal), isCurrent: expect.any(Function), stopPlayback: expect.any(Function) }));
    const lifetime = io.review.mock.calls[0][2];
    expect(lifetime.isCurrent()).toBe(true);
    const pagehide = vi.mocked(window.addEventListener).mock.calls.find(([type]) => type === 'pagehide')!;
    (pagehide[1] as EventListener)(new Event('pagehide'));
    expect(lifetime.signal.aborted).toBe(true);
    expect(lifetime.isCurrent()).toBe(false);
  } else expect(io.review).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
  expect(io.replay).not.toHaveBeenCalled();
});

it('discards the pending original when the paste changes to a different alert with the same blanks', async () => {
  vi.stubGlobal('location', new URL('https://marra.example/reader/input'));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#intake')).not.toBeNull());
  const input = query('#alert')!;
  input.value = 'Private Notice 41';
  query('#intake')!.requestSubmit();
  input.value = 'Another Notice 91';
  input.input();
  await vi.waitFor(() => expect(query('#intake button[type=submit]')?.disabled).toBe(false));
  query('#intake')!.requestSubmit();
  await vi.waitFor(() => expect(io.review).toHaveBeenCalledOnce());
  const { completeUnknownReview } = await import('../src/reader/unknown');
  const reading = completeUnknownReview(io.review.mock.calls[0][1], { kind: 'debit', moneyProfile: 'NGN_DOT',
    slots: ['none', 'none', 'amount'], phraseIds: ['private-message'] }, 'on_device');
  expect(reading.localFields.amount).toBe('9100');
});

it('stops a pending automatic replay before spoken approval even when cached audio resolves late', async () => {
  const storage = await import('../src/storage');
  let finish!: (value: Record<string, string>) => void;
  const audio = vi.spyOn(storage, 'loadPublicAudio').mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  vi.stubGlobal('navigator', { ...navigator, userActivation: { hasBeenActive: true } });
  vi.stubGlobal('location', new URL('https://marra.example/reader/input'));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#intake')).not.toBeNull());
  query('#alert')!.value = 'Private Notice 41';
  query('#intake')!.requestSubmit();
  await vi.waitFor(() => expect(audio).toHaveBeenCalledOnce());
  io.review.mock.calls[0][2].stopPlayback();
  finish({});
  await Promise.resolve();
  expect(io.replay).not.toHaveBeenCalled();
});

it.each(['en', 'ha', 'sw', 'hi', 'fr'] as const)('shows the %s retirement warning after quarantined templates leave the snapshot', async language => {
  const { saveSetup } = await import('../src/storage');
  const snapshot = await syntheticSnapshot();
  const hash = snapshot.templates[0].hash;
  snapshot.templates = [];
  snapshot.bindings = [];
  await saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language, snapshot }, undefined,
    { quarantined: [{ hash, reason: 'retired' }], suspended: [], unchecked: [] });
  vi.stubGlobal('location', new URL('https://marra.example/reader/input'));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#intake')).not.toBeNull());
  expect(rendered()).toContain(escape(locale(language).ui.templateRetired));
  expect(rendered()).toContain('role="status"');
  expect(rendered()).toContain('href="/qr"');
  expect(rendered()).not.toContain(locale(language).ui.adminRetired);
});

it.each(['Marra Practice Bank', 'Kite Practice Bank', 'Cedar Practice Bank'])('preserves the spoken debit practice output for %s', async bank => {
  const { saveSetup } = await import('../src/storage');
  const { practiceAnchors } = await import('../src/setup');
  const anchors = practiceAnchors(bank);
  await saveSetup({ version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId: 'abcdefghijklmnopqrstuv',
    anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) });
  vi.stubGlobal('location', new URL('https://marra.example/reader/input'));
  await import('../src/main');
  await vi.waitFor(() => expect(query('#intake')).not.toBeNull());
  query('#alert')!.value = `${bank} debit 10 to Kora balance 100 end`;
  query('#intake')!.requestSubmit();
  await vi.waitFor(() => {
    expect(app.innerHTML).toContain('data-reader-kind="out"');
    expect(window.addEventListener).toHaveBeenCalledTimes(2);
  });
  query('#replay')!.click();
  await vi.waitFor(() => expect(io.replay).toHaveBeenCalledOnce());
  const parts = io.replay.mock.calls[0][0] as { text: string }[];
  expect(parts.map(part => part.text)).toEqual([bank, 'Money left your account.', 'ten Nigerian nairas', 'The other party.']);
  expect(io.review).not.toHaveBeenCalled();
});
