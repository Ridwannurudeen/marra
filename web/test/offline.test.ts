import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const fonts = ['andika-latin-400', 'andika-latin-700', 'andika-latin-ext-400', 'andika-latin-ext-700',
  'noto-sans-devanagari-devanagari-400', 'noto-sans-devanagari-devanagari-700'].map(name => `/assets/${name}-normal-test.woff2`);
const precache = ['/index.html', '/assets/main-test.js', '/assets/main-test.css', ...fonts];
interface WorkerEvent {
  waitUntil(work: Promise<unknown>): void;
  data?: unknown;
  source?: { url: string };
  request?: { url: string; method: string; mode: string };
  respondWith?(response: Promise<Response | undefined>): void;
  ports?: { postMessage(value: unknown): void; close(): void }[];
}
interface WorkerBuild { revision: string; paths: string[]; worker: object; registration: { installing: object | null; waiting: object | null; active: object } }
function loadWorker(cacheStorage?: object, build?: WorkerBuild) {
  const handlers: Record<string, (event: WorkerEvent) => void> = {};
  const cache = { addAll: vi.fn<(paths: string[]) => Promise<void>>(async () => {}),
    match: vi.fn<(path: string) => Promise<Response | undefined>>(async () => new Response('cached')) };
  const open = vi.fn(async () => cache);
  const skipWaiting = vi.fn();
  const source = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8')
    .replace('__REVISION__', build?.revision ?? 'test').replace('__PRECACHE__', JSON.stringify(build?.paths ?? precache));
  const serviceWorker = build?.worker ?? {};
  runInNewContext(source, { URL, caches: cacheStorage ?? { open }, self: { skipWaiting, location: new URL('https://marra.example/sw.js'),
    serviceWorker, registration: build?.registration ?? { installing: null, waiting: null, active: serviceWorker }, clients: { claim: vi.fn() },
    addEventListener: (kind: string, handler: (event: WorkerEvent) => void) => { handlers[kind] = handler; } } });
  return { handlers, cache, open, skipWaiting };
}
async function readiness(worker: ReturnType<typeof loadWorker>, assets = ['/assets/main-test.js', '/assets/main-test.css']) {
  const postMessage = vi.fn<(value: unknown) => void>();
  const close = vi.fn();
  let work!: Promise<unknown>;
  worker.handlers.message({ data: { type: 'CHECK_OFFLINE_READY', assets }, ports: [{ postMessage, close }],
    waitUntil: promise => { work = promise; } });
  await work;
  expect(postMessage).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
  return postMessage.mock.calls[0][0];
}

describe('offline shell installation and readiness', () => {
  it('hands a reset to the installed successor so its own offline shell survives activation', async () => {
    const entries = new Map<string, Map<string, Response>>();
    let offline = false;
    const storage = {
      keys: async () => [...entries.keys()], delete: async (name: string) => entries.delete(name),
      open: async (name: string) => {
        if (!entries.has(name)) entries.set(name, new Map());
        const values = entries.get(name)!;
        return { match: async (path: string) => values.get(path)?.clone(),
          put: async (path: string, value: Response) => values.set(path, value.clone()),
          addAll: async (paths: string[]) => {
            if (offline) throw new Error('Offline');
            for (const path of paths) values.set(path, new Response(path));
          } };
      },
    };
    const a = {}, b = {}, nextPaths = precache.map(path => path.replace('main-test', 'main-next'));
    const registration: WorkerBuild['registration'] = { installing: null, waiting: null, active: a };
    const previous = loadWorker(storage, { worker: a, registration, revision: 'a', paths: precache });
    const next = loadWorker(storage, { worker: b, registration, revision: 'b', paths: nextPaths });
    let work!: Promise<unknown>;
    const waitUntil = (pending: Promise<unknown>): void => { work = pending; };
    previous.handlers.install({ waitUntil }); await work;
    registration.installing = b;
    next.handlers.install({ waitUntil }); await work;
    registration.installing = null; registration.waiting = b; offline = true;
    entries.set('marra-knowledge-a', new Map([['/private', new Response('private')]]));
    const send = async (worker: typeof previous): Promise<unknown> => {
      const postMessage = vi.fn();
      worker.handlers.message({ data: { type: 'CLEAR_LOCAL_DATA' }, source: { url: 'https://marra.example/privacy' },
        ports: [{ postMessage, close: vi.fn() }], waitUntil });
      await work;
      return postMessage.mock.calls[0][0];
    };
    expect(await send(previous)).toEqual({ erased: false, offlineReady: false, handoff: true });
    expect(entries.has('marra-knowledge-a')).toBe(false);
    registration.active = b; registration.waiting = null;
    next.handlers.activate({ waitUntil }); await work;
    expect(await send(next)).toEqual({ erased: true, offlineReady: true });
    expect([...entries.keys()]).toEqual(['marra-shell-b']);
    expect([...entries.get('marra-shell-b')!.keys()].sort()).toEqual(nextPaths.sort());
    expect(await readiness(next, ['/assets/main-next.js'])).toBe(true);
  });
  it.each([false, true])('deletes every app cache and restores only public build paths when a shell entry is missing: %s', async incomplete => {
    const stores = new Map<string, Map<string, Response>>();
    const paths = incomplete ? precache.slice(0, -1) : precache;
    const shell = new Map(paths.map(path => [path, new Response(path)]));
    shell.set('/__marra/setup', new Response('private'));
    stores.set('marra-shell-test', shell);
    stores.set('marra-shell-old', new Map([['/index.html', new Response('old build')]]));
    stores.set('marra-knowledge-a', new Map([['/private', new Response('fictional')]]));
    stores.set('another-app', new Map([['/unrelated', new Response('retained')]]));
    let release!: () => void;
    const gated = new Promise<void>(resolve => { release = resolve; });
    const deleted: string[] = [];
    const worker = loadWorker({
      keys: async () => [...stores.keys()],
      delete: async (name: string) => { await gated; deleted.push(name); return stores.delete(name); },
      open: async (name: string) => {
        if (!stores.has(name)) stores.set(name, new Map());
        const entries = stores.get(name)!;
        return { match: async (path: string) => entries.get(path)?.clone(),
          put: async (path: string, response: Response) => { entries.set(path, response.clone()); },
          addAll: async () => { throw new Error('Offline'); } };
      },
    });
    const postMessage = vi.fn(), close = vi.fn();
    let done!: Promise<unknown>;
    worker.handlers.message({ data: { type: 'CLEAR_LOCAL_DATA' }, source: { url: 'https://marra.example/privacy' },
      ports: [{ postMessage, close }], waitUntil: promise => { done = promise; } });
    expect(typeof done?.then).toBe('function');
    let navigation!: Promise<Response | undefined>;
    worker.handlers.fetch({ request: { url: 'https://marra.example/', method: 'GET', mode: 'navigate' },
      waitUntil: () => {}, respondWith: promise => { navigation = promise; } });
    const served = vi.fn(); void navigation.then(served);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(served).not.toHaveBeenCalled();
    release();
    await done;
    expect((await navigation)!.ok).toBe(true);
    expect(postMessage).toHaveBeenCalledWith({ erased: true, offlineReady: !incomplete });
    expect(close).toHaveBeenCalledOnce();
    expect(deleted.sort()).toEqual(['marra-knowledge-a', 'marra-shell-old', 'marra-shell-test']);
    expect(stores.get('marra-shell-test')).not.toBe(shell);
    expect([...stores.get('marra-shell-test')!.keys()].sort()).toEqual([...paths].sort());
    expect(await stores.get('another-app')!.get('/unrelated')!.text()).toBe('retained');
  });
  it('finishes precaching every asset before allowing activation', async () => {
    const worker = loadWorker();
    let finish!: () => void;
    worker.cache.addAll.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    let work!: Promise<unknown>;
    worker.handlers.install({ waitUntil: promise => { work = promise; } });
    await Promise.resolve();
    expect(worker.cache.addAll).toHaveBeenCalledWith(precache);
    expect(worker.skipWaiting).not.toHaveBeenCalled();
    finish();
    await work;
    expect(worker.skipWaiting).toHaveBeenCalledOnce();
  });
  it('refuses activation if an install asset fails', async () => {
    const worker = loadWorker();
    worker.cache.addAll.mockRejectedValue(new Error('Font download failed'));
    let work!: Promise<unknown>;
    worker.handlers.install({ waitUntil: promise => { work = promise; } });
    await expect(work).rejects.toThrow('Font download failed');
    expect(worker.skipWaiting).not.toHaveBeenCalled();
  });
  it('checks the whole active shell cache before replying ready', async () => {
    const worker = loadWorker();
    expect(await readiness(worker)).toBe(true);
    expect(worker.open).toHaveBeenCalledExactlyOnceWith('marra-shell-test');
    expect(worker.cache.match.mock.calls.map(([path]) => path)).toEqual(precache);
  });
  it.each(fonts)('refuses readiness when the shell is missing %s', async missing => {
    const worker = loadWorker();
    worker.cache.match.mockImplementation(async path => path === missing ? undefined : new Response('cached'));
    expect(await readiness(worker)).toBe(false);
  });
  it('refuses readiness for a different document build', async () => {
    expect(await readiness(loadWorker(), ['/assets/main-new.js'])).toBe(false);
  });
  it('reports cache access failures instead of claiming readiness', async () => {
    const worker = loadWorker();
    worker.open.mockRejectedValue(new Error('Cache unavailable'));
    expect(await readiness(worker)).toBe(false);
  });
});
