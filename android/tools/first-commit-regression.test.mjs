import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import { baseSeed, commitScenario, commitmentScenario, googleTokenFor, member } from '../../firebase/test/fixtures.mjs';

const projectId = 'demo-marra-android';
const host = '127.0.0.1';
const port = 8089;
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, `${host}:${port}`);
assert.equal(process.env.GCLOUD_PROJECT, projectId);
const rules = await readFile(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8');
const environment = await initializeTestEnvironment({ projectId, firestore: { host, port, rules } });
try {
  await test('6.2 missing parent and marker GETs return server-confirmed absence', async () => {
    await environment.clearFirestore();
    const scenario = commitScenario({ first: true });
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await runTransaction(db, transaction => {
        for (const [path, data] of Object.entries(baseSeed())) transaction.set(doc(db, path), data);
        return Promise.resolve();
      });
    });
    const db = environment.authenticatedContext(scenario.uid, googleTokenFor(scenario.uid)).firestore();
    for (const path of [`templates/${scenario.hash}`, `retired/${scenario.hash}`]) {
      const missing = await assertSucceeds(getDocFromServer(doc(db, path)));
      assert.equal(missing.metadata.fromCache, false);
      assert.equal(missing.exists(), false);
    }
  });
  await test('all four explicit first-commit companion reads allow absence', async () => {
    const scenario = commitScenario({ first: true });
    const db = environment.authenticatedContext(scenario.uid, googleTokenFor(scenario.uid)).firestore();
    const paths = [scenario.target, `usage/${member(scenario.uid)}`, 'settings/security', 'settings/contracts'];
    for (const path of paths) await assertSucceeds(getDocFromServer(doc(db, path)));
  });
  await test('explicit first commitment succeeds atomically without a parent read', async () => {
    const scenario = commitScenario({ first: true });
    const db = environment.authenticatedContext(scenario.uid, googleTokenFor(scenario.uid)).firestore();
    // Mirrors FirebaseProtocolClient.firstCommitReadPaths; no denied read is caught or downgraded.
    const paths = [scenario.target, `usage/${member(scenario.uid)}`, 'settings/security', 'settings/contracts'];
    await assertSucceeds(runTransaction(db, async transaction => {
      for (const path of paths) await transaction.get(doc(db, path));
      for (const operation of scenario.writes) transaction.set(doc(db, operation.path), operation.data);
    }));
    assert.deepEqual((await getDocFromServer(doc(db, `templates/${scenario.hash}`))).data(), scenario.parent);
    assert.equal((await getDocFromServer(doc(db, scenario.target))).data().withdrawn, false);
    assert.equal((await getDocFromServer(doc(db, `usage/${member(scenario.uid)}`))).data().used, 1);
  });
  await test('blind start against an existing commitment cannot overwrite or charge', async () => {
    const scenario = commitScenario({ first: true, uid: 'synthetic-racing-teacher' });
    const db = environment.authenticatedContext(scenario.uid, googleTokenFor(scenario.uid)).firestore();
    const paths = [scenario.target, `usage/${member(scenario.uid)}`, 'settings/security', 'settings/contracts'];
    await assertFails(runTransaction(db, async transaction => {
      for (const path of paths) await transaction.get(doc(db, path));
      for (const operation of scenario.writes) transaction.set(doc(db, operation.path), operation.data);
    }));
    assert.equal((await getDocFromServer(doc(db, scenario.target))).exists(), false);
    assert.equal((await getDocFromServer(doc(db, `usage/${member(scenario.uid)}`))).exists(), false);
    assert.deepEqual((await getDocFromServer(doc(db, `templates/${scenario.hash}`))).data(), scenario.parent);
  });
  await test('two Firebase UIDs for one Google subject cannot create a second member or quorum', async () => {
    await environment.clearFirestore();
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const [path, data] of Object.entries(baseSeed())) {
        await runTransaction(db, transaction => { transaction.set(doc(db, path), data); return Promise.resolve(); });
      }
    });
    const subject = 'synthetic-shared-google-subject';
    const first = commitScenario({ first: true, uid: subject });
    const one = environment.authenticatedContext('synthetic-firebase-session-one', googleTokenFor(subject)).firestore();
    await assertSucceeds(runTransaction(one, async transaction => {
      await transaction.get(doc(one, first.target));
      await transaction.get(doc(one, `usage/${member(subject)}`));
      for (const operation of first.writes) transaction.set(doc(one, operation.path), operation.data);
    }));
    const second = commitScenario({ uid: subject });
    second.writes.at(-1).data.used = 2;
    const two = environment.authenticatedContext('synthetic-firebase-session-two', googleTokenFor(subject)).firestore();
    assert.equal((await getDocFromServer(doc(two, first.target))).exists(), true);
    await assertFails(runTransaction(two, async transaction => {
      await transaction.get(doc(two, first.target));
      await transaction.get(doc(two, `usage/${member(subject)}`));
      for (const operation of second.writes) transaction.set(doc(two, operation.path), operation.data);
    }));
    assert.equal((await getDocFromServer(doc(two, `templates/${first.hash}`))).data().teacherCount, 1);
    assert.equal((await getDocFromServer(doc(two, `usage/${member(subject)}`))).data().used, 1);
  });
  await test('current contract accepts an indexed reading proposal batch', async () => {
    await environment.clearFirestore();
    const scenario = commitmentScenario({ indexed: true });
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const [path, data] of Object.entries(scenario.seed)) {
        await runTransaction(db, transaction => { transaction.set(doc(db, path), data); return Promise.resolve(); });
      }
    });
    const db = environment.authenticatedContext(scenario.uid, googleTokenFor(scenario.uid)).firestore();
    await assertSucceeds(runTransaction(db, async transaction => {
      for (const operation of scenario.writes) transaction.set(doc(db, operation.path), operation.data);
    }));
  });
} finally {
  await environment.cleanup();
}
