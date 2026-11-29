import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { syntheticSnapshot } from './reader/fixture';

const stores = new Map<string, Map<string, Response>>();
const databaseNames = new Set<string>();
interface DeleteRequest {
  error: Error | null;
  onblocked: (() => void) | null;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}
const deletions = new Map<string, DeleteRequest>();
const local = new Map<string, string>();
const session = new Map<string, string>();
const appCache = 'marra-knowledge-a';
function cache(name: string): Map<string, Response> {
  if (!stores.has(name)) stores.set(name, new Map());
  return stores.get(name)!;
}
function succeed(name: string): void {
  databaseNames.delete(name);
  deletions.get(name)!.onsuccess!();
}
beforeEach(() => {
  vi.resetModules();
  for (const store of [stores, databaseNames, deletions, local, session]) store.clear();
  vi.stubGlobal('navigator', { onLine: false });
  vi.stubGlobal('localStorage', { clear: () => local.clear() });
  vi.stubGlobal('sessionStorage', { clear: () => session.clear() });
  vi.stubGlobal('indexedDB', {
    databases: async () => [...databaseNames].map(name => ({ name })),
    deleteDatabase: (name: string) => {
      const request: DeleteRequest = { error: null, onblocked: null, onsuccess: null, onerror: null };
      deletions.set(name, request);
      return request;
    },
  });
  vi.stubGlobal('caches', {
    keys: async () => [...stores.keys()], delete: async (name: string) => stores.delete(name),
    open: async (name: string) => {
      const entries = cache(name);
      return { put: async (key: string, value: Response) => { entries.set(key, value.clone()); } };
    },
    match: async (key: string, options?: { cacheName?: string }) => {
      const candidates = options?.cacheName ? [stores.get(options.cacheName)] : [...stores.values()];
      return candidates.map(candidate => candidate?.get(key)).find(Boolean)?.clone();
    },
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('removes only app caches, clears both web stores, and waits for every actual database deletion', async () => {
  const snapshot = await syntheticSnapshot();
  const storage = await import('../src/storage');
  await storage.saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot });
  await storage.recordLocalRead(snapshot.templates[0].hash);
  await storage.cachePublicAudio('en', 'money-in', new Blob([new Uint8Array(46)], { type: 'audio/wav' }));
  const saved = cache(appCache).get('/__marra/setup')!;
  cache('another-app').set('/__marra/setup', saved.clone());
  cache('marra-knowledge-old').set('/__marra/setup', saved.clone());
  cache('marra-shell-old').set('/private', new Response('synthetic'));
  local.set('marra-reduced-sound', 'true'); session.set('marra-call-evidence-a', 'synthetic');
  databaseNames.add('fictional-reader'); databaseNames.add('fictional-desk');
  const { clearLocalData } = await import('../src/clear-local-data');
  const blocked = vi.fn(), completed = vi.fn();
  const first = clearLocalData(blocked);
  const clearing = first.then(completed);
  await vi.waitFor(() => expect(deletions.size).toBe(2));
  deletions.get('fictional-reader')!.onblocked!();
  expect(blocked).toHaveBeenCalled();
  expect(clearLocalData(blocked)).toBe(first);
  succeed('fictional-desk');
  await Promise.resolve();
  expect(completed).not.toHaveBeenCalled();
  succeed('fictional-reader');
  await clearing;
  expect([...stores.keys()]).toEqual(['another-app']);
  expect(local.size + session.size + databaseNames.size).toBe(0);
  expect(await storage.loadSetupState()).toEqual({ status: 'empty' });
});

it('propagates database errors and allows the same confirmed clear to be retried', async () => {
  databaseNames.add('fictional-db');
  const { clearLocalData } = await import('../src/clear-local-data');
  const first = clearLocalData(vi.fn());
  await vi.waitFor(() => expect(deletions.size).toBe(1));
  const request = deletions.get('fictional-db')!;
  request.error = new Error('Deletion failed');
  request.onerror!();
  await expect(first).rejects.toThrow('Deletion failed');
  const retry = clearLocalData(vi.fn());
  await vi.waitFor(() => expect(deletions.get('fictional-db')).not.toBe(request));
  succeed('fictional-db');
  await retry;
  expect(databaseNames.size).toBe(0);
});

it('invalidates setup and count writes which started before erasure', async () => {
  const snapshot = await syntheticSnapshot();
  const storage = await import('../src/storage');
  const { clearLocalData } = await import('../src/clear-local-data');
  const setupModule = await import('../src/setup');
  const validate = setupModule.validateSetup;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  vi.spyOn(setupModule, 'validateSetup').mockImplementationOnce(async value => { await pending; return validate(value); });
  let finish!: (value: Response | undefined) => void;
  vi.spyOn(caches, 'match').mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const count = storage.recordLocalRead(snapshot.templates[0].hash);
  const setup = storage.saveSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot });
  const writes = Promise.allSettled([count, setup]);
  await clearLocalData(vi.fn());
  release();
  finish(undefined);
  expect((await writes).map(result => result.status)).toEqual(['rejected', 'rejected']);
  expect(stores.has(appCache)).toBe(false);
  expect(await storage.loadSetupState()).toEqual({ status: 'empty' });
});

it('erases private stores even when an older active worker ignores the clear message', async () => {
  vi.useFakeTimers();
  const postMessage = vi.fn();
  vi.stubGlobal('navigator', { onLine: false, serviceWorker: { controller: { postMessage } } });
  cache(appCache).set('/__marra/setup', new Response('private'));
  cache('marra-shell-old');
  local.set('preference', 'old');
  const { clearLocalData } = await import('../src/clear-local-data');
  const action = clearLocalData(vi.fn());
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await action).toBe(false);
  expect(postMessage).toHaveBeenCalled();
  expect(stores.size + local.size).toBe(0);
});

it('queues the exclusive reset before telling open reader tabs to release their shared access', async () => {
  const events: string[] = [];
  const request = vi.fn((_name: string, start: () => Promise<boolean>) => {
    events.push('exclusive queued');
    return Promise.resolve().then(start);
  });
  class Channel {
    postMessage(message: string): void { events.push(message); }
    close = vi.fn();
  }
  vi.stubGlobal('BroadcastChannel', Channel);
  vi.stubGlobal('window', { BroadcastChannel: Channel });
  vi.stubGlobal('navigator', { onLine: false, locks: { request } });
  const { clearLocalData } = await import('../src/clear-local-data');
  await clearLocalData(vi.fn());
  expect(events).toEqual(['exclusive queued', 'clear']);
});

it('waits for a cache open already in flight before deleting the old knowledge cache', async () => {
  const { recordLocalRead } = await import('../src/storage');
  const { clearLocalData } = await import('../src/clear-local-data');
  const open = caches.open.bind(caches);
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const opening = vi.spyOn(caches, 'open').mockImplementationOnce(async name => { await pending; return open(name); });
  const write = Promise.allSettled([recordLocalRead('A'.repeat(64))]);
  await vi.waitFor(() => expect(opening).toHaveBeenCalledOnce());
  const done = vi.fn();
  const action = clearLocalData(vi.fn()).then(done);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(done).not.toHaveBeenCalled();
  finish();
  await action;
  expect((await write)[0].status).toBe('rejected');
  expect(stores.has(appCache)).toBe(false);
});

it('a teacher completion racing a peer clear cannot restore erased session evidence', async () => {
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => session.set(key, value), clear: () => session.clear() });
  let peer!: (event: { data: string }) => void;
  class Channel {
    set onmessage(handler: typeof peer) { peer = handler; }
    close = vi.fn();
  }
  vi.stubGlobal('BroadcastChannel', Channel);
  vi.stubGlobal('window', { BroadcastChannel: Channel, addEventListener: vi.fn() });
  const { protectLocalDataClient } = await import('../src/clear-local-data');
  const { recordCall } = await import('../src/evidence');
  await protectLocalDataClient(false, vi.fn());
  const event = { job: 'teach', inferenceMode: 'only_on_device', inferenceSource: null, promptBytes: 10, outcome: 'cancelled' } as const;
  recordCall(event);
  expect(session.size).toBe(1);
  peer({ data: 'clear' });
  recordCall(event);
  expect(session.size).toBe(0);
});

it('repeats the confirmed clear on the new controller after an upgrade handoff', async () => {
  const changes = new EventTarget();
  const updated = { postMessage: vi.fn((_message: unknown, ports: MessagePort[]) => { ports[0].postMessage({ erased: true, offlineReady: true }); }) };
  const old = { postMessage: vi.fn((_message: unknown, ports: MessagePort[]) => {
    ports[0].postMessage({ erased: false, offlineReady: false, handoff: true });
    setTimeout(() => { controller = updated; changes.dispatchEvent(new Event('controllerchange')); }, 15);
  }) };
  let controller = old;
  vi.stubGlobal('navigator', { onLine: false, serviceWorker: { get controller() { return controller; },
    addEventListener: changes.addEventListener.bind(changes), removeEventListener: changes.removeEventListener.bind(changes) } });
  const { clearLocalData } = await import('../src/clear-local-data');
  expect(await clearLocalData(vi.fn())).toBe(true);
  expect(old.postMessage).toHaveBeenCalledOnce();
  expect(updated.postMessage).toHaveBeenCalledOnce();
});

it('uses the already active successor when an older worker ignores its clear message', async () => {
  vi.useFakeTimers();
  const next = { postMessage: vi.fn((_message: unknown, ports: MessagePort[]) => ports[0].postMessage({ erased: true, offlineReady: true })) };
  const previous = { postMessage: vi.fn(() => { controller = next; }) };
  let controller: { postMessage: (message: unknown, ports: MessagePort[]) => void } = previous;
  vi.stubGlobal('navigator', { onLine: false, serviceWorker: { get controller() { return controller; } } });
  const { clearLocalData } = await import('../src/clear-local-data');
  const clear = clearLocalData(vi.fn());
  await vi.advanceTimersByTimeAsync(5000);
  expect(await clear).toBe(true);
  expect(next.postMessage).toHaveBeenCalledOnce();
});

it.each(['absent', 'silent'])('keeps the recovery screen when the worker is %s and the online origin cannot serve first run', async kind => {
  vi.useFakeTimers();
  const controller = kind === 'silent' ? { postMessage: vi.fn() } : null;
  vi.stubGlobal('navigator', { onLine: true, serviceWorker: { controller } });
  let reachable = false;
  const append = vi.fn((link: HTMLLinkElement) => queueMicrotask(() => link.dispatchEvent(new Event(reachable ? 'load' : 'error'))));
  vi.stubGlobal('document', { createElement: () => Object.assign(new EventTarget(), { remove: vi.fn() }), head: { append } });
  local.set('preference', 'old'); cache('marra-knowledge-a');
  const { clearLocalData, reopenAfterClear } = await import('../src/clear-local-data');
  const first = clearLocalData(vi.fn());
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await first).toBe(false);
  expect(stores.size + local.size).toBe(0);
  const retry = reopenAfterClear();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await retry).toBe(false);
  reachable = true;
  const connected = reopenAfterClear();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await connected).toBe(true);
  expect(append).toHaveBeenCalledTimes(3);
  for (const [link] of append.mock.calls) expect(link).toMatchObject({ rel: 'prefetch', as: 'document', href: expect.stringMatching(/^\/\?marra-reopen=/) });
});
