import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth } from 'firebase/auth';
import { Timestamp, type Firestore } from 'firebase/firestore';
import { createDataClient } from '../../src/data/index';
import { OutboundDeclinedError } from '../../src/data/errors';
import { parseCanonical, readingCanonical } from '../../../engine/ts/src/index';
import { InvalidServerDocumentError, wireTyping } from '../../src/data/protocol';
import { syntheticSnapshot } from '../reader/fixture';
const io = vi.hoisted(() => ({ getDoc: vi.fn(), getDocs: vi.fn(), runTransaction: vi.fn(), getIdTokenResult: vi.fn() }));
vi.mock('firebase/auth', async original => ({ ...await original<typeof import('firebase/auth')>(), getIdTokenResult: io.getIdTokenResult }));
vi.mock('firebase/firestore', async original => ({ ...await original<typeof import('firebase/firestore')>(),
  doc: (_db: unknown, path: string) => ({ path }), getDoc: io.getDoc, getDocFromServer: io.getDoc, getDocs: io.getDocs,
  collection: (_db: unknown, path: string) => ({ path }), query: (...args: unknown[]) => args,
  runTransaction: io.runTransaction }));
const hash = 'A'.repeat(64);
const auth = { authStateReady: async () => {}, currentUser: { uid: 'synthetic-account', isAnonymous: false } } as unknown as Auth;
async function proofFixture() {
  const snapshot = await syntheticSnapshot(), frame = snapshot.templates[0], reading = frame.readings[0];
  const typing = await wireTyping(frame.typing), now = Timestamp.fromMillis(1000);
  const parent = { revealed: true, trusted: true, teacherCount: 2, canonical: frame.canonical, anchors: parseCanonical(frame.canonical),
    typing, typeSupport: { [typing.digest]: 2 }, senderSupport: {}, senderPlans: {} };
  const confirmed = { ...reading, proposerTag: 'A'.repeat(64), createdAt: now, canonical: readingCanonical(reading.payload, frame.typing, frame.context),
    confirmation: { accountTag: 'B'.repeat(64), digest: reading.digest, promptVersion: 'explain-a', modelKey: 'fixture-model', modelVersion: 'fixture-v-one', temperature: 0, confirmedAt: now } };
  const model = { provider: 'google-ai', modelName: 'fixture-model', modelVersion: 'fixture-v-one', enabled: true,
    requestedTemperature: 0, temperatureZeroVerified: true, checkedAt: now, gateDigest: 'C'.repeat(64) };
  io.getDoc.mockImplementation(async (reference: { path: string }) => ({ data: () => reference.path.startsWith('templates/') ? parent : model }));
  io.getDocs.mockResolvedValue({ docs: [{ id: reading.digest, data: () => confirmed }], size: 1 });
  return { frame, confirmed, client: createDataClient({ auth, db: {} as Firestore }) };
}
describe('private hash outbound read gate', () => {
  beforeEach(() => {
    vi.clearAllMocks(); io.getDoc.mockResolvedValue({ data: () => undefined });
    io.runTransaction.mockImplementation(async () => {});
    io.getIdTokenResult.mockResolvedValue({ signInProvider: 'google.com', claims: { email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['synthetic-teacher'] } } } });
  });
  it('starts no Firestore transaction before its exact hash-bearing read paths are approved', async () => {
    let approve: (() => void) | undefined;
    const gate = vi.fn((event: import('../../src/data').OutboundAction) => event.phase === 'read' ? new Promise<void>(resolve => { approve = resolve; }) : Promise.resolve());
    io.getDoc.mockResolvedValue({ data: () => ({ withdrawn: false }) });
    const client = createDataClient({ auth, db: {} as Firestore, approveOutbound: gate });
    const pending = client.withdrawSender('app:com.kite.bank');
    await vi.waitFor(() => expect(approve).toBeTypeOf('function'));
    expect(io.runTransaction).not.toHaveBeenCalled(); expect(io.getDoc).not.toHaveBeenCalled();
    approve!(); await pending; expect(io.runTransaction).toHaveBeenCalledTimes(1);
  });
  it('declining transaction read disclosure sends no hash-bearing Firestore request', async () => {
    const client = createDataClient({ auth, db: {} as Firestore, approveOutbound: async () => { throw new Error('Declined outbound action'); } });
    await expect(client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Declined');
    expect(io.runTransaction).not.toHaveBeenCalled(); expect(io.getDoc).not.toHaveBeenCalled();
  });
  it('inspects parent, own membership and marker only after review of exact GET paths and account ID', async () => {
    let approve: (() => void) | undefined;
    const gate = vi.fn((_event: import('../../src/data').OutboundAction) => new Promise<void>(resolve => { approve = resolve; }));
    const client = createDataClient({ auth, db: {} as Firestore, approveOutbound: gate });
    const pending = client.inspectContribution(hash);
    await vi.waitFor(() => expect(approve).toBeTypeOf('function'));
    expect(io.getDoc).not.toHaveBeenCalled();
    expect(gate.mock.calls[0][0]).toMatchObject({ phase: 'read', accountId: await (await import('../../src/data/protocol')).googleMember('synthetic-teacher'),
      requests: [{ method: 'GET', path: `templates/${hash}` }, { method: 'GET', path: `templates/${hash}/teachers/${await (await import('../../src/data/protocol')).googleMember('synthetic-teacher')}` }, { method: 'GET', path: `retired/${hash}` }] });
    approve!(); await pending; expect(io.getDoc).toHaveBeenCalledTimes(3);
  });
  it('declining inspection sends neither parent hash nor private teacher path', async () => {
    const client = createDataClient({ auth, db: {} as Firestore, approveOutbound: async () => { throw new Error('Declined outbound action'); } });
    await expect(client.inspectContribution(hash)).rejects.toThrow('Declined');
    expect(io.getDoc).not.toHaveBeenCalled(); expect(io.runTransaction).not.toHaveBeenCalled();
  });
  it.each([
    (client: ReturnType<typeof createDataClient>) => client.getOwnTeacher(hash),
    (client: ReturnType<typeof createDataClient>) => client.getOwnProposal(hash),
    (client: ReturnType<typeof createDataClient>) => client.getOwnBlind(hash),
    (client: ReturnType<typeof createDataClient>) => client.listProposalTags(hash),
    (client: ReturnType<typeof createDataClient>) => client.getOwnEnrolment('app:com.kite.bank'),
    (client: ReturnType<typeof createDataClient>) => client.getCandidate(hash, hash, hash),
  ])('private hash helper awaits approval and preserves typed read cancellation %#', async lookup => {
    const declined = new OutboundDeclinedError('read');
    const client = createDataClient({ auth, db: {} as Firestore, approveOutbound: async () => { throw declined; } });
    await expect(lookup(client)).rejects.toBe(declined);
    expect(io.getDoc).not.toHaveBeenCalled(); expect(io.getDocs).not.toHaveBeenCalled();
  });
  it('an account change during disclosure cannot send the hash under an unreviewed account', async () => {
    const session = { authStateReady: async () => {}, currentUser: { uid: 'reviewed-account', isAnonymous: false } };
    const client = createDataClient({ auth: session as unknown as Auth, db: {} as Firestore,
      approveOutbound: async () => { session.currentUser = { uid: 'changed-account', isAnonymous: false }; } });
    await expect(client.inspectContribution(hash)).rejects.toThrow('Account changed');
    expect(io.getDoc).not.toHaveBeenCalled();
  });
  it('proof refuses a revealed parent whose canonical does not hash to its document ID', async () => {
    io.getDoc.mockResolvedValue({ data: () => ({ revealed: true, trusted: true, teacherCount: 2,
      anchors: ['Kite Bank posted debit ', ' balance ', ' end'], canonical: 'tampered',
      typeSupport: {}, typing: null, senderSupport: {}, senderPlans: {} }) });
    const client = createDataClient({ auth, db: {} as Firestore });
    await expect(client.getProofSheet(hash)).rejects.toThrow();
  });
  it('library rejects non-hash document IDs before returning them to the UI', async () => {
    io.getDocs.mockResolvedValue({ docs: [{ id: 'invalid"id', data: () => ({ revealed: false, teacherCount: 1, trusted: false }) }], size: 1 });
    const client = createDataClient({ auth, db: {} as Firestore });
    await expect(client.listLibrary()).rejects.toThrow('Invalid hash');
  });
  it('returns a verified canonical skeleton and reading-specific pseudonymous evidence', async () => {
    const fixture = await proofFixture();
    const proof = await fixture.client.getProofSheet(fixture.frame.hash);
    expect(proof.canonical).toBe(fixture.frame.canonical);
    expect(proof.readings[0].accounts).toEqual(['A'.repeat(64), 'B'.repeat(64)]);
    expect(proof.teacherTrail).toBeNull(); expect(proof.readings[0].inferenceSource).toBeNull();
  });
  it('proof rejects a mismatching confirmed reading canonical', async () => {
    const fixture = await proofFixture(); fixture.confirmed.canonical = 'tampered';
    await expect(fixture.client.getProofSheet(fixture.frame.hash)).rejects.toThrow('digest');
  });
  it('proof rejects claimed reading semantics that disagree with the locked typing', async () => {
    const fixture = await proofFixture(); fixture.confirmed.payload.effect = 'credit';
    await expect(fixture.client.getProofSheet(fixture.frame.hash)).rejects.toThrow();
  });
  it.each([
    { target: 'template', value: { revealed: 'invalid' }, detail: 'Invalid template state' },
    { target: 'template', value: { revealed: true, trusted: true, teacherCount: 2 }, detail: 'Invalid revealed template' },
    { target: 'reading', value: { status: 'pending' }, detail: 'Invalid confirmed reading' },
    { target: 'reading', value: { status: 'confirmed', digest: 'invalid', proposerTag: hash, confirmation: {}, payload: {}, canonical: '' }, detail: 'Invalid hash' },
  ])('distinguishes invalid server $target data: $detail', async ({ target, value, detail }) => {
    io.getDoc.mockResolvedValue({ data: () => value });
    const client = createDataClient({ auth, db: {} as Firestore });
    const pending = target === 'template' ? client.getTemplate(hash, 'server') : client.getConfirmedReading(hash, hash, 'server');
    await expect(pending).rejects.toBeInstanceOf(InvalidServerDocumentError);
    await expect(pending).rejects.toMatchObject({ path: target === 'template' ? `templates/${hash}` : `readings/${hash}/confirmed/${hash}`,
      cause: expect.objectContaining({ message: detail }) });
    expect(io.getDoc).toHaveBeenCalledOnce();
  });
  it.each(['template', 'reading'])('preserves unavailable %s transport error identity', async target => {
    const error = Object.assign(new Error('Invalid server document'), { code: 'unavailable' });
    io.getDoc.mockRejectedValue(error);
    const client = createDataClient({ auth, db: {} as Firestore });
    const pending = target === 'template' ? client.getTemplate(hash, 'server') : client.getConfirmedReading(hash, hash, 'server');
    await expect(pending).rejects.toBe(error);
    expect(io.getDoc).toHaveBeenCalledOnce();
  });
  it.each(['template', 'reading'])('keeps default-source %s validation outside the server evidence boundary', async target => {
    io.getDoc.mockResolvedValue({ data: () => ({ invalid: true }) });
    const client = createDataClient({ auth, db: {} as Firestore });
    const pending = target === 'template' ? client.getTemplate(hash) : client.getConfirmedReading(hash, hash);
    await expect(pending).rejects.toThrow(target === 'template' ? 'Invalid template state' : 'Invalid confirmed reading');
    await expect(pending).rejects.not.toBeInstanceOf(InvalidServerDocumentError);
  });
  it.each(['template', 'reading'])('returns missing server %s data without inventing invalid-document evidence', async target => {
    const client = createDataClient({ auth, db: {} as Firestore });
    const pending = target === 'template' ? client.getTemplate(hash, 'server') : client.getConfirmedReading(hash, hash, 'server');
    await expect(pending).resolves.toBeNull();
  });
});
