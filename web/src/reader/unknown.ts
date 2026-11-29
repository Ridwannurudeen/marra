import { otpPolicy, planUnknownRequest, unknownSpeech } from '../../../engine/ts/src/policy';
import type { IntakeSignals } from '../../../engine/ts/src/policy';
import { emptyFields, MONEY_PROFILES, parseSlot } from '../../../engine/ts/src/typing';
import type { Fields } from '../../../engine/ts/src/typing';
import { decode, normalize, tokenize } from '../../../engine/ts/src/unicode';
import type { ReaderLanguage } from './languages';
import { UNKNOWN_VERSION, validateUnknownDecision, validateUnknownRequest } from '../unknown/wire';
import type { UnknownDecision, UnknownOrigin, UnknownRequest } from '../unknown/wire';

export { UNKNOWN_VERSION, UNKNOWN_DECISION_SCHEMA, validateUnknownDecision, validateUnknownRequest } from '../unknown/wire';
export type { UnknownDecision, UnknownOrigin, UnknownRequest } from '../unknown/wire';

export interface UnknownReview { readonly request: UnknownRequest; readonly byteCount: number }
export interface UnknownReading {
  readonly kind: UnknownDecision['kind'];
  readonly localFields: Fields;
  readonly phraseIds: UnknownDecision['phraseIds'];
  readonly origin: UnknownOrigin;
  readonly payloadBytes: number;
  readonly speechPolicy: Readonly<ReturnType<typeof unknownSpeech>>;
  readonly trusted: false;
}

const originals = new WeakMap<UnknownReview, readonly string[]>();

export function prepareUnknownReview(text: string | Uint8Array, intake: IntakeSignals = {}, locale: ReaderLanguage = 'en'): UnknownReview | null {
  if (!otpPolicy(intake).teaching) return null;
  const normalized = normalize(text);
  const plan = planUnknownRequest(normalized, true, undefined, intake);
  if (plan.payload === null) return null;
  const request = validateUnknownRequest({ version: UNKNOWN_VERSION, requestId: crypto.randomUUID(), shape: decode(plan.payload), locale });
  const review = Object.freeze({ request, byteCount: plan.payload.byteLength });
  originals.set(review, tokenize(normalized).map(token => token.text));
  return review;
}

export function completeUnknownReview(review: UnknownReview, decision: unknown, observedSource: unknown): UnknownReading {
  const tokens = originals.get(review);
  if (!tokens) throw new Error('Invalid or expired unknown-alert review');
  originals.delete(review);
  if (observedSource !== 'on_device' && observedSource !== 'in_cloud') throw new Error('Invalid unknown-alert source');
  const { kind, moneyProfile, slots, phraseIds } = validateUnknownDecision(decision, tokens.length);
  const localFields = emptyFields('none');
  for (let start = 0; start < slots.length;) {
    const slot = slots[start];
    let end = start + 1;
    while (end < slots.length && slots[end] === slot) end++;
    if (slot !== 'none') {
      const parsed = parseSlot(tokens.slice(start, end).join(' '), slot, moneyProfile);
      if (slot === 'other') (localFields.other ??= []).push(parsed);
      else {
        if (localFields[slot] !== null && localFields[slot] !== parsed) throw new Error('Conflicting unknown-alert fields');
        localFields[slot] = parsed;
      }
      if (['amount', 'balance', 'fee', 'availableBalance'].includes(slot)) localFields.currency = MONEY_PROFILES[moneyProfile].currency;
    }
    start = end;
  }
  return { kind, localFields, phraseIds, origin: observedSource, payloadBytes: review.byteCount,
    speechPolicy: Object.freeze(unknownSpeech({ independentNonOtpEvidence: false })), trusted: false };
}
