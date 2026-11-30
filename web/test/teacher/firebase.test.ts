import type { FirebaseApp } from 'firebase/app';
import { afterEach, describe, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({ getAI: vi.fn(), getGenerativeModel: vi.fn() }));
vi.mock('firebase/ai', () => ({ ...sdk, InferenceMode: { ONLY_ON_DEVICE: 'only_on_device' }, InferenceSource: { ON_DEVICE: 'on_device' } }));
import { createFirebaseTeacher, initializeTeacherDownload } from '../../src/teacher/firebase';
import { TEXT_OPTIONS } from '../../src/teacher/nano';
import { TeachingService } from '../../src/teacher/teaching';
const app = {} as FirebaseApp;
function browser(state = 'available') {
  const window = { LanguageModel: { availability: vi.fn().mockResolvedValue(state) }, top: {} };
  window.top = window;
  vi.stubGlobal('window', window);
  return window;
}
afterEach(() => {
  for (const [, options] of sdk.getGenerativeModel.mock.calls) {
    expect(options.mode).toBe('only_on_device');
    expect(options).not.toHaveProperty('inCloudParams');
  }
  vi.unstubAllGlobals(); vi.clearAllMocks(); vi.useRealTimers();
});
describe('pinned Firebase adapter', () => {
  it('makes zero model calls for pasted private text when the browser has no LanguageModel API', async () => {
    const host = { top: {} };
    host.top = host;
    vi.stubGlobal('window', host);
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockReturnValue({ generateContent });
    const service = new TeachingService(createFirebaseTeacher(app));
    await expect(service.extractPrivate('Private pasted alert: debit NGN 731.00')).rejects.toMatchObject({ reason: 'unavailable' });
    expect(sdk.getAI).not.toHaveBeenCalled();
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('stops before generation if LanguageModel disappears after the availability check', async () => {
    const host = { top: {} };
    host.top = host;
    const availability = vi.fn(async () => {
      vi.stubGlobal('window', host);
      return 'available';
    });
    vi.stubGlobal('window', { top: host, LanguageModel: { availability } });
    const page = window as unknown as { top: unknown };
    page.top = window;
    const initializeDeviceModel = vi.fn();
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockReturnValue({ initializeDeviceModel, generateContent });
    await expect(createFirebaseTeacher(app).complete('Private pasted alert', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(sdk.getGenerativeModel).toHaveBeenCalledOnce();
    expect(initializeDeviceModel).not.toHaveBeenCalled();
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('refuses a missing pinned adapter before initialization or generation', async () => {
    browser();
    const initializeDeviceModel = vi.fn();
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockReturnValue({ initializeDeviceModel, generateContent });
    await expect(createFirebaseTeacher(app).complete('private', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(initializeDeviceModel).not.toHaveBeenCalled();
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('refuses an adapter removed during initialization before SDK generation', async () => {
    browser();
    const generateContent = vi.fn();
    const model = { chromeAdapter: { mode: 'only_on_device' } as { mode: string } | undefined,
      initializeDeviceModel: async () => { model.chromeAdapter = undefined; }, generateContent };
    sdk.getGenerativeModel.mockReturnValue(model);
    await expect(createFirebaseTeacher(app).complete('private', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('joins an already downloading model with progress and no alert inference', async () => {
    const window = browser('downloading');
    const progress = vi.fn();
    const generateContent = vi.fn();
    const initializeDeviceModel = vi.fn(async (onProgress: (value: number) => void) => {
      onProgress(0.75);
      window.LanguageModel.availability.mockResolvedValue('available');
    });
    sdk.getGenerativeModel.mockReturnValue({ chromeAdapter: { mode: 'only_on_device' }, initializeDeviceModel, generateContent });
    await initializeTeacherDownload(app, progress);
    expect(initializeDeviceModel).toHaveBeenCalledOnce();
    expect(progress).toHaveBeenCalledWith(0.75);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('allows healthy download preparation beyond 120 seconds without inference or session replacement', async () => {
    vi.useFakeTimers();
    const window = browser('downloading');
    const signals: AbortSignal[] = [];
    const progress = vi.fn();
    let advance: ((value: number) => void) | undefined;
    let finish: (() => void) | undefined;
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockImplementation((_ai: unknown, options: { onDeviceParams: { createOptions: { signal: AbortSignal } } }) => {
      signals.push(options.onDeviceParams.createOptions.signal);
      return { chromeAdapter: { mode: 'only_on_device' }, generateContent,
        initializeDeviceModel: async (onProgress: (value: number) => void) => {
          advance = onProgress;
          await new Promise<void>(resolve => { finish = resolve; });
          window.LanguageModel.availability.mockResolvedValue('available');
        } };
    });
    const settled = vi.fn();
    const result = initializeTeacherDownload(app, progress).then(settled, settled);
    await vi.advanceTimersByTimeAsync(90_000);
    advance?.(0.5);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(settled).not.toHaveBeenCalled();
    expect(progress).toHaveBeenCalledWith(0.5);
    expect(signals).toHaveLength(1);
    expect(signals[0].aborted).toBe(false);
    finish?.();
    await vi.advanceTimersByTimeAsync(0);
    await result;
    expect(settled).toHaveBeenCalledWith(undefined);
    expect(signals[0].aborted).toBe(true);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it.each(['signal', 'pagehide'])('cancels preparation through %s, aborts the native session and mutes late progress', async source => {
    const window = browser('downloading');
    const page = new EventTarget();
    Object.assign(window, { addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page) });
    const controller = new AbortController();
    const progress = vi.fn();
    let nativeSignal: AbortSignal | undefined;
    let advance: ((value: number) => void) | undefined;
    let finish: (() => void) | undefined;
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockImplementation((_ai: unknown, options: { onDeviceParams: { createOptions: { signal: AbortSignal } } }) => {
      nativeSignal = options.onDeviceParams.createOptions.signal;
      return { chromeAdapter: { mode: 'only_on_device' }, generateContent,
        initializeDeviceModel: async (onProgress: (value: number) => void) => {
          advance = onProgress;
          await new Promise<void>(resolve => { finish = resolve; });
        } };
    });
    const result = initializeTeacherDownload(app, progress, controller.signal);
    const assertion = expect(result).rejects.toMatchObject({ reason: 'cancelled' });
    await vi.waitFor(() => expect(advance).toBeTypeOf('function'));
    advance?.(0.25);
    if (source === 'signal') controller.abort();
    else page.dispatchEvent(new Event('pagehide'));
    await assertion;
    expect(nativeSignal?.aborted).toBe(true);
    advance?.(0.75);
    finish?.();
    await Promise.resolve();
    expect(progress.mock.calls).toEqual([[0.25]]);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('reports native preparation errors as download failures without an inference retry', async () => {
    browser('downloadable');
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockReturnValue({ chromeAdapter: { mode: 'only_on_device' },
      initializeDeviceModel: async () => { throw new Error('Synthetic download failure'); }, generateContent });
    await expect(initializeTeacherDownload(app)).rejects.toMatchObject({ reason: 'download' });
    expect(sdk.getGenerativeModel).toHaveBeenCalledOnce();
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('does not start preparation after caller cancellation', async () => {
    browser('downloadable');
    const controller = new AbortController();
    controller.abort();
    await expect(initializeTeacherDownload(app, undefined, controller.signal)).rejects.toMatchObject({ reason: 'cancelled' });
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
  });
  it.each(['in_cloud', 'prefer_on_device', 'prefer_in_cloud'])('refuses a pinned adapter with incompatible mode %s', async mode => {
    browser();
    const initializeDeviceModel = vi.fn();
    const generateContent = vi.fn();
    sdk.getGenerativeModel.mockReturnValue({ chromeAdapter: { mode }, initializeDeviceModel, generateContent });
    await expect(createFirebaseTeacher(app).complete('private', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(initializeDeviceModel).not.toHaveBeenCalled();
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('never calls getAI/getGenerativeModel in a no-Nano browser', async () => {
    const window = { top: {} };
    window.top = window;
    vi.stubGlobal('window', window);
    await expect(createFirebaseTeacher(app).complete('private', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(sdk.getAI).not.toHaveBeenCalled();
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
  });
  it('passes only-device, text-only options and the response schema and destroys its native session', async () => {
    const window = browser();
    const destroy = vi.fn();
    const model = { initializeDeviceModel: vi.fn().mockResolvedValue(undefined), generateContent: vi.fn().mockResolvedValue({ response: { inferenceSource: 'on_device', text: () => '{}' } }), chromeAdapter: { mode: 'only_on_device', oldSession: { destroy } } };
    sdk.getGenerativeModel.mockImplementation((_ai: unknown, options: unknown) => {
      expect(window.LanguageModel.availability).toHaveBeenCalledWith(TEXT_OPTIONS);
      expect(options).toEqual({ mode: 'only_on_device', onDeviceParams: { createOptions: { ...TEXT_OPTIONS, signal: expect.any(AbortSignal) }, promptOptions: { responseConstraint: { type: 'object' } } } });
      return model;
    });
    const evidence = vi.fn();
    await createFirebaseTeacher(app, evidence).complete('private', { type: 'object' });
    expect(destroy).toHaveBeenCalledOnce();
    expect(evidence).toHaveBeenCalledWith({ job: 'teach', inferenceMode: 'only_on_device', inferenceSource: 'on_device', promptBytes: 7, outcome: 'accepted' });
    expect(JSON.stringify(evidence.mock.calls)).not.toContain('private');
  });
  it('discards an actual SDK in_cloud response before reading response text', async () => {
    browser();
    const text = vi.fn(() => 'private result');
    sdk.getGenerativeModel.mockReturnValue({ chromeAdapter: { mode: 'only_on_device' }, initializeDeviceModel: async () => {}, generateContent: async () => ({ response: { inferenceSource: 'in_cloud', text } }) });
    const evidence = vi.fn();
    await expect(createFirebaseTeacher(app, evidence).complete('private', {})).rejects.toMatchObject({ reason: 'source', inferenceSource: 'in_cloud' });
    expect(text).not.toHaveBeenCalled();
    expect(evidence).toHaveBeenCalledWith({ job: 'teach', inferenceMode: 'only_on_device', inferenceSource: 'in_cloud', promptBytes: 7, outcome: 'discarded' });
  });
  it('aborts the native download lifecycle even after the SDK clears downloadPromise', async () => {
    const window = browser('downloadable');
    const destroy = vi.fn();
    const adapter: { downloadPromise: Promise<{ destroy: typeof destroy }> | null; download: () => void } = {
      downloadPromise: null,
      download() {
        this.downloadPromise = Promise.resolve({ destroy }).finally(() => { this.downloadPromise = null; });
      },
    };
    let createSignal: AbortSignal | undefined;
    sdk.getGenerativeModel.mockImplementation((_ai: unknown, options: { onDeviceParams: { createOptions: { signal: AbortSignal } } }) => {
      createSignal = options.onDeviceParams.createOptions.signal;
      createSignal.addEventListener('abort', destroy, { once: true });
      return {
      chromeAdapter: { ...adapter, mode: 'only_on_device' },
      async initializeDeviceModel() {
        adapter.download();
        await adapter.downloadPromise;
        window.LanguageModel.availability.mockResolvedValue('available');
      },
      };
    });
    await initializeTeacherDownload(app);
    expect(adapter.downloadPromise).toBeNull();
    expect(createSignal?.aborted).toBe(true);
    expect(destroy).toHaveBeenCalledOnce();
  });
  it('aborts stalled native creation after timeout without prompting it', async () => {
    vi.useFakeTimers();
    browser();
    const destroy = vi.fn();
    const prompt = vi.fn();
    let createSignal: AbortSignal | undefined;
    let release: ((session: { destroy: typeof destroy }) => void) | undefined;
    const adapter = { mode: 'only_on_device', oldSession: undefined as { destroy: typeof destroy } | undefined,
      async createSession() {
        const session = await new Promise<{ destroy: typeof destroy }>((resolve, reject) => {
          release = resolve;
          createSignal!.addEventListener('abort', () => { destroy(); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
        });
        this.oldSession = session;
        return session;
      } };
    const first = { chromeAdapter: adapter, initializeDeviceModel: async () => {},
      async generateContent() { await adapter.createSession(); prompt(); return { response: { inferenceSource: 'on_device', text: () => '{}' } }; } };
    const second = { chromeAdapter: { mode: 'only_on_device' }, initializeDeviceModel: async () => {}, generateContent: async () => ({ response: { inferenceSource: 'on_device', text: () => '{}' } }) };
    sdk.getGenerativeModel.mockImplementationOnce((_ai: unknown, options: { onDeviceParams: { createOptions: { signal: AbortSignal } } }) => {
      createSignal = options.onDeviceParams.createOptions.signal;
      return first;
    }).mockReturnValueOnce(second);
    const result = createFirebaseTeacher(app).complete('private', {});
    await vi.advanceTimersByTimeAsync(60_000);
    await result;
    expect(createSignal?.aborted).toBe(true);
    release?.({ destroy });
    await vi.advanceTimersByTimeAsync(0);
    expect(destroy).toHaveBeenCalledOnce();
    expect(prompt).not.toHaveBeenCalled();
  });
});
