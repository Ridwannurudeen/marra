import { exactKeys, isHash, sha256 } from '../../engine/ts/src/index';
import { validateSetup } from './setup';
import type { ReaderSetup } from './setup';
import { issueVerifiedLibrary, matchesVerifiedLibrary } from './reader/provenance';
import type { VerifiedLibrary } from './reader/provenance';
import { installReader, type ReaderLanguage } from './reader';

export const KNOWLEDGE_CACHE = 'marra-knowledge-a';
let writesAllowed = true;
const pendingOpens = new Set<Promise<Cache>>();
export async function retireKnowledgeWrites(): Promise<void> {
  writesAllowed = false;
  await Promise.allSettled([...pendingOpens]);
}
async function writableCache(): Promise<Cache> {
  if (!writesAllowed) throw new Error('Local data session ended');
  const opening = caches.open(KNOWLEDGE_CACHE);
  pendingOpens.add(opening);
  try {
    const cache = await opening;
    if (!writesAllowed) throw new Error('Local data session ended');
    return cache;
  } finally { pendingOpens.delete(opening); }
}
const setupPath = '/__marra/setup';
export interface LibraryHealth {
  quarantined: { hash: string; reason: string }[];
  suspended: { hash: string; reason: string }[];
  unchecked: string[];
  skipCounts?: Record<string, number>;
}
export interface StoredSetup { setup: ReaderSetup; savedAt: string; health: LibraryHealth; provenance?: VerifiedLibrary }
export type SetupState = { status: 'ready'; stored: StoredSetup } | { status: 'empty' } |
  { status: 'resync-required'; reason: 'legacy' | 'corrupt' | 'unavailable' };

function parseHealth(value: unknown, setup: ReaderSetup): LibraryHealth {
  if (!(exactKeys(value, ['quarantined', 'suspended', 'unchecked']) || exactKeys(value, ['quarantined', 'suspended', 'unchecked', 'skipCounts'])) || !Array.isArray(value.quarantined) ||
      !Array.isArray(value.suspended) || !Array.isArray(value.unchecked)) throw new Error('Invalid library health');
  const cached = new Set(setup.namespace === 'production' ? setup.snapshot.templates.map(template => template.hash) : []);
  const health: LibraryHealth = { quarantined: [], suspended: [], unchecked: [] };
  if ('skipCounts' in value) {
    if (typeof value.skipCounts !== 'object' || value.skipCounts === null || Array.isArray(value.skipCounts)) throw new Error('Invalid library health');
    const entries = Object.entries(value.skipCounts);
    if (entries.some(([hash, count]) => !isHash(hash) || typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > 3)) throw new Error('Invalid library health');
    if (entries.length) health.skipCounts = Object.fromEntries(entries);
  }
  for (const [field, items] of [['quarantined', value.quarantined], ['suspended', value.suspended]] as const) {
    for (const item of items) {
      if (!exactKeys(item, ['hash', 'reason']) || !isHash(item.hash) || typeof item.reason !== 'string' || item.reason.trim().length === 0 ||
          health[field].some(entry => entry.hash === item.hash) || (field === 'suspended' ? !cached.has(item.hash) && health.skipCounts?.[item.hash] !== 3 : cached.has(item.hash))) throw new Error('Invalid library health');
      health[field].push({ hash: item.hash, reason: item.reason });
    }
  }
  for (const hash of value.unchecked) {
    if (!isHash(hash) || health.unchecked.includes(hash)) throw new Error('Invalid library health');
    health.unchecked.push(hash);
  }
  return health;
}

async function parseStoredSetup(response: Response): Promise<SetupState> {
  try {
    const input: unknown = await response.json();
    if (typeof input !== 'object' || input === null || Array.isArray(input) || !('setup' in input)) throw new Error('Invalid cached setup');
    if (typeof input.setup === 'object' && input.setup !== null &&
        (('version' in input.setup && input.setup.version === 'MARRA-SETUP-A') ||
          ('snapshot' in input.setup && typeof input.setup.snapshot === 'object' && input.setup.snapshot !== null &&
            'version' in input.setup.snapshot && input.setup.snapshot.version === 'MARRA-READER-A'))) return { status: 'resync-required', reason: 'legacy' };
    if (!('savedAt' in input) || typeof input.savedAt !== 'string' || !Number.isFinite(Date.parse(input.savedAt))) throw new Error('Invalid cached setup');
    const setup = await validateSetup(input.setup);
    const health = parseHealth('health' in input ? input.health : { quarantined: [], suspended: [], unchecked: [] }, setup);
    // This marker exists only in our internal cache, never in a QR or snapshot.
    const verified = 'verifiedSource' in input && input.verifiedSource === 'firestore-rules' && setup.namespace === 'production';
    return { status: 'ready', stored: { setup, savedAt: input.savedAt, health,
      ...(verified && setup.namespace === 'production' ? { provenance: issueVerifiedLibrary(setup.snapshot) } : {}) } };
  } catch {
    return { status: 'resync-required', reason: 'corrupt' };
  }
}

export async function recordLocalRead(hash: string): Promise<number> {
  if (!/^[0-9A-F]{64}$/.test(hash)) throw new Error('Invalid local reading hash');
  const path = '/__marra/read-count/' + hash;
  const previous = await caches.match(path, { cacheName: KNOWLEDGE_CACHE });
  const count: unknown = previous ? await previous.json() : 0;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 || count >= Number.MAX_SAFE_INTEGER) throw new Error('Invalid local reading count');
  const cache = await writableCache();
  await cache.put(path, Response.json(count + 1));
  return count + 1;
}

export async function saveSetup(input: ReaderSetup, provenance?: VerifiedLibrary,
  health: LibraryHealth = { quarantined: [], suspended: [], unchecked: [] }, savedAt = new Date().toISOString()): Promise<StoredSetup> {
  const setup = await validateSetup(input);
  const checkedHealth = parseHealth(health, setup);
  const verified = input.namespace === 'production' && matchesVerifiedLibrary(provenance, input.snapshot);
  const record = { setup, savedAt, health: checkedHealth, verifiedSource: verified ? 'firestore-rules' : 'unverified' };
  const cache = await writableCache();
  const previous = await caches.match(setupPath, { cacheName: KNOWLEDGE_CACHE });
  if (previous && (await parseStoredSetup(previous.clone())).status === 'resync-required') {
    const original = new Uint8Array(await previous.clone().arrayBuffer());
    const archivePath = setupPath + '/resync-required/' + await sha256(original);
    const archive = await caches.match(archivePath, { cacheName: KNOWLEDGE_CACHE });
    if (archive) {
      const saved = new Uint8Array(await archive.arrayBuffer());
      if (saved.length !== original.length || saved.some((byte, index) => byte !== original[index])) throw new Error('Existing setup archive must be preserved');
    } else await cache.put(archivePath, previous);
  }
  await cache.put(setupPath, Response.json(record));
  if (navigator.storage?.persist) await navigator.storage.persist();
  return { setup, savedAt: record.savedAt, health: checkedHealth,
    ...(verified && setup.namespace === 'production' ? { provenance: issueVerifiedLibrary(setup.snapshot) } : {}) };
}
export async function loadSetupState(): Promise<SetupState> {
  try {
    const response = await caches.match(setupPath, { cacheName: KNOWLEDGE_CACHE });
    return response ? await parseStoredSetup(response) : { status: 'empty' };
  } catch {
    return { status: 'resync-required', reason: 'unavailable' };
  }
}
export async function loadSetup(): Promise<StoredSetup | null> {
  const state = await loadSetupState();
  return state.status === 'ready' ? state.stored : null;
}

export async function markStoredUnchecked(hashes: readonly string[]): Promise<void> {
  const response = await caches.match(setupPath, { cacheName: KNOWLEDGE_CACHE });
  if (!response) return;
  const state = await parseStoredSetup(response.clone());
  if (state.status !== 'ready' || state.stored.setup.namespace !== 'production') return;
  const record = await response.json() as Record<string, unknown>;
  const health = { ...state.stored.health, unchecked: [...new Set([...state.stored.health.unchecked, ...hashes.filter(isHash)])] };
  const cache = await writableCache();
  await cache.put(setupPath, Response.json({ ...record, health }));
}

export async function suspendStoredKnowledge(hashes: readonly { hash: string; reason: string }[], skipCounts?: Record<string, number>): Promise<void> {
  const response = await caches.match(setupPath, { cacheName: KNOWLEDGE_CACHE });
  if (!response) return;
  const state = await parseStoredSetup(response.clone());
  if (state.status !== 'ready' || state.stored.setup.namespace !== 'production') return;
  const cached = new Set(state.stored.setup.snapshot.templates.map(template => template.hash));
  const suspended = new Map(state.stored.health.suspended.map(entry => [entry.hash, entry]));
  const confirmed = new Set<string>();
  for (const entry of hashes) {
    if (!cached.has(entry.hash) && (skipCounts ?? state.stored.health.skipCounts)?.[entry.hash] !== 3) continue;
    suspended.set(entry.hash, entry);
    confirmed.add(entry.hash);
  }
  if (confirmed.size === 0) return;
  const health = parseHealth({ ...state.stored.health, ...(skipCounts ? { skipCounts: { ...state.stored.health.skipCounts, ...skipCounts } } : {}), suspended: [...suspended.values()],
    unchecked: state.stored.health.unchecked.filter(hash => !confirmed.has(hash)) }, state.stored.setup);
  const record = await response.json() as Record<string, unknown>;
  const cache = await writableCache();
  await cache.put(setupPath, Response.json({ ...record, health }));
}

export async function installStoredReader(stored: StoredSetup) {
  if (stored.setup.namespace !== 'production') throw new Error('Production setup required');
  return installReader(stored.setup.snapshot, stored.provenance, stored.health.suspended.map(entry => entry.hash));
}

export async function invalidateStoredKnowledge(hashes: readonly string[], reasons: Readonly<Record<string, string>> = {}): Promise<void> {
  const cache = await writableCache();
  const active = await loadSetup();
  if (active?.setup.namespace === 'production') {
    const previous = active.setup.snapshot;
    const invalidated = previous.templates.filter(template => hashes.includes(template.hash));
    const remaining = { ...previous, templates: previous.templates.filter(template => !hashes.includes(template.hash)),
      bindings: previous.bindings.filter(binding => !hashes.includes(binding.hash)),
      bindingConflicts: previous.bindingConflicts.filter(conflict => !hashes.includes(conflict.hash)) };
    const snapshot = (await installReader(remaining)).exportSnapshot();
    const verified = matchesVerifiedLibrary(active.provenance, previous);
    const health: LibraryHealth = {
      quarantined: [...active.health.quarantined, ...invalidated.map(template => ({ hash: template.hash, reason: reasons[template.hash] ?? 'invalidated' }))],
      suspended: active.health.suspended.filter(entry => !hashes.includes(entry.hash)),
      unchecked: active.health.unchecked.filter(hash => !hashes.includes(hash)),
      ...(active.health.skipCounts && Object.keys(active.health.skipCounts).some(hash => !hashes.includes(hash)) ?
        { skipCounts: Object.fromEntries(Object.entries(active.health.skipCounts).filter(([hash]) => !hashes.includes(hash))) } : {}),
    };
    await cache.put(setupPath, Response.json({ setup: { ...active.setup, snapshot }, savedAt: active.savedAt, health,
      verifiedSource: verified ? 'firestore-rules' : 'unverified' }));
  }
  await cache.put('/__marra/revocations', Response.json({ hashes: [...hashes], detectedAt: new Date().toISOString() }));
}

export async function cachePublicAudio(language: ReaderLanguage, clipId: string, wav: Blob): Promise<string> {
  if (!/^[a-z-]{1,64}$/.test(clipId) || wav.type !== 'audio/wav' || wav.size < 46 || wav.size > 524_332) throw new Error('Invalid public audio');
  const path = `/__marra/audio/${language}/${clipId}/${await sha256(new Uint8Array(await wav.arrayBuffer()))}.wav`;
  const cache = await writableCache();
  await cache.put(path, new Response(wav));
  const previous = await loadPublicAudio(language);
  await cache.put(`/__marra/audio-index/${language}`, Response.json({ ...previous, [clipId]: path }));
  return path;
}
export async function loadPublicAudio(language: ReaderLanguage): Promise<Record<string, string>> {
  const cached = await caches.match(`/__marra/audio-index/${language}`, { cacheName: KNOWLEDGE_CACHE });
  if (!cached) return {};
  const value: unknown = await cached.json();
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid cached audio index');
  const result: Record<string, string> = {};
  for (const [key, path] of Object.entries(value)) {
    if (!/^[a-z-]{1,64}$/.test(key) || typeof path !== 'string' || !new RegExp(`^/__marra/audio/${language}/${key}/[0-9A-F]{64}\\.wav$`).test(path)) throw new Error('Invalid cached audio path');
    result[key] = path;
  }
  return result;
}
