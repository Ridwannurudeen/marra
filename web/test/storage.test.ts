import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cachePublicAudio, installStoredReader, invalidateStoredKnowledge, loadPublicAudio, loadSetup, loadSetupState, markStoredUnchecked, saveSetup, recordLocalRead, suspendStoredKnowledge } from '../src/storage';
import { issueVerifiedLibrary, matchesVerifiedLibrary } from '../src/reader/provenance';
import { syntheticSnapshot } from './reader/fixture';
import { sha256 } from '../../engine/ts/src/index';

const entries = new Map<string, Response>();
beforeEach(() => {
  entries.clear();
  vi.stubGlobal('caches', { open: async () => ({ put: async (key: string, response: Response) => { entries.set(key, response.clone()); },
    delete: async (key: string) => entries.delete(key) }), match: async (key: string) => entries.get(key)?.clone() });
  vi.stubGlobal('navigator', { storage: { persist: async () => true } });
});
afterEach(() => vi.unstubAllGlobals());
async function setup() { return { version: 'MARRA-SETUP-B' as const, namespace: 'production' as const, language: 'en' as const, snapshot: await syntheticSnapshot() }; }
async function archivePath(raw: string | Uint8Array) {
  return '/__marra/setup/resync-required/' + await sha256(typeof raw === 'string' ? new TextEncoder().encode(raw) : raw);
}
describe('internal offline knowledge cache', () => {
  it('preserves an explicit last-sync time when saving unchecked health', async () => {
    const selected = await setup();
    const savedAt = '2026-11-20T08:00:00.000Z';
    const health = { quarantined: [], suspended: [], unchecked: [selected.snapshot.templates[0].hash] };
    const saved = await saveSetup(selected, issueVerifiedLibrary(selected.snapshot), health, savedAt);
    expect(saved.savedAt).toBe(savedAt);
    expect(await loadSetup()).toMatchObject({ savedAt, health, setup: selected });
  });
  it('keeps prior absent suspension counts valid while persisting a new suspension before snapshot replacement', async () => {
    const selected = await setup();
    selected.snapshot = { ...selected.snapshot, templates: [], bindings: [], bindingConflicts: [] };
    const first = 'A'.repeat(64), second = 'B'.repeat(64);
    await saveSetup(selected, undefined, { quarantined: [], suspended: [{ hash: first, reason: 'consecutive-skips' }], unchecked: [first, second], skipCounts: { [first]: 3, [second]: 2 } });
    await suspendStoredKnowledge([{ hash: second, reason: 'consecutive-skips' }], { [second]: 3 });
    expect((await loadSetup())?.health).toMatchObject({ suspended: [{ hash: first, reason: 'consecutive-skips' }, { hash: second, reason: 'consecutive-skips' }], skipCounts: { [first]: 3, [second]: 3 } });
  });
  it('persists skip counts across reloads and clears only invalidated counts', async () => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings.push(...other.bindings);
    const hash = selected.snapshot.templates[0].hash, otherHash = other.templates[0].hash;
    await saveSetup(selected, issueVerifiedLibrary(selected.snapshot), { quarantined: [], suspended: [], unchecked: [hash, otherHash], skipCounts: { [hash]: 2, [otherHash]: 3 } });
    expect((await loadSetup())?.health.skipCounts).toEqual({ [hash]: 2, [otherHash]: 3 });
    await markStoredUnchecked([hash]);
    expect((await loadSetup())?.health.skipCounts).toEqual({ [hash]: 2, [otherHash]: 3 });
    await invalidateStoredKnowledge([hash]);
    expect((await loadSetup())?.health.skipCounts).toEqual({ [otherHash]: 3 });
    await invalidateStoredKnowledge([otherHash]);
    expect((await loadSetup())?.health.skipCounts).toBeUndefined();
  });
  it.each([0, 4, 1.5, '2'])('rejects an invalid persisted skip count %s', async count => {
    const selected = await setup();
    entries.set('/__marra/setup', Response.json({ setup: selected, savedAt: '2026-11-20T08:00:00.000Z',
      health: { quarantined: [], suspended: [], unchecked: [], skipCounts: { [selected.snapshot.templates[0].hash]: count } } }));
    expect(await loadSetupState()).toEqual({ status: 'resync-required', reason: 'corrupt' });
  });
  it('distinguishes an empty cache from unavailable cache storage', async () => {
    expect(await loadSetupState()).toEqual({ status: 'empty' });
    vi.stubGlobal('caches', { match: async () => { throw new Error('Storage unavailable'); } });
    expect(await loadSetupState()).toEqual({ status: 'resync-required', reason: 'unavailable' });
    expect(await loadSetup()).toBeNull();
    vi.stubGlobal('caches', undefined);
    expect(await loadSetupState()).toEqual({ status: 'resync-required', reason: 'unavailable' });
  });

  it.each(['setup', 'snapshot'] as const)('recognises a legacy %s without using or overwriting it', async scope => {
    const selected = await setup();
    const snapshot = scope === 'setup' ? {
      version: 'MARRA-READER-A', generatedAt: selected.snapshot.generatedAt, languages: selected.snapshot.languages,
      templates: selected.snapshot.templates, bindings: selected.snapshot.bindings.map(binding => ({
        senderKey: 'app:com.kite.bank', verifiedNames: binding.verifiedNames, hash: binding.hash, plan: binding.plan,
      })),
    } : { ...selected.snapshot, version: 'MARRA-READER-A' };
    const raw = JSON.stringify({ setup: { ...selected, ...(scope === 'setup' ? { version: 'MARRA-SETUP-A' } : {}), snapshot },
      savedAt: '2026-11-20T08:00:00.000Z', verifiedSource: 'firestore-rules' });
    entries.set('/__marra/setup', new Response(raw));
    expect(await loadSetupState()).toEqual({ status: 'resync-required', reason: 'legacy' });
    expect(await loadSetup()).toBeNull();
    await expect(invalidateStoredKnowledge([selected.snapshot.templates[0].hash])).resolves.toBeUndefined();
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  });

  it.each(['{ broken', JSON.stringify({ setup: { version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot: {} },
    savedAt: '2026-11-20T08:00:00.000Z' })])('recognises corrupt cached content without overwriting it: %s', async raw => {
    entries.set('/__marra/setup', new Response(raw));
    expect(await loadSetupState()).toEqual({ status: 'resync-required', reason: 'corrupt' });
    expect(await loadSetup()).toBeNull();
    await expect(invalidateStoredKnowledge(['A'.repeat(64)])).resolves.toBeUndefined();
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
    expect(entries.has('/__marra/revocations')).toBe(true);
  });

  it('loads a current record without health as an empty health state', async () => {
    entries.set('/__marra/setup', Response.json({ setup: await setup(), savedAt: '2026-11-20T08:00:00.000Z' }));
    const state = await loadSetupState();
    expect(state.status).toBe('ready');
    expect((await loadSetup())?.health).toEqual({ quarantined: [], suspended: [], unchecked: [] });
  });

  it.each(['corrupt', 'legacy'])('archives raw %s bytes before an explicit replacement', async state => {
    const raw = state === 'legacy' ? JSON.stringify({ setup: { version: 'MARRA-SETUP-A' }, savedAt: '2026-11-20T08:00:00.000Z' }) : '{ corrupt original bytes';
    entries.set('/__marra/setup', new Response(raw));
    await saveSetup(await setup());
    expect(await entries.get(await archivePath(raw))!.clone().text()).toBe(raw);
    expect((await loadSetupState()).status).toBe('ready');
  });

  it('keeps unusable bytes in place if writing their archive fails', async () => {
    const raw = '{ corrupt original bytes';
    entries.set('/__marra/setup', new Response(raw));
    vi.stubGlobal('caches', { match: async (key: string) => entries.get(key)?.clone(), open: async () => ({
      put: async (key: string, response: Response) => {
        if (key.startsWith('/__marra/setup/resync-required/')) throw new Error('Archive write failed');
        entries.set(key, response.clone());
      },
    }) });
    await expect(saveSetup(await setup())).rejects.toThrow('Archive write failed');
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  });

  it('preserves both records when the existing archive at the same digest has different bytes', async () => {
    const raw = '{ different corrupt original';
    const path = await archivePath(raw);
    entries.set(path, new Response('original archived bytes'));
    entries.set('/__marra/setup', new Response(raw));
    await expect(saveSetup(await setup())).rejects.toThrow('Existing setup archive');
    expect(await entries.get(path)!.clone().text()).toBe('original archived bytes');
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  });

  it('reuses an identical archive without changing its bytes', async () => {
    const raw = '{ corrupt original bytes';
    const path = await archivePath(raw);
    entries.set(path, new Response(raw));
    entries.set('/__marra/setup', new Response(raw));
    await saveSetup(await setup());
    expect(await entries.get(path)!.clone().text()).toBe(raw);
    expect((await loadSetupState()).status).toBe('ready');
  });

  it('recovers from two distinct corruptions while retaining both original records', async () => {
    const originals = ['{ first corrupt original', '{ second corrupt original'];
    for (const raw of originals) {
      entries.set('/__marra/setup', new Response(raw));
      await saveSetup(await setup());
    }
    for (const raw of originals) expect(await entries.get(await archivePath(raw))!.clone().text()).toBe(raw);
    expect([...entries.keys()].filter(key => key.startsWith('/__marra/setup/resync-required/'))).toHaveLength(2);
    expect((await loadSetupState()).status).toBe('ready');
  });

  it('digests original raw bytes and preserves their response status and headers', async () => {
    const raw = new Uint8Array([0xff, 0xfe, 0x7b, 0x20]);
    entries.set('/__marra/setup', new Response(raw, { status: 201, statusText: 'Created', headers: { 'x-cache-note': 'original' } }));
    await saveSetup(await setup());
    const archived = entries.get(await archivePath(raw))!;
    expect(new Uint8Array(await archived.clone().arrayBuffer())).toEqual(raw);
    expect(archived.status).toBe(201);
    expect(archived.statusText).toBe('Created');
    expect(archived.headers.get('x-cache-note')).toBe('original');
  });

  it.each([true, false])('suspends speech while retaining cached data and unrelated provenance %s', async verified => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings.push(...other.bindings);
    const hash = selected.snapshot.templates[0].hash;
    await saveSetup(selected, verified ? issueVerifiedLibrary(selected.snapshot) : undefined,
      { quarantined: [], suspended: [{ hash, reason: 'missing-parent' }], unchecked: [] });
    const stored = await loadSetup();
    if (!stored) throw new Error('Expected retained setup');
    const reader = await installStoredReader(stored);
    const input = { source: { kind: 'app' as const, package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 };
    const blocked = await reader.read({ ...input, text: 'Kite Bank posted debit 10 to Example balance 100 end' });
    expect(blocked.status).toBe('suspended');
    expect(blocked.fields).toBeNull();
    expect(blocked.events.some(event => event.phrase === 'money-left')).toBe(false);
    const unaffected = await reader.read({ ...input, text: 'Kite Bank posted debit 10 account DEMO to Example balance 100 end' });
    expect(unaffected.status).toBe(verified ? 'matched' : 'unknown');
    expect(reader.exportSnapshot().templates.map(template => template.hash)).toEqual(selected.snapshot.templates.map(template => template.hash));
    expect(stored.setup).toMatchObject({ snapshot: { templates: selected.snapshot.templates } });
    expect(stored.health.suspended).toEqual([{ hash, reason: 'missing-parent' }]);
  });

  it('does not promote provenance from a modified stored snapshot when suspending a hash', async () => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings.push(...other.bindings);
    const stored = await saveSetup(selected, issueVerifiedLibrary(selected.snapshot),
      { quarantined: [], suspended: [{ hash: selected.snapshot.templates[0].hash, reason: 'missing-parent' }], unchecked: [] });
    if (stored.setup.namespace !== 'production') throw new Error('Expected production setup');
    stored.setup.snapshot.generatedAt = '2026-11-22T00:00:00.000Z';
    const result = await (await installStoredReader(stored)).read({ source: { kind: 'app', package: 'com.kite.bank' },
      text: 'Kite Bank posted debit 10 account DEMO to Example balance 100 end', receivedAt: 0, eventTime: 0 });
    expect(result.status).toBe('unknown');
  });

  it('blocks suspended conflicts while retaining unrelated verified conflicts', async () => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    const binding = selected.snapshot.bindings[0];
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings = [];
    selected.snapshot.bindingConflicts = [{ senderHash: binding.senderHash, hash: binding.hash },
      { senderHash: binding.senderHash, hash: other.templates[0].hash }];
    const stored = await saveSetup(selected, issueVerifiedLibrary(selected.snapshot),
      { quarantined: [], suspended: [{ hash: binding.hash, reason: 'missing-parent' }], unchecked: [] });
    const reader = await installStoredReader(stored);
    const input = { source: { kind: 'app' as const, package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 };
    const blocked = await reader.read({ ...input, text: 'Kite Bank posted debit 10 to Example balance 100 end' });
    expect(blocked.status).toBe('suspended');
    expect(blocked.fields).toBeNull();
    expect((await reader.read({ ...input, text: 'Kite Bank posted debit 10 account DEMO to Example balance 100 end' })).status).toBe('conflict');
    expect(reader.exportSnapshot().bindingConflicts).toEqual(selected.snapshot.bindingConflicts);
  });

  it('retains unchecked status for absent, suspended and quarantined hashes', async () => {
    const selected = await setup();
    const suspended = selected.snapshot.templates[0].hash;
    const quarantined = 'A'.repeat(64);
    const health = { quarantined: [{ hash: quarantined, reason: 'invalid-parent' }],
      suspended: [{ hash: suspended, reason: 'missing-parent' }], unchecked: [suspended, quarantined, 'B'.repeat(64)] };
    await saveSetup(selected, undefined, health);
    expect((await loadSetup())?.health).toEqual(health);
  });

  it.each([true, false])('marks unchecked hashes without changing saved knowledge, health restrictions or provenance %s', async verified => {
    const selected = await setup();
    const hash = selected.snapshot.templates[0].hash;
    const quarantined = { hash: 'A'.repeat(64), reason: 'invalid-parent' };
    const health = { quarantined: [quarantined], suspended: [{ hash, reason: 'missing-parent' }], unchecked: ['B'.repeat(64)] };
    const record = { setup: selected, savedAt: '2026-11-20T08:00:00.000Z', health,
      verifiedSource: verified ? 'firestore-rules' : 'unverified' };
    entries.set('/__marra/setup', Response.json(record));
    await markStoredUnchecked([hash, quarantined.hash, 'C'.repeat(64), hash, 'not-a-hash']);
    const expected = { ...health, unchecked: [...health.unchecked, hash, quarantined.hash, 'C'.repeat(64)] };
    expect(await entries.get('/__marra/setup')!.clone().json()).toEqual({ ...record, health: expected });
    const stored = await loadSetup();
    if (stored?.setup.namespace !== 'production') throw new Error('Expected retained production setup');
    expect(stored.savedAt).toBe(record.savedAt);
    expect(stored.health).toEqual(expected);
    expect(matchesVerifiedLibrary(stored.provenance, stored.setup.snapshot)).toBe(verified);
  });

  it.each(['{ corrupt original', JSON.stringify({ setup: { version: 'MARRA-SETUP-A' } }),
    JSON.stringify({ setup: { version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot: {} },
      savedAt: '2026-11-20T08:00:00.000Z' })])('leaves unusable cached bytes untouched when marking unchecked: %s', async raw => {
    entries.set('/__marra/setup', new Response(raw));
    await expect(markStoredUnchecked(['A'.repeat(64)])).resolves.toBeUndefined();
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
    expect([...entries.keys()].some(key => key.startsWith('/__marra/setup/resync-required/'))).toBe(false);
  });

  it('does not create a setup when marking an empty cache unchecked', async () => {
    await markStoredUnchecked(['A'.repeat(64)]);
    expect(entries.size).toBe(0);
  });

  it('propagates a cache failure while marking unchecked', async () => {
    await saveSetup(await setup());
    vi.stubGlobal('caches', { match: async (key: string) => entries.get(key)?.clone(), open: async () => ({
      put: async () => { throw new Error('Cache write failed'); },
    }) });
    await expect(markStoredUnchecked(['A'.repeat(64)])).rejects.toThrow('Cache write failed');
  });

  it.each([true, false])('persists suspension without changing saved knowledge, quarantine or provenance %s', async verified => {
    const selected = await setup();
    const hash = selected.snapshot.templates[0].hash;
    const quarantined = { hash: 'A'.repeat(64), reason: 'invalid-parent' };
    const health = { quarantined: [quarantined], suspended: [], unchecked: [hash, quarantined.hash] };
    const record = { setup: selected, savedAt: '2026-11-20T08:00:00.000Z', health,
      verifiedSource: verified ? 'firestore-rules' : 'unverified' };
    entries.set('/__marra/setup', Response.json(record));
    const persist = vi.fn(async () => { throw new Error('Persistence request must not run'); });
    vi.stubGlobal('navigator', { storage: { persist } });
    await suspendStoredKnowledge([{ hash, reason: 'not-ready' }, { hash: 'B'.repeat(64), reason: 'missing-parent' }]);
    const expected = { ...health, suspended: [{ hash, reason: 'not-ready' }], unchecked: [quarantined.hash] };
    expect(await entries.get('/__marra/setup')!.clone().json()).toEqual({ ...record, health: expected });
    expect(persist).not.toHaveBeenCalled();
    const stored = await loadSetup();
    if (stored?.setup.namespace !== 'production') throw new Error('Expected retained production setup');
    expect(stored.savedAt).toBe(record.savedAt);
    expect(matchesVerifiedLibrary(stored.provenance, stored.setup.snapshot)).toBe(verified);
    const reader = await installStoredReader(stored);
    expect((await reader.read({ text: 'Kite Bank posted debit 10 to Example balance 100 end',
      source: { kind: 'app', package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 })).status).toBe('suspended');
  });

  it('merges suspension reasons and clears unchecked only for the newly confirmed hashes', async () => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings.push(...other.bindings);
    const hash = selected.snapshot.templates[0].hash;
    const otherHash = other.templates[0].hash;
    await saveSetup(selected, issueVerifiedLibrary(selected.snapshot), { quarantined: [],
      suspended: [{ hash, reason: 'old-evidence' }], unchecked: [hash, otherHash, 'A'.repeat(64)] });
    await suspendStoredKnowledge([{ hash, reason: 'not-ready' }, { hash: otherHash, reason: 'missing-bound-reading' }]);
    expect((await loadSetup())?.health).toEqual({ quarantined: [],
      suspended: [{ hash, reason: 'not-ready' }, { hash: otherHash, reason: 'missing-bound-reading' }], unchecked: ['A'.repeat(64)] });
    await suspendStoredKnowledge([{ hash: otherHash, reason: 'invalid-evidence' }]);
    expect((await loadSetup())?.health.suspended).toEqual([{ hash, reason: 'not-ready' }, { hash: otherHash, reason: 'invalid-evidence' }]);
  });

  it.each(['{ corrupt original', JSON.stringify({ setup: { version: 'MARRA-SETUP-A' } }),
    JSON.stringify({ setup: { version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot: {} },
      savedAt: '2026-11-20T08:00:00.000Z' })])('leaves unusable cached bytes untouched when suspending: %s', async raw => {
    entries.set('/__marra/setup', new Response(raw));
    await expect(suspendStoredKnowledge([{ hash: 'A'.repeat(64), reason: 'not-ready' }])).resolves.toBeUndefined();
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  });

  it('does not create a setup when suspending an empty cache', async () => {
    await suspendStoredKnowledge([{ hash: 'A'.repeat(64), reason: 'not-ready' }]);
    expect(entries.size).toBe(0);
  });

  it('validates a suspension reason before changing cached health', async () => {
    const selected = await setup();
    await saveSetup(selected);
    const raw = await entries.get('/__marra/setup')!.clone().text();
    await expect(suspendStoredKnowledge([{ hash: selected.snapshot.templates[0].hash, reason: '' }])).rejects.toThrow('Invalid library health');
    expect(await entries.get('/__marra/setup')!.clone().text()).toBe(raw);
  });

  it('propagates suspension persistence failures', async () => {
    const selected = await setup();
    await saveSetup(selected);
    vi.stubGlobal('caches', { match: async (key: string) => entries.get(key)?.clone(), open: async () => ({
      put: async () => { throw new Error('Suspension write failed'); },
    }) });
    await expect(suspendStoredKnowledge([{ hash: selected.snapshot.templates[0].hash, reason: 'not-ready' }])).rejects.toThrow('Suspension write failed');
  });

  it('rejects malformed health on save and treats malformed persisted health as corrupt', async () => {
    const selected = await setup();
    const invalid = { quarantined: [], suspended: [{ hash: 'A'.repeat(64), reason: 'missing-parent' }], unchecked: [] };
    await expect(saveSetup(selected, undefined, invalid)).rejects.toThrow('Invalid library health');
    await saveSetup(selected);
    const record = await entries.get('/__marra/setup')!.clone().json() as Record<string, unknown>;
    entries.set('/__marra/setup', Response.json({ ...record, health: invalid }));
    expect(await loadSetupState()).toEqual({ status: 'resync-required', reason: 'corrupt' });
  });

  it('counts local reads with only a template hash and integer, never private values', async () => {
    const hash = 'A'.repeat(64);
    expect(await recordLocalRead(hash)).toBe(1);
    expect(await recordLocalRead(hash)).toBe(2);
    expect(await entries.get('/__marra/read-count/' + hash)?.json()).toBe(2);
    await expect(recordLocalRead('Kora')).rejects.toThrow('Invalid local reading hash');
    entries.set('/__marra/read-count/' + hash, Response.json({ message: 'private' }));
    await expect(recordLocalRead(hash)).rejects.toThrow('Invalid local reading count');
  });
  it('keeps QR content unverified across reload', async () => {
    await saveSetup(await setup());
    expect((await loadSetup())?.provenance).toBeUndefined();
    expect([...entries.keys()].some(key => key.startsWith('/__marra/setup/resync-required/'))).toBe(false);
  });
  it('restores only independently verified internal cache provenance', async () => {
    const selected = await setup();
    await saveSetup(selected, issueVerifiedLibrary(selected.snapshot));
    expect((await loadSetup())?.provenance).toBeDefined();
  });
  it('does not let a marker on QR data grant verification', async () => {
    const input = { ...await setup(), verifiedSource: 'firestore-rules' };
    await expect(saveSetup(input)).rejects.toThrow('Invalid setup');
    expect(await loadSetup()).toBeNull();
  });
  it('keeps setup, language and sync time when the last active hash is invalidated', async () => {
    const selected = { ...await setup(), language: 'fr' as const };
    const saved = await saveSetup(selected, issueVerifiedLibrary(selected.snapshot));
    await invalidateStoredKnowledge([selected.snapshot.templates[0].hash]);
    expect(await loadSetup()).toMatchObject({ setup: { namespace: 'production', language: 'fr',
      snapshot: { templates: [], bindings: [], bindingConflicts: [] } }, savedAt: saved.savedAt,
      health: { quarantined: [{ hash: selected.snapshot.templates[0].hash, reason: 'invalidated' }], suspended: [], unchecked: [] } });
    expect(entries.has('/__marra/revocations')).toBe(true);
  });
  it('persists the server retirement reason when invalidation precedes a failed refresh', async () => {
    const selected = await setup(), hash = selected.snapshot.templates[0].hash;
    const saved = await saveSetup(selected, issueVerifiedLibrary(selected.snapshot));
    await invalidateStoredKnowledge([hash], { [hash]: 'retired' });
    expect(await loadSetup()).toMatchObject({ savedAt: saved.savedAt,
      health: { quarantined: [{ hash, reason: 'retired' }], suspended: [], unchecked: [] } });
  });

  it('preserves quarantine history and clears invalidated suspension and unchecked status', async () => {
    const selected = await setup();
    const hash = selected.snapshot.templates[0].hash;
    const prior = { hash: 'A'.repeat(64), reason: 'invalid-parent' };
    await saveSetup(selected, undefined, { quarantined: [prior], suspended: [{ hash, reason: 'missing-parent' }], unchecked: [hash] });
    await invalidateStoredKnowledge([hash]);
    expect((await loadSetup())?.health).toEqual({ quarantined: [prior, { hash, reason: 'invalidated' }], suspended: [], unchecked: [] });
  });
  it.each([true, false])('prunes only revoked knowledge while preserving provenance %s', async verified => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings.push(...other.bindings);
    await saveSetup(selected, verified ? issueVerifiedLibrary(selected.snapshot) : undefined);
    const removedHash = selected.snapshot.templates[0].hash;
    await invalidateStoredKnowledge([removedHash]);
    const retained = await loadSetup();
    expect(retained?.setup.namespace).toBe('production');
    if (retained?.setup.namespace !== 'production') throw new Error('Expected retained production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash)).toEqual([other.templates[0].hash]);
    expect(retained.setup.snapshot.bindings.map(binding => binding.hash)).toEqual([other.templates[0].hash]);
    expect(Boolean(retained.provenance)).toBe(verified);
    expect(await entries.get('/__marra/revocations')?.json()).toMatchObject({ hashes: [removedHash] });
  });
  it.each([true, false])('prunes revoked conflict evidence and retains unrelated conflicts and provenance %s', async verified => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings = [];
    const removed = { senderHash: other.bindings[0].senderHash, hash: selected.snapshot.templates[0].hash };
    const retainedConflict = { senderHash: other.bindings[0].senderHash, hash: other.templates[0].hash };
    selected.snapshot.bindingConflicts = [removed, retainedConflict];
    await saveSetup(selected, verified ? issueVerifiedLibrary(selected.snapshot) : undefined);
    await invalidateStoredKnowledge([removed.hash]);
    const retained = await loadSetup();
    if (retained?.setup.namespace !== 'production') throw new Error('Expected retained production setup');
    expect(retained.setup.snapshot.templates.map(template => template.hash)).toEqual([other.templates[0].hash]);
    expect(retained.setup.snapshot.bindingConflicts).toEqual([retainedConflict]);
    expect(Boolean(retained.provenance)).toBe(verified);
  });
  it('keeps the prior sync time when pruning unchecked remaining knowledge', async () => {
    const selected = await setup();
    const other = await syntheticSnapshot(true);
    selected.snapshot.templates.push(...other.templates);
    selected.snapshot.bindings.push(...other.bindings);
    await saveSetup(selected, issueVerifiedLibrary(selected.snapshot));
    const priorSync = '2026-11-20T08:00:00.000Z';
    const record = await entries.get('/__marra/setup')!.json() as Record<string, unknown>;
    entries.set('/__marra/setup', Response.json({ ...record, savedAt: priorSync }));
    await invalidateStoredKnowledge([selected.snapshot.templates[0].hash]);
    const retained = await loadSetup();
    expect(retained?.savedAt).toBe(priorSync);
    expect(retained?.provenance).toBeDefined();
    expect(retained?.setup).toMatchObject({ namespace: 'production', snapshot: { templates: other.templates } });
  });
  it('retains public audio by content digest and never fetches playback data', async () => {
    const wav = new Blob([new Uint8Array(46)], { type: 'audio/wav' });
    const path = await cachePublicAudio('en', 'secret-code', wav);
    expect(path).toMatch(/^\/__marra\/audio\/en\/secret-code\/[0-9A-F]{64}\.wav$/);
    expect(await loadPublicAudio('en')).toEqual({ 'secret-code': path });
    expect(entries.get(path)).toBeDefined();
  });
});
