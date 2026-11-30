import { type Auth, getIdTokenResult } from 'firebase/auth';
import {
  collection, deleteField, doc, documentId, FieldPath, getDoc, getDocFromServer, getDocs, getDocsFromServer, limit, orderBy, query, runTransaction,
  serverTimestamp, startAfter, where, type Firestore, type QueryConstraint, type Transaction,
} from 'firebase/firestore';
import {
  assertKindEvidence, buildStructure, exactKeys, readingCanonical, readingDigest, senderDigest, serialize, skeletonHash, typingDigest, validateSender,
  validateTyping, type Reading, type ReadingContext, type SenderPlan, type TypingPlan,
} from '../../../engine/ts/src/index';
import {
  composeBlind, composeCommit, composeLock, composeProposal, composeReveal, composeSenderVote,
  composeTypeVote, composeWithdrawal, assertWithdrawalBatch, accountTag, behaviourDigest, createTagSalt, memberFromClaims, storedTagSalt, requireHash, requireSession, teacherPath, usageOperation,
  wireTyping, InvalidServerDocumentError, type ConfirmedDocument, type DataDocument, type Operation, type ProtocolState,
  type RetirementProbe, type TeacherDocument, type TemplateDocument, type TemplateContributionInput,
} from './protocol';
import { composePractice, validateClosedAnchors } from './practice';
import { proofSheet, verifyPublicTemplate } from './proof';
import { checkConfirmed, modelContext, tariffContext } from './library';
import { validateContributionSettings, type ContributionContracts } from './settings';
import { TemplateRetiredError } from './errors';
import { PUBLIC_SAMPLE_SETS } from './public-samples';
export * from './protocol';
export * from './practice';
export * from './firebase';
export * from './library';
export * from './errors';
interface OutboundBase {
  bytes: number;
  serialized: string;
  byteAccounting: 'application-json-not-transport' | 'application-json-not-transport-private-usage-redacted';
  accountId: string;
  readPaths: readonly string[];
}
export type OutboundAction = OutboundBase & (
  { phase: 'read'; purpose: string; requests: readonly ({ method: 'GET'; path: string } | { method: 'QUERY'; path: string; query: { orderBy: 'documentId'; limit: 50; startAfter: string | null } })[] } |
  { phase: 'write'; operations: readonly Operation[] }
);
export interface DataClientOptions {
  db: Firestore;
  auth: Auth;
  onOutbound?: (event: OutboundAction) => void;
  approveOutbound?: (event: OutboundAction) => Promise<void>;
  canaries?: readonly string[];
}
export interface LibraryItem { hash: string; template: TemplateDocument }
export interface Page<T> { items: T[]; cursor: string | null }
export interface ContributionReceipt { parent: TemplateDocument | null; teacher: TeacherDocument | null; retirement?: 'unreadable' | 'joined' | 'supported' }
type ChargedState = Pick<ProtocolState, 'uid' | 'used' | 'now' | 'tagSalt'> & { contracts: ContributionContracts };
export async function requireContributor(auth: Auth): Promise<string> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Verified Google sign-in required');
  const token = await getIdTokenResult(user, true);
  if (token.signInProvider !== 'google.com' || token.claims.email_verified !== true) throw new Error('Reauthenticate with a verified Google account');
  const member = await memberFromClaims(token.claims);
  if (auth.currentUser !== user) throw new Error('Account changed during identity check');
  return member;
}
function plain(value: unknown): value is DataDocument { return typeof value === 'object' && value !== null && !Array.isArray(value); }
function containsCanary(value: unknown, canary: string, content = false): boolean {
  if (typeof value === 'string') return content && value.includes(canary);
  if (Array.isArray(value)) return value.some(item => containsCanary(item, canary, content));
  return plain(value) && Object.entries(value).some(([key, item]) => containsCanary(item, canary, /^(anchors|canonical)$|text$/i.test(key)));
}
function parentDocument(value: unknown): TemplateDocument | null {
  if (value === undefined) return null;
  if (!plain(value) || typeof value.revealed !== 'boolean' || typeof value.trusted !== 'boolean' ||
      !Number.isInteger(value.teacherCount) || typeof value.teacherCount !== 'number' || value.teacherCount < 0 || value.teacherCount > 1024 ||
      value.trusted !== (value.revealed && value.teacherCount >= 2)) throw new Error('Invalid template state');
  if (value.revealed && (typeof value.canonical !== 'string' || !Array.isArray(value.anchors) ||
      !value.anchors.every(anchor => typeof anchor === 'string') || !plain(value.typeSupport) || !plain(value.senderSupport) || !plain(value.senderPlans))) throw new Error('Invalid revealed template');
  return value as unknown as TemplateDocument;
}
function teacherDocument(value: unknown): TeacherDocument | null {
  if (value === undefined) return null;
  if (!plain(value) || typeof value.hash !== 'string' || !['listener', 'paste', 'public-library'].includes(String(value.source)) ||
      value.auditVersion !== 'audit-a' || typeof value.withdrawn !== 'boolean') throw new Error('Invalid teacher state');
  if (value.source === 'public-library' && (value.onDeviceAudit !== false || value.sampleSetId !== 'zunvella-credit' ||
      !['on_device', 'in_cloud'].includes(String(value.inferenceSource)) || typeof value.canonical !== 'string' ||
      !Array.isArray(value.anchors) || !value.anchors.every(anchor => typeof anchor === 'string') ||
      serialize(value.anchors) !== value.canonical)) throw new Error('Invalid public-library teacher state');
  return value as unknown as TeacherDocument;
}
function usedCount(value: unknown): number {
  if (value === undefined) return 0;
  if (!plain(value) || typeof value.used !== 'number' || !Number.isInteger(value.used) || value.used < 1 || value.used > 256) throw new Error('Invalid usage state');
  return value.used;
}
function contributionSalt(value: unknown, prepared?: string): string {
  if (value === undefined) return prepared ?? createTagSalt();
  const salt = storedTagSalt(value as DataDocument);
  if (prepared && prepared !== salt) throw new Error('Contribution state changed; review again');
  return salt;
}
function confirmedDocument(value: unknown): ConfirmedDocument {
  if (!plain(value) || value.status !== 'confirmed' || typeof value.digest !== 'string' ||
      typeof value.proposerTag !== 'string' || !plain(value.confirmation) || !plain(value.payload) || typeof value.canonical !== 'string') throw new Error('Invalid confirmed reading');
  requireHash(value.digest); requireHash(value.proposerTag);
  return value as unknown as ConfirmedDocument;
}
export function createDataClient(options: DataClientOptions) {
  const { db, auth } = options;
  async function reader(): Promise<string> {
    await auth.authStateReady();
    if (!auth.currentUser) throw new Error('Reader authentication required');
    return auth.currentUser.uid;
  }
  async function get(path: string, source?: 'server', purpose?: string): Promise<DataDocument | undefined> {
    const uid = purpose ? await requireContributor(auth) : await reader();
    if (purpose) await approveReads(uid, [path], purpose);
    return (await (source === 'server' ? getDocFromServer(doc(db, path)) : getDoc(doc(db, path)))).data() as DataDocument | undefined;
  }
  async function probeRetirement(hash: string, tx: Pick<Transaction, 'get'>): Promise<RetirementProbe> {
    try {
      const marker = (await tx.get(doc(db, `retired/${hash}`))).data();
      return marker === undefined ? { status: 'absent' } : { status: 'present', marker };
    } catch (error) {
      if (plain(error) && error.code === 'permission-denied') return { status: 'legacy' };
      throw error;
    }
  }
  async function contributionParent(hash: string, tx: Pick<Transaction, 'get'>, retirement: RetirementProbe): Promise<{ parent: TemplateDocument | null; unavailable?: true }> {
    try { return { parent: parentDocument((await tx.get(doc(db, `templates/${hash}`))).data()) }; }
    catch (error) {
      if (plain(error) && error.code === 'permission-denied' && retirement.status === 'present' && exactKeys(retirement.marker, ['retiredAt'])) return { parent: null, unavailable: true };
      throw error;
    }
  }
  async function approveReads(accountId: string, readPaths: readonly string[], purpose: string,
    queryDetails?: { orderBy: 'documentId'; limit: 50; startAfter: string | null }, sessionUid = auth.currentUser?.uid): Promise<void> {
    const requests = readPaths.map(path => queryDetails ? { method: 'QUERY' as const, path, query: queryDetails } : { method: 'GET' as const, path });
    const serialized = JSON.stringify({ phase: 'read', purpose, accountId, requests });
    const event: OutboundAction = { phase: 'read', purpose, accountId, readPaths: [...readPaths], requests, serialized,
      bytes: new TextEncoder().encode(serialized).length, byteAccounting: 'application-json-not-transport' };
    await options.approveOutbound?.(event);
    if (auth.currentUser?.uid !== sessionUid) throw new Error('Account changed during outbound review');
    options.onOutbound?.(event);
  }
  async function reviewedTransaction<T>(accountId: string, readPaths: readonly string[],
    compose: (tx: Pick<Transaction, 'get'>) => Promise<{ operations: Operation[]; result: T }>, canaries: readonly string[] = [], sessionUid = auth.currentUser?.uid): Promise<T> {
    const prepared = await compose({ get: reference => {
      if (auth.currentUser?.uid !== sessionUid) throw new Error('Account changed during outbound review');
      return getDocFromServer(reference);
    } });
    assertWithdrawalBatch(prepared.operations);
    if (auth.currentUser?.uid !== sessionUid) throw new Error('Account changed during outbound review');
    const serialized = JSON.stringify({ phase: 'write', accountId, readPaths, operations: prepared.operations });
    const publicTeacher = prepared.operations.find(operation => operation.path.startsWith('templates/')
      && operation.path.includes('/teachers/') && operation.data.source === 'public-library');
    const publicSet = PUBLIC_SAMPLE_SETS.find(set => set.id === 'zunvella-credit')!;
    const publicAnchors = publicTeacher ? buildStructure(publicSet.samples.map(sample => sample.text), [publicSet.bankName]).anchors : [];
    const vettedPublic = publicTeacher !== undefined && publicTeacher.data.canonical === serialize(publicAnchors)
      && JSON.stringify(publicTeacher.data.anchors) === JSON.stringify(publicAnchors);
    for (const canary of [...options.canaries ?? [], ...canaries]) {
      if (canary && vettedPublic && publicAnchors.some(anchor => anchor.includes(canary))) continue;
      if (!canary || prepared.operations.some(operation => containsCanary(operation.data, canary))) throw new Error('Outbound canary rejected');
    }
    const publicOperations = structuredClone(prepared.operations).map(operation => { if (operation.path.startsWith('usage/')) { delete operation.data.tagSalt; operation.fieldUpdates = operation.fieldUpdates?.filter(update => update.path[0] !== 'tagSalt'); } return operation; });
    const publicSerialized = JSON.stringify({ phase: 'write', accountId, readPaths, operations: publicOperations });
    const event: OutboundAction = { phase: 'write', operations: publicOperations, accountId, readPaths: [...readPaths], serialized: publicSerialized,
      bytes: new TextEncoder().encode(serialized).length, byteAccounting: 'application-json-not-transport-private-usage-redacted' };
    await options.approveOutbound?.(event);
    if (auth.currentUser?.uid !== sessionUid) throw new Error('Account changed during outbound review');
    if (await requireContributor(auth) !== accountId) throw new Error('Account changed during outbound review');
    const result = await runTransaction(db, async tx => {
      if (await requireContributor(auth) !== accountId) throw new Error('Account changed during outbound review');
      if (auth.currentUser?.uid !== sessionUid) throw new Error('Account changed during outbound review');
      const current = await compose(tx);
      assertWithdrawalBatch(current.operations);
      if (JSON.stringify({ phase: 'write', accountId, readPaths, operations: current.operations }) !== serialized) throw new Error('Contribution state changed; review again');
      if (auth.currentUser?.uid !== sessionUid) throw new Error('Account changed during outbound review');
      // Rules enforce create-only permissions without disclosing private target documents.
      for (const operation of current.operations) {
        if (operation.delete) tx.delete(doc(db, operation.path));
        else if (!operation.fieldUpdates) tx.set(doc(db, operation.path), operation.data);
        else if (operation.fieldUpdates.length) {
          const [first, ...rest] = operation.fieldUpdates;
          tx.update(doc(db, operation.path), new FieldPath(...first.path), first.value === undefined ? deleteField() : first.value,
            ...rest.flatMap(update => [new FieldPath(...update.path), update.value === undefined ? deleteField() : update.value]));
        }
      }
      return current.result;
    }).catch(async error => {
      const usage = prepared.operations.find(operation => operation.path.startsWith('usage/') && operation.data.used === 1);
      if (usage && auth.currentUser?.uid === sessionUid) {
        const winner = (await getDocFromServer(doc(db, usage.path)).catch(cause => {
          if (error instanceof Error) error.cause = cause;
          throw error;
        })).data();
        if (plain(error) && error.code === 'permission-denied' && winner && storedTagSalt(winner) !== usage.data.tagSalt) throw new Error('Contribution state changed; review again');
      }
      throw error;
    });
    options.onOutbound?.(event);
    return result;
  }
  async function contribute(hash: string, compose: (state: ProtocolState, tx: Pick<Transaction, 'get'>) => Promise<Operation[]> | Operation[], charge = true,
    extraReads: (uid: string) => string[] = () => [], purpose = 'commit', canaries: readonly string[] = [], first = false): Promise<ContributionReceipt> {
    requireHash(hash);
    const uid = await requireContributor(auth);
    const sessionUid = auth.currentUser!.uid;
    let salt: string | undefined;
    const paths = [...(first ? [] : [`templates/${hash}`]), teacherPath(hash, uid), ...(charge ? [`usage/${uid}`, 'settings/security', 'settings/contracts'] : [])];
    const readPaths = [...paths, ...extraReads(uid)];
    await approveReads(uid, readPaths, purpose, undefined, sessionUid);
    return reviewedTransaction(uid, readPaths, async tx => {
      const retirement: RetirementProbe = purpose === 'commit' ? await probeRetirement(hash, tx) : { status: 'legacy' };
      if (retirement.status === 'present' && retirement.marker.admin === true) throw new TemplateRetiredError(true);
      const [parentState, records] = await Promise.all([
        first ? Promise.resolve({ parent: null, unavailable: undefined }) : contributionParent(hash, tx, retirement),
        Promise.all(paths.filter(path => path !== `templates/${hash}`).map(async path => [path, (await tx.get(doc(db, path))).data()] as const)).then(entries => new Map(entries)),
      ]);
      if (charge) validateContributionSettings(records.get('settings/security'), records.get('settings/contracts'));
      const usage = records.get(`usage/${uid}`);
      if (charge) salt = contributionSalt(usage, salt);
      const state: ProtocolState = { uid, tagSalt: salt, now: serverTimestamp(), parent: parentState.parent, parentUnavailable: parentState.unavailable, retirement,
        teacher: teacherDocument(records.get(teacherPath(hash, uid))), used: charge ? usedCount(usage) : 0 };
      const operations = await compose(state, tx);
      const parentWrite = operations.find(operation => operation.path === `templates/${hash}`);
      const teacherWrite = operations.find(operation => operation.path === teacherPath(hash, uid));
      const receipt: ContributionReceipt = { parent: state.parentUnavailable ? null : parentWrite ? parentDocument(parentWrite.data) : state.parent,
        teacher: teacherWrite ? teacherDocument(teacherWrite.data) : state.teacher,
        ...(state.parentUnavailable ? { retirement: parentWrite!.data.teacherCount === 1 ? 'supported' as const : 'joined' as const } : {}) };
      return { operations, result: receipt };
    }, canaries, sessionUid);
  }
  async function charged(compose: (state: ChargedState, tx: Pick<Transaction, 'get'>) => Promise<Operation[]> | Operation[], extraReads: (uid: string) => string[] = () => []): Promise<void> {
    const uid = await requireContributor(auth);
    const sessionUid = auth.currentUser!.uid;
    let salt: string | undefined;
    const paths = [`usage/${uid}`, 'settings/security', 'settings/contracts'];
    const readPaths = [...paths, ...extraReads(uid)];
    await approveReads(uid, readPaths, 'contribution', undefined, sessionUid);
    await reviewedTransaction(uid, readPaths, async tx => {
      const [snapshot, security, contracts] = await Promise.all(paths.map(path => tx.get(doc(db, path))));
      const settings = validateContributionSettings(security.data(), contracts.data());
      salt = contributionSalt(snapshot.data(), salt);
      return { operations: await compose({ uid, tagSalt: salt, used: usedCount(snapshot.data()), now: serverTimestamp(), contracts: settings }, tx), result: undefined };
    }, [], sessionUid);
  }
  async function list(path: string, constraints: QueryConstraint[], cursor?: string, source?: 'server'): Promise<Page<{ id: string; data: DataDocument }>> {
    await reader();
    const request = query(collection(db, path), ...constraints, orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(50));
    const result = await (source === 'server' ? getDocsFromServer(request) : getDocs(request));
    return { items: result.docs.map(item => ({ id: item.id, data: item.data() as DataDocument })), cursor: result.size === 50 ? result.docs.at(-1)!.id : null };
  }
  return {
    async inspectContribution(hash: string): Promise<ContributionReceipt> {
      requireHash(hash);
      const uid = await requireContributor(auth);
      const paths = [`templates/${hash}`, teacherPath(hash, uid), `retired/${hash}`];
      await approveReads(uid, paths, 'inspect');
      const tx = { get: getDocFromServer };
      const retirement = await probeRetirement(hash, tx);
      if (retirement.status === 'present' && retirement.marker.admin === true) throw new TemplateRetiredError(true);
      const [parentState, teacher] = await Promise.all([contributionParent(hash, tx, retirement), get(teacherPath(hash, uid), 'server')]);
      return { parent: parentState.parent, teacher: teacherDocument(teacher), ...(parentState.unavailable ? { retirement: 'unreadable' as const } : {}) };
    },
    commitTemplate: (input: TemplateContributionInput) =>
      contribute(input.hash, state => composeCommit(input.hash, input.source, input.anchors, input.onDeviceAudit, state, state.retirement, input.startQuorum,
        input.source === 'public-library' ? { sampleSetId: input.sampleSetId, inferenceSource: input.inferenceSource } : undefined), true, () => [`retired/${input.hash}`], 'commit', [...input.canaries ?? []]),
    startTemplate: (input: { hash: string; source: 'listener'; onDeviceAudit: true; canaries?: readonly string[] }) =>
      contribute(input.hash, state => composeCommit(input.hash, input.source, undefined, input.onDeviceAudit, state, state.retirement), true, () => [`retired/${input.hash}`], 'commit', [...input.canaries ?? []], true),
    castTypeVote: (hash: string, plan: TypingPlan) => contribute(hash, state => composeTypeVote(hash, plan, state), true, () => [], 'type'),
    lockTyping: (hash: string) => contribute(hash, state => composeLock(hash, state), true, () => [], 'lock'),
    castSenderVote: (hash: string, key: string, plan: SenderPlan) => contribute(hash, async (state, tx) => {
      requireHash(plan.readingDigest);
      const reading = confirmedDocument((await tx.get(doc(db, `readings/${hash}/confirmed/${plan.readingDigest}`))).data());
      return composeSenderVote(hash, key, plan, reading, state);
    }, true, () => [`readings/${hash}/confirmed/${plan.readingDigest}`], 'sender'),
    withdrawTeacher: (hash: string) => contribute(hash, async (state, tx) => composeWithdrawal(hash, state,
      state.parent?.trusted && state.parent.teacherCount === 2 ? await probeRetirement(hash, tx) : { status: 'legacy' }), false, () => [`retired/${hash}`], 'withdraw'),
    proposeReading: (hash: string, reading: Reading, context: ReadingContext) => contribute(hash, state => composeProposal(hash, reading, context, state), true, () => [], 'reading-propose'),
    commitBlindReading: (hash: string, reading: Reading, context: ReadingContext) => contribute(hash, state => composeBlind(hash, reading, context, state), true, () => [], 'reading-blind'),
    revealReading: (hash: string, proposerTag: string, reading: Reading, context: ReadingContext) => contribute(hash, async (state, tx) => {
      requireHash(proposerTag);
      const [tag, blind] = await Promise.all([
        tx.get(doc(db, `readings/${hash}/proposalTags/${proposerTag}`)),
        tx.get(doc(db, `readings/${hash}/confirmations/${state.uid}`)),
      ]);
      const value = blind.data() as DataDocument | undefined;
      if (value && (typeof value.digest !== 'string' || typeof value.accountTag !== 'string')) throw new Error('Invalid blind record');
      return composeReveal(hash, proposerTag, tag.data()?.createdAt,
        value ? { digest: value.digest as string, accountTag: value.accountTag as string } : null, reading, context, state);
    }, true, uid => [`readings/${hash}/proposalTags/${proposerTag}`, `readings/${hash}/confirmations/${uid}`], 'reading-confirm'),
    createPractice: (session: string, anchors: readonly string[]) => charged(state => composePractice(session, anchors, state)),
    addPracticeTemplate: (session: string, anchors: readonly string[]) => { requireSession(session); const path = `practice/${session}`; return charged(async (state, tx) => composePractice(session, anchors, state, (await tx.get(doc(db, path))).data()), () => [path]); },
    async getPractice(session: string, hash: string) { requireSession(session); requireHash(hash); return get(`practice/${session}/templates/${hash}`); },
    async listPractice(session: string, cursor?: string) { requireSession(session); return list(`practice/${session}/templates`, [], cursor); },
    async getTemplate(hash: string, source?: 'server') {
      requireHash(hash);
      const path = `templates/${hash}`, value = await get(path, source);
      try { return parentDocument(value); }
      catch (cause) {
        if (source === 'server') throw new InvalidServerDocumentError(path, cause);
        throw cause;
      }
    },
    getRetirementMarker: (hash: string) => { requireHash(hash); return get(`retired/${hash}`, 'server'); },
    async listLibrary(cursor?: string, source?: 'server'): Promise<Page<LibraryItem>> {
      const page = await list('templates', [where('revealed', '==', true), where('trusted', '==', true)], cursor, source);
      page.items.forEach(item => requireHash(item.id));
      return { items: page.items.map(item => ({ hash: item.id, template: parentDocument(item.data)! })), cursor: page.cursor };
    },
    async getOwnTeacher(hash: string) { const uid = await requireContributor(auth); return teacherDocument(await get(teacherPath(hash, uid), undefined, 'own-teacher')); },
    async getOwnUsage() { if (auth.currentUser?.isAnonymous) return undefined; const uid = await requireContributor(auth); return get(`usage/${uid}`, 'server'); },
    async getOwnProposal(hash: string) { requireHash(hash); const uid = await requireContributor(auth); const usage = await get(`usage/${uid}`, 'server', 'own-tag-salt'); if (!usage) return undefined; return get(`readings/${hash}/proposals/${await accountTag(hash, uid, contributionSalt(usage))}`, undefined, 'own-proposal'); },
    async getOwnBlind(hash: string) { requireHash(hash); const uid = await requireContributor(auth); return get(`readings/${hash}/confirmations/${uid}`, undefined, 'own-blind'); },
    async listProposalTags(hash: string, cursor?: string) {
      requireHash(hash); if (cursor) requireHash(cursor);
      const uid = await requireContributor(auth), path = `readings/${hash}/proposalTags`;
      await approveReads(uid, [path], 'proposal-tags', { orderBy: 'documentId', limit: 50, startAfter: cursor ?? null });
      return list(path, [], cursor);
    },
    async listConfirmedReadings(hash: string, cursor?: string) {
      requireHash(hash);
      const page = await list(`readings/${hash}/confirmed`, [where('status', '==', 'confirmed')], cursor);
      return { items: page.items.map(item => confirmedDocument(item.data)), cursor: page.cursor };
    },
    async getConfirmedReading(hash: string, digest: string, source?: 'server') {
      requireHash(hash); requireHash(digest);
      const path = `readings/${hash}/confirmed/${digest}`, value = await get(path, source);
      try { return value ? confirmedDocument(value) : null; }
      catch (cause) {
        if (source === 'server') throw new InvalidServerDocumentError(path, cause);
        throw cause;
      }
    },
    async getProofSheet(hash: string) {
      requireHash(hash);
      const parent = parentDocument(await get(`templates/${hash}`));
      if (!parent) throw new Error('Template not found');
      const typing = await verifyPublicTemplate(hash, parent);
      if (!parent.trusted || !parent.typing || (parent.typeSupport?.[parent.typing.digest] ?? 0) < 2) return proofSheet(hash, parent, []);
      const records: ConfirmedDocument[] = [];
      let cursor: string | undefined;
      do {
        const page = await list(`readings/${hash}/confirmed`, [where('status', '==', 'confirmed')], cursor);
        for (const item of page.items) {
          requireHash(item.id);
          const confirmed = confirmedDocument(item.data);
          checkConfirmed(confirmed, hash, item.id);
          const payload = confirmed.payload;
          if (typeof payload.modelKey !== 'string' || !/^[A-Za-z0-9._-]{1,128}$/.test(payload.modelKey) ||
              typeof payload.tariffId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(payload.tariffId)) throw new Error('Invalid confirmed registry path');
          const context: ReadingContext = { model: modelContext(payload.modelKey, await get(`models/${payload.modelKey}`)), hash, typingDigest: parent.typing.digest };
          if (payload.tariffId !== 'none') context.tariff = tariffContext(payload.tariffId, await get(`tariffs/${payload.tariffId}`));
          assertKindEvidence(parent.anchors!, payload.kind, typing!);
          if (await readingDigest(payload, typing!, context) !== item.id || readingCanonical(payload, typing!, context) !== confirmed.canonical) throw new Error('Confirmed reading digest mismatch');
          records.push(confirmed);
        }
        cursor = page.cursor ?? undefined;
      } while (cursor);
      return proofSheet(hash, parent, records);
    },
    getSecurity: () => get('settings/security'),
    getContracts: (source?: 'server') => get('settings/contracts', source),
    getModel: (key: string, source?: 'server') => { if (!/^[A-Za-z0-9._-]{1,128}$/.test(key)) throw new Error('Invalid model key'); return get(`models/${key}`, source); },
    getTariff: (id: string, source?: 'server') => { if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error('Invalid tariff'); return get(`tariffs/${id}`, source); },
    getPhrasebook: (lang: string, source?: 'server') => { if (!['en', 'ha', 'sw', 'hi', 'fr'].includes(lang)) throw new Error('Invalid language'); return get(`phrasebooks/PHRASEBOOK-A/languages/${lang}`, source); },
    getAudio: (lang: string, id: string, source?: 'server') => { if (!['en', 'ha', 'sw', 'hi', 'fr'].includes(lang) || !/^[a-z-]{1,64}$/.test(id)) throw new Error('Invalid audio path'); return get(`audio/${lang}/clips/${id}`, source); },
    async enrolSender(key: string) {
      validateSender(key); const senderHash = await senderDigest(key);
      await charged(state => { const target = `senderGroups/${senderHash}/teachers/${state.uid}`;
        return [{ path: target, data: { senderKey: key, senderHash, createdAt: state.now, withdrawn: false } }, usageOperation(state.uid, state.used, 'enrol', target, state.now, state.tagSalt)]; });
    },
    async withdrawSender(key: string) {
      validateSender(key); const senderHash = await senderDigest(key); const uid = await requireContributor(auth);
      const target = `senderGroups/${senderHash}/teachers/${uid}`;
      await approveReads(uid, [target], 'withdraw-sender');
      await reviewedTransaction(uid, [target], async tx => { const snapshot = await tx.get(doc(db, target));
        const data = snapshot.data(); if (!data || data.withdrawn !== false) throw new Error('No active enrolment');
        return { operations: [{ path: target, data: { ...data, withdrawn: true } }], result: undefined }; });
    },
    async getOwnEnrolment(key: string) { validateSender(key); const uid = await requireContributor(auth); return get(`senderGroups/${await senderDigest(key)}/teachers/${uid}`, undefined, 'own-enrolment'); },
    async getCandidate(senderHash: string, candidateHash: string, digest: string) { requireHash(senderHash); requireHash(candidateHash); requireHash(digest); return get(`senderGroups/${senderHash}/candidates/${candidateHash}/typings/${digest}`, undefined, 'restricted-candidate'); },
    async createCandidate(key: string, anchors: readonly string[], plan: TypingPlan) {
      validateSender(key); validateTyping(plan, anchors.length - 1);
      const senderHash = await senderDigest(key), candidateHash = await skeletonHash(anchors), typing = await wireTyping(plan);
      await charged(async state => { validateClosedAnchors(anchors, state.contracts.verifiedSenderNames[key] ?? []);
        const target = `senderGroups/${senderHash}/candidates/${candidateHash}/typings/${typing.digest}`;
        return [{ path: target, data: { senderHash, canonical: serialize(anchors), anchors: [...anchors], typing, candidateHash,
          creatorTag: await behaviourDigest(senderHash, candidateHash, state.uid, state.tagSalt!), status: 'restricted', createdAt: state.now } }, usageOperation(state.uid, state.used, 'candidate', target, state.now, state.tagSalt)]; });
    },
    async confirmBehaviour(senderHash: string, candidateHash: string, plan: TypingPlan, checkedSamples: number) {
      requireHash(senderHash); requireHash(candidateHash);
      if (!Number.isInteger(checkedSamples) || checkedSamples < 4 || checkedSamples > 16) throw new Error('Four to sixteen local samples required');
      const digest = await typingDigest(plan);
      const candidatePath = `senderGroups/${senderHash}/candidates/${candidateHash}/typings/${digest}`;
      await charged(async (state, tx) => { const candidate = (await tx.get(doc(db, candidatePath))).data();
        const tag = await behaviourDigest(senderHash, candidateHash, state.uid, state.tagSalt!);
        if (!candidate || candidate.senderHash !== senderHash || candidate.candidateHash !== candidateHash || candidate.creatorTag === tag || candidate.typing?.digest !== digest) throw new Error('Independent matching candidate required');
        const target = `${candidatePath}/confirmations/${state.uid}`;
        return [{ path: target, data: { candidateHash, senderHash, typingDigest: digest, accountTag: tag, passed: true, checkedSamples, createdAt: state.now } }, usageOperation(state.uid, state.used, 'behaviour', target, state.now, state.tagSalt)]; }, () => [candidatePath]);
    },
  };
}
export type DataClient = ReturnType<typeof createDataClient>;
