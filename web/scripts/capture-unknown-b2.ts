import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import type { CDPSession, Frame, Page, Request } from '@playwright/test';
import { planUnknownRequest } from '../../engine/ts/src/policy.ts';
import { TEXT_OPTIONS } from '../src/text-model-options.ts';
import { closedUnknownRecord, UNKNOWN_DECISION_SCHEMA, validateUnknownDecision, type UnknownDecision, type UnknownOrigin } from '../src/unknown/wire.ts';
import type { UnknownCompanionRelease } from '../unknown-companion/entry.ts';
import type {} from './unknown-b2-capture-parent.ts';
import { companionHeaders, unknownReleaseInputs, writeNginxHeaders } from './unknown-release.ts';
import book from './unknown-b2-cases.json' with { type: 'json' };

const web = fileURLToPath(new URL('../', import.meta.url));
const repo = resolve(web, '..');
const sha = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');
const iso = () => new Date().toISOString();
const maxBody = 128 * 1024;
const roles = ['parent', 'companion'] as const;
type Role = typeof roles[number];
type Env = Readonly<Record<string, string | undefined>>;
type Bindings = ReturnType<typeof unknownReleaseInputs>['bindings'];
type Target = UnknownCompanionRelease;
const settings = { maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: UNKNOWN_DECISION_SCHEMA };
const safeWrite = { flag: 'wx', mode: 0o600 } as const;
class CaptureError extends Error {}
function refuse(reason: string): never { throw new CaptureError(reason); }

interface CaptureCase {
  caseId: string; expectedKind: string; locale: 'en' | 'fr'; shape: string; shapeSha256: string; nameTokens: string[]; numberTokens: string[];
}
interface CorpusFormat {
  id: string; language: 'en' | 'fr'; messages: { text: string; truth: { counterparty: string; direction: string } }[];
}
interface Manifest {
  version: string; bindings: Bindings; parentOrigin: string; companionOrigin: string; toolSha256: string;
  assets: Record<Role, Record<string, { sha256: string; bytes: number }>>;
}
export async function captureCases(expectedDigest: string): Promise<CaptureCase[]> {
  const bytes = readFileSync(join(repo, '../spikes/f2-nano/cases-t1.js'));
  if (sha(bytes) !== expectedDigest) refuse('Original T1 corpus digest mismatch.');
  // Import exactly the bytes we verified. The original casebook is an ES module containing synthetic data.
  const { FORMATS_T1 }: { FORMATS_T1: CorpusFormat[] } = await import(/* @vite-ignore */ 'data:text/javascript;base64,' + bytes.toString('base64'));
  const rows = FORMATS_T1.flatMap(format => format.messages.map((message, index) => {
    const caseId = format.id + '-' + (index + 1);
    const expected = book[caseId as keyof typeof book];
    const payload = planUnknownRequest(message.text, true).payload;
    const shape = payload && Buffer.from(payload).toString('utf8');
    const nameTokens = [...new Set(message.truth.counterparty.toLowerCase().match(/\p{L}+/gu))];
    const numberTokens = [...new Set(message.text.match(/[0-9]+/g))];
    if (!expected || !shape || sha(shape) !== expected.shapeSha256 || message.truth.direction !== expected.kind ||
        !nameTokens.length || !numberTokens.length || !['en', 'fr'].includes(format.language)) refuse('Frozen T1 case binding mismatch.');
    return { caseId, expectedKind: expected.kind, locale: format.language, shape, shapeSha256: expected.shapeSha256, nameTokens, numberTokens };
  }));
  if (rows.length !== 25 || !isDeepStrictEqual(rows.map(row => row.caseId), Object.keys(book))) refuse('Frozen T1 case order mismatch.');
  return rows;
}

export function inspectModelRequest(bytes: Buffer | null, row: CaptureCase) {
  const metadata = { bytes: bytes?.length ?? null, sha256: bytes && bytes.length <= maxBody ? sha(bytes) : null };
  const empty = { ...metadata, exact: false, shape: null, shapeSha256: null, nameTokensChecked: 0, numberTokensChecked: 0,
    leakedNameTokens: null, leakedNumberTokens: null };
  if (!bytes || bytes.length > maxBody) return empty;
  const text = bytes.toString('utf8');
  const expected = { generationConfig: settings, safetySettings: [], contents: [{ role: 'user', parts: [{ text: row.shape }] }] };
  const envelope = JSON.stringify(expected);
  const exact = bytes.equals(Buffer.from(envelope));
  const prefix = envelope.slice(0, envelope.indexOf(JSON.stringify(row.shape)));
  // Only this byte-identical prefix proves that the public schema and settings are independent of the alert.
  // An unrecognized envelope retains its digest and unknown canary counts. It cannot qualify.
  if (!text.startsWith(prefix)) return empty;
  const variable = text.slice(prefix.length);
  const tokens = new Set<string>();
  // Read individual JSON strings. Parsing the whole object would silently discard earlier duplicate members.
  for (const match of variable.matchAll(/"(?:\\.|[^"\\])*"|[0-9]+/gu)) {
    let value: string;
    try { value = match[0].startsWith('"') ? JSON.parse(match[0]) : match[0]; }
    catch { return empty; }
    if (/^\s*:/.test(variable.slice(match.index! + match[0].length)) && ['contents', 'parts', 'role', 'text'].includes(value)) continue;
    for (const token of value.replace(/\{(?:CAPS|NUM|WORD)\}/g, ' ').toLowerCase().match(/\p{L}+|[0-9]+/gu) ?? []) tokens.add(token);
  }
  const shape = exact ? JSON.parse(text).contents[0].parts[0].text as string : null;
  return { ...metadata, exact, shape, shapeSha256: shape && sha(shape), nameTokensChecked: row.nameTokens.length,
    numberTokensChecked: row.numberTokens.length, leakedNameTokens: row.nameTokens.filter(t => tokens.has(t)).length,
    leakedNumberTokens: row.numberTokens.filter(t => tokens.has(t)).length };
}

interface ModelResponse {
  status: number | null; bytes: number | null; sha256: string | null; decision: UnknownDecision | null;
  state: 'decision' | 'http-error' | 'refused' | 'invalid-response' | 'unreadable' | 'oversized';
}
export function inspectModelResponse(status: number | null, bytes: Buffer | null, row: CaptureCase): ModelResponse {
  const meta = { status, bytes: bytes?.length ?? null, sha256: bytes && bytes.length <= maxBody ? sha(bytes) : null, decision: null };
  if (status === null || !bytes) return { ...meta, state: 'unreadable' };
  if (bytes.length > maxBody) return { ...meta, state: 'oversized' };
  if (status < 200 || status >= 300) return { ...meta, state: 'http-error' };
  try {
    const response = JSON.parse(bytes.toString('utf8'));
    const candidate = response?.candidates?.[0];
    if (response?.promptFeedback?.blockReason || (candidate?.finishReason && candidate.finishReason !== 'STOP' && candidate.finishReason !== 'MAX_TOKENS')) {
      return { ...meta, state: 'refused' };
    }
    const parts: unknown[] = candidate?.content?.parts;
    if (!Array.isArray(parts)) return { ...meta, state: 'invalid-response' };
    const answer = parts.flatMap(part => typeof part === 'object' && part !== null && 'text' in part && typeof part.text === 'string' &&
      !('thought' in part && part.thought) && (!('type' in part) || part.type === 'text') ? [part.text] : []).join('');
    const decision = validateUnknownDecision(JSON.parse(answer), row.shape.split(' ').length);
    return { ...meta, state: 'decision', decision };
  } catch { return { ...meta, state: 'invalid-response' }; }
}

interface ModelPost {
  startedAt: string; finishedAt: string | null; request: ReturnType<typeof inspectModelRequest>; response: ModelResponse;
}
export function assessCase(row: CaptureCase, reply: unknown, posts: ModelPost[], enterprise: (number | null)[], intact: boolean) {
  let sdk: { decision: UnknownDecision; inferenceSource: UnknownOrigin } | null = null;
  if (closedUnknownRecord(reply, ['decision', 'inferenceSource']) && (reply.inferenceSource === 'in_cloud' || reply.inferenceSource === 'on_device')) {
    try { sdk = { decision: validateUnknownDecision(reply.decision, row.shape.split(' ').length), inferenceSource: reply.inferenceSource }; }
    catch { /* Only recognized SDK fields may be persisted. */ }
  }
  let outcome: string;
  if (!intact) outcome = 'transport-mismatch';
  else if (sdk?.inferenceSource === 'on_device') outcome = 'on-device';
  else if (!enterprise.length || enterprise.some(code => code === null || code < 200 || code >= 300)) outcome = 'enterprise-unverified';
  else if (posts.length !== 1) outcome = 'model-post-count';
  else if (!posts[0].request.exact || posts[0].request.leakedNameTokens !== 0 || posts[0].request.leakedNumberTokens !== 0) outcome = 'request-mismatch';
  else if (posts[0].response.state !== 'decision') outcome = posts[0].response.state;
  else if (!sdk) outcome = 'sdk-refused';
  else if (!isDeepStrictEqual(sdk.decision, posts[0].response.decision)) outcome = 'decision-mismatch';
  else outcome = 'cloud-observed';
  return { outcome, sdk };
}

export function summarizeCapture(rows: CaptureCase[], records: readonly { caseId: string; outcome: string; sdk?: { decision: { kind: string } } | null }[]) {
  const observed = rows.filter(row => {
    const found = records.filter(record => record.caseId === row.caseId);
    return found.length === 1 && found[0].outcome === 'cloud-observed' && found[0].sdk;
  });
  const correct = observed.filter(row => records.find(r => r.caseId === row.caseId)!.sdk!.decision.kind === row.expectedKind).length;
  return { required: 20, expected: 25, cloudObserved: observed.length, correct, complete: records.length === 25 && observed.length === 25 };
}

export function captureParentHeaders(target: Target) {
  const peer = new URL(target.companionUrl).origin;
  const headers = companionHeaders(null);
  return { ...headers,
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'none'; frame-src " + peer +
      "; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'",
    'Permissions-Policy': headers['Permissions-Policy'].replace('language-model=()', 'language-model=(self "' + peer + '")') };
}

function privateDirectory(input: string): string {
  const requested = resolve(input);
  const actual = join(realpathSync(dirname(requested)), basename(requested));
  const outside = relative(realpathSync(repo), actual);
  if (!(outside.startsWith('..' + sep) || isAbsolute(outside))) refuse('Use a new private directory outside the repository.');
  for (let ancestor = actual; dirname(ancestor) !== ancestor; ancestor = dirname(ancestor)) {
    const name = basename(ancestor).toLowerCase();
    if ((roles.some(role => role === name) && existsSync(join(dirname(ancestor), 'preparation.json'))) ||
        (['dist', 'dist-unknown'].includes(name) && existsSync(ancestor + '.nginx.conf'))) refuse('Keep capture files outside every static root.');
  }
  if (existsSync(actual) && (lstatSync(actual).isSymbolicLink() || realpathSync(actual) !== actual)) refuse('Private directory must be a real directory.');
  return actual;
}

function captureInputs(env: Env) {
  if (['VITE_APPCHECK_DEBUG_TOKEN', 'FIREBASE_APPCHECK_DEBUG_TOKEN'].some(key => env[key] !== undefined)) refuse('App Check debug mode is forbidden.');
  return unknownReleaseInputs(env);
}

async function compile(target: Target, bindings: Bindings, rows: CaptureCase[]) {
  const [{ build }, { unknownCompanionBuild }] = await Promise.all([import('vite'), import('../vite.unknown.config.ts')]);
  const unusedOutput = join(tmpdir(), 'marra-b2-memory-' + randomUUID());
  const companion = unknownCompanionBuild(target);
  const outputs = await Promise.all([
    build({ configFile: false, root: web, envDir: false, publicDir: false, logLevel: 'silent',
      define: { __B2_TARGET__: JSON.stringify({ parentOrigin: target.parentOrigin, companionUrl: target.companionUrl }),
        __B2_INPUTS__: JSON.stringify(rows.map(({ shape, locale }) => ({ shape, locale }))) },
      build: { write: false, outDir: unusedOutput, target: 'es2022', lib: { entry: join(web, 'scripts/unknown-b2-capture-parent.ts'),
        formats: ['es'], fileName: () => 'assets/capture.js' } } }),
    build({ ...companion, configFile: false, logLevel: 'silent', build: { ...companion.build, outDir: unusedOutput, write: false } }),
  ]);
  const files: Record<Role, Record<string, Buffer>> = { parent: {}, companion: {} };
  const assets: Manifest['assets'] = { parent: {}, companion: {} };
  roles.forEach((role, index) => {
    const build = outputs[index];
    const bundles = Array.isArray(build) ? build : [build];
    if (bundles.length !== 1 || !('output' in bundles[0])) refuse('Unexpected capture build.');
    const result = bundles[0];
    for (const item of result.output) {
      if (!/^(?:index\.html|assets\/[a-zA-Z0-9_-]+\.js)$/.test(item.fileName)) refuse('Unexpected capture asset.');
      files[role][item.fileName] = Buffer.from(item.type === 'chunk' ? item.code : item.source);
    }
  });
  files.parent['index.html'] = Buffer.from('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer">' +
    '<title>Marra private B2 capture</title><iframe title="Unknown alert benchmark" sandbox="allow-scripts allow-same-origin" ' +
    'allow="language-model" referrerpolicy="no-referrer" src="' + target.companionUrl + '"></iframe><script type="module" src="/assets/capture.js"></script></html>');
  for (const role of roles) for (const name of Object.keys(files[role]).sort()) {
    const bytes = files[role][name];
    assets[role][name] = { sha256: sha(bytes), bytes: bytes.length };
  }
  const toolSha256 = sha(JSON.stringify(['capture-unknown-b2.ts', 'unknown-b2-capture-parent.ts'].map(name =>
    [name, sha(readFileSync(join(web, 'scripts', name)))])));
  const manifest: Manifest = { version: 'MARRA-B2-PREPARATION-1', bindings, parentOrigin: target.parentOrigin,
    companionOrigin: new URL(target.companionUrl).origin, toolSha256, assets };
  return { files, manifest };
}

export async function prepareCapture(input: string, env: Env): Promise<Manifest> {
  const { target, bindings } = captureInputs(env);
  const directory = privateDirectory(input);
  if (existsSync(directory)) refuse('Preparation requires a new private directory.');
  const { files, manifest } = await compile(target, bindings, await captureCases(bindings.corpusSha256));
  mkdirSync(directory, { mode: 0o700 });
  for (const role of roles) {
    const root = join(directory, role);
    mkdirSync(join(root, 'assets'), { recursive: true, mode: 0o700 });
    for (const [name, bytes] of Object.entries(files[role])) writeFileSync(join(root, name), bytes, safeWrite);
    writeNginxHeaders(root, role === 'parent' ? captureParentHeaders(target) : companionHeaders(target.parentOrigin), true);
  }
  writeFileSync(join(directory, 'preparation.json'), JSON.stringify(manifest, null, 2) + '\n', safeWrite);
  return manifest;
}

function matchHeaders(get: (name: string) => Promise<string | null>, headers: Record<string, string>): Promise<boolean> {
  return Promise.all(Object.entries(headers).map(async ([name, value]) => await get(name) === value)).then(matches => matches.every(Boolean));
}

async function verifyHosted(files: Record<Role, Record<string, Buffer>>, target: Target): Promise<void> {
  for (const role of roles) for (const [name, bytes] of Object.entries(files[role])) {
    const origin = role === 'parent' ? target.parentOrigin : new URL(target.companionUrl).origin;
    const response = await fetch(origin + (name === 'index.html' ? '/' : '/' + name), {
      redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    const reader = response.body?.getReader();
    if (!reader || response.status !== 200) refuse('Hosted calibration asset unavailable.');
    if (name === 'index.html' && !await matchHeaders(async key => response.headers.get(key),
      role === 'parent' ? captureParentHeaders(target) : companionHeaders(target.parentOrigin))) refuse('Hosted calibration policy mismatch.');
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!Buffer.from(value).equals(bytes.subarray(offset, offset + value.length))) {
        await reader.cancel();
        refuse('Hosted calibration bytes mismatch.');
      }
      offset += value.length;
    }
    if (offset !== bytes.length) refuse('Hosted calibration bytes mismatch.');
  }
}

export async function watchStaticBudgets(client: CDPSession, limits: ReadonlyMap<string, number>, exceeded: () => void) {
  const requests = new Map<string, { bytes: number; limit: number }>();
  function identify(id: string, url: string) {
    const limit = limits.get(url);
    if (limit !== undefined && !requests.has(id)) requests.set(id, { bytes: 0, limit });
  }
  client.on('Network.requestWillBeSent', ({ requestId, request }) => identify(requestId, request.url));
  client.on('Network.responseReceived', ({ requestId, response }) => identify(requestId, response.url));
  client.on('Network.dataReceived', ({ requestId, dataLength }) => {
    const entry = requests.get(requestId);
    if (entry && (entry.bytes += dataLength) > entry.limit) exceeded();
  });
  client.on('Network.loadingFinished', ({ requestId }) => requests.delete(requestId));
  client.on('Network.loadingFailed', ({ requestId }) => requests.delete(requestId));
  await client.send('Network.enable', { maxTotalBufferSize: maxBody, maxResourceBufferSize: maxBody, maxPostDataSize: 0 });
}

async function timingWorld(client: CDPSession, origin: string): Promise<number> {
  const { frameTree } = await client.send('Page.getFrameTree');
  const frame = [frameTree, ...(frameTree.childFrames ?? [])].find(tree => tree.frame.url === origin + '/')?.frame;
  if (!frame) refuse('Calibration frame unavailable.');
  const world = await client.send('Page.createIsolatedWorld', { frameId: frame.id, worldName: 'marra-b2-resource-timing' });
  return world.executionContextId;
}

async function watchModelBodies(client: CDPSession, endpoint: string, row: CaptureCase, pending: Promise<void>[]) {
  const results: { response: ModelResponse; finishedAt: string | null }[] = [];
  const active = new Map<string, { index: number; bytes: number; done(): void }>();
  client.on('Network.requestWillBeSent', ({ requestId, request }) => {
    if (request.method !== 'POST' || request.url !== endpoint) return;
    const index = results.push({ response: inspectModelResponse(null, null, row), finishedAt: null }) - 1;
    pending.push(new Promise<void>(done => active.set(requestId, { index, bytes: 0, done })));
  });
  client.on('Network.responseReceived', ({ requestId, response }) => {
    const entry = active.get(requestId);
    if (entry) results[entry.index].response.status = response.status;
  });
  client.on('Network.dataReceived', ({ requestId, dataLength }) => {
    const entry = active.get(requestId);
    if (entry) entry.bytes += dataLength;
  });
  function finish(requestId: string): void {
    const entry = active.get(requestId);
    if (!entry) return;
    results[entry.index].finishedAt = iso();
    active.delete(requestId);
    entry.done();
  }
  client.on('Network.loadingFailed', ({ requestId }) => finish(requestId));
  client.on('Network.loadingFinished', async ({ requestId }) => {
    const entry = active.get(requestId);
    if (!entry) return;
    const result = results[entry.index];
    try {
      if (entry.bytes > maxBody) result.response = { ...result.response, bytes: entry.bytes, state: 'oversized' };
      else {
        const { body, base64Encoded } = await client.send('Network.getResponseBody', { requestId });
        const encoding = base64Encoded ? 'base64' : 'utf8';
        const size = Buffer.byteLength(body, encoding);
        result.response = size > maxBody ? { ...result.response, bytes: size, state: 'oversized' } :
          inspectModelResponse(result.response.status, Buffer.from(body, encoding), row);
      }
    } catch {
      result.response.state = 'unreadable';
    } finally { finish(requestId); }
  });
  // Chromium bounds the retained entity even with chunked transfer or compression. No Fetch interception is enabled.
  await client.send('Network.enable', { maxTotalBufferSize: 4 * maxBody, maxResourceBufferSize: maxBody, maxPostDataSize: 0 });
  return results;
}

export async function observeCaptureCase(page: Page, target: Target, manifest: Manifest, row: CaptureCase, index: number) {
  const startedAt = iso();
  const modelPosts: ModelPost[] = [];
  const enterprise: (number | null)[] = [];
  const seen = new Set<string>();
  const pending: Promise<void>[] = [];
  const childOrigin = new URL(target.companionUrl).origin;
  const origins = { parent: target.parentOrigin, companion: childOrigin };
  const limits = new Map(roles.flatMap(role => Object.entries(manifest.assets[role]).map(([name, asset]) =>
    [origins[role] + (name === 'index.html' ? '/' : '/' + name), asset.bytes] as const)));
  const context = page.context();
  const clients = new Set<CDPSession>();
  const requested = new Set<string>();
  const assets: { role: Role; name: string; request: Request }[] = [];
  const timing = new Map<Role, { client: CDPSession; world: number }>();
  const project = target.firebase.expectedProjectId;
  const aiPath = '/v1beta/projects/' + project + '/models/' + manifest.bindings.model + ':generateContent';
  const checkPath = '/v1/projects/' + project + '/apps/' + target.firebase.firebaseOptions.appId + ':exchangeRecaptchaEnterpriseToken';
  let armed = false;
  let intact = true;
  let availability = 'unchecked';
  let attemptError: string | null = null;
  let rootClient: CDPSession;
  let childClient: Promise<CDPSession | null> | undefined;
  let staticMismatch = false;
  let closing: Promise<void> | undefined;
  let reply: unknown;
  const track = (job: Promise<void>) => { pending.push(job.catch(() => { intact = false; })); };
  function cancelStatic(): void {
    staticMismatch = true;
    intact = false;
    closing ??= context.close().catch(() => { intact = false; });
  }
  function attachChild(frame: Frame): void {
    if (childClient || frame.url() !== target.companionUrl || frame.parentFrame() !== page.mainFrame()) return;
    childClient = (async () => {
      let client: CDPSession;
      try { client = await context.newCDPSession(frame); }
      catch (error) {
        if (error instanceof Error && error.message.includes('does not have a separate CDP session')) return rootClient;
        throw error;
      }
      clients.add(client);
      await watchStaticBudgets(client, limits, cancelStatic);
      return client;
    })().catch(() => { intact = false; return null; });
  }
  async function verifyLoadedAssets(): Promise<void> {
    for (const { role, name, request } of assets.splice(0)) {
      if (!intact) return;
      const response = await request.response();
      const source = timing.get(role);
      if (!source || !response || response.status() !== 200 || response.fromServiceWorker() || await response.finished() ||
          response.frame().url() !== origins[role] + '/') { intact = false; return; }
      // The iframe's first navigation can cross processes before the child Network session attaches.
      // Native same-origin Resource Timing in an isolated world covers that gap without reading the body.
      const measured = await source.client.send('Runtime.callFunctionOn', { executionContextId: source.world, returnByValue: true,
        functionDeclaration: 'function(url, type) { const entries = performance.getEntriesByName(url, type); return entries.length === 1 ? entries[0].decodedBodySize : null; }',
        arguments: [{ value: request.url() }, { value: name === 'index.html' ? 'navigation' : 'resource' }] });
      const expected = manifest.assets[role][name];
      if (measured.result.value !== expected.bytes) { cancelStatic(); return; }
      if (!intact) return;
      const bytes = await response.body();
      if (bytes.length !== expected.bytes || sha(bytes) !== expected.sha256 ||
          (name === 'index.html' && !await matchHeaders(key => response.headerValue(key),
            role === 'parent' ? captureParentHeaders(target) : companionHeaders(target.parentOrigin)))) { intact = false; return; }
      seen.add(role + '/' + name);
    }
  }
  function observe(request: Request): void {
    const url = new URL(request.url());
    const role = url.origin === target.parentOrigin ? 'parent' : url.origin === childOrigin ? 'companion' : null;
    const method = request.method();
    if (role && (limits.has(url.href) || request.resourceType() === 'document' || request.resourceType() === 'script')) {
      const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (method !== 'GET' || url.search || url.hash || !Object.hasOwn(manifest.assets[role], name) || request.redirectedFrom() ||
          requested.has(url.href) || request.resourceType() !== (name === 'index.html' ? 'document' : 'script')) {
        intact = false; return;
      }
      requested.add(url.href);
      assets.push({ role, name, request });
      return;
    }
    if (url.origin !== 'https://firebasevertexai.googleapis.com' && url.origin !== 'https://content-firebaseappcheck.googleapis.com') {
      // Enterprise owns these challenge endpoints. Never read their content or headers.
      if (method === 'POST' && !(url.origin === 'https://recaptchaenterprise.googleapis.com' ||
          (['https://www.google.com', 'https://recaptcha.google.com'].includes(url.origin) && url.pathname.startsWith('/recaptcha/')))) intact = false;
      return;
    }
    if (method === 'OPTIONS') return;
    if (!armed || method !== 'POST' || request.serviceWorker() || request.redirectedFrom() || url.username || url.password || url.hash) {
      intact = false; return;
    }
    const frame = request.frame();
    if (frame.url() !== target.companionUrl || frame.parentFrame() !== page.mainFrame()) { intact = false; return; }
    if (url.origin === 'https://content-firebaseappcheck.googleapis.com') {
      if (url.pathname !== checkPath || url.searchParams.size !== 1 || url.searchParams.get('key') !== target.firebase.firebaseOptions.apiKey) {
        intact = false; return;
      }
      const position = enterprise.push(null) - 1;
      track((async () => {
        const response = await request.response();
        if (response && !response.fromServiceWorker()) enterprise[position] = response.status();
      })());
      return;
    }
    if (url.pathname !== aiPath || url.search) { intact = false; return; }
    const post: ModelPost = { startedAt: iso(), finishedAt: null, request: inspectModelRequest(request.postDataBuffer(), row),
      response: inspectModelResponse(null, null, row) };
    modelPosts.push(post);
    track((async () => {
      const response = await request.response();
      if (response?.fromServiceWorker()) { intact = false; return; }
      post.response.status = response?.status() ?? null;
    })());
  }
  const listener = (request: Request) => {
    try { observe(request); } catch { intact = false; }
  };
  context.on('request', listener);
  page.on('framenavigated', attachChild);
  async function drain(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([Promise.all(pending), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new CaptureError('Capture transport did not finish.')), 15_000);
      })]);
    } finally { clearTimeout(timer); }
  }
  try {
    rootClient = await context.newCDPSession(page);
    clients.add(rootClient);
    await watchStaticBudgets(rootClient, limits, cancelStatic);
    await page.goto(target.parentOrigin + '/', { waitUntil: 'load', timeout: 30_000 });
    await page.waitForFunction(() => typeof window.marraB2Case === 'function', undefined, { timeout: 5_000 });
    const child = page.frames().find(frame => frame.url() === target.companionUrl && frame.parentFrame() === page.mainFrame());
    if (!child || page.url() !== target.parentOrigin + '/') refuse('Calibration navigation mismatch.');
    attachChild(child);
    const client = await childClient;
    if (!client) refuse('Calibration network observer unavailable.');
    timing.set('parent', { client: rootClient, world: await timingWorld(rootClient, target.parentOrigin) });
    timing.set('companion', { client, world: await timingWorld(client, childOrigin) });
    await verifyLoadedAssets();
    await drain();
    if (!intact || !seen.has('parent/index.html') || !seen.has('parent/assets/capture.js') || !seen.has('companion/index.html')) {
      refuse('Loaded calibration bytes or policy mismatch.');
    }
    const debug = await page.evaluate(() => 'FIREBASE_APPCHECK_DEBUG_TOKEN' in globalThis);
    availability = await child.evaluate(async options => {
      if ('FIREBASE_APPCHECK_DEBUG_TOKEN' in globalThis) return 'debug-enabled';
      const model = (globalThis as typeof globalThis & { LanguageModel?: { availability(input: typeof options): Promise<unknown> } }).LanguageModel;
      if (!model) return 'api-absent';
      const state = await model.availability(options);
      return state === 'unavailable' || state === 'downloadable' || state === 'downloading' || state === 'available' ? state : 'unknown';
    }, TEXT_OPTIONS);
    if (debug || availability === 'debug-enabled') attemptError = 'debug-enabled';
    else if (!['api-absent', 'unavailable', 'downloadable'].includes(availability)) attemptError = 'nano-not-absent';
    else {
      const bodies = await watchModelBodies(client, 'https://firebasevertexai.googleapis.com' + aiPath, row, pending);
      armed = true;
      try { reply = await page.evaluate(i => window.marraB2Case(i), index); }
      catch { /* The real channel rejects cancellations and unusable SDK responses. HTTP evidence is retained below. */ }
      await drain();
      await verifyLoadedAssets();
      if (bodies.length !== modelPosts.length) intact = false;
      for (const [index, post] of modelPosts.entries()) {
        const measured = bodies[index];
        if (!measured || measured.response.status !== post.response.status) { intact = false; continue; }
        post.response = measured.response;
        post.finishedAt = measured.finishedAt;
      }
      if (modelPosts.length && roles.some(role => Object.keys(manifest.assets[role]).some(name => !seen.has(role + '/' + name)))) intact = false;
    }
  } catch { attemptError = 'browser-or-host-error'; }
  finally {
    context.off('request', listener);
    page.off('framenavigated', attachChild);
    await closing;
    if (!closing) for (const client of clients) try { await client.detach(); } catch { intact = false; }
  }
  const judged = assessCase(row, reply, modelPosts, enterprise, intact);
  return { caseId: row.caseId, expectedShapeSha256: row.shapeSha256, startedAt, finishedAt: iso(), availability,
    outcome: staticMismatch ? 'static-size-mismatch' : attemptError ?? judged.outcome, sdk: judged.sdk, enterprise, modelPosts,
    loadedAssets: [...seen].sort() };
}

type Observed = Awaited<ReturnType<typeof observeCaptureCase>>;
type RunRow = Observed | { caseId: string; expectedShapeSha256: string; outcome: 'not-attempted' | 'started'; startedAt: string | null; sdk: null };

async function recordCapture(input: string, env: Env): Promise<boolean> {
  if (env.NODE_TLS_REJECT_UNAUTHORIZED === '0' || env.PWDEBUG || env.NODE_DEBUG || env.DEBUG) refuse('Live recording requires verified TLS and disabled debug logging.');
  const { target, bindings } = captureInputs(env);
  const directory = privateDirectory(input);
  const cases = await captureCases(bindings.corpusSha256);
  const { files, manifest } = await compile(target, bindings, cases);
  const prepared = join(directory, 'preparation.json');
  if (realpathSync(prepared) !== prepared || !isDeepStrictEqual(JSON.parse(readFileSync(prepared, 'utf8')), manifest)) refuse('Preparation no longer matches these inputs.');
  for (const role of roles) for (const [name, bytes] of Object.entries(files[role])) {
    const path = join(directory, role, name);
    if (realpathSync(path) !== path || !readFileSync(path).equals(bytes)) refuse('Private calibration artifact mismatch.');
  }
  const output = join(directory, 'capture-unreviewed.json');
  const records: RunRow[] = cases.map(row => ({ caseId: row.caseId, expectedShapeSha256: row.shapeSha256,
    outcome: 'not-attempted', startedAt: null, sdk: null }));
  const startedAt = iso();
  let finishedAt: string | null = null;
  let failure: string | null = null;
  let browserVersion: string | null = null;
  const snapshot = () => JSON.stringify({ version: 'MARRA-B2-UNREVIEWED-1', review: 'unreviewed', startedAt, finishedAt, failure,
    browserVersion, preparation: manifest, summary: summarizeCapture(cases, records), cases: records }, null, 2) + '\n';
  const checkpoint = () => {
    const temporary = output + '.part';
    writeFileSync(temporary, snapshot(), safeWrite);
    renameSync(temporary, output);
  };
  writeFileSync(output, snapshot(), safeWrite);
  let browser;
  let stageFailure = 'host-preflight-failed';
  try {
    await verifyHosted(files, target);
    stageFailure = 'browser-start-failed';
    const { chromium } = await import('@playwright/test');
    browser = await chromium.launch({ channel: 'chrome', headless: false });
    browserVersion = browser.version();
    stageFailure = 'capture-interrupted';
    for (const [index, row] of cases.entries()) {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        records[index] = { caseId: row.caseId, expectedShapeSha256: row.shapeSha256, outcome: 'started', startedAt: iso(), sdk: null };
        checkpoint();
        const observed = await observeCaptureCase(page, target, manifest, row, index);
        records[index] = observed;
        checkpoint();
        // Stop after a privacy, provenance, configuration or transport failure. Never replay a row.
        if (['transport-mismatch', 'request-mismatch', 'model-post-count', 'enterprise-unverified', 'on-device',
          'debug-enabled', 'nano-not-absent', 'static-size-mismatch', 'browser-or-host-error'].includes(observed.outcome)) { failure = observed.outcome; break; }
      } finally { await context.close(); }
    }
  } catch { failure = stageFailure; }
  finally {
    try { await browser?.close(); }
    finally {
      finishedAt = iso();
      checkpoint();
      writeFileSync(join(directory, 'capture-unreviewed.sha256'), sha(readFileSync(output)) + '\n', safeWrite);
    }
  }
  const result = summarizeCapture(cases, records);
  return !failure && result.complete && result.correct >= result.required;
}

async function main(args: string[]): Promise<void> {
  const [action, directory, flag] = args;
  if (action === 'record' && flag !== '--i-understand-this-is-live') refuse('Recording requires --i-understand-this-is-live.');
  if (action === 'prepare' && directory && args.length === 2) {
    await prepareCapture(directory, process.env);
    console.log('Private calibration roots and preparation manifest written.');
  } else if (action === 'record' && directory && args.length === 3) {
    const complete = await recordCapture(directory, process.env);
    console.log('Private unreviewed capture written.');
    if (!complete) process.exitCode = 1;
  } else refuse('Use prepare <new-private-directory> or record <prepared-directory> --i-understand-this-is-live.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof CaptureError ? error.message : 'Capture failed. Check the private path and production registration settings.');
    process.exitCode = 1;
  });
}


