import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

export const repo = fileURLToPath(new URL('../../../', import.meta.url));
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const android = 'http://schemas.android.com/apk/res/android';

// Compiled with javac 17 and D8 8.10.9. The sideload/release fixture contains two
// Application subclasses. Only MarraApplication calls the Firebase initializer that
// passes its new FirebaseApp to the Play Integrity installer.
export const dex = Buffer.from(readFileSync(new URL('provider.dex.b64', import.meta.url), 'utf8'), 'base64');

export function manifest({ debug, backup = false, cleartext = false, sms = true, utf8 = false,
  applicationClass = 'xyz.marra.android.MarraApplication', securityCanary } = {}) {
  const nil = 0xffffffff;
  const strings = ['name', 'allowBackup', 'usesCleartextTraffic', 'debuggable', 'minSdkVersion',
    'targetSdkVersion', 'android', android, 'manifest', 'package', 'xyz.marra.android', 'uses-sdk',
    'uses-permission', 'application', 'android.permission.INTERNET', 'android.permission.RECEIVE_SMS',
    applicationClass, ...(securityCanary ? [securityCanary] : [])];
  const ids = [0x01010003, 0x01010280, 0x010104ec, 0x0101000f, 0x0101020c, 0x01010270];
  const index = value => value === null ? nil : strings.indexOf(value);
  const u32 = value => { const bytes = Buffer.alloc(4); bytes.writeUInt32LE(value); return bytes; };
  function chunk(type, header, size) {
    const bytes = Buffer.alloc(size);
    bytes.writeUInt16LE(type); bytes.writeUInt16LE(header, 2); bytes.writeUInt32LE(size, 4);
    return bytes;
  }
  const data = strings.map(text => utf8
    ? Buffer.concat([Buffer.from([text.length, Buffer.byteLength(text)]), Buffer.from(text), Buffer.alloc(1)])
    : Buffer.concat([Buffer.from([text.length, 0]), Buffer.from(text, 'utf16le'), Buffer.alloc(2)]));
  const start = 28 + strings.length * 4;
  const pool = chunk(1, 28, Math.ceil((start + data.reduce((size, value) => size + value.length, 0)) / 4) * 4);
  pool.writeUInt32LE(strings.length, 8); pool.writeUInt32LE(utf8 ? 0x100 : 0, 16); pool.writeUInt32LE(start, 20);
  let pos = start;
  for (const [i, value] of data.entries()) {
    pool.writeUInt32LE(pos - start, 28 + i * 4); value.copy(pool, pos); pos += value.length;
  }
  const resourceMap = chunk(0x180, 8, 8 + ids.length * 4);
  ids.forEach((id, i) => resourceMap.writeUInt32LE(id, 8 + i * 4));
  function node(type, bytes) {
    const out = chunk(type, 16, 16 + bytes.length);
    out.writeUInt32LE(1, 8); out.writeUInt32LE(nil, 12); bytes.copy(out, 16);
    return out;
  }
  function element(name, attributes, children = []) {
    const fields = Buffer.alloc(20 + attributes.length * 20);
    fields.writeUInt32LE(nil); fields.writeUInt32LE(index(name), 4);
    fields.writeUInt16LE(20, 8); fields.writeUInt16LE(20, 10); fields.writeUInt16LE(attributes.length, 12);
    for (const [i, [ns, key, type, value]] of attributes.entries()) {
      const off = 20 + i * 20;
      fields.writeUInt32LE(index(ns), off); fields.writeUInt32LE(index(key), off + 4);
      fields.writeUInt32LE(type === 3 ? index(value) : nil, off + 8);
      fields.writeUInt16LE(8, off + 12); fields[off + 15] = type;
      fields.writeUInt32LE(type === 3 ? index(value) : value, off + 16);
    }
    return [node(0x102, fields), ...children, node(0x103, Buffer.concat([u32(nil), u32(index(name))]))];
  }
  const children = [
    ...element('uses-sdk', [[android, 'minSdkVersion', 16, 26], [android, 'targetSdkVersion', 16, 36]]),
    ...element('uses-permission', [[android, 'name', 3, 'android.permission.INTERNET']]),
    ...(sms ? element('uses-permission', [[android, 'name', 3, 'android.permission.RECEIVE_SMS']]) : []),
    ...element('application', [[android, 'name', 3, applicationClass], [android, 'allowBackup', 18, backup ? nil : 0],
      [android, 'usesCleartextTraffic', 18, cleartext ? nil : 0], ...(securityCanary ? [[android, 'debuggable', 3, securityCanary]] :
        debug === undefined ? [] : [[android, 'debuggable', 18, debug ? nil : 0]])]),
  ];
  const ns = Buffer.concat([u32(index('android')), u32(index(android))]);
  const body = Buffer.concat([pool, resourceMap, node(0x100, ns),
    ...element('manifest', [[null, 'package', 3, 'xyz.marra.android']], children), node(0x101, ns)]);
  const xml = chunk(3, 8, 8 + body.length); body.copy(xml, 8); return xml;
}

export function zip(entries) {
  const locals = [], central = [];
  let offset = 0;
  for (const [name, contents] of entries) {
    const bytes = Buffer.from(contents), packed = deflateRawSync(bytes), label = Buffer.from(name);
    const head = Buffer.alloc(30), entry = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x800, 6); head.writeUInt16LE(8, 8);
    head.writeUInt32LE(crc32(bytes), 14); head.writeUInt32LE(packed.length, 18); head.writeUInt32LE(bytes.length, 22);
    head.writeUInt16LE(label.length, 26);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(20, 4); head.copy(entry, 6, 4, 28); entry.writeUInt32LE(offset, 42);
    locals.push(head, label, packed); central.push(entry, label); offset += head.length + label.length + packed.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

export const readerJS = [
  'function request(t){return {url:"exchangeRecaptchaEnterpriseToken",body:{recaptcha_enterprise_token:t}}}',
  'class Provider{getToken(t){return request(t)} initialize(app){this.app=app}}',
  'function initializeAppCheck(app,options){return options.provider.getToken(app)}',
  'initializeAppCheck("synthetic",{provider:new Provider(),isTokenAutoRefreshEnabled:true});',
].join('\n');

export function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'marra-release-audit-test-'));
  t.after(() => {
    if (!resolve(root).startsWith(resolve(tmpdir()) + sep + 'marra-release-audit-test-')) throw new Error('Unexpected fixture root');
    rmSync(root, { recursive: true, force: true });
  });
  const web = join(root, 'reader'), unknown = join(root, 'companion'), apk = join(root, 'arbitrary-name.apk'), out = join(root, 'receipt.json');
  function write(file, data) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, data); }
  write(join(web, 'index.html'), '<!doctype html><script type="module" src="/assets/main.js"></script>');
  write(join(web, 'assets/main.js'), readerJS);
  write(join(unknown, 'index.html'), '<!doctype html><html><head><title>Companion</title></head><body></body></html>');
  for (const dir of [web, unknown]) write(dir + '.nginx.conf', 'add_header Content-Security-Policy "default-src \'none\'; script-src \'self\'; connect-src \'none\'" always;\n');
  const entries = new Map([['AndroidManifest.xml', manifest()], ['classes.dex', dex]]);
  const add = (entry, source) => entries.set(entry, readFileSync(join(repo, source)));
  add('marra/counterparty-prefixes.json', 'engine/ts/src/counterparty-prefixes.json');
  for (const name of readdirSync(join(repo, 'engine/numbers'))) add('marra/numbers/' + name, 'engine/numbers/' + name);
  for (const name of readdirSync(join(repo, 'engine/kotlin/src/main/resources/marra'))) add('marra/' + name, 'engine/kotlin/src/main/resources/marra/' + name);
  function pack() { write(apk, zip(entries)); }
  pack();
  return { root, web, unknown, apk, out, entries, write, pack };
}
