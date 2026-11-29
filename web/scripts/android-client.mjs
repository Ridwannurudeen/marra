import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { seedDocuments } from '../../firebase/test/common.mjs';
import { baseSeed } from '../../firebase/test/fixtures.mjs';

const projectId = 'demo-marra-android';
const rulesSha256 = '6472DF661A13573C90EBE4B519524DDF0DFB229C01139AC939267EBF653D2822';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
const serial = process.env.MARRA_ANDROID_SERIAL;
assert.match(serial ?? '', /^[A-Za-z0-9._:-]+$/, 'Provide the target device in MARRA_ANDROID_SERIAL');
const sdk = process.env.ANDROID_HOME;
assert.ok(sdk, 'ANDROID_HOME must select the installed Android SDK');
const adb = resolve(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const aapt = resolve(sdk, 'build-tools/36.0.0', process.platform === 'win32' ? 'aapt2.exe' : 'aapt2');
const app = resolve('../android/app/build/outputs/apk/emulator/debug/app-emulator-debug.apk');
const tests = resolve('../android/app/build/outputs/apk/androidTest/emulator/debug/app-emulator-debug-androidTest.apk');
await Promise.all([adb, aapt, app, tests].map(path => access(path)));
const appMetadata = execFileSync(aapt, ['dump', 'badging', app], { encoding: 'utf8', windowsHide: true });
const testMetadata = execFileSync(aapt, ['dump', 'badging', tests], { encoding: 'utf8', windowsHide: true });
const testManifest = execFileSync(aapt, ['dump', 'xmltree', tests, '--file', 'AndroidManifest.xml'], { encoding: 'utf8', windowsHide: true });
assert.match(appMetadata, /^package: name='xyz\.marra\.android\.emulator'/m);
assert.match(appMetadata, /^application-debuggable$/m);
assert.match(testMetadata, /^package: name='xyz\.marra\.android\.emulator\.test'/m);
const instrumentations = [];
let instrumentation;
for (const line of testManifest.split(/\r?\n/)) {
  const element = line.match(/^(\s*)E: (\S+)/);
  if (element) {
    if (instrumentation && element[1].length <= instrumentation.indent) instrumentation = undefined;
    if (element[2] === 'instrumentation') {
      instrumentation = { indent: element[1].length };
      instrumentations.push(instrumentation);
    }
  }
  const attribute = line.match(/^\s*A: .*android:(name|targetPackage)\([^)]*\)="([^"]*)"/);
  if (instrumentation && attribute) {
    assert.equal(instrumentation[attribute[1]], undefined, 'Duplicate instrumentation attribute');
    instrumentation[attribute[1]] = attribute[2];
  }
}
assert.equal(instrumentations.length, 1, 'Exactly one instrumentation declaration is required');
assert.equal(instrumentations[0].targetPackage, 'xyz.marra.android.emulator');
assert.equal(instrumentations[0].name, 'androidx.test.runner.AndroidJUnitRunner');
const response = await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-android:ruleCoverage', { signal: AbortSignal.timeout(30000) });
assert.equal(response.status, 200);
const coverage = await response.json();
assert.equal(coverage.rules?.files?.length, 1);
const sha = value => createHash('sha256').update(value).digest('hex').toUpperCase();
assert.equal(sha(coverage.rules.files[0].content), rulesSha256, 'Active emulator Rules must match the current certificate before seeding');
assert.equal(sha(await readFile('../firebase/firestore.rules')), rulesSha256);
const environment = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
try {
  const fixture = baseSeed();
  await seedDocuments(environment, { 'settings/security': fixture['settings/security'], 'settings/contracts': fixture['settings/contracts'] });
} finally {
  await environment.cleanup();
}

async function device(...args) {
  const child = spawn(adb, ['-s', serial, ...args], { windowsHide: true });
  let output = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', value => { output += value; });
  child.stderr.on('data', value => { output += value; });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  assert.equal(code, 0, `Serial-targeted adb ${args[0]} failed: ${output}`);
  return output;
}

assert.equal((await device('get-state')).trim(), 'device');
const packages = await device('shell', 'pm', 'list', 'packages');
const catalog = packages.trim().split(/\r?\n/);
assert.ok(catalog.length > 0 && catalog.every(line => /^package:[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/.test(line)), 'Package catalog is empty or malformed');
assert.equal(new Set(catalog).size, catalog.length, 'Package catalog contains duplicate entries');
for (const name of ['xyz.marra.android.emulator', 'xyz.marra.android.emulator.test']) {
  assert.ok(!catalog.includes(`package:${name}`), `Refusing to replace the existing ${name} package`);
}
const mappings = output => output.trim().split(/\r?\n/).filter(Boolean).map(line => line.trim().split(/\s+/));
const owned = [];
let primaryError;
const cleanupErrors = [];
try {
  for (const port of [8080, 9099]) {
    const endpoint = `tcp:${port}`;
    const existing = mappings(await device('reverse', '--list')).filter(row => row[1] === endpoint);
    assert.ok(existing.length <= 1 && existing.every(row => row[2] === endpoint), `Conflicting reverse mapping for ${endpoint}`);
    if (existing.length === 0) {
      await device('reverse', '--no-rebind', endpoint, endpoint);
      owned.push(endpoint);
    }
  }
  assert.match(await device('install', '-R', app), /\bSuccess\b/);
  assert.match(await device('install', '-R', tests), /\bSuccess\b/);
  const output = await device('shell', 'am', 'instrument', '-w', '-r', '-e', 'class',
    'xyz.marra.android.data.FirebaseProtocolClientIntegrationTest',
    'xyz.marra.android.emulator.test/androidx.test.runner.AndroidJUnitRunner');
  process.stdout.write(output);
  assert.ok(!/FAILURES!!!|INSTRUMENTATION_FAILED|INSTRUMENTATION_ABORTED|shortMsg=|Process crashed/.test(output), 'Native instrumentation reported a failure');
  const lines = output.replace(/\r/g, '').trimEnd().split('\n');
  assert.equal(lines.filter(line => line.startsWith('INSTRUMENTATION_CODE:')).length, 1, 'Exactly one terminal instrumentation result is required');
  assert.equal(lines.at(-1), 'INSTRUMENTATION_CODE: -1', 'Instrumentation must terminate successfully');
  assert.equal(lines.filter(line => line === 'OK (2 tests)').length, 1, 'Both native Firebase client tests must complete successfully');
  const statuses = [];
  let status = {};
  let lastStatusLine = -1;
  for (const [index, line] of lines.entries()) {
    const field = line.match(/^INSTRUMENTATION_STATUS: ([^=]+)=(.*)$/);
    if (field) {
      assert.ok(!(field[1] in status), 'Duplicate instrumentation status field');
      status[field[1]] = field[2];
    }
    const code = line.match(/^INSTRUMENTATION_STATUS_CODE: (-?\d+)$/);
    if (code) {
      statuses.push({ ...status, code: Number(code[1]) });
      status = {};
      lastStatusLine = index;
    }
  }
  assert.equal(Object.keys(status).length, 0, 'Unfinished instrumentation status');
  assert.equal(statuses.length, 4, 'Each native test must start and succeed exactly once');
  assert.ok(lines.indexOf('OK (2 tests)') > lastStatusLine, 'The summary must follow completed test statuses');
  const remaining = new Set(['nativeTransactionsPreserveDisclosureNullDeletionRetirementAndRetrust', 'changedUsageDuringApprovalRefusesTheStaleOuterTransactionWithoutACharge']);
  for (let index = 0; index < statuses.length; index += 2) {
    const start = statuses[index], finish = statuses[index + 1];
    assert.ok(remaining.delete(start.test), 'Unexpected or duplicate native test method');
    assert.equal(start.code, 1);
    assert.equal(finish.code, 0);
    assert.equal(finish.test, start.test);
    for (const entry of [start, finish]) {
      assert.equal(entry.class, 'xyz.marra.android.data.FirebaseProtocolClientIntegrationTest');
      assert.equal(entry.id, 'AndroidJUnitRunner');
      assert.equal(entry.numtests, '2');
      assert.equal(entry.current, String(index / 2 + 1));
    }
  }
  assert.equal(remaining.size, 0);
} catch (error) {
  primaryError = error;
} finally {
  for (const endpoint of owned.reverse()) {
    try {
      const current = mappings(await device('reverse', '--list')).filter(row => row[1] === endpoint);
      if (current.length === 1 && current[0][2] === endpoint) await device('reverse', '--remove', endpoint);
    } catch (error) {
      cleanupErrors.push(new Error(`Reverse cleanup failed for ${endpoint}`, { cause: error }));
    }
  }
}
if (cleanupErrors.length) throw new AggregateError([...(primaryError ? [primaryError] : []), ...cleanupErrors], 'Native run reverse cleanup failed');
if (primaryError) throw primaryError;
