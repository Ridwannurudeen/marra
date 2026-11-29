import { describe, expect, it } from 'vitest';
import { validateContributionSettings } from '../../src/data/settings';
const security = { version: 'security-a', writesEnabled: true };
const contracts = { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en','ha','sw','hi','fr'], modelKey: 'fixture-model', verifiedSenderNames: { 'app:com.kite.bank': ['Kite Bank'] }, readingKinds: { debit: {}, credit: {}, failed: {}, fee: {}, loan_due: {}, reversal: {}, token: {} } };
describe('contribution settings boundary', () => {
  it('accepts exact separators and supported versions', () => { expect(validateContributionSettings(security, contracts).modelKey).toBe('fixture-model'); });
  it.each([undefined, { ...security, writesEnabled: false }, { ...security, extra: true }])('rejects frozen or malformed switch', value => { expect(() => validateContributionSettings(value, contracts)).toThrow('frozen'); });
  it.each([{ us: '\u001e', rs: '\u001f' }, { us: 'x' }, { canonicalVersion: 'other' }, { languages: ['en'] }, { modelKey: '../secret' }, { verifiedSenderNames: { 'app:com.kite.bank': ['Private 7'] } }, { readingKinds: {} }])('rejects corrupt contract %j', change => { expect(() => validateContributionSettings(security, { ...contracts, ...change })).toThrow(); });
});
