import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { assertFirebaseProjectApp, selectFirebaseProject } from '../src/data/firebase-project.ts';
import { UNKNOWN_CLOUD_MODEL } from '../src/text-model-options.ts';
import type { UnknownCompanionRelease } from '../unknown-companion/entry.ts';
import type { UnknownRelease } from '../src/unknown/release.ts';
import cases from './unknown-b2-cases.json' with { type: 'json' };

const web = fileURLToPath(new URL('../', import.meta.url));
const repo = resolve(web, '..');
const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');
const hex = /^[0-9a-f]{64}$/;
const casebook: Readonly<Record<string, { kind: string; shapeSha256: string }>> = cases;
const kinds = ['debit', 'credit', 'failed', 'reversal', 'fee', 'loan_due', 'token', 'unknown'];
const corpusSha256 = '80bf6f675a3092ffe2a3418cda15edde930c5489b669c954a792f490abbe8371';
type Env = Readonly<Record<string, string | undefined>>;

const invalid = (field: string): never => { throw new Error(`Unknown-alert release refused: ${field}`); };

function exact(input: unknown, keys: readonly string[]): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input) &&
    Object.keys(input).length === keys.length && keys.every(key => Object.hasOwn(input, key));
}

function origin(value: string | undefined): string {
  if (!value || !URL.canParse(value)) return invalid('origin');
  const url = new URL(value);
  const host = url.hostname;
  const dns = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (url.protocol !== 'https:' || url.origin !== value ||
      !(dns.test(host) || isIP(host.replace(/^\[|\]$/g, '')))) return invalid('canonical HTTPS origin required');
  return value;
}

function required(env: Env, key: string): string {
  const value = env[key];
  if (!value || value.trim() !== value) return invalid(key);
  return value;
}

export function unknownSourceDigest(sourceRoot = repo): string {
  const files = [
    'web/package.json', 'web/package-lock.json', 'web/index.html', 'web/service-worker.js', 'web/scripts/sw.mjs',
    'web/unknown-companion/entry.ts', 'web/unknown-companion/index.html',
    'web/vite.config.ts', 'web/vite.unknown.config.ts', 'web/scripts/unknown-release.ts', 'web/scripts/unknown-b2-cases.json',
  ];
  for (const directory of ['engine/ts/src', 'web/src']) {
    for (const name of readdirSync(join(sourceRoot, directory), { recursive: true, encoding: 'utf8' })) {
      if (/\.(ts|css)$/.test(name)) files.push(directory + '/' + name.replaceAll('\\', '/'));
    }
  }
  const hashes = files.sort().map(name => [name, sha256(readFileSync(join(sourceRoot, name), 'utf8').replaceAll('\r\n', '\n'))]);
  return sha256(JSON.stringify(hashes));
}

export function unknownReleaseInputs(env: Env) {
  if (env.VITE_FIREBASE_MODE !== 'production' || env.VITE_APPCHECK_DEBUG_TOKEN !== undefined) return invalid('production App Check required');
  const projectId = selectFirebaseProject(required(env, 'VITE_FIREBASE_PROJECT_ID'));
  const reader = { projectId, appId: required(env, 'VITE_FIREBASE_APP_ID'), authDomain: required(env, 'VITE_FIREBASE_AUTH_DOMAIN'),
    apiKey: required(env, 'VITE_FIREBASE_API_KEY'), appCheckSiteKey: required(env, 'VITE_APP_CHECK_SITE_KEY') };
  assertFirebaseProjectApp(projectId, reader);
  const parentOrigin = origin(env.MARRA_UNKNOWN_PARENT_ORIGIN);
  const companionOrigin = origin(env.MARRA_UNKNOWN_COMPANION_ORIGIN);
  if (parentOrigin === companionOrigin) return invalid('distinct origins required');
  const firebaseOptions = { projectId, appId: required(env, 'MARRA_UNKNOWN_APP_ID'), apiKey: required(env, 'MARRA_UNKNOWN_API_KEY') };
  assertFirebaseProjectApp(projectId, firebaseOptions);
  const appCheckSiteKey = required(env, 'MARRA_UNKNOWN_APP_CHECK_SITE_KEY');
  if (reader.appId.split(':')[1] !== firebaseOptions.appId.split(':')[1] ||
      ![appCheckSiteKey, firebaseOptions.apiKey].every(value => /^[A-Za-z0-9_-]+$/.test(value))) return invalid('companion Firebase configuration');
  const target: UnknownCompanionRelease = { parentOrigin, companionUrl: companionOrigin + '/',
    firebase: { expectedProjectId: projectId, firebaseOptions, appCheckSiteKey } };
  const bindings = {
    sourceSha256: unknownSourceDigest(), configSha256: sha256(JSON.stringify([target, reader])),
    corpusSha256, model: UNKNOWN_CLOUD_MODEL, sdkVersion: JSON.parse(readFileSync(join(web, 'node_modules/firebase/package.json'), 'utf8')).version as string,
    requestedMode: 'PREFER_ON_DEVICE',
  };
  return { target, bindings };
}

type Bindings = ReturnType<typeof unknownReleaseInputs>['bindings'];

export function verifyUnknownB2(input: unknown, bindings: Bindings): void {
  if (!exact(input, ['version', 'evidenceClass', ...Object.keys(bindings), 'captureSha256', 'canaries', 'cases']) ||
      input.version !== 'MARRA-B2-1' || input.evidenceClass !== 'live-firebase-ai-logic' ||
      typeof input.captureSha256 !== 'string' || !hex.test(input.captureSha256) ||
      !Object.entries(bindings).every(([key, value]) => input[key] === value)) return invalid('live evidence binding');
  const canaries = input.canaries;
  if (!exact(canaries, ['nameCases', 'numberCases', 'leakedNameTokens', 'leakedNumberTokens']) ||
      ![canaries.nameCases, canaries.numberCases].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n > 0) ||
      canaries.leakedNameTokens !== 0 || canaries.leakedNumberTokens !== 0) return invalid('planted privacy canaries');
  if (!Array.isArray(input.cases) || input.cases.length !== 25) return invalid('25 T1 cloud observations required');
  const seen = new Set<string>();
  let correct = 0;
  for (const row of input.cases as unknown[]) {
    if (!exact(row, ['caseId', 'shapeSha256', 'kind', 'inferenceSource', 'leakedNameTokens']) ||
        typeof row.caseId !== 'string' || !Object.hasOwn(casebook, row.caseId) || seen.has(row.caseId) ||
        row.inferenceSource !== 'in_cloud' || row.leakedNameTokens !== 0 || typeof row.kind !== 'string' ||
        !kinds.includes(row.kind) || row.shapeSha256 !== casebook[row.caseId].shapeSha256) return invalid('T1 cloud observation');
    seen.add(row.caseId);
    if (row.kind === casebook[row.caseId].kind) correct++;
  }
  if (correct < 20) return invalid('fewer than 20 correct T1 kinds');
}

// The digest comes from the owner's independent review of the captured run. The evidence never enters a Vite define.
export function loadUnknownRelease(env: Env): UnknownCompanionRelease | null {
  const approved = env.MARRA_UNKNOWN_B2_SHA256;
  if (approved === undefined) return null;
  if (!hex.test(approved)) return invalid('reviewed receipt SHA-256');
  const { target, bindings } = unknownReleaseInputs(env);
  const path = join(realpathSync(web), 'release', 'unknown-b2.json');
  if (realpathSync(path) !== path) return invalid('evidence path');
  const bytes = readFileSync(path);
  if (sha256(bytes) !== approved) return invalid('reviewed receipt digest mismatch');
  verifyUnknownB2(JSON.parse(bytes.toString('utf8')), bindings);
  return target;
}

const googleFrame = 'https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/';
const googleScript = 'https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/';
const connections = 'https://content-firebaseappcheck.googleapis.com https://recaptchaenterprise.googleapis.com https://www.google.com/recaptcha/ https://firebasevertexai.googleapis.com';

export function companionHeaders(parentOrigin: string | null): Record<string, string> {
  const parent = parentOrigin === null ? null : origin(parentOrigin);
  const csp = parent
    ? `script-src 'self' ${googleScript}; connect-src ${connections}; frame-src ${googleFrame}`
    : "script-src 'self'; connect-src 'none'; frame-src 'none'";
  return {
    'Content-Security-Policy': `default-src 'none'; ${csp}; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors ${parent ?? "'none'"}`,
    'Permissions-Policy': `microphone=(), on-device-speech-recognition=(), camera=(), clipboard-read=(), clipboard-write=(), display-capture=(), geolocation=(), payment=(), language-model=${parent ? '(self)' : '()'}`,
    'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Origin-Agent-Cluster': '?1', 'Cache-Control': 'no-store',
  };
}

export function writeNginxHeaders(outDir: string, headers: Record<string, string>, companion: boolean): void {
  const lines = Object.entries(headers).map(([name, value]) => `add_header ${name} "${value.replaceAll('"', '\\"')}" always;`);
  if (companion) lines.push('location = / { try_files /index.html =404; }', 'location ^~ /assets/ { try_files $uri =404; }', 'location / { return 404; }');
  writeFileSync(resolve(outDir) + '.nginx.conf', lines.join('\n') + '\n');
}

export function readerHosting(html: string, release: UnknownRelease | null) {
  const match = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  if (!match || !match[1].includes('frame-src ')) return invalid('reader CSP');
  const peer = release ? origin(new URL(release.companionUrl).origin) : null;
  const csp = peer ? match[1].replace('frame-src ', `frame-src ${peer} `) : match[1];
  const headers = { 'Content-Security-Policy': csp + "; frame-ancestors 'none'",
    'Permissions-Policy': `microphone=(self), on-device-speech-recognition=(self), camera=(self), clipboard-read=(self), clipboard-write=(self), language-model=(self${peer ? ` "${peer}"` : ''})`,
    'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' };
  return { html: html.replace(match[0], match[0].replace(match[1], csp)), headers };
}

export function unknownReaderBuild(env: Env): Plugin {
  let release: UnknownRelease | null = null;
  let headers: Record<string, string> | undefined;
  return {
    name: 'unknown-reader-release',
    config(_config, { command, mode }) {
      // MARRA_ inputs are build-only and outside Vite's public environment prefix.
      const target = command === 'build' && mode === 'production' ? loadUnknownRelease({ ...process.env, ...env }) : null;
      release = target && { parentOrigin: target.parentOrigin, companionUrl: target.companionUrl };
      return { define: { 'import.meta.env.MARRA_UNKNOWN_READER': JSON.stringify(release) } };
    },
    transformIndexHtml: { order: 'post', handler(html) {
      const hosting = readerHosting(html, release);
      headers = hosting.headers;
      return hosting.html;
    } },
    writeBundle({ dir }) {
      if (!dir || !headers) return invalid('reader hosting policy');
      writeNginxHeaders(dir, headers, false);
    },
  };
}
