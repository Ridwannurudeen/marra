import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp } from 'firebase/app';
import { doc, getDocFromServer, Timestamp, terminate } from 'firebase/firestore';
import { googleMember, initializeDataFirebase, loadLibrarySnapshot, signInReader, type OutboundAction } from '../../src/data';
import { syntheticSnapshot } from '../reader/fixture';
import { google, seedDocuments } from './seed';
import readingKinds from './reading-kinds.json';

describe('Revision 6.2 retirement lifecycle — CURRENT RULES emulator only', () => {
  const writes: OutboundAction[] = [];
  const fourthReviews: Extract<OutboundAction, { phase: 'write' }>[] = [];
  const first = initializeDataFirebase({ persistentCache: false, appName: 'retirement-first', onOutbound: event => writes.push(event) });
  const second = initializeDataFirebase({ persistentCache: false, appName: 'retirement-second', onOutbound: event => writes.push(event) });
  const third = initializeDataFirebase({ persistentCache: false, appName: 'retirement-third', onOutbound: event => writes.push(event) });
  const fourth = initializeDataFirebase({ persistentCache: false, appName: 'retirement-fourth', approveOutbound: async event => { if (event.phase === 'write') fourthReviews.push(event); }, onOutbound: event => writes.push(event) });
  const fifth = initializeDataFirebase({ persistentCache: false, appName: 'retirement-fifth', onOutbound: event => writes.push(event) });
  const sixth = initializeDataFirebase({ persistentCache: false, appName: 'retirement-sixth', onOutbound: event => writes.push(event) });
  const reader = initializeDataFirebase({ persistentCache: false, appName: 'retirement-reader' });
  const fixture = syntheticSnapshot();
  const anchors = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
  let hash: string;

  beforeAll(async () => {
    expect(process.env.FIRESTORE_EMULATOR_HOST).toBe('127.0.0.1:8080');
    expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBe('127.0.0.1:9099');
    const cleared = await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web/databases/(default)/documents', { method: 'DELETE' });
    expect(cleared.ok).toBe(true);
    await Promise.all([google(first.auth, 'retirement-first'), google(second.auth, 'retirement-second'), google(third.auth, 'retirement-third'), google(fourth.auth, 'retirement-fourth'), google(fifth.auth, 'retirement-fifth'), google(sixth.auth, 'retirement-sixth'), signInReader(reader.auth)]);
    await seedDocuments({
      'settings/security': { version: 'security-a', writesEnabled: true },
      'settings/contracts': { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en', 'ha', 'sw', 'hi', 'fr'], modelKey: 'fixture-model', verifiedSenderNames: {}, readingKinds },
      'models/fixture-model': { provider: 'google-ai', modelName: 'fixture-model', modelVersion: 'fixture-v-one', requestedTemperature: 0, temperatureZeroVerified: true, enabled: true, checkedAt: Timestamp.fromMillis(1000), gateDigest: 'A'.repeat(64) },
    });
    const snapshot = await fixture, frame = snapshot.templates[0];
    hash = frame.hash;
    await first.client.startTemplate({ hash, source: 'listener', onDeviceAudit: true });
    await second.client.commitTemplate({ hash, source: 'listener', anchors, onDeviceAudit: true });
    await first.client.castTypeVote(hash, frame.typing);
    await second.client.castTypeVote(hash, frame.typing);
    await first.client.proposeReading(hash, frame.readings[0].payload, frame.context);
    await second.client.commitBlindReading(hash, frame.readings[0].payload, frame.context);
    const proposer = (await second.client.listProposalTags(hash)).items[0].id;
    await second.client.revealReading(hash, proposer, frame.readings[0].payload, frame.context);
    await first.client.castSenderVote(hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
    await second.client.castSenderVote(hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
    const loaded = await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash, status: 'checked' }]);
    expect(loaded.source).toBe('emulator-shape-only');
    expect(loaded.provenance).toBeNull();
    writes.length = 0;
  });

  afterAll(async () => { await Promise.all([first, second, third, fourth, fifth, sixth, reader].map(async runtime => { await terminate(runtime.db); await deleteApp(runtime.app); })); });

  it('retires through four atomic uncharged writes with matching marker, tombstone and private request clocks', async () => {
    const before = await first.client.getOwnUsage();
    await first.client.withdrawTeacher(hash);
    const member = await googleMember('retirement-first');
    const write = writes.find(event => event.phase === 'write')!;
    expect(write.operations.map(operation => operation.path)).toEqual([`templates/${hash}`, `templates/${hash}/teachers/${member}`, `retired/${hash}`, `retirementRequests/${member}`]);
    expect(await second.client.getTemplate(hash)).toMatchObject({ trusted: false, teacherCount: 1 });
    const marker = (await reader.client.getRetirementMarker(hash))!;
    expect(Object.keys(marker)).toEqual(['retiredAt']);
    expect(marker.retiredAt).toBeInstanceOf(Timestamp);
    expect((marker.retiredAt as Timestamp).isEqual((await first.client.getOwnTeacher(hash))!.withdrawnAt as Timestamp)).toBe(true);
    expect(await first.client.getOwnUsage()).toEqual(before);
    const base = 'http://127.0.0.1:8080/v1/projects/demo-marra-web/databases/(default)/documents/';
    const [requestResponse, markerResponse] = await Promise.all([`retirementRequests/${member}`, `retired/${hash}`].map(path => fetch(base + path, { headers: { Authorization: 'Bearer owner' } })));
    expect(requestResponse.ok && markerResponse.ok).toBe(true);
    const request = await requestResponse.json(), storedMarker = await markerResponse.json();
    expect(request.fields).toEqual({ hash: { stringValue: hash }, updatedAt: { timestampValue: storedMarker.fields.retiredAt.timestampValue } });
    await expect(getDocFromServer(doc(first.db, `retirementRequests/${member}`))).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('quarantines a known reader hash from the independent marker when the parent read is denied', async () => {
    await expect(reader.client.getTemplate(hash, 'server')).rejects.toMatchObject({ code: 'permission-denied' });
    const loaded = await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] });
    expect(loaded.checks).toEqual([{ hash, status: 'invalid', reason: 'retired' }]);
    expect(loaded.snapshot.templates).toEqual([]);
    expect(loaded.snapshot.bindings).toEqual([]);
    expect(loaded.provenance).toBeNull();
    const full = await loadLibrarySnapshot(reader.client, { cachedHashes: [hash], languages: ['en'] });
    expect(full.checks).toEqual([{ hash, status: 'invalid', reason: 'retired' }]);
  });

  it('pays a salted quorum re-trust join that deletes the marker and restores the reader only after ordinary voting checks', async () => {
    const snapshot = await fixture, frame = snapshot.templates[0];
    writes.length = 0;
    await third.client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true });
    const member = await googleMember('retirement-third');
    const write = writes.find(event => event.phase === 'write')!;
    expect(write.operations.map(operation => operation.path)).toEqual([`templates/${hash}`, `templates/${hash}/teachers/${member}`, `usage/${member}`, `retired/${hash}`]);
    expect(write.operations[3]).toMatchObject({ delete: true });
    expect(await third.client.getOwnUsage()).toMatchObject({ used: 1, action: 'commit', target: `templates/${hash}/teachers/${member}`, tagSalt: expect.stringMatching(/^[0-9A-F]{64}$/) });
    expect(await reader.client.getRetirementMarker(hash)).toBeUndefined();
    expect(await second.client.getTemplate(hash)).toMatchObject({ trusted: true, teacherCount: 2 });
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).snapshot.templates).toEqual([]);
    await third.client.castTypeVote(hash, frame.typing);
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).snapshot.bindings).toEqual([]);
    await third.client.castSenderVote(hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
    const restored = await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] });
    expect(restored.checks).toEqual([{ hash, status: 'checked' }]);
    expect(restored.snapshot.templates.map(template => template.hash)).toEqual([hash]);
    expect(restored.snapshot.bindings[0].plan).toEqual(snapshot.bindings[0].plan);
    expect(restored.source).toBe('emulator-shape-only');
    expect(restored.provenance).toBeNull();
    expect(await first.client.getOwnUsage()).toMatchObject({ used: 4 });
  });

  it('keeps retirement through zero support, denies a default quorum join without charge and recovers through two explicit fresh supports', async () => {
    const snapshot = await fixture, frame = snapshot.templates[0];
    const secondUsage = await second.client.getOwnUsage(), thirdUsage = await third.client.getOwnUsage();
    writes.length = 0;
    await second.client.withdrawTeacher(hash);
    expect(writes.find(event => event.phase === 'write')!.operations).toHaveLength(4);
    const marker = await reader.client.getRetirementMarker(hash);
    expect(marker).toMatchObject({ retiredAt: expect.any(Timestamp) });
    writes.length = 0;
    await third.client.withdrawTeacher(hash);
    expect(writes.find(event => event.phase === 'write')!.operations.map(operation => operation.path)).toEqual([`templates/${hash}`, `templates/${hash}/teachers/${await googleMember('retirement-third')}`]);
    expect(await reader.client.getRetirementMarker(hash)).toEqual(marker);
    expect(await second.client.getOwnUsage()).toEqual(secondUsage);
    expect(await third.client.getOwnUsage()).toEqual(thirdUsage);
    const empty = await third.client.getTemplate(hash);
    expect(empty).toMatchObject({ trusted: false, teacherCount: 0, typeSupport: {}, senderSupport: {}, senderPlans: {} });
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).checks).toEqual([{ hash, status: 'invalid', reason: 'retired' }]);

    fourthReviews.length = 0;
    await expect(fourth.client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toMatchObject({ code: 'permission-denied' });
    expect(fourthReviews).toHaveLength(1);
    expect(fourthReviews[0].operations[0].data).toMatchObject({ teacherCount: 2, trusted: true });
    expect(await third.client.getTemplate(hash)).toEqual(empty);
    expect(await reader.client.getRetirementMarker(hash)).toEqual(marker);
    expect(await fourth.client.getOwnTeacher(hash)).toBeNull();
    expect(await fourth.client.getOwnUsage()).toBeUndefined();

    writes.length = 0;
    await fourth.client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true, startQuorum: true });
    const fourthMember = await googleMember('retirement-fourth');
    const start = writes.find(event => event.phase === 'write')!;
    expect(start.operations.map(operation => operation.path)).toEqual([`templates/${hash}`, `templates/${hash}/teachers/${fourthMember}`, `usage/${fourthMember}`]);
    expect(await third.client.getTemplate(hash)).toMatchObject({ trusted: false, teacherCount: 1 });
    expect(await reader.client.getRetirementMarker(hash)).toEqual(marker);
    expect(await fourth.client.getOwnUsage()).toMatchObject({ used: 1, action: 'commit', tagSalt: expect.stringMatching(/^[0-9A-F]{64}$/) });
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).checks).toEqual([{ hash, status: 'invalid', reason: 'retired' }]);

    writes.length = 0;
    await fifth.client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true });
    const finish = writes.find(event => event.phase === 'write')!;
    expect(finish.operations).toHaveLength(4);
    expect(finish.operations[3]).toMatchObject({ path: `retired/${hash}`, delete: true });
    expect(await reader.client.getRetirementMarker(hash)).toBeUndefined();
    expect(await fifth.client.getOwnUsage()).toMatchObject({ used: 1, action: 'commit', tagSalt: expect.stringMatching(/^[0-9A-F]{64}$/) });
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).snapshot.templates).toEqual([]);
    await fourth.client.castTypeVote(hash, frame.typing);
    await fifth.client.castTypeVote(hash, frame.typing);
    await fourth.client.castSenderVote(hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).snapshot.bindings).toEqual([]);
    await fifth.client.castSenderVote(hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
    const restored = await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] });
    expect(restored.checks).toEqual([{ hash, status: 'checked' }]);
    expect(restored.snapshot.templates.map(template => template.hash)).toEqual([hash]);
    expect(restored.snapshot.bindings[0].plan).toEqual(snapshot.bindings[0].plan);
    expect(restored.source).toBe('emulator-shape-only');
    expect(restored.provenance).toBeNull();
  });

  it('blocks a join on an Admin marker seeded with Rules disabled and preserves every document', async () => {
    await seedDocuments({ [`retired/${hash}`]: { retiredAt: Timestamp.fromMillis(2000), admin: true } });
    const before = await second.client.getTemplate(hash);
    writes.length = 0;
    await expect(sixth.client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toMatchObject({ name: 'TemplateRetiredError', admin: true });
    expect(writes.filter(event => event.phase === 'write')).toEqual([]);
    expect(await second.client.getTemplate(hash)).toEqual(before);
    expect(await sixth.client.getOwnTeacher(hash)).toBeNull();
    expect(await sixth.client.getOwnUsage()).toBeUndefined();
    expect(await reader.client.getRetirementMarker(hash)).toEqual({ retiredAt: Timestamp.fromMillis(2000), admin: true });
    expect((await loadLibrarySnapshot(reader.client, { hashes: [hash], languages: ['en'] })).checks).toEqual([{ hash, status: 'invalid', reason: 'retired' }]);
  });
});
