import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { Timestamp } from 'firebase-admin/firestore';

export class GateReceiptError extends Error {}

const PROBE_RETRY_POLICY = { retryOn: [9], maxRetriesPerProbe: 3, minWaitsMs: [15000, 60000, 240000], readingsRetry: 0 };
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isCount = value => Number.isInteger(value) && value >= 0;
const probeKey = row => `${row.temperature}/${row.seed}`;

function checkProbeRetries(receipt) {
  if (!isDeepStrictEqual(receipt.probeRetryPolicy, PROBE_RETRY_POLICY)) throw new GateReceiptError('Gate receipt probeRetryPolicy must equal the declared policy');
  const readings = receipt.calls.filter(call => call.task === 'READING'), probes = receipt.calls.filter(call => call.task === 'ENTROPY_PROBE');
  if (readings.length !== receipt.plannedReadingCalls || probes.length !== receipt.plannedProbeCalls) throw new GateReceiptError('Gate receipt calls must be planned READING and ENTROPY_PROBE calls');
  if (readings.some(call => call.busyAttempts !== undefined && !(Array.isArray(call.busyAttempts) && call.busyAttempts.length === 0))) throw new GateReceiptError('Gate receipt READING calls must not have busy attempts');
  const attempts = new Map();
  for (const probe of probes) {
    const busy = probe.busyAttempts;
    if (!Array.isArray(busy) || busy.length > PROBE_RETRY_POLICY.maxRetriesPerProbe) throw new GateReceiptError('Gate receipt probe busyAttempts must be an array of at most 3 attempts');
    busy.forEach((attempt, index) => {
      if (!isObject(attempt) || !PROBE_RETRY_POLICY.retryOn.includes(attempt.errorCode)) throw new GateReceiptError('Gate receipt probe busy attempts must have errorCode 9');
      if (attempt.retryDelayMs !== null && !isCount(attempt.retryDelayMs)) throw new GateReceiptError('Gate receipt probe busy attempt retryDelayMs must be null or a non-negative integer');
      if (!isCount(attempt.waitedMs) || attempt.waitedMs < Math.max(attempt.retryDelayMs ?? 0, PROBE_RETRY_POLICY.minWaitsMs[index])) throw new GateReceiptError('Gate receipt probe busy attempt waitedMs must honour the declared policy and SDK retry delay');
    });
    if (attempts.has(probeKey(probe))) throw new GateReceiptError('Gate receipt probes must have distinct temperature and seed pairs');
    attempts.set(probeKey(probe), busy.length);
  }
  const total = [...attempts.values()].reduce((sum, count) => sum + count, 0);
  if (!isCount(receipt.probeBusyAttempts) || receipt.probeBusyAttempts !== total) throw new GateReceiptError('Gate receipt probeBusyAttempts must equal the sum of probe busy attempts');

  const evidence = receipt.inferenceEvidence;
  if (!Array.isArray(evidence) || evidence.some(row => !isObject(row))) throw new GateReceiptError('Gate receipt inferenceEvidence must be an array of objects');
  const accepted = evidence.filter(row => row.outcome === 'accepted'), busyRows = evidence.filter(row => row.outcome === 'busy');
  if (accepted.length + busyRows.length !== evidence.length) throw new GateReceiptError('Gate receipt inferenceEvidence must hold only accepted and busy rows');
  if (accepted.length !== receipt.calls.length || accepted.some(row => row.inferenceSource !== 'ON_DEVICE' || row.modelVersion !== receipt.modelVersion || row.sdkCalls !== 1)
    || accepted.filter(row => row.task === 'READING').length !== readings.length) throw new GateReceiptError('Gate receipt accepted evidence must be one ON_DEVICE row per validated call');
  const acceptedProbes = new Map(accepted.filter(row => row.task === 'ENTROPY_PROBE').map(row => [probeKey(row), 0]));
  for (const row of accepted) if (row.task === 'ENTROPY_PROBE') acceptedProbes.set(probeKey(row), acceptedProbes.get(probeKey(row)) + 1);
  if (acceptedProbes.size !== attempts.size || [...attempts.keys()].some(key => acceptedProbes.get(key) !== 1)) throw new GateReceiptError('Gate receipt accepted evidence must hold one row per probe');
  if (busyRows.length !== total || busyRows.some(row => row.task !== 'ENTROPY_PROBE' || row.errorCode !== 9 || row.inferenceSource !== null || row.modelVersion !== null || row.sdkCalls !== 1)) throw new GateReceiptError('Gate receipt busy evidence must be one null-source code 9 probe row per busy attempt');
  const busyByProbe = new Map();
  for (const row of busyRows) busyByProbe.set(probeKey(row), (busyByProbe.get(probeKey(row)) ?? 0) + 1);
  if ([...busyByProbe].some(([key, count]) => attempts.get(key) !== count)) throw new GateReceiptError('Gate receipt busy evidence must reconcile with the busy attempts of each probe');
}

export async function loadGateReceipt(path, modelKey) {
  if (typeof path !== 'string' || path.length === 0) throw new GateReceiptError('--gate-receipt is required');
  let bytes, receipt;
  try { bytes = await readFile(path); }
  catch { throw new GateReceiptError('Gate receipt could not be read'); }
  try { receipt = JSON.parse(bytes.toString('utf8')); }
  catch { throw new GateReceiptError('Gate receipt must parse as JSON'); }
  if (receipt === null || typeof receipt !== 'object' || Array.isArray(receipt)) throw new GateReceiptError('Gate receipt must be an object');
  if (Object.hasOwn(receipt, 'fixtureOnly')) throw new GateReceiptError('Gate receipt must not contain fixtureOnly');
  if (receipt.schemaVersion !== 2 && receipt.schemaVersion !== 3) throw new GateReceiptError('Gate receipt schemaVersion must equal 2 or 3');
  if (receipt.pass !== true) throw new GateReceiptError('Gate receipt pass must be true');
  if (receipt.outcome !== 'completed') throw new GateReceiptError('Gate receipt outcome must be completed');
  if (receipt.modelKey !== 'gemini-nano-stable-a' || modelKey !== receipt.modelKey) throw new GateReceiptError('--model-key must equal the receipt modelKey gemini-nano-stable-a');
  if (receipt.allCallsOnDevice !== true) throw new GateReceiptError('Gate receipt allCallsOnDevice must be true');
  if (receipt.temperatureZeroDistinctOutputs !== 1) throw new GateReceiptError('Gate receipt temperatureZeroDistinctOutputs must equal 1');
  if (!Number.isInteger(receipt.temperatureOneDistinctOutputs) || receipt.temperatureOneDistinctOutputs <= 1) throw new GateReceiptError('Gate receipt temperatureOneDistinctOutputs must be an integer greater than 1');
  if (receipt.device?.serial !== 'redacted') throw new GateReceiptError('Gate receipt device.serial must be redacted');
  if (receipt.synthetic !== true) throw new GateReceiptError('Gate receipt synthetic must be true');
  if (typeof receipt.modelVersion !== 'string' || receipt.modelVersion.length < 1 || receipt.modelVersion.length > 128 || /[^A-Za-z0-9./_-]/.test(receipt.modelVersion)) throw new GateReceiptError('Gate receipt modelVersion must match the Rules identifier alphabet and length');
  if (!Number.isInteger(receipt.plannedReadingCalls) || receipt.plannedReadingCalls < 80) throw new GateReceiptError('Gate receipt plannedReadingCalls must be an integer of at least 80');
  if (receipt.plannedProbeCalls !== 20) throw new GateReceiptError('Gate receipt plannedProbeCalls must equal 20');
  if (receipt.completedReadingCalls !== receipt.plannedReadingCalls || receipt.completedProbeCalls !== receipt.plannedProbeCalls) throw new GateReceiptError('Gate receipt completed call counts must equal the planned counts');
  if (!Array.isArray(receipt.calls) || receipt.calls.length !== receipt.plannedReadingCalls + receipt.plannedProbeCalls) throw new GateReceiptError('Gate receipt calls must match the planned reading and probe total');
  if (receipt.calls.some(call => call === null || typeof call !== 'object' || call.validated !== true || call.inferenceSource !== 'ON_DEVICE' || call.modelVersion !== receipt.modelVersion)) throw new GateReceiptError('Every gate receipt call must be validated and ON_DEVICE with the receipt modelVersion');
  if (receipt.schemaVersion === 3) checkProbeRetries(receipt);
  else if (Object.hasOwn(receipt, 'probeRetryPolicy') || Object.hasOwn(receipt, 'probeBusyAttempts') || receipt.calls.some(call => Object.hasOwn(call, 'busyAttempts'))) throw new GateReceiptError('Gate receipt schemaVersion 2 must not contain probe retry fields');

  const finished = typeof receipt.finishedAt === 'string' && /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/.exec(receipt.finishedAt);
  let checkedAt;
  try {
    if (!finished) throw new GateReceiptError('Gate receipt finishedAt must be a valid UTC timestamp');
    const date = new Date(`${finished[1]}Z`);
    if (date.toISOString() !== `${finished[1]}.000Z`) throw new GateReceiptError('Gate receipt finishedAt must be a valid UTC timestamp');
    const nanoseconds = Number((finished[2] ?? '').padEnd(9, '0'));
    // Firestore rounds stored timestamps down to microseconds.
    checkedAt = new Timestamp(date.getTime() / 1000, Math.floor(nanoseconds / 1000) * 1000);
  } catch { throw new GateReceiptError('Gate receipt finishedAt must be a valid Firestore UTC timestamp'); }

  const gateDigest = createHash('sha256').update(bytes).digest('hex').toUpperCase();
  let sidecar;
  try { sidecar = await readFile(`${path}.sha256`, 'utf8'); }
  catch { throw new GateReceiptError('Gate receipt digest sidecar could not be read'); }
  if (sidecar.replace(/\r?\n$/, '') !== gateDigest) throw new GateReceiptError('Gate receipt digest sidecar does not match the uppercase file SHA-256');
  return { modelKey: receipt.modelKey, modelVersion: receipt.modelVersion, checkedAt, gateDigest };
}
