import assert from 'node:assert/strict';
import test from 'node:test';
import { createEnvironment, assertAllowed, assertDeniedFalse, loadRules, productionSource, saveResult } from './common.mjs';
import { maximalScenarios, candidateScenario, practiceScenario, commitScenario, canonical, sha } from './fixtures.mjs';

const canaries = ['987654321012345','Ada','Lagos','+2348012345678','NGN12,500.00','XX**12','Ref:AB12'];

test('R12 R57 R74 R75 R77 R78 value-bearing fields never enter a contribution',async t=>{
  const env=await createEnvironment(),results=[];
  try {
    for(let index=0;index<maximalScenarios.length;index++) {
      const template=maximalScenarios[index];
      for(let writeIndex=0;writeIndex<template.writes.length;writeIndex++) if(template.writes[writeIndex].op!=='delete') for(const canary of canaries) await t.test(`${template.name} write ${writeIndex} value ${canary}`,async()=>{
        const s={...template,seed:{...template.seed},writes:template.writes.map(w=>({...w,data:w.data&&{...w.data}}))};
        s.name=`canary-${index}-${writeIndex}-${canaries.indexOf(canary)}`;
        s.writes[writeIndex].data.value=canary;
        await loadRules(await productionSource()+`\n// isolated-${s.name}\n`);
        await assertDeniedFalse(env,s);
        results.push({path:s.writes[writeIndex].path,canary,deniedByFalse:true});
      });
    }
    await saveResult('canary-value-field-results',{cases:results.length,results});
  } finally {await env.cleanup();}
});

test('R23 R24 R74 R77 hash-consistent literal canaries are denied',async t=>{
  const env=await createEnvironment(),results=[];
  try {
    for(const canary of canaries) for(const path of ['fallback','practice',...(/\p{N}/u.test(canary)?['production']:[])]) await t.test(`${path} literal ${canary}`,async()=>{
      const anchors=[`${path==='practice'?'Kite Practice Bank ':''}transaction debit ${canary} `,' end'];
      const s=path==='fallback'?candidateScenario({anchors,maximal:false}):path==='practice'?practiceScenario({anchors}):commitScenario({anchors});
      assert.equal(sha(canonical(anchors)),s.hash);
      s.name=`canary-literal-${path}-${canaries.indexOf(canary)}`;
      await loadRules(await productionSource()+`\n// isolated-${s.name}\n`);
      await assertDeniedFalse(env,s);
      results.push({path,canary,deniedByFalse:true});
    });
    await saveResult('canary-literal-results',{cases:results.length,results,scope:'Closed fallback/practice reject personal literals; generic production literals enforce no Unicode N. Personal-constant audits and public-word homonym veto remain local client obligations.'});
  } finally {await env.cleanup();}
});

test('Q1 disclosed privacy boundary: generic primary permits locally audited personal-looking literals',async()=>{
  const env=await createEnvironment(),results=[],source=await productionSource();
  try {
    for(const literal of ['Ada','Lagos']) {
      const s=commitScenario({anchors:[`transaction debit ${literal} `,' end']});
      s.name=`disclosed-primary-boundary-${literal}`;
      assert.equal(sha(canonical(s.writes[0].data.anchors)),s.hash);
      await loadRules(source+`\n// ${s.name}\n`);
      await assertAllowed(env,s);
      results.push({literal,hashConsistent:true,allowed:true});
    }
    await saveResult('privacy-boundary',{sourceHash:sha(source),results,scope:'SPEC primary grammar admits audited unknown literals; Rules do not prove local personal-constant or homonym vetoes, or AI egress payload privacy. This control does not establish a universal canary denial.'});
  } finally {await env.cleanup();}
});
