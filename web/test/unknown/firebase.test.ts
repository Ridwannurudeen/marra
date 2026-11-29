import { Deferred } from '@firebase/util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUnknownGenerator } from '../../src/unknown/firebase';
import { UNKNOWN_DECISION_SCHEMA, type UnknownRequest } from '../../src/reader/unknown';
import { TEXT_OPTIONS } from '../../src/teacher/nano';

const sdk = vi.hoisted(() => ({
  initializeApp: vi.fn(), deleteApp: vi.fn(), initializeAppCheck: vi.fn(), getToken: vi.fn(),
  getAI: vi.fn(), getGenerativeModel: vi.fn(), generateContent: vi.fn(),
  initializeDeviceModel: vi.fn(), countTokens: vi.fn(),
}));
vi.mock('firebase/app', () => ({ initializeApp: sdk.initializeApp, deleteApp: sdk.deleteApp }));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: sdk.initializeAppCheck, getToken: sdk.getToken,
  ReCaptchaEnterpriseProvider: class { constructor(readonly siteKey: string) {} },
}));
vi.mock('firebase/ai', () => ({
  getAI: sdk.getAI, getGenerativeModel: sdk.getGenerativeModel, GoogleAIBackend: class {},
  InferenceMode: { PREFER_ON_DEVICE: 'prefer_on_device' },
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
}));

const options = { projectId: 'demo-unknown-fixture', apiKey: 'fixture-public-key', appId: '1:100000000001:web:abc0123' };
const config = { firebaseOptions: options, expectedProjectId: options.projectId, appCheckSiteKey: 'fixture-site-key' };
const request: UnknownRequest = { version: 'MARRA-UNKNOWN-1', requestId: '02ac5ee4-7c65-4c12-9302-f7d727a3fa40',
  locale: 'ha', shape: '{CAPS} {NUM}' };
const decision = { kind: 'credit', moneyProfile: 'NGN_DOT', slots: ['none', 'amount'], phraseIds: ['money-in'] };
const app = { name: 'fixture' };
const appCheck = {};
const ai = {};
const model = { generateContent: sdk.generateContent, initializeDeviceModel: sdk.initializeDeviceModel, countTokens: sdk.countTokens };
function response(source: unknown = 'on_device', text = JSON.stringify(decision)) {
  return { response: { inferenceSource: source, text: vi.fn(() => text) } };
}

beforeEach(() => {
  sdk.initializeApp.mockReturnValue(app);
  sdk.deleteApp.mockResolvedValue(undefined);
  sdk.initializeAppCheck.mockReturnValue(appCheck);
  sdk.getToken.mockResolvedValue({ token: 'fixture-attestation' });
  sdk.getAI.mockReturnValue(ai);
  sdk.getGenerativeModel.mockReturnValue({ ...model, _apiSettings: { getAppCheckToken: vi.fn() } });
  sdk.generateContent.mockResolvedValue(response());
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('single-use unknown inference adapter', () => {
  it('does no SDK, storage or network work at construction, even with missing configuration', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const generate = createUnknownGenerator(undefined as unknown as typeof config);
    expect(typeof generate).toBe('function');
    for (const call of [fetch, sdk.initializeApp, sdk.initializeAppCheck, sdk.getToken, sdk.getAI,
      sdk.getGenerativeModel, sdk.generateContent]) expect(call).not.toHaveBeenCalled();
  });

  it.each([null, { ...request, raw: 'private' }, { ...request, shape: 'private' }, { ...request, shape: '{NUM}  {CAPS}' },
    { ...request, shape: Array(257).fill('{NUM}').join(' ') }, { ...request, requestId: 'invalid' },
    { ...request, locale: 'invalid' }, Object.assign({ ...request }, { [Symbol('extra')]: 'private' })])(
    'refuses an invalid handoff before initialization', async value => {
      const generate = createUnknownGenerator(config);
      await expect(generate(value as UnknownRequest, new AbortController().signal)).rejects.toThrow();
      await expect(generate(request, new AbortController().signal)).rejects.toThrow();
      expect(sdk.initializeApp).not.toHaveBeenCalled();
    });

  it.each([null, {}, { ...config, expectedProjectId: 'demo-another-project' }, { ...config, appCheckSiteKey: ' ' },
    { ...config, appCheckSiteKey: 'site?private' }, { ...config, debug: true },
    { ...config, firebaseOptions: { ...options, serviceAccount: 'fixture' } },
    { ...config, firebaseOptions: { ...options, apiKey: ' ' } }, { ...config, firebaseOptions: { ...options, appId: '' } },
    { ...config, firebaseOptions: { ...options, apiKey: 'key&other=1' } },
    { ...config, firebaseOptions: { ...options, appId: '1:100000000001:android:abc0123' } },
    { ...config, expectedProjectId: '../bad', firebaseOptions: { ...options, projectId: '../bad' } }])(
    'rejects unverified or unexpected configuration before initializing Firebase', async value => {
      const generate = createUnknownGenerator(value as typeof config);
      await expect(generate(request, new AbortController().signal)).rejects.toThrow();
      expect(sdk.initializeApp).not.toHaveBeenCalled();
      expect(sdk.getToken).not.toHaveBeenCalled();
    });

  it('rejects a pre-aborted operation and a configured App Check debug global before initialization', async () => {
    await expect(createUnknownGenerator(config)(request, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    vi.stubGlobal('FIREBASE_APPCHECK_DEBUG_TOKEN', true);
    await expect(createUnknownGenerator(config)(request, new AbortController().signal)).rejects.toThrow();
    expect(sdk.initializeApp).not.toHaveBeenCalled();
  });

  it.each(['on_device', 'in_cloud'])('submits only the validated shape once, preserves actual %s and checks schema length', async source => {
    const fullOptions = { ...options, authDomain: 'demo-unknown-fixture.firebaseapp.com' };
    const generate = createUnknownGenerator({ ...config, firebaseOptions: fullOptions });
    const approved = { ...request };
    const attestation = new Deferred<{ token: string }>();
    sdk.getToken.mockReturnValue(attestation.promise);
    sdk.generateContent.mockResolvedValue(response(source));
    const result = generate(approved, new AbortController().signal);
    expect(sdk.initializeApp).toHaveBeenCalledExactlyOnceWith(options, { name: expect.any(String), automaticDataCollectionEnabled: false });
    expect(sdk.initializeApp.mock.calls[0][1].name).not.toContain(request.requestId);
    expect(sdk.initializeAppCheck).toHaveBeenCalledExactlyOnceWith(app, { provider: expect.objectContaining({ siteKey: config.appCheckSiteKey }),
      isTokenAutoRefreshEnabled: false });
    expect(sdk.getToken).toHaveBeenCalledExactlyOnceWith(appCheck, false);
    expect(sdk.getAI).not.toHaveBeenCalled();
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
    approved.shape = 'private replacement';
    await expect(generate(request, new AbortController().signal)).rejects.toThrow();
    attestation.resolve({ token: 'fixture-attestation' });
    await expect(result).resolves.toEqual({ decision, inferenceSource: source });
    expect(sdk.getAI).toHaveBeenCalledExactlyOnceWith(app, { backend: expect.any(Object) });
    expect(sdk.getGenerativeModel).toHaveBeenCalledOnce();
    const [, params] = sdk.getGenerativeModel.mock.calls[0];
    const signal = params.onDeviceParams.createOptions.signal;
    expect(params).toEqual({
      mode: 'prefer_on_device', onDeviceParams: { createOptions: { ...TEXT_OPTIONS, signal },
        promptOptions: { responseConstraint: UNKNOWN_DECISION_SCHEMA, signal } },
      inCloudParams: { model: 'gemini-3.5-flash-lite', generationConfig: { maxOutputTokens: 2048, responseMimeType: 'application/json',
        responseJsonSchema: UNKNOWN_DECISION_SCHEMA } },
    });
    expect(params.onDeviceParams.promptOptions.responseConstraint).toBe(params.inCloudParams.generationConfig.responseJsonSchema);
    expect(sdk.generateContent).toHaveBeenCalledExactlyOnceWith(request.shape, { signal, timeout: 60_000 });
    expect(signal.aborted).toBe(true);
    expect(sdk.initializeDeviceModel).not.toHaveBeenCalled();
    expect(sdk.countTokens).not.toHaveBeenCalled();
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
    await expect(generate(request, new AbortController().signal)).rejects.toThrow();
  });

  it.each([undefined, { token: '' }, { token: ' ' }, { token: 12 }, new Error('attestation failed')])(
    'releases the app on failed public attestation before any model construction', async token => {
      if (token instanceof Error) sdk.getToken.mockRejectedValue(token);
      else sdk.getToken.mockResolvedValue(token);
      await expect(createUnknownGenerator(config)(request, new AbortController().signal)).rejects.toThrow();
      expect(sdk.getAI).not.toHaveBeenCalled();
      expect(sdk.generateContent).not.toHaveBeenCalled();
      expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
    });

  it.each(['prefer_on_device', 'UNKNOWN', 'IN_CLOUD', null])('refuses an unobserved source before reading model text', async source => {
    const result = response(source);
    sdk.generateContent.mockResolvedValue(result);
    await expect(createUnknownGenerator(config)(request, new AbortController().signal)).rejects.toThrow();
    expect(result.response.text).not.toHaveBeenCalled();
    expect(sdk.generateContent).toHaveBeenCalledOnce();
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
  });

  it('rejects an SDK model lacking the pinned App Check token hook before generation', async () => {
    sdk.getGenerativeModel.mockReturnValue(model);
    await expect(createUnknownGenerator(config)(request, new AbortController().signal)).rejects.toThrow();
    expect(sdk.generateContent).not.toHaveBeenCalled();
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
  });

  it.each(['not json', 'null', '[]', JSON.stringify({ ...decision, kind: 'otp' }), JSON.stringify({ ...decision, slots: ['none'] }),
    JSON.stringify({ ...decision, raw: 'untrusted' })])('rejects malformed or open model output without a second call', async text => {
    sdk.generateContent.mockResolvedValue(response('in_cloud', text));
    await expect(createUnknownGenerator(config)(request, new AbortController().signal)).rejects.toThrow();
    expect(sdk.generateContent).toHaveBeenCalledOnce();
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
  });

  it.each(['abort', 'timeout'])('ends during stalled attestation on %s and never initializes a late model', async cause => {
    vi.useFakeTimers();
    const attestation = new Deferred<{ token: string }>();
    sdk.getToken.mockReturnValue(attestation.promise);
    const controller = new AbortController();
    const result = createUnknownGenerator(config)(request, controller.signal);
    const rejected = expect(result).rejects.toMatchObject({ name: cause === 'abort' ? 'AbortError' : 'TimeoutError' });
    if (cause === 'abort') controller.abort();
    else await vi.advanceTimersByTimeAsync(60_000);
    await rejected;
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
    attestation.resolve({ token: 'late-fixture' });
    await vi.advanceTimersByTimeAsync(0);
    expect(sdk.getAI).not.toHaveBeenCalled();
    expect(sdk.generateContent).not.toHaveBeenCalled();
  });

  it('counts time spent in App Check toward the 60-second generation deadline and discards a late reply', async () => {
    vi.useFakeTimers();
    const attestation = new Deferred<{ token: string }>();
    const pending = new Deferred<ReturnType<typeof response>>();
    sdk.getToken.mockReturnValue(attestation.promise);
    sdk.generateContent.mockReturnValue(pending.promise);
    const result = createUnknownGenerator(config)(request, new AbortController().signal);
    const rejected = expect(result).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(55_000);
    attestation.resolve({ token: 'fixture' });
    await vi.advanceTimersByTimeAsync(4_999);
    const signal = sdk.generateContent.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await rejected;
    expect(signal.aborted).toBe(true);
    const late = response();
    pending.resolve(late);
    await vi.advanceTimersByTimeAsync(0);
    expect(late.response.text).not.toHaveBeenCalled();
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
  });

  it('checks the wall deadline before inference if a suspended tab resumes before its timeout callback', async () => {
    vi.useFakeTimers();
    const attestation = new Deferred<{ token: string }>();
    sdk.getToken.mockReturnValue(attestation.promise);
    const result = createUnknownGenerator(config)(request, new AbortController().signal);
    vi.setSystemTime(Date.now() + 60_001);
    attestation.resolve({ token: 'late' });
    await expect(result).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(sdk.getAI).not.toHaveBeenCalled();
    expect(sdk.generateContent).not.toHaveBeenCalled();
  });

  it('does not extend the deadline if app deletion stalls', async () => {
    vi.useFakeTimers();
    const deleting = new Deferred<void>();
    sdk.deleteApp.mockReturnValue(deleting.promise);
    const result = createUnknownGenerator(config)(request, new AbortController().signal);
    const rejected = expect(result).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(60_000);
    await rejected;
    expect(sdk.deleteApp).toHaveBeenCalledExactlyOnceWith(app);
    deleting.reject(new Error('late cleanup'));
    await vi.advanceTimersByTimeAsync(0);
  });
});
