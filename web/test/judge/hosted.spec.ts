import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, request as http, test, type APIRequestContext, type APIResponse, type ConsoleMessage, type Frame, type Page, type Request, type Route } from '@playwright/test';
import { cancelCorsDeclaration, consoleCounts, consumeCorsDeclaration, corsCredentials, corsUnsafeHeaders, dispatchJudgeRequest, enterpriseExchange, enterpriseProof, fetchCrossOriginJudgeRequest, fulfillJudgeResponse, judgeOrigins, judgeRequestOrigins, mergeCorsDeclaration, newJudgeReport, outsideHost, requestDecision, requiresCors, saveJudgeReport, type CorsDeclaration, type CorsRequest, type RawJudgeResponse, type StepId } from '../../scripts/hosting-judge-policy';

type Site = { target: string; headers: { regex: string; headers: { key: string; value: string }[] }[] };
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
// Only this fixed finding leaves a failed step; other step errors can quote URLs that carry the public API key.
const noEnterpriseExchange = 'No successful App Check Enterprise token exchange from the reader within 30 s';

function observePage() {
  Object.defineProperty(window, '__marraJudgeDocumentOrigin', { value: window.origin });
  const emit = Reflect.get(window, '__marraJudgeEvent') as (kind: string) => Promise<void>;
  document.addEventListener('securitypolicyviolation', () => { void emit('cspEvents'); });
  try {
    const declare = Reflect.get(window, '__marraJudgeCors') as (target: string, method: string, credentials: boolean, names: string[], mode: CorsDeclaration['mode']) => Promise<string>;
    const cancel = Reflect.get(window, '__marraJudgeCorsCancel') as (target: string, method: string, id: string) => Promise<void>;
    // Deletion only removes convenient globals; Playwright's controller and raw binding remain reachable in every frame.
    // Declarations are keyed per calling frame; no-cors exemptions require genuine request shapes and preserve upstream ACAO/ACAC.
    // A forged declaration therefore cannot loosen a check.
    Reflect.deleteProperty(window, '__marraJudgeCors');
    Reflect.deleteProperty(window, '__marraJudgeCorsCancel');
    const unsafeNames = (headers: Iterable<[string, string]>) => {
      const unsafe: string[] = [];
      for (const [name, value] of headers) {
        if (['accept', 'accept-language', 'content-language', 'content-type', 'range'].includes(name)) {
          const basic = value.length <= 128 && !/[\x00-\x08\x0a-\x1f\x7f"():<>?@[\]\\{}]/.test(value);
          if (basic && (name === 'accept' || (name.endsWith('language') && /^[A-Za-z0-9 *,.;=\-]*$/.test(value)) ||
              (name === 'content-type' && /^(application\/x-www-form-urlencoded|multipart\/form-data|text\/plain)(?:\s*;|$)/i.test(value)) ||
              (name === 'range' && /^bytes=[0-9]+-[0-9]*$/.test(value)))) continue;
        }
        unsafe.push(name);
      }
      return unsafe;
    };
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof window.Request ? input.url : String(input), location.href);
      if (url.origin === location.origin) return nativeFetch(input, init);
      const req = new window.Request(input, init);
      // Only header names and a query-free path leave the page. Credentials mode is meaningful even with an empty cookie jar.
      if (req.mode !== 'cors' && req.mode !== 'no-cors') return nativeFetch(req);
      const target = url.origin + url.pathname;
      const id = await declare(target, req.method, req.credentials === 'include', unsafeNames(req.headers.entries()), req.mode);
      try { return await nativeFetch(req); }
      finally { await cancel(target, req.method, id); }
    };
    // XHR declares withCredentials and its script-set headers the same way before a cross-origin send.
    const xhr = window.XMLHttpRequest.prototype;
    const nativeOpen = xhr.open, nativeHeader = xhr.setRequestHeader, nativeSend = xhr.send, nativeAbort = xhr.abort;
    const opened = new WeakMap<XMLHttpRequest, { url: URL; method: string; sync: boolean; headers: Map<string, string> }>();
    const forbidden = /^(?:accept-charset|accept-encoding|access-control-request-.*|connection|content-length|cookie2?|date|dnt|expect|host|keep-alive|origin|referer|set-cookie|te|trailer|transfer-encoding|upgrade|via|proxy-.*|sec-.*)$/;
    xhr.open = function (this: XMLHttpRequest, ...args: [string, string | URL, boolean?, (string | null)?, (string | null)?]) {
      Reflect.apply(nativeOpen, this, args);
      const method = ['DELETE', 'GET', 'HEAD', 'OPTIONS', 'POST', 'PUT'].includes(args[0].toUpperCase()) ? args[0].toUpperCase() : args[0];
      opened.set(this, { url: new URL(String(args[1]), location.href), method, sync: args.length > 2 && !args[2], headers: new Map() });
    } as XMLHttpRequest['open'];
    xhr.setRequestHeader = function (this: XMLHttpRequest, name: string, value: string) {
      nativeHeader.call(this, name, value);
      const state = opened.get(this), key = name.toLowerCase();
      if (state && !forbidden.test(key)) state.headers.set(key, state.headers.has(key) ? state.headers.get(key) + ', ' + value : value);
    };
    xhr.abort = function (this: XMLHttpRequest) {
      opened.delete(this);
      nativeAbort.call(this);
    };
    xhr.send = function (this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
      const state = opened.get(this);
      if (!state || state.url.origin === location.origin) return nativeSend.call(this, body);
      // A synchronous request cannot wait for its declaration.
      if (state.sync) { void emit('monitorErrors'); return nativeSend.call(this, body); }
      const headers = [...state.headers];
      if (!state.headers.has('content-type') && body instanceof Blob && body.type) headers.push(['content-type', body.type]);
      const target = state.url.origin + state.url.pathname;
      declare(target, state.method, this.withCredentials, unsafeNames(headers), 'cors').then(id => {
        const release = () => { void cancel(target, state.method, id); };
        // An abort or a reopen while the declaration was in flight cancels this send.
        if (opened.get(this) === state && this.readyState === XMLHttpRequest.OPENED) {
          this.addEventListener('loadend', release, { once: true });
          nativeSend.call(this, body);
        } else release();
      }, () => { void emit('monitorErrors'); });
    };
    for (const name of ['LanguageModel', 'Summarizer', 'Writer', 'Rewriter', 'Translator', 'LanguageDetector']) {
      const api = Reflect.get(window, name);
      if (api && typeof api.create === 'function')
        Object.defineProperty(api, 'create', { configurable: true, value: () => {
          void emit('nativeModelAttempts'); return Promise.reject(new Error('Judge walk forbids inference'));
        } });
    }
    if (!('speechSynthesis' in window)) return;
    const nativeSpeak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = utterance => {
      if (!utterance.voice?.localService) { void emit('nonLocalSpeech'); throw new Error('Judge walk requires a local voice'); }
      if (location.pathname === '/reader/practice') {
        const expected = ['Kite Practice Bank', 'Money came into your account.', 'twelve Nigerian nairas and fifty kobo'];
        const part = expected.indexOf(utterance.text);
        utterance.addEventListener('start', () => { void emit('speech-start'); }, { once: true });
        utterance.addEventListener('end', () => { void emit('speech-end-' + part); }, { once: true });
        utterance.addEventListener('error', () => { void emit('speech-error'); }, { once: true });
      }
      nativeSpeak(utterance);
    };
  } catch { void emit('monitorErrors'); }
}

test('signed-out judge walk with the deployed headers and native offline voice', async ({ page, context, request }) => {
  const output = process.env.JUDGE_REPORT!;
  const { reader, companion } = judgeOrigins(process.env.JUDGE_BASE_URL, process.env.JUDGE_COMPANION_URL);
  const local = process.env.MARRA_JUDGE_MODE === 'local';
  const report = newJudgeReport({ reader, companion, local });
  const config: { hosting: Site[] } = JSON.parse(readFileSync(process.env.MARRA_JUDGE_CONFIG!, 'utf8'));
  const counts = report.counts;
  const policies = new Map<string, string>();
  const completedSpeech = new Set<number>();
  let workerPolicy = '';
  let measuringPractice = false;
  let offline = false;
  const initiators = new WeakMap<Request, { origin: string; embedded?: Frame } | null>();
  function permittedInitiator(req: Request) {
    const previous = initiators.get(req);
    if (previous !== undefined) return previous;
    const worker = req.serviceWorker();
    const frames: string[] = [];
    let embedded: Frame | undefined;
    if (!worker) {
      try {
        const destination = req.frame(), sender = req.isNavigationRequest() ? destination.parentFrame() : destination;
        if (sender?.parentFrame()) embedded = sender;
        for (let frame: Frame | null = destination; frame; frame = frame.parentFrame()) frames.push(frame.url());
      } catch { frames.length = 0; }
    }
    const origin = judgeRequestOrigins(req.url(), worker?.url(), req.isNavigationRequest(), frames, reader, companion);
    if (!origin) {
      counts.outsidePolicy++;
      initiators.set(req, null);
      return null;
    }
    const { initiator, owner, top } = origin;
    // Chromium attributes the worker's initial script to the worker. The registering document's worker-src governs that request.
    const bootstrap = worker?.url() === req.url() && req.url() === reader + '/sw.js' && req.resourceType() === 'script';
    const sitePolicy = policies.get(owner) ?? "default-src 'none'";
    const documentPolicy = initiator === owner || top ? sitePolicy : null;
    const policy = worker && !bootstrap ? workerPolicy : documentPolicy;
    const kind = top ? 'navigation' : bootstrap ? 'worker' : req.resourceType();
    const result = requestDecision(req.url(), req.method(), kind, owner, companion, policy);
    const outside = outsideHost(req.url(), req.resourceType(), owner, policy);
    if (outside) counts.outsideConnectHosts++;
    if (result !== 'allow') counts[result]++;
    const admitted = !outside && result === 'allow' ? { origin: initiator, embedded } : null;
    initiators.set(req, admitted);
    return admitted;
  }
  context.on('request', permittedInitiator);
  context.on('requestfailed', req => {
    if ([reader, companion].includes(new URL(req.url()).origin)) counts.failedSameOrigin++;
  });
  context.on('response', res => {
    if (res.status() >= 400 && [reader, companion].includes(new URL(res.url()).origin)) counts.failedSameOrigin++;
  });
  function countConsole(message: ConsoleMessage) {
    const observed = consoleCounts(message.type(), message.text());
    counts.cspConsole += observed.cspConsole;
    counts.appCheckErrors += observed.appCheckErrors;
    counts.firebaseErrors += observed.firebaseErrors;
  }
  context.on('console', countConsole);
  // Worker console messages carry the worker's own CSP reports. A message seen twice still fails the walk.
  context.on('serviceworker', worker => worker.on('console', countConsole));
  context.on('weberror', () => counts.pageErrors++);
  const declarations = new Map<Frame, Map<string, ReturnType<typeof mergeCorsDeclaration>>>();
  function observeDeclarations(observed: Page) {
    observed.on('framenavigated', frame => declarations.delete(frame));
    observed.on('framedetached', frame => declarations.delete(frame));
  }
  for (const observed of context.pages()) observeDeclarations(observed);
  context.on('page', observeDeclarations);
  await context.exposeBinding('__marraJudgeCors', ({ frame }, target: string, method: string, credentials: boolean, names: string[], mode: CorsDeclaration['mode']) => {
    const key = method + ' ' + target, id = randomUUID();
    let pending = declarations.get(frame);
    if (!pending) { pending = new Map(); declarations.set(frame, pending); }
    // Each declaration covers one request; concurrent calls retain the strongest pending grants.
    pending.set(key, mergeCorsDeclaration(pending.get(key), { mode, credentials, unsafeHeaders: names }, id));
    return id;
  });
  await context.exposeBinding('__marraJudgeCorsCancel', ({ frame }, target: string, method: string, id: string) => {
    const pending = declarations.get(frame);
    if (pending) {
      cancelCorsDeclaration(pending, method + ' ' + target, id);
      if (!pending.size) declarations.delete(frame);
    }
  });
  await context.route('**/*', async route => {
    const req = route.request();
    const initiator = permittedInitiator(req);
    if (!initiator) return route.abort('blockedbyclient');
    if (initiator.embedded) {
      // A sandboxed HTTPS frame can have an opaque security origin despite its ordinary-looking URL.
      const effective = await initiator.embedded.evaluate(() => (window as Window & { __marraJudgeDocumentOrigin?: string }).__marraJudgeDocumentOrigin).catch(() => null);
      if (effective !== initiator.origin) {
        counts.outsidePolicy++;
        return route.abort('blockedbyclient');
      }
    }
    const url = new URL(req.url()), headers = await req.allHeaders();
    const sender = headers.origin ?? initiator.origin;
    const crossOrigin = url.origin !== sender;
    const frame = req.serviceWorker() ? undefined : req.frame(), pending = frame ? declarations.get(frame) : undefined;
    const declared = pending && ['fetch', 'xhr'].includes(req.resourceType()) ? consumeCorsDeclaration(pending, req.method() + ' ' + url.origin + url.pathname) : undefined;
    if (pending && !pending.size) declarations.delete(frame!);
    let cors: CorsRequest | undefined;
    if (crossOrigin && requiresCors(req.resourceType(), req.method(), headers, declared?.mode)) {
      if (!headers.origin || !URL.canParse(sender) || new URL(sender).origin !== sender) {
        counts.corsFailures++;
        return route.abort('blockedbyclient');
      }
      const names = [...new Set([...(declared?.unsafeHeaders ?? []), ...corsUnsafeHeaders(headers)])];
      // Uninstrumented requests are credentialed exactly when Chromium attached cookies to them.
      cors = { url: req.url(), origin: sender, method: req.method(), credentials: corsCredentials(declared?.credentials, headers), unsafeHeaders: names.sort() };
    }
    let separate: APIRequestContext | undefined;
    let status: number | undefined;
    const transport = {
      abort: (reason?: string) => route.abort(reason),
      fulfill: ({ response }: { response: APIResponse | RawJudgeResponse }) => fulfillJudgeResponse(route, response, crossOrigin && declared?.mode === 'no-cors' && !cors),
      fetch: async (options: Parameters<Route['fetch']>[0]) => {
        if (!crossOrigin) return route.fetch(options);
        // A fresh HTTP client carries only the credentials Chromium selected for this actual request.
        const res = await fetchCrossOriginJudgeRequest(req, headers, async () => separate = await http.newContext(), options, cors);
        status = res.status();
        return res;
      },
    };
    try {
      const error = await dispatchJudgeRequest(transport, offline, cors);
      if (error) counts[error]++;
      // No error means the response was delivered to the page with its genuine status.
      else if (status !== undefined && enterpriseExchange(req.url(), req.method(), status, initiator.origin, reader)) report.appCheck.enterpriseExchanges++;
    } finally { await separate?.dispose(); }
  });
  await context.routeWebSocket(/.*/, socket => {
    const policy = policies.get(reader) ?? "default-src 'none'";
    if (outsideHost(socket.url(), 'websocket', reader, policy)) counts.outsideConnectHosts++;
    const result = requestDecision(socket.url(), 'GET', 'websocket', reader, companion, policy);
    counts[result === 'allow' ? 'writeAttempts' : result]++;
    socket.close({ code: 1000, reason: 'Read-only walk' });
  });
  await context.exposeBinding('__marraJudgeEvent', (source, event: string) => {
    if (event === 'cspEvents' || event === 'monitorErrors' || event === 'nativeModelAttempts' || event === 'nonLocalSpeech') counts[event]++;
    if (!measuringPractice || source.frame !== page.mainFrame() || source.frame.url() !== reader + '/reader/practice') return;
    if (event === 'speech-start') report.speech.started++;
    if (event === 'speech-error') report.speech.errors++;
    if (event.startsWith('speech-end-')) {
      report.speech.ended++;
      const part = Number(event.slice('speech-end-'.length));
      completedSpeech.add(part);
      if (part === 2) report.speech.practiceAmountCompleted = true;
    }
  });
  await context.addInitScript(observePage);

  async function step(id: StepId, operation: () => Promise<void>) {
    const entry = report.steps.find(item => item.id === id)!;
    try {
      await test.step(id, operation);
      entry.result = 'pass';
    } catch (error) {
      entry.result = 'fail';
      throw new Error('Judge step failed: ' + id + (error instanceof Error && error.message === noEnterpriseExchange ? ': ' + noEnterpriseExchange : ''));
    } finally { saveJudgeReport(output, report); }
  }

  async function response(origin: string, path: string, expected = 200) {
    const res = await request.get(origin + path, { maxRedirects: 0, timeout: 12_000 });
    expect(res.status()).toBe(expected);
    return res;
  }

  async function headersAt(site: Site, origin: string, path: string) {
    const res = await response(origin, path);
    const headers = res.headers();
    const expected = new Map<string, string>();
    for (const block of site.headers) if (new RegExp(block.regex).test(path))
      for (const { key, value } of block.headers) expected.set(key.toLowerCase(), value);
    for (const name of ['content-security-policy', 'permissions-policy', 'referrer-policy', 'x-content-type-options'])
      expect(expected.has(name)).toBe(true);
    if (site.target === 'reader' || expected.get('content-security-policy')!.includes("; frame-ancestors 'none'")) {
      expect(expected.get('x-frame-options')).toBe('DENY');
      expect(headers['x-frame-options']).toBe('DENY');
    } else {
      expect(expected.has('x-frame-options')).toBe(false);
      expect(headers['x-frame-options']).toBeUndefined();
    }
    for (const [name, value] of expected) expect(headers[name] === value).toBe(true);
    return { bytes: await res.body(), headers };
  }

  try {
    await step('hosting', async () => {
      const readerSite = config.hosting.find(site => site.target === 'reader')!;
      const unknownSite = config.hosting.find(site => site.target === 'unknown')!;
      const home = await headersAt(readerSite, reader, '/');
      expect(home.headers['content-type']).toMatch(/^text\/html(?:\s*;|$)/i);
      for (const path of ['/teacher', '/reader/practice', '/reader/input', '/privacy']) {
        const direct = await headersAt(readerSite, reader, path);
        expect(direct.headers['content-type']).toBe(home.headers['content-type']);
        expect(direct.bytes.equals(home.bytes)).toBe(true);
      }
      const peer = await headersAt(unknownSite, companion, '/');
      const worker = await headersAt(readerSite, reader, '/sw.js');
      const csp = home.headers['content-security-policy'], child = peer.headers['content-security-policy'];
      expect(csp.split(';').map(part => part.trim()).filter(part => /^frame-ancestors(?:\s|$)/i.test(part))).toEqual(["frame-ancestors 'none'"]);
      expect(home.bytes.toString('utf8').includes('content="' + csp.split('; frame-ancestors ')[0] + '"')).toBe(true);
      // headersAt compared the companion policy with the generated configuration, inert or active.
      const ancestors = child.split(';').map(part => part.trim()).filter(part => /^frame-ancestors(?:\s|$)/i.test(part));
      if (ancestors[0] === "frame-ancestors 'none'") expect(ancestors).toEqual(["frame-ancestors 'none'"]);
      else {
        expect(new URL(reader).protocol).toBe('https:');
        expect(ancestors).toEqual(['frame-ancestors ' + reader]);
      }
      expect(peer.bytes.toString('utf8').includes('content="' + child.split('; frame-ancestors ')[0] + '"')).toBe(true);
      expect(worker.headers['content-security-policy']).toBe("default-src 'none'; connect-src 'self'");
      expect(worker.headers['cache-control']).toBe('no-cache');
      const script = home.bytes.toString('utf8').match(/<script\b[^>]*\bsrc="(\/assets\/[A-Za-z0-9_.-]+[.]js)"/)?.[1];
      expect(Boolean(script)).toBe(true);
      const asset = await headersAt(readerSite, reader, script!);
      expect(asset.headers['cache-control']).toContain('immutable');
      expect((await response(reader, '/manifest.webmanifest')).headers()['content-type']).toMatch(/manifest\+json|application\/json/);
      await response(reader, '/assets/missing-abcdefgh.js', 404);
      for (const path of ['/sw.js', '/teacher', '/index.html']) await response(companion, path, 404);
      policies.set(reader, csp); policies.set(companion, child); workerPolicy = worker.headers['content-security-policy'];
      report.buildSha256 = hash(worker.bytes); report.companionHtmlSha256 = hash(peer.bytes);
    });
    await step('cold-start', async () => {
      await page.goto(reader + '/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hear your money alerts');
      await expect(page.getByRole('link', { name: 'Try a practice alert' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Set up a reader' })).toBeVisible();
      const download = page.getByRole('link', { name: 'Download for Android', exact: true });
      await expect(download).toBeVisible();
      await expect(download).toHaveAttribute('href', 'https://github.com/Ridwannurudeen/marra/releases/download/v0.1.3/marra-v0.1.3-sideload.apk');
      expect(await download.getAttribute('target')).toBeNull();
      await expect(page.getByRole('link', { name: 'Release details and checksum' })).toHaveAttribute('href', 'https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.3');
      await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute('href', 'https://github.com/Ridwannurudeen/marra');
      await expect(page.getByRole('heading', { name: 'How it works', level: 2 })).toBeVisible();
      await expect(page.locator('.first-step-about ol > li')).toHaveCount(3);
    });
    await step('service-worker', async () => {
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(reader + '/sw.js');
      await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter(name => /^marra-shell-[a-f0-9]{16}$/.test(name)).length)).toBe(1);
    });
    await step('offline-practice', async () => {
      measuringPractice = true;
      offline = true;
      await context.setOffline(true);
      await page.getByRole('link', { name: 'Try a practice alert' }).click();
      await expect(page.getByText('Practice data', { exact: true })).toBeVisible();
      await expect(page.locator('.reader-amount')).toHaveText('₦12.50');
      await expect(page.locator('.reader-party')).toHaveText('Vezqari');
      await page.waitForLoadState('networkidle');
      const replay = page.locator('#replay');
      if (await replay.getAttribute('aria-label') !== 'Hear it again') await replay.click();
      await expect.poll(() => [0, 1, 2].every(index => completedSpeech.has(index)), { timeout: 55_000 }).toBe(true);
      await expect.poll(() => report.speech.ended).toBe(report.speech.started);
      expect(report.speech.ended).toBe(3);
      expect(report.speech.errors).toBe(0);
      await page.getByRole('button', { name: 'Proof', exact: true }).click();
      await expect(page.getByRole('dialog')).toContainText('Model calls here: 0');
      measuringPractice = false;
      expect(counts.modelRequests + counts.nativeModelAttempts).toBe(0);
    });
    await step('offline-reload', async () => {
      const reload = await page.reload();
      expect(reload?.fromServiceWorker()).toBe(true);
      expect(await page.evaluate(() => navigator.onLine)).toBe(false);
      await expect(page.locator('.reader-amount')).toHaveText('₦12.50');
      offline = false;
      await context.setOffline(false);
    });
    await step('desk', async () => {
      await page.goto(reader + '/teacher');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Teach an alert');
      await expect(page.locator('#sign-in')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect.poll(() => enterpriseProof(local, report.appCheck.enterpriseExchanges), { timeout: 30_000 }).toBe(true)
        .catch(() => { throw new Error(noEnterpriseExchange); });
    });
    await step('unknown-preview', async () => {
      await page.goto(reader + '/reader/input');
      await page.getByLabel('Alert', { exact: true }).fill('Notice 19.75 Virelcanary');
      await page.getByRole('button', { name: 'Open reading' }).click();
      await page.getByRole('button', { name: 'Review explanation' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('Explanations are unavailable until Marra passes its privacy and accuracy checks.');
      await expect(dialog).toContainText('Nothing sent.');
      const shape = await dialog.locator('pre').innerText();
      expect(/^(?:\{[A-Z_]+\})(?: \{[A-Z_]+\})*$/.test(shape)).toBe(true);
      expect(shape).not.toMatch(/19|Notice|Virelcanary/);
      await expect(dialog.locator('[data-unknown-approve]')).toHaveCount(0);
      await dialog.getByRole('button', { name: 'Close' }).click();
    });
    await step('clear-local-data', async () => {
      await page.goto(reader + '/privacy');
      await page.evaluate(() => { localStorage.setItem('marra-reduced-sound', 'true'); sessionStorage.setItem('marra-judge-check', 'fictional'); });
      await page.getByRole('button', { name: 'Clear local data', exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Clear local data', exact: true }).click();
      await expect(page).toHaveURL(reader + '/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hear your money alerts');
      expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length,
        (await caches.keys()).filter(key => key.startsWith('marra-knowledge-')).length, (await indexedDB.databases()).length])).toEqual([0, 0, 0, 0]);
    });
    await step('network', async () => {
      await page.waitForLoadState('networkidle');
      await page.close();
      expect(Object.values(counts).every(value => value === 0)).toBe(true);
    });
    report.result = 'pass';
  } catch (error) {
    report.result = 'fail'; throw error;
  } finally {
    report.finishedUtc = new Date().toISOString();
    saveJudgeReport(output, report);
  }
});
