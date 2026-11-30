import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource, type GenerativeModel } from 'firebase/ai';
import { buildStructure, skeletonHash } from '../../../engine/ts/src/index';
import { PUBLIC_SAMPLE_SETS } from '../data/public-samples';
import { inferenceJobs } from '../jobs';
import { TEXT_OPTIONS, UNKNOWN_CLOUD_MODEL } from '../text-model-options';
import type { UnknownFirebaseConfig } from '../unknown/firebase';
import { TeacherError, withDeadline, type NanoSessionFactory } from './nano';
import { TeachingService } from './teaching';

export type PublicTeacherConfig = UnknownFirebaseConfig;
export type PublicTeachingOrigin = 'on_device' | 'in_cloud';
export interface PublicTeachingCall {
  readonly prompt: string;
  readonly inferenceSource: PublicTeachingOrigin | null;
}
export type PublicTeachingResult = Awaited<ReturnType<TeachingService<PublicTeachingOrigin>['preparePublic']>> & {
  readonly calls: readonly PublicTeachingCall[];
};

function checkConfig(config: PublicTeacherConfig) {
  const keys = ['firebaseOptions', 'expectedProjectId', 'appCheckSiteKey'];
  const publicKeys = new Set(['projectId', 'apiKey', 'appId', 'authDomain', 'databaseURL', 'storageBucket', 'messagingSenderId', 'measurementId']);
  if (!config || typeof config !== 'object' || Reflect.ownKeys(config).length !== keys.length ||
      !keys.every(key => Object.hasOwn(config, key))) throw new Error('Invalid public teaching configuration');
  const { firebaseOptions, expectedProjectId, appCheckSiteKey } = config;
  if (!firebaseOptions || typeof firebaseOptions !== 'object' ||
      Reflect.ownKeys(firebaseOptions).some(key => typeof key !== 'string' || !publicKeys.has(key)) ||
      !['projectId', 'apiKey', 'appId'].every(key => Object.hasOwn(firebaseOptions, key))) throw new Error('Invalid public teaching configuration');
  const { projectId, apiKey, appId } = firebaseOptions;
  if (typeof projectId !== 'string' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) || projectId !== expectedProjectId ||
      typeof apiKey !== 'string' || !/^[A-Za-z0-9_-]+$/.test(apiKey) ||
      typeof appId !== 'string' || !/^1:[0-9]+:web:[A-Za-z0-9_-]+$/.test(appId) ||
      typeof appCheckSiteKey !== 'string' || !/^[A-Za-z0-9_-]+$/.test(appCheckSiteKey)) throw new Error('Invalid public teaching configuration');
  if ('FIREBASE_APPCHECK_DEBUG_TOKEN' in globalThis) throw new Error('Enterprise App Check required');
  return { options: { projectId, apiKey, appId }, appCheckSiteKey };
}

interface NativeSession { destroy(): void }
interface PinnedModel {
  _apiSettings?: { getAppCheckToken?: () => Promise<{ token: string }> };
  chromeAdapter?: { mode: string; oldSession?: NativeSession; createSession(): Promise<NativeSession> };
}

function createPublicSessionFactory(config: PublicTeacherConfig, record: (call: PublicTeachingCall) => void): NanoSessionFactory {
  return schema => {
    const controller = new AbortController();
    return {
      initialize: async () => { if (controller.signal.aborted) throw new TeacherError('cancelled'); },
      generate: async prompt => {
        const { options, appCheckSiteKey } = checkConfig(config);
        const active = controller.signal;
        const deadline = Date.now() + 60_000;
        const checkActive = () => {
          if (Date.now() >= deadline) throw new TeacherError('timeout');
          if (active.aborted) throw new TeacherError('cancelled');
        };
        let app: FirebaseApp | undefined;
        let model: GenerativeModel | undefined;
        let observed: PublicTeachingOrigin | null = null;
        let sent = false;
        const release = () => {
          const adapter = (model as unknown as PinnedModel | undefined)?.chromeAdapter;
          const session = adapter?.oldSession;
          if (adapter) adapter.oldSession = undefined;
          session?.destroy();
        };
        try {
          const run = async () => {
            checkActive();
            app = initializeApp(options, { name: `marra-public-teaching-${crypto.randomUUID()}`, automaticDataCollectionEnabled: false });
            const check = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey), isTokenAutoRefreshEnabled: false });
            const readAttestation = async () => {
              checkActive();
              const attestation = await getToken(check, false);
              checkActive();
              if (typeof attestation?.token !== 'string' || !attestation.token.trim()) throw new Error('App Check required');
              return attestation;
            };
            await readAttestation();
            checkActive();
            model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
              mode: InferenceMode[inferenceJobs.teachPublic.mode],
              onDeviceParams: { createOptions: { ...TEXT_OPTIONS, signal: active }, promptOptions: { responseConstraint: schema } },
              inCloudParams: { model: UNKNOWN_CLOUD_MODEL, generationConfig: {
                maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: schema as Record<string, unknown>,
              } },
            });
            const pinned = model as unknown as PinnedModel;
            if (typeof pinned._apiSettings?.getAppCheckToken !== 'function') throw new Error('App Check unavailable on model');
            pinned._apiSettings.getAppCheckToken = readAttestation;
            const adapter = pinned.chromeAdapter;
            if (adapter) {
              if (adapter.mode !== InferenceMode[inferenceJobs.teachPublic.mode] || typeof adapter.createSession !== 'function') throw new Error('Unsupported native adapter');
              const createSession = adapter.createSession.bind(adapter);
              adapter.createSession = async () => {
                checkActive();
                const session = await createSession();
                try { checkActive(); }
                catch (error) { release(); throw error; }
                return session;
              };
            }
            checkActive();
            sent = true;
            const { response } = await model.generateContent(prompt, { signal: active, timeout: Math.max(1, deadline - Date.now()) });
            checkActive();
            if (response.inferenceSource !== InferenceSource.ON_DEVICE && response.inferenceSource !== InferenceSource.IN_CLOUD)
              throw new TeacherError('source', response.inferenceSource);
            observed = response.inferenceSource;
            return { text: response.text(), inferenceSource: observed };
          };
          return await withDeadline(run(), active, deadline);
        } finally {
          if (sent) record(Object.freeze({ prompt, inferenceSource: observed }));
          release();
          if (app) await withDeadline(deleteApp(app), active, deadline);
        }
      },
      destroy: () => controller.abort(),
    };
  };
}

export function createPublicTeacher(config: PublicTeacherConfig, onCall?: (call: PublicTeachingCall) => void) {
  return {
    async prepare(sampleSetId: string, signal?: AbortSignal): Promise<PublicTeachingResult> {
      const set = typeof sampleSetId === 'string' ? PUBLIC_SAMPLE_SETS.find(item => item.id === sampleSetId) : undefined;
      if (!set) throw new TeacherError('source', undefined, 'SOURCE', 'public-library-id');
      if (signal?.aborted) throw new TeacherError('cancelled');
      const calls: PublicTeachingCall[] = [];
      const factory = createPublicSessionFactory(config, call => { calls.push(call); onCall?.(call); });
      const completion = {
        async complete(prompt: string, schema: object, operationSignal?: AbortSignal) {
          const session = factory(schema);
          try {
            return await withDeadline((async () => {
              await session.initialize();
              if (operationSignal?.aborted) throw new TeacherError('cancelled');
              return session.generate(prompt, schema);
            })(), operationSignal);
          } finally { session.destroy(); }
        },
      };
      const service = new TeachingService<PublicTeachingOrigin>(completion,
        () => calls.some(call => call.inferenceSource === 'in_cloud') ? 'in_cloud' : 'on_device');
      const samples = set.samples.map(sample => sample.text);
      const existingHash = await skeletonHash(buildStructure(samples, [set.bankName]).anchors);
      // The cloud model sometimes copies a public label such as "credit alert" into other. The copied-value veto
      // rejects that whole draft, so ask for a fresh one, at most twice more; every call of every draft stays recorded.
      for (let attempt = 0; ; attempt++) {
        try {
          const result = await service.preparePublic({ samples, source: { kind: 'paste' },
            verifiedSenderNames: [set.bankName], remoteBlocked: false, existingHash }, signal);
          return { ...result, calls: Object.freeze([...calls]) };
        } catch (error) {
          if (!(error instanceof TeacherError) || error.reason !== 'response' || attempt === 2) throw error;
        }
      }
    },
  };
}
