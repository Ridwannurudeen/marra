import { SLOT_IDS } from '../../../engine/ts/src/typing';
import type { CapturableSlot } from '../../../engine/ts/src/typing';
import { locale } from '../locales';
import { escape, required, status } from '../ui';
import { requestUnknownExplanation } from '../unknown/channel';
import type { UnknownRelease } from '../unknown/release';
import type { ReaderLanguage } from './index';
import { displayMoney } from './money';
import { completeUnknownReview } from './unknown';
import type { UnknownReading, UnknownReview } from './unknown';
import { UnknownVoiceApproval } from './unknown-consent';

interface UnknownReviewOptions {
  release: UnknownRelease | null;
  signal: AbortSignal;
  isCurrent(): boolean;
  stopPlayback(): void;
  voice?: Pick<UnknownVoiceApproval, 'approve'>;
  request?: typeof requestUnknownExplanation;
}

function companionForPage(release?: UnknownRelease | null): URL | null {
  if (!release || release.parentOrigin !== window.origin ||
      !URL.canParse(release.parentOrigin) || !URL.canParse(release.companionUrl)) return null;
  const reader = new URL(release.parentOrigin);
  const child = new URL(release.companionUrl);
  if (child.origin === reader.origin || child.href !== child.origin + '/') return null;
  const bothSecure = reader.protocol === 'https:' && child.protocol === 'https:';
  const bothLoopback = [reader, child].every(url => ['https:', 'http:'].includes(url.protocol) &&
    (url.hostname === 'localhost' || url.hostname === '[::1]' || /^127\.\d+\.\d+\.\d+$/.test(url.hostname)));
  return bothSecure || bothLoopback ? child : null;
}

function renderExplanation(reading: UnknownReading, language: ReaderLanguage): string {
  const ui = locale(language).ui;
  const kinds = { debit: ui.moneyOut, credit: ui.moneyIn, failed: ui.failed, reversal: ui.reversal, fee: ui.fee,
    loan_due: ui.unknownLoan, token: ui.unknownToken, unknown: ui.unknownOtherKind };
  const labels: Record<CapturableSlot, string> = { amount: ui.slotAmount, currency: ui.slotCurrency,
    counterparty: ui.slotParty, balance: ui.slotBalance, date: ui.slotDate, reference: ui.slotReference,
    account: ui.slotAccount, holderName: ui.slotHolder, time: ui.slotTime, fee: ui.slotFee,
    availableBalance: ui.slotAvailable, phone: ui.slotPhone, branch: ui.slotBranch, other: ui.slotOther };
  const { localFields, origin } = reading;
  const rows = SLOT_IDS.flatMap(slot => {
    if (slot === 'direction') return [];
    const value = localFields[slot];
    if (value === null) return [];
    const money = ['amount', 'balance', 'fee', 'availableBalance'].includes(slot);
    return (Array.isArray(value) ? value : [value]).map(item => {
      const shown = money && localFields.currency ? displayMoney(item, localFields.currency, language) : item;
      return `<div><dt>${escape(labels[slot])}</dt><dd dir="${money ? 'ltr' : 'auto'}">${escape(shown)}</dd></div>`;
    });
  });
  return `<section data-unknown-result>
    <p class="stamp ${origin === 'in_cloud' ? 'cloud' : 'hollow'}" data-unknown-source="${origin}">${escape(origin === 'in_cloud' ? ui.unknownInCloud : ui.unknownOnDevice)}</p>
    <h3>${escape(ui.unknownKind)}</h3><p><strong>${escape(kinds[reading.kind])}</strong></p>
    <div data-unknown-fields>${rows.length ? `<h3>${escape(ui.unknownLocalFields)}</h3><dl class="private-values">${rows.join('')}</dl>` : `<p>${escape(ui.unknownNoFields)}</p>`}</div>
  </section>`;
}

export function addUnknownReview(footer: HTMLElement, review: UnknownReview, options?: UnknownReviewOptions): void {
  const language = review.request.locale;
  const ui = locale(language).ui;
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'plain';
  action.lang = language;
  action.textContent = ui.unknownReview;
  action.setAttribute('aria-haspopup', 'dialog');

  const companion = companionForPage(options?.release);
  const dialog = document.createElement('dialog');
  dialog.id = 'unknown-review-dialog';
  dialog.lang = language;
  dialog.setAttribute('aria-labelledby', 'unknown-review-title');
  dialog.setAttribute('aria-describedby', 'unknown-review-availability');
  dialog.innerHTML = `<h2 id="unknown-review-title" tabindex="-1" autofocus>${escape(ui.unknownPreview)}</h2>
    <p id="unknown-review-availability">${escape(companion ? ui.unknownReady : ui.unknownGate)}</p>
    <div data-unknown-output></div><h3 id="unknown-shape-label">${escape(ui.unknownShape)}</h3>
    <pre dir="ltr" tabindex="0" role="region" aria-labelledby="unknown-shape-label"></pre>
    <p><small>${escape(ui.unknownBytes.replace('{count}', String(review.byteCount)))}</small></p>${status(ui.unknownNothingSent)}
    <div class="actions"><button type="button" data-unknown-close>${escape(ui.close)}</button>
    ${companion ? `<button type="button" class="plain leaves-action" data-unknown-approve>${escape(ui.unknownApprove)}</button>` : ''}</div>`;
  const preview = required('pre', dialog);
  preview.textContent = review.request.shape;
  const close = required<HTMLButtonElement>('[data-unknown-close]', dialog);
  const approve = companion ? required<HTMLButtonElement>('[data-unknown-approve]', dialog) : null;
  const notice = required('[role=status] span', dialog);
  const output = required('[data-unknown-output]', dialog);
  let session: AbortController | undefined;
  let frame: HTMLIFrameElement | undefined;
  let spent = false;
  let reading: UnknownReading | undefined;

  const current = (): boolean => action.isConnected && !options?.signal.aborted && (options?.isCurrent() ?? true) &&
    document.visibilityState === 'visible';
  function dismiss(): void {
    if (!session) return;
    const previous = session;
    session = undefined;
    previous.abort();
    frame?.remove();
    frame = undefined;
    if (dialog.open) dialog.close();
    dialog.remove();
    if (current()) action.focus();
  }
  function showResult(): void {
    if (!reading) return;
    required('#unknown-review-title', dialog).textContent = ui.unknownUnconfirmed;
    required('#unknown-review-availability', dialog).textContent = ui.unknownCheckOriginal;
    output.innerHTML = renderExplanation(reading, language);
    required<HTMLElement>('[role=status]', dialog).hidden = true;
  }
  async function explain(): Promise<void> {
    if (!approve || !options || !companion || !session || !dialog.open || !current() || spent || approve.disabled) return;
    const { signal } = session;
    const active = (): boolean => !signal.aborted && dialog.open && preview.textContent === review.request.shape && current();
    if (!active()) { dismiss(); return; }
    approve.disabled = true;
    close.textContent = ui.cancel;
    close.focus();
    notice.textContent = ui.unknownListening;
    try {
      options.stopPlayback();
      const voice = options.voice ?? new UnknownVoiceApproval();
      const approved = await voice.approve(review, signal);
      if (!active()) return;
      if (approved !== true) { notice.textContent = ui.unknownDenied; return; }
      spent = true;
      approve.hidden = true;
      notice.textContent = ui.unknownRequesting;
      frame = document.createElement('iframe');
      frame.hidden = true;
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
      frame.referrerPolicy = 'no-referrer';
      frame.allow = 'language-model';
      frame.src = companion.href;
      dialog.append(frame);
      const request = options.request ?? requestUnknownExplanation;
      const result = await request(frame, companion.origin, review.request, signal);
      if (!active()) return;
      reading = completeUnknownReview(review, result.decision, result.inferenceSource);
      showResult();
      required<HTMLElement>('#unknown-review-title', dialog).focus();
    } catch {
      if (active()) notice.textContent = spent ? ui.unknownNoResult : ui.unknownDenied;
    } finally {
      if (session?.signal === signal) {
        frame?.remove();
        frame = undefined;
        if (!active()) dismiss();
        else { approve.disabled = spent; close.textContent = ui.close; }
      }
    }
  }
  approve?.addEventListener('click', () => { void explain(); });
  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => { if (!dialog.open) dismiss(); });
  action.addEventListener('click', () => {
    if (session || !current()) return;
    session = new AbortController();
    const { signal } = session;
    options?.signal.addEventListener('abort', dismiss, { once: true, signal });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') dismiss(); }, { signal });
    window.addEventListener('pagehide', dismiss, { signal });
    if (approve) { approve.disabled = spent; approve.hidden = spent; }
    close.textContent = ui.close;
    notice.textContent = spent ? ui.unknownNoResult : ui.unknownNothingSent;
    if (reading) showResult();
    document.body.append(dialog);
    dialog.showModal();
  });
  footer.prepend(action);
}
