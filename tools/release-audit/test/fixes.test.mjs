import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scanEntries } from '../scan.mjs';
import { csp, webChecks } from '../web.mjs';
import { readerJS } from './fixtures.mjs';

const find = (rows, id) => rows.find(row => row.id === id);
const scan = (scope, entries) => scanEntries(scope, new Map(Object.entries(entries).map(([name, text]) => [name, Buffer.from(text)])));

// RFC 6455 WebSocket magic GUID, ML Kit's native barcode UUID, and the Material 3 docs anchor
// are all bare UUIDv4 constants with no App Check debug context: they must not fail the scan.
const bareUuidFiles = {
  'classes6.dex': '258EAFA5-E914-47DA-95CA-C5AB0DC85B11',
  'lib/x86_64/libbarhopper_v3.so': '0d5dafd8-d08f-4093-bdbd-4e47f0fe3330',
  'google/apps/card/v1/card.proto': '9134ac95-678e-49ae-a50a-e71948011b05',
};
for (const [name, text] of Object.entries(bareUuidFiles)) test('a bare UUIDv4 constant is not an App Check debug token: ' + name, () => {
  assert.equal(find(scan('apk', { [name]: text }), 'apk.debug-token').result, 'pass');
});

test('a debug-token key bound to a UUID still fails the APK debug-token scan', () => {
  const r = scan('apk', { 'assets/appconfig.json': '{"appcheck_debug_token":"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"}' });
  assert.equal(find(r, 'apk.debug-token').result, 'fail');
});

const pemHeaderOnly = '-----BEGIN PRIVATE KEY-----';
const privateKeyBody = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7VJTUt9Us8cCJ';
const privateKey = '-----BEGIN PRIVATE KEY-----\n' + privateKeyBody + '\n-----END PRIVATE KEY-----';

test('a lone PEM delimiter is not a private key', () => {
  assert.equal(find(scan('apk', { 'classes6.dex': pemHeaderOnly }), 'apk.private-key').result, 'pass');
  assert.equal(find(scan('web', { 'assets/a.js': pemHeaderOnly }), 'web.private-key').result, 'pass');
});

test('a PEM header followed by a base64 body is still a private key', () => {
  assert.equal(find(scan('apk', { 'classes6.dex': privateKey }), 'apk.private-key').result, 'fail');
  assert.equal(find(scan('web', { 'assets/a.js': privateKey }), 'web.private-key').result, 'fail');
});

test('the SDK\'s internal exchangeDebugToken constant is not a debug provider', () => {
  assert.equal(find(scan('web', { 'assets/index.js': 'dO="exchangeDebugToken"' }), 'web.debug-provider').result, 'pass');
});

test('the SDK debug token log template and a defensive guard are not debug tokens', () => {
  assert.equal(find(scan('web', { 'assets/index.js': 'Firebase App Check debug token: ${t}' }), 'web.debug-token').result, 'pass');
  assert.equal(find(scan('web', { 'assets/index.js': `'FIREBASE_APPCHECK_DEBUG_TOKEN' in self` }), 'web.debug-token').result, 'pass');
});

test('a debug-token assignment or an injected VITE token still fails the web scan', () => {
  assert.equal(find(scan('web', { 'assets/a.js': 'FIREBASE_APPCHECK_DEBUG_TOKEN="secret-value-123"' }), 'web.debug-token').result, 'fail');
  assert.equal(find(scan('web', { 'assets/a.js': 'VITE_APPCHECK_DEBUG_TOKEN' }), 'web.debug-token').result, 'fail');
  assert.equal(find(scan('web', { 'assets/a.js': 'debug_token: "literal-token-value"' }), 'web.debug-token').result, 'fail');
});

test('global scanning reports every distinct secret in a file, not just the first match', () => {
  const second = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDXcy91OTsD7BnB';
  const another = '-----BEGIN PRIVATE KEY-----\n' + second + '\n-----END PRIVATE KEY-----';
  const r = scan('apk', { 'classes.dex': privateKey + '\nAND A SECOND\n' + another });
  const pk = find(r, 'apk.private-key');
  assert.equal(pk.result, 'fail');
  assert.equal(pk.detail.count, 2);
});

test('an emulator loopback origin fails the release CSP check', () => {
  const nginx = 'add_header Content-Security-Policy "default-src \'none\'; connect-src http://127.0.0.1:9099 http://127.0.0.1:8080" always;\n';
  assert.equal(csp('web', Buffer.from(nginx)).result, 'fail');
});

test('an emulator dist fails the production-config check', () => {
  const index = '<meta http-equiv="Content-Security-Policy" content="connect-src http://127.0.0.1:9099 http://127.0.0.1:8080">\n'
    + '<script type="module" src="/assets/main.js"></script>';
  const results = webChecks('web', { entries: new Map([['index.html', Buffer.from(index)], ['assets/main.js', Buffer.from(readerJS)]]), forbidden: [] }, csp('web', null));
  assert.equal(find(results, 'web.production-config').result, 'fail');
});

const script = '<script type="module" crossorigin src="/assets/main.js"></script>';
const selfScript = "default-src 'none'; script-src 'self'";
const meta = policy => '<meta http-equiv="Content-Security-Policy" content="' + policy + '">';
const page = (head, entry = script) => '<!doctype html><html><head>' + head + '</head><body>' + entry + '</body></html>';
const viteIndex = page(meta(selfScript));
const nginx = policy => 'add_header Content-Security-Policy "' + policy + '; connect-src \'none\'" always;\n';
function enterprise(code, html = viteIndex, extra = {}, header = nginx(selfScript)) {
  const entries = new Map(Object.entries({ 'index.html': html, 'assets/main.js': code, ...extra }).map(([name, value]) => [name, Buffer.from(value)]));
  return webChecks('web', { entries, forbidden: [] }, csp('web', header === null ? null : Buffer.from(header))).find(row => row.id === 'web.enterprise-provider');
}

test('a real Vite-shaped document (CSP meta plus crossorigin module script) still certifies the Enterprise provider', () => {
  assert.equal(enterprise(readerJS).result, 'pass');
});

test('a real Vite-shaped document without the Enterprise wiring fails', () => {
  assert.equal(enterprise('console.log("no app check");').result, 'fail');
});

for (const [label, policy] of [
  ['default source', "default-src 'none'"],
  ['script source', "default-src 'self'; script-src 'none'"],
  ['script element source', "script-src 'self'; script-src-elem 'none'"],
  ['conditional script source', "script-src 'self' 'strict-dynamic' 'nonce-fictional'"],
  ['sandbox', "script-src 'self'; sandbox"],
  ['a combined policy list', "script-src 'self', script-src 'none'"],
]) test('a module cannot certify under ' + label + ' restrictions', () => {
  assert.equal(enterprise(readerJS, page(meta(policy))).result, 'blocked');
  assert.equal(enterprise(readerJS, page(''), {}, nginx(policy)).result, 'blocked');
});

test('every applicable document policy must admit the external entry', () => {
  const deny = meta("script-src 'none'");
  for (const tags of [meta(selfScript) + deny, deny + meta(selfScript)])
    assert.equal(enterprise(readerJS, page(tags)).result, 'blocked');
  assert.equal(enterprise(readerJS, viteIndex, {}, nginx("default-src 'none'")).result, 'blocked');
  assert.equal(enterprise(readerJS, viteIndex, {}, null).result, 'blocked');
  assert.equal(enterprise(readerJS, viteIndex, {}, nginx(selfScript) + 'location = /index.html { ' + nginx("script-src 'none'") + ' }').result, 'blocked');
});

test('the script element directive can explicitly permit a same-origin module', () => {
  const policy = "default-src 'none'; script-src 'none'; script-src-elem 'self'";
  assert.equal(enterprise(readerJS, page(meta(policy)), {}, nginx(policy)).result, 'pass');
});

test('a same-origin source does not authorize inline JavaScript', () => {
  const inline = '<script type="module">' + readerJS + '</script>';
  assert.equal(enterprise(readerJS, page(meta(selfScript), inline)).result, 'blocked');
});

for (const [label, line] of [['LF', '\n'], ['CRLF', '\r\n']]) {
  const key = ['-----BEGIN PRIVATE KEY-----', 'Q'.repeat(64), '-----END PRIVATE KEY-----'].join(line);
  for (const [format, source] of [
    ['JS', readerJS + '\nconst sample=' + JSON.stringify(key)],
    ['JSON', JSON.stringify({ sample: key })],
  ]) test('a complete ' + label + ' PEM inside a ' + format + ' string is reported safely', () => {
    const result = find(scan('web', { ['assets/fixture.' + format.toLowerCase()]: source }), 'web.private-key');
    assert.equal(result.result, 'fail');
    assert.ok(!JSON.stringify(result).includes('QQQQ'));
  });
}

test('a traditional PEM with encryption headers and a wrapped body is detected', () => {
  const key = ['-----BEGIN RSA PRIVATE KEY-----', 'Proc-Type: 4,ENCRYPTED', 'DEK-Info: AES-128-CBC,' + 'A'.repeat(32),
    '', 'Q'.repeat(20), 'Q'.repeat(20), '-----END RSA PRIVATE KEY-----'].join('\n');
  assert.equal(find(scan('apk', { 'assets/fixture.txt': key }), 'apk.private-key').result, 'fail');
  assert.equal(find(scan('web', { 'assets/fixture.js': 'const sample=' + JSON.stringify(key) }), 'web.private-key').result, 'fail');
});

test('distinct serialized PEM bodies sharing their first line have distinct public fingerprints', () => {
  const keys = ['Q', 'R'].map(ch => ['-----BEGIN PRIVATE KEY-----', 'A'.repeat(64), ch.repeat(64), '-----END PRIVATE KEY-----'].join('\n'));
  const result = find(scan('web', { 'assets/config.json': JSON.stringify(keys) }), 'web.private-key');
  assert.equal(result.detail.count, 2);
});

test('serialized PEM recognizes escaped base64 slashes and JavaScript newline escapes', () => {
  const key = ['-----BEGIN PRIVATE KEY-----', 'A/'.repeat(32), '-----END PRIVATE KEY-----'].join('\n');
  for (const line of ['\\n', '\\x0A', '\\u000A', '\\u{A}']) {
    const literal = JSON.stringify(key).replaceAll('\\n', line).replaceAll('/', '\\/');
    assert.equal(find(scan('web', { 'assets/sample.js': 'const fixture=' + literal }), 'web.private-key').result, 'fail');
  }
});

for (const route of ['/exchangeDebugToken', 'https://firebaseappcheck.googleapis.com/v1/projects/p/apps/a:exchangeDebugToken'])
  test('a direct fetch of the debug exchange fails for ' + (route.startsWith('/') ? 'the relative route' : 'the Firebase action'), () => {
    assert.equal(find(scan('web', { 'assets/sample.js': 'fetch(' + JSON.stringify(route) + ');' }), 'web.debug-provider').result, 'fail');
  });

for (const value of ['true', '"synthetic-fixture-value"']) test('a configured global debug property fails both checks for ' + (value === 'true' ? 'a boolean' : 'a string'), () => {
  const rows = scan('web', { 'assets/sample.js': 'Object.assign(self,{"FIREBASE_APPCHECK_DEBUG_TOKEN":' + value + '});' });
  for (const id of ['web.debug-token', 'web.debug-provider']) assert.equal(find(rows, id).result, 'fail', id);
});

test('literal debug-property writes are distinguished from reads of the same property', () => {
  const key = '"FIREBASE_APPCHECK_DEBUG_TOKEN"';
  for (const [code, expected] of [
    ['Object.assign(self,{FIREBASE_APPCHECK_DEBUG_TOKEN:true})', 'fail'],
    ['Object.assign(self,{[' + key + ']:true})', 'fail'],
    ['Object.defineProperty(globalThis,' + key + ',{value:true})', 'fail'],
    ['Reflect.set(self,' + key + ',true)', 'fail'],
    ['Object.hasOwn(self,' + key + ')', 'pass'],
  ]) {
    const rows = scan('web', { 'assets/sample.js': code });
    for (const id of ['web.debug-token', 'web.debug-provider']) assert.equal(find(rows, id).result, expected);
  }
});

test('an Android XML string resource binds the debug setting to its value', () => {
  const uuid = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const rows = scan('apk', { 'assets/config.xml': '<resources><string name="firebase_appcheck_debug_token">' + uuid + '</string></resources>' });
  assert.equal(find(rows, 'apk.debug-token').result, 'fail');
  assert.ok(!JSON.stringify(rows).includes(uuid));
});

test('an unresolved debug setting named in a binary Android resource blocks certification', () => {
  const header = Buffer.from([2, 0, 12, 0, 0, 0, 0, 0]);
  const resource = Buffer.concat([header, Buffer.from('firebase_appcheck_debug_token\0', 'utf16le')]);
  const rows = scanEntries('apk', new Map([['resources.arsc', resource]]));
  assert.equal(find(rows, 'apk.debug-token').result, 'blocked');
});

for (const [host, expected] of [
  ['127.0.0.2', 'fail'], ['127.1', 'fail'], ['[0:0:0:0:0:0:0:1]', 'fail'], ['10.0.2.2', 'fail'],
  ['demo-fixture.firebaseapp.com', 'fail'], ['localhost.example.test', 'pass'], ['10.0.2.2.example.test', 'pass'],
]) test('the dist and the CSP agree on the host ' + host, () => {
  const url = 'https://' + host + ':9099';
  const rows = scan('web', { 'assets/main.js': 'const origin=' + JSON.stringify(url) });
  assert.equal(find(rows, 'web.production-config').result, expected);
  const header = 'add_header Content-Security-Policy "script-src \'self\'; connect-src ' + url + '" always;';
  assert.equal(csp('web', Buffer.from(header)).result, expected);
});

for (const [name, value] of [['projectId', 'demo-fixture'], ['authDomain', 'demo-fixture.firebaseapp.com']])
  test('a Firebase ' + name + ' bound to the demo project fails the production config', () => {
    const source = readerJS + '\nconst config=' + JSON.stringify({ [name]: value });
    const rows = scan('web', { 'assets/main.js': source });
    assert.equal(find(rows, 'web.production-config').result, 'fail');
    assert.equal(find(scan('web', { 'assets/main.js': 'const config=' + JSON.stringify({ [name]: value.replace('demo-', 'production-') }) }),
      'web.production-config').result, 'pass');
  });

test('the public web checks accept the clean reader and reject the four previously all-pass artifacts', () => {
  const pem = ['-----BEGIN PRIVATE KEY-----', 'Q'.repeat(64), '-----END PRIVATE KEY-----'].join('\n');
  for (const [id, html, code] of [
    [null, viteIndex, readerJS],
    ['web.enterprise-provider', page(meta("default-src 'none'")), readerJS],
    ['web.private-key', viteIndex, readerJS + '\nconst value=' + JSON.stringify(pem)],
    ['web.production-config', viteIndex, readerJS + '\nconst config={projectId:"demo-fixture",authDomain:"demo-fixture.firebaseapp.com"}'],
    ['web.production-config', viteIndex, readerJS + '\nconst origin="https://127.0.0.2:9099"'],
  ]) {
    const entries = new Map([['index.html', Buffer.from(html)], ['assets/main.js', Buffer.from(code)]]);
    const rows = webChecks('web', { entries, forbidden: [] }, csp('web', Buffer.from(nginx(selfScript))));
    if (id) assert.notEqual(find(rows, id).result, 'pass');
    else assert.ok(rows.every(row => row.result === 'pass'));
  }
});

test('serialized configuration nested in JavaScript still detects a complete PEM through the public entry', () => {
  const key = ['-----BEGIN PRIVATE KEY-----', 'Q'.repeat(64), '-----END PRIVATE KEY-----'].join('\n');
  for (const [material, expected] of [[key, 'fail'], [pemHeaderOnly, 'pass']]) {
    const packed = JSON.stringify(JSON.stringify({ clientMaterial: material }));
    assert.equal(JSON.parse(JSON.parse(packed)).clientMaterial, material);
    const entries = new Map([['index.html', Buffer.from(viteIndex)], ['assets/main.js', Buffer.from(readerJS + '\nconst config=' + packed)]]);
    const rows = webChecks('web', { entries, forbidden: [] }, csp('web', Buffer.from(nginx(selfScript))));
    assert.equal(find(rows, 'web.private-key').result, expected);
    assert.ok(!JSON.stringify(rows).includes('QQQQ'));
  }
});

for (const [name, literal, expected] of [
  ['relative loopback', JSON.stringify('//127.0.0.2:9099'), 'fail'],
  ['escaped separators', JSON.stringify('https://127.0.0.2:9099').replaceAll('/', '\\/'), 'fail'],
  ['relative production lookalike', JSON.stringify('//localhost.example.test:9099'), 'pass'],
  ['mapped loopback', JSON.stringify('https://[::ffff:127.0.0.1]:9099'), 'fail'],
  ['mapped emulator alias', JSON.stringify('https://[::ffff:10.0.2.2]:9099'), 'fail'],
]) test('the public web entry classifies an origin with ' + name, () => {
  const entries = new Map([['index.html', Buffer.from(viteIndex)], ['assets/main.js', Buffer.from(readerJS + '\nconst origin=' + literal)]]);
  const rows = webChecks('web', { entries, forbidden: [] }, csp('web', Buffer.from(nginx(selfScript))));
  assert.equal(find(rows, 'web.production-config').result, expected);
});

for (const [label, source, expected] of [
  ['a shadowing parameter', 'import {connectFirestoreEmulator as render} from "./sdk.js";function visit(render){render("row")}', 'pass'],
  ['an unrelated object member', 'import {connectFirestoreEmulator as render} from "./sdk.js";const ui={render(){}};ui.render()', 'pass'],
  ['a block-local callback', 'import {connectFirestoreEmulator as render} from "./sdk.js";{const render=()=>0;render()}', 'pass'],
  ['a shadowed canonical name', 'function visit(connectFirestoreEmulator){connectFirestoreEmulator("row")}', 'pass'],
  ['a locally defined canonical call', 'function connectFirestoreEmulator(db,host,port){};connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a locally bound canonical call', 'const connectFirestoreEmulator=resolveConnector();connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['an uncalled canonical declaration', 'function connectFirestoreEmulator(db,host,port){}', 'pass'],
  ['an invoked named expression', '(function connectFirestoreEmulator(db,host,port){db.useNetworkConfig(host,port)})(db,host,port)', 'blocked'],
  ['a named expression alias', 'const attach=function connectFirestoreEmulator(db,host,port){db.useNetworkConfig(host,port)};attach(db,host,port)', 'blocked'],
  ['a forwarded named expression', 'invoke(function connectFirestoreEmulator(db,host,port){db.useNetworkConfig(host,port)})', 'blocked'],
  ['an unrelated canonical member', 'const ui={connectFirestoreEmulator(){}};ui.connectFirestoreEmulator()', 'pass'],
  ['an unresolved canonical property', 'const sdk={connectFirestoreEmulator:resolveConnector()};sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['an unresolved bracket property', 'const sdk={connectFirestoreEmulator:resolveConnector()};sdk["connectFirestoreEmulator"](db,host,port)', 'blocked'],
  ['a nontrivial object method', 'const sdk={connectFirestoreEmulator(db,host,port){db.host=host;db.port=port}};sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a nontrivial class method', 'class SDK{connectFirestoreEmulator(db,host,port){db.host=host}};new SDK().connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a forwarded canonical property', 'const sdk={connectFirestoreEmulator:resolveConnector()};const activate=sdk.connectFirestoreEmulator;activate(db,host,port)', 'blocked'],
  ['a destructured canonical property', 'const sdk={connectFirestoreEmulator:resolveConnector()};const {"connectFirestoreEmulator":activate}=sdk;activate(db,host,port)', 'blocked'],
  ['a reassigned inert property', 'const sdk={connectFirestoreEmulator:null};sdk.connectFirestoreEmulator=resolveConnector();sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a replaced empty method', 'const sdk={connectFirestoreEmulator(){}};sdk["connectFirestoreEmulator"]=resolveConnector();sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a parenthesized write target', 'const sdk={connectFirestoreEmulator:null};(sdk.connectFirestoreEmulator)=resolveConnector();sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['an array write target', 'const sdk={connectFirestoreEmulator:null};[sdk.connectFirestoreEmulator]=options;sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['an object write target', 'const sdk={connectFirestoreEmulator:null};({activate:sdk.connectFirestoreEmulator}=options);sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a loop write target', 'const sdk={connectFirestoreEmulator:null};for(sdk.connectFirestoreEmulator of options){};sdk.connectFirestoreEmulator(db,host,port)', 'blocked'],
  ['a forwarded shorthand', 'import {connectFirestoreEmulator as render} from "./sdk.js";const actions={render}', 'blocked'],
  ['a quoted binding key', 'import * as sdk from "./sdk.js";const {"connectFirestoreEmulator":activate}=sdk;activate(db,"127.0.0.2",8080)', 'blocked'],
  ['a computed binding key', 'import * as sdk from "./sdk.js";const {["connectFirestoreEmulator"]:activate}=sdk;activate(db,"127.0.0.2",8080)', 'blocked'],
  ['a quoted ordinary data key', 'const data={"connectFirestoreEmulator":"label"};const {"connectFirestoreEmulator":label}=data', 'pass'],
]) test('connector value identity distinguishes ' + label, () => {
  for (const [name, code] of [['assets/feature.js', source], ['feature.html', '<script type="module">' + source + '</script>']]) {
    const entries = new Map([['index.html', Buffer.from(viteIndex)], ['assets/main.js', Buffer.from(readerJS)], [name, Buffer.from(code)]]);
    const rows = webChecks('web', { entries, forbidden: [] }, csp('web', Buffer.from(nginx(selfScript))));
    assert.equal(find(rows, 'web.production-config').result, expected, name);
  }
});

const markerCanary = 'fictional-cobalt-canary';
const representations = text => [text, JSON.stringify(text), JSON.stringify(JSON.stringify(text))];
for (const [label, value] of [
  ['512 characters', 'G'.repeat(512)], ['513 characters', 'G'.repeat(513)],
  ['an inline comment', markerCanary + ' # ordinary note'],
  ['a variable reference', '${FIXTURE_REFERENCE}'],
  ['an unquoted space', markerCanary + ' ordinary value'],
  ['a quoted comment', "'" + markerCanary + "' # ordinary note"],
  ['quoted trailing spaces', "'" + markerCanary + "'  "],
  ['a quoted multiline value', '"' + markerCanary + '\nsecond line"'],
  ['a backtick value', '`' + markerCanary + '`'],
  ['a backtick multiline value', '`' + markerCanary + '\nsecond line`'],
  ['an escaped single quote', "'" + markerCanary + "\\'suffix'"],
  ['a leading equals value', '=' + markerCanary],
]) test('stored settings preserve physical dotenv detection for ' + label, () => {
  const setting = 'MARRA_FIXTURE_TOKEN=' + value;
  for (const scope of ['web', 'unknown', 'apk']) for (const [layer, material] of representations(setting).entries()) {
    const source = layer ? 'const packed=' + material + ';' : material;
    const rows = scan(scope, { ['assets/' + markerCanary + (layer ? '.js' : '.txt')]: source });
    assert.equal(find(rows, scope + '.dotenv').result, 'fail', scope + ', layer ' + layer);
    assert.ok(!JSON.stringify(rows).includes(markerCanary));
  }
  for (const material of representations(setting).slice(1)) {
    const entries = new Map([['index.html', Buffer.from(viteIndex)], ['assets/main.js', Buffer.from(readerJS)],
      ['assets/feature.js', Buffer.from('const packed=' + material + ';')]]);
    assert.equal(find(webChecks('web', { entries, forbidden: [] }, csp('web', Buffer.from(nginx(selfScript)))), 'web.dotenv').result, 'fail');
  }
});

test('ordinary stored version metadata is not a sensitive environment payload', () => {
  for (const [layer, material] of representations('version=1.0.0').entries()) {
    const name = layer ? 'assets/metadata.js' : 'assets/metadata.properties';
    assert.equal(find(scan('web', { [name]: layer ? 'const metadata=' + material : material }), 'web.dotenv').result, 'pass');
  }
});

test('invalid JavaScript cannot certify stored setting absence', () => {
  assert.equal(find(scan('web', { 'assets/metadata.js': 'const metadata=version=1.0.0' }), 'web.dotenv').result, 'blocked');
});

test('JavaScript bindings are parsed as UTF-8 instead of binary Latin-1 views', () => {
  for (const [source, expected] of [
    ['const \u{10400}=1;const version="version=1.0.0";', 'pass'],
    ['const \u{10400}=1;const setting="MARRA_FIXTURE_TOKEN==' + markerCanary + '";', 'fail'],
  ]) for (const html of [false, true]) {
    assert.equal(find(scan('web', { ['assets/feature.' + (html ? 'html' : 'js')]: html ? '<script>' + source + '</script>' : source }),
      'web.dotenv').result, expected);
  }
});

test('JavaScript equality guards do not bind sensitive environment values', () => {
  for (const comparison of ['==', '===']) for (const boundary of [' ', '\n']) {
    const source = 'const enabled =' + boundary + 'MARRA_FEATURE_FLAG ' + comparison + ' true;';
    assert.equal(find(scan('web', { 'assets/feature.js': source }), 'web.dotenv').result, 'pass');
  }
  for (const operator of ['==', '===', '=>']) {
    assert.equal(find(scan('web', { 'assets/feature.js': 'MARRA_FEATURE_FLAG ' + operator + ' flag' }), 'web.dotenv').result, 'pass');
  }
});

for (const [label, prefix] of [
  ['an interpolated template', 'const ignored=`prefix${value}tail`;'],
  ['a regular expression quote', "const ignored=/['\"]/;"],
  ['ordinary HTML prose', "<p>Someone's ordinary prose</p>"],
]) test('stored data detection survives ' + label, () => {
  const payload = 'const packed=' + JSON.stringify('MARRA_FIXTURE_TOKEN==' + markerCanary) + ';';
  for (const scope of ['web', 'unknown', 'apk']) for (const html of [false, true]) {
    if (!html && label === 'ordinary HTML prose') continue;
    const source = html ? (label === 'ordinary HTML prose' ? prefix : '') + '<script>' +
      (label === 'ordinary HTML prose' ? '' : prefix) + payload + '</script>' : prefix + payload;
    const row = find(scan(scope, { ['assets/fixture.' + (html ? 'html' : 'js')]: source }), scope + '.dotenv');
    assert.equal(row.result, 'fail', scope + ', html=' + html);
    assert.ok(!JSON.stringify(row).includes(markerCanary));
  }
});

test('encoded assignment separators and HTML data scripts retain stored setting evidence', () => {
  const setting = 'MARRA_FIXTURE_TOKEN==' + markerCanary;
  const code = 'register(' + JSON.stringify(setting).replaceAll('=', '\\u003d') + ')';
  const data = '<script type="application/json">' + JSON.stringify({ setting }) + '</script>';
  for (const scope of ['web', 'unknown', 'apk']) for (const [name, source] of [['assets/config.js', code], ['config.html', data]]) {
    assert.equal(find(scan(scope, { [name]: source }), scope + '.dotenv').result, 'fail', name);
  }
});


test('the same strict HTTPS policy distinguishes public and local IPv4-mapped IPv6 origins', () => {
  for (const [host, expected] of [['[::ffff:127.0.0.2]', 'fail'], ['[::ffff:10.0.2.2]', 'fail'], ['[::ffff:192.0.2.1]', 'pass']]) {
    const url = 'https://' + host;
    assert.equal(find(scan('web', { 'assets/main.js': 'const origin=' + JSON.stringify(url) }), 'web.production-config').result, expected);
    assert.equal(csp('web', Buffer.from('add_header Content-Security-Policy "connect-src ' + url + '" always;')).result, expected);
  }
});

test('serialization beyond the supported inspection depth cannot certify key absence', () => {
  let value = ['-----BEGIN PRIVATE KEY-----', 'Q'.repeat(64), '-----END PRIVATE KEY-----'].join('\n');
  for (let index = 0; index < 10; index++) value = JSON.stringify(value);
  assert.equal(find(scan('web', { 'assets/main.js': 'const config=' + value }), 'web.private-key').result, 'blocked');
});

test('a dense encoded input stays bounded and receives an incomplete-inspection result', () => {
  const source = 'const config="' + '\\/'.repeat(65537) + '"';
  const rows = scan('web', { 'assets/main.js': source });
  assert.equal(find(rows, 'web.private-key').result, 'blocked');
  assert.equal(find(rows, 'web.production-config').result, 'blocked');
});

test('a literal Firebase emulator host and port are detected only in an actual call', () => {
  const call = 'connectFirestoreEmulator(db,"127.0.0.2",8080)';
  for (const [source, expected] of [
    [call, 'fail'], ['firebase.' + call, 'fail'],
    ['connectStorageEmulator(service,"10.0.2.2",9199)', 'fail'],
    ['connectFunctionsEmulator(service,"::1",5001)', 'fail'],
    ['connectDatabaseEmulator(service,"127.1",9000)', 'fail'],
    ['firebase.firestore().useEmulator("127.0.0.2",8080)', 'fail'],
    ['useEmulator("127.0.0.2",8080)', 'pass'],
    ['connectFirestoreEmulator(db,"localhost.example.test",8080)', 'fail'],
    ['function connectFirestoreEmulator(db, host, port) {}', 'pass'],
    ['const documentation=' + JSON.stringify(call), 'pass'],
    ['/* ' + call + ' */', 'pass'],
  ]) assert.equal(find(scan('web', { 'assets/sample.js': source }), 'web.production-config').result, expected);
});

for (const scope of ['web', 'unknown']) test(scope + ' inspects every serialized representation with the same absence checks', () => {
  const cases = [
    [JSON.stringify({ FIREBASE_APPCHECK_DEBUG_TOKEN: markerCanary }), ['debug-token', 'debug-provider']],
    [['-----BEGIN PRIVATE KEY-----', '\t' + 'Q'.repeat(64), '-----END PRIVATE KEY-----'].join('\r\n'), ['private-key']],
    [JSON.stringify({ client_email: markerCanary + '@sample.iam.gserviceaccount.com' }), ['service-account']],
    ['MARRA_FIXTURE_TOKEN=' + markerCanary, ['dotenv']],
    ['first line\nMARRA_FIXTURE_TOKEN=' + markerCanary, ['dotenv']],
    ['MARRA_FIXTURE_TOKEN=' + markerCanary + '\nlast line', ['dotenv']],
    [JSON.stringify({ projectId: 'demo-' + markerCanary }), ['production-config']],
  ];
  for (const [value, ids] of cases) for (const [layer, material] of representations(value).entries()) {
    const name = layer ? 'assets/' + markerCanary + '.js' : 'assets/' + markerCanary + '.txt';
    const rows = scan(scope, { [name]: layer ? 'const packed=' + material + ';' : material });
    for (const id of ids) assert.equal(find(rows, scope + '.' + id).result, 'fail', id + ', layer ' + layer);
    assert.ok(!JSON.stringify(rows).includes(markerCanary));
  }
});

test('vendor read guards, log templates and standalone markers stay clear at each JSON depth', () => {
  const vendor = ['exchangeDebugToken', 'FIREBASE_APPCHECK_DEBUG_TOKEN' + "' in self", 'Firebase App Check debug token: \u0024{token}', pemHeaderOnly];
  for (const item of vendor) for (const material of representations(item)) {
    const rows = scan('web', { 'assets/data.txt': material });
    for (const id of ['private-key', 'debug-provider', 'debug-token']) assert.equal(find(rows, 'web.' + id).result, 'pass', id);
  }
});

test('APK debug bindings and informational API keys are checked through nested data', () => {
  const publicValue = 'AIza' + 'F'.repeat(35);
  for (const blob of representations(JSON.stringify({ appcheck_debug_token: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }))) {
    const rows = scan('apk', { 'assets/data.json': blob });
    assert.equal(find(rows, 'apk.debug-token').result, 'fail');
  }
  const encoded = publicValue.replace('A', '\\u{41}');
  const row = find(scan('web', { 'assets/data.txt': JSON.stringify(JSON.stringify(encoded)) }), 'web.public-api-key');
  assert.equal(row.result, 'pass'); assert.equal(row.detail.count, 1); assert.equal(row.detail.level, 'info');
  assert.ok(!JSON.stringify(row).includes(publicValue));
});

test('the final decoded view is checked and every dependent absence row honors an exhausted limit', () => {
  const active = JSON.stringify({ FIREBASE_APPCHECK_DEBUG_TOKEN: true });
  let last = active;
  for (let depth = 0; depth < 6; depth++) last = JSON.stringify(last);
  const rows = scan('web', { 'assets/data.txt': last });
  for (const id of ['debug-token', 'debug-provider']) assert.equal(find(rows, 'web.' + id).result, 'fail');
  const unread = '\\/'.repeat(65537);
  for (const scope of ['web', 'unknown', 'apk']) {
    const name = scope === 'apk' ? 'classes.dex' : 'assets/data.txt';
    const result = scan(scope, { [name]: unread });
    const absent = ['private-key', 'service-account', 'dotenv', 'debug-token', 'debug-provider', ...(scope === 'apk' ? [] : ['production-config'])];
    for (const id of absent) assert.equal(find(result, scope + '.' + id).result, 'blocked', scope + '.' + id);
    assert.equal(find(result, scope + '.public-api-key').result, 'pass');
  }
  const direct = scan('web', { 'assets/data.txt': active + '\n' + unread });
  assert.equal(find(direct, 'web.debug-token').result, 'fail');
  assert.equal(find(direct, 'web.private-key').result, 'blocked');
});

test('standard JSON escape boundaries are preserved while looking for bound data', () => {
  const source = 'const bundle=' + JSON.stringify(JSON.stringify({ prefix: '\b\f\t/\\\u00a0\u{1f984}', FIREBASE_APPCHECK_DEBUG_TOKEN: markerCanary }));
  for (const id of ['web.debug-token', 'web.debug-provider']) assert.equal(find(scan('web', { 'assets/data.js': source }), id).result, 'fail');
  const escaped = String.raw`{"FIREBASE_APPCHECK_DEBUG_TOK\u0045N":true}`;
  assert.equal(find(scan('web', { 'assets/data.txt': JSON.stringify(JSON.stringify(escaped)) }), 'web.debug-token').result, 'fail');
});

for (const [name, source, expected] of [
  ['constant host', 'const host="127.0.0.2";connectFirestoreEmulator(db,host,8080)', 'fail'],
  ['dynamic host', 'connectFirestoreEmulator(db,settings.host,settings.port)', 'fail'],
  ['named alias', 'import {connectFirestoreEmulator as local} from "./sdk.js";local(db,"127.0.0.2",8080)', 'fail'],
  ['namespace bracket', 'import * as sdk from "./sdk.js";sdk["connectFirestoreEmulator"](db,host,port)', 'fail'],
  ['parenthesized alias', 'import {connectAuthEmulator as local} from "./sdk.js";(local)(auth,url)', 'fail'],
  ['optional Data Connect port', 'connectDataConnectEmulator(dc,host)', 'fail'],
  ['escaped caller identifier', String.raw`connectFirestore\u0045mulator(db,host,port)`, 'fail'],
  ['unused named alias', 'import {connectAuthEmulator as local} from "./sdk.js";', 'pass'],
  ['unsupported forwarding', 'import {connectFirestoreEmulator as local} from "./sdk.js";dispatch(local,db,host,port)', 'blocked'],
  ['uncertain compat receiver', 'service.useEmulator(externalHost,port)', 'blocked'],
  ['ordinary hostname', 'const origin="https://localhost.example.test"', 'pass'],
]) test('the production config classifies ' + name, () => {
  const entries = new Map([['index.html', Buffer.from(viteIndex)], ['assets/main.js', Buffer.from(source)]]);
  const rows = webChecks('web', { entries, forbidden: [] }, csp('web', Buffer.from(nginx(selfScript))));
  assert.equal(find(rows, 'web.production-config').result, expected);
});

const sdkRequestUri = 'PT=`http://localhost`,FT=class e extends MT{constructor(){super(...arguments),this.pendingToken=null}static _fromParams(t){let n=new e(t.providerId,t.signInMethod);return t.idToken||t.accessToken?(t.idToken&&(n.idToken=t.idToken),t.accessToken&&(n.accessToken=t.accessToken),t.nonce&&!t.pendingToken&&(n.nonce=t.nonce),t.pendingToken&&(n.pendingToken=t.pendingToken)):t.oauthToken&&t.oauthTokenSecret?(n.accessToken=t.oauthToken,n.secret=t.oauthTokenSecret):nw(`argument-error`),n}toJSON(){return{idToken:this.idToken,accessToken:this.accessToken,secret:this.secret,nonce:this.nonce,pendingToken:this.pendingToken,providerId:this.providerId,signInMethod:this.signInMethod}}static fromJSON(t){let{providerId:n,signInMethod:r,...i}=typeof t==`string`?JSON.parse(t):t;if(!n||!r)return null;let a=new e(n,r);return a.idToken=i.idToken||void 0,a.accessToken=i.accessToken||void 0,a.secret=i.secret,a.nonce=i.nonce,a.pendingToken=i.pendingToken||null,a}_getIdTokenResponse(e){return NT(e,this.buildRequest())}_linkToIdToken(e,t){let n=this.buildRequest();return n.idToken=t,NT(e,n)}_getReauthenticationResolver(e){let t=this.buildRequest();return t.autoCreate=!1,NT(e,t)}buildRequest(){let e={requestUri:PT,returnSecureToken:!0};if(this.pendingToken)e.pendingToken=this.pendingToken;else{let t={};this.idToken&&(t.id_token=this.idToken),this.accessToken&&(t.access_token=this.accessToken),this.secret&&(t.oauth_token_secret=this.secret),t.providerId=this.providerId,this.nonce&&!this.pendingToken&&(t.nonce=this.nonce),e.postBody=Qe(t)}return e}}';
const sdkPopupFallback = 'ED=`http://localhost`,DD=class{constructor(e){this.window=e,this.associatedEvent=null}close(){if(this.window)try{this.window.close()}catch{}}};function OD(e,t,n,r=CD,i=wD){let a=Math.max((window.screen.availHeight-i)/2,0).toString(),o=Math.max((window.screen.availWidth-r)/2,0).toString(),s=``,c={...SD,width:r.toString(),height:i.toString(),top:a,left:o},l=Pe().toLowerCase();n&&(s=rT(l)?TD:n),tT(l)&&(t||=ED,c.scrollbars=`yes`);let u=Object.entries(c).reduce((e,[t,n])=>`${e}${t}=${n},`,``);if(lT(l)&&s!==`_self`)return kD(t||``,s),new DD(null);let d=window.open(t||``,s,u);$(d,e,`popup-blocked`);try{d.focus()}catch{}return new DD(d)}function kD(e,t){let n=document.createElement(`a`);n.href=e,n.target=t;let r=document.createEvent(`MouseEvent`);r.initMouseEvent(`click`,!0,!0,window,1,0,0,0,0,!1,!1,!1,!1,1,null),n.dispatchEvent(r)}';
const sdkBundle = 'var ' + sdkRequestUri + ';var ' + sdkPopupFallback;

test('the exact Firebase Auth pins pass with one exemption each', () => {
  for (const scope of ['web', 'unknown']) for (const entries of [
    { 'assets/main.js': sdkBundle },
    { 'assets/idp.js': 'var ' + sdkRequestUri, 'assets/popup.js': 'var ' + sdkPopupFallback },
    { 'assets/main.js': 'const title="é🦄";' + sdkBundle + ';const line="first\\nsecond"' },
  ]) {
    const row = find(scan(scope, entries), scope + '.production-config');
    assert.equal(row.result, 'pass');
    assert.equal(row.detail.count, 0);
    assert.equal(row.detail.sdkLocalhostExemptions, 2);
    assert.equal(row.detail.sdkLocalhostPin, '@firebase/auth 1.13.11');
  }
});

for (const [label, source] of [
  ['one changed IDP byte', sdkBundle.replace('returnSecureToken:!0', 'returnSecureToken:!1')],
  ['one changed popup byte', sdkBundle.replace('c.scrollbars=\x60yes\x60', 'c.scrollbars=\x60xes\x60')],
  ['code inserted in the IDP else branch', sdkBundle.replace('else{let t={}', 'else{fetch(e.requestUri+":9099");let t={}')],
  ['a queued popup fetch', sdkBundle.replace('let d=window.open', 'queueMicrotask(()=>fetch(t+":9099"));let d=window.open')],
  ['one changed popup helper byte', sdkBundle.replace('n.href=e', 'n.href=t')],
  ['an IDP binding fetch', sdkBundle + ';fetch(PT+":9099")'],
  ['a popup binding fetch', sdkBundle + ';fetch(ED+":9099")'],
  ['an IDP property access', sdkBundle + ';fetch(self.PT)'],
  ['a popup property access', sdkBundle + ';fetch(window.ED)'],
  ['an IDP string occurrence', sdkBundle + ';const label="PT"'],
  ['a popup template occurrence', sdkBundle + ';const label=\x60ED\x60'],
  ['an IDP comment occurrence', sdkBundle + ';/* PT */'],
  ['an escaped IDP identifier', sdkBundle + ';fetch(\\u0050T)'],
  ['an escaped popup string', sdkBundle + ';const label="\\u0045D"'],
  ['another portless localhost', sdkBundle + ';fetch("http://localhost")'],
  ['only the IDP pin', 'var ' + sdkRequestUri],
  ['only the popup pin', 'var ' + sdkPopupFallback],
  ['an escaped IDP localhost literal', sdkBundle.replace('http://localhost', '\\x68ttp://localhost')],
  ['an escaped popup localhost literal', sdkBundle.replace('ED=\x60http', 'ED=\x60\\x68ttp')],
  ['invalid JavaScript around both pins', sdkBundle + ';const =;'],
  ['a parser stack exhaustion', sdkBundle + ';' + '['.repeat(4096) + '0' + ']'.repeat(4096)],
]) test('Firebase Auth pins reject ' + label, () => {
  const row = find(scan('web', { 'assets/main.js': source }), 'web.production-config');
  assert.equal(row.result, 'fail');
  assert.equal(row.detail.sdkLocalhostExemptions, undefined);
  assert.equal(row.detail.sdkLocalhostPin, undefined);
});

for (const [label, span] of [['IDP', sdkRequestUri], ['popup', sdkPopupFallback]]) {
  test('Firebase Auth pins reject a duplicate ' + label + ' span in one or two files', () => {
    for (const entries of [
      { 'assets/main.js': sdkBundle + ';var ' + span },
      { 'assets/main.js': sdkBundle, 'assets/other.js': 'var ' + span },
      { 'assets/main.js': sdkBundle, 'assets/copy.txt': span },
    ]) {
      const row = find(scan('web', entries), 'web.production-config');
      assert.equal(row.result, 'fail');
      assert.equal(row.detail.sdkLocalhostExemptions, undefined);
    }
  });
  test('Firebase Auth pins reject the ' + label + ' span embedded in non-code text', () => {
    const other = label === 'IDP' ? sdkPopupFallback : sdkRequestUri;
    const start = span.indexOf('http://localhost');
    for (const embedded of [
      "const s='" + span + "';fetch(s.slice(" + start + ',' + (start + 16) + ')+":9099")',
      '/* ' + span + ' */',
      '//' + span + '\n',
      'const s=' + JSON.stringify(span),
      'const s=\x60' + span.replaceAll('\x60', '\\\x60').replaceAll('$' + '{', '\\$' + '{') + '\x60',
    ]) {
      const row = find(scan('web', { 'assets/main.js': 'var ' + other + ';' + embedded }), 'web.production-config');
      assert.equal(row.result, 'fail');
      assert.equal(row.detail.sdkLocalhostExemptions, undefined);
    }
  });
}

for (const name of ['feature.html', 'assets/main.mjs', 'assets/data.txt'])
  test('Firebase Auth pins reject spans in ' + name, () => {
    const row = find(scan('web', { [name]: name.endsWith('.html') ? '<script>' + sdkBundle + '</script>' : sdkBundle }), 'web.production-config');
    assert.equal(row.result, 'fail');
    assert.equal(row.detail.sdkLocalhostExemptions, undefined);
  });

test('Firebase Auth pins are bounded to JavaScript files of at most 4 MB', () => {
  const limit = 4 * 1024 * 1024;
  for (const extra of [0, 1]) {
    const bytes = Buffer.from(sdkBundle + ';/*' + ' '.repeat(limit - sdkBundle.length - 5 + extra) + '*/');
    assert.equal(bytes.length, limit + extra);
    const row = find(scanEntries('web', new Map([['assets/main.js', bytes]])), 'web.production-config');
    assert.equal(row.result, extra ? 'fail' : 'pass');
    assert.equal(row.detail.sdkLocalhostExemptions, extra ? undefined : 2);
  }
});

test('UTF-16 Firebase Auth pins receive no exemptions at either byte alignment', () => {
  for (const prefix of [Buffer.alloc(0), Buffer.from([0])]) {
    const bytes = Buffer.concat([prefix, Buffer.from(sdkBundle, 'utf16le')]);
    const row = find(scanEntries('web', new Map([['assets/main.js', bytes]])), 'web.production-config');
    assert.equal(row.result, 'fail');
    assert.equal(row.detail.sdkLocalhostExemptions, undefined);
  }
});

test('failed or incomplete production checks do not report pin exemptions', () => {
  for (const [extra, expected] of [
    [{ 'assets/unsafe.js': 'fetch("http://127.0.0.2")' }, 'fail'],
    [{ 'assets/packed.txt': '\\/'.repeat(65537) }, 'blocked'],
  ]) {
    const row = find(scan('web', { 'assets/main.js': sdkBundle, ...extra }), 'web.production-config');
    assert.equal(row.result, expected);
    assert.equal(row.detail.sdkLocalhostExemptions, undefined);
    assert.equal(row.detail.sdkLocalhostPin, undefined);
  }
});
