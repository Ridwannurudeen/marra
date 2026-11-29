import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { hostingHeadersTemplate } from '../scripts/hosting-headers';
import { captureParentHeaders } from '../scripts/capture-unknown-b2';
import { companionHeaders, readerHosting, writeNginxHeaders } from '../scripts/unknown-release';
import { unknownCompanionBuild } from '../vite.unknown.config';

const web = fileURLToPath(new URL('../', import.meta.url));
const html = readFileSync(join(web, 'index.html'), 'utf8').replace('__FIREBASE_AUTH_DOMAIN__', 'auth.invalid');
const release = { parentOrigin: 'https://reader.invalid', companionUrl: 'https://companion.invalid/' };
const reader = readerHosting(html, release);
const companion = companionHeaders(release.parentOrigin);
const text = (path: string) => readFileSync(path, 'utf8');
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'marra-hosting-'));
  for (const folder of ['firebase', 'web/scripts', 'web/public', 'web/dist/assets', 'web/dist/.vite', 'web/dist-unknown/assets', 'web/dist-unknown/.vite'])
    mkdirSync(join(root, folder), { recursive: true });
  cpSync(join(web, '../firebase/firebase.json'), join(root, 'firebase/firebase.json'));
  cpSync(join(web, 'scripts/hosting.mjs'), join(root, 'web/scripts/hosting.mjs'));
  writeFileSync(join(root, 'web/dist/index.html'), reader.html);
  writeFileSync(join(root, 'web/dist/sw.js'), '/* build revision */');
  writeFileSync(join(root, 'web/dist/assets/main-abc12345.js'), '/* reader */');
  writeFileSync(join(root, 'web/dist/evidence.json'), '{"cases":25}');
  cpSync(join(root, 'web/dist/evidence.json'), join(root, 'web/public/evidence.json'));
  writeFileSync(join(root, 'web/dist/.vite/manifest.json'), JSON.stringify({ 'index.html': { file: 'assets/main-abc12345.js', isEntry: true } }));
  writeFileSync(join(root, 'web/dist-unknown/.vite/manifest.json'), JSON.stringify({ 'index.html': { file: 'assets/entry-abc12345.js', isEntry: true } }));
  writeFileSync(join(root, 'web/dist-unknown/index.html'), '<!doctype html><title>Companion</title>');
  writeFileSync(join(root, 'web/dist-unknown/assets/entry-abc12345.js'), '/* companion */');
  writeNginxHeaders(join(root, 'web/dist'), reader.headers, false);
  writeNginxHeaders(join(root, 'web/dist-unknown'), companion, true);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function run(site: 'reader' | 'unknown', action = 'prepare', env: NodeJS.ProcessEnv = {}, preload?: string) {
  const flags = preload ? ['--require', preload] : [];
  const result = spawnSync(process.execPath, [...flags, join(root, 'web/scripts/hosting.mjs'), action, site], { encoding: 'utf8', env: { ...process.env, ...env } });
  if (result.error) throw result.error;
  return { status: result.status, message: result.stderr };
}

type Site = { target: string; public: string; headers: { source?: string; regex?: string; headers: { key: string; value: string }[] }[]; rewrites: { source?: string; regex?: string; destination: string }[] };
const sites = (): Site[] => JSON.parse(text(join(root, 'firebase/firebase.json'))).hosting;

it('commits only the reproducible Hosting base and refuses to check or deploy an unprepared target', () => {
  const committed = JSON.parse(text(join(web, '../firebase/firebase.json')));
  expect(committed.hosting).toEqual(['reader', 'unknown'].map(target => ({ target, public: 'hosting-unprepared',
    ignore: ['**/.*', '**/.*/**', '**/node_modules/**'], predeploy: ['node ../web/scripts/hosting.mjs predeploy ' + target] })));
  expect(JSON.stringify(committed.hosting)).not.toMatch(/[.]firebase|127[.]0[.]0[.]1|demo-|assets/);
  for (const target of ['reader', 'unknown'] as const) {
    for (const [action, env] of [['check', {}], ['predeploy', { RESOURCE_DIR: join(root, 'firebase/hosting-unprepared') }]] as const) {
      const result = run(target, action, env);
      expect(result.status).not.toBe(0);
      expect(result.message).toContain('Unprepared Hosting target');
    }
  }
});

it('generates hosting-headers.json from the reader page policy, including its Permissions-Policy', () => {
  const source = text(join(web, 'index.html'));
  expect(text(join(web, 'hosting-headers.json'))).toBe(hostingHeadersTemplate(source));
  const [rule] = JSON.parse(hostingHeadersTemplate(source)).headers;
  expect(Object.fromEntries(rule.headers.map(({ key, value }: { key: string; value: string }) => [key, value]))).toEqual(readerHosting(source, null).headers);
  expect(rule.headers[0].value).toContain('https://__FIREBASE_AUTH_DOMAIN__');
});

it('refuses framing on the reader and inert companion through HTTP headers without adding frame-ancestors to HTML', () => {
  writeNginxHeaders(join(root, 'web/dist-unknown'), { ...companionHeaders(null), 'X-Frame-Options': 'DENY' }, true);
  for (const target of ['reader', 'unknown'] as const) {
    expect(run(target).status).toBe(0);
    const headers = sites().find(site => site.target === target)!.headers[0].headers;
    const policies = headers.filter(({ key }) => key === 'Content-Security-Policy');
    expect(policies).toHaveLength(1);
    expect(policies[0].value.split('; ').filter(part => part.startsWith('frame-ancestors '))).toEqual(["frame-ancestors 'none'"]);
    expect(headers).toContainEqual({ key: 'X-Frame-Options', value: 'DENY' });
  }
  expect(reader.html).not.toContain('frame-ancestors');
});

it('serializes capture policies unchanged so the private companion can be framed by its capture parent', () => {
  const capture = { ...release, firebase: { expectedProjectId: 'demo-synthetic',
    firebaseOptions: { projectId: 'demo-synthetic', appId: '1:111:web:synthetic', apiKey: 'synthetic' }, appCheckSiteKey: 'synthetic' } };
  for (const headers of [captureParentHeaders(capture), companionHeaders(release.parentOrigin)]) {
    const directory = join(root, 'capture');
    writeNginxHeaders(directory, headers, true);
    const nginx = text(directory + '.nginx.conf');
    const expected = Object.entries(headers).map(([name, value]) => `add_header ${name} "${value.replaceAll('"', '\\"')}" always;`);
    expect(nginx.split('\n').filter(line => line.startsWith('add_header '))).toEqual(expected);
    expect(nginx).not.toContain('X-Frame-Options');
  }
});

it.each(['reader', 'unknown'] as const)('refuses %s Hosting policies that permit framing', target => {
  const path = join(root, target === 'reader' ? 'web/dist.nginx.conf' : 'web/dist-unknown.nginx.conf');
  if (target === 'unknown') writeNginxHeaders(join(root, 'web/dist-unknown'), { ...companionHeaders(null), 'X-Frame-Options': 'DENY' }, true);
  const original = text(path);
  const invalid = [original.replace('X-Frame-Options "DENY"', 'X-Frame-Options "SAMEORIGIN"'),
    original.replace('add_header X-Frame-Options "DENY" always;\n', '')];
  if (target === 'reader') invalid.push(original.replace("frame-ancestors 'none'", 'frame-ancestors https://reader.invalid'));
  for (const policy of invalid) {
    writeFileSync(path, policy);
    const result = run(target);
    expect(result.status).not.toBe(0);
    expect(result.message).toContain('Invalid Hosting framing policy');
  }
});

it('permits exactly the active companion parent without X-Frame-Options', () => {
  expect(run('unknown').status).toBe(0);
  const headers = sites().find(site => site.target === 'unknown')!.headers[0].headers;
  expect(headers.filter(({ key }) => key === 'X-Frame-Options')).toEqual([]);
  expect(headers.find(({ key }) => key === 'Content-Security-Policy')!.value.split('; ').filter(part => part.startsWith('frame-ancestors ')))
    .toEqual(['frame-ancestors ' + release.parentOrigin]);
});

it.each([
  'frame-ancestors http://reader.invalid',
  'frame-ancestors https://reader.invalid/path',
  'frame-ancestors https://reader.invalid https://other.invalid',
  'frame-ancestors *',
  'frame-ancestors https://reader.invalid; frame-ancestors https://reader.invalid',
  'Frame-Ancestors *; frame-ancestors https://reader.invalid',
])('refuses an active companion with an invalid ancestor directive (%s)', directive => {
  const path = join(root, 'web/dist-unknown.nginx.conf');
  writeFileSync(path, text(path).replace('frame-ancestors ' + release.parentOrigin, directive));
  expect(run('unknown').message).toContain('Invalid Hosting framing policy');
});

it.each([
  ['X-Frame-Options', 'DENY'], ['X-Frame-Options', 'SAMEORIGIN'], ['x-frame-options', 'DENY'], ['X-FRAME-OPTIONS', 'SAMEORIGIN'],
])('refuses %s %s on an active companion', (key, value) => {
  const path = join(root, 'web/dist-unknown.nginx.conf');
  writeFileSync(path, text(path) + 'add_header ' + key + ' "' + value + '" always;\n');
  expect(run('unknown').message).toContain('Invalid Hosting framing policy');
});

it('derives both Firebase document policies byte for byte from the generated nginx includes', () => {
  for (const [target, wanted] of [['reader', reader.headers], ['unknown', companion]] as const) {
    expect(run(target)).toMatchObject({ status: 0 });
    const site = sites().find(item => item.target === target)!;
    const global = site.headers[0];
    expect(Object.fromEntries(global.headers.map(({ key, value }) => [key, value]))).toEqual(wanted);
    expect(run(target, 'check').status).toBe(0);
  }
});

it('gives only the worker same-origin fetch access and gives hashed reader files immutable caching on both hosts', () => {
  expect(run('reader').status).toBe(0);
  const site = sites().find(item => item.target === 'reader')!;
  const worker = site.headers[1].headers;
  expect(worker).toContainEqual({ key: 'Content-Security-Policy', value: "default-src 'none'; connect-src 'self'" });
  expect(worker).toContainEqual({ key: 'Cache-Control', value: 'no-cache' });
  expect(site.headers[2].headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' });
  const nginx = text(join(root, 'web/dist.nginx.conf'));
  expect(nginx).toContain('location = /sw.js');
  expect(nginx).toContain('add_header Content-Security-Policy "default-src \'none\'; connect-src \'self\'" always;');
  expect(nginx).toContain('add_header Cache-Control "public, max-age=31536000, immutable" always;');
  expect(site.rewrites[0].destination).toBe('/index.html');
  expect(text(join(root, 'firebase', site.public, 'evidence.json'))).toBe('{"cases":25}');
});

it('publishes the companion at / with only its own assets and no reader fallbacks', () => {
  expect(run('unknown').status).toBe(0);
  const site = sites().find(item => item.target === 'unknown')!;
  expect(site.rewrites).toHaveLength(1);
  expect(site.rewrites[0].destination).not.toBe('/index.html');
  expect(site.rewrites[0].destination).toMatch(/^\/assets\/document-[a-f0-9]+[.]html$/);
  const published = join(root, 'firebase', site.public);
  expect(text(join(published, site.rewrites[0].destination))).toBe(text(join(root, 'web/dist-unknown/index.html')));
  expect(readdirSync(published)).toEqual(['assets']);
  for (const path of ['sw.js', 'index.html', 'teacher', 'reader', 'setup', 'evidence.json'])
    expect(existsSync(join(published, path))).toBe(false);
  writeFileSync(join(root, 'web/dist-unknown/sw.js'), 'unexpected');
  expect(run('unknown').status).not.toBe(0);
  expect(existsSync(join(published, 'sw.js'))).toBe(false);
});

it('refuses stale headers or modified staged assets before deploy', () => {
  expect(run('reader').status).toBe(0);
  const configPath = join(root, 'firebase/firebase.json');
  const original = text(configPath);
  writeFileSync(configPath, original.replace('no-referrer', 'same-origin'));
  expect(run('reader', 'check').status).not.toBe(0);
  writeFileSync(configPath, original);
  const site = sites().find(item => item.target === 'reader')!;
  writeFileSync(join(root, 'firebase', site.public, 'evidence.json'), 'changed');
  expect(run('reader', 'check').status).not.toBe(0);
});

it('keeps earlier uploaded bytes immutable and refuses a different RESOURCE_DIR selected by the CLI', () => {
  expect(run('reader').status).toBe(0);
  const first = join(root, 'firebase', sites().find(item => item.target === 'reader')!.public);
  expect(run('reader', 'check', { RESOURCE_DIR: first }).status).toBe(0);
  for (const path of ['web/dist/evidence.json', 'web/public/evidence.json'])
    writeFileSync(join(root, path), '{"cases":26}');
  expect(run('reader').status).toBe(0);
  const second = join(root, 'firebase', sites().find(item => item.target === 'reader')!.public);
  expect(first).not.toBe(second);
  expect(text(join(first, 'evidence.json'))).toBe('{"cases":25}');
  expect(run('reader', 'check', { RESOURCE_DIR: first }).status).not.toBe(0);
  expect(run('reader', 'check', { RESOURCE_DIR: second }).status).toBe(0);
});

it('preserves the prior selection, assets and nginx include if switching the config fails', () => {
  expect(run('reader').status).toBe(0);
  const configPath = join(root, 'firebase/firebase.json');
  const previousConfig = text(configPath);
  const published = join(root, 'firebase', sites().find(item => item.target === 'reader')!.public);
  for (const path of ['web/dist/evidence.json', 'web/public/evidence.json']) writeFileSync(join(root, path), '{"cases":27}');
  writeNginxHeaders(join(root, 'web/dist'), reader.headers, false);
  const priorNginx = text(join(root, 'web/dist.nginx.conf'));
  const hook = join(root, 'fail-switch.cjs');
  writeFileSync(hook, [
    "const fs = require('node:fs'); const rename = fs.renameSync;",
    "fs.renameSync = (from, to) => { if (to === process.env.FAIL_CONFIG) throw new Error('test switch failure'); return rename(from, to); };",
    "require('node:module').syncBuiltinESMExports();",
  ].join('\n'));
  expect(run('reader', 'prepare', { FAIL_CONFIG: configPath }, hook).status).not.toBe(0);
  expect(text(configPath)).toBe(previousConfig);
  expect(text(join(published, 'evidence.json'))).toBe('{"cases":25}');
  expect(text(join(root, 'web/dist.nginx.conf'))).toBe(priorNginx);
});

it.each([
  ['reader', 'capture-unreviewed.json'], ['reader', 'preparation.json'], ['reader', 'private.pem'],
  ['unknown', 'assets/capture-unreviewed.json'], ['unknown', 'assets/preparation.json'], ['unknown', 'assets/private.p12'],
  ['reader', 'assets/unlisted-abc12345.js'], ['unknown', 'assets/unlisted-abc12345.js'],
] as const)('rejects an unapproved %s output before reading its bytes (%s)', (target, name) => {
  const file = join(root, target === 'reader' ? 'web/dist' : 'web/dist-unknown', name);
  writeFileSync(file, 'fictional test bytes');
  const hook = join(root, 'observe-read.cjs');
  writeFileSync(hook, [
    "const fs = require('node:fs'); const read = fs.readFileSync;",
    "fs.readFileSync = (name, ...opts) => { if (name === process.env.DENIED_FILE) throw new Error('UNAPPROVED_BYTES_READ'); return read(name, ...opts); };",
    "require('node:module').syncBuiltinESMExports();",
  ].join('\n'));
  const result = run(target, 'prepare', { DENIED_FILE: file }, hook);
  expect(result.status).not.toBe(0);
  expect(result.message).toContain('Unapproved Hosting file');
  expect(result.message).not.toContain('UNAPPROVED_BYTES_READ');
});

it('serves the real headers, exact SPA routes and typed evidence through the pinned Hosting HTTP stack', async () => {
  const superstatic = createRequire(import.meta.url)('superstatic') as {
    server(options: { cwd: string; config: Site; port: number; hostname: string; stack: string }): { listen(): Server }
  };
  for (const target of ['reader', 'unknown'] as const) {
    expect(run(target).status).toBe(0);
    const config = sites().find(item => item.target === target)!;
    const server = superstatic.server({ cwd: join(root, 'firebase'), config, port: 0, hostname: '127.0.0.1', stack: 'strict' }).listen();
    try {
      await once(server, 'listening');
      const origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
      const home = await fetch(origin);
      expect(home.status).toBe(200);
      for (const [key, value] of Object.entries(target === 'reader' ? reader.headers : companion))
        expect(home.headers.get(key)).toBe(value);
      const missing = await fetch(origin + '/assets/missing-abc12345.js');
      expect(missing.status).toBe(404);
      expect(missing.headers.get('cache-control') ?? '').not.toContain('immutable');
      if (target === 'reader') {
        expect(await (await fetch(origin + '/teacher')).text()).toBe(reader.html);
        expect(await (await fetch(origin + '/reader/practice')).text()).toBe(reader.html);
        const worker = await fetch(origin + '/sw.js');
        expect(worker.headers.get('content-security-policy')).toBe("default-src 'none'; connect-src 'self'");
        expect(worker.headers.get('cache-control')).toBe('no-cache');
        expect((await fetch(origin + '/assets/main-abc12345.js')).headers.get('cache-control')).toContain('immutable');
        expect((await fetch(origin + '/evidence.json')).headers.get('content-type')).toMatch(/^application\/json/);
      } else {
        for (const path of ['/teacher', '/reader/practice', '/sw.js', '/index.html'])
          expect((await fetch(origin + path)).status).toBe(404);
      }
    } finally {
      await new Promise<void>((done, fail) => {
        server.close(error => error ? fail(error) : done());
        server.closeAllConnections();
      });
    }
  }
});

it.each(['blocked', 'active'])('keeps the %s companion raw root audit-ready and its revision inventory private', state => {
  const directory = join(root, 'web/dist-unknown');
  if (state === 'blocked') {
    rmSync(join(directory, 'assets'), { recursive: true });
    writeFileSync(join(directory, '.vite/manifest.json'), '{}');
    writeNginxHeaders(directory, { ...companionHeaders(null), 'X-Frame-Options': 'DENY' }, true);
  }
  expect(run('unknown').status).toBe(0);
  const site = sites().find(item => item.target === 'unknown')!;
  const published = join(root, 'firebase', site.public);
  expect(readdirSync(directory).sort()).toEqual(state === 'active' ? ['assets', 'index.html'] : ['index.html']);
  expect(existsSync(published + '.inventory.json')).toBe(true);
  expect(readdirSync(published)).toEqual(['assets']);
  expect(run('unknown', 'check').status).toBe(0);
  expect(run('unknown', 'predeploy', { RESOURCE_DIR: published }).status).toBe(0);
  expect(run('unknown').status).not.toBe(0);
  expect(run('unknown', 'check').status).toBe(0);
});

it('requires the exact private inventory, clean raw tree, matching bytes and CLI-selected companion revision', () => {
  expect(run('unknown').status).toBe(0);
  const published = join(root, 'firebase', sites().find(item => item.target === 'unknown')!.public);
  const inventory = published + '.inventory.json';
  const original = readFileSync(inventory);
  for (const contents of ['[]\n', original.toString('utf8') + ' ']) {
    writeFileSync(inventory, contents);
    expect(run('unknown', 'check').status).not.toBe(0);
  }
  rmSync(inventory);
  expect(run('unknown', 'predeploy', { RESOURCE_DIR: published }).status).not.toBe(0);
  writeFileSync(inventory, original);
  expect(run('unknown', 'predeploy', { RESOURCE_DIR: published + '-stale' }).status).not.toBe(0);
  const extra = join(root, 'web/dist-unknown/assets/unreviewed.json');
  writeFileSync(extra, '{}');
  expect(run('unknown', 'check').status).not.toBe(0);
  rmSync(extra);
  writeFileSync(join(root, 'web/dist-unknown/assets/entry-abc12345.js'), '/* changed */');
  expect(run('unknown', 'check').status).not.toBe(0);
});

it('restores a fresh companion manifest after a failed config switch, then prepares that build on retry', () => {
  expect(run('unknown').status).toBe(0);
  const directory = join(root, 'web/dist-unknown');
  const configPath = join(root, 'firebase/firebase.json');
  const prior = text(configPath);
  const previous = join(root, 'firebase', sites().find(item => item.target === 'unknown')!.public);
  const manifest = '{"index.html":{"file":"assets/entry-abc12345.js","isEntry":true}}';
  mkdirSync(join(directory, '.vite'), { recursive: true });
  writeFileSync(join(directory, '.vite/manifest.json'), manifest);
  writeFileSync(join(directory, 'assets/entry-abc12345.js'), '/* next build */');
  const hook = join(root, 'companion-switch.cjs');
  writeFileSync(hook, [
    "const fs = require('node:fs'); const rename = fs.renameSync;",
    "fs.renameSync = (from, to) => { if (to === process.env.FAIL_CONFIG) throw new Error('test switch failure'); return rename(from, to); };",
    "require('node:module').syncBuiltinESMExports();",
  ].join('\n'));
  expect(run('unknown', 'prepare', { FAIL_CONFIG: configPath }, hook).status).not.toBe(0);
  expect(text(configPath)).toBe(prior);
  expect(text(join(previous, 'assets/entry-abc12345.js'))).toBe('/* companion */');
  expect(text(join(directory, '.vite/manifest.json'))).toBe(manifest);
  expect(run('unknown').status).toBe(0);
  expect(existsSync(join(directory, '.vite'))).toBe(false);
  expect(run('unknown', 'check').status).toBe(0);
});

it.each([
  { command: 'build', mode: 'production', nodeEnv: 'development', allowed: false },
  { command: 'build', mode: 'production', nodeEnv: 'test', allowed: false },
  { command: 'build', mode: 'production', nodeEnv: 'custom', allowed: false },
  { command: 'build', mode: 'production', nodeEnv: '', allowed: true },
  { command: 'build', mode: 'production', nodeEnv: 'production', allowed: true },
  { command: 'build', mode: 'production', nodeEnv: undefined, allowed: true },
  { command: 'build', mode: 'emulator', nodeEnv: 'development', allowed: true },
  { command: 'serve', mode: 'production', nodeEnv: 'development', allowed: true },
  { command: 'build', mode: 'production', nodeEnv: undefined, userNodeEnv: 'development', allowed: false },
  { command: 'build', mode: 'production', nodeEnv: '', userNodeEnv: 'development', allowed: false },
  { command: 'build', mode: 'production', nodeEnv: 'production', userNodeEnv: 'development', allowed: true },
  { command: 'build', mode: 'emulator', nodeEnv: undefined, userNodeEnv: 'development', allowed: true },
] as const)('checks NODE_ENV=$nodeEnv for a $mode $command configuration, case %#', entry => {
  const { command, mode, nodeEnv, allowed } = entry;
  const userNodeEnv = 'userNodeEnv' in entry ? entry.userNodeEnv : undefined;
  const vite = new URL('../node_modules/vite/dist/node/index.js', import.meta.url).href;
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: nodeEnv, VITE_FIREBASE_MODE: mode,
    VITE_USER_NODE_ENV: userNodeEnv,
    VITE_FIREBASE_PROJECT_ID: 'marra-dev-r80', VITE_FIREBASE_API_KEY: 'placeholder-public-api-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'marra-dev-r80.firebaseapp.com',
    VITE_FIREBASE_APP_ID: '1:575737209181:web:a96d18c28e57ef625808b4',
    VITE_APP_CHECK_SITE_KEY: 'placeholder-public-site-key' };
  delete env.VITE_APPCHECK_DEBUG_TOKEN;
  delete env.MARRA_UNKNOWN_B2_SHA256;
  const options = JSON.stringify({ root, envDir: false, configFile: join(web, 'vite.config.ts'), logLevel: 'silent' });
  const script = `import { resolveConfig } from ${JSON.stringify(vite)}; await resolveConfig(${options}, ${JSON.stringify(command)}, 'production', 'production');`;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script],
    { cwd: root, env, encoding: 'utf8', timeout: 60_000 });
  if (result.error) throw result.error;
  expect(result.status === 0).toBe(allowed);
  if (!allowed) expect(result.stderr).toContain('Non-production NODE_ENV is forbidden in builds');
});

it('stages an actual Vite-built synthetic active companion while leaving only its document and chunks in the raw root', async () => {
  const output = join(root, 'active-build');
  const config = unknownCompanionBuild({ ...release, firebase: { expectedProjectId: 'demo-synthetic',
    firebaseOptions: { projectId: 'demo-synthetic', appId: '1:111:web:synthetic', apiKey: 'synthetic' }, appCheckSiteKey: 'synthetic' } });
  await build({ ...config, configFile: false, logLevel: 'silent', build: { ...config.build, outDir: output, manifest: true } });
  const directory = join(root, 'web/dist-unknown');
  renameSync(directory, join(root, 'fixture-build'));
  renameSync(output, directory);
  cpSync(output + '.nginx.conf', directory + '.nginx.conf');
  const nginx = text(directory + '.nginx.conf');
  expect(nginx).toContain('frame-ancestors ' + release.parentOrigin);
  expect(nginx).not.toContain('X-Frame-Options');
  const names = readdirSync(join(directory, 'assets')).sort();
  expect(names.length).toBeGreaterThanOrEqual(2);
  expect(run('unknown').status).toBe(0);
  expect(readdirSync(directory).sort()).toEqual(['assets', 'index.html']);
  expect(readdirSync(join(directory, 'assets')).sort()).toEqual(names);
  const published = join(root, 'firebase', sites().find(item => item.target === 'unknown')!.public);
  expect(run('unknown', 'predeploy', { RESOURCE_DIR: published }).status).toBe(0);
});
