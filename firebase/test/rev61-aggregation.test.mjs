import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { createMockUserToken } from '@firebase/util';
import { PROJECT_ID, createEnvironment, resetScenario } from './common.mjs';
import * as f from './fixtures.mjs';

let env;
before(async()=>{env=await createEnvironment();});
after(async()=>{await env?.cleanup();});

for(const family of ['templates','confirmed','proposalTags','practice']) test(`C26 runAggregationQuery denies offsets for ${family} while omitted and zero offsets count documents`,async()=>{
  const r=f.revealScenario(),p=f.practiceScenario();
  const seed={...r.seed,...p.seed,[r.target]:{...r.reading,confirmation:{...r.reading.confirmation,confirmedAt:f.oldTime}},[p.target]:{...p.writes[0].data,createdAt:f.oldTime},[`readings/${r.hash}/proposalTags/${f.accountTag(r.hash,f.uidA)}`]:{createdAt:f.oldTime}};
  await resetScenario(env,{seed});
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8088');
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT_ID);
  const boolFilter=field=>({fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:{booleanValue:true}}});
  const [parent,collectionId,filter]=family==='templates'?['','templates',{compositeFilter:{op:'AND',filters:[boolFilter('revealed'),boolFilter('trusted')]}}]
    :family==='confirmed'?[`/readings/${r.hash}`,'confirmed',{fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'confirmed'}}}]
    :family==='proposalTags'?[`/readings/${r.hash}`,'proposalTags',null]:[`/practice/${f.sessionId}`,'templates',null];
  const token=family==='proposalTags'?f.googleTokenFor(f.uidB):{firebase:{sign_in_provider:'anonymous'}};
  for(const offset of [undefined,0,1,100000]) {
    const structuredQuery={from:[{collectionId}],...(filter?{where:filter}:{}),orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:50,...(offset===undefined?{}:{offset})};
    const response=await fetch(`http://127.0.0.1:8088/v1/projects/${PROJECT_ID}/databases/(default)/documents${parent}:runAggregationQuery`,{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${createMockUserToken({sub:'aggregation-query-reader',...token},PROJECT_ID)}`},
      body:JSON.stringify({structuredAggregationQuery:{structuredQuery,aggregations:[{alias:'total',count:{}}]}}),signal:AbortSignal.timeout(30000),
    });
    const body=await response.json(),label=`${family} offset=${offset}: ${JSON.stringify(body)}`;
    assert.equal(response.status,offset>0?403:200,label);
    if(offset>0) assert.equal(body.error.status,'PERMISSION_DENIED',label);
    else assert.ok(body.some(row=>Number(row.result?.aggregateFields?.total?.integerValue)>0),label);
  }
});
