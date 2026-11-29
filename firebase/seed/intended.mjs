const US = '\u001f';
const RS = '\u001e';

export function validateModelKey(modelKey) {
  if (typeof modelKey !== 'string' || modelKey.length < 1 || modelKey.length > 128 || /[^A-Za-z0-9._-]/.test(modelKey) || modelKey === '.' || modelKey === '..' || /^__.*__$/.test(modelKey)) {
    throw new Error('--model-key must contain 1–128 ASCII letters, digits, dots, underscores or hyphens');
  }
}

export function intendedDocuments(modelKey, gateReceipt) {
  validateModelKey(modelKey);
  if (!gateReceipt || modelKey !== gateReceipt.modelKey) throw new Error('A matching validated gate receipt is required');
  const rows = [
    { kind: 'debit', effect: 'debit', primary: { phrase: 'money-left', slot: 'amount' }, family: 'money' },
    { kind: 'credit', effect: 'credit', primary: { phrase: 'money-in', slot: 'amount' }, family: 'money' },
    { kind: 'failed', effect: 'none', primary: { phrase: 'failed', slot: 'none' }, family: 'private' },
    { kind: 'reversal', effect: 'credit', primary: { phrase: 'reversal', slot: 'amount' }, family: 'money' },
    { kind: 'fee', effect: 'debit', primary: { phrase: 'fee-charged', slot: 'fee' }, family: 'fee' },
    { kind: 'loan_due', effect: 'none', primary: { phrase: 'loan-private', slot: 'none' }, family: 'private' },
    { kind: 'token', effect: 'none', primary: { phrase: 'token-private', slot: 'none' }, family: 'private' },
  ];
  const readingKinds = Object.fromEntries(rows.map(row => {
    const optional = [
      { phrase: 'party-private', slot: 'counterparty' },
      ...(row.family === 'money' ? [{ phrase: 'fee-charged', slot: 'fee' }] : []),
      ...(row.family !== 'private' ? [{ phrase: 'tariff-note', slot: 'none' }, { phrase: 'balance-private', slot: 'balance' }, { phrase: 'available-private', slot: 'availableBalance' }] : []),
    ];
    return [row.kind, {
      effects: row.kind === 'reversal' ? ['none', 'debit', 'credit'] : [row.effect],
      feeModes: { withFee: row.family === 'money' ? ['additional', 'included', 'unknown'] : ['none'], withoutFee: row.family === 'fee' ? [] : ['none'] },
      steps: [row.primary, ...optional],
      wires: Object.fromEntries([['none', ''], ...[row.primary, ...optional].map(step => [step.phrase, `${step.phrase}=${step.slot}`])]),
      patterns: Object.fromEntries((row.family === 'money' ? ['additional', 'included', 'unknown', 'none'] : ['none']).map(mode => [mode,
        `${row.primary.phrase}=${row.primary.slot}(${US}party-private=counterparty)?` + (row.family === 'private' ? '' : (mode === 'additional' ? `${US}fee-charged=fee` : '') + `(${US}tariff-note=none)?(${US}balance-private=balance)?(${US}available-private=availableBalance)?`),
      ])),
    }];
  }));
  return {
    'settings/contracts': {
      version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE', lexiconVersion: 'LEXICON-A',
      typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A',
      languages: ['en', 'ha', 'sw', 'hi', 'fr'], modelKey, libraryRevision: 'library-a', us: US, rs: RS,
      verifiedSenderNames: {}, readingKinds,
    },
    [`models/${modelKey}`]: {
      provider: 'google-ai', modelName: 'gemini-nano-aicore-stable', modelVersion: gateReceipt.modelVersion,
      requestedTemperature: 0, temperatureZeroVerified: true, enabled: true,
      checkedAt: gateReceipt.checkedAt, gateDigest: gateReceipt.gateDigest,
    },
    'settings/security': { version: 'security-a', writesEnabled: true },
  };
}
