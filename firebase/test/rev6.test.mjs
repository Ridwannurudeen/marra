import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { createMockUserToken } from '@firebase/util';
import { collection, doc, documentId, getDoc, getDocFromServer, getDocs, limit, orderBy, query, serverTimestamp, Timestamp, where, writeBatch } from 'firebase/firestore';
import { PROJECT_ID, createEnvironment, assertAllowed, assertDeniedFalse, assertCleanDenial, outcome, resetScenario, runScenario, seedDocuments, submitScenario, scenarioDatabase, coverage, saveResult, loadRules, productionSource } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});

let denialIndex=0;
async function expectDenied(operation) {
  if(typeof operation!=='function') {
    const submitted=[];
    await env.withSecurityRulesDisabled(async context=>{
      const db=context.firestore();for(const write of operation.writes)submitted.push({path:write.path,operation:write.op==='delete'?'delete':write.op==='update'||(await getDoc(doc(db,write.path))).exists()?'update':'create'});
    });
    return assertCleanDenial(`${operation.name??'rev6-live-denial'}-${++denialIndex}`,()=>submitScenario(env,operation),undefined,[...new Set(submitted.map(write=>write.operation))],{submitted});
  }
  const result=await outcome(operation);
  assert.equal(result.allowed,false,JSON.stringify(result));
  assert.equal(result.code,'permission-denied',JSON.stringify(result));
  assert.doesNotMatch(result.message,/1000 expressions|too long|service call error/i);
  assert.equal((await coverage()).errors.length,0);
}

async function emulatorRest(endpoint,uid,token,body) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8088');
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT_ID);
  const response=await fetch(`http://127.0.0.1:8088/v1/projects/${PROJECT_ID}/databases/(default)/documents${endpoint}`,{
    method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${createMockUserToken({sub:uid,...token},PROJECT_ID)}`},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000),
  });
  return {status:response.status,body:await response.json()};
}

function restValue(value,transforms,path=[]) {
  if(value===null)return {nullValue:null};
  if(typeof value==='string')return {stringValue:value};
  if(typeof value==='boolean')return {booleanValue:value};
  if(typeof value==='number')return Number.isInteger(value)&&!Object.is(value,-0)?{integerValue:String(value)}:{doubleValue:Object.is(value,-0)?'-0':value};
  if(value instanceof Timestamp)return {timestampValue:value.toDate().toISOString()};
  if(value._methodName==='serverTimestamp'){transforms.push({fieldPath:path.join('.'),setToServerValue:'REQUEST_TIME'});return undefined;}
  if(Array.isArray(value))return {arrayValue:{values:value.map((item,index)=>restValue(item,transforms,[...path,String(index)]))}};
  return {mapValue:{fields:Object.fromEntries(Object.entries(value).map(([key,item])=>[key,restValue(item,transforms,[...path,key])]).filter(([,item])=>item!==undefined))}};
}

function restCommit(s) {
  return {writes:s.writes.map(write=>{
    const transforms=[],fields=restValue(write.data,transforms).mapValue.fields;
    return {update:{name:`projects/${PROJECT_ID}/databases/(default)/documents/${write.path}`,fields},...(transforms.length?{updateTransforms:transforms}:{})};
  })};
}

test('C1 C6 critic-N2 a reminted UID with the same Google subject cannot reveal a second membership',async()=>{
  const first=f.commitScenario({first:true,uid:f.uidA});await assertAllowed(env,first);
  const duplicate=f.commitScenario({uid:f.uidA});duplicate.uid='reminted-firebase-uid';duplicate.token=f.googleTokenFor(f.uidA);duplicate.writes.at(-1).data.used=2;
  await expectDenied(duplicate);
  const second=f.commitScenario();await submitScenario(env,second);
  const parent=(await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),`templates/${first.hash}`))).data();
  assert.equal(parent.teacherCount,2);assert.equal(parent.revealed,true);
});

test('C1 C6 a reminted UID with the same Google subject cannot cast a second type vote',async()=>{
  const s=f.ballotScenario({second:true});
  const duplicate={...s,uid:'reminted-firebase-uid',token:f.googleTokenFor(f.uidA),writes:[s.writes[0],f.write(`templates/${s.hash}/teachers/${f.member(f.uidA)}`,s.writes[1].data),f.write(`usage/${f.member(f.uidA)}`,f.usage('type',`templates/${s.hash}/teachers/${f.member(f.uidA)}`))]};
  await resetScenario(env,s);await expectDenied(duplicate);await submitScenario(env,s);
  assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),`templates/${s.hash}`))).data().typeSupport[f.typing().digest],2);
});

test('C1 C6 a reminted UID with the same Google subject cannot self-confirm its proposal',async()=>{
  const s=f.revealScenario({uid:f.uidA,proposer:f.uidA});s.uid='reminted-firebase-uid';s.token=f.googleTokenFor(f.uidA);s.name='C1-C6-reminted-UID-self-confirm';
  await assertDeniedFalse(env,s);
  await assertAllowed(env,f.revealScenario());
});

test('C6 C24 a reminted UID with the same Google subject cannot reset the 256-action budget',async()=>{
  const s=f.commitScenario({first:true,uid:f.uidA});s.uid='reminted-firebase-uid';s.token=f.googleTokenFor(f.uidA);s.name='C6-C24-reminted-UID-budget-reset';
  s.seed[`usage/${f.member(f.uidA)}`]={used:256,updatedAt:f.oldTime,action:'commit',target:s.target,tagSalt:f.tagSalt};
  await assertDeniedFalse(env,s);
  const other=f.commitScenario({first:true});other.seed=s.seed;await assertAllowed(env,other);
});

test('C24 delegated reading checks cannot reuse a stale usage record without a quota write',async()=>{
  const s=f.revealScenario(),charge=s.writes.pop();s.name='C24-reading-confirm-stale-quota-without-write';s.seed[charge.path]={...charge.data,updatedAt:f.oldTime};await assertDeniedFalse(env,s);
  const source=await productionSource(),clock='request.resource.data.confirmation.confirmedAt';
  assert.ok(source.includes('request.time'));
  const aligned=source.replaceAll('request.time',clock),guard="used is int && usage.data.get('used',null) == used + 1";
  assert.equal(aligned.split(guard).length,2);
  const mutant=aligned.replace(guard,'true');
  try {
    for(const gate of ['frozen','disabled-model']) {
      const replay=f.revealScenario(),prior=replay.writes.pop();replay.name=`mutant-C24-clock-aligned-${gate}`;
      replay.seed[prior.path]={...prior.data,updatedAt:f.oldTime};replay.writes[0].data.confirmation.confirmedAt=f.oldTime;
      if(gate==='frozen')replay.seed['settings/security'].writesEnabled=false;
      else replay.seed['models/fixture-model'].enabled=false;
      await loadRules(aligned);await assertDeniedFalse(env,replay);
      await loadRules(mutant);await assertAllowed(env,replay);
    }
    await saveResult('mutant-C24-clock-aligned-delegation-control',{scope:'Test-only clock alignment and deliberately removed counter guard; neither instrumented copy is production evidence',productionSourceHash:f.sha(source),clockAlignedSourceHash:f.sha(aligned),guardRemovedSourceHash:f.sha(mutant),unchangedUsageDenies:true,guardRemovedControlAllows:true,gates:['frozen','disabled-model']});
  } finally {await loadRules(source);}
});

test('C1 C6 different Google subjects retain the ordinary second reveal flow',async()=>{
  const s=f.commitScenario();s.token=f.googleTokenFor(f.uidB);
  assert.equal((await outcome(()=>runScenario(env,s))).allowed,true);
});

test('C1 C6 critic-N2 a relinked Google subject preserves its withdrawal tombstone',async()=>{
  const withdrawal=f.withdrawalScenario({preReveal:true});await assertAllowed(env,withdrawal);
  const duplicate=f.commitScenario({zero:true,uid:f.uidA});duplicate.uid='relinked-firebase-uid';duplicate.token=f.googleTokenFor(f.uidA);duplicate.writes.at(-1).data.used=2;
  await expectDenied(duplicate);await submitScenario(env,f.commitScenario({zero:true}));
});

test('C1 C6 a changed Firebase UID cannot buy another blind for the same Google member',async()=>{
  const s=f.commitmentScenario({blind:true});s.seed[s.target]={...s.writes[0].data,createdAt:f.oldTime};s.uid='reminted-firebase-uid';s.token=f.googleTokenFor(f.uidB);s.name='C1-C6-one-blind-per-Google-member';
  await assertDeniedFalse(env,s);
  const target=`readings/${s.hash}/confirmations/${f.member(f.uidC)}`;
  await seedDocuments(env,{[`templates/${s.hash}/teachers/${f.member(f.uidC)}`]:f.teacher(s.hash)});
  await submitScenario(env,{uid:f.uidC,writes:[f.write(target,{digest:s.digest,accountTag:f.accountTag(s.hash,f.uidC),createdAt:serverTimestamp()}),f.write(`usage/${f.member(f.uidC)}`,f.usage('reading-blind',target))]});
});

test('C6 C24 a reminted UID can withdraw the original Google member support',async()=>{
  const s=f.withdrawalScenario({preReveal:true});s.uid='reminted-firebase-uid';s.token=f.googleTokenFor(f.uidA);
  await assertAllowed(env,s);
  const snapshot=await getDoc(doc(scenarioDatabase(env,s),s.target));assert.equal(snapshot.data().withdrawn,true);
});

for(const [label,identities] of [['missing',undefined],['empty',[]],['two',['one','two']],['string','one'],['null',null],['non-string',[42]]]) test(`C1 C6 contributor rejects ${label} Google identities`,async()=>{
  const s=f.commitScenario({first:true});s.token={email_verified:true,firebase:{sign_in_provider:'google.com',...(identities===undefined?{}:{identities:{'google.com':identities}})}};s.name=`C1-invalid-google-identities-${label}`;
  await assertDeniedFalse(env,s);
});

test('C2 C7 C20 competing sender plans accumulate independently and each needs two distinct members',async()=>{
  const s=f.ballotScenario({sender:true}),path=`templates/${s.hash}`,firstPlan=s.writes[1].data.senderVote.plan,pair=f.senderPair(f.senderKey,firstPlan.readingDigest);
  const rival=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false,mutatePayload:p=>{p.steps.pop();}}),rivalPlan={...firstPlan,readingDigest:rival.digest},rivalPair=f.senderPair(f.senderKey,rival.digest),uidD='sender-rival-member-d';
  s.seed[path]={...s.seed[path],teacherCount:4,typeSupport:{[firstPlan.typingDigest]:4}};s.writes[0].data={...s.writes[0].data,teacherCount:4,typeSupport:{[firstPlan.typingDigest]:4}};
  for(const uid of [f.uidC,uidD])s.seed[`${path}/teachers/${f.member(uid)}`]=f.teacher(s.hash,{typeVote:f.typing()});
  s.seed[rival.target]={...rival.reading,confirmation:{...rival.reading.confirmation,confirmedAt:f.oldTime}};
  await assertAllowed(env,s);
  const db=scenarioDatabase(env,{uid:'reader'});let parent=(await getDoc(doc(db,path))).data();assert.equal(parent.senderSupport[pair],1);
  for(const [uid,plan,key,count] of [[f.uidA,firstPlan,pair,2],[f.uidC,rivalPlan,rivalPair,1],[uidD,rivalPlan,rivalPair,2]]) {
    const target=`${path}/teachers/${f.member(uid)}`;
    await submitScenario(env,{uid,writes:[f.write(path,{...parent,senderSupport:{...parent.senderSupport,[key]:count},senderPlans:{...parent.senderPlans,[key]:plan}}),f.write(target,f.teacher(s.hash,{typeVote:f.typing(),senderVote:{key:f.senderKey,plan}})),f.write(`usage/${f.member(uid)}`,f.usage('sender',target))]});
    parent=(await getDoc(doc(db,path))).data();
  }
  assert.deepEqual(parent.senderSupport,{[pair]:2,[rivalPair]:2});assert.deepEqual(parent.senderPlans,{[pair]:firstPlan,[rivalPair]:rivalPlan});
  assert.notEqual(pair,rivalPair);assert.equal(pair.split(':')[0],rivalPair.split(':')[0]);
  await saveResult('C2-C7-C20-sender-contest',{support:parent.senderSupport,readerContract:'Support 1 is pending; both support 2 pairs are a conflict, so neither is a unique active binding.'});
});

test('C3 banned digests reject new proposals, blind commitments and pre-ban blind reveals',async()=>{
  for(const s of [f.commitmentScenario({indexed:true}),f.commitmentScenario({blind:true}),f.revealScenario({tariff:true}),f.revealScenario({tariff:false})]) {
    s.seed[`readings/${s.hash}/banned/${s.digest}`]={reason:'privileged-fixture-takedown'};s.name=`C3-banned-${s.name}`;await assertDeniedFalse(env,s);
  }
});

test('C3 a contributor cannot create or erase an Admin ban marker',async()=>{
  for(const op of ['set','delete']) {
    const s=f.revealScenario(),path=`readings/${s.hash}/banned/${s.digest}`;s.name=`C3-client-ban-marker-${op}`;
    if(op==='delete')s.seed[path]={reason:'fixture'};s.writes=[f.write(path,op==='delete'?null:{reason:'fixture'},op)];await assertDeniedFalse(env,s);
  }
});

for(const lock of [false,true]) test(`C4 C8 C23 ${lock?'standalone':'same-ballot'} lock denies two of four and permits three of five`,async()=>{
  const tied=f.ballotScenario(lock?{lock:true}:{second:true}),path=`templates/${tied.hash}`;tied.seed[path].teacherCount=4;tied.writes[0].data.teacherCount=4;tied.name=`C4-C8-C23-${lock?'standalone':'ballot'}-tie`;await assertDeniedFalse(env,tied);
  const majority=f.ballotScenario(lock?{lock:true}:{second:true}),parent=majority.seed[path],after=majority.writes[0].data,digest=after.typing.digest;
  parent.teacherCount=5;after.teacherCount=5;parent.typeSupport[digest]=lock?3:2;after.typeSupport[digest]=3;majority.name=`C4-C8-C23-${lock?'standalone':'ballot'}-majority`;await assertAllowed(env,majority);
});

test('C5 documented restoration allows two fresh paste members to restore an already published frame',async()=>{
  const r=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false}),path=`templates/${r.hash}`,t=f.typing(),seed={...r.seed,[r.target]:{...r.reading,confirmation:{...r.reading.confirmation,confirmedAt:f.oldTime}}};
  let parent={...seed[path],teacherCount:0,trusted:false,typeSupport:{}};seed[path]=parent;
  for(const uid of [f.uidA,f.uidB])seed[`${path}/teachers/${f.member(uid)}`]=f.teacher(r.hash,{withdrawn:true,withdrawnAt:f.oldTime,typeVote:t});
  await resetScenario(env,{seed});const anon=scenarioDatabase(env,{uid:'reader',token:{firebase:{sign_in_provider:'anonymous'}}});await expectDenied(()=>getDoc(doc(anon,r.target)));
  const members=['restoring-google-one','restoring-google-two'];
  for(const uid of members) {
    const target=`${path}/teachers/${f.member(uid)}`;parent={...parent,teacherCount:parent.teacherCount+1,trusted:parent.teacherCount+1>=2};
    await submitScenario(env,{uid,writes:[f.write(path,parent),f.write(target,f.teacher(r.hash,{source:'paste',createdAt:serverTimestamp()})),f.write(`usage/${f.member(uid)}`,f.usage('commit',target))]});
  }
  for(const [index,uid] of members.entries()) {
    const target=`${path}/teachers/${f.member(uid)}`;parent={...parent,typeSupport:{[t.digest]:index+1}};
    await submitScenario(env,{uid,writes:[f.write(path,parent),f.write(target,{typeVote:t},'update'),f.write(`usage/${f.member(uid)}`,f.usage('type',target,2))]});
  }
  assert.equal((await getDoc(doc(anon,r.target))).data().digest,r.digest);
});

test('C9 documented enrolment attests sender possession on the client and grants no public trust',async()=>{
  const s=f.enrolScenario();assert.ok(Object.keys(s.seed).every(path=>!path.startsWith('templates/')));await assertAllowed(env,s);
  const data=(await getDoc(doc(scenarioDatabase(env,s),s.target))).data();assert.deepEqual(Object.keys(data).sort(),['createdAt','senderHash','senderKey','withdrawn']);
});

for(const path of ['models','tariffs','phrasebooks/PHRASEBOOK-A/languages','audio/en/clips']) test(`C10 C21 SDK registry listing is denied for ${path} while known gets remain allowed`,async()=>{
  const seed=f.baseSeed(),item=path==='models'?'fixture-model':path==='tariffs'?'fixture-tariff':path.startsWith('phrasebooks')?'en':'money-left';seed[`${path}/${item}`]??={version:'fixture'};await resetScenario(env,{seed});
  const db=scenarioDatabase(env,{uid:'registry-reader',token:{firebase:{sign_in_provider:'anonymous'}}});await expectDenied(()=>getDocs(collection(db,path)));assert.equal((await getDoc(doc(db,`${path}/${item}`))).exists(),true);
});

test('C10 C21 C26 REST queries reject every offset page and every registry list',async()=>{
  const r=f.revealScenario(),p=f.practiceScenario(),seed={...r.seed,...p.seed,[r.target]:{...r.reading,confirmation:{...r.reading.confirmation,confirmedAt:f.oldTime}},[p.target]:{...p.writes[0].data,createdAt:f.oldTime},[`readings/${r.hash}/proposalTags/${f.accountTag(r.hash,f.uidA)}`]:{createdAt:f.oldTime}};
  await resetScenario(env,{seed});
  const boolFilter=field=>({fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:{booleanValue:true}}});
  const paths=[['','templates',{compositeFilter:{op:'AND',filters:[boolFilter('revealed'),boolFilter('trusted')]}},false],[`/readings/${r.hash}`,'confirmed',{fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'confirmed'}}},false],[`/readings/${r.hash}`,'proposalTags',null,true],[`/practice/${f.sessionId}`,'templates',null,false]];
  for(const [parent,collectionId,filter,contributor] of paths)for(const offset of [undefined,0,1,100000]) {
    const token=contributor?f.googleTokenFor(f.uidB):{firebase:{sign_in_provider:'anonymous'}},structuredQuery={from:[{collectionId}],...(filter?{where:filter}:{}),orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:50,...(offset===undefined?{}:{offset})};
    const result=await emulatorRest(`${parent}:runQuery`,'REST-query-reader',token,{structuredQuery});assert.equal(result.status,offset>0?403:200,`${parent}/${collectionId} offset=${offset}: ${JSON.stringify(result.body)}`);
  }
  for(const [parent,collectionId] of [['','models'],['','tariffs'],['/phrasebooks/PHRASEBOOK-A','languages'],['/audio/en','clips']]) {
    const result=await emulatorRest(`${parent}:runQuery`,'REST-query-reader',{firebase:{sign_in_provider:'anonymous'}},{structuredQuery:{from:[{collectionId}]}});assert.equal(result.status,403,JSON.stringify(result.body));
  }
});

test('C11 public account tags bind the member hash and cannot be derived from a Firebase UID alone',async()=>{
  const proposerSubject='private-google-subject-a',confirmerSubject='private-google-subject-b',proposerUid='known-firebase-uid-a',confirmerUid='known-firebase-uid-b';
  const s=f.revealScenario({uid:confirmerSubject,proposer:proposerSubject}),tag=f.accountTag(s.hash,proposerSubject),tagPath=`readings/${s.hash}/proposalTags/${tag}`;
  delete s.seed[s.proposalPath];s.seed[`templates/${s.hash}/teachers/${f.member(proposerSubject)}`]=f.teacher(s.hash);await resetScenario(env,s);
  await submitScenario(env,{uid:proposerUid,token:f.googleTokenFor(proposerSubject),writes:[f.write(s.proposalPath,{status:'pending',digest:s.digest,proposerTag:tag,createdAt:serverTimestamp(),confirmation:null}),f.write(tagPath,{createdAt:serverTimestamp()}),f.write(`usage/${f.member(proposerSubject)}`,f.usage('reading-propose',s.proposalPath))]});
  const proposal=(await getDoc(doc(scenarioDatabase(env,{uid:proposerUid,token:f.googleTokenFor(proposerSubject)}),s.proposalPath))).data();s.reading.createdAt=proposal.createdAt;s.uid=confirmerUid;s.token=f.googleTokenFor(confirmerSubject);await submitScenario(env,s);
  const publicDoc=(await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),s.target))).data();
  assert.equal(publicDoc.proposerTag,f.accountTag(s.hash,proposerSubject));assert.equal(publicDoc.confirmation.accountTag,f.accountTag(s.hash,confirmerSubject));
  assert.notEqual(publicDoc.proposerTag,f.sha(['MARRA-READING-A',s.hash,proposerUid].join(f.RS)));assert.notEqual(publicDoc.proposerTag,f.accountTag(s.hash,proposerUid));
  assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'non-teacher-contributor'}),tagPath))).exists(),true);
});

test('C12 documented known-hash oracle exposes unrevealed counts without permitting enumeration',async()=>{
  const s=f.commitScenario();await resetScenario(env,s);const anon=scenarioDatabase(env,{uid:'oracle-reader',token:{firebase:{sign_in_provider:'anonymous'}}});
  assert.deepEqual((await getDoc(doc(anon,`templates/${s.hash}`))).data(),{revealed:false,teacherCount:1,trusted:false});
  assert.equal((await getDocFromServer(doc(anon,`templates/${f.sha('absent-C12')}`))).exists(),false);
  await expectDenied(()=>getDocs(query(collection(anon,'templates'),where('revealed','==',false),orderBy(documentId()),limit(50))));
});

test('C13 practice sessions reject an intruder even when it knows the shared session ID',async()=>{
  const s=f.practiceScenario();s.seed[`practice/${f.sessionId}`]={ownerMember:f.member(f.uidA)};s.name='C13-practice-foreign-owner';await assertDeniedFalse(env,s);
  s.uid='reminted-owner-uid';s.token=f.googleTokenFor(f.uidA);s.writes.at(-1).path=`usage/${f.member(f.uidA)}`;await assertAllowed(env,s);
});

test('C13 a session owner can be created atomically with its first template but never replaced',async()=>{
  const s=f.practiceScenario(),session=`practice/${f.sessionId}`;delete s.seed[session];s.writes.splice(1,0,f.write(session,{ownerMember:f.member(f.uidB)}));await assertAllowed(env,s);
  await expectDenied({uid:f.uidB,writes:[f.write(session,{ownerMember:f.member(f.uidA)})]});
  await expectDenied({uid:f.uidB,writes:[f.write(session,null,'delete')]});
});

test('C14 public sender maps contain only sender hashes and withdrawal recomputes the private raw key',async()=>{
  for(const key of ['sms-id:ADA','app:ada_okafor.p_080123','app:ada_okafor.q_45678']) {
    const s=f.ballotScenario({sender:true,key}),path=`templates/${s.hash}`,vote=s.writes[1].data.senderVote,pair=f.senderPair(key,vote.plan.readingDigest);await assertAllowed(env,s);
    const db=scenarioDatabase(env,s),parent=(await getDoc(doc(db,path))).data(),teacher=(await getDoc(doc(db,s.target))).data();
    assert.deepEqual(Object.keys(parent.senderSupport),[pair]);assert.equal(JSON.stringify(parent).includes(key),false);assert.equal(teacher.senderVote.key,key);
    await submitScenario(env,{uid:s.uid,writes:[f.write(path,{...parent,teacherCount:2,typeSupport:{[parent.typing.digest]:1},senderSupport:{},senderPlans:{}}),f.write(s.target,{...teacher,withdrawn:true,withdrawnAt:serverTimestamp()})]});
    assert.deepEqual((await getDoc(doc(db,path))).data().senderSupport,{});
  }
  const invalid=f.ballotScenario({sender:true,key:'app:a1.b2.c3.d4.e5.f6.g7'});invalid.name='C14-seven-digit-cap-retained';await assertDeniedFalse(env,invalid);
});

for(const cp of [0x11136,0x1e950,0x11f50,0x1e4f0,0x1fbf0,0x1d2c0,0x10d40,0xfdd0,0x10ffff]) test(`C15 pinned Unicode rejects numeric or unassigned scalar U+${cp.toString(16).toUpperCase()}`,async()=>{
  const s=f.commitScenario({anchors:[`Kite debit ${String.fromCodePoint(cp).repeat(8)} `,' end']});s.name=`C15-scalar-${cp.toString(16)}`;await assertDeniedFalse(env,s);
});

test('C15 assigned modern emoji remain eligible under the pinned table',async()=>{
  await assertAllowed(env,f.commitScenario({anchors:['😀😀😀😀😀😀😀😀 ',' 😀😀😀😀']}));
});

test('C16 documented closed vocabulary still permits ordered token encodings but rejects personal literals',async()=>{
  const codebook={an:'0',de:'1',at:'2',to:'3',ki:'4',of:'5',on:'6',cr:'7',dr:'8',mot:'9'},words='an dr an de at to ki of on cr dr';
  const s=f.practiceScenario({anchors:[`Kite Practice Bank ${words} `,' end']});await assertAllowed(env,s);
  const anchors=(await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),s.target))).data().anchors;assert.equal(anchors[0].split(' ').slice(3,-1).map(word=>codebook[word]).join(''),'08012345678');
  const rejected=f.practiceScenario({anchors:['Kite Practice Bank Ada transaction debit ',' end']});rejected.name='C16-closure-still-denies-personal-word';await assertDeniedFalse(env,rejected);
});

test('C17 documented tariff-page channel is bounded by the Admin PDF page count',async()=>{
  const s=f.revealScenario({tariff:true,mutatePayload:p=>{p.tariffPage=1234;}});await assertAllowed(env,s);
  assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),s.target))).data().payload.tariffPage,1234);
  s.seed['tariffs/fixture-tariff'].pageCount=12;s.name='C17-truthful-page-count-bounds-page-channel';await assertDeniedFalse(env,s);
});

test('C18 documented commitments and standalone quota charges cannot validate a hidden preimage',async()=>{
  const arbitrary='0'.repeat(53)+'08012345678',s=f.commitScenario({first:true}),old=s.hash;
  for(const write of s.writes){write.path=write.path.replace(old,arbitrary);if(write.data.hash)write.data.hash=arbitrary;if(write.data.target)write.data.target=write.data.target.replace(old,arbitrary);}s.name='C18-arbitrary-first-commit-hex';await assertAllowed(env,s);
  const target=`readings/${arbitrary}/proposals/${f.sha('owner-only-free-hex')}`,charge={name:'C18-standalone-owner-quota-target',uid:f.uidA,token:f.googleTokenFor(f.uidA),seed:{},writes:[f.write(`usage/${f.member(f.uidA)}`,f.usage('reading-propose',target))]};await assertAllowed(env,charge);
  await expectDenied(()=>getDoc(doc(scenarioDatabase(env,{uid:f.uidB}),`usage/${f.member(f.uidA)}`)));
});

for(const field of ['payload','confirmation']) test(`C19 ${field} temperature rejects SDK negative zero`,async()=>{
  const s=f.revealScenario();s.reading[field].temperature=-0;s.name=`C19-${field}-negative-zero`;await assertDeniedFalse(env,s);
});

test('C19 REST double zero and an equal integral-double teacher count are denied',async()=>{
  for(const [kind,make] of [['temperature',()=>f.revealScenario()],['teacherCount',()=>f.ballotScenario()]]) {
    const s=make();await resetScenario(env,s);const body=restCommit(s);
    if(kind==='temperature')body.writes[0].update.fields.payload.mapValue.fields.temperature={doubleValue:0};else body.writes[0].update.fields.teacherCount={doubleValue:s.writes[0].data.teacherCount};
    const result=await emulatorRest(':commit',s.uid,s.token,body);assert.equal(result.status,403,JSON.stringify(result.body));
  }
});

test('C19 documented unchanged support counters can retain numerically equal double types',async()=>{
  const s=f.ballotScenario();await resetScenario(env,s);const body=restCommit(s),unchanged=f.sha('unrelated');
  body.writes[0].update.fields.typeSupport.mapValue.fields[unchanged]={doubleValue:2};
  const result=await emulatorRest(':commit',s.uid,s.token,body);assert.equal(result.status,200,JSON.stringify(result.body));
  const snapshot=await emulatorRest(`/templates/${s.hash}`,s.uid,s.token);assert.equal(snapshot.status,200,JSON.stringify(snapshot.body));assert.deepEqual(snapshot.body.fields.typeSupport.mapValue.fields[unchanged],{doubleValue:2});
  const lock=f.ballotScenario({lock:true});await resetScenario(env,lock);const lockBody=restCommit(lock),digest=lock.writes[0].data.typing.digest;
  lockBody.writes[0].update.fields.typeSupport.mapValue.fields[digest]={doubleValue:2};
  const locked=await emulatorRest(':commit',lock.uid,lock.token,lockBody);assert.equal(locked.status,200,JSON.stringify(locked.body));
  const type=f.ballotScenario(),path=`templates/${type.hash}`,pair=f.senderPair(f.senderKey,f.sha('existing-plan'));
  type.seed[path].senderSupport={[pair]:2};type.writes[0].data.senderSupport={[pair]:2};await resetScenario(env,type);const typeBody=restCommit(type);
  typeBody.writes[0].update.fields.senderSupport.mapValue.fields[pair]={doubleValue:2};
  const typed=await emulatorRest(':commit',type.uid,type.token,typeBody);assert.equal(typed.status,200,JSON.stringify(typed.body));
});

test('C22 documented legitimate amount-first date-last frames retain both empty edges',async()=>{
  const s=f.commitScenario({anchors:['',' debited from your account on ','']});await assertAllowed(env,s);
  const p=(await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),`templates/${s.hash}`))).data();assert.equal(p.anchors[0],'');assert.equal(p.anchors.at(-1),'');assert.deepEqual(p.senderSupport,{});
});

test('C25 C9 independent fallback typings coexist and confirmations select one exact typing',async()=>{
  const good=f.candidateScenario({anchors:['Kite Bank transaction debit ',' end'],maximal:false}),candidate=good.writes[0].data,badTyping=f.typing(candidate.typing.slots,'credit'),badTarget=good.target.replace(candidate.typing.digest,badTyping.digest);
  const bad={...good,name:'C25-wrong-typing-own-slot',writes:[f.write(badTarget,{...candidate,typing:badTyping}),f.write(`usage/${f.member(f.uidB)}`,f.usage('candidate',badTarget))]};
  await assertAllowed(env,bad);
  good.writes.at(-1).data.used=2;await submitScenario(env,good);
  await seedDocuments(env,{[`senderGroups/${f.senderHash}/teachers/${f.member(f.uidA)}`]:{senderKey:f.senderKey,senderHash:f.senderHash,createdAt:f.oldTime,withdrawn:false}});
  const target=`${good.target}/confirmations/${f.member(f.uidA)}`,confirmation={candidateHash:good.hash,senderHash:f.senderHash,typingDigest:candidate.typing.digest,accountTag:f.behaviourTag(f.senderHash,good.hash,f.uidA),passed:true,checkedSamples:4,createdAt:serverTimestamp()};
  await submitScenario(env,{uid:f.uidA,writes:[f.write(target,confirmation),f.write(`usage/${f.member(f.uidA)}`,f.usage('behaviour',target))]});
  const db=scenarioDatabase(env,{uid:f.uidA});assert.equal((await getDoc(doc(db,good.target))).data().typing.digest,candidate.typing.digest);assert.equal((await getDoc(doc(db,badTarget))).data().typing.digest,badTyping.digest);
  const mismatched=`${badTarget}/confirmations/${f.member(f.uidA)}`;await expectDenied({uid:f.uidA,writes:[f.write(mismatched,confirmation),f.write(`usage/${f.member(f.uidA)}`,f.usage('behaviour',mismatched,2))]});
});

test('C1 C6 C25 a reminted creator cannot self-confirm its restricted fallback typing',async()=>{
  const s=f.behaviourScenario(),old=s.writes[0],target=old.path.replace(f.member(f.uidA),f.member(f.uidB));s.uid='reminted-candidate-creator';s.token=f.googleTokenFor(f.uidB);s.name='C1-C6-C25-fallback-self-confirm';
  s.writes=[f.write(target,{...old.data,accountTag:f.behaviourTag(f.senderHash,s.hash,f.uidB)}),f.write(`usage/${f.member(f.uidB)}`,f.usage('behaviour',target))];await assertDeniedFalse(env,s);
});

test('C27 documented denied writes leave the successful-contribution budget unchanged',async()=>{
  const r=f.revealScenario(),uid='uncharged-denied-writer';await resetScenario(env,r);
  const s={uid,writes:[r.writes[0],f.write(`usage/${f.member(uid)}`,f.usage('reading-confirm',r.target))]};
  for(let attempt=0;attempt<3;attempt++)await expectDenied(s);
  await env.withSecurityRulesDisabled(async context=>{assert.equal((await getDoc(doc(context.firestore(),`usage/${f.member(uid)}`))).exists(),false);});
});

test('C28 documented discovery tries wrong private digests without spending or consuming the matching blind',async()=>{
  const s=f.revealScenario({tariff:false}),original=s.seed[s.blindPath],tags=[];
  for(let index=0;index<3;index++) {
    const tag=f.accountTag(s.hash,`junk-google-${index}`);tags.push(tag);s.seed[`readings/${s.hash}/proposals/${tag}`]={status:'pending',digest:f.sha(`junk-${index}`),proposerTag:tag,createdAt:f.oldTime,confirmation:null};s.seed[`readings/${s.hash}/proposalTags/${tag}`]={createdAt:f.oldTime};
  }
  await resetScenario(env,s);
  for(const tag of tags)await expectDenied({...s,writes:[f.write(s.target,{...s.reading,proposerTag:tag}),s.writes.at(-1)]});
  await env.withSecurityRulesDisabled(async context=>{const db=context.firestore();assert.equal((await getDoc(doc(db,`usage/${f.member(s.uid)}`))).exists(),false);assert.deepEqual((await getDoc(doc(db,s.blindPath))).data(),original);});
  await submitScenario(env,s);assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),s.target))).data().digest,s.digest);
});

test('C29 documented hash-only first commits remain one charged attestation and do not lock a typing',async()=>{
  const first=f.commitScenario({first:true,uid:f.uidA});await assertAllowed(env,first);await submitScenario(env,f.commitScenario());
  const db=scenarioDatabase(env,{uid:'reader'}),parent=(await getDoc(doc(db,`templates/${first.hash}`))).data();assert.equal(parent.teacherCount,2);assert.equal(parent.typing,null);
  assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:f.uidA}),`usage/${f.member(f.uidA)}`))).data().used,1);
});

test('C30 documented 1024-member capacity denies a valid plus-one delta and reopens after withdrawal',async()=>{
  await assertAllowed(env,f.commitScenario({later:true,maximal:true}));
  const s=f.commitScenario({later:true,maximal:true}),path=`templates/${s.hash}`;s.seed[path].teacherCount=1024;s.writes[0].data.teacherCount=1025;s.name='C30-valid-delta-over-capacity';await assertDeniedFalse(env,s);
  const teacherPath=`${path}/teachers/${f.member(f.uidA)}`,parent=s.seed[path],own=s.seed[teacherPath];
  await submitScenario(env,{uid:f.uidA,writes:[f.write(path,{...parent,teacherCount:1023}),f.write(teacherPath,{...own,withdrawn:true,withdrawnAt:serverTimestamp()})]});
  s.writes[0].data.teacherCount=1024;await submitScenario(env,s);assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),path))).data().teacherCount,1024);
});

test('critic-N1 R68 manifest rotation frees stranded proposal tag and blind slots without refunding usage',async()=>{
  const s=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false}),tagPath=`readings/${s.hash}/proposalTags/${f.accountTag(s.hash,f.uidA)}`;
  s.seed[tagPath]={createdAt:f.oldTime};s.seed[`usage/${f.member(f.uidA)}`]={used:1,updatedAt:f.oldTime,action:'reading-propose',target:s.proposalPath,tagSalt:f.tagSalt};s.seed[`usage/${f.member(f.uidB)}`]={used:1,updatedAt:f.oldTime,action:'reading-blind',target:s.blindPath,tagSalt:f.tagSalt};
  const payload={...s.payload,modelVersion:'fixture-v-two'},wire=f.readingWire(payload),digest=f.sha(wire),proposerTag=f.accountTag(s.hash,f.uidA);
  const stale={...s,name:'critic-N1-uncleaned-old-reveal',writes:[s.writes[0],f.write(`usage/${f.member(f.uidB)}`,f.usage('reading-confirm',s.target,2))]};
  const repropose={name:'critic-N1-occupied-new-proposal',uid:f.uidA,writes:[f.write(s.proposalPath,{status:'pending',digest,proposerTag,createdAt:serverTimestamp(),confirmation:null}),f.write(tagPath,{createdAt:serverTimestamp()}),f.write(`usage/${f.member(f.uidA)}`,f.usage('reading-propose',s.proposalPath,2))]};
  const reblind={name:'critic-N1-occupied-new-blind',uid:f.uidB,writes:[f.write(s.blindPath,{digest,accountTag:f.accountTag(s.hash,f.uidB),createdAt:serverTimestamp()}),f.write(`usage/${f.member(f.uidB)}`,f.usage('reading-blind',s.blindPath,2))]};
  await assertAllowed(env,stale);await resetScenario(env,s);
  await seedDocuments(env,{'models/fixture-model':{...s.seed['models/fixture-model'],modelVersion:'fixture-v-two'}});
  await expectDenied(stale);await expectDenied(repropose);await expectDenied(reblind);
  await resetScenario(env,s);
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:false}});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),batch=writeBatch(db);for(const path of [s.proposalPath,tagPath,s.blindPath])batch.delete(doc(db,path));await batch.commit();
  });
  await seedDocuments(env,{'models/fixture-model':{...s.seed['models/fixture-model'],modelVersion:'fixture-v-two'}});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();for(const path of [s.proposalPath,tagPath,s.blindPath])assert.equal((await getDoc(doc(db,path))).exists(),false);for(const uid of [f.uidA,f.uidB])assert.equal((await getDoc(doc(db,`usage/${f.member(uid)}`))).data().used,1);
  });
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:true}});
  await submitScenario(env,repropose);await submitScenario(env,reblind);
  const proposal=(await getDoc(doc(scenarioDatabase(env,{uid:f.uidA}),s.proposalPath))).data(),target=`readings/${s.hash}/confirmed/${digest}`;
  await submitScenario(env,{uid:f.uidB,writes:[f.write(target,{...s.reading,digest,payload,canonical:wire,createdAt:proposal.createdAt,confirmation:{...s.reading.confirmation,digest,modelVersion:payload.modelVersion,confirmedAt:serverTimestamp()}}),f.write(`usage/${f.member(f.uidB)}`,f.usage('reading-confirm',target,3))]});
  assert.notEqual(digest,s.digest);assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),target))).data().payload.modelVersion,'fixture-v-two');
  await saveResult('critic-N1-manifest-rotation',{sourceHash:f.sha(await productionSource()),oldManifestRevealAllows:true,uncleanedNewManifestDenies:['old-reveal-with-valid-second-charge','occupied-new-proposal','occupied-new-blind'],procedure:['freeze','delete-stranded-slots','change','verify','unfreeze'],priorUsageRetained:1,newProposalAndBlindUsage:2,newRevealUsage:3,newModelVersion:payload.modelVersion});
});

test('critic-N1 tariff rotation appends a new PDF identity while preserving the old provenance',async()=>{
  const seed=f.baseSeed(),prior=seed['tariffs/fixture-tariff'];await resetScenario(env,{seed});
  await seedDocuments(env,{'tariffs/fixture-tariff-v-two':{...prior,pdfUrl:'https://example.invalid/public-v-two.pdf',pdfSha256:f.sha('public-pdf-v-two'),pageCount:1500}});
  const db=scenarioDatabase(env,{uid:'reader'});assert.deepEqual((await getDoc(doc(db,'tariffs/fixture-tariff'))).data(),prior);assert.notEqual((await getDoc(doc(db,'tariffs/fixture-tariff-v-two'))).data().pdfSha256,prior.pdfSha256);
});

test('REV6-MANIFEST R58 R61 R83 malformed Admin manifests deny reveals with a boolean false',async()=>{
  const mutations=[
    ...[7,null,'','bad/key'].map(value=>[`modelKey-${JSON.stringify(value)}`,s=>{s.seed['settings/contracts'].modelKey=value;}]),
    ...['promptVersion','phrasebookVersion'].map(field=>[`missing-${field}`,s=>{delete s.seed['settings/contracts'][field];}]),
    ...['us','rs'].flatMap(field=>[null,{},'wrong'].map(value=>[`${field}-${JSON.stringify(value)}`,s=>{s.seed['settings/contracts'][field]=value;}])),
    ['missing-modelVersion',s=>{delete s.seed['models/fixture-model'].modelVersion;}],
    ['numeric-modelVersion',s=>{s.seed['models/fixture-model'].modelVersion=7;}],
    ...['action','target','updatedAt'].map(field=>[`usage-missing-${field}`,s=>{delete s.writes.at(-1).data[field];}]),
  ];
  for(const [label,mutate] of mutations) {
    const s=f.revealScenario();s.name=`REV6-MANIFEST-${label}`;mutate(s);await assertDeniedFalse(env,s);
  }
});
