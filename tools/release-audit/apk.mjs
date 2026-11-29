import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { binaryManifest, inspectDex, reachableInitializer, unpack } from './android-format.mjs';
import { check, directory, fingerprint, regular, repo, scanEntries, secretIds, sha } from './scan.mjs';

const manifestIds = ['manifest', 'debuggable', 'cleartext', 'backup'];
export const apkIds = ['archive', ...manifestIds, 'permissions', 'play-integrity', 'engine-assets', 'signing', ...secretIds, 'debug-provider'];
const sms = 'android.permission.RECEIVE_SMS';
const publicPermissions = new Set([
  sms, ...['INTERNET', 'ACCESS_NETWORK_STATE', 'POST_NOTIFICATIONS', 'CAMERA', 'RECORD_AUDIO'].map(p => 'android.permission.' + p),
  'com.google.android.apps.aicore.service.BIND_SERVICE', 'com.google.android.providers.gsf.permission.READ_GSERVICES',
  'xyz.marra.android.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION', 'xyz.marra.android.emulator.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
]);
const blocked = (id, reason) => check('apk.' + id, 'blocked', { reason });

export function androidTools() {
  const windows = process.platform === 'win32', exe = windows ? '.exe' : '';
  const javaBin = process.env.JAVA_HOME && join(process.env.JAVA_HOME, 'bin', 'java' + exe);
  const found = { java: javaBin && existsSync(javaBin) ? javaBin : 'java' };
  const roots = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'), join(homedir(), 'Android', 'Sdk'), join(homedir(), 'Library', 'Android', 'sdk')];
  for (const root of roots.filter(Boolean)) {
    const folder = join(root, 'build-tools');
    if (!existsSync(folder)) continue;
    const versions = readdirSync(folder).filter(v => /^\d+\.\d+\.\d+$/.test(v)).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    for (const version of versions) {
      const build = join(folder, version), aapt = join(build, 'aapt2' + exe), jar = join(build, 'lib', 'apksigner.jar'), signer = join(build, 'apksigner');
      if (!found.aapt && existsSync(aapt)) found.aapt = aapt;
      if (!found.signerJar && existsSync(jar)) found.signerJar = jar;
      if (!windows && !found.signer && existsSync(signer)) found.signer = signer;
      if (found.aapt && (found.signerJar || found.signer)) return found;
    }
  }
  return found;
}
const run = (command, args) => spawnSync(command, args, { encoding: 'utf8', windowsHide: true, timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
function xmlTree(text) {
  const stack = [], result = { permissions: [], application: {} };
  for (const line of text.split(/\r?\n/)) {
    const tag = /^(\s*)E: ([\w.-]+)/.exec(line);
    if (tag) {
      while (stack.length && stack.at(-1).indent >= tag[1].length) stack.pop();
      stack.push({ name: tag[2], indent: tag[1].length }); continue;
    }
    if (stack.length === 1 && stack[0].name === 'manifest') {
      const pkg = /^\s*A: package="([^"]+)"/.exec(line); if (pkg) result.pkg = pkg[1];
    }
    if (stack.length !== 2) continue;
    const attr = /^\s*A: (?:http:\/\/schemas\.android\.com\/apk\/res\/android|android):([\w]+)\(0x[0-9a-f]+\)=(.*)/.exec(line);
    if (!attr) continue;
    const [, key, value] = attr, el = stack[1].name;
    if (el === 'application' && ['debuggable', 'usesCleartextTraffic', 'allowBackup'].includes(key)) {
      result.application[key] = value === 'true' ? true : value === 'false' ? false : null;
    }
    if (el === 'application' && key === 'name') result.applicationClass = /^"([^"]+)"/.exec(value)?.[1];
    if (/^uses-permission(?:-sdk-(?:23|m))?$/.test(el) && key === 'name') result.permissions.push(/^"([^"]+)"/.exec(value)?.[1] ?? '');
  }
  return result;
}
function manifestChecks(entries, sdk, snapshot) {
  let manifest;
  try {
    manifest = binaryManifest(entries.get('AndroidManifest.xml'));
    if (sdk.aapt) {
      const call = run(sdk.aapt, ['dump', 'xmltree', '--file', 'AndroidManifest.xml', snapshot]);
      if (call.error) return { checks: manifestIds.map(id => blocked(id, 'aapt2 could not examine the snapshot')) };
      if (call.status !== 0) throw new Error('aapt2 refused manifest');
      const other = xmlTree(call.stdout);
      if (manifest.pkg !== other.pkg || manifest.applicationClass !== other.applicationClass || manifest.permissions.join('\n') !== other.permissions.join('\n') ||
        ['debuggable', 'usesCleartextTraffic', 'allowBackup'].some(key => manifest.application[key] !== other.application[key])) throw new Error('Manifest readers disagree');
    }
  } catch {
    return { checks: [check('apk.manifest', 'fail', { reason: 'Missing, malformed or ambiguous Android binary manifest' }),
      ...manifestIds.slice(1).map(id => blocked(id, 'Manifest could not be verified'))] };
  }
  const checks = [check('apk.manifest', 'pass', { reader: sdk.aapt ? 'aapt2 and AXML' : 'AXML' })];
  for (const [key, id] of [['debuggable', 'debuggable'], ['usesCleartextTraffic', 'cleartext'], ['allowBackup', 'backup']]) {
    const value = manifest.application[key], pass = value === false || key === 'debuggable' && value === undefined;
    checks.push(check('apk.' + id, pass ? 'pass' : 'fail', { value: value === undefined ? 'absent' : value === null ? 'unresolved' : value }));
  }
  return { manifest, checks };
}
function engineAssets(entries) {
  const expected = new Map();
  try {
    expected.set('marra/counterparty-prefixes.json', regular(join(repo, 'engine/ts/src/counterparty-prefixes.json'), 1024 * 1024));
    for (const [source, prefix] of [['engine/numbers', 'marra/numbers/'], ['engine/kotlin/src/main/resources/marra', 'marra/']]) {
      const tree = directory(join(repo, source));
      if (tree.forbidden.length || !tree.entries.size) throw new Error('Incomplete source inputs');
      for (const [name, bytes] of tree.entries) expected.set(prefix + name, bytes);
    }
  } catch { return blocked('engine-assets', 'Canonical engine asset sources unavailable'); }
  const findings = [];
  for (const [name, bytes] of expected) {
    const actual = entries.get(name);
    if (!actual || !actual.equals(bytes)) findings.push({ ...fingerprint(name, actual ?? bytes), reason: actual ? 'bytes differ' : 'missing' });
  }
  for (const [name, bytes] of entries) if (name.startsWith('marra/') && !expected.has(name)) findings.push({ ...fingerprint(name, bytes), reason: 'unexpected asset' });
  return check('apk.engine-assets', findings.length ? 'fail' : 'pass', { expected: expected.size, findings });
}
function signing(sdk, file, archive) {
  if (!sdk.signerJar && !sdk.signer) return blocked('signing', 'Android build-tools apksigner unavailable');
  const args = ['verify', '--verbose', '--print-certs', file];
  const call = sdk.signerJar ? run(sdk.java, ['-jar', sdk.signerJar, ...args]) : run(sdk.signer, args);
  if (call.error) return blocked('signing', 'apksigner could not run');
  const output = call.stdout + '\n' + call.stderr;
  const schemes = {};
  for (const m of output.matchAll(/^Verified using (v[1-4](?:\.\d+)?)[^\r\n]*:\s*(true|false)\s*$/gmi)) schemes[m[1]] = m[2].toLowerCase() === 'true';
  if (call.status !== 0) {
    const signed = archive.signingBlock || [...archive.entries.keys()].some(n => /^META-INF\/[^/]+\.(?:SF|RSA|DSA|EC)$/i.test(n));
    if (!signed && /Missing META-INF\/MANIFEST\.MF|No JAR signatures|No JAR entries covered|not signed/i.test(output)) {
      return check('apk.signing', 'blocked', { reason: 'Unsigned APK', schemes });
    }
    return check('apk.signing', 'fail', { reason: 'APK signature verification failed', schemes });
  }
  const certs = [...output.matchAll(/^Signer #(\d+) certificate SHA-256 digest:\s*([a-f0-9]{64})\s*$/gmi)];
  const count = Number(/^Number of signers:\s*(\d+)/mi.exec(output)?.[1]);
  const certificates = certs.map(m => m[2].toLowerCase());
  const debug = /^Signer #\d+ certificate DN:.*(?:^|[, =])Android Debug(?:$|[, ])/im.test(output);
  const verified = count > 0 && count === certs.length && certs.every((m, i) => Number(m[1]) === i + 1) && schemes.v2 && schemes.v3 && !debug;
  return check('apk.signing', verified ? 'pass' : 'fail', { schemes, certificates,
    reason: debug ? 'Android debug certificate' : verified ? 'Verified v2 and v3 release signing' : 'Required signing schemes or signer evidence missing' });
}
export function apkChecks(bytes, sdk) {
  let archive;
  try { archive = unpack(bytes); }
  catch { return [check('apk.archive', 'fail', { reason: 'Invalid, ambiguous or unsupported APK ZIP' }), ...apkIds.slice(1).map(id => blocked(id, 'APK ZIP could not be inspected'))]; }
  const { entries } = archive;
  const checks = [check('apk.archive', 'pass', { files: entries.size }), ...scanEntries('apk', entries), engineAssets(entries)];
  let scratch, snapshot;
  try {
    if (sdk.aapt || sdk.signerJar || sdk.signer) {
      scratch = mkdtempSync(join(tmpdir(), 'marra-release-audit-'));
      snapshot = join(scratch, 'artifact.apk'); writeFileSync(snapshot, bytes, { flag: 'wx', mode: 0o600 });
    }
    const { manifest, checks: xml } = manifestChecks(entries, sdk, snapshot);
    checks.push(...xml, signing(sdk, snapshot, archive));
    const name = manifest?.applicationClass;
    const qualified = typeof name === 'string' && (name.startsWith('.') ? manifest.pkg + name : name.includes('.') ? name : manifest.pkg + '.' + name);
    const application = qualified ? 'L' + qualified.replaceAll('.', '/') + ';' : null;
    let dex;
    try {
      const files = [...entries].filter(([name]) => /^classes(?:[1-9]\d*)?\.dex$/.test(name));
      if (!entries.has('classes.dex') || files.some(([name]) => name === 'classes1.dex')) throw new Error('Missing DEX');
      dex = files.map(([, data]) => inspectDex(data, application));
    } catch {
      dex = null;
      const debug = checks.find(row => row.id === 'apk.debug-provider');
      if (debug.result === 'pass') { debug.result = 'blocked'; debug.detail.reason = 'Release DEX could not be decoded'; }
    }
    const configs = dex?.flatMap(item => item.configs), config = configs?.length === 1 && configs[0];
    const flavour = config && ['sideload', 'production', 'emulator'].includes(config.FLAVOR) ? config.FLAVOR : 'unverified';
    const installs = dex?.flatMap(item => item.installs);
    const provider = dex && dex.reduce((n, item) => n + item.factories, 0) === 1 && installs.length === 1 && installs[0];
    const wired = provider && application && reachableInitializer(dex, application);
    checks.push(check('apk.play-integrity', wired ? 'pass' : provider ? 'blocked' : 'fail', { reason: wired
      ? 'Manifest application reaches the production Firebase initializer that installs Play Integrity for the new Firebase app'
      : provider ? 'Could not establish a path from the registered application through the Firebase initializer' : 'Missing or unverified Play Integrity installer' }));
    if (!manifest || !dex || flavour === 'unverified') checks.push(blocked('permissions', 'Manifest or release flavour evidence unavailable'));
    else {
      const permissions = [...new Set(manifest.permissions)].sort(), hasSms = permissions.includes(sms);
      const valid = manifest.pkg === 'xyz.marra.android' && config.BUILD_TYPE === 'release' && ['sideload', 'production'].includes(flavour) && hasSms === (flavour === 'sideload');
      checks.push(check('apk.permissions', valid ? 'pass' : 'fail', { flavour, receiveSms: hasSms,
        permissions: permissions.map(p => publicPermissions.has(p) ? p : '[permission-' + sha(p).slice(0, 12) + ']') }));
    }
  } finally {
    if (snapshot && existsSync(snapshot)) unlinkSync(snapshot);
    if (scratch) rmdirSync(scratch);
  }
  return checks;
}
