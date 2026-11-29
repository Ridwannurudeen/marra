import { readingDigest, senderDigest, serialize, skeletonHash, typingDigest } from '../../../engine/ts/src/index';
import type { Reading, TypingPlan } from '../../../engine/ts/src/index';
import type { ReaderSnapshot } from '../../src/reader/index';
import { installReader } from '../../src/reader/index';
import { issueVerifiedLibrary } from '../../src/reader/provenance';

/** Synthetic test attestation only; never imported by the product or used as real quorum proof. */
export function installSyntheticReader(snapshot: ReaderSnapshot) {
  return installReader(snapshot, issueVerifiedLibrary(snapshot));
}

/** Invented fixture only. This function does not attest to any production quorum. */
export async function syntheticSnapshot(withAccount = false): Promise<ReaderSnapshot> {
  const anchors = withAccount
    ? ['Kite Bank posted debit ', ' account ', ' to ', ' balance ', ' end']
    : ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
  const typing: TypingPlan = { version: 'TYPING-A', direction: 'debit', moneyProfile: 'NGN_DOT',
    slots: withAccount ? ['amount', 'account', 'counterparty', 'balance'] : ['amount', 'counterparty', 'balance'] };
  const hash = await skeletonHash(anchors);
  const typeDigest = await typingDigest(typing);
  const reading: Reading = { version: 'READING-A', hash, typingDigest: typeDigest,
    promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', modelKey: 'fixture-model',
    modelVersion: 'fixture-v-one', temperature: 0, kind: 'debit', effect: 'debit', feeMode: 'none',
    steps: [{ phrase: 'money-left', slot: 'amount' }, { phrase: 'party-private', slot: 'counterparty' },
      { phrase: 'balance-private', slot: 'balance' }], tariffId: 'none', tariffPage: 0 };
  const context = { model: { key: 'fixture-model', modelVersion: 'fixture-v-one', enabled: true,
    temperatureZeroVerified: true, requestedTemperature: 0 } };
  const digest = await readingDigest(reading, typing, context);
  return { version: 'MARRA-READER-B', generatedAt: '2026-11-21T00:00:00.000Z', languages: ['en', 'ha', 'sw', 'hi', 'fr'],
    templates: [{ hash, canonical: serialize(anchors), typing, readings: [{ digest, payload: reading, status: 'confirmed' }], context }],
    bindingConflicts: [],
    bindings: [{ senderHash: await senderDigest('app:com.kite.bank'), verifiedNames: ['Kite Bank'], hash,
      plan: { readingDigest: digest, typingDigest: typeDigest, kind: 'debit', effect: 'debit', feeMode: 'none' } }] };
}
