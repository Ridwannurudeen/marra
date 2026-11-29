import type { CapturableSlot, MoneyProfile } from '../../../engine/ts/src/typing';
import { READER_LANGUAGES, type ReaderLanguage } from '../reader/languages';

export const UNKNOWN_VERSION = 'MARRA-UNKNOWN-1';
const requestKeys = ['version', 'requestId', 'shape', 'locale'] as const;
const decisionKeys = ['kind', 'moneyProfile', 'slots', 'phraseIds'] as const;
const kinds = ['debit', 'credit', 'failed', 'reversal', 'fee', 'loan_due', 'token', 'unknown'] as const;
const phrases = ['money-left', 'money-in', 'failed', 'reversal', 'fee-charged', 'loan-private', 'token-private', 'private-message'] as const;
// The isolated document imports only the wire vocabulary. A parity test checks this against the raw parser.
const roles = ['none', 'amount', 'currency', 'counterparty', 'balance', 'date', 'reference', 'account',
  'holderName', 'time', 'fee', 'availableBalance', 'phone', 'branch', 'other'] as const satisfies readonly (CapturableSlot | 'none')[];
const profiles = ['NGN_DOT', 'KES_DOT', 'TZS_DOT', 'INR_DOT', 'USD_DOT', 'EUR_DOT', 'EUR_COMMA', 'GBP_DOT',
  'ZMW_DOT', 'XOF_COMMA', 'MZN_COMMA', 'IDR_COMMA', 'SAR_ARABIC', 'GHS_DOT', 'NONE'] as const satisfies readonly MoneyProfile[];
const maxTokens = 256;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface UnknownRequest {
  readonly version: typeof UNKNOWN_VERSION;
  readonly requestId: string;
  readonly shape: string;
  readonly locale: ReaderLanguage;
}

export interface UnknownDecision {
  readonly kind: typeof kinds[number];
  readonly moneyProfile: MoneyProfile;
  readonly slots: readonly (CapturableSlot | 'none')[];
  readonly phraseIds: readonly typeof phrases[number][];
}

export type UnknownOrigin = 'on_device' | 'in_cloud';

export const UNKNOWN_DECISION_SCHEMA = {
  type: 'object', additionalProperties: false, required: [...decisionKeys],
  description: 'Untrusted explanation of a value-free alert. Return one slot per marker in order, using none when uncertain. The markers cannot establish a checked sender or rule out a secret code. Phrase IDs describe a possible meaning.',
  properties: {
    kind: { type: 'string', enum: [...kinds] },
    moneyProfile: { type: 'string', enum: [...profiles] },
    // Gemini serving rejects long array caps as too many constraint states: 256 and 128 fail,
    // while 64 passes. validateUnknownDecision enforces the exact slot count.
    slots: { type: 'array', minItems: 1, items: { type: 'string', enum: [...roles] } },
    phraseIds: { type: 'array', minItems: 1, maxItems: 6, items: { type: 'string', enum: [...phrases] } },
  },
} as const;

export function closedUnknownRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function member<T extends string>(value: unknown, choices: readonly T[]): value is T {
  return choices.some(choice => choice === value);
}

export function validateUnknownRequest(input: unknown): UnknownRequest {
  if (!closedUnknownRecord(input, requestKeys)) throw new Error('Invalid unknown-alert request');
  const { version, requestId, shape, locale } = input;
  if (version !== UNKNOWN_VERSION || typeof requestId !== 'string' || !uuidV4.test(requestId) ||
      typeof shape !== 'string' || !member(locale, READER_LANGUAGES)) throw new Error('Invalid unknown-alert request');
  // Every admitted marker is ASCII. Single spaces and this token bound imply all engine byte/scalar limits.
  if (shape.length > maxTokens * 7 - 1) throw new Error('Invalid unknown-alert shape');
  const markers = shape.split(' ');
  if (markers.length > maxTokens || !markers.every(marker => marker === '{WORD}' || marker === '{CAPS}' || marker === '{NUM}')) {
    throw new Error('Invalid unknown-alert shape');
  }
  return Object.freeze({ version, requestId, shape, locale });
}

function closedList<T extends string>(value: unknown, choices: readonly T[], minimum: number, maximum: number): readonly T[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum ||
      Reflect.ownKeys(value).length !== value.length + 1) throw new Error('Invalid unknown-alert decision');
  const checked: T[] = [];
  for (let index = 0; index < value.length; index++) {
    const item: unknown = value[index];
    if (!Object.hasOwn(value, index) || !member(item, choices)) throw new Error('Invalid unknown-alert decision');
    checked.push(item);
  }
  return Object.freeze(checked);
}

export function validateUnknownDecision(input: unknown, tokenCount: number): UnknownDecision {
  if (!Number.isInteger(tokenCount) || tokenCount < 1 || tokenCount > maxTokens ||
      !closedUnknownRecord(input, decisionKeys)) throw new Error('Invalid unknown-alert decision');
  const { kind, moneyProfile, slots, phraseIds } = input;
  if (!member(kind, kinds) || !member(moneyProfile, profiles)) throw new Error('Invalid unknown-alert decision');
  return Object.freeze({ kind, moneyProfile, slots: closedList(slots, roles, tokenCount, tokenCount),
    phraseIds: closedList(phraseIds, phrases, 1, 6) });
}
