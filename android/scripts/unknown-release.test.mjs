import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadNativeRelease, nativeBindings, nativeSourceFiles } from './unknown-release.mjs';

const project = fileURLToPath(new URL('../../', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'marra-android-b2-test-'));
const variant = 'productionRelease';
const model = 'parser-test-model';
const config = '1'.repeat(64);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const pins = join(scratch, 'android/release/unknown-b2-approvals.json');
const receipt = join(dirname(pins), variant + '.unknown-b2.json');
const casebook = 'web/scripts/unknown-b2-cases.json';

// All passing receipts and pins are synthetic and confined to this temporary checkout.
for (const file of new Set([variant, 'sideloadRelease'].flatMap(target => nativeSourceFiles(project, target)))) {
  mkdirSync(dirname(join(scratch, file)), { recursive: true });
  copyFileSync(join(project, file), join(scratch, file));
}
mkdirSync(dirname(pins), { recursive: true });
after(() => rmSync(scratch, { recursive: true, force: true }));
beforeEach(() => {
  writeFileSync(pins, '{}');
  rmSync(receipt, { force: true });
});

const bindings = nativeBindings(scratch, variant, config, model);
const book = JSON.parse(readFileSync(join(scratch, casebook)));
const load = () => loadNativeRelease(scratch, variant, config, model);
function fixture() {
  return { version: 'MARRA-ANDROID-B2-1', evidenceClass: 'live-android-firebase-ai-logic', ...bindings,
    modelRelease: 'STABLE', captureSha256: '2'.repeat(64),
    canaries: { publicNameCases: 12, unfamiliarNameCases: 12, numberCases: 25, phoneCases: 5, leakedNameTokens: 0, leakedNumberTokens: 0 },
    cases: Object.entries(book).map(([caseId, row]) => ({ caseId, shapeSha256: row.shapeSha256, kind: row.kind,
      inferenceSource: 'IN_CLOUD', leakedNameTokens: 0, leakedNumberTokens: 0 })) };
}
function pin(input) {
  const bytes = JSON.stringify(input);
  writeFileSync(receipt, bytes);
  writeFileSync(pins, JSON.stringify({ [variant]: sha(bytes) }));
  return sha(bytes);
}

test('a configured target and even a complete receipt stay disabled without the separate pin', () => {
  assert.equal(load(), '');
  writeFileSync(receipt, JSON.stringify(fixture()));
  assert.equal(load(), '');
  for (const target of ['productionDebug', 'sideloadDebug', 'emulatorRelease', 'emulatorDebug']) {
    assert.throws(() => loadNativeRelease(scratch, target, config, model), /release variant/);
  }
});

test('only the exact approved bytes, variant, Firebase configuration, model and release stage match', () => {
  const input = fixture();
  const approved = pin(input);
  assert.equal(load(), 'STABLE:' + approved);
  assert.equal(loadNativeRelease(scratch, 'sideloadRelease', config, model), '');
  assert.throws(() => loadNativeRelease(scratch, variant, '3'.repeat(64), model), /binding/);
  assert.throws(() => loadNativeRelease(scratch, variant, config, 'different-model'), /binding/);
  input.modelRelease = 'PREVIEW';
  writeFileSync(receipt, JSON.stringify(input));
  assert.throws(load, /independently reviewed receipt digest/);
  assert.equal(loadNativeRelease(scratch, 'sideloadRelease', config, model), '');
  assert.equal('PREVIEW:' + pin(input), load());
  rmSync(receipt);
  assert.throws(load, /ENOENT/);
});

test('malformed and wrongly scoped independent pins cannot enable a release', () => {
  for (const bad of [null, [], true, { productionRelease: true }, { productionRelease: 'enable' },
    { emulatorRelease: 'a'.repeat(64) }, { productionRelease: 'A'.repeat(64) }]) {
    writeFileSync(pins, JSON.stringify(bad));
    assert.throws(load, /owner approval pins/);
  }
});

test('the verifier recomputes the 20 of 25 floor from closed T1 labels', () => {
  const input = fixture();
  for (const row of input.cases.slice(0, 5)) row.kind = 'unknown';
  assert.equal('STABLE:' + pin(input), load());
  input.cases[5].kind = 'unknown';
  pin(input);
  assert.throws(load, /fewer than 20/);
});

for (const key of Object.keys(bindings).concat('version', 'evidenceClass', 'modelRelease', 'captureSha256')) {
  test('rejects an independently pinned receipt with a different ' + key, () => {
    pin({ ...fixture(), [key]: 'different' });
    assert.throws(load, /native capture binding/);
  });
}

const malformed = {
  'incomplete case set': input => input.cases.pop(),
  'repeated case': input => { input.cases[1] = input.cases[0]; },
  'different case ID': input => { input.cases[0].caseId = 'other'; },
  'altered case shape': input => { input.cases[0].shapeSha256 = input.cases[1].shapeSha256; },
  'unrecognized kind': input => { input.cases[0].kind = 'PAYMENT'; },
  'on-device SDK origin': input => { input.cases[0].inferenceSource = 'ON_DEVICE'; },
  'display-only SDK origin': input => { input.cases[0].inferenceSource = 'in_cloud'; },
  'unknown SDK origin': input => { input.cases[0].inferenceSource = 'UNKNOWN'; },
  'name in one request': input => { input.cases[0].leakedNameTokens = 1; },
  'number in one request': input => { input.cases[0].leakedNumberTokens = 1; },
  'name in any canary request': input => { input.canaries.leakedNameTokens = 1; },
  'number in any canary request': input => { input.canaries.leakedNumberTokens = 1; },
  'missing public-vocabulary names': input => { input.canaries.publicNameCases = 0; },
  'missing unfamiliar names': input => { input.canaries.unfamiliarNameCases = 0; },
  'missing phone canaries': input => { input.canaries.phoneCases = 0; },
  'invalid number canary count': input => { input.canaries.numberCases = 1.5; },
  'additional raw material': input => { input.cases[0].raw = 'synthetic'; },
  'self-declared pass': input => { input.passed = true; },
};
for (const [reason, change] of Object.entries(malformed)) {
  test('rejects ' + reason, () => {
    const input = fixture();
    change(input);
    pin(input);
    assert.throws(load, /release refused/);
  });
}

test('a native source, config, consent, dependency or canonical casebook edit invalidates prior evidence', () => {
  pin(fixture());
  for (const file of [
    'android/app/src/main/kotlin/xyz/marra/ai/FirebaseNanoSdk.kt', 'android/app/src/main/kotlin/xyz/marra/ai/AiSchemas.kt',
    'android/app/src/main/kotlin/xyz/marra/ai/UnknownAlertService.kt', 'android/app/src/main/kotlin/xyz/marra/android/AppGraph.kt',
    'android/app/src/main/kotlin/xyz/marra/android/setup/VoiceApproval.kt', 'android/app/src/release/kotlin/xyz/marra/android/data/AppCheckProvider.kt',
    'engine/kotlin/src/main/kotlin/marra/Privacy.kt', 'engine/ts/src/counterparty-prefixes.json', 'android/app/gradle.lockfile', 'android/app/build.gradle.kts',
    'android/scripts/unknown-release.mjs', 'web/public/privacy-policy.html', casebook,
  ]) {
    const path = join(scratch, file);
    const original = readFileSync(path);
    try {
      writeFileSync(path, Buffer.concat([original, Buffer.from('\nchanged\n')]));
      assert.throws(load, /binding|casebook/, file);
    } finally {
      writeFileSync(path, original);
    }
  }
  assert.match(load(), /^STABLE:[0-9a-f]{64}$/);
});
