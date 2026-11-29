import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const variants = ['productionRelease', 'sideloadRelease'];
const corpusSha256 = '80bf6f675a3092ffe2a3418cda15edde930c5489b669c954a792f490abbe8371';
const casebookFile = 'web/scripts/unknown-b2-cases.json';
const casebookSha256 = '559d24aaf21f2620273318710a0765e1a605fb18af56d97de9648ccd4f90ac28';
const kinds = ['debit', 'credit', 'failed', 'reversal', 'fee', 'loan_due', 'token', 'unknown'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = value => typeof value === 'string' && value.length === 64 && /^[a-f0-9]+$/.test(value);
const refuse = field => { throw new Error(`Android unknown-alert release refused: ${field}`); };
const exact = (value, keys) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

function read(repo, file) {
  const path = join(realpathSync(repo), file);
  if (realpathSync(path) !== path) refuse('input outside the reviewed path');
  return readFileSync(path);
}

export function nativeSourceFiles(repo, variant) {
  const files = [
    'android/app/build.gradle.kts', 'android/app/gradle.lockfile', 'android/build.gradle.kts',
    'android/settings.gradle.kts', 'android/gradle.properties', 'android/gradle/verification-metadata.xml',
    'android/gradle/wrapper/gradle-wrapper.properties', 'android/gradle/wrapper/gradle-wrapper.jar',
    'android/protocol/build.gradle.kts', 'android/protocol/gradle.lockfile', 'android/scripts/unknown-release.mjs',
    'engine/kotlin/build.gradle.kts', 'engine/kotlin/settings.gradle.kts', 'engine/kotlin/gradle.properties',
    'engine/kotlin/gradle.lockfile', 'engine/kotlin/buildscript-gradle.lockfile', 'engine/kotlin/gradle/verification-metadata.xml',
    'engine/ts/src/counterparty-prefixes.json', 'web/public/privacy-policy.html', casebookFile,
  ];
  function collect(directory) {
    for (const entry of readdirSync(join(repo, directory), { withFileTypes: true })) {
      const name = directory + '/' + entry.name;
      if (entry.isDirectory()) collect(name);
      else if (entry.isFile() && !/^(?:\.env(?:\.|$)|google-services\.json$)|\.(?:jks|keystore)$/i.test(entry.name)) files.push(name);
      else refuse('unexpected native source input');
    }
  }
  for (const directory of ['android/app/src/main', 'android/app/src/release', 'android/protocol/src/main', 'engine/kotlin/src/main', 'engine/numbers']) collect(directory);
  for (const sourceSet of [variant.replace(/Release$/, ''), variant]) {
    const directory = 'android/app/src/' + sourceSet;
    if (existsSync(join(repo, directory))) collect(directory);
  }
  return files.sort();
}

function sourceDigest(repo, variant) {
  const text = new Set(['.kt', '.java', '.kts', '.mjs', '.json', '.xml', '.properties', '.lockfile', '.txt', '.html']);
  return sha256(JSON.stringify(nativeSourceFiles(repo, variant).map(file => {
    const bytes = read(repo, file);
    return [file, sha256(text.has(extname(file)) ? bytes.toString('utf8').replaceAll('\r\n', '\n') : bytes)];
  })));
}

export function nativeBindings(repo, variant, configSha256, model) {
  if (!variants.includes(variant) || !digest(configSha256) || !model) refuse('native release target');
  const lock = read(repo, 'android/app/gradle.lockfile').toString('utf8').split(/\r?\n/);
  function version(group, artifact) {
    const prefix = group + ':' + artifact + ':';
    const locked = lock.filter(line => line.startsWith(prefix) && line.split('=')[1]?.split(',').includes(variant + 'RuntimeClasspath'));
    if (locked.length !== 1) refuse('native SDK lock');
    return locked[0].slice(prefix.length).split('=')[0];
  }
  return { variant, sourceSha256: sourceDigest(repo, variant), configSha256, corpusSha256,
    provider: 'google-ai', model, sdkVersion: version('com.google.firebase', 'firebase-ai'),
    bridgeVersion: version('com.google.firebase', 'firebase-ai-ondevice'), mlKitVersion: version('com.google.mlkit', 'genai-prompt'),
    requestedMode: 'PREFER_ON_DEVICE' };
}

function verifyReceipt(input, bindings, book) {
  if (!exact(input, ['version', 'evidenceClass', ...Object.keys(bindings), 'modelRelease', 'captureSha256', 'canaries', 'cases']) ||
      input.version !== 'MARRA-ANDROID-B2-1' || input.evidenceClass !== 'live-android-firebase-ai-logic' ||
      !Object.entries(bindings).every(([key, value]) => input[key] === value) ||
      !['STABLE', 'PREVIEW'].includes(input.modelRelease) || !digest(input.captureSha256)) refuse('native capture binding');
  const counts = ['publicNameCases', 'unfamiliarNameCases', 'numberCases', 'phoneCases'];
  const canaries = input.canaries;
  if (!exact(canaries, [...counts, 'leakedNameTokens', 'leakedNumberTokens']) ||
      !counts.every(field => Number.isSafeInteger(canaries[field]) && canaries[field] > 0) ||
      canaries.leakedNameTokens !== 0 || canaries.leakedNumberTokens !== 0) refuse('planted canaries');
  if (!Array.isArray(input.cases) || input.cases.length !== 25) refuse('25 T1 observations required');
  const seen = new Set();
  let correct = 0;
  for (const row of input.cases) {
    if (!exact(row, ['caseId', 'shapeSha256', 'kind', 'inferenceSource', 'leakedNameTokens', 'leakedNumberTokens']) ||
        typeof row.caseId !== 'string' || !Object.hasOwn(book, row.caseId) || seen.has(row.caseId) ||
        row.shapeSha256 !== book[row.caseId].shapeSha256 || row.inferenceSource !== 'IN_CLOUD' ||
        !kinds.includes(row.kind) || row.leakedNameTokens !== 0 || row.leakedNumberTokens !== 0) refuse('T1 cloud observation');
    seen.add(row.caseId);
    if (row.kind === book[row.caseId].kind) correct++;
  }
  if (correct < 20) refuse('fewer than 20 correct T1 kinds');
}

// The independent reviewer pins exact receipt bytes separately. Neither file is packaged.
export function loadNativeRelease(repo, variant, configSha256, model) {
  if (!variants.includes(variant)) refuse('release variant');
  const approvals = JSON.parse(read(repo, 'android/release/unknown-b2-approvals.json'));
  if (!approvals || typeof approvals !== 'object' || Array.isArray(approvals) ||
      !Object.entries(approvals).every(([key, value]) => variants.includes(key) && digest(value))) refuse('owner approval pins');
  if (!Object.hasOwn(approvals, variant)) return '';
  const receipt = read(repo, 'android/release/' + variant + '.unknown-b2.json');
  const approved = approvals[variant];
  if (sha256(receipt) !== approved) refuse('independently reviewed receipt digest');
  const bookText = read(repo, casebookFile).toString('utf8').replaceAll('\r\n', '\n');
  if (sha256(bookText) !== casebookSha256) refuse('frozen T1 casebook');
  const input = JSON.parse(receipt);
  verifyReceipt(input, nativeBindings(repo, variant, configSha256, model), JSON.parse(bookText));
  return input.modelRelease + ':' + approved;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, variant, config, model] = process.argv.slice(2);
  if (command === 'bindings') console.log(JSON.stringify(nativeBindings(root, variant, config, model)));
  else if (command === 'verify') console.log(loadNativeRelease(root, variant, config, model));
  else refuse('expected bindings or verify');
}
