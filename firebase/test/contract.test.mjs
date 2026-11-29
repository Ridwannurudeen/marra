import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { readFile } from 'node:fs/promises';
import { collection, doc, documentId, getDoc, getDocFromServer, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, startAfter, where, writeBatch } from 'firebase/firestore';
import { createEnvironment, assertAllowed, assertDeniedFalse, assertDeniedByTrace, assertCleanDenial, submitScenario, resetScenario, seedDocuments, scenarioDatabase, coverage, saveResult, loadRules, productionSource, newFalsePermissions } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});
const cases = new Map(Array.from({length:84},(_,i)=>[i+1,[]]));
function add(id,name,make,mutate,allowed=false) {cases.get(id).push({name,make,mutate,allowed});}
const positive = (id,name,make)=>add(id,name,make,null,true);
const first=()=>f.commitScenario({first:true}), second=()=>f.commitScenario(), later=()=>f.commitScenario({later:true});
const reveal=()=>f.revealScenario(), proposal=()=>f.commitmentScenario(), blind=()=>f.commitmentScenario({blind:true});
const type=()=>f.ballotScenario(), sender=()=>f.ballotScenario({sender:true}), withdrawal=()=>f.withdrawalScenario();
function readScenario(path,seed,uid=f.uidB,extra={}) {return {name:'read',seed,uid,token:f.googleTokenFor(uid),operation:'get',path,...extra};}
function readingGet() {const s=reveal();s.seed[s.target]={...s.reading,confirmation:{...s.reading.confirmation,confirmedAt:f.oldTime}};return readScenario(s.target,s.seed,'reader',{token:{firebase:{sign_in_provider:'anonymous'}}});}
function ownTeacherGet() {const s=second();return readScenario(`templates/${s.hash}/teachers/${f.member(f.uidA)}`,s.seed,f.uidA);}
function libraryList() {const seed=f.baseSeed();seed[`templates/${f.hashP}`]=f.readyTemplate();return readScenario('templates',seed,'reader',{operation:'list',filters:[['revealed','==',true],['trusted','==',true]],orderById:true,limit:50});}
function appendUnknown(s,path='unknown/item') {s.writes=[f.write(path,{value:'synthetic'})];}
function nativeCreateScenario(s) {
  s.submit=async environment=>{
    const db=scenarioDatabase(environment,s),batch=writeBatch(db);
    for(const write of s.writes) {
      assert.ok(['set','update'].includes(write.op));
      assert.equal(Object.hasOwn(s.seed,write.path),write.op==='update');
      if(write.op==='update')batch.update(doc(db,write.path),write.data);
      else batch.set(doc(db,write.path),write.data);
    }
    assert.equal(batch._mutations.length,s.writes.length);
    // Pinned Firebase 13.4.0 private API supplies native CREATE without hypothetical UPDATE evaluation.
    for(const [index,mutation] of batch._mutations.entries()) {
      if(s.writes[index].op==='update') {
        assert.equal(mutation.type,1);
        assert.equal(mutation.precondition.exists,true);
      } else {
        assert.equal(mutation.type,0);
        assert.equal(mutation.precondition.isNone,true);
        mutation.precondition=mutation.precondition.constructor.exists(false);
      }
    }
    return batch.commit();
  };
  return s;
}
const initialIds=[3,4,5,8,9,11,12,13,14,15,50,51,52,81,83];
for(const id of initialIds) positive(id,'valid listener first commitment',first);
positive(6,'writes enabled contribution',first);
for(const id of [10,16,17,18,19,20,21,22,23,24,25,26,27,28,71]) positive(id,'valid second account reveal',second);
for(const id of [29,30]) positive(id,'valid later account',later);
for(const id of [31,32,33,34]) positive(id,'valid immutable type ballot',type);
positive(35,'two-vote lock',()=>f.ballotScenario({lock:true}));
positive(36,'post-purge fresh commitment without quota refund',()=>{const s=first();s.seed[`usage/${f.member(s.uid)}`]={tagSalt:f.tagSalt,used:9,updatedAt:f.oldTime,action:'commit',target:s.target};s.writes.at(-1).data.used=10;return s;});
for(const id of [37,38,39,40,41]) positive(id,'valid listener sender binding',sender);
for(const id of [42,43,44,46,82]) positive(id,'valid support withdrawal',withdrawal);
positive(45,'frozen exhausted withdrawal',()=>f.withdrawalScenario({frozen:true}));
positive(47,'owner gets private membership',ownTeacherGet);
positive(48,'teacher recovers untrusted parent',()=>{const s=second();return readScenario(`templates/${s.hash}`,s.seed,f.uidA);});
positive(49,'constrained public library query',libraryList);
for(const id of [54,55,56,57,58,59,60,61,62,63,65,66,67,68,70]) positive(id,'matching second-account reading reveal',reveal);
positive(64,'active proposer private get',()=>{const s=reveal();s.seed[`usage/${f.member(f.uidA)}`]={tagSalt:f.tagSalt,used:1,updatedAt:f.oldTime,action:'reading-propose',target:s.proposalPath};return readScenario(s.proposalPath,s.seed,f.uidA);});
positive(69,'anonymous-auth confirmed get',readingGet);
positive(72,'supported immutable lock',()=>f.ballotScenario({lock:true}));
positive(73,'own Google sender enrolment',()=>f.enrolScenario());
positive(74,'closed-vocabulary maximal candidate',()=>f.candidateScenario());
positive(75,'different enrolled behavioural confirmer',()=>f.behaviourScenario());
positive(76,'frozen sender enrolment withdrawal',()=>{const s=f.enrolScenario(),data=s.writes[0].data;s.seed[s.target]={...data,createdAt:f.oldTime};s.seed['settings/security'].writesEnabled=false;s.writes=[f.write(s.target,{...data,createdAt:f.oldTime,withdrawn:true})];return s;});
positive(77,'maximal invented practice frame',()=>f.practiceScenario());
positive(78,'known practice item get',()=>{const s=f.practiceScenario();s.seed[s.target]={...s.writes[0].data,createdAt:f.oldTime};return readScenario(s.target,s.seed,'reader');});
positive(80,'maximal second commit',()=>f.commitScenario({anchors:f.maximalAnchors,maximal:true}));
positive(84,'atomic value-free proposal tag',()=>f.commitmentScenario({indexed:true}));
for(const id of [1,7,53,79]) positive(id,'authenticated registry get',()=>readScenario('settings/contracts',f.baseSeed()));
positive(2,'anonymous-auth library get',()=>readScenario(`templates/${f.hashP}`,{[`templates/${f.hashP}`]:f.readyTemplate()},'reader',{token:{firebase:{sign_in_provider:'anonymous'}}}));

for(const uid of [null,f.uidB]) add(1,`unknown write ${uid??'unauthenticated'}`,first,s=>{s.uid=uid;appendUnknown(s);});
add(2,'unauthenticated library get',readingGet,s=>{s.uid=null;});
for(const provider of ['anonymous','password','custom','facebook.com']) add(3,`current ${provider}`,first,s=>{s.token={email_verified:true,firebase:{sign_in_provider:provider,identities:{'google.com':['synthetic']}}};});
for(const verified of [false,undefined]) add(4,`email_verified ${verified}`,first,s=>{s.token={firebase:{sign_in_provider:'google.com'},...(verified===undefined?{}:{email_verified:verified})};});
for(const [name,value] of [['absent',null],['malformed',{version:'security-b',writesEnabled:true}],['extra',{version:'security-a',writesEnabled:true,debug:true}]]) add(5,name,first,s=>{if(value===null) delete s.seed['settings/security'];else s.seed['settings/security']=value;});
add(5,'missing contracts',first,s=>{delete s.seed['settings/contracts'];});
add(5,'malformed contracts',first,s=>{s.seed['settings/contracts'].canonicalVersion='MARRA-B';});
const writeFactories=[first,second,later,type,()=>f.ballotScenario({lock:true}),sender,proposal,blind,reveal,()=>f.enrolScenario(),()=>f.candidateScenario(),()=>f.behaviourScenario(),()=>f.practiceScenario()];
for(const make of writeFactories) add(6,`freeze ${make().name}`,make,s=>{s.seed['settings/security'].writesEnabled=false;});
for(const path of ['settings/security','settings/contracts','models/fixture-model','tariffs/fixture-tariff','phrasebooks/PHRASEBOOK-A/languages/en','audio/en/clips/money-left']) for(const op of ['set','update','delete']) add(path.startsWith('audio')||path.startsWith('phrasebooks')?79:7,`${op} ${path}`,first,s=>{s.seed[path]??={version:'synthetic'};s.writes=[f.write(path,{version:'synthetic'},op)];});
add(8,'parent without child',first,s=>{s.writes.splice(1,1);});
add(9,'child without parent',first,s=>{s.writes.splice(0,1);});
add(9,'inconsistent parent',first,s=>{s.writes[0].data.teacherCount=2;});
add(10,'paste cannot start',first,s=>{s.writes[1].data.source='paste';});
for(const index of [1,2]) add(11,`foreign owner write ${index}`,first,s=>{s.writes[index].path=s.writes[index].path.replace(f.member(f.uidB),f.member(f.uidC));});
add(11,'foreign withdrawal',withdrawal,s=>{s.uid=f.uidC;});
for(const key of ['canonical','anchors','sender','uid','debug','value']) for(const index of [0,1]) add(12,`${key} extra on ${index}`,first,s=>{s.writes[index].data[key]=key==='anchors'?[]:'synthetic';});
for(const [field,value] of [['hash','A'.repeat(64)],['auditVersion','audit-b'],['source','manual'],['createdAt',f.oldTime],['withdrawn',true],['withdrawnAt',f.oldTime],['typeVote',{version:'TYPING-A'}],['senderVote',{key:'sms-id:KITE',plan:{}}]]) add(12,`invalid initial teacher ${field}`,first,s=>{s.writes[1].data[field]=value;});
for(const field of ['hash','source','auditVersion','createdAt','withdrawn','withdrawnAt','typeVote','senderVote']) add(12,`missing initial teacher ${field}`,first,s=>{delete s.writes[1].data[field];});
for(const count of [0,2,-1,1.5,true]) add(13,`initial count ${count}`,first,s=>{s.writes[0].data.teacherCount=count;});
for(const field of ['revealed','trusted']) add(13,`initial ${field}`,first,s=>{s.writes[0].data[field]=true;});
for(const hash of [f.hashP.toLowerCase(),f.hashP.slice(1),'0x'+f.hashP,'G'.repeat(64)]) add(14,`bad path ${hash.slice(0,9)}`,first,s=>{s.writes[0].path=`templates/${hash}`;});
add(15,'existing membership second session',second,s=>{s.seed[s.target]=f.teacher(s.hash);});
add(15,'count only second session',second,s=>{s.writes.splice(1,1);});
add(16,'hash-only second vote',second,s=>{s.writes[0].data={revealed:false,teacherCount:2,trusted:false};});
add(16,'reveal without quorum',second,s=>{s.writes[0].data.teacherCount=1;});
for(const [field,value] of [['typeSupport',{['A'.repeat(64)]:1}],['typing',{version:'TYPING-A'}],['senderSupport',{'sms-id:KITE':1}],['senderPlans',{'sms-id:KITE':{kind:'debit'}}]]) add(16,`reveal cannot preseed ${field}`,second,s=>{s.writes[0].data[field]=value;});
for(const [label,digest] of [['number',7],['list',[]],['map',{}],['null',null]]) add(16,`reveal cannot preseed typing digest ${label}`,second,s=>{s.writes[0].data.typing={version:'TYPING-A',digest};});
add(17,'first teacher attempts later reveal',second,s=>{s.uid=f.uidA;});
add(18,'canonical hash differs from path',second,s=>{s.writes[0].data.canonical+='x';});
for(const [name,mutate] of [['anchor mismatch',p=>{p.anchors[0]='Different public debit ';}],['wrong header',p=>{p.canonical=p.canonical.replace('MARRA-A','MARRA-B');}],['swapped separators',p=>{p.canonical=p.canonical.replace(f.RS,f.US);}],['LF',p=>{p.canonical+='\n';}],['BOM',p=>{p.canonical='\ufeff'+p.canonical;}]]) add(19,name,second,s=>mutate(s.writes[0].data));
for(let index=0;index<16;index++) for(const value of [7,1.5,null,true,{word:'debit'}]) add(20,`anchor ${index} ${JSON.stringify(value)}`,()=>f.commitScenario({anchors:f.maximalAnchors.map((a,i)=>i===index?value:a)}));
add(20,'non-list anchors',second,s=>{s.writes[0].data.anchors='debit';});
add(20,'DocumentReference at index15 with coerced canonical',()=>f.commitScenario({anchors:[...f.maximalAnchors.slice(0,15),doc(scenarioDatabase(env,{uid:f.uidB}),'synthetic/reference')]}));
for(const anchors of [['transaction debit end'],['transaction debit ',...Array(16).fill(' end ')],['transaction debit ','',' end'],['transaction debit',' end'],['transaction debit ','end'],['transaction  debit ',' end'],[' transaction debit ','  end']]) add(21,`bad blank edges ${JSON.stringify(anchors).slice(0,65)}`,()=>f.commitScenario({anchors}));
for(let i=0;i<16;i++) add(21,`single-space anchor ${i}`,()=>f.commitScenario({anchors:f.maximalAnchors.map((a,j)=>i===j?' ':a)}));
for(const anchors of [['',' transaction debit ',' end'],['transaction debit ',' end ','']]) positive(21,`empty edges ${anchors[0]===''?'first':'last'}`,()=>f.commitScenario({anchors}));
for(const control of ['\u001e','\u001f','\ufeff','\u061c','\u200e','\u200f','\u202a','\u202b','\u202c','\u202d','\u202e','\u2066','\u2067','\u2068','\u2069','\u0000','\n','\r','\t','\u00a0','\u1680','\u2000','\u200a','\u2028','\u2029','\u202f','\u205f','\u3000']) add(22,`control ${control.codePointAt(0).toString(16)}`,()=>f.commitScenario({anchors:[`transaction${control}debit `,' end']}));
for(const digits of ['1','12','123']) add(23,`ASCII suffix ${digits}`,()=>f.commitScenario({anchors:[`transaction debit ${digits} `,' end']}));
for(const digits of ['١','۱','१','１','𝟙','²','①','Ⅻ','½']) add(24,`Unicode category N ${digits}`,()=>f.commitScenario({anchors:[`transaction debit ${digits} `,' end']}));
for(const nl of ['\n','\r\n']) add(25,`number after ${JSON.stringify(nl)}`,()=>f.commitScenario({anchors:[`transaction debit${nl}123 `,' end']}));
positive(26,'4096 bytes and 512 byte anchor',()=>f.commitScenario({anchors:f.maximalAnchors}));
add(26,'513 byte first anchor',()=>f.commitScenario({anchors:['x'.repeat(512)+' ',' end']}));
add(26,'multibyte 513-byte anchor',()=>f.commitScenario({anchors:['é'.repeat(256)+' ',' end']}));
add(26,'513 bytes at index15',()=>f.commitScenario({anchors:[...f.maximalAnchors.slice(0,15),' '+'é'.repeat(256)]}));
add(26,'4097 canonical bytes',()=>f.commitScenario({anchors:f.maximalAnchors.map((a,i)=>i===15?a+'x':a)}));
for(const anchors of [['abcdefgh ',' ijkl'],['😀😀😀😀😀😀😀😀 ',' 😀😀😀😀'],['fee ',...Array(14).fill(' fee '),' abcdefgh']]) positive(27,'scalar evidence '+JSON.stringify(anchors).slice(0,24),()=>f.commitScenario({anchors}));
for(const anchors of [['abcdefg ',' hijkl'],['abcdefgh ',' ijk'],['abcd ',' efgh ',' ijkl'],['😀😀😀😀 ',' 😀😀😀😀']]) add(27,'below evidence '+JSON.stringify(anchors),()=>f.commitScenario({anchors}));
add(28,'revealed count2 untrusted',second,s=>{s.writes[0].data.trusted=false;});
add(28,'forged trusted reveal at count1',second,s=>{s.writes[0].data.teacherCount=1;});
for(const withdrawn of [false,true]) add(29,`cannot rejoin ${withdrawn}`,later,s=>{s.seed[s.target]=f.teacher(s.hash,{withdrawn});});
add(29,'later cannot edit canonical',later,s=>{s.writes[0].data.canonical+='x';});
for(const count of [1025,2.5,-1]) add(30,`count ${count}`,later,s=>{s.writes[0].data.teacherCount=count;});
positive(30,'1024 count boundary',()=>f.commitScenario({later:true,maximal:true}));
add(31,'type ballot replay',type,s=>{const vote=s.writes[1].data.typeVote;s.seed[s.target].typeVote=vote;s.seed[`templates/${s.hash}`].typeSupport={...s.seed[`templates/${s.hash}`].typeSupport,[vote.digest]:1};s.writes[0].data.typeSupport[vote.digest]=2;});
add(31,'pre-reveal type ballot',type,s=>{s.seed[`templates/${s.hash}`]={revealed:false,trusted:false,teacherCount:1};});
for(const [key,value] of [['direction','other'],['moneyProfile','NGN'],['slots',['direction','counterparty','balance']],['slots',['amount',7,'balance']],['slots',['amount']],['canonical','wrong'],['digest','a'.repeat(64)]]) add(32,`typing ${key} ${JSON.stringify(value)}`,type,s=>{
  const mutated={...s.writes[1].data.typeVote,[key]:value},vote=['canonical','digest'].includes(key)?mutated:f.typing(mutated.slots,mutated.direction,mutated.moneyProfile);
  s.writes[1].data.typeVote=vote;s.writes[0].data.typeSupport={...s.seed[`templates/${s.hash}`].typeSupport,[vote.digest]:1};
});
for(let index=0;index<15;index++) for(const value of [7,'direction','invalid']) add(32,`typing slot ${index} ${value}`,()=>f.ballotScenario({maximal:true}),s=>{
  const prior=s.writes[1].data.typeVote,slots=[...prior.slots];slots[index]=value;
  const vote=f.typing(slots,prior.direction,prior.moneyProfile);
  s.writes[1].data.typeVote=vote;s.writes[0].data.typeSupport={...s.seed[`templates/${s.hash}`].typeSupport,[vote.digest]:1};
});
for(const [name,mutate] of [['count jump',p=>{p.typeSupport[f.typing().digest]=3;}],['unrelated edit',p=>{p.typeSupport[f.sha('foreign')]=1;}],['zero',p=>{p.typeSupport[f.typing().digest]=0;}]]) add(33,name,type,s=>mutate(s.writes[0].data));
add(34,'33rd type support',type,s=>{const map=Object.fromEntries(Array.from({length:32},(_,i)=>[f.sha('support'+i),1]));s.seed[`templates/${s.hash}`].typeSupport=map;s.writes[0].data.typeSupport={...map,[f.typing().digest]:1};});
for(const [name,mutate] of [['one vote',s=>{s.seed[`templates/${s.hash}`].typeSupport[f.typing().digest]=1;}],['non-supporting actor',s=>{s.seed[s.target].typeVote=null;}],['different payload',s=>{s.writes[0].data.typing=f.typing(['amount','counterparty','balance'],'credit');}]]) add(35,name,()=>f.ballotScenario({lock:true}),mutate);
for(const value of [null,f.typing(['amount','counterparty','balance'],'credit')]) add(36,'cannot reset/replace locked typing',later,s=>{s.writes[0].data.typing=value;});
for(const value of [null,f.typing(['amount','counterparty','balance'],'credit')]) add(36,`locked typing stays immutable after support loss ${value===null?'reset':'replacement'}`,later,s=>{const p=s.seed[`templates/${s.hash}`];p.typeSupport={[p.typing.digest]:1};s.writes[0].data.typeSupport={...p.typeSupport};s.writes[0].data.typing=value;});
for(const [name,mutate] of [['paste',s=>{s.seed[s.target].source='paste';s.writes[1].data.source='paste';}],['no type vote',s=>{s.seed[s.target].typeVote=null;s.writes[1].data.typeVote=null;}],['losing currency',s=>{s.seed[s.target].typeVote=f.typing(undefined,'debit','USD_DOT');s.writes[1].data.typeVote=s.seed[s.target].typeVote;}],['extra lang',s=>{s.writes[1].data.senderVote.plan.lang='en';}],['extra unknown',s=>{s.writes[1].data.senderVote.plan.debug=true;}],['replay',s=>{const vote=s.writes[1].data.senderVote,pair=f.senderPair(vote.key,vote.plan.readingDigest);s.seed[s.target].senderVote=vote;s.seed[`templates/${s.hash}`].senderSupport={[pair]:1};s.seed[`templates/${s.hash}`].senderPlans={[pair]:vote.plan};s.writes[0].data.senderSupport[pair]=2;}]]) add(37,name,sender,mutate);
for(const key of ['sms-id:KITE','sms-code:123456','app:com.kite.bank']) positive(38,`valid ${key}`,()=>f.ballotScenario({sender:true,key}));
for(const key of ['com.google.android.apps.messaging','com.android.messaging','com.android.mms','com.samsung.android.messaging','com.google.android.dialer','com.android.dialer','com.samsung.android.dialer'].map(k=>'app:'+k).concat(['+2348012345678','sms-id:1234','sms-code:１２３','sms-id:KI TE','sms-id:KI**TE','app:com.Kite.bank'])) add(38,`invalid ${key}`,()=>f.ballotScenario({sender:true,key}));
add(39,'seven separated digits',()=>f.ballotScenario({sender:true,key:'app:a1.b2.c3.d4.e5.f6.g7'}));
for(const [name,mutate] of [['unrelated support',p=>{p.senderSupport[f.senderPair('sms-id:OTHER',f.sha('other'))]=1;}],['count jump',(p,pair)=>{p.senderSupport[pair]=2;}],['missing plan',p=>{p.senderPlans={};}],['conflicting digest',(p,pair)=>{p.senderPlans[pair].readingDigest=f.sha('other');}]]) add(40,name,sender,s=>mutate(s.writes[0].data,Object.keys(s.writes[0].data.senderSupport)[0]));
add(41,'33rd sender pair',sender,s=>{const plan=s.writes[1].data.senderVote.plan,pair=f.senderPair(f.senderKey,plan.readingDigest),support=Object.fromEntries(f.senderKeys32.map(k=>[f.senderPair(k,plan.readingDigest),1])),plans=Object.fromEntries(f.senderKeys32.map(k=>[f.senderPair(k,plan.readingDigest),plan]));Object.assign(s.seed[`templates/${s.hash}`],{senderSupport:support,senderPlans:plans});Object.assign(s.writes[0].data,{senderSupport:{...support,[pair]:1},senderPlans:{...plans,[pair]:plan}});});
for(const count of [0,-1,1.5,4]) add(41,`invalid sender support ${count}`,sender,s=>{s.writes[0].data.senderSupport[Object.keys(s.writes[0].data.senderSupport)[0]]=count;});
add(42,'no parent decrement',withdrawal,s=>{s.writes.splice(0,1);});
add(42,'no teacher tombstone',withdrawal,s=>{s.writes.splice(1,1);});
for(const [name,mutate] of [['foreign',s=>{s.uid=f.uidC;}],['repeat',s=>{s.seed[s.target].withdrawn=true;s.seed[s.target].withdrawnAt=f.oldTime;}],['delete',s=>{s.writes=[f.write(s.target,null,'delete')];}],['recreate tombstone',s=>{s.seed[s.target].withdrawn=true;s.writes=[f.write(s.target,f.teacher())];}]]) add(43,name,withdrawal,mutate);
for(const key of ['canonical','anchors','typing']) add(44,`withdrawal edits ${key}`,withdrawal,s=>{s.writes[0].data[key]=key==='anchors'?['changed']:key==='typing'?null:'changed';});
add(44,'withdrawal cannot edit a confirmed reading payload',withdrawal,s=>{const path=Object.keys(s.seed).find(key=>/^readings\/[^/]+\/confirmed\//.test(key));const reading=s.seed[path];s.writes.push(f.write(path,{...reading,payload:{...reading.payload,kind:'unknown'}}));});
add(45,'quota refund denied',()=>f.withdrawalScenario({frozen:true}),s=>{s.writes.push(f.write(`usage/${f.member(s.uid)}`,f.usage('commit',s.target,255)));});
add(46,'lost locked supporters deny reading',readingGet,s=>{const p=Object.keys(s.seed).find(k=>/^templates\/[A-F0-9]+$/.test(k));s.seed[p].typeSupport[s.seed[p].typing.digest]=1;});
for(const uid of [f.uidB,'reader']) add(47,`foreign get ${uid}`,ownTeacherGet,s=>{s.uid=uid;});
for(const group of [false,true]) add(47,`teacher list group=${group}`,ownTeacherGet,s=>{s.operation='list';s.path=group?'teachers':`templates/${f.hashP}/teachers`;s.collectionGroup=group;});
add(48,'anonymous untrusted parent',()=>{const s=second();return readScenario(`templates/${s.hash}`,{...s.seed,[`templates/${s.hash}`]:{...f.readyTemplate(),teacherCount:1,trusted:false}},'reader');});
positive(48,'absent well-formed known template hash',()=>readScenario(`templates/${f.sha('absent-template')}`,f.baseSeed(),'reader'));
positive(49,'known hash unrevealed get',()=>{const s=second();return readScenario(`templates/${s.hash}`,s.seed,'reader');});
for(const [name,extra] of [['unrestricted',{limit:null,filters:[]}],['limit51',{limit:51}],['unrevealed',{filters:[['revealed','==',false]],limit:1}],['all',{filters:[]}]]) add(49,name,libraryList,s=>Object.assign(s,extra));
add(49,'known document-ID limit1 cannot list unrevealed',()=>{const s=second();return readScenario('templates',s.seed,'reader',{operation:'list',filters:[['__name__','==',s.hash]],orderById:true,limit:1});});
for(const [name,mutate] of [['missing',s=>{s.writes.pop();}],['initial2',s=>{s.writes.at(-1).data.used=2;}],['client time',s=>{s.writes.at(-1).data.updatedAt=f.oldTime;}]]) add(50,name,first,mutate);
for(const used of [0,1,3,257]) add(51,`bad monotonic ${used}`,first,s=>{s.seed[`usage/${f.member(s.uid)}`]={tagSalt:f.tagSalt,used:1,updatedAt:f.oldTime,action:'commit',target:s.target};s.writes.at(-1).data.used=used;});
add(51,'stale unchanged usage',first,s=>{s.seed[`usage/${f.member(s.uid)}`]=f.usage('commit',s.target);s.seed[`usage/${f.member(s.uid)}`].updatedAt=f.oldTime;s.writes.pop();});
add(51,'usage update +1 cannot use a client timestamp',first,s=>{s.seed[`usage/${f.member(s.uid)}`]={tagSalt:f.tagSalt,used:1,updatedAt:f.oldTime,action:'commit',target:s.target};s.writes.at(-1).data={...s.writes.at(-1).data,used:2,updatedAt:f.oldTime};});
positive(52,'256th charge',()=>f.commitScenario({first:true,maximal:true}));
add(52,'257th charge',()=>f.commitScenario({first:true,maximal:true}),s=>{s.seed[`usage/${f.member(s.uid)}`].used=256;s.writes.at(-1).data.used=257;});
for(const child of [false,true]) add(53,`delete ${child?'teacher':'parent'}`,second,s=>{s.writes=[f.write(child?`templates/${s.hash}/teachers/${f.member(f.uidA)}`:`templates/${s.hash}`,null,'delete')];});
for(const path of [`readings/${f.hashP}`,`readings/${f.hashP}/languages/en`,`readings/${f.hashP}/languages/en/proposals/tag`,`templates/${f.hashP}/readings/legacy`]) add(54,`legacy path ${path}`,proposal,s=>{s.writes[0].path=path;});
for(const make of [proposal,blind,reveal]) for(const state of ['stranger','anonymous','withdrawn']) add(55,`${make().name} ${state}`,make,s=>{if(state==='stranger') delete s.seed[`templates/${s.hash}/teachers/${f.member(s.uid)}`];if(state==='anonymous') s.token={firebase:{sign_in_provider:'anonymous'}};if(state==='withdrawn') s.seed[`templates/${s.hash}/teachers/${f.member(s.uid)}`].withdrawn=true;});
for(const make of [proposal,blind,reveal]) for(const state of ['missing','unrevealed','untrusted','one-type-vote']) add(56,`${make().name} ${state}`,make,s=>{const path=`templates/${s.hash}`;if(state==='missing')delete s.seed[path];if(state==='unrevealed')s.seed[path]={revealed:false,trusted:false,teacherCount:1};if(state==='untrusted')s.seed[path].trusted=false;if(state==='one-type-vote')s.seed[path].typeSupport[s.seed[path].typing.digest]=1;});
for(const make of [proposal,blind,reveal]) add(56,`${make().name} unlocked typing`,make,s=>{s.seed[`templates/${s.hash}`].typing=null;});
for(const make of [proposal,blind,reveal,()=>f.commitmentScenario({indexed:true})]) for(const field of ['lang','prose','rawMessage','name','url','unknown']) add(57,`${make().name} extra ${field}`,make,s=>{s.writes[0].data[field]='synthetic';});
for(const field of ['lang','prose','rawMessage','name','url']) add(57,`payload extra ${field}`,reveal,s=>{s.payload[field]='synthetic';});
for(const [field,value] of [['payload',null],['payload',[]],['confirmation',[]],['confirmation',null],['canonical',7]]) add(57,`wrong nested type ${field} ${JSON.stringify(value)}`,reveal,s=>{s.reading[field]=value;});
for(const make of [proposal,blind,reveal]) for(const [key,value] of [['enabled',false],['temperatureZeroVerified',false],['provider','other']]) add(58,`${make().name} model ${key}`,make,s=>{s.seed['models/fixture-model'][key]=value;});
for(const make of [proposal,blind,reveal]) add(58,`${make().name} missing selected model`,make,s=>{delete s.seed['models/fixture-model'];});
for(const [key,value] of [['promptVersion','other'],['phrasebookVersion','other'],['modelKey','other'],['modelVersion','other'],['typingDigest',f.sha('other')]]) add(58,`payload mismatch ${key}`,reveal,s=>{s.payload[key]=value;});
for(const make of [proposal,blind,reveal]) for(const value of ['0',1,null]) add(59,`${make().name} manifest temperature ${JSON.stringify(value)}`,make,s=>{s.seed['models/fixture-model'].requestedTemperature=value;});
for(const target of ['payload','confirmation']) for(const value of ['0',1,undefined]) add(59,`${target} temperature ${value}`,reveal,s=>{if(value===undefined)delete s.reading[target].temperature;else s.reading[target].temperature=value;});
for(const [name,mutatePayload] of [['otp',p=>{p.kind='otp';}],['unknown',p=>{p.kind='unknown';}],['non-string',p=>{p.kind=7;}],['wrong effect',p=>{p.effect='credit';}]]) add(60,name,()=>f.revealScenario({mutatePayload}));
for(const [name,mutatePayload] of [['unknown phrase',p=>{p.steps[1]={phrase:'unknown-sender',slot:'none'};}],['wrong slot',p=>{p.steps[1].slot='amount';}],['extra key',p=>{p.steps[1].text='extra';}],['missing key',p=>{delete p.steps[1].slot;}],['null',p=>{p.steps[1]=null;}],['string',p=>{p.steps[1]='party-private';}],['map',p=>{p.steps={phrase:'money-left',slot:'amount'};}],['empty',p=>{p.steps=[];}],['seventh',p=>{p.steps.push({phrase:'party-private',slot:'counterparty'});}],['duplicate party',p=>{p.steps[2]={phrase:'party-private',slot:'counterparty'};}],['wrong primary',p=>{p.steps[0]={phrase:'money-in',slot:'amount'};}],['off-kind primary',p=>{p.steps[4]={phrase:'money-in',slot:'amount'};}],['out of order',p=>{[p.steps[1],p.steps[4]]=[p.steps[4],p.steps[1]];}]]) add(61,name,()=>f.revealScenario({mutatePayload}));
for(const slot of ['amount','counterparty','balance','availableBalance']) add(61,`absent slot ${slot}`,()=>f.revealScenario({slots:['amount','counterparty','fee','balance','availableBalance',...Array(10).fill('other')].map(s=>s===slot?'other':s)}));
for(const row of f.kindRows) {
  const effects=row.kind==='reversal'?['none','debit','credit']:[row.effect];
  for(const effect of effects) for(const feeMode of row.family==='money'?['additional','included','unknown','none']:['none']) for(const tariff of row.family==='private'?[false]:[false,true]) positive(62,`${row.kind} ${effect} ${feeMode} tariff=${tariff}`,()=>f.revealScenario({kind:row.kind,effect,feeMode,tariff,slots:row.family==='money'&&feeMode==='none'?['amount','counterparty','balance','availableBalance',...Array(11).fill('other')]:undefined}));
  for(const tariff of row.family==='private'?[false]:[false,true]) {
    for(const feeMode of row.family==='money'?['none']:['additional','included','unknown']) add(62,`${row.kind} forbidden mode ${feeMode} tariff=${tariff}`,()=>f.revealScenario({kind:row.kind,feeMode,tariff}));
    add(62,`${row.kind} optional duplicate fee tariff=${tariff}`,()=>f.revealScenario({kind:row.kind,tariff,mutatePayload:p=>{p.steps.splice(2,0,{phrase:'fee-charged',slot:'fee'});}}));
    if(row.family==='money') {
      for(const feeMode of ['additional','included','unknown']) add(62,`${row.kind} ${feeMode} no fee slot tariff=${tariff}`,()=>f.revealScenario({kind:row.kind,feeMode,tariff,slots:['amount','counterparty','balance','availableBalance',...Array(11).fill('other')]}));
      for(const feeMode of ['included','unknown']) add(62,`${row.kind} ${feeMode} extra fee step tariff=${tariff}`,()=>f.revealScenario({kind:row.kind,feeMode,tariff,mutatePayload:p=>{p.steps.splice(2,0,{phrase:'fee-charged',slot:'fee'});}}));
      add(62,`${row.kind} additional missing fee tariff=${tariff}`,()=>f.revealScenario({kind:row.kind,tariff,mutatePayload:p=>{p.steps.splice(2,1);}}));
    } else if(row.family==='fee') add(62,`fee requires fee slot tariff=${tariff}`,()=>f.revealScenario({kind:'fee',tariff,slots:['amount','counterparty','balance','availableBalance',...Array(11).fill('other')]}));
  }
  if(row.family==='private') for(const feeSlot of [false,true]) positive(62,`${row.kind} no charged fee feeSlot=${feeSlot}`,()=>f.revealScenario({kind:row.kind,slots:feeSlot?undefined:['amount','counterparty',...Array(13).fill('other')]}));
}
for(const [name,mutatePayload] of [['tariff none note',p=>{p.tariffId='none';p.tariffPage=0;}],['tariff missing note',p=>{p.steps=p.steps.filter(s=>s.phrase!=='tariff-note');}],['tariff duplicate note',p=>{p.steps[4]={phrase:'tariff-note',slot:'none'};}],['tariff page zero',p=>{p.tariffPage=0;}],['tariff page overflow',p=>{p.tariffPage=2001;}],['tariff page float',p=>{p.tariffPage=1.5;}],['tariff unlisted',p=>{p.tariffId='unlisted';}]]) add(62,name,()=>f.revealScenario({mutatePayload}));
add(62,'disabled tariff',reveal,s=>{s.seed['tariffs/fixture-tariff'].enabled=false;});
for(const make of [proposal,blind]) for(const digest of ['a'.repeat(64),'A'.repeat(63),'Z'.repeat(64)]) add(63,`${make().name} invalid digest`,make,s=>{s.writes[0].data.digest=digest;});
for(const name of ['proposal','blind','reading','path','canonical']) add(63,`digest mismatch ${name}`,reveal,s=>{if(name==='proposal')s.seed[s.proposalPath].digest=f.sha('other');if(name==='blind')s.seed[s.blindPath].digest=f.sha('other');if(name==='reading')s.reading.digest=f.sha('other');if(name==='path')s.writes[0].path=`readings/${s.hash}/confirmed/${f.sha('other')}`;if(name==='canonical')s.reading.canonical+=' ';});
for(const uid of [f.uidB,'reader',f.uidC]) add(64,`foreign proposal get ${uid}`,()=>{const s=reveal();s.seed[`usage/${f.member(uid)}`]={tagSalt:f.tagSalt,used:1,updatedAt:f.oldTime,action:'reading-propose',target:s.proposalPath};return readScenario(s.proposalPath,s.seed,uid);});
add(64,'anonymous-auth cannot get foreign proposal',()=>{const s=reveal();return readScenario(s.proposalPath,s.seed,'reader',{token:{firebase:{sign_in_provider:'anonymous'}}});});
for(const group of [false,true]) for(const family of ['proposals','confirmations']) add(64,`${family} list group=${group}`,()=>{const s=reveal();return readScenario(group?family:`readings/${s.hash}/${family}`,s.seed,f.uidB,{operation:'list',collectionGroup:group,limit:50});});
positive(64,'blind owner get',()=>{const s=reveal();return readScenario(s.blindPath,s.seed,f.uidB);});
add(64,'foreign blind get',()=>{const s=reveal();return readScenario(s.blindPath,s.seed,f.uidA);});
add(65,'self reveal second session',()=>f.revealScenario({proposer:f.uidB}));
for(const where of ['proposal','blind','confirmation']) add(65,`spoofed ${where} tag`,reveal,s=>{if(where==='proposal')s.seed[s.proposalPath].proposerTag=f.sha('old-language-tag');if(where==='blind')s.seed[s.blindPath].accountTag=f.sha('old-language-tag');if(where==='confirmation')s.reading.confirmation.accountTag=f.sha('old-language-tag');});
add(66,'missing blind',reveal,s=>{delete s.seed[s.blindPath];});
add(66,'same-batch blind reveal',reveal,s=>{const blind=s.seed[s.blindPath];delete s.seed[s.blindPath];s.writes.splice(1,0,f.write(s.blindPath,{...blind,createdAt:serverTimestamp()}));});
add(66,'hash-only confirmation',reveal,s=>{s.writes[0].data={status:'confirmed',digest:s.digest};});
add(66,'pending confirmed create',reveal,s=>{s.reading.status='pending';});
positive(66,'withdrawn historical proposer',()=>{const s=reveal();s.seed[`templates/${s.hash}/teachers/${f.member(f.uidA)}`].withdrawn=true;return s;});
for(const key of ['digest','proposerTag']) add(67,`mismatching ${key}`,reveal,s=>{s.reading[key]=f.sha('other');});
for(const make of [proposal,blind,reveal,()=>f.commitmentScenario({indexed:true})]) for(const op of ['update','delete']) add(68,`${make().name} ${op}`,make,s=>{const w=s.writes[0];s.seed[w.path]={...w.data,createdAt:f.oldTime};s.writes=[f.write(w.path,op==='delete'?null:{...w.data,createdAt:f.oldTime},op)];});
positive(68,'ordinary recreation after privileged exact-digest deletion',reveal);
positive(68,'wrong first confirmed digest cannot occupy entire hash',()=>{const s=reveal();s.seed[`readings/${s.hash}/confirmed/${f.sha('wrong-first')}`]={...s.reading,digest:f.sha('wrong-first'),createdAt:f.oldTime,confirmation:{...s.reading.confirmation,confirmedAt:f.oldTime}};return s;});
add(68,'tombstoned original confirmer cannot recreate',reveal,s=>{s.seed[`templates/${s.hash}/teachers/${f.member(s.uid)}`].withdrawn=true;});
positive(69,'known hash confirmed query',()=>{const s=readingGet();s.operation='list';s.path=s.path.split('/').slice(0,3).join('/');s.filters=[['status','==','confirmed']];s.orderById=true;s.limit=50;return s;});
for(const [name,extra] of [['unbounded',{limit:null}],['limit51',{limit:51}],['global',{collectionGroup:true,path:'confirmed'}]]) add(69,name,()=>{const s=readingGet();return {...s,operation:'list',path:s.path.split('/').slice(0,3).join('/'),filters:[['status','==','confirmed']],orderById:true,limit:50,...extra};});
add(69,'bounded known-hash list without confirmed status constraint',()=>{const s=readingGet();return {...s,operation:'list',path:s.path.split('/').slice(0,3).join('/'),orderById:true,limit:50};});
for(const field of ['trusted','revealed']) add(69,`parent revoked ${field}`,readingGet,s=>{const path=Object.keys(s.seed).find(p=>/^templates\/[A-F0-9]+$/.test(p));s.seed[path][field]=false;});
add(70,'withdraw actor with reveal',reveal,s=>{const tpath=`templates/${s.hash}/teachers/${f.member(s.uid)}`;s.writes.push(f.write(tpath,{...s.seed[tpath],withdrawn:true,withdrawnAt:serverTimestamp()},'update'));nativeCreateScenario(s);});
add(70,'quorum withdrawn with reveal',reveal,s=>{const path=`templates/${s.hash}`;s.writes.push(f.write(path,{...s.seed[path],teacherCount:1,trusted:false},'update'));nativeCreateScenario(s);});
add(70,'type support withdrawn with reveal',reveal,s=>{const path=`templates/${s.hash}`;s.writes.push(f.write(path,{...s.seed[path],typeSupport:{[s.payload.typingDigest]:1}},'update'));nativeCreateScenario(s);});
add(71,'stale competing second write',second,s=>{s.seed[`templates/${s.hash}`]=s.parent;});
add(72,'conflicting second lock cannot replace winner',()=>f.ballotScenario({lock:true}),s=>{s.seed[`templates/${s.hash}`].typing=f.typing(undefined,'credit');});
for(const [name,mutate] of [['foreign UID',s=>{s.uid=f.uidC;}],['wrong sender hash',s=>{s.writes[0].data.senderHash=f.sha('other');}],['bad sender key',s=>{s.writes[0].data.senderKey='+2348012345678';}],['non-listener field',s=>{s.writes[0].data.source='paste';}]]) add(73,name,()=>f.enrolScenario(),mutate);
for(const word of ['dEbIt','Ada','Lagos','Unlisted Bank','Kite','Other Bank']) add(74,`restricted literal ${word}`,()=>f.candidateScenario({anchors:[`${word} transaction debit `,' end'],maximal:false}));
for(const key of ['missing','withdrawn','other sender']) add(74,`enrolment ${key}`,()=>f.candidateScenario(),s=>{const path=`senderGroups/${f.senderHash}/teachers/${f.member(s.uid)}`;if(key==='withdrawn')s.seed[path].withdrawn=true;else delete s.seed[path];if(key==='other sender')s.seed[`senderGroups/${f.sha('other')}/teachers/${f.member(s.uid)}`]={senderKey:'sms-id:OTHER',senderHash:f.sha('other'),createdAt:f.oldTime,withdrawn:false};});
for(const value of [7,{word:'Bank'},'Bank.*','Bank'+f.US+'Name','Bank  Name','Bank1','A'.repeat(129)]) add(74,`invalid manifest name ${JSON.stringify(value)}`,()=>f.candidateScenario(),s=>{s.seed['settings/contracts'].verifiedSenderNames[f.senderKey]=[value];});
positive(74,'128-byte registered full name',()=>f.candidateScenario());
add(74,'129-byte full name with matching canonical',()=>{const name=f.names128[0]+'A';const s=f.candidateScenario({anchors:[name+' transaction debit ',' end']});s.seed['settings/contracts'].verifiedSenderNames[f.senderKey]=[name];return s;});
for(const word of ['debit','Debit','DEBIT']) positive(74,`public spelling ${word}`,()=>f.candidateScenario({anchors:[`Kite Bank transaction ${word} `,' end'],maximal:false}));
for(const op of ['update','delete']) add(74,`immutable candidate ${op}`,()=>f.candidateScenario(),s=>{s.seed[s.target]={...s.writes[0].data,createdAt:f.oldTime};s.writes=[f.write(s.target,{...s.seed[s.target]},op)];});
add(74,'candidate list forbidden',()=>{const s=f.candidateScenario();return readScenario(`senderGroups/${f.senderHash}/candidates`,s.seed,s.uid,{operation:'list',limit:50});});
for(const [name,mutate] of [['creator',s=>{s.uid=f.uidB;s.target=s.target.replace(f.member(f.uidA),f.member(f.uidB));s.writes[0].path=s.target;s.writes[0].data.accountTag=f.behaviourTag(f.senderHash,s.hash,f.uidB);s.writes.at(-1).path=`usage/${f.member(f.uidB)}`;s.writes.at(-1).data.target=s.target;}],['raw samples',s=>{s.writes[0].data.samples=['synthetic alert'];}],['false evidence',s=>{s.writes[0].data.passed=false;}],['3 samples',s=>{s.writes[0].data.checkedSamples=3;}],['17 samples',s=>{s.writes[0].data.checkedSamples=17;}],['replay',s=>{s.seed[s.target]={...s.writes[0].data,createdAt:f.oldTime};}]]) add(75,name,()=>f.behaviourScenario(),mutate);
add(76,'withdrawn enrolment loses get',()=>{const s=f.candidateScenario();s.seed[s.target]={...s.writes[0].data,createdAt:f.oldTime};s.seed[`senderGroups/${f.senderHash}/teachers/${f.member(s.uid)}`].withdrawn=true;return readScenario(s.target,s.seed,s.uid);});
for(const word of ['dEbIt','Ada','Lagos','Unlisted Bank','Kite','Other Bank']) add(77,`practice forbidden ${word}`,()=>f.practiceScenario({anchors:[`${word} transaction debit `,' end']}));
for(const word of ['debit','Debit','DEBIT']) positive(77,`public spelling ${word}`,()=>f.practiceScenario({anchors:[`Kite Practice Bank transaction ${word} `,' end']}));
for(const field of ['trusted','teacherCount','createdBy','uid','tag']) add(field==='trusted'||field==='teacherCount'?77:78,`practice extra ${field}`,()=>f.practiceScenario(),s=>{s.writes[0].data[field]=field==='teacherCount'?2:'synthetic';});
add(77,'practice cannot import production',()=>f.practiceScenario(),s=>{s.writes[0].path=`templates/${s.hash}`;});
for(const session of ['short','A'.repeat(23),'!'.repeat(22)]) add(78,`invalid session ${session}`,()=>f.practiceScenario({session}));
for(const op of ['update','delete']) add(78,`practice ${op}`,()=>f.practiceScenario(),s=>{s.seed[s.target]={...s.writes[0].data,createdAt:f.oldTime};s.writes=[f.write(s.target,{...s.seed[s.target]},op)];});
for(const lim of [null,51]) add(78,`practice list ${lim}`,()=>{const s=f.practiceScenario();return readScenario(`practice/${f.sessionId}/templates`,s.seed,'reader',{operation:'list',limit:lim});});
for(const make of writeFactories) for(const [name,mutate] of [['wrong action',s=>{s.writes.at(-1).data.action='behaviour';if(s.name==='behaviour')s.writes.at(-1).data.action='practice';}],['wrong target',s=>{s.writes.at(-1).data.target=`practice/${f.sessionId}/templates/${f.sha('other')}`;}],['missing usage',s=>{s.writes.pop();}],['stale usage',s=>{const u=s.writes.pop();s.seed[u.path]={...u.data,updatedAt:f.oldTime};}]]) add(81,`${make().name} ${name}`,make,mutate);
for(const family of ['hashes','proposals','sessions']) add(81,`two ${family} reuse one charge`,()=>{
  const a=family==='hashes'?first():family==='proposals'?proposal():f.practiceScenario();
  const b=family==='hashes'?f.commitScenario({first:true,anchors:['Different public debit ',' end']}):family==='proposals'?f.commitmentScenario({maximal:true}):f.practiceScenario({session:'B'.repeat(22)});
  a.seed={...a.seed,...b.seed};a.writes=[...a.writes.slice(0,-1),...b.writes.slice(0,-1),a.writes.at(-1)];return family==='hashes'?nativeCreateScenario(a):a;
});
for(const index of [0,1])positive(81,`native first hash ${index===0?'A':'B'} independently succeeds`,()=>nativeCreateScenario(index===0?first():f.commitScenario({first:true,anchors:['Different public debit ',' end']})));
for(const index of [0,1])positive(81,`precommitted reveal ${index===0?'A':'B'} independently succeeds`,()=>{
  const s=f.twoConfirmedReuseScenario(),reading=s.writes[index],charge=s.writes.at(-1);
  return {...s,target:reading.path,writes:[reading,{...charge,data:{...charge.data,target:reading.path}}]};
});
add(81,'two confirmed digests reuse one charge',()=>{
  const s=f.twoConfirmedReuseScenario();
  assert.notEqual(s.confirmedTargets[0].split('/')[1],s.confirmedTargets[1].split('/')[1]);
  assert.notEqual(s.confirmedTargets[0].split('/')[3],s.confirmedTargets[1].split('/')[3]);
  return s;
});
add(81,'type and sender cannot share charge',sender,s=>{
  const before=s.seed[`templates/${s.hash}`],own=s.seed[s.target],t=own.typeVote;
  own.typeVote=null;s.writes[1].data.typeVote=t;
  before.typeSupport={[t.digest]:1};s.writes[0].data.typeSupport={[t.digest]:2};
  s.writes.at(-1).data.action='type';
});
positive(82,'nonlast supporter preserves selected plan',()=>f.withdrawalScenario({last:false}));
add(82,'nonlast cannot switch digest',()=>f.withdrawalScenario({last:false}),s=>{const pair=Object.keys(s.writes[0].data.senderPlans)[0];s.writes[0].data.senderPlans[pair]={...s.writes[0].data.senderPlans[pair],readingDigest:f.sha('other')};});
add(82,'last must remove plan',withdrawal,s=>{s.writes[0].data.senderPlans=s.seed[`templates/${s.hash}`].senderPlans;});
for(const [name,mutate] of [['absent US',c=>{delete c.us;}],['absent RS',c=>{delete c.rs;}],['swapped',c=>{[c.us,c.rs]=[c.rs,c.us];}],['equal',c=>{c.rs=c.us;}],['multibyte',c=>{c.us='é';}],['wrong',c=>{c.us='x';}]]) add(83,name,first,s=>mutate(s.seed['settings/contracts']));
for(const [name,mutate] of [['extra digest',s=>{s.writes[1].data.digest=s.digest;}],['extra UID',s=>{s.writes[1].data.uid=s.uid;}],['extra lang',s=>{s.writes[1].data.lang='en';}],['foreign tag',s=>{s.writes[1].path=`readings/${s.hash}/proposalTags/${f.sha('other')}`;}],['tag-only',s=>{s.writes.splice(0,1);}],['stale proposal',s=>{const w=s.writes.shift();s.seed[w.path]={...w.data,createdAt:f.oldTime};}]]) add(84,name,()=>f.commitmentScenario({indexed:true}),mutate);
for(const provider of ['anonymous','password','custom']) add(84,`tag get ${provider}`,()=>{const s=f.commitmentScenario({indexed:true});const path=s.writes[1].path;s.seed[path]={createdAt:f.oldTime};return readScenario(path,s.seed,'reader',{token:{email_verified:true,firebase:{sign_in_provider:provider}}});});
positive(84,'contributor value-free tag get',()=>{const s=f.commitmentScenario({indexed:true});const path=s.writes[1].path;s.seed[path]={createdAt:f.oldTime};return readScenario(path,s.seed);});
positive(84,'known-hash ordered tag list',()=>{const s=f.commitmentScenario({indexed:true});s.seed[s.writes[1].path]={createdAt:f.oldTime};return readScenario(`readings/${s.hash}/proposalTags`,s.seed,f.uidB,{operation:'list',orderById:true,limit:50});});
for(const [name,extra] of [['unbounded',{limit:null}],['limit51',{limit:51}],['global',{collectionGroup:true,path:'proposalTags'}]]) add(84,`tag list ${name}`,()=>{const s=f.commitmentScenario({indexed:true});return readScenario(`readings/${s.hash}/proposalTags`,s.seed,f.uidB,{operation:'list',orderById:true,limit:50,...extra});});
for(const op of ['update','delete']) add(84,`tag ${op} forbidden`,()=>f.commitmentScenario({indexed:true}),s=>{const w=s.writes[1];s.seed[w.path]={createdAt:f.oldTime};s.writes=[f.write(w.path,{createdAt:f.oldTime},op)];});

positive(10,'paste second account completes quorum',()=>f.commitScenario({source:'paste'}));
add(31,'different type ballot cannot overwrite prior vote',type,s=>{s.seed[s.target].typeVote=f.typing(undefined,'credit');});
for(const index of [0,1,2,3,4,5]) add(61,`invalid phrase at step ${index}`,()=>f.revealScenario({mutatePayload:p=>{p.steps[index]={phrase:'unknown-phrase',slot:'none'};}}));
for(const make of [proposal,blind,reveal]) for(const field of Object.keys(make().writes[0].data)) add(57,`${make().name} missing ${field}`,make,s=>{delete s.writes[0].data[field];});
for(const field of ['payload','canonical']) add(57,`pending proposal cannot expose ${field}`,proposal,s=>{s.writes[0].data[field]=field==='payload'?{kind:'debit'}:'synthetic';});
for(const [field,value] of [['status','confirmed'],['confirmation',{}],['createdAt',f.oldTime],['proposerTag',f.sha('foreign-proposer')]]) add(57,`invalid proposal metadata ${field}`,proposal,s=>{s.writes[0].data[field]=value;});
for(const [field,value] of [['accountTag',f.sha('foreign-confirmer')],['createdAt',f.oldTime]]) add(57,`invalid blind metadata ${field}`,blind,s=>{s.writes[0].data[field]=value;});
add(57,'confirmed createdAt must copy proposal',reveal,s=>{s.reading.createdAt=serverTimestamp();});
add(60,'failed kind cannot carry a money movement primary',()=>f.revealScenario({kind:'failed',mutatePayload:p=>{p.steps[0]={phrase:'money-left',slot:'amount'};}}));
for(const provider of ['anonymous','password','custom']) add(78,`practice create ${provider}`,()=>f.practiceScenario(),s=>{s.token={email_verified:true,firebase:{sign_in_provider:provider}};});
add(84,'tag extra payload',()=>f.commitmentScenario({indexed:true}),s=>{s.writes[1].data.payload={kind:'debit'};});
add(84,'tag requires matching usage proposal target',()=>f.commitmentScenario({indexed:true}),s=>{s.writes.at(-1).data.target=s.writes[1].path;});
for(const provider of ['anonymous','password','custom']) add(84,`tag list ${provider}`,()=>{const s=f.commitmentScenario({indexed:true});return readScenario(`readings/${s.hash}/proposalTags`,s.seed,'reader',{operation:'list',orderById:true,limit:50,token:{email_verified:true,firebase:{sign_in_provider:provider}}});});

for(const [id,make] of [[49,libraryList],[69,()=>{const s=readingGet();return {...s,operation:'list',path:s.path.split('/').slice(0,3).join('/'),filters:[['status','==','confirmed']],limit:50};}],[78,()=>{const s=f.practiceScenario();return readScenario(`practice/${f.sessionId}/templates`,s.seed,'reader',{operation:'list',limit:50});}],[84,()=>{const s=f.commitmentScenario({indexed:true});return readScenario(`readings/${s.hash}/proposalTags`,s.seed,f.uidB,{operation:'list',limit:50});}]]) {
  for(const [name,field,direction,cursor,allowed] of [['wrong field order','createdAt','asc',null,false],['descending document ID','__name__','desc',null,false],['document-ID cursor next page','__name__','asc','0'.repeat(64),true]]) add(id,name,make,s=>{
    s.submit=()=>{
      const db=scenarioDatabase(env,s),constraints=(s.filters??[]).map(([key,op,value])=>where(key,op,value));
      constraints.push(orderBy(field==='__name__'?documentId():field,direction));
      if(cursor!==null)constraints.push(startAfter(cursor));
      constraints.push(limit(50));
      return getDocs(query(collection(db,s.path),...constraints));
    };
  },allowed);
}

for(const [id,entries] of cases) test(`R${String(id).padStart(2,'0')} production contract`,async t=>{
  assert.ok(entries.some(c=>c.allowed),`R${id} missing positive`);
  for(const [index,c] of entries.entries()) await t.test(c.name,async()=>{
    const s=c.make(),initialUid=s.uid,initialToken=s.token;c.mutate?.(s);if(s.uid!==initialUid&&s.token===initialToken)s.token=f.googleTokenFor(s.uid);s.name=`R${String(id).padStart(2,'0')}-${c.name}`;
    await loadRules(await productionSource()+`\n// isolated-semantic-${id}-${index}\n`);
    if(c.allowed) await assertAllowed(env,s);else if(id===81&&['two confirmed digests reuse one charge','two proposals reuse one charge','two sessions reuse one charge','two hashes reuse one charge'].includes(c.name))await assertDeniedByTrace(env,s);else await assertDeniedFalse(env,s);
  });
});

test('R32 R63 R65 R73 R75 exact shared digest fixtures',()=>{
  assert.equal(f.hashP,'953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2');
  assert.equal(f.typing().digest,'8F79B40DF35C42757728BD76450A2A0E35E0494F8577CBEB68DB71D16E5E22F3');
  const s=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false});
  assert.equal(s.digest,'D117F7946E39D642DA5B2095511C0792FF3D6ABF68E7AB9A195CCA5DD3633AC2');
  assert.equal(f.accountTag(f.hashP,f.uidA),'5BEDCB5A0A0F445F1B1FFCBE1A9ABB9DF6966C70EC82A8A42EE47FF1864164B5');
  assert.equal(f.senderHash,'BF1BC49636CB2F4386CA5A11D149D5E3ABC8B8B2C24B58CF697CD7BB983A237D');
  assert.equal(f.behaviourTag(f.senderHash,f.hashP,f.uidA),'36B80BB95BB0B1D5CDBFA7AC6DC93889160621457DA75FEDEA4D27D00BD5BBCB');
});

test('R80 indexed proposal tag and usage persist the identical batch request.time',async()=>{
  await loadRules(await productionSource());
  const s=f.commitmentScenario({indexed:true});
  await assertAllowed(env,s);
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    const proposal=(await getDoc(doc(db,s.writes[0].path))).data();
    const tag=(await getDoc(doc(db,s.writes[1].path))).data();
    const usage=(await getDoc(doc(db,`usage/${f.member(s.uid)}`))).data();
    const timestamp=value=>({seconds:value.seconds,nanoseconds:value.nanoseconds});
    assert.deepEqual(timestamp(proposal.createdAt),timestamp(tag.createdAt));
    assert.deepEqual(timestamp(proposal.createdAt),timestamp(usage.updatedAt));
    await saveResult('indexed-proposal-shared-request-time',{proposalCreatedAt:timestamp(proposal.createdAt),tagCreatedAt:timestamp(tag.createdAt),usageUpdatedAt:timestamp(usage.updatedAt)});
  });
});

test('R80 maximal sender ballot can include a distinct support withdrawal with one charge',async()=>{
  await loadRules(await productionSource());
  const sender=f.maximalScenarios.find(s=>s.name==='sender-ballot'),withdrawal=f.withdrawalScenario();
  assert.notEqual(sender.hash,withdrawal.hash);assert.equal(sender.uid,withdrawal.uid);
  const combined={name:'maximal-sender-plus-distinct-withdrawal',uid:sender.uid,token:f.googleTokenFor(sender.uid),seed:{...withdrawal.seed,...sender.seed},writes:[...sender.writes,...withdrawal.writes]};
  assert.equal(combined.writes.length,5);assert.equal(combined.writes.filter(w=>w.path.startsWith('usage/')).length,1);
  await assertAllowed(env,combined);
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    for(const s of [sender,withdrawal])assert.deepEqual((await getDoc(doc(db,`templates/${s.hash}`))).data(),s.writes[0].data);
    const senderTeacher=(await getDoc(doc(db,sender.target))).data(),withdrawnTeacher=(await getDoc(doc(db,withdrawal.target))).data(),usage=(await getDoc(doc(db,`usage/${f.member(sender.uid)}`))).data();
    assert.deepEqual(senderTeacher,sender.writes[1].data);
    assert.deepEqual({...withdrawnTeacher,withdrawnAt:null},{...withdrawal.writes[1].data,withdrawnAt:null});
    assert.equal(withdrawnTeacher.withdrawn,true);assert.equal(withdrawnTeacher.withdrawnAt.seconds,usage.updatedAt.seconds);assert.equal(withdrawnTeacher.withdrawnAt.nanoseconds,usage.updatedAt.nanoseconds);
    assert.equal(usage.used,sender.writes.at(-1).data.used);assert.equal(usage.action,'sender');assert.equal(usage.target,sender.target);
    await saveResult('sender-with-extra-withdrawal',{writeDocuments:5,usageWrites:1,used:usage.used,logicalUncachedAccessCeilings:{sender:12,withdrawal:4,total:16},senderHash:sender.hash,withdrawalHash:withdrawal.hash});
  });
});

test('R67 a third matching proposal reuses the original immutable blind after mismatch',async()=>{
  await loadRules(await productionSource());
  const s=f.revealScenario(),matching=f.revealScenario({uid:f.uidB,proposer:'synthetic-teacher-d'});
  s.seed[s.proposalPath].digest=f.sha('independently-different-reading');
  s.seed={...s.seed,...matching.seed,[s.proposalPath]:s.seed[s.proposalPath]};
  const proposalBefore=s.seed[s.proposalPath],blindBefore=s.seed[s.blindPath];
  s.name='R67-mismatched-outputs-preserve-commitments';
  await assertDeniedFalse(env,s);
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    assert.deepEqual((await getDoc(doc(db,s.proposalPath))).data(),proposalBefore);
    assert.deepEqual((await getDoc(doc(db,s.blindPath))).data(),blindBefore);
    assert.equal((await getDoc(doc(db,s.target))).exists(),false);
  });
  await assertCleanDenial('R67-consumed-blind-slot-cannot-change-guess',()=>submitScenario(env,{uid:f.uidB,writes:[f.write(s.blindPath,{...blindBefore,digest:proposalBefore.digest})]}),undefined,['update'],{defaultOnly:true,submitted:[{path:s.blindPath,operation:'update'}]});
  await submitScenario(env,matching);
  assert.equal((await getDoc(doc(scenarioDatabase(env,{uid:'reader'}),matching.target))).data().digest,matching.digest);
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    assert.deepEqual((await getDoc(doc(db,s.blindPath))).data(),blindBefore);
    assert.deepEqual((await getDoc(doc(db,s.proposalPath))).data(),proposalBefore);
    assert.equal((await getDoc(doc(db,`usage/${f.member(f.uidB)}`))).data().used,1);
  });
  assert.equal((await coverage()).errors.length,0);
});

test('R74 R77 exact normative NFC spelling source bytes',async()=>{
  const spec=await readFile(new URL('../../docs/SPEC-firestore.md',import.meta.url),'utf8');
  const table=spec.split('| Lowercase | Title-case | UPPER |')[1].split('These exceptions accept')[0];
  const words=[...new Set([...table.matchAll(/^\| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \|$/gm)].flatMap(m=>m.slice(1)))];
  assert.equal(words.length,397);
  const source=await productionSource(),body=source.split('function closedLiteralAlternation(names)')[1].split('function ')[0];
  const emitted=body.match(/return '([^']+)'/)[1].split('|').slice(0,397);
  for(let i=0;i<397;i++) {assert.deepEqual(Buffer.from(emitted[i]),Buffer.from(words[i]));assert.equal(emitted[i],emitted[i].normalize('NFC'));}
});

test('R80 semantic test inventory',async()=>{
  const inventory=[...cases].map(([id,entries])=>({rule:`R${String(id).padStart(2,'0')}`,allows:entries.filter(c=>c.allowed).length,denies:entries.filter(c=>!c.allowed).length}));
  await saveResult('semantic-inventory',{rules:84,cases:inventory.reduce((n,r)=>n+r.allows+r.denies,0),inventory});
  assert.equal(inventory.length,84);
});

test('R63 reachable confirmed wire has a 672-byte bound under validated immutable digests and trusted admin metadata',async()=>{
  const rows=[['debit',['debit'],'money-left','amount','money'],['credit',['credit'],'money-in','amount','money'],['failed',['none'],'failed','none','private'],['reversal',['none','debit','credit'],'reversal','amount','money'],['fee',['debit'],'fee-charged','fee','fee'],['loan_due',['none'],'loan-private','none','private'],['token',['none'],'token-private','none','private']];
  const results=[];
  for(const [kind,effects,phrase,slot,family] of rows) {
    const steps=[{phrase,slot},{phrase:'party-private',slot:'counterparty'},...(family==='money'?[{phrase:'fee-charged',slot:'fee'}]:[]),...(family!=='private'?[{phrase:'tariff-note',slot:'none'},{phrase:'balance-private',slot:'balance'},{phrase:'available-private',slot:'availableBalance'}]:[])];
    assert.deepEqual(f.readingKinds[kind].steps,steps);
    for(const effect of effects) {
      const p={hash:'F'.repeat(64),typingDigest:'F'.repeat(64),promptVersion:'explain-a',phrasebookVersion:'PHRASEBOOK-A',modelKey:'m'.repeat(128),modelVersion:'v'.repeat(128),kind,effect,feeMode:family==='money'?'additional':'none',tariffId:family==='private'?'none':'t'.repeat(64),tariffPage:family==='private'?0:9223372036854775807n,steps};
      assert.match(p.modelKey,/^[A-Za-z0-9._-]{1,128}$/);assert.match(p.modelVersion,/^[A-Za-z0-9./_-]{1,128}$/);
      const wire=f.readingWire(p),bytes=Buffer.byteLength(wire);
      assert.equal(bytes,wire.length);assert.ok(bytes<=672);assert.ok(bytes<2048);
      results.push({kind,effect,steps:steps.length,bytes});
    }
  }
  assert.equal(Math.max(...results.map(r=>r.bytes)),672);
  assert.deepEqual(results.filter(r=>r.kind==='debit'||r.kind==='credit').map(r=>r.bytes),[670,670]);
  assert.equal(results.find(r=>r.kind==='fee').bytes,644);assert.ok(results.filter(r=>['failed','loan_due','token'].includes(r.kind)).every(r=>r.bytes<=496));
  await saveResult('confirmed-canonical-upper-bound',{maximumBytes:672,canonicalCap:2048,maxPositiveInt64:'9223372036854775807',scope:'Reachable client-created state plus conforming privileged seeds; this does not validate arbitrary Admin SDK data.',assumptions:['matched immutable proposals were created only under uppercase64 hash paths','locked immutable typing digests previously passed full typing validation','selected read/write metadata and the exact seven-kind step/wire table pass trusted admin seed/install conformance','ASCII model key and version at most128 bytes','ASCII tariff ID at most64 bytes','positive Firestore int64 tariff page or none/zero','exact reconstructed canonical equality'],results});
});

test('R71 stale concurrent commitment denies then a fresh test-tool transaction joins once',async()=>{
  await loadRules(await productionSource());
  await env.clearFirestore();
  const initial=f.commitScenario(),path=`templates/${initial.hash}`;
  await seedDocuments(env,initial.seed);
  const attempts={};
  let preparedResolve,resumeResolve;
  const prepared=new Promise(resolve=>{preparedResolve=resolve;}),resume=new Promise(resolve=>{resumeResolve=resolve;});
  const join=async(uid,paused=false)=>{
    const db=scenarioDatabase(env,{uid,token:f.googleTokenFor(uid)}),target=`${path}/teachers/${f.member(uid)}`;
    await runTransaction(db,async transaction=>{
      attempts[uid]=(attempts[uid]??0)+1;
      const snapshot=await transaction.get(doc(db,path));
      const own=await transaction.get(doc(db,target));
      const usage=await transaction.get(doc(db,`usage/${f.member(uid)}`));
      assert.equal(own.exists(),false);
      assert.equal(usage.exists(),false);
      const parent=snapshot.data();
      if(paused){assert.equal(parent.teacherCount,1);preparedResolve();await resume;}
      transaction.set(doc(db,path),parent.revealed?{...parent,teacherCount:parent.teacherCount+1,trusted:true}:{...initial.parent,teacherCount:2});
      transaction.set(doc(db,target),f.teacher(initial.hash,{source:'paste',createdAt:serverTimestamp()}));
      transaction.set(doc(db,`usage/${f.member(uid)}`),f.usage('commit',target));
    });
  };
  const pending=join(f.uidC,true).then(()=>({allowed:true}),error=>({allowed:false,error}));
  await Promise.race([prepared,pending.then(result=>{if(result.allowed)assert.fail('Paused transaction committed before release');throw result.error;})]);
  await join(f.uidB);
  let winnerState;
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),parent=(await getDoc(doc(db,path))).data(),memberships={};
    for(const uid of [f.uidB,f.uidC])memberships[uid]={teacher:(await getDoc(doc(db,`${path}/teachers/${f.member(uid)}`))).data()??null,usage:(await getDoc(doc(db,`usage/${f.member(uid)}`))).data()??null};
    winnerState={parent,memberships};
  });
  assert.equal(winnerState.parent.teacherCount,2);assert.equal(winnerState.parent.revealed,true);
  assert.equal(winnerState.memberships[f.uidB].usage.used,1);
  assert.deepEqual(winnerState.memberships[f.uidC],{teacher:null,usage:null});
  const before=await coverage('concurrent-second-commit-isolated-before');
  const submitted=[{path,operation:'update'},{path:`${path}/teachers/${f.member(f.uidC)}`,operation:'create'},{path:`usage/${f.member(f.uidC)}`,operation:'create'}];
  const result=await assertCleanDenial('concurrent-second-commit-isolated-loser',async()=>{
    resumeResolve();
    const outcome=await pending;
    if(!outcome.allowed)throw outcome.error;
  },undefined,['create','update'],{submitted});
  assert.equal(result.code,'permission-denied');assert.equal(attempts[f.uidC],1);
  const after=await coverage('concurrent-second-commit-isolated-after');
  assert.equal(after.report.rules.files[0].content,before.report.rules.files[0].content);assert.equal(after.errors.length,0);
  let rejectedState;
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),parent=(await getDoc(doc(db,path))).data(),memberships={};
    for(const uid of [f.uidB,f.uidC])memberships[uid]={teacher:(await getDoc(doc(db,`${path}/teachers/${f.member(uid)}`))).data()??null,usage:(await getDoc(doc(db,`usage/${f.member(uid)}`))).data()??null};
    rejectedState={parent,memberships};
  });
  assert.deepEqual(rejectedState,winnerState);
  await saveResult('concurrent-second-commit-interleaving',{order:['C reads parent at count1 and pauses','B commits count2','snapshot loser-only coverage','C resumes stale write and denies','verify unchanged state before fresh test-tool transaction'],winnerState,rejectedState,result,attempts:{...attempts}});
  await join(f.uidC);
  const db=scenarioDatabase(env,{uid:'reader'}),parent=(await getDoc(doc(db,path))).data();
  assert.equal(parent.teacherCount,3);assert.equal(parent.revealed,true);assert.equal(parent.trusted,true);assert.equal(parent.canonical,f.canonical(f.anchorsP));
  for(const uid of [f.uidB,f.uidC]) {
    const own=scenarioDatabase(env,{uid});
    assert.equal((await getDoc(doc(own,`${path}/teachers/${f.member(uid)}`))).data().withdrawn,false);
    assert.equal((await getDoc(doc(own,`usage/${f.member(uid)}`))).data().used,1);
  }
  assert.equal((await coverage()).errors.length,0);
  await saveResult('concurrent-second-commit',{attempts,teacherCount:parent.teacherCount,freshToolRetries:[f.uidC],scope:'Deterministic overlapping transactions: C reads before B commits, then C resumes after a fresh coverage baseline and denies by false with unchanged state. A separate test-tool transaction subsequently joins C. No product permission-denied retry.',installedSdkRetryPolicy:'firebase13.4.0 retries aborted/failed-precondition/already-exists and transient errors; permission-denied is permanent (intermediate/common-DdSAB1Gt.node.mjs:42032,7571)'});
});

test('R72 C4 C8 C23 conflicting lock transactions preserve the strict-majority plan',async()=>{
  await loadRules(await productionSource());
  await env.clearFirestore();
  const a=f.typing(),b=f.typing(undefined,'credit'),path=`templates/${f.hashP}`,seed=f.baseSeed();
  seed[path]={...f.readyTemplate(),teacherCount:5,typing:null,typeSupport:{[a.digest]:3,[b.digest]:2}};
  seed[`${path}/teachers/${f.member(f.uidA)}`]=f.teacher(f.hashP,{typeVote:a});
  seed[`${path}/teachers/${f.member(f.uidB)}`]=f.teacher(f.hashP,{typeVote:b});
  await seedDocuments(env,seed);
  const attempts={};
  const before=await coverage();
  const outcomes=await Promise.allSettled([[f.uidA,a],[f.uidB,b]].map(async([uid,plan])=>{
    const db=scenarioDatabase(env,{uid,token:f.googleTokenFor(uid)});
    return runTransaction(db,async transaction=>{
      attempts[uid]=(attempts[uid]??0)+1;
      const snapshot=await transaction.get(doc(db,path)),parent=snapshot.data();
      if(parent.typing!==null)return parent.typing.digest;
      transaction.set(doc(db,path),{...parent,typing:plan});
      transaction.set(doc(db,`usage/${f.member(uid)}`),f.usage('lock',path));
      return plan.digest;
    });
  }));
  const after=await coverage('concurrent-type-lock');
  const db=scenarioDatabase(env,{uid:'reader'}),parent=(await getDoc(doc(db,path))).data();
  assert.equal(parent.typing.digest,a.digest);
  assert.ok(outcomes.some(result=>result.status==='fulfilled'));
  for(const result of outcomes) {
    if(result.status==='fulfilled')assert.equal(result.value,parent.typing.digest);
    else {
      assert.equal(result.reason.code,'permission-denied');
      assert.ok(newFalsePermissions(before.report,after.report,{markers:['/* PAD_PARENT_UPDATE */'],operations:['update']}).length);
    }
  }
  assert.deepEqual(parent.typeSupport,seed[path].typeSupport);
  let chargedWinners=0;
  for(const [index,uid] of [f.uidA,f.uidB].entries()) {
    const usage=await getDoc(doc(scenarioDatabase(env,{uid}),`usage/${f.member(uid)}`));
    if(usage.exists()){chargedWinners++;assert.equal(usage.data().used,1);assert.equal(outcomes[index].status,'fulfilled');}
    else assert.notEqual(parent.typing.digest,index===0?a.digest:b.digest);
  }
  assert.equal(chargedWinners,1);
  assert.equal((await coverage()).errors.length,0);
  await saveResult('concurrent-type-lock',{attempts,winningDigest:parent.typing.digest,chargedWinners,outcomes:outcomes.map(result=>result.status==='fulfilled'?{status:result.status,digest:result.value}:{status:result.status,code:result.reason.code,message:result.reason.message})});
});

test('R34 withdrawal removes zero type support and frees the 32nd digest slot',async()=>{
  await loadRules(await productionSource());
  const s=f.withdrawalScenario(),path=`templates/${s.hash}`,locked=s.seed[path].typing;
  const dissent=f.typing(undefined,'credit'),profiles=['NGN_DOT','KES_DOT','TZS_DOT','INR_DOT','USD_DOT','EUR_DOT','EUR_COMMA','GBP_DOT','ZMW_DOT','XOF_COMMA','NONE'];
  const unrelated=Object.fromEntries(['debit','credit','none'].flatMap(direction=>profiles.map(profile=>f.typing(undefined,direction,profile))).filter(plan=>plan.digest!==locked.digest&&plan.digest!==dissent.digest).map(plan=>[plan.digest,1]));
  assert.equal(Object.keys(unrelated).length,31);
  s.seed[path]={...s.seed[path],teacherCount:1024,typeSupport:{...unrelated,[locked.digest]:1}};
  delete s.seed[`${path}/teachers/${f.member(f.uidA)}`];
  s.writes[0].data={...s.writes[0].data,teacherCount:1023,typeSupport:{...unrelated}};
  s.seed[`${path}/teachers/${f.member(f.uidC)}`]=f.teacher(s.hash);
  await assertAllowed(env,s);
  const db=scenarioDatabase(env,{uid:f.uidC}),before=(await getDoc(doc(db,path))).data();
  assert.equal(Object.keys(before.typeSupport).length,31);assert.equal(Object.hasOwn(before.typeSupport,locked.digest),false);
  const target=`${path}/teachers/${f.member(f.uidC)}`;
  await submitScenario(env,{uid:f.uidC,writes:[f.write(path,{...before,typeSupport:{...before.typeSupport,[dissent.digest]:1}}),f.write(target,f.teacher(s.hash,{typeVote:dissent})),f.write(`usage/${f.member(f.uidC)}`,f.usage('type',target))]});
  const after=(await getDoc(doc(db,path))).data();
  assert.equal(Object.keys(after.typeSupport).length,32);assert.equal(after.typeSupport[dissent.digest],1);assert.deepEqual(after.typing,locked);
  assert.equal((await coverage()).errors.length,0);
});

test('R36 R53 full privileged typing purge leaves no stale descendants or quota refund',async()=>{
  await loadRules(await productionSource());
  const prior=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false}),tag=f.accountTag(prior.hash,f.uidA);
  const namespace=`readings/${prior.hash}`,parent=`templates/${prior.hash}`,markerPath=`retired/${prior.hash}`;
  const paths=[parent,`${parent}/teachers/${f.member(f.uidA)}`,`${parent}/teachers/${f.member(f.uidB)}`,namespace,prior.proposalPath,`${namespace}/proposalTags/${tag}`,prior.blindPath,prior.target];
  prior.seed[namespace]={legacy:true};prior.seed[`${namespace}/proposalTags/${tag}`]={createdAt:f.oldTime};
  prior.seed[prior.target]={...prior.reading,confirmation:{...prior.reading.confirmation,confirmedAt:f.oldTime}};
  prior.seed[`usage/${f.member(f.uidA)}`]={tagSalt:f.tagSalt,used:17,updatedAt:f.oldTime,action:'reading-propose',target:prior.proposalPath};
  prior.seed['settings/security'].writesEnabled=false;
  await resetScenario(env,prior);
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),batch=writeBatch(db);for(const path of paths)batch.delete(doc(db,path));batch.set(doc(db,markerPath),{retiredAt:serverTimestamp()});await batch.commit();
    for(const path of paths)assert.equal((await getDoc(doc(db,path))).exists(),false,path);
    assert.deepEqual(Object.keys((await getDocFromServer(doc(db,markerPath))).data()),['retiredAt']);
    assert.equal((await getDoc(doc(db,`usage/${f.member(f.uidA)}`))).data().used,17);
  });
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:true}});
  const fresh=f.commitScenario({first:true,uid:f.uidA});fresh.writes.at(-1).data.used=18;
  await submitScenario(env,fresh);
  const db=scenarioDatabase(env,{uid:f.uidA}),membership=(await getDoc(doc(db,fresh.target))).data();
  assert.equal(membership.withdrawn,false);assert.equal(membership.typeVote,null);assert.equal(membership.senderVote,null);
  assert.equal((await getDoc(doc(db,`usage/${f.member(f.uidA)}`))).data().used,18);
  assert.ok((await getDocFromServer(doc(db,markerPath))).exists());
  assert.equal((await getDocFromServer(doc(db,parent))).data().trusted,false);
  assert.equal((await coverage()).errors.length,0);
});

test('R68 R82 C3 privileged takedown bans the wrong digest and permits a two-member correct sender plan',async()=>{
  await loadRules(await productionSource());
  const wrong=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false}),uidD='synthetic-teacher-d';
  const correct=f.revealScenario({anchors:f.anchorsP,slots:f.typing().slots,tariff:false,uid:f.uidC,proposer:uidD,mutatePayload:p=>{p.steps.pop();}});
  const path=`templates/${wrong.hash}`,t=f.typing(),plan={readingDigest:wrong.digest,typingDigest:t.digest,kind:'debit',effect:'debit',feeMode:'none'},wrongPair=f.senderPair(f.senderKey,wrong.digest);
  const seed={...wrong.seed,...correct.seed};
  seed[wrong.target]={...wrong.reading,confirmation:{...wrong.reading.confirmation,confirmedAt:f.oldTime}};
  seed[path]={...f.readyTemplate(),teacherCount:4,typeSupport:{[t.digest]:4},senderSupport:{[wrongPair]:2},senderPlans:{[wrongPair]:plan}};
  seed[`usage/${f.member(f.uidA)}`]={tagSalt:f.tagSalt,used:12,updatedAt:f.oldTime,action:'reading-propose',target:wrong.proposalPath};
  seed[`usage/${f.member(f.uidB)}`]={tagSalt:f.tagSalt,used:13,updatedAt:f.oldTime,action:'reading-confirm',target:wrong.target};
  for(const uid of [f.uidA,f.uidB,f.uidC,uidD])seed[`${path}/teachers/${f.member(uid)}`]=f.teacher(wrong.hash,{typeVote:t,senderVote:[f.uidA,f.uidB].includes(uid)?{key:f.senderKey,plan:{...plan}}:null});
  seed['settings/security'].writesEnabled=false;
  await resetScenario(env,{seed});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore(),batch=writeBatch(db);
    batch.delete(doc(db,wrong.target));
    batch.set(doc(db,`readings/${wrong.hash}/banned/${wrong.digest}`),{reason:'fixture-takedown'});
    batch.set(doc(db,path),{...seed[path],teacherCount:2,typeSupport:{[t.digest]:2},senderSupport:{},senderPlans:{}});
    for(const uid of [f.uidA,f.uidB])batch.set(doc(db,`${path}/teachers/${f.member(uid)}`),{...seed[`${path}/teachers/${f.member(uid)}`],withdrawn:true,withdrawnAt:f.oldTime});
    await batch.commit();
    assert.equal((await getDoc(doc(db,wrong.target))).exists(),false);
    for(const uid of [f.uidA,f.uidB])assert.equal((await getDoc(doc(db,`${path}/teachers/${f.member(uid)}`))).data().withdrawn,true);
    assert.equal((await getDoc(doc(db,`usage/${f.member(f.uidA)}`))).data().used,12);assert.equal((await getDoc(doc(db,`usage/${f.member(f.uidB)}`))).data().used,13);
  });
  await seedDocuments(env,{'settings/security':{version:'security-a',writesEnabled:true}});
  const parent=(await getDoc(doc(scenarioDatabase(env,{uid:f.uidC}),path))).data();
  assert.equal(parent.teacherCount,2);assert.equal(parent.typeSupport[t.digest],2);assert.deepEqual(parent.senderPlans,{});
  const rejected={uid:f.uidB,writes:[f.write(path,{...parent,teacherCount:3}),f.write(`${path}/teachers/${f.member(f.uidB)}`,f.teacher(wrong.hash,{createdAt:serverTimestamp()})),f.write(`usage/${f.member(f.uidB)}`,f.usage('commit',`${path}/teachers/${f.member(f.uidB)}`,14))]};
  await assertCleanDenial('takedown-original-confirmer-cannot-rejoin',()=>submitScenario(env,rejected),['/* PAD_PARENT_UPDATE */','/* PAD_TEACHER_TYPE */','/* PAD_TEACHER_SENDER */','/* PAD_TEACHER_WITHDRAW */'],['update'],{submitted:rejected.writes.map(w=>({path:w.path,operation:'update'}))});
  await submitScenario(env,correct);
  const correctPlan={...plan,readingDigest:correct.digest},pair=f.senderPair(f.senderKey,correct.digest),target=`${path}/teachers/${f.member(f.uidC)}`;
  await submitScenario(env,{uid:f.uidC,writes:[f.write(path,{...parent,senderSupport:{[pair]:1},senderPlans:{[pair]:correctPlan}}),f.write(target,f.teacher(wrong.hash,{typeVote:t,senderVote:{key:f.senderKey,plan:correctPlan}})),f.write(`usage/${f.member(f.uidC)}`,f.usage('sender',target,2))]});
  const bound=(await getDoc(doc(scenarioDatabase(env,{uid:f.uidC}),path))).data();
  assert.equal(bound.senderPlans[pair].readingDigest,correct.digest);assert.equal(bound.senderSupport[pair],1);
  const dTarget=`${path}/teachers/${f.member(uidD)}`;
  await submitScenario(env,{uid:uidD,writes:[f.write(path,{...bound,senderSupport:{[pair]:2}}),f.write(dTarget,f.teacher(wrong.hash,{typeVote:t,senderVote:{key:f.senderKey,plan:correctPlan}})),f.write(`usage/${f.member(uidD)}`,f.usage('sender',dTarget))]});
  const dBlind=`readings/${wrong.hash}/confirmations/${f.member(uidD)}`;
  const blocked={uid:uidD,writes:[f.write(dBlind,{digest:wrong.digest,accountTag:f.accountTag(wrong.hash,uidD),createdAt:serverTimestamp()}),f.write(`usage/${f.member(uidD)}`,f.usage('reading-blind',dBlind,2))]};
  await assertCleanDenial('C3-banned-takedown-digest-cannot-get-a-fresh-blind',()=>submitScenario(env,blocked),undefined,['create','update'],{submitted:[{path:dBlind,operation:'create'},{path:`usage/${f.member(uidD)}`,operation:'update'}]});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();assert.equal((await getDoc(doc(db,wrong.target))).exists(),false);
    assert.equal((await getDoc(doc(db,path))).data().senderSupport[pair],2);
    assert.equal((await getDoc(doc(db,`usage/${f.member(uidD)}`))).data().used,1);
  });
  assert.equal((await coverage()).errors.length,0);
});
