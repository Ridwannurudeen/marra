import { describe, expect, it } from 'vitest';
import { readingDigest, serialize, skeletonHash, type Reading, type ReadingContext, type TypingPlan } from '../../../engine/ts/src/index';
import { accountTag, googleMember, senderPair, composeBlind, composeCommit, composeLock, composeProposal, composeReveal, composeSenderVote, composeTypeVote, composeWithdrawal, usageOperation, wireTyping, type ConfirmedDocument, type ProtocolState, type TeacherDocument, type TemplateDocument } from '../../src/data/protocol';
import { composePractice, createPracticeSession, validateClosedAnchors } from '../../src/data/practice';
import { CLOSED_SPELLINGS } from '../../src/data/closed-spellings';
import { proofSheet } from '../../src/data/proof';
import { buildStructure } from '../../../engine/ts/src/index';
import { PUBLIC_SAMPLE_SETS } from '../../src/data/public-samples';
const anchors = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
const hash = await skeletonHash(anchors);
const plan: TypingPlan = { version: 'TYPING-A', direction: 'debit', moneyProfile: 'NGN_DOT', slots: ['amount', 'counterparty', 'balance'] };
const typing = await wireTyping(plan);
const now = { serverTimestamp: true };
const parent: TemplateDocument = { revealed: true, teacherCount: 2, trusted: true, anchors, canonical: serialize(anchors), typeSupport: { [typing.digest]: 2 }, typing, senderSupport: {}, senderPlans: {} };
const teacher: TeacherDocument = { hash, source: 'listener', auditVersion: 'audit-a', createdAt: 'earlier', withdrawn: false, withdrawnAt: null, typeVote: typing, senderVote: null };
const salt = '000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F';
const member = await googleMember('synthetic-teacher-b');
const state = (changes: Partial<ProtocolState> = {}): ProtocolState => ({ uid: member, tagSalt: salt, now, used: 4, parent, teacher, ...changes });
const context: ReadingContext = { model: { key: 'fixture-model', modelVersion: 'fixture-v-one', enabled: true, temperatureZeroVerified: true, requestedTemperature: 0 } };
const reading: Reading = { version: 'READING-A', hash, typingDigest: typing.digest, promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', modelKey: 'fixture-model', modelVersion: 'fixture-v-one', temperature: 0, kind: 'debit', effect: 'debit', feeMode: 'none', tariffId: 'none', tariffPage: 0, steps: [{ phrase: 'money-left', slot: 'amount' }, { phrase: 'party-private', slot: 'counterparty' }, { phrase: 'balance-private', slot: 'balance' }] };
const digest = await readingDigest(reading, plan, context);
const proposerTag = await accountTag(hash, await googleMember('synthetic-teacher-a'), salt);
const tag = await accountTag(hash, member, salt);
const record: ConfirmedDocument = { status: 'confirmed', digest, proposerTag, createdAt: 'proposal-time', canonical: 'fixture', payload: reading, confirmation: { accountTag: tag, digest, promptVersion: 'explain-a', modelKey: 'fixture-model', modelVersion: 'fixture-v-one', temperature: 0, confirmedAt: now } };
describe('SPEC-firestore write composition', () => {
  it.each(['on_device', 'in_cloud'] as const)('keeps public-library %s provenance through separate-account reveal', async inferenceSource => {
    const set = PUBLIC_SAMPLE_SETS[0], provenance = { sampleSetId: 'zunvella-credit' as const, inferenceSource };
    const a = buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors, h = await skeletonHash(a);
    const first = await composeCommit(h, 'public-library', a, false, state({ parent: null, teacher: null }), undefined, false, provenance);
    expect(first[0].data).toEqual({ revealed: false, teacherCount: 1, trusted: false });
    expect(first[1].data).toMatchObject({ source: 'public-library', onDeviceAudit: false, ...provenance, canonical: serialize(a), anchors: a });
    const second = await composeCommit(h, 'public-library', a, false, state({ uid: await googleMember('separate-public-account'),
      parent: first[0].data as unknown as TemplateDocument, teacher: null }), undefined, false, provenance);
    expect(second[0].data).toMatchObject({ revealed: true, teacherCount: 2, trusted: true, canonical: serialize(a), anchors: a,
      typing: null, typeSupport: {}, senderSupport: {}, senderPlans: {} });
    await expect(composeCommit(h, 'public-library', a, false, state({ parent: first[0].data as unknown as TemplateDocument,
      teacher: first[1].data as unknown as TeacherDocument }), undefined, false, provenance)).rejects.toThrow('already');
    await expect(composeCommit(h, 'public-library', a, true, state({ parent: null, teacher: null }), undefined, false, provenance)).rejects.toThrow('provenance');
    await expect(composeCommit(h, 'public-library', a, false, state({ parent: second[0].data as unknown as TemplateDocument, teacher: null }), undefined, false, provenance)).rejects.toThrow('unrevealed');
  });
  it('rejects public provenance on any other preimage, declared hash, source or sample ID', async () => {
    const provenance = { sampleSetId: 'zunvella-credit' as const, inferenceSource: 'in_cloud' as const };
    const empty = state({ parent: null, teacher: null });
    await expect(composeCommit(hash, 'public-library', anchors, false, empty, undefined, false, provenance)).rejects.toThrow('preimage');
    await expect(composeCommit(hash, 'public-library', anchors, false, empty)).rejects.toThrow('provenance');
    await expect(composeCommit(hash, 'paste', anchors, true, empty, undefined, false, provenance)).rejects.toThrow('source');
    await expect(composeCommit(hash, 'public-library', anchors, false, empty, undefined, false,
      { ...provenance, sampleSetId: 'zunvella-debit' } as unknown as typeof provenance)).rejects.toThrow('provenance');
  });
  it('first commitment contains no skeleton, sender, type or extracted values', async () => {
    const operations = await composeCommit(hash, 'listener', anchors, true, state({ parent: null, teacher: null, used: 0 }));
    expect(operations).toHaveLength(3);
    expect(operations[0].data).toEqual({ revealed: false, teacherCount: 1, trusted: false });
    expect(JSON.stringify(operations)).not.toContain('Kite Bank');
    expect(operations[1].data).toEqual({ ...teacher, createdAt: now, typeVote: null });
    expect(operations[2].data).toEqual({ used: 1, updatedAt: now, action: 'commit', target: operations[1].path, tagSalt: salt });
  });
  it('paste cannot start a production template', async () => {
    await expect(composeCommit(hash, 'paste', anchors, true, state({ parent: null, teacher: null }))).rejects.toThrow('paste');
  });
  it('rejects an unaudited contribution', async () => {
    await expect(composeCommit(hash, 'listener', anchors, false, state({ parent: null, teacher: null }))).rejects.toThrow('audit');
  });
  it('keeps second commitment, reveal and usage in one three-write composition', async () => {
    const operations = await composeCommit(hash, 'paste', anchors, true, state({ parent: { revealed: false, teacherCount: 1, trusted: false }, teacher: null }));
    expect(operations).toHaveLength(3);
    expect(operations[0].data).toEqual({ ...parent, typeSupport: {}, typing: null });
    expect(operations[1].data.source).toBe('paste');
  });
  it('rejects hash-only second commitment', async () => {
    await expect(composeCommit(hash, 'paste', undefined, true, state({ parent: { revealed: false, teacherCount: 1, trusted: false }, teacher: null }))).rejects.toThrow('preimage');
  });
  it('rejects a different preimage at reveal', async () => {
    await expect(composeCommit('A'.repeat(64), 'paste', anchors, true, state({ parent: { revealed: false, teacherCount: 1, trusted: false }, teacher: null }))).rejects.toThrow('match');
  });
  it('restarts zero-count unrevealed commitment without text', async () => {
    const operations = await composeCommit(hash, 'listener', anchors, true, state({ parent: { revealed: false, teacherCount: 0, trusted: false }, teacher: null }));
    expect(operations[0].data).toEqual({ revealed: false, teacherCount: 1, trusted: false });
  });
  it('later membership preserves all payload and ballots', async () => {
    const operations = await composeCommit(hash, 'paste', undefined, true, state({ teacher: null }));
    expect(operations[0].data).toEqual({ ...parent, teacherCount: 3 });
  });
  it('does not allow withdrawn accounts to rejoin', async () => {
    await expect(composeCommit(hash, 'listener', anchors, true, state({ teacher: { ...teacher, withdrawn: true } }))).rejects.toThrow('already');
  });
  it('second type ballot atomically locks its exact digest', async () => {
    const operations = await composeTypeVote(hash, plan, state({ parent: { ...parent, typing: null, typeSupport: { [typing.digest]: 1 } }, teacher: { ...teacher, typeVote: null } }));
    expect(operations[0].data.typing).toEqual(typing);
    expect(operations[0].data.typeSupport).toEqual({ [typing.digest]: 2 });
    expect(operations[2].data.action).toBe('type');
  });
  it('type ballots are immutable', async () => { await expect(composeTypeVote(hash, plan, state())).rejects.toThrow('immutable'); });
  it('standalone lock has parent plus usage only', () => {
    const operations = composeLock(hash, state({ parent: { ...parent, typing: null } }));
    expect(operations).toHaveLength(2); expect(operations[1].data.action).toBe('lock');
  });
  it('preserves an existing locked typing under a new ballot', async () => {
    const operations = await composeTypeVote(hash, plan, state({ teacher: { ...teacher, typeVote: null } }));
    expect(operations[0].data.typing).toEqual(typing);
  });
  it('withdrawal removes last sender plan and own type support without quota', async () => {
    const key = 'app:com.kite.bank'; const pair = await senderPair(key, digest); const senderPlan = { readingDigest: digest, typingDigest: typing.digest, kind: reading.kind, effect: reading.effect, feeMode: reading.feeMode };
    const operations = await composeWithdrawal(hash, state({ parent: { ...parent, senderSupport: { [pair]: 1 }, senderPlans: { [pair]: senderPlan } }, teacher: { ...teacher, senderVote: { key, plan: senderPlan } } }));
    expect(operations).toHaveLength(2);
    expect(operations[0].data).toMatchObject({ teacherCount: 1, trusted: false, typeSupport: { [typing.digest]: 1 }, senderSupport: {}, senderPlans: {} });
    expect(operations[1].data).toMatchObject({ withdrawn: true, withdrawnAt: now });
  });
  it('withdrawal remains available at quota 256', async () => { expect(await composeWithdrawal(hash, state({ used: 256 }))).toHaveLength(2); });
  it('rejects repeated withdrawal', async () => { await expect(composeWithdrawal(hash, state({ teacher: { ...teacher, withdrawn: true } }))).rejects.toThrow('active'); });
  it('sender ballot is pinned to confirmed digest and requires listener source', async () => {
    const senderPlan = { readingDigest: digest, typingDigest: typing.digest, kind: reading.kind, effect: reading.effect, feeMode: reading.feeMode };
    expect((await composeSenderVote(hash, 'app:com.kite.bank', senderPlan, record, state()))[0].data.senderPlans).toEqual({ [await senderPair('app:com.kite.bank', digest)]: senderPlan });
    await expect(composeSenderVote(hash, 'app:com.kite.bank', senderPlan, record, state({ teacher: { ...teacher, source: 'paste' } }))).rejects.toThrow('Listener');
    await expect(composeSenderVote(hash, 'app:com.kite.bank', senderPlan, record, state({ teacher: { ...teacher, source: 'public-library', onDeviceAudit: false, inferenceSource: 'in_cloud' } }))).rejects.toThrow('Listener');
  });
  it('rejects extra sender-plan fields before they can reach the outbound boundary', async () => {
    const senderPlan = { readingDigest: digest, typingDigest: typing.digest, kind: reading.kind, effect: reading.effect, feeMode: reading.feeMode, privateNote: 'synthetic-canary' };
    await expect(composeSenderVote(hash, 'app:com.kite.bank', senderPlan, record, state())).rejects.toThrow('Sender plan');
  });
  it('proposal releases only digest and public tag, never payload', async () => {
    const operations = await composeProposal(hash, reading, context, state());
    expect(Object.keys(operations[0].data).sort()).toEqual(['confirmation', 'createdAt', 'digest', 'proposerTag', 'status']);
    expect(operations[1].data).toEqual({ createdAt: now });
    expect(operations[2].data.target).toBe(operations[0].path);
    expect(JSON.stringify(operations)).not.toContain('fixture-model');
  });
  it('blind commitment is separately charged and has no proposer selection', async () => {
    const operations = await composeBlind(hash, reading, context, state());
    expect(operations).toHaveLength(2);
    expect(operations[0].data).toEqual({ digest, accountTag: tag, createdAt: now });
    expect(operations[1].data.action).toBe('reading-blind');
  });
  it('reveal copies public tag timestamp and exposes two pseudonymous accounts', async () => {
    const operations = await composeReveal(hash, proposerTag, 'proposal-time', { digest, accountTag: tag }, reading, context, state());
    expect(operations[0].data.createdAt).toBe('proposal-time');
    expect(operations[0].data.proposerTag).toBe(proposerTag);
    expect(operations[0].data.confirmation).toMatchObject({ accountTag: tag, digest, confirmedAt: now });
    expect(operations[1].data.action).toBe('reading-confirm');
  });
  it.each([null, { digest: 'A'.repeat(64), accountTag: tag }])('reveal rejects absent or mismatching blind %j', async blind => {
    await expect(composeReveal(hash, proposerTag, 'proposal-time', blind, reading, context, state())).rejects.toThrow('blind');
  });
  it('same account cannot reveal its own reading', async () => {
    await expect(composeReveal(hash, tag, 'proposal-time', { digest, accountTag: tag }, reading, context, state())).rejects.toThrow('independent');
  });
  it('revoked type support blocks reading proposal', async () => {
    await expect(composeProposal(hash, reading, context, state({ parent: { ...parent, typeSupport: { [typing.digest]: 1 } } }))).rejects.toThrow('ready');
  });
  it('budgets are monotonic and target/action bound', () => {
    expect(usageOperation(member, 255, 'lock', `templates/${hash}`, now, salt).data.used).toBe(256);
    expect(() => usageOperation(member, 256, 'lock', `templates/${hash}`, now, salt)).toThrow('budget');
  });
});
describe('R77 practice shape and closed vocabulary', () => {
  const practiceAnchors = ['Marra Practice Bank debit ', ' balance ', ' end'];
  it('uses exact creator-free shape and isolated usage target', async () => {
    const operations = await composePractice('a'.repeat(22), practiceAnchors, state());
    expect(Object.keys(operations[1].data).sort()).toEqual(['anchors', 'canonical', 'createdAt', 'practice']);
    expect(operations[0].path).toMatch(/^practice\//);
    expect(operations[0].data).toEqual({ ownerMember: member });
    expect(operations[2].data.action).toBe('practice');
    expect(operations[2].data.target).toBe(operations[1].path);
  });
  it('pins all 397 exact word spellings', () => { expect(CLOSED_SPELLINGS.size).toBe(397); });
  it.each(['dEbIt', 'Unlisted', 'Private'])('rejects non-public literal %s', word => {
    expect(() => validateClosedAnchors([`Marra Practice Bank ${word} `, ' balance ', ' end'], ['Marra Practice Bank'])).toThrow('vocabulary');
  });
  it('rejects an invented unapproved bank prefix', async () => { await expect(composePractice('a'.repeat(22), ['Other Bank debit ', ' balance ', ' end'], state())).rejects.toThrow('prefix'); });
  it('rejects session traversal', async () => { await expect(composePractice('../other', practiceAnchors, state())).rejects.toThrow('session'); });
  it('creates 128-bit URL-safe sessions', () => { expect(createPracticeSession()).toMatch(/^[A-Za-z0-9_-]{22}$/); });
});
describe('proof privacy', () => {
  it('uses data-derived account tags and admits source evidence is absent', () => {
    const proof = proofSheet(hash, parent, [record]);
    expect(proof.readings[0].accounts).toEqual([proposerTag, tag]);
    expect(proof.readings[0].inferenceSource).toBeNull();
    expect(proof.teacherTrail).toBeNull();
    expect(JSON.stringify(proof)).not.toContain('synthetic-teacher');
  });
});

describe('Revision 6 first-lock majority and field updates', () => {
  it.each([4, 5, 6])('two votes cannot lock among %i teachers', async teacherCount => {
    const operations = await composeTypeVote(hash, plan, state({ parent: { ...parent, teacherCount, typing: null, typeSupport: { [typing.digest]: 1 } }, teacher: { ...teacher, typeVote: null } }));
    expect(operations[0].data.typing).toBeNull();
    expect(() => composeLock(hash, state({ parent: { ...parent, teacherCount, typing: null } }))).toThrow('lock');
  });
  it('three of five lock and later readiness does not demand a majority', async () => {
    const operations = await composeTypeVote(hash, plan, state({ parent: { ...parent, teacherCount: 5, typing: null }, teacher: { ...teacher, typeVote: null } }));
    expect(operations[0].data.typing).toEqual(typing);
    await expect(composeProposal(hash, reading, context, state({ parent: { ...parent, teacherCount: 10 } }))).resolves.toHaveLength(3);
  });
  it('later membership only updates count, preserving support representations', async () => {
    const operations = await composeCommit(hash, 'listener', undefined, true, state({ teacher: null }));
    expect(operations[0].fieldUpdates).toEqual([{ path: ['teacherCount'], value: 3 }]);
  });
});

describe('hashed sender-pair lifecycle and numeric boundaries', () => {
  const key = 'app:com.kite.bank';
  const senderPlan = { readingDigest: digest, typingDigest: typing.digest, kind: reading.kind, effect: reading.effect, feeMode: reading.feeMode };
  it('preserves rival pairs and only removes the withdrawing member exact pair', async () => {
    const pair = await senderPair(key, digest);
    const rival = await senderPair(key, 'A'.repeat(64));
    const rivalPlan = { ...senderPlan, readingDigest: 'A'.repeat(64) };
    const old = { ...parent, senderSupport: { [rival]: 2 }, senderPlans: { [rival]: rivalPlan } };
    const vote = await composeSenderVote(hash, key, senderPlan, record, state({ parent: old }));
    expect(vote[0].data.senderSupport).toEqual({ [rival]: 2, [pair]: 1 });
    expect(vote[0].fieldUpdates).toEqual([{ path: ['senderSupport', pair], value: 1 }, { path: ['senderPlans', pair], value: senderPlan }]);
    expect(JSON.stringify(vote[0])).not.toContain(key);
    const withdrawal = await composeWithdrawal(hash, state({ parent: vote[0].data as unknown as TemplateDocument, teacher: vote[1].data as unknown as TeacherDocument }));
    expect(withdrawal[0].data.senderSupport).toEqual({ [rival]: 2 });
    expect(withdrawal[0].data.senderPlans).toEqual({ [rival]: rivalPlan });
    expect(withdrawal[0].fieldUpdates).toContainEqual({ path: ['senderPlans', pair], value: undefined });
    expect(withdrawal[0].fieldUpdates!.some(field => field.path.includes(rival))).toBe(false);
  });
  it('retains a sender plan when withdrawal takes support two to one', async () => {
    const pair = await senderPair(key, digest);
    const operations = await composeWithdrawal(hash, state({ parent: { ...parent, senderSupport: { [pair]: 2 }, senderPlans: { [pair]: senderPlan } }, teacher: { ...teacher, senderVote: { key, plan: senderPlan } } }));
    expect(operations[0].data.senderSupport).toEqual({ [pair]: 1 });
    expect(operations[0].data.senderPlans).toEqual({ [pair]: senderPlan });
  });
  it('reads integral support doubles as integer counts and writes the increment as an integer', async () => {
    const operations = await composeTypeVote(hash, plan, state({ parent: { ...parent, typing: null, typeSupport: { [typing.digest]: 1.0 } }, teacher: { ...teacher, typeVote: null } }));
    expect(operations[0].data.typeSupport).toEqual({ [typing.digest]: 2 });
    expect(Number.isInteger((operations[0].data.typeSupport as Record<string, number>)[typing.digest])).toBe(true);
  });
  it('rejects fractional support rather than writing fractional increments', async () => {
    await expect(composeTypeVote(hash, plan, state({ parent: { ...parent, typeSupport: { [typing.digest]: 1.5 } }, teacher: { ...teacher, typeVote: null } }))).rejects.toThrow('support');
  });
  it('rejects a negative-zero tariff page before a confirmed payload can be published', async () => {
    await expect(composeReveal(hash, proposerTag, 'proposal-time', { digest, accountTag: tag }, { ...reading, tariffPage: -0 }, context, state())).rejects.toThrow('Integer zero tariff page');
  });
  it('rejects negative-zero model temperature before publication', async () => {
    await expect(composeProposal(hash, { ...reading, temperature: -0 }, context, state())).rejects.toThrow('Integer zero');
  });
});
