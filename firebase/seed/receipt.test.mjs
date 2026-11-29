import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { after, before } from 'node:test';
import { Timestamp } from 'firebase-admin/firestore';
import { loadGateReceipt, GateReceiptError } from './receipt.mjs';
import { gateReceiptPath, passingReceipt as fixture, passingReceiptV3 as fixtureV3, probeRetryPolicy, writeGateReceipt } from './fixtures/receipt.mjs';

const modelKey = 'gemini-nano-stable-a';
const fixturePath = fileURLToPath(new URL('./fixtures/reading-gate-passing.json', import.meta.url));
const fixtureBytes = await readFile(gateReceiptPath);
let directory;
const seedDirectory = dirname(fileURLToPath(import.meta.url));
before(async () => { directory = await mkdtemp(join(seedDirectory, '.receipt-test-')); });
after(async () => {
  if (directory) {
    assert.equal(dirname(directory), seedDirectory);
    assert.ok(basename(directory).startsWith('.receipt-test-'));
    await rm(directory, { recursive: true });
  }
});

test('receipt refuses the repository fixture as gate evidence', async () => {
  await assert.rejects(loadGateReceipt(fixturePath, modelKey), GateReceiptError);
});

test('passing fictional receipt derives model identity, Firestore-precision finished timestamp and byte digest', async () => {
  const receipt = await loadGateReceipt(gateReceiptPath, modelKey);
  assert.deepEqual(receipt, {
    modelKey, modelVersion: fixture.modelVersion,
    checkedAt: new Timestamp(Date.parse('2026-11-28T08:00:00Z') / 1000, 123456000),
    gateDigest: createHash('sha256').update(fixtureBytes).digest('hex').toUpperCase(),
  });
  assert.deepEqual(await loadGateReceipt(gateReceiptPath, modelKey), receipt);
});

const refusals = [
  ...[true, false, null, 0, '', {}, []].map(value => [`fixtureOnly present as ${JSON.stringify(value)}`, receipt => { receipt.fixtureOnly = value; }]),
  ['schema version missing', value => { delete value.schemaVersion; }],
  ['schema version outdated', value => { value.schemaVersion = 1; }],
  ['schema version not numeric', value => { value.schemaVersion = '2'; }],
  ['planned reading calls missing', value => { delete value.plannedReadingCalls; }],
  ['planned reading calls below minimum', value => { value.plannedReadingCalls = 79; }],
  ['planned reading calls not numeric', value => { value.plannedReadingCalls = '80'; }],
  ['planned reading calls fractional', value => { value.plannedReadingCalls = 80.5; }],
  ['planned probe calls missing', value => { delete value.plannedProbeCalls; }],
  ['planned probe calls too few', value => { value.plannedProbeCalls = 19; }],
  ['planned probe calls too many', value => { value.plannedProbeCalls = 21; }],
  ['planned probe calls not numeric', value => { value.plannedProbeCalls = '20'; }],
  ['completed reading calls missing', value => { delete value.completedReadingCalls; }],
  ['completed reading calls incomplete', value => { value.completedReadingCalls = 79; }],
  ['completed reading calls exceed plan', value => { value.completedReadingCalls = 81; }],
  ['completed reading calls not numeric', value => { value.completedReadingCalls = '80'; }],
  ['completed probe calls missing', value => { delete value.completedProbeCalls; }],
  ['completed probe calls incomplete', value => { value.completedProbeCalls = 19; }],
  ['completed probe calls exceed plan', value => { value.completedProbeCalls = 21; }],
  ['completed probe calls not numeric', value => { value.completedProbeCalls = '20'; }],
  ['calls shorter than plan', value => { value.calls.pop(); }],
  ['calls longer than plan', value => { value.calls.push({ ...value.calls[0] }); }],
  ['a later call not validated', value => { value.calls.at(-1).validated = false; }],
  ['a call validation missing', value => { delete value.calls[0].validated; }],
  ['a call validation not boolean', value => { value.calls[0].validated = 'true'; }],
  ['pass false', value => { value.pass = false; }],
  ['pass not boolean', value => { value.pass = 'true'; }],
  ['outcome incomplete', value => { value.outcome = 'failed'; }],
  ['wrong registry key', value => { value.modelKey = 'other-model'; }],
  ['allCallsOnDevice false', value => { value.allCallsOnDevice = false; }],
  ['allCallsOnDevice not boolean', value => { value.allCallsOnDevice = 'true'; }],
  ['temperature zero disagreement', value => { value.temperatureZeroDistinctOutputs = 2; }],
  ['temperature zero not numeric', value => { value.temperatureZeroDistinctOutputs = '1'; }],
  ['temperature one no entropy', value => { value.temperatureOneDistinctOutputs = 1; }],
  ['temperature one not numeric', value => { value.temperatureOneDistinctOutputs = '2'; }],
  ['temperature one fractional count', value => { value.temperatureOneDistinctOutputs = 1.5; }],
  ['device serial not redacted', value => { value.device.serial = 'fictional-unredacted'; }],
  ['device serial missing', value => { delete value.device.serial; }],
  ['device missing', value => { delete value.device; }],
  ['synthetic false', value => { value.synthetic = false; }],
  ['synthetic not boolean', value => { value.synthetic = 'true'; }],
  ['a later call off device', value => { value.calls[2].inferenceSource = 'CLOUD'; }],
  ['a later call model mismatch', value => { value.calls[2].modelVersion = 'other-version'; }],
  ['a call source missing', value => { delete value.calls[1].inferenceSource; }],
  ['a call model missing', value => { delete value.calls[1].modelVersion; }],
  ['a malformed call', value => { value.calls[1] = null; }],
  ['calls missing', value => { delete value.calls; }],
  ['calls not an array', value => { value.calls = {}; }],
  ['calls empty', value => { value.calls = []; }],
  ['model version missing', value => { delete value.modelVersion; }],
  ['model version not a string', value => { value.modelVersion = 1; }],
  ['model version empty', value => { value.modelVersion = ''; }],
  ['model version too long', value => { value.modelVersion = 'a'.repeat(129); }],
  ['model version forbidden character', value => { value.modelVersion = 'fixture version'; }],
  ['model version non ASCII', value => { value.modelVersion = 'modèle'; }],
  ['model version trailing newline', value => { value.modelVersion += '\n'; }],
  ['finishedAt missing', value => { delete value.finishedAt; }],
  ['finishedAt not a string', value => { value.finishedAt = 0; }],
  ['finishedAt invalid', value => { value.finishedAt = 'invalid'; }],
  ['finishedAt calendar rollover', value => { value.finishedAt = '2026-02-30T08:00:00Z'; }],
  ['finishedAt out of Firestore range', value => { value.finishedAt = '0000-01-01T00:00:00Z'; }],
  ['finishedAt excessive precision', value => { value.finishedAt = '2026-11-28T08:00:00.1234567891Z'; }],
];
for (const [schema, base] of [[2, fixture], [3, fixtureV3]]) {
  for (const [name, mutate] of refusals) {
    test(`schema ${schema} receipt refuses ${name}`, async () => {
      const value = structuredClone(base);
      mutate(value);
      const path = join(directory, `${schema}-${refusals.findIndex(entry => entry[0] === name)}.json`);
      await writeGateReceipt(path, value);
      await assert.rejects(loadGateReceipt(path, modelKey), GateReceiptError);
    });
  }
}

test('receipt refuses malformed JSON, missing files and non-object roots without leaking contents', async () => {
  const path = join(directory, 'invalid.json');
  for (const contents of ['fictional-sensitive-content', 'null', '[]']) {
    await writeFile(path, contents);
    await assert.rejects(loadGateReceipt(path, modelKey), error => error instanceof GateReceiptError && !error.message.includes(contents) && !error.message.includes(path));
  }
  await assert.rejects(loadGateReceipt(join(directory, 'missing.json'), modelKey), GateReceiptError);
  await assert.rejects(loadGateReceipt(undefined, modelKey), GateReceiptError);
});

test('receipt refuses a requested key different from its own key', async () => {
  await assert.rejects(loadGateReceipt(gateReceiptPath, 'other-model'), /must equal the receipt modelKey/);
});

test('a passing receipt requires a readable digest sidecar', async () => {
  const path = join(directory, 'missing-sidecar.json');
  await writeFile(path, fixtureBytes);
  await assert.rejects(loadGateReceipt(path, modelKey), /digest sidecar could not be read/);
});

test('a doctored failed receipt with flipped pass, outcome and counters needs a sidecar', async () => {
  const path = join(directory, 'doctored-failure.json');
  const failed = { ...structuredClone(fixture), pass: false, outcome: 'failed', completedReadingCalls: 79, completedProbeCalls: 19 };
  failed.pass = true;
  failed.outcome = 'completed';
  failed.completedReadingCalls = failed.plannedReadingCalls;
  failed.completedProbeCalls = failed.plannedProbeCalls;
  await writeFile(path, JSON.stringify(failed));
  await assert.rejects(loadGateReceipt(path, modelKey), /digest sidecar could not be read/);
});

test('receipt checks the required uppercase digest sidecar against exact file bytes', async () => {
  const path = join(directory, 'sidecar.json');
  await writeFile(path, fixtureBytes);
  const digest = createHash('sha256').update(fixtureBytes).digest('hex').toUpperCase();
  for (const newline of ['', '\n', '\r\n']) {
    await writeFile(`${path}.sha256`, `${digest}${newline}`);
    assert.equal((await loadGateReceipt(path, modelKey)).gateDigest, digest);
  }
  for (const badDigest of ['', '0'.repeat(64), digest.toLowerCase(), `${digest} extra`, ` ${digest}`, `${digest} `]) {
    await writeFile(`${path}.sha256`, badDigest);
    await assert.rejects(loadGateReceipt(path, modelKey), GateReceiptError);
  }
  await writeFile(`${path}.sha256`, `${digest}\n`);
  await writeFile(path, Buffer.concat([fixtureBytes, Buffer.from('\n')]));
  await assert.rejects(loadGateReceipt(path, modelKey), GateReceiptError);
});

test('receipt ignores unknown fields and accepts the complete Rules version identifier alphabet', async () => {
  const path = join(directory, 'extra.json');
  const value = { ...structuredClone(fixture), modelVersion: 'A0./_-'.repeat(21) + 'Aa', futureField: { rawDecision: 'fictional' } };
  for (const call of value.calls) call.modelVersion = value.modelVersion;
  await writeGateReceipt(path, value);
  assert.equal((await loadGateReceipt(path, modelKey)).modelVersion, value.modelVersion);
  assert.equal(value.modelVersion.length, 128);
});

test('receipt accepts whole seconds and millisecond finishedAt without using the clock', async () => {
  for (const [index, fraction, nanos] of [[0, '', 0], [1, '.123', 123000000]]) {
    const path = join(directory, `timestamp-${index}.json`);
    await writeGateReceipt(path, { ...fixture, finishedAt: `2026-11-28T08:00:00${fraction}Z` });
    assert.ok((await loadGateReceipt(path, modelKey)).checkedAt.isEqual(new Timestamp(Date.parse('2026-11-28T08:00:00Z') / 1000, nanos)));
  }
});

test('receipt accepts expanded reading plans with all planned calls completed and validated', async () => {
  for (const plannedReadingCalls of [130, 200]) {
    const value = structuredClone(fixture);
    value.plannedReadingCalls = plannedReadingCalls;
    value.completedReadingCalls = plannedReadingCalls;
    value.calls.unshift(...Array.from({ length: plannedReadingCalls - fixture.plannedReadingCalls }, () => ({ ...value.calls[0] })));
    const path = join(directory, `expanded-${plannedReadingCalls}.json`);
    await writeGateReceipt(path, value);
    assert.equal((await loadGateReceipt(path, modelKey)).modelVersion, value.modelVersion);
  }
});

const probeIndex = (value, temperature, seed) => value.calls.findIndex(call => call.task === 'ENTROPY_PROBE' && call.temperature === temperature && call.seed === seed);
function addBusy(value, temperature, seed, attempts) {
  const call = value.calls[probeIndex(value, temperature, seed)];
  for (const attempt of attempts) {
    call.busyAttempts.push({ errorCode: 9, retryDelayMs: null, waitedMs: probeRetryPolicy.minWaitsMs[call.busyAttempts.length] ?? 240000, ...attempt });
    value.inferenceEvidence.push({ task: 'ENTROPY_PROBE', temperature, seed, inferenceSource: null, modelVersion: null, outcome: 'busy', errorCode: 9, sdkCalls: 1 });
    value.probeBusyAttempts += 1;
  }
  return value;
}
async function loadV3(name, value) {
  const path = join(directory, `v3-${name}.json`);
  await writeGateReceipt(path, value);
  return loadGateReceipt(path, modelKey);
}

test('a clean schema 3 receipt passes with its declared probe retry policy and no busy attempts', async () => {
  const value = structuredClone(fixtureV3);
  const bytes = Buffer.from(JSON.stringify(value));
  assert.deepEqual(await loadV3('clean', value), {
    modelKey, modelVersion: fixtureV3.modelVersion,
    checkedAt: new Timestamp(Date.parse('2026-11-28T08:00:00Z') / 1000, 123456000),
    gateDigest: createHash('sha256').update(bytes).digest('hex').toUpperCase(),
  });
});

test('schema 3 receipts pass with up to three declared busy attempts per probe that honour the waits', async () => {
  const value = structuredClone(fixtureV3);
  addBusy(value, 1, 4, [{}]);
  addBusy(value, 1, 5, [{ retryDelayMs: 0 }, { retryDelayMs: 90000, waitedMs: 90001 }]);
  addBusy(value, 0, 9, [{}, {}, { retryDelayMs: 1000, waitedMs: 240500 }]);
  assert.equal(value.probeBusyAttempts, 6);
  assert.equal((await loadV3('busy-pass', value)).modelVersion, value.modelVersion);
  const reading = structuredClone(fixtureV3);
  reading.calls[0].busyAttempts = [];
  assert.equal((await loadV3('reading-empty', reading)).modelVersion, value.modelVersion);
});

const v3Refusals = [
  ['policy missing', value => { delete value.probeRetryPolicy; }],
  ['policy with more retries', value => { value.probeRetryPolicy.maxRetriesPerProbe = 4; }],
  ['policy with a shorter wait', value => { value.probeRetryPolicy.minWaitsMs[2] = 24000; }],
  ['policy retrying readings', value => { value.probeRetryPolicy.readingsRetry = 1; }],
  ['policy retrying another code', value => { value.probeRetryPolicy.retryOn = [9, 8]; }],
  ['policy with an extra field', value => { value.probeRetryPolicy.jitter = true; }],
  ['policy with string numbers', value => { value.probeRetryPolicy.minWaitsMs = ['15000', '60000', '240000']; }],
  ['a reading with busy attempts', value => {
    value.calls[0].busyAttempts = [{ errorCode: 9, retryDelayMs: null, waitedMs: 15000 }];
    value.inferenceEvidence.push({ task: 'READING', inferenceSource: null, modelVersion: null, outcome: 'busy', errorCode: 9, sdkCalls: 1 });
    value.probeBusyAttempts = 1;
  }],
  ['a reading with malformed busy attempts', value => { value.calls[0].busyAttempts = {}; }],
  ['a fourth attempt', value => { addBusy(value, 1, 4, [{}, {}, {}, { waitedMs: 240000 }]); }],
  ['a non-9 attempt code', value => { addBusy(value, 1, 4, [{ errorCode: 8 }]); value.inferenceEvidence.at(-1).errorCode = 8; }],
  ['a non-9 busy evidence code', value => { addBusy(value, 1, 4, [{}]); value.inferenceEvidence.at(-1).errorCode = 8; }],
  ['an attempt code as a string', value => { addBusy(value, 1, 4, [{ errorCode: '9' }]); }],
  ['a wait shorter than the policy', value => { addBusy(value, 1, 4, [{ waitedMs: 14999 }]); }],
  ['a second wait shorter than the policy', value => { addBusy(value, 1, 4, [{}, { waitedMs: 15000 }]); }],
  ['a wait shorter than the SDK retry delay', value => { addBusy(value, 1, 4, [{ retryDelayMs: 20000, waitedMs: 19999 }]); }],
  ['a missing wait', value => { addBusy(value, 1, 4, [{ waitedMs: null }]); }],
  ['a malformed retry delay', value => { addBusy(value, 1, 4, [{ retryDelayMs: -1 }]); }],
  ['a malformed attempt', value => { addBusy(value, 1, 4, [{}]); value.calls[probeIndex(value, 1, 4)].busyAttempts[0] = null; }],
  ['probe busy attempts missing', value => { delete value.calls[probeIndex(value, 1, 4)].busyAttempts; }],
  ['total missing', value => { delete value.probeBusyAttempts; }],
  ['total above the attempts', value => { addBusy(value, 1, 4, [{}]); value.probeBusyAttempts = 2; }],
  ['total below the attempts', value => { addBusy(value, 1, 4, [{}, {}]); value.probeBusyAttempts = 1; }],
  ['total not an integer', value => { value.probeBusyAttempts = '0'; }],
  ['a busy evidence row missing', value => { addBusy(value, 1, 4, [{}]); value.inferenceEvidence.pop(); }],
  ['a busy evidence row without an attempt', value => { addBusy(value, 1, 4, [{}]); value.calls[probeIndex(value, 1, 4)].busyAttempts.pop(); }],
  ['a busy evidence row on another probe', value => { addBusy(value, 1, 4, [{}]); value.inferenceEvidence.at(-1).seed = 5; }],
  ['a busy evidence row claiming a source', value => { addBusy(value, 1, 4, [{}]); value.inferenceEvidence.at(-1).inferenceSource = 'ON_DEVICE'; }],
  ['evidence missing', value => { delete value.inferenceEvidence; }],
  ['an accepted evidence row missing', value => { value.inferenceEvidence.pop(); }],
  ['an extra accepted evidence row', value => { value.inferenceEvidence.push({ ...value.inferenceEvidence[0] }); }],
  ['an accepted reading row replaced by a probe row', value => { value.inferenceEvidence[0] = { ...value.inferenceEvidence.at(-1) }; }],
  ['an accepted evidence row off device', value => { value.inferenceEvidence[3].inferenceSource = 'IN_CLOUD'; }],
  ['an accepted evidence row model mismatch', value => { value.inferenceEvidence[3].modelVersion = 'other-version'; }],
  ['an accepted evidence row with two SDK calls', value => { value.inferenceEvidence[3].sdkCalls = 2; }],
  ['a failed evidence row', value => { value.inferenceEvidence.push({ ...value.inferenceEvidence.at(-1), inferenceSource: null, modelVersion: null, outcome: 'failed' }); }],
  ['a malformed evidence row', value => { value.inferenceEvidence[3] = null; }],
  ['a call with an unknown task', value => { value.calls[0].task = 'TYPING'; }],
  ['a duplicate probe identity', value => {
    value.calls[probeIndex(value, 1, 5)].seed = 4;
    value.inferenceEvidence.find(row => row.temperature === 1 && row.seed === 5).seed = 4;
  }],
  ['schema 2 carrying the retry policy', value => {
    value.schemaVersion = 2;
    delete value.probeBusyAttempts;
    delete value.inferenceEvidence;
    for (const call of value.calls) delete call.busyAttempts;
  }],
  ['schema 2 carrying a busy total', value => {
    value.schemaVersion = 2;
    delete value.probeRetryPolicy;
    for (const call of value.calls) delete call.busyAttempts;
  }],
  ['schema 2 carrying probe busy attempts', value => { value.schemaVersion = 2; delete value.probeRetryPolicy; delete value.probeBusyAttempts; }],
  ['schema 4', value => { value.schemaVersion = 4; }],
];
for (const [name, mutate] of v3Refusals) {
  test(`schema 3 receipt refuses ${name}`, async () => {
    const value = structuredClone(fixtureV3);
    mutate(value);
    await assert.rejects(loadV3(`refusal-${v3Refusals.findIndex(entry => entry[0] === name)}`, value), GateReceiptError);
  });
}

test('schema 2 receipts stay accepted under the unchanged checks when they carry no schema 3 field', async () => {
  const path = join(directory, 'schema2-with-evidence.json');
  await writeGateReceipt(path, { ...structuredClone(fixture), inferenceEvidence: [] });
  assert.equal((await loadGateReceipt(path, modelKey)).modelVersion, fixture.modelVersion);
});
