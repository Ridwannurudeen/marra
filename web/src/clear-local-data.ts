import { retireKnowledgeWrites } from './storage';

const clientLock = 'marra-local-data-clients';
const channelName = 'marra-clear-local-data';
const generationKey = 'marra-local-data-generation';
let clearing: Promise<boolean> | undefined;
export let localDataRetired = false;

function currentGeneration(): string | null {
  try { return localStorage.getItem(generationKey); }
  catch (error) { if (error instanceof DOMException) return null; throw error; }
}
function openGeneration(): string | null {
  try {
    const generation = currentGeneration() ?? crypto.randomUUID();
    localStorage.setItem(generationKey, generation);
    const prior = sessionStorage.getItem(generationKey);
    if (prior && prior !== generation) sessionStorage.clear();
    sessionStorage.setItem(generationKey, generation);
    return generation;
  } catch (error) { if (error instanceof DOMException) return null; throw error; }
}
export async function protectLocalDataClient(usesStoredData: boolean, retire: () => void): Promise<boolean> {
  if (!navigator.locks && !('BroadcastChannel' in window)) return true;
  let retired = false, generation: string | null = null;
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(channelName) : null;
  if (channel) channel.onmessage = event => {
    if (event.data !== 'clear') return;
    localDataRetired = true;
    try { sessionStorage.clear(); } finally {
      if (usesStoredData) {
        retired = true;
        const drained = retireKnowledgeWrites();
        retire();
        void drained.then(() => location.replace('/'));
      }
    }
  };
  const hidden = new Promise<void>(resolve => window.addEventListener('pagehide', event => {
    retired = true;
    const drained = retireKnowledgeWrites();
    channel?.close();
    if (event.persisted) retire();
    void drained.then(resolve);
  }, { once: true }));
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (!usesStoredData || generation && generation === currentGeneration()) location.reload();
    else { try { sessionStorage.clear(); } finally { location.replace('/'); } }
  });
  if (!usesStoredData) return true;
  if (!navigator.locks) { generation = openGeneration(); return true; }
  return new Promise<boolean>((resolve, reject) => {
    void navigator.locks.request(clientLock, { mode: 'shared' }, async () => {
      if (retired) { resolve(false); return; }
      generation = await navigator.locks.request(generationKey, openGeneration);
      resolve(!retired);
      await hidden;
    }).catch(reject);
  });
}

interface ShellReply { erased: boolean; offlineReady: boolean; handoff?: boolean }
type ShellAction = 'CLEAR_LOCAL_DATA' | 'REPAIR_PUBLIC_SHELL';
function askWorker(worker: ServiceWorker | null | undefined, type: ShellAction): Promise<ShellReply | null> {
  if (!worker) return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = (reply: ShellReply | null): void => {
      clearTimeout(timer); channel.port1.close(); channel.port2.close(); resolve(reply);
    };
    const timer = setTimeout(() => finish(null), 5000);
    channel.port1.onmessage = event => {
      const data: unknown = event.data;
      finish(typeof data === 'object' && data !== null && 'erased' in data && typeof data.erased === 'boolean' &&
        'offlineReady' in data && typeof data.offlineReady === 'boolean' ?
        { erased: data.erased, offlineReady: data.offlineReady, handoff: 'handoff' in data && data.handoff === true } : null);
    };
    channel.port1.onmessageerror = () => finish(null);
    try { worker.postMessage({ type }, [channel.port2]); }
    catch { finish(null); }
  });
}
async function askControllingWorker(type: ShellAction): Promise<ShellReply | null> {
  const container = navigator.serviceWorker;
  const worker = container?.controller;
  const first = await askWorker(worker, type);
  if (container?.controller && container.controller !== worker) return askWorker(container.controller, type);
  if (!first?.handoff || !worker) return first;
  const next = await new Promise<ServiceWorker | null>(resolve => {
    function finish(value: ServiceWorker | null): void {
      clearTimeout(timer); container.removeEventListener('controllerchange', changed); resolve(value);
    }
    function changed(): void {
      if (container.controller && container.controller !== worker) finish(container.controller);
    }
    const timer = setTimeout(() => finish(null), 5000);
    container.addEventListener('controllerchange', changed);
    changed();
  });
  return askWorker(next, type);
}
function publicFirstRunReachable(): Promise<boolean> {
  if (!navigator.onLine) return Promise.resolve(false);
  return new Promise(resolve => {
    // Prefetch the navigation document under the existing CSP without executing it or reusing an older cached response.
    const probe = document.createElement('link');
    probe.rel = 'prefetch'; probe.as = 'document'; probe.referrerPolicy = 'no-referrer';
    probe.href = '/?marra-reopen=' + crypto.randomUUID();
    const finish = (ready: boolean): void => { clearTimeout(timer); probe.remove(); resolve(ready); };
    const timer = setTimeout(() => finish(false), 5000);
    probe.addEventListener('load', () => {
      const timing = performance.getEntriesByName(probe.href, 'resource').at(-1) as PerformanceResourceTiming | undefined;
      const status = timing?.responseStatus;
      finish((status === undefined || status >= 200 && status < 300) &&
        (!timing || !('contentType' in timing) || timing.contentType === 'text/html'));
    }, { once: true });
    probe.addEventListener('error', () => finish(false), { once: true });
    document.head.append(probe);
  });
}
async function eraseCaches(): Promise<boolean> {
  const reply = await askControllingWorker('CLEAR_LOCAL_DATA');
  if (reply?.erased) return reply.offlineReady;
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('marra-knowledge-') || name.startsWith('marra-shell-')).map(name => caches.delete(name)));
  return publicFirstRunReachable();
}
async function eraseDatabases(blocked: () => void): Promise<void> {
  const databases = await indexedDB.databases();
  const results = await Promise.allSettled(databases.map(({ name }) => new Promise<void>((resolve, reject) => {
    if (typeof name !== 'string') { reject(new Error('Database has no name')); return; }
    const request = indexedDB.deleteDatabase(name);
    request.onblocked = blocked;
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  })));
  const failure = results.find(result => result.status === 'rejected');
  if (failure) throw failure.reason;
}
export function clearLocalData(blocked: () => void): Promise<boolean> {
  if (clearing) return clearing;
  localDataRetired = true;
  const drained = retireKnowledgeWrites();
  const erase = async (): Promise<boolean> => {
    const [shell, ...other] = await Promise.allSettled([drained.then(eraseCaches), eraseDatabases(blocked),
      Promise.resolve().then(() => localStorage.clear()), Promise.resolve().then(() => sessionStorage.clear())] as const);
    if (shell.status === 'rejected') throw shell.reason;
    const failure = other.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
    return shell.value;
  };
  const run = async (): Promise<boolean> => {
    const timer = navigator.locks ? setTimeout(blocked, 400) : undefined;
    try {
      // Queue before broadcasting so a newly opened reader cannot miss the notice and block the reset.
      const action = navigator.locks ? navigator.locks.request(clientLock, async () => { clearTimeout(timer); return erase(); }) : Promise.resolve().then(erase);
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        try {
          const channel = new BroadcastChannel(channelName);
          try { channel.postMessage('clear'); } finally { channel.close(); }
        } catch (error) { if (!(error instanceof DOMException)) throw error; blocked(); }
      }
      return await action;
    } finally { clearTimeout(timer); }
  };
  clearing = run().finally(() => { clearing = undefined; });
  return clearing;
}
export async function reopenAfterClear(): Promise<boolean> {
  const reply = await askControllingWorker('REPAIR_PUBLIC_SHELL');
  return reply?.offlineReady || publicFirstRunReachable();
}
