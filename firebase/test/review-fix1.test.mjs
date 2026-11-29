import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { createEnvironment, assertAllowed, assertCleanDenial, submitScenario, scenarioDatabase, coverage, saveResult, loadRules, productionSource, sha } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});

test('ER1 real pre-reveal withdrawal denies count-0 bypasses and permits a different listener restart',async()=>{
  const source=await productionSource();
  await loadRules(source);
  const first=f.commitScenario({first:true,uid:f.uidA}),withdrawal=f.withdrawalScenario({preReveal:true}),fresh=f.commitScenario({zero:true});
  await assertAllowed(env,first);
  const path=`templates/${first.hash}`,own=scenarioDatabase(env,first),other=scenarioDatabase(env,fresh);
  assert.deepEqual((await getDoc(doc(own,path))).data(),{revealed:false,teacherCount:1,trusted:false});
  const beforeTeacher=(await getDoc(doc(own,first.target))).data(),beforeUsage=(await getDoc(doc(own,`usage/${f.member(first.uid)}`))).data();
  assert.equal(beforeTeacher.source,'listener');assert.equal(beforeTeacher.withdrawn,false);
  withdrawal.writes[1].data={...beforeTeacher,withdrawn:true,withdrawnAt:serverTimestamp()};
  await submitScenario(env,withdrawal);
  const zeroParent={revealed:false,teacherCount:0,trusted:false},tombstone=(await getDoc(doc(own,first.target))).data();
  assert.deepEqual((await getDoc(doc(own,path))).data(),zeroParent);
  assert.deepEqual({...tombstone,withdrawnAt:null},{...beforeTeacher,withdrawn:true});
  assert.notEqual(tombstone.withdrawnAt,null);
  assert.deepEqual((await getDoc(doc(own,`usage/${f.member(first.uid)}`))).data(),beforeUsage);
  assert.equal((await coverage()).errors.length,0);

  const tombstoned=f.commitScenario({zero:true,uid:f.uidA});
  tombstoned.writes.at(-1).data.used=beforeUsage.used+1;
  const pasteReveal=f.commitScenario({source:'paste'});
  Object.assign(pasteReveal.writes[0].data,{teacherCount:1,trusted:false});
  const denied=[
    ['ER1-paste-count-zero-commit',f.commitScenario({zero:true,source:'paste'})],
    ['ER1-paste-count-zero-reveal',pasteReveal],
    ['ER1-tombstoned-count-zero-recommit',tombstoned],
    ['ER1-listener-direct-zero-to-two-reveal',f.commitScenario({source:'listener'})],
  ];
  const existing=new Set([path,first.target,`usage/${f.member(first.uid)}`]);
  for(const [name,scenario] of denied) {
    await loadRules(source);
    const submitted=scenario.writes.map(write=>({path:write.path,operation:existing.has(write.path)?'update':'create'}));
    await assertCleanDenial(name,()=>submitScenario(env,scenario),undefined,[...new Set(submitted.map(write=>write.operation))],{submitted});
    assert.deepEqual((await getDoc(doc(own,path))).data(),zeroParent,name);
    assert.deepEqual((await getDoc(doc(own,first.target))).data(),tombstone,name);
    assert.deepEqual((await getDoc(doc(own,`usage/${f.member(first.uid)}`))).data(),beforeUsage,name);
    assert.equal((await getDoc(doc(other,fresh.target))).exists(),false,name);
    assert.equal((await getDoc(doc(other,`usage/${f.member(fresh.uid)}`))).exists(),false,name);
  }

  assert.notEqual(fresh.uid,first.uid);
  await submitScenario(env,fresh);
  assert.deepEqual((await getDoc(doc(other,path))).data(),{revealed:false,teacherCount:1,trusted:false});
  const restarted=(await getDoc(doc(other,fresh.target))).data(),freshUsage=(await getDoc(doc(other,`usage/${f.member(fresh.uid)}`))).data();
  assert.deepEqual({...restarted,createdAt:null},{...f.teacher(first.hash),createdAt:null});
  assert.equal(restarted.createdAt.seconds,freshUsage.updatedAt.seconds);
  assert.equal(restarted.createdAt.nanoseconds,freshUsage.updatedAt.nanoseconds);
  assert.equal(freshUsage.used,1);assert.equal(freshUsage.action,'commit');assert.equal(freshUsage.target,fresh.target);
  assert.deepEqual((await getDoc(doc(own,first.target))).data(),tombstone);
  assert.deepEqual((await getDoc(doc(own,`usage/${f.member(first.uid)}`))).data(),beforeUsage);
  assert.equal((await coverage()).errors.length,0);
  await saveResult('review-fix1-count-zero',{sourceHash:sha(source),startingTeacherCount:1,afterWithdrawal:0,afterFreshListener:1,allows:['pre-reveal-withdrawal-one-to-zero','different-listener-zero-to-one'],denies:denied.map(([name])=>name),tombstonePreserved:true,withdrawalQuotaUnchanged:true,deniedRequestsAtomic:true});
});

test('SPEC 4.5 a second listener increments an existing sender key with the identical plan',async()=>{
  const source=await productionSource();
  await loadRules(source);
  const first=f.ballotScenario({sender:true}),second=f.ballotScenario({sender:true,existing:true}),path=`templates/${first.hash}`,firstTarget=`${path}/teachers/${f.member(f.uidA)}`;
  first.uid=f.uidA;first.token=f.googleTokenFor(f.uidA);first.target=firstTarget;
  first.writes=[first.writes[0],f.write(firstTarget,{...first.seed[firstTarget],senderVote:first.writes[1].data.senderVote}),f.write(`usage/${f.member(f.uidA)}`,f.usage('sender',firstTarget))];
  await assertAllowed(env,first);
  const firstDb=scenarioDatabase(env,first),secondDb=scenarioDatabase(env,second),before=(await getDoc(doc(secondDb,path))).data(),pair=Object.keys(before.senderPlans)[0],plan=before.senderPlans[pair];
  assert.equal(pair,f.senderPair(f.senderKey,plan.readingDigest));assert.equal(before.senderSupport[pair],1);
  const firstTeacher=(await getDoc(doc(firstDb,firstTarget))).data(),secondTeacher=(await getDoc(doc(secondDb,second.target))).data();
  assert.equal(firstTeacher.source,'listener');assert.equal(firstTeacher.withdrawn,false);
  assert.deepEqual(firstTeacher.senderVote,{key:f.senderKey,plan});
  assert.equal(secondTeacher.source,'listener');assert.equal(secondTeacher.withdrawn,false);assert.equal(secondTeacher.senderVote,null);
  assert.deepEqual(secondTeacher.typeVote,before.typing);
  assert.deepEqual(second.writes[1].data.senderVote.plan,plan);
  await submitScenario(env,second);
  const after=(await getDoc(doc(secondDb,path))).data();
  assert.equal(after.senderSupport[pair],2);
  assert.deepEqual({...after,senderSupport:before.senderSupport},before);
  assert.deepEqual((await getDoc(doc(firstDb,firstTarget))).data(),firstTeacher);
  assert.deepEqual((await getDoc(doc(secondDb,second.target))).data(),{...secondTeacher,senderVote:{key:f.senderKey,plan}});
  for(const [uid,db,target] of [[first.uid,firstDb,firstTarget],[second.uid,secondDb,second.target]]) {
    const usage=(await getDoc(doc(db,`usage/${f.member(uid)}`))).data();
    assert.equal(usage.used,1);assert.equal(usage.action,'sender');assert.equal(usage.target,target);
  }
  assert.equal((await coverage()).errors.length,0);
  await saveResult('review-fix1-existing-sender',{sourceHash:sha(source),senderKey:f.senderKey,supportBefore:1,supportAfter:2,firstListener:first.uid,secondListener:second.uid,plan,planUnchanged:true,firstBallotPreserved:true});
});
