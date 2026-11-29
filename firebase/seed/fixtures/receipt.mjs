import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';

export const passingReceipt = JSON.parse(await readFile(new URL('./reading-gate-passing.json', import.meta.url), 'utf8'));
delete passingReceipt.fixtureOnly;
Object.assign(passingReceipt, {
  schemaVersion: 2, plannedReadingCalls: 80, plannedProbeCalls: 20,
  completedReadingCalls: 80, completedProbeCalls: 20,
});
const calls = passingReceipt.calls;
passingReceipt.calls = Array.from({ length: passingReceipt.plannedReadingCalls + passingReceipt.plannedProbeCalls }, (_, index) => ({
  ...calls[index < passingReceipt.plannedReadingCalls ? 0 : index < passingReceipt.plannedReadingCalls + 10 ? 1 : 2], validated: true,
}));

export const probeRetryPolicy = { retryOn: [9], maxRetriesPerProbe: 3, minWaitsMs: [15000, 60000, 240000], readingsRetry: 0 };
export const passingReceiptV3 = structuredClone(passingReceipt);
Object.assign(passingReceiptV3, { schemaVersion: 3, probeRetryPolicy: structuredClone(probeRetryPolicy), probeBusyAttempts: 0 });
passingReceiptV3.calls = passingReceiptV3.calls.map((call, index) => call.task === 'READING' ? call
  : { ...call, seed: (index - passingReceipt.plannedReadingCalls) % 10, busyAttempts: [] });
passingReceiptV3.inferenceEvidence = passingReceiptV3.calls.map(call => ({
  task: call.task, ...(call.task === 'READING' ? {} : { temperature: call.temperature, seed: call.seed }),
  inferenceSource: 'ON_DEVICE', modelVersion: call.modelVersion, outcome: 'accepted', sdkCalls: 1,
}));

export async function writeGateReceipt(path, value) {
  const bytes = Buffer.from(JSON.stringify(value));
  await writeFile(path, bytes);
  await writeFile(`${path}.sha256`, createHash('sha256').update(bytes).digest('hex').toUpperCase() + '\n');
}

const seedDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const directory = await mkdtemp(join(seedDirectory, '.gate-fixture-'));
after(async () => {
  assert.equal(dirname(directory), seedDirectory);
  assert.ok(basename(directory).startsWith('.gate-fixture-'));
  await rm(directory, { recursive: true });
});
export const gateReceiptPath = join(directory, 'passing.json');
await writeGateReceipt(gateReceiptPath, passingReceipt);
