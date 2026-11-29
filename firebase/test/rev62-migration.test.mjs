import assert from 'node:assert/strict';
import test, { before, beforeEach, after } from 'node:test';
import { collection, collectionGroup, doc, getDoc, getDocFromServer, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { assertAllowed, createEnvironment, loadRules, outcome, productionSource, resetScenario, saveResult, scenarioDatabase, seedDocuments, sha, submitScenario } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
beforeEach(async()=>{await loadRules(await productionSource());});
after(async()=>{await loadRules(await productionSource());await env?.cleanup();});

test('R6.2 fix2 maintenance release preserves live marker probes and denies every withdrawal family',async()=>{
  const source=await productionSource();
  const grants=[...source.matchAll(/allow\s+(?:create|update|delete)(?:\s*,\s*(?:create|update|delete))*:\s*if\s+[^;]+;/g)];
  assert.equal(grants.length,21,'Every client write grant must be replaced, including sender withdrawals and private requests');
  const maintenance=source.replace(/allow\s+(?:create|update|delete)(?:\s*,\s*(?:create|update|delete))*:\s*if\s+[^;]+;/g,grant=>grant.slice(0,grant.indexOf('if')+2)+' false;');
  assert.deepEqual([...maintenance.matchAll(/allow\s+[^;]+;/g)].filter(match=>/\b(?:create|update|delete|write)\b/.test(match[0])).map(match=>match[0].slice(match[0].indexOf('if'))),Array(grants.length+1).fill('if false;'));
  const enrol=f.enrolScenario();
  enrol.seed[enrol.target]={...enrol.writes[0].data,createdAt:f.oldTime};
  enrol.writes=[f.write(enrol.target,{...enrol.seed[enrol.target],withdrawn:true})];
  const scenarios=[f.withdrawalScenario({preReveal:true}),f.withdrawalScenario(),f.retirementScenario(),enrol];
  const markerPath=`retired/${f.sha('absent-cutover-probe')}`;
  try {
    for(const s of scenarios) {
      s.seed['settings/security'].writesEnabled=false;
      await assertAllowed(env,s);
      await loadRules(maintenance);await resetScenario(env,s);
      const reader=scenarioDatabase(env,{uid:'ordinary-reader'});
      assert.equal((await getDocFromServer(doc(reader,markerPath))).exists(),false,'Live 6.2 reads return not-found while writes remain denied');
      const result=await outcome(()=>submitScenario(env,s));
      assert.equal(result.allowed,false,JSON.stringify(result));assert.equal(result.code,'permission-denied');
      await env.withSecurityRulesDisabled(async context=>{
        for(const write of s.writes) {
          const stored=await getDoc(doc(context.firestore(),write.path));
          if(Object.hasOwn(s.seed,write.path))assert.deepEqual(stored.data(),s.seed[write.path]);else assert.equal(stored.exists(),false);
        }
      });
      await loadRules(source);
    }
    await saveResult('mutant-rev62-fix2-maintenance-barrier',{scope:'Emulator-only 6.2 maintenance release rehearsal; not the certified final Rules source or a production propagation check',productionSourceHash:sha(source),maintenanceSourceHash:sha(maintenance),writeGrantsDenied:grants.length,withdrawalFamiliesDenied:scenarios.length,settingsFreezeAloneAllowsWithdrawals:true,authenticatedAbsentMarkerResult:'not-found',productionDeployment:false});
  } finally {await loadRules(source);}
});

test('R6.2 fix2 backfill upgrades count-two-plus takedowns to Admin markers and rescans before release',async()=>{
  const hashes=Object.fromEntries(['zero','one','two','three','trusted','unrevealed','late'].map(name=>[name,f.sha('backfill-'+name)]));
  const seed={};
  for(const [name,count] of [['zero',0],['one',1],['two',2],['three',3],['trusted',3],['unrevealed',3]]) {
    seed[`templates/${hashes[name]}`]={...f.readyTemplate(f.anchorsP,f.typing(),count),revealed:name!=='unrevealed',trusted:name==='trusted'};
  }
  seed[`retired/${hashes.one}`]={retiredAt:f.oldTime};
  seed[`retired/${hashes.three}`]={retiredAt:f.oldTime};
  await resetScenario(env,{seed});
  const scans=[];
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    for(const phase of ['backfill','before-unfreeze']) {
      if(phase==='before-unfreeze')await seedDocuments(env,{[`templates/${hashes.late}`]:{...f.readyTemplate(),trusted:false}});
      const parents=await getDocs(collection(db,'templates')),batch=writeBatch(db),marked=[];
      for(const parent of parents.docs) {
        const data=parent.data();
        if(data.revealed!==true||data.trusted!==false)continue;
        const marker=doc(db,`retired/${parent.id}`),current=await getDoc(marker);
        if(data.teacherCount>=2)batch.set(marker,{retiredAt:current.exists()?current.data().retiredAt:serverTimestamp(),admin:true});
        else if(!current.exists())batch.set(marker,{retiredAt:serverTimestamp()});
        marked.push(parent.id);
      }
      await batch.commit();scans.push({phase,marked});
    }
    for(const name of ['two','three','late'])assert.equal((await getDoc(doc(db,`retired/${hashes[name]}`))).data().admin,true,name);
    assert.deepEqual((await getDoc(doc(db,`retired/${hashes.three}`))).data(),{retiredAt:f.oldTime,admin:true},'Upgrade an existing client marker without losing its retirement time');
    assert.deepEqual((await getDoc(doc(db,`retired/${hashes.one}`))).data(),seed[`retired/${hashes.one}`]);
    for(const name of ['trusted','unrevealed'])assert.equal((await getDoc(doc(db,`retired/${hashes[name]}`))).exists(),false,name);
    assert.ok(!scans[0].marked.includes(hashes.late)&&scans[1].marked.includes(hashes.late),'The final rescan catches an intervening privileged takedown');
  });
  await saveResult('rev62-fix2-backfill-rescan',{sourceHash:sha(await productionSource()),scans,adminMarkersForEveryRevealedUntrustedCountAtLeastTwo:true,existingClientMarkerUpgraded:true,stillTrustedAndUnrevealedUntouched:true,productionMigration:false});
});

async function migrateLegacyData(confirmedRekeys = {}) {
  const paths=[];
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),batch=writeBatch(db);
    for(const name of ['proposals','proposalTags','confirmations','typings']) {
      const snapshots=await getDocs(collectionGroup(db,name));
      for(const snapshot of snapshots.docs) if(snapshot.ref.path.startsWith('readings/')||snapshot.ref.path.startsWith('senderGroups/')) {paths.push(snapshot.ref.path);batch.delete(snapshot.ref);}
    }
    const confirmed=await getDocs(collectionGroup(db,'confirmed'));
    for(const snapshot of confirmed.docs) if(snapshot.ref.path.startsWith('readings/')) {
      const tags=confirmedRekeys[snapshot.ref.path];assert.ok(tags,`Known ownership required for ${snapshot.ref.path}`);
      batch.update(snapshot.ref,{proposerTag:tags.proposerTag,'confirmation.accountTag':tags.accountTag});
    }
    await batch.commit();
    for(const path of paths)assert.equal((await getDoc(doc(db,path))).exists(),false,path);
    for(const snapshot of confirmed.docs) if(snapshot.ref.path.startsWith('readings/')) {
      const before=snapshot.data(),tags=confirmedRekeys[snapshot.ref.path],after=(await getDoc(snapshot.ref)).data();
      assert.deepEqual(after,{...before,proposerTag:tags.proposerTag,confirmation:{...before.confirmation,accountTag:tags.accountTag}},'Published reading survives unchanged except its public tags');
    }
  });
  return paths;
}

for(const sequence of ['A','B']) for(const migrated of [false,true]) test(`R6.2 mixed-domain migration sequence ${sequence}: ${migrated?'cleanup blocks':'surviving legacy data permits'} self-confirmation`,async()=>{
  const subject=f.uidB,s=f.revealScenario({uid:subject,proposer:subject,anchors:f.anchorsP,slots:f.typing().slots,tariff:false}),oldTag=f.sha(['MARRA-READING-A',s.hash,f.member(subject)].join(f.RS)),newTag=f.accountTag(s.hash,subject),usagePath=`usage/${f.member(subject)}`,oldProposal=`readings/${s.hash}/proposals/${oldTag}`,oldTagPath=`readings/${s.hash}/proposalTags/${oldTag}`,newProposal=`readings/${s.hash}/proposals/${newTag}`,newTagPath=`readings/${s.hash}/proposalTags/${newTag}`;
  delete s.seed[s.proposalPath];delete s.seed[s.blindPath];
  const legacyUsage={used:1,updatedAt:f.oldTime,action:sequence==='A'?'reading-propose':'reading-blind',target:sequence==='A'?oldProposal:s.blindPath};
  s.seed[usagePath]=legacyUsage;
  if(sequence==='A') {
    s.seed[oldProposal]={status:'pending',digest:s.digest,proposerTag:oldTag,createdAt:f.oldTime,confirmation:null};
    s.seed[oldTagPath]={createdAt:f.oldTime};
  } else s.seed[s.blindPath]={digest:s.digest,accountTag:oldTag,createdAt:f.oldTime};
  const other=f.revealScenario({kind:'credit'}),otherTag=f.sha(['MARRA-READING-A',other.hash,f.member(f.uidA)].join(f.RS)),otherProposal=`readings/${other.hash}/proposals/${otherTag}`,otherIndex=`readings/${other.hash}/proposalTags/${otherTag}`;
  s.seed={...other.seed,...s.seed};
  s.seed[otherProposal]={status:'pending',digest:other.digest,proposerTag:otherTag,createdAt:f.oldTime,confirmation:null};
  s.seed[otherIndex]={createdAt:f.oldTime};s.seed[other.blindPath]={digest:other.digest,accountTag:otherTag,createdAt:f.oldTime};
  s.seed[other.target]={...other.reading,proposerTag:otherTag,confirmation:{...other.reading.confirmation,accountTag:f.sha(['MARRA-READING-A',other.hash,f.member(f.uidB)].join(f.RS)),confirmedAt:f.oldTime}};
  await resetScenario(env,s);
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:false},[usagePath]:{...legacyUsage,tagSalt:f.tagSalt}});
  if(migrated) {
    const paths=await migrateLegacyData({[other.target]:{proposerTag:f.accountTag(other.hash,f.uidA),accountTag:f.accountTag(other.hash,f.uidB)}});
    assert.ok(paths.includes(otherProposal)&&paths.includes(otherIndex)&&paths.includes(other.blindPath),'Migration includes unrelated hashes');
    await env.withSecurityRulesDisabled(async context=>{const stored=(await getDoc(doc(context.firestore(),usagePath))).data();assert.equal(stored.used,1);assert.equal(stored.tagSalt,f.tagSalt);});
    const published=await getDocFromServer(doc(scenarioDatabase(env,{uid:'reader'}),other.target));
    assert.equal(published.exists(),true);assert.equal(published.data().digest,other.digest);
    assert.equal(published.data().proposerTag,f.accountTag(other.hash,f.uidA));assert.equal(published.data().confirmation.accountTag,f.accountTag(other.hash,f.uidB));
  }
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:true}});
  if(sequence==='A') {
    await submitScenario(env,{uid:subject,writes:[f.write(s.blindPath,{digest:s.digest,accountTag:newTag,createdAt:serverTimestamp()}),f.write(usagePath,f.usage('reading-blind',s.blindPath,2))]});
    s.reading.proposerTag=oldTag;s.reading.confirmation.accountTag=newTag;
  } else {
    await submitScenario(env,{uid:subject,writes:[f.write(newProposal,{status:'pending',digest:s.digest,proposerTag:newTag,createdAt:serverTimestamp(),confirmation:null}),f.write(newTagPath,{createdAt:serverTimestamp()}),f.write(usagePath,f.usage('reading-propose',newProposal,2))]});
    s.reading.createdAt=(await getDocFromServer(doc(scenarioDatabase(env,{uid:subject}),newProposal))).data().createdAt;
    s.reading.confirmation.accountTag=oldTag;
  }
  s.writes.at(-1).data=f.usage('reading-confirm',s.target,3);
  const result=await outcome(()=>submitScenario(env,s));assert.equal(result.allowed,!migrated,JSON.stringify(result));
  if(migrated)assert.equal(result.code,'permission-denied');
  else {
    const confirmed=(await getDocFromServer(doc(scenarioDatabase(env,{uid:'reader'}),s.target))).data();
    assert.equal(confirmed.proposerTag,sequence==='A'?oldTag:newTag);assert.equal(confirmed.confirmation.accountTag,sequence==='A'?newTag:oldTag);
  }
  await saveResult(`rev62-migration-${sequence}-${migrated?'cleaned':'surviving'}`,{sequence,legacySubject:subject,bothRolesSameMember:true,legacyDomain:'MARRA-READING-A',newDomain:'MARRA-READING-B',allLegacyReadingSlotsDeleted:migrated,confirmedPublicTagsRekeyedInPlace:migrated,publishedReadingSurvived:true,selfConfirmationAllowed:result.allowed,priorUsageRetained:1,productionMigration:false});
});

for(const migrated of [false,true]) test(`R6.2 mixed-domain migration sequence C: ${migrated?'cleanup blocks':'surviving legacy data permits'} candidate creator self-confirmation`,async()=>{
  const s=f.behaviourScenario(),candidatePath=s.target.slice(0,s.target.lastIndexOf('/confirmations/')),subject=f.uidB,usagePath=`usage/${f.member(subject)}`,candidate=s.seed[candidatePath],oldTag=f.sha(['MARRA-BEHAVIOUR-A',f.senderHash,s.hash,f.member(subject)].join(f.RS));
  candidate.creatorTag=oldTag;
  s.uid=subject;s.token=f.googleTokenFor(subject);s.target=`${candidatePath}/confirmations/${f.member(subject)}`;
  s.writes=[f.write(s.target,{...s.writes[0].data,accountTag:f.behaviourTag(f.senderHash,s.hash,subject)}),f.write(usagePath,f.usage('behaviour',s.target,2))];
  s.seed[usagePath]={used:1,updatedAt:f.oldTime,action:'candidate',target:candidatePath,tagSalt:f.tagSalt};
  const other=f.candidateScenario({key:f.senderKeys32[0]});
  s.seed[other.target]={...other.writes[0].data,creatorTag:f.sha(['MARRA-BEHAVIOUR-A',other.writes[0].data.senderHash,other.hash,f.member(subject)].join(f.RS)),createdAt:f.oldTime};
  const oldConfirmation=`${other.target}/confirmations/${f.member(f.uidC)}`;
  s.seed[oldConfirmation]={...s.writes[0].data,candidateHash:other.hash,senderHash:other.writes[0].data.senderHash,typingDigest:other.writes[0].data.typing.digest,accountTag:f.sha(['MARRA-BEHAVIOUR-A',other.writes[0].data.senderHash,other.hash,f.member(f.uidC)].join(f.RS)),createdAt:f.oldTime};
  await resetScenario(env,s);
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:false}});
  if(migrated) {
    const paths=await migrateLegacyData();
    assert.ok(paths.includes(candidatePath)&&paths.includes(other.target)&&paths.includes(oldConfirmation),'Migration removes candidates and their descendants across sender groups');
  }
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:true}});
  const result=await outcome(()=>submitScenario(env,s));assert.equal(result.allowed,!migrated,JSON.stringify(result));
  if(migrated) {
    assert.equal(result.code,'permission-denied');
    const fresh=f.candidateScenario();assert.equal(fresh.target,candidatePath);fresh.writes.at(-1).data=f.usage('candidate',candidatePath,2);
    await submitScenario(env,fresh);
    const recreated=await getDocFromServer(doc(scenarioDatabase(env,{uid:subject}),candidatePath));
    assert.equal(recreated.data().creatorTag,f.behaviourTag(f.senderHash,s.hash,subject));assert.notEqual(recreated.data().creatorTag,oldTag);
    const self=await outcome(()=>submitScenario(env,{...s,writes:[s.writes[0],f.write(usagePath,f.usage('behaviour',s.target,3))]}));
    assert.equal(self.allowed,false,JSON.stringify(self));assert.equal(self.code,'permission-denied');
    await submitScenario(env,f.behaviourScenario());
    const independent=await getDocFromServer(doc(scenarioDatabase(env,{uid:f.uidA}),`${candidatePath}/confirmations/${f.member(f.uidA)}`));
    assert.equal(independent.exists(),true);assert.equal(independent.data().accountTag,f.behaviourTag(f.senderHash,s.hash,f.uidA));
    await env.withSecurityRulesDisabled(async context=>{assert.equal((await getDoc(doc(context.firestore(),usagePath))).data().used,2,'Denied self-confirmations do not consume another charge');});
  } else {
    const stored=await getDocFromServer(doc(scenarioDatabase(env,{uid:subject}),s.target));
    assert.equal(stored.data().accountTag,f.behaviourTag(f.senderHash,s.hash,subject));assert.notEqual(stored.data().accountTag,oldTag);
  }
  await saveResult(`rev62-migration-C-${migrated?'cleaned':'surviving'}`,{sequence:'C',bothRolesSameMember:true,legacyDomain:'MARRA-BEHAVIOUR-A',newDomain:'MARRA-BEHAVIOUR-B',allLegacyCandidatesAndConfirmationsDeleted:migrated,selfConfirmationAllowed:result.allowed,ordinaryIndependentConfirmationAllowed:migrated,productionMigration:false});
});

for(const make of [()=>f.commitScenario({first:true}),()=>f.commitScenario(),()=>f.commitScenario({later:true}),()=>f.ballotScenario(),()=>f.ballotScenario({sender:true}),()=>f.ballotScenario({lock:true}),()=>f.commitmentScenario({indexed:true}),()=>f.commitmentScenario({blind:true}),()=>f.revealScenario(),()=>f.enrolScenario(),()=>f.candidateScenario(),()=>f.behaviourScenario(),()=>f.practiceScenario(),()=>f.charged('practice-owner-create',f.baseSeed(),f.uidB,'practice',`practice/${f.sessionId}/templates/${f.hashP}`,[f.write(`practice/${f.sessionId}`,{ownerMember:f.member(f.uidB)})])]) {
  const name=make().name;
  test(`R6.2 unseeded Rev6 usage fails closed for charged ${name}`,async()=>{
    const s=make(),path=`usage/${f.member(s.uid)}`,charge=s.writes.find(write=>write.path===path),legacy={...charge.data,used:1,updatedAt:f.oldTime};delete legacy.tagSalt;
    charge.data.used=2;
    await assertAllowed(env,{...s,seed:{...s.seed,[path]:{...legacy,tagSalt:f.tagSalt}}});
    await resetScenario(env,{...s,seed:{...s.seed,[path]:legacy}});
    const result=await outcome(()=>submitScenario(env,s));assert.equal(result.allowed,false,JSON.stringify(result));assert.equal(result.code,'permission-denied');
    await env.withSecurityRulesDisabled(async context=>{assert.deepEqual((await getDoc(doc(context.firestore(),path))).data(),legacy);});
  });
}

test('R6.2 unseeded Rev6 usage retains uncharged teacher and sender-enrolment withdrawal rights',async()=>{
  const teacher=f.withdrawalScenario(),enrol=f.enrolScenario();
  enrol.seed[enrol.target]={...enrol.writes[0].data,createdAt:f.oldTime};
  enrol.writes=[f.write(enrol.target,{...enrol.seed[enrol.target],withdrawn:true})];
  for(const s of [teacher,enrol]) {
    const path=`usage/${f.member(s.uid)}`,legacy={used:1,updatedAt:f.oldTime,action:'enrol',target:enrol.target};
    s.seed[path]=legacy;await assertAllowed(env,s);
    await env.withSecurityRulesDisabled(async context=>{assert.deepEqual((await getDoc(doc(context.firestore(),path))).data(),legacy);});
  }
});
