import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { before, after } from 'node:test';
import { collection, doc, documentId, getDocFromServer, getDocs, limit, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore';
import { createEnvironment, assertAllowed, assertDeniedFalse, coverage, loadRules, newFalsePermissions, outcome, productionSource, resetScenario, scenarioDatabase, sha, submitScenario, saveResult } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});

async function assertMarkerDenied(s) {
  await resetScenario(env,s);const before=await coverage(),result=await outcome(()=>submitScenario(env,s)),after=await coverage();
  assert.equal(result.allowed,false);assert.equal(result.code,'permission-denied');assert.equal(after.errors.length,0);
  assert.equal(newFalsePermissions(before.report,after.report,{markers:['/* PAD_RETIRED_CREATE */'],operations:['create']}).length,1,'The complete marker create predicate must gain FALSE');
  await env.withSecurityRulesDisabled(async context=>{
    for(const write of s.writes){const stored=await getDocFromServer(doc(context.firestore(),write.path));if(Object.hasOwn(s.seed,write.path))assert.deepEqual(stored.data(),s.seed[write.path]);else assert.equal(stored.exists(),false);}
  });
  await saveResult(s.name,{sourceHash:sha(before.report.rules.files[0].content),productionSourceHash:sha(await productionSource()),atomicDenial:true,markerCreateFreshFalse:true,errorCauseNodes:0,adjacentActualEvaluationBoundary:'Independent production marker budget profiles measure boundaries; this result proves atomic denial and fresh marker FALSE only',result});
}

function retirement({marker=true,maximal=false,frozen=false}={}) {
  const s=f.retirementScenario({maximal,usageExists:frozen});
  if(!marker)s.writes.pop();
  if(frozen){s.seed['settings/security'].writesEnabled=false;s.seed[`usage/${f.member(s.uid)}`].used=256;}
  return {...s,name:'rev62-retirement'};
}

test('R6.2 fix1 an ordinary quorum join atomically deletes a client retirement marker',async()=>{
  const s=f.commitScenario({later:true}),path=`templates/${s.hash}`,markerPath=`retired/${s.hash}`;
  Object.assign(s.seed[path],{teacherCount:1,trusted:false});
  Object.assign(s.writes[0].data,{teacherCount:2,trusted:true});
  s.seed[markerPath]={retiredAt:f.oldTime};s.writes.push(f.write(markerPath,null,'delete'));
  s.name='rev62-fix1-client-retrust';await assertAllowed(env,s);
});

for(const action of ['withdrawal','single-join']) test(`R6.2 fix2 inconsistent count-three parent cannot clear a client marker through ${action}`,async()=>{
  const s=action==='withdrawal'?f.withdrawalScenario({supported:false}):f.commitScenario({later:true});
  const path=`templates/${s.hash}`,markerPath=`retired/${s.hash}`;
  s.seed[path].teacherCount=3;
  s.writes[0].data.teacherCount=action==='withdrawal'?2:4;
  s.seed[markerPath]={retiredAt:f.oldTime};
  await assertAllowed(env,s);
  const reader=scenarioDatabase(env,{uid:'ordinary-reader'});
  assert.deepEqual((await getDocFromServer(doc(reader,markerPath))).data(),s.seed[markerPath],'The ordinary positive control retains the marker');
  s.seed[path].trusted=false;
  s.writes.push(f.write(markerPath,null,'delete'));
  s.name=`rev62-fix2-inconsistent-parent-${action}`;
  await assertDeniedFalse(env,s);
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    for(const target of [path,markerPath])assert.deepEqual((await getDocFromServer(doc(db,target))).data(),s.seed[target],'Denied repair leaves the parent and marker unchanged');
  });
});

test('R6.2 fix1 two uncharged retirements in one batch are denied',async()=>{
  const first=retirement(),second=retirement({maximal:true});
  assert.notEqual(first.hash,second.hash);
  await assertMarkerDenied({name:'rev62-fix1-two-retirements',uid:first.uid,seed:{...first.seed,...second.seed},writes:[...first.writes,...second.writes]});
  await submitScenario(env,first);await submitScenario(env,second);
  const reader=scenarioDatabase(env,{uid:'ordinary-reader'}),markers=[];
  for(const hash of [first.hash,second.hash])markers.push((await getDocFromServer(doc(reader,`retired/${hash}`))).data());
  assert.equal(markers[0].retiredAt.isEqual(markers[1].retiredAt),false,'Separate retirement batches do not share one request timestamp');
});

test('R6.2 fix2 shared ordinary-withdrawal timestamps require the any-kind client batch contract',async()=>{
  const first=f.withdrawalScenario({supported:false}),second=f.withdrawalScenario({supported:false,maximal:true});
  assert.notEqual(first.hash,second.hash);
  await assertAllowed(env,{name:'rev62-fix2-shared-withdrawal-timestamps',uid:first.uid,seed:{...first.seed,...second.seed},writes:[...first.writes,...second.writes]});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),a=(await getDocFromServer(doc(db,first.target))).data(),b=(await getDocFromServer(doc(db,second.target))).data();
    assert.ok(a.withdrawnAt.isEqual(b.withdrawnAt),'Even ordinary withdrawals expose an identical batch commit timestamp');
  });
  const [spec,handoff]=await Promise.all(['SPEC-firestore.md','RULES-REV6-ENGINE-REQUESTS.md'].map(file=>readFile(new URL('../../docs/'+file,import.meta.url),'utf8')));
  for(const text of [spec,handoff]) {
    assert.match(text,/one withdrawal of ANY kind per batch/);
    assert.match(text,/shared (?:batch )?(?:commit )?timestamps?[^.]*link/i);
  }
  const android=handoff.split('Android clients must update')[1];
  assert.ok(android);assert.match(android,/one withdrawal of ANY kind per batch/);assert.match(android,/sender-enrolment/);
});

test('R6.2 a trust-dropping withdrawal requires a fresh retirement marker',async()=>{
  await assertDeniedFalse(env,{...retirement({marker:false}),name:'rev62-withdrawal-without-retirement'});
});

test('R6.2 a trust-dropping withdrawal and value-free marker commit atomically',async()=>{
  const s=retirement();await assertAllowed(env,s);
  const db=scenarioDatabase(env,{uid:'ordinary-reader',token:{firebase:{sign_in_provider:'anonymous'}}}),marker=(await getDocFromServer(doc(db,`retired/${s.hash}`))).data();
  assert.deepEqual(Object.keys(marker),['retiredAt']);
  await env.withSecurityRulesDisabled(async context=>{
    const own=(await getDocFromServer(doc(context.firestore(),s.target))).data();
    assert.ok(marker.retiredAt.isEqual(own.withdrawnAt));
    assert.equal((await getDocFromServer(doc(context.firestore(),`templates/${s.hash}`))).data().trusted,false);
  });
});

for(const [label,mutate] of [
  ['extra-value',s=>{s.writes.at(-1).data.hash=s.hash;}],
  ['forged-admin',s=>{s.writes.at(-1).data.admin=true;}],
  ['stale-time',s=>{s.writes.at(-1).data.retiredAt=f.oldTime;}],
  ['missing-time',s=>{s.writes.at(-1).data={};}],
  ['unrelated-hash',s=>{s.writes.at(-1).path=`retired/${f.sha('another-hash')}`;}],
  ['already-existing',s=>{s.seed[`retired/${s.hash}`]={retiredAt:f.oldTime};}],
  ['no-parent-change',s=>{s.writes=s.writes.slice(-1);}],
  ['still-trusted',s=>{s.seed[`templates/${s.hash}`].teacherCount=3;Object.assign(s.writes[0].data,{teacherCount:2,trusted:true});}],
]) test(`R6.2 retirement rejects ${label}`,async()=>{
  const s=retirement();mutate(s);s.name=`rev62-retirement-${label}`;
  if(['stale-time','missing-time'].includes(label))await assertMarkerDenied(s);else await assertDeniedFalse(env,s);
});

test('R6.2 retirement remains available during freeze and exhausted usage',async()=>{
  await assertAllowed(env,retirement({frozen:true}));
});

test('R6.2 any authenticated reader can get a retirement marker and a missing parent',async()=>{
  const hash=f.hashP,seed={[`retired/${hash}`]:{retiredAt:f.oldTime}};
  for(const token of [{firebase:{sign_in_provider:'anonymous'}},{email_verified:false,firebase:{sign_in_provider:'password'}},f.googleTokenFor('ordinary-reader')]) {
    await resetScenario(env,{seed});const db=scenarioDatabase(env,{uid:'ordinary-reader',token});
    assert.ok((await getDocFromServer(doc(db,`retired/${hash}`))).exists());
    assert.equal((await getDocFromServer(doc(db,`templates/${hash}`))).exists(),false);
  }
});

test('R6.2 a retirement marker does not expose an existing untrusted parent',async()=>{
  const s=retirement(),seed={...s.seed,[`templates/${s.hash}`]:s.writes[0].data,[`retired/${s.hash}`]:{retiredAt:f.oldTime}};
  await assertDeniedFalse(env,{name:'rev62-untrusted-parent-reader-denied',uid:'ordinary-reader',token:{firebase:{sign_in_provider:'anonymous'}},seed,operation:'get',path:`templates/${s.hash}`});
});

test('R6.2 unauthenticated readers cannot get retirement markers or missing parents',async()=>{
  for(const path of [`retired/${f.hashP}`,`templates/${f.hashP}`])await assertDeniedFalse(env,{name:`rev62-no-auth-${path.split('/')[0]}`,uid:null,seed:{[`retired/${f.hashP}`]:{retiredAt:f.oldTime}},operation:'get',path});
});

test('R6.2 readers cannot list retirement markers',async()=>{
  await resetScenario(env,{seed:{[`retired/${f.hashP}`]:{retiredAt:f.oldTime}}});
  const db=scenarioDatabase(env,{uid:f.uidB});
  await assert.rejects(getDocs(query(collection(db,'retired'),orderBy(documentId()),limit(50))),{code:'permission-denied'});
});

test('R6.2 clients cannot delete or update a retirement marker in isolation',async()=>{
  const path=`retired/${f.hashP}`,seed={[path]:{retiredAt:f.oldTime}};
  for(const op of ['delete','update'])await assertDeniedFalse(env,{name:`rev62-retirement-${op}`,uid:f.uidB,seed,writes:[f.write(path,op==='delete'?null:{retiredAt:serverTimestamp()},op)]});
});

test('R6.2 a trust-dropping withdrawal cannot share a charged sender ballot batch',async()=>{
  const drop=retirement(),sender=f.ballotScenario({sender:true,maximal:true});
  assert.notEqual(drop.hash,sender.hash);
  sender.writes[0].op='update';sender.writes[1].op='update';
  const combined={name:'rev62-retirement-charged-combination',uid:drop.uid,seed:{...drop.seed,...sender.seed},writes:[...sender.writes,...drop.writes]};
  await assertMarkerDenied(combined);
  await resetScenario(env,combined);await submitScenario(env,{...sender,writes:sender.writes});await submitScenario(env,drop);
});

test('R6.2 a sender ballot with two trust-dropping withdrawals is denied',async()=>{
  const first=retirement(),sender=f.ballotScenario({sender:true,maximal:true}),anchors=[...f.anchorsP.slice(0,-1),' time'],hash=f.sha(f.canonical(anchors)),path=`templates/${hash}`,target=`${path}/teachers/${f.member(first.uid)}`,parent={...f.readyTemplate(anchors,f.typing(),2),typing:null,typeSupport:{}};
  assert.equal(new Set([first.hash,sender.hash,hash]).size,3);
  const second={seed:{...f.baseSeed(),[path]:parent,[target]:f.teacher(hash)},writes:[f.write(path,{...parent,teacherCount:1,trusted:false},'update'),f.write(target,{...f.teacher(hash),withdrawn:true,withdrawnAt:serverTimestamp()},'update'),f.write(`retired/${hash}`,{retiredAt:serverTimestamp()})]};
  const combined={name:'rev62-sender-two-retirements-denied',uid:first.uid,seed:{...first.seed,...second.seed,...sender.seed},writes:[...sender.writes,...first.writes,...second.writes]};
  await assertMarkerDenied(combined);
});

test('R6.2 fix1 the two-account burn is repaired by two fresh honest joins and marker deletion',async()=>{
  const first=f.commitScenario({first:true,uid:f.uidB}),second=f.commitScenario({uid:f.uidA}),path=`templates/${first.hash}`,markerPath=`retired/${first.hash}`;
  await assertAllowed(env,first);await submitScenario(env,second);
  let parent=second.writes[0].data;
  for(const uid of [f.uidB,f.uidA]) {
    const db=scenarioDatabase(env,{uid}),target=`${path}/teachers/${f.member(uid)}`,teacher=(await getDocFromServer(doc(db,target))).data();
    parent={...parent,teacherCount:parent.teacherCount-1,trusted:false};
    const writes=[f.write(path,parent,'update'),f.write(target,{...teacher,withdrawn:true,withdrawnAt:serverTimestamp()},'update')];
    if(uid===f.uidB)writes.push(f.write(`retirementRequests/${f.member(uid)}`,{hash:first.hash,updatedAt:serverTimestamp()}),f.write(markerPath,{retiredAt:serverTimestamp()}));
    await submitScenario(env,{uid,writes});
  }
  const reader=scenarioDatabase(env,{uid:'ordinary-reader'});
  assert.ok((await getDocFromServer(doc(reader,markerPath))).exists());
  for(const [index,uid] of ['honest-member-c','honest-member-d'].entries()) {
    const target=`${path}/teachers/${f.member(uid)}`;parent={...parent,teacherCount:index+1,trusted:index===1};
    const writes=[f.write(path,parent,'update'),f.write(target,f.teacher(first.hash,{source:'paste',createdAt:serverTimestamp()})),f.write(`usage/${f.member(uid)}`,f.usage('commit',target))];
    if(index===1)writes.push(f.write(markerPath,null,'delete'));
    await submitScenario(env,{uid,writes});
    assert.equal((await getDocFromServer(doc(reader,markerPath))).exists(),index===0);
  }
  assert.equal((await getDocFromServer(doc(reader,path))).data().trusted,true);
  await env.withSecurityRulesDisabled(async context=>{
    for(const uid of [f.uidA,f.uidB,'honest-member-c','honest-member-d'])assert.equal((await getDocFromServer(doc(context.firestore(),`usage/${f.member(uid)}`))).data().used,1,'Every independent join pays exactly once; retirement does not refund usage');
  });
});

for(const [label,mutate] of [
  ['missing-request',s=>{s.writes=s.writes.filter(write=>!write.path.startsWith('retirementRequests/'));}],
  ['foreign-member-request',s=>{s.writes.find(write=>write.path.startsWith('retirementRequests/')).path=`retirementRequests/${f.member(f.uidA)}`;}],
  ['stale-request',s=>{s.writes.find(write=>write.path.startsWith('retirementRequests/')).data.updatedAt=f.oldTime;}],
  ['wrong-request-hash',s=>{s.writes.find(write=>write.path.startsWith('retirementRequests/')).data.hash=f.sha('unrelated-retirement');}],
  ['extra-request-field',s=>{s.writes.find(write=>write.path.startsWith('retirementRequests/')).data.extra=true;}],
]) test(`R6.2 fix1 retirement rejects ${label}`,async()=>{
  const s=retirement();mutate(s);s.name=`rev62-fix1-${label}`;await assertDeniedFalse(env,s);
});

test('R6.2 fix1 retirement preserves missing-salt and unseeded usage',async()=>{
  for(const missingUsage of [true,false]) {
    const s=retirement(),usagePath=`usage/${f.member(s.uid)}`;
    if(!missingUsage)s.seed[usagePath]={used:256,updatedAt:f.oldTime,action:'commit',target:s.target};
    await assertAllowed(env,s);
    await env.withSecurityRulesDisabled(async context=>{
      const stored=await getDocFromServer(doc(context.firestore(),usagePath));
      assert.equal(stored.exists(),!missingUsage);if(!missingUsage)assert.deepEqual(stored.data(),s.seed[usagePath]);
    });
  }
});

test('R6.2 fix1 retirement requests cannot be read, listed or deleted by clients',async()=>{
  const path=`retirementRequests/${f.member(f.uidB)}`,seed={[path]:{hash:f.hashP,updatedAt:f.oldTime}};
  for(const uid of [f.uidB,f.uidA,null])await assertDeniedFalse(env,{name:`rev62-fix1-request-get-${uid??'anonymous'}`,uid,seed,operation:'get',path});
  await assertDeniedFalse(env,{name:'rev62-fix1-request-delete',uid:f.uidB,seed,writes:[f.write(path,null,'delete')]});
  await resetScenario(env,{seed});const db=scenarioDatabase(env,{uid:f.uidB});
  await assert.rejects(getDocs(query(collection(db,'retirementRequests'),orderBy(documentId()),limit(50))),{code:'permission-denied'});
});

for(const [label,mutate] of [
  ['no-parent-transition',s=>{s.writes=s.writes.filter(write=>write.path.startsWith('retired/'));}],
  ['already-trusted-parent',s=>{Object.assign(s.seed[`templates/${s.hash}`],{teacherCount:2,trusted:true});Object.assign(s.writes[0].data,{teacherCount:3,trusted:true});}],
  ['still-untrusted-parent',s=>{s.seed[`templates/${s.hash}`].teacherCount=0;Object.assign(s.writes[0].data,{teacherCount:1,trusted:false});}],
  ['existing-member',s=>{s.seed[s.target]=f.teacher(s.hash,{withdrawn:true,withdrawnAt:f.oldTime});}],
  ['missing-teacher',s=>{s.writes=s.writes.filter(write=>!write.path.includes('/teachers/'));}],
  ['missing-charge',s=>{s.writes=s.writes.filter(write=>!write.path.startsWith('usage/'));}],
  ['wrong-salt',s=>{s.writes.find(write=>write.path.startsWith('usage/')).data.tagSalt='F'.repeat(64);}],
  ['frozen-join',s=>{s.seed['settings/security'].writesEnabled=false;}],
  ['admin-marker',s=>{s.seed[`retired/${s.hash}`].admin=true;}],
  ['admin-false-marker',s=>{s.seed[`retired/${s.hash}`].admin=false;}],
]) test(`R6.2 fix1 client marker deletion rejects ${label}`,async()=>{
  const original=f.maximalScenarios.find(s=>s.name==='client-retrust-usage-existing');
  const s={...original,name:`rev62-fix1-delete-${label}`,seed:Object.fromEntries(Object.entries(original.seed).map(([path,data])=>[path,{...data}])),writes:original.writes.map(write=>({...write,data:write.data===null?null:{...write.data}}))};
  mutate(s);await assertDeniedFalse(env,s);
  if(['already-trusted-parent','still-untrusted-parent'].includes(label))await assertAllowed(env,{...s,writes:s.writes.filter(write=>!write.path.startsWith('retired/'))});
});

for(const admin of [false,true]) test(`R6.2 fix1 re-teaching after ${admin?'Admin':'client-retired'} purge ${admin?'stays blocked':'restores quorum'}`,async()=>{
  const first=f.commitScenario({first:true,uid:f.uidA}),second=f.commitScenario({uid:f.uidB}),path=`templates/${first.hash}`,markerPath=`retired/${first.hash}`;
  first.seed[markerPath]={retiredAt:f.oldTime,...(admin?{admin:true}:{})};
  await assertAllowed(env,first);
  const withoutDelete=await outcome(()=>submitScenario(env,second));assert.equal(withoutDelete.allowed,false);
  second.writes.push(f.write(markerPath,null,'delete'));
  const result=await outcome(()=>submitScenario(env,second));assert.equal(result.allowed,!admin,JSON.stringify(result));
  const reader=scenarioDatabase(env,{uid:'ordinary-reader'});
  assert.equal((await getDocFromServer(doc(reader,markerPath))).exists(),admin);
  if(!admin)assert.equal((await getDocFromServer(doc(reader,path))).data().trusted,true);
});

test('R6.2 Admin purge atomically leaves a sticky marker and reader-visible not-found evidence',async()=>{
  const path=`templates/${f.hashP}`,markerPath=`retired/${f.hashP}`;await resetScenario(env,{seed:{[path]:f.readyTemplate()}});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),batch=writeBatch(db);batch.set(doc(db,markerPath),{retiredAt:serverTimestamp(),admin:true});batch.delete(doc(db,path));await batch.commit();
  });
  const reader=scenarioDatabase(env,{uid:'ordinary-reader',token:{firebase:{sign_in_provider:'anonymous'}}});
  assert.equal((await getDocFromServer(doc(reader,path))).exists(),false);
  assert.deepEqual(Object.keys((await getDocFromServer(doc(reader,markerPath))).data()).sort(),['admin','retiredAt']);
});

test('R6.2 exact-clock usage cannot accompany retirement even when the usage map is unchanged',async()=>{
  const source=await productionSource(),guard="v.data.get('updatedAt',null) != request.time",alignedGuard="v.data.get('updatedAt',null) != v.data.get('updatedAt',null)";
  assert.equal(source.split(guard).length,2);
  const aligned=source.replace(guard,alignedGuard),mutant=aligned.replace(alignedGuard,'true'),s={...f.retirementScenario({usageExists:true}),name:'mutant-rev62-clock-aligned-retirement'};
  try {
    await loadRules(aligned);await assertMarkerDenied(s);
    await loadRules(mutant);await assertAllowed(env,s);
    await saveResult('mutant-rev62-clock-aligned-retirement-control',{scope:'Test-only alignment of the retirement usage clock guard and its removed-guard control; neither source is production evidence',productionSourceHash:sha(source),alignedSourceHash:sha(aligned),removedGuardSourceHash:sha(mutant),unchangedClockAlignedUsageDenies:true,removedGuardAllows:true});
  } finally {await loadRules(source);}
});

for(const [label,mutate] of [
  ['standalone-create',()=>{}],
  ['standalone-update',(s,path)=>{s.seed[path]={hash:f.hashP,updatedAt:f.oldTime};s.writes[0].op='update';}],
  ['standalone-with-existing-marker',s=>{s.seed[`retired/${f.hashP}`]={retiredAt:f.oldTime};}],
  ['standalone-while-frozen',s=>{s.seed['settings/security'].writesEnabled=false;}],
]) test(`R6.2 finding3 retirement request rejects ${label}`,async()=>{
  const path=`retirementRequests/${f.member(f.uidB)}`,s={name:`rev62-finding3-request-${label}`,uid:f.uidB,seed:f.baseSeed(),writes:[f.write(path,{hash:f.hashP,updatedAt:serverTimestamp()})]};
  mutate(s,path);await assertDeniedFalse(env,s);
});

test('R6.2 finding3 the request independently requires no marker before the batch',async()=>{
  const source=await productionSource(),markerRules=/  match \/retired\/\{hash\} \{[\s\S]*?\n  \}/;
  assert.equal([...source.matchAll(new RegExp(markerRules.source,'g'))].length,1);
  const isolated=source.replace(markerRules,'  match /retired/{hash} {\n   allow write: if true;\n  }');
  try {
    await loadRules(isolated);
    for(const existing of [false,true]) {
      const path=`retirementRequests/${f.member(f.uidB)}`,markerPath=`retired/${f.hashP}`,s={name:`mutant-rev62-finding3-request-marker-${existing?'present':'absent'}`,uid:f.uidB,seed:f.baseSeed(),writes:[f.write(markerPath,{retiredAt:serverTimestamp()}),f.write(path,{hash:f.hashP,updatedAt:serverTimestamp()})]};
      if(existing){s.seed[markerPath]={retiredAt:f.oldTime};await assertDeniedFalse(env,s);}
      else await assertAllowed(env,s);
    }
  } finally {await loadRules(source);}
});

test('R6.2 finding3 the retirement batch still creates or updates the request and cannot be replayed',async()=>{
  for(const existing of [false,true]) {
    const s=retirement(),path=`retirementRequests/${f.member(s.uid)}`;
    if(existing)s.seed[path]={hash:f.hashP,updatedAt:f.oldTime};
    s.name=`rev62-finding3-batch-request-${existing?'update':'create'}`;await assertAllowed(env,s);
    const replay=await outcome(()=>submitScenario(env,{uid:s.uid,writes:[f.write(path,{hash:s.hash,updatedAt:serverTimestamp()})]}));
    assert.equal(replay.allowed,false);assert.equal(replay.code,'permission-denied');
  }
});
