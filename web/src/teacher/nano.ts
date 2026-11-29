import { guardInference } from '../../../engine/ts/src/policy';
import { TEXT_OPTIONS } from '../text-model-options';

export { TEXT_OPTIONS };

export interface LanguageModelCapability {
  availability(options: typeof TEXT_OPTIONS): Promise<string>;
}

export interface TeacherHost {
  LanguageModel?: LanguageModelCapability;
  topLevel: boolean;
}

export type TeacherAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';

export function browserTeacherHost(): TeacherHost {
  if (typeof window === 'undefined') return { topLevel: false };
  const host = window as unknown as { LanguageModel?: LanguageModelCapability };
  return { LanguageModel: host.LanguageModel, topLevel: window.top === window };
}

export type TeacherStage = 'OTP' | 'SOURCE' | 'CATEGORY' | 'TYPING' | 'EXTRACTION' | 'VALIDATION' | 'ENGINE';

export class TeacherError extends Error {
  constructor(readonly reason: 'unavailable' | 'timeout' | 'source' | 'response' | 'cancelled' | 'download', readonly inferenceSource?: string,
    readonly stage?: TeacherStage, readonly validationCheck?: string, options?: ErrorOptions) {
    super(reason, options);
    this.name = 'TeacherError';
  }

  statusMessage(text: string, debug: boolean): string {
    return debug && this.stage ? `${text} (${this.stage}${this.validationCheck ? ` / ${this.validationCheck}` : ''})` : text;
  }
}

export function withDeadline<T>(work: Promise<T>, signal?: AbortSignal, deadline = Date.now() + 60_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) { reject(new TeacherError('cancelled')); return; }
    const timer = setTimeout(() => finish(() => reject(new TeacherError('timeout'))), Math.max(0, deadline - Date.now()));
    const cancel = (): void => finish(() => reject(new TeacherError('cancelled')));
    function finish(action: () => void): void {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      action();
    }
    signal?.addEventListener('abort', cancel, { once: true });
    work.then(value => finish(() => resolve(value)), error => finish(() => reject(error)));
  });
}

export async function getTeacherAvailability(host = browserTeacherHost(), signal?: AbortSignal, deadline?: number): Promise<TeacherAvailability> {
  if (!host.topLevel || !host.LanguageModel) return 'unavailable';
  const state = await withDeadline(host.LanguageModel.availability(TEXT_OPTIONS), signal, deadline);
  return state === 'available' || state === 'downloadable' || state === 'downloading' ? state : 'unavailable';
}

export interface NanoResponse { text: string; inferenceSource: string }
export interface NanoSession {
  initialize(): Promise<void>;
  generate(prompt: string, schema: object): Promise<NanoResponse>;
  destroy(): void;
}
export type NanoSessionFactory = (schema: object) => NanoSession;
export interface TeacherEvidence {
  job: 'teach';
  inferenceMode: 'only_on_device';
  inferenceSource: string | null;
  promptBytes: number;
  outcome: 'accepted' | 'discarded' | 'timeout' | 'cancelled' | 'error';
}

export class NanoTeacher {
  constructor(private readonly factory: NanoSessionFactory, private readonly host: () => TeacherHost = browserTeacherHost,
    private readonly evidence?: (event: TeacherEvidence) => void) {}

  async complete(prompt: string, schema: object, signal?: AbortSignal): Promise<NanoResponse> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const deadline = Date.now() + 60_000;
      let session: NanoSession | undefined;
      let active = true;
      try {
        const host = this.host();
        const availability = await getTeacherAvailability(host, signal, deadline);
        if (!guardInference({ job: 'teach', platform: 'web', languageModelPresent: host.topLevel && Boolean(host.LanguageModel), availability }).acceptsInput) throw new TeacherError('unavailable');
        session = this.factory(schema);
        const current = session;
        const work = (async (): Promise<NanoResponse> => {
          await current.initialize();
          if (!active || signal?.aborted) throw new TeacherError('cancelled');
          const result = await current.generate(prompt, schema);
          if (!active || signal?.aborted) throw new TeacherError('cancelled');
          if (result.inferenceSource !== 'on_device') throw new TeacherError('source', result.inferenceSource);
          this.evidence?.({ job: 'teach', inferenceMode: 'only_on_device', inferenceSource: result.inferenceSource,
            promptBytes: new TextEncoder().encode(prompt).length, outcome: 'accepted' });
          return result;
        })();
        return await withDeadline(work, signal, deadline);
      } catch (error) {
        if (session) this.evidence?.({ job: 'teach', inferenceMode: 'only_on_device', inferenceSource: error instanceof TeacherError ? error.inferenceSource ?? null : null,
          promptBytes: new TextEncoder().encode(prompt).length, outcome: error instanceof TeacherError && error.reason === 'source' ? 'discarded'
            : error instanceof TeacherError && (error.reason === 'timeout' || error.reason === 'cancelled') ? error.reason : 'error' });
        if (!(error instanceof TeacherError) || error.reason !== 'timeout' || attempt === 1) throw error;
      } finally {
        active = false;
        session?.destroy();
      }
    }
    throw new TeacherError('timeout');
  }
}
