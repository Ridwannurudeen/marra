import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth } from 'firebase/auth';
import { serverTimestamp, type Firestore } from 'firebase/firestore';
import { createDataClient, type OutboundAction } from '../../src/data';
import * as protocol from '../../src/data/protocol';

const io = vi.hoisted(() => ({ server: vi.fn(), cached: vi.fn(), get: vi.fn(), run: vi.fn(), token: vi.fn(), set: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('firebase/auth', async original => ({ ...await original<typeof import('firebase/auth')>(), getIdTokenResult: io.token }));
vi.mock('firebase/firestore', async original => ({ ...await original<typeof import('firebase/firestore')>(),
  doc: (_db: unknown, path: string) => ({ path }), getDocFromServer: io.server, getDoc: io.cached, runTransaction: io.run }));

const hash = 'A'.repeat(64), other = 'B'.repeat(64), salt = '0123456789ABCDEF'.repeat(4);
const member = await protocol.googleMember('retirement-teacher');
const teacherPath = `templates/${hash}/teachers/${member}`, markerPath = `retired/${hash}`;
const parent = { revealed: true, trusted: true, teacherCount: 2, anchors: ['public ', ' end'], canonical: 'public', typeSupport: {}, typing: null, senderSupport: {}, senderPlans: {} };
const teacher = { hash, source: 'listener', auditVersion: 'audit-a', createdAt: 'old', withdrawn: false, withdrawnAt: null, typeVote: null, senderVote: null };
const contracts = { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en','ha','sw','hi','fr'], modelKey: 'fixture-model', verifiedSenderNames: {}, readingKinds: { debit: {}, credit: {}, failed: {}, fee: {}, loan_due: {}, reversal: {}, token: {} } };
let records: Record<string, unknown>, probeError: Error | undefined, parentError: Error | undefined;
const events: OutboundAction[] = [];
function client(approveOutbound?: (event: OutboundAction) => Promise<void>) {
  return createDataClient({ db: {} as Firestore, auth: { authStateReady: async () => {}, currentUser: { uid: 'retirement-uid', isAnonymous: false } } as unknown as Auth,
    approveOutbound, onOutbound: event => events.push(event) });
}
function snapshot(reference: { path: string }) {
  if (reference.path === markerPath && probeError) throw probeError;
  if (reference.path === `templates/${hash}` && parentError) throw parentError;
  return { data: () => records[reference.path] };
}
beforeEach(() => {
  vi.clearAllMocks(); events.length = 0; probeError = undefined; parentError = undefined;
  records = { [`templates/${hash}`]: parent, [teacherPath]: teacher, [`usage/${member}`]: { used: 4, tagSalt: salt }, 'settings/security': { version: 'security-a', writesEnabled: true }, 'settings/contracts': contracts };
  io.token.mockResolvedValue({ signInProvider: 'google.com', claims: { email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['retirement-teacher'] } } } });
  io.server.mockImplementation(async reference => snapshot(reference));
  io.get.mockImplementation(async reference => snapshot(reference));
  io.run.mockImplementation(async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => callback({ get: io.get, set: io.set, update: io.update, delete: io.remove }));
});

describe('server-probed withdrawal compatibility', () => {
  it('uses the legacy two writes only on marker permission-denied', async () => {
    probeError = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
    await client().withdrawTeacher(hash);
    expect(io.server.mock.calls.some(([ref]) => ref.path === markerPath)).toBe(true);
    expect(events.find(event => event.phase === 'write')!.operations).toHaveLength(2);
    expect(io.update).toHaveBeenCalledTimes(2); expect(io.set).not.toHaveBeenCalled();
  });
  it('atomically sends the exact four uncharged writes on server-confirmed absence', async () => {
    records[`usage/${member}`] = { used: 256 };
    await client().withdrawTeacher(hash);
    const write = events.find(event => event.phase === 'write')!;
    expect(write.operations.map(op => op.path)).toEqual([`templates/${hash}`, teacherPath, markerPath, `retirementRequests/${member}`]);
    expect(write.operations[0].data).toMatchObject({ trusted: false, teacherCount: 1 });
    expect(write.operations[1].data).toMatchObject({ withdrawn: true, withdrawnAt: serverTimestamp() });
    expect(write.operations[2].data).toEqual({ retiredAt: serverTimestamp() });
    expect(write.operations[3].data).toEqual({ hash, updatedAt: serverTimestamp() });
    expect(io.update).toHaveBeenCalledTimes(2); expect(io.set).toHaveBeenCalledTimes(2);
    expect([...io.server.mock.calls, ...io.get.mock.calls].every(([ref]) => !ref.path.startsWith('usage/') && !ref.path.startsWith('retirementRequests/'))).toBe(true);
  });
  it.each([{ retiredAt: 'old' }, { retiredAt: 'old', admin: true }])('refuses an existing marker before any write: %j', async marker => {
    records[markerPath] = marker;
    await expect(client().withdrawTeacher(hash)).rejects.toMatchObject({ name: 'TemplateRetiredError', admin: false });
    expect(io.run).not.toHaveBeenCalled(); expect(io.update).not.toHaveBeenCalled(); expect(io.set).not.toHaveBeenCalled();
  });
  it.each(['unavailable', 'unauthenticated'])('preserves %s instead of sending a legacy batch', async code => {
    probeError = Object.assign(new Error('Server probe failed'), { code });
    await expect(client().withdrawTeacher(hash)).rejects.toBe(probeError);
    expect(io.run).not.toHaveBeenCalled(); expect(io.set).not.toHaveBeenCalled();
  });
  it.each([{ ...parent, teacherCount: 3 }, { ...parent, trusted: false, teacherCount: 1 }, { revealed: false, trusted: false, teacherCount: 1 }])('keeps an ordinary withdrawal at two writes without probing: %j', async value => {
    records[`templates/${hash}`] = value; records[markerPath] = { retiredAt: 'old', admin: true };
    await client().withdrawTeacher(hash);
    expect(events.find(event => event.phase === 'write')!.operations).toHaveLength(2);
    expect([...io.server.mock.calls, ...io.get.mock.calls].some(([ref]) => ref.path === markerPath)).toBe(false);
  });
  it('rereads the marker before writing after outbound approval', async () => {
    await expect(client(async event => { if (event.phase === 'write') records[markerPath] = { retiredAt: 'new' }; }).withdrawTeacher(hash)).rejects.toMatchObject({ name: 'TemplateRetiredError' });
    expect(io.set).not.toHaveBeenCalled(); expect(io.update).not.toHaveBeenCalled();
  });
});

describe('marker-aware paid joins', () => {
  beforeEach(() => { delete records[teacherPath]; });
  it('deletes the client marker in the paid salted 1-to-2 false-to-true join', async () => {
    records[`templates/${hash}`] = { ...parent, trusted: false, teacherCount: 1 };
    records[markerPath] = { retiredAt: 'old' };
    await client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true });
    expect(io.remove.mock.calls.map(([ref]) => ref.path)).toEqual([markerPath]);
    const write = events.find(event => event.phase === 'write')!;
    expect(write.operations).toHaveLength(4);
    expect(write.operations[0].data).toMatchObject({ trusted: true, teacherCount: 2 });
    expect(write.operations[2].data).toMatchObject({ used: 5, action: 'commit', target: teacherPath });
    expect(io.set.mock.calls.find(([ref]) => ref.path === `usage/${member}`)![1].tagSalt).toBe(salt);
    expect(write.operations[3]).toMatchObject({ path: markerPath, delete: true });
    expect(JSON.stringify(events)).not.toContain(salt);
  });
  it.each(['denied', 'absent'])('allows an ordinary join after a %s marker probe', async status => {
    if (status === 'denied') probeError = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
    await client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true });
    expect(io.server.mock.calls.some(([ref]) => ref.path === markerPath)).toBe(true);
    expect(events.find(event => event.phase === 'write')!.operations).toHaveLength(3); expect(io.remove).not.toHaveBeenCalled();
  });
  it('keeps an existing trusted parent join at three writes without deleting a client marker', async () => {
    records[markerPath] = { retiredAt: 'old' };
    await client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true });
    expect(events.find(event => event.phase === 'write')!.operations).toHaveLength(3); expect(io.remove).not.toHaveBeenCalled();
  });
  it.each(['commit', 'start'])('blocks an Admin marker before any %s write review or transaction', async action => {
    records[markerPath] = { retiredAt: 'old', admin: true };
    const api = client();
    await expect(action === 'start' ? api.startTemplate({ hash, source: 'listener', onDeviceAudit: true }) : api.commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toMatchObject({ name: 'TemplateRetiredError', admin: true });
    expect(events.every(event => event.phase === 'read')).toBe(true); expect(io.run).not.toHaveBeenCalled(); expect(io.set).not.toHaveBeenCalled();
  });
  it('blocks an Admin marker inserted after review without committing a join', async () => {
    await expect(client(async event => { if (event.phase === 'write') records[markerPath] = { retiredAt: 'new', admin: true }; }).commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toMatchObject({ name: 'TemplateRetiredError', admin: true });
    expect(io.set).not.toHaveBeenCalled(); expect(io.update).not.toHaveBeenCalled(); expect(io.remove).not.toHaveBeenCalled();
  });
  it('fails closed when the marker probe is unavailable', async () => {
    probeError = Object.assign(new Error('Server unavailable'), { code: 'unavailable' });
    await expect(client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toBe(probeError);
    expect(io.run).not.toHaveBeenCalled();
  });
  it('re-trusts a client-retired parent without requiring a forbidden parent read', async () => {
    records[markerPath] = { retiredAt: 'old' };
    parentError = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
    const receipt = await client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true });
    expect(receipt).toMatchObject({ parent: null, teacher: { withdrawn: false }, retirement: 'joined' });
    expect(io.update).toHaveBeenCalledTimes(1);
    expect(events.find(event => event.phase === 'write')!.operations[0]).toEqual({ path: `templates/${hash}`, data: { teacherCount: 2, trusted: true }, fieldUpdates: [{ path: ['teacherCount'], value: 2 }, { path: ['trusted'], value: true }] });
    expect(io.remove).toHaveBeenCalledExactlyOnceWith({ path: markerPath });
  });
  it('keeps the marker while explicitly adding first support to an unreadable retired parent', async () => {
    records[markerPath] = { retiredAt: 'old' };
    parentError = Object.assign(new Error('Parent denied'), { code: 'permission-denied' });
    const receipt = await client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true, startQuorum: true });
    expect(receipt).toMatchObject({ parent: null, teacher: { withdrawn: false }, retirement: 'supported' });
    const write = events.find(event => event.phase === 'write')!;
    expect(write.operations).toHaveLength(3);
    expect(write.operations[0]).toEqual({ path: `templates/${hash}`, data: { teacherCount: 1, trusted: false }, fieldUpdates: [{ path: ['teacherCount'], value: 1 }, { path: ['trusted'], value: false }] });
    expect(write.operations[2].data).toMatchObject({ used: 5, action: 'commit', target: teacherPath });
    expect(io.remove).not.toHaveBeenCalled();
  });
  it('does not use the first-support action on an ordinary unretired template', async () => {
    await expect(client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true, startQuorum: true })).rejects.toThrow('First support requires a retired template');
    expect(io.run).not.toHaveBeenCalled();
  });
  it('never retries a denied quorum commitment as a different first-support batch', async () => {
    records[markerPath] = { retiredAt: 'old' };
    parentError = Object.assign(new Error('Parent denied'), { code: 'permission-denied' });
    const denied = Object.assign(new Error('Commit denied'), { code: 'permission-denied' });
    io.run.mockRejectedValue(denied);
    await expect(client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toBe(denied);
    expect(io.run).toHaveBeenCalledOnce(); expect(io.remove).not.toHaveBeenCalled();
  });
  it.each(['absent', 'legacy'])('does not treat a bare denied parent as re-trust after %s marker evidence', async status => {
    if (status === 'legacy') probeError = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
    parentError = Object.assign(new Error('Parent denied'), { code: 'permission-denied' });
    await expect(client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toBe(parentError);
    expect(io.run).not.toHaveBeenCalled();
  });
  it('does not bypass an unavailable parent with a client marker', async () => {
    records[markerPath] = { retiredAt: 'old' };
    parentError = Object.assign(new Error('Parent unavailable'), { code: 'unavailable' });
    await expect(client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toBe(parentError);
    expect(io.run).not.toHaveBeenCalled();
  });
  it('inspects an unreadable client-retired parent without inventing parent data', async () => {
    records[markerPath] = { retiredAt: 'old' };
    parentError = Object.assign(new Error('Parent denied'), { code: 'permission-denied' });
    await expect(client().inspectContribution(hash)).resolves.toEqual({ parent: null, teacher: null, retirement: 'unreadable' });
    expect(io.cached).not.toHaveBeenCalled(); expect(io.run).not.toHaveBeenCalled();
  });
  it('warns on an Admin marker even when its parent get would deny', async () => {
    records[markerPath] = { retiredAt: 'old', admin: true };
    parentError = Object.assign(new Error('Parent denied'), { code: 'permission-denied' });
    await expect(client().inspectContribution(hash)).rejects.toMatchObject({ name: 'TemplateRetiredError', admin: true });
    expect(io.run).not.toHaveBeenCalled();
  });
  it('rejects admin:false as a client marker for re-trust', async () => {
    records[markerPath] = { retiredAt: 'old', admin: false };
    await expect(client().commitTemplate({ hash, source: 'paste', onDeviceAudit: true })).rejects.toThrow('Invalid retirement marker');
    expect(io.run).not.toHaveBeenCalled();
  });
  it('exposes only a server-only marker point get to readers', async () => {
    await expect(client().getRetirementMarker(hash)).resolves.toBeUndefined();
    expect(io.server).toHaveBeenCalledExactlyOnceWith({ path: markerPath }); expect(io.cached).not.toHaveBeenCalled();
  });
  it.each(['permission-denied', 'unavailable'])('never falls back to cached marker absence on %s', async code => {
    probeError = Object.assign(new Error('Server failed'), { code }); io.cached.mockResolvedValue({ data: () => undefined });
    await expect(client().getRetirementMarker(hash)).rejects.toBe(probeError);
    expect(io.cached).not.toHaveBeenCalled();
  });
});

describe('one withdrawal of any kind per batch', () => {
  const template = (value = hash): protocol.Operation => ({ path: `templates/${value}/teachers/${member}`, data: { withdrawn: true } });
  const sender: protocol.Operation = { path: `senderGroups/${other}/teachers/${member}`, data: { withdrawn: true } };
  it.each([[template(), template(other)], [template(), sender], [sender, { ...sender, path: `senderGroups/${hash}/teachers/${member}` }]])('rejects multiple withdrawals regardless of retirement writes: %j', (first, second) => {
    expect(() => protocol.assertWithdrawalBatch([first, second])).toThrow('one withdrawal');
  });
  it.each([template(), sender])('rejects mixing a withdrawal with a join: %j', withdrawal => {
    expect(() => protocol.assertWithdrawalBatch([withdrawal, { path: `templates/${other}/teachers/${member}`, data: { withdrawn: false } }])).toThrow('join');
  });
  it.each([template(), sender])('accepts a single withdrawal with its companion parent/marker/request writes: %j', withdrawal => {
    expect(() => protocol.assertWithdrawalBatch([withdrawal, { path: `templates/${hash}`, data: { teacherCount: 1 } }, { path: markerPath, data: { retiredAt: 'now' } }, { path: `retirementRequests/${member}`, data: { hash, updatedAt: 'now' } }])).not.toThrow();
  });
});
