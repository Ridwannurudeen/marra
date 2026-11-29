import { describe, expect, it } from 'vitest';
import { emptyFields } from '../../../engine/ts/src/index';
import { readerSlip, slipKind } from '../../src/reader/view';
import type { ReaderResult } from '../../src/reader';

const result: ReaderResult = { status: 'matched', kind: 'credit', hash: null,
  fields: { ...emptyFields('credit'), amount: '840000', currency: 'NGN', counterparty: 'Ɗanladi Ƙofar' },
  events: [{ phrase: 'sender', value: 'Kite Bank' }, { phrase: 'money-in', slot: 'amount', value: '840000' }],
  warnings: [], balance: null, modelCalls: 0 };
const options = { source: 'listener' as const, practice: false, offline: true };

describe('state-coded reader slip', () => {
  it('gives unauthenticated paste a neutral envelope, never a trusted or caution cue', () => {
    const pasted = { ...result, status: 'unknown' as const, events: [{ phrase: 'unknown-sender' }], warnings: ['unknown-sender' as const] };
    expect(slipKind(pasted, { ...options, source: 'paste' })).toBe('pasted');
    const html = readerSlip(pasted, 'ha', { ...options, source: 'paste' });
    expect(html).toContain('pasted');
    expect(html).toContain('dir="ltr"');
    expect(html).not.toContain('coin-arrow');
    expect(slipKind(pasted, options)).toBe('caution');
  });
  it('removes all green and trust ticks when a balance is in doubt', () => {
    const html = readerSlip({ ...result, warnings: ['balance-mismatch'] }, 'hi', options);
    expect(html).toContain('reader-slip caution');
    expect(html).toContain('unconfirmed');
    expect(html).not.toContain('coin-arrow');
  });
  it('never renders a secret value, and retains an active glyph-only replay', () => {
    const html = readerSlip({ ...result, status: 'secret', fields: null, events: [{ phrase: 'secret-code', value: '482719' }] }, 'en', options);
    expect(html).not.toContain('482719');
    expect(html).toContain('sealed-dots');
    expect(html).toContain('aria-label="Hear it"');
    expect(html).not.toContain('disabled');
    expect(html).not.toContain('>Replay<');
  });
  it('keeps readiness playable, and uses the failure and reversal phrases', () => {
    expect(readerSlip(null, 'en', options)).toContain('Marra is ready.');
    expect(readerSlip({ ...result, kind: 'failed' }, 'en', options)).toContain('Transaction failed');
    expect(readerSlip({ ...result, kind: 'reversal' }, 'en', options)).toContain('Money returned');
  });
  it.each(['listener', 'paste'] as const)('shows suspended reading for %s with no trusted money display', source => {
    const suspended = { ...result, status: 'suspended' as const, kind: 'unknown' as const, fields: null, events: [], warnings: ['template-suspended' as const] };
    const html = readerSlip(suspended, 'en', { ...options, source });
    expect(slipKind(suspended, { ...options, source })).toBe('caution');
    expect(html).toContain('Reading suspended');
    expect(html).not.toContain('No matching template');
    expect(html).not.toContain('Sender not verified');
    expect(html).not.toContain('coin-arrow');
    expect(html).not.toContain('reader-amount');
  });
});
