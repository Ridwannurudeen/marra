import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { doc, setDoc, writeBatch } from 'firebase/firestore';
import { assertCleanDenial, assertDeniedFalse, captureTrace, classifyNegativeBudgetAttempt, classifyQuotaDiagnostics, completedFalseGroups, concreteTraceDenials, createEnvironment, coverage, denyingSubmittedOperations, flushTraceRing, isolateNegativeTarget, loadRules, measureBudget, measureNegativeBudget, newFalsePermissions, outcome, productionSource, repeatedFinalFalseGroup, resetScenario, saveResult, sha, sourceDeniedOperations, submitScenario } from './common.mjs';
import * as fixtures from './fixtures.mjs';

const { maximalScenarios, oldTime } = fixtures;

test('Target isolation inserts only exact disjoint companion grants and preserves production bytes', () => {
  const source = 'match /parent/{id} {\n allow update: if parent();\n}\nmatch /teacher/{id} {\n allow get: if own();\n allow update: if teacher();\n}\nmatch /usage/{uid} {\n allow create: if usage();\n}\nmatch /{document=**} { allow read, write: if false; }';
  const target = { path: 'parent/a', operation: 'update' }, teacher = { path: 'teacher/a', operation: 'update' }, usage = { path: 'usage/user-a', operation: 'create' };
  const isolated = isolateNegativeTarget(source, [target, teacher, usage], target);
  assert.equal(isolated.grants.length, 2);
  let restored = isolated.source;
  for (const grant of isolated.grants) {
    assert.equal(grant.targetPatternOverlap, false);
    assert.equal(grant.exactPath, grant.path);
    assert.equal(grant.verbs.length, 1);
    restored = restored.replace(grant.text, '');
  }
  assert.equal(restored, source);
  assert.equal(isolated.productionHash, sha(source));
  assert.equal(isolated.instrumentedHash, sha(isolated.source));
  assert.ok(isolated.source.indexOf("allow update: if id == 'a'") < isolated.source.indexOf('allow get: if own()'));
  assert.equal(isolateNegativeTarget(source, [target], target).source, source);
  assert.throws(() => isolateNegativeTarget(source, [target, target], target), /Duplicate/);
  assert.throws(() => isolateNegativeTarget(source, [target, { path: 'parent/b', operation: 'update' }], target), /overlap/);
  assert.throws(() => isolateNegativeTarget(source, [target, { path: 'unknown/a', operation: 'create' }], target), /matching business/);
  assert.throws(() => isolateNegativeTarget(source, [target, { path: "teacher/a'", operation: 'update' }], target), /Unsafe/);
  assert.throws(() => isolateNegativeTarget(source, [target, teacher], { path: 'parent/missing', operation: 'update' }), /Target/);
});

test('Negative budget boundaries require the actual unique target evaluation', () => {
  const source = 'match /parent/{id} { allow update: if first(); }\nmatch /parent/{id} { allow update: if last(); }\nmatch /teacher/{id} { allow create: if teacher(); }\nmatch /{document=**} { allow read, write: if false; }';
  const before = { rules: { files: [{ content: source }] }, report: [] };
  const node = (text, boolean) => ({ sourcePosition: { currentOffset: source.indexOf(text) }, values: [{ value: { boolValue: boolean }, count: 1 }] });
  const after = { ...before, report: [node('first()', false), node('last()', false)] };
  const target = { path: 'parent/a', operation: 'update' };
  const submitted = [target, { path: 'teacher/a', operation: 'create' }];
  const preflight = "evaluation error at L1:1 for 'update' @ L1, false for 'update' @ L2, false for 'update' @ L4";
  const finalFalse = "false for 'update' @ L1, false for 'update' @ L2, false for 'update' @ L4";
  const quota = line => `Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached. for 'update' @ L${line}`;
  const finalQuota = [1,2,4].map(quota).join(', ');
  const classify = (message, report = after, paths = submitted) => classifyNegativeBudgetAttempt({ before, after: report, submitted: paths, target, result: { allowed: false, code: 'permission-denied', message } });
  assert.equal(classify(preflight + ', ' + finalFalse).kind, 'false');
  assert.equal(classify(preflight + ', ' + finalQuota, { ...after, report: [] }).kind, 'quota');
  assert.equal(classify(finalQuota, { ...after, report: [] }).kind, 'unproved', 'A preflight-only quota is not a measured final boundary');
  assert.equal(classify(preflight + ', ' + finalFalse, { ...after, report: [node('first()', false)] }).kind, 'unproved', 'Every target permission must complete false');
  assert.equal(classify(preflight + ', ' + finalFalse, { ...after, report: [...after.report, node('first()', true)] }).kind, 'unproved');
  assert.equal(classify(preflight + ', ' + finalQuota, after, [...submitted, { path: 'parent/b', operation: 'create' }]).kind, 'unproved');
  assert.equal(classify(preflight + ', ' + finalQuota, after, [...submitted, target]).kind, 'unproved');
  assert.equal(classify(preflight + ', ' + finalFalse + ', unknown').kind, 'unproved');
  assert.equal(classify(preflight + ', ' + finalFalse, { ...after, rules: { files: [{ content: source + ' ' }] } }).kind, 'unproved');
  assert.equal(classify(preflight + ', ' + finalFalse, { ...after, causeMessage: 'real evaluation error' }).kind, 'unproved');
});

test('Complete diagnostic groups need every whole permission false and unique hypothetical attribution', () => {
  const source = 'match /parent/{id} { allow update: if parent(); }\nmatch /teacher/{id} { allow create: if createTeacher(); }\nmatch /teacher/{id} { allow update: if first(); }\nmatch /teacher/{id} { allow update: if second(); }\nmatch /{document=**} { allow read, write: if false; }';
  const node = (text, boolean) => ({ sourcePosition: { currentOffset: source.indexOf(text) }, values: [{ value: { boolValue: boolean }, count: 1 }] });
  const before = { rules: { files: [{ content: source }] }, report: [] };
  const after = { ...before, report: [node('createTeacher()', false), node('first()', false), node('second()', false)] };
  const submitted = [{ path: 'parent/a', operation: 'update' }, { path: 'teacher/a', operation: 'update' }];
  const message = "false for 'create' @ L2, false for 'create' @ L5, false for 'update' @ L3, false for 'update' @ L4, false for 'update' @ L5";
  const proof = (text = message, report = after, paths = submitted) => completedFalseGroups({ message: text, before, after: report, submitted: paths });
  assert.equal(proof().length, 1);
  assert.equal(proof(message.slice(message.indexOf("false for 'update'"))).length, 0, 'One false hypothetical verb cannot prove an upsert denied');
  assert.equal(proof(message + ", false for 'update' @ L1, false for 'update' @ L5").length, 0, 'The conclusive pair must be terminal');
  assert.equal(proof(message, { ...after, report: [node('first()', false), node('second()', false)] }).length, 0, 'Both hypothetical verbs require false roots');
  assert.equal(proof(message, { ...after, report: [node('first()', false)] }).length, 0, 'Every applicable permission requires a fresh false');
  assert.equal(proof(message, { ...after, report: [...after.report, node('second()', true)] }).length, 0, 'Formatter hides true: any fresh true invalidates the group');
  assert.equal(completedFalseGroups({ message, before: after, after, submitted }).length, 0, 'Historical false counts do not prove this operation');
  assert.equal(proof("false for 'update' @ L1, " + message).length, 0, 'An unclosed previous evaluation must not bleed into the pair');
  assert.equal(proof("false for 'update' @ L1, false for 'update' @ L5, " + message).length, 1, 'Earlier complete evaluations do not invalidate a terminal pair');
  assert.equal(proof(message, { ...after, report: [node('first()', false), node('second()', false)] }, [...submitted, { path: 'teacher/b', operation: 'create' }]).length, 0, 'A hypothetical update of another submitted create has the same signature');
  assert.equal(proof(message, after, [...submitted, submitted[1]]).length, 0);
  assert.equal(proof(message.replace("'update'", "'create'")).length, 0, 'Mixed verbs cannot form one evaluation');
  assert.equal(proof(message.replace("false for 'update' @ L4, ", '')).length, 0, 'Incomplete group cannot prove an operation');
  assert.equal(proof(message.replace("@ L3, false for 'update' @ L4", "@ L4, false for 'update' @ L3")).length, 0, 'Permission order must match source');
  assert.equal(proof(message + ', unknown diagnostic').length, 0);
  assert.equal(proof(message.replace("false for 'update' @ L4", "evaluation error at L4:1 for 'update' @ L4")).length, 0);
  assert.equal(proof(message.replace('false for', 'Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached. for')).length, 0);
  assert.equal(proof(message, { ...after, rules: { files: [{ content: source + ' ' }] } }).length, 0);
  const quota = line => `Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached. for 'update' @ L${line}`;
  const earlierQuota = quota(1) + ', ' + quota(5) + ', ' + message;
  assert.equal(classifyQuotaDiagnostics({ message: earlierQuota, before, after, submitted }).accepted, true, 'A conclusive terminal pair proves earlier quota diagnostics are phase-one discovery');
  assert.equal(classifyQuotaDiagnostics({ message: earlierQuota, before, after: { ...after, report: [...after.report, node('second()', true)] }, submitted }).accepted, false);
});

test('Repeated terminal groups prove final false only for one exact actual path and verb', () => {
  const source = 'match /teacher/{id} { allow create: if createTeacher(); }\nmatch /teacher/{id} { allow update: if updateTeacher(); }\nmatch /{document=**} { allow read, write: if false; }';
  const before = { rules: { files: [{ content: source }] }, report: [] };
  const node = (text, boolean) => ({ sourcePosition: { currentOffset: source.indexOf(text) }, values: [{ value: { boolValue: boolean }, count: 1 }] });
  const after = { ...before, report: [node('createTeacher()', false)] };
  const submitted = [{ path: 'teacher/a', operation: 'create' }];
  const first = "evaluation error at L1:1 for 'create' @ L1, false for 'create' @ L3";
  const last = "false for 'create' @ L1, false for 'create' @ L3";
  const message = first + ', ' + last;
  const proof = (text = message, report = after, paths = submitted) => repeatedFinalFalseGroup({ message: text, before, after: report, submitted: paths });
  assert.equal(proof().length, 1);
  assert.equal(proof(last).length, 0, 'A lone discovery evaluation is not final');
  assert.equal(proof(message, { ...after, report: [] }).length, 0);
  assert.equal(proof(message, { ...after, report: [...after.report, node('createTeacher()', true)] }).length, 0);
  assert.equal(proof(message, after, [{ path: 'teacher/a', operation: 'update' }]).length, 0, 'The terminal verb must be actual');
  assert.equal(proof(message, after, [...submitted, { path: 'teacher/b', operation: 'update' }]).length, 0, 'Hypothetical sibling creates are ambiguous');
  assert.equal(proof(message, after, [...submitted, ...submitted]).length, 0);
  assert.equal(proof(message + ', unknown').length, 0);
  assert.equal(proof(message.replace(last, first)).length, 0, 'An actual final error is never a false denial');
  assert.equal(proof(first + ', ' + first + ', ' + last).length, 0, 'An error in a repeated evaluation cannot be excused by a later false');
  const expanded = 'match /teacher/{id} { allow create: if createTeacher(); }\nmatch /teacher/{id} { allow create: if laterTeacher(); }\nmatch /teacher/{id} { allow update: if updateTeacher(); }\nmatch /{document=**} { allow read, write: if false; }';
  const expandedBefore = { ...before, rules: { files: [{ content: expanded }] } };
  const expandedAfter = { ...expandedBefore, report: [{ sourcePosition: { currentOffset: expanded.indexOf('createTeacher()') }, values: [{ value: { boolValue: false }, count: 1 }] }, { sourcePosition: { currentOffset: expanded.indexOf('laterTeacher()') }, values: [{ value: { boolValue: false }, count: 1 }] }] };
  const partialThenError = "false for 'create' @ L1, false for 'create' @ L4, false for 'update' @ L4, evaluation error at L1:1 for 'create' @ L1, false for 'create' @ L2, false for 'create' @ L4, false for 'update' @ L4";
  assert.equal(repeatedFinalFalseGroup({ message: partialThenError, before: expandedBefore, after: expandedAfter, submitted: [...submitted, { path: 'immutable/a', operation: 'update' }] }).length, 0, 'A partial successful preflight must prevent excusing a later full error');
  assert.equal(proof(message + ", false for 'update' @ L2").length, 0, 'Unfinished later callbacks invalidate terminal proof');
  const literal = "false for 'update' @ L3";
  assert.equal(proof(literal + ', ' + literal, after, [{ path: 'immutable/a', operation: 'update' }]).length, 1, 'An exact source literal false has no runtime root');
});

test('Quota classification requires the same unambiguous final submitted permission', () => {
  const source = 'match /business/{id} { allow create: if business() /* PAD_CANDIDATE */; }\nmatch /usage/{uid} { allow create: if usage() /* PAD_USAGE_CREATE */; }\nmatch /business/{id} { allow update: if update(); }';
  const node = (text, value) => ({ sourcePosition: { currentOffset: source.indexOf(text) }, values: [{ value, count: 1 }] });
  const before = { rules: { files: [{ content: source }] }, report: [] };
  const after = { ...before, report: [node('business()', { boolValue: false }), node('usage()', { boolValue: false })] };
  const message = (verb, line) => `Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached. for '${verb}' @ L${line}`;
  const submitted = [{ path: 'business/a', operation: 'create' }];
  const classify = (text, report = after, paths = submitted) => classifyQuotaDiagnostics({ message: text, before, after: report, submitted: paths });
  assert.equal(classify(message('update', 3)).accepted, true, 'Wrong verb is provisional');
  assert.equal(classify(message('create', 2)).accepted, true, 'A different path is inapplicable');
  assert.equal(classify(message('create', 1)).accepted, true, 'Same whole permission has final false');
  assert.equal(classify(message('create', 1), { ...after, report: [node('usage()', { boolValue: false })] }).accepted, false, 'Unrelated false cannot excuse a quota');
  assert.equal(classify(message('create', 1), { ...after, report: [node('business()', { undefined: {} })] }).accepted, false, 'Undefined final permission remains an error');
  assert.equal(classify(message('create', 1), after, [...submitted, { path: 'business/b', operation: 'create' }]).accepted, false, 'Aggregate counts cannot identify multiple paths');
  assert.equal(classify(message('create', 1), after, [...submitted, ...submitted]).accepted, false, 'Repeated mutations of the same path remain ambiguous');
  const withCatchall = { ...after, rules: { files: [{ content: source + '\nmatch /{document=**} { allow read, write: if false; }' }] } };
  const catchallBefore = { ...before, rules: withCatchall.rules };
  assert.equal(classifyQuotaDiagnostics({ message: "false for 'create' @ L1, " + message('create', 4), before: catchallBefore, after: withCatchall, submitted }).accepted, true);
  assert.equal(classifyQuotaDiagnostics({ message: message('create', 1) + ', ' + message('create', 4), before: catchallBefore, after: { ...withCatchall, report: [] }, submitted }).accepted, false, 'Literal catchall cannot excuse a business quota');
  const finalQuotaAfterFalse = "false for 'create' @ L1, false for 'create' @ L4, " + message('create', 1) + ', ' + message('create', 4);
  assert.equal(classifyQuotaDiagnostics({ message: finalQuotaAfterFalse, before: catchallBefore, after: withCatchall, submitted }).accepted, false, 'A preflight false cannot excuse a repeated actual quota');
  const finalGenericAfterFalse = "false for 'create' @ L1, false for 'create' @ L4, " + message('update', 3) + ', ' + message('update', 4) + ", evaluation error at L1:1 for 'create' @ L1, false for 'create' @ L4";
  assert.equal(classifyQuotaDiagnostics({ message: finalGenericAfterFalse, before: catchallBefore, after: withCatchall, submitted }).accepted, false, 'Wrong-verb quota cannot conceal a repeated generic actual error');
  assert.equal(classifyQuotaDiagnostics({ message: finalQuotaAfterFalse, before: catchallBefore, after: withCatchall, submitted: [...submitted, { path: 'business/b', operation: 'update' }] }).accepted, false, 'Actual error attribution cannot borrow from a hypothetical sibling path');
  assert.equal(classifyQuotaDiagnostics({ message: message('create', 1) + ', ' + message('create', 4) + ', unknown formatter token', before: catchallBefore, after: withCatchall, submitted }).accepted, false, 'Unknown formatter syntax cannot bypass complete-group validation');
});

test('Coverage proof counts final permissions and excludes intermediate/provisional operations', () => {
  const source = 'allow create: if guard() && candidate() /* PAD_CANDIDATE */;\nallow create: if usage() /* PAD_USAGE_CREATE */;';
  const candidateOffset = source.indexOf('guard()');
  const usageOffset = source.indexOf('usage()');
  const node = (offset, count, children = []) => ({ sourcePosition: { currentOffset: offset }, values: [{ value: { boolValue: false }, count }], children });
  const before = { rules: { files: [{ content: source }] }, report: [node(candidateOffset, 1), node(usageOffset, 1)] };
  const after = { ...before, report: [node(candidateOffset, 2, [node(candidateOffset + 11, 100)]), node(usageOffset, 2)] };
  assert.equal(newFalsePermissions(before, after, { operations: ['create'], markers: ['PAD_CANDIDATE'] }).length, 1);
  assert.equal(newFalsePermissions(before, after, { operations: ['update'], markers: ['PAD_USAGE_CREATE'] }).length, 0);
  assert.equal(newFalsePermissions(before, { ...after, report: [node(candidateOffset, 1, [node(candidateOffset + 11, 100)])] }, { operations: ['create'], markers: ['PAD_CANDIDATE'] }).length, 0);
});

test('Earlier grants excuse only unused alternatives and cannot impersonate a denial', () => {
  const source = 'match /business/{id} { allow create: if grant(); }\nmatch /business/{id} { allow create: if later(); }\nmatch /usage/{uid} { allow create: if debit(); }';
  const node = (text, boolean) => ({ sourcePosition: { currentOffset: source.indexOf(text) }, values: [{ value: { boolValue: boolean }, count: 1 }] });
  const before = { rules: { files: [{ content: source }] }, report: [] };
  const after = { ...before, report: [node('grant()', true), node('later()', false), node('debit()', false)] };
  const submitted = [{ path: 'business/a', operation: 'create' }, { path: 'usage/u', operation: 'create' }];
  const message = "Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached. for 'create' @ L2";
  const classify = (report, paths = submitted) => classifyQuotaDiagnostics({ message, before, after: report, submitted: paths });
  const undefinedLater = { ...after, report: [node('grant()', true), node('debit()', false)] };
  assert.equal(classify(undefinedLater).accepted, true);
  assert.deepEqual(denyingSubmittedOperations({ before, after, submitted }), [submitted[1]], 'An authorized companion has no denial proof');
  assert.equal(denyingSubmittedOperations({ before, after: { ...after, report: [node('grant()', true), node('later()', false)] }, submitted }).length, 0, 'True-only requests have no denying operation');
  assert.equal(classify({ ...after, report: [node('debit()', true)] }).accepted, false, 'Unrelated true cannot excuse a quota');
  assert.equal(classify(undefinedLater, [...submitted, submitted[0]]).accepted, false, 'Repeated mutation remains ambiguous');
  for (const replacement of ['match /elsewhere/{id} { allow create: if grant(); }', 'match /business/{id} { allow update: if grant(); }']) {
    const changed = replacement + source.slice(source.indexOf('\n'));
    const report = { ...undefinedLater, rules: { files: [{ content: changed }] }, report: [{ sourcePosition: { currentOffset: changed.indexOf('grant()') }, values: [{ value: { boolValue: true }, count: 1 }] }] };
    assert.equal(classifyQuotaDiagnostics({ message, before: { ...before, rules: report.rules }, after: report, submitted }).accepted, false, 'Grant must match both path and verb');
  }
});

test('Mixed batches need exact source proof for an unmatched submitted path', () => {
  const source = 'match /business/{id} { allow create: if guard(); }\nmatch /usage/{uid} { allow create: if charge(); }\nmatch /{document=**} { allow read, write: if false; }';
  const unknown = { path: 'legacy/item', operation: 'create' };
  assert.deepEqual(sourceDeniedOperations(source, [unknown, { path: 'usage/u', operation: 'create' }]), [unknown]);
  assert.equal(sourceDeniedOperations(source, [{ path: 'business/a', operation: 'create' }]).length, 0, 'Matched business permission requires runtime proof');
  assert.equal(sourceDeniedOperations(source.replace('if false;', 'if guard();'), [unknown]).length, 0, 'A dynamic default cannot supply literal proof');
  assert.equal(sourceDeniedOperations(source.split('\n').slice(0, 2).join('\n'), [unknown]).length, 0, 'Missing explicit false catchall supplies no proof');
  assert.equal(sourceDeniedOperations(source, [unknown, unknown]).length, 0, 'Repeated mutations remain ambiguous');
  assert.equal(sourceDeniedOperations(source.replace('allow create: if guard()', 'allow write: if guard()'), [{ path: 'business/a', operation: 'delete' }]).length, 0, 'Broad write permission remains applicable');
});

test('Per-document trace proof rejects discovery, errors and ambiguous contexts', () => {
  const source = 'exact loaded source';
  const submitted = [{ path: 'business/a', operation: 'create' }];
  const record = { rules: source, requestId: 'isolated', outcome: 'deny', rulesContext: { resource: { nullValue: null }, request: { mapValue: { fields: {
    path: { pathValue: { segments: 'databases/(default)/documents/business/a'.split('/').map(simple => ({ simple })) } }, method: { stringValue: 'create' }, resource: { mapValue: {} }, time: { timestampValue: '2026-11-21T00:00:00Z' }, auth: { mapValue: { fields: { uid: { stringValue: 'actor' }, token: { mapValue: { fields: { aud: { stringValue: 'demo-marra-rules' } } } } } } },
  } } } } };
  const proof = records => concreteTraceDenials({ records, source, submitted, uid: 'actor' });
  assert.equal(proof([record]).length, 1);
  assert.equal(proof([{ ...record, outcome: 'allow' }]).length, 0);
  assert.throws(() => proof([{ ...record, outcome: 'error' }]), /error outcome/);
  assert.throws(() => proof([{ ...record, rules: 'another source' }]), /source differs/);
  assert.throws(() => proof([{ ...record, rulesContext: { ...record.rulesContext, resource: { undefined: {} } } }]), /No concrete/);
  assert.throws(() => concreteTraceDenials({ records: [record], source, submitted: [...submitted, ...submitted], uid: 'actor' }), /Duplicate/);
  for (const [field, value] of [['method', { stringValue: 'update' }], ['resource', { undefined: {} }], ['path', { pathValue: { segments: 'databases/other/documents/business/a'.split('/').map(simple => ({ simple })) } }]]) {
    const changed = structuredClone(record);
    changed.rulesContext.request.mapValue.fields[field] = value;
    assert.throws(() => proof([changed]), /No concrete/);
  }
  const otherTime = structuredClone(record);
  otherTime.rulesContext.request.mapValue.fields.time.timestampValue = '2026-11-21T00:00:01Z';
  assert.throws(() => proof([record, otherTime]), /multiple request times/);
  const otherProject = structuredClone(record);
  otherProject.rulesContext.request.mapValue.fields.auth.mapValue.fields.token.mapValue.fields.aud.stringValue = 'demo-other';
  assert.throws(() => proof([otherProject]));
});

test('Maximal production requests retain isolated traces before intentional quota probes', { timeout: 600000 }, async () => {
  const source = await productionSource();
  const env = await createEnvironment(source);
  const summaries = [];
  try {
    for (const [index, scenario] of [...maximalScenarios, ...fixtures.maximalReadScenarios].entries()) {
      await loadRules(source + `\n// isolated request ${index}\n`);
      await resetScenario(env, scenario);
      await flushTraceRing(env);
      const label = `request-${index}-${scenario.name}`.replace(/[^a-zA-Z0-9_-]/g, '-');
      const trace = await captureTrace(label, () => submitScenario(env, scenario));
      summaries.push({ label, available: trace.available, records: trace.records.length, possiblyTruncated: trace.records.length === 50 });
    }
    await saveResult('isolated-request-traces-summary', { method: '50 safe production settings/security server gets evict the emulator request ring before each isolated interval; all baselines precede intentional quota probes', summaries });
  } finally { await loadRules(source); await env.cleanup(); }
});

test('Installed emulator calibrates appended padding and detects real coverage errors', async () => {
  const original = await productionSource();
  const env = await createEnvironment(original);
  const db = env.authenticatedContext('padding-calibration').firestore();
  const wrap = body => `rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { ${body} } }`;
  const pad = k => `[${Array(k).fill("'x'").join(',')}].size() == ${k}`;
  const observations = [];
  try {
    for (const [k, count, expected] of [[996, 1, true], [997, 1, false], [996, 2, true]]) {
      await loadRules(wrap(`match /calibration/{id} { allow create: if ${pad(k)}; }`));
      const batch = writeBatch(db);
      for (let index = 0; index < count; index++) batch.set(doc(db, `calibration/pad-${k}-${count}-${index}`), { calibration: true });
      const result = await outcome(() => batch.commit());
      assert.equal(result.allowed, expected, JSON.stringify(result));
      if (!expected) assert.match(result.message, /1000 expressions/);
      const snapshot = await coverage(`calibration-${k}-${count}`);
      if (expected) assert.equal(snapshot.errors.length, 0);
      observations.push({ k, count, units: k + 4, ...result });
    }
    for (const [k, expected] of [[993, true], [994, false]]) {
      await loadRules(wrap(`match /calibration/{id} { allow create: if true && ${pad(k)}; }`));
      const result = await outcome(() => setDoc(doc(db, `calibration/appended-${k}`), { calibration: true }));
      assert.equal(result.allowed, expected, JSON.stringify(result));
      if (!expected) assert.match(result.message, /1000 expressions/);
      observations.push({ k, appended: true, baselineUnits: 1, units: k + 7, ...result });
    }
    for (const [k, expectedQuota] of [[993, false], [994, true]]) {
      await loadRules(wrap(`match /calibration/{id} { allow create: if ${pad(k)} && false; }`));
      const result = await outcome(() => setDoc(doc(db, `calibration/negative-prefix-${k}`), { calibration: true }));
      assert.equal(result.allowed, false);
      assert.equal(result.code, 'permission-denied');
      assert.equal(/1000 expressions/.test(result.message), expectedQuota, 'TRUE prefix padding must cross the calibrated1000-unit boundary while preserving false');
      const snapshot = await coverage(`calibration-negative-prefix-${k}`);
      assert.equal(snapshot.errors.length, 0);
      observations.push({ k, prefix: true, outcome: 'false', baselineUnits: 1, units: k + 7, quota: expectedQuota, ...result });
    }
    await loadRules(wrap('match /calibration/{id} { allow create: if request.resource.data.text.matches(request.resource.data.pattern); }'));
    const result = await outcome(() => setDoc(doc(db, 'calibration/error-detector'), { text: 'zz', pattern: Array(1024).fill('abc').join('|') + '|d' }));
    assert.equal(result.allowed, false);
    assert.ok((await coverage('calibration-error-detector')).errors.some(error => /Regular expression too long/.test(error.message)), 'Coverage error detector must identify an intentional real evaluation error');
    await saveResult('padding-calibration', { standaloneOverhead: 4, appendedOverhead: 6, prefixOverhead: 6, observations });
  } finally { await loadRules(original); await env.cleanup(); }
});

test('Provisional quota diagnostics cannot conceal a final production quota failure', async () => {
  const source = await productionSource();
  const env = await createEnvironment(source);
  try {
    const missingSecurity = fixtures.commitScenario({ first: true });
    missingSecurity.name = 'classifier-R05-absent';
    delete missingSecurity.seed['settings/security'];
    await assertDeniedFalse(env, missingSecurity);
    const malformedAnchor = fixtures.commitScenario();
    malformedAnchor.name = 'classifier-R20-non-list';
    malformedAnchor.writes[0].data.anchors = 'debit';
    await assertDeniedFalse(env, malformedAnchor);
    const invalidSlots = fixtures.ballotScenario({ maximal: true });
    invalidSlots.name = 'classifier-R32-terminal-upsert-denial';
    const prior = invalidSlots.writes[1].data.typeVote;
    const slots = [...prior.slots];
    slots[8] = 'direction';
    const vote = fixtures.typing(slots, prior.direction, prior.moneyProfile);
    invalidSlots.writes[1].data.typeVote = vote;
    invalidSlots.writes[0].data.typeSupport = { ...invalidSlots.seed[`templates/${invalidSlots.hash}`].typeSupport, [vote.digest]: 1 };
    await assertDeniedFalse(env, invalidSlots);
    const invalidTyping = fixtures.commitScenario({ later: true });
    invalidTyping.name = 'classifier-R36-final-teacher-denial';
    const parent = invalidTyping.seed[`templates/${invalidTyping.hash}`];
    parent.typeSupport = { [parent.typing.digest]: 1 };
    invalidTyping.writes[0].data.typeSupport = { ...parent.typeSupport };
    invalidTyping.writes[0].data.typing = null;
    await assertDeniedFalse(env, invalidTyping);
    const invalidConfirmed = fixtures.withdrawalScenario();
    invalidConfirmed.name = 'classifier-R44-final-immutable-denial';
    const confirmedPath = Object.keys(invalidConfirmed.seed).find(path => /^readings\/[^/]+\/confirmed\//.test(path));
    const confirmed = invalidConfirmed.seed[confirmedPath];
    invalidConfirmed.writes.push(fixtures.write(confirmedPath, { ...confirmed, payload: { ...confirmed.payload, kind: 'unknown' } }));
    await assertDeniedFalse(env, invalidConfirmed);
    const maximalSecond = maximalScenarios.find(scenario => scenario.name === 'second-commit');
    const invalidUsage = { ...maximalSecond, writes: maximalSecond.writes.map(write => ({ ...write, data: { ...write.data } })) };
    invalidUsage.name = 'classifier-authorized-companion-invalid-usage';
    invalidUsage.writes.at(-1).data.value = '987654321012345';
    await assertDeniedFalse(env, invalidUsage);
    const legacy = fixtures.commitmentScenario();
    legacy.name = 'classifier-R54-unmatched-with-usage';
    legacy.writes[0].path = `readings/${fixtures.hashP}`;
    await assertDeniedFalse(env, legacy);
    const reading = maximalScenarios.find(scenario => scenario.name === 'reading-debit-tariff');
    assert.ok(reading);
    await loadRules(source.replace('/* PAD_CONFIRMED_CREATE */', `&& [${Array(1000).fill("'x'").join(',')}].size() == 1000 /* PAD_CONFIRMED_CREATE */`));
    await resetScenario(env, reading);
    await assert.rejects(() => assertCleanDenial('mutant-classifier-final-quota', () => submitScenario(env, reading), ['PAD_CONFIRMED_CREATE'], ['create'], { submitted: reading.writes.map(write => ({ path: write.path, operation: 'create' })) }), /no new final false|aggregate coverage ambiguous|repeated or ambiguously attributed actual error/);
    const beforeQuota = await coverage('mutant-classifier-final-quota-counter-before');
    const quotaResult = await outcome(() => submitScenario(env, reading));
    const afterQuota = await coverage('mutant-classifier-final-quota-counter');
    assert.equal(quotaResult.allowed, false);
    assert.match(quotaResult.message, /1000 expressions/);
    assert.equal(afterQuota.errors.length, 0);
    const synthetic = structuredClone(afterQuota.report);
    const loaded = synthetic.rules.files[0].content;
    const root = synthetic.report.find(node => {
      const start = loaded.lastIndexOf('allow ', node.sourcePosition.currentOffset);
      return start >= 0 && loaded.slice(start, loaded.indexOf(';', start)).includes('/* PAD_CONFIRMED_CREATE */');
    });
    assert.ok(root, 'Real quota control must expose the whole confirmed permission root');
    const observedValues = structuredClone(root.values ?? []);
    root.values ??= [];
    const previous = beforeQuota.report.report.find(node => node.sourcePosition.currentOffset === root.sourcePosition.currentOffset);
    const count = (previous?.values?.find(entry => entry.value.boolValue === false)?.count ?? 0) + 1;
    const falseValue = root.values.find(entry => entry.value.boolValue === false);
    if (falseValue) falseValue.count = count;
    else root.values.push({ value: { boolValue: false }, count });
    const submitted = reading.writes.map(write => ({ path: write.path, operation: 'create' }));
    const observedProof = classifyQuotaDiagnostics({ message: quotaResult.message, before: beforeQuota.report, after: afterQuota.report, submitted });
    const adversarialProof = classifyQuotaDiagnostics({ message: quotaResult.message, before: beforeQuota.report, after: synthetic, submitted });
    assert.equal(observedProof.accepted, false);
    assert.equal(adversarialProof.accepted, false, 'A synthetic fresh same-root FALSE must never excuse a real final quota');
    await saveResult('mutant-classifier-final-quota-adversarial-counter', { proof: 'Real SDK quota sequence replayed with an explicitly synthetic fresh whole-root FALSE counter; the emulator did not emit this added FALSE', syntheticFreshFalse: true, observedValues, rootOffset: root.sourcePosition.currentOffset, sourceHash: sha(loaded), result: quotaResult, observedProof, adversarialProof });
  } finally { await loadRules(source); await env.cleanup(); }
});

test('Every maximal production evaluation stays within the calibrated 800-unit margin', { timeout: 3600000 }, async () => {
  const source = await productionSource();
  const env = await createEnvironment(source);
  const results = [];
  const requests = [];
  try {
    assert.ok(maximalScenarios.length > 0);
    assert.ok(fixtures.maximalReadScenarios?.length, 'Missing maximal allowed read/get/list scenarios');
    const preRevealWithdrawal = maximalScenarios.find(scenario => scenario.name === 'pre-reveal-withdrawal');
    assert.ok(preRevealWithdrawal, 'Missing count 1-to-0 pre-reveal withdrawal profile');
    assert.deepEqual(preRevealWithdrawal.seed[`templates/${preRevealWithdrawal.hash}`], { revealed: false, teacherCount: 1, trusted: false });
    assert.deepEqual(preRevealWithdrawal.writes[0].data, { revealed: false, teacherCount: 0, trusted: false });
    assert.equal(preRevealWithdrawal.seed[preRevealWithdrawal.target].source, 'listener');
    assert.equal(preRevealWithdrawal.seed[`usage/${fixtures.member(preRevealWithdrawal.uid)}`].used, 256);
    assert.ok(preRevealWithdrawal.writes.every(write => !write.path.startsWith('usage/')), 'Withdrawal is uncharged');
    const zeroCountCommit = maximalScenarios.find(scenario => scenario.name === 'zero-count-commit');
    assert.ok(zeroCountCommit, 'Missing count 0-to-1 fresh-listener commit profile');
    assert.deepEqual(zeroCountCommit.seed[`templates/${zeroCountCommit.hash}`], preRevealWithdrawal.writes[0].data);
    assert.deepEqual(zeroCountCommit.writes[0].data, { revealed: false, teacherCount: 1, trusted: false });
    assert.notEqual(zeroCountCommit.uid, preRevealWithdrawal.uid);
    assert.equal(zeroCountCommit.seed[`templates/${zeroCountCommit.hash}/teachers/${fixtures.member(preRevealWithdrawal.uid)}`].withdrawn, true);
    assert.equal(Object.hasOwn(zeroCountCommit.seed, zeroCountCommit.target), false);
    assert.equal(zeroCountCommit.writes[1].data.source, 'listener');
    assert.equal(zeroCountCommit.seed[`usage/${fixtures.member(zeroCountCommit.uid)}`].used, 255);
    assert.equal(zeroCountCommit.writes.at(-1).data.used, 256);
    const existingSender = maximalScenarios.find(scenario => scenario.name === 'sender-ballot-existing');
    assert.ok(existingSender, 'Missing second listener support for an existing identical sender plan');
    const senderBefore = existingSender.seed[`templates/${existingSender.hash}`], senderAfter = existingSender.writes[0].data, vote = existingSender.writes[1].data.senderVote;
    assert.equal(senderBefore.teacherCount, 1024);
    assert.equal(senderBefore.anchors.length, 16);
    assert.equal(senderBefore.typing.slots.length, 15);
    assert.equal(Object.keys(senderBefore.typeSupport).length, 32);
    assert.equal(Object.keys(senderBefore.senderSupport).length, 32);
    assert.equal(Object.keys(senderBefore.senderPlans).length, 32);
    const pair = fixtures.senderPair(vote.key, vote.plan.readingDigest);
    assert.equal(senderBefore.senderSupport[pair], 1);
    assert.equal(senderAfter.senderSupport[pair], 2);
    assert.deepEqual(senderBefore.senderPlans[pair], vote.plan);
    assert.deepEqual(senderAfter.senderPlans, senderBefore.senderPlans);
    assert.deepEqual(existingSender.seed[`templates/${existingSender.hash}/teachers/${fixtures.member(fixtures.uidA)}`].senderVote, vote);
    assert.equal(existingSender.seed[existingSender.target].senderVote, null);
    assert.equal(existingSender.seed[existingSender.target].source, 'listener');
    for (const usageExists of [false, true]) {
      const retirement = maximalScenarios.find(scenario => scenario.name === `retirement-usage-${usageExists ? 'existing' : 'absent'}`);
      assert.ok(retirement, 'Missing quorum-dropping withdrawal budget');
      const before = retirement.seed[`templates/${retirement.hash}`], after = retirement.writes[0].data;
      assert.deepEqual([before.teacherCount, before.trusted, after.teacherCount, after.trusted], [2, true, 1, false]);
      for (const parent of [before, after]) for (const field of ['typeSupport', 'senderSupport', 'senderPlans']) assert.equal(Object.keys(parent[field]).length, 32, 'Privileged stress seed covers full maps; it is not a reconstructed client history');
      assert.equal(Object.hasOwn(retirement.seed, `usage/${fixtures.member(retirement.uid)}`), usageExists);
      assert.ok(retirement.writes.every(write => !write.path.startsWith('usage/')));
      assert.equal(retirement.writes.at(-1).path, retirement.retiredPath);
      assert.deepEqual(Object.keys(retirement.writes.at(-1).data), ['retiredAt']);
      assert.deepEqual(retirement.writes.slice(0, 2).map(write => write.op), ['update', 'update']);
      const request = retirement.writes.find(write => write.path === `retirementRequests/${fixtures.member(retirement.uid)}`);
      assert.ok(request, 'Every retirement has the one-hash request binding');
      assert.equal(request.data.hash, retirement.hash);
      assert.deepEqual(Object.keys(request.data).sort(), ['hash', 'updatedAt']);
    }
    const requorum = maximalScenarios.find(scenario => scenario.name === 'unmarked-requorum');
    assert.ok(requorum, 'Missing unretired revealed parent count 1-to-2 budget');
    const requorumBefore = requorum.seed[`templates/${requorum.hash}`], requorumAfter = requorum.writes[0].data;
    assert.deepEqual([requorumBefore.revealed, requorumBefore.teacherCount, requorumBefore.trusted, requorumAfter.teacherCount, requorumAfter.trusted], [true, 1, false, 2, true]);
    assert.equal(Object.hasOwn(requorum.seed, `retired/${requorum.hash}`), false);
    for (const parent of [requorumBefore, requorumAfter]) for (const field of ['typeSupport', 'senderSupport', 'senderPlans']) assert.equal(Object.keys(parent[field]).length, 32, 'Privileged re-quorum stress seed is not a reconstructed client history');
    for (const usageExists of [false, true]) {
      const retrust = maximalScenarios.find(scenario => scenario.name === `client-retrust-usage-${usageExists ? 'existing' : 'absent'}`);
      assert.ok(retrust, 'Missing same-batch client-marker deletion re-trust budget');
      const path = `templates/${retrust.hash}`, markerPath = `retired/${retrust.hash}`;
      assert.deepEqual([retrust.seed[path].trusted, retrust.writes.find(write => write.path === path).data.trusted], [false, true]);
      assert.deepEqual(retrust.seed[markerPath], { retiredAt: oldTime });
      assert.equal(retrust.writes.find(write => write.path === markerPath).op, 'delete');
      assert.equal(Object.hasOwn(retrust.seed, `usage/${fixtures.member(retrust.uid)}`), usageExists);
      assert.ok(retrust.evaluations.some(evaluation => evaluation.marker === '/* PAD_RETIRED_DELETE */'));
    }
    assert.ok(fixtures.maximalReadScenarios.some(scenario => scenario.name === 'template-missing-get'));
    assert.ok(fixtures.maximalReadScenarios.some(scenario => scenario.name === 'retired-get'));
    const expectedMarkers = [...source.matchAll(/\/\* PAD_[A-Z_]+ \*\//g)].map(match => match[0]);
    assert.equal(new Set(expectedMarkers).size, expectedMarkers.length, 'Every production permission must have a unique padding marker');
    const configuredMarkers = new Set([...maximalScenarios, ...fixtures.maximalReadScenarios].flatMap(scenario => scenario.evaluations?.map(evaluation => evaluation.marker) ?? []));
    for (const marker of expectedMarkers) assert.ok(configuredMarkers.has(marker), `Production permission lacks maximal measurement: ${marker}`);
    for (const [index, original] of [...maximalScenarios, ...fixtures.maximalReadScenarios].entries()) {
      assert.ok(original.evaluations?.length, `${original.name}: missing evaluation markers`);
      const variants = [{ name: original.name, scenario: original }];
      const usageWrite = original.writes?.find(write => write.path.startsWith('usage/'));
      if (usageWrite) {
        const hasUsage = Object.hasOwn(original.seed, usageWrite.path);
        const variant = { ...original, seed: { ...original.seed }, writes: original.writes.map(write => write === usageWrite ? { ...write, data: { ...write.data, used: hasUsage ? 1 : 256 } } : write) };
        if (hasUsage) delete variant.seed[usageWrite.path];
        else variant.seed[usageWrite.path] = { used: 255, updatedAt: oldTime, action: usageWrite.data.action, target: usageWrite.data.target, tagSalt: fixtures.tagSalt };
        variant.evaluations = original.evaluations.map(evaluation => ({ ...evaluation, marker: evaluation.marker.replace(hasUsage ? 'PAD_USAGE_UPDATE' : 'PAD_USAGE_CREATE', hasUsage ? 'PAD_USAGE_CREATE' : 'PAD_USAGE_UPDATE') }));
        variants.push({ name: original.name + (hasUsage ? '-usage-create' : '-usage-update'), scenario: variant });
      }
      for (const [variantIndex, { name, scenario }] of variants.entries()) {
        const requestResults = [];
        for (const [evaluationIndex, evaluation] of scenario.evaluations.entries()) {
          // The separate complete-coverage test measures the reveal's changed usage-before branch.
          if (variantIndex && !evaluation.marker.includes('PAD_USAGE_')) continue;
          const label = `budget-${index}-${variantIndex}-${evaluationIndex}-${name}-${evaluation.label}`.replace(/[^a-zA-Z0-9_-]/g, '-');
          const result = await measureBudget({ label, source, marker: evaluation.marker, env, reset: () => resetScenario(env, scenario), submit: () => submitScenario(env, scenario) });
          results.push(result);
          requestResults.push(result);
        }
        const baseResults = variantIndex ? requests.at(-1).results.filter(result => !result.marker.includes('PAD_USAGE_')) : [];
        const selected = [...baseResults, ...requestResults.map((result, position) => ({ label: result.label, units: result.units, marker: scenario.evaluations.filter(evaluation => !variantIndex || evaluation.marker.includes('PAD_USAGE_'))[position].marker }))];
        requests.push({ name, sum: selected.reduce((sum, result) => sum + result.units, 0), results: selected });
      }
    }
    assert.ok(results.length > maximalScenarios.length);
    const maximum = Math.max(...results.map(result => result.units));
    const summary = { evaluations: results.length, maximum, headroom: 1000 - maximum, marginTo800: 800 - maximum, requests, results: results.map(({ attempts, ...result }) => result) };
    await saveResult('expression-budget-summary', summary);
    console.table(summary.results.map(({ label, units, headroom, marginTo800, maxPassingPad, firstFailingPad }) => ({ label, units, headroom, marginTo800, maxPassingPad, firstFailingPad })));
    console.log('EXPRESSION_MAXIMUM', JSON.stringify({ evaluations: results.length, maximum, headroom: 1000 - maximum, marginTo800: 800 - maximum }));
    assert.ok(maximum <= 800, `Production evaluations exceed the 800-unit margin: ${JSON.stringify(results.filter(result => result.units > 800).map(({ label, units }) => ({ label, units })))}`);
    await loadRules(source);
    assert.equal((await coverage()).errors.length, 0, 'Restoring production source clears intentional quota-failure coverage');
  } finally { await loadRules(source); await env.cleanup(); }
});

test('Late false parent and teacher evaluations retain the 800-unit margin', { timeout: 1200000 }, async () => {
  const source = await productionSource(), env = await createEnvironment(source), results = [], unsupported = [];
  const copy = value => Array.isArray(value) ? value.map(copy) : value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)])) : value;
  const changeActor = scenario => {
    const parentPath = `templates/${scenario.hash}`, oldUid = scenario.uid, oldTarget = scenario.target, uid = 'negative-teacher-1', target = `${parentPath}/teachers/${fixtures.member(uid)}`;
    scenario.uid = uid; scenario.target = target;
    scenario.token = fixtures.googleTokenFor(uid);
    if (Object.hasOwn(scenario.seed, oldTarget)) { scenario.seed[target] = scenario.seed[oldTarget]; delete scenario.seed[oldTarget]; }
    if (scenario.seed[`usage/${fixtures.member(oldUid)}`]) { scenario.seed[`usage/${fixtures.member(uid)}`] = { ...scenario.seed[`usage/${fixtures.member(oldUid)}`], target }; delete scenario.seed[`usage/${fixtures.member(oldUid)}`]; }
    for (const write of scenario.writes) {
      if (write.path === oldTarget) write.path = target;
      if (write.path === `usage/${fixtures.member(oldUid)}`) { write.path = `usage/${fixtures.member(uid)}`; write.data.target = target; }
    }
    scenario.writes = [scenario.writes[1], scenario.writes[0], ...scenario.writes.slice(2)];
  };
  const original = maximalScenarios.find(scenario => scenario.name === 'sender-ballot');
  const make = ({ existing = false, teacherFirst = false }) => {
    const base = original;
    const parentPath = `templates/${base.hash}`;
    const scenario = { ...base, seed: { ...base.seed, [parentPath]: { ...base.seed[parentPath] } }, writes: base.writes.map(write => ({ ...write, data: { ...write.data } })) };
    const parent = scenario.seed[parentPath], parentWrite = scenario.writes[0], vote = scenario.writes[1].data.senderVote, plan = vote.plan;
    const pair = fixtures.senderPair(vote.key, plan.readingDigest);
    if (existing) {
      parent.senderSupport = { ...parent.senderSupport, [pair]: 1 };
      parent.senderPlans = { ...parent.senderPlans, [pair]: { ...plan } };
      parentWrite.data.senderSupport = { ...parentWrite.data.senderSupport, [pair]: 2 };
    }
    parentWrite.data.senderPlans = { ...parentWrite.data.senderPlans, [pair]: { ...plan, readingDigest: fixtures.sha('other') } };
    if (teacherFirst) changeActor(scenario);
    return { scenario, target: { path: teacherFirst ? scenario.target : parentPath, operation: 'update' }, marker: teacherFirst ? '/* PAD_TEACHER_TYPE */' : '/* PAD_PARENT_UPDATE */' };
  };
  try {
    const profiles = [
      ['negative-R40-maximal-parent', {}],
      ['negative-existing-pair-plan-parent', { existing: true }],
      ['negative-existing-pair-plan-teacher', { existing: true, teacherFirst: true }],
    ].map(([label, options]) => ({ label, ...make(options) }));
    const add = (label, scenario, marker, path = scenario.writes[0].path) => profiles.push({ label, scenario, marker: `/* PAD_${marker} */`, target: { path, operation: scenario.writes.find(write => write.path === path)?.op === 'delete' ? 'delete' : Object.hasOwn(scenario.seed, path) ? 'update' : 'create' } });
    const maximal = name => copy(maximalScenarios.find(scenario => scenario.name === name));
    const first = fixtures.commitScenario({ first: true, maximal: true }); first.writes.splice(1, 1);
    add('negative-first-commit-missing-teacher', first, 'PARENT_CREATE');
    const second = maximal('second-commit');
    second.writes[0].data.anchors[0] = second.writes[0].data.anchors[0].replace('debit', 'alert'); second.writes[0].data.canonical = fixtures.canonical(second.writes[0].data.anchors);
    add('negative-second-commit-hash', second, 'PARENT_UPDATE');
    const scalarAnchors = [...fixtures.maximalAnchors]; scalarAnchors[15] = scalarAnchors[15].slice(0, -4) + '\u{10ffff}';
    const scalar = fixtures.commitScenario({ anchors: scalarAnchors, maximal: true });
    assert.equal(Buffer.byteLength(scalar.writes[0].data.canonical), 4096);
    assert.equal(fixtures.sha(scalar.writes[0].data.canonical), scalar.hash);
    add('negative-second-commit-pinned-scalar', scalar, 'PARENT_UPDATE');
    const later = fixtures.commitScenario({ later: true, maximal: true, anchors: fixtures.maximalAnchors }); later.writes[0].data.typing = { ...later.writes[0].data.typing, direction: 'credit' }; changeActor(later);
    add('negative-later-commit-immutable', later, 'TEACHER_CREATE', later.target);
    for (const teacherFirst of [false, true]) {
      const type = maximal('type-ballot'); type.writes[0].data.typing = fixtures.typing(type.writes[1].data.typeVote.slots, 'credit');
      if (teacherFirst) changeActor(type);
      add(`negative-type-locked-replacement-${teacherFirst ? 'teacher' : 'parent'}`, type, teacherFirst ? 'TEACHER_TYPE' : 'PARENT_UPDATE', teacherFirst ? type.target : `templates/${type.hash}`);
    }
    const lock = maximal('standalone-lock'), lockParent = lock.seed[`templates/${lock.hash}`]; lockParent.typeSupport[lock.writes[0].data.typing.digest] = 1;
    add('negative-lock-unsupported', lock, 'PARENT_UPDATE');
    for (const teacherFirst of [false, true]) {
      const withdrawal = maximal('withdrawal'), parentWrite = withdrawal.writes[0];
      const vote = withdrawal.seed[withdrawal.target].senderVote, pair = fixtures.senderPair(vote.key, vote.plan.readingDigest);
      parentWrite.data.senderPlans[pair] = { ...parentWrite.data.senderPlans[pair], readingDigest: fixtures.sha('wrong-withdrawal-plan') };
      if (teacherFirst) changeActor(withdrawal);
      add(`negative-withdrawal-plan-${teacherFirst ? 'teacher' : 'parent'}`, withdrawal, teacherFirst ? 'TEACHER_TYPE' : 'PARENT_UPDATE', teacherFirst ? withdrawal.target : `templates/${withdrawal.hash}`);
    }
    for (const targetMarker of [false, true]) {
      const retirement = fixtures.retirementScenario({ maximal: true, usageExists: true });
      if (targetMarker) retirement.writes.at(-1).data.value = 'synthetic-extra';
      else retirement.writes.at(-1).data.retiredAt = oldTime;
      add(targetMarker ? 'negative-retirement-extra-field-create' : 'negative-retirement-stale-marker-parent', retirement, targetMarker ? 'RETIRED_CREATE' : 'PARENT_UPDATE', targetMarker ? retirement.retiredPath : `templates/${retirement.hash}`);
    }
    const chargedRetirement = fixtures.retirementScenario({ maximal: true, usageExists: true }), usagePath = `usage/${fixtures.member(chargedRetirement.uid)}`;
    chargedRetirement.seed[usagePath].used = 255;
    chargedRetirement.writes.push(fixtures.write(usagePath, fixtures.usage('practice', `practice/${fixtures.sessionId}/templates/${chargedRetirement.hash}`, 256), 'update'));
    add('negative-retirement-combined-charge', chargedRetirement, 'RETIRED_CREATE', chargedRetirement.retiredPath);
    const retiredRequorum = maximal('unmarked-requorum');
    retiredRequorum.seed[`retired/${retiredRequorum.hash}`] = { retiredAt: oldTime };
    add('negative-retired-requorum', retiredRequorum, 'PARENT_UPDATE', `templates/${retiredRequorum.hash}`);
    for (const condition of ['admin-marker', 'already-trusted', 'still-untrusted']) {
      const retrust = maximal('client-retrust-usage-existing'), path = `templates/${retrust.hash}`, markerPath = `retired/${retrust.hash}`;
      if (condition === 'admin-marker') retrust.seed[markerPath].admin = true;
      else if (condition === 'already-trusted') retrust.seed[path].trusted = true;
      else retrust.writes.find(write => write.path === path).data.trusted = false;
      add(`negative-client-marker-delete-${condition}`, retrust, 'RETIRED_DELETE', markerPath);
    }
    const maximalReading = maximalScenarios.find(scenario => scenario.name === 'reading-debit-tariff');
    assert.equal(maximalReading.writes[0].data.payload.steps.length, 6);
    assert.notEqual(maximalReading.writes[0].data.payload.tariffId, 'none');
    const reading = copy(maximalReading); reading.writes[0].data.canonical = 'X' + reading.writes[0].data.canonical.slice(1);
    reading.writes.reverse();
    add('negative-confirmed-canonical', reading, 'CONFIRMED_CREATE', reading.target);
    const digestMismatch = copy(maximalReading), wrongDigest = fixtures.sha('wrong-final-canonical-digest');
    const wrongTarget = digestMismatch.target.replace(digestMismatch.digest, wrongDigest);
    digestMismatch.seed[digestMismatch.proposalPath].digest = wrongDigest; digestMismatch.seed[digestMismatch.blindPath].digest = wrongDigest;
    digestMismatch.writes[0].path = wrongTarget; digestMismatch.writes[0].data.digest = wrongDigest; digestMismatch.writes[0].data.confirmation.digest = wrongDigest;
    digestMismatch.writes.at(-1).data.target = wrongTarget; digestMismatch.writes.reverse();
    add('negative-confirmed-final-digest', digestMismatch, 'CONFIRMED_CREATE', wrongTarget);
    const banned = copy(maximalReading); banned.seed[`readings/${banned.hash}/banned/${banned.digest}`] = {}; banned.writes.reverse();
    add('negative-confirmed-banned-digest', banned, 'CONFIRMED_CREATE', banned.target);
    for (const blind of [false, true]) {
      const scenario = fixtures.commitmentScenario({ blind, maximal: true }); scenario.writes.at(-1).data.target = scenario.target.replace(scenario.hash, fixtures.sha('other-usage-target'));
      scenario.writes.reverse();
      add(blind ? 'negative-blind-usage' : 'negative-proposal-usage', scenario, blind ? 'BLIND_CREATE' : 'PROPOSAL_CREATE', scenario.target);
    }
    const tag = fixtures.commitmentScenario({ indexed: true, maximal: true }); tag.seed[tag.target] = { ...tag.writes[0].data, createdAt: oldTime }; tag.writes.shift();
    add('negative-tag-historical-proposal', tag, 'TAG_CREATE');
    const enrol = fixtures.enrolScenario(); enrol.writes[0].data.senderKey = 'app:com.other.bank'; add('negative-enrol-hash', enrol, 'ENROL_CREATE');
    const enrolWithdrawal = maximal('enrol-withdrawal'); enrolWithdrawal.writes[0].data.senderKey = 'app:com.other.bank'; add('negative-enrol-withdrawal-extra', enrolWithdrawal, 'ENROL_WITHDRAW');
    for (const typing of [false, true]) {
      const candidate = fixtures.candidateScenario();
      if (typing) candidate.writes[0].data.typing = { ...candidate.writes[0].data.typing, digest: fixtures.sha('wrong-typing-digest') };
      else { candidate.writes[0].data.anchors[0] = candidate.writes[0].data.anchors[0].replace('debit', 'alert'); candidate.writes[0].data.canonical = fixtures.canonical(candidate.writes[0].data.anchors); }
      add(typing ? 'negative-candidate-typing-digest' : 'negative-candidate-canonical-hash', candidate, 'CANDIDATE');
    }
    const candidatePath = fixtures.candidateScenario(), wrongTypingPath = candidatePath.target.replace(candidatePath.writes[0].data.typing.digest, fixtures.sha('wrong-typing-path'));
    candidatePath.writes[0].path = wrongTypingPath; candidatePath.writes.at(-1).data.target = wrongTypingPath; candidatePath.target = wrongTypingPath;
    add('negative-candidate-typing-path', candidatePath, 'CANDIDATE', wrongTypingPath);
    const behaviour = fixtures.behaviourScenario(), behaviourCandidatePath = behaviour.target.split('/confirmations/')[0]; behaviour.seed[behaviourCandidatePath].creatorTag = behaviour.writes[0].data.accountTag; add('negative-behaviour-self-confirm', behaviour, 'BEHAVIOUR_CREATE');
    const practice = fixtures.practiceScenario(), practiceWrite = practice.writes.find(write => write.path === practice.target); practiceWrite.data.anchors[0] = practiceWrite.data.anchors[0].replace('debit', 'alert'); practiceWrite.data.canonical = fixtures.canonical(practiceWrite.data.anchors); add('negative-practice-canonical-hash', practice, 'PRACTICE', practice.target);
    for (const existing of [false, true]) {
      const usage = maximal('sender-ballot'), write = usage.writes.at(-1); usage.writes = [write]; write.data.action = 'practice';
      if (!existing) { delete usage.seed[write.path]; write.data.used = 1; }
      else { usage.seed[write.path] = { used: 255, updatedAt: oldTime, action: 'sender', target: write.data.target, tagSalt: fixtures.tagSalt }; write.data.used = 256; }
      add(existing ? 'negative-usage-update-target' : 'negative-usage-create-target', usage, existing ? 'USAGE_UPDATE' : 'USAGE_CREATE');
    }
    for (const profile of profiles) {
      try { results.push(await measureNegativeBudget({ source, env, ...profile })); }
      catch (error) {
        if (!error.message.includes('"kind":"unproved"')) throw error;
        unsupported.push({ label: profile.label, message: error.message });
        console.log('UNPROVED_NEGATIVE_BUDGET', JSON.stringify(unsupported.at(-1)));
      }
    }
    const maximum = Math.max(...results.map(result => result.units));
    await saveResult('negative-expression-budget-summary', { sourceHash: sha(source), suiteComplete: unsupported.length === 0, plannedProfiles: profiles.map(profile => profile.label), evaluations: results.length, maximum, headroom: 1000 - maximum, marginTo800: 800 - maximum, unsupported, results });
    console.table(results.map(({ label, measurementScope, units, headroom, marginTo800, maxPassingPad, firstFailingPad }) => ({ label, measurementScope, units, headroom, marginTo800, maxPassingPad, firstFailingPad })));
    assert.equal(unsupported.length, 0, `Negative evaluations without a proven boundary: ${JSON.stringify(unsupported)}`);
    assert.ok(maximum <= 800, `Rejecting evaluations exceed800: ${JSON.stringify(results.filter(result => result.units > 800).map(({ label, units }) => ({ label, units })))}`);
  } finally { await loadRules(source); await env.cleanup(); }
});

test('Reading usage CREATE branches complete the 800-unit business evaluation coverage', { timeout: 600000 }, async () => {
  const source = await productionSource(), marker = '/* PAD_CONFIRMED_CREATE */';
  const prior = JSON.parse(await readFile(new URL('../evidence/expression-budget-summary.json', import.meta.url), 'utf8'));
  for (const result of prior.results) assert.equal(result.sourceHash, sha(source), `${result.label}: prior measurement differs from production`);
  assert.equal(prior.evaluations, prior.results.length);
  const originals = maximalScenarios.filter(scenario => scenario.evaluations.some(evaluation => evaluation.marker === marker));
  assert.equal(originals.length, 11);
  const labels = new Set(originals.map(scenario => `budget-reading-usage-create-${scenario.name}-confirmed_create`));
  const results = prior.results.filter(result => !labels.has(result.label));
  const baselineCount = [...maximalScenarios, ...fixtures.maximalReadScenarios].reduce((count, scenario) => count + scenario.evaluations.length + (scenario.writes?.some(write => write.path.startsWith('usage/')) ? 1 : 0), 0);
  assert.equal(results.length, baselineCount, 'Every original positive profile must be retained exactly once');
  const env = await createEnvironment(source), added = [];
  try {
    for (const original of originals) {
      const usageWrite = original.writes.find(write => write.path.startsWith('usage/'));
      assert.ok(Object.hasOwn(original.seed, usageWrite.path), `${original.name}: default reveal must use UPDATE`);
      const name = original.name + '-usage-create';
      const scenario = { ...original, name, seed: { ...original.seed }, writes: original.writes.map(write => write === usageWrite ? { ...write, data: { ...write.data, used: 1 } } : write) };
      delete scenario.seed[usageWrite.path];
      const label = `budget-reading-usage-create-${original.name}-confirmed_create`;
      const measured = await measureBudget({ label, source, marker, env, reset: () => resetScenario(env, scenario), submit: () => submitScenario(env, scenario) });
      const { attempts, ...result } = measured;
      results.push(result); added.push(result);
      const request = prior.requests.find(request => request.name === name);
      assert.ok(request, `${name}: missing usage CREATE request`);
      assert.equal(request.results.filter(result => result.marker === marker).length, 1);
      request.results = request.results.map(item => item.marker === marker ? { label: result.label, units: result.units, marker } : item);
      request.sum = request.results.reduce((sum, result) => sum + result.units, 0);
    }
    const maximum = Math.max(...results.map(result => result.units));
    const summary = { ...prior, evaluations: results.length, maximum, headroom: 1000 - maximum, marginTo800: 800 - maximum, results };
    await saveResult('expression-budget-summary', summary);
    console.table(added.map(({ label, units, headroom, marginTo800, maxPassingPad, firstFailingPad }) => ({ label, units, headroom, marginTo800, maxPassingPad, firstFailingPad })));
    console.log('COMPLETE_READING_USAGE_BRANCHES', JSON.stringify({ added: added.length, evaluations: summary.evaluations, maximum, headroom: summary.headroom, marginTo800: summary.marginTo800 }));
    assert.ok(maximum <= 800);
    await loadRules(source);
    assert.equal((await coverage()).errors.length, 0);
  } finally { await loadRules(source); await env.cleanup(); }
});

test('Print the complete calibrated positive and false evaluation table', async () => {
  const source = await productionSource();
  const positive = JSON.parse(await readFile(new URL('../evidence/expression-budget-summary.json', import.meta.url), 'utf8'));
  const negative = JSON.parse(await readFile(new URL('../evidence/negative-expression-budget-summary.json', import.meta.url), 'utf8'));
  assert.equal(negative.suiteComplete, true);
  assert.deepEqual(negative.results.map(result => result.label), negative.plannedProfiles);
  const results = [...positive.results.map(result => ({ outcome: 'allow', measurementScope: 'ordinary production request', ...result })), ...negative.results.map(({ attempts, ...result }) => result)];
  for (const result of results) assert.equal(result.sourceHash, sha(source), `${result.label}: measurement source differs from final production`);
  const maximum = Math.max(...results.map(result => result.units));
  const summary = { sourceHash: sha(source), evaluations: results.length, allowedProfiles: positive.results.length, falseProfiles: negative.results.length, maximum, headroom: 1000 - maximum, marginTo800: 800 - maximum, results };
  await saveResult('all-expression-budget-summary', summary);
  console.table(results.map(({ label, outcome, measurementScope, units, headroom, marginTo800, maxPassingPad, firstFailingPad }) => ({ label, outcome, measurementScope, units, headroom, marginTo800, maxPassingPad, firstFailingPad })));
  console.log('ALL_EXPRESSION_MAXIMUM', JSON.stringify({ evaluations: summary.evaluations, allowedProfiles: summary.allowedProfiles, falseProfiles: summary.falseProfiles, maximum, headroom: summary.headroom, marginTo800: summary.marginTo800 }));
  assert.ok(maximum <= 800);
});

test('Ordinary and isolated six-step digest denials have identical adjacent boundaries', { timeout: 120000 }, async () => {
  const source = await productionSource(), env = await createEnvironment(source);
  const scenario = fixtures.revealScenario({ kind: 'debit', tariff: true, maximal: true });
  assert.equal(scenario.payload.steps.length, 6);
  const digest = fixtures.sha('wrong-final-canonical-digest'), target = scenario.target.replace(scenario.digest, digest);
  scenario.seed[scenario.proposalPath].digest = digest; scenario.seed[scenario.blindPath].digest = digest;
  scenario.writes[0].path = target; scenario.writes[0].data.digest = digest; scenario.writes[0].data.confirmation.digest = digest;
  scenario.writes.at(-1).data.target = target; scenario.writes.reverse();
  try {
    const ordinary = await measureNegativeBudget({ label: 'isolation-control-ordinary', source, env, scenario, marker: '/* PAD_CONFIRMED_CREATE */', target: { path: target, operation: 'create' }, isolate: false });
    const isolated = await measureNegativeBudget({ label: 'isolation-control-isolated', source, env, scenario, marker: '/* PAD_CONFIRMED_CREATE */', target: { path: target, operation: 'create' } });
    for (const key of ['units', 'maxPassingPad', 'firstFailingPad', 'requestHash']) assert.equal(isolated[key], ordinary[key], key);
    assert.ok(ordinary.units <= 800);
    assert.equal(ordinary.instrumentation.grants.length, 0);
    assert.equal(isolated.instrumentation.grants.length, 1);
    await saveResult('target-isolation-boundary-control', { ordinary, isolated });
  } finally { await loadRules(source); await env.cleanup(); }
});
