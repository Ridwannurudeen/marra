import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test, { before, after } from 'node:test';
import { collection, doc, documentId, getDoc, getDocFromServer, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { createEnvironment, assertAllowed, assertDeniedFalse, outcome, resetScenario, seedDocuments, submitScenario, scenarioDatabase, saveResult } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});

test('C11-R1 R6-REG-01 a Google subject alone cannot link reading tags or probe proposal tags',async()=>{
  const proposerSubject='cross-site-google-subject-a',confirmerSubject='cross-site-google-subject-b',proposer={uid:'project-scoped-uid-a',token:f.googleTokenFor(proposerSubject)};
  const s=f.revealScenario({uid:confirmerSubject,proposer:proposerSubject}),proposerSalt=randomBytes(32).toString('hex').toUpperCase(),confirmerSalt=randomBytes(32).toString('hex').toUpperCase(),tag=f.accountTag(s.hash,proposerSubject,proposerSalt),tagPath=`readings/${s.hash}/proposalTags/${tag}`,confirmerTag=f.accountTag(s.hash,confirmerSubject,confirmerSalt);
  delete s.seed[s.proposalPath];delete s.seed[s.blindPath];s.proposalPath=`readings/${s.hash}/proposals/${tag}`;s.reading.proposerTag=tag;s.reading.confirmation.accountTag=confirmerTag;
  Object.assign(s.writes.at(-1).data,{used:2,tagSalt:confirmerSalt});s.seed[`templates/${s.hash}/teachers/${f.member(proposerSubject)}`]=f.teacher(s.hash);await resetScenario(env,s);
  await submitScenario(env,{...proposer,writes:[f.write(s.proposalPath,{status:'pending',digest:s.digest,proposerTag:tag,createdAt:serverTimestamp(),confirmation:null}),f.write(tagPath,{createdAt:serverTimestamp()}),f.write(`usage/${f.member(proposerSubject)}`,{...f.usage('reading-propose',s.proposalPath),tagSalt:proposerSalt})]});
  await submitScenario(env,{uid:'project-scoped-uid-b',token:f.googleTokenFor(confirmerSubject),writes:[f.write(s.blindPath,{digest:s.digest,accountTag:confirmerTag,createdAt:serverTimestamp()}),f.write(`usage/${f.member(confirmerSubject)}`,{...f.usage('reading-blind',s.blindPath),tagSalt:confirmerSalt})]});
  s.reading.createdAt=(await getDoc(doc(scenarioDatabase(env,proposer),s.proposalPath))).data().createdAt;s.uid='project-scoped-uid-b';s.token=f.googleTokenFor(confirmerSubject);await submitScenario(env,s);
  const fromSubject=subject=>f.sha(['MARRA-READING-A',s.hash,f.member(subject)].join(f.RS));
  const anon=scenarioDatabase(env,{uid:'outside-observer',token:{firebase:{sign_in_provider:'anonymous'}}});
  const listed=(await getDocs(query(collection(anon,`readings/${s.hash}/confirmed`),where('status','==','confirmed'),orderBy(documentId()),limit(50)))).docs.map(d=>d.data());
  assert.ok(listed.length>=1);
  assert.equal(listed.some(d=>d.proposerTag===fromSubject(proposerSubject)||d.confirmation.accountTag===fromSubject(confirmerSubject)),false,'Google subjects must not derive public reading tags');
  const outsider=scenarioDatabase(env,{uid:'outside-contributor-uid',token:f.googleTokenFor('outside-contributor-subject')});
  for(const subject of [proposerSubject,confirmerSubject])for(const guess of [fromSubject(subject),f.sha(['MARRA-READING-B',s.hash,f.member(subject)].join(f.RS)),f.accountTag(s.hash,subject,f.member(subject)),f.accountTag(s.hash,subject)]) {
    assert.equal((await getDoc(doc(outsider,`readings/${s.hash}/proposalTags/${guess}`))).exists(),false,'subject-only proposal-tag probe must miss');
    assert.ok(listed.every(d=>d.proposerTag!==guess&&d.confirmation.accountTag!==guess));
  }
});

test('C11-R1 concurrent first-device creates preserve one salt and the losing device reads it back',async()=>{
  const subject='racing-google-subject',path=`usage/${f.member(subject)}`,target=`templates/${f.hashP}/teachers/${f.member(subject)}`;
  await resetScenario(env,{seed:{}});
  const devices=[0,1].map(index=>({uid:`racing-device-${index}`,token:f.googleTokenFor(subject)}));
  const initial=await Promise.all(devices.map(device=>getDocFromServer(doc(scenarioDatabase(env,device),path))));assert.ok(initial.every(snapshot=>!snapshot.exists()));
  const salts=devices.map(()=>randomBytes(32).toString('hex').toUpperCase());
  for(const [index,device] of devices.entries())device.writes=[f.write(path,{...f.usage('commit',target),tagSalt:salts[index]})];
  const results=await Promise.all(devices.map(device=>outcome(()=>submitScenario(env,device))));assert.equal(results.filter(result=>result.allowed).length,1);assert.equal(results.find(result=>!result.allowed).code,'permission-denied');
  const winner=results.findIndex(result=>result.allowed),loser=1-winner,db=scenarioDatabase(env,devices[loser]),stored=(await getDocFromServer(doc(db,path))).data();assert.equal(stored.tagSalt,salts[winner]);assert.equal(stored.used,1);
  await submitScenario(env,{...devices[loser],writes:[f.write(path,{...f.usage('commit',target,2),tagSalt:stored.tagSalt})]});assert.equal((await getDocFromServer(doc(db,path))).data().tagSalt,salts[winner]);
});

for(const [label,salt] of [['missing',undefined],['null',null],['number',42],['empty',''],['short','A'.repeat(63)],['long','A'.repeat(65)],['lowercase','ab'.repeat(32)],['non-hex','G'.repeat(64)],['newline','A'.repeat(64)+'\n']]) test(`C11-R1 first usage requires a 64-uppercase-hex tagSalt: ${label}`,async()=>{
  const s=f.commitScenario({first:true});s.name=`rev61-salt-create-${label}`;
  if(salt===undefined)delete s.writes.at(-1).data.tagSalt;else s.writes.at(-1).data.tagSalt=salt;
  await assertDeniedFalse(env,s);
});

test('C11-R1 C1 C6 C24 N2 one CSPRNG salt persists across devices and reminted UIDs',async()=>{
  const subject='salt-lifecycle-google-subject',member=f.member(subject),salt=randomBytes(32).toString('hex').toUpperCase(),path=`usage/${member}`,target=`templates/${f.hashP}/teachers/${member}`;
  const first={uid:'salt-device-one',token:f.googleTokenFor(subject),seed:{},writes:[f.write(path,{...f.usage('commit',target),tagSalt:salt})]};await assertAllowed(env,first);
  const second={uid:'salt-device-two-reminted',token:f.googleTokenFor(subject)},db=scenarioDatabase(env,second),stored=(await getDocFromServer(doc(db,path))).data();assert.equal(stored.tagSalt,salt);
  for(const [label,tagSalt] of [['changed',randomBytes(32).toString('hex').toUpperCase()],['deleted',undefined]]) {
    const data={...f.usage('commit',target,2),...(tagSalt===undefined?{}:{tagSalt})};if(tagSalt===undefined)delete data.tagSalt;
    await assertDeniedFalse(env,{...second,name:`rev61-salt-update-${label}`,seed:{[path]:stored},writes:[f.write(path,data)]});
  }
  await resetScenario(env,{seed:{[path]:stored}});await submitScenario(env,{...second,writes:[f.write(path,{...f.usage('commit',target,2),tagSalt:stored.tagSalt})]});
  assert.equal((await getDocFromServer(doc(db,path))).data().tagSalt,salt);assert.equal((await getDocFromServer(doc(db,path))).data().used,2);
  await assertDeniedFalse(env,{uid:'salt-outsider',name:'rev61-foreign-salt-get',seed:{[path]:stored},operation:'get',path});
  await assertDeniedFalse(env,{...second,name:'rev61-salt-tombstone-delete',seed:{[path]:stored},writes:[f.write(path,null,'delete')]});
});

test('C11-R1 reading commitments use the stored random salt and reject a substituted salt',async()=>{
  for(const blind of [false,true]) {
    const s=f.commitmentScenario({blind,indexed:!blind}),subject=s.uid,salt=randomBytes(32).toString('hex').toUpperCase(),tag=f.accountTag(s.hash,subject,salt),oldTarget=s.target;
    s.target=blind?oldTarget:`readings/${s.hash}/proposals/${tag}`;
    s.writes[0].path=s.target;s.writes[0].data[blind?'accountTag':'proposerTag']=tag;
    if(!blind)s.writes[1].path=`readings/${s.hash}/proposalTags/${tag}`;
    Object.assign(s.writes.at(-1).data,{target:s.target,tagSalt:salt});
    const prior={...s.writes.at(-1).data,used:1,updatedAt:f.oldTime};s.seed[s.writes.at(-1).path]=prior;s.writes.at(-1).data.used=2;
    await assertAllowed(env,s);
    const owner={uid:'same-subject-new-device',token:f.googleTokenFor(subject)};
    assert.equal((await getDoc(doc(scenarioDatabase(env,owner),s.target))).exists(),true);
    s.name=`rev61-${blind?'blind':'proposal'}-wrong-salt`;s.writes[0].data[blind?'accountTag':'proposerTag']=f.accountTag(s.hash,subject,randomBytes(32).toString('hex').toUpperCase());
    if(!blind){s.writes.splice(1,1);s.writes[0].path=`readings/${s.hash}/proposals/${s.writes[0].data.proposerTag}`;s.writes.at(-1).data.target=s.writes[0].path;}
    await assertDeniedFalse(env,s);
  }
});

test('C11-R1 fallback creator and confirmer tags need their private stored salts',async()=>{
  const candidate=f.candidateScenario(),creatorSalt=randomBytes(32).toString('hex').toUpperCase();
  candidate.writes[0].data.creatorTag=f.behaviourTag(f.senderHash,candidate.hash,f.uidB,creatorSalt);candidate.writes.at(-1).data.tagSalt=creatorSalt;await assertAllowed(env,candidate);
  const outsider=scenarioDatabase(env,{uid:f.uidA});await seedDocuments(env,{[`senderGroups/${f.senderHash}/teachers/${f.member(f.uidA)}`]:{senderKey:f.senderKey,senderHash:f.senderHash,createdAt:f.oldTime,withdrawn:false}});
  const stored=(await getDoc(doc(outsider,candidate.target))).data();
  assert.notEqual(stored.creatorTag,f.sha(['MARRA-BEHAVIOUR-A',f.senderHash,candidate.hash,f.member(f.uidB)].join(f.RS)));
  assert.notEqual(stored.creatorTag,f.sha(['MARRA-BEHAVIOUR-B',f.senderHash,candidate.hash,f.member(f.uidB)].join(f.RS)));
  const confirmerSalt=randomBytes(32).toString('hex').toUpperCase(),target=`${candidate.target}/confirmations/${f.member(f.uidA)}`,accountTag=f.behaviourTag(f.senderHash,candidate.hash,f.uidA,confirmerSalt);
  await submitScenario(env,{uid:f.uidA,writes:[f.write(target,{candidateHash:candidate.hash,senderHash:f.senderHash,typingDigest:stored.typing.digest,accountTag,passed:true,checkedSamples:4,createdAt:serverTimestamp()}),f.write(`usage/${f.member(f.uidA)}`,{...f.usage('behaviour',target),tagSalt:confirmerSalt})]});
  assert.equal((await getDoc(doc(outsider,target))).data().accountTag,accountTag);
  const selfTarget=`${candidate.target}/confirmations/${f.member(f.uidB)}`;
  const prior=(await getDocFromServer(doc(scenarioDatabase(env,candidate),`usage/${f.member(f.uidB)}`))).data();
  await assertDeniedFalse(env,{uid:'reminted-salted-creator',token:f.googleTokenFor(f.uidB),name:'rev61-random-salt-reminted-creator-self-confirm',seed:{...candidate.seed,[candidate.target]:stored,[`usage/${f.member(f.uidB)}`]:prior},writes:[f.write(selfTarget,{candidateHash:candidate.hash,senderHash:f.senderHash,typingDigest:stored.typing.digest,accountTag:stored.creatorTag,passed:true,checkedSamples:4,createdAt:serverTimestamp()}),f.write(`usage/${f.member(f.uidB)}`,{...f.usage('behaviour',selfTarget,2),tagSalt:creatorSalt})]});
});

test('C14-R1 accepted digit-free sender keys can grind public pair prefixes into a chosen digit run',async()=>{
  const ground=[['app:x.ljxiz','080123'],['app:x.djzrk','45678']],s=f.ballotScenario({sender:true,key:ground[0][0]}),path=`templates/${s.hash}`,plan=s.writes[1].data.senderVote.plan,target=`${path}/teachers/${f.member(f.uidA)}`;
  await assertAllowed(env,s);const db=scenarioDatabase(env,{uid:'reader'});let parent=(await getDoc(doc(db,path))).data();const second=f.senderPair(ground[1][0],plan.readingDigest);
  await submitScenario(env,{uid:f.uidA,writes:[f.write(path,{...parent,senderSupport:{...parent.senderSupport,[second]:1},senderPlans:{...parent.senderPlans,[second]:plan}}),f.write(target,f.teacher(s.hash,{typeVote:f.typing(),senderVote:{key:ground[1][0],plan}})),f.write(`usage/${f.member(f.uidA)}`,f.usage('sender',target))]});
  parent=(await getDoc(doc(db,path))).data();
  for(const [key,prefix] of ground){const pair=f.senderPair(key,plan.readingDigest);assert.equal(/[0-9]/.test(key),false);assert.ok(pair.startsWith(prefix),pair);assert.equal(parent.senderSupport[pair],1);assert.equal(JSON.stringify(parent).includes(key),false);}
  assert.equal(ground.map(([key,prefix])=>f.senderPair(key,plan.readingDigest).slice(0,prefix.length)).join(''),'08012345678');
});

test('R6.1 ordered ban takedown freezes ballots before the marker and confirmed deletion',async()=>{
  const s=f.ballotScenario({sender:true}),readingPath=Object.keys(s.seed).find(path=>path.includes('/confirmed/')),digest=readingPath.split('/').at(-1),marker=`readings/${s.hash}/banned/${digest}`;
  s.seed['settings/security'].writesEnabled=false;s.name='rev61-frozen-ban-window';await assertDeniedFalse(env,s);
  s.seed[marker]={reason:'fixture-takedown'};await seedDocuments(env,{[marker]:s.seed[marker]});await assertDeniedFalse(env,s);
  await env.withSecurityRulesDisabled(async context=>{const db=context.firestore();assert.equal((await getDoc(doc(db,marker))).exists(),true);assert.equal((await getDoc(doc(db,readingPath))).exists(),true);const batch=writeBatch(db);batch.delete(doc(db,readingPath));await batch.commit();assert.equal((await getDoc(doc(db,marker))).exists(),true);assert.equal((await getDoc(doc(db,readingPath))).exists(),false);});
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:true}});
  const state={...s.seed,[marker]:{reason:'fixture-takedown'},'settings/security':{version:'security-a',writesEnabled:true}};delete state[readingPath];s.seed=state;s.name='rev61-unfrozen-banned-reading-absent';await assertDeniedFalse(env,s);
});

test('R6.1 migration seeds legacy practice owners and immutable salts without refunding usage',async()=>{
  const s=f.practiceScenario(),ownerPath=`practice/${f.sessionId}`,usagePath=`usage/${f.member(f.uidB)}`,salt=randomBytes(32).toString('hex').toUpperCase();
  const legacy={...f.usage('practice',s.target,7),updatedAt:f.oldTime};delete legacy.tagSalt;delete s.seed[ownerPath];s.seed[usagePath]=legacy;await resetScenario(env,s);
  await seedDocuments(env,{[ownerPath]:{ownerMember:f.member(f.uidB)},[usagePath]:{...legacy,tagSalt:salt}});
  const owner=scenarioDatabase(env,{uid:'migrated-owner-device',token:f.googleTokenFor(f.uidB)}),stored=(await getDocFromServer(doc(owner,usagePath))).data();assert.equal(stored.used,7);assert.equal(stored.tagSalt,salt);
  s.uid='migrated-owner-device';s.token=f.googleTokenFor(f.uidB);s.writes.at(-1).data={...f.usage('practice',s.target,8),tagSalt:stored.tagSalt};await submitScenario(env,s);
  const migrated={...s.seed,[ownerPath]:{ownerMember:f.member(f.uidB)},[usagePath]:stored};
  const intruder=f.practiceScenario();intruder.name='rev61-legacy-practice-seeded-owner-blocks-intruder';intruder.seed=migrated;intruder.uid=f.uidA;intruder.token=f.googleTokenFor(f.uidA);intruder.writes.at(-1).path=`usage/${f.member(f.uidA)}`;intruder.writes.at(-1).data=f.usage('practice',intruder.target);await assertDeniedFalse(env,intruder);
  await saveResult('rev61-migration-rehearsal',{legacyPracticeOwnerSeeded:true,legacyUsageRetained:7,nextUsage:8,tagSaltSeeded:true,foreignAppendDenied:true,productionMigration:false});
});

test('R6.1 documentation pins salt handoff, accepted encoding, active sender and ordered migration procedures',async()=>{
  const spec=await readFile(new URL('../../docs/SPEC-firestore.md',import.meta.url),'utf8'),handoff=await readFile(new URL('../../docs/RULES-REV6-ENGINE-REQUESTS.md',import.meta.url),'utf8');
  for(const text of [spec,handoff]){assert.match(text,/tagSalt/);assert.match(text,/MARRA-READING-B/);assert.match(text,/MARRA-BEHAVIOUR-B/);assert.match(text,/CSPRNG/);assert.match(text,/practice.*owner|owner.*practice/i);}
  assert.match(spec,/active.{0,20}public sender plan/);assert.match(spec,/no rival at two/);assert.match(spec,/grind/i);assert.match(spec,/typing digest/i);assert.match(spec,/freeze[\s\S]{0,1500}marker[\s\S]{0,1500}delete/);
  assert.match(handoff,/device/);assert.match(handoff,/read.{0,80}usage\/\{member\}/i);
});
