import {
  assertKindEvidence, BalanceTracker, EngineError, emptyFields, exactKeys, identifySource,
  installFrame, isHash, matchLibrary, normalize, otpPolicy, readingDigest, scan, scanNormalized,
  selectReading, senderDigest, pastedSpeechEvents, sha256, speechEvents, tariffApplies, typingDigest,
  validateReading, validateSender, validateTyping, validateVerifiedNames,
} from '../../../engine/ts/src/index';
import { matchesVerifiedLibrary } from './provenance';
import { READER_LANGUAGES, type ReaderLanguage } from './languages';
import type { VerifiedLibrary } from './provenance';
import { inferenceJobs } from '../jobs';
import type {
  BalanceOutcome, ConfirmedReading, FeeMode, Fields, InstalledFrame, IntakeSignals,
  PublishedKind, Reading, ReadingContext, SenderPlan, SourceObservation,
  SpeechEvent, TypingPlan,
} from '../../../engine/ts/src/index';

export { READER_LANGUAGES, type ReaderLanguage };
export interface ReaderReading extends ConfirmedReading {
  tariff?: NonNullable<ReadingContext['tariff']>;
}
export interface ReaderTemplate {
  hash: string;
  canonical: string;
  typing: TypingPlan;
  readings: ReaderReading[];
  context: ReadingContext;
}
export interface ReaderBinding {
  senderHash: string;
  verifiedNames: string[];
  hash: string;
  plan: SenderPlan;
}
export interface ReaderSnapshot {
  version: 'MARRA-READER-B';
  generatedAt: string;
  languages: ReaderLanguage[];
  templates: ReaderTemplate[];
  bindings: ReaderBinding[];
  bindingConflicts: { senderHash: string; hash: string }[];
}
export interface ReaderIntake extends IntakeSignals {
  text: string;
  source: SourceObservation;
  receivedAt: number;
  eventTime: number;
  coverageGap?: boolean;
  outOfOrder?: boolean;
}
export type ReaderWarning = 'unknown-sender' | 'sender-conflict' | 'template-suspended' | 'balance-mismatch' | 'no-match' | 'invalid-message';
export interface ReaderResult {
  status: 'secret' | 'private' | 'unknown' | 'unmatched' | 'conflict' | 'suspended' | 'matched' | 'duplicate';
  kind: PublishedKind | 'unknown';
  hash: string | null;
  fields: Fields | null;
  warnings: ReaderWarning[];
  events: SpeechEvent[];
  balance: BalanceOutcome | null;
  modelCalls: 0;
  feeMode?: FeeMode;
  unknownEligible?: true;
}
interface BoundFrame {
  frame: InstalledFrame;
  binding: ReaderBinding;
  reading: Reading;
  context: ReadingContext;
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function invalid(): never { throw new Error('Invalid reader snapshot'); }

function parseContext(value: unknown): ReadingContext {
  if (!object(value) || !object(value.model)) invalid();
  const model = value.model;
  if (!exactKeys(model, ['key', 'modelVersion', 'enabled', 'temperatureZeroVerified', 'requestedTemperature']) ||
      typeof model.key !== 'string' || typeof model.modelVersion !== 'string' ||
      model.enabled !== true || model.temperatureZeroVerified !== true || model.requestedTemperature !== 0) invalid();
  const context: ReadingContext = { model: { key: model.key, modelVersion: model.modelVersion,
    enabled: true, temperatureZeroVerified: true, requestedTemperature: 0 } };
  if (value.tariff !== undefined) {
    const tariff = value.tariff;
    if (!exactKeys(tariff, ['id', 'enabled', 'pageCount', 'senderKeys']) || typeof tariff.id !== 'string' ||
        tariff.enabled !== true || !Number.isInteger(tariff.pageCount) || typeof tariff.pageCount !== 'number' ||
        tariff.pageCount < 1 || tariff.pageCount > 2000 || !Array.isArray(tariff.senderKeys) ||
        !tariff.senderKeys.every((key: unknown): key is string => typeof key === 'string')) invalid();
    tariff.senderKeys.forEach(key => validateSender(key));
    context.tariff = { id: tariff.id, enabled: true, pageCount: tariff.pageCount, senderKeys: [...tariff.senderKeys] };
  }
  if (Object.keys(value).some(key => !['model', 'tariff', 'hash', 'typingDigest'].includes(key))) invalid();
  for (const key of ['hash', 'typingDigest'] as const) {
    if (value[key] !== undefined) {
      if (typeof value[key] !== 'string' || !isHash(value[key])) invalid();
      context[key] = value[key];
    }
  }
  return context;
}

/** Validate all imported knowledge before activating it; QR data is never executable. */
export async function installReader(input: unknown, provenance?: VerifiedLibrary, suspendedHashes: readonly string[] = []): Promise<OfflineReader> {
  input = structuredClone(input);
  const verified = matchesVerifiedLibrary(provenance, input);
  if (!exactKeys(input, ['version', 'generatedAt', 'languages', 'templates', 'bindings', 'bindingConflicts']) ||
      input.version !== 'MARRA-READER-B' || typeof input.generatedAt !== 'string' ||
      !Number.isFinite(Date.parse(input.generatedAt)) || !Array.isArray(input.languages) ||
      input.languages.length < 1 || input.languages.length > 5 || !input.languages.includes('en') ||
      !input.languages.every((language: unknown) => typeof language === 'string' && READER_LANGUAGES.includes(language as ReaderLanguage)) ||
      new Set(input.languages).size !== input.languages.length || !Array.isArray(input.templates) || input.templates.length > 100 ||
      !Array.isArray(input.bindings) || input.bindings.length > 400 || !Array.isArray(input.bindingConflicts) || input.bindingConflicts.length > 400) invalid();
  const templates: ReaderTemplate[] = [];
  const frames = new Map<string, InstalledFrame>();
  for (const value of input.templates as unknown[]) {
    if (!exactKeys(value, ['hash', 'canonical', 'typing', 'readings', 'context']) ||
        typeof value.hash !== 'string' || typeof value.canonical !== 'string' ||
        !Array.isArray(value.readings) || value.readings.length > 50 || frames.has(value.hash)) invalid();
    validateTyping(value.typing);
    const frame = await installFrame({ hash: value.hash, canonical: value.canonical, typing: value.typing });
    const context = { ...parseContext(value.context), hash: frame.hash, typingDigest: await typingDigest(frame.typing) };
    const readings: ReaderReading[] = [];
    for (const record of value.readings as unknown[]) {
      if ((!exactKeys(record, ['status', 'digest', 'payload']) && !exactKeys(record, ['status', 'digest', 'payload', 'tariff'])) || record.status !== 'confirmed' ||
          typeof record.digest !== 'string' || readings.some(other => other.digest === record.digest)) invalid();
      const recordContext = record.tariff === undefined ? context : parseContext({ ...context, tariff: record.tariff });
      validateReading(record.payload, frame.typing, recordContext);
      assertKindEvidence(frame.anchors, record.payload.kind, frame.typing);
      if (await readingDigest(record.payload, frame.typing, recordContext) !== record.digest) invalid();
      readings.push({ status: 'confirmed', digest: record.digest, payload: structuredClone(record.payload), ...(record.tariff === undefined ? {} : { tariff: recordContext.tariff! }) });
    }
    frames.set(frame.hash, frame);
    templates.push({ hash: frame.hash, canonical: frame.canonical, typing: structuredClone(value.typing), readings, context });
  }
  const bindings: ReaderBinding[] = [];
  const bound: BoundFrame[] = [];
  for (const value of input.bindings as unknown[]) {
    if (!exactKeys(value, ['senderHash', 'verifiedNames', 'hash', 'plan']) ||
        !isHash(value.senderHash) || typeof value.hash !== 'string' ||
        !Array.isArray(value.verifiedNames) || !value.verifiedNames.every((name: unknown): name is string => typeof name === 'string')) invalid();
    if (value.verifiedNames.length > 0) validateVerifiedNames(value.verifiedNames);
    if (bindings.some(binding => binding.senderHash === value.senderHash && binding.hash === value.hash)) invalid();
    const frame = frames.get(value.hash);
    const template = templates.find(entry => entry.hash === value.hash);
    if (!frame || !template || !exactKeys(value.plan, ['readingDigest', 'typingDigest', 'kind', 'effect', 'feeMode'])) invalid();
    // selectReading validates all sender-plan enums and hashes against the selected payload.
    const plan = value.plan as unknown as SenderPlan;
    const record = template.readings.find(item => item.digest === plan.readingDigest);
    const context = record?.tariff ? { ...template.context, tariff: record.tariff } : template.context;
    const reading = await selectReading(plan, template.readings, frame.typing, context);
    const binding: ReaderBinding = { senderHash: value.senderHash, hash: value.hash,
      verifiedNames: [...value.verifiedNames], plan: structuredClone(plan) };
    bindings.push(binding);
    bound.push({ frame, binding, reading, context });
  }
  const bindingConflicts: ReaderSnapshot['bindingConflicts'] = [];
  for (const conflict of input.bindingConflicts as unknown[]) {
    if (!exactKeys(conflict, ['senderHash', 'hash']) || !isHash(conflict.senderHash) ||
        typeof conflict.hash !== 'string' || !frames.has(conflict.hash) ||
        bindings.some(binding => binding.senderHash === conflict.senderHash && binding.hash === conflict.hash) ||
        bindingConflicts.some(other => other.senderHash === conflict.senderHash && other.hash === conflict.hash)) invalid();
    bindingConflicts.push({ senderHash: conflict.senderHash, hash: conflict.hash });
  }
  const snapshot: ReaderSnapshot = { version: 'MARRA-READER-B', generatedAt: input.generatedAt,
    languages: [...input.languages] as ReaderLanguage[], templates, bindings, bindingConflicts };
  const library = templates.flatMap(template => template.readings.map(record =>
    ({ frame: frames.get(template.hash)!, kind: record.payload.kind })));
  return new OfflineReader(snapshot, frames, verified ? bound.filter(entry => !suspendedHashes.includes(entry.frame.hash)) : [], library,
    verified ? bindingConflicts.filter(conflict => !suspendedHashes.includes(conflict.hash)).map(conflict => ({ senderHash: conflict.senderHash, frame: frames.get(conflict.hash)! })) : [],
    library.filter(entry => suspendedHashes.includes(entry.frame.hash)));
}

export class OfflineReader {
  private readonly tracker = new BalanceTracker();
  constructor(private readonly snapshot: ReaderSnapshot, private readonly frames: ReadonlyMap<string, InstalledFrame>,
    private readonly bound: readonly BoundFrame[],
    private readonly library: readonly { frame: InstalledFrame; kind: PublishedKind }[],
    private readonly conflicted: readonly { senderHash: string; frame: InstalledFrame }[],
    private readonly suspended: readonly { frame: InstalledFrame; kind: PublishedKind }[]) {}

  exportSnapshot(): ReaderSnapshot { return structuredClone(this.snapshot); }

  private isUnfamiliarFormat(text: string): boolean {
    const normalized = normalize(text);
    for (const frame of this.frames.values()) {
      try {
        scanNormalized(frame.anchors, normalized, undefined, false);
        return false;
      } catch (error) {
        if (!(error instanceof EngineError)) throw error;
        if (!['prefix', 'missing-anchor', 'suffix'].includes(error.stage)) return false;
      }
    }
    return true;
  }

  async read(input: ReaderIntake): Promise<ReaderResult> {
    const refusal = (status: ReaderResult['status'], warnings: ReaderWarning[], events: SpeechEvent[]): ReaderResult =>
      ({ status, kind: 'unknown', hash: null, fields: null, warnings, events, balance: null, modelCalls: inferenceJobs.read.modelCalls });
    try {
      let pasteEvents: SpeechEvent[] | undefined;
      if (input.source.kind === 'paste') {
        pasteEvents = pastedSpeechEvents({ ...input, source: { kind: 'paste' } });
        if (pasteEvents[0]?.phrase !== 'pasted-message') return refusal(pasteEvents[0]?.phrase === 'secret-code' ? 'secret' : 'private', [], pasteEvents);
      }
      const policy = otpPolicy(input);
      if (!policy.teaching) return refusal(policy.phraseId === 'secret-code' ? 'secret' : 'private', [],
        [{ phrase: policy.phraseId ?? 'private-message' }]);
      for (const candidate of this.suspended) {
        try { matchLibrary([candidate], input.text, input); }
        catch (error) {
          if (!(error instanceof EngineError) || error.stage !== 'no-match') throw error;
          continue;
        }
        return { ...refusal('suspended', ['template-suspended'], []), hash: candidate.frame.hash };
      }
      const identity = identifySource(input.source);
      const senderHash = identity.status === 'public' ? await senderDigest(identity.key) : null;
      const conflicts = this.conflicted.filter(entry => entry.senderHash === senderHash);
      if (conflicts.length > 0) {
        try {
          // Keep the engine's input gates even when a conflicted frame has no reading body.
          matchLibrary([], input.text, input);
        } catch (error) {
          if (!(error instanceof EngineError) || error.stage !== 'no-match') throw error;
        }
        const matchingConflict = conflicts.some(({ frame }) => {
          try {
            scan(frame.anchors, input.text, frame.typing);
            return true;
          } catch (error) {
            if (!(error instanceof EngineError)) throw error;
            return false;
          }
        });
        if (matchingConflict) return refusal('conflict', ['sender-conflict'], [{ phrase: 'private-message' }]);
      }
      const eligible = this.bound.filter(entry => entry.binding.senderHash === senderHash);
      if (eligible.length === 0) {
        const result = refusal('unknown', ['unknown-sender'],
          pasteEvents ?? speechEvents({ kind: 'unknown', fields: emptyFields('none'), verified: false, action: 'replay' }));
        try {
          const privateMatch = matchLibrary(this.library, input.text, input);
          result.hash = privateMatch.frame.hash;
          result.fields = privateMatch.result.fields;
        } catch (error) {
          if (!(error instanceof EngineError)) throw error;
          // Unknown, invalid and ambiguous messages all retain the generic source warning.
          if (error.stage === 'no-match' && input.source.kind === 'paste' && this.isUnfamiliarFormat(input.text)) result.unknownEligible = true;
        }
        return result;
      }
      const match = matchLibrary(eligible.map(entry => ({ frame: entry.frame, kind: entry.reading.kind })), input.text, input);
      const entry = eligible.find(candidate => candidate.frame === match.frame);
      if (!entry || !match.result.fields) throw new Error('Installed reader invariant');
      const fields = match.result.fields;
      const reading = entry.reading;
      const balance = this.tracker.ingest({ sender: identity.status === 'public' ? identity.key : entry.binding.senderHash, currency: fields.currency ?? '',
        account: fields.account, profile: entry.frame.typing.moneyProfile,
        message: entry.frame.typing.slots.includes('redacted') ? await sha256(normalize(input.text)) : input.text,
        receivedAt: input.receivedAt, eventTime: input.eventTime, coverageGap: input.coverageGap,
        outOfOrder: input.outOfOrder, kind: reading.kind, effect: reading.effect, feeMode: reading.feeMode,
        amount: fields.amount, fee: fields.fee, balance: fields.balance, knownSource: true });
      const events = balance.duplicate ? [] : speechEvents({ kind: reading.kind, fields, verified: true,
        sender: entry.binding.verifiedNames[0] ?? (identity.status === 'public' ? identity.key : undefined), action: 'replay', offlineNameVoice: false,
        reading, balanceMismatch: balance.comparison === 'warning',
        tariffApplicable: tariffApplies({ senderKey: identity.status === 'public' ? identity.key : '', tariffId: reading.tariffId,
          catalog: entry.context.tariff ?? null }) });
      return { status: balance.duplicate ? 'duplicate' : 'matched', kind: reading.kind, hash: match.frame.hash,
        fields, warnings: balance.comparison === 'warning' ? ['balance-mismatch'] : [], events, balance, modelCalls: inferenceJobs.read.modelCalls,
        feeMode: reading.feeMode };
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      return refusal('unmatched', [error.stage === 'no-match' || error.stage === 'ambiguous-reading' ? 'no-match' : 'invalid-message'],
        [{ phrase: 'private-message' }]);
    }
  }
}
