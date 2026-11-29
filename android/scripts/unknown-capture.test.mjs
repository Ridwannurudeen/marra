import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assessCapture, captureFixture, captureHarnessDigest } from './unknown-capture.mjs';
import { nativeBindings } from './unknown-release.mjs';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const reads = path => readFileSync(new URL('../../' + path, import.meta.url));
const sha = value => createHash('sha256').update(value).digest('hex');
const bindings = nativeBindings(repo, 'productionRelease', 'a'.repeat(64), 'gemini-3.5-flash-lite');
const schema = JSON.parse(reads('android/app/src/nativeB2AndroidTest/assets/unknown-schema.json'));
const book = JSON.parse(reads('web/scripts/unknown-b2-cases.json'));
const fixture = captureFixture(repo);
const runId = 'f93a41bb-6b55-4434-a42e-9c4e6c046006';
const artifact = (pkg, hash) => ({ packageName: pkg, signerSha256: 'b'.repeat(64), baseSha256: hash.repeat(64), splits: [] });
const expected = { runId, projectId: 'synthetic-project', modelRelease: 'STABLE', target: artifact('xyz.marra.android', 'c'),
  test: artifact('xyz.marra.android.test', 'd') };
const object = (shape, kind) => ({ kind, moneyProfile: 'NONE', slots: shape.split(' ').map(() => 'none'), phraseIds: ['private-message'] });

function sample() {
  return { format: 'MARRA-NATIVE-CAPTURE-1', ...bindings, ...structuredClone(expected), appCheck: 'play-integrity-refreshed',
    foreground: 'continuous', structuredModelAvailability: 'UNAVAILABLE', harnessSha256: captureHarnessDigest(repo), complete: true,
    cases: fixture.map(({ caseId, shape }) => {
      const decision = object(shape, book[caseId].kind);
      const body = JSON.stringify({ model: 'projects/synthetic-project/models/' + bindings.model, contents: [{ role: 'user', parts: [{ text: shape, thought: false }] }],
        generationConfig: { temperature: 0, topK: 1, maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: schema }, tools: [] });
      return { caseId, shapeSha256: sha(shape), attempted: 1, sends: 1, status: 200, outcome: 'cloud', requestBase64: Buffer.from(body).toString('base64'),
        responseSha256: sha('synthetic ' + caseId), responseBytes: 200, networkDecision: decision, sdkDecision: structuredClone(decision),
        networkModelVersion: 'gemini-3.5-flash-lite', sdkModelVersion: 'gemini-3.5-flash-lite', inferenceSource: 'IN_CLOUD', canariesVerified: true };
    }) };
}
const assess = cap => assessCapture(repo, Buffer.from(JSON.stringify(cap)), bindings, expected);
test('25 frozen marker shapes and four actual planting classes grade only against independent bindings', () => {
  assert.equal(fixture.length, 25);
  assert.equal(assess(sample()).correct, 25);
  assert.equal(assess(sample()).captureSha256, sha(JSON.stringify(sample())));
  assert.equal(assess(sample()).eligibleForIndependentReview, true);
});
for (const [name, change] of Object.entries({
  'different signing certificate': x => { x.target.signerSha256 = '1'.repeat(64); },
  'different test artifact': x => { x.test.baseSha256 = '1'.repeat(64); },
  'unknown split': x => { x.target.splits.push({ name: 'config.en', sha256: '1'.repeat(64) }); },
  'wrong mode': x => { x.requestedMode = 'ONLY_IN_CLOUD'; },
  'incomplete array': x => { x.cases.pop(); },
  'incomplete run': x => { x.complete = false; },
  'interrupted foreground': x => { x.foreground = 'lost'; },
  'unmeasured availability': x => { x.structuredModelAvailability = 'unobserved'; },
  'stale test harness': x => { x.harnessSha256 = '1'.repeat(64); },
  'swapped order': x => { [x.cases[0],x.cases[1]] = [x.cases[1],x.cases[0]]; },
  'on device': x => { x.cases[0].inferenceSource = 'ON_DEVICE'; },
  'different SDK result': x => { x.cases[0].sdkDecision.kind = 'unknown'; },
  'different model version': x => { x.cases[0].sdkModelVersion = 'different'; },
  'attempted twice': x => { x.cases[0].attempted = 2; },
  'sent twice': x => { x.cases[0].sends = 2; },
  'raw response field': x => { x.cases[0].headers = []; },
  'missing canary proof': x => { x.cases[0].canariesVerified = false; },
  'wrong shape digest': x => { x.cases[0].shapeSha256 = '1'.repeat(64); },
  'self-declared eligibility': x => { x.eligibleForIndependentReview = true; },
  'malformed entity encoding': x => { x.cases[0].requestBase64 = '!'; },
  'additional remote data': x => { const row=x.cases[0]; const body=JSON.parse(Buffer.from(row.requestBase64,'base64')); body.systemInstruction={parts:[{text:'private'}]}; row.requestBase64=Buffer.from(JSON.stringify(body)).toString('base64'); },
  'additional schema field': x => { const row=x.cases[0]; const body=JSON.parse(Buffer.from(row.requestBase64,'base64')); body.generationConfig.responseJsonSchema.description='private'; row.requestBase64=Buffer.from(JSON.stringify(body)).toString('base64'); },
  'invalid typed slots': x => { x.cases[0].networkDecision.slots=[]; x.cases[0].sdkDecision.slots=[]; },
})) test('refuses ' + name, () => { const capture=sample(); change(capture); assert.throws(() => assess(capture), /refused/); });

test('the frozen 20-of-25 threshold is measured from observed kinds', () => {
  const cap=sample();
  for (const row of cap.cases.slice(0, 5)) row.networkDecision.kind=row.sdkDecision.kind='unknown';
  assert.equal(assess(cap).correct, 20);
  cap.cases[5].networkDecision.kind=cap.cases[5].sdkDecision.kind='unknown';
  assert.equal(assess(cap).eligibleForIndependentReview, false);
});
