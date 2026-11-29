import { pathToFileURL } from 'node:url';
import { canonical, hashP, member, readingWire, senderHash, senderKey, sha, tagSalt, typing, uidA, US, RS } from './fixtures.mjs';

export function digestVectors() {
  const t = typing();
  const p = { hash: hashP, typingDigest: t.digest, promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', modelKey: 'fixture-model', modelVersion: 'fixture-v-one', kind: 'debit', effect: 'debit', feeMode: 'none', tariffId: 'none', tariffPage: 0, steps: [{ phrase: 'money-left', slot: 'amount' }, { phrase: 'party-private', slot: 'counterparty' }, { phrase: 'balance-private', slot: 'balance' }] };
  const preimages = {
    'C01-D': canonical(['Kite Bank debit ', ' to ', ' balance ', ' end']),
    'U03-CAFE': canonical(['Café Bank debit ', ' to ', ' balance ', ' end']),
    'U04-EMOJI': canonical(['Kite Bank 👩‍💻 debit ', ' to ', ' balance ', ' end']),
    'C02-CREDIT': canonical(['Kite Bank credit ', ' to ', ' balance ', ' end']),
    'C03-BRACES': canonical(['Kite Bank debit { ', ' } balance ', ' end']),
    'S10-P': canonical(['Kite Bank posted debit ', ' to ', ' balance ', ' end']),
    'DIGEST-TYPING-P': t.canonical,
    'DIGEST-READING-P': readingWire(p),
    'DIGEST-PROPOSER-P-A': ['MARRA-READING-B', hashP, member(uidA), tagSalt].join(RS),
    'DIGEST-SENDER-KITE': ['MARRA-SENDER-A', senderKey].join(RS),
    'DIGEST-BEHAVIOUR-P-A': ['MARRA-BEHAVIOUR-B', senderHash, hashP, member(uidA), tagSalt].join(RS),
    'SEPARATOR-US': US,
    'SEPARATOR-RS': RS,
  };
  return Object.entries(preimages).map(([id, preimage]) => ({ id, preimage, bytes: Buffer.byteLength(preimage), digest: sha(preimage), hex: Buffer.from(preimage).toString('hex').toUpperCase() }));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(digestVectors(), null, 2));
}
