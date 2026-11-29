import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp } from 'firebase/app';
import { getIdToken, deleteUser } from 'firebase/auth';
import { google, seedDocuments } from './seed';
import readingKinds from './reading-kinds.json';
import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, terminate, writeBatch } from 'firebase/firestore';
import { initializeDataFirebase, loadLibrarySnapshot, OutboundDeclinedError, signInReader, type OutboundAction } from '../../src/data';
import { skeletonHash, type Reading, type ReadingContext, type TypingPlan } from '../../../engine/ts/src/index';
import { accountTag, googleMember } from '../../src/data/protocol';

describe('Revision 6.1 data SDK + Auth/Firestore emulators — CURRENT RULES', () => {
  const outgoing: OutboundAction[] = [];
  const first = initializeDataFirebase({ persistentCache: false, appName: 'shape-first', approveOutbound: async event => { outgoing.push(event); } });
  const second = initializeDataFirebase({ persistentCache: false, appName: 'shape-second' });
  const third = initializeDataFirebase({ persistentCache: false, appName: 'shape-third' });
  const anonymous = initializeDataFirebase({ persistentCache: false, appName: 'shape-reader' });
  const anchors = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
  const plan: TypingPlan = { version: 'TYPING-A', direction: 'debit', moneyProfile: 'NGN_DOT', slots: ['amount', 'counterparty', 'balance'] };
  let hash: string;
  let reading: Reading;
  const context: ReadingContext = { model: { key: 'fixture-model', modelVersion: 'fixture-v-one', enabled: true, temperatureZeroVerified: true, requestedTemperature: 0 } };
  beforeAll(async () => {
    expect(process.env.FIRESTORE_EMULATOR_HOST).toBe('127.0.0.1:8080');
    expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBe('127.0.0.1:9099');
    await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web/databases/(default)/documents', { method: 'DELETE' });
    await Promise.all([google(first.auth, 'shape-first'), google(second.auth, 'shape-second'), google(third.auth, 'shape-third'), signInReader(anonymous.auth)]);
    // Administrative manifest setup only; these writes bypass no production gate.
    await seedDocuments({ 'settings/security': { version: 'security-a', writesEnabled: true } });
    await seedDocuments({ 'settings/contracts': { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en', 'ha', 'sw', 'hi', 'fr'], modelKey: 'fixture-model', verifiedSenderNames: {}, readingKinds } });
    await seedDocuments({ 'models/fixture-model': { provider: 'google-ai', modelName: 'fixture-model', modelVersion: 'fixture-v-one', requestedTemperature: 0, temperatureZeroVerified: true, enabled: true, checkedAt: Timestamp.fromMillis(1000), gateDigest: 'A'.repeat(64) } });
    hash = await skeletonHash(anchors);
  });
  afterAll(async () => { await Promise.all([first, second, third, anonymous].map(async runtime => { await terminate(runtime.db); await deleteApp(runtime.app); })); });
  it('writes only the first hash commitment, with common server time and disclosure before writes', async () => {
    const receipt = await first.client.startTemplate({ hash, source: 'listener', onDeviceAudit: true });
    expect(receipt.parent).toEqual({ revealed: false, teacherCount: 1, trusted: false });
    expect(receipt.teacher).toMatchObject({ hash, source: 'listener', withdrawn: false });
    expect(await first.client.getTemplate(hash)).toEqual({ revealed: false, teacherCount: 1, trusted: false });
    const teacher = await first.client.getOwnTeacher(hash), usage = await first.client.getOwnUsage();
    expect(teacher!.createdAt).toBeInstanceOf(Timestamp);
    expect((teacher!.createdAt as Timestamp).isEqual(usage!.updatedAt as Timestamp)).toBe(true);
    expect(outgoing).toHaveLength(3);
    expect(outgoing.map(event => event.phase)).toEqual(['read', 'write', 'read']);
    expect(outgoing[0].readPaths).not.toContain(`templates/${hash}`);
    expect(outgoing[1].serialized).not.toContain('Kite Bank');
  });
  it('refuses anonymous public teaching before a write', async () => {
    await expect(anonymous.client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Google');
    expect(await anonymous.client.getOwnUsage()).toBeUndefined();
  });
  it('reveals at second commit and survives concurrent later membership', async () => {
    const attempts = [
      () => second.client.commitTemplate({ hash, source: 'listener', anchors, onDeviceAudit: true }),
      () => third.client.commitTemplate({ hash, source: 'paste', anchors, onDeviceAudit: true }),
    ];
    const concurrent = await Promise.allSettled(attempts.map(attempt => attempt()));
    expect(concurrent.some(result => result.status === 'fulfilled')).toBe(true);
    const receipts = [];
    for (const [index, result] of concurrent.entries()) {
      if (result.status === 'fulfilled') receipts.push(result.value);
      else {
        // Rules may reject stale after-state before the SDK retries. A fresh explicit
        // attempt below obtains a new disclosure; the client never retries a denial.
        expect(result.reason.message === 'Contribution state changed; review again' || result.reason.code === 'permission-denied').toBe(true);
        receipts.push(await attempts[index]());
      }
    }
    expect(receipts.map(receipt => receipt.parent!.teacherCount).sort()).toEqual([2, 3]);
    expect(await first.client.getTemplate(hash)).toMatchObject({ teacherCount: 3, revealed: true, trusted: true, anchors });
  });
  it('locks typing atomically with its second ballot', async () => {
    await first.client.castTypeVote(hash, plan);
    await second.client.castTypeVote(hash, plan);
    const parent = await first.client.getTemplate(hash);
    expect(parent!.typeSupport![parent!.typing!.digest]).toBe(2);
    reading = { version: 'READING-A', hash, typingDigest: parent!.typing!.digest, promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', modelKey: 'fixture-model', modelVersion: 'fixture-v-one', temperature: 0, kind: 'debit', effect: 'debit', feeMode: 'none', steps: [{ phrase: 'money-left', slot: 'amount' }], tariffId: 'none', tariffPage: 0 };
  });
  it('separately proposes, discovers, blinds and reveals with no foreign proposal read', async () => {
    await first.client.proposeReading(hash, reading, context);
    expect(await first.client.getOwnProposal(hash)).toMatchObject({ status: 'pending' });
    const tags = await second.client.listProposalTags(hash);
    expect(tags.items).toHaveLength(1);
    expect(Object.keys(tags.items[0].data)).toEqual(['createdAt']);
    await second.client.commitBlindReading(hash, reading, context);
    expect(await second.client.getOwnBlind(hash)).toMatchObject({ digest: (await first.client.getOwnProposal(hash))!.digest });
    await second.client.revealReading(hash, tags.items[0].id, reading, context);
    const records = await anonymous.client.listConfirmedReadings(hash);
    expect(records.items).toHaveLength(1);
    expect(records.items[0].proposerTag).toBe(await accountTag(hash, await googleMember('shape-first'), (await first.client.getOwnUsage())!.tagSalt as string));
    expect(records.items[0].confirmation.accountTag).toBe(await accountTag(hash, await googleMember('shape-second'), (await second.client.getOwnUsage())!.tagSalt as string));
    expect(records.items[0].createdAt).toEqual(tags.items[0].data.createdAt);
    const usage = await second.client.getOwnUsage();
    expect(usage!.used).toBe(4);
  });
  it('server-refetches a valid reader snapshot without granting emulator provenance', async () => {
    const record = (await first.client.listConfirmedReadings(hash)).items[0];
    const senderPlan = { readingDigest: record.digest, typingDigest: reading.typingDigest, kind: reading.kind, effect: reading.effect, feeMode: reading.feeMode };
    await first.client.castSenderVote(hash, 'app:com.kite.bank', senderPlan);
    await second.client.castSenderVote(hash, 'app:com.kite.bank', senderPlan);
    const library = await loadLibrarySnapshot(anonymous.client, { hashes: [hash], languages: ['en'] });
    expect(library.source).toBe('emulator-shape-only');
    expect(library.provenance).toBeNull();
    expect(library.snapshot.bindings[0].verifiedNames).toEqual([]);
    expect(library.snapshot.bindings[0].plan.readingDigest).toBe(record.digest);
  });
  it('withdraws last sender support and type quorum without incrementing usage', async () => {
    const before = await first.client.getOwnUsage();
    await seedDocuments({ 'settings/security': { version: 'security-a', writesEnabled: false } });
    await first.client.withdrawTeacher(hash);
    const parent = await first.client.getTemplate(hash), after = await first.client.getOwnUsage();
    expect(Object.values(parent!.senderSupport!)).toEqual([1]);
    expect(parent!.typeSupport![reading.typingDigest]).toBe(1);
    expect(after!.used).toBe(before!.used);
    expect((await first.client.getOwnTeacher(hash))!.withdrawn).toBe(true);
  });
  it('freeze blocks charged contributions at the client boundary', async () => {
    await expect(first.client.createPractice('f'.repeat(22), ['Marra Practice Bank debit ', ' balance ', ' end'])).rejects.toThrow('frozen');
    await seedDocuments({ 'settings/security': { version: 'security-a', writesEnabled: true } });
  });
  it('creates the ER3 isolated creator-free credit practice document', async () => {
    const practiceAnchors = (await (await import('../../../engine/ts/src/index')).preparePractice('credit')).anchors;
    const session = 'p'.repeat(22), practiceHash = await skeletonHash(practiceAnchors);
    await first.client.createPractice(session, practiceAnchors);
    const practice = await anonymous.client.getPractice(session, practiceHash);
    expect(Object.keys(practice!).sort()).toEqual(['anchors', 'canonical', 'createdAt', 'practice']);
    expect((await anonymous.client.listPractice(session)).items).toHaveLength(1);
    // Rev 6.2 permits missing-template point reads; Rev 6.1 denies this get.
    expect((await getDoc(doc(first.db, `templates/${practiceHash}`))).exists()).toBe(false);
  });
  it.each(['read', 'write'] as const)('declining the %s phase preserves the typed cancellation and prevents all writes', async phase => {
    const declined = new OutboundDeclinedError(phase);
    const rejecting = initializeDataFirebase({ persistentCache: false, appName: `shape-reject-${phase}`, approveOutbound: async event => { if (event.phase === phase) throw declined; } });
    try {
      await google(rejecting.auth, `shape-reject-${phase}`);
      await expect(rejecting.client.createPractice('r'.repeat(22), ['Marra Practice Bank debit ', ' balance ', ' end'])).rejects.toBe(declined);
      expect(await rejecting.client.getOwnUsage()).toBeUndefined();
    } finally { await terminate(rejecting.db); await deleteApp(rejecting.app); }
  });
  it('allows enrolment, independent fallback typings and exact-typing behavioural confirmation', async () => {
    const key = 'app:com.kite.bank';
    await first.client.enrolSender(key);
    await second.client.enrolSender(key);
    expect(await first.client.getOwnEnrolment(key)).toMatchObject({ senderKey: key, withdrawn: false });
    await seedDocuments({ 'settings/contracts': { ...await first.client.getContracts(), verifiedSenderNames: { [key]: ['Kite Bank'] } } });
    const fallback = ['Kite Bank transaction debit ', ' to ', ' balance ', ' end'];
    const candidateHash = await skeletonHash(fallback);
    const { senderDigest, typingDigest } = await import('../../../engine/ts/src/index');
    const group = await senderDigest(key), digest = await typingDigest(plan);
    await first.client.createCandidate(key, fallback, plan);
    expect((await second.client.getCandidate(group, candidateHash, digest))!.typing).toMatchObject({ digest });
    await second.client.confirmBehaviour(group, candidateHash, plan, 4);
    await expect(first.client.confirmBehaviour(group, candidateHash, plan, 4)).rejects.toThrow('Independent');
    await first.client.withdrawSender(key);
    await expect(first.client.getCandidate(group, candidateHash, digest)).rejects.toMatchObject({ code: 'permission-denied' });
  });
  it('enforces practice ownership while retaining public bounded cursor reads', async () => {
    const session = 'p'.repeat(22);
    await first.client.addPracticeTemplate(session, ['Marra Practice Bank credit ', ' balance ', ' end']);
    await expect(second.client.addPracticeTemplate(session, ['Marra Practice Bank posted credit ', ' balance ', ' end'])).rejects.toMatchObject({ code: 'permission-denied' });
    expect((await anonymous.client.listPractice(session)).items).toHaveLength(2);
    await expect(getDocs(query(collection(first.db, 'practice'), orderBy(documentId()), limit(50)))).rejects.toMatchObject({ code: 'permission-denied' });
  });
  it('denies registry enumeration and REST offset paging, while point gets work', async () => {
    expect(await first.client.getModel('fixture-model')).toBeDefined();
    await expect(getDocs(query(collection(first.db, 'models'), orderBy(documentId()), limit(50)))).rejects.toMatchObject({ code: 'permission-denied' });
    const token = await getIdToken(first.auth.currentUser!);
    const response = await fetch('http://127.0.0.1:8080/v1/projects/demo-marra-web/databases/(default)/documents:runQuery', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'templates' }], where: { compositeFilter: { op: 'AND', filters: ['revealed', 'trusted'].map(fieldPath => ({ fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: { booleanValue: true } } })) } }, orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }], limit: 50, offset: 1 } }),
    });
    expect(response.status).toBe(403);
  });
  it('allows standalone strict-majority lock and denies salt mutation', async () => {
    const { wireTyping } = await import('../../src/data/protocol');
    const typing = await wireTyping(plan), member = await googleMember('shape-first');
    const teacher = { hash, source: 'listener', auditVersion: 'audit-a', createdAt: Timestamp.fromMillis(1000), withdrawn: false, withdrawnAt: null, typeVote: typing, senderVote: null };
    await seedDocuments({ [`templates/${hash}`]: { revealed: true, trusted: true, teacherCount: 3, anchors, canonical: (await import('../../../engine/ts/src/index')).serialize(anchors), typeSupport: { [typing.digest]: 2 }, typing: null, senderSupport: {}, senderPlans: {} }, [`templates/${hash}/teachers/${member}`]: teacher });
    await first.client.lockTyping(hash);
    expect((await first.client.getTemplate(hash))!.typing!.digest).toBe(typing.digest);
    const usage = (await first.client.getOwnUsage())!;
    await expect(setDoc(doc(first.db, `usage/${member}`), { ...usage, used: (usage.used as number) + 1, updatedAt: serverTimestamp(), tagSalt: 'B'.repeat(64) })).rejects.toMatchObject({ code: 'permission-denied' });
  });
  it('denies a raw public sender key and a two-of-four half lock at the rules boundary', async () => {
    const { wireTyping } = await import('../../src/data/protocol');
    const typing = await wireTyping(plan), member = await googleMember('shape-first');
    const parent = { revealed: true, trusted: true, teacherCount: 4, anchors, canonical: (await import('../../../engine/ts/src/index')).serialize(anchors), typeSupport: { [typing.digest]: 1 }, typing: null, senderSupport: {}, senderPlans: {} };
    const teacher = { hash, source: 'listener', auditVersion: 'audit-a', createdAt: Timestamp.fromMillis(1000), withdrawn: false, withdrawnAt: null, typeVote: null, senderVote: null };
    await seedDocuments({ [`templates/${hash}`]: parent, [`templates/${hash}/teachers/${member}`]: teacher });
    const usage = (await first.client.getOwnUsage())!;
    const batch = writeBatch(first.db);
    batch.set(doc(first.db, `templates/${hash}`), { ...parent, typeSupport: { [typing.digest]: 2 }, typing });
    batch.set(doc(first.db, `templates/${hash}/teachers/${member}`), { ...teacher, typeVote: typing });
    batch.set(doc(first.db, `usage/${member}`), { ...usage, used: (usage.used as number) + 1, updatedAt: serverTimestamp(), action: 'type', target: `templates/${hash}/teachers/${member}` });
    await expect(batch.commit()).rejects.toMatchObject({ code: 'permission-denied' });
    const rawPlan = { readingDigest: await (await import('../../../engine/ts/src/index')).readingDigest(reading, plan, context), typingDigest: typing.digest, kind: 'debit', effect: 'debit', feeMode: 'none' };
    const ready = { ...parent, typeSupport: { [typing.digest]: 2 }, typing };
    await seedDocuments({ [`templates/${hash}`]: ready, [`templates/${hash}/teachers/${member}`]: { ...teacher, typeVote: typing } });
    const raw = writeBatch(first.db);
    raw.set(doc(first.db, `templates/${hash}`), { ...ready, senderSupport: { 'app:com.kite.bank': 1 }, senderPlans: { 'app:com.kite.bank': rawPlan } });
    raw.set(doc(first.db, `templates/${hash}/teachers/${member}`), { ...teacher, typeVote: typing, senderVote: { key: 'app:com.kite.bank', plan: rawPlan } });
    raw.set(doc(first.db, `usage/${member}`), { ...usage, used: (usage.used as number) + 1, updatedAt: serverTimestamp(), action: 'sender', target: `templates/${hash}/teachers/${member}` });
    await expect(raw.commit()).rejects.toMatchObject({ code: 'permission-denied' });
  });
  it('same Google subject after UID remint retains member, salt and tombstone restrictions', async () => {
    const uid = first.auth.currentUser!.uid, member = await googleMember('shape-first'), before = (await first.client.getOwnUsage())!;
    await deleteUser(first.auth.currentUser!);
    await google(first.auth, 'shape-first');
    expect(first.auth.currentUser!.uid).not.toBe(uid);
    expect(await first.client.getOwnUsage()).toEqual(before);
    await expect(first.client.startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('already contributed');
    await expect(setDoc(doc(first.db, `usage/${first.auth.currentUser!.uid}`), { ...before, used: 1, updatedAt: serverTimestamp(), target: `templates/${hash}/teachers/${member}` })).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('first-create race rereads the server winner and reuses its immutable salt', async () => {
    let waiting = 0, release!: () => void;
    const barrier = new Promise<void>(resolve => { release = resolve; });
    const approve = async (event: OutboundAction) => { if (event.phase === 'write' && ++waiting <= 2) { if (waiting === 2) release(); await barrier; } };
    const a = initializeDataFirebase({ persistentCache: false, appName: 'salt-race-a', approveOutbound: approve });
    const b = initializeDataFirebase({ persistentCache: false, appName: 'salt-race-b', approveOutbound: approve });
    try {
      await Promise.all([google(a.auth, 'salt-race-subject'), google(b.auth, 'salt-race-subject')]);
      const result = await Promise.allSettled([a.client, b.client].map(client => client.startTemplate({ hash: 'C'.repeat(64), source: 'listener', onDeviceAudit: true })));
      expect(result.filter(item => item.status === 'fulfilled')).toHaveLength(1);
      expect(result.find(item => item.status === 'rejected')).toMatchObject({ reason: { message: 'Contribution state changed; review again' } });
      const winner = (await a.client.getOwnUsage())!;
      expect(await b.client.getOwnUsage()).toEqual(winner);
      expect(winner.tagSalt).toMatch(/^[0-9A-F]{64}$/);
      await b.client.startTemplate({ hash: 'D'.repeat(64), source: 'listener', onDeviceAudit: true });
      expect(await b.client.getOwnUsage()).toMatchObject({ used: 2, tagSalt: winner.tagSalt });
    } finally { await Promise.all([a, b].map(async runtime => { await terminate(runtime.db); await deleteApp(runtime.app); })); }
  });

  it('C19 reads integral doubles and patches counts without rewriting untouched support types', async () => {
    const runtime = initializeDataFirebase({ persistentCache: false, appName: 'c19-integral-double' });
    const creditAnchors = ['Kite Bank posted credit ', ' to ', ' balance ', ' end'];
    const { serialize } = await import('../../../engine/ts/src/index');
    const { wireTyping } = await import('../../src/data/protocol');
    const typing = await wireTyping({ ...plan, direction: 'credit' });
    const creditHash = await skeletonHash(creditAnchors), path = `templates/${creditHash}`, unrelated = 'E'.repeat(64);
    const base = 'http://127.0.0.1:8080/v1/projects/demo-marra-web/databases/(default)/documents/';
    const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
    try {
      await google(runtime.auth, 'c19-integral-double-subject');
      await seedDocuments({ [path]: { revealed: true, trusted: true, teacherCount: 3, anchors: creditAnchors, canonical: serialize(creditAnchors), typing, typeSupport: { [typing.digest]: 2, [unrelated]: 1 }, senderSupport: {}, senderPlans: {} } });
      const seeded = await fetch(`${base}${path}?updateMask.fieldPaths=teacherCount&updateMask.fieldPaths=typeSupport`, {
        method: 'PATCH', headers, body: JSON.stringify({ fields: {
          teacherCount: { doubleValue: 3.0 }, typeSupport: { mapValue: { fields: { [typing.digest]: { doubleValue: 2.0 }, [unrelated]: { doubleValue: 1.0 } } } },
        } }),
      });
      expect(seeded.status).toBe(200);
      expect((await runtime.client.getTemplate(creditHash))!.teacherCount).toBe(3);
      await runtime.client.commitTemplate({ hash: creditHash, source: 'paste', onDeviceAudit: true });
      const parentResponse = await fetch(base + path, { headers });
      expect(parentResponse.status).toBe(200);
      const stored = await parentResponse.json();
      expect(stored.fields.teacherCount).toEqual({ integerValue: '4' });
      expect(stored.fields.typeSupport.mapValue.fields[typing.digest]).toEqual({ doubleValue: 2 });
      expect(stored.fields.typeSupport.mapValue.fields[unrelated]).toEqual({ doubleValue: 1 });
      const member = await googleMember('c19-integral-double-subject');
      const usageResponse = await fetch(`${base}usage/${member}`, { headers });
      expect(usageResponse.status).toBe(200);
      expect((await usageResponse.json()).fields.used).toEqual({ integerValue: '1' });
    } finally { await terminate(runtime.db); await deleteApp(runtime.app); }
  });

});
