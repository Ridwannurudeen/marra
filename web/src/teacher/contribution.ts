import { installFrame, isHash, serialize, skeletonHash, typingDigest, type PreparedTeaching } from '../../../engine/ts/src/index';
import type { ContributionReceipt, DataClient, PublicLibraryProvenance, TeacherDocument, TemplateDocument } from '../data';
import { buildStructure } from '../../../engine/ts/src/index';
import { PUBLIC_SAMPLE_SETS } from '../data/public-samples';
import type { createPublicTeacher } from './public';
import type { TeachingService } from './teaching';
import { TeacherError } from './nano';
type ContributionClient = Pick<DataClient, 'inspectContribution' | 'commitTemplate' | 'castTypeVote'>;
export interface ContributionState {
  phase: 'missing' | 'waiting' | 'revealed' | 'committed' | 'withdrawn' | 'voted' | 'retired';
  canCommit: boolean;
  canVote: boolean;
  count: number | null;
}
class PreparedContribution {
  private busy = false;
  constructor(private readonly client: ContributionClient, private readonly value: PreparedTeaching, private readonly canaries: readonly string[], readonly copiedValueCount: number,
    private readonly publicLibrary?: PublicLibraryProvenance) {}
  get prepared(): PreparedTeaching { return structuredClone(this.value); }
  get inferenceSource(): 'on_device' | 'in_cloud' { return this.publicLibrary?.inferenceSource ?? 'on_device'; }
  async inspect(): Promise<ContributionState> {
    const { parent, teacher, retirement } = await this.client.inspectContribution(this.value.hash);
    return this.state(parent, teacher, retirement);
  }
  private state(parent: TemplateDocument | null, teacher: TeacherDocument | null, retirement?: ContributionReceipt['retirement']): ContributionState {
    if (parent?.revealed && parent.canonical !== this.value.canonical) throw new Error('Local preimage does not match the released template');
    const count = retirement === 'unreadable' ? null : retirement === 'joined' ? 2 : retirement === 'supported' ? 1 : parent?.teacherCount ?? 0;
    if (teacher?.withdrawn) return { phase: 'withdrawn', count, canCommit: false, canVote: false };
    if (teacher?.typeVote) return { phase: 'voted', count, canCommit: false, canVote: false };
    if (retirement === 'unreadable') return { phase: 'retired', count, canCommit: !teacher, canVote: false };
    if (retirement === 'joined' || retirement === 'supported') return { phase: 'committed', count, canCommit: false, canVote: true };
    if (!parent || (!parent.revealed && count === 0)) return { phase: 'missing', count, canCommit: Boolean(this.publicLibrary) && !teacher, canVote: false };
    if (!parent.revealed) return { phase: 'waiting', count, canCommit: !teacher && count === 1, canVote: false };
    return { phase: teacher ? 'committed' : 'revealed', count, canCommit: !teacher, canVote: Boolean(teacher) };
  }
  async commit(startQuorum = false): Promise<ContributionState> {
    if (this.busy) throw new Error('Contribution already in progress');
    this.busy = true;
    try {
      const state = await this.inspect();
      if (startQuorum && state.phase !== 'retired') throw new Error('Only a retired template can start a new quorum');
      if (!state.canCommit) throw new Error('A paste cannot start or repeat a production commitment');
      if (this.publicLibrary && (startQuorum || state.phase === 'retired' || state.phase === 'revealed')) throw new Error('Public-library requires an unrevealed template');
      const receipt = await this.client.commitTemplate(this.publicLibrary
        ? { hash: this.value.hash, source: 'public-library', anchors: [...this.value.anchors], onDeviceAudit: false, canaries: [...this.canaries], ...this.publicLibrary }
        : { hash: this.value.hash, source: 'paste', anchors: [...this.value.anchors], onDeviceAudit: true, canaries: [...this.canaries], ...(startQuorum ? { startQuorum: true as const } : {}) });
      return this.state(receipt.parent, receipt.teacher, receipt.retirement);
    } finally { this.busy = false; }
  }
  async vote(): Promise<ContributionState> {
    if (this.busy) throw new Error('Contribution already in progress');
    this.busy = true;
    try {
      if (!(await this.inspect()).canVote) throw new Error('An active revealed commitment is required before a type ballot');
      const receipt = await this.client.castTypeVote(this.value.hash, structuredClone(this.value.typing));
      return this.state(receipt.parent, receipt.teacher);
    } finally { this.busy = false; }
  }
}
export async function preparePublicLibraryContribution(client: ContributionClient, teacher: Pick<ReturnType<typeof createPublicTeacher>, 'prepare'>,
  sampleSetId: string, signal?: AbortSignal): Promise<PreparedContribution> {
  if (signal?.aborted) throw new TeacherError('cancelled');
  const set = typeof sampleSetId === 'string' && sampleSetId === 'zunvella-credit'
    ? PUBLIC_SAMPLE_SETS.find(item => item.id === sampleSetId) : undefined;
  if (!set) throw new TeacherError('source', undefined, 'SOURCE', 'public-library-id');
  const result = await teacher.prepare(set.id, signal);
  const origin = result.inferenceSource;
  if (!['on_device', 'in_cloud'].includes(origin) || !result.calls.length ||
      result.calls.some(call => call.inferenceSource !== 'on_device' && call.inferenceSource !== 'in_cloud') ||
      origin !== (result.calls.some(call => call.inferenceSource === 'in_cloud') ? 'in_cloud' : 'on_device')) throw new TeacherError('source', origin);
  const prepared = result.prepared;
  const expected = buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors;
  if (!('source' in prepared) || prepared.source !== 'paste' || prepared.observedSource !== false ||
      serialize(expected) !== prepared.canonical || serialize(prepared.anchors) !== prepared.canonical ||
      result.commitDisclosure.hash !== prepared.hash || await skeletonHash(prepared.anchors) !== prepared.hash ||
      await typingDigest(prepared.typing) !== prepared.typingDigest) throw new TeacherError('response');
  await installFrame({ hash: prepared.hash, canonical: prepared.canonical, typing: prepared.typing });
  if (signal?.aborted) throw new TeacherError('cancelled');
  return new PreparedContribution(client, structuredClone(prepared), [...result.canaries], result.copiedValueCount,
    { sampleSetId: 'zunvella-credit', inferenceSource: origin });
}
/** This entry point runs the teaching service; it never accepts an imported preparation or QR object. */
export async function prepareTeacherContribution(client: ContributionClient, service: Pick<TeachingService, 'preparePublic'>,
  samples: readonly string[], existingHash: string, signal?: AbortSignal): Promise<PreparedContribution> {
  if (signal?.aborted) throw new TeacherError('cancelled');
  if (!isHash(existingHash)) throw new TeacherError('source', undefined, 'SOURCE', 'existing-hash');
  const result = await service.preparePublic({ samples, source: { kind: 'paste' }, verifiedSenderNames: [], remoteBlocked: false, existingHash }, signal);
  if (result.inferenceSource !== 'on_device') throw new TeacherError('source', result.inferenceSource);
  const prepared = result.prepared;
  if (prepared.hash !== existingHash || !('source' in prepared) || prepared.source !== 'paste' || prepared.observedSource !== false ||
      result.commitDisclosure.hash !== prepared.hash || serialize(prepared.anchors) !== prepared.canonical ||
      await skeletonHash(prepared.anchors) !== prepared.hash || await typingDigest(prepared.typing) !== prepared.typingDigest) throw new TeacherError('response');
  await installFrame({ hash: prepared.hash, canonical: prepared.canonical, typing: prepared.typing });
  if (signal?.aborted) throw new TeacherError('cancelled');
  return new PreparedContribution(client, structuredClone(prepared), [...result.canaries], result.copiedValueCount);
}
