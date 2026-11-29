import { deleteApp, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource, type GenerativeModel } from 'firebase/ai';
import { closedUnknownRecord, UNKNOWN_DECISION_SCHEMA, validateUnknownDecision, validateUnknownRequest } from './wire';
import type { UnknownDecision, UnknownOrigin, UnknownRequest } from './wire';
import { TEXT_OPTIONS, UNKNOWN_CLOUD_MODEL } from '../text-model-options';

export interface UnknownFirebaseConfig {
  readonly firebaseOptions: FirebaseOptions;
  readonly expectedProjectId: string;
  readonly appCheckSiteKey: string;
}

const configKeys = ['firebaseOptions', 'expectedProjectId', 'appCheckSiteKey'];
const publicKeys = new Set(['projectId', 'apiKey', 'appId', 'authDomain', 'databaseURL', 'storageBucket', 'messagingSenderId', 'measurementId']);
const publicIdentifier = /^[A-Za-z0-9_-]+$/;
const timeout = 60_000;

function checkConfig(config: UnknownFirebaseConfig) {
  if (!closedUnknownRecord(config, configKeys)) throw new Error('Invalid unknown-alert configuration');
  const { expectedProjectId, firebaseOptions, appCheckSiteKey } = config;
  if (!firebaseOptions || typeof firebaseOptions !== 'object' ||
      Reflect.ownKeys(firebaseOptions).some(key => typeof key !== 'string' || !publicKeys.has(key)) ||
      !['projectId', 'apiKey', 'appId'].every(key => Object.hasOwn(firebaseOptions, key))) throw new Error('Invalid unknown-alert configuration');
  const { projectId, apiKey, appId } = firebaseOptions;
  if (typeof projectId !== 'string' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) || projectId !== expectedProjectId ||
      typeof appId !== 'string' || !/^1:[0-9]+:web:[A-Za-z0-9_-]+$/.test(appId) ||
      typeof apiKey !== 'string' || !publicIdentifier.test(apiKey) ||
      typeof appCheckSiteKey !== 'string' || !publicIdentifier.test(appCheckSiteKey)) throw new Error('Invalid unknown-alert configuration');
  // Firebase takes its debug path ahead of the Enterprise provider if the page enables it.
  if ('FIREBASE_APPCHECK_DEBUG_TOKEN' in globalThis) throw new Error('Enterprise App Check required');
  return { options: { projectId, apiKey, appId }, appCheckSiteKey };
}

interface NativeSession { destroy(): void }
interface PinnedChromeAdapter {
  mode: string;
  oldSession?: NativeSession;
  createSession(): Promise<NativeSession>;
}
type ReadAttestation = () => Promise<{ token: string }>;
interface PinnedModel {
  _apiSettings?: { getAppCheckToken?: ReadAttestation };
  chromeAdapter?: PinnedChromeAdapter;
}

function guardModel(model: GenerativeModel, readAttestation: ReadAttestation, checkActive: () => void): (() => void) | undefined {
  const { _apiSettings, chromeAdapter: adapter } = model as unknown as PinnedModel;
  if (typeof _apiSettings?.getAppCheckToken !== 'function') throw new Error('App Check unavailable on model');
  // A token can expire during Chrome availability. Its public reader rejects a failed refresh before the cloud fetch.
  _apiSettings.getAppCheckToken = readAttestation;
  // The 13.4.0 browser SDK keeps each generated session in oldSession and has no public model teardown.
  if (!adapter) return;
  if (adapter.mode !== InferenceMode.PREFER_ON_DEVICE || typeof adapter.createSession !== 'function') throw new Error('Unsupported native adapter');
  const release = () => {
    const session = adapter.oldSession;
    adapter.oldSession = undefined;
    session?.destroy();
  };
  const createSession = adapter.createSession.bind(adapter);
  adapter.createSession = async () => {
    checkActive();
    const session = await createSession();
    try { checkActive(); }
    catch (error) { release(); throw error; }
    return session;
  };
  return release;
}

export function createUnknownGenerator(config: UnknownFirebaseConfig) {
  let used = false;
  return async (request: UnknownRequest, signal: AbortSignal): Promise<{ decision: UnknownDecision; inferenceSource: UnknownOrigin }> => {
    if (used) throw new Error('Unknown-alert generator already used');
    used = true;
    const { shape } = validateUnknownRequest(request);
    const { options, appCheckSiteKey } = checkConfig(config);
    if (signal.aborted) throw new DOMException('Unknown-alert request cancelled', 'AbortError');

    const controller = new AbortController();
    const active = controller.signal;
    const deadline = Date.now() + timeout;
    const cancel = () => controller.abort(new DOMException('Unknown-alert request cancelled', 'AbortError'));
    const expire = () => controller.abort(new DOMException('Unknown-alert request timed out', 'TimeoutError'));
    const checkActive = () => {
      if (Date.now() >= deadline) expire();
      active.throwIfAborted();
    };
    const stopped = new Promise<never>((_, reject) => {
      active.addEventListener('abort', () => reject(active.reason), { once: true });
    });
    const timer = setTimeout(expire, timeout);
    signal.addEventListener('abort', cancel, { once: true });
    let app: FirebaseApp | undefined;
    let releaseSession: (() => void) | undefined;
    try {
      const run = async () => {
        app = initializeApp(options, { name: `marra-unknown-${crypto.randomUUID()}`, automaticDataCollectionEnabled: false });
        const check = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey), isTokenAutoRefreshEnabled: false });
        // The public API rejects attestation failures. The SDK's internal interop API can return a dummy token.
        const readAttestation = async () => {
          checkActive();
          const attestation = await getToken(check, false);
          checkActive();
          if (typeof attestation?.token !== 'string' || !attestation.token.trim()) throw new Error('App Check required');
          return attestation;
        };
        await readAttestation();
        checkActive();
        const ai = getAI(app, { backend: new GoogleAIBackend() });
        // The pinned SDK passes promptOptions directly to Chrome, separately from the cloud request signal.
        const promptOptions = { responseConstraint: UNKNOWN_DECISION_SCHEMA, signal: active };
        const model = getGenerativeModel(ai, {
          mode: InferenceMode.PREFER_ON_DEVICE,
          onDeviceParams: { createOptions: { ...TEXT_OPTIONS, signal: active }, promptOptions },
          inCloudParams: { model: UNKNOWN_CLOUD_MODEL, generationConfig: {
            maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: UNKNOWN_DECISION_SCHEMA,
          } },
        });
        releaseSession = guardModel(model, readAttestation, checkActive);
        const { response } = await model.generateContent(shape, { signal: active, timeout });
        checkActive();
        const inferenceSource = response.inferenceSource;
        if (inferenceSource !== InferenceSource.ON_DEVICE && inferenceSource !== InferenceSource.IN_CLOUD) throw new Error('Unknown inference source');
        const parsed: unknown = JSON.parse(response.text());
        return { decision: validateUnknownDecision(parsed, shape.split(' ').length), inferenceSource };
      };
      try {
        return await Promise.race([stopped, run()]);
      } finally {
        try { releaseSession?.(); }
        finally {
          if (app) await Promise.race([stopped, deleteApp(app)]);
          checkActive();
        }
      }
    } catch {
      active.throwIfAborted();
      throw new Error('Unknown-alert inference failed');
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      controller.abort();
    }
  };
}
