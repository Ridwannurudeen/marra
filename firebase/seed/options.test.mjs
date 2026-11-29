import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { Firestore } from 'firebase-admin/firestore';
import { contracts, baseSeed } from '../test/fixtures.mjs';
import { intendedDocuments, validateModelKey } from './intended.mjs';
import { loadGateReceipt } from './receipt.mjs';
import { gateReceiptPath } from './fixtures/receipt.mjs';
import { assertProductionEnvironment, canonicalJSON, canonicalSHA256, parseOptions, safeErrorCode } from './seed.mjs';

const modelKey = 'gemini-nano-stable-a';
const gateReceipt = await loadGateReceipt(gateReceiptPath, modelKey);
const flags = ['--project', 'marra-dev-r80', '--model-key', modelKey, '--gate-receipt', gateReceiptPath];

for (const key of ['.', '..', '____', '__model__', '__fixture123__']) {
  test(`Firestore-reserved model key ${key} is rejected`, () => {
    assert.throws(() => validateModelKey(key), /--model-key must/);
  });
}

test('intended documents exactly match the contracts and Rules manifest shapes with receipt-derived values', () => {
  const documents = intendedDocuments(modelKey, gateReceipt);
  assert.deepEqual(Object.keys(documents), ['settings/contracts', `models/${modelKey}`, 'settings/security']);
  assert.deepEqual(documents['settings/contracts'], { ...contracts(), modelKey, verifiedSenderNames: {} });
  assert.deepEqual(documents[`models/${modelKey}`], { ...baseSeed()['models/fixture-model'], modelName: 'gemini-nano-aicore-stable', modelVersion: gateReceipt.modelVersion, checkedAt: gateReceipt.checkedAt, gateDigest: gateReceipt.gateDigest });
  assert.equal(JSON.stringify(documents['settings/contracts'].readingKinds), JSON.stringify(contracts().readingKinds));
  assert.deepEqual(documents['settings/security'], baseSeed()['settings/security']);
  assert.deepEqual(Buffer.from(documents['settings/contracts'].us), Buffer.from([0x1f]));
  assert.deepEqual(Buffer.from(documents['settings/contracts'].rs), Buffer.from([0x1e]));
  documents['settings/contracts'].readingKinds.debit.effects.push('changed');
  assert.deepEqual(intendedDocuments(modelKey, gateReceipt)['settings/contracts'].readingKinds, contracts().readingKinds);
  assert.throws(() => intendedDocuments(modelKey), /validated gate receipt/);
  assert.throws(() => intendedDocuments('other-model', gateReceipt), /validated gate receipt/);
});

test('canonical SHA-256 sorts nested map keys, preserves arrays and escapes separators', () => {
  const value = { z: ['\u001f', '\u001e'], a: { b: 2, a: 1 } };
  const expected = '{"a":{"a":1,"b":2},"z":["\\u001f","\\u001e"]}';
  assert.equal(canonicalJSON(value), expected);
  assert.equal(canonicalSHA256(value), createHash('sha256').update(expected, 'utf8').digest('hex'));
  assert.equal(canonicalSHA256(value), canonicalSHA256({ a: { a: 1, b: 2 }, z: value.z }));
});

test('canonical SHA-256 handles unexpected Firestore references without traversing SDK internals', async () => {
  const db = new Firestore({ projectId: 'demo-marra-rules' });
  try {
    const reference = db.doc('synthetic-private/synthetic-document');
    assert.doesNotThrow(() => JSON.parse(canonicalJSON(reference)));
    const before = canonicalSHA256(reference);
    db.settings({ ignoreUndefinedProperties: true });
    assert.equal(canonicalSHA256(reference), before);
    assert.match(canonicalSHA256({ unexpected: db.doc('synthetic-private/synthetic-document') }), /^[0-9a-f]{64}$/);
    assert.notEqual(canonicalSHA256(db.doc('synthetic-private/first')), canonicalSHA256(db.doc('synthetic-private/second')));
  } finally { await db.terminate(); }
});

test('plan is default and both explicitly allowed projects parse', () => {
  assert.equal(parseOptions(flags).command, 'plan');
  for (const project of ['marra-dev-r80', 'marra-aad9c']) {
    assert.equal(parseOptions(['verify', '--project', project, '--model-key', modelKey, '--gate-receipt', gateReceiptPath]).project, project);
  }
  assert.equal(parseOptions(['apply', ...flags, '--yes']).yes, true);
  assert.equal(parseOptions(['set-model-key', ...flags, '--yes']).command, 'set-model-key');
});

for (const command of ['apply', 'set-model-key']) {
  test(`${command} refuses without explicit --yes`, () => {
    assert.throws(() => parseOptions([command, ...flags]), /requires --yes/);
  });
}

test('project selection is required, exact and rejects demo projects', () => {
  for (const project of ['', 'demo-marra-rules', 'other-project', 'marra-dev-r80 ', 'MARRA-AAD9C']) {
    assert.throws(() => parseOptions(['--project', project, '--model-key', 'seed-test-model']), /--project must/);
  }
  assert.throws(() => parseOptions(['--model-key', 'seed-test-model']), /--project must/);
});

test('every command requires an explicit model key with the clients identifier alphabet and length', () => {
  for (const command of ['plan', 'apply', 'verify', 'set-model-key']) {
    assert.throws(() => parseOptions([command, '--project', 'marra-dev-r80', '--yes']), /--model-key must/);
  }
  for (const key of ['', 'a'.repeat(129), 'a/b', 'a b', 'é', 'model\n', '\u001f', '\u001e']) {
    assert.throws(() => intendedDocuments(key), /--model-key must/);
  }
  assert.doesNotThrow(() => validateModelKey('a'.repeat(128)));
});

for (const command of ['plan', 'apply', 'verify']) {
  test(`${command} requires a gate receipt before any SDK initialization`, () => {
    assert.throws(() => parseOptions([command, '--project', 'marra-dev-r80', '--model-key', modelKey, '--yes']), /--gate-receipt is required/);
  });
}

test('set-model-key does not require a receipt because it never touches a manifest', () => {
  assert.equal(parseOptions(['set-model-key', '--project', 'marra-dev-r80', '--model-key', 'Model_1.2-a', '--yes']).gateReceiptPath, undefined);
});

test('generic failures expose only known error codes and never arbitrary error properties', () => {
  const hidden = 'fictional-sensitive-value';
  for (const code of [1, 7, 16, 'PERMISSION_DENIED', 'failed-precondition', 'app/invalid-credential', 'firestore/missing-dependencies']) {
    assert.equal(safeErrorCode({ code, message: hidden, details: hidden, stack: hidden, cause: hidden }), code);
  }
  for (const code of [0, 17, -1, 7.5, '7', hidden, `app/${hidden}`, 'permission-denied\n', { secret: hidden }, undefined]) {
    assert.equal(safeErrorCode({ code, message: hidden }), 'unknown');
  }
  assert.equal(safeErrorCode(null), 'unknown');
});

test('unknown commands, flags, repeated flags and credential-file arguments refuse', () => {
  for (const args of [
    ['delete', ...flags], ['plan', 'apply', ...flags], [...flags, '--unknown'],
    [...flags, '--project', 'marra-aad9c'], [...flags, '--model-key', 'other'],
    ['apply', ...flags, '--yes', '--yes'], [...flags, '--gate-receipt', gateReceiptPath], [...flags, '--credentials', 'forbidden-key-file.json'],
  ]) assert.throws(() => parseOptions(args));
});

const emulatorVariables = [
  'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_EMULATOR_HUB',
  'FIREBASE_DATABASE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST', 'STORAGE_EMULATOR_HOST',
  'PUBSUB_EMULATOR_HOST', 'CLOUD_TASKS_EMULATOR_HOST', 'DATA_CONNECT_EMULATOR_HOST',
  'CUSTOM_EMULATOR_ENDPOINT', 'firestore_emulator_host',
];
for (const variable of emulatorVariables) {
  test(`production rejects ${variable} even when empty`, () => {
    assert.throws(() => assertProductionEnvironment({ [variable]: '127.0.0.1:8088' }), /Emulator/);
    assert.throws(() => assertProductionEnvironment({ [variable]: '' }), /Emulator/);
  });
}

test('ADC key-file environment is rejected by presence, never by reading its file', () => {
  for (const value of ['', 'forbidden-key-file.json']) {
    assert.throws(() => assertProductionEnvironment({ GOOGLE_APPLICATION_CREDENTIALS: value }), /GOOGLE_APPLICATION_CREDENTIALS/);
  }
  assert.doesNotThrow(() => assertProductionEnvironment({ GCLOUD_PROJECT: 'unused-project' }));
});

test('production entry point rejects unsafe invocation before initializing ADC or Firestore', () => {
  const cleanEnvironment = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/EMULATOR/i.test(name) && name.toUpperCase() !== 'GOOGLE_APPLICATION_CREDENTIALS'));
  const entry = fileURLToPath(new URL('./seed.mjs', import.meta.url));
  for (const [args, environment, message] of [
    [['--project', 'demo-marra-rules', '--model-key', 'seed-test-model'], {}, '--project must'],
    [['apply', ...flags], {}, 'requires --yes'],
    [['plan', '--project', 'marra-dev-r80', '--model-key', modelKey], {}, '--gate-receipt is required'],
    [['plan', '--project', 'marra-dev-r80', '--model-key', modelKey, '--gate-receipt', 'fictional-missing-receipt.json'], {}, 'Gate receipt could not be read'],
    [flags, { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8088' }, 'Emulator'],
    [flags, { FIREBASE_AUTH_EMULATOR_HOST: '' }, 'Emulator'],
    [flags, { GOOGLE_APPLICATION_CREDENTIALS: 'forbidden-key-file.json' }, 'GOOGLE_APPLICATION_CREDENTIALS'],
  ]) {
    const result = spawnSync(process.execPath, [entry, ...args], { env: { ...cleanEnvironment, ...environment }, encoding: 'utf8', timeout: 10000 });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.includes(message));
    assert.equal(result.stderr.includes('forbidden-key-file.json'), false);
  }
});
