import { describe, expect, it, vi } from 'vitest';
import { serialize, skeletonHash, typingDigest, type PreparedTeaching, type TypingPlan } from '../../../engine/ts/src/index';
import { googleMember, composeCommit, composeTypeVote, type Operation, type ProtocolState, type TeacherDocument, type TemplateDocument } from '../../src/data/protocol';
import { TemplateRetiredError } from '../../src/data/errors';
import type { ContributionReceipt, DataClient } from '../../src/data';
import { preparePublicLibraryContribution, prepareTeacherContribution } from '../../src/teacher/contribution';
import { buildStructure } from '../../../engine/ts/src/index';
import { PUBLIC_SAMPLE_SETS } from '../../src/data/public-samples';
import type { PublicTeachingResult } from '../../src/teacher/public';
import type { TeachingService } from '../../src/teacher/teaching';
const anchors = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
const typing: TypingPlan = { version: 'TYPING-A', direction: 'debit', moneyProfile: 'NGN_DOT', slots: ['amount','counterparty','balance'] };
const prepared: PreparedTeaching = { anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors), typing, typingDigest: await typingDigest(typing) };
const member = await googleMember('synthetic-paste-teacher');
const tagSalt = '000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F';
function fixture(initialParent: TemplateDocument | null = { revealed: false, trusted: false, teacherCount: 1 }) {
  let parent = initialParent;
  let teacher: TeacherDocument | null = null;
  const disclosures: Operation[][] = [];
  const disclosure = vi.fn(async (operations: Operation[]) => { disclosures.push(operations); });
  const state = (): ProtocolState => ({ uid: member, tagSalt, now: 'server-time', used: 0, parent, teacher });
  function apply(operations: Operation[]) {
    parent = operations[0].data as unknown as TemplateDocument;
    teacher = operations[1].data as unknown as TeacherDocument;
    return { parent, teacher };
  }
  const client = {
    inspectContribution: vi.fn(async (): Promise<Awaited<ReturnType<DataClient['inspectContribution']>>> => ({ parent, teacher })),
    commitTemplate: vi.fn(async (input: Parameters<DataClient['commitTemplate']>[0]): Promise<ContributionReceipt> => {
      const operations = await composeCommit(input.hash,input.source,input.anchors,input.onDeviceAudit,state(),undefined,input.startQuorum,
        input.source === 'public-library' ? { sampleSetId: input.sampleSetId, inferenceSource: input.inferenceSource } : undefined);
      await disclosure(operations); return apply(operations);
    }),
    castTypeVote: vi.fn(async (hash: string, plan: TypingPlan) => {
      const operations = await composeTypeVote(hash,plan,state());
      await disclosure(operations); return apply(operations);
    }),
  };
  const result: Awaited<ReturnType<TeachingService['preparePublic']>> = { prepared: { ...structuredClone(prepared), source: 'paste', observedSource: false }, inferenceSource: 'on_device', commitDisclosure: { hash: prepared.hash }, canaries: ['synthetic-alert', 'Ada', '10'], copiedValueCount: 12 };
  const service = { preparePublic: vi.fn(async () => result) };
  return { client, service, result, disclosure, disclosures, state, setTeacher(value: TeacherDocument) { teacher = value; }, setParent(value: TemplateDocument) { parent = value; } };
}
describe('explicit teacher contribution flow', () => {
  async function publicFixture(origin: 'on_device' | 'in_cloud' = 'in_cloud') {
    const flow = fixture(null), set = PUBLIC_SAMPLE_SETS[0];
    const publicAnchors = buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors;
    const publicTyping: TypingPlan = { version: 'TYPING-A', direction: 'credit', moneyProfile: 'NGN_DOT', slots: publicAnchors.slice(1).map(() => 'other') };
    const hash = await skeletonHash(publicAnchors);
    const result: PublicTeachingResult = { prepared: { anchors: publicAnchors, canonical: serialize(publicAnchors), hash,
      typing: publicTyping, typingDigest: await typingDigest(publicTyping), source: 'paste', observedSource: false },
      inferenceSource: origin, commitDisclosure: { hash }, calls: [{ prompt: 'public-fixture', inferenceSource: origin }],
      canaries: set.samples.map(sample => sample.text), copiedValueCount: 4 };
    const teacher = { prepare: vi.fn(async () => result) };
    return { flow, result, teacher, set };
  }
  it.each(['on_device', 'in_cloud'] as const)('contributes only the selected library draft with honest %s provenance', async origin => {
    const { flow, result, teacher, set } = await publicFixture(origin);
    const review = await preparePublicLibraryContribution(flow.client, teacher, set.id);
    expect(teacher.prepare).toHaveBeenCalledWith(set.id, undefined);
    expect(review.inferenceSource).toBe(origin);
    expect(await review.inspect()).toMatchObject({ phase: 'missing', canCommit: true, canVote: false });
    await expect(review.commit()).resolves.toMatchObject({ count: 1, canCommit: false, canVote: false });
    expect(flow.client.commitTemplate).toHaveBeenCalledWith({ hash: result.prepared.hash, anchors: result.prepared.anchors,
      source: 'public-library', onDeviceAudit: false, sampleSetId: set.id, inferenceSource: origin, canaries: result.canaries });
    expect(flow.state().teacher).toMatchObject({ source: 'public-library', onDeviceAudit: false, inferenceSource: origin,
      canonical: result.prepared.canonical, anchors: result.prepared.anchors });
    await expect(review.commit()).rejects.toThrow('repeat');
    await expect(review.vote()).rejects.toThrow('revealed');
  });
  it.each(['', 'private pasted alert', 'zunvella-debit'])('rejects non-vetted selection %s before drafting', async id => {
    const { flow, teacher } = await publicFixture();
    await expect(preparePublicLibraryContribution(flow.client, teacher, id)).rejects.toMatchObject({ validationCheck: 'public-library-id' });
    expect(teacher.prepare).not.toHaveBeenCalled();
    expect(flow.client.inspectContribution).not.toHaveBeenCalled();
  });
  it('rejects private content relabelled as a public-library result', async () => {
    const { flow, teacher, result } = await publicFixture();
    result.prepared = { ...structuredClone(prepared), source: 'paste', observedSource: false };
    result.commitDisclosure.hash = prepared.hash;
    await expect(preparePublicLibraryContribution(flow.client, teacher, 'zunvella-credit')).rejects.toThrow('response');
    expect(flow.client.inspectContribution).not.toHaveBeenCalled();
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
  });
  it('records mixed calls as cloud and rejects an on-device claim for them', async () => {
    const { flow, teacher, result } = await publicFixture();
    Object.assign(result, { calls: [...result.calls, { prompt: 'public-device-fixture', inferenceSource: 'on_device' }] });
    expect((await preparePublicLibraryContribution(flow.client, teacher, 'zunvella-credit')).inferenceSource).toBe('in_cloud');
    result.inferenceSource = 'on_device';
    await expect(preparePublicLibraryContribution(flow.client, teacher, 'zunvella-credit')).rejects.toThrow('source');
  });
  it('cancels a public draft before any contribution becomes available', async () => {
    const { flow, teacher } = await publicFixture(), controller = new AbortController();
    controller.abort();
    await expect(preparePublicLibraryContribution(flow.client, teacher, 'zunvella-credit', controller.signal)).rejects.toThrow('cancelled');
    expect(teacher.prepare).not.toHaveBeenCalled();
  });
  it('refuses a cloud-drafted template without claiming an on-device audit or sending a contribution', async () => {
    const flow = fixture();
    Object.assign(flow.result, { inferenceSource: 'in_cloud' });
    await expect(prepareTeacherContribution(flow.client, flow.service, [], prepared.hash)).rejects.toMatchObject({
      reason: 'source', inferenceSource: 'in_cloud',
    });
    expect(flow.client.inspectContribution).not.toHaveBeenCalled();
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
  });
  it('refuses a missing selected commitment before starting the teacher', async () => {
    const flow = fixture();
    await expect(prepareTeacherContribution(flow.client, flow.service, [], '')).rejects.toMatchObject({
      reason: 'source', stage: 'SOURCE', validationCheck: 'existing-hash',
    });
    expect(flow.service.preparePublic).not.toHaveBeenCalled();
  });
  it('rejects a preparation for a different selected commitment', async () => {
    const flow = fixture();
    await expect(prepareTeacherContribution(flow.client, flow.service, [], 'A'.repeat(64))).rejects.toThrow('response');
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
  });
  it('prepares only through the service, retaining paste metadata and no invented listener', async () => {
    const flow = fixture(), signal = new AbortController().signal;
    const review = await prepareTeacherContribution(flow.client, flow.service, ['synthetic-alert'], prepared.hash, signal);
    expect(flow.service.preparePublic).toHaveBeenCalledWith({ samples: ['synthetic-alert'], source: { kind: 'paste' }, verifiedSenderNames: [], remoteBlocked: false, existingHash: prepared.hash }, signal);
    expect(review.prepared.hash).toBe(prepared.hash);
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
  });
  it('awaits actual composition disclosure before committing, then requires a separate vote action', async () => {
    const flow = fixture();
    let accept: (() => void) | undefined;
    flow.disclosure.mockImplementationOnce(() => new Promise<void>(resolve => { accept = resolve; }));
    const review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    const committing = review.commit();
    await vi.waitFor(() => expect(accept).toBeTypeOf('function'));
    expect(flow.state().parent!.revealed).toBe(false);
    accept!();
    expect(await committing).toMatchObject({ phase: 'committed', canVote: true, count: 2 });
    expect(flow.client.commitTemplate).toHaveBeenCalledWith({ hash: prepared.hash, source: 'paste', anchors, onDeviceAudit: true, canaries: ['synthetic-alert', 'Ada', '10'] });
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
    expect(await review.vote()).toMatchObject({ phase: 'voted', canVote: false });
    expect(flow.client.castTypeVote).toHaveBeenCalledWith(prepared.hash, typing);
    expect(flow.disclosure).toHaveBeenCalledTimes(2);
  });
  it('cancelled disclosure leaves commitment and ballots untouched and permits retry', async () => {
    const flow = fixture(); flow.disclosure.mockRejectedValueOnce(new Error('Declined outbound action'));
    const review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await expect(review.commit()).rejects.toThrow('Declined');
    expect(await review.inspect()).toMatchObject({ canCommit: true, canVote: false, count: 1 });
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
    await expect(review.commit()).resolves.toMatchObject({ count: 2 });
  });
  it('blocks first-paste creation and never casts a premature type ballot', async () => {
    const flow = fixture(null), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    expect(await review.inspect()).toMatchObject({ phase: 'missing', canCommit: false });
    await expect(review.commit()).rejects.toThrow('paste');
    await expect(review.vote()).rejects.toThrow('revealed');
    expect(flow.client.commitTemplate).not.toHaveBeenCalled(); expect(flow.client.castTypeVote).not.toHaveBeenCalled();
  });
  it('allows a known client-retired template to be joined without inventing a readable parent or count', async () => {
    const flow = fixture(null), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    flow.client.inspectContribution.mockResolvedValue({ parent: null, teacher: null, retirement: 'unreadable' });
    expect(await review.inspect()).toEqual({ phase: 'retired', count: null, canCommit: true, canVote: false });
    await expect(review.vote()).rejects.toThrow('revealed');
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
  });
  it('reports a Rules-confirmed retirement join from its receipt without another lookup', async () => {
    const flow = fixture(null), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    const operations = await composeCommit(prepared.hash, 'paste', anchors, true, { ...flow.state(), parent: { revealed: false, trusted: false, teacherCount: 1 } });
    const teacher = operations[1].data as unknown as TeacherDocument;
    flow.client.inspectContribution.mockResolvedValueOnce({ parent: null, teacher: null, retirement: 'unreadable' });
    flow.client.inspectContribution.mockRejectedValueOnce(new Error('Declined post-write lookup'));
    flow.client.commitTemplate.mockResolvedValueOnce({ parent: null, teacher, retirement: 'joined' });
    await expect(review.commit()).resolves.toEqual({ phase: 'committed', count: 2, canCommit: false, canVote: true });
    expect(flow.client.commitTemplate).toHaveBeenCalledWith({ hash: prepared.hash, source: 'paste', anchors, onDeviceAudit: true, canaries: ['synthetic-alert', 'Ada', '10'] });
    expect(flow.client.inspectContribution).toHaveBeenCalledTimes(1);
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
  });
  it('starts a retired quorum only through the explicit action and uses the supported receipt without another lookup', async () => {
    const flow = fixture(null), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    const operations = await composeCommit(prepared.hash, 'paste', anchors, true, { ...flow.state(), parent: { revealed: false, trusted: false, teacherCount: 1 } });
    const teacher = operations[1].data as unknown as TeacherDocument;
    flow.client.inspectContribution.mockResolvedValueOnce({ parent: null, teacher: null, retirement: 'unreadable' });
    flow.client.inspectContribution.mockRejectedValueOnce(new Error('Declined post-write lookup'));
    flow.client.commitTemplate.mockResolvedValueOnce({ parent: null, teacher, retirement: 'supported' });
    await expect(review.commit(true)).resolves.toEqual({ phase: 'committed', count: 1, canCommit: false, canVote: true });
    expect(flow.client.commitTemplate).toHaveBeenCalledWith({ hash: prepared.hash, source: 'paste', anchors, onDeviceAudit: true, canaries: ['synthetic-alert', 'Ada', '10'], startQuorum: true });
    expect(flow.client.inspectContribution).toHaveBeenCalledTimes(1);
    expect(flow.client.castTypeVote).not.toHaveBeenCalled();
  });
  it('refuses the start-quorum action outside the retired state without changing the ordinary join', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await expect(review.commit(true)).rejects.toThrow('retired');
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
    await expect(review.commit()).resolves.toMatchObject({ phase: 'committed', count: 2 });
    expect(flow.client.commitTemplate).toHaveBeenCalledWith({ hash: prepared.hash, source: 'paste', anchors, onDeviceAudit: true, canaries: ['synthetic-alert', 'Ada', '10'] });
  });
  it('never retries a denied retirement join as a start-quorum action', async () => {
    const flow = fixture(null), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    flow.client.inspectContribution.mockResolvedValue({ parent: null, teacher: null, retirement: 'unreadable' });
    const denied = Object.assign(new Error('Denied join'), { code: 'permission-denied' });
    flow.client.commitTemplate.mockRejectedValue(denied);
    await expect(review.commit()).rejects.toBe(denied);
    expect(flow.client.commitTemplate).toHaveBeenCalledOnce();
    expect(flow.client.commitTemplate).toHaveBeenCalledWith({ hash: prepared.hash, source: 'paste', anchors, onDeviceAudit: true, canaries: ['synthetic-alert', 'Ada', '10'] });
  });
  it.each([false, true])('keeps existing retired membership ineligible when withdrawn is %s', async withdrawn => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await review.commit();
    flow.client.commitTemplate.mockClear();
    flow.client.inspectContribution.mockResolvedValue({ parent: null, teacher: { ...flow.state().teacher!, withdrawn }, retirement: 'unreadable' });
    expect(await review.inspect()).toEqual({ phase: withdrawn ? 'withdrawn' : 'retired', count: null, canCommit: false, canVote: false });
    await expect(review.commit()).rejects.toThrow('repeat');
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
  });
  it('propagates an Admin marker warning before any join', async () => {
    const flow = fixture(null), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    const error = new TemplateRetiredError(true);
    flow.client.inspectContribution.mockRejectedValue(error);
    await expect(review.inspect()).rejects.toBe(error);
    await expect(review.commit()).rejects.toBe(error);
    expect(flow.client.commitTemplate).not.toHaveBeenCalled();
  });
  it('does not send a ballot twice or repeat the same account commitment', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await review.commit(); await review.vote();
    await expect(review.commit()).rejects.toThrow('repeat');
    await expect(review.vote()).rejects.toThrow('revealed');
    expect(flow.client.commitTemplate).toHaveBeenCalledTimes(1); expect(flow.client.castTypeVote).toHaveBeenCalledTimes(1);
  });
  it('a withdrawn account cannot rejoin', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await review.commit(); flow.setTeacher({ ...flow.state().teacher!, withdrawn: true });
    expect(await review.inspect()).toMatchObject({ phase: 'withdrawn', canCommit: false, canVote: false });
  });
  it('cross-checks the locally prepared canonical against the revealed known hash', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await review.commit(); flow.setParent({ ...flow.state().parent!, canonical: 'tampered' });
    await expect(review.inspect()).rejects.toThrow('preimage');
  });
  it('changing display copies or service result after preparation cannot change outbound fields', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    review.prepared.anchors[0] = 'tampered'; flow.result.prepared.hash = 'A'.repeat(64);
    await review.commit();
    expect(flow.client.commitTemplate.mock.calls[0][0]).toMatchObject({ hash: prepared.hash, anchors });
  });
  it('rejects a malformed prepared result before any data access', async () => {
    const flow = fixture(); flow.result.prepared.typingDigest = 'A'.repeat(64);
    await expect(prepareTeacherContribution(flow.client, flow.service, [], prepared.hash)).rejects.toThrow('response');
    expect(flow.client.inspectContribution).not.toHaveBeenCalled(); expect(flow.disclosure).not.toHaveBeenCalled();
  });
  it('propagates the current engine paste refusal without creating contribution eligibility', async () => {
    const flow = fixture(); flow.service.preparePublic.mockRejectedValueOnce(new Error('source'));
    await expect(prepareTeacherContribution(flow.client, flow.service, ['synthetic-alert'], prepared.hash)).rejects.toThrow('source');
    expect(flow.client.commitTemplate).not.toHaveBeenCalled(); expect(flow.client.inspectContribution).not.toHaveBeenCalled();
  });
  it('cancelled preparation cannot create contribution eligibility even if an older service result resolves', async () => {
    const flow = fixture(), controller = new AbortController();
    flow.service.preparePublic.mockImplementationOnce(async () => { controller.abort(); return flow.result; });
    await expect(prepareTeacherContribution(flow.client, flow.service, [], prepared.hash, controller.signal)).rejects.toThrow('cancelled');
    expect(flow.client.inspectContribution).not.toHaveBeenCalled(); expect(flow.client.commitTemplate).not.toHaveBeenCalled();
  });
  it('a stored commitment reports success without a post-write lookup that could be declined', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    flow.client.inspectContribution.mockResolvedValueOnce({ parent: flow.state().parent, teacher: flow.state().teacher });
    flow.client.inspectContribution.mockRejectedValueOnce(new Error('Declined later lookup'));
    await expect(review.commit()).resolves.toMatchObject({ phase: 'committed', count: 2, canVote: true });
    expect(flow.state().parent!.teacherCount).toBe(2);
    expect(flow.client.inspectContribution).toHaveBeenCalledTimes(1);
  });
  it('a stored type ballot reports success without another consent-gated lookup', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    await review.commit(); flow.client.inspectContribution.mockClear();
    flow.client.inspectContribution.mockResolvedValueOnce({ parent: flow.state().parent, teacher: flow.state().teacher });
    flow.client.inspectContribution.mockRejectedValueOnce(new Error('Declined later lookup'));
    await expect(review.vote()).resolves.toMatchObject({ phase: 'voted', count: 2, canVote: false });
    expect(flow.state().teacher!.typeVote).not.toBeNull();
    expect(flow.client.inspectContribution).toHaveBeenCalledTimes(1);
  });
  it('uses the successful transaction receipt when concurrent support differs from the initial inspection', async () => {
    const flow = fixture(), review = await prepareTeacherContribution(flow.client, flow.service, [], prepared.hash);
    flow.client.commitTemplate.mockImplementationOnce(async input => {
      const racedParent: TemplateDocument = { revealed: true, trusted: true, teacherCount: 4, canonical: prepared.canonical, anchors,
        typing: null, typeSupport: {}, senderSupport: {}, senderPlans: {} };
      const operations = await composeCommit(input.hash, input.source, input.anchors, input.onDeviceAudit, { ...flow.state(), parent: racedParent });
      const parent = operations[0].data as unknown as TemplateDocument, teacher = operations[1].data as unknown as TeacherDocument;
      flow.setParent(parent); flow.setTeacher(teacher);
      return { parent, teacher };
    });
    await expect(review.commit()).resolves.toMatchObject({ phase: 'committed', count: 5, canVote: true });
    expect(flow.client.inspectContribution).toHaveBeenCalledTimes(1);
  });
});
