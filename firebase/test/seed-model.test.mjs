import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { Firestore } from 'firebase-admin/firestore';
import { doc, getDoc, setLogLevel } from 'firebase/firestore';
import { createEnvironment, PROJECT_ID, scenarioDatabase, submitScenario } from './common.mjs';
import * as f from './fixtures.mjs';
import { intendedDocuments } from '../seed/intended.mjs';
import { loadGateReceipt } from '../seed/receipt.mjs';
import { gateReceiptPath } from '../seed/fixtures/receipt.mjs';
import { runSeed } from '../seed/seed.mjs';

const modelKey = 'gemini-nano-stable-a';
let env, db, gateReceipt;

before(async () => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8088');
  assert.equal(process.env.GCLOUD_PROJECT, PROJECT_ID);
  gateReceipt = await loadGateReceipt(gateReceiptPath, modelKey);
  setLogLevel('silent');
  env = await createEnvironment();
  db = new Firestore({ projectId: PROJECT_ID, host: '127.0.0.1:8088', ssl: false });
});
beforeEach(async () => { await env.clearFirestore(); });
after(async () => { await db?.terminate(); await env?.cleanup(); });

async function seedOnly() {
  assert.equal(await runSeed(db, { command: 'apply', modelKey, gateReceiptPath, yes: true }, () => {}), true);
  const documents = intendedDocuments(modelKey, gateReceipt), paths = [];
  for (const collection of await db.listCollections()) {
    for (const snapshot of (await collection.get()).docs) {
      paths.push(snapshot.ref.path);
      assert.deepEqual(snapshot.data(), documents[snapshot.ref.path]);
    }
  }
  assert.deepEqual(paths.sort(), Object.keys(documents).sort());
  return paths;
}

async function submitCharged(uid, action, target, writes) {
  const usagePath = `usage/${f.member(uid)}`, prior = await db.doc(usagePath).get();
  return submitScenario(env, f.charged(action, prior.exists ? { [usagePath]: prior.data() } : {}, uid, action, target, writes));
}

async function castTypeVote(uid, hash, typing) {
  const path = `templates/${hash}`, target = `${path}/teachers/${f.member(uid)}`;
  const client = scenarioDatabase(env, { uid });
  const parent = (await getDoc(doc(client, path))).data(), own = (await getDoc(doc(client, target))).data();
  const support = (parent.typeSupport[typing.digest] ?? 0) + 1;
  await submitCharged(uid, 'type', target, [
    f.write(path, { ...parent, typeSupport: { ...parent.typeSupport, [typing.digest]: support }, typing: parent.typing ?? (support >= 2 && support * 2 > parent.teacherCount ? typing : null) }),
    f.write(target, { ...own, typeVote: typing }),
  ]);
}

async function prepareReading() {
  const first = f.commitScenario({ first: true, uid: f.uidA });
  const second = f.commitScenario({ uid: f.uidB });
  assert.equal(first.hash, '953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2');
  assert.equal(first.hash, second.hash);
  await submitScenario(env, first);
  assert.deepEqual((await db.doc(`templates/${first.hash}`).get()).data(), first.parent);
  await submitScenario(env, second);
  assert.deepEqual((await db.doc(`templates/${first.hash}`).get()).data(), second.parent);
  const typing = f.typing();
  await castTypeVote(f.uidA, first.hash, typing);
  await castTypeVote(f.uidB, first.hash, typing);
  const parent = (await db.doc(`templates/${first.hash}`).get()).data();
  assert.equal(parent.revealed, true);
  assert.equal(parent.trusted, true);
  assert.deepEqual(parent.typing, typing);
  assert.equal(parent.typeSupport[typing.digest], 2);
  return f.revealScenario({ anchors: f.anchorsP, slots: typing.slots, tariff: false, mutatePayload: payload => {
    payload.modelKey = modelKey;
    payload.modelVersion = gateReceipt.modelVersion;
  } });
}

async function propose(reading) {
  const proposal = f.commitmentScenario({ indexed: true });
  assert.equal(proposal.hash, reading.hash);
  proposal.writes[0].data.digest = reading.digest;
  await submitCharged(f.uidA, 'reading-propose', proposal.target, proposal.writes.slice(0, -1));
}

test('only the seed documents enable the complete reading and two-listener sender lifecycle', async () => {
  const seededPaths = await seedOnly();
  const reading = await prepareReading();
  await propose(reading);
  assert.deepEqual(seededPaths, ['models/gemini-nano-stable-a', 'settings/contracts', 'settings/security']);
  const proposal = (await db.doc(reading.proposalPath).get()).data();
  const createdAt = (await getDoc(doc(scenarioDatabase(env, { uid: f.uidA }), reading.proposalPath))).data().createdAt;
  assert.equal(proposal.status, 'pending');
  assert.equal(proposal.digest, reading.digest);
  const blind = f.commitmentScenario({ blind: true });
  blind.writes[0].data.digest = reading.digest;
  await submitCharged(f.uidB, 'reading-blind', blind.target, blind.writes.slice(0, -1));
  const blindBefore = (await db.doc(reading.blindPath).get()).data();
  assert.equal(blindBefore.digest, reading.digest);
  assert.notEqual(blindBefore.accountTag, proposal.proposerTag);
  await submitCharged(f.uidB, 'reading-confirm', reading.target, [f.write(reading.target, { ...reading.reading, createdAt })]);
  const confirmed = (await db.doc(reading.target).get()).data();
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(confirmed.digest, f.sha(f.readingWire(confirmed.payload)));
  assert.equal(confirmed.payload.modelKey, modelKey);
  assert.equal(confirmed.payload.modelVersion, gateReceipt.modelVersion);
  assert.equal(confirmed.confirmation.modelKey, modelKey);
  assert.equal(confirmed.confirmation.modelVersion, gateReceipt.modelVersion);
  assert.ok(confirmed.createdAt.isEqual(proposal.createdAt));
  assert.deepEqual((await db.doc(reading.proposalPath).get()).data(), proposal);
  assert.deepEqual((await db.doc(reading.blindPath).get()).data(), blindBefore);

  const path = `templates/${reading.hash}`, typing = f.typing();
  const plan = { readingDigest: reading.digest, typingDigest: typing.digest, kind: confirmed.payload.kind, effect: confirmed.payload.effect, feeMode: confirmed.payload.feeMode };
  const pair = f.senderPair(f.senderKey, reading.digest), listeners = ['synthetic-seed-listener-a', 'synthetic-seed-listener-b'];
  for (const uid of listeners) {
    const joining = f.commitScenario({ later: true, uid, source: 'listener' });
    const before = (await db.doc(path).get()).data();
    joining.writes[0].data = { ...before, teacherCount: before.teacherCount + 1 };
    await submitCharged(uid, 'commit', joining.target, joining.writes.slice(0, -1));
    await castTypeVote(uid, reading.hash, typing);
    const parent = (await db.doc(path).get()).data(), own = (await getDoc(doc(scenarioDatabase(env, { uid }), joining.target))).data();
    assert.equal(own.source, 'listener');
    await submitCharged(uid, 'sender', joining.target, [
      f.write(path, { ...parent, senderSupport: { ...parent.senderSupport, [pair]: (parent.senderSupport[pair] ?? 0) + 1 }, senderPlans: { ...parent.senderPlans, [pair]: plan } }),
      f.write(joining.target, { ...own, senderVote: { key: f.senderKey, plan } }),
    ]);
    const voted = (await db.doc(joining.target).get()).data();
    assert.deepEqual(voted.typeVote, typing);
    assert.deepEqual(voted.senderVote, { key: f.senderKey, plan });
    assert.equal((await db.doc(`usage/${f.member(uid)}`).get()).get('used'), 3);
  }
  const parent = (await db.doc(path).get()).data();
  assert.equal(parent.teacherCount, 4);
  assert.equal(parent.typeSupport[typing.digest], 4);
  assert.equal(parent.senderSupport[pair], 2);
  assert.deepEqual(parent.senderPlans[pair], plan);
  assert.equal((await db.doc(`usage/${f.member(f.uidA)}`).get()).get('used'), 3);
  assert.equal((await db.doc(`usage/${f.member(f.uidB)}`).get()).get('used'), 4);
  assert.equal((await db.doc('models/fixture-model').get()).exists, false);
  assert.equal((await db.collection('tariffs').get()).empty, true);
});

for (const state of ['absent', 'disabled']) {
  test(`a ${state} seeded manifest denies a reading proposal atomically`, async () => {
    await seedOnly();
    const reading = await prepareReading(), manifest = db.doc(`models/${modelKey}`);
    if (state === 'absent') await manifest.delete();
    else await manifest.update({ enabled: false });
    const usage = await db.doc(`usage/${f.member(f.uidA)}`).get();
    await assert.rejects(propose(reading), error => error.code === 'permission-denied');
    assert.equal((await db.doc(reading.proposalPath).get()).exists, false);
    assert.equal((await db.doc(`readings/${reading.hash}/proposalTags/${f.accountTag(reading.hash, f.uidA)}`).get()).exists, false);
    assert.ok((await db.doc(usage.ref.path).get()).updateTime.isEqual(usage.updateTime));
  });
}
