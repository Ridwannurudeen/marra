import type { TeacherEvidence } from './teacher/nano';
import { localDataRetired } from './clear-local-data';

const key = 'marra-call-evidence-a';
export interface RecordedCall extends TeacherEvidence { recordedAt: string }
export function readCalls(): RecordedCall[] {
  const input: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
  if (!Array.isArray(input)) throw new Error('Invalid local evidence');
  return input.filter((value: unknown): value is RecordedCall => typeof value === 'object' && value !== null &&
    'job' in value && value.job === 'teach' && 'inferenceMode' in value && value.inferenceMode === 'only_on_device' &&
    'inferenceSource' in value && (value.inferenceSource === null || value.inferenceSource === 'on_device' || value.inferenceSource === 'in_cloud') &&
    'promptBytes' in value && typeof value.promptBytes === 'number' && Number.isInteger(value.promptBytes) && value.promptBytes >= 0 &&
    'recordedAt' in value && typeof value.recordedAt === 'string' && Number.isFinite(Date.parse(value.recordedAt)) &&
    'outcome' in value && ['accepted', 'discarded', 'timeout', 'cancelled', 'error'].includes(String(value.outcome))).slice(-256);
}
export function recordCall(event: TeacherEvidence): void {
  if (localDataRetired) return;
  const calls = readCalls();
  calls.push({ ...event, recordedAt: new Date().toISOString() });
  sessionStorage.setItem(key, JSON.stringify(calls.slice(-256)));
}
