import { beforeEach, expect, it, vi } from 'vitest';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { createDataClient } from '../../src/data';
import { buildStructure, skeletonHash } from '../../../engine/ts/src/index';
import { PUBLIC_SAMPLE_SETS } from '../../src/data/public-samples';
const io = vi.hoisted(() => ({ get: vi.fn(), run: vi.fn(), token: vi.fn(), set: vi.fn(), update: vi.fn() }));
vi.mock('firebase/auth', async original => ({ ...await original<typeof import('firebase/auth')>(), getIdTokenResult: io.token }));
vi.mock('firebase/firestore', async original => ({ ...await original<typeof import('firebase/firestore')>(), doc: (_db: unknown, path: string) => ({ path }), getDocFromServer: io.get, runTransaction: io.run }));
const security = { version: 'security-a', writesEnabled: true };
const contracts = { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en','ha','sw','hi','fr'], modelKey: 'fixture-model', verifiedSenderNames: {}, readingKinds: { debit: {}, credit: {}, failed: {}, fee: {}, loan_due: {}, reversal: {}, token: {} } };
const hash = 'A'.repeat(64);
const session = () => ({ authStateReady: async () => {}, currentUser: { uid: 'synthetic-teacher', isAnonymous: false } });
beforeEach(() => {
  vi.clearAllMocks(); io.token.mockResolvedValue({ signInProvider: 'google.com', claims: { email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['synthetic-teacher'] } } } });
  io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : undefined }));
  io.run.mockImplementation(async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => callback({ get: io.get, set: io.set, update: io.update }));
});
it('reviews write once outside retried transaction callbacks', async () => {
  let inTransaction = false;
  const approve = vi.fn(async () => { expect(inTransaction).toBe(false); });
  io.run.mockImplementation(async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => {
    inTransaction = true;
    try { await callback({ get: io.get, set: io.set, update: io.update }); return await callback({ get: io.get, set: io.set, update: io.update }); }
    finally { inTransaction = false; }
  });
  await createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve }).commitTemplate({ hash, source: 'listener', onDeviceAudit: true });
  expect(approve.mock.calls).toHaveLength(2);
});
it('refuses changed transaction payload without writing or silently asking again', async () => {
  const approve = vi.fn(async (event: { phase: string }) => { if (event.phase === 'write') io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path.startsWith('usage/') ? { used: 1, tagSalt: 'A'.repeat(64) } : undefined })); });
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve });
  await expect(client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Contribution state changed; review again');
  expect(io.set).not.toHaveBeenCalled(); expect(approve).toHaveBeenCalledTimes(2);
});
it('rechecks the approved account before transaction writes', async () => {
  const auth = session();
  const client = createDataClient({ db: {} as Firestore, auth: auth as unknown as Auth, approveOutbound: async event => { if (event.phase === 'write') auth.currentUser.uid = 'changed'; } });
  await expect(client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Account changed');
  expect(io.set).not.toHaveBeenCalled();
});
it.each(['10', 'synthetic-teacher', 'templates/', 'settings/security', 'audit-a'])('does not match canary %s against account IDs, paths, hashes, or metadata', async canary => {
  const approve = vi.fn(async () => {});
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve });
  await client.commitTemplate({ hash: '10' + 'A'.repeat(62), source: 'listener', onDeviceAudit: true, canaries: [canary] });
  expect(io.set).toHaveBeenCalledTimes(3); expect(approve).toHaveBeenCalledTimes(2);
});
it.each([
  { anchors: ['copied 10', ' end'], canonical: 'public' },
  { anchors: ['public', ' end'], canonical: 'copied 10' },
  { anchors: ['public', ' end'], canonical: 'public', payload: { nested: [{ text: 'copied 10' }] } },
  { anchors: ['public', ' end'], canonical: 'public', payload: { nested: { explanationText: 'copied 10' } } },
  { anchors: ['public', ' end'], canonical: 'public', payload: { nested: { explanationTEXT: 'copied 10' } } },
])('checks canaries against outbound content: %j', async content => {
  const parent = { revealed: true, trusted: true, teacherCount: 2, typeSupport: {}, senderSupport: {}, senderPlans: {}, ...content };
  io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path === `templates/${hash}` ? parent : undefined }));
  const approve = vi.fn(async () => {});
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve });
  await expect(client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true, canaries: ['10'] })).rejects.toThrow('canary');
  expect(io.set).not.toHaveBeenCalled(); expect(approve).toHaveBeenCalledTimes(1);
});
it.each(['Zunvella', 'Bank', 'NGN', 'credit alert'])('allows public anchor canary %s from either canary source', async canary => {
  const set = PUBLIC_SAMPLE_SETS[0], anchors = buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors;
  const publicHash = await skeletonHash(anchors), approve = vi.fn(async () => {});
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve, canaries: [canary] });
  await client.commitTemplate({ hash: publicHash, source: 'public-library', anchors, onDeviceAudit: false,
    sampleSetId: 'zunvella-credit', inferenceSource: 'in_cloud', canaries: [canary, ...set.samples.map(sample => sample.text), 'Tovrali', '1,250.00'] });
  expect(io.set).toHaveBeenCalledTimes(3); expect(approve).toHaveBeenCalledTimes(2);
});
it.each(['Zunvella', 'Bank'])('still rejects private content containing public word %s', async canary => {
  const parent = { revealed: true, trusted: true, teacherCount: 2, anchors: [`${canary} transaction debit `, ' end'],
    canonical: 'public', typeSupport: {}, senderSupport: {}, senderPlans: {} };
  io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path === `templates/${hash}` ? parent : undefined }));
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, canaries: [canary] });
  await expect(client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('canary');
  expect(io.set).not.toHaveBeenCalled();
});
it('keeps empty canaries fail closed for public-library commits', async () => {
  const set = PUBLIC_SAMPLE_SETS[0], anchors = buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors;
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth });
  await expect(client.commitTemplate({ hash: await skeletonHash(anchors), source: 'public-library', anchors, onDeviceAudit: false,
    sampleSetId: 'zunvella-credit', inferenceSource: 'in_cloud', canaries: [''] })).rejects.toThrow('canary');
  expect(io.set).not.toHaveBeenCalled();
});
it('checks quoted and escaped content without serializing canaries', async () => {
  const copied = 'copied "value"\\with\nnewline';
  const parent = { revealed: true, trusted: true, teacherCount: 2, anchors: [copied, ' end'], canonical: 'public', typeSupport: {}, senderSupport: {}, senderPlans: {} };
  io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path === `templates/${hash}` ? parent : undefined }));
  const approve = vi.fn(async () => {});
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve });
  await expect(client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true, canaries: [copied] })).rejects.toThrow('canary');
  expect(io.set).not.toHaveBeenCalled(); expect(approve).toHaveBeenCalledTimes(1);
  await client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true, canaries: ['synthetic-private-original', '991.22'] });
  expect(JSON.stringify(approve.mock.calls)).not.toContain('synthetic-private-original');
});

it('rechecks account when the transaction callback begins after review', async () => {
  const auth = session();
  io.run.mockImplementation(async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => {
    auth.currentUser.uid = 'changed';
    return callback({ get: io.get, set: io.set, update: io.update });
  });
  await expect(createDataClient({ db: {} as Firestore, auth: auth as unknown as Auth }).commitTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Account changed');
  expect(io.set).not.toHaveBeenCalled();
});
it('cannot mutate approved event objects to change actual transaction operations', async () => {
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: async event => {
    if (event.phase === 'write') event.operations[0].data.teacherCount = 999;
  } });
  await client.commitTemplate({ hash, source: 'listener', onDeviceAudit: true });
  expect(io.set.mock.calls[0][1].teacherCount).toBe(1);
});

it('reads salt from the server and keeps it out of outbound review objects', async () => {
  const salt = '0123456789ABCDEF'.repeat(4), events: import('../../src/data').OutboundAction[] = [];
  io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path.startsWith('usage/') ? { used: 1, tagSalt: salt } : undefined }));
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, onOutbound: event => events.push(event) });
  await client.startTemplate({ hash, source: 'listener', onDeviceAudit: true });
  expect(io.get.mock.calls.some(([reference]) => reference.path.startsWith('usage/'))).toBe(true);
  expect(io.set.mock.calls.find(([reference]) => reference.path.startsWith('usage/'))![1]).toMatchObject({ used: 2, tagSalt: salt });
  expect(JSON.stringify(events)).not.toContain(salt);
  const write = events.find(event => event.phase === 'write')!;
  expect(write.byteAccounting).toBe('application-json-not-transport-private-usage-redacted');
  expect(write.bytes).toBeGreaterThan(new TextEncoder().encode(write.serialized).length);
});
it('fails closed on legacy unsalted usage before any write review or transaction', async () => {
  io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path.startsWith('usage/') ? { used: 7 } : undefined }));
  const approve = vi.fn(async () => {});
  await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: approve }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('migration');
  expect(io.run).not.toHaveBeenCalled(); expect(io.set).not.toHaveBeenCalled(); expect(approve).toHaveBeenCalledTimes(1);
});
it('uses one CSPRNG salt across retried first-create transaction callbacks', async () => {
  const random = vi.spyOn(crypto, 'getRandomValues');
  io.run.mockImplementation(async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => { await callback({ get: io.get, set: io.set }); return callback({ get: io.get, set: io.set }); });
  try {
    await createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true });
    expect(random).toHaveBeenCalledTimes(1); expect(random.mock.calls[0][0]).toBeInstanceOf(Uint8Array); expect(random.mock.calls[0][0]!.byteLength).toBe(32);
    const usages = io.set.mock.calls.filter(([reference]) => reference.path.startsWith('usage/'));
    expect(usages[0][1].tagSalt).toMatch(/^[0-9A-F]{64}$/); expect(usages[0][1].tagSalt).toBe(usages[1][1].tagSalt);
  } finally { random.mockRestore(); }
});
it('rereads a first-create race winner from the server before requiring fresh review', async () => {
  const salt = 'B'.repeat(64);
  io.run.mockImplementation(async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => {
    io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path === 'settings/security' ? security : ref.path === 'settings/contracts' ? contracts : ref.path.startsWith('usage/') ? { used: 1, tagSalt: salt } : undefined }));
    return callback({ get: io.get, set: io.set });
  });
  await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('review again');
  expect(io.set).not.toHaveBeenCalled(); expect(io.get.mock.calls.at(-1)![0].path).toMatch(/^usage\//);
});
it.each([undefined, [], ['one', 'two'], [''], [123]])('refuses missing or ambiguous Google identities: %j', async subjects => {
  io.token.mockResolvedValue({ signInProvider: 'google.com', claims: { email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': subjects } } } });
  await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Google');
  expect(io.get).not.toHaveBeenCalled(); expect(io.set).not.toHaveBeenCalled();
});

it('refuses a changed Google identity on the same Firebase UID after approval', async () => {
  const client = createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth, approveOutbound: async event => {
    if (event.phase === 'write') io.token.mockResolvedValue({ signInProvider: 'google.com', claims: { email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['other-google-subject'] } } } });
  } });
  await expect(client.startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Account changed');
  expect(io.run).not.toHaveBeenCalled(); expect(io.set).not.toHaveBeenCalled();
});

it('requires fresh review after a denied first-create race only when server salt changed', async () => {
  const denied = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  io.run.mockImplementation(async () => {
    io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path.startsWith('usage/') ? { used: 1, tagSalt: 'B'.repeat(64) } : undefined }));
    throw denied;
  });
  await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toThrow('Contribution state changed; review again');
  expect(io.run).toHaveBeenCalledTimes(1); expect(io.set).not.toHaveBeenCalled();
});
it('preserves permission denials without retrying when no first-create winner exists', async () => {
  const denied = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  io.run.mockRejectedValue(denied);
  await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toBe(denied);
  expect(io.run).toHaveBeenCalledTimes(1); expect(io.set).not.toHaveBeenCalled();
});
it.each(['permission-denied', 'unavailable'])('preserves the original %s transaction error when its race reread fails offline', async code => {
  const original = Object.assign(new Error('Transaction failed'), { code });
  const offline = Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' });
  io.run.mockImplementation(async () => {
    io.get.mockRejectedValue(offline);
    throw original;
  });
  await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toBe(original);
  expect(original.cause).toBe(offline);
  expect(io.run).toHaveBeenCalledTimes(1); expect(io.set).not.toHaveBeenCalled(); expect(io.update).not.toHaveBeenCalled();
  expect(io.get.mock.calls.at(-1)![0].path).toMatch(/^usage\//);
});

it('preserves permission denial without retrying when the server winner has the prepared salt', async () => {
  const denied = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(value => value);
  io.run.mockImplementation(async () => {
    io.get.mockImplementation(async (ref: { path: string }) => ({ data: () => ref.path.startsWith('usage/') ? { used: 1, tagSalt: '0'.repeat(64) } : undefined }));
    throw denied;
  });
  try {
    await expect(createDataClient({ db: {} as Firestore, auth: session() as unknown as Auth }).startTemplate({ hash, source: 'listener', onDeviceAudit: true })).rejects.toBe(denied);
    expect(io.run).toHaveBeenCalledTimes(1); expect(io.set).not.toHaveBeenCalled();
    expect(io.get.mock.calls.at(-1)![0].path).toMatch(/^usage\//);
  } finally { random.mockRestore(); }
});
