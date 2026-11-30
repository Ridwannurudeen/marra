import { expect, it } from 'vitest';
import { inferenceJobs, PUBLIC_TEACHING_ENABLED } from '../src/jobs';

it('enables the separate preferred-device public job while private teaching remains device only', () => {
  expect(PUBLIC_TEACHING_ENABLED).toBe(true);
  expect(inferenceJobs.teachPublic.mode).toBe('PREFER_ON_DEVICE');
  expect(inferenceJobs.teachPublic.reason).not.toBe(inferenceJobs.teach.reason);
  expect(inferenceJobs.teach.mode).toBe('ONLY_ON_DEVICE');
});
