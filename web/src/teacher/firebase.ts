import type { FirebaseApp } from 'firebase/app';
import { getAI, getGenerativeModel, InferenceMode, InferenceSource } from 'firebase/ai';
import type { GenerativeModel } from 'firebase/ai';
import {
  browserTeacherHost, getTeacherAvailability, NanoTeacher, TeacherError, TEXT_OPTIONS,
} from './nano';
import type { NanoSessionFactory, TeacherEvidence } from './nano';
import { inferenceJobs } from '../jobs';

interface DeviceSession { destroy(): void }
interface PinnedAdapter { mode: string; oldSession?: DeviceSession; downloadPromise?: Promise<DeviceSession> | null }

function assertDeviceAdapter(model: GenerativeModel): void {
  const adapter = (model as unknown as { chromeAdapter?: PinnedAdapter }).chromeAdapter;
  if (adapter?.mode !== InferenceMode.ONLY_ON_DEVICE) throw new TeacherError('unavailable');
}

function teardown(model: GenerativeModel): void {
  // Firebase 13.4.0 has no public teardown; its pinned Chrome adapter owns both session paths.
  const adapter = (model as unknown as { chromeAdapter?: PinnedAdapter }).chromeAdapter;
  if (adapter?.oldSession) {
    adapter.oldSession.destroy();
    adapter.oldSession = undefined;
  }
  if (adapter?.downloadPromise) void adapter.downloadPromise.then(session => session.destroy()).catch(() => {
    console.warn('Nano download session cleanup failed');
  });
}

function createFirebaseNanoFactory(app: FirebaseApp): NanoSessionFactory {
  return schema => {
    const controller = new AbortController();
    const model = getGenerativeModel(getAI(app), {
      mode: InferenceMode[inferenceJobs.teach.mode],
      onDeviceParams: { createOptions: { ...TEXT_OPTIONS, signal: controller.signal }, promptOptions: { responseConstraint: schema } },
    });
    let disposed = false;
    return {
      initialize: () => { assertDeviceAdapter(model); return model.initializeDeviceModel(); },
      generate: async prompt => {
        try {
          assertDeviceAdapter(model);
          const result = await model.generateContent(prompt);
          if (result.response.inferenceSource !== InferenceSource.ON_DEVICE) throw new TeacherError('source', result.response.inferenceSource);
          return { text: result.response.text(), inferenceSource: result.response.inferenceSource };
        } finally {
          if (disposed) teardown(model);
        }
      },
      destroy: () => { disposed = true; controller.abort(); teardown(model); },
    };
  };
}

export function createFirebaseTeacher(app: FirebaseApp, evidence?: (event: TeacherEvidence) => void): NanoTeacher {
  return new NanoTeacher(createFirebaseNanoFactory(app), browserTeacherHost, evidence);
}

export async function initializeTeacherDownload(app: FirebaseApp, onProgress?: (progress: number) => void, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) throw new TeacherError('cancelled');
  const controller = new AbortController();
  const cancel = (): void => controller.abort();
  const page = typeof window === 'undefined' ? undefined : window;
  signal?.addEventListener('abort', cancel, { once: true });
  page?.addEventListener?.('pagehide', cancel, { once: true });
  let active = true;
  let model: GenerativeModel | undefined;
  const cancelled = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(new TeacherError('cancelled')), { once: true });
  });
  try {
    await Promise.race([cancelled, (async () => {
      const availability = await getTeacherAvailability(browserTeacherHost(), controller.signal);
      if (availability === 'available') return;
      if (availability !== 'downloadable' && availability !== 'downloading') throw new TeacherError('unavailable');
      if (!active || controller.signal.aborted) throw new TeacherError('cancelled');
      model = getGenerativeModel(getAI(app), {
        mode: InferenceMode[inferenceJobs.teach.mode],
        onDeviceParams: { createOptions: { ...TEXT_OPTIONS, signal: controller.signal } },
      });
      assertDeviceAdapter(model);
      await model.initializeDeviceModel(progress => {
        if (active && !controller.signal.aborted) onProgress?.(progress);
      });
      while (active && !controller.signal.aborted) {
        const state = await getTeacherAvailability(browserTeacherHost(), controller.signal);
        if (state === 'available') return;
        if (state === 'unavailable') throw new TeacherError('download');
        await new Promise<void>(resolve => setTimeout(resolve, 250));
      }
    })()]);
  } catch (error) {
    if (error instanceof TeacherError && (error.reason === 'cancelled' || error.reason === 'unavailable')) throw error;
    throw new TeacherError('download');
  } finally {
    active = false;
    signal?.removeEventListener('abort', cancel);
    page?.removeEventListener?.('pagehide', cancel);
    controller.abort();
    if (model) teardown(model);
  }
}
