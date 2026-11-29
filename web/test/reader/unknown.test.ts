import { describe, expect, it } from 'vitest';
import { auditOutbound, emptyFields, MONEY_PROFILES, SLOT_IDS } from '../../../engine/ts/src/index';
import {
  completeUnknownReview, prepareUnknownReview, UNKNOWN_DECISION_SCHEMA, validateUnknownDecision, validateUnknownRequest,
} from '../../src/reader/unknown';

const request = { version: 'MARRA-UNKNOWN-1', requestId: '1157ae69-31ac-4681-9320-f38ea9a7b6d4', shape: '{WORD} {NUM}', locale: 'en' };
const decision = { kind: 'credit', moneyProfile: 'NGN_DOT', slots: ['none', 'amount'], phraseIds: ['money-in'] };

describe('value-free unknown alert review', () => {
  it('keeps only engine markers on the wire, including for public-word names and printed marker tokens', () => {
    const review = prepareUnknownReview('Bank  ZARIA\tCanaryPerson ₁₂₃ Ⅻ {CAPS} {NUM} +15559876543', {}, 'ha')!;
    expect(review.request).toEqual({ version: 'MARRA-UNKNOWN-1', requestId: expect.any(String), locale: 'ha',
      shape: '{WORD} {CAPS} {WORD} {NUM} {NUM} {WORD} {WORD} {NUM}' });
    expect(validateUnknownRequest(structuredClone(review.request))).toEqual(review.request);
    expect(review.byteCount).toBe(new TextEncoder().encode(review.request.shape).length);
    expect(Object.keys(review).sort()).toEqual(['byteCount', 'request']);
    expect(auditOutbound({ handoff: [review], inference: [review.request.shape] },
      ['Bank', 'ZARIA', 'CanaryPerson', '₁₂₃', 'Ⅻ', '+15559876543']).ok).toBe(true);
    expect(Object.isFrozen(review)).toBe(true);
    expect(Object.isFrozen(review.request)).toBe(true);
  });

  it('refuses signalled and lexical OTPs, uncertain codes and redacted input before exposing a review', () => {
    for (const intake of [{ otpSignal: true }, { uncertainCode: true }, { redacted: true }]) {
      expect(prepareUnknownReview(Uint8Array.of(0xc0, 0x80), intake)).toBeNull();
    }
    expect(prepareUnknownReview('Your code is 123456')).toBeNull();
    expect(() => prepareUnknownReview('\ud800')).toThrow();
    expect(() => prepareUnknownReview('')).toThrow();
  });

  it('accepts one through 256 canonical markers and only supported locales', () => {
    for (const locale of ['en', 'ha', 'sw', 'hi', 'fr']) {
      for (const count of [1, 256]) {
        const input = { ...request, locale, shape: Array(count).fill('{CAPS}').join(' ') };
        expect(validateUnknownRequest(input)).toEqual(input);
      }
    }
    for (const shape of ['', '{word}', '{WORD} ', '{NUM}  {WORD}', '{CAPS}\t{NUM}', 'Bank', '{WORD} {NAME}',
      Array(257).fill('{NUM}').join(' '), '\ufeff{WORD}']) {
      expect(() => validateUnknownRequest({ ...request, shape })).toThrow();
    }
    for (const invalid of [{ ...request, locale: 'de' }, { ...request, version: 'MARRA-UNKNOWN-2' },
      { ...request, requestId: 'canary' }, { ...request, requestId: '1157ae69-31ac-1681-9320-f38ea9a7b6d4' },
      { ...request, requestId: '1157ae69-31ac-4681-0320-f38ea9a7b6d4' }, { ...request, alert: 'private' },
      { ...request, raw: undefined }, { version: request.version, requestId: request.requestId, shape: request.shape }]) {
      expect(() => validateUnknownRequest(invalid)).toThrow();
    }
  });

  it('exposes the same closed vocabulary to both models and the validator', () => {
    const schema = UNKNOWN_DECISION_SCHEMA;
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(['kind', 'moneyProfile', 'slots', 'phraseIds']);
    expect(schema.properties.moneyProfile.enum.slice().sort()).toEqual(Object.keys(MONEY_PROFILES).sort());
    expect(schema.properties.slots.items.enum).toEqual(['none', ...SLOT_IDS.filter(slot => slot !== 'direction')]);
    for (const kind of ['debit', 'credit', 'failed', 'reversal', 'fee', 'loan_due', 'token', 'unknown']) {
      expect(validateUnknownDecision({ ...decision, kind }, 2).kind).toBe(kind);
    }
    for (const phrase of ['money-left', 'money-in', 'failed', 'reversal', 'fee-charged', 'loan-private', 'token-private', 'private-message']) {
      expect(validateUnknownDecision({ ...decision, phraseIds: [phrase] }, 2).phraseIds).toEqual([phrase]);
    }
  });

  it('rejects extra fields, invented enums, sparse arrays and count mismatches', () => {
    const sparse = ['none', 'amount'];
    delete sparse[0];
    Object.assign(sparse, { canary: 'none' });
    for (const invalid of [
      { ...decision, rawValue: 'private' }, { ...decision, kind: 'otp' }, { ...decision, kind: null },
      { ...decision, moneyProfile: 'constructor' }, { ...decision, slots: ['direction', 'amount'] },
      { ...decision, slots: ['redacted', 'none'] }, { ...decision, slots: ['none'] }, { ...decision, slots: sparse },
      { ...decision, slots: Object.assign(['none', 'none'], { raw: 'private' }) },
      { ...decision, phraseIds: [] }, { ...decision, phraseIds: new Array(1) },
      { ...decision, phraseIds: ['free-form model prose'] }, { ...decision, phraseIds: Array(7).fill('failed') },
      { ...decision, phraseIds: 'money-in' }, [decision],
    ]) expect(() => validateUnknownDecision(invalid, 2)).toThrow();
    for (const count of [0, 1.5, NaN, 257]) expect(() => validateUnknownDecision(decision, count)).toThrow();
    const maximum = { ...decision, slots: Array(256).fill('none'), phraseIds: Array(6).fill('private-message') };
    expect(validateUnknownDecision(maximum, 256)).toEqual(maximum);
    const checked = validateUnknownDecision(decision, 2);
    expect(checked.slots).not.toBe(decision.slots);
    expect(checked.phraseIds).not.toBe(decision.phraseIds);
  });

  it.each(['on_device', 'in_cloud'])('fills grouped roles only from local normalized tokens for source %s', origin => {
    const review = prepareUnknownReview('Unseen 12.34 to CanaryPerson Merchant receipt Blue Gem and Second')!;
    const result = completeUnknownReview(review, { ...decision,
      slots: ['none', 'amount', 'none', 'counterparty', 'counterparty', 'none', 'other', 'other', 'none', 'other'] }, origin);
    expect(result).toEqual({ kind: 'credit', trusted: false, origin, payloadBytes: review.byteCount, phraseIds: ['money-in'],
      localFields: { ...emptyFields('none'), amount: '1234', currency: 'NGN', counterparty: 'CanaryPerson Merchant', other: ['Blue Gem', 'Second'] },
      speechPolicy: { numericBlankSpeech: false, verified: false, privateDisplay: true, genericExplanation: true } });
    expect(() => completeUnknownReview(review, decision, origin)).toThrow();
  });

  it('never treats identical shapes, cloned reviews or mutable input as authority for another original', () => {
    const bytes = new TextEncoder().encode('Notice 10');
    const first = prepareUnknownReview(bytes)!;
    const second = prepareUnknownReview('Notice 20')!;
    bytes.set(new TextEncoder().encode('Notice 30'));
    expect(first.request.shape).toBe(second.request.shape);
    expect(first.request.requestId).not.toBe(second.request.requestId);
    expect(() => completeUnknownReview(structuredClone(first), decision, 'in_cloud')).toThrow();
    expect(completeUnknownReview(second, decision, 'in_cloud').localFields.amount).toBe('2000');
    expect(completeUnknownReview(first, decision, 'on_device').localFields.amount).toBe('1000');
  });

  it('consumes failed attempts and rejects missing sources, unparseable and conflicting values', () => {
    const review = prepareUnknownReview('Notice 10')!;
    expect(() => completeUnknownReview(review, decision, 'PREFER_ON_DEVICE')).toThrow();
    expect(() => completeUnknownReview(review, decision, 'on_device')).toThrow();
    for (const source of [null, undefined, 'UNKNOWN', 'IN_CLOUD']) {
      expect(() => completeUnknownReview(prepareUnknownReview('Notice 10')!, decision, source)).toThrow();
    }
    expect(() => completeUnknownReview(prepareUnknownReview('Notice CanaryPerson')!, decision, 'in_cloud')).toThrow();
    const duplicates = { ...decision, slots: ['none', 'amount', 'none', 'amount'] };
    expect(() => completeUnknownReview(prepareUnknownReview('Notice 10 and 11')!, duplicates, 'in_cloud')).toThrow();
    expect(completeUnknownReview(prepareUnknownReview('Notice 10 and 10.00')!, duplicates, 'on_device').localFields.amount).toBe('1000');
  });
});
