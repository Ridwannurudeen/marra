import { exactKeys, isHash, preparePractice, serialize, skeletonHash } from '../../engine/ts/src/index';
import { installReader, READER_LANGUAGES } from './reader';
import type { ReaderLanguage, ReaderSnapshot } from './reader';

export const practiceBanks = ['Marra Practice Bank', 'Kite Practice Bank', 'Cedar Practice Bank'] as const;
export interface ProductionSetup {
  version: 'MARRA-SETUP-B'; namespace: 'production'; language: ReaderLanguage; snapshot: ReaderSnapshot;
}
export interface PracticeSetup {
  version: 'MARRA-SETUP-B'; namespace: 'practice'; language: ReaderLanguage;
  sessionId: string; hash: string; anchors: string[]; canonical: string;
}
export type ReaderSetup = ProductionSetup | PracticeSetup;
export interface ProductionSelection {
  version: 'MARRA-SETUP-A'; namespace: 'production'; language: ReaderLanguage;
  languages: ReaderLanguage[]; hashes: string[];
}
export interface PracticeSelection extends Omit<PracticeSetup, 'version'> {
  version: 'MARRA-SETUP-A';
}
export type SetupSelection = ProductionSelection | PracticeSelection;

export function validateProductionSelection(value: unknown): ProductionSelection {
  if (!exactKeys(value, ['version', 'namespace', 'language', 'languages', 'hashes']) ||
      value.version !== 'MARRA-SETUP-A' || value.namespace !== 'production' ||
      !READER_LANGUAGES.some(language => language === value.language) ||
      !Array.isArray(value.languages) || value.languages.length < 1 || value.languages.length > 5 ||
      !value.languages.includes('en') || !value.languages.includes(value.language) ||
      !value.languages.every((language: unknown) => READER_LANGUAGES.some(allowed => allowed === language)) ||
      new Set(value.languages).size !== value.languages.length || !Array.isArray(value.hashes) || value.hashes.length > 100 ||
      !value.hashes.every((hash: unknown) => isHash(hash)) || new Set(value.hashes).size !== value.hashes.length) throw new Error('Invalid production selection');
  return { version: 'MARRA-SETUP-A', namespace: 'production', language: value.language as ReaderLanguage,
    languages: [...value.languages] as ReaderLanguage[], hashes: [...value.hashes] as string[] };
}

export function practiceAnchors(bank: string): string[] {
  if (!practiceBanks.some(name => name === bank)) throw new Error('Invalid practice bank');
  return [bank + ' debit ', ' to ', ' balance ', ' end'];
}
export async function validateSetup(value: unknown): Promise<ReaderSetup> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid setup');
  const input = value as Record<string, unknown>;
  if (!('version' in input) || input.version !== 'MARRA-SETUP-B' ||
      !('language' in input) || !READER_LANGUAGES.some(language => language === input.language) || !('namespace' in input)) throw new Error('Invalid setup');
  const language = input.language as ReaderLanguage;
  if (input.namespace === 'production') {
    if (!exactKeys(input, ['version', 'namespace', 'language', 'snapshot'])) throw new Error('Invalid setup');
    const reader = await installReader(input.snapshot);
    const snapshot = reader.exportSnapshot();
    if (!snapshot.languages.includes(language)) throw new Error('Language not installed');
    return { version: 'MARRA-SETUP-B', namespace: 'production', language, snapshot };
  }
  if (input.namespace === 'practice') {
    if (!exactKeys(input, ['version', 'namespace', 'language', 'sessionId', 'hash', 'anchors', 'canonical']) ||
        typeof input.sessionId !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(input.sessionId) ||
        !isHash(input.hash) || typeof input.canonical !== 'string' || !Array.isArray(input.anchors)) throw new Error('Invalid practice setup');
    const bank = practiceBanks.find(name => (input.anchors as unknown[])[0] === name + ' debit ');
    const credit = await preparePractice('credit');
    const anchors = bank ? practiceAnchors(bank) : credit.anchors;
    if (JSON.stringify(input.anchors) !== JSON.stringify(anchors)) throw new Error('Invalid practice shape');
    if (serialize(anchors) !== input.canonical || await skeletonHash(anchors) !== input.hash) throw new Error('Invalid practice shape');
    return { version: 'MARRA-SETUP-B', namespace: 'practice', language, sessionId: input.sessionId,
      hash: input.hash, anchors, canonical: input.canonical };
  }
  throw new Error('Invalid namespace');
}

export async function encodeSetup(input: ReaderSetup): Promise<string> {
  const setup = await validateSetup(input);
  const selection: SetupSelection = setup.namespace === 'production' ? validateProductionSelection({
    version: 'MARRA-SETUP-A', namespace: setup.namespace, language: setup.language,
    languages: setup.snapshot.languages, hashes: setup.snapshot.templates.map(template => template.hash),
  }) : { ...setup, version: 'MARRA-SETUP-A' };
  const bytes = new TextEncoder().encode(JSON.stringify(selection));
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  const base64 = btoa(String.fromCharCode(...compressed)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  // Leave room for the reader's origin and route in a high-correction QR.
  if (base64.length > 2000) throw new Error('Setup too large');
  return 'MARRA1-' + base64;
}
export async function decodeSetup(text: string): Promise<SetupSelection> {
  const marker = text.startsWith('MARRA1-') ? text : new URL(text).hash.slice(1);
  if (!/^MARRA1-[A-Za-z0-9_-]+$/.test(marker) || marker.length > 2007) throw new Error('Invalid setup encoding');
  const base64 = marker.slice(7).replaceAll('-', '+').replaceAll('_', '/');
  const compressed = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 131_072) throw new Error('Setup expands beyond limit');
      chunks.push(value);
    }
  } finally { await reader.cancel(); reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const input: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (typeof input === 'object' && input !== null && 'namespace' in input && input.namespace === 'production') return validateProductionSelection(input);
  if (typeof input !== 'object' || input === null || !('version' in input) || input.version !== 'MARRA-SETUP-A') throw new Error('Invalid setup selection');
  const practice = await validateSetup({ ...input, version: 'MARRA-SETUP-B' });
  if (practice.namespace !== 'practice') throw new Error('Invalid setup selection');
  return { ...practice, version: 'MARRA-SETUP-A' };
}
