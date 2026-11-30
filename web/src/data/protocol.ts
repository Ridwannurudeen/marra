import {
  admit, assertKindEvidence, assertSemanticEvidence, buildStructure, RS, sha256,
  exactKeys, isHash, readingCanonical, readingDigest, serialize, skeletonHash, senderDigest,
  typingCanonical, typingDigest, validateSender, validateTyping,
  type Reading, type ReadingContext, type SenderPlan, type TypingPlan,
} from '../../../engine/ts/src/index';
import { TemplateRetiredError } from './errors';
import { PUBLIC_SAMPLE_SETS } from './public-samples';

export interface PublicLibraryProvenance {
  sampleSetId: 'zunvella-credit';
  inferenceSource: 'on_device' | 'in_cloud';
}
export type TemplateContributionInput = { hash: string; canaries?: readonly string[] } & (
  { source: 'listener' | 'paste'; anchors?: readonly string[]; onDeviceAudit: true; startQuorum?: true } |
  { source: 'public-library'; anchors: readonly string[]; onDeviceAudit: false; startQuorum?: never } & PublicLibraryProvenance
);

export type DataDocument = Record<string, unknown>;
export class InvalidServerDocumentError extends Error {
  constructor(readonly path: string, cause: unknown) {
    super('Invalid server document: ' + path, { cause });
    this.name = 'InvalidServerDocumentError';
  }
}
export type WireTyping = TypingPlan & { canonical: string; digest: string };
export interface TemplateDocument {
  revealed: boolean;
  teacherCount: number;
  trusted: boolean;
  canonical?: string;
  anchors?: string[];
  typeSupport?: Record<string, number>;
  typing?: WireTyping | null;
  senderSupport?: Record<string, number>;
  senderPlans?: Record<string, SenderPlan>;
}
export interface TeacherDocument {
  hash: string;
  source: 'listener' | 'paste' | 'public-library';
  onDeviceAudit?: false;
  inferenceSource?: PublicLibraryProvenance['inferenceSource'];
  sampleSetId?: PublicLibraryProvenance['sampleSetId'];
  canonical?: string;
  anchors?: string[];
  auditVersion: 'audit-a';
  createdAt: unknown;
  withdrawn: boolean;
  withdrawnAt: unknown;
  typeVote: WireTyping | null;
  senderVote: { key: string; plan: SenderPlan } | null;
}
export interface ConfirmedDocument {
  status: 'confirmed';
  digest: string;
  proposerTag: string;
  createdAt: unknown;
  confirmation: {
    accountTag: string; digest: string; promptVersion: 'explain-a'; modelKey: string;
    modelVersion: string; temperature: 0; confirmedAt: unknown;
  };
  payload: Reading;
  canonical: string;
}
export interface FieldUpdate { path: string[]; value: unknown }
export interface Operation { path: string; data: DataDocument; fieldUpdates?: FieldUpdate[]; delete?: true }
export type RetirementProbe = { status: 'legacy' | 'absent' } | { status: 'present'; marker: DataDocument };
export function assertWithdrawalBatch(operations: readonly Operation[]): void {
  const memberships = operations.filter(operation => /^(templates|senderGroups)\/[A-F0-9]{64}\/teachers\/[A-F0-9]{64}$/.test(operation.path));
  const withdrawals = memberships.filter(operation => operation.data.withdrawn === true);
  if (withdrawals.length > 1) throw new Error('Only one withdrawal per batch is allowed');
  if (withdrawals.length && memberships.some(operation => !operation.fieldUpdates && operation.data.withdrawn === false)) throw new Error('A withdrawal cannot share a batch with a join');
}
function plain(value: unknown): value is DataDocument {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
}
export function updateOperation(path: string, before: DataDocument, data: DataDocument): Operation {
  const fieldUpdates: FieldUpdate[] = [];
  function changed(prefix: string[], old: DataDocument, next: DataDocument): void {
    for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
      if (Object.is(old[key], next[key])) continue;
      const field = [...prefix, key];
      if (plain(old[key]) && plain(next[key])) changed(field, old[key], next[key]);
      else fieldUpdates.push({ path: field, value: next[key] });
    }
  }
  changed([], before, data);
  return { path, data, fieldUpdates };
}
export type Action = 'commit' | 'type' | 'sender' | 'lock' | 'reading-propose' |
  'reading-blind' | 'reading-confirm' | 'practice' | 'enrol' | 'candidate' | 'behaviour';
export interface ProtocolState {
  uid: string; now: unknown; used: number; tagSalt?: string;
  parent: TemplateDocument | null; teacher: TeacherDocument | null; parentUnavailable?: true; retirement?: RetirementProbe;
}
export function requireHash(hash: string): void {
  if (!isHash(hash)) throw new Error('Invalid hash');
}
export function requireSession(session: string): void {
  if (!/^[A-Za-z0-9_-]{22}$/.test(session)) throw new Error('Invalid practice session');
}
export function teacherPath(hash: string, uid: string): string {
  requireHash(hash);
  requireHash(uid);
  return `templates/${hash}/teachers/${uid}`;
}
export function usageOperation(uid: string, used: number, action: Action, target: string, now: unknown, tagSalt: string | undefined): Operation {
  requireHash(uid);
  if (!isHash(tagSalt)) throw new Error('Private usage salt required');
  if (!Number.isInteger(used) || used < 0 || used >= 256) throw new Error('Contribution budget exhausted');
  return { path: `usage/${uid}`,
    data: { used: used + 1, updatedAt: now, action, target, tagSalt } };
}
function active(state: ProtocolState): { parent: TemplateDocument; teacher: TeacherDocument } {
  if (!state.parent?.revealed || !state.teacher || state.teacher.withdrawn) throw new Error('Active teacher required');
  return { parent: state.parent, teacher: state.teacher };
}
export function requireReady(parent: TemplateDocument): WireTyping {
  if (!parent.revealed || !parent.trusted || !parent.typing ||
      parent.teacherCount < 2 || (parent.typeSupport?.[parent.typing.digest] ?? 0) < 2) throw new Error('Template is not ready');
  return parent.typing;
}
export async function wireTyping(plan: TypingPlan, blankCount?: number): Promise<WireTyping> {
  validateTyping(plan, blankCount);
  return { ...plan, slots: [...plan.slots], canonical: typingCanonical(plan), digest: await typingDigest(plan) };
}
export async function composeCommit(hash: string, source: TeacherDocument['source'], anchors: readonly string[] | undefined,
  audit: boolean, state: ProtocolState, retirement: RetirementProbe = { status: 'legacy' }, startQuorum = false,
  publicLibrary?: PublicLibraryProvenance): Promise<Operation[]> {
  const target = teacherPath(hash, state.uid);
  if (retirement.status === 'present') {
    if (retirement.marker.admin === true) throw new TemplateRetiredError(true);
    if (!exactKeys(retirement.marker, ['retiredAt'])) throw new Error('Invalid retirement marker');
  }
  if (source === 'public-library') {
    if (audit !== false || !publicLibrary || publicLibrary.sampleSetId !== 'zunvella-credit' ||
        !['on_device', 'in_cloud'].includes(publicLibrary.inferenceSource)) throw new Error('Invalid public-library provenance');
    const set = PUBLIC_SAMPLE_SETS.find(item => item.id === publicLibrary.sampleSetId)!;
    const expected = buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors;
    if (!anchors || serialize(anchors) !== serialize(expected) || await skeletonHash(anchors) !== hash) throw new Error('Public-library preimage mismatch');
    if (startQuorum || state.parentUnavailable || state.parent?.revealed || retirement.status === 'present') throw new Error('Public-library requires an unrevealed template');
  } else {
    if (audit !== true) throw new Error('Verified on-device audit required');
    if (source !== 'listener' && source !== 'paste' || publicLibrary) throw new Error('Invalid teacher source');
  }
  if (state.teacher) throw new Error('Account already contributed');
  const old = state.parent;
  if (startQuorum && (retirement.status !== 'present' || !state.parentUnavailable && (!old?.revealed || old.trusted || old.teacherCount !== 0))) throw new Error('First support requires a retired template');
  let parent: TemplateDocument | null;
  if (state.parentUnavailable) {
    if (retirement.status !== 'present') throw new Error('Client retirement marker required');
    parent = null;
  } else if (!old || (!old.revealed && old.teacherCount === 0)) {
    if (source !== 'listener' && source !== 'public-library') throw new Error('A paste cannot start a production template');
    parent = { revealed: false, teacherCount: 1, trusted: false };
  } else if (!old.revealed) {
    if (old.teacherCount !== 1 || !anchors) throw new Error('Second commitment requires the local preimage');
    admit(anchors);
    if (await skeletonHash(anchors) !== hash) throw new Error('Preimage does not match commitment');
    parent = { revealed: true, teacherCount: 2, trusted: true, canonical: serialize(anchors), anchors: [...anchors],
      typeSupport: {}, typing: null, senderSupport: {}, senderPlans: {} };
  } else {
    if (old.teacherCount >= 1024) throw new Error('Template support limit reached');
    parent = { ...old, teacherCount: old.teacherCount + 1, trusted: old.teacherCount + 1 >= 2 };
  }
  const teacher: TeacherDocument = { hash, source, auditVersion: 'audit-a', createdAt: state.now,
    withdrawn: false, withdrawnAt: null, typeVote: null, senderVote: null,
    ...(source === 'public-library' ? { ...publicLibrary!, onDeviceAudit: false as const, canonical: serialize(anchors!), anchors: [...anchors!] } : {}) };
  return [ parent === null ? { path: `templates/${hash}`, data: { teacherCount: startQuorum ? 1 : 2, trusted: !startQuorum },
    fieldUpdates: [{ path: ['teacherCount'], value: startQuorum ? 1 : 2 }, { path: ['trusted'], value: !startQuorum }] } :
    old ? updateOperation(`templates/${hash}`, { ...old }, { ...parent }) : { path: `templates/${hash}`, data: { ...parent } },
    { path: target, data: { ...teacher } },
    usageOperation(state.uid, state.used, 'commit', target, state.now, state.tagSalt),
    ...(retirement.status === 'present' && !startQuorum && (state.parentUnavailable || old?.trusted === false && old.teacherCount === 1 && parent?.trusted && parent.teacherCount === 2)
      ? [{ path: `retired/${hash}`, data: {}, delete: true as const }] : []) ];
}
export async function composeTypeVote(hash: string, plan: TypingPlan, state: ProtocolState): Promise<Operation[]> {
  const { parent, teacher } = active(state);
  if (teacher.typeVote) throw new Error('Type ballot is immutable');
  const typing = await wireTyping(plan, parent.anchors!.length - 1);
  assertSemanticEvidence(parent.anchors!, typing.direction);
  const oldSupport = parent.typeSupport?.[typing.digest] ?? 0;
  if (!Number.isInteger(oldSupport) || oldSupport < 0) throw new Error('Invalid type support state');
  const support = { ...parent.typeSupport, [typing.digest]: oldSupport + 1 };
  if (Object.keys(support).length > 32) throw new Error('Type support limit reached');
  const next = { ...parent, typeSupport: support, typing: parent.typing ?? (support[typing.digest] >= 2 && support[typing.digest] * 2 > parent.teacherCount ? typing : null) };
  const target = teacherPath(hash, state.uid);
  return [updateOperation(`templates/${hash}`, { ...parent }, next),
    updateOperation(target, { ...teacher }, { ...teacher, typeVote: typing }),
    usageOperation(state.uid, state.used, 'type', target, state.now, state.tagSalt)];
}
export function composeLock(hash: string, state: ProtocolState): Operation[] {
  const { parent, teacher } = active(state);
  if (parent.typing || !teacher.typeVote || (parent.typeSupport?.[teacher.typeVote.digest] ?? 0) < 2 || (parent.typeSupport?.[teacher.typeVote.digest] ?? 0) * 2 <= parent.teacherCount) throw new Error('Typing cannot lock');
  const target = `templates/${hash}`;
  return [updateOperation(target, { ...parent }, { ...parent, typing: teacher.typeVote }),
    usageOperation(state.uid, state.used, 'lock', target, state.now, state.tagSalt)];
}
export async function composeSenderVote(hash: string, key: string, plan: SenderPlan, reading: ConfirmedDocument, state: ProtocolState): Promise<Operation[]> {
  if (!exactKeys(plan, ['readingDigest', 'typingDigest', 'kind', 'effect', 'feeMode'])) throw new Error('Sender plan has unexpected fields');
  requireHash(plan.readingDigest); requireHash(plan.typingDigest);
  const { parent, teacher } = active(state);
  const typing = requireReady(parent);
  validateSender(key);
  if (teacher.source !== 'listener' || teacher.senderVote || teacher.typeVote?.digest !== typing.digest) throw new Error('Listener with winning immutable type ballot required');
  if (reading.status !== 'confirmed' || plan.readingDigest !== reading.digest || plan.typingDigest !== typing.digest || reading.payload.hash !== hash ||
      reading.payload.typingDigest !== plan.typingDigest || reading.payload.kind !== plan.kind ||
      reading.payload.effect !== plan.effect || reading.payload.feeMode !== plan.feeMode) throw new Error('Sender semantics mismatch');
  const pair = await senderPair(key, plan.readingDigest);
  const existing = parent.senderPlans?.[pair];
  if (existing && Object.keys(plan).some(field => existing[field as keyof SenderPlan] !== plan[field as keyof SenderPlan])) throw new Error('Sender plan is immutable');
  const oldSupport = parent.senderSupport?.[pair] ?? 0;
  if (!Number.isInteger(oldSupport) || oldSupport < 0) throw new Error('Invalid sender support state');
  const support = { ...parent.senderSupport, [pair]: oldSupport + 1 };
  if (Object.keys(support).length > 32) throw new Error('Sender support limit reached');
  const target = teacherPath(hash, state.uid);
  return [updateOperation(`templates/${hash}`, { ...parent }, { ...parent, senderSupport: support, senderPlans: { ...parent.senderPlans, [pair]: plan } }),
    updateOperation(target, { ...teacher }, { ...teacher, senderVote: { key, plan } }),
    usageOperation(state.uid, state.used, 'sender', target, state.now, state.tagSalt)];
}
function decrement(support: Record<string, number>, key: string): Record<string, number> {
  const next = { ...support };
  if (!Number.isInteger(next[key]) || next[key] < 1) throw new Error('Invalid support state');
  if (next[key] === 1) delete next[key]; else next[key]--;
  return next;
}
export async function composeWithdrawal(hash: string, state: ProtocolState, retirement: RetirementProbe = { status: 'legacy' }): Promise<Operation[]> {
  if (!state.parent || !state.teacher || state.teacher.withdrawn || state.parent.teacherCount < 1) throw new Error('No active contribution');
  const parent = { ...state.parent, teacherCount: state.parent.teacherCount - 1 };
  parent.trusted = parent.revealed && parent.teacherCount >= 2;
  if (state.teacher.typeVote) parent.typeSupport = decrement(parent.typeSupport!, state.teacher.typeVote.digest);
  if (state.teacher.senderVote) {
    const key = await senderPair(state.teacher.senderVote.key, state.teacher.senderVote.plan.readingDigest);
    parent.senderSupport = decrement(parent.senderSupport!, key);
    if (!parent.senderSupport[key]) { parent.senderPlans = { ...parent.senderPlans }; delete parent.senderPlans[key]; }
  }
  const retiring = state.parent.trusted && !parent.trusted;
  if (retiring && retirement.status === 'present') throw new TemplateRetiredError(false);
  return [updateOperation(`templates/${hash}`, { ...state.parent }, { ...parent }),
    updateOperation(teacherPath(hash, state.uid), { ...state.teacher }, { ...state.teacher, withdrawn: true, withdrawnAt: state.now }),
    ...(retiring && retirement.status === 'absent' ? [
      { path: `retired/${hash}`, data: { retiredAt: state.now } },
      { path: `retirementRequests/${state.uid}`, data: { hash, updatedAt: state.now } },
    ] : [])];
}
export async function prepareReading(hash: string, reading: Reading, context: ReadingContext, state: ProtocolState): Promise<{ digest: string; canonical: string; tag: string }> {
  const { parent } = active(state);
  const typing = requireReady(parent);
  if (Object.is(reading.temperature, -0)) throw new Error('Integer zero temperature required');
  if (Object.is(reading.tariffPage, -0)) throw new Error('Integer zero tariff page required');
  if (reading.hash !== hash || reading.typingDigest !== typing.digest) throw new Error('Reading binding mismatch');
  assertKindEvidence(parent.anchors!, reading.kind, typing);
  const base: TypingPlan = { version: typing.version, direction: typing.direction, moneyProfile: typing.moneyProfile, slots: typing.slots };
  return { digest: await readingDigest(reading, base, context), canonical: readingCanonical(reading, base, context), tag: await accountTag(hash, state.uid, state.tagSalt) };
}
export async function composeProposal(hash: string, reading: Reading, context: ReadingContext, state: ProtocolState): Promise<Operation[]> {
  const { digest, tag } = await prepareReading(hash, reading, context, state);
  const target = `readings/${hash}/proposals/${tag}`;
  return [{ path: target, data: { status: 'pending', digest, proposerTag: tag, createdAt: state.now, confirmation: null } },
    { path: `readings/${hash}/proposalTags/${tag}`, data: { createdAt: state.now } },
    usageOperation(state.uid, state.used, 'reading-propose', target, state.now, state.tagSalt)];
}
export async function composeBlind(hash: string, reading: Reading, context: ReadingContext, state: ProtocolState): Promise<Operation[]> {
  const { digest, tag } = await prepareReading(hash, reading, context, state);
  const target = `readings/${hash}/confirmations/${state.uid}`;
  return [{ path: target, data: { digest, accountTag: tag, createdAt: state.now } },
    usageOperation(state.uid, state.used, 'reading-blind', target, state.now, state.tagSalt)];
}
export async function composeReveal(hash: string, proposerTag: string, proposalCreatedAt: unknown,
  blind: { digest: string; accountTag: string } | null, reading: Reading, context: ReadingContext, state: ProtocolState): Promise<Operation[]> {
  requireHash(proposerTag);
  const { digest, canonical, tag } = await prepareReading(hash, reading, context, state);
  if (proposerTag === tag || !blind || blind.digest !== digest || blind.accountTag !== tag || proposalCreatedAt == null) throw new Error('Prior independent matching blind commitment required');
  const target = `readings/${hash}/confirmed/${digest}`;
  return [{ path: target, data: { status: 'confirmed', digest, proposerTag, createdAt: proposalCreatedAt,
    confirmation: { accountTag: tag, digest, promptVersion: reading.promptVersion, modelKey: reading.modelKey,
      modelVersion: reading.modelVersion, temperature: 0, confirmedAt: state.now }, payload: reading, canonical } },
    usageOperation(state.uid, state.used, 'reading-confirm', target, state.now, state.tagSalt)];
}
export async function googleMember(subject: string): Promise<string> {
  if (typeof subject !== 'string' || !subject) throw new Error('Verified Google subject required');
  return sha256(`MARRA-MEMBER-A${RS}${subject}`);
}
export async function memberFromClaims(claims: Record<string, unknown>): Promise<string> {
  const firebase = claims.firebase;
  if (!plain(firebase) || firebase.sign_in_provider !== 'google.com' || claims.email_verified !== true || !plain(firebase.identities)) throw new Error('Reauthenticate with a verified Google account');
  const subjects = firebase.identities['google.com'];
  if (!Array.isArray(subjects) || subjects.length !== 1 || typeof subjects[0] !== 'string' || !subjects[0]) throw new Error('Exactly one Google identity required');
  return googleMember(subjects[0]);
}
export function createTagSalt(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))].map(byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}
export function storedTagSalt(usage: DataDocument): string {
  if (!isHash(usage.tagSalt)) throw new Error('Contribution data requires administrative salt migration.');
  return usage.tagSalt;
}
export async function accountTag(hash: string, member: string, tagSalt: string | undefined): Promise<string> {
  requireHash(hash); requireHash(member);
  if (!isHash(tagSalt)) throw new Error('Private usage salt required');
  return sha256(`MARRA-READING-B${RS}${hash}${RS}${member}${RS}${tagSalt}`);
}
export async function behaviourDigest(senderHash: string, candidateHash: string, member: string, tagSalt: string | undefined): Promise<string> {
  requireHash(senderHash); requireHash(candidateHash); requireHash(member);
  if (!isHash(tagSalt)) throw new Error('Private usage salt required');
  return sha256(`MARRA-BEHAVIOUR-B${RS}${senderHash}${RS}${candidateHash}${RS}${member}${RS}${tagSalt}`);
}
export async function senderPair(key: string, reading: string): Promise<string> {
  requireHash(reading);
  return `${await senderDigest(key)}:${reading}`;
}
export { senderDigest };
