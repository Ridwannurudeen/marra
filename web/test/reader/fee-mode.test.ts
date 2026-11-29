import { describe, expect, it, vi } from 'vitest';
import { emptyFields, speechEvents } from '../../../engine/ts/src/index';
import type { ReaderResult } from '../../src/reader';
import { renderSpeech } from '../../src/reader/speech';
import { displayMoney } from '../../src/reader/money';
import { fitReaderAmount, readerSlip } from '../../src/reader/view';

describe('unconfirmed fee treatment', () => {
  it.each([[267, '72px'], [195, '28px'], [175, '28px']])('keeps a readable amount with body height %s while disclosures can scroll', (clientHeight, expectedSize) => {
    const height = (value: number) => ({ getBoundingClientRect: () => ({ height: value }) });
    const warning = height(84);
    const body = { clientHeight, children: [] as object[], querySelector: () => warning };
    const amount = { style: { fontSize: '' }, clientWidth: 280, classList: { contains: () => false }, parentElement: body,
      firstElementChild: { getBoundingClientRect: () => ({ width: 100 }) } };
    body.children = [height(44), amount, height(40), warning];
    vi.stubGlobal('document', { querySelector: () => amount });
    vi.stubGlobal('innerHeight', 568);
    vi.stubGlobal('getComputedStyle', () => ({ paddingLeft: '0', paddingRight: '0', rowGap: '9' }));
    try {
      fitReaderAmount();
      expect(amount.style.fontSize).toBe(expectedSize);
    } finally { vi.unstubAllGlobals(); }
  });
  const fields = { ...emptyFields('debit'), currency: 'NGN', amount: '1000', fee: '100', balance: '8900' };
  const reading = { feeMode: 'unknown' as const, steps: [{ phrase: 'money-left' as const, slot: 'amount' as const }] };
  const result: ReaderResult = { status: 'matched', kind: 'debit', hash: null, fields, warnings: [], balance: null, modelCalls: 0,
    feeMode: 'unknown', events: speechEvents({ kind: 'debit', fields, verified: true, action: 'replay', reading }) };
  const book = { phrases: { 'money-left': 'Money went out.' }, publicAudio: { 'fee-charged': '/fee.wav', 'fee-mode-unconfirmed': '/unreviewed.wav' } };
  it('speaks the English fee amount between the charge and the unconfirmed treatment, with no total or cached fee clip', () => {
    expect(renderSpeech(result, { language: 'en', ...book })).toEqual([
      { text: 'Money went out.', publicAudioUrl: undefined, target: 'amount' },
      { text: 'ten Nigerian nairas', target: 'amount', pauseBefore: 250 },
      { text: 'A fee was charged.' },
      { text: 'one Nigerian naira', pauseBefore: 250 },
      { text: 'Whether it was added to the amount or included in it is not confirmed.' },
    ]);
  });
  it.each(['fr', 'ha', 'sw', 'hi'] as const)('never sends the unreviewed %s fee sentence to speech synthesis', async language => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { getVoices: () => [{ localService: true, lang: language }], speak, cancel: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn() });
    try {
      expect(() => renderSpeech(result, { language, ...book })).toThrow('Reviewed speech is unavailable');
      expect(speak).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
  it.each([
    ['en', 'A fee was charged.', 'Whether it was added to the amount or included in it is not confirmed.'],
    ['fr', 'Des frais ont été prélevés.', 'Il n’est pas confirmé s’ils ont été ajoutés au montant ou inclus dans celui-ci.'],
  ] as const)('displays the %s fee amount apart from the disclosure, also on a duplicate slip', (language, charged, treatment) => {
    for (const shown of [result, { ...result, status: 'duplicate' as const, events: [] }]) {
      const html = readerSlip(shown, language, { source: 'listener', practice: false, offline: true });
      expect(html).toContain(`${charged} <bdi dir="ltr">${displayMoney('100', 'NGN', language)}</bdi><br>${treatment}`);
      expect(html).not.toContain('11.00');
    }
    expect(readerSlip({ ...result, feeMode: 'additional' }, language, { source: 'listener', practice: false, offline: true })).not.toContain(charged);
  });
});
