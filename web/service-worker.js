const SHELL = 'marra-shell-__REVISION__';
const PRECACHE = __PRECACHE__;
const activeReads = new Set();
let changes = Promise.resolve(), pendingChanges = 0;

function readShell(read) {
  if (pendingChanges) return changes.then(() => readShell(read));
  const work = Promise.resolve().then(read);
  activeReads.add(work);
  const finished = () => activeReads.delete(work);
  work.then(finished, finished);
  return work;
}
function changeShell(change) {
  pendingChanges++;
  const work = changes.then(() => Promise.allSettled([...activeReads])).then(change);
  const finished = () => { pendingChanges--; };
  changes = work.then(finished, finished);
  return work;
}
async function repairShell() {
  const shell = await caches.open(SHELL);
  const responses = await Promise.all(PRECACHE.map(path => shell.match(path)));
  const missing = PRECACHE.filter((_path, index) => !responses[index]?.ok);
  if (missing.length) await shell.addAll(missing);
  return true;
}
function changingWorker() {
  const registration = self.registration;
  return registration.installing || registration.waiting || registration.active !== self.serviceWorker;
}
const handoff = { erased: false, offlineReady: false, handoff: true };
async function eraseLocalCaches() {
  const names = await caches.keys();
  // A waiting revision already owns its public files. Let it erase every shell using its own manifest.
  if (changingWorker()) {
    await Promise.all(names.filter(name => name.startsWith('marra-knowledge-')).map(name => caches.delete(name)));
    return handoff;
  }
  // Only the exact public paths from this build can survive a reset.
  const kept = await caches.open(SHELL).then(async previous => {
    const results = await Promise.allSettled(PRECACHE.map(path => previous.match(path)));
    return results.flatMap((result, index) => result.status === 'fulfilled' && result.value?.ok ? [[PRECACHE[index], result.value]] : []);
  }, () => []);
  await Promise.all(names.filter(name => name.startsWith('marra-knowledge-') || name.startsWith('marra-shell-')).map(name => caches.delete(name)));
  try {
    const fresh = await caches.open(SHELL);
    await Promise.all(kept.map(([path, response]) => fresh.put(path, response)));
    const offlineReady = await repairShell();
    return changingWorker() ? handoff : { erased: true, offlineReady };
  } catch { return { erased: true, offlineReady: false }; }
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('marra-shell-') && key !== SHELL)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'CLEAR_LOCAL_DATA' || event.data?.type === 'REPAIR_PUBLIC_SHELL') {
    const port = event.ports[0];
    const source = event.source?.url && new URL(event.source.url);
    if (!port || source?.origin !== self.location.origin || source.pathname !== '/privacy') return;
    const work = event.data.type === 'CLEAR_LOCAL_DATA' ? changeShell(eraseLocalCaches) :
      changeShell(async () => {
        if (changingWorker()) return handoff;
        const offlineReady = await repairShell();
        return changingWorker() ? handoff : { erased: true, offlineReady };
      });
    event.waitUntil(work.then(reply => port.postMessage(reply), () => port.postMessage({ erased: false, offlineReady: false })).finally(() => port.close()));
    return;
  }
  if (event.data?.type !== 'CHECK_OFFLINE_READY' || !event.ports[0]) return;
  const port = event.ports[0];
  event.waitUntil(readShell(async () => {
    const cache = await caches.open(SHELL);
    const assets = event.data.assets;
    if (!Array.isArray(assets) || !assets.length || !assets.every(path => PRECACHE.includes(path))) return false;
    const responses = await Promise.all(PRECACHE.map(path => cache.match(path)));
    return responses.every(response => response?.ok === true);
  }).then(ready => port.postMessage(ready)).catch(() => port.postMessage(false)).finally(() => port.close()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__/')) return;
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    const path = PRECACHE.includes(url.pathname) ? url.pathname : '/index.html';
    event.respondWith(readShell(() => caches.open(SHELL).then(cache => cache.match(path)))
      .then(cached => cached || fetch(event.request)));
    return;
  }
  if (url.pathname.startsWith('/assets/') || PRECACHE.includes(url.pathname)) {
    event.respondWith(readShell(() => caches.open(SHELL).then(cache => cache.match(event.request, { ignoreVary: true })))
      .then(cached => cached || fetch(event.request)));
  }
});
