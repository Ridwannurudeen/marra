import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { audit } from '../audit.mjs';
import { androidTools } from '../apk.mjs';
import { scanEntries } from '../scan.mjs';
import { dex, fixture, hash, manifest, readerJS, repo, zip } from './fixtures.mjs';

const javaSource = fileURLToPath(new URL('SignFixture.java', import.meta.url));
const options = f => ({ apk: f.apk, webDist: f.web, unknownDist: f.unknown, out: f.out });
const check = (receipt, id) => {
  const found = receipt.checks.find(row => row.id === id);
  assert.ok(found, 'Missing expected check ' + id);
  return found;
};
const inspect = f => audit(options(f), {});
const publicToken = 'aaaa0000-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const publicKey = 'AIza' + 'A'.repeat(35);
const privateKeyBody = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7VJTUt9Us8cCJ';
const privateMarker = ['-----BEGIN ', 'PRIVATE KEY-----\n', privateKeyBody, '\n-----END PRIVATE KEY-----'].join('');
const cname = 'fixture-user-private-734';

test('the independent planted checks fail and neither receipt nor stdout discloses the evidence', async t => {
  const f = fixture(t);
  f.entries.set('AndroidManifest.xml', manifest({ debug: true }));
  f.entries.set('assets/' + cname + '.json', Buffer.concat([
    Buffer.from([0xff]), Buffer.from('App Check debug token: ' + publicToken + '\n' + privateMarker + '\n' + publicKey, 'utf16le'),
  ]));
  f.entries.set('classes2.dex', Buffer.concat([dex, Buffer.from('Lcom/google/firebase/appcheck/debug/DebugAppCheckProviderFactory;')]));
  f.pack();
  f.write(join(f.web, 'assets/' + cname + '.map'), '{}');
  f.write(join(f.web, 'assets/main.js'), readerJS + '\nself.FIREBASE_APPCHECK_DEBUG_TOKEN="' + publicToken + '";\n//# sourceMappingURL=' + cname + '.map');
  f.write(join(f.unknown, 'assets/extra.txt'), privateMarker + '\nPUBLIC-SYNTHETIC-MARKER');
  const run = spawnSync(process.execPath, ['tools/release-audit/audit.mjs', '--apk', f.apk, '--web-dist', f.web, '--unknown-dist', f.unknown, '--out', f.out], { cwd: repo, encoding: 'utf8' });
  assert.equal(run.status, 1);
  const raw = readFileSync(f.out, 'utf8'), receipt = JSON.parse(raw);
  for (const id of ['apk.debuggable', 'apk.debug-provider', 'apk.debug-token', 'apk.private-key', 'web.debug-token', 'web.debug-provider', 'web.source-maps', 'unknown.private-key']) {
    assert.equal(check(receipt, id).result, 'fail', id);
  }
  assert.equal(check(receipt, 'apk.public-api-key').result, 'pass');
  assert.ok(raw.includes(hash(publicKey).slice(0, 12)));
  assert.equal(existsSync(f.out + '.sha256'), false);
  for (const secret of [publicToken, publicKey, cname, privateMarker, f.root, repo, 'PUBLIC-SYNTHETIC-MARKER']) {
    assert.ok(![raw, run.stdout, run.stderr].some(value => value.includes(secret)), 'Public output disclosed fixture material');
  }
});

test('the signed clean fixture passes the real verifier and CLI and receives a digest of the exact JSON bytes', async t => {
  const f = fixture(t), sdk = androidTools();
  if (!sdk.signerJar) { t.skip('Android build-tools apksigner is required for the signed integration fixture'); return; }
  const signed = join(f.root, 'signed.apk');
  const sign = spawnSync(sdk.java, ['--add-exports', 'java.base/sun.security.tools.keytool=ALL-UNNAMED',
    '--add-exports', 'java.base/sun.security.x509=ALL-UNNAMED', '-classpath', sdk.signerJar, javaSource, f.apk, signed, 'Synthetic Fixture'], { encoding: 'utf8' });
  assert.equal(sign.status, 0, 'The temporary fixture must actually be signed');
  const run = spawnSync(process.execPath, ['tools/release-audit/audit.mjs', '--apk', signed, '--web-dist', f.web, '--unknown-dist', f.unknown, '--out', f.out], { cwd: repo, encoding: 'utf8' });
  const raw = readFileSync(f.out), receipt = JSON.parse(raw);
  assert.equal(run.status, 0, JSON.stringify(receipt.checks.filter(row => row.result !== 'pass')));
  assert.deepEqual(JSON.parse(run.stdout), receipt);
  assert.equal(receipt.result, 'pass');
  assert.equal(check(receipt, 'apk.signing').detail.schemes.v2, true);
  assert.equal(check(receipt, 'apk.signing').detail.schemes.v3, true);
  assert.match(check(receipt, 'apk.signing').detail.certificates[0], /^[a-f0-9]{64}$/);
  assert.equal(receipt.artifacts.apk.sha256, hash(readFileSync(signed)));
  assert.equal(receipt.artifacts.apk.size, readFileSync(signed).length);
  assert.equal(readFileSync(f.out + '.sha256', 'utf8').trim(), hash(raw));
  const altered = Buffer.from(readFileSync(signed));
  altered.writeUInt16LE(1, altered.length - 2);
  f.write(signed, Buffer.concat([altered, Buffer.from([42])]));
  const damaged = audit({ ...options(f), apk: signed }, sdk);
  assert.equal(check(damaged, 'apk.archive').result, 'pass');
  assert.equal(check(damaged, 'apk.signing').result, 'fail');
  assert.equal(existsSync(f.out + '.sha256'), false);
  const blocked = await inspect(f);
  assert.equal(blocked.result, 'blocked');
  assert.equal(existsSync(f.out + '.sha256'), false);
});

test('the fallback manifest decodes UTF-8 and UTF-16 and keeps the exact flavour independent of the filename', async t => {
  const f = fixture(t);
  for (const utf8 of [false, true]) {
    f.entries.set('AndroidManifest.xml', manifest({ utf8, debug: false })); f.pack();
    const r = await inspect(f);
    for (const id of ['apk.debuggable', 'apk.cleartext', 'apk.backup', 'apk.permissions', 'apk.play-integrity', 'apk.engine-assets']) assert.equal(check(r, id).result, 'pass', id);
    assert.equal(check(r, 'apk.permissions').detail.flavour, 'sideload');
    assert.equal(check(r, 'apk.signing').result, 'blocked');
    assert.equal(check(r, 'unknown.enterprise-provider').detail.mode, 'inert');
  }
  f.entries.set('AndroidManifest.xml', manifest({ cleartext: true, backup: true, sms: false })); f.pack();
  const r = await inspect(f);
  for (const id of ['apk.cleartext', 'apk.backup', 'apk.permissions']) assert.equal(check(r, id).result, 'fail');
});

test('resource, service-account, dotenv, missing and surplus engine asset findings stay distinct', async t => {
  const f = fixture(t);
  f.entries.set('resources.arsc', Buffer.from('{"client_email":"synthetic@sample.iam.gserviceaccount.com"}', 'utf16le'));
  f.entries.set('assets/config.txt', 'export VITE_FIREBASE_MODE=fixture\n'); f.entries.delete('marra/numbers/en.json');
  f.entries.set('marra/numbers/unexpected.json', '{}'); f.entries.set('marra/counterparty-prefixes.json', '[]'); f.pack();
  f.write(join(f.web, 'assets/a.json'), '{"private_key":"PUBLIC-FIXTURE"}');
  const r = await inspect(f);
  for (const id of ['apk.service-account', 'apk.dotenv', 'apk.engine-assets', 'web.service-account']) assert.equal(check(r, id).result, 'fail', id);
  assert.ok(!JSON.stringify(r).includes('synthetic@'));
});

test('provider evidence comes from a referenced installation and the active companion must supply it too', async t => {
  const f = fixture(t);
  f.write(join(f.web, 'assets/decoy.js'), readerJS);
  f.write(join(f.web, 'assets/main.js'), 'console.log("ReCaptchaEnterpriseProvider exchangeRecaptchaEnterpriseToken");');
  f.write(join(f.unknown, 'index.html'), '<script type="module" src="/assets/app.js"></script>');
  f.write(join(f.unknown, 'assets/app.js'), 'console.log("active");');
  const no = await inspect(f);
  for (const id of ['web.enterprise-provider', 'unknown.enterprise-provider']) assert.equal(check(no, id).result, 'fail');
  f.write(join(f.web, 'assets/main.js'), 'import("./decoy.js");');
  assert.equal(check(await inspect(f), 'web.enterprise-provider').result, 'blocked');
  f.write(join(f.web, 'assets/main.js'), 'import "./decoy.js";');
  f.write(join(f.unknown, 'assets/app.js'), readerJS);
  const yes = await inspect(f);
  for (const id of ['web.enterprise-provider', 'unknown.enterprise-provider']) assert.equal(check(yes, id).result, 'pass');
});

test('unused provider setup and unreachable dynamic imports cannot satisfy Enterprise installation', async t => {
  const f = fixture(t);
  for (const text of ['function unused(){' + readerJS + '}', 'if(false){' + readerJS + '}', 'const unused=()=>import("./decoy.js");']) {
    f.write(join(f.web, 'assets/decoy.js'), readerJS);
    f.write(join(f.web, 'assets/main.js'), text);
    assert.equal(check(await inspect(f), 'web.enterprise-provider').result, 'fail');
  }
});

test('a defensive guard is not a debug marker, while app-side debug activation is reported', async t => {
  const f = fixture(t);
  f.write(join(f.web, 'assets/main.js'), readerJS + '\nif("FIREBASE_APPCHECK_DEBUG_TOKEN" in globalThis) throw Error("refused");');
  const r = await inspect(f);
  assert.equal(check(r, 'web.debug-token').result, 'pass');
  assert.equal(check(r, 'web.debug-provider').result, 'pass');
  f.write(join(f.web, 'assets/main.js'), readerJS + '\ninitializeDebugMode();');
  assert.equal(check(await inspect(f), 'web.debug-provider').result, 'fail');
});

test('map comments, a companion root route and both independently weakened CSPs fail', async t => {
  const f = fixture(t);
  f.write(join(f.web, 'assets/extra.css'), '/*# sourceMappingURL=data:application/json;base64,e30= */');
  f.write(join(f.unknown, 'sw.js'), 'void 0');
  f.write(f.web + '.nginx.conf', 'add_header Content-Security-Policy "script-src \'unsafe-eval\'; connect-src \'self\'" always;\n');
  f.write(f.unknown + '.nginx.conf', 'add_header Content-Security-Policy "script-src \'self\'; connect-src https://*.example.test" always;\n');
  const r = await inspect(f);
  for (const id of ['web.source-maps', 'unknown.layout', 'web.csp', 'unknown.csp']) assert.equal(check(r, id).result, 'fail', id);
});

test('the receipt binds both tree inventories, changing paths, lengths, both nginx files and the executable tool', async t => {
  const f = fixture(t), first = await inspect(f);
  for (const name of ['apk', 'web', 'unknown', 'webCsp', 'unknownCsp']) {
    assert.match(first.artifacts[name].sha256, /^[0-9a-f]{64}$/);
    assert.ok(first.artifacts[name].size > 0);
  }
  assert.equal(first.tool.entrySha256, hash(readFileSync(join(repo, 'tools/release-audit/audit.mjs'))));
  assert.match(first.tool.sha256, /^[0-9a-f]{64}$/);
  const entries = Object.keys(first.tool.modules).sort().map(name => {
    const bytes = readFileSync(join(repo, 'tools/release-audit', name));
    assert.equal(first.tool.modules[name], hash(bytes)); return [name, bytes.length, hash(bytes)];
  });
  assert.equal(first.tool.sha256, hash(JSON.stringify(entries)));
  assert.match(first.utc, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  renameSync(join(f.web, 'assets/main.js'), join(f.web, 'assets/renamed.js'));
  const second = await inspect(f);
  assert.notEqual(first.artifacts.web.sha256, second.artifacts.web.sha256);
  assert.equal(first.artifacts.web.size, second.artifacts.web.size);
  assert.equal(first.artifacts.unknown.sha256, second.artifacts.unknown.sha256);
  assert.equal(first.checks.length, new Set(first.checks.map(row => row.id)).size);
});

test('malformed or ambiguous ZIPs and partial inputs never certify', async t => {
  const f = fixture(t);
  for (const extra of [['classes.dex', dex], ['../separate/entry', 'x']]) {
    f.write(f.apk, zip([...f.entries, extra]));
    const r = await inspect(f);
    assert.equal(check(r, 'apk.archive').result, 'fail');
    assert.equal(existsSync(f.out + '.sha256'), false);
  }
  f.pack(); renameSync(f.unknown, f.unknown + '-removed');
  const partial = await inspect(f);
  assert.equal(check(partial, 'unknown.layout').result, 'blocked');
  assert.equal(check(partial, 'web.enterprise-provider').result, 'pass');
});

test('a prohibited shipped entry fails without opening it or claiming a complete tree fingerprint', async t => {
  const f = fixture(t);
  mkdirSync(join(f.web, '.env.fixture-directory'));
  const r = await inspect(f);
  assert.equal(check(r, 'web.dotenv').result, 'fail');
  assert.equal(check(r, 'web.contents').result, 'blocked');
  assert.deepEqual(r.artifacts.web, { sha256: null, size: null });
  assert.equal(check(r, 'web.private-key').result, 'blocked');
});

test('MUTF-8 encoded NUL, odd UTF-16 alignment and escaped JavaScript marker spellings are scanned', () => {
  const markers = new Map([
    ['classes.dex', Buffer.concat([Buffer.from([0xc0, 0x80]), Buffer.from('VITE_FIXTURE_MODE=synthetic'), Buffer.from([0xc0, 0x80])])],
    ['resources.arsc', Buffer.concat([Buffer.from([99]), Buffer.from(privateMarker, 'utf16le')])],
  ]);
  const a = scanEntries('apk', markers);
  assert.equal(a.find(c => c.id === 'apk.dotenv').result, 'fail');
  assert.equal(a.find(c => c.id === 'apk.private-key').result, 'fail');
  const b = scanEntries('web', new Map([['assets/a.js', Buffer.from('self["FIREB\\u0041SE_APPCHECK_DEBUG_TOKEN"]=true;')]]));
  assert.equal(b.find(c => c.id === 'web.debug-token').result, 'fail');
});

test('public Java package metadata is distinguished from dotenv content with the same extension', () => {
  const entries = new Map([['sdk.properties', Buffer.from('version=1.2.3\nclient=fixture\n')]]);
  assert.equal(scanEntries('apk', entries).find(c => c.id === 'apk.dotenv').result, 'pass');
  entries.set('sdk.properties', Buffer.from('VITE_FIXTURE_MODE=synthetic\n'));
  assert.equal(scanEntries('apk', entries).find(c => c.id === 'apk.dotenv').result, 'fail');
});

test('the CLI refuses output inside an input root or on a protected filename', async t => {
  const f = fixture(t);
  for (const path of [join(f.web, 'receipt.json'), join(f.root, '.env.fixture'), f.apk, f.web + '.nginx.conf']) {
    const run = spawnSync(process.execPath, ['tools/release-audit/audit.mjs', '--apk', f.apk, '--web-dist', f.web, '--unknown-dist', f.unknown, '--out', path], { cwd: repo, encoding: 'utf8' });
    assert.notEqual(run.status, 0);
    assert.ok(!run.stderr.includes(f.root));
  }
  assert.ok(!existsSync(join(f.web, 'receipt.json')));
});
