import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import { nativeBindings } from './unknown-release.mjs';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const asset = 'android/app/src/nativeB2AndroidTest/assets/';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const hash = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const uuid = x => typeof x === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const check = (ok, field) => { if (!ok) throw Error('Native capture refused: ' + field); };
const exact = (obj, keys) => obj !== null && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));
const readJson = (repo, path) => JSON.parse(readFileSync(join(repo, path), 'utf8'));
const decisionKeys = ['kind', 'moneyProfile', 'slots', 'phraseIds'];

export function captureHarnessDigest(repo) {
  const files = ['android/scripts/unknown-capture.mjs', asset + 'unknown-markers.json', asset + 'unknown-schema.json',
    'android/app/src/nativeB2/kotlin/xyz/marra/b2/NativeB2Bodies.kt', 'android/app/src/nativeB2/kotlin/xyz/marra/b2/NativeB2Foreground.kt',
    'android/app/src/nativeB2Observer/kotlin/xyz/marra/b2/NativeB2Transport.kt',
    'android/app/src/nativeB2AndroidTest/kotlin/xyz/marra/b2/NativeB2CaptureTest.kt'];
  return sha(JSON.stringify(files.sort().map(path => [path, sha(readFileSync(join(repo, path), 'utf8').replaceAll('\r\n', '\n'))])));
}

export function captureFixture(repo) {
  const raw = readFileSync(join(repo, 'android/app/src/androidTest/assets/p1-cases.json'), 'utf8').replaceAll('\r\n', '\n');
  const bookRaw = readFileSync(join(repo, 'web/scripts/unknown-b2-cases.json'), 'utf8').replaceAll('\r\n', '\n');
  check(sha(raw) === 'b29787f52f28387f7c8cd7fc5324efdbea39ca8a6d6f302d3d53bb0e6aa11eba' &&
    sha(bookRaw) === '559d24aaf21f2620273318710a0765e1a605fb18af56d97de9648ccd4f90ac28', 'frozen inputs');
  const fixture = JSON.parse(raw), book = JSON.parse(bookRaw), markers = readJson(repo, asset + 'unknown-markers.json');
  const rows = fixture.cases.filter(row => row.dataset === 't1');
  check(fixture.synthetic && rows.length === 25 && Object.keys(markers).length === 25, '25 synthetic cases');
  return rows.map((row, i) => {
    const caseId = row.formatId + '-' + (row.index + 1), shape = markers[caseId];
    check(caseId === Object.keys(book)[i] && row.truth.direction === book[caseId].kind &&
      typeof shape === 'string' && /^({(?:WORD|CAPS|NUM)})( {(?:WORD|CAPS|NUM)})*$/.test(shape) &&
      sha(shape) === book[caseId].shapeSha256, 'frozen marker shape');
    return { caseId, text: row.text, shape };
  });
}

function artifact(value, pkg) {
  return exact(value, ['packageName', 'signerSha256', 'baseSha256', 'splits']) && value.packageName === pkg &&
    hash(value.signerSha256) && hash(value.baseSha256) && Array.isArray(value.splits) && value.splits.length <= 64 &&
    value.splits.every((s, i) => exact(s, ['name', 'sha256']) && /^[A-Za-z0-9_.-]{1,128}$/.test(s.name) &&
      hash(s.sha256) && (i === 0 || value.splits[i - 1].name < s.name));
}

function auditEntity(encoded, expectedModel, shape, schema) {
  check(typeof encoded === 'string' && encoded.length <= 65536, 'request size');
  const bytes = Buffer.from(encoded, 'base64');
  check(bytes.toString('base64') === encoded, 'request encoding');
  const wire = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  let body;
  try { body = JSON.parse(wire); } catch { check(false, 'request JSON'); }
  const expected = { model: expectedModel, contents: [{ role: 'user', parts: [{ text: shape, thought: false }] }],
    generationConfig: { temperature: 0, topK: 1, maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: schema }, tools: [] };
  // The pinned Kotlin serializer writes a zero Float as 0.0. Round-trip catches duplicate and escaped keys.
  check(same(body, expected) && wire.replace('"temperature":0.0,', '"temperature":0,') === JSON.stringify(body), 'serialized entity');
}

export function assessCapture(repo, bytes, suppliedBindings, expected) {
  check(Buffer.isBuffer(bytes) && bytes.length > 0 && bytes.length <= 2 * 1024 * 1024, 'capture size');
  const c = JSON.parse(bytes), b = nativeBindings(repo, suppliedBindings.variant, suppliedBindings.configSha256, suppliedBindings.model);
  check(same(b, suppliedBindings), 'source, config or SDK binding');
  check(exact(expected, ['runId', 'modelRelease', 'projectId', 'target', 'test']) && uuid(expected.runId) &&
    ['STABLE', 'PREVIEW'].includes(expected.modelRelease) && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(expected.projectId) &&
    !expected.projectId.startsWith('demo-') && expected.projectId !== 'marra-placeholder' &&
    artifact(expected.target, 'xyz.marra.android') && artifact(expected.test, 'xyz.marra.android.test') &&
    expected.target.signerSha256 === expected.test.signerSha256, 'independent artifact manifest');
  check(exact(c, ['format', ...Object.keys(b), ...Object.keys(expected), 'harnessSha256', 'appCheck', 'foreground', 'structuredModelAvailability', 'complete', 'cases']) &&
    c.harnessSha256 === captureHarnessDigest(repo) &&
    c.foreground === 'continuous' && ['AVAILABLE', 'DOWNLOADABLE', 'DOWNLOADING', 'UNAVAILABLE'].includes(c.structuredModelAvailability) &&
    c.format === 'MARRA-NATIVE-CAPTURE-1' && c.complete === true && c.appCheck === 'play-integrity-refreshed' &&
    Object.entries({ ...b, ...expected }).every(([key,val]) => same(c[key], val)), 'capture binding');
  const schema = readJson(repo, asset + 'unknown-schema.json'), props = schema.properties;
  const fixture = captureFixture(repo), book = readJson(repo, 'web/scripts/unknown-b2-cases.json');
  check(Array.isArray(c.cases) && c.cases.length === fixture.length, '25 observations');
  let correct = 0;
  for (const [i, row] of c.cases.entries()) {
    const { caseId, shape } = fixture[i];
    check(exact(row, ['caseId', 'shapeSha256', 'attempted', 'sends', 'status', 'outcome', 'requestBase64', 'responseSha256',
      'responseBytes', 'networkDecision', 'sdkDecision', 'networkModelVersion', 'sdkModelVersion', 'inferenceSource', 'canariesVerified']) &&
      row.caseId === caseId && row.shapeSha256 === sha(shape) && row.attempted === 1 && row.sends === 1 && row.status === 200 &&
      row.outcome === 'cloud' && row.canariesVerified === true && row.inferenceSource === 'IN_CLOUD' &&
      hash(row.responseSha256) && Number.isSafeInteger(row.responseBytes) && row.responseBytes > 0 && row.responseBytes <= 65536 &&
      typeof row.networkModelVersion === 'string' && /^[A-Za-z0-9._-]{1,128}$/.test(row.networkModelVersion) &&
      row.networkModelVersion === row.sdkModelVersion, 'paired cloud observation');
    auditEntity(row.requestBase64, 'projects/' + expected.projectId + '/models/' + b.model, shape, schema);
    const d = row.networkDecision;
    check(exact(d, decisionKeys) && same(d, row.sdkDecision) && props.kind.enum.includes(d.kind) &&
      props.moneyProfile.enum.includes(d.moneyProfile) && Array.isArray(d.slots) && d.slots.length === shape.split(' ').length &&
      d.slots.every(s => props.slots.items.enum.includes(s)) && Array.isArray(d.phraseIds) && d.phraseIds.length >= 1 &&
      d.phraseIds.length <= 6 && d.phraseIds.every(s => props.phraseIds.items.enum.includes(s)), 'bounded SDK decision');
    if (d.kind === book[caseId].kind) correct++;
  }
  return { eligibleForIndependentReview: correct >= 20, correct, total: 25, captureSha256: sha(bytes),
    canaries: { publicNameCases: 25, unfamiliarNameCases: 25, numberCases: 25, phoneCases: 25, leakedNameTokens: 0, leakedNumberTokens: 0 } };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, ...args] = process.argv.slice(2);
    if (command === 'fixture' && args.length === 0) {
      const lock = readFileSync(join(repoRoot, 'android/app/gradle.lockfile'), 'utf8').split(/\r?\n/);
      const sources = Object.fromEntries(['productionRelease', 'sideloadRelease'].map(variant => {
        const b = nativeBindings(repoRoot, variant, '0'.repeat(64), 'source-digest-only');
        check(b.sdkVersion === '18.2.0' && b.bridgeVersion === '16.0.0-beta08' && b.mlKitVersion === '1.0.0-beta5', 'SDK versions');
        for (const coordinate of ['io.ktor:ktor-client-core-jvm:3.2.4', 'io.ktor:ktor-client-okhttp-jvm:3.2.4', 'com.squareup.okhttp3:okhttp:4.12.0']) {
          check(lock.some(row => row.startsWith(coordinate + '=') && row.split('=')[1].split(',').includes(variant + 'RuntimeClasspath')), 'transport version');
        }
        return [variant, b.sourceSha256];
      }));
      process.stdout.write(JSON.stringify({ harnessSha256: captureHarnessDigest(repoRoot), sources, cases: captureFixture(repoRoot) }));
    }
    else if (command === 'assess' && args.length === 3) {
      const [capture, bindings, manifest] = args;
      for (const [file, size] of [[capture, 2 * 1024 * 1024], [bindings, 16384], [manifest, 32768]]) check(statSync(file).size <= size, 'input size');
      const result = assessCapture(repoRoot, readFileSync(capture), JSON.parse(readFileSync(bindings)), JSON.parse(readFileSync(manifest)));
      console.log(JSON.stringify(result));
      if (!result.eligibleForIndependentReview) process.exitCode = 2;
    } else check(false, 'expected assess with capture, bindings and manifest');
  } catch { console.error('Native capture refused. Verify the private inputs and complete evidence.'); process.exitCode = 1; }
}
