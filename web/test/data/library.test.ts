import { Bytes, Timestamp } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { parseCanonical, readingCanonical, readingDigest, sha256, senderDigest } from '../../../engine/ts/src/index';
import { InvalidLibraryHashError, loadAudioClip, loadLibrarySnapshot, loadPhrasebookClipIds, type LibraryReaderClient } from '../../src/data/library';
import { InvalidServerDocumentError, wireTyping, type ConfirmedDocument, type DataDocument, type TemplateDocument } from '../../src/data/protocol';
import { installSyntheticReader, syntheticSnapshot } from '../reader/fixture';
import { recordLibrarySource } from '../../src/data/library-source';
const synthetic = await syntheticSnapshot();
const frame = synthetic.templates[0], bound = synthetic.bindings[0], reading = frame.readings[0];
const now = Timestamp.fromMillis(1000);
const typing = await wireTyping(frame.typing);
const senderHash = await senderDigest('app:com.kite.bank');
const pair = `${senderHash}:${reading.digest}`;
const contracts: DataDocument = { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en','ha','sw','hi','fr'], modelKey: 'fixture-model', verifiedSenderNames: { 'app:com.kite.bank': ['Kite Bank'] }, readingKinds: { debit: {}, credit: {}, failed: {}, fee: {}, loan_due: {}, reversal: {}, token: {} } };
const model: DataDocument = { provider: 'google-ai', modelName: 'fixture-model', modelVersion: 'fixture-v-one', enabled: true, temperatureZeroVerified: true, requestedTemperature: 0, checkedAt: now, gateDigest: 'A'.repeat(64) };
const parent: TemplateDocument = { revealed: true, trusted: true, teacherCount: 2, canonical: frame.canonical, anchors: parseCanonical(frame.canonical), typing, typeSupport: { [typing.digest]: 2 }, senderSupport: { [pair]: 2 }, senderPlans: { [pair]: bound.plan } };
const confirmed: ConfirmedDocument = { status: 'confirmed', digest: reading.digest, proposerTag: 'A'.repeat(64), createdAt: now,
  canonical: readingCanonical(reading.payload, frame.typing, frame.context), payload: reading.payload,
  confirmation: { accountTag: 'B'.repeat(64), digest: reading.digest, promptVersion: 'explain-a', modelKey: 'fixture-model', modelVersion: 'fixture-v-one', temperature: 0, confirmedAt: now } };
function client(changes: Partial<LibraryReaderClient> = {}): LibraryReaderClient {
  return { getContracts: vi.fn(async () => contracts), getModel: vi.fn(async () => model), getTariff: vi.fn(async () => undefined),
    getRetirementMarker: vi.fn(async () => undefined),
    getTemplate: vi.fn(async () => parent), listLibrary: vi.fn(async () => ({ items: [{ hash: frame.hash, template: parent }], cursor: null })),
    getConfirmedReading: vi.fn(async () => confirmed), ...changes };
}
async function expectInvalidHash(source: LibraryReaderClient, reason = 'invalid-evidence') {
  const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
  expect(loaded.snapshot.templates).toEqual([]);
  expect(loaded.snapshot.bindings).toEqual([]);
  expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'invalid', reason }]);
}
describe('server-backed reader library adapter', () => {
  it('contains the missing-parent retirement seam within the per-hash try', () => {
    const source = ts.createSourceFile('library.ts', readFileSync(new URL('../../src/data/library.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true);
    const branches: ts.IfStatement[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isIfStatement(node) && node.expression.getText(source) === '!parent') branches.push(node);
      ts.forEachChild(node, visit);
    };
    visit(source);
    expect(branches).toHaveLength(1);
    const block = branches[0].parent;
    expect(ts.isTryStatement(block.parent)).toBe(true);
    expect(ts.isBlock(block) && ts.isTryStatement(block.parent) && block.parent.tryBlock === block).toBe(true);
  });
  it.each(['missing', 'disabled', 'malformed-read'])('skips a %s tariff registry dependency without template evidence', async state => {
    const tariff = { id: 'public-tariff', enabled: true, pageCount: 2, senderKeys: ['app:com.kite.bank'] };
    const payload = { ...reading.payload, tariffId: tariff.id, tariffPage: 1, steps: [...reading.payload.steps.slice(0, 2), { phrase: 'tariff-note' as const, slot: 'none' as const }, reading.payload.steps[2]] };
    const digest = await readingDigest(payload, frame.typing, { ...frame.context, tariff });
    const tariffPair = `${senderHash}:${digest}`;
    const source = client({ getTemplate: async () => ({ ...parent, senderSupport: { [tariffPair]: 2 }, senderPlans: { [tariffPair]: { ...bound.plan, readingDigest: digest } } }),
      getConfirmedReading: async () => ({ ...confirmed, digest, payload, canonical: readingCanonical(payload, frame.typing, { ...frame.context, tariff }), confirmation: { ...confirmed.confirmation, digest } }),
      getTariff: async () => {
        if (state === 'malformed-read') throw new InvalidServerDocumentError('tariffs/public-tariff', new Error('Malformed registry'));
        return state === 'missing' ? undefined : { pdfUrl: 'https://example.test/tariff.pdf', institution: 'Kite Bank', senderKeys: tariff.senderKeys, pdfSha256: 'C'.repeat(64), pageCount: 2, verifiedAt: now, enabled: false };
      } });
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'unchecked', reason: 'unavailable', error: expect.any(Error) }]);
    expect(loaded.snapshot.templates).toEqual([]);
  });
  it('skips a bound reading from the previous enabled model after registry rotation', async () => {
    const loaded = await loadLibrarySnapshot(client({ getContracts: async () => ({ ...contracts, modelKey: 'rotated-model' }), getModel: async () => ({ ...model, modelVersion: 'rotated-version' }) }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'unchecked', reason: 'unavailable', error: expect.any(Error) }]);
  });
  it('keeps a missing parent within the per-hash boundary and admits later siblings', async () => {
    const missing = '0'.repeat(64);
    const loaded = await loadLibrarySnapshot(client({ getTemplate: async hash => hash === missing ? null : parent }), { hashes: [missing, frame.hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash: missing, status: 'invalid', reason: 'missing-template' }, { hash: frame.hash, status: 'checked' }]);
    expect(loaded.snapshot.templates.map(template => template.hash)).toEqual([frame.hash]);
  });
  it('checks good hashes after an invalid first hash and reports each outcome', async () => {
    const badHash = '0'.repeat(64);
    const source = client({ getTemplate: vi.fn(async hash => hash === badHash ? { ...parent, trusted: false } : parent) });
    const loaded = await loadLibrarySnapshot(source, { hashes: [badHash, frame.hash], languages: ['en'] });
    expect(source.getTemplate).toHaveBeenCalledTimes(2);
    expect(loaded.snapshot.templates.map(template => template.hash)).toEqual([frame.hash]);
    expect(loaded.checks).toEqual([
      { hash: badHash, status: 'invalid', reason: 'not-ready' },
      { hash: frame.hash, status: 'checked' },
    ]);
  });
  it('reports a failed hash read as unchecked while admitting later good hashes', async () => {
    const uncheckedHash = '0'.repeat(64);
    const error = Object.assign(new Error('Network unavailable'), { code: 'unavailable' });
    const source = client({ getTemplate: vi.fn(async hash => { if (hash === uncheckedHash) throw error; return parent; }) });
    const loaded = await loadLibrarySnapshot(source, { hashes: [uncheckedHash, frame.hash], languages: ['en'] });
    expect(source.getTemplate).toHaveBeenCalledTimes(2);
    expect(loaded.snapshot.templates.map(template => template.hash)).toEqual([frame.hash]);
    expect(loaded.checks).toEqual([
      { hash: uncheckedHash, status: 'unchecked', reason: 'unavailable', error },
      { hash: frame.hash, status: 'checked' },
    ]);
  });
  it.each([false, true])('keeps an active plan usable with a tariff-bearing pending rival (reverse=%s)', async reverse => {
    const tariff = { id: 'public-tariff', enabled: true, pageCount: 2, senderKeys: ['app:com.kite.bank'] };
    const payload = { ...reading.payload, tariffId: tariff.id, tariffPage: 1, steps: [...reading.payload.steps.slice(0, 2), { phrase: 'tariff-note' as const, slot: 'none' as const }, reading.payload.steps[2]] };
    const digest = await readingDigest(payload, frame.typing, { ...frame.context, tariff });
    const rival: ConfirmedDocument = { ...confirmed, digest, payload, canonical: readingCanonical(payload, frame.typing, { ...frame.context, tariff }), confirmation: { ...confirmed.confirmation, digest } };
    const rivalPair = `${senderHash}:${digest}`;
    const pairs = reverse ? [[rivalPair, 1], [pair, 2]] : [[pair, 2], [rivalPair, 1]];
    const source = client({ getTemplate: async () => ({ ...parent, teacherCount: 3, senderSupport: Object.fromEntries(pairs), senderPlans: { [pair]: bound.plan, [rivalPair]: { ...bound.plan, readingDigest: digest } } }), getConfirmedReading: vi.fn(async (_hash, selected) => selected === reading.digest ? confirmed : rival) });
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.bindings[0].plan.readingDigest).toBe(reading.digest);
    expect(source.getConfirmedReading).toHaveBeenCalledTimes(1);
    expect(source.getTariff).not.toHaveBeenCalled();
  });
  it('installs different active sender readings with their own tariff contexts', async () => {
    const otherKey = 'app:com.other.bank';
    const otherHash = await senderDigest(otherKey);
    const tariff = { id: 'public-tariff', enabled: true, pageCount: 2, senderKeys: [otherKey] };
    const payload = { ...reading.payload, tariffId: tariff.id, tariffPage: 1, steps: [...reading.payload.steps.slice(0, 2), { phrase: 'tariff-note' as const, slot: 'none' as const }, reading.payload.steps[2]] };
    const digest = await readingDigest(payload, frame.typing, { ...frame.context, tariff });
    const other: ConfirmedDocument = { ...confirmed, digest, payload, canonical: readingCanonical(payload, frame.typing, { ...frame.context, tariff }), confirmation: { ...confirmed.confirmation, digest } };
    const otherPair = `${otherHash}:${digest}`;
    const source = client({ getTemplate: async () => ({ ...parent, teacherCount: 4, senderSupport: { [pair]: 2, [otherPair]: 2 }, senderPlans: { [pair]: bound.plan, [otherPair]: { ...bound.plan, readingDigest: digest } } }), getConfirmedReading: async (_hash, selected) => selected === digest ? other : confirmed,
      getTariff: vi.fn(async () => ({ pdfUrl: 'https://example.test/tariff.pdf', institution: 'Other Bank', senderKeys: [otherKey], pdfSha256: 'C'.repeat(64), pageCount: 2, verifiedAt: now, enabled: true })) });
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.bindings).toHaveLength(2);
    const reader = await installSyntheticReader(loaded.snapshot);
    const input = { text: 'Kite Bank posted debit 10 to Example balance 100 end', receivedAt: 0, eventTime: 0 };
    const first = await reader.read({ ...input, source: { kind: 'app', package: 'com.kite.bank' } });
    const second = await reader.read({ ...input, source: { kind: 'app', package: 'com.other.bank' } });
    expect(first.status).toBe('matched'); expect(second.status).toBe('matched');
    expect(first.events.some(event => event.phrase === 'tariff-note')).toBe(false);
    expect(second.events.some(event => event.phrase === 'tariff-note')).toBe(true);
  });
  it('keeps another sender active when rival quorums conflict without fetching conflicted bodies', async () => {
    const rivalDigest = 'D'.repeat(64), rivalPair = `${senderHash}:${rivalDigest}`;
    const otherHash = await senderDigest('app:com.other.bank'), otherPair = `${otherHash}:${reading.digest}`;
    const source = client({ getTemplate: async () => ({ ...parent, teacherCount: 6, senderSupport: { [pair]: 2, [rivalPair]: 2, [otherPair]: 2 }, senderPlans: { [pair]: bound.plan, [rivalPair]: { ...bound.plan, readingDigest: rivalDigest }, [otherPair]: bound.plan } }) });
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.bindings.map(binding => binding.senderHash)).toEqual([otherHash]);
    expect(loaded.snapshot.bindingConflicts).toEqual([{ senderHash, hash: frame.hash }]);
    expect(source.getConfirmedReading).toHaveBeenCalledTimes(1);
    const reader = await installSyntheticReader(loaded.snapshot);
    const input = { text: 'Kite Bank posted debit 10 to Example balance 100 end', receivedAt: 0, eventTime: 0 };
    expect((await reader.read({ ...input, source: { kind: 'app', package: 'com.other.bank' } })).status).toBe('matched');
    expect((await reader.read({ ...input, source: { kind: 'app', package: 'com.kite.bank' } })).status).toBe('conflict');
  });
  it('uses the unchanged SPEC DIGEST-SENDER-KITE vector', () => {
    expect(senderHash).toBe('BF1BC49636CB2F4386CA5A11D149D5E3ABC8B8B2C24B58CF697CD7BB983A237D');
  });
  it.each([1, 2, 3])('keeps an immutable lock readable at two supporters among %s later teachers', async extra => {
    const loaded = await loadLibrarySnapshot(client({ getTemplate: async () => ({ ...parent, teacherCount: 2 + extra }) }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.bindings).toHaveLength(1);
  });
  it('accepts integral double support and rejects fractional or string support', async () => {
    const stored = { ...parent, typeSupport: { [typing.digest]: 2.0 }, senderSupport: { [pair]: 2.0 } };
    expect((await loadLibrarySnapshot(client({ getTemplate: async () => stored }), { hashes: [frame.hash], languages: ['en'] })).snapshot.bindings).toHaveLength(1);
    for (const count of [1.5, '2']) {
      await expectInvalidHash(client({ getTemplate: async () => ({ ...parent, senderSupport: { [pair]: count as number } }) }));
    }
  });
  it('rejects pair suffix substitution and semantics substitution', async () => {
    const wrongPair = `${senderHash}:${'A'.repeat(64)}`;
    await expectInvalidHash(client({ getTemplate: async () => ({ ...parent, senderSupport: { [wrongPair]: 2 }, senderPlans: { [wrongPair]: bound.plan } }) }));
    await expectInvalidHash(client({ getTemplate: async () => ({ ...parent, senderPlans: { [pair]: { ...bound.plan, effect: 'credit' } } }) }));
  });
  it.each([[2, 1], [2, 2], [2, 3], [1, 2]])('selects only a unique quorum and preserves rival evidence: %j', async (first, second) => {
    const payload = { ...reading.payload, steps: [reading.payload.steps[0]] };
    const digest = await readingDigest(payload, frame.typing, frame.context);
    const rival: ConfirmedDocument = { ...confirmed, digest, payload, canonical: readingCanonical(payload, frame.typing, frame.context), confirmation: { ...confirmed.confirmation, digest } };
    const rivalPair = `${senderHash}:${digest}`;
    const source = client({ getTemplate: async () => ({ ...parent, teacherCount: first + second, senderSupport: { [pair]: first, [rivalPair]: second }, senderPlans: { [pair]: bound.plan, [rivalPair]: { ...bound.plan, readingDigest: digest } } }), getConfirmedReading: async (_hash, selected) => selected === digest ? rival : confirmed });
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.templates[0].readings).toHaveLength(first >= 2 && second >= 2 ? 0 : 1);
    if (first >= 2 && second >= 2) {
      expect(loaded.snapshot.bindings).toEqual([]);
      expect(loaded.snapshot.bindingConflicts).toEqual([{ senderHash, hash: frame.hash }]);
      const reader = await installSyntheticReader(loaded.snapshot);
      const result = await reader.read({ text: 'Kite Bank posted debit 10 to Example balance 100 end',
        source: { kind: 'app', package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0 });
      expect(result.status).toBe('conflict');
      expect(result.warnings).toEqual(['sender-conflict']);
      expect(result.events).toEqual([{ phrase: 'private-message' }]);
      expect(result.fields).toBeNull();
    } else {
      expect(loaded.snapshot.bindings[0].plan.readingDigest).toBe(first >= 2 ? reading.digest : digest);
      expect(loaded.snapshot.bindingConflicts).toEqual([]);
    }
  });
  it('uses only hashed sender/reading pairs and does not activate support one', async () => {
    const loaded = await loadLibrarySnapshot(client({ getTemplate: async () => ({ ...parent, senderSupport: { [pair]: 1 } }) }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.bindings).toEqual([]);
    expect(JSON.stringify(loaded.snapshot)).not.toContain('app:com.kite.bank');
  });
  it('rejects raw public sender keys', async () => {
    await expectInvalidHash(client({ getTemplate: async () => ({ ...parent, senderSupport: { 'app:com.kite.bank': 2 }, senderPlans: { 'app:com.kite.bank': bound.plan } }) }));
  });
  it('refetches every public dependency from server and never grants arbitrary clients provenance', async () => {
    const source = client();
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(source.getContracts).toHaveBeenCalledWith('server');
    expect(source.getModel).toHaveBeenCalledWith('fixture-model', 'server');
    expect(source.getTemplate).toHaveBeenCalledWith(frame.hash, 'server');
    expect(source.getRetirementMarker).toHaveBeenCalledExactlyOnceWith(frame.hash);
    expect(source.getConfirmedReading).toHaveBeenCalledWith(frame.hash, reading.digest, 'server');
    expect(loaded.source).toBe('unverified-client'); expect(loaded.provenance).toBeNull();
    expect(loaded.snapshot.bindings[0].plan.readingDigest).toBe(reading.digest);
  });
  it('loads a public binding with no reviewed name without inventing a name', async () => {
    const loaded = await loadLibrarySnapshot(client({ getContracts: async () => ({ ...contracts, verifiedSenderNames: {} }) }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.bindings[0].verifiedNames).toEqual([]);
  });
  it('does not fall back to the first confirmed reading after bound digest removal', async () => {
    const source = client({ getConfirmedReading: async () => null });
    await expectInvalidHash(source, 'missing-bound-reading');
  });
  it('rejects revoked current type support', async () => {
    await expectInvalidHash(client({ getTemplate: async () => ({ ...parent, typeSupport: { [typing.digest]: 1 } }) }), 'not-ready');
  });
  it('treats a server-confirmed missing parent as purge evidence', async () => {
    const loaded = await loadLibrarySnapshot(client({ getTemplate: async () => null }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.templates).toEqual([]);
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'invalid', reason: 'missing-template' }]);
  });
  it('permission and connection failures remain nondefinitive and retain their original error identity', async () => {
    const error = Object.assign(new Error('App Check unavailable'), { code: 'permission-denied' });
    const loaded = await loadLibrarySnapshot(client({ getTemplate: async () => { throw error; } }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.templates).toEqual([]);
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'unchecked', reason: 'unavailable', error }]);
    expect(error).not.toBeInstanceOf(InvalidLibraryHashError);
  });
  it('keeps a confirmed-reading transport failure unchecked rather than evidence', async () => {
    const error = Object.assign(new Error('Reading transport unavailable'), { code: 'unavailable' });
    const loaded = await loadLibrarySnapshot(client({ getConfirmedReading: async () => { throw error; } }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.templates).toEqual([]);
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'unchecked', reason: 'unavailable', error }]);
  });
  it.each(['template', 'reading'])('rejects SDK-validated malformed server %s evidence rather than treating it as a network error', async document => {
    const error = new InvalidServerDocumentError(`templates/${frame.hash}`, new Error('Invalid public evidence'));
    await expectInvalidHash(client(document === 'template' ? { getTemplate: async () => { throw error; } } :
      { getConfirmedReading: async () => { throw error; } }));
  });
  it('keeps a disabled registered model unchecked without losing per-hash retirement evidence', async () => {
    const loaded = await loadLibrarySnapshot(client({ getModel: async () => ({ ...model, enabled: false }) }), { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'unchecked', reason: 'unavailable', error: expect.any(Error) }]);
    expect(loaded.snapshot.templates).toEqual([]);
  });
  it('rejects same-account confirmation evidence', async () => {
    await expectInvalidHash(client({ getConfirmedReading: async () => ({ ...confirmed, confirmation: { ...confirmed.confirmation, accountTag: confirmed.proposerTag } }) }));
  });
  it('rejects a tampered reading canonical', async () => {
    await expectInvalidHash(client({ getConfirmedReading: async () => ({ ...confirmed, canonical: 'tampered' }) }));
  });
  it('rejects duplicate hashes and non-English-only language selections', async () => {
    await expect(loadLibrarySnapshot(client(), { hashes: [frame.hash, frame.hash], languages: ['en'] })).rejects.toThrow('distinct');
    await expect(loadLibrarySnapshot(client(), { languages: ['ha'] })).rejects.toThrow('languages');
  });
  it('paginates only the public library with server reads', async () => {
    const source = client();
    const loaded = await loadLibrarySnapshot(source, { languages: ['en'] });
    expect(source.listLibrary).toHaveBeenCalledWith(undefined, 'server'); expect(loaded.snapshot.templates).toHaveLength(1);
  });
  it('rechecks cached hashes omitted by a full-library query without rereading listed parents', async () => {
    const missing = '0'.repeat(64);
    const source = client({ getTemplate: vi.fn(async () => null) });
    const loaded = await loadLibrarySnapshot(source, { cachedHashes: [missing, frame.hash], languages: ['en'] });
    expect(source.getTemplate).toHaveBeenCalledExactlyOnceWith(missing, 'server');
    expect(source.getRetirementMarker).toHaveBeenCalledWith(missing);
    expect(source.getRetirementMarker).toHaveBeenCalledWith(frame.hash);
    expect(loaded.checks).toEqual([{ hash: missing, status: 'invalid', reason: 'missing-template' }, { hash: frame.hash, status: 'checked' }]);
  });
  it.each([false, true])('invalidates a cached template with empty sender support during full sync (listed=%s)', async listed => {
    const emptySupport = { ...parent, senderSupport: {}, senderPlans: {} };
    const source = client({ getTemplate: async () => emptySupport,
      listLibrary: async () => ({ items: listed ? [{ hash: frame.hash, template: emptySupport }] : [], cursor: null }) });
    const loaded = await loadLibrarySnapshot(source, { cachedHashes: [frame.hash], languages: ['en'] });
    expect(loaded.snapshot.templates).toEqual([]);
    expect(loaded.snapshot.bindings).toEqual([]);
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'invalid', reason: 'no-public-binding' }]);
  });
  it.each(['ready', 'missing', 'permission-denied', 'unavailable'] as const)('checks every independent marker outcome with a %s parent', async state => {
    for (const marker of ['absent', 'client', 'admin', 'permission-denied', 'unavailable'] as const) {
      const parentError = Object.assign(new Error(`Parent ${state}`), { code: state });
      const markerError = Object.assign(new Error(`Marker ${marker}`), { code: marker });
      const source = client({ getTemplate: vi.fn(async () => {
        if (state === 'ready') return parent;
        if (state === 'missing') return null;
        throw parentError;
      }), getRetirementMarker: vi.fn(async () => {
        if (marker === 'absent') return undefined;
        if (marker === 'client') return { retiredAt: now };
        if (marker === 'admin') return { retiredAt: now, admin: true };
        throw markerError;
      }) });
      const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
      expect(source.getTemplate).toHaveBeenCalledExactlyOnceWith(frame.hash, 'server');
      expect(source.getRetirementMarker).toHaveBeenCalledExactlyOnceWith(frame.hash);
      const expected = marker === 'client' || marker === 'admin' ? { hash: frame.hash, status: 'invalid', reason: 'retired' } :
        state === 'missing' ? { hash: frame.hash, status: 'invalid', reason: 'missing-template' } :
        state !== 'ready' ? { hash: frame.hash, status: 'unchecked', reason: 'unavailable', error: parentError } :
        marker !== 'absent' ? { hash: frame.hash, status: 'unchecked', reason: 'unavailable', error: markerError } :
        { hash: frame.hash, status: 'checked' };
      expect(loaded.checks).toEqual([expected]);
      expect(loaded.snapshot.templates).toHaveLength(expected.status === 'checked' ? 1 : 0);
    }
  });
  it.each(['contracts', 'model'] as const)('keeps retirement and purge evidence when the %s registry is unavailable', async dependency => {
    const missing = '0'.repeat(64);
    const source = client({ [dependency === 'contracts' ? 'getContracts' : 'getModel']: async () => { throw new Error('Registry unavailable'); },
      getTemplate: async hash => hash === missing ? null : parent,
      getRetirementMarker: async hash => hash === missing ? undefined : { retiredAt: now } });
    const loaded = await loadLibrarySnapshot(source, { hashes: [missing, frame.hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash: missing, status: 'invalid', reason: 'missing-template' }, { hash: frame.hash, status: 'invalid', reason: 'retired' }]);
    expect(loaded.snapshot.templates).toEqual([]);
  });
  it('starts the independent marker read while the parent read is pending', async () => {
    let finish!: (value: TemplateDocument | null) => void;
    const pending = new Promise<TemplateDocument | null>(resolve => { finish = resolve; });
    const source = client({ getTemplate: vi.fn(() => pending), getRetirementMarker: vi.fn(async () => { finish(null); return { retiredAt: now }; }) });
    const loaded = await loadLibrarySnapshot(source, { hashes: [frame.hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash: frame.hash, status: 'invalid', reason: 'retired' }]);
  });
  it('probes listed markers and omitted cached hashes even when the full-library query fails', async () => {
    const error = Object.assign(new Error('Query denied'), { code: 'permission-denied' });
    const source = client({ listLibrary: async () => { throw error; },
      getTemplate: async () => { throw Object.assign(new Error('Parent denied'), { code: 'permission-denied' }); },
      getRetirementMarker: async () => ({ retiredAt: now }) });
    await expect(loadLibrarySnapshot(source, { cachedHashes: [frame.hash], languages: ['en'] })).rejects.toMatchObject({
      name: 'LibraryInventoryError', cause: error, checks: [{ hash: frame.hash, status: 'invalid', reason: 'retired' }],
    });
  });
  it.each([false, true])('reports a failed library page despite a valid cached template (laterPage=%s)', async laterPage => {
    const error = new Error('Library query unavailable');
    const source = client({ listLibrary: vi.fn(async cursor => {
      if (laterPage && cursor === undefined) return { items: [{ hash: frame.hash, template: parent }], cursor: frame.hash };
      throw error;
    }) });
    await expect(loadLibrarySnapshot(source, { cachedHashes: [frame.hash], languages: ['en'] })).rejects.toMatchObject({
      name: 'LibraryInventoryError', cause: error, checks: [],
    });
    expect(source.getTemplate).toHaveBeenCalledExactlyOnceWith(frame.hash, 'server');
    expect(source.getRetirementMarker).toHaveBeenCalledExactlyOnceWith(frame.hash);
  });
  it('preserves a query failure when cached point reads are also unavailable', async () => {
    const error = new Error('Library query unavailable');
    const source = client({ listLibrary: async () => { throw error; },
      getTemplate: async () => { throw new Error('Parent unavailable'); },
      getRetirementMarker: async () => { throw new Error('Marker unavailable'); } });
    await expect(loadLibrarySnapshot(source, { cachedHashes: [frame.hash], languages: ['en'] })).rejects.toMatchObject({
      name: 'LibraryInventoryError', cause: error, checks: [],
    });
  });
  it.each(['retired', 'purged', 'permission-denied', 'unavailable'] as const)('retains only definitive known %s evidence when discovery exceeds 100 ready rows', async state => {
    const source = client({ listLibrary: async () => ({ items: Array.from({ length: 101 }, (_, index) => ({ hash: index.toString(16).toUpperCase().padStart(64, '0'), template: parent })), cursor: null }),
      getTemplate: vi.fn(async () => {
        if (state === 'purged') return null;
        throw Object.assign(new Error('Parent read denied'), { code: 'permission-denied' });
      }), getRetirementMarker: vi.fn(async () => {
        if (state === 'retired') return { retiredAt: now };
        if (state === 'purged') return undefined;
        throw Object.assign(new Error('Marker read failed'), { code: state });
      }) });
    recordLibrarySource(source, false);
    await expect(loadLibrarySnapshot(source, { cachedHashes: [frame.hash], languages: ['en'] })).rejects.toMatchObject({
      name: 'LibraryInventoryError', message: 'Select at most 100 ready templates', source: 'firestore-rules',
      checks: state === 'retired' || state === 'purged' ? [{ hash: frame.hash, status: 'invalid', reason: state === 'retired' ? 'retired' : 'missing-template' }] : [],
    });
    expect(source.getTemplate).toHaveBeenCalledExactlyOnceWith(frame.hash, 'server');
    expect(source.getRetirementMarker).toHaveBeenCalledExactlyOnceWith(frame.hash);
  });
});
describe('phrasebook artifact activation gate', () => {
  const manifest = async (): Promise<DataDocument> => ({ version: 'PHRASEBOOK-A', lang: 'en',
    phraseIds: ['money-left','money-in','failed','reversal','fee-charged','loan-private','token-private','party-private','tariff-note','balance-private','available-private','secret-code','unknown-sender','balance-mismatch','other-party','usual-sender','private-message'],
    numberGrammar: Bytes.fromUint8Array(new Uint8Array([1,2])), numberGrammarSha256: await sha256(new Uint8Array([1,2])), clipIds: ['money-left'], verifiedAt: now });
  it('valid artifact bytes alone cannot claim supported grammar or passed P3', async () => {
    const value = await loadPhrasebookClipIds({ getPhrasebook: async () => manifest() }, 'en');
    expect(value).toEqual({ clipIds: ['money-left'], available: false, reason: 'number-grammar-p3-gate-unverified' });
  });
  it('rejects artifact corruption before activation or caching', async () => {
    await expect(loadPhrasebookClipIds({ getPhrasebook: async () => ({ ...await manifest(), numberGrammarSha256: 'A'.repeat(64) }) }, 'en')).rejects.toThrow('artifact');
  });
  it('rejects duplicate clip manifests and injected phrase IDs', async () => {
    await expect(loadPhrasebookClipIds({ getPhrasebook: async () => ({ ...await manifest(), clipIds: ['money-left','money-left'] }) }, 'en')).rejects.toThrow('manifest');
    await expect(loadPhrasebookClipIds({ getPhrasebook: async () => ({ ...await manifest(), phraseIds: ['custom-private-text'] }) }, 'en')).rejects.toThrow('manifest');
  });
});
describe('public PCM installation helper', () => {
  const pcm = new Uint8Array([0,0,1,0]);
  const audio = async (): Promise<DataDocument> => ({ version: 'PCM-A', lang: 'en', phrasebookVersion: 'PHRASEBOOK-A', clipId: 'money-left', sampleRateHz: 24000, channels: 1, bitsPerSample: 16, pcm: Bytes.fromUint8Array(pcm), sha256: await sha256(pcm) });
  it('verifies exact PCM bytes and constructs a complete little-endian WAV', async () => {
    const getAudio = vi.fn(async () => audio());
    const blob = await loadAudioClip({ getAudio }, 'en', 'money-left');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(getAudio).toHaveBeenCalledWith('en', 'money-left', 'server');
    expect(blob.type).toBe('audio/wav'); expect(bytes.length).toBe(48);
    expect(new TextDecoder().decode(bytes.slice(0,4))).toBe('RIFF');
    expect(new DataView(bytes.buffer).getUint32(24,true)).toBe(24000); expect(bytes.slice(44)).toEqual(pcm);
  });
  it('rejects corrupt hashes before caching', async () => {
    await expect(loadAudioClip({ getAudio: async () => ({ ...await audio(), sha256: 'A'.repeat(64) }) }, 'en', 'money-left')).rejects.toThrow('bytes');
  });
  it('rejects a WAV container masquerading as raw PCM', async () => {
    await expect(loadAudioClip({ getAudio: async () => ({ ...await audio(), version: 'WAV' }) }, 'en', 'money-left')).rejects.toThrow('manifest');
  });
});
