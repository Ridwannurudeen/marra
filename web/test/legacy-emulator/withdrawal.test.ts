import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp } from 'firebase/app';
import { Timestamp, terminate } from 'firebase/firestore';
import { skeletonHash, type TypingPlan } from '../../../engine/ts/src/index';
import { googleMember, initializeDataFirebase, type OutboundAction } from '../../src/data';
import { google, seedDocuments } from '../emulator/seed';
import readingKinds from '../emulator/reading-kinds.json';

describe('authentic Revision 6.1 withdrawal compatibility — isolated emulator only', () => {
  // Exact bytes from 74165e7b0f956fe738a3a28ff0460be721b52949:firebase/firestore.rules.
  const rules = readFileSync(new URL('./firestore-6.1.rules', import.meta.url));
  const events: OutboundAction[] = [];
  const first = initializeDataFirebase({ persistentCache: false, appName: 'legacy-withdrawal-first', onOutbound: event => events.push(event) });
  const second = initializeDataFirebase({ persistentCache: false, appName: 'legacy-withdrawal-second' });
  const anchors = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
  const typing: TypingPlan = { version: 'TYPING-A', direction: 'debit', moneyProfile: 'NGN_DOT', slots: ['amount', 'counterparty', 'balance'] };
  let hash: string;

  beforeAll(async () => {
    expect(createHash('sha256').update(rules).digest('hex')).toBe('d0da3268aef374ec4d8bb2f0b4304d130ba34e580ffb3576f0f023f85735ee2f');
    expect(process.env.FIRESTORE_EMULATOR_HOST).toBe('127.0.0.1:8080');
    expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBe('127.0.0.1:9099');
    const coverage = await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web:ruleCoverage');
    expect(coverage.ok).toBe(true);
    const active = await coverage.json() as { rules: { files: { content: string }[] } };
    expect(active.rules.files).toHaveLength(1);
    expect(createHash('sha256').update(active.rules.files[0].content).digest('hex')).toBe('d0da3268aef374ec4d8bb2f0b4304d130ba34e580ffb3576f0f023f85735ee2f');
    const cleared = await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web/databases/(default)/documents', { method: 'DELETE' });
    expect(cleared.ok).toBe(true);
    await Promise.all([google(first.auth, 'legacy-withdrawal-first'), google(second.auth, 'legacy-withdrawal-second')]);
    await seedDocuments({
      'settings/security': { version: 'security-a', writesEnabled: true },
      'settings/contracts': { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en', 'ha', 'sw', 'hi', 'fr'], modelKey: 'fixture-model', verifiedSenderNames: {}, readingKinds },
    });
    hash = await skeletonHash(anchors);
    await first.client.startTemplate({ hash, source: 'listener', onDeviceAudit: true });
    await second.client.commitTemplate({ hash, source: 'listener', anchors, onDeviceAudit: true });
    await first.client.castTypeVote(hash, typing);
    await second.client.castTypeVote(hash, typing);
    expect(await second.client.getTemplate(hash, 'server')).toMatchObject({ trusted: true, teacherCount: 2 });
    events.length = 0;
  });

  afterAll(async () => { await Promise.all([first, second].map(async runtime => { await terminate(runtime.db); await deleteApp(runtime.app); })); });

  it('uses the real denied marker probe and two uncharged writes when withdrawing the second-to-last teacher', async () => {
    await expect(first.client.getRetirementMarker(hash)).rejects.toMatchObject({ code: 'permission-denied' });
    const before = await first.client.getOwnUsage();
    const secondBefore = await second.client.getOwnUsage();
    const member = await googleMember('legacy-withdrawal-first');
    await first.client.withdrawTeacher(hash);

    const writes = events.filter((event): event is Extract<OutboundAction, { phase: 'write' }> => event.phase === 'write');
    expect(writes).toHaveLength(1);
    expect(writes[0].operations.map(operation => operation.path)).toEqual([`templates/${hash}`, `templates/${hash}/teachers/${member}`]);
    expect(writes[0].operations[0].data).toMatchObject({ trusted: false, teacherCount: 1 });
    const parent = (await second.client.getTemplate(hash, 'server'))!;
    expect(parent).toMatchObject({ trusted: false, teacherCount: 1 });
    expect(Object.values(parent.typeSupport!)).toEqual([1]);
    expect(await first.client.getOwnTeacher(hash)).toMatchObject({ withdrawn: true, withdrawnAt: expect.any(Timestamp) });
    expect(await first.client.getOwnUsage()).toEqual(before);
    expect(await second.client.getOwnUsage()).toEqual(secondBefore);
    await expect(second.client.getRetirementMarker(hash)).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
