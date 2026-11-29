import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDocFromServer, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { baseSeed, readyTemplate, hashP, googleToken, googleTokenFor, revealScenario, retirementScenario,
  oldTime, teacher, member, uidB, uidC, usage } from '../../firebase/test/fixtures.mjs';

const projectId = 'demo-marra-android';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8089');
assert.equal(process.env.GCLOUD_PROJECT, projectId);
const environment = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8089,
  rules: await readFile(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8') } });

async function seed(documents) {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const [path, data] of Object.entries(documents)) await setDoc(doc(db, path), data);
  });
}

async function commit(db, operations) {
  const batch = writeBatch(db);
  for (const operation of operations) {
    const reference = doc(db, operation.path);
    if (operation.op === 'delete') batch.delete(reference);
    else if (operation.op === 'update') batch.update(reference, operation.data);
    else batch.set(reference, operation.data);
  }
  await batch.commit();
}

try {
  await test('a non-teacher parent read is denied after trust is lost while bare reader controls still allow', async () => {
    await environment.clearFirestore();
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const [path, data] of Object.entries(baseSeed())) await setDoc(doc(db, path), data);
      await setDoc(doc(db, `templates/${hashP}`), readyTemplate());
    });
    const db = environment.authenticatedContext('synthetic-reader', googleToken).firestore();
    assert.equal((await getDocFromServer(doc(db, `templates/${hashP}`))).exists(), true);
    await environment.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), `templates/${hashP}`),
      { ...readyTemplate(), trusted: false, teacherCount: 1 }));
    await assert.rejects(getDocFromServer(doc(db, `templates/${hashP}`)), { code: 'permission-denied' });
    const marker = await getDocFromServer(doc(db, `retired/${hashP}`));
    assert.equal(marker.metadata.fromCache, false);
    assert.equal(marker.exists(), false, 'Bare parent denial is not retirement or absence evidence');
    assert.equal((await getDocFromServer(doc(db, 'settings/contracts'))).exists(), true);
  });
  await test('a teacher can individually read a taken-down parent and obtain quarantine evidence', async () => {
    await environment.clearFirestore();
    const ready = readyTemplate();
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const [path, data] of Object.entries(baseSeed())) await setDoc(doc(db, path), data);
      await setDoc(doc(db, `templates/${hashP}`), ready);
      await setDoc(doc(db, `templates/${hashP}/teachers/${member(uidB)}`), teacher(hashP));
    });
    const db = environment.authenticatedContext('synthetic-teacher-session', googleToken).firestore();
    await environment.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), `templates/${hashP}`),
      { ...ready, trusted: false, teacherCount: 1, typeSupport: { [ready.typing.digest]: 1 } }));
    const parent = await getDocFromServer(doc(db, `templates/${hashP}`));
    assert.equal(parent.exists(), true);
    assert.equal(parent.data().trusted, false);
    // The successful exact GET supplies the readiness evidence used by LibraryDownload.
  });
  await test('a deleted exact bound reading is server-missing while the parent remains public', async () => {
    const scenario = revealScenario({ tariff: false });
    await environment.clearFirestore();
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const [path, data] of Object.entries(scenario.seed)) await setDoc(doc(db, path), data);
      await setDoc(doc(db, scenario.target), { ...scenario.reading,
        confirmation: { ...scenario.reading.confirmation, confirmedAt: oldTime } });
    });
    const db = environment.authenticatedContext('synthetic-reader', googleToken).firestore();
    assert.equal((await getDocFromServer(doc(db, scenario.target))).exists(), true);
    await environment.withSecurityRulesDisabled(context => deleteDoc(doc(context.firestore(), scenario.target)));
    assert.equal((await getDocFromServer(doc(db, `templates/${scenario.hash}`))).exists(), true);
    const missingBoundReading = await getDocFromServer(doc(db, scenario.target));
    assert.equal(missingBoundReading.exists(), false);
    // Exact-digest validation must signal quarantine here; no other confirmed digest is substituted.
  });
  await test('retirement, independent reader quarantine evidence and paid salted quorum re-trust lifecycle', async () => {
    const retirement = retirementScenario();
    const path = `templates/${retirement.hash}`;
    const markerPath = `retired/${retirement.hash}`;
    const own = retirement.seed[retirement.target];
    const typing = own.typeVote;
    const vote = own.senderVote;
    const pair = Object.keys(retirement.seed[path].senderSupport)[0];
    await seed(retirement.seed);
    const contributor = environment.authenticatedContext(retirement.uid, googleTokenFor(retirement.uid)).firestore();
    const reader = environment.authenticatedContext('synthetic-ordinary-reader', googleTokenFor('synthetic-ordinary-reader')).firestore();
    assert.equal((await getDocFromServer(doc(reader, path))).data().trusted, true);
    const absent = await getDocFromServer(doc(contributor, markerPath));
    assert.equal(absent.metadata.fromCache, false);
    assert.equal(absent.exists(), false, '6.2 probe selects the four-write retirement');
    assert.equal(retirement.writes.length, 4);
    await commit(contributor, retirement.writes);

    const [parentResult, markerResult] = await Promise.allSettled([
      getDocFromServer(doc(reader, path)), getDocFromServer(doc(reader, markerPath)),
    ]);
    assert.equal(parentResult.status, 'rejected');
    assert.equal(parentResult.reason.code, 'permission-denied');
    assert.equal(markerResult.status, 'fulfilled');
    assert.equal(markerResult.value.metadata.fromCache, false);
    assert.deepEqual(Object.keys(markerResult.value.data()), ['retiredAt'], 'Independent marker evidence requires quarantine despite denied parent');
    const retiredParent = (await getDocFromServer(doc(contributor, path))).data();
    assert.equal(retiredParent.teacherCount, 1);
    assert.equal(retiredParent.trusted, false);
    const tombstone = (await getDocFromServer(doc(contributor, retirement.target))).data();
    assert.ok(markerResult.value.data().retiredAt.isEqual(tombstone.withdrawnAt));
    assert.equal((await getDocFromServer(doc(contributor, `usage/${member(retirement.uid)}`))).exists(), false, 'Withdrawal remains uncharged');

    const joiner = environment.authenticatedContext(uidC, googleTokenFor(uidC)).firestore();
    const target = `${path}/teachers/${member(uidC)}`;
    await assert.rejects(getDocFromServer(doc(joiner, path)), { code: 'permission-denied' });
    const join = [
      { path, data: { teacherCount: 2, trusted: true }, op: 'update' },
      { path: target, data: teacher(retirement.hash, { createdAt: serverTimestamp() }) },
      { path: `usage/${member(uidC)}`, data: usage('commit', target) },
      { path: markerPath, op: 'delete' },
    ];
    assert.equal((await getDocFromServer(doc(joiner, markerPath))).exists(), true);
    await assert.rejects(commit(joiner, join.slice(0, -1)), { code: 'permission-denied' });
    assert.equal((await getDocFromServer(doc(joiner, target))).exists(), false, 'A denied re-trust batch does not create membership');
    assert.equal((await getDocFromServer(doc(joiner, `usage/${member(uidC)}`))).exists(), false, 'A denied re-trust batch does not charge');
    await commit(joiner, join);
    const markerAfter = await getDocFromServer(doc(reader, markerPath));
    assert.equal(markerAfter.metadata.fromCache, false);
    assert.equal(markerAfter.exists(), false);
    const trustedParent = (await getDocFromServer(doc(reader, path))).data();
    assert.equal(trustedParent.trusted, true);
    assert.equal(trustedParent.typeSupport[typing.digest], 1, 'Marker removal alone does not restore ordinary typing readiness');
    assert.equal(trustedParent.senderSupport[pair], 1, 'Marker removal alone does not restore sender readiness');
    const charged = (await getDocFromServer(doc(joiner, `usage/${member(uidC)}`))).data();
    assert.equal(charged.used, 1);
    assert.match(charged.tagSalt, /^[0-9A-F]{64}$/);

    const typedParent = { ...trustedParent, typeSupport: { [typing.digest]: 2 } };
    const joinedTeacher = (await getDocFromServer(doc(joiner, target))).data();
    await commit(joiner, [
      { path, data: typedParent, op: 'update' },
      { path: target, data: { ...joinedTeacher, typeVote: typing }, op: 'update' },
      { path: `usage/${member(uidC)}`, data: usage('type', target, 2) },
    ]);
    const senderParent = { ...typedParent, senderSupport: { [pair]: 2 } };
    await commit(joiner, [
      { path, data: senderParent, op: 'update' },
      { path: target, data: { ...joinedTeacher, typeVote: typing, senderVote: vote }, op: 'update' },
      { path: `usage/${member(uidC)}`, data: usage('sender', target, 3) },
    ]);
    const restored = (await getDocFromServer(doc(reader, path))).data();
    assert.deepEqual(restored, senderParent);
    assert.equal((await getDocFromServer(doc(reader, markerPath))).exists(), false);
    const exactReading = await getDocFromServer(doc(reader, `readings/${retirement.hash}/confirmed/${vote.plan.readingDigest}`));
    assert.equal(exactReading.data().digest, vote.plan.readingDigest);
    assert.equal(exactReading.data().payload.typingDigest, typing.digest);
    assert.equal(restored.senderPlans[pair].readingDigest, exactReading.data().digest, 'Restoration retains exact bound reading and sender plan');
  });
  await test('Admin marker probe supplies the blocking warning and Rules deny client deletion atomically', async () => {
    const retirement = retirementScenario();
    const path = `templates/${retirement.hash}`;
    const markerPath = `retired/${retirement.hash}`;
    const parent = retirement.writes[0].data;
    await seed({ ...retirement.seed, [path]: parent, [markerPath]: { retiredAt: oldTime, admin: true } });
    const db = environment.authenticatedContext(uidC, googleTokenFor(uidC)).firestore();
    const marker = await getDocFromServer(doc(db, markerPath));
    assert.equal(marker.metadata.fromCache, false);
    assert.equal(marker.data().admin, true, 'Server probe supplies Admin-marker warning evidence before any join');
    const target = `${path}/teachers/${member(uidC)}`;
    const usagePath = `usage/${member(uidC)}`;
    const join = [
      { path, data: { ...parent, teacherCount: 2, trusted: true }, op: 'update' },
      { path: target, data: teacher(retirement.hash, { createdAt: serverTimestamp() }) },
      { path: usagePath, data: usage('commit', target) },
      { path: markerPath, op: 'delete' },
    ];
    await assert.rejects(deleteDoc(doc(db, markerPath)), { code: 'permission-denied' });
    await assert.rejects(commit(db, join), { code: 'permission-denied' });
    await assert.rejects(commit(db, join.slice(0, -1)), { code: 'permission-denied' });
    assert.equal((await getDocFromServer(doc(db, markerPath))).data().admin, true);
    assert.equal((await getDocFromServer(doc(db, target))).exists(), false);
    assert.equal((await getDocFromServer(doc(db, usagePath))).exists(), false);
    await environment.withSecurityRulesDisabled(async context => {
      assert.deepEqual((await getDocFromServer(doc(context.firestore(), path))).data(), parent);
    });
  });
} finally { await environment.cleanup(); }
