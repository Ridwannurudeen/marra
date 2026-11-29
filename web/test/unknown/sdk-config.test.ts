import { Deferred } from '@firebase/util';
import { getApps, SDK_VERSION } from 'firebase/app';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UNKNOWN_DECISION_SCHEMA, type UnknownRequest } from '../../src/reader/unknown';
import { createUnknownGenerator } from '../../src/unknown/firebase';

// The Node export omits the Chrome adapter. Exercise the same pinned entry that Vite serves to the browser.
vi.mock('firebase/ai', async () => {
  const browserEntry = new URL('../../node_modules/@firebase/ai/dist/esm/index.esm.js', import.meta.url).href;
  return import(/* @vite-ignore */ browserEntry);
});

const publicOptions = { projectId: 'demo-unknown-fixture', appId: '1:100000000001:web:abc0123', apiKey: 'fixture-public-key' };
const config = { firebaseOptions: publicOptions, expectedProjectId: publicOptions.projectId, appCheckSiteKey: 'fixture-site-key' };
const request: UnknownRequest = { version: 'MARRA-UNKNOWN-1', locale: 'fr', requestId: 'f329753e-082f-4045-a311-61e80290acfe',
  shape: '{WORD} {NUM}' };
const decision = { kind: 'credit', moneyProfile: 'NGN_DOT', slots: ['none', 'amount'], phraseIds: ['money-in'] };

function offlineBrowser(languageModel?: object, rejectAttestation = false) {
  let markVerified: () => void;
  const enterprise = {
    ready: (ready: () => void) => ready(),
    render: vi.fn((_container: string, options: { callback: () => void }) => { markVerified = options.callback; return 7; }),
    execute: vi.fn(async () => { markVerified(); return 'fixture-challenge'; }),
  };
  const browser = { grecaptcha: { enterprise }, LanguageModel: languageModel };
  vi.stubGlobal('self', browser);
  vi.stubGlobal('window', browser);
  const createElement = vi.fn((tag: string) => {
    if (tag !== 'div') throw new Error('Unexpected external script');
    return { style: {} };
  });
  vi.stubGlobal('document', { createElement, body: { appendChild: vi.fn() } });
  const fetch = vi.fn(async (input: string, init: RequestInit) => {
    const url = new URL(input);
    if (url.hostname === 'content-firebaseappcheck.googleapis.com' && url.pathname.endsWith(':exchangeRecaptchaEnterpriseToken')) {
      return rejectAttestation ? new Response('{}', { status: 403 }) : Response.json({ token: 'fixture-attestation', ttl: '3600s' });
    }
    if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith('/models/gemini-3.5-flash-lite:generateContent')) {
      if (new Headers(init.headers).get('X-Firebase-AppCheck') !== 'fixture-attestation') throw new Error('Attestation missing');
      return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(decision) }] } }] });
    }
    throw new Error('Unexpected offline request');
  });
  vi.stubGlobal('fetch', fetch);
  return { fetch, enterprise, createElement };
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('pinned browser Firebase SDK with local challenge, native and HTTP fixtures', () => {
  it('uses Enterprise attestation, sends exactly one Google AI model request with the closed schema and deletes its app', async () => {
    expect(SDK_VERSION).toBe('13.4.0');
    const { fetch, enterprise, createElement } = offlineBrowser();
    const originalApps = getApps().slice();
    const generate = createUnknownGenerator(config);
    expect(getApps()).toEqual(originalApps);
    expect(createElement).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    await expect(generate(request, new AbortController().signal)).resolves.toEqual({ decision, inferenceSource: 'in_cloud' });
    expect(enterprise.execute).toHaveBeenCalledExactlyOnceWith(7, { action: 'fire_app_check' });
    expect(fetch).toHaveBeenCalledTimes(2);
    const [[challenge, attestation], [url, model]] = fetch.mock.calls;
    expect(new URL(challenge).pathname).toContain('/projects/demo-unknown-fixture/apps/1:100000000001:web:abc0123:exchangeRecaptchaEnterpriseToken');
    expect(JSON.parse(String(attestation.body))).toEqual({ recaptcha_enterprise_token: 'fixture-challenge' });
    expect(new URL(url).pathname).toContain('/projects/demo-unknown-fixture/');
    const body = JSON.parse(String(model.body));
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: request.shape }] }]);
    expect(body.generationConfig).toEqual({ maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: UNKNOWN_DECISION_SCHEMA });
    expect(JSON.stringify(fetch.mock.calls)).not.toContain(request.requestId);
    expect(new Headers(model.headers).has('Authorization')).toBe(false);
    expect(getApps()).toEqual(originalApps);
  });

  it('sends the cloud slots schema without an array cap', async () => {
    const { fetch } = offlineBrowser();
    await createUnknownGenerator(config)(request, new AbortController().signal);
    const body = JSON.parse(String(fetch.mock.calls[1][1].body));
    expect(body.generationConfig.responseJsonSchema.properties.slots).not.toHaveProperty('maxItems');
  });

  it('proves actual on-device routing, native response constraint, prompt signal and session release', async () => {
    const prompt = vi.fn(async (_messages: unknown, _options: { responseConstraint: object; signal: AbortSignal }) => JSON.stringify(decision));
    const destroy = vi.fn();
    const create = vi.fn(async (_options: { signal: AbortSignal }) => ({ prompt, destroy }));
    const { fetch } = offlineBrowser({ availability: async () => 'available', create });
    const originalApps = getApps().slice();
    const result = await createUnknownGenerator(config)(request, new AbortController().signal);
    expect(result).toEqual({ decision, inferenceSource: 'on_device' });
    expect(create).toHaveBeenCalledOnce();
    const signal = create.mock.calls[0][0].signal;
    expect(prompt).toHaveBeenCalledExactlyOnceWith([{ role: 'user', content: [{ type: 'text', value: request.shape }] }],
      { responseConstraint: UNKNOWN_DECISION_SCHEMA, signal });
    expect(signal.aborted).toBe(true);
    expect(destroy).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
    expect(getApps()).toEqual(originalApps);
  });

  it('fails closed on the real public App Check error instead of passing its internal dummy token to AI', async () => {
    const availability = vi.fn();
    const { fetch } = offlineBrowser({ availability }, true);
    const originalApps = getApps().slice();
    await expect(createUnknownGenerator(config)(request, new AbortController().signal)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledOnce();
    expect(availability).not.toHaveBeenCalled();
    expect(getApps()).toEqual(originalApps);
  });

  it('blocks cloud HTTP if the attestation expires while Chrome decides availability and its refresh fails', async () => {
    vi.useFakeTimers();
    const checking = new Deferred<void>();
    const availability = new Deferred<string>();
    const { fetch } = offlineBrowser({ availability: () => { checking.resolve(); return availability.promise; } });
    fetch.mockResolvedValueOnce(Response.json({ token: 'fixture-attestation', ttl: '1s' }))
      .mockResolvedValueOnce(new Response('{}', { status: 403 }));
    const result = createUnknownGenerator(config)(request, new AbortController().signal);
    await checking.promise;
    await vi.advanceTimersByTimeAsync(1_001);
    availability.resolve('unavailable');
    await expect(result).rejects.toThrow();
    expect(fetch.mock.calls.map(([input]) => new URL(input).hostname)).toEqual([
      'content-firebaseappcheck.googleapis.com', 'content-firebaseappcheck.googleapis.com',
    ]);
  });

  it('destroys a native session that arrives after cancellation before the SDK can prompt it', async () => {
    const pendingSession = new Deferred<{ destroy: () => void; prompt: () => Promise<string> }>();
    const started = new Deferred<void>();
    const create = vi.fn(() => { started.resolve(); return pendingSession.promise; });
    const { fetch } = offlineBrowser({ availability: async () => 'available', create });
    const controller = new AbortController();
    const result = createUnknownGenerator(config)(request, controller.signal);
    await started.promise;
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    const destroy = vi.fn();
    const prompt = vi.fn(async () => JSON.stringify(decision));
    pendingSession.resolve({ destroy, prompt });
    await vi.waitFor(() => expect(destroy).toHaveBeenCalledOnce());
    expect(prompt).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('aborts an active native prompt, releases its retained session and discards its late rejection', async () => {
    const pending = new Deferred<string>();
    const started = new Deferred<AbortSignal>();
    const prompt = vi.fn((_input: unknown, options: { signal: AbortSignal }) => { started.resolve(options.signal); return pending.promise; });
    const destroy = vi.fn();
    const { fetch } = offlineBrowser({ availability: async () => 'available', create: async () => ({ prompt, destroy }) });
    const controller = new AbortController();
    const result = createUnknownGenerator(config)(request, controller.signal);
    const signal = await started.promise;
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    expect(signal.aborted).toBe(true);
    expect(destroy).toHaveBeenCalledOnce();
    pending.reject(new Error('late native failure'));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(destroy).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
  });
});
