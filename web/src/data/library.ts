import { Bytes, Timestamp } from 'firebase/firestore';
import {
  exactKeys, isHash, readingCanonical, readingDigest, selectReading, senderDigest, sha256, typingCanonical, typingDigest,
  utf8, validateSender, type ReadingContext, type TypingPlan,
} from '../../../engine/ts/src/index';
import { installReader, READER_LANGUAGES, type ReaderBinding, type ReaderLanguage, type ReaderSnapshot, type ReaderTemplate } from '../reader';
import { issueVerifiedLibrary } from '../reader/provenance';
import { librarySource } from './library-source';
import { selectSenderPlans } from './bindings';
import { InvalidServerDocumentError, requireHash, requireReady, type ConfirmedDocument, type DataDocument, type TemplateDocument } from './protocol';
import { validateContributionSettings } from './settings';
import { verifyPublicTemplate } from './proof';
import type { DataClient } from './index';
export type LibraryReaderClient = Pick<DataClient, 'getContracts' | 'getModel' | 'getTariff' | 'getTemplate' | 'getRetirementMarker' | 'listLibrary' | 'getConfirmedReading'>;
export interface LoadLibraryOptions { hashes?: readonly string[]; cachedHashes?: readonly string[]; languages: readonly ReaderLanguage[] }
export class InvalidLibraryHashError extends Error {
  constructor(readonly hash: string, readonly reason: 'retired' | 'missing-template' | 'not-ready' | 'no-public-binding' | 'missing-bound-reading' | 'invalid-evidence') {
    super(`Selected template is unavailable: ${hash} (${reason})`);
    this.name = 'InvalidLibraryHashError';
  }
}
export type LibraryHashCheck = { hash: string; status: 'checked' } |
  { hash: string; status: 'invalid'; reason: InvalidLibraryHashError['reason'] } |
  { hash: string; status: 'unchecked'; reason: 'unavailable' | 'missing-template'; error?: unknown };
export class LibraryInventoryError extends Error {
  constructor(cause: unknown, readonly source: ReturnType<typeof librarySource>,
    readonly checks: readonly { hash: string; status: 'invalid'; reason: 'retired' | 'missing-template' }[]) {
    super(cause instanceof Error ? cause.message : 'Library inventory unavailable', { cause });
    this.name = 'LibraryInventoryError';
  }
}

class LibraryReadError extends Error {
  constructor(cause: unknown) { super('Library dependency could not be checked', { cause }); }
}
async function serverRead<T>(read: () => Promise<T>): Promise<T> {
  try { return await read(); }
  catch (error) {
    if (error instanceof InvalidServerDocumentError) throw error;
    throw new LibraryReadError(error);
  }
}
export function serverEvidenceThatHashIsRetired(hash: string, reason: InvalidLibraryHashError['reason']): never {
  throw new InvalidLibraryHashError(hash, reason);
}
function record(value: unknown): value is DataDocument { return typeof value === 'object' && value !== null && !Array.isArray(value); }
export function modelContext(key: string, manifest: DataDocument | undefined): ReadingContext['model'] {
  if (!exactKeys(manifest, ['provider', 'modelName', 'modelVersion', 'requestedTemperature', 'temperatureZeroVerified', 'enabled', 'checkedAt', 'gateDigest']) ||
      manifest.provider !== 'google-ai' || typeof manifest.modelName !== 'string' || !/^[A-Za-z0-9./_-]{1,128}$/.test(manifest.modelName) ||
      typeof manifest.modelVersion !== 'string' || !/^[A-Za-z0-9./_-]{1,128}$/.test(manifest.modelVersion) || manifest.enabled !== true ||
      manifest.requestedTemperature !== 0 || manifest.temperatureZeroVerified !== true || !(manifest.checkedAt instanceof Timestamp) || !isHash(manifest.gateDigest)) throw new Error('Invalid enabled model manifest');
  return { key, modelVersion: manifest.modelVersion, enabled: true, requestedTemperature: 0, temperatureZeroVerified: true };
}
export function tariffContext(id: string, manifest: DataDocument | undefined): NonNullable<ReadingContext['tariff']> {
  if (!exactKeys(manifest, ['pdfUrl', 'institution', 'senderKeys', 'pdfSha256', 'pageCount', 'verifiedAt', 'enabled']) ||
      typeof manifest.pdfUrl !== 'string' || !manifest.pdfUrl.startsWith('https://') || utf8(manifest.pdfUrl).length > 1024 ||
      typeof manifest.institution !== 'string' || utf8(manifest.institution).length < 1 || utf8(manifest.institution).length > 128 ||
      !Array.isArray(manifest.senderKeys) || manifest.senderKeys.length > 32 || !manifest.senderKeys.every((key: unknown): key is string => typeof key === 'string') ||
      !isHash(manifest.pdfSha256) || typeof manifest.pageCount !== 'number' || !Number.isInteger(manifest.pageCount) || manifest.pageCount < 1 || manifest.pageCount > 2000 ||
      !(manifest.verifiedAt instanceof Timestamp) || manifest.enabled !== true) throw new Error('Invalid enabled tariff manifest');
  const url = new URL(manifest.pdfUrl); if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid public tariff URL');
  manifest.senderKeys.forEach(key => validateSender(key));
  return { id, enabled: true, pageCount: manifest.pageCount, senderKeys: [...manifest.senderKeys] };
}
export function checkConfirmed(record: ConfirmedDocument, hash: string, digest: string): void {
  if (!exactKeys(record, ['status', 'digest', 'proposerTag', 'createdAt', 'confirmation', 'payload', 'canonical']) ||
      record.status !== 'confirmed' || record.digest !== digest || record.payload.hash !== hash || !isHash(record.proposerTag) ||
      !(record.createdAt instanceof Timestamp) || !exactKeys(record.confirmation, ['accountTag', 'digest', 'promptVersion', 'modelKey', 'modelVersion', 'temperature', 'confirmedAt']) ||
      !isHash(record.confirmation.accountTag) || record.confirmation.accountTag === record.proposerTag || record.confirmation.digest !== digest ||
      record.confirmation.promptVersion !== record.payload.promptVersion || record.confirmation.modelKey !== record.payload.modelKey ||
      record.confirmation.modelVersion !== record.payload.modelVersion || record.confirmation.temperature !== 0 ||
      !(record.confirmation.confirmedAt instanceof Timestamp)) throw new Error('Invalid two-account confirmation evidence');
}
/** Fetch public records from the server; inline QR model/support/trust fields are never inputs. */
export async function loadLibrarySnapshot(client: LibraryReaderClient, options: LoadLibraryOptions) {
  if (options.languages.length < 1 || options.languages.length > 5 || !options.languages.includes('en') ||
      new Set(options.languages).size !== options.languages.length || !options.languages.every(lang => READER_LANGUAGES.includes(lang))) throw new Error('Unsupported library languages');
  if (options.hashes && (options.hashes.length > 100 || new Set(options.hashes).size !== options.hashes.length)) throw new Error('Select at most 100 distinct templates');
  options.hashes?.forEach(requireHash);
  options.cachedHashes?.forEach(requireHash);
  const registry = Promise.allSettled([(async () => {
    const contracts = validateContributionSettings({ version: 'security-a', writesEnabled: true }, await client.getContracts('server'));
    const model = modelContext(contracts.modelKey, await client.getModel(contracts.modelKey, 'server'));
    const namesBySenderHash = new Map(await Promise.all(Object.entries(contracts.verifiedSenderNames).map(async ([key, names]) => [await senderDigest(key), names] as const)));
    return { model, namesBySenderHash };
  })()]);
  const knownHashes = [...new Set(options.hashes ?? options.cachedHashes ?? [])];
  const knownMarkers = Promise.allSettled(knownHashes.map(hash => client.getRetirementMarker(hash)));
  const entries: { hash: string; template?: TemplateDocument | null; error?: unknown }[] = [];
  if (options.hashes) {
    const parents = await Promise.allSettled(options.hashes.map(hash => client.getTemplate(hash, 'server')));
    for (const [index, result] of parents.entries()) {
      entries.push(result.status === 'fulfilled' ? { hash: options.hashes[index], template: result.value } :
        { hash: options.hashes[index], error: result.reason });
    }
  } else {
    let cursor: string | undefined;
    try {
      do {
        const page = await client.listLibrary(cursor, 'server');
        entries.push(...page.items.filter(item => item.template.typing && (item.template.typeSupport?.[item.template.typing.digest] ?? 0) >= 2));
        if (entries.length > 100) throw new Error('Select at most 100 ready templates');
        cursor = page.cursor ?? undefined;
      } while (cursor);
    } catch (error) {
      const [parents, markers] = await Promise.all([
        Promise.allSettled(knownHashes.map(hash => client.getTemplate(hash, 'server'))), knownMarkers,
      ]);
      const checks: LibraryInventoryError['checks'][number][] = [];
      knownHashes.forEach((hash, index) => {
        const marker = markers[index], parent = parents[index];
        if (marker.status === 'fulfilled' && marker.value !== undefined) checks.push({ hash, status: 'invalid', reason: 'retired' });
        else if (parent.status === 'fulfilled' && !parent.value) checks.push({ hash, status: 'invalid', reason: 'missing-template' });
      });
      throw new LibraryInventoryError(error, librarySource(client), checks);
    }
    const seen = new Set(entries.map(entry => entry.hash));
    for (const hash of options.cachedHashes ?? []) {
      if (seen.has(hash)) continue;
      try { entries.push({ hash, template: await client.getTemplate(hash, 'server') }); }
      catch (error) { entries.push({ hash, error }); }
      seen.add(hash);
    }
  }
  const templates: ReaderTemplate[] = [], bindings: ReaderBinding[] = [];
  const bindingConflicts: { senderHash: string; hash: string }[] = [];
  const checks: LibraryHashCheck[] = [];
  const additionalHashes = entries.map(entry => entry.hash).filter(hash => !knownHashes.includes(hash));
  const additionalMarkers = await Promise.allSettled(additionalHashes.map(hash => client.getRetirementMarker(hash)));
  const markers = new Map<string, PromiseSettledResult<DataDocument | undefined>>();
  const knownResults = await knownMarkers;
  knownHashes.forEach((hash, index) => markers.set(hash, knownResults[index]));
  additionalHashes.forEach((hash, index) => markers.set(hash, additionalMarkers[index]));
  const [registryResult] = await registry;
  for (const entry of entries.sort((a, b) => a.hash.localeCompare(b.hash))) {
    const { hash, template: parent } = entry;
    try {
      const marker = markers.get(hash)!;
      if (marker.status === 'fulfilled' && marker.value !== undefined) serverEvidenceThatHashIsRetired(hash, 'retired');
      if ('error' in entry) {
        if (entry.error instanceof InvalidServerDocumentError) throw entry.error;
        throw new LibraryReadError(entry.error);
      }
      if (!parent) serverEvidenceThatHashIsRetired(hash, 'missing-template');
      if (marker.status === 'rejected') throw new LibraryReadError(marker.reason);
      if (registryResult.status === 'rejected') throw new LibraryReadError(registryResult.reason);
      const { model, namesBySenderHash } = registryResult.value;
      if (!parent.revealed || !parent.trusted || !parent.typing || (parent.typeSupport?.[parent.typing.digest] ?? 0) < 2) serverEvidenceThatHashIsRetired(hash, 'not-ready');
      const locked = requireReady(parent);
      await verifyPublicTemplate(hash, parent);
      const typing: TypingPlan = { version: locked.version, direction: locked.direction, moneyProfile: locked.moneyProfile, slots: [...locked.slots] };
      const digest = await typingDigest(typing);
      if (locked.digest !== digest || locked.canonical !== typingCanonical(typing) ||
          !Number.isInteger(parent.teacherCount) || parent.teacherCount < 2 || parent.teacherCount > 1024 ||
          !Number.isInteger(parent.typeSupport![digest]) || parent.typeSupport![digest] > parent.teacherCount ||
          !parent.canonical || !record(parent.senderSupport) || !record(parent.senderPlans) ||
          Object.keys(parent.senderSupport).sort().join('\u001f') !== Object.keys(parent.senderPlans).sort().join('\u001f')) throw new Error('Invalid active template support');
      const active = Object.entries(parent.senderSupport).sort(([a], [b]) => a.localeCompare(b));
      if (active.length > 32) throw new Error('Invalid sender support');
      if (!active.length) serverEvidenceThatHashIsRetired(hash, 'no-public-binding');
      for (const [key, count] of active) {
        if (key.length !== 129 || key[64] !== ':' || !isHash(key.slice(0, 64)) || !isHash(key.slice(65))) throw new Error('Invalid sender pair key');
        if (!Number.isInteger(count) || count < 1 || count > parent.teacherCount) throw new Error('Invalid sender support');
        const plan = parent.senderPlans[key];
        if (!exactKeys(plan, ['readingDigest', 'typingDigest', 'kind', 'effect', 'feeMode'])) throw new Error('Invalid sender plan');
        requireHash(plan.readingDigest);
        if (plan.readingDigest !== key.slice(65) || plan.typingDigest !== digest) throw new Error('Invalid sender plan binding');
      }
      if (active.reduce((total, [, count]) => total + count, 0) > parent.teacherCount) throw new Error('Invalid sender support total');
      const plans = selectSenderPlans(parent);
      const conflicts = plans.conflicts.map(senderHash => ({ senderHash, hash }));
      const selected: ReaderBinding[] = plans.active.map(({ senderHash, plan }) => ({ senderHash,
        verifiedNames: [...(namesBySenderHash.get(senderHash) ?? [])], hash, plan: structuredClone(plan) }));
      const context: ReadingContext = { model, hash, typingDigest: digest };
      const digests = new Set(selected.map(binding => binding.plan.readingDigest));
      const readings: ReaderTemplate['readings'] = await Promise.all([...digests].sort().map(async boundDigest => {
        const item = await serverRead(() => client.getConfirmedReading(hash, boundDigest, 'server'));
        if (!item) serverEvidenceThatHashIsRetired(hash, 'missing-bound-reading');
        checkConfirmed(item, hash, boundDigest);
        if (item.payload.modelKey !== model.key || item.payload.modelVersion !== model.modelVersion) throw new LibraryReadError(new Error('Bound reading model is not the enabled registry model'));
        const recordContext = { ...context };
        if (item.payload.tariffId !== 'none') {
          try { recordContext.tariff = tariffContext(item.payload.tariffId, await client.getTariff(item.payload.tariffId, 'server')); }
          catch (error) { throw new LibraryReadError(error); }
        }
        if (await readingDigest(item.payload, typing, recordContext) !== item.digest || readingCanonical(item.payload, typing, recordContext) !== item.canonical) throw new Error('Confirmed reading digest mismatch');
        const result = { status: 'confirmed' as const, digest: item.digest, payload: structuredClone(item.payload) };
        return recordContext.tariff ? { ...result, tariff: recordContext.tariff } : result;
      }));
      for (const binding of selected) {
        const record = readings.find(item => item.digest === binding.plan.readingDigest)!;
        await selectReading(binding.plan, readings, typing, { ...context, ...(record.tariff ? { tariff: record.tariff } : {}) });
      }
      const admitted = (await installReader({ version: 'MARRA-READER-B', generatedAt: new Date().toISOString(),
        languages: [...options.languages], templates: [{ hash, canonical: parent.canonical, typing, readings, context }],
        bindings: selected, bindingConflicts: conflicts })).exportSnapshot();
      bindings.push(...admitted.bindings);
      bindingConflicts.push(...admitted.bindingConflicts);
      templates.push(...admitted.templates);
      checks.push({ hash, status: 'checked' });
    } catch (error) {
      checks.push(error instanceof LibraryReadError ? { hash, status: 'unchecked', reason: 'unavailable', error: error.cause } :
        { hash, status: 'invalid', reason: error instanceof InvalidLibraryHashError ? error.reason : 'invalid-evidence' });
    }
  }
  const raw: ReaderSnapshot = { version: 'MARRA-READER-B', generatedAt: new Date().toISOString(), languages: [...options.languages], templates, bindings, bindingConflicts };
  // Full engine admission is shared with the reader, but structural admission
  // alone intentionally yields no provenance capability.
  const snapshot = (await installReader(raw)).exportSnapshot();
  const source = librarySource(client);
  return { snapshot, source, checks, provenance: source === 'firestore-rules' ? issueVerifiedLibrary(snapshot) : null };
}
/** Validate public PCM registry bytes and wrap them in a standard WAV for caching. */
export async function loadAudioClip(client: Pick<DataClient, 'getAudio'>, lang: ReaderLanguage, clipId: string): Promise<Blob> {
  const clip = await client.getAudio(lang, clipId, 'server');
  if (!exactKeys(clip, ['version', 'lang', 'phrasebookVersion', 'clipId', 'sampleRateHz', 'channels', 'bitsPerSample', 'pcm', 'sha256']) ||
      clip.version !== 'PCM-A' || clip.lang !== lang || clip.phrasebookVersion !== 'PHRASEBOOK-A' || clip.clipId !== clipId ||
      clip.sampleRateHz !== 24000 || clip.channels !== 1 || clip.bitsPerSample !== 16 || !(clip.pcm instanceof Bytes) || !isHash(clip.sha256)) throw new Error('Invalid PCM clip manifest');
  const pcm = clip.pcm.toUint8Array();
  if (!pcm.length || pcm.length > 524288 || pcm.length % 2 || await sha256(pcm) !== clip.sha256) throw new Error('Invalid PCM clip bytes');
  const wav = new Uint8Array(44 + pcm.length), view = new DataView(wav.buffer);
  const ascii = (offset: number, text: string) => { for (let i = 0; i < text.length; i++) wav[offset + i] = text.charCodeAt(i); };
  ascii(0, 'RIFF'); view.setUint32(4, 36 + pcm.length, true); ascii(8, 'WAVE'); ascii(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true); view.setUint32(28, 48000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  ascii(36, 'data'); view.setUint32(40, pcm.length, true); wav.set(pcm, 44);
  return new Blob([wav], { type: 'audio/wav' });
}
const PHRASEBOOK_IDS = ['money-left','money-in','failed','reversal','fee-charged','loan-private','token-private',
  'party-private','tariff-note','balance-private','available-private','secret-code','unknown-sender','balance-mismatch',
  'other-party','usual-sender','private-message'] as const;
/** Registry validation does not replace the still-required supported grammar and P3 gate. */
export async function loadPhrasebookClipIds(client: Pick<DataClient, 'getPhrasebook'>, lang: ReaderLanguage) {
  const book = await client.getPhrasebook(lang, 'server');
  if (!exactKeys(book, ['version','lang','phraseIds','numberGrammar','numberGrammarSha256','clipIds','verifiedAt']) ||
      book.version !== 'PHRASEBOOK-A' || book.lang !== lang || !Array.isArray(book.phraseIds) ||
      book.phraseIds.length !== PHRASEBOOK_IDS.length || new Set(book.phraseIds).size !== book.phraseIds.length ||
      !book.phraseIds.every((id: unknown) => PHRASEBOOK_IDS.some(known => known === id)) || !(book.numberGrammar instanceof Bytes) ||
      !isHash(book.numberGrammarSha256) || !Array.isArray(book.clipIds) || book.clipIds.length > 512 ||
      !book.clipIds.every((id: unknown): id is string => typeof id === 'string' && /^[a-z-]{1,64}$/.test(id)) ||
      new Set(book.clipIds).size !== book.clipIds.length || !(book.verifiedAt instanceof Timestamp)) throw new Error('Invalid phrasebook manifest');
  const grammar = book.numberGrammar.toUint8Array();
  if (!grammar.length || grammar.length > 65536 || await sha256(grammar) !== book.numberGrammarSha256) throw new Error('Invalid number grammar artifact');
  // No supported version-A artifact/parser or P3 evidence is registered in this
  // repository. Public phrase caching is safe; number-word composition stays off.
  return { clipIds: [...book.clipIds], available: false as const, reason: 'number-grammar-p3-gate-unverified' as const };
}
