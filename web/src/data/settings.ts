import { RS, US, validateSender, validateVerifiedNames } from '../../../engine/ts/src/index';
import type { DataDocument } from './protocol';
export interface ContributionContracts extends DataDocument { verifiedSenderNames: Record<string, string[]>; modelKey: string }
function record(value: unknown): value is DataDocument { return typeof value === 'object' && value !== null && !Array.isArray(value); }
export function validateContributionSettings(security: unknown, contracts: unknown): ContributionContracts {
  if (!record(security) || Object.keys(security).length !== 2 || security.version !== 'security-a' || security.writesEnabled !== true) throw new Error('Contributions are frozen');
  const fixed = { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: US, rs: RS };
  if (!record(contracts) || Object.keys(contracts).length !== 14 || Object.entries(fixed).some(([key, value]) => contracts[key] !== value) ||
      JSON.stringify(contracts.languages) !== JSON.stringify(['en', 'ha', 'sw', 'hi', 'fr']) ||
      typeof contracts.modelKey !== 'string' || !/^[A-Za-z0-9._-]{1,128}$/.test(contracts.modelKey) ||
      !record(contracts.verifiedSenderNames) || Object.keys(contracts.verifiedSenderNames).length > 32 ||
      !record(contracts.readingKinds) || Object.keys(contracts.readingKinds).sort().join(',') !== 'credit,debit,failed,fee,loan_due,reversal,token') throw new Error('Invalid protocol contracts');
  for (const [key, names] of Object.entries(contracts.verifiedSenderNames)) {
    validateSender(key);
    if (!Array.isArray(names) || !names.every(name => typeof name === 'string')) throw new Error('Invalid sender names');
    validateVerifiedNames(names);
  }
  return contracts as ContributionContracts;
}
