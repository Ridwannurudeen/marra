import { afterEach, describe, expect, it, vi } from 'vitest';
import { locale } from '../../src/locales';
import { prepareUnknownReview } from '../../src/reader/unknown';
import type { UnknownDecision, UnknownOrigin } from '../../src/reader/unknown';
import { addUnknownReview } from '../../src/reader/unknown-view';

afterEach(() => vi.unstubAllGlobals());

function previewPage() {
  const action = Object.assign(new EventTarget(), { textContent: '', type: '', lang: '', isConnected: true, setAttribute: vi.fn(), focus: vi.fn() });
  const closeButton = Object.assign(new EventTarget(), { textContent: '', focus: vi.fn() });
  const approve = Object.assign(new EventTarget(), { hidden: false, disabled: false, focus: vi.fn() });
  const pre = { textContent: '' };
  const status = { textContent: '' };
  const availability = { textContent: '' };
  const statusRow = { hidden: false };
  const output = { innerHTML: '' };
  const title = { textContent: '', focus: vi.fn() };
  const nodes: Record<string, object> = { pre, '[data-unknown-close]': closeButton, '[data-unknown-approve]': approve,
    '[role=status] span': status, '[role=status]': statusRow, '[data-unknown-output]': output,
    '#unknown-review-title': title, '#unknown-review-availability': availability };
  const dialog = Object.assign(new EventTarget(), {
    innerHTML: '', lang: '', open: false, isConnected: true, setAttribute: vi.fn(), remove: vi.fn(), append: vi.fn(),
    querySelector: (selector: string) => nodes[selector] ?? null,
    showModal() { this.open = true; },
    close() { this.open = false; dialog.dispatchEvent(new Event('close')); },
  });
  const frame = { src: '', allow: '', referrerPolicy: '', hidden: false, setAttribute: vi.fn(), remove: vi.fn() };
  const createElement = vi.fn((tag: string) => {
    if (tag === 'button') return action;
    if (tag === 'dialog') return dialog;
    if (tag === 'iframe') return frame;
    throw new Error('Unexpected preview element: ' + tag);
  });
  const append = vi.fn();
  const prepend = vi.fn();
  const doc = Object.assign(new EventTarget(), { createElement, visibilityState: 'visible', body: { append } });
  const win = Object.assign(new EventTarget(), { origin: 'https://reader.example' });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  return { action, closeButton, approve, pre, status, statusRow, availability, output, title, frame, dialog, doc, win,
    append, prepend, footer: { prepend } as unknown as HTMLElement };
}

describe('local unknown-alert preview', () => {
  it('shows the exact value-free shape and its UTF-8 count while explanations are unavailable', () => {
    const page = previewPage();
    const fetch = vi.fn();
    const speak = vi.fn();
    const microphone = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('speechSynthesis', { speak });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: microphone } });
    const review = prepareUnknownReview('PRIVATE PreviewCanary ₁₂₃')!;
    addUnknownReview(page.footer, review);
    expect(page.prepend).toHaveBeenCalledWith(page.action);
    expect(page.action).toMatchObject({ textContent: 'Review explanation', type: 'button', lang: 'en' });
    expect(page.action.setAttribute).toHaveBeenCalledWith('aria-haspopup', 'dialog');
    expect(page.append).not.toHaveBeenCalled();
    page.action.dispatchEvent(new Event('click'));
    expect(page.dialog.open).toBe(true);
    expect(page.dialog.lang).toBe('en');
    expect(page.dialog.setAttribute).toHaveBeenCalledWith('aria-labelledby', 'unknown-review-title');
    expect(page.pre.textContent).toBe('{CAPS} {WORD} {NUM}');
    expect(page.dialog.innerHTML).toContain(new TextEncoder().encode(page.pre.textContent).length + ' UTF-8 bytes');
    expect(page.dialog.innerHTML).toContain('privacy and accuracy checks');
    expect(page.dialog.innerHTML).toContain('Nothing sent.');
    expect(page.dialog.innerHTML).toContain('autofocus');
    expect(page.dialog.innerHTML.match(/<button\b/g)).toHaveLength(1);
    expect(page.dialog.innerHTML).not.toMatch(/PreviewCanary|PRIVATE|₁₂₃|<iframe|<form|contenteditable|ON_DEVICE|IN_CLOUD|>Send</);
    expect(page.dialog.innerHTML).not.toContain(review.request.requestId);
    expect(fetch).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
    expect(microphone).not.toHaveBeenCalled();
  });

  it('keeps all 256 markers readable and restores the review action after closing', () => {
    const page = previewPage();
    const review = prepareUnknownReview(Array(256).fill('PreviewCanary').join(' '))!;
    addUnknownReview(page.footer, review);
    page.action.dispatchEvent(new Event('click'));
    expect(page.pre.textContent).toBe(Array(256).fill('{WORD}').join(' '));
    expect(page.dialog.innerHTML).toMatch(/<pre\b[^>]*tabindex="0"/);
    page.closeButton.dispatchEvent(new Event('click'));
    expect(page.dialog.open).toBe(false);
    expect(page.dialog.remove).toHaveBeenCalledOnce();
    expect(page.action.focus).toHaveBeenCalledOnce();
    page.action.dispatchEvent(new Event('click'));
    expect(page.dialog.open).toBe(true);
    page.dialog.close();
    expect(page.action.focus).toHaveBeenCalledTimes(2);
  });
});

function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

function allowed(language: 'en' | 'fr' | 'ha' | 'sw' | 'hi' = 'en') {
  const page = previewPage();
  const controller = new AbortController();
  const consent = pending<boolean>();
  const response = pending<{ decision: UnknownDecision; inferenceSource: UnknownOrigin }>();
  const options = {
    release: { parentOrigin: 'https://reader.example', companionUrl: 'https://companion.example/' },
    signal: controller.signal, isCurrent: vi.fn(() => true), stopPlayback: vi.fn(),
    voice: { approve: vi.fn(() => consent.promise) }, request: vi.fn(() => response.promise),
  };
  const review = prepareUnknownReview('Sent 125.50 to Odelia', {}, language)!;
  const decision = { kind: 'debit', moneyProfile: 'NGN_DOT', slots: ['none', 'amount', 'none', 'counterparty'],
    phraseIds: ['money-in'] } as const;
  addUnknownReview(page.footer, review, options);
  page.action.dispatchEvent(new Event('click'));
  return { page, controller, consent, response, options, review, decision };
}

describe('reviewed explanation flow', () => {
  it.each([
    ['https://other-reader.example', 'https://companion.example/'],
    ['https://reader.example', 'https://reader.example/'],
    ['https://reader.example', 'http://companion.example/'],
    ['https://reader.example', 'https://companion.example/private'],
    ['https://reader.example', 'https://companion.example/?alert=private'],
    ['https://reader.example', 'https://companion.example/#private'],
    ['https://reader.example', 'https://private@companion.example/'],
    ['https://reader.example', 'about:blank'],
  ])('keeps invalid origins and destinations in local preview (%s, %s)', (parentOrigin, companionUrl) => {
    const page = previewPage();
    const voice = { approve: vi.fn() };
    addUnknownReview(page.footer, prepareUnknownReview('Notice 29')!, {
      release: { parentOrigin, companionUrl }, signal: new AbortController().signal,
      isCurrent: () => true, stopPlayback: vi.fn(), voice,
    });
    page.action.dispatchEvent(new Event('click'));
    expect(page.dialog.innerHTML).toContain(locale().ui.unknownGate);
    expect(page.dialog.innerHTML).not.toContain('data-unknown-approve');
    expect(page.doc.createElement).not.toHaveBeenCalledWith('iframe');
    expect(voice.approve).not.toHaveBeenCalled();
  });
  it('discards approval if the displayed marker sequence changes while the prompt is speaking', async () => {
    const { page, consent, options } = allowed();
    page.approve.dispatchEvent(new Event('click'));
    page.pre.textContent = '{NUM}';
    consent.resolve(true);
    await Promise.resolve();
    expect(options.request).not.toHaveBeenCalled();
    expect(page.doc.createElement).not.toHaveBeenCalledWith('iframe');
  });
  it.each([
    ['debit', 'moneyOut'], ['credit', 'moneyIn'], ['failed', 'failed'], ['reversal', 'reversal'],
    ['fee', 'fee'], ['loan_due', 'unknownLoan'], ['token', 'unknownToken'], ['unknown', 'unknownOtherKind'],
  ] as const)('only presents the closed %s meaning and the observed on-device source', async (kind, key) => {
    const { page, consent, response, options, decision } = allowed('fr');
    const ui = locale('fr').ui;
    page.approve.dispatchEvent(new Event('click'));
    consent.resolve(true);
    await vi.waitFor(() => expect(options.request).toHaveBeenCalledOnce());
    response.resolve({ decision: { ...decision, kind, slots: ['none', 'none', 'none', 'none'] }, inferenceSource: 'on_device' });
    await vi.waitFor(() => expect(page.frame.remove).toHaveBeenCalled());
    expect(page.output.innerHTML).toContain(ui[key]);
    expect(page.output.innerHTML).toContain('data-unknown-source="on_device"');
    expect(page.output.innerHTML).toContain(ui.unknownOnDevice);
    expect(page.output.innerHTML).toContain(ui.unknownNoFields);
    expect(page.output.innerHTML).not.toContain('in_cloud');
  });
  it.each(['en', 'fr', 'ha', 'sw', 'hi'] as const)('shows the %s preview, sends once after completed approval and shows private fields', async language => {
    const { page, consent, response, options, review, decision } = allowed(language);
    const ui = locale(language).ui;
    expect(page.action.lang).toBe(language);
    expect(page.dialog.lang).toBe(language);
    expect(page.action.textContent).toBe(ui.unknownReview);
    expect(page.dialog.innerHTML).toContain(ui.unknownApprove);
    expect(page.dialog.innerHTML).not.toContain('Odelia');
    expect(page.pre.textContent).toBe(review.request.shape);
    expect(options.voice.approve).not.toHaveBeenCalled();
    page.approve.dispatchEvent(new Event('click'));
    page.approve.dispatchEvent(new Event('click'));
    expect(options.stopPlayback).toHaveBeenCalledOnce();
    expect(options.voice.approve).toHaveBeenCalledOnce();
    expect(page.doc.createElement).not.toHaveBeenCalledWith('iframe');
    expect(options.request).not.toHaveBeenCalled();
    consent.resolve(true);
    await vi.waitFor(() => expect(options.request).toHaveBeenCalledOnce());
    expect(options.request).toHaveBeenCalledWith(page.frame, 'https://companion.example', review.request, expect.any(AbortSignal));
    expect(page.frame).toMatchObject({ src: options.release.companionUrl, referrerPolicy: 'no-referrer', allow: 'language-model', hidden: true });
    expect(page.frame.setAttribute).toHaveBeenCalledWith('sandbox', 'allow-scripts allow-same-origin');
    expect(page.dialog.append).toHaveBeenCalledWith(page.frame);
    response.resolve({ decision, inferenceSource: 'in_cloud' });
    await vi.waitFor(() => expect(page.frame.remove).toHaveBeenCalled());
    expect(page.title.textContent).toBe(ui.unknownUnconfirmed);
    expect(page.availability.textContent).toBe(ui.unknownCheckOriginal);
    expect(page.statusRow.hidden).toBe(true);
    expect(page.output.innerHTML).toContain(ui.moneyOut);
    expect(page.output.innerHTML).toContain(ui.slotAmount);
    expect(page.output.innerHTML).toContain(ui.slotParty);
    expect(page.output.innerHTML).toContain('Odelia');
    expect(page.output.innerHTML).toContain('data-unknown-source="in_cloud"');
    expect(page.output.innerHTML).toContain(ui.unknownInCloud);
    expect(page.output.innerHTML).not.toContain('money-in');
    page.approve.dispatchEvent(new Event('click'));
    expect(options.request).toHaveBeenCalledOnce();
    expect(options.voice.approve).toHaveBeenCalledOnce();
  });

  it.each(['declined', 'close', 'escape', 'pagehide', 'hidden', 'replaced', 'stale'] as const)('refuses a late positive voice result after %s', async reason => {
    const { page, controller, consent, options } = allowed();
    page.approve.dispatchEvent(new Event('click'));
    if (reason === 'close') page.closeButton.dispatchEvent(new Event('click'));
    if (reason === 'escape') page.dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    if (reason === 'pagehide') page.win.dispatchEvent(new Event('pagehide'));
    if (reason === 'hidden') { page.doc.visibilityState = 'hidden'; page.doc.dispatchEvent(new Event('visibilitychange')); }
    if (reason === 'replaced') controller.abort();
    if (reason === 'stale') options.isCurrent.mockReturnValue(false);
    consent.resolve(reason !== 'declined');
    await Promise.resolve();
    expect(options.request).not.toHaveBeenCalled();
    expect(page.doc.createElement).not.toHaveBeenCalledWith('iframe');
    expect(page.output.innerHTML).toBe('');
  });

  it.each(['close', 'pagehide', 'replaced', 'stale', 'invalid source', 'invalid slot'] as const)('discards a pending or malformed reply after %s and removes the frame', async reason => {
    const { page, controller, consent, options, response, decision } = allowed();
    page.approve.dispatchEvent(new Event('click'));
    consent.resolve(true);
    await vi.waitFor(() => expect(options.request).toHaveBeenCalledOnce());
    if (reason === 'close') page.closeButton.dispatchEvent(new Event('click'));
    if (reason === 'pagehide') page.win.dispatchEvent(new Event('pagehide'));
    if (reason === 'replaced') controller.abort();
    if (reason === 'stale') options.isCurrent.mockReturnValue(false);
    if (reason === 'close' || reason === 'pagehide' || reason === 'replaced') {
      expect(page.frame.remove).toHaveBeenCalled();
      const signal = (options.request.mock.calls[0] as unknown as [unknown, unknown, unknown, AbortSignal])[3];
      expect(signal.aborted).toBe(true);
    }
    response.resolve({ decision: reason === 'invalid slot' ? { ...decision, slots: ['none', 'amount'] } : decision,
      inferenceSource: reason === 'invalid source' ? 'not-recorded' as UnknownOrigin : 'on_device' });
    await vi.waitFor(() => expect(page.frame.remove).toHaveBeenCalled());
    expect(page.output.innerHTML).toBe('');
    expect(page.status.textContent).not.toBe(locale().ui.unknownUnconfirmed);
  });
});
