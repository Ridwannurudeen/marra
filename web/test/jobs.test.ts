import { expect, it } from 'vitest';
import { inferenceJobs, PUBLIC_TEACHING_ENABLED } from '../src/jobs';

it('runs invented public samples cloud first while private teaching remains device only', () => {
  expect(PUBLIC_TEACHING_ENABLED).toBe(true);
  expect(inferenceJobs.teachPublic.mode).toBe('PREFER_IN_CLOUD');
  expect(inferenceJobs.teachPublic.reason).not.toBe(inferenceJobs.teach.reason);
  expect(inferenceJobs.teach.mode).toBe('ONLY_ON_DEVICE');
});
