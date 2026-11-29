import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { audit } from '../audit.mjs';
import { binaryManifest } from '../android-format.mjs';
import { csp, webChecks } from '../web.mjs';
import { fixture, manifest, readerJS, repo } from './fixtures.mjs';

const input = f => ({ apk: f.apk, webDist: f.web, unknownDist: f.unknown, out: f.out });
const row = (r, id) => r.checks.find(item => item.id === id);
function cli(f, env = process.env) {
  const result = spawnSync(process.execPath, ['tools/release-audit/audit.mjs', '--apk', f.apk, '--web-dist', f.web,
    '--unknown-dist', f.unknown, '--out', f.out], { cwd: repo, env, encoding: 'utf8' });
  const raw = readFileSync(f.out, 'utf8');
  return { ...result, raw, receipt: JSON.parse(raw) };
}

test('generated nginx document, worker and hashed asset locations have separate effective policies', () => {
  const header = policy => 'add_header Content-Security-Policy "' + policy + '" always;\n';
  const root = header("default-src 'none'; connect-src 'none'");
  const worker = header("default-src 'none'; connect-src 'self'");
  const assets = header("default-src 'none'; connect-src https://api.example.test");
  const nginx = (w, a) => Buffer.from(root + 'location = /sw.js {\n' + w + 'try_files $uri =404;\n}\n' +
    'location ~ "^/assets/(main-HASH1234[.]js)$" {\n' + a + 'try_files $uri =404;\n}\nlocation /assets/ { try_files $uri =404; }\n');
  const safe = csp('web', nginx(worker, assets));
  assert.equal(safe.result, 'pass');
  assert.equal(safe.detail.connectsNowhere, true);
  for (const bad of [nginx(header("default-src 'none'; connect-src *"), assets),
    nginx(worker, header("script-src 'unsafe-eval'; connect-src 'self'")), nginx('add_header Cache-Control "immutable" always;\n', assets)])
    assert.equal(csp('web', bad).result, 'fail');
  const document = csp('unknown', Buffer.from(root + 'location = / { ' + header("connect-src 'self'") + 'try_files /index.html =404; }'));
  assert.equal(document.result, 'pass'); assert.equal(document.detail.connectsNowhere, false);
  const ambiguousDocument = csp('unknown', Buffer.from(root + 'location ~ "^/.*" { ' + header("connect-src 'self'") + 'try_files $uri =404; }'));
  assert.equal(ambiguousDocument.detail.connectsNowhere, false);
});

test('the actual fallback CLI normalizes an untrusted string security attribute before returning any output', t => {
  const f = fixture(t), canary = 'private-person-fixture-never-report';
  f.entries.set('AndroidManifest.xml', manifest({ securityCanary: canary })); f.pack();
  const run = cli(f, { ...process.env, HOME: f.root, USERPROFILE: f.root, LOCALAPPDATA: f.root, ANDROID_HOME: f.root, ANDROID_SDK_ROOT: f.root });
  assert.equal(row(run.receipt, 'apk.manifest').detail.reader, 'AXML');
  assert.ok(![run.raw, run.stdout, run.stderr].some(value => value.includes(canary)), 'Manifest value appeared in public output');
  assert.deepEqual(row(run.receipt, 'apk.debuggable').detail, { value: 'unresolved' });
  assert.equal(row(run.receipt, 'apk.debuggable').result, 'fail');
});

test('a manifest application without a path to the Firebase installer cannot certify the packaged Play Integrity helper', t => {
  const f = fixture(t);
  f.entries.set('AndroidManifest.xml', manifest({ applicationClass: 'xyz.marra.android.UnwiredApplication' })); f.pack();
  const r = audit(input(f), {});
  assert.notEqual(row(r, 'apk.play-integrity').result, 'pass');
  f.entries.set('AndroidManifest.xml', manifest()); f.pack();
  assert.equal(row(audit(input(f), {}), 'apk.play-integrity').result, 'pass');
});

test('real CLI distinguishes the requested module export from its unrelated Enterprise setup export', t => {
  const f = fixture(t), last = readerJS.lastIndexOf('\n');
  f.write(join(f.web, 'assets/service.js'), readerJS.slice(0, last) + '\nexport function setup(){' + readerJS.slice(last) + '}\nexport function readStatus(){return "ready"}');
  for (const [name, expected] of [['readStatus', 'fail'], ['setup', 'pass']]) {
    f.write(join(f.web, 'assets/main.js'), 'import {' + name + ' as run} from "./service.js"; run();');
    const run = cli(f);
    assert.equal(row(run.receipt, 'web.enterprise-provider').result, expected);
  }
});

test('a lazy preload blocks the proof for every consumed property', t => {
  const f = fixture(t), last = readerJS.lastIndexOf('\n');
  f.write(join(f.web, 'assets/lazy.js'), readerJS.slice(0, last) + '\nexport function setup(){' + readerJS.slice(last) + '}\nexport function readStatus(){return "ready"}');
  const loader = 'function load(cb){return Promise.resolve().then(()=>cb().catch(()=>null))}';
  const importer = 'load(async()=>{const {setup,readStatus}=await import("./lazy.js");return {setup,readStatus}})';
  for (const [name, use] of [['readStatus', 'run()'], ['setup', 'console.log(run)'], ['setup', 'run()']]) {
    f.write(join(f.web, 'assets/main.js'), loader + 'const {' + name + ':run}=await ' + importer + ';' + use);
    assert.equal(row(audit(input(f), {}), 'web.enterprise-provider').result, 'blocked');
  }
});

test('unrecognized short number-resource basenames are hashed in every receipt finding', t => {
  const f = fixture(t), canaryName = 'marra/numbers/bob.json';
  f.entries.set(canaryName, '{"private_key":"public synthetic"}'); f.pack();
  const run = cli(f);
  assert.equal(row(run.receipt, 'apk.engine-assets').result, 'fail');
  assert.ok(![run.raw, run.stdout, run.stderr].some(value => value.includes(canaryName)));
});

function expandedPool(aliases) {
  const source = manifest(), pool = source.subarray(8, 8 + source.readUInt32LE(12));
  const count = pool.readUInt32LE(8), base = pool.readUInt32LE(20), payload = pool.subarray(base);
  const chars = 30000, copies = 40, text = Buffer.alloc(2 + chars * 2 + 2);
  text.writeUInt16LE(chars);
  for (let i = 0; i < chars; i++) text.writeUInt16LE(97, 2 + i * 2);
  const start = base + copies * 4, next = Buffer.alloc(start + payload.length + text.length * (aliases ? 1 : copies));
  pool.copy(next, 0, 0, base); next.writeUInt32LE(next.length, 4); next.writeUInt32LE(count + copies, 8); next.writeUInt32LE(start, 20);
  payload.copy(next, start);
  for (let i = 0; i < copies; i++) {
    const rel = payload.length + (aliases ? 0 : i * text.length);
    next.writeUInt32LE(rel, 28 + (count + i) * 4);
    if (!aliases || !i) text.copy(next, start + rel);
  }
  const xml = Buffer.concat([source.subarray(0, 8), next, source.subarray(8 + pool.length)]);
  xml.writeUInt32LE(xml.length, 4); return xml;
}
test('AXML shares repeated offsets and bounds total distinct decoded characters', () => {
  assert.equal(binaryManifest(expandedPool(true)).pkg, 'xyz.marra.android');
  assert.throws(() => binaryManifest(expandedPool(false)), /Invalid Android artifact structure/);
});

function webResult(code, extra = {}) {
  const entries = new Map(Object.entries({ 'index.html': '<script type="module" src="/assets/main.js"></script>',
    'assets/main.js': code, ...extra }).map(([name, value]) => [name, Buffer.from(value)]));
  const policy = csp('web', Buffer.from('add_header Content-Security-Policy "script-src \'self\'; connect-src \'none\'" always;'));
  return webChecks('web', { entries, forbidden: [] }, policy).find(c => c.id === 'web.enterprise-provider');
}
const split = readerJS.lastIndexOf('\n');
const setup = readerJS.slice(0, split) + '\nfunction setup(){' + readerJS.slice(split) + '}\n';
const flowCases = [
  ...['false&&setup()', 'true||setup()', '0&&setup()', '""&&setup()', 'null&&setup()', 'false??setup()', '0??setup()', '""??setup()',
    'true?null:setup()', 'false?setup():null', 'function start(){return;setup()}start()', 'throw 1;setup()',
    'function start(){{return;}setup()}start()',
    'function stop(){throw 1}stop();setup()', 'const holder={unused(){setup()}};', 'function outer(){function nested(){setup()}}outer()',
    'const holder={get unused(){setup()}};', 'class C { unused(){setup()} }', 'function call(x){return x&&setup()}call(0)'].map(code => ['fail', code]),
  ...['true&&setup()', 'false||setup()', 'null??setup()', '""||setup()', 'true?setup():null', 'false?null:setup()', '(()=>setup())()',
    'function call(x){return x&&setup()}call(false);call(true)',
    'const x=0;!x&&setup()', 'void 0??setup()', 'function f(undefined){undefined&&setup()}f(true)',
    'try{throw 1}catch{setup()}', 'function f(){try{return 1}finally{setup()}}f()',
    'if(globalThis.unknown)setup()', 'if(globalThis.unknown){void 0}setup()',
    'function start(){if(globalThis.x)return;else throw 1;setup()}start()'].map(code => ['blocked', code]),
  ['pass', 'function start(){return}start();setup()'],
];
for (const [index, [expected, code]] of flowCases.entries()) test('ordered control flow case ' + (index + 1) + ' returns ' + expected, () => {
  assert.equal(webResult(setup + code).result, expected);
});
for (const [name, code] of Object.entries({
  'early installer return': readerJS.replace('return options.provider', 'return null;return options.provider'),
  'early provider return': readerJS.replace('return request(t)', 'return null;return request(t)'),
  'early request return': readerJS.replace('function request(t){return', 'function request(t){return null;return'),
  'shadowed local request': readerJS.replace('return request(t)', 'const request=()=>null;return request(t)'),
  'separate endpoint and body objects': readerJS.replace('return {url:', 'const decoy={url:').replace(',body:{recaptcha_enterprise_token:t}', '};return {body:{recaptcha_enterprise_token:t}'),
  'mutually exclusive request evidence': readerJS.replace('return {url:"exchangeRecaptchaEnterpriseToken",body:{recaptcha_enterprise_token:t}}',
    'return globalThis.unknown?{url:"exchangeRecaptchaEnterpriseToken"}:{body:{recaptcha_enterprise_token:t}}'),
})) test('unavailable Enterprise evidence in ' + name + ' cannot pass', () => {
  assert.notEqual(webResult(code).result, 'pass');
});
test('unreachable preload returns and facade exports cannot introduce a provider witness', () => {
  const service = setup + 'export {setup}';
  for (const [loader, facade] of [['return Promise.resolve({});return cb()', 'return {setup}'], ['return cb()', 'return {};return {setup}']]) {
    const src = 'function load(cb){' + loader + '}const {setup:run}=await load(async()=>{const {setup}=await import("./service.js");' + facade + '});run();';
    assert.notEqual(webResult(src, { 'assets/service.js': service }).result, 'pass');
  }
});
test('static dependency failure terminates the importer and dynamic import requires an evaluated expression', () => {
  assert.equal(webResult('import "./stop.js";' + setup + 'setup()', { 'assets/stop.js': 'throw 1' }).result, 'fail');
  assert.equal(webResult('false&&import("./service.js");', { 'assets/service.js': readerJS }).result, 'fail');
});
test('an additional entry blocks the proof even when it contains an ordinary installation', () => {
  const r = webResult('opaqueFixture();', { 'index.html': '<script type="module" src="/assets/main.js"></script><script type="module" src="/assets/separate.js"></script>',
    'assets/separate.js': readerJS });
  assert.equal(r.result, 'blocked');
  assert.ok(!JSON.stringify(r).includes('opaqueFixture'));
});
test('multiple module entries and mutable branch state block the static proof', () => {
  const state = setup + 'export let enabled=true;export function disable(){enabled=false}export function start(){if(enabled)setup()}';
  const r = webResult('import {start} from "./state.js";start()', {
    'assets/state.js': state, 'index.html': '<script type="module">import {disable} from "/assets/state.js";disable()</script><script type="module" src="/assets/main.js"></script>',
  });
  assert.equal(r.result, 'blocked');
  assert.equal(webResult(setup + 'var enabled=true;{var enabled=false}if(enabled)setup()').result, 'blocked');
});
test('a pending microtask cannot be ordered after an unrelated await to manufacture an installation', () => {
  assert.notEqual(webResult(setup + 'let flag=false;Promise.resolve().then(()=>{flag=true});await Promise.resolve();if(!flag)setup()').result, 'pass');
});
test('an unrelated exchange host or a body value omitted by JSON cannot certify the provider', () => {
  for (const code of [readerJS.replace('"exchangeRecaptchaEnterpriseToken"', '"https://example.test/exchangeRecaptchaEnterpriseToken"'),
      readerJS.replace('recaptcha_enterprise_token:t', 'recaptcha_enterprise_token:undefined')]) assert.notEqual(webResult(code).result, 'pass');
});
test('ordinary array callback scheduling is outside the synchronous lexical proof', () => {
  assert.equal(webResult(setup + '[].forEach(setup)').result, 'blocked');
  assert.equal(webResult(setup + '[1].forEach(setup)').result, 'blocked');
});
test('both rejected and fulfilled asynchronous installers block the static proof', () => {
  const rejected = readerJS.replace('return options.provider.getToken(app)', 'options.provider.getToken(app);return Promise.reject("synthetic")');
  const fulfilled = readerJS.replace('return options.provider.getToken(app)', 'return Promise.resolve(options.provider.getToken(app))');
  assert.equal(webResult(rejected).result, 'blocked');
  assert.equal(webResult(fulfilled).result, 'blocked');
});
test('an unresolved provider return is blocked and retains public-safe CLI diagnostics', t => {
  const f = fixture(t), marker = 'owner-private-fake-only';
  f.write(join(f.web, 'assets/main.js'), readerJS.replace('return request(t)', 'return globalThis["' + marker + '"]'));
  const run = cli(f);
  assert.equal(row(run.receipt, 'web.enterprise-provider').result, 'blocked');
  assert.ok(![run.raw, run.stdout, run.stderr].some(v => v.includes(marker)));
});

const languageBoundaries = [
  ['short-circuited and assignment', 'let x=false;x&&=setup()'],
  ['short-circuited or assignment', 'let x=true;x||=setup()'],
  ['short-circuited nullish assignment', 'let x=0;x??=setup()'],
  ['unknown DOM query', 'if(document.getElementById("absent"))setup()'],
  ['invalid browser timer receiver', 'console.setTimeout(setup,0)'],
  ['global object identity', 'if(globalThis!==globalThis)setup()'],
  ['prototype method identity', 'class A{m(){}}const a=new A();if(a.m!==a.m)setup()'],
  ['timer function type', 'if(typeof setTimeout==="object")setup()'],
  ['array length truncation', 'const a=[true];a.length=0;if(a[0])setup()'],
  ['array index growth', 'const a=[];a[0]=1;if(!a.length)setup()'],
  ['microtask before await', 'let f=false;queueMicrotask(()=>{f=true});await Promise.resolve();if(!f)setup()'],
  ['microtask before timer', 'let f=false;setTimeout(()=>{if(!f)setup()},0);queueMicrotask(()=>{f=true})'],
  ['cancelled event registration', 'window.addEventListener("click",setup);window.removeEventListener("click",setup)'],
  ['unsettled custom thenable', 'Promise.resolve({then(){}}).then(setup)'],
];
for (const [name, source] of languageBoundaries) test('unsupported or dead witness in ' + name + ' cannot certify', () => {
  assert.notEqual(webResult(setup + source).result, 'pass');
});
for (const [name, replacement] of [
  ['function payload', 'recaptcha_enterprise_token:()=>0'],
  ['accessor payload', 'get recaptcha_enterprise_token(){return undefined}'],
  ['boolean payload', 'recaptcha_enterprise_token:false'],
  ['custom JSON serializer', 'recaptcha_enterprise_token:t,toJSON(){return {}}'],
]) test('request with ' + name + ' cannot certify an Enterprise exchange', () => {
  assert.notEqual(webResult(readerJS.replace('recaptcha_enterprise_token:t', replacement)).result, 'pass');
});
test('duplicate provider methods block the proof in either declaration order', () => {
  const original = 'getToken(t){return request(t)}';
  assert.equal(webResult(readerJS.replace(original, original + ' getToken(){return null}')).result, 'blocked');
  assert.equal(webResult(readerJS.replace(original, 'getToken(){return null} ' + original)).result, 'blocked');
});
test('a provider field can shadow its prototype method during initialization', () => {
  const initializer = readerJS.replace('return options.provider.getToken(app)', 'return options.provider.initialize(app)');
  const hidden = initializer.replace('class Provider{', 'class Provider{getToken=()=>null;')
    .replace('request(t)} initialize', 'request("synthetic")} initialize');
  assert.notEqual(webResult(hidden).result, 'pass');
});
const side = { 'assets/side.js': 'export const present=true' };
for (const [name, entry, deps] of [
  ['missing named export', 'import {missing} from "./side.js";' + readerJS, side],
  ['missing default export', 'import missing from "./side.js";' + readerJS, side],
  ['missing transitive module', 'import "./install.js";import "./absent.js";', { 'assets/install.js': readerJS }],
  ['invalid re-export', 'import "./install.js";import "./bad.js";', { 'assets/install.js': readerJS, 'assets/bad.js': 'export {missing} from "./side.js"', ...side }],
  ['unresolved local export', 'export {missing};' + readerJS, {}],
  ['duplicate lexical binding', 'let x;let x;' + readerJS, {}],
  ['namespace identity', 'import * as ns from "./side.js";' + setup + 'if(ns!==ns)setup()', side],
  ['static import in a classic script', 'import "./side.js";' + readerJS, { 'index.html': '<script type="text/javascript" src="/assets/main.js"></script>', ...side }],
]) test('the module entry cannot certify with ' + name, () => {
  assert.notEqual(webResult(entry, deps).result, 'pass');
});
test('a second linked entry cannot grant a single-entry proof', () => {
  assert.equal(webResult('import {missing} from "./side.js";', {
    ...side, 'assets/install.js': readerJS, 'index.html': '<script type="module" src="/assets/main.js"></script><script type="module" src="/assets/install.js"></script>',
  }).result, 'blocked');
});

const closedProofBoundaries = [
  ['detached array method', 'const each=[1].forEach;each(setup)'],
  ['detached promise constructor method', 'const fn=Promise.resolve;fn().then(setup)'],
  ['detached promise reaction', 'const then=Promise.resolve().then;then(setup)'],
  ['competing promise reactions', 'let f=false;Promise.resolve().then(()=>{}).then(()=>{if(!f)setup()});Promise.resolve().then(()=>{f=true})'],
  ['a later parameter in its temporal dead zone', 'function f(a=b,b=1){setup()}f()'],
  ['a self-referencing parameter default', 'function f(a=a){setup()}f()'],
  ['an empty destructuring pattern on null', 'const {}=null;setup()'],
];
for (const [name, tail] of closedProofBoundaries) test('the closed proof blocks ' + name, () => {
  assert.equal(webResult(setup + tail).result, 'blocked');
});
test('opaque effects shared by two entries cannot certify an installation', () => {
  const state = setup + 'export let enabled=true;export function disable(){enabled=false}export function start(){if(enabled)setup()}';
  const result = webResult('import {start} from "./state.js";start()', {
    'assets/state.js': state, 'assets/first.js': 'import {disable} from "./state.js";for(let i=0;i<1;i++){disable()}',
    'index.html': '<script type="module" src="/assets/first.js"></script><script type="module" src="/assets/main.js"></script>',
  });
  assert.equal(result.result, 'blocked');
});
for (const [name, html] of [
  ['document base', '<base href="/unserved/"><script type="module" src="assets/main.js"></script>'],
  ['integrity constraint', '<script type="module" src="/assets/main.js" integrity="sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="></script>'],
  ['empty external URL', '<script type="module" src="">' + readerJS + '</script>'],
]) test('the document cannot grant a provider proof with ' + name, () => {
  assert.equal(webResult(readerJS, { 'index.html': html }).result, 'blocked');
});
test('a dotted bare specifier cannot resolve as an artifact-relative module', () => {
  assert.equal(webResult('import ".side.js"', { 'assets/.side.js': readerJS }).result, 'blocked');
});
test('a script URL with an empty interior segment cannot be silently rewritten', () => {
  assert.equal(webResult(readerJS, { 'index.html': '<script type="module" src="/assets//main.js"></script>' }).result, 'blocked');
});
test('resource-management declarations cannot enter the ordinary const proof', () => {
  for (const declaration of ['using resource={}', 'await using resource={}'])
    assert.equal(webResult(setup + declaration + ';setup()').result, 'blocked');
  assert.equal(webResult(setup + 'const resource={};setup()').result, 'pass');
});
for (const src of ['/assets/main.js/.', '/assets/main.js/x/..']) test('a terminal directory URL cannot select a module file: ' + src, () => {
  assert.equal(webResult(readerJS, { 'index.html': '<script type="module" src="' + src + '"></script>' }).result, 'blocked');
});
test('a parent-relative static import resolves to the canonical file within the artifact', () => {
  assert.equal(webResult('import "../boot.js"', { 'boot.js': readerJS }).result, 'pass');
});
test('only ASCII whitespace surrounds an HTML module type', () => {
  for (const type of ['\u00a0module', 'module\u00a0']) assert.equal(webResult(readerJS, {
    'index.html': '<script type="' + type + '" src="/assets/main.js"></script>',
  }).result, 'blocked');
  assert.equal(webResult(readerJS, { 'index.html': '<script type="\tMoDuLe\n" src="/assets/main.js"></script>' }).result, 'pass');
});
for (const project of ['..', '%2e%2E', '.%2e', '%2F']) test('a non-resource project segment cannot certify the canonical endpoint: ' + project, () => {
  const url = 'https://content-firebaseappcheck.googleapis.com/v1/projects/' + project + '/apps/A:exchangeRecaptchaEnterpriseToken';
  assert.equal(webResult(readerJS.replace('"exchangeRecaptchaEnterpriseToken"', JSON.stringify(url))).result, 'fail');
});
test('a canonical absolute Enterprise endpoint with an encoded app ID can certify', () => {
  const url = 'https://content-firebaseappcheck.googleapis.com/v1/projects/p/apps/1%3A22%3Aweb%3Aabc:exchangeRecaptchaEnterpriseToken?key=public-fixture';
  assert.equal(webResult(readerJS.replace('"exchangeRecaptchaEnterpriseToken"', JSON.stringify(url))).result, 'pass');
});
test('the provider options must contain plain data', () => {
  assert.equal(webResult(readerJS.replace('isTokenAutoRefreshEnabled:true', 'get isTokenAutoRefreshEnabled(){throw 1}')).result, 'blocked');
});
test('an accessor cannot supply the endpoint of the static request proof', () => {
  const code = readerJS.replace('url:"exchangeRecaptchaEnterpriseToken"', 'get url(){return "exchangeRecaptchaEnterpriseToken"}');
  assert.equal(webResult(code).result, 'blocked');
});
test('a static re-export resolves the actual installer with independently named helpers and immutable data', () => {
  const service = readerJS.slice(0, split).replaceAll('Provider', 'ProductionProvider').replaceAll('request', 'makeRequest')
    .replaceAll('options', 'cfg').replaceAll('app', 'application');
  const boot = 'export function boot(){const token="synthetic";const p=new ProductionProvider();const cfg={provider:p};return initializeAppCheck(token,cfg)}';
  const result = webResult('import {start} from "./facade.js";start()', {
    'assets/facade.js': 'export {boot as start} from "./service.js"', 'assets/service.js': service + '\n' + boot,
  });
  assert.equal(result.result, 'pass');
});
for (const [name, body] of [
  ['cycle', 'const b={recaptcha_enterprise_token:t};b.extra=b;return {url:"exchangeRecaptchaEnterpriseToken",body:b}'],
  ['throwing extra accessor', 'return {url:"exchangeRecaptchaEnterpriseToken",body:{recaptcha_enterprise_token:t,get extra(){throw 1}}}'],
]) test('the request proof blocks a body with a ' + name, () => {
  assert.equal(webResult(readerJS.replace('return {url:"exchangeRecaptchaEnterpriseToken",body:{recaptcha_enterprise_token:t}}', body)).result, 'blocked');
});
