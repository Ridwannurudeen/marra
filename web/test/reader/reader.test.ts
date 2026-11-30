import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installReader } from '../../src/reader/index';
import type { ReaderIntake, ReaderResult } from '../../src/reader/index';
import { formatMinorUnits, renderSpeech } from '../../src/reader/speech';
import { installSyntheticReader, syntheticSnapshot } from './fixture';
import { issueVerifiedLibrary } from '../../src/reader/provenance';
import { locale } from '../../src/locales';
import { BalanceTracker, emptyFields, EngineError, MONEY_PROFILES, normalize, pastedSpeechEvents, readingDigest, senderDigest, serialize, sha256, skeletonHash, speechEvents, typingDigest } from '../../../engine/ts/src/index';
import type { MoneyProfile } from '../../../engine/ts/src/index';

afterEach(() => vi.restoreAllMocks());

const intake = (text: string, overrides: Partial<ReaderIntake> = {}): ReaderIntake => ({
  text, source: { kind: 'app', package: 'com.kite.bank' }, receivedAt: 0, eventTime: 0, ...overrides,
});
const message = 'Kite Bank posted debit 10 to Example balance 100 end';

describe('offline reader policy and installed knowledge', () => {
  it('uses the new reader version and refuses legacy snapshots', async () => {
    const snapshot = await syntheticSnapshot();
    expect(snapshot.version).toBe('MARRA-READER-B');
    await expect(installReader({ ...snapshot, version: 'MARRA-READER-A' })).rejects.toThrow('Invalid reader snapshot');
  });

  it.each([
    { kind: 'app' as const, package: 'com.kite.bank' },
    { kind: 'paste' as const },
    { kind: 'share' as const },
  ])('returns a silent suspended result before sender selection for %j', async source => {
    const snapshot = await syntheticSnapshot();
    const hash = snapshot.templates[0].hash;
    const reader = await installReader(snapshot, issueVerifiedLibrary(snapshot), [hash]);
    expect(await reader.read(intake(message, { source }))).toEqual({
      status: 'suspended', kind: 'unknown', hash, fields: null, warnings: ['template-suspended'],
      events: [], balance: null, modelCalls: 0,
    });
    expect(reader.exportSnapshot()).toEqual((await installReader(snapshot)).exportSnapshot());
    expect((await reader.read(intake('Unrelated message', { source }))).status).not.toBe('suspended');
    expect((await reader.read(intake(message, { source, otpSignal: true }))).status).toBe('secret');
  });

  it('keeps normalization, practice isolation and input validation before suspension', async () => {
    const snapshot = await syntheticSnapshot();
    const reader = await installReader(snapshot, issueVerifiedLibrary(snapshot), [snapshot.templates[0].hash]);
    expect((await reader.read(intake(message.replaceAll(' ', '  ')))).status).toBe('suspended');
    expect((await reader.read(intake(message.replace('Example', 'Marra Practice Bank')))).warnings).toEqual(['invalid-message']);
    expect((await reader.read(intake('\uFEFF' + message))).warnings).toEqual(['invalid-message']);
    expect((await reader.read(intake(message.replace('10 to', 'invalid to')))).status).not.toBe('suspended');
  });

  it.each([false, true])('recognises a matching conflicted sender without exposing or speaking message values (no reading bodies=%s)', async withoutReadings => {
    const snapshot = await syntheticSnapshot();
    const binding = snapshot.bindings[0];
    snapshot.bindings = [];
    snapshot.bindingConflicts = [{ senderHash: binding.senderHash, hash: binding.hash }];
    if (withoutReadings) snapshot.templates[0].readings = [];
    const reader = await installSyntheticReader(snapshot);
    expect(await reader.read(intake(message))).toEqual({
      status: 'conflict', kind: 'unknown', hash: null, fields: null, warnings: ['sender-conflict'],
      events: [{ phrase: 'private-message' }], balance: null, modelCalls: 0,
    });
    expect((await reader.read(intake('Unrelated message'))).status).toBe('unknown');
    const otherSender = await reader.read(intake(message, { source: { kind: 'app', package: 'com.other.bank' } }));
    expect(otherSender.status).toBe('unknown');
    expect(otherSender.warnings).toEqual(['unknown-sender']);
    expect((await reader.read(intake(message, { otpSignal: true }))).status).toBe('secret');
  });

  it.each([false, true])('does not trust conflict metadata from an unattested imported snapshot (no reading bodies=%s)', async withoutReadings => {
    const snapshot = await syntheticSnapshot();
    const binding = snapshot.bindings[0];
    snapshot.bindings = [];
    snapshot.bindingConflicts = [{ senderHash: binding.senderHash, hash: binding.hash }];
    if (withoutReadings) snapshot.templates[0].readings = [];
    const result = await (await installReader(snapshot)).read(intake(message));
    expect(result.status).toBe('unknown');
    expect(result.warnings).toEqual(['unknown-sender']);
    expect(result.events).toEqual([{ phrase: 'unknown-sender' }, { phrase: 'private-message' }]);
  });

  it('keeps engine normalization, practice isolation and typing gates for conflicts without reading bodies', async () => {
    const snapshot = await syntheticSnapshot();
    const binding = snapshot.bindings[0];
    snapshot.bindings = [];
    snapshot.templates[0].readings = [];
    snapshot.bindingConflicts = [{ senderHash: binding.senderHash, hash: binding.hash }];
    const reader = await installSyntheticReader(snapshot);
    expect((await reader.read(intake(message.replaceAll(' ', '  ')))).status).toBe('conflict');
    const practice = await reader.read(intake(message.replace('Example', 'Marra Practice Bank')));
    expect(practice.status).toBe('unmatched');
    expect(practice.warnings).toEqual(['invalid-message']);
    expect(practice.fields).toBeNull();
    expect(practice.events).toEqual([{ phrase: 'private-message' }]);
    const malformed = await reader.read(intake(message.replace('10 to', 'invalid to')));
    expect(malformed.status).toBe('unknown');
    expect(malformed.warnings).toEqual(['unknown-sender']);
    expect(malformed.fields).toBeNull();
  });

  it('validates each reading against its exact tariff and refuses substituted per-record context', async () => {
    const snapshot = await syntheticSnapshot();
    const template = snapshot.templates[0];
    const tariff = { id: 'public-tariff', enabled: true, pageCount: 2, senderKeys: ['app:com.kite.bank'] };
    const payload = { ...template.readings[0].payload, tariffId: tariff.id, tariffPage: 1,
      steps: [...template.readings[0].payload.steps.slice(0, 2), { phrase: 'tariff-note' as const, slot: 'none' as const }, template.readings[0].payload.steps[2]] };
    const digest = await readingDigest(payload, template.typing, { ...template.context, tariff });
    template.readings.push({ status: 'confirmed', digest, payload, tariff });
    expect((await installReader(snapshot)).exportSnapshot().templates[0].readings[1].tariff).toEqual(tariff);
    template.readings[1].tariff = { ...tariff, id: 'wrong-tariff' };
    await expect(installReader(snapshot)).rejects.toThrow('reading');
  });
  it('uses engine paste speech even when a verified matching library is installed', async () => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    const input = intake(message, { source: { kind: 'paste' } });
    const result = await reader.read(input);
    expect(result.events).toEqual(pastedSpeechEvents({ ...input, source: { kind: 'paste' } }));
    expect(result.events[0]).toEqual({ phrase: 'pasted-message', value: 'This message was pasted. Its sender cannot be checked.' });
    expect(result.fields?.amount).toBe('1000');
    expect(result.balance).toBeNull();
    expect(result).not.toHaveProperty('unknownEligible');
  });
  it('marks a genuine pasted library miss as eligible for an unknown-alert review', async () => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    const text = 'Unfamiliar notice from Example';
    expect(await reader.read(intake(text, { source: { kind: 'paste' } }))).toMatchObject({
      status: 'unknown', hash: null, fields: null, modelCalls: 0, unknownEligible: true,
    });
    expect(await reader.read(intake(text, { source: { kind: 'share' } }))).not.toHaveProperty('unknownEligible');
    expect(await reader.read(intake(text))).not.toHaveProperty('unknownEligible');
  });
  it.each([false, true])('keeps a known format with no remaining reading out of unknown review (suspended=%s)', async suspended => {
    const snapshot = await syntheticSnapshot();
    const binding = snapshot.bindings[0];
    snapshot.bindings = [];
    snapshot.bindingConflicts = [{ senderHash: binding.senderHash, hash: binding.hash }];
    snapshot.templates[0].readings = [];
    const other = await syntheticSnapshot(true);
    snapshot.templates.unshift(other.templates[0]);
    const reader = await installReader(snapshot, issueVerifiedLibrary(snapshot), suspended ? [binding.hash] : []);
    const result = await reader.read(intake(message, { source: { kind: 'paste' } }));
    expect(result).toMatchObject({ status: 'unknown', hash: null, fields: null, modelCalls: 0 });
    expect(result).not.toHaveProperty('unknownEligible');
  });
  it.each([
    ['invalid amount', message.replace('10 to', 'invalid to')],
    ['protected discriminator', message.replace('Example', 'failed')],
    ['ambiguous anchor', message.replace('Example', 'A to B')],
    ['oversized capture', message.replace('Example', 'A'.repeat(513))],
  ])('keeps a known format with a rejected blank out of unknown review: %s', async (_case, text) => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    const result = await reader.read(intake(text, { source: { kind: 'paste' } }));
    expect(result).toMatchObject({ status: 'unknown', hash: null, fields: null, modelCalls: 0 });
    expect(result).not.toHaveProperty('unknownEligible');
  });
  it.each(['Kite Bank posted debit 10 into savings', message + ' extra'])('allows unknown review for a structural miss after a familiar prefix', async text => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    expect(await reader.read(intake(text, { source: { kind: 'paste' } }))).toMatchObject({
      status: 'unknown', hash: null, fields: null, modelCalls: 0, unknownEligible: true,
    });
  });
  it.each(['Marra Practice Bank debit 10', '\uFEFFalert', ' ', 'word '.repeat(257)])('keeps invalid or practice pastes ineligible for unknown-alert review', async text => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    expect(await reader.read(intake(text, { source: { kind: 'paste' } }))).not.toHaveProperty('unknownEligible');
  });
  it.each([{ otpSignal: true }, { uncertainCode: true }, { text: 'Your code is 123456' }, { redacted: true }])('keeps pasted OTP and private content under engine policy: %j', async flags => {
    const input = intake(message, { source: { kind: 'paste' }, ...flags });
    const result = await (await installSyntheticReader(await syntheticSnapshot())).read(input);
    expect(result.events).toEqual(pastedSpeechEvents({ ...input, source: { kind: 'paste' } }));
    expect(result.fields).toBeNull();
    expect(result.balance).toBeNull();
    expect(result).not.toHaveProperty('unknownEligible');
  });
  it.each([false, true])('filters unrelated frames before competition, and refuses two eligible conflicting frames (reverse=%s)', async reverse => {
    const snapshot = await syntheticSnapshot();
    const other = structuredClone(snapshot.templates[0]);
    const anchors = ['Kite Bank posted debit ', ' to ', ' end'];
    other.hash = await skeletonHash(anchors);
    other.canonical = serialize(anchors);
    other.typing.slots = ['amount', 'counterparty'];
    other.context = { ...other.context, hash: other.hash, typingDigest: await typingDigest(other.typing) };
    other.readings[0].payload = { ...other.readings[0].payload, hash: other.hash, typingDigest: other.context.typingDigest!, steps: other.readings[0].payload.steps.slice(0, 2) };
    other.readings[0].digest = await readingDigest(other.readings[0].payload, other.typing, other.context);
    snapshot.templates.push(other);
    const otherBinding = { ...structuredClone(snapshot.bindings[0]), hash: other.hash, senderHash: await senderDigest('app:com.other.bank'), plan: { ...snapshot.bindings[0].plan, readingDigest: other.readings[0].digest, typingDigest: other.context.typingDigest! } };
    snapshot.bindings.push(otherBinding);
    if (reverse) { snapshot.templates.reverse(); snapshot.bindings.reverse(); }
    const reader = await installSyntheticReader(snapshot);
    expect((await reader.read(intake(message))).status).toBe('matched');
    const ambiguousPaste = await reader.read(intake(message, { source: { kind: 'paste' } }));
    expect(ambiguousPaste).toMatchObject({ status: 'unknown', hash: null, fields: null });
    expect(ambiguousPaste).not.toHaveProperty('unknownEligible');
    const suspended = await installReader(snapshot, issueVerifiedLibrary(snapshot), [other.hash]);
    expect((await suspended.read(intake(message))).status).toBe('suspended');
    otherBinding.senderHash = await senderDigest('app:com.kite.bank');
    const conflict = await (await installSyntheticReader(snapshot)).read(intake(message));
    expect(conflict.status).toBe('unmatched');
    expect(conflict.fields).toBeNull();
    expect(conflict.events).toEqual([{ phrase: 'private-message' }]);
  });
  it('does not treat a self-declared confirmed QR library as verified provenance', async () => {
    const reader = await installReader(await syntheticSnapshot());
    const result = (await reader.read(intake(message)));
    expect(result.status).toBe('unknown');
    expect(result.fields?.amount).toBe('1000');
    expect(result.events).toEqual([{ phrase: 'unknown-sender' }, { phrase: 'private-message' }]);
    expect(result.balance).toBeNull();
  });

  it('rejects a semantically incompatible extra reading during installation', async () => {
    const snapshot = await syntheticSnapshot();
    const template = snapshot.templates[0];
    const incompatible = structuredClone(template.readings[0].payload);
    incompatible.kind = 'reversal';
    incompatible.steps[0] = { phrase: 'reversal', slot: 'amount' };
    const digest = await readingDigest(incompatible, template.typing, template.context);
    template.readings.push({ status: 'confirmed', digest, payload: incompatible });
    await expect(installReader(snapshot)).rejects.toThrow('kind');
  });

  it('uses the reviewed S10 frame and returns amount without speaking balance or personal name', async () => {
    const snapshot = await syntheticSnapshot();
    expect(snapshot.templates[0].hash).toBe('953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2');
    const reader = await installSyntheticReader(snapshot);
    const result = (await reader.read(intake(message)));
    expect(result.status).toBe('matched');
    expect(result.fields?.amount).toBe('1000');
    expect(result.fields?.currency).toBe('NGN');
    expect(result.events[0]).toEqual({ phrase: 'sender', value: 'Kite Bank' });
    expect(result.events.some(event => event.slot === 'balance' || event.slot === 'availableBalance' || event.value === 'Example')).toBe(false);
    expect(result.modelCalls).toBe(0);
  });

  it.each([
    { kind: 'app' as const, package: 'com.kite.bank' },
    { kind: 'app' as const, package: 'com.other.bank' },
    { kind: 'paste' as const },
  ])('matches a redacted constant without returning, speaking or exporting its value for %j', async source => {
    const snapshot = await syntheticSnapshot();
    const template = snapshot.templates[0];
    const anchors = ['', ' Kite Bank posted debit ', ' to ', ' balance ', ' end'];
    template.typing.slots.unshift('redacted');
    template.hash = await skeletonHash(anchors);
    template.canonical = serialize(anchors);
    const typeDigest = await typingDigest(template.typing);
    template.context = { ...template.context, hash: template.hash, typingDigest: typeDigest };
    const record = template.readings[0];
    record.payload = { ...record.payload, hash: template.hash, typingDigest: typeDigest };
    record.digest = await readingDigest(record.payload, template.typing, template.context);
    snapshot.bindings[0] = { ...snapshot.bindings[0], hash: template.hash,
      plan: { ...snapshot.bindings[0].plan, readingDigest: record.digest, typingDigest: typeDigest } };
    const tracked = vi.spyOn(BalanceTracker.prototype, 'ingest');
    const reader = await installSyntheticReader(snapshot);
    const result = await reader.read(intake('FictionalPrivateConstant ' + message, { source }));
    expect(result.status).toBe(source.kind === 'app' && source.package === 'com.kite.bank' ? 'matched' : 'unknown');
    expect(result.fields?.amount).toBe('1000');
    expect(result.fields?.other).toBeNull();
    expect(JSON.stringify(result)).not.toContain('FictionalPrivateConstant');
    expect(JSON.stringify(reader.exportSnapshot())).not.toContain('FictionalPrivateConstant');
    expect(JSON.stringify(renderSpeech(result, { language: 'en', phrases: {
      'money-left': 'Money left.', 'other-party': 'Another person.', 'private-message': 'Private message.',
      'unknown-sender': 'Unknown sender.', 'pasted-message': 'Pasted message.',
    } }))).not.toContain('FictionalPrivateConstant');
    if (result.status === 'matched') {
      expect(tracked.mock.calls[0][0].message).toBe(await sha256(normalize('FictionalPrivateConstant ' + message)));
      const duplicate = await reader.read(intake('FictionalPrivateConstant  ' + message, { source, receivedAt: 1, eventTime: 1 }));
      expect(duplicate.status).toBe('duplicate');
      expect(duplicate.events).toEqual([]);
      expect((await reader.read(intake('DifferentPrivateConstant ' + message, { source, receivedAt: 2, eventTime: 2 }))).status).toBe('matched');
      expect(JSON.stringify(tracked.mock.calls)).not.toContain('FictionalPrivateConstant');
      expect(JSON.stringify(tracked.mock.calls)).not.toContain('DifferentPrivateConstant');
    } else expect(tracked).not.toHaveBeenCalled();
  });

  it.each([
    { text: 'Your code is 123456' }, { text: message, otpSignal: true },
    { text: message, uncertainCode: true }, { text: 'Your code is 123456', redacted: true, otpSignal: true },
  ])('quarantines codes before scanning and retains no private values: %j', async payload => {
    const reader = await installReader(await syntheticSnapshot());
    const result = (await reader.read(intake(payload.text, payload)));
    expect(result.status).toBe('secret');
    expect(result.fields).toBeNull();
    expect(result.events).toEqual([{ phrase: 'secret-code' }]);
    expect(renderSpeech(result, { language: 'en', phrases: locale('en').speech }).map(part => part.text)).toEqual(['Secret code. Tell no one.']);
    expect(JSON.stringify(result)).not.toContain('123456');
    expect(JSON.stringify(result)).not.toContain('Example');
  });

  it('redacted content without a code signal gives only generic speech', async () => {
    const reader = await installReader(await syntheticSnapshot());
    const result = await reader.read(intake('redacted', { redacted: true }));
    expect(result.events).toEqual([{ phrase: 'private-message' }]);
    expect(renderSpeech(result, { language: 'en', phrases: locale('en').speech }).map(part => part.text)).toEqual([locale('en').speech['private-message']]);
  });

  it.each([
    { kind: 'share' as const },
    { kind: 'app' as const, package: 'com.example.unknown' },
    { kind: 'sms' as const, originatingAddress: 'KITE', originProof: 'unproven' as const },
    { kind: 'sms' as const, title: 'KITE', package: 'com.google.android.apps.messaging' },
  ])('does not promote an unknown or unauthenticated source to verified money speech: %j', async source => {
    const reader = await installReader(await syntheticSnapshot());
    const result = (await reader.read(intake(message, { source })));
    expect(result.status).toBe('unknown');
    expect(result.warnings).toEqual(['unknown-sender']);
    expect(result.events).toEqual([{ phrase: 'unknown-sender' }, { phrase: 'private-message' }]);
    expect(result.fields?.amount).toBe('1000');
    expect(result.hash).toBe('953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2');
  });

  it('does not claim arithmetic without account identity', async () => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    (await reader.read(intake(message)));
    const result = (await reader.read(intake('Kite Bank posted debit 10 to Example balance 25 end', { receivedAt: 1, eventTime: 1 })));
    expect(result.balance?.comparison).toBe('none');
    expect(result.warnings).toEqual([]);
  });

  it('warns on exact account-specific balance mismatch and suppresses balances in replay', async () => {
    const reader = await installSyntheticReader(await syntheticSnapshot(true));
    const initial = (await reader.read(intake('Kite Bank posted debit 10 account DEMO to Example balance 100 end')));
    expect(initial.balance?.comparison).toBe('none');
    const follows = (await reader.read(intake('Kite Bank posted debit 10 account DEMO to Example balance 90 end', { receivedAt: 1, eventTime: 1 })));
    expect(follows.balance?.comparison).toBe('follows');
    const mismatch = (await reader.read(intake('Kite Bank posted debit 10 account DEMO to Example balance 70 end', { receivedAt: 2, eventTime: 2 })));
    expect(mismatch.warnings).toEqual(['balance-mismatch']);
    expect(mismatch.events[0].phrase).toBe('balance-mismatch');
    expect(mismatch.events.some(event => event.slot === 'balance')).toBe(false);
  });

  it('ignores duplicates and resets comparisons on a coverage gap', async () => {
    const reader = await installSyntheticReader(await syntheticSnapshot(true));
    const first = intake('Kite Bank posted debit 10 account DEMO to Example balance 100 end');
    (await reader.read(first));
    expect((await reader.read(first)).status).toBe('duplicate');
    expect((await reader.read(first)).events).toEqual([]);
    const gap = (await reader.read(intake('Kite Bank posted debit 10 account DEMO to Example balance 25 end', { coverageGap: true, receivedAt: 10, eventTime: 10 })));
    expect(gap.balance?.comparison).toBe('none');
  });

  it('fails closed on removed bound readings and wrong digests', async () => {
    const snapshot = await syntheticSnapshot();
    snapshot.bindings[0].plan.readingDigest = 'A'.repeat(64);
    await expect(installReader(snapshot)).rejects.toThrow('binding');
    const wrong = await syntheticSnapshot();
    wrong.templates[0].readings[0].payload.feeMode = 'additional';
    await expect(installReader(wrong)).rejects.toThrow('reading');
  });

  it('rejects malformed, practice, personal-number, and duplicate imports', async () => {
    await expect(installReader({ version: 'practice' })).rejects.toThrow();
    const personal = await syntheticSnapshot();
    personal.bindings[0].senderHash = 'sms-code:1234567890';
    await expect(installReader(personal)).rejects.toThrow('Invalid reader snapshot');
    const duplicate = await syntheticSnapshot();
    duplicate.templates.push(duplicate.templates[0]);
    await expect(installReader(duplicate)).rejects.toThrow('Invalid reader snapshot');
  });

  it('keeps runtime knowledge isolated from mutations of the import and export', async () => {
    const snapshot = await syntheticSnapshot();
    const reader = await installSyntheticReader(snapshot);
    snapshot.templates[0].readings[0].payload.kind = 'credit';
    reader.exportSnapshot().templates[0].typing.direction = 'credit';
    expect((await reader.read(intake(message))).kind).toBe('debit');
  });

  it('fails safely for malformed or unmatched message input', async () => {
    const reader = await installSyntheticReader(await syntheticSnapshot());
    expect((await reader.read(intake('unmatched public text'))).status).toBe('unmatched');
    expect((await reader.read(intake('\uFEFFmessage'))).warnings).toEqual(['invalid-message']);
  });

  it('JSON cloning a capability cannot preserve its trust', async () => {
    const snapshot = await syntheticSnapshot();
    const capability = issueVerifiedLibrary(snapshot);
    const fake = JSON.parse(JSON.stringify(capability)) as typeof capability;
    expect((await (await installReader(snapshot, fake)).read(intake(message))).status).toBe('unknown');
    snapshot.generatedAt = '2026-11-22T00:00:00.000Z';
    expect((await (await installReader(snapshot, capability)).read(intake(message))).status).toBe('unknown');
  });

  it('allows a verified public source without a reviewed display name', async () => {
    const snapshot = await syntheticSnapshot();
    snapshot.bindings[0].verifiedNames = [];
    const result = await (await installSyntheticReader(snapshot)).read(intake(message));
    expect(result.status).toBe('matched');
    expect(result.events[0]).toEqual({ phrase: 'sender', value: 'app:com.kite.bank' });
  });
});

describe('speech rendering', () => {
  interface AmountVector { name: string; input: { profile: MoneyProfile; minorUnits: string }; expected: string }
  const vectors = JSON.parse(readFileSync(new URL('../../../engine/vectors/numbers.json', import.meta.url), 'utf8')) as {
    vectors: { id: string; cases: AmountVector[] }[];
  };
  const englishAmounts = vectors.vectors.find(vector => vector.id === 'NUMBERS-AMOUNT-EN')!.cases;
  const english = { language: 'en', phrases: locale('en').speech } as const;
  function moneyReading(currency: string, value: string, kind: 'credit' | 'fee' = 'credit'): ReaderResult {
    const fields = { ...emptyFields(kind === 'fee' ? 'debit' : 'credit'), currency, [kind === 'fee' ? 'fee' : 'amount']: value,
      balance: '987654321', availableBalance: '654321' };
    return { status: 'matched', kind, fields, balance: null, hash: null, warnings: [], modelCalls: 0,
      events: speechEvents({ kind, fields, verified: true, action: 'replay' }) };
  }
  it.each(englishAmounts)('speaks the shared English $name amount and fee without reading either balance', ({ input, expected }) => {
    for (const kind of ['credit', 'fee'] as const) {
      const phrase = kind === 'fee' ? 'fee-charged' : 'money-in';
      const result = moneyReading(MONEY_PROFILES[input.profile].currency!, input.minorUnits, kind);
      expect(renderSpeech(result, { ...english, publicAudio: { [phrase]: '/public-phrase.wav' } })).toEqual([
        { text: english.phrases[phrase], publicAudioUrl: '/public-phrase.wav', target: 'amount' },
        { text: expected, target: 'amount', pauseBefore: 250 },
      ]);
    }
  });
  it.each(['fr', 'ha', 'hi', 'sw'] as const)('keeps the existing digit reading in %s', language => {
    const parts = renderSpeech(moneyReading('NGN', '1250'), { language, phrases: locale(language).speech });
    expect(parts[1]).toEqual({ text: '12.50 NGN', target: 'amount', pauseBefore: 250 });
  });
  it.each([
    ['NGN', '900719925474099312', '9007199254740993.12 NGN'],
    ['XOF', '1000000000000', '1000000000000 XOF'],
  ])('reads %s exactly when a valid reader amount is outside the word rules', (currency, minor, expected) => {
    expect(renderSpeech(moneyReading(currency, minor), english)[1]).toEqual({ text: expected, target: 'amount', pauseBefore: 250 });
  });
  it('propagates a number-profile failure and rejects malformed amounts', async () => {
    const unavailable = new EngineError('number-profile');
    vi.spyOn(await import('../../../engine/ts/src/index'), 'spellAmount').mockImplementationOnce(() => { throw unavailable; });
    expect(() => renderSpeech(moneyReading('NGN', '1250'), english)).toThrow(unavailable);
    for (const invalid of ['01', '-1', '1e3']) expect(() => renderSpeech(moneyReading('NGN', invalid), english)).toThrow();
  });
  it('still refuses a private balance event at the speech boundary', () => {
    const reading = moneyReading('NGN', '1250');
    reading.events = speechEvents({ kind: 'credit', fields: reading.fields!, verified: true, action: 'balance-tap' });
    expect(() => renderSpeech(reading, english)).toThrow('Private speech event refused');
  });
  it('formats exact minor units without floating point', () => {
    expect(formatMinorUnits('900719925474099312', 'NGN')).toBe('9007199254740993.12 NGN');
    expect(formatMinorUnits('123', 'XOF')).toBe('123 XOF');
    expect(() => formatMinorUnits('1e3', 'NGN')).toThrow();
  });

  it('renders locale phrases while ignoring hardcoded English engine warning values', async () => {
    const reader = await installReader(await syntheticSnapshot());
    const result = (await reader.read(intake(message, { source: { kind: 'paste' } })));
    expect(renderSpeech(result, { language: 'fr', phrases: { 'pasted-message': 'Message coll\u00e9.', 'private-message': 'Message privé.' } }))
      .toEqual([{ text: 'Message coll\u00e9.', publicAudioUrl: undefined }, { text: 'Message privé.', publicAudioUrl: undefined }]);
  });

  it.each(['en', 'fr', 'ha', 'hi', 'sw'] as const)('maps verified %s speech to sender and amount without the other-party placeholder or private names', async language => {
    const result = await (await installSyntheticReader(await syntheticSnapshot())).read(intake(message));
    expect(result.events).toContainEqual(expect.objectContaining({ phrase: 'other-party' }));
    const phrases = locale(language).speech;
    const parts = renderSpeech(result, { language, phrases, publicAudio: { 'other-party': '/other-party.wav' } });
    expect(parts).toEqual([
      { text: 'Kite Bank', target: 'sender' },
      { text: phrases['money-left'], target: 'amount', publicAudioUrl: undefined },
      { text: language === 'en' ? 'ten Nigerian nairas' : '10.00 NGN', target: 'amount', pauseBefore: 250 },
    ]);
    expect(JSON.stringify(parts)).not.toContain('Example');
    expect(JSON.stringify(parts)).not.toContain('100.00');
  });
});
