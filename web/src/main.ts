import './styles.css';
import { EngineError, otpPolicy, preparePractice, readPractice, scan, speechEvents } from '../../engine/ts/src/index';
import type { PracticeKind } from '../../engine/ts/src/index';
import { installReader } from './reader';
import type { ReaderLanguage, ReaderResult } from './reader';
import { OfflinePlayback, renderSpeech } from './reader/speech';
import type { SpeechPart } from './reader/speech';
import { readerSlip, fitReaderAmount, slipKind } from './reader/view';
import { prepareUnknownReview } from './reader/unknown';
import { addUnknownReview } from './reader/unknown-view';
import { getUnknownRelease } from './unknown/release';
import { readerCue } from './reader/feedback';
import { regions } from './reader/money';
import { languageNames, locale } from './locales';
import { installStoredReader, loadPublicAudio, loadSetupState, saveSetup, recordLocalRead } from './storage';
import type { SetupState, StoredSetup } from './storage';
import { decodeSetup } from './setup';
import type { PracticeSetup, SetupSelection } from './setup';
import { escape, icon, required, status } from './ui';
import { clearLocalData, protectLocalDataClient, reopenAfterClear } from './clear-local-data';

const app = required<HTMLDivElement>('#app');
const practicePath = '/reader/practice';
const guidedEntry = location.pathname === '/' || location.pathname === practicePath;
const usesStoredData = !guidedEntry && location.pathname !== '/privacy';
const playback = new OfflinePlayback();
let stored: StoredSetup | null = null;
let setupState: SetupState = { status: 'empty' };
let language: ReaderLanguage = 'en';
let playbackGeneration = 0;
let readerLifetime: AbortController | undefined;
let shellRegistration: Promise<ServiceWorkerRegistration | null> | null = null;

async function reloadStoredSetup(): Promise<void> {
  setupState = await loadSetupState();
  stored = setupState.status === 'ready' ? setupState.stored : null;
  language = stored?.setup.language ?? language;
  document.documentElement.lang = language;
}
function setupNotice(): string {
  const ui = locale(language).ui;
  if (setupState.status === 'resync-required' && setupState.reason === 'unavailable') return status(ui.storageBlocked, 'warning');
  if (setupState.status === 'resync-required') return `${status(ui.resyncRequired, 'warning')}<a href="/qr">${ui.scanSetup}</a>`;
  if (!stored) return '';
  const labels = [
    [ui.templatesSuspended, stored.health.suspended.length],
    [ui.templatesQuarantined, stored.health.quarantined.length],
    [ui.templatesUnchecked, stored.health.unchecked.length],
  ] as const;
  const messages = labels.filter(([, count]) => count > 0).map(([label, count]) => `${label}: ${count}`);
  if (stored.health.quarantined.some(entry => entry.reason === 'retired')) messages.push(ui.templateRetired);
  const message = messages.join(' · ');
  return message ? `${status(message, 'warning')}<a href="/qr">${ui.scanSetup}</a>` : '';
}

function readerHeader(): string {
  const ui = locale(language).ui;
  return `<header class="reader-header"><span class="wordmark">${icon('speaker')}${ui.brand}</span>${navigator.onLine ? '' : `<span class="offline-label">${icon('cloud-off')}${ui.offline}</span>`}</header>`;
}
function showFirstStep(): void {
  const ui = locale(language).ui;
  const release = 'https://github.com/Ridwannurudeen/marra/releases';
  app.innerHTML = `<div class="input-page first-step">${readerHeader()}<main id="main"><h1>${ui.firstStepTitle}</h1><p>${ui.firstStepIntro}</p>
    <div class="first-step-choices"><a class="button" href="${practicePath}" aria-describedby="practice-note">${icon('speaker')}${ui.tryPracticeAlert}</a>
    <p id="practice-note" class="muted">${ui.firstStepPractice}</p><a class="button secondary" href="/setup">${icon('qr')}${ui.setUpReader}</a></div>
    <section class="first-step-about" aria-labelledby="android-title"><h2 id="android-title">${ui.getAndroidApp}</h2>
    <a class="button secondary" href="${release}/download/v0.1.2/marra-v0.1.2-sideload.apk" aria-describedby="android-note">${icon('download')}${ui.downloadAndroid}</a>
    <p id="android-note" class="muted">${ui.androidInstallNote}</p>
    <a class="first-step-detail" href="${release}/tag/v0.1.2" rel="noopener noreferrer">${ui.releaseDetails}</a></section>
    <section class="first-step-about" aria-labelledby="how-title"><h2 id="how-title">${ui.howItWorks}</h2>
    <ol><li>${ui.howTeach}</li><li>${ui.howConfirm}</li><li>${ui.howRead}</li></ol></section>
    <a class="first-step-detail" href="https://github.com/Ridwannurudeen/marra" rel="noopener noreferrer">${ui.sourceCode}</a></main></div>`;
}
async function readBuiltInPractice(kind: PracticeKind, text: string): Promise<ReaderResult> {
  const result = await readPractice(kind, text);
  return { status: 'matched', kind, fields: result.fields, hash: result.hash, warnings: [],
    events: result.events, balance: null, modelCalls: 0 };
}
async function practiceRead(setup: PracticeSetup, text: string): Promise<ReaderResult> {
  const refusal = otpPolicy({ text });
  if (!refusal.teaching) return { status: 'secret', kind: 'unknown', fields: null, hash: null, warnings: [],
    events: [{ phrase: refusal.phraseId ?? 'private-message' }], balance: null, modelCalls: 0 };
  try {
    const credit = await preparePractice('credit');
    const template = setup.hash === credit.hash ? credit : await preparePractice('debit');
    if (setup.hash === template.hash) return await readBuiltInPractice(template.kind, text);
    const result = scan(setup.anchors, text, template.typing);
    const fields = result.fields!;
    return { status: 'matched', kind: 'debit', fields, hash: setup.hash, warnings: [], balance: null, modelCalls: 0,
      events: speechEvents({ kind: 'debit', fields, verified: true, sender: setup.anchors[0].slice(0, -7), action: 'replay', offlineNameVoice: false, reading: { steps: template.steps } }) };
  } catch (error) {
    if (!(error instanceof EngineError)) throw error;
    return { status: 'unmatched', kind: 'unknown', fields: null, hash: null, warnings: ['no-match'], events: [{ phrase: 'private-message' }], balance: null, modelCalls: 0 };
  }
}
function beginReading(): AbortController {
  readerLifetime?.abort();
  readerLifetime = new AbortController();
  return readerLifetime;
}
async function showReading(text: string, lifetime: AbortController): Promise<void> {
  const ui = locale(language).ui;
  let result: ReaderResult;
  if (stored?.setup.namespace === 'practice') result = await practiceRead(stored.setup, text);
  else {
    const reader = stored?.setup.namespace === 'production' ? await installStoredReader(stored) :
      await installReader({ version: 'MARRA-READER-B', generatedAt: new Date().toISOString(), languages: ['en'], templates: [], bindings: [], bindingConflicts: [] });
    result = await reader.read({ text, source: { kind: 'paste' }, receivedAt: Date.now(), eventTime: Date.now() });
  }
  if (lifetime.signal.aborted) return;
  const reads = result.hash && result.status !== 'suspended' ? await recordLocalRead(result.hash) : 0;
  if (lifetime.signal.aborted) return;
  history.replaceState(null, '', '/reader');
  await mountReader(result, text, reads, false, false, lifetime);
  if (!lifetime.signal.aborted) document.title = `${ui.reader} · ${ui.brand}`;
}

async function mountReader(result: ReaderResult | null, original = '', reads = 0, saved = false, readyOffline = false,
  lifetime = beginReading()): Promise<void> {
  playback.stop();
  const generation = ++playbackGeneration;
  const ui = locale(language).ui;
  const storageBlocked = setupState.status === 'resync-required' && setupState.reason === 'unavailable';
  const standalonePractice = location.pathname === practicePath;
  const options = { source: 'paste' as const, practice: standalonePractice || stored?.setup.namespace === 'practice', offline: !navigator.onLine };
  app.innerHTML = readerSlip(result, language, options);
  const notice = setupNotice();
  if (!result && setupState.status === 'resync-required') {
    const title = storageBlocked ? ui.storageBlockedTitle : ui.scanSetup;
    required('.band h1').textContent = title;
    required('.band .picto').setAttribute('aria-label', title);
    required('.slip-body').innerHTML = notice;
  } else if (notice) required('.slip-body').insertAdjacentHTML('beforeend', notice);
  await document.fonts.ready;
  if (lifetime.signal.aborted) return;
  fitReaderAmount();
  const resize = new ResizeObserver(fitReaderAmount);
  resize.observe(required('.reader-slip'));
  const button = required<HTMLButtonElement>('#replay');
  const target = required('#playback-status');
  if (readyOffline) {
    required('.band h1').textContent = ui.setupSaved;
    required('.band .picto').setAttribute('aria-label', ui.setupSaved);
  }
  let attempt = 0;
  window.addEventListener('pagehide', () => { attempt++; resize.disconnect(); }, { signal: lifetime.signal });
  let voiceUnavailable = false;
  const noVoice = (): void => {
    voiceUnavailable = true;
    const slip = required('.reader-slip');
    slip.classList.remove('in', 'out', 'ready', 'secret', 'pasted', 'empty');
    slip.classList.add('caution');
    slip.setAttribute('data-reader-kind', 'no-voice');
    required('.band h1').textContent = ui.cannotSpeak;
    required('.band .picto').innerHTML = icon('sound-off');
    button.innerHTML = icon('sound-off');
    required('.slip-body').innerHTML = `<p class="reader-message">${ui.speechUnavailable}</p>${setupNotice()}`;
    target.textContent = '';
  };
  const play = async (tapped: boolean): Promise<void> => {
    const currentAttempt = ++attempt;
    button.classList.remove('playing', 'invite');
    void button.offsetWidth;
    button.classList.add('playing');
    button.setAttribute('aria-label', ui.hearAgain);
    target.textContent = '';
    let cueTimer: ReturnType<typeof setTimeout> | undefined;
    // Optional cue failures must not mark speech unavailable or replace the slip.
    try {
      await Promise.race([Promise.allSettled([readerCue(voiceUnavailable ? 'no-voice' : slipKind(result, options), tapped)]),
        new Promise<void>(resolve => { cueTimer = setTimeout(resolve, 1000); })]);
    } finally { clearTimeout(cueTimer); }
    if (generation !== playbackGeneration || currentAttempt !== attempt) return;
    try {
      const publicAudio = storageBlocked || standalonePractice ? {} : await loadPublicAudio(language);
      if (generation !== playbackGeneration || currentAttempt !== attempt || lifetime.signal.aborted) return;
      const parts: SpeechPart[] = !result ? [{ text: setupState.status === 'resync-required' ? storageBlocked ? ui.storageBlocked : ui.resyncRequired : ui.readySpeech }] : result.status === 'duplicate' ? [{ text: ui.repeatSpeech }] :
        renderSpeech(result, { language, phrases: locale(language).speech, publicAudio });
      const outcome = await playback.replay(parts, language, part => {
        if (generation !== playbackGeneration || currentAttempt !== attempt) return;
        document.querySelectorAll('.speaking-now').forEach(element => element.classList.remove('speaking-now'));
        button.classList.toggle('speaking', part !== null);
        if (part) document.querySelectorAll(`[data-speaking="${part.target ?? 'band'}"]`).forEach(element => element.classList.add('speaking-now'));
      });
      if (generation === playbackGeneration && currentAttempt === attempt && outcome === 'offline-voice-unavailable') noVoice();
    } catch {
      if (generation === playbackGeneration && currentAttempt === attempt) noVoice();
    }
  };
  button.addEventListener('click', () => { void play(true); });
  if (result?.unknownEligible === true && !options.practice) {
    const review = prepareUnknownReview(original, {}, language);
    if (review) addUnknownReview(required('.reader-foot'), review, {
      release: getUnknownRelease(), signal: lifetime.signal,
      isCurrent: () => readerLifetime === lifetime && !lifetime.signal.aborted && language === review.request.locale,
      stopPlayback: () => {
        attempt++;
        playback.stop();
        button.classList.remove('playing', 'speaking');
        document.querySelectorAll('.speaking-now').forEach(element => element.classList.remove('speaking-now'));
      },
    });
  }
  required('#reader-proof').addEventListener('click', () => {
    const dialog = document.createElement('dialog');
    dialog.id = 'reader-proof-dialog';
    dialog.setAttribute('aria-labelledby', 'reader-proof-title');
    dialog.innerHTML = `<h2 id="reader-proof-title">${ui.proof}</h2><p>${ui.shownLocally}</p>
      <p class="stamp hollow">NO MODEL · ${ui.modelCallsHere}: ${result?.modelCalls ?? 0}</p><p>${'LanguageModel' in self ? ui.modelPresent : ui.modelAbsent}</p><p>${ui.readHere}: ${reads}</p><p>${ui.noLineage}</p>
      ${original ? `<div class="reader-original"><small>${ui.original}</small><p dir="auto">${escape(result?.status === 'secret' ? ui.secret : result?.warnings.includes('invalid-message') ? ui.privateMessage : original)}</p></div>` : ''}
      <div class="reader-sync"><p>${stored ? `${ui.lastSync}: ${escape(new Intl.DateTimeFormat(regions[language], { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(stored.savedAt)))}` : ui.neverSynced}</p><p>${ui.noLiveRevocation}</p></div>
      ${standalonePractice ? '' : `<label class="check-row"><input type="checkbox" id="reader-sound" ${localStorage.getItem('marra-reduced-sound') === 'true' ? '' : 'checked'}>${ui.soundEnabled}</label>
        <a class="button plain" href="/privacy?lang=${language}#clear-local-data">${ui.clearLocalData}</a>`}<button id="close-proof">${ui.close}</button>`;
    document.body.append(dialog);
    if (!standalonePractice) required<HTMLInputElement>('#reader-sound', dialog).onchange = event => localStorage.setItem('marra-reduced-sound', String(!(event.currentTarget as HTMLInputElement).checked));
    required('#close-proof', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  });
  if ((result || saved) && navigator.userActivation?.hasBeenActive) void play(false);
  else {
    button.classList.add('invite');
    button.addEventListener('animationend', () => button.classList.remove('invite'), { once: true });
  }
}
function showInput(): void {
  readerLifetime?.abort();
  const ui = locale(language).ui;
  app.innerHTML = `<div class="input-page">${readerHeader()}<main id="main"><h1>${ui.inputTitle}</h1><p class="muted">${ui.inputIntro}</p>${setupNotice()}
    <form class="form" id="intake"><label for="alert">${ui.pasteLabel}<textarea id="alert" name="alert" dir="auto" maxlength="8192" required autocomplete="off" spellcheck="false"></textarea></label>
    <p class="muted">${ui.pasteCaveat}</p><button type="submit">${icon('speaker')}${ui.readAlert}</button>${stored?.setup.namespace === 'practice' ? `<button type="button" id="practice-alert" class="plain">${icon('practice')}${ui.usePracticeAlert}</button>` : ''}<div id="intake-status" aria-live="polite"></div></form></main></div>`;
  document.querySelector('#practice-alert')?.addEventListener('click', () => {
    if (stored?.setup.namespace !== 'practice') return;
    const values = crypto.getRandomValues(new Uint32Array(2));
    const anchors = stored.setup.anchors;
    const text = `${anchors[0]}${values[0] % 990 + 10}${anchors[1]}${['Kora', 'Zira', 'Tavi'][values[1] % 3]}${anchors[2]}${values[0] % 990 + 1000}${anchors[3]}`;
    required<HTMLTextAreaElement>('#alert').value = text;
    required<HTMLFormElement>('#intake').requestSubmit();
  });
  const input = required<HTMLTextAreaElement>('#alert');
  const submit = required<HTMLButtonElement>('#intake button[type=submit]');
  let pending: AbortController | undefined;
  input.addEventListener('input', () => {
    pending?.abort();
    submit.disabled = false;
  });
  required<HTMLFormElement>('#intake').addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value;
    if (!text) return;
    if (submit.disabled) return;
    submit.disabled = true;
    const lifetime = beginReading();
    pending = lifetime;
    void showReading(text, lifetime).catch(() => {
      if (lifetime.signal.aborted) return;
      submit.disabled = false;
      required('#intake-status').innerHTML = status(ui.invalidInput, 'warning');
    });
  });
}
async function waitForOfflineShell(): Promise<void> {
  const channel = new MessageChannel();
  const deadline = new AbortController();
  let controlChanged: (() => void) | undefined;
  const timeout = setTimeout(() => deadline.abort(new Error('Offline shell readiness timed out')), 30_000);
  try {
    await Promise.race([
      (async () => {
        const ready = navigator.serviceWorker.ready;
        if (!await shellRegistration) throw new Error('Offline shell registration failed');
        deadline.signal.throwIfAborted();
        await ready;
        deadline.signal.throwIfAborted();
        if (!navigator.serviceWorker.controller) await new Promise<void>(resolve => {
          controlChanged = () => resolve();
          navigator.serviceWorker.addEventListener('controllerchange', controlChanged, { once: true });
        });
        deadline.signal.throwIfAborted();
        await new Promise<void>((resolve, reject) => {
          channel.port1.onmessage = (event: MessageEvent<unknown>) => {
            if (event.data === true) resolve();
            else reject(new Error('Offline shell cache is incomplete'));
          };
          const assets = [new URL(import.meta.url).pathname, ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'), link => new URL(link.href).pathname)];
          navigator.serviceWorker.controller!.postMessage({ type: 'CHECK_OFFLINE_READY', assets }, [channel.port2]);
        });
      })(),
      new Promise<never>((_resolve, reject) => {
        deadline.signal.addEventListener('abort', () => reject(deadline.signal.reason), { once: true });
      }),
    ]);
  } finally {
    clearTimeout(timeout);
    channel.port1.close();
    channel.port2.close();
    if (controlChanged) navigator.serviceWorker.removeEventListener('controllerchange', controlChanged);
  }
}
async function showReady(saved = false): Promise<void> {
  const offline = saved && shellRegistration !== null;
  if (offline) await waitForOfflineShell();
  await mountReader(null, '', 0, saved, offline);
}
async function showSetupPreview(setup: SetupSelection): Promise<void> {
  readerLifetime?.abort();
  language = setup.language;
  document.documentElement.lang = language;
  const ui = locale(language).ui;
  const count = setup.namespace === 'production' ? setup.hashes.length : 1;
  app.innerHTML = `<div class="scan-page">${readerHeader()}<main id="main"><h1>${ui.previewTitle}</h1>
    ${setup.namespace === 'practice' ? `<p class="test-tag">${ui.practiceNotice}</p>` : ''}
    <p>${escape(languageNames[setup.language])} · ${count} ${count === 1 ? ui.templateSelected : ui.templatesSelected}</p><p class="muted">${ui.previewIntro}</p>
    <div class="form"><button id="preview-voice" class="language-tile plain">${icon('speaker')}<span lang="${language}">${escape(languageNames[language])}</span><span>${ui.previewTest}</span></button><p id="preview-voice-status" aria-live="polite"></p><button id="save-setup">${icon('download')}${ui.importSetup}</button><div id="setup-status" aria-live="polite"></div></div></main></div>`;
  required('#preview-voice').addEventListener('click', () => {
    const unavailable = (): void => {
      required('#preview-voice-status').textContent = ui.speechUnavailable;
      required('#preview-voice svg').outerHTML = icon('sound-off');
    };
    void playback.replay([{ text: ui.readySpeech }], language).then(outcome => {
      if (outcome === 'offline-voice-unavailable') unavailable();
      else if (outcome === 'finished') {
        required('#preview-voice-status').textContent = '';
        required('#preview-voice svg').outerHTML = icon('speaker');
      }
    }).catch(unavailable);
  });
  required('#save-setup').addEventListener('click', () => {
    let audioUnavailable = false;
    const save = async (): Promise<void> => {
      try {
        if (setup.namespace === 'practice') await saveSetup({ ...setup, version: 'MARRA-SETUP-B' });
        else {
          const { syncProductionSetup } = await import('./sync');
          const synced = await syncProductionSetup(setup);
          audioUnavailable = synced.audioUnavailable;
        }
      } finally { await reloadStoredSetup(); }
    };
    const button = required<HTMLButtonElement>('#save-setup'); button.disabled = true;
    void save().then(async () => {
      await showReady(true);
      history.replaceState(null, '', '/reader');
      if (audioUnavailable) required('#playback-status').textContent = locale(language).ui.audioFallback;
    }).catch(() => { button.disabled = false; required('#setup-status').innerHTML = status(ui.requestFailed, 'warning'); });
  });
}
async function showScanner(): Promise<void> {
  const ui = locale(language).ui;
  let invalidSetup = false;
  if (location.hash) {
    try { await showSetupPreview(await decodeSetup(location.href)); return; }
    catch { invalidSetup = true; history.replaceState(null, '', '/qr'); }
  }
  app.innerHTML = `<div class="scan-page">${readerHeader()}<main id="main"><h1>${ui.qrTitle}</h1><p class="muted">${ui.qrIntro}</p>${setupNotice()}
    <div class="form"><div class="viewfinder"><video id="camera-view" class="camera" muted playsinline hidden></video><span aria-hidden="true"></span></div><button id="camera">${icon('qr')}${ui.startCamera}</button>
    <details class="paste-link"><summary>${ui.qrText}</summary><label>${ui.qrText}<textarea id="setup-link" rows="3" autocomplete="off" spellcheck="false"></textarea></label>
    <button id="import-link" class="plain">${icon('qr')}${ui.reviewSetup}</button></details><div id="scan-status" aria-live="polite"></div></div></main></div>`;
  if (invalidSetup) required('#scan-status').innerHTML = status(ui.badQr, 'warning');
  const receive = async (text: string): Promise<void> => {
    try { await showSetupPreview(await decodeSetup(text)); }
    catch { required('#scan-status').innerHTML = status(ui.badQr, 'warning'); }
  };
  required('#import-link').addEventListener('click', () => { void receive(required<HTMLTextAreaElement>('#setup-link').value); });
  required<HTMLButtonElement>('#camera').onclick = () => {
    const button = required<HTMLButtonElement>('#camera');
    const video = required<HTMLVideoElement>('#camera-view');
    button.disabled = true; video.hidden = false;
    void import('@zxing/browser').then(async ({ BrowserQRCodeReader }) => {
      const scanner = new BrowserQRCodeReader();
      let received = false;
      const controls = await scanner.decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video, (result, _error, controls) => {
        if (result && !received) { received = true; controls.stop(); void receive(result.getText()); }
      });
      button.disabled = false; button.textContent = ui.stopCamera;
      button.onclick = () => { controls.stop(); void showScanner(); };
      window.addEventListener('pagehide', () => controls.stop(), { once: true });
    }).catch(() => {
      button.disabled = false; video.hidden = true;
      required('#scan-status').innerHTML = status(ui.requestFailed, 'warning');
    });
  };
  if (navigator.permissions) {
    void navigator.permissions.query({ name: 'camera' as PermissionName }).then(permission => {
      if (permission.state === 'granted' && document.querySelector('#camera')) required<HTMLButtonElement>('#camera').click();
    }).catch(() => {
      const target = document.querySelector('#scan-status');
      if (target && !target.innerHTML) target.textContent = ui.startCamera;
    });
  }
}
function showPrivacy(): void {
  const requested = new URLSearchParams(location.search).get('lang') ?? navigator.language?.split('-')[0];
  language = Object.hasOwn(languageNames, requested ?? '') ? requested as ReaderLanguage : 'en';
  document.documentElement.lang = language;
  const ui = locale(language).ui;
  const previous = document.referrer && new URL(document.referrer).origin === location.origin ? document.referrer : '/library';
  app.innerHTML = `<div class="input-page"><a class="wordmark" href="${escape(previous)}">${icon('back')}${ui.brand}</a><main id="main"><h1>${ui.privacyTitle}</h1><div class="privacy-rows"><p>${icon('lock')}<span>${ui.privacyLocal}</span></p><p>${icon('proof')}<span>${ui.privacyShared}</span></p><p>${icon('sound-off')}<span>${ui.privacyNever}</span></p></div><details><summary>${ui.inspectData}</summary><p>${ui.privacyText}</p></details><p><a href="/privacy-policy.html">${ui.fullPolicy} · 25 Nov 2026</a></p>
    <div class="form" id="clear-local-data"><button class="plain" id="clear-data">${ui.clearLocalData}</button><p id="clear-status" role="status"></p><button id="reopen-after-clear" hidden>${ui.clearReopen}</button></div>
    <dialog id="clear-dialog" aria-labelledby="clear-title" aria-describedby="clear-description"><h2 id="clear-title">${ui.clearConfirmTitle}</h2><p id="clear-description">${ui.clearConfirmText}</p>
      <div class="actions"><button class="plain" id="keep-data" autofocus>${ui.cancel}</button><button id="confirm-clear">${ui.clearLocalData}</button></div></dialog></main></div>`;
  const dialog = required<HTMLDialogElement>('#clear-dialog');
  const clear = required<HTMLButtonElement>('#clear-data');
  const reopen = required<HTMLButtonElement>('#reopen-after-clear');
  const output = required('#clear-status');
  let confirmed = false;
  async function erase(): Promise<void> {
    if (clear.disabled) return;
    clear.disabled = true;
    output.textContent = ui.clearInProgress;
    try {
      const ready = await clearLocalData(() => { output.textContent = ui.clearBlocked; });
      if (ready) { location.replace('/'); return; }
      clear.hidden = true;
      output.textContent = ui.clearReconnect;
      reopen.hidden = false;
      reopen.focus();
    } catch {
      output.textContent = ui.clearFailed;
      clear.textContent = ui.clearRetry;
      clear.disabled = false;
      clear.focus();
    }
  }
  clear.addEventListener('click', () => { if (confirmed) void erase(); else dialog.showModal(); });
  required('#keep-data').addEventListener('click', () => dialog.close());
  required('#confirm-clear').addEventListener('click', () => { confirmed = true; dialog.close(); void erase(); });
  reopen.addEventListener('click', async () => {
    if (reopen.disabled) return;
    reopen.disabled = true;
    try { if (await reopenAfterClear()) location.replace('/'); }
    finally { reopen.disabled = false; }
  });
}
async function boot(): Promise<void> {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    shellRegistration = navigator.serviceWorker.register('/sw.js').catch(() => { console.warn('Offline shell registration failed'); return null; });
  }
  window.addEventListener('pagehide', event => {
    if (!event.persisted || location.pathname === '/reader/input') readerLifetime?.abort();
    playback.stop();
  });
  if (!await protectLocalDataClient(usesStoredData, () => {
    readerLifetime?.abort();
    playback.stop();
    app.replaceChildren();
    for (const dialog of document.querySelectorAll('dialog')) dialog.remove();
  })) return;
  if (guidedEntry) {
    language = navigator.language?.split('-')[0] === 'fr' ? 'fr' : 'en';
    document.documentElement.lang = language;
    if (location.pathname === '/') showFirstStep();
    else {
      const text = 'Kite Practice Bank credit 12.50 from Vezqari balance 100 end';
      await mountReader(await readBuiltInPractice('credit', text), text, 1);
    }
  } else if (location.pathname.startsWith('/reader') || location.pathname === '/qr') {
    await reloadStoredSetup();
    if (location.pathname === '/qr') await showScanner();
    else if (location.pathname === '/reader/input') showInput();
    else await showReady(stored !== null);
  } else if (location.pathname === '/privacy') showPrivacy();
  else {
    const { showDesk } = await import('./desk');
    await showDesk(app);
  }
}
void boot().catch(async () => {
  readerLifetime?.abort();
  if (usesStoredData) await reloadStoredSetup();
  const ui = locale().ui;
  app.innerHTML = `<div class="input-page"><h1>${ui.errorTitle}</h1>${status(ui.requestFailed, 'warning')}${setupNotice()}<a class="button" href="/reader/input">${icon('speaker')}${ui.openReader}</a></div>`;
});
