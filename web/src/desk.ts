import { EngineError, isHash, preparePractice, senderDigest, serialize, skeletonHash, SLOT_IDS } from '../../engine/ts/src/index';
import type { Fields, Slot } from '../../engine/ts/src/index';
import { initializeDataFirebase, signInGoogle, signInReader, createPracticeSession, OutboundDeclinedError, TemplateRetiredError } from './data';
import { browserDataOptions, browserProjectId, isDevMode, isEmulatorMode } from './data/browser-config';
import { selectSenderPlans } from './data/bindings';
import type { LibraryItem, OutboundAction } from './data';
import type { ProofSheet } from './data/proof';
import { languageNames, locale } from './locales';
import { inferenceJobs, PUBLIC_TEACHING_ENABLED } from './jobs';
import { PUBLIC_SAMPLE_SETS } from './data/public-samples';
import { createPublicTeacher } from './teacher/public';
import type { PublicTeachingCall } from './teacher/public';
import { readCalls, recordCall } from './evidence';
import type { ReaderLanguage, ReaderSnapshot } from './reader';
import { READER_LANGUAGES } from './reader';
import { loadSetup } from './storage';
import { encodeSetup, practiceAnchors, practiceBanks } from './setup';
import type { ReaderSetup } from './setup';
import { escape, icon, required, status } from './ui';
import type { IconName } from './ui';
import { getTeacherAvailability, TeacherError } from './teacher/nano';
import { TeachingService } from './teacher/teaching';
import { createFirebaseTeacher, initializeTeacherDownload } from './teacher/firebase';
import { preparePublicLibraryContribution, prepareTeacherContribution } from './teacher/contribution';
import type { ContributionState } from './teacher/contribution';
import { displayMoney } from './reader/money';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { OfflinePlayback } from './reader/speech';

const ui = locale().ui;
let services: ReturnType<typeof initializeDataFirebase> | undefined;
let library: LibraryItem[] = [];
let libraryCursor: string | null = null;
let libraryLanguages: ReaderLanguage[] = ['en'];
let senderNames: Readonly<Record<string, readonly string[]>> = {};
const emulators = isEmulatorMode;
const connectionError = emulators ? ui.connectionError : ui.devConnectionError;
const testEvidence = emulators ? `<p class="test-data-tag">${ui.emulatorEvidence}</p>` : '';
let privateAlerts: readonly string[] = [];
let privateValueCount = 0;
let sentJsonBytes = 0;
const samplePlayback = new OfflinePlayback();
const hashInputPattern = '[0-9A-Fa-f]{64}';

function rulesLiteral(value: string): string {
  return "'" + value.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\u001f', '\\u001f').replaceAll('\u001e', '\\u001e') + "'";
}

function normalizeEnteredHash(value: string): string | null {
  const hash = value.replace(/[a-f]/g, digit => digit.toUpperCase());
  return isHash(hash) ? hash : null;
}
function readEnteredHash(input: HTMLInputElement): string | null {
  const hash = normalizeEnteredHash(input.value);
  if (hash) input.value = hash;
  return hash;
}

function templateSentence(anchors: readonly string[], slots: readonly string[] = []): string {
  return `<p class="template-sentence" dir="auto">${anchors.map((anchor, index) => `${escape(anchor)}${index < anchors.length - 1 ? `<span class="blank-chip">${escape(slots[index] ?? 'value')}</span>` : ''}`).join('')}</p>`;
}
function stamp(value: string): string {
  const label = value === 'on_device' ? 'ON_DEVICE' : value === 'in_cloud' ? 'IN_CLOUD' : value;
  const tone = label === 'NO MODEL' || label.includes('NOT ON THIS DEVICE') ? 'hollow' : label.includes('CLOUD') ? 'cloud' : '';
  return `<span class="stamp ${tone}${label === 'PREFER_ON_DEVICE' ? ' mixed-local' : label === 'PREFER_IN_CLOUD' ? ' mixed-cloud' : ''}${value === 'on_device' || value === 'in_cloud' ? ' sdk-source' : ''}">${escape(label)}</span>`;
}
function speakSample(language: ReaderLanguage): void {
  const strings = locale(language);
  const output = required('#setup-status, #library-status');
  output.innerHTML = status(strings.ui.playing);
  void samplePlayback.replay([{ text: strings.speech['money-in'] }], language)
    .then(result => { output.innerHTML = result === 'offline-voice-unavailable' ? status(strings.ui.speechUnavailable) : ''; })
    .catch(error => displayError(output, error));
}

async function disclose(event: OutboundAction): Promise<void> {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'outbound-title');
  document.querySelector('#contribution-status')?.replaceChildren();
  const anchors = event.phase === 'write' ? event.operations.flatMap(operation => Array.isArray(operation.data.anchors) ? [operation.data.anchors as string[]] : [])[0] : undefined;
  const exactJson = escape(JSON.stringify(JSON.parse(event.serialized) as unknown, null, 2)).replace(/\\u001[fe]/gi, separator => `<span class="wire-separator">${separator}</span>`);
  dialog.className = 'counterfoil';
  dialog.innerHTML = `<h2 id="outbound-title">${event.phase === 'read' ? ui.lookupStep : ui.shareStep}</h2>
    <section class="stays"><h3>${ui.staysHere}</h3><p>${privateAlerts.length} alerts · ${privateValueCount} values</p>${privateAlerts.slice(0, 1).map(text => `<p dir="auto">${escape(text)}</p>`).join('')}</section>
    <div class="perforation" aria-hidden="true"></div><section class="leaves"><h3>${ui.leavesDevice}</h3>
    ${event.phase === 'read' ? `<ul>${event.readPaths.map(path => `<li class="hash">${escape(path)}</li>`).join('')}</ul><p>Account ID ending ${escape(event.accountId.slice(-4))}</p>` : anchors ? templateSentence(anchors) : `<p>${ui.outboundIntro}</p>`}
    <details open><summary>${event.byteAccounting === 'application-json-not-transport-private-usage-redacted' ? ui.reviewedFields : ui.exactBytes} (${event.bytes})</summary>${event.byteAccounting === 'application-json-not-transport-private-usage-redacted' ? `<p>${ui.privateSaltReview}</p>` : ''}<pre>${exactJson}</pre><p class="muted">Empty boxes mark template separators; \\u001f / \\u001e remain exact JSON escapes.</p></details>
    <p><small>${event.bytes} ${ui.appJsonBytes}</small></p></section><div class="actions"><button id="keep-fields" autofocus>${ui.keepPrivate}</button><button id="send-fields" class="plain leaves-action">${ui.send} ${event.bytes} ${ui.bytes}</button></div>`;
  document.body.append(dialog);
  await new Promise<void>((resolve, reject) => {
    const finish = (accepted: boolean): void => { dialog.close(); dialog.remove(); if (accepted) resolve(); else reject(new OutboundDeclinedError(event.phase)); };
    required('#send-fields', dialog).addEventListener('click', () => finish(true));
    required('#keep-fields', dialog).addEventListener('click', () => finish(false));
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
    dialog.showModal();
    required<HTMLButtonElement>('#keep-fields', dialog).focus();
  });
}
function firebase(): ReturnType<typeof initializeDataFirebase> {
  if (!services) services = initializeDataFirebase({ ...browserDataOptions, approveOutbound: disclose, onOutbound: event => {
    sentJsonBytes += event.bytes;
    for (const element of document.querySelectorAll('[data-sent-bytes]')) element.textContent = `SENT SO FAR: ${sentJsonBytes} JSON BYTES`;
    const counter = document.querySelector('#sent-count');
    if (counter) counter.textContent = `${sentJsonBytes} ${ui.bytes} of JSON`;
  } });
  return services;
}
function header(route: string): string {
  const links: { path: string; label: string; symbol: IconName }[] = [
    { path: '/teacher', label: ui.teacher, symbol: 'teach' }, { path: '/library', label: ui.library, symbol: 'book' },
    { path: '/proof', label: ui.proof, symbol: 'proof' }, { path: '/practice', label: ui.practice, symbol: 'practice' },
    { path: '/setup', label: ui.setup, symbol: 'qr' },
  ];
  return `<a class="skip button" href="#main">${ui.skip}</a><header class="desk-header"><a class="wordmark" href="/">${icon('speaker')}${ui.brand}</a>${isDevMode ? '<span class="badge">DEV project</span>' : ''}
    <nav class="desk-nav" aria-label="${ui.desk}">${links.map(link => `<a href="${link.path}" ${route === link.path ? 'aria-current="page"' : ''}>${icon(link.symbol)}<span>${link.label}</span></a>`).join('')}</nav>${account()}</header>`;
}
function heading(title: string, intro: string): string {
  return `<div class="page-heading"><h1>${title}</h1><p>${intro}</p></div>`;
}
function footer(): string {
  return `<footer class="desk-footer"><span>${emulators ? ui.local : browserProjectId}</span><a href="/privacy">${ui.privacy}</a><a class="clear-data-link" href="/privacy#clear-local-data">${ui.clearLocalData}</a><a href="/reader/input">${ui.openReader}</a></footer>`;
}
function account(): string {
  return `<div class="account"><button class="google-sign-in" id="sign-in" aria-label="${ui.signIn}"><img class="google-sign-in-art" src="/google-sign-in.png" width="180" height="40" alt=""></button><span class="account-chip" id="account-chip" hidden>${ui.signedIn} <button class="plain" id="sign-out">${ui.signOut}</button></span><small id="auth-state" role="status"></small></div>`;
}
function bindAccount(): void {
  const auth = firebase().auth;
  onAuthStateChanged(auth, user => {
    const connected = Boolean(user && !user.isAnonymous);
    required<HTMLButtonElement>('#sign-in').hidden = connected;
    required<HTMLElement>('#account-chip').hidden = !connected;
  });
  required('#sign-out').addEventListener('click', () => { void signOut(auth).catch(() => { required('#auth-state').textContent = ui.requestFailed; }); });
  document.querySelector('#sign-in')?.addEventListener('click', () => {
    void signInGoogle(firebase().auth).then(() => { required('#auth-state').textContent = ui.signedIn; })
      .catch(() => { required('#auth-state').textContent = ui.signInFailed; });
  });
}
function displayError(target: Element, error: unknown, strings = ui): void {
  const text = error instanceof TemplateRetiredError ? error.admin ? strings.adminRetired : strings.templateRetired : error instanceof OutboundDeclinedError ? error.phase === 'read' ? strings.lookupCancelled : strings.writeCancelled : error instanceof TeacherError ? error.cause instanceof EngineError ? strings.requestFailed : {
    timeout: strings.nanoTimeout, source: strings.nanoSource, response: strings.nanoResponse, cancelled: strings.cancelled, unavailable: strings.noNano, download: strings.downloadError,
  }[error.reason] : error instanceof Error ? {
    'Setup too large': strings.qrTooLarge, 'Verified Google sign-in required': strings.googleRequired,
    'Contribution data requires administrative salt migration.': strings.usageMigration,
  }[error.message] ?? strings.requestFailed : strings.requestFailed;
  target.innerHTML = status(error instanceof TeacherError ? error.statusMessage(text, isDevMode) : text, 'warning');
}
async function authenticated(): Promise<ReturnType<typeof initializeDataFirebase>> {
  const data = firebase();
  await signInReader(data.auth);
  return data;
}
async function fetchLibrary(append = false, current: () => boolean = () => true): Promise<void> {
  const { client } = await authenticated();
  if (!current()) return;
  const [page, contracts] = await Promise.all([client.listLibrary(append ? libraryCursor ?? undefined : undefined), client.getContracts()]);
  const names = contracts?.verifiedSenderNames;
  const verifiedNames = typeof names === 'object' && names !== null && !Array.isArray(names) ? Object.fromEntries(
    await Promise.all(Object.entries(names).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].every(value => typeof value === 'string')).map(async ([key, value]) => [await senderDigest(key), value])),
  ) : {};
  if (!current()) return;
  library = append ? [...library, ...page.items.filter(item => !library.some(existing => existing.hash === item.hash))] : page.items;
  libraryCursor = page.cursor;
  const values = contracts?.languages;
  libraryLanguages = Array.isArray(values) ? READER_LANGUAGES.filter(language => values.includes(language)) : ['en'];
  senderNames = verifiedNames;
}
function libraryRows(items: readonly LibraryItem[]): string {
  return `<ul class="list">${items.map(item => {
    const { active } = selectSenderPlans(item.template);
    const names = [...new Set(active.flatMap(binding => senderNames[binding.senderHash] ?? []))];
    const kinds = [...new Set(active.map(binding => binding.plan.kind))];
    const name = names.join(', ') || ui.pending;
    return `<li class="template-row"><div><h2><span class="sender-seal" aria-hidden="true">${escape(Array.from(name)[0])}</span><bdi dir="auto">${escape(name)}</bdi></h2>
      <p>${icon(kinds.length ? kinds.includes('credit') ? 'incoming' : 'outgoing' : 'lock')}${escape(kinds.map(kind => kind === 'debit' ? ui.moneyOut : kind === 'credit' ? ui.moneyIn : kind).join(', ') || ui.pending)}</p>
      ${item.template.anchors ? templateSentence(item.template.anchors, item.template.typing?.slots) : ''}
      <p class="agreement"><span class="account-rings" aria-hidden="true"><span></span><span></span></span>${item.template.teacherCount} ${ui.accountsAgreed}</p>
      <div class="language-options">${libraryLanguages.map(language => `<button type="button" class="plain language-chip" data-sample-language="${language}" lang="${language}">${icon('speaker')}${languageNames[language]}</button>`).join('')}</div>
      <p class="hash">${escape(item.hash.slice(0, 8))}…${escape(item.hash.slice(-6))} <button type="button" class="plain copy-hash" data-copy-hash="${item.hash}" aria-label="${ui.copyHash}">${icon('copy')}</button></p></div><a class="button secondary" href="/proof?hash=${encodeURIComponent(item.hash)}">${icon('proof')}${ui.inspect}</a></li>`;
  }).join('')}</ul>`;
}
async function renderLibrary(main: HTMLElement): Promise<void> {
  main.innerHTML = `${heading(ui.libraryTitle, ui.libraryIntro)}<div class="library-toolbar"><span id="library-updated" aria-live="polite"></span><button id="refresh" class="plain" aria-label="${ui.refresh}">${icon('refresh')}</button></div>
    ${testEvidence}<div id="library-list"><div class="empty">${icon('book')}<p>${ui.emptyLibrary}</p></div></div><button id="more-library" class="plain" hidden>${icon('download')}${ui.moreTemplates}</button>
    <form class="lookup" id="hash-lookup"><label for="known-hash">${ui.knownHash}</label><div class="actions"><input id="known-hash" class="hash" minlength="64" maxlength="64" pattern="${hashInputPattern}" required autocomplete="off"><button class="plain">${ui.lookup}</button></div></form><div id="library-status" aria-live="polite"></div>`;
  let generation = 0;
  let lookupGeneration: number | undefined;
  const target = required('#library-status'), list = required('#library-list');
  const more = required<HTMLButtonElement>('#more-library');
  const input = required<HTMLInputElement>('#known-hash');
  input.addEventListener('input', () => {
    if (lookupGeneration !== generation) return;
    generation++;
    target.innerHTML = '';
  });
  const browse = (append: boolean): void => {
    const request = ++generation;
    const current = (): boolean => request === generation;
    more.disabled = append;
    if (!append) target.innerHTML = status(ui.checking);
    const timer = append ? undefined : setTimeout(() => { if (current()) target.innerHTML = status(connectionError, 'warning'); }, 8000);
    void fetchLibrary(append, current).then(() => {
      if (!current()) return;
      list.innerHTML = library.length || append ? libraryRows(library) : `<div class="empty">${icon('book')}<p>${ui.emptyLibrary}</p></div>`;
      more.hidden = !libraryCursor;
      target.innerHTML = '';
      if (!append) required('#library-updated').textContent = `${ui.updated} ${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
    }).catch(error => { if (current()) displayError(target, error); }).finally(() => {
      clearTimeout(timer);
      if (current()) more.disabled = false;
    });
  };
  required('#refresh').addEventListener('click', () => browse(false));
  more.addEventListener('click', () => browse(true));
  required<HTMLFormElement>('#hash-lookup').addEventListener('submit', event => {
    event.preventDefault();
    const request = ++generation;
    lookupGeneration = request;
    const hash = readEnteredHash(input);
    more.disabled = false;
    if (!hash) { target.innerHTML = status(ui.invalidInput, 'warning'); return; }
    const current = (): boolean => request === generation && input.value === hash;
    target.innerHTML = status(ui.checking);
    void authenticated().then(async ({ client }) => {
      if (!current()) return;
      const template = await client.getTemplate(hash);
      if (!current()) return;
      list.innerHTML = template ? libraryRows([{ hash, template }]) : status(ui.noProof);
      more.hidden = true;
      target.innerHTML = '';
    }).catch(error => { if (current()) displayError(target, error); });
  });
  const saved = await loadSetup();
  if (generation) return;
  if (saved?.setup.namespace === 'production') {
    libraryLanguages = saved.setup.snapshot.languages;
    required('#library-list').innerHTML = `<ul class="list">${saved.setup.snapshot.templates.map(template => `<li class="template-row"><div><h2>${escape(saved.setup.namespace === 'production' ? saved.setup.snapshot.bindings.find(binding => binding.hash === template.hash)?.verifiedNames.join(', ') ?? ui.pending : ui.pending)}</h2><p>${escape(saved.health.suspended.some(entry => entry.hash === template.hash) ? ui.readingSuspended : template.readings.map(record => record.payload.kind).join(', '))}</p><p class="hash">${template.hash}</p></div><a class="button secondary" href="/proof?hash=${template.hash}">${ui.inspect}</a></li>`).join('')}</ul>`;
  }
  required<HTMLButtonElement>('#refresh').click();
}
function showContribution(contribution: Awaited<ReturnType<typeof prepareTeacherContribution>>, result: Element,
  current: () => boolean, publicSample = false, state?: ContributionState): void {
  const prepared = contribution.prepared;
  const released = publicSample && state?.phase === 'revealed';
  const message = released ? 'This public template is already released. No further public-library commitment is needed.' : state ? { missing: publicSample ? ui.publicNotShared : ui.pasteNeedsListener, waiting: ui.waiting, revealed: ui.reveal,
    committed: ui.committedShape, withdrawn: ui.contributionWithdrawn, voted: ui.typeVoteSaved, retired: ui.templateRetired }[state.phase] : ui.lookupBefore;
  const canCommit = state?.canCommit && (!publicSample || state.phase === 'missing' || state.phase === 'waiting');
  const action = canCommit ? 'commit' : state?.canVote ? 'vote' : 'inspect';
  const label = released ? 'Already released' : action === 'commit' ? ui.commitPrepared : action === 'vote' ? ui.votePrepared : ui.reviewLookup;
  const canStart = !publicSample && state?.phase === 'retired' && state.canCommit;
  const prefix = publicSample ? 'public-' : '';
  result.innerHTML = `<h2>${publicSample ? ui.publicDraft : ui.preparedReview}</h2>${publicSample ? `<p>${escape(contribution.inferenceSource === 'on_device' ? ui.publicOnDevice : ui.publicInCloud)}</p><p>${ui.publicAgreement}</p>` : `${stamp(contribution.inferenceSource)}<p class="muted">${ui.inferenceCaption}</p>`}
    ${templateSentence(prepared.anchors, prepared.typing.slots)}${publicSample ? `<p class="hash">${escape(prepared.hash)}</p><button type="button" class="plain" id="copy-public-canonical">${icon('copy')}Copy canonical Rules literal</button><p>Typing digest (Rules literal)</p><pre>${escape(rulesLiteral(prepared.typingDigest))}</pre><button type="button" class="plain" id="copy-public-typing-digest">${icon('copy')}Copy typing digest Rules literal</button>` : `<div class="privacy-counters"><p><strong class="ledger-count">${privateValueCount}</strong> ${ui.keptValues}</p><p><strong class="ledger-count">1</strong> ${ui.hashLeaves}, 64 ${ui.characters}</p></div>`}<details><summary>${ui.inspectData}</summary>${publicSample ? '' : `<p class="hash">${escape(prepared.hash)}</p>`}<pre dir="auto">${escape(JSON.stringify({ canonical: prepared.canonical, typing: prepared.typing }, null, 2))}</pre></details>
    <div id="${prefix}contribution-status" aria-live="polite">${status(message)}</div><button type="button" id="${prefix}contribute"${released ? ' disabled' : ''}>${icon(action === 'vote' ? 'check' : 'proof')}${label}</button>${canStart ? `<button type="button" class="secondary" id="start-retired-quorum">${ui.startRetiredQuorum}</button>` : ''}`;
  if (publicSample) required('#copy-public-canonical').addEventListener('click', () => {
    void navigator.clipboard.writeText(rulesLiteral(prepared.canonical)).catch(error => {
      if (current() && result.isConnected) displayError(required('#public-contribution-status'), error);
    });
  });
  if (publicSample) required('#copy-public-typing-digest').addEventListener('click', () => {
    void navigator.clipboard.writeText(rulesLiteral(prepared.typingDigest)).catch(error => {
      if (current() && result.isConnected) displayError(required('#public-contribution-status'), error);
    });
  });
  if (released) return;
  const buttons = [required<HTMLButtonElement>(`#${prefix}contribute`), ...(canStart ? [required<HTMLButtonElement>('#start-retired-quorum')] : [])];
  for (const button of buttons) button.addEventListener('click', () => {
    for (const control of buttons) control.disabled = true;
    void authenticated().then(() => {
      if (!current() || !result.isConnected) return;
      return button === buttons[1] ? contribution.commit(true) : action === 'commit' ? contribution.commit() : action === 'vote' ? contribution.vote() : contribution.inspect();
    }).then(next => { if (next && current() && result.isConnected) showContribution(contribution, result, current, publicSample, next); })
      .catch(error => { if (current() && result.isConnected) displayError(required(`#${prefix}contribution-status`), error); })
      .finally(() => { for (const control of buttons) control.disabled = false; });
  });
}
function bindPublicTeacher(): void {
  const section = document.querySelector('#public-teacher');
  if (!section) return;
  const select = required<HTMLSelectElement>('#public-sample-set');
  const button = required<HTMLButtonElement>('#teach-public');
  const result = required('#public-teacher-result');
  const evidence = required('#public-teacher-evidence');
  let controller: AbortController | undefined;
  const calls: PublicTeachingCall[] = [];
  const showCalls = (): void => {
    const cloudCalls = calls.filter(call => call.inferenceSource === 'in_cloud');
    const unconfirmed = calls.filter(call => call.inferenceSource === null);
    evidence.innerHTML = `<h3>${ui.publicCallEvidence}</h3>${calls.map((call, index) => `<p>${ui.publicCall} ${index + 1}: ${escape(call.inferenceSource === 'on_device' ? ui.publicOnDevice : call.inferenceSource === 'in_cloud' ? ui.publicInCloud : ui.publicSourceUnconfirmed)}</p>`).join('')}
      <details><summary>${ui.publicCloudReceived}</summary>${cloudCalls.length ? cloudCalls.map(call => `<pre dir="auto">${escape(call.prompt)}</pre>`).join('') : `<p>${ui.publicNoCloudCalls}</p>`}</details>
      ${unconfirmed.length ? `<details><summary>${ui.publicUnconfirmedRequests}</summary><p>${ui.publicUnconfirmedHelp}</p>${unconfirmed.map(call => `<pre dir="auto">${escape(call.prompt)}</pre>`).join('')}</details>` : ''}`;
  };
  button.addEventListener('click', () => {
    const sampleSetId = select.value;
    if (!PUBLIC_SAMPLE_SETS.some(set => set.id === sampleSetId)) { result.innerHTML = status(ui.invalidInput, 'warning'); return; }
    controller?.abort();
    controller = new AbortController();
    const active = controller;
    calls.length = 0;
    evidence.innerHTML = '';
    result.innerHTML = status(ui.publicWorking);
    button.disabled = true;
    select.disabled = true;
    void Promise.resolve().then(async () => {
      const teacher = createPublicTeacher({ firebaseOptions: browserDataOptions.firebaseConfig ?? {}, expectedProjectId: browserProjectId,
        appCheckSiteKey: browserDataOptions.appCheckSiteKey ?? '' }, call => {
        if (controller !== active || active.signal.aborted || !section.isConnected) return;
        calls.push(call);
        showCalls();
      });
      return sampleSetId === 'zunvella-credit'
        ? preparePublicLibraryContribution(firebase().client, teacher, sampleSetId, active.signal)
        : teacher.prepare(sampleSetId, active.signal);
    }).then(value => {
      if (controller !== active || active.signal.aborted || !section.isConnected) return;
      if ('inspect' in value) showContribution(value, result, () => controller === active && !active.signal.aborted, true);
      else {
        result.innerHTML = `<h3>${ui.publicDraft}</h3>${templateSentence(value.prepared.anchors, value.prepared.typing.slots)}
          <p class="hash">${escape(value.prepared.hash)}</p><button type="button" class="plain" id="copy-public-canonical">${icon('copy')}Copy canonical Rules literal</button><p>Typing digest (Rules literal)</p><pre>${escape(rulesLiteral(value.prepared.typingDigest))}</pre><button type="button" class="plain" id="copy-public-typing-digest">${icon('copy')}Copy typing digest Rules literal</button>
          <details><summary>${ui.inspectData}</summary><pre dir="auto">${escape(JSON.stringify({ canonical: value.prepared.canonical, typing: value.prepared.typing }, null, 2))}</pre></details>${status(ui.publicNotShared, 'warning')}`;
        required('#copy-public-canonical').addEventListener('click', () => {
          void navigator.clipboard.writeText(rulesLiteral(value.prepared.canonical)).catch(error => {
            if (controller === active && !active.signal.aborted && section.isConnected) displayError(result, error);
          });
        });
        required('#copy-public-typing-digest').addEventListener('click', () => {
          void navigator.clipboard.writeText(rulesLiteral(value.prepared.typingDigest)).catch(error => {
            if (controller === active && !active.signal.aborted && section.isConnected) displayError(result, error);
          });
        });
      }
      showCalls();
    }).catch(() => {
      if (controller === active && !active.signal.aborted && section.isConnected) result.innerHTML = status(ui.publicFailed, 'warning');
    }).finally(() => {
      if (controller === active) { button.disabled = false; select.disabled = false; }
    });
  });
  window.addEventListener('pagehide', () => controller?.abort(), { once: true });
}
async function renderTeacher(main: HTMLElement): Promise<void> {
  main.innerHTML = `${heading(ui.teacherTitle, ui.teacherIntro)}
    ${PUBLIC_TEACHING_ENABLED ? `<section id="public-teacher" class="teacher-step"><h2>${ui.publicTeacherTitle}</h2><p>${ui.publicTeacherIntro}</p><div class="capability-row">${stamp(inferenceJobs.teachPublic.mode)}</div>
      <label for="public-sample-set">${ui.publicSampleSet}</label><select id="public-sample-set">${PUBLIC_SAMPLE_SETS.map(set => `<option value="${escape(set.id)}">${escape(set.label)}</option>`).join('')}</select><button type="button" id="teach-public">${ui.publicTeach}</button>
      <div id="public-teacher-result" aria-live="polite"></div><div id="public-teacher-evidence" aria-live="polite"></div></section>` : ''}
    <div id="teacher-body" aria-live="polite">${status(ui.checking)}</div>`;
  if (PUBLIC_TEACHING_ENABLED) bindPublicTeacher();
  const target = required('#teacher-body');
  let availability;
  try { availability = await getTeacherAvailability(); } catch (error) { displayError(target, error); return; }
  if (availability === 'unavailable') {
    target.innerHTML = `<section class="nano-refusal"><h2>${ui.noNano}</h2><div class="capability-row">${stamp('GEMINI NANO: NOT ON THIS DEVICE')}${stamp('SENT: 0 BYTES')}</div><p>${PUBLIC_TEACHING_ENABLED ? ui.publicPrivateUnavailableHelp : ui.noNanoHelp}</p><a class="button" href="/reader/input">${icon('speaker')}${ui.openReader}</a><details><summary>${ui.nanoInstructions}</summary><p>In chrome://flags, enable “Gemma 4 for Built-in AI”, then restart Chrome.</p></details></section>`;
    return;
  }
  if (availability === 'downloadable' || availability === 'downloading') {
    target.innerHTML = `<div class="capability-row">${stamp('GEMINI NANO: NEEDS DOWNLOAD')}${stamp('TEACHING: ONLY_ON_DEVICE')}<span class="stamp" data-sent-bytes>SENT SO FAR: ${sentJsonBytes} JSON BYTES</span></div><section class="nano-download"><p>${ui.downloadHelp}</p><div id="download-progress" ${availability === 'downloading' ? '' : 'hidden'}><label for="nano-progress">${ui.downloadProgress}</label><progress id="nano-progress" max="1"></progress><span id="nano-percent"></span></div><div class="actions"><button id="download-nano" ${availability === 'downloading' ? 'hidden' : ''}>${ui.downloadNano}</button><button id="cancel-download" class="plain" hidden>${ui.cancel}</button></div><p id="nano-download-status" aria-live="polite"></p></section>`;
    let download: AbortController | undefined;
    required('#cancel-download').addEventListener('click', () => download?.abort());
    required('#download-nano').addEventListener('click', () => {
      download = new AbortController();
      const button = required<HTMLButtonElement>('#download-nano'); button.disabled = true;
      const cancel = required<HTMLButtonElement>('#cancel-download'); cancel.disabled = false;
      cancel.hidden = false; required<HTMLElement>('#download-progress').hidden = false;
      required('#nano-download-status').textContent = ui.downloadProgress;
      void initializeTeacherDownload(firebase().app, progress => { required<HTMLProgressElement>('#nano-progress').value = progress; required('#nano-percent').textContent = `${Math.round(progress * 100)}%`; }, download.signal)
        .then(() => renderTeacher(main)).catch(error => {
          const output = required('#nano-download-status');
          if (error instanceof TeacherError && error.reason === 'cancelled') output.innerHTML = status(ui.downloadCancelled);
          else if (error instanceof TeacherError && error.reason === 'unavailable') output.innerHTML = status(ui.downloadUnavailable, 'warning');
          else displayError(output, error);
        }).finally(() => { button.disabled = false; button.hidden = false; cancel.hidden = true; });
    });
    if (availability === 'downloading') required<HTMLButtonElement>('#download-nano').click();
    return;
  }
  target.innerHTML = `<div class="capability-row">${stamp('GEMINI NANO: AVAILABLE')}${stamp('TEACHING: ONLY_ON_DEVICE')}<span class="stamp" data-sent-bytes>SENT SO FAR: ${sentJsonBytes} JSON BYTES</span></div><div class="workspace"><form id="teacher-form" class="form"><section class="teacher-step"><h2>${ui.readOne}</h2><label>${ui.sample}<textarea id="teacher-sample" dir="auto" maxlength="8192" required autocomplete="off" spellcheck="false"></textarea></label>
    <div class="actions"><button id="analyze">${icon('teach')}${ui.analyze}</button><button type="button" class="plain" id="cancel-nano" disabled>${ui.cancel}</button></div>
    </section><section class="teacher-step"><h2>${ui.teachFour}</h2><label for="teacher-existing-hash">${ui.knownHash}</label><input id="teacher-existing-hash" class="hash" minlength="64" maxlength="64" pattern="${hashInputPattern}" autocomplete="off"><button type="button" class="plain" id="select-existing">${ui.lookup}</button><p id="existing-status" role="status">${ui.pasteNeedsListener}</p><label>${ui.samples}<textarea id="teacher-samples" dir="auto" autocomplete="off" spellcheck="false"></textarea><small>${ui.sampleHint}</small></label><button type="button" class="secondary" id="prepare">${ui.prepare}</button></section></form>
    <div class="stack"><aside class="privacy-ledger"><h2>${ui.staysHere}</h2><p><strong class="ledger-count" id="kept-alerts">0</strong> ${ui.alertsLabel} <strong class="ledger-count" id="kept-values">0</strong> ${ui.valuesLabel}</p><div class="perforation" aria-hidden="true"></div><p>${ui.leavesDevice}: <span id="sent-count">${ui.nothingSent}</span></p></aside><div id="teacher-result" aria-live="polite"></div></div></div>`;
  privateAlerts = []; privateValueCount = 0;
  required<HTMLTextAreaElement>('#teacher-samples').addEventListener('input', event => {
    const input = event.currentTarget as HTMLTextAreaElement;
    input.style.height = 'auto';
    input.style.height = Math.max(120, input.scrollHeight + 2) + 'px';
  });
  let existingHash = '';
  let selectionGeneration = 0;
  const existingHashInput = required<HTMLInputElement>('#teacher-existing-hash');
  existingHashInput.addEventListener('input', () => { selectionGeneration++; existingHash = ''; required('#existing-status').textContent = ui.pasteNeedsListener; });
  required('#select-existing').addEventListener('click', () => {
    existingHash = '';
    const request = ++selectionGeneration;
    const hash = readEnteredHash(existingHashInput);
    if (!hash) { required('#existing-status').textContent = ui.invalidInput; return; }
    const current = (): boolean => request === selectionGeneration && existingHashInput.value === hash;
    void authenticated().then(async ({ client }) => {
      if (!current()) return;
      const { parent, retirement } = await client.inspectContribution(hash);
      if (!current()) return;
      if (retirement !== 'unreadable' && (!parent || parent.teacherCount < 1)) { required('#existing-status').textContent = ui.pasteNeedsListener; return; }
      existingHash = hash; required('#existing-status').textContent = retirement === 'unreadable' ? ui.templateRetired : ui.reviewCommitment;
    }).catch(error => { if (current()) displayError(required('#existing-status'), error); });
  });
  const service = new TeachingService(createFirebaseTeacher(firebase().app, recordCall));
  let controller = new AbortController();
  window.addEventListener('pagehide', () => controller.abort(), { once: true });
  required('#cancel-nano').addEventListener('click', () => controller.abort());
  required<HTMLFormElement>('#teacher-form').addEventListener('submit', event => {
    event.preventDefault(); controller.abort(); controller = new AbortController();
    required<HTMLButtonElement>('#cancel-nano').disabled = false;
    const result = required('#teacher-result'); result.innerHTML = status(ui.working);
    const activeController = controller;
    privateAlerts = [required<HTMLTextAreaElement>('#teacher-sample').value];
    required('#kept-alerts').textContent = '1';
    void service.extractPrivate(required<HTMLTextAreaElement>('#teacher-sample').value, controller.signal).then(value => {
      if (activeController !== controller || activeController.signal.aborted || !result.isConnected) return;
      const copied = SLOT_IDS.flatMap(slot => { const field = value.copied.fields[slot]; return field === null || slot === 'direction' ? [] : typeof field === 'string' ? [{ slot, text: field }] : field.map(text => ({ slot, text })); });
      privateValueCount = copied.length; required('#kept-values').textContent = String(privateValueCount);
      const text = privateAlerts[0];
      const occurrences = copied.flatMap(value => { const start = text.indexOf(value.text); return start < 0 ? [] : [{ ...value, start, end: start + value.text.length }]; }).sort((a, b) => a.start - b.start || b.end - a.end);
      let offset = 0, annotated = '';
      for (const value of occurrences) { if (value.start < offset) continue; annotated += `${escape(text.slice(offset, value.start))}<span class="value-annotation"><u>${escape(value.text)}</u><small class="blank-chip">${escape(value.slot)}</small></span>`; offset = value.end; }
      annotated += escape(text.slice(offset));
      result.innerHTML = `<h2>${ui.privateResult}</h2>${stamp(value.inferenceSource)}<p class="muted">${ui.inferenceCaption}</p><p>${ui.deviceInference}</p><p class="annotated-alert" dir="auto">${annotated}</p><dl class="private-values">${privateReadingRows(value.fields).map(row => `<div><dt>${escape(row.label)}</dt><dd dir="${[ui.slotAmount, ui.slotBalance, ui.slotFee, ui.slotAvailable].includes(row.label) ? 'ltr' : 'auto'}">${escape(row.value)}</dd></div>`).join('')}</dl>${status(ui.noOutbound)}`;
    }).catch(error => { if (activeController === controller && result.isConnected) displayError(result, error); })
      .finally(() => { if (activeController === controller) required<HTMLButtonElement>('#cancel-nano').disabled = true; });
  });
  required('#prepare').addEventListener('click', () => {
    controller.abort(); controller = new AbortController();
    required<HTMLButtonElement>('#cancel-nano').disabled = false;
    const result = required('#teacher-result'); result.innerHTML = status(ui.working);
    const samples = required<HTMLTextAreaElement>('#teacher-samples').value.split('\n').filter(line => line.length > 0);
    const activeController = controller;
    privateAlerts = samples; required('#kept-alerts').textContent = String(samples.length);
    void prepareTeacherContribution(firebase().client, service, samples, existingHash, controller.signal)
      .then(value => { if (activeController === controller && !activeController.signal.aborted && result.isConnected) { privateValueCount = value.copiedValueCount; required('#kept-values').textContent = String(privateValueCount); showContribution(value, result, () => activeController === controller && !activeController.signal.aborted); } })
      .catch(error => { if (activeController === controller && result.isConnected) { displayError(result, error); result.insertAdjacentHTML('beforeend', status(ui.pasteNeedsListener)); } })
      .finally(() => { if (activeController === controller) required<HTMLButtonElement>('#cancel-nano').disabled = true; });
  });
}
export function privateReadingRows(fields: Fields): { label: string; value: string }[] {
  const labels: Record<Slot, string> = { amount: ui.slotAmount, currency: ui.slotCurrency, direction: ui.slotDirection,
    counterparty: ui.slotParty, balance: ui.slotBalance, date: ui.slotDate, reference: ui.slotReference, account: ui.slotAccount,
    holderName: ui.slotHolder, time: ui.slotTime, fee: ui.slotFee, availableBalance: ui.slotAvailable, phone: ui.slotPhone,
    branch: ui.slotBranch, other: ui.slotOther };
  return SLOT_IDS.flatMap(slot => {
    const field = fields[slot];
    if (field === null || slot === 'currency') return [];
    let value = Array.isArray(field) ? field.join(', ') : field;
    if (slot === 'direction') value = field === 'debit' ? locale().speech['money-left'] : field === 'credit' ? locale().speech['money-in'] : ui.directionNone;
    if (['amount', 'balance', 'fee', 'availableBalance'].includes(slot)) {
      if (!fields.currency) throw new Error('Missing display currency');
      value = displayMoney(value, fields.currency);
    }
    return [{ label: labels[slot], value }];
  });
}
function date(value: unknown): string {
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof value.seconds === 'number') return `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value.seconds * 1000))} UTC`;
  return ui.notRecorded;
}
function proofContent(sheet: ProofSheet): string {
  const measuredCalls = readCalls();
  const { active } = selectSenderPlans(sheet.template);
  const names = [...new Set(active.flatMap(binding => senderNames[binding.senderHash] ?? []))];
  const kinds = [...new Set(active.map(binding => binding.plan.kind))].map(kind => kind === 'credit' ? ui.moneyIn : kind === 'debit' ? ui.moneyOut : kind);
  return `${testEvidence}<p>${escape(names.join(', ') || ui.pending)} · ${escape(kinds.join(', ') || ui.pending)} · ${sheet.structuralAccounts} ${ui.accountsAgreed}</p>${sheet.readings[0] ? `<p class="muted">${ui.readingReveal}: ${date(sheet.readings[0].revealedAt)}</p>` : ''}
    <section class="hybrid"><h2>${ui.hybrid}</h2><table><thead><tr><th>${ui.job}</th><th>${ui.mode}</th><th>${ui.why}</th><th>${ui.seenHere}</th></tr></thead><tbody>${Object.entries(inferenceJobs).map(([key, job]) => `<tr><td>${escape(ui[job.label])}</td><td>${stamp(job.mode ?? 'NO MODEL')}</td><td>${escape(ui[job.reason].replace('Separate lane; not executed here.', ''))}</td><td>${key === 'read' ? '0 model calls' : key === 'teach' ? measuredCalls.map(call => `${stamp(call.inferenceSource ?? 'NO MODEL')} ${escape(call.outcome)}`).join('<br>') || ui.notRecorded : `○ ${ui.notRecorded}`}</td></tr>`).join('')}</tbody></table><p class="muted">${ui.jobsFootnote}</p></section>
    ${sheet.template.anchors ? templateSentence(sheet.template.anchors, sheet.template.typing?.slots) : ''}
    <section><h2>${ui.trail}</h2><div class="capability-row">${stamp(`${sheet.structuralAccounts} ACCOUNTS`)}${stamp(sheet.template.revealed ? ui.reveal : ui.waiting)}${sheet.template.typing ? stamp('TYPING LOCKED') : ''}${stamp(`${sheet.readings.length} READINGS`)}${stamp(sheet.template.trusted ? ui.confirmed : ui.pending)}</div></section>
    <details><summary>${ui.rawRecords}</summary><p class="hash">${sheet.hash}</p><div class="evidence"><section><h2>${ui.trail}</h2><ol><li>${ui.commit}: ${sheet.structuralAccounts} ${ui.quorum.toLowerCase()}</li><li>${sheet.template.revealed ? ui.reveal : ui.waiting}</li>${sheet.readings.map(reading => `<li>${ui.readingReveal}<small class="hash">${date(reading.revealedAt)}</small><span class="hash">${reading.digest}</span></li>`).join('')}</ol></section>
    <section><h2>${ui.readingAccounts}</h2>${sheet.readings.map(reading => `<div><p class="hash">${escape(reading.digest)}</p><ul class="list">${reading.accounts.map((tag, index) => `<li>${index === 0 ? ui.proposedBy : ui.confirmedBy}<span class="hash">${escape(tag)}</span></li>`).join('')}</ul></div>`).join('') || `<p class="muted">${ui.pending}</p>`}</section></div>
    ${sheet.canonical ? `<section><h2>${ui.preparedShape}</h2><pre dir="auto">${escape(JSON.stringify({ canonical: sheet.canonical, typing: sheet.template.typing ?? null }, null, 2))}</pre></section>` : ''}
    ${status(ui.noSourceEvidence)}<div class="evidence"><section><h2>${ui.browserCalls}</h2>${measuredCalls.length ? measuredCalls.map(call => `<p>${escape(call.inferenceSource ?? ui.notRecorded)} · ${escape(call.outcome)}</p><small>${ui.localPromptBytes}: ${call.promptBytes} · ${escape(call.recordedAt)}</small>`).join('') : `<p class="muted">${ui.notRecorded}</p>`}</section></div></details>`;
}
async function renderProof(main: HTMLElement): Promise<void> {
  const query = new URLSearchParams(location.search).get('hash');
  const initialHash = normalizeEnteredHash(query ?? '');
  main.innerHTML = `${heading(ui.proofTitle, ui.proofIntro)}<form id="proof-form" class="lookup"><label for="proof-hash">${ui.knownHash}</label><div class="actions"><input class="hash" id="proof-hash" value="${initialHash ?? ''}" pattern="${hashInputPattern}" minlength="64" maxlength="64" required><button>${icon('proof')}${ui.lookup}</button></div></form><div id="proof-data"><p class="muted">${ui.noProof}</p></div>`;
  const input = required<HTMLInputElement>('#proof-hash');
  const target = required('#proof-data');
  let generation = 0;
  input.addEventListener('input', () => {
    generation++;
    target.innerHTML = `<p class="muted">${ui.noProof}</p>`;
  });
  const load = (): void => {
    const request = ++generation;
    const hash = readEnteredHash(input);
    if (!hash) { target.innerHTML = status(ui.invalidInput, 'warning'); return; }
    const current = (): boolean => request === generation && input.value === hash;
    target.innerHTML = status(ui.checking);
    const timer = setTimeout(() => { if (current()) target.innerHTML = status(connectionError, 'warning'); }, 8000);
    void authenticated().then(async ({ client }) => {
      if (!current()) return;
      const [sheet, contracts] = await Promise.all([client.getProofSheet(hash), client.getContracts()]);
      const names = contracts?.verifiedSenderNames;
      const verifiedNames = typeof names === 'object' && names !== null && !Array.isArray(names) ? Object.fromEntries(await Promise.all(Object.entries(names).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].every(value => typeof value === 'string')).map(async ([key, value]) => [await senderDigest(key), value]))) : {};
      if (!current()) return;
      senderNames = verifiedNames;
      target.innerHTML = proofContent(sheet);
    }).catch(error => { if (current()) displayError(target, error); }).finally(() => clearTimeout(timer));
  };
  required<HTMLFormElement>('#proof-form').addEventListener('submit', event => { event.preventDefault(); load(); });
  if (initialHash) load();
  else if (query !== null) target.innerHTML = status(ui.invalidInput, 'warning');
}
async function drawQr(target: Element, setup: ReaderSetup): Promise<void> {
  const strings = locale(setup.language).ui;
  const encoded = await encodeSetup(setup);
  const url = `${location.origin}/qr#${encoded}`;
  const { create, toDataURL } = await import('qrcode');
  const render = async (available: number): Promise<{ image: string; width: number }> => {
    const variants = (['M', 'L'] as const).map(level => { const modules = create(url, { errorCorrectionLevel: level }).modules.size + 8; return { level, modules, scale: Math.floor(available / modules) }; });
    const chosen = variants[1].scale > variants[0].scale ? variants[1] : variants[0];
    if (chosen.scale < 3) throw new Error('Setup too large');
    return { image: await toDataURL(url, { scale: chosen.scale, margin: 4, errorCorrectionLevel: chosen.level, color: { dark: '#121a2f', light: '#ffffff' } }), width: chosen.modules * chosen.scale };
  };
  const { image, width } = await render(Math.floor(target.getBoundingClientRect().width));
  target.innerHTML = `<div class="stack">${emulators ? `<p class="test-data-tag">${strings.emulatorEvidence}</p>` : ''}<img class="qr-image" src="${image}" alt="${strings.setupQr}" width="${width}" height="${width}"><p>${strings.qrHint}</p><button type="button" class="plain" id="fullscreen-qr">${icon('qr')}${strings.showFullscreen}</button><a class="button secondary" href="${escape(url)}">${icon('qr')}${strings.openThisSetup}</a></div>`;
  const fullscreen = async (): Promise<void> => {
    const dialog = document.createElement('dialog'); dialog.className = 'qr-fullscreen'; dialog.setAttribute('aria-label', strings.setupQr);
    document.body.append(dialog); dialog.showModal();
    const { image, width } = await render(Math.floor(Math.min(dialog.clientWidth - 32, innerHeight - 180)));
    dialog.innerHTML = `<button type="button" class="plain" id="close-qr">${strings.close}</button><img class="qr-image" src="${image}" alt="${strings.setupQr}" width="${width}" height="${width}"><p>${strings.fullscreenQrHint}</p>`;
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    required('#close-qr', dialog).addEventListener('click', () => dialog.close());
  };
  required('#fullscreen-qr', target).addEventListener('click', () => { void fullscreen().catch(error => displayError(target, error, strings)); });
  if (setup.namespace === 'production') await fullscreen();
}
async function renderPractice(main: HTMLElement): Promise<void> {
  const credit = await preparePractice('credit');
  main.innerHTML = `${heading(ui.practiceTitle, ui.practiceIntro)}<ol class="practice-steps"><li>${ui.practiceStepBank}</li><li>${ui.practiceStepTeach}</li><li>${ui.practiceStepRead}</li></ol><p class="test-data-tag">${ui.practiceNotice}</p><div class="workspace"><form class="form" id="practice-form"><label>${ui.practiceBank}<select id="practice-bank">${practiceBanks.map(bank => `<option>${escape(bank)}</option>`).join('')}<option value="credit">${escape(credit.bankName)} · ${ui.moneyIn}</option></select></label>
    <div><small>${ui.practiceExample} · ${ui.practiceCurrency}</small><p id="practice-example" dir="auto">${ui.practiceAlert}</p></div><p class="muted">${ui.practiceShape}</p><button>${icon('practice')}${ui.createPractice}</button><div id="practice-status" aria-live="polite"></div></form><div id="practice-qr"></div></div>`;
  required('#practice-bank').addEventListener('change', () => {
    const bank = required<HTMLSelectElement>('#practice-bank').value;
    required('#practice-example').textContent = bank === 'credit' ? credit.anchors.map((anchor, index) => anchor + (['10', 'Kora', '100'][index] ?? '')).join('') : ui.practiceAlert.replace(practiceBanks[0], bank);
  });
  required<HTMLFormElement>('#practice-form').addEventListener('submit', event => {
    event.preventDefault();
    const target = required('#practice-status');
    const sessionId = createPracticeSession();
    const bank = required<HTMLSelectElement>('#practice-bank').value;
    const anchors = bank === 'credit' ? credit.anchors : practiceAnchors(bank);
    privateAlerts = [required('#practice-example').textContent!];
    privateValueCount = anchors.length - 1;
    void authenticated().then(async ({ client }) => {
      await client.createPractice(sessionId, anchors);
      const setup: ReaderSetup = { version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId, anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) };
      target.innerHTML = status(ui.practiceSaved, 'success');
      await drawQr(required('#practice-qr'), setup);
    }).catch(error => displayError(target, error));
  });
}
async function snapshotFromLibrary(hashes: readonly string[], languages: ReaderLanguage[]): Promise<ReaderSnapshot> {
  const { loadLibrarySnapshot } = await import('./data/library');
  const loaded = await loadLibrarySnapshot(firebase().client, { hashes: [...hashes], languages });
  return loaded.snapshot;
}
async function renderSetup(main: HTMLElement): Promise<void> {
  let setupLanguage: ReaderLanguage = 'en';
  main.innerHTML = `${heading(ui.setupTitle, ui.setupIntro)}<div class="workspace"><form class="form" id="setup-form"><section><h2 data-setup-copy="setupStepLanguage">${ui.setupStepLanguage}</h2><select id="reader-language" hidden aria-label="${ui.chooseLanguage}">${READER_LANGUAGES.map(language => `<option value="${language}">${languageNames[language]}</option>`).join('')}</select>
    <div class="language-tiles">${READER_LANGUAGES.map(language => `<button type="button" class="plain language-tile" data-reader-language="${language}" lang="${language}" aria-pressed="${language === 'en'}">${icon('speaker')}<span>${languageNames[language]}</span>${icon('check')}</button>`).join('')}</div><p data-setup-copy="englishIncluded">${ui.englishIncluded}</p><details><summary data-setup-copy="moreLanguages">${ui.moreLanguages}</summary><div class="language-options">${READER_LANGUAGES.map(language => `<label class="check-row"><input type="checkbox" name="language" value="${language}" ${language === 'en' ? 'checked disabled' : ''}>${languageNames[language]}</label>`).join('')}</div></details></section>
    <section><h2 data-setup-copy="setupStepTemplates">${ui.setupStepTemplates}</h2><div id="template-options"><p class="muted" data-setup-copy="noTemplates">${ui.noTemplates}</p></div><button type="button" id="refresh-setup" class="plain" aria-label="${ui.refresh}">${icon('refresh')}</button><button type="button" id="more-setup" class="plain" hidden>${icon('download')}<span data-setup-copy="moreTemplates">${ui.moreTemplates}</span></button></section>
    <button data-setup-copy="generateQr">${ui.generateQr}</button><div id="setup-status" aria-live="polite"></div></form><div id="setup-qr"></div></div>`;
  const browse = (append: boolean): void => {
    const selection = new Map([...document.querySelectorAll<HTMLInputElement>('input[name=template]')].map(input => [input.value, input.checked]));
    const refresh = required<HTMLButtonElement>('#refresh-setup'), more = required<HTMLButtonElement>('#more-setup');
    refresh.disabled = true; more.disabled = true;
    void fetchLibrary(append).then(() => {
      const ui = locale(setupLanguage).ui;
      required('#template-options').innerHTML = library.map(item => { const { active } = selectSenderPlans(item.template); const name = [...new Set(active.flatMap(binding => senderNames[binding.senderHash] ?? []))].join(', ') || ui.pending; return `<label class="check-row template-tile"><input type="checkbox" name="template" value="${escape(item.hash)}" ${(selection.get(item.hash) ?? !selection.has(item.hash)) ? 'checked' : ''}><span class="sender-seal" aria-hidden="true">${escape(Array.from(name)[0])}</span><bdi>${escape(name)}</bdi></label>`; }).join('') || `<p class="muted">${ui.noTemplates}</p>`;
      more.hidden = !libraryCursor;
    }).catch(error => displayError(required('#setup-status'), error, locale(setupLanguage).ui)).finally(() => { refresh.disabled = false; more.disabled = false; });
  };
  required('#refresh-setup').addEventListener('click', () => browse(false));
  required('#more-setup').addEventListener('click', () => browse(true));
  required('#reader-language').addEventListener('change', () => {
    const language = required<HTMLSelectElement>('#reader-language').value as ReaderLanguage;
    setupLanguage = language;
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-reader-language]')) button.setAttribute('aria-pressed', String(button.dataset.readerLanguage === language));
    const translated = locale(language).ui;
    main.lang = language;
    required('h1', main).textContent = translated.setupTitle;
    required('.page-heading p', main).textContent = translated.setupIntro;
    required('#refresh-setup').setAttribute('aria-label', translated.refresh);
    for (const element of document.querySelectorAll<HTMLElement>('[data-setup-copy]')) element.textContent = translated[element.dataset.setupCopy as keyof typeof translated];
    for (const input of document.querySelectorAll<HTMLInputElement>('input[name=language]')) {
      input.disabled = input.value === 'en' || input.value === language;
      if (input.disabled) input.checked = true;
    }
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-reader-language]')) button.addEventListener('click', () => {
    const language = button.dataset.readerLanguage as ReaderLanguage;
    required<HTMLSelectElement>('#reader-language').value = language;
    required('#reader-language').dispatchEvent(new Event('change'));
    speakSample(language);
  });
  required<HTMLFormElement>('#setup-form').addEventListener('submit', event => {
    event.preventDefault();
    const language = required<HTMLSelectElement>('#reader-language').value as ReaderLanguage;
    const ui = locale(language).ui;
    const languages = READER_LANGUAGES.filter(code => code === 'en' || code === language || [...document.querySelectorAll<HTMLInputElement>('input[name=language]:checked')].some(input => input.value === code));
    const hashes = [...document.querySelectorAll<HTMLInputElement>('input[name=template]:checked')].map(input => input.value);
    if (!hashes.length) { required('#setup-status').innerHTML = status(ui.noTemplates, 'warning'); return; }
    void snapshotFromLibrary(hashes, languages).then(snapshot => drawQr(required('#setup-qr'), { version: 'MARRA-SETUP-B', namespace: 'production', language, snapshot }))
      .catch(error => displayError(required('#setup-status'), error, ui));
  });
  browse(false);
}
export async function showDesk(app: HTMLElement): Promise<void> {
  const route = location.pathname;
  app.innerHTML = `${header(route)}<main id="main" class="desk-main"></main>${footer()}`;
  bindAccount();
  app.addEventListener('click', event => {
    const target = (event.target as Element).closest<HTMLButtonElement>('[data-sample-language],[data-copy-hash]');
    if (target?.dataset.sampleLanguage) speakSample(target.dataset.sampleLanguage as ReaderLanguage);
    if (target?.dataset.copyHash) void navigator.clipboard.writeText(target.dataset.copyHash).catch(error => displayError(target, error));
  });
  const main = required<HTMLElement>('#main');
  if (route === '/teacher') await renderTeacher(main);
  else if (route === '/proof') await renderProof(main);
  else if (route === '/practice') await renderPractice(main);
  else if (route === '/setup') await renderSetup(main);
  else await renderLibrary(main);
}
