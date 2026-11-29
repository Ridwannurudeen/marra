import { createHash } from 'node:crypto';
import { serverTimestamp, Timestamp } from 'firebase/firestore';

export const US = '\u001f', RS = '\u001e';
export const uidA = 'synthetic-teacher-a', uidB = 'synthetic-teacher-b', uidC = 'synthetic-teacher-c';
export const googleTokenFor = uid => ({ email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': [uid] } } });
export const googleToken = googleTokenFor(uidB);
export const oldTime = Timestamp.fromMillis(1000);
const clone = value => Array.isArray(value) ? value.map(clone) : value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype ? Object.fromEntries(Object.entries(value).map(([key,item])=>[key,clone(item)])) : value;
export const sha = s => createHash('sha256').update(s, 'utf8').digest('hex').toUpperCase();
export const member = subject => sha('MARRA-MEMBER-A' + RS + subject);
export const tagSalt = '000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F';
export const accountTag = (hash, uid, salt = tagSalt) => sha(['MARRA-READING-B', hash, member(uid), salt].join(RS));
export const behaviourTag = (group, hash, uid, salt = tagSalt) => sha(['MARRA-BEHAVIOUR-B', group, hash, member(uid), salt].join(RS));
export const senderPair = (key, digest) => sha('MARRA-SENDER-A' + RS + key) + ':' + digest;
export const header = ['MARRA-A', 'UNICODE-FIFTEEN-ONE', 'LEXICON-A'].join(US) + RS;
export const canonical = anchors => header + anchors.map(v => v === null ? 'null' : String(v)).join(US);
export const anchorsP = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
export const hashP = sha(canonical(anchorsP));
export const senderKey = 'app:com.kite.bank';
export const senderHash = sha('MARRA-SENDER-A' + RS + senderKey);
export const sessionId = 'R80InventedSessionAAAA';
export const kindRows = [
  {kind:'debit',effect:'debit',primary:{phrase:'money-left',slot:'amount'},family:'money'},
  {kind:'credit',effect:'credit',primary:{phrase:'money-in',slot:'amount'},family:'money'},
  {kind:'failed',effect:'none',primary:{phrase:'failed',slot:'none'},family:'private'},
  {kind:'reversal',effect:'credit',primary:{phrase:'reversal',slot:'amount'},family:'money'},
  {kind:'fee',effect:'debit',primary:{phrase:'fee-charged',slot:'fee'},family:'fee'},
  {kind:'loan_due',effect:'none',primary:{phrase:'loan-private',slot:'none'},family:'private'},
  {kind:'token',effect:'none',primary:{phrase:'token-private',slot:'none'},family:'private'},
];
export const readingKinds = Object.fromEntries(kindRows.map(row => {
  const optional = [{phrase:'party-private',slot:'counterparty'}, ...(row.family === 'money' ? [{phrase:'fee-charged',slot:'fee'}] : []), ...(row.family !== 'private' ? [{phrase:'tariff-note',slot:'none'},{phrase:'balance-private',slot:'balance'},{phrase:'available-private',slot:'availableBalance'}] : [])];
  return [row.kind, { effects:row.kind === 'reversal' ? ['none','debit','credit'] : [row.effect],
    feeModes:{withFee:row.family === 'money' ? ['additional','included','unknown'] : ['none'],withoutFee:row.family === 'fee' ? [] : ['none']},
    steps:[row.primary,...optional], wires:Object.fromEntries([['none',''],...[row.primary,...optional].map(s => [s.phrase,`${s.phrase}=${s.slot}`])]),
    patterns:Object.fromEntries((row.family === 'money' ? ['additional','included','unknown','none'] : ['none']).map(mode => [mode,`${row.primary.phrase}=${row.primary.slot}(${US}party-private=counterparty)?` + (row.family === 'private' ? '' : (mode === 'additional' ? `${US}fee-charged=fee` : '') + `(${US}tariff-note=none)?(${US}balance-private=balance)?(${US}available-private=availableBalance)?`)])) }];
}));
export const names128 = ['Kite Bank ' + 'A'.repeat(118),'Cedar ' + 'B'.repeat(122),'Marra ' + 'C'.repeat(122),'Institution ' + 'D'.repeat(116)];
export const senderKeys32 = Array.from({length:32},(_,i) => `app:com.kite.bank${String.fromCharCode(97+Math.floor(i/26))}${String.fromCharCode(97+i%26)}`);
export function contracts() {
  return {version:'contracts-a',canonicalVersion:'MARRA-A',unicodeVersion:'UNICODE-FIFTEEN-ONE',lexiconVersion:'LEXICON-A',typingVersion:'TYPING-A',promptVersion:'explain-a',phrasebookVersion:'PHRASEBOOK-A',languages:['en','ha','sw','hi','fr'],modelKey:'fixture-model',libraryRevision:'library-a',us:US,rs:RS,verifiedSenderNames:{[senderKey]:['Kite Bank','Cedar Bank','Marra Bank','Public Bank']},readingKinds:clone(readingKinds)};
}
export function baseSeed() {
  return {'settings/security':{version:'security-a',writesEnabled:true},'settings/contracts':contracts(),
    'models/fixture-model':{provider:'google-ai',modelName:'fixture-model',modelVersion:'fixture-v-one',requestedTemperature:0,temperatureZeroVerified:true,enabled:true,checkedAt:oldTime,gateDigest:sha('model-gate')},
    'tariffs/fixture-tariff':{pdfUrl:'https://example.invalid/public.pdf',institution:'Kite Bank',senderKeys:[senderKey,...senderKeys32.slice(0,31)],pdfSha256:sha('public-pdf'),pageCount:2000,verifiedAt:oldTime,enabled:true}};
}
export function typing(slots = ['amount','counterparty','balance'], direction = 'debit', moneyProfile = 'NGN_DOT') {
  slots = [...slots];
  const wire = ['TYPING-A',direction,moneyProfile].join(US) + RS + slots.join(US);
  return {version:'TYPING-A',direction,moneyProfile,slots,canonical:wire,digest:sha(wire)};
}
export function teacher(hash = hashP, extra = {}) {
  return clone({hash,source:'listener',auditVersion:'audit-a',createdAt:oldTime,withdrawn:false,withdrawnAt:null,typeVote:null,senderVote:null,...extra});
}
export function readyTemplate(anchors = anchorsP, t = typing(), count = 3) {
  return {revealed:true,trusted:true,teacherCount:count,canonical:canonical(anchors),anchors:[...anchors],typeSupport:{[t.digest]:2},typing:clone(t),senderSupport:{},senderPlans:{}};
}
export function usage(action, target, used = 1) { return {used,updatedAt:serverTimestamp(),action,target,tagSalt}; }
export const write = (path, data, op = 'set') => ({path,data,op});
export function charged(name, seed, uid, action, target, writes) {
  const prior = seed[`usage/${member(uid)}`];
  return {name,seed,uid,token:googleTokenFor(uid),writes:[...writes,write(`usage/${member(uid)}`,usage(action,target,prior ? prior.used + 1 : 1))]};
}
export function commitScenario({first = false, later = false, zero = false, anchors = anchorsP, uid = uidB, source = first || zero ? 'listener' : 'paste', maximal = false} = {}) {
  anchors = [...anchors];
  const hash = sha(canonical(anchors)), path = `templates/${hash}`, target = `${path}/teachers/${member(uid)}`;
  const seed = baseSeed();
  let parent = {revealed:false,teacherCount:1,trusted:false};
  if (zero) {
    seed[path] = {revealed:false,teacherCount:0,trusted:false};
    seed[`${path}/teachers/${member(uidA)}`] = teacher(hash,{withdrawn:true,withdrawnAt:oldTime});
  } else if (!first) {
    seed[path] = later ? readyTemplate(anchors,typing(Array(anchors.length-1).fill('other')),maximal ? 1023 : 2) : {revealed:false,teacherCount:1,trusted:false};
    seed[`${path}/teachers/${member(uidA)}`] = teacher(hash);
    parent = later ? {...seed[path],teacherCount:seed[path].teacherCount+1} : {revealed:true,trusted:true,teacherCount:2,canonical:canonical(anchors),anchors,typeSupport:{},typing:null,senderSupport:{},senderPlans:{}};
  }
  if (maximal) seed[`usage/${member(uid)}`] = {used:255,updatedAt:oldTime,action:'commit',target,tagSalt};
  return {...charged(first?'first-commit':zero?'zero-count-commit':later?'later-commit':'second-commit',seed,uid,'commit',target,[write(path,parent),write(target,teacher(hash,{source,createdAt:serverTimestamp()}))]),hash,target,parent};
}
export function ballotScenario({sender = false, lock = false, second = false, existing = false, key = senderKey, maximal = false} = {}) {
  const anchors=maximal?maximalAnchors:anchorsP,hash=sha(canonical(anchors));
  const seed = baseSeed(), t = typing(maximal?['amount','counterparty','balance','availableBalance',...Array(11).fill('other')]:undefined), path = `templates/${hash}`, target = `${path}/teachers/${member(uidB)}`;
  const parent = readyTemplate(anchors,t);
  const own = teacher(hash,{typeVote:sender || lock ? t : null});
  if(sender||lock||second)seed[`${path}/teachers/${member(uidA)}`]=teacher(hash,{typeVote:t});
  if (sender) {
    const reading = revealScenario({anchors,slots:t.slots,tariff:false});
    seed[`readings/${hash}/confirmed/${reading.digest}`] = {...reading.reading,confirmation:{...reading.reading.confirmation,confirmedAt:oldTime}};
    const plan = {readingDigest:reading.digest,typingDigest:t.digest,kind:'debit',effect:'debit',feeMode:'none'};
    if (existing) {
      parent.senderSupport = {[senderPair(key,plan.readingDigest)]:1}; parent.senderPlans = {[senderPair(key,plan.readingDigest)]:{...plan}};
      seed[`${path}/teachers/${member(uidA)}`].senderVote = {key,plan:{...plan}};
    }
    seed[path] = parent; seed[target] = own;
    return {...charged(existing?'sender-ballot-existing':'sender-ballot',seed,uidB,'sender',target,[write(path,{...parent,senderSupport:{[senderPair(key,plan.readingDigest)]:existing?2:1},senderPlans:{[senderPair(key,plan.readingDigest)]:plan}}),write(target,{...own,senderVote:{key,plan:{...plan}}})]),hash,target};
  }
  parent.typing = lock ? null : second ? null : t;
  parent.typeSupport = lock ? {[t.digest]:2} : second ? {[t.digest]:1} : {[sha('unrelated')]:2};
  seed[path] = parent; seed[target] = own;
  const after = {...parent,typeSupport:lock?parent.typeSupport:{...parent.typeSupport,[t.digest]:second?2:1},typing:lock||second?t:parent.typing};
  return {...charged(lock?'standalone-lock':'type-ballot',seed,uidB,lock?'lock':'type',lock?path:target,[write(path,after),...(!lock?[write(target,{...own,typeVote:t})]:[])]),hash,target};
}
export function withdrawalScenario({supported = true, last = true, frozen = false, maximal = false, preReveal = false} = {}) {
  if (preReveal) {
    const s = commitScenario({first:true,uid:uidA,anchors:maximal?maximalAnchors:anchorsP}),path = `templates/${s.hash}`;
    s.seed[path] = s.parent; s.seed[s.target] = teacher(s.hash);
    s.seed[`usage/${member(s.uid)}`] = {used:maximal?256:1,updatedAt:oldTime,action:'commit',target:s.target,tagSalt};
    return {...s,name:'pre-reveal-withdrawal',writes:[write(path,{revealed:false,teacherCount:0,trusted:false}),write(s.target,{...s.seed[s.target],withdrawn:true,withdrawnAt:serverTimestamp()})]};
  }
  const s = ballotScenario({sender:true,maximal});
  const parent = s.writes[0].data, own = s.writes[1].data;
  s.seed[`templates/${s.hash}`] = {...parent,teacherCount:3,senderSupport:{[senderPair(senderKey,own.senderVote.plan.readingDigest)]:last?1:2}};
  s.seed[s.target] = supported ? own : teacher(s.hash);
  if (frozen) {s.seed['settings/security'].writesEnabled=false;s.seed[`usage/${member(uidB)}`]={used:256,updatedAt:oldTime,action:'commit',target:s.target,tagSalt};}
  const before = s.seed[`templates/${s.hash}`];
  return {name:'withdrawal',uid:uidB,token:googleTokenFor(uidB),seed:s.seed,hash:s.hash,target:s.target,writes:[write(`templates/${s.hash}`,{...before,teacherCount:2,typeSupport:supported?{[before.typing.digest]:1}:before.typeSupport,senderSupport:supported?(last?{}:{[senderPair(senderKey,own.senderVote.plan.readingDigest)]:1}):before.senderSupport,senderPlans:supported&&last?{}:{...before.senderPlans}}),write(s.target,{...s.seed[s.target],withdrawn:true,withdrawnAt:serverTimestamp()})]};
}
export function retirementScenario({maximal = false, usageExists = false} = {}) {
  const s = withdrawalScenario({last:false,maximal});
  if (maximal) maximalState(s);
  const path = `templates/${s.hash}`, retiredPath = `retired/${s.hash}`;
  s.seed[path].teacherCount = 2;
  Object.assign(s.writes[0].data,{teacherCount:1,trusted:false});
  for (const w of s.writes) w.op = 'update';
  if (usageExists) s.seed[`usage/${member(s.uid)}`] = {used:256,updatedAt:oldTime,action:'commit',target:s.target,tagSalt};
  s.writes.push(write(`retirementRequests/${member(s.uid)}`,{hash:s.hash,updatedAt:serverTimestamp()}));
  s.writes.push(write(retiredPath,{retiredAt:serverTimestamp()}));
  return {...s,name:`retirement-usage-${usageExists?'existing':'absent'}`,retiredPath};
}
export function readingWire(p) { return ['READING-A',p.hash,p.typingDigest,p.promptVersion,p.phrasebookVersion,p.modelKey,p.modelVersion,'ZERO',p.kind,p.effect,p.feeMode,p.tariffId,String(p.tariffPage)].join(US)+RS+(Array.isArray(p.steps)?p.steps.map(s=>`${s?.phrase}=${s?.slot}`).join(US):'invalid'); }
export function revealScenario(options = {}) {
  const row = kindRows.find(r=>r.kind===(options.kind??'debit'));
  const anchors = [...(options.anchors ?? maximalAnchors)];
  const slots = [...(options.slots ?? ['amount','counterparty','fee','balance','availableBalance','currency','date','reference','account','holderName','time','phone','branch','other','other'])];
  const effect = options.effect ?? row.effect, t = typing(slots,options.direction??effect), hash = sha(canonical(anchors));
  const tariff = options.tariff ?? row.family !== 'private', mode = options.feeMode ?? (row.family==='money'&&slots.includes('fee')?'additional':'none');
  const modelKey=options.maximal?'m'.repeat(128):'fixture-model',modelVersion=options.maximal?'v'.repeat(128):'fixture-v-one',tariffId=options.maximal?'t'.repeat(64):'fixture-tariff';
  const payload = {version:'READING-A',hash,typingDigest:t.digest,promptVersion:'explain-a',phrasebookVersion:'PHRASEBOOK-A',modelKey,modelVersion,temperature:0,kind:row.kind,effect,feeMode:mode,tariffId:tariff?tariffId:'none',tariffPage:tariff?(options.maximal?2000:2):0,steps:[{...row.primary},{phrase:'party-private',slot:'counterparty'},...(row.family==='money'&&mode==='additional'?[{phrase:'fee-charged',slot:'fee'}]:[]),...(tariff?[{phrase:'tariff-note',slot:'none'}]:[]),...(row.family!=='private'?[{phrase:'balance-private',slot:'balance'},...(anchors.length===4&&!slots.includes('availableBalance')?[]:[{phrase:'available-private',slot:'availableBalance'}])]:[])]};
  options.mutatePayload?.(payload);
  const wire = readingWire(payload), digest = sha(wire), tag = accountTag(hash,options.proposer??uidA), uid = options.uid??uidB;
  const target = `readings/${hash}/confirmed/${digest}`, proposalPath = `readings/${hash}/proposals/${tag}`, blindPath = `readings/${hash}/confirmations/${member(uid)}`;
  const seed = baseSeed();
  if(options.maximal) {
    seed['settings/contracts'].modelKey=modelKey;
    seed[`models/${modelKey}`]={...seed['models/fixture-model'],modelName:'n'.repeat(128),modelVersion};delete seed['models/fixture-model'];
    seed[`tariffs/${tariffId}`]={...seed['tariffs/fixture-tariff']};delete seed['tariffs/fixture-tariff'];
  }
  seed[`templates/${hash}`] = readyTemplate(anchors,t,options.maximal?1024:3);
  if(options.maximal) {
    const p=seed[`templates/${hash}`];p.typeSupport={...Object.fromEntries(Array.from({length:31},(_,i)=>[sha(`support-${i}`),1])),[t.digest]:993};
    p.senderSupport=Object.fromEntries(senderKeys32.map(k=>[senderPair(k,sha('prior')),32]));p.senderPlans=Object.fromEntries(senderKeys32.map(k=>[senderPair(k,sha('prior')),{readingDigest:sha('prior'),typingDigest:t.digest,kind:row.kind,effect,feeMode:mode}]));
    seed['settings/contracts'].verifiedSenderNames=Object.fromEntries(senderKeys32.map(k=>[k,names128]));
    seed[`usage/${member(uid)}`]={used:255,updatedAt:oldTime,action:'reading-confirm',target,tagSalt};
  }
  seed[`templates/${hash}/teachers/${member(uid)}`]=teacher(hash,{typeVote:t});
  seed[`templates/${hash}/teachers/${member(uidA)}`]=teacher(hash,{typeVote:t});
  seed[proposalPath]={status:'pending',digest,proposerTag:tag,createdAt:oldTime,confirmation:null};
  seed[blindPath]={digest,accountTag:accountTag(hash,uid),createdAt:oldTime};
  const reading={status:'confirmed',digest,proposerTag:tag,createdAt:oldTime,payload,canonical:wire,confirmation:{accountTag:accountTag(hash,uid),digest,promptVersion:payload.promptVersion,modelKey:payload.modelKey,modelVersion:payload.modelVersion,temperature:0,confirmedAt:serverTimestamp()}};
  return {...charged(`reading-${row.kind}-${tariff?'tariff':'no-tariff'}`,seed,uid,'reading-confirm',target,[write(target,reading)]),hash,digest,target,reading,payload,proposalPath,blindPath};
}
export function commitmentScenario({blind = false, indexed = false, maximal = false} = {}) {
  const f=revealScenario(maximal?{maximal:true,tariff:false}:{anchors:anchorsP,slots:typing().slots,tariff:false});
  const uid=blind?uidB:uidA,tag=accountTag(f.hash,uid),target=blind?`readings/${f.hash}/confirmations/${member(uid)}`:`readings/${f.hash}/proposals/${tag}`;
  delete f.seed[target];
  const data=blind?{digest:f.digest,accountTag:tag,createdAt:serverTimestamp()}:{status:'pending',digest:f.digest,proposerTag:tag,createdAt:serverTimestamp(),confirmation:null};
  const writes=[write(target,data),...(indexed?[write(`readings/${f.hash}/proposalTags/${tag}`,{createdAt:serverTimestamp()})]:[])];
  return {...charged(blind?'blind-commitment':indexed?'indexed-proposal':'proposal',f.seed,uid,blind?'reading-blind':'reading-propose',target,writes),hash:f.hash,digest:f.digest,target};
}
export function twoConfirmedReuseScenario() {
  const a=revealScenario(),b=revealScenario({anchors:anchorsP,slots:typing().slots,tariff:true});
  return {...a,name:'two-confirmed-digests-one-charge',seed:{...a.seed,...b.seed},writes:[...a.writes.slice(0,-1),...b.writes.slice(0,-1),a.writes.at(-1)],confirmedTargets:[a.target,b.target],logicalUncachedAccessTotal:16};
}
function fill(target,index,name='Kite Practice Bank') {
  const start=(index?' ':'')+(index===0?name+' transaction debit':'transaction debit'),end=index<15?' ':'';
  const remaining=target-Buffer.byteLength(start+end);
  for(let fours=0;fours<=remaining/4;fours++) if((remaining-fours*4)%3===0) return start+' fee'.repeat(fours)+' to'.repeat((remaining-fours*4)/3)+end;
  throw new Error(`Cannot fill ${target}`);
}
const sizes=[512,...Array(14).fill(240)];
sizes.push(4096-Buffer.byteLength(header)-15-sizes.reduce((a,b)=>a+b,0));
export const maximalAnchors=sizes.map((size,index)=>fill(size,index));
export const maximalFallbackAnchors=sizes.map((size,index)=>fill(size,index,names128[0]));
export function practiceScenario({anchors=maximalAnchors, session=sessionId}={}) {
  anchors = [...anchors];
  const hash=sha(canonical(anchors)),target=`practice/${session}/templates/${hash}`;
  const seed = {...baseSeed(),[`practice/${session}`]:{ownerMember:member(uidB)}};
  return {...charged('practice',seed,uidB,'practice',target,[write(target,{canonical:canonical(anchors),anchors,practice:true,createdAt:serverTimestamp()})]),hash,target};
}
export function enrolScenario({key=senderKey,uid=uidB}={}) {
  const group=sha('MARRA-SENDER-A'+RS+key),target=`senderGroups/${group}/teachers/${member(uid)}`;
  return {...charged('enrolment',baseSeed(),uid,'enrol',target,[write(target,{senderKey:key,senderHash:group,createdAt:serverTimestamp(),withdrawn:false})]),senderHash:group,target};
}
export function candidateScenario({anchors=maximalFallbackAnchors,maximal=true,key=senderKey}={}) {
  anchors = [...anchors];
  const group=sha('MARRA-SENDER-A'+RS+key),hash=sha(canonical(anchors)),seed=baseSeed();
  seed[`senderGroups/${group}/teachers/${member(uidB)}`]={senderKey:key,senderHash:group,createdAt:oldTime,withdrawn:false};
  seed['settings/contracts'].verifiedSenderNames=maximal?{...Object.fromEntries(senderKeys32.slice(0,31).map(k=>[k,names128])),[key]:names128}:{[key]:['Kite Bank']};
  const t=typing(Array.from({length:anchors.length-1},(_,i)=>['amount','counterparty','fee','balance','availableBalance'][i]??'other'));
  const target=`senderGroups/${group}/candidates/${hash}/typings/${t.digest}`;
  return {...charged('candidate',seed,uidB,'candidate',target,[write(target,{senderHash:group,canonical:canonical(anchors),anchors,typing:t,candidateHash:hash,creatorTag:behaviourTag(group,hash,uidB),status:'restricted',createdAt:serverTimestamp()})]),hash,target};
}
export function behaviourScenario() {
  const f=candidateScenario(),candidate=f.writes[0].data,target=`${f.target}/confirmations/${member(uidA)}`;
  f.seed[f.target]={...candidate,createdAt:oldTime};
  f.seed[`senderGroups/${senderHash}/teachers/${member(uidA)}`]={senderKey,senderHash,createdAt:oldTime,withdrawn:false};
  return {...charged('behaviour',f.seed,uidA,'behaviour',target,[write(target,{candidateHash:f.hash,senderHash,typingDigest:candidate.typing.digest,accountTag:behaviourTag(senderHash,f.hash,uidA),passed:true,checkedSamples:16,createdAt:serverTimestamp()})]),hash:f.hash,target};
}
function maximalState(s) {
  const parentPath=`templates/${s.hash}`,before=s.seed[parentPath],after=s.writes.find(w=>w.path===parentPath)?.data;
  if(s.name==='later-commit') {
    const t=before.typing,plan={readingDigest:sha('maximal-existing'),typingDigest:t.digest,kind:'debit',effect:'debit',feeMode:'none'};
    const support={...Object.fromEntries(Array.from({length:31},(_,i)=>[sha(`maximal-later-type-${i}`),1])),[t.digest]:992};
    for(const p of [before,after]) {p.typeSupport={...support};p.senderSupport=Object.fromEntries(senderKeys32.map(k=>[senderPair(k,plan.readingDigest),32]));p.senderPlans=Object.fromEntries(senderKeys32.map(k=>[senderPair(k,plan.readingDigest),{...plan}]));}
    s.seed['settings/contracts'].verifiedSenderNames=Object.fromEntries(senderKeys32.map(k=>[k,names128]));
  }
  if(before?.revealed&&after&&['type-ballot','standalone-lock','sender-ballot','sender-ballot-existing','withdrawal','type-ballot-lock'].includes(s.name)) {
    const t=before.typing??s.seed[s.target]?.typeVote??after.typing??s.writes.find(w=>w.path===s.target)?.data.typeVote;
    const selected=t.digest, unrelated=Object.fromEntries(Array.from({length:s.name==='type-ballot'?30:31},(_,i)=>[sha(`maximal-type-${i}`),1]));
    const typeBefore={...unrelated,...before.typeSupport},typeAfter={...unrelated,...after.typeSupport};
    if(Object.keys(typeBefore).length>32) delete typeBefore[Object.keys(unrelated)[0]];
    if(Object.keys(typeAfter).length>32) delete typeAfter[Object.keys(unrelated)[0]];
    const plan={readingDigest:sha('maximal-existing'),typingDigest:selected,kind:'debit',effect:'debit',feeMode:'none'};
    const keys=senderKeys32.slice(0,s.name==='sender-ballot'||Object.keys(before.senderSupport).length?31:32),support=Object.fromEntries(keys.map(k=>[senderPair(k,plan.readingDigest),1])),plans=Object.fromEntries(keys.map(k=>[senderPair(k,plan.readingDigest),{...plan}]));
    before.teacherCount=1024;after.teacherCount=s.name==='withdrawal'?1023:1024;
    if(s.name==='type-ballot-lock') {typeBefore[selected]=512;typeAfter[selected]=513;}
    if(s.name==='standalone-lock') {typeBefore[selected]=513;typeAfter[selected]=513;}
    before.typeSupport=typeBefore;after.typeSupport=typeAfter;
    before.senderSupport={...support,...before.senderSupport};after.senderSupport={...support,...after.senderSupport};
    before.senderPlans={...plans,...before.senderPlans};after.senderPlans={...plans,...after.senderPlans};
    s.seed['settings/contracts'].verifiedSenderNames=Object.fromEntries(senderKeys32.map(k=>[k,names128]));
  }
  return s;
}
const mark=(label,name)=>({label,marker:`/* PAD_${name} */`});
export const maximalScenarios = [commitScenario({first:true,maximal:true}),commitScenario({anchors:maximalAnchors,maximal:true}),commitScenario({later:true,anchors:maximalAnchors,maximal:true}),ballotScenario({maximal:true}),{...ballotScenario({second:true,maximal:true}),name:'type-ballot-lock'},ballotScenario({lock:true,maximal:true}),ballotScenario({sender:true,maximal:true}),withdrawalScenario({last:false,maximal:true}),commitmentScenario({indexed:true,maximal:true}),commitmentScenario({blind:true,maximal:true}),...kindRows.flatMap(row=>[false,true].filter(t=>!t||row.family!=='private').map(tariff=>revealScenario({kind:row.kind,tariff,maximal:true}))),enrolScenario(),candidateScenario(),behaviourScenario(),practiceScenario()].map(maximalState).map(s=>{
  s.evaluations=s.writes.map(w=>{
    const key=w.path.startsWith('usage/')?'USAGE_'+(s.seed[w.path]?'UPDATE':'CREATE')
      :w.path.startsWith('practice/')?'PRACTICE'
      :w.path.includes('/proposalTags/')?'TAG_CREATE':w.path.includes('/proposals/')?'PROPOSAL_CREATE'
      :w.path.startsWith('readings/')?(w.path.includes('/confirmed/')?'CONFIRMED_CREATE':'BLIND_CREATE')
      :w.path.startsWith('senderGroups/')?(w.path.includes('/confirmations/')?'BEHAVIOUR_CREATE':w.path.includes('/candidates/')?'CANDIDATE':'ENROL_CREATE')
      :w.path.includes('/teachers/')?'TEACHER_'+(s.name==='withdrawal'?'WITHDRAW':s.name==='sender-ballot'?'SENDER':s.name.startsWith('type-ballot')?'TYPE':'CREATE')
      :'PARENT_'+(s.name==='first-commit'?'CREATE':'UPDATE');
    return mark(`${s.name}-${key.toLowerCase()}`,key);
  });return s;
});

const readCase=(name,path,seed,marker,extra={})=>({name,path,seed,uid:uidB,token:googleTokenFor(extra.uid??uidB),operation:'get',evaluations:[mark(name,marker)],...extra});
const readReveal=revealScenario({maximal:true});
readReveal.seed[`usage/${member(uidA)}`]={used:1,updatedAt:oldTime,action:'reading-propose',target:readReveal.proposalPath,tagSalt};
readReveal.seed[readReveal.target]={...readReveal.reading,confirmation:{...readReveal.reading.confirmation,confirmedAt:oldTime}};
let confirmedCount=1;
for(const kind of ['debit','fee']) for(const feeMode of kind==='fee'?['none']:['additional','included','unknown']) for(let mask=0;mask<16&&confirmedCount<50;mask++) {
  const s=revealScenario({kind,effect:'debit',feeMode,tariff:(mask&2)!==0,maximal:true,uid:`maximal-confirmer-${confirmedCount}`,proposer:`maximal-proposer-${confirmedCount}`,mutatePayload:p=>{p.steps=p.steps.filter(step=>step.phrase!=='party-private'||(mask&1)!==0).filter(step=>step.phrase!=='balance-private'||(mask&4)!==0).filter(step=>step.phrase!=='available-private'||(mask&8)!==0);}});
  if(Object.hasOwn(readReveal.seed,s.target))continue;
  readReveal.seed[s.target]={...s.reading,confirmation:{...s.reading.confirmation,confirmedAt:oldTime}};confirmedCount++;
}
for(let index=0;index<50;index++)readReveal.seed[`readings/${readReveal.hash}/proposalTags/${accountTag(readReveal.hash,`maximal-indexed-proposer-${index}`)}`]={createdAt:oldTime};
const readCandidate=candidateScenario();
readCandidate.seed[readCandidate.target]={...readCandidate.writes[0].data,createdAt:oldTime};
const readPractice=practiceScenario();
readPractice.seed[readPractice.target]={...readPractice.writes[0].data,createdAt:oldTime};
const untrustedReadSeed=clone(readReveal.seed),untrustedParent=untrustedReadSeed[`templates/${readReveal.hash}`];
Object.assign(untrustedParent,{trusted:false,teacherCount:1,typeSupport:{[untrustedParent.typing.digest]:1},senderSupport:{},senderPlans:{}});
untrustedReadSeed[`templates/${readReveal.hash}/teachers/${member(uidA)}`].withdrawn=true;
untrustedReadSeed[`templates/${readReveal.hash}/teachers/${member(uidA)}`].withdrawnAt=oldTime;
export const maximalReadScenarios=[
  readCase('template-get',`templates/${readReveal.hash}`,readReveal.seed,'TEMPLATE_GET'),
  readCase('template-untrusted-owner-get',`templates/${readReveal.hash}`,untrustedReadSeed,'TEMPLATE_GET'),
  readCase('template-list','templates',readReveal.seed,'TEMPLATE_LIST',{operation:'list',filters:[['revealed','==',true],['trusted','==',true]],orderById:true,limit:50}),
  readCase('teacher-get',`templates/${readReveal.hash}/teachers/${member(uidB)}`,readReveal.seed,'TEACHER_GET'),
  readCase('proposal-get',readReveal.proposalPath,readReveal.seed,'PROPOSAL_GET',{uid:uidA}),
  readCase('blind-get',readReveal.blindPath,readReveal.seed,'BLIND_GET'),
  readCase('confirmed-get',readReveal.target,readReveal.seed,'CONFIRMED_GET'),
  readCase('confirmed-list',`readings/${readReveal.hash}/confirmed`,readReveal.seed,'CONFIRMED_LIST',{operation:'list',filters:[['status','==','confirmed']],orderById:true,limit:50}),
  readCase('tag-get',`readings/${readReveal.hash}/proposalTags/${accountTag(readReveal.hash,uidA)}`,{...readReveal.seed,[`readings/${readReveal.hash}/proposalTags/${accountTag(readReveal.hash,uidA)}`]:{createdAt:oldTime}},'TAG_GET'),
  readCase('tag-list',`readings/${readReveal.hash}/proposalTags`,readReveal.seed,'TAG_LIST',{operation:'list',orderById:true,limit:50}),
  readCase('usage-get',`usage/${member(uidB)}`,readReveal.seed,'USAGE_GET'),
  readCase('enrol-get',`senderGroups/${senderHash}/teachers/${member(uidB)}`,readCandidate.seed,'ENROL_GET'),
  readCase('candidate-get',readCandidate.target,readCandidate.seed,'CANDIDATE_GET'),
  readCase('practice-get',readPractice.target,readPractice.seed,'PRACTICE_GET'),
  readCase('practice-list',`practice/${sessionId}/templates`,readPractice.seed,'PRACTICE_LIST',{operation:'list',orderById:true,limit:50}),
  ...[['security','settings/security'],['contracts','settings/contracts'],['model','models/fixture-model'],['tariff','tariffs/fixture-tariff'],['phrasebook','phrasebooks/PHRASEBOOK-A/languages/en'],['audio','audio/en/clips/money-left']].map(([name,path])=>readCase(`${name}-get`,path,baseSeed(),`${name.toUpperCase()}_GET`)),
  readCase('behaviour-get',`${readCandidate.target}/confirmations/${member(uidB)}`,readCandidate.seed,'BEHAVIOUR_GET'),
];
const enrolWithdrawal=enrolScenario();
enrolWithdrawal.seed[enrolWithdrawal.target]={...enrolWithdrawal.writes[0].data,createdAt:oldTime};
enrolWithdrawal.writes=[write(enrolWithdrawal.target,{...enrolWithdrawal.seed[enrolWithdrawal.target],withdrawn:true})];
enrolWithdrawal.name='enrol-withdrawal';enrolWithdrawal.evaluations=[mark('enrol-withdrawal','ENROL_WITHDRAW')];
maximalScenarios.push(enrolWithdrawal);
for(const [name,key] of [['candidate-maximal-app','app:com.'+'a'.repeat(124)],['candidate-maximal-sms','sms-id:ABCDEFGHIJKLMNOP']]) {
  const s=candidateScenario({key});s.name=name;s.evaluations=[mark(name,'CANDIDATE'),mark(name+'-usage','USAGE_CREATE')];maximalScenarios.push(s);
}
for(const s of [withdrawalScenario({preReveal:true,maximal:true}),commitScenario({zero:true,anchors:maximalAnchors,maximal:true}),maximalState(ballotScenario({sender:true,existing:true,maximal:true}))]) {
  s.evaluations=s.writes.map(w=>{
    const key=w.path.startsWith('usage/')?'USAGE_'+(s.seed[w.path]?'UPDATE':'CREATE')
      :w.path.includes('/teachers/')?'TEACHER_'+(s.name==='pre-reveal-withdrawal'?'WITHDRAW':s.name==='sender-ballot-existing'?'SENDER':'CREATE')
      :'PARENT_UPDATE';
    return mark(`${s.name}-${key.toLowerCase()}`,key);
  });
  maximalScenarios.push(s);
}

const practiceOwner = charged('practice-owner-create',baseSeed(),uidB,'practice',`practice/${sessionId}/templates/${hashP}`,[write(`practice/${sessionId}`,{ownerMember:member(uidB)})]);
practiceOwner.evaluations=[mark('practice-owner-create','PRACTICE_OWNER_CREATE'),mark('practice-owner-usage','USAGE_CREATE')];
maximalScenarios.push(practiceOwner);
maximalReadScenarios.push(readCase('practice-owner-get',`practice/${sessionId}`,{...baseSeed(),[`practice/${sessionId}`]:{ownerMember:member(uidB)}},'PRACTICE_OWNER_GET'));
for (const usageExists of [false,true]) {
  const s = retirementScenario({maximal:true,usageExists});
  s.evaluations = [mark(`${s.name}-parent`,'PARENT_UPDATE'),mark(`${s.name}-teacher`,'TEACHER_WITHDRAW'),mark(`${s.name}-request`,'RETIREMENT_REQUEST_WRITE'),mark(`${s.name}-marker`,'RETIRED_CREATE')];
  maximalScenarios.push(s);
}
const requorum = maximalState(commitScenario({later:true,maximal:true,anchors:maximalAnchors}));
requorum.name = 'unmarked-requorum';
Object.assign(requorum.seed[`templates/${requorum.hash}`],{teacherCount:1,trusted:false});
Object.assign(requorum.writes[0].data,{teacherCount:2,trusted:true});
requorum.writes[0].op = 'update';
requorum.evaluations = [mark('unmarked-requorum-parent','PARENT_UPDATE'),mark('unmarked-requorum-teacher','TEACHER_CREATE'),mark('unmarked-requorum-usage','USAGE_UPDATE')];
maximalScenarios.push(requorum);
for(const usageExists of [false,true]) {
  const s = maximalState(commitScenario({later:true,maximal:usageExists,anchors:maximalAnchors}));
  const path = `templates/${s.hash}`, retiredPath = `retired/${s.hash}`;
  Object.assign(s.seed[path],{teacherCount:1,trusted:false});
  Object.assign(s.writes[0].data,{teacherCount:2,trusted:true});
  s.seed[retiredPath] = {retiredAt:oldTime};
  s.writes[0].op = 'update';s.writes.push(write(retiredPath,null,'delete'));
  s.name = `client-retrust-usage-${usageExists?'existing':'absent'}`;
  s.evaluations = [mark(`${s.name}-parent`,'PARENT_UPDATE'),mark(`${s.name}-teacher`,'TEACHER_CREATE'),mark(`${s.name}-usage`,usageExists?'USAGE_UPDATE':'USAGE_CREATE'),mark(`${s.name}-marker`,'RETIRED_DELETE')];
  maximalScenarios.push(s);
}
const requestUpdate = retirementScenario({maximal:true,usageExists:true});
requestUpdate.seed[`retirementRequests/${member(requestUpdate.uid)}`] = {hash:hashP,updatedAt:oldTime};
requestUpdate.name = 'retirement-request-update';
requestUpdate.evaluations = [mark('retirement-request-update','RETIREMENT_REQUEST_WRITE')];
maximalScenarios.push(requestUpdate);
const readerToken = {firebase:{sign_in_provider:'anonymous'}};
maximalReadScenarios.push(
  readCase('template-missing-get',`templates/${hashP}`,baseSeed(),'TEMPLATE_GET',{token:readerToken}),
  readCase('retired-get',`retired/${hashP}`,{...baseSeed(),[`retired/${hashP}`]:{retiredAt:oldTime}},'RETIRED_GET',{token:readerToken}),
);
