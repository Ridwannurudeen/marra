// Requested policy is separate from observed SDK inference-source evidence.
export const inferenceJobs = {
  read: { label: 'jobRead', mode: null, reason: 'whyRead', modelCalls: 0 },
  teach: { label: 'jobTeach', mode: 'ONLY_ON_DEVICE', reason: 'whyTeach' },
  teachPublic: { label: 'jobTeachPublic', mode: 'PREFER_ON_DEVICE', reason: 'whyTeachPublic' },
  unknown: { label: 'jobUnknown', mode: 'PREFER_ON_DEVICE', reason: 'whyUnknown' },
  explain: { label: 'jobExplain', mode: 'ONLY_ON_DEVICE', reason: 'whyExplain' },
  voice: { label: 'jobVoice', mode: 'ONLY_IN_CLOUD', reason: 'whyVoice' },
} as const;

export const PUBLIC_TEACHING_ENABLED = true;
