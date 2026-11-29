import type { ReaderLanguage, ReaderResult } from './index';
import { locale } from '../locales';
import { escape, icon } from '../ui';
import type { IconName } from '../ui';
import { displayMoney, displayMoneyParts } from './money';
import { FEE_MODE_UNCONFIRMED } from '../../../engine/ts/src/index';

export type SlipKind = 'in' | 'out' | 'caution' | 'secret' | 'pasted' | 'empty' | 'repeat' | 'ready' | 'no-voice';
export interface SlipOptions {
  source: 'paste' | 'listener';
  practice: boolean;
  offline: boolean;
  noVoice?: boolean;
  saved?: boolean;
}

export function slipKind(result: ReaderResult | null, options: SlipOptions): SlipKind {
  if (options.noVoice) return 'no-voice';
  if (!result) return 'ready';
  if (result.status === 'secret') return 'secret';
  if (result.status === 'suspended') return 'caution';
  if (result.warnings.includes('balance-mismatch') || options.source === 'listener' && result.warnings.includes('unknown-sender')) return 'caution';
  if (result.status === 'duplicate') return 'repeat';
  if (!result.fields || result.status === 'unmatched' || result.status === 'private' || ['loan_due', 'token'].includes(result.kind)) return 'empty';
  if (options.source === 'paste' && result.status === 'unknown') return 'pasted';
  return result.kind === 'credit' ? 'in' : 'out';
}

export function readerSlip(result: ReaderResult | null, language: ReaderLanguage, options: SlipOptions): string {
  const ui = locale(language).ui;
  const kind = slipKind(result, options);
  const symbol: Record<SlipKind, IconName> = { in: 'incoming', out: result && ['failed', 'reversal'].includes(result.kind) ? 'envelope' : 'outgoing', caution: 'warning',
    secret: 'lock', pasted: 'envelope', empty: 'envelope', repeat: result?.kind === 'credit' ? 'incoming' : 'outgoing', ready: 'speaker', 'no-voice': 'sound-off' };
  const phrase = { in: ui.moneyIn, out: result?.kind === 'fee' ? ui.fee : result?.kind === 'failed' ? ui.failed : result?.kind === 'reversal' ? ui.reversal : ui.moneyOut,
    caution: result?.status === 'suspended' ? ui.readingSuspended : result?.warnings.includes('balance-mismatch') ? ui.balanceCaution : ui.unknown,
    secret: ui.secret, pasted: ui.pasted, empty: ui.noMatch, repeat: ui.repeat,
    ready: options.saved ? ui.setupSaved : ui.readerReady, 'no-voice': ui.cannotSpeak }[kind];
  const money = result?.fields?.amount ?? result?.fields?.fee;
  const parts = money && result?.fields?.currency && kind !== 'secret' ? displayMoneyParts(money, result.fields.currency, language) : [];
  const amount = parts.map((part, index) => `<span class="${part.type === 'currency' ? `cur${index > 0 ? ' after' : ''}` : ['decimal', 'fraction'].includes(part.type) ? 'frac' : 'digits'}">${escape(part.value)}</span>`).join('');
  const sender = result?.events.find(event => event.phrase === 'sender')?.value;
  const party = result?.status === 'matched' || result?.status === 'duplicate' ? result.fields?.counterparty : null;
  const known = !!sender && kind !== 'caution' && kind !== 'pasted';
  const feeShown = result?.feeMode === 'unknown' && result.kind !== 'fee' && result.fields?.fee && result.fields.currency
    ? displayMoney(result.fields.fee, result.fields.currency, language) : null;
  const unconfirmedFee = feeShown !== null;
  const tone = kind === 'no-voice' ? 'caution' : kind === 'repeat' ? result?.kind === 'credit' ? 'in' : 'out' : kind;
  return `<div class="reader-page reader-slip ${tone}" data-reader-kind="${kind}" lang="${language}">
    <header class="reader-header strip"><span class="wordmark">${icon('speaker')}${ui.brand}</span><div class="strip-end">${options.offline ? `<span class="offline-label">${icon('cloud-off')}${ui.offline}</span>` : ''}<button id="reader-proof" class="seal-button" aria-label="${ui.proof}">${icon('proof')}</button></div></header>
    <main class="reader-main" id="main"><div class="band"><span class="picto" role="img" aria-label="${escape(phrase)}">${icon(symbol[kind])}</span><h1 data-speaking="band">${escape(phrase)}</h1>${kind === 'repeat' ? `<span class="repeat-mark" aria-hidden="true">${icon('repeat')}</span>` : ''}</div>
      <div class="slip-body${unconfirmedFee ? ' has-unconfirmed-fee' : ''}"${unconfirmedFee ? ' tabindex="0"' : ''}>
        ${options.practice ? `<span class="test-tag">${ui.practiceNotice}</span>` : ''}
        ${kind === 'secret' ? '<div class="sealed-dots" aria-hidden="true">••••••</div>' : ''}
        ${result && result.status !== 'suspended' && !['secret', 'empty', 'no-voice'].includes(kind) ? `<div class="reader-sender" data-speaking="sender"><span class="sender-seal${sender ? '' : ' unknown'}" aria-hidden="true">${sender ? escape(Array.from(sender)[0]) : '?'}</span><bdi dir="auto">${escape(sender ?? ui.unknown)}</bdi>${known ? icon('check') : ''}</div>` : ''}
        ${amount && kind !== 'no-voice' ? `<div class="reader-amount${kind === 'caution' || kind === 'pasted' ? ' unconfirmed' : ''}" dir="ltr" data-speaking="amount"><span class="amount-string">${amount}</span></div>` : ''}
        ${party && kind !== 'no-voice' ? `<p class="reader-party${Array.from(party).length > 16 ? ' long' : ''}" data-speaking="party">${icon('person')}<bdi dir="auto">${escape(party)}</bdi></p>` : ''}
        ${unconfirmedFee ? `<p class="reader-message fee-mode-unconfirmed">${escape(FEE_MODE_UNCONFIRMED[language].charged)} <bdi dir="ltr">${escape(feeShown ?? '')}</bdi><br>${escape(FEE_MODE_UNCONFIRMED[language].treatment)}</p>` : ''}
        ${kind === 'ready' ? `<p class="reader-message" data-speaking="band">${ui.readySpeech}</p>` : ''}
        ${kind === 'no-voice' ? `<p class="reader-message">${ui.speechUnavailable}</p>` : ''}
        ${kind === 'pasted' ? `<p class="paste-caveat">${ui.pasteCaveat}</p>` : ''}
      </div>
      <div class="reader-foot"><div id="playback-status" class="playback-status" aria-live="polite"></div><button class="replay" id="replay" aria-label="${ui.hearIt}">${icon(kind === 'no-voice' ? 'sound-off' : 'speaker')}</button></div>
    </main></div>`;
}

export function fitReaderAmount(): void {
  const box = document.querySelector<HTMLElement>('.reader-amount');
  const text = box?.firstElementChild;
  if (!box || !text) return;
  box.style.fontSize = '100px';
  const natural = text.getBoundingClientRect().width;
  const available = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) - parseFloat(getComputedStyle(box).paddingRight);
  let cap = box.classList.contains('unconfirmed') ? 56 : 112;
  const body = box.parentElement;
  if (body?.querySelector('.fee-mode-unconfirmed')) {
    const siblings = Array.from(body.children).filter(element => element !== box);
    const usedHeight = siblings.reduce((sum, element) => sum + element.getBoundingClientRect().height, 0);
    cap = Math.min(cap, Math.max(28, body.clientHeight - usedHeight - parseFloat(getComputedStyle(body).rowGap) * siblings.length));
  }
  box.style.fontSize = Math.floor(Math.min(cap, innerHeight * 0.175, 100 * available / natural)) + 'px';
}
