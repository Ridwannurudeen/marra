import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { Firestore } from 'firebase-admin/firestore';
import { setLogLevel } from 'firebase/firestore';
import { createEnvironment, PROJECT_ID, seedDocuments, submitScenario } from '../test/common.mjs';
import * as fixtures from '../test/fixtures.mjs';
import { intendedDocuments } from './intended.mjs';
import { loadGateReceipt } from './receipt.mjs';
import { gateReceiptPath } from './fixtures/receipt.mjs';
import { canonicalJSON, canonicalSHA256, parseOptions, runSeed } from './seed.mjs';

const modelKey = 'gemini-nano-stable-a';
const gateReceipt = await loadGateReceipt(gateReceiptPath, modelKey);
const documents = intendedDocuments(modelKey, gateReceipt);
let env, db;
before(async () => {
  setLogLevel('silent');
  env = await createEnvironment();
  db = new Firestore({ projectId: PROJECT_ID });
});
beforeEach(async () => { await env.clearFirestore(); });
after(async () => { await db?.terminate(); await env?.cleanup(); });

async function execute(command = 'apply', key = modelKey, firestore = db) {
  const logs = [];
  const options = parseOptions([command, '--project', 'marra-dev-r80', '--model-key', key, ...(command === 'set-model-key' ? [] : ['--gate-receipt', gateReceiptPath]), ...(['apply', 'set-model-key'].includes(command) ? ['--yes'] : [])]);
  const passed = await runSeed(firestore, options, line => logs.push(line));
  return { passed, logs };
}

function observeCreates(create) {
  return { doc(path) {
    const ref = db.doc(path);
    return { get: () => ref.get(), create: data => create(path, data, ref) };
  } };
}

test('manifest timestamp round-trips through Firestore for reproducible verification', async () => {
  const path = `models/${modelKey}`;
  await db.doc(path).create(documents[path]);
  assert.deepEqual((await db.doc(path).get()).data(), documents[path]);
});

test('seed commands reuse the validated receipt when its file is no longer available', async () => {
  for (const command of ['plan', 'apply', 'verify']) {
    assert.equal(await runSeed(db, { command, modelKey, gateReceiptPath: 'fictional-receipt-moved-after-validation.json', yes: true }, () => {}, gateReceipt), true);
  }
  assert.deepEqual((await db.doc(`models/${modelKey}`).get()).data(), documents[`models/${modelKey}`]);
});

test('commit is denied without security; the intended seed enables contributions', async () => {
  const first = fixtures.commitScenario({ first: true, uid: fixtures.uidA });
  await seedDocuments(env, { 'settings/contracts': documents['settings/contracts'] });
  await assert.rejects(submitScenario(env, first), error => error.code === 'permission-denied');
  for (const path of [`templates/${first.hash}`, first.target, `usage/${fixtures.member(first.uid)}`]) {
    assert.equal((await db.doc(path).get()).exists, false);
  }
  await execute();
  await submitScenario(env, first);
  assert.deepEqual((await db.doc(`templates/${first.hash}`).get()).data(), first.parent);
});

test('only the three intended documents enable a known-preimage first commit and second-account atomic reveal', async () => {
  await execute();
  assert.deepEqual((await db.listCollections()).map(ref => ref.id), ['models', 'settings']);
  assert.deepEqual((await db.collection('settings').get()).docs.map(snapshot => snapshot.ref.path).sort(), ['settings/contracts', 'settings/security']);
  assert.deepEqual((await db.doc(`models/${modelKey}`).get()).data(), documents[`models/${modelKey}`]);
  const first = fixtures.commitScenario({ first: true, uid: fixtures.uidA });
  const second = fixtures.commitScenario({ uid: fixtures.uidB });
  assert.equal(first.hash, '953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2');
  assert.equal(Buffer.byteLength(fixtures.canonical(fixtures.anchorsP), 'utf8'), 81);
  assert.equal(first.hash, second.hash);
  assert.notEqual(fixtures.member(first.uid), fixtures.member(second.uid));
  await submitScenario(env, first);
  const parent = db.doc(`templates/${first.hash}`);
  assert.deepEqual((await parent.get()).data(), first.parent);
  const teacherA = (await db.doc(first.target).get()).data();
  const usageA = (await db.doc(`usage/${fixtures.member(first.uid)}`).get()).data();
  assert.ok(teacherA.createdAt.isEqual(usageA.updatedAt));
  assert.equal(usageA.used, 1);
  await submitScenario(env, second);
  assert.deepEqual((await parent.get()).data(), second.parent);
  assert.equal((await parent.get()).get('revealed'), true);
  const teacherB = (await db.doc(second.target).get()).data();
  const usageB = (await db.doc(`usage/${fixtures.member(second.uid)}`).get()).data();
  assert.ok(teacherB.createdAt.isEqual(usageB.updatedAt));
  assert.equal(usageB.used, 1);
  assert.deepEqual((await db.doc(first.target).get()).data(), teacherA);
  assert.deepEqual((await db.doc(`usage/${fixtures.member(first.uid)}`).get()).data(), usageA);
  for (const collection of ['tariffs', 'phrasebooks', 'audio', 'readings']) assert.equal((await db.collection(collection).get()).empty, true);
  assert.equal((await db.doc('models/fixture-model').get()).exists, false);
});

test('plan emits field diffs and writes nothing on an empty database', async () => {
  const { logs } = await execute('plan');
  assert.ok(logs.some(line => line.startsWith('settings/contracts.modelKey: <missing>')));
  assert.ok(logs.some(line => line.startsWith('settings/contracts.readingKinds.debit.patterns.additional:')));
  assert.ok(logs.some(line => line.startsWith('settings/security.writesEnabled: <missing>')));
  assert.ok(logs.some(line => line.startsWith(`models/${modelKey}.modelVersion: <missing>`)));
  assert.equal((await db.collection('settings').get()).empty, true);
  assert.equal((await db.collection('models').get()).empty, true);
});

test('plan with differing fields is read-only and withholds remote values and unexpected names', async () => {
  const privateValue = 'synthetic-sensitive-value';
  await db.doc('settings/contracts').create({ ...documents['settings/contracts'], modelKey: privateValue, [privateValue]: privateValue });
  const before = await db.doc('settings/contracts').get();
  const { logs } = await execute('plan');
  assert.equal(logs.join('\n').includes(privateValue), false);
  assert.ok(logs.some(line => line.includes('[unexpected field sha256:')));
  assert.ok((await db.doc('settings/contracts').get()).updateTime.isEqual(before.updateTime));
  assert.equal((await db.doc('settings/security').get()).exists, false);
});

test('plan reports a missing empty verifiedSenderNames map', async () => {
  const contracts = { ...documents['settings/contracts'] };
  delete contracts.verifiedSenderNames;
  await execute();
  await db.doc('settings/contracts').set(contracts);
  const { logs } = await execute('plan');
  assert.ok(logs.includes('settings/contracts.verifiedSenderNames: <missing> -> {}'));
});

test('apply without --yes refuses before any database access', async () => {
  const options = { command: 'apply', modelKey, yes: false };
  await assert.rejects(runSeed(db, options, () => {}), /requires --yes/);
  assert.equal((await db.collection('settings').get()).empty, true);
});

for (const path of Object.keys(documents)) {
  test(`a differing existing ${path} aborts the complete preflight with zero creates`, async () => {
    await db.doc(path).create({ ...documents[path], ...(path.startsWith('models/') ? { modelVersion: 'different-version' } : { version: 'different' }) });
    const before = await db.doc(path).get();
    const creates = [];
    await assert.rejects(execute('apply', modelKey, observeCreates((target, data, ref) => {
      creates.push(target); return ref.create(data);
    })), /Existing document differs/);
    assert.deepEqual(creates, []);
    assert.ok((await db.doc(path).get()).updateTime.isEqual(before.updateTime));
    assert.equal((await db.getAll(...Object.keys(documents).map(target => db.doc(target)))).filter(snapshot => snapshot.exists).length, 1);
  });
}

test('a nested unexpected contract field prevents creating security', async () => {
  const changed = intendedDocuments(modelKey, gateReceipt)['settings/contracts'];
  changed.readingKinds.debit.feeModes.extra = ['none'];
  await db.doc('settings/contracts').create(changed);
  await assert.rejects(execute(), /Existing document differs/);
  assert.equal((await db.doc('settings/security').get()).exists, false);
});

test('apply uses create one document at a time with security last, then identical state is a no-op', async () => {
  const creates = [];
  const observed = observeCreates(async (path, data, ref) => {
    if (path === 'settings/security') {
      assert.deepEqual((await db.doc('settings/contracts').get()).data(), documents['settings/contracts']);
      assert.deepEqual((await db.doc(`models/${modelKey}`).get()).data(), documents[`models/${modelKey}`]);
    }
    creates.push(path);
    return ref.create(data);
  });
  await execute('apply', modelKey, observed);
  assert.deepEqual(creates, Object.keys(documents));
  const before = await db.getAll(...Object.keys(documents).map(path => db.doc(path)));
  const { logs } = await execute('apply', modelKey, observed);
  assert.deepEqual(creates, Object.keys(documents));
  assert.ok(logs.every(line => line.includes('identical (no-op)')));
  const after = await db.getAll(...Object.keys(documents).map(path => db.doc(path)));
  assert.ok(after.every((snapshot, index) => snapshot.updateTime.isEqual(before[index].updateTime)));
});

test('a racing create never overwrites its document or enables security', async () => {
  const creates = [];
  const observed = observeCreates(async (path, data, ref) => {
    creates.push(path);
    await ref.create({ version: 'racing-admin' });
    return ref.create(data);
  });
  await assert.rejects(execute('apply', modelKey, observed), error => error.code === 6);
  assert.deepEqual(creates, ['settings/contracts']);
  assert.deepEqual((await db.doc('settings/contracts').get()).data(), { version: 'racing-admin' });
  assert.equal((await db.doc('settings/security').get()).exists, false);
});

test('a failed security create leaves the completed contracts and manifest prefix', async () => {
  const observed = observeCreates((path, data, ref) => {
    if (path === 'settings/security') throw new Error('synthetic create failure');
    return ref.create(data);
  });
  await assert.rejects(execute('apply', modelKey, observed), /synthetic create failure/);
  assert.deepEqual((await db.doc('settings/contracts').get()).data(), documents['settings/contracts']);
  assert.deepEqual((await db.doc(`models/${modelKey}`).get()).data(), documents[`models/${modelKey}`]);
  assert.equal((await db.doc('settings/security').get()).exists, false);
});

test('a prerequisite changed after its create prevents enabling security', async () => {
  const observed = observeCreates(async (path, data, ref) => {
    const result = await ref.create(data);
    await ref.update({ version: 'changed-after-create' });
    return result;
  });
  await assert.rejects(execute('apply', modelKey, observed), /prerequisite changed/);
  assert.equal((await db.doc('settings/security').get()).exists, false);
});

test('verify reports every actual canonical digest and fails on missing or differing documents', async () => {
  const absent = await execute('verify');
  assert.equal(absent.passed, false);
  assert.equal(absent.logs.filter(line => line.includes('FAIL')).length, 3);
  await execute();
  const before = await db.getAll(...Object.keys(documents).map(path => db.doc(path)));
  const verified = await execute('verify');
  assert.equal(verified.passed, true);
  for (const [path, value] of Object.entries(documents)) assert.ok(verified.logs.includes(`${path}: PASS canonical SHA-256 ${canonicalSHA256(value)}; intended ${canonicalSHA256(value)}`));
  const after = await db.getAll(...Object.keys(documents).map(path => db.doc(path)));
  assert.ok(after.every((snapshot, index) => snapshot.updateTime.isEqual(before[index].updateTime)));
  await db.doc('settings/contracts').update({ modelKey: 'different-model' });
  const mismatch = await execute('verify');
  assert.equal(mismatch.passed, false);
  assert.equal(mismatch.logs.filter(line => line.includes('FAIL')).length, 1);
  assert.equal(mismatch.logs.filter(line => line.includes('PASS')).length, 2);
});

test('set-model-key requires existing contracts and explicit --yes', async () => {
  await assert.rejects(execute('set-model-key', 'next-model'), /must already exist/);
  await execute();
  await assert.rejects(runSeed(db, { command: 'set-model-key', modelKey: 'next-model', yes: false }, () => {}), /requires --yes/);
  assert.deepEqual((await db.doc('settings/contracts').get()).data(), documents['settings/contracts']);
});

test('set-model-key updates exactly one field and preserves an existing model manifest and security', async () => {
  await execute();
  await db.doc('models/retained-model').create({ enabled: false });
  const security = await db.doc('settings/security').get();
  const { logs } = await execute('set-model-key', 'next-model');
  assert.ok(logs[0].startsWith('settings/contracts.modelKey:'));
  assert.deepEqual((await db.doc('settings/contracts').get()).data(), { ...documents['settings/contracts'], modelKey: 'next-model' });
  assert.ok((await db.doc('settings/security').get()).updateTime.isEqual(security.updateTime));
  assert.deepEqual((await db.doc('models/retained-model').get()).data(), { enabled: false });
  const before = await db.doc('settings/contracts').get();
  await execute('set-model-key', 'next-model');
  assert.ok((await db.doc('settings/contracts').get()).updateTime.isEqual(before.updateTime));
});

test('set-model-key refuses a contracts change between the printed diff and its transaction', async () => {
  await execute();
  const racingDatabase = {
    doc: path => db.doc(path),
    async runTransaction(callback) {
      await db.doc('settings/contracts').update({ modelKey: 'racing-model' });
      return db.runTransaction(callback);
    },
  };
  await assert.rejects(execute('set-model-key', 'next-model', racingDatabase), /changed after the diff/);
  assert.equal((await db.doc('settings/contracts').get()).get('modelKey'), 'racing-model');
});

test('plan and verify handle a non-JSON existing field without printing its reference path', async () => {
  const privatePath = 'synthetic-private/synthetic-document';
  await execute();
  await db.doc('settings/contracts').update({ modelKey: db.doc(privatePath) });
  const planned = await execute('plan');
  assert.equal(planned.logs.join('\n').includes(privatePath), false);
  const verified = await execute('verify');
  assert.equal(verified.passed, false);
  assert.equal(verified.logs.length, 3);
  assert.equal(verified.logs.join('\n').includes(privatePath), false);
});

test('plan withholds receipt timestamp and file path while showing the model version and gate digest', async () => {
  const { logs } = await execute('plan');
  const output = logs.join('\n');
  assert.ok(output.includes(gateReceipt.modelVersion));
  assert.ok(output.includes(gateReceipt.gateDigest));
  assert.equal(output.includes(gateReceiptPath), false);
  assert.equal(output.includes(canonicalJSON(gateReceipt.checkedAt)), false);
  assert.ok(logs.includes(`models/${modelKey}.checkedAt: <missing> -> <receipt timestamp withheld>`));
});

for (const path of [
  'readings/synthetic-hash',
  ...['proposals', 'confirmations', 'proposalTags', 'confirmed', 'banned'].map(group => `readings/synthetic-hash/${group}/synthetic-document`),
  'readings/synthetic-hash/unknown/synthetic-document/deep/synthetic-descendant',
]) {
  test(`set-model-key refuses existing readings namespace shape ${path.split('/').filter((_, index) => index % 2 === 0).join('/')}`, async () => {
    await execute();
    await db.doc(path).create({ synthetic: true });
    const before = await db.doc('settings/contracts').get();
    await assert.rejects(execute('set-model-key', 'next-model'), /readings documents exist/);
    await assert.rejects(execute('set-model-key', modelKey), /readings documents exist/);
    assert.ok((await db.doc('settings/contracts').get()).updateTime.isEqual(before.updateTime));
  });
}

test('unrelated collection groups cannot hide an orphan reading and cannot block an empty namespace', async () => {
  await execute();
  for (const group of ['proposals', 'confirmations', 'proposalTags', 'confirmed', 'banned']) await db.doc(`aaa/synthetic/${group}/synthetic`).create({ synthetic: true });
  await db.doc('senderGroups/synthetic/candidates/synthetic/typings/synthetic/confirmations/synthetic').create({ synthetic: true });
  await db.doc('readings-old/synthetic/confirmed/synthetic').create({ synthetic: true });
  await execute('set-model-key', 'next-model');
  await db.doc('readings/synthetic/confirmed/synthetic').create({ synthetic: true });
  await assert.rejects(execute('set-model-key', 'third-model'), /readings documents exist/);
  assert.equal((await db.doc('settings/contracts').get()).get('modelKey'), 'next-model');
});

test('apply reads all three documents before the first create', async () => {
  const events = [];
  const observed = { doc(path) {
    const ref = db.doc(path);
    return {
      get() { events.push(`get:${path}`); return ref.get(); },
      create(data) { events.push(`create:${path}`); return ref.create(data); },
    };
  } };
  await execute('apply', modelKey, observed);
  assert.deepEqual(events.slice(0, 3), Object.keys(documents).map(path => `get:${path}`));
  assert.equal(events[3], 'create:settings/contracts');
});

test('a manifest changed after its create prevents enabling security', async () => {
  const observed = observeCreates(async (path, data, ref) => {
    const result = await ref.create(data);
    if (path.startsWith('models/')) await ref.update({ enabled: false });
    return result;
  });
  await assert.rejects(execute('apply', modelKey, observed), /prerequisite changed/);
  assert.equal((await db.doc('settings/security').get()).exists, false);
});

for (const command of ['plan', 'apply', 'verify']) {
  test(`${command} refuses a missing or mismatched receipt before any database access`, async () => {
    const untouched = { doc() { assert.fail('Receipt must be validated before database access'); } };
    await assert.rejects(runSeed(untouched, { command, modelKey, yes: true }, () => {}), /--gate-receipt is required/);
    await assert.rejects(runSeed(untouched, { command, modelKey: 'other-model', gateReceiptPath, yes: true }, () => {}), /must equal the receipt modelKey/);
  });
}

for (const state of ['absent', 'disabled']) {
  test(`verify fails when the manifest is ${state}`, async () => {
    await execute();
    if (state === 'absent') await db.doc(`models/${modelKey}`).delete();
    else await db.doc(`models/${modelKey}`).update({ enabled: false });
    const result = await execute('verify');
    assert.equal(result.passed, false);
    assert.equal(result.logs.filter(line => line.includes('FAIL')).length, 1);
    assert.ok(result.logs.some(line => line.startsWith(`models/${modelKey}: FAIL`)));
  });
}

test('set-model-key needs no collection-group indexes for an empty namespace', async () => {
  await execute();
  const noIndexes = {
    doc: path => db.doc(path),
    collection: path => db.collection(path),
    runTransaction: callback => db.runTransaction(callback),
    collectionGroup() { assert.fail('Index-dependent collection-group queries must not be used'); },
  };
  await execute('set-model-key', 'next-model', noIndexes);
  assert.equal((await db.doc('settings/contracts').get()).get('modelKey'), 'next-model');
});

test('set-model-key refuses an enumeration failure without updating contracts', async () => {
  await execute();
  const before = await db.doc('settings/contracts').get();
  const unavailable = {
    doc: path => db.doc(path),
    runTransaction: callback => db.runTransaction(callback),
    collection: () => ({ listDocuments: async () => { throw Object.assign(new Error('fictional enumeration failure'), { code: 14 }); } }),
  };
  await assert.rejects(execute('set-model-key', 'next-model', unavailable), error => error.code === 14);
  assert.ok((await db.doc('settings/contracts').get()).updateTime.isEqual(before.updateTime));
});
