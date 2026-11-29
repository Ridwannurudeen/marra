import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAudioClip, loadLibrarySnapshot, loadPhrasebookClipIds, type LibraryHashCheck, type LibraryReaderClient } from '../src/data/library';
import { syncProductionSetup } from '../src/sync';
import { installStoredReader, loadPublicAudio, loadSetup, saveSetup } from '../src/storage';
import * as storage from '../src/storage';
import type { ProductionSetup } from '../src/setup';
import { syntheticSnapshot } from './reader/fixture';
import { issueVerifiedLibrary } from '../src/reader/provenance';
import { parseCanonical, readingCanonical, readingDigest, sha256 } from '../../engine/ts/src/index';
import { Timestamp } from 'firebase/firestore';
import { wireTyping } from '../src/data/protocol';
import { recordLibrarySource } from '../src/data/library-source';
import { signInReader } from '../src/data';

const transport = vi.hoisted(() => ({ auth: {}, client: {} }));

vi.mock('../src/data', () => ({
  initializeDataFirebase: () => transport,
  signInReader: vi.fn(async () => undefined),
}));
vi.mock('../src/data/library', async importOriginal => ({
  ...await importOriginal<typeof import('../src/data/library')>(),
  loadLibrarySnapshot: vi.fn(),
  loadAudioClip: vi.fn(),
  loadPhrasebookClipIds: vi.fn(),
}));

const entries = new Map<string, Response>();
const clipIds = ['secret-code', 'private-message', 'money-left', 'unknown-sender'];
let requested: ProductionSetup;
let failedCachePrefix: string | null = null;
beforeEach(async () => {
  entries.clear();
  failedCachePrefix = null;
  vi.clearAllMocks();
  recordLibrarySource(transport.client, false);
  const snapshot = await syntheticSnapshot();
  snapshot.languages = ['en', 'fr'];
  requested = { version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot };
  vi.mocked(loadLibrarySnapshot).mockResolvedValue({ snapshot, source: 'unverified-client', provenance: null, checks: snapshot.templates.map(template => ({ hash: template.hash, status: 'checked' as const })) });
  vi.mocked(loadPhrasebookClipIds).mockResolvedValue({ clipIds, available: false, reason: 'number-grammar-p3-gate-unverified' });
  vi.mocked(loadAudioClip).mockImplementation(async () => new Blob([new Uint8Array(46)], { type: 'audio/wav' }));
  vi.stubGlobal('navigator', { storage: { persist: async () => true } });
  vi.stubGlobal('caches', {
    open: async () => ({
      put: async (key: string, response: Response) => {
        await new Promise<void>(resolve => setImmediate(resolve));
        if (failedCachePrefix && key.startsWith(failedCachePrefix)) throw new Error('Audio cache write unavailable');
        entries.set(key, response.clone());
      },
      delete: async (key: string) => entries.delete(key),
    }),
    match: async (key: string) => {
      const response = entries.get(key)?.clone();
      await new Promise<void>(resolve => setImmediate(resolve));
      return response;
    },
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function selection(setup: ProductionSetup) {
  return { version: 'MARRA-SETUP-A' as const, namespace: setup.namespace, language: setup.language,
    languages: [...setup.snapshot.languages], hashes: setup.snapshot.templates.map(template => template.hash) };
}

async function storeCurrentAndPrepareIncoming() {
  const other = await syntheticSnapshot(true);
  const current: ProductionSetup = { ...requested, snapshot: { ...requested.snapshot,
    templates: [...requested.snapshot.templates, ...other.templates],
    bindings: [...requested.snapshot.bindings, ...other.bindings] } };
  await saveSetup(current, issueVerifiedLibrary(current.snapshot));
  const third = await syntheticSnapshot();
  const template = third.templates[0];
  template.canonical = template.canonical.replace('posted debit', 'posted posted debit');
  template.hash = await sha256(template.canonical);
  template.readings[0].payload.hash = template.hash;
  template.readings[0].digest = await readingDigest(template.readings[0].payload, template.typing, template.context);
  third.bindings[0].hash = template.hash;
  third.bindings[0].plan.readingDigest = template.readings[0].digest;
  requested = { ...requested, snapshot: { ...requested.snapshot,
    templates: [...requested.snapshot.templates, ...third.templates],
    bindings: [...requested.snapshot.bindings, ...third.bindings] } };
  return { current, thirdHash: template.hash, otherHash: other.templates[0].hash };
}
function refresh(checks: LibraryHashCheck[], source: 'firestore-rules' | 'emulator-shape-only' = 'firestore-rules') {
  const checked = new Set(checks.filter(check => check.status === 'checked').map(check => check.hash));
  const snapshot = { ...requested.snapshot, templates: requested.snapshot.templates.filter(template => checked.has(template.hash)),
    bindings: requested.snapshot.bindings.filter(binding => checked.has(binding.hash)),
    bindingConflicts: requested.snapshot.bindingConflicts.filter(conflict => checked.has(conflict.hash)) };
  vi.mocked(loadLibrarySnapshot).mockResolvedValue({ snapshot, source, provenance: source === 'firestore-rules' ? issueVerifiedLibrary(snapshot) : null, checks });
}
async function cacheLibrary(count: number) {
  const base = await syntheticSnapshot();
  const snapshot = { ...base, templates: [] as typeof base.templates, bindings: [] as typeof base.bindings };
  for (let index = 0; index < count; index++) {
    const next = structuredClone(base);
    const template = next.templates[0];
    const words = index.toString(2).split('').map(bit => bit === '0' ? 'posted' : 'approved').join(' ');
    template.canonical = template.canonical.replace('posted debit', `${words} debit`);
    template.hash = await sha256(template.canonical);
    template.readings[0].payload.hash = template.hash;
    template.readings[0].digest = await readingDigest(template.readings[0].payload, template.typing, template.context);
    next.bindings[0].hash = template.hash;
    next.bindings[0].plan.readingDigest = template.readings[0].digest;
    snapshot.templates.push(...next.templates); snapshot.bindings.push(...next.bindings);
  }
  requested = { ...requested, snapshot, language: 'fr' };
  await saveSetup(requested, issueVerifiedLibrary(snapshot));
  return snapshot.templates.map(template => template.hash);
}

describe('production setup sync and persistent audio index', () => {
  it('drops newly mass-suspended markers whose frames are evicted by a full refresh of 100 new templates', async () => {
    const cached = await cacheLibrary(8);
    const previous = structuredClone(requested);
    await cacheLibrary(100);
    for (const template of requested.snapshot.templates) {
      const oldHash = template.hash;
      template.canonical = template.canonical.replace('Kite Bank', 'Kite Kite Bank');
      template.hash = await sha256(template.canonical);
      template.readings[0].payload.hash = template.hash;
      template.readings[0].digest = await readingDigest(template.readings[0].payload, template.typing, template.context);
      const binding = requested.snapshot.bindings.find(item => item.hash === oldHash)!;
      binding.hash = template.hash;
      binding.plan.readingDigest = template.readings[0].digest;
    }
    await saveSetup(previous, issueVerifiedLibrary(previous.snapshot));
    refresh([...cached.slice(0, 3).map(hash => ({ hash, status: 'invalid' as const, reason: 'not-ready' as const })),
      ...requested.snapshot.templates.map(template => ({ hash: template.hash, status: 'checked' as const }))]);
    await syncProductionSetup(selection(previous), { fullSync: true });
    const retained = await loadSetup();
    expect(retained?.setup).toMatchObject({ snapshot: { templates: requested.snapshot.templates } });
    expect(retained?.health).toEqual({ quarantined: [], suspended: [], unchecked: [] });
  });
  it('bounds full-sync retention and drops an evicted suspension when 100 cached selector hashes meet a newly checked query row', async () => {
    await cacheLibrary(100);
    const full = selection(requested);
    const evicted = requested.snapshot.templates[99].hash;
    await saveSetup(requested, issueVerifiedLibrary(requested.snapshot), { quarantined: [], suspended: [{ hash: evicted, reason: 'not-ready' }], unchecked: [] });
    const next = await syntheticSnapshot(true);
    requested = { ...requested, snapshot: next };
    refresh([{ hash: next.templates[0].hash, status: 'checked' }]);
    await syncProductionSetup(full, { fullSync: true });
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates).toHaveLength(100);
    expect(retained.setup.snapshot.templates.find(template => template.hash === next.templates[0].hash)).toMatchObject(next.templates[0]);
    expect(retained.setup.snapshot.templates.some(template => template.hash === evicted)).toBe(false);
    expect(retained.health.suspended).toEqual([]);
  });
  it('treats an empty A selector as a full sync and increments persisted skips', async () => {
    const hashes = await cacheLibrary(1);
    refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'missing-template' })));
    await syncProductionSetup({ ...selection(requested), hashes: [] });
    expect(loadLibrarySnapshot).toHaveBeenLastCalledWith(transport.client, { languages: requested.snapshot.languages, cachedHashes: hashes });
    expect((await loadSetup())?.health.skipCounts).toEqual({ [hashes[0]]: 1 });
  });
  it('clears selected skip counts for template evidence even when the mass breaker suspends it', async () => {
    const hashes = await cacheLibrary(8);
    refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'unavailable' })));
    await syncProductionSetup(selection(requested), { fullSync: true });
    const invalid = hashes.slice(0, 3);
    refresh(hashes.map(hash => invalid.includes(hash) ? { hash, status: 'invalid', reason: 'not-ready' } : { hash, status: 'unchecked', reason: 'unavailable' }));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.health.suspended).toEqual(invalid.map(hash => ({ hash, reason: 'not-ready' })));
    expect(retained?.health.skipCounts).toEqual(Object.fromEntries(hashes.slice(3).map(hash => [hash, 1])));
  });
  it('retains an uncached hash suspended after three full skips and restores it on a selected successful refresh', async () => {
    const hash = requested.snapshot.templates[0].hash;
    refresh([{ hash, status: 'unchecked', reason: 'unavailable' }]);
    for (let count = 1; count <= 3; count++) await syncProductionSetup(selection(requested), { fullSync: true });
    const restarted = await loadSetup();
    expect(restarted?.health).toEqual({ quarantined: [], suspended: [{ hash, reason: 'consecutive-skips' }], unchecked: [hash], skipCounts: { [hash]: 3 } });
    expect(restarted?.setup).toMatchObject({ snapshot: { templates: [], bindings: [], bindingConflicts: [] } });
    await expect(installStoredReader(restarted!)).resolves.toBeDefined();
    refresh([{ hash, status: 'unchecked', reason: 'missing-template' }]);
    await syncProductionSetup(selection(requested), { fullSync: true });
    expect(loadLibrarySnapshot).toHaveBeenLastCalledWith(transport.client, { languages: requested.snapshot.languages, cachedHashes: [hash] });
    expect((await loadSetup())?.health.suspended).toEqual([{ hash, reason: 'consecutive-skips' }]);
    refresh([{ hash, status: 'checked' }]);
    await syncProductionSetup(selection(requested));
    const restored = await loadSetup();
    expect(restored?.health).toEqual({ quarantined: [], suspended: [], unchecked: [] });
    expect(restored?.setup).toMatchObject({ snapshot: { templates: requested.snapshot.templates } });
  });
  it('persists an uncached skip suspension and its count together if saving the refreshed selection fails', async () => {
    const hash = requested.snapshot.templates[0].hash;
    refresh([{ hash, status: 'unchecked', reason: 'unavailable' }]);
    await syncProductionSetup(selection(requested), { fullSync: true });
    await syncProductionSetup(selection(requested), { fullSync: true });
    vi.spyOn(storage, 'saveSetup').mockRejectedValueOnce(new Error('Setup cache quota exceeded'));
    await expect(syncProductionSetup(selection(requested), { fullSync: true })).rejects.toThrow('Setup cache quota exceeded');
    expect((await loadSetup())?.health).toMatchObject({ suspended: [{ hash, reason: 'consecutive-skips' }], skipCounts: { [hash]: 3 } });
  });
  it.each([['missing-tariff', 1], ['disabled-tariff', 1], ['model-rotation', 1], ['model-rotation', 8]] as const)('retains cached records after real-loader %s with %s templates', async (failure, count) => {
    const hashes = await cacheLibrary(count);
    if (failure !== 'model-rotation') {
      const template = requested.snapshot.templates[0];
      const tariff = { id: 'public-tariff', enabled: true, pageCount: 2, senderKeys: ['app:com.kite.bank'] };
      template.context = { ...template.context, tariff };
      const reading = template.readings[0];
      reading.payload = { ...reading.payload, tariffId: tariff.id, tariffPage: 1, steps: [...reading.payload.steps.slice(0, 2), { phrase: 'tariff-note', slot: 'none' }, reading.payload.steps[2]] };
      reading.tariff = tariff;
      reading.digest = await readingDigest(reading.payload, template.typing, template.context);
      requested.snapshot.bindings[0].plan.readingDigest = reading.digest;
      await saveSetup(requested, issueVerifiedLibrary(requested.snapshot));
    }
    const before = await loadSetup();
    const timestamp = Timestamp.fromMillis(1000);
    const fixtureModel = requested.snapshot.templates[0].context.model;
    const source: LibraryReaderClient = {
      getContracts: async () => ({ version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en','ha','sw','hi','fr'], modelKey: failure === 'model-rotation' ? 'rotated-model' : fixtureModel.key, verifiedSenderNames: {}, readingKinds: { debit: {}, credit: {}, failed: {}, fee: {}, loan_due: {}, reversal: {}, token: {} } }),
      getModel: async () => ({ provider: 'google-ai', modelName: 'fixture-model', modelVersion: failure === 'model-rotation' ? 'rotated-version' : fixtureModel.modelVersion, enabled: true, temperatureZeroVerified: true, requestedTemperature: 0, checkedAt: timestamp, gateDigest: 'A'.repeat(64) }),
      getTariff: async () => failure === 'missing-tariff' ? undefined : ({ pdfUrl: 'https://example.test/tariff.pdf', institution: 'Kite Bank', senderKeys: ['app:com.kite.bank'], pdfSha256: 'C'.repeat(64), pageCount: 2, verifiedAt: timestamp, enabled: false }),
      getTemplate: async hash => {
        const template = requested.snapshot.templates.find(item => item.hash === hash)!;
        const binding = requested.snapshot.bindings.find(item => item.hash === hash)!;
        const typing = await wireTyping(template.typing);
        const pair = `${binding.senderHash}:${binding.plan.readingDigest}`;
        return { revealed: true, trusted: true, teacherCount: 2, canonical: template.canonical, anchors: parseCanonical(template.canonical), typing, typeSupport: { [typing.digest]: 2 }, senderSupport: { [pair]: 2 }, senderPlans: { [pair]: binding.plan } };
      },
      getRetirementMarker: async () => undefined,
      listLibrary: async () => ({ items: [], cursor: null }),
      getConfirmedReading: async hash => {
        const template = requested.snapshot.templates.find(item => item.hash === hash)!;
        const reading = template.readings[0];
        return { status: 'confirmed', digest: reading.digest, proposerTag: 'A'.repeat(64), createdAt: timestamp, canonical: readingCanonical(reading.payload, template.typing, template.context), payload: reading.payload,
          confirmation: { accountTag: 'B'.repeat(64), digest: reading.digest, promptVersion: reading.payload.promptVersion, modelKey: reading.payload.modelKey, modelVersion: reading.payload.modelVersion, temperature: 0, confirmedAt: timestamp } };
      },
    };
    recordLibrarySource(source, false);
    const actual = await vi.importActual<typeof import('../src/data/library')>('../src/data/library');
    vi.mocked(loadLibrarySnapshot).mockImplementation((_client, options) => actual.loadLibrarySnapshot(source, options));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.setup).toMatchObject({ snapshot: { templates: before?.setup.namespace === 'production' ? before.setup.snapshot.templates : [],
      bindings: before?.setup.namespace === 'production' ? before.setup.snapshot.bindings : [] } });
    expect(retained?.health).toEqual({ quarantined: [], suspended: [], unchecked: [...hashes].sort() });
    expect(retained?.provenance).toBeDefined();
    expect(entries.has('/__marra/revocations')).toBe(false);
  });
  it('persists consecutive full-sync skips across reloads and suspends on the third', async () => {
    const hashes = await cacheLibrary(1);
    refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'unavailable' })));
    for (let count = 1; count <= 3; count++) {
      await syncProductionSetup(selection(requested), { fullSync: true });
      const retained = await loadSetup();
      expect(retained?.health).toMatchObject({ skipCounts: { [hashes[0]]: count }, quarantined: [], unchecked: hashes });
      expect(retained?.health.suspended).toEqual(count === 3 ? [{ hash: hashes[0], reason: 'consecutive-skips' }] : []);
      expect(retained?.setup).toMatchObject({ snapshot: { templates: requested.snapshot.templates, bindings: requested.snapshot.bindings } });
    }
    expect(loadLibrarySnapshot).toHaveBeenLastCalledWith(transport.client, { languages: requested.snapshot.languages, cachedHashes: hashes });
    expect(entries.has('/__marra/revocations')).toBe(false);
  });
  it('does not increment skip counts on selected-hash sync and clears them after validation', async () => {
    const hashes = await cacheLibrary(1);
    refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'unavailable' })));
    await syncProductionSetup(selection(requested), { fullSync: true });
    for (let attempt = 0; attempt < 3; attempt++) await syncProductionSetup(selection(requested));
    expect((await loadSetup())?.health).toMatchObject({ skipCounts: { [hashes[0]]: 1 }, suspended: [] });
    refresh(hashes.map(hash => ({ hash, status: 'checked' })));
    await syncProductionSetup(selection(requested));
    expect((await loadSetup())?.health).toEqual({ quarantined: [], suspended: [], unchecked: [] });
  });
  it('resets counts for a hash omitted from a later completed full-sync skip set', async () => {
    const hashes = await cacheLibrary(2);
    refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'unavailable' })));
    await syncProductionSetup(selection(requested), { fullSync: true });
    refresh([{ hash: hashes[0], status: 'unchecked', reason: 'unavailable' }]);
    await syncProductionSetup(selection(requested), { fullSync: true });
    expect((await loadSetup())?.health.skipCounts).toEqual({ [hashes[0]]: 2 });
  });
  it.each(['sign-in', 'contracts', 'model'])('marks cached hashes unchecked after a whole-sync %s failure without changing saved knowledge', async failure => {
    const hashes = await cacheLibrary(2);
    const before = await loadSetup();
    const error = new Error(`${failure} unavailable`);
    if (failure === 'sign-in') vi.mocked(signInReader).mockRejectedValueOnce(error);
    else vi.mocked(loadLibrarySnapshot).mockRejectedValueOnce(error);
    await expect(syncProductionSetup(selection(requested))).rejects.toBe(error);
    const retained = await loadSetup();
    expect(retained?.health).toEqual({ quarantined: [], suspended: [], unchecked: hashes });
    expect(retained?.setup).toEqual(before?.setup);
    expect(retained?.savedAt).toBe(before?.savedAt);
    expect(retained?.provenance).toBeDefined();
    expect(entries.has('/__marra/revocations')).toBe(false);
  });
  it('quarantines an invalid first hash and still saves later valid hashes', async () => {
    const { current, thirdHash, otherHash } = await storeCurrentAndPrepareIncoming();
    const badHash = current.snapshot.templates[0].hash;
    refresh([{ hash: badHash, status: 'invalid', reason: 'not-ready' }, { hash: thirdHash, status: 'checked' }]);
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.setup).toMatchObject({ namespace: 'production', language: 'en' });
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash).sort()).toEqual([otherHash, thirdHash].sort());
    expect(retained.health.quarantined).toEqual([{ hash: badHash, reason: 'not-ready' }]);
    const reader = await installStoredReader(retained);
    const result = await reader.read({ text: 'Kite Bank posted debit 10 to Example balance 100 end', source: { kind: 'app', package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 });
    expect(result.status).toBe('unmatched');
    expect(result.events).toEqual([{ phrase: 'private-message' }]);
  });
  it('keeps a network-failed hash unchanged and unchecked while saving later hashes', async () => {
    const { current, thirdHash } = await storeCurrentAndPrepareIncoming();
    const hash = current.snapshot.templates[0].hash;
    const before = await loadSetup();
    if (before?.setup.namespace !== 'production') throw new Error('Expected production setup');
    refresh([{ hash, status: 'unchecked', reason: 'unavailable', error: new Error('offline') }, { hash: thirdHash, status: 'checked' }]);
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates.find(template => template.hash === hash)).toEqual(before.setup.snapshot.templates[0]);
    expect(retained.setup.snapshot.bindings.find(binding => binding.hash === hash)).toEqual(before.setup.snapshot.bindings[0]);
    expect(retained.health).toEqual({ quarantined: [], suspended: [], unchecked: [hash] });
    expect(retained.provenance).toBeDefined();
  });
  it.each(['retired', 'missing-template'] as const)('quarantines mass %s evidence immediately instead of suspending it', async reason => {
    const hashes = await cacheLibrary(8);
    refresh(hashes.map(hash => ({ hash, status: 'invalid', reason })));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.health).toEqual({ quarantined: hashes.map(hash => ({ hash, reason })), suspended: [], unchecked: [] });
    expect(retained?.setup).toMatchObject({ snapshot: { templates: [], bindings: [], bindingConflicts: [] } });
  });
  it.each(['retired', 'missing-template'] as const)('applies server-confirmed emulator %s evidence without granting production provenance', async reason => {
    const hashes = await cacheLibrary(1);
    refresh(hashes.map(hash => ({ hash, status: 'invalid', reason })), 'emulator-shape-only');
    await syncProductionSetup(selection(requested));
    const retired = await loadSetup();
    expect(retired?.health.quarantined).toEqual(hashes.map(hash => ({ hash, reason })));
    expect(retired?.setup).toMatchObject({ snapshot: { templates: [] } });
    refresh(hashes.map(hash => ({ hash, status: 'checked' })), 'emulator-shape-only');
    await syncProductionSetup(selection(requested));
    const restored = await loadSetup();
    expect(restored?.health.quarantined).toEqual([]);
    expect(restored?.setup).toMatchObject({ snapshot: { templates: requested.snapshot.templates } });
    expect(restored?.provenance).toBeUndefined();
  });
  it('rechecks quarantined hashes during full sync and restores only a complete successful check', async () => {
    const hashes = await cacheLibrary(1);
    refresh(hashes.map(hash => ({ hash, status: 'invalid', reason: 'retired' })));
    await syncProductionSetup(selection(requested));
    refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'unavailable' })));
    await syncProductionSetup({ ...selection(requested), hashes: [] });
    expect(loadLibrarySnapshot).toHaveBeenLastCalledWith(transport.client, { languages: requested.snapshot.languages, cachedHashes: hashes });
    expect((await loadSetup())?.health.quarantined).toEqual(hashes.map(hash => ({ hash, reason: 'retired' })));
    refresh(hashes.map(hash => ({ hash, status: 'checked' })));
    await syncProductionSetup({ ...selection(requested), hashes: [] });
    const restored = await loadSetup();
    expect(restored?.health).toEqual({ quarantined: [], suspended: [], unchecked: [] });
    expect(restored?.setup).toMatchObject({ snapshot: { templates: requested.snapshot.templates } });
    expect(restored?.provenance).toBeDefined();
  });
  it('retains the last successful sync time when every server read is unavailable', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-20T08:00:00.000Z'));
      const hashes = await cacheLibrary(1);
      const before = await loadSetup();
      vi.setSystemTime(new Date('2026-11-23T08:00:00.000Z'));
      refresh(hashes.map(hash => ({ hash, status: 'unchecked', reason: 'unavailable', error: new Error('Offline') })));
      await syncProductionSetup(selection(requested));
      const retained = await loadSetup();
      expect(retained?.savedAt).toBe(before?.savedAt);
      expect(retained?.health.unchecked).toEqual(hashes);
      expect(retained?.setup).toEqual(before?.setup);
    } finally { vi.useRealTimers(); }
  });
  it.each([
    ['retired', 'firestore-rules', 'overflow'], ['purged', 'firestore-rules', 'overflow'], ['permission-denied', 'firestore-rules', 'overflow'],
    ['unavailable', 'firestore-rules', 'overflow'], ['absent', 'firestore-rules', 'overflow'], ['retired', 'emulator-shape-only', 'overflow'],
    ['purged', 'emulator-shape-only', 'overflow'], ['retired', 'unverified-client', 'overflow'],
    ['retired', 'firestore-rules', 'query'], ['purged', 'firestore-rules', 'query'],
    ['absent', 'firestore-rules', 'query'], ['unavailable', 'firestore-rules', 'query'],
  ] as const)('preserves independent %s evidence from %s after full discovery %s failure', async (state, sourceName, failure) => {
    const hashes = await cacheLibrary(2);
    const before = await loadSetup();
    const typing = await wireTyping(requested.snapshot.templates[0].typing);
    const parent = { revealed: true, trusted: true, teacherCount: 2, typing, typeSupport: { [typing.digest]: 2 } };
    const source: LibraryReaderClient = { getContracts: async () => undefined, getModel: async () => undefined, getTariff: async () => undefined,
      getConfirmedReading: async () => null,
      listLibrary: async () => {
        if (failure === 'query') throw new Error('Library query unavailable');
        return { items: Array.from({ length: 101 }, (_, index) => ({ hash: index.toString(16).toUpperCase().padStart(64, '0'), template: parent })), cursor: null };
      },
      getTemplate: async hash => {
        if (hash !== hashes[0] || state === 'absent') return parent;
        if (state === 'purged') return null;
        throw Object.assign(new Error('Parent read failed'), { code: state === 'unavailable' ? 'unavailable' : 'permission-denied' });
      }, getRetirementMarker: async hash => {
        if (hash !== hashes[0] || state === 'purged' || state === 'absent') return undefined;
        if (state === 'retired') return { retiredAt: Timestamp.fromMillis(1000) };
        throw Object.assign(new Error('Marker read failed'), { code: state });
      } };
    if (sourceName !== 'unverified-client') recordLibrarySource(source, sourceName === 'emulator-shape-only');
    const actual = await vi.importActual<typeof import('../src/data/library')>('../src/data/library');
    vi.mocked(loadLibrarySnapshot).mockImplementation((_client, options) => actual.loadLibrarySnapshot(source, options));
    await expect(syncProductionSetup(selection(requested), { fullSync: true })).rejects.toThrow(failure === 'query' ? 'Library query unavailable' : 'Select at most 100 ready templates');
    const retained = await loadSetup();
    const quarantine = sourceName !== 'unverified-client' && (state === 'retired' || state === 'purged');
    expect(retained?.health).toEqual({ quarantined: quarantine ? [{ hash: hashes[0], reason: state === 'retired' ? 'retired' : 'missing-template' }] : [],
      suspended: [], unchecked: quarantine ? [hashes[1]] : hashes });
    expect(retained?.setup).toMatchObject({ snapshot: { templates: quarantine ? requested.snapshot.templates.slice(1) : requested.snapshot.templates } });
    expect(retained?.savedAt).toBe(before?.savedAt);
    expect(retained?.provenance).toBeDefined();
    expect(entries.has('/__marra/revocations')).toBe(quarantine);
  });
  it('suspends mass invalidations, then quarantines only those confirmed by a later sync', async () => {
    const hashes = await cacheLibrary(8);
    const invalid = hashes.slice(0, 3);
    const checks: LibraryHashCheck[] = hashes.map(hash => invalid.includes(hash) ? { hash, status: 'invalid', reason: 'not-ready' } : { hash, status: 'checked' });
    refresh(checks);
    await syncProductionSetup(selection(requested));
    const suspended = await loadSetup();
    expect(suspended?.health).toEqual({ quarantined: [], suspended: invalid.map(hash => ({ hash, reason: 'not-ready' })), unchecked: [] });
    if (suspended?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(suspended.setup.snapshot.templates).toHaveLength(8);
    const input = { text: 'Kite Bank posted debit 10 to Example balance 100 end', source: { kind: 'app' as const, package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 };
    expect((await (await installStoredReader(suspended)).read(input)).status).toBe('suspended');
    await syncProductionSetup(selection(requested));
    const confirmed = await loadSetup();
    expect(confirmed?.health.quarantined).toEqual(invalid.map(hash => ({ hash, reason: 'not-ready' })));
    expect(confirmed?.health.suspended).toEqual([]);
    expect(confirmed?.setup).toMatchObject({ namespace: 'production', language: 'fr', snapshot: { templates: requested.snapshot.templates.slice(3) } });
  });
  it('restores suspended hashes when a later server check clears them', async () => {
    const hashes = await cacheLibrary(8);
    const invalid = hashes.slice(0, 3);
    refresh(hashes.map(hash => invalid.includes(hash) ? { hash, status: 'invalid', reason: 'not-ready' } : { hash, status: 'checked' }));
    await syncProductionSetup(selection(requested));
    refresh(hashes.map(hash => ({ hash, status: 'checked' })));
    await syncProductionSetup(selection(requested));
    const restored = await loadSetup();
    expect(restored?.health).toEqual({ quarantined: [], suspended: [], unchecked: [] });
    expect(restored?.provenance).toBeDefined();
    const result = await (await installStoredReader(restored!)).read({ text: 'Kite Bank posted debit 10 to Example balance 100 end', source: { kind: 'app', package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 });
    expect(result.status).toBe('matched');
  });
  it('keeps suspended hashes suspended when their later check is unavailable', async () => {
    const hashes = await cacheLibrary(8);
    const invalid = hashes.slice(0, 3);
    refresh(hashes.map(hash => invalid.includes(hash) ? { hash, status: 'invalid', reason: 'not-ready' } : { hash, status: 'checked' }));
    await syncProductionSetup(selection(requested));
    refresh(hashes.map(hash => invalid.includes(hash) ? { hash, status: 'unchecked', reason: 'unavailable' } : { hash, status: 'checked' }));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.health).toEqual({ quarantined: [], suspended: invalid.map(hash => ({ hash, reason: 'not-ready' })), unchecked: invalid });
  });
  it('quarantines at the threshold rather than tripping the mass breaker', async () => {
    const hashes = await cacheLibrary(12);
    const invalid = hashes.slice(0, 3);
    refresh(hashes.map(hash => invalid.includes(hash) ? { hash, status: 'invalid', reason: 'not-ready' } : { hash, status: 'checked' }));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.health.quarantined).toHaveLength(3);
    expect(retained?.health.suspended).toEqual([]);
  });
  it('keeps the language and empty setup when every cached hash is quarantined', async () => {
    const hashes = await cacheLibrary(2);
    refresh(hashes.map(hash => ({ hash, status: 'invalid', reason: 'not-ready' })));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.setup).toMatchObject({ namespace: 'production', language: 'fr', snapshot: { templates: [], bindings: [], bindingConflicts: [] } });
    expect(retained?.health.quarantined).toHaveLength(2);
  });
  it('keeps a quarantine durable if saving the remaining selection fails', async () => {
    const { current, thirdHash, otherHash } = await storeCurrentAndPrepareIncoming();
    const hash = current.snapshot.templates[0].hash;
    refresh([{ hash, status: 'invalid', reason: 'not-ready' }, { hash: thirdHash, status: 'checked' }]);
    vi.stubGlobal('navigator', { storage: { persist: async () => { throw new Error('Storage persistence unavailable'); } } });
    await expect(syncProductionSetup(selection(requested))).rejects.toThrow('Storage persistence unavailable');
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash).sort()).toEqual([otherHash, thirdHash].sort());
    expect(retained.health.quarantined).toEqual([{ hash, reason: 'not-ready' }]);
  });
  it('persists mass suspension even if saving the refreshed selection fails', async () => {
    const hashes = await cacheLibrary(8);
    const invalid = hashes.slice(0, 3);
    refresh(hashes.map(hash => invalid.includes(hash) ? { hash, status: 'invalid', reason: 'not-ready' } : { hash, status: 'checked' }));
    const error = new Error('Setup cache quota exceeded');
    vi.spyOn(storage, 'saveSetup').mockRejectedValueOnce(error);
    await expect(syncProductionSetup(selection(requested))).rejects.toBe(error);
    const retained = await loadSetup();
    expect(retained?.health).toEqual({ quarantined: [], suspended: invalid.map(hash => ({ hash, reason: 'not-ready' })), unchecked: [] });
    const result = await (await installStoredReader(retained!)).read({ text: 'Kite Bank posted debit 10 to Example balance 100 end', source: { kind: 'app', package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 });
    expect(result.status).toBe('suspended');
    expect(result.events).toEqual([]);
  });
  it('admits a newly selected hash even when the previous cache is full', async () => {
    await cacheLibrary(100);
    const next = await syntheticSnapshot(true);
    requested = { ...requested, snapshot: next };
    refresh([{ hash: next.templates[0].hash, status: 'checked' }]);
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates).toHaveLength(100);
    expect(retained.setup.snapshot.templates.find(template => template.hash === next.templates[0].hash)).toMatchObject(next.templates[0]);
    expect(retained.provenance).toBeDefined();
  });
  it.each(['bindings', 'bindingConflicts'] as const)('bounds retained %s as well as templates when adding a selected hash', async field => {
    await cacheLibrary(100);
    const current = structuredClone(requested.snapshot);
    const next = await syntheticSnapshot(true);
    const senders = ['A', 'B', 'C', 'D', 'E'].map(letter => letter.repeat(64));
    for (const [snapshot, count] of [[current, 4], [next, 5]] as const) {
      if (field === 'bindings') snapshot.bindings = snapshot.templates.flatMap(template => senders.slice(0, count)
        .map(senderHash => ({ ...snapshot.bindings.find(binding => binding.hash === template.hash)!, senderHash })));
      else {
        snapshot.bindings = [];
        snapshot.bindingConflicts = snapshot.templates.flatMap(template => senders.slice(0, count).map(senderHash => ({ senderHash, hash: template.hash })));
      }
    }
    await saveSetup({ ...requested, snapshot: current }, issueVerifiedLibrary(current));
    requested = { ...requested, snapshot: next };
    refresh([{ hash: next.templates[0].hash, status: 'checked' }]);
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates.length).toBeLessThanOrEqual(100);
    expect(retained.setup.snapshot[field]).toHaveLength(397);
    expect(retained.setup.snapshot[field].filter(row => row.hash === next.templates[0].hash)).toHaveLength(5);
    expect(retained.provenance).toBeDefined();
  });
  it('rejects malformed and snapshot-bearing selectors before auth or library reads', async () => {
    const compact = selection(requested);
    await expect(syncProductionSetup({ ...compact, hashes: ['invalid'] })).rejects.toThrow('Invalid production selection');
    const embedded = { ...compact, snapshot: requested.snapshot };
    await expect(syncProductionSetup(embedded)).rejects.toThrow('Invalid production selection');
    expect(signInReader).not.toHaveBeenCalled();
    expect(loadLibrarySnapshot).not.toHaveBeenCalled();
    expect(await loadSetup()).toBeNull();
  });

  it('does not let emulator absence revoke an existing verified production library', async () => {
    const { current } = await storeCurrentAndPrepareIncoming();
    recordLibrarySource(transport.client, true);
    refresh(requested.snapshot.templates.map(template => ({ hash: template.hash, status: 'unchecked', reason: 'missing-template' })), 'emulator-shape-only');
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash).sort()).toEqual(current.snapshot.templates.map(template => template.hash).sort());
    for (const template of current.snapshot.templates) expect(retained.setup.snapshot.templates.find(item => item.hash === template.hash)).toMatchObject(template);
    expect(retained?.provenance).toBeDefined();
    expect(entries.has('/__marra/revocations')).toBe(false);
  });

  it('retains X and Y when incoming X and Z identifies only Z as invalid', async () => {
    const { current, thirdHash } = await storeCurrentAndPrepareIncoming();
    refresh([{ hash: current.snapshot.templates[0].hash, status: 'checked' }, { hash: thirdHash, status: 'invalid', reason: 'missing-bound-reading' }]);
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash).sort()).toEqual(current.snapshot.templates.map(template => template.hash).sort());
    for (const template of current.snapshot.templates) expect(retained.setup.snapshot.templates.find(item => item.hash === template.hash)).toMatchObject(template);
    expect(retained?.provenance).toBeDefined();
    expect(await entries.get('/__marra/revocations')?.json()).toMatchObject({ hashes: [thirdHash] });
  });

  it('prunes only invalid active X while retaining Y and its existing provenance', async () => {
    const { current, otherHash } = await storeCurrentAndPrepareIncoming();
    const revokedHash = current.snapshot.templates[0].hash;
    refresh(requested.snapshot.templates.map(template => template.hash === revokedHash ?
      { hash: template.hash, status: 'invalid', reason: 'not-ready' } : { hash: template.hash, status: 'unchecked', reason: 'unavailable' }));
    await syncProductionSetup(selection(requested));
    const retained = await loadSetup();
    expect(retained?.setup.namespace).toBe('production');
    if (retained?.setup.namespace !== 'production') throw new Error('Expected retained production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash)).toEqual([otherHash]);
    expect(retained.setup.snapshot.bindings.map(binding => binding.hash)).toEqual([otherHash]);
    expect(retained.provenance).toBeDefined();
    expect(await entries.get('/__marra/revocations')?.json()).toMatchObject({ hashes: [revokedHash] });
  });

  it.each([
    Object.assign(new Error('App Check denied'), { code: 'permission-denied' }),
    Object.assign(new Error('Network unavailable'), { code: 'unavailable' }),
  ])('retains existing knowledge on a generic sync failure: %s', async error => {
    const other = await syntheticSnapshot(true);
    const current: ProductionSetup = { ...requested, snapshot: { ...requested.snapshot,
      templates: [...requested.snapshot.templates, ...other.templates],
      bindings: [...requested.snapshot.bindings, ...other.bindings] } };
    await saveSetup(current, issueVerifiedLibrary(current.snapshot));
    vi.mocked(loadLibrarySnapshot).mockRejectedValue(error);
    await expect(syncProductionSetup(selection(requested))).rejects.toBe(error);
    const retained = await loadSetup();
    expect(retained?.setup).toMatchObject({ namespace: 'production', snapshot: { templates: current.snapshot.templates } });
    expect(retained?.provenance).toBeDefined();
    expect(entries.has('/__marra/revocations')).toBe(false);
  });

  it('loads the compact selector and saves only the authoritative complete snapshot', async () => {
    await saveSetup(requested, issueVerifiedLibrary(requested.snapshot));
    const server = structuredClone(requested.snapshot);
    server.bindings[0].verifiedNames = ['Another Bank'];
    vi.mocked(loadLibrarySnapshot).mockResolvedValue({ snapshot: server, source: 'unverified-client', provenance: null, checks: server.templates.map(template => ({ hash: template.hash, status: 'checked' as const })) });
    const compact = selection(requested);
    const result = await syncProductionSetup(compact);
    expect(loadLibrarySnapshot).toHaveBeenCalledWith(transport.client, { hashes: compact.hashes, languages: compact.languages });
    expect(result.stored.setup).toMatchObject({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'en',
      snapshot: { bindings: server.bindings } });
    expect(Object.keys(result.stored.setup).sort()).toEqual(['language', 'namespace', 'snapshot', 'version']);
    expect(entries.has('/__marra/revocations')).toBe(false);
  });

  it('retains every public clip in each language after concurrent downloads', async () => {
    const result = await syncProductionSetup(selection(requested));
    expect(result.audioUnavailable).toBe(false);
    expect((await loadSetup())?.setup.namespace).toBe('production');
    for (const language of requested.snapshot.languages) {
      const index = await loadPublicAudio(language);
      expect(Object.keys(index).sort()).toEqual([...clipIds].sort());
      for (const id of clipIds) {
        const response = await caches.match(index[id]);
        expect(response).toBeDefined();
        expect((await response!.blob()).type).toBe('audio/wav');
      }
    }
  });

  it('marks fallback for an unavailable clip while retaining the other public clips', async () => {
    vi.mocked(loadAudioClip).mockImplementation(async (_client, language, id) => {
      if (language === 'en' && id === 'private-message') throw new Error('Public clip unavailable');
      return new Blob([new Uint8Array(46)], { type: 'audio/wav' });
    });
    const result = await syncProductionSetup(selection(requested));
    expect(result.audioUnavailable).toBe(true);
    expect(Object.keys(await loadPublicAudio('en')).sort()).toEqual(clipIds.filter(id => id !== 'private-message').sort());
    expect(Object.keys(await loadPublicAudio('fr')).sort()).toEqual([...clipIds].sort());
    expect(await loadSetup()).not.toBeNull();
  });

  it('marks fallback after a cache write failure and still installs later clips', async () => {
    failedCachePrefix = '/__marra/audio/en/private-message/';
    const result = await syncProductionSetup(selection(requested));
    expect(result.audioUnavailable).toBe(true);
    expect(Object.keys(await loadPublicAudio('en')).sort()).toEqual(clipIds.filter(id => id !== 'private-message').sort());
    expect(Object.keys(await loadPublicAudio('fr')).sort()).toEqual([...clipIds].sort());
  });
});
