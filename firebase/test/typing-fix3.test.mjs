import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { doc, getDoc } from 'firebase/firestore';
import { createEnvironment, assertAllowed, coverage, denyingSubmittedOperations, outcome, resetScenario, scenarioDatabase, submitScenario } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});

function ballot(vote=f.typing(['amount','redacted','balance'])) {
  const s=f.ballotScenario();
  s.writes[1].data.typeVote=vote;
  s.writes[0].data.typeSupport={...s.seed[`templates/${s.hash}`].typeSupport,[vote.digest]:1};
  return s;
}

function candidate(vote=f.typing(['amount','redacted','balance'])) {
  const s=f.candidateScenario({anchors:['Kite Bank transaction debit ',' to ',' balance ',' end'],maximal:false});
  s.target=s.target.slice(0,s.target.lastIndexOf('/')+1)+vote.digest;
  s.writes[0].path=s.target;
  s.writes[0].data.typing=vote;
  s.writes.at(-1).data.target=s.target;
  return s;
}

async function denied(s) {
  const seed=await resetScenario(env,s),before=await coverage();
  const result=await outcome(()=>submitScenario(env,s)),after=await coverage();
  assert.equal(result.allowed,false,s.name);
  assert.equal(result.code,'permission-denied',JSON.stringify(result));
  assert.doesNotMatch(result.message,/1000 expressions|too long|service call error/i);
  assert.equal(before.errors.length,0);
  assert.equal(after.errors.length,0,JSON.stringify(after.errors));
  const submitted=s.writes.map(w=>({path:w.path,operation:w.op==='delete'?'delete':w.op==='update'||Object.hasOwn(seed,w.path)?'update':'create'}));
  assert.ok(denyingSubmittedOperations({before:before.report,after:after.report,submitted}).length,'A submitted permission must resolve to false without a matching true');
}

test('typing fix3 redacted ballot stores only a role string without values or literals',async()=>{
  const s=ballot();
  await assertAllowed(env,s);
  const stored=(await getDoc(doc(scenarioDatabase(env,s),s.target))).data().typeVote;
  assert.deepEqual(stored,f.typing(['amount','redacted','balance']));
  assert.deepEqual(Object.keys(stored).sort(),['canonical','digest','direction','moneyProfile','slots','version']);
  assert.equal(stored.slots[1],'redacted');
});

test('typing fix3 repeated redacted roles permit an ordinary strict-majority lock',async()=>{
  const s=f.ballotScenario({lock:true}),vote=f.typing(['amount','redacted','redacted']),path=`templates/${s.hash}`;
  s.seed[path].typeSupport={[vote.digest]:2};
  s.seed[s.target].typeVote=vote;
  s.seed[`${path}/teachers/${f.member(f.uidA)}`].typeVote=vote;
  s.writes[0].data.typing=vote;
  s.writes[0].data.typeSupport={[vote.digest]:2};
  await assertAllowed(env,s);
  assert.deepEqual((await getDoc(doc(scenarioDatabase(env,s),path))).data().typing,vote);
});

test('typing fix3 restricted candidate stores a value-free redacted typing',async()=>{
  const s=candidate();
  await assertAllowed(env,s);
  const stored=(await getDoc(doc(scenarioDatabase(env,s),s.target))).data();
  assert.deepEqual(stored.typing,f.typing(['amount','redacted','balance']));
  assert.equal(Object.hasOwn(stored,'value'),false);
  assert.equal(Object.hasOwn(stored,'literal'),false);
});

for(const role of ['amount','currency','counterparty','balance','date','reference','account','holderName','time','fee','availableBalance','phone','branch','other']) {
  test(`typing fix3 retains the existing ${role} role`,async()=>{
    await assertAllowed(env,ballot(f.typing(['amount',role,'balance'])));
  });
}

for(const [name,vote] of [
  ['slot with value',f.typing(['amount',{role:'redacted',value:'fictional-value'},'balance'])],
  ['slot with literal',f.typing(['amount',{role:'redacted',literal:'fictional-literal'},'balance'])],
  ['slot object without a value',f.typing(['amount',{role:'redacted'},'balance'])],
  ['typing with value',{...f.typing(['amount','redacted','balance']),value:'fictional-value'}],
  ['typing with literal',{...f.typing(['amount','redacted','balance']),literal:'fictional-literal'}],
  ['encoded role value',f.typing(['amount','redacted=fictional-value','balance'])],
  ['unknown role',f.typing(['amount','unknown','balance'])],
  ['semantic direction role',f.typing(['amount','direction','balance'])],
  ['wrong slot count',f.typing(['amount','redacted'])],
  ['wrong direction',f.typing(['amount','redacted','balance'],'other')],
  ['wrong money profile',f.typing(['amount','redacted','balance'],'debit','NGN')],
  ['wrong canonical',{...f.typing(['amount','redacted','balance']),canonical:'fictional-literal'}],
  ['wrong digest',{...f.typing(['amount','redacted','balance']),digest:f.sha('fictional-digest')}],
]) {
  for(const make of [ballot,candidate]) test(`typing fix3 ${make.name} rejects ${name}`,async()=>{
    await denied(make(vote));
  });
}

for(const field of ['value','literal']) test(`typing fix3 candidate rejects an extra ${field}`,async()=>{
  const s=candidate();
  s.writes[0].data[field]='fictional-value';
  await denied(s);
});

for(const make of [ballot,candidate]) {
  test(`typing fix3 ${make.name} remains frozen when writes are disabled`,async()=>{
    const s=make();
    s.seed['settings/security'].writesEnabled=false;
    await denied(s);
  });
  test(`typing fix3 ${make.name} retains the verified Google contributor requirement`,async()=>{
    const s=make();
    s.token.email_verified=false;
    await denied(s);
  });
}
