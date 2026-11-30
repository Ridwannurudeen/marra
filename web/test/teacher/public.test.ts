import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildStructure, emptyFields, skeletonHash } from '../../../engine/ts/src/index';
import { PUBLIC_SAMPLE_SETS } from '../../src/data/public-samples';
import { createPublicTeacher, type PublicTeachingCall, type PublicTeachingOrigin } from '../../src/teacher/public';
import { preparePublicLibraryContribution } from '../../src/teacher/contribution';
import { TEXT_OPTIONS, UNKNOWN_CLOUD_MODEL } from '../../src/text-model-options';

const sdk = vi.hoisted(() => ({
  initializeApp: vi.fn(), deleteApp: vi.fn(), initializeAppCheck: vi.fn(), getToken: vi.fn(),
  getAI: vi.fn(), getGenerativeModel: vi.fn(), generateContent: vi.fn(),
}));
vi.mock('firebase/app', () => ({ initializeApp: sdk.initializeApp, deleteApp: sdk.deleteApp }));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: sdk.initializeAppCheck, getToken: sdk.getToken,
  ReCaptchaEnterpriseProvider: class { constructor(readonly siteKey: string) {} },
}));
vi.mock('firebase/ai', () => ({
  getAI: sdk.getAI, getGenerativeModel: sdk.getGenerativeModel, GoogleAIBackend: class {},
  InferenceMode: { PREFER_IN_CLOUD: 'prefer_in_cloud' },
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
}));

const options = { projectId: 'demo-public-teaching', apiKey: 'invented-public-key', appId: '1:100000000003:web:abc0432' };
const config = { firebaseOptions: options, expectedProjectId: options.projectId, appCheckSiteKey: 'invented-site-key' };
const app = { name: 'public-teaching-test' };
const appCheck = {};
let source: PublicTeachingOrigin;

function answer(prompt: string) {
  let value: unknown;
  if (prompt.startsWith('Classify')) value = { allowed: true };
  else if (prompt.startsWith('Extract')) {
    const text = JSON.parse(prompt.split('\nAlert: ')[1]) as string;
    const match = /reference: (\S+) \| (credit|debit) alert \| amount: NGN ([\d,.]+) \| (?:from|to) (\S+) \| balance: NGN ([\d,.]+)$/.exec(text);
    if (!match) throw new Error('Unexpected public alert');
    const fields = { ...emptyFields(match[2] as 'credit' | 'debit'), amount: match[3], currency: 'NGN',
      counterparty: match[4], balance: match[5], reference: match[1] };
    value = { fields, unsupportedComposite: false, moneyProfile: 'NGN_DOT' };
  } else throw new Error('Unexpected teaching fallback');
  return { response: { inferenceSource: source, text: () => JSON.stringify(value) } };
}

function labelled(prompt: string) {
  const reply = answer(prompt);
  if (!prompt.startsWith('Extract') || !prompt.includes('ZVQ-164')) return reply;
  const value = JSON.parse(reply.response.text()) as { fields: { other: string[] | null } };
  value.fields.other = ['credit alert'];
  return { response: { inferenceSource: source, text: () => JSON.stringify(value) } };
}

beforeEach(() => {
  source = 'on_device';
  sdk.initializeApp.mockReturnValue(app);
  sdk.deleteApp.mockResolvedValue(undefined);
  sdk.initializeAppCheck.mockReturnValue(appCheck);
  sdk.getToken.mockResolvedValue({ token: 'invented-attestation' });
  sdk.getAI.mockReturnValue({});
  sdk.getGenerativeModel.mockImplementation(() => ({
    generateContent: sdk.generateContent, _apiSettings: { getAppCheckToken: vi.fn() },
  }));
  sdk.generateContent.mockImplementation(async (prompt: string) => answer(prompt));
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('checked-in public teaching', () => {
  it('freezes eight distinct invented and vetted alerts, four for each direction', () => {
    expect(PUBLIC_SAMPLE_SETS).toHaveLength(2);
    expect(Object.isFrozen(PUBLIC_SAMPLE_SETS)).toBe(true);
    for (const set of PUBLIC_SAMPLE_SETS) {
      expect(set.bankName).toBe('Zunvella Bank');
      expect(Object.isFrozen(set)).toBe(true);
      expect(Object.isFrozen(set.samples)).toBe(true);
      expect(new Set(set.samples.map(sample => sample.text)).size).toBe(4);
      for (const sample of set.samples) {
        expect(sample).toMatchObject({ public: true, invented: true, vetted: true });
        expect(Object.isFrozen(sample)).toBe(true);
        expect(sample.text).toContain(`| ${set.direction} alert | amount: NGN `);
      }
      expect(buildStructure(set.samples.map(sample => sample.text), [set.bankName]).samples).toHaveLength(4);
    }
  });

  it.each(['on_device', 'in_cloud'] as const)('uses the same engine pipeline and records actual %s per call without a device API', async origin => {
    source = origin;
    vi.stubGlobal('window', {});
    const calls: PublicTeachingCall[] = [];
    const teacher = createPublicTeacher(config, call => calls.push(call));
    expect(sdk.initializeApp).not.toHaveBeenCalled();
    const set = PUBLIC_SAMPLE_SETS[0];
    const result = await teacher.prepare(set.id);
    expect(result.inferenceSource).toBe(origin);
    expect(result.prepared.typing.direction).toBe('credit');
    expect(result.prepared).toMatchObject({ source: 'paste', observedSource: false });
    expect(result.prepared.hash).toBe(await skeletonHash(buildStructure(set.samples.map(sample => sample.text), [set.bankName]).anchors));
    expect(result.commitDisclosure.hash).toBe(result.prepared.hash);
    expect(calls).toHaveLength(5);
    expect(result.calls).toEqual(calls);
    expect(calls.map(call => call.inferenceSource)).toEqual(Array(5).fill(origin));
    expect(calls.map(call => call.prompt)).toEqual(sdk.generateContent.mock.calls.map(([prompt]) => prompt));
    expect(calls[0].prompt).toContain(JSON.stringify(set.samples.map(sample => sample.text)));
    for (const call of calls.slice(1)) expect(set.samples.some(sample => call.prompt.endsWith(JSON.stringify(sample.text)))).toBe(true);
    expect(sdk.deleteApp).toHaveBeenCalledTimes(5);
  });

  it('also derives a debit template and keeps mixed source evidence honest', async () => {
    let count = 0;
    sdk.generateContent.mockImplementation(async (prompt: string) => {
      source = count++ % 2 === 0 ? 'on_device' : 'in_cloud';
      return answer(prompt);
    });
    const result = await createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[1].id);
    expect(result.prepared.typing.direction).toBe('debit');
    expect(result.inferenceSource).toBe('in_cloud');
    expect(new Set(result.calls.map(call => call.inferenceSource))).toEqual(new Set(['on_device', 'in_cloud']));
  });

  it.each(['on_device', 'in_cloud'] as const)('shares a checked-in draft with public-library provenance and observed %s engine', async origin => {
    source = origin;
    const client = {
      inspectContribution: vi.fn(async () => ({ parent: null, teacher: null })),
      commitTemplate: vi.fn(async () => ({ parent: null, teacher: null })),
      castTypeVote: vi.fn(async () => ({ parent: null, teacher: null })),
    };
    const contribution = await preparePublicLibraryContribution(client, createPublicTeacher(config), 'zunvella-credit');
    expect(client.commitTemplate).not.toHaveBeenCalled();
    expect(contribution.inferenceSource).toBe(origin);
    await contribution.commit();
    expect(client.commitTemplate).toHaveBeenCalledWith(expect.objectContaining({
      source: 'public-library', sampleSetId: 'zunvella-credit', inferenceSource: origin, onDeviceAudit: false,
      hash: contribution.prepared.hash, anchors: contribution.prepared.anchors,
    }));
  });

  it('asks for a fresh draft when the cloud copies the public "credit alert" label into other, recording every call', async () => {
    source = 'in_cloud';
    let asked = 0;
    sdk.generateContent.mockImplementation(async (prompt: string) => asked++ < 5 ? labelled(prompt) : answer(prompt));
    const calls: PublicTeachingCall[] = [];
    const client = {
      inspectContribution: vi.fn(async () => ({ parent: null, teacher: null })),
      commitTemplate: vi.fn(async () => ({ parent: null, teacher: null })),
      castTypeVote: vi.fn(async () => ({ parent: null, teacher: null })),
    };
    const contribution = await preparePublicLibraryContribution(client, createPublicTeacher(config, call => calls.push(call)), 'zunvella-credit');
    expect(contribution.inferenceSource).toBe('in_cloud');
    expect(contribution.prepared.typing.slots).toEqual(['reference', 'amount', 'counterparty', 'balance']);
    expect(calls).toHaveLength(10);
    expect(calls.map(call => call.inferenceSource)).toEqual(Array(10).fill('in_cloud'));
    expect(calls.map(call => call.prompt)).toEqual(sdk.generateContent.mock.calls.map(([prompt]) => prompt));
    expect(calls.slice(5).map(call => call.prompt)).toEqual(calls.slice(0, 5).map(call => call.prompt));
  });

  it('stops after three drafts and reports the ENGINE copied-value veto', async () => {
    sdk.generateContent.mockImplementation(async (prompt: string) => labelled(prompt));
    const calls: PublicTeachingCall[] = [];
    await expect(createPublicTeacher(config, call => calls.push(call)).prepare('zunvella-credit'))
      .rejects.toMatchObject({ reason: 'response', stage: 'ENGINE', validationCheck: 'copied-value' });
    expect(calls).toHaveLength(15);
  });

  it.each([
    'Private pasted alert: account XX7821 debit NGN 9,876.54',
    '', 'not-a-library-id', { id: 'zunvella-credit', text: 'Private pasted alert' },
    { sampleSetId: 'zunvella-credit', samples: ['Private pasted alert'] },
  ])('rejects pasted text and forged selections before creating a model', async selection => {
    await expect(createPublicTeacher(config).prepare(selection as string)).rejects.toMatchObject({ validationCheck: 'public-library-id' });
    expect(sdk.initializeApp).not.toHaveBeenCalled();
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
    expect(sdk.generateContent).not.toHaveBeenCalled();
  });

  it('pins the hybrid mode, cloud model, shared schema, and strict public App Check reader', async () => {
    const result = await createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[0].id);
    expect(sdk.initializeApp).toHaveBeenCalledWith(options, { name: expect.any(String), automaticDataCollectionEnabled: false });
    expect(sdk.initializeAppCheck).toHaveBeenCalledWith(app, { provider: expect.objectContaining({ siteKey: config.appCheckSiteKey }), isTokenAutoRefreshEnabled: false });
    expect(sdk.getToken).toHaveBeenCalledWith(appCheck, false);
    for (const [, params] of sdk.getGenerativeModel.mock.calls) {
      expect(params.mode).toBe('prefer_in_cloud');
      expect(params.onDeviceParams.createOptions).toMatchObject(TEXT_OPTIONS);
      expect(params.inCloudParams.model).toBe(UNKNOWN_CLOUD_MODEL);
      expect(params.inCloudParams.generationConfig.responseJsonSchema).toBe(params.onDeviceParams.promptOptions.responseConstraint);
      expect(params.inCloudParams.generationConfig.responseMimeType).toBe('application/json');
    }
    expect(result.calls).toHaveLength(sdk.generateContent.mock.calls.length);
    const model = sdk.getGenerativeModel.mock.results[0].value as { _apiSettings: { getAppCheckToken: () => Promise<{ token: string }> } };
    sdk.getToken.mockRejectedValueOnce(new Error('Attestation expired'));
    await expect(model._apiSettings.getAppCheckToken()).rejects.toThrow();
  });

  it.each([undefined, { token: '' }, { token: ' ' }])('rejects missing attestation before model construction', async token => {
    sdk.getToken.mockResolvedValue(token);
    await expect(createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[0].id)).rejects.toThrow();
    expect(sdk.generateContent).not.toHaveBeenCalled();
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
    expect(sdk.deleteApp).toHaveBeenCalledOnce();
  });

  it('rejects debug App Check and unexpected configuration fields before initialization', async () => {
    await expect(createPublicTeacher({ ...config, extra: 'private' } as typeof config).prepare(PUBLIC_SAMPLE_SETS[0].id)).rejects.toThrow();
    vi.stubGlobal('FIREBASE_APPCHECK_DEBUG_TOKEN', true);
    await expect(createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[0].id)).rejects.toThrow();
    expect(sdk.initializeApp).not.toHaveBeenCalled();
    expect(sdk.generateContent).not.toHaveBeenCalled();
  });

  it('records the exact request with an unconfirmed source when generation fails', async () => {
    const calls: PublicTeachingCall[] = [];
    sdk.generateContent.mockRejectedValueOnce(new Error('Request failed'));
    await expect(createPublicTeacher(config, call => calls.push(call)).prepare(PUBLIC_SAMPLE_SETS[0].id)).rejects.toThrow();
    expect(calls).toEqual([{ prompt: sdk.generateContent.mock.calls[0][0], inferenceSource: null }]);
    expect(sdk.deleteApp).toHaveBeenCalledOnce();
  });

  it('rejects unrecognized response sources before using response text', async () => {
    const text = vi.fn();
    sdk.generateContent.mockResolvedValueOnce({ response: { inferenceSource: 'prefer_on_device', text } });
    await expect(createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[0].id)).rejects.toMatchObject({ reason: 'source' });
    expect(text).not.toHaveBeenCalled();
    expect(sdk.generateContent).toHaveBeenCalledOnce();
  });

  it('destroys each native session and aborts the createOptions signal without a promptOptions signal', async () => {
    const destroy = vi.fn();
    const adapters: { oldSession?: { destroy(): void } }[] = [];
    sdk.getGenerativeModel.mockImplementation(() => {
      const adapter = { mode: 'prefer_in_cloud', oldSession: undefined as { destroy(): void } | undefined,
        async createSession() { adapter.oldSession = { destroy }; return adapter.oldSession; } };
      adapters.push(adapter);
      return {
        _apiSettings: { getAppCheckToken: vi.fn() }, chromeAdapter: adapter,
        async generateContent(prompt: string) { await adapter.createSession(); return answer(prompt); },
      };
    });
    const result = await createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[0].id);
    expect(destroy).toHaveBeenCalledTimes(result.calls.length);
    expect(adapters.every(adapter => adapter.oldSession === undefined)).toBe(true);
    for (const [, params] of sdk.getGenerativeModel.mock.calls) {
      const signal = params.onDeviceParams.createOptions.signal as AbortSignal;
      expect(signal).toBeInstanceOf(AbortSignal);
      expect(params.onDeviceParams.promptOptions).not.toHaveProperty('signal');
      expect(signal.aborted).toBe(true);
    }
  });

  it('cancels stalled attestation and never starts a late model', async () => {
    let resolve!: (value: { token: string }) => void;
    sdk.getToken.mockReturnValue(new Promise<{ token: string }>(done => { resolve = done; }));
    const controller = new AbortController();
    const result = createPublicTeacher(config).prepare(PUBLIC_SAMPLE_SETS[0].id, controller.signal);
    const rejected = expect(result).rejects.toMatchObject({ reason: 'cancelled' });
    await vi.waitFor(() => expect(sdk.getToken).toHaveBeenCalledOnce());
    controller.abort();
    await rejected;
    resolve({ token: 'late-invented-attestation' });
    await vi.waitFor(() => expect(sdk.deleteApp).toHaveBeenCalledOnce());
    expect(sdk.getGenerativeModel).not.toHaveBeenCalled();
    expect(sdk.generateContent).not.toHaveBeenCalled();
  });
});
