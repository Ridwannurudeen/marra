import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync, deflateSync, gzipSync, zstdCompressSync } from 'node:zlib';
import { request as http, type Request, type Route } from 'playwright';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cancelCorsDeclaration, consoleCounts, consumeCorsDeclaration, corsCredentials, dispatchJudgeRequest, enterpriseExchange, enterpriseProof, fetchCrossOriginJudgeRequest, fulfillJudgeResponse, judgeOrigins, judgeReportPath, judgeRequestOrigins, mergeCorsDeclaration, newJudgeReport, outsideHost, preparedHosting, providerFailure, rawJudgeRequest, requestDecision, requiresCors } from '../scripts/hosting-judge-policy';

let scratch: string;
beforeEach(() => { scratch = mkdtempSync(join(tmpdir(), 'marra-judge-policy-')); });
afterEach(() => rmSync(scratch, { recursive: true, force: true }));

it('requires distinct canonical origin pairs and defaults to the two demo sites', () => {
  expect(judgeOrigins()).toEqual({ reader: 'http://127.0.0.1:5000', companion: 'http://127.0.0.1:5005', local: true });
  expect(judgeOrigins('https://reader.invalid/', 'https://companion.invalid').local).toBe(false);
  for (const [a, b] of [
    ['https://reader.invalid', undefined], [undefined, 'https://companion.invalid'], ['http://reader.invalid', 'https://companion.invalid'],
    ['https://reader.invalid/?key=unpublished', 'https://companion.invalid'], ['https://name@reader.invalid', 'https://companion.invalid'],
    ['https://reader.invalid', 'https://reader.invalid'], ['https://reader.invalid/path', 'https://companion.invalid'],
  ]) expect(() => judgeOrigins(a, b)).toThrow();
});

it('protects local files and repository paths, including a directory link', () => {
  const repo = join(scratch, 'repo'), out = join(scratch, 'reports');
  mkdirSync(repo); mkdirSync(out);
  const link = join(out, 'indirect');
  symlinkSync(repo, link, 'junction');
  for (const path of [join(repo, 'result.json'), join(link, 'result.json'), join(out, 'google-services.json'), join(out, '.env.local')])
    expect(() => judgeReportPath(path, repo)).toThrow();
  const existing = join(out, 'result.json');
  writeFileSync(existing, 'existing unrelated work');
  expect(() => judgeReportPath(existing, repo)).toThrow();
  expect(judgeReportPath(join(out, 'walk.json'), repo)).toBe(join(out, 'walk.json'));
});

it('keeps reports outside a parent checkout and avoids private filenames before opening them', () => {
  const outer = join(scratch, 'checkout'), nested = join(outer, 'work', 'verification');
  mkdirSync(nested, { recursive: true });
  mkdirSync(join(outer, '.git'));
  expect(() => judgeReportPath(join(outer, 'outside-copy.json'), nested)).toThrow(/outside the repository/);
  expect(() => judgeReportPath(join(scratch, 'session-token.json'), nested)).toThrow(/public-safe/);
});

it('refuses a provided-URL walk until the reviewed build has generated both Hosting targets', () => {
  const base = (target: string) => ({ target, public: 'hosting-unprepared' });
  const prepared = (target: string) => ({ target, public: '.firebase/judge-hosting/' + target + '-' + 'a'.repeat(64),
    headers: [{ regex: '^.*$', headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'" }] }] });
  for (const hosting of [[base('reader'), base('unknown')], [prepared('reader'), base('unknown')], [prepared('reader')], [prepared('reader'), prepared('unknown'), prepared('unknown')]])
    expect(() => preparedHosting({ hosting })).toThrow(/Build the reviewed production pair/);
  const config = { hosting: [prepared('reader'), prepared('unknown')] };
  expect(preparedHosting(config)).toBe(config);
});

it('counts every Firebase and App Check console error independent of its wording', () => {
  expect(consoleCounts('error', '[@firebase/app-check] quota exceeded')).toEqual({ cspConsole: 0, appCheckErrors: 1, firebaseErrors: 1 });
  expect(consoleCounts('warning', 'Firebase initialized')).toEqual({ cspConsole: 0, appCheckErrors: 0, firebaseErrors: 0 });
  expect(consoleCounts('error', 'Loading the image violates the following Content Security Policy directive')).toEqual({ cspConsole: 1, appCheckErrors: 0, firebaseErrors: 0 });
});

it('applies the correct CSP directives to static resources and connections and refuses writes, sign-in and model attempts', () => {
  const origin = 'https://reader.invalid', companion = 'https://companion.invalid';
  const csp = "default-src 'none'; script-src 'self' https://www.google.com/recaptcha/; connect-src https://firestore.googleapis.com https://content-firebaseappcheck.googleapis.com; frame-src https://auth.invalid";
  const decision = (url: string, method: string, kind: string) => requestDecision(url, method, kind, origin, companion, csp);
  expect(decision(origin + '/assets/main.js', 'GET', 'script')).toBe('allow');
  expect(requestDecision(origin + '/icon.svg', 'GET', 'other', origin, companion, "default-src 'none'; img-src 'self'")).toBe('allow');
  expect(requestDecision(origin + '/icon.svg', 'GET', 'fetch', origin, companion, "default-src 'none'; img-src 'self'")).toBe('outsidePolicy');
  expect(decision('https://www.google.com/recaptcha/enterprise.js', 'GET', 'script')).toBe('allow');
  expect(decision('https://www.google.com/recaptcha/enterprise.js', 'GET', 'fetch')).toBe('outsidePolicy');
  expect(decision('https://www.google.com/another.js', 'GET', 'script')).toBe('outsidePolicy');
  expect(decision('https://outside.invalid/path', 'GET', 'xhr')).toBe('outsidePolicy');
  expect(decision('https://firestore.googleapis.com/v1/documents:commit', 'POST', 'xhr')).toBe('writeAttempts');
  expect(decision(origin + '/api', 'POST', 'fetch')).toBe('writeAttempts');
  expect(decision('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword', 'POST', 'xhr')).toBe('signInAttempts');
  expect(decision('https://firebasevertexai.googleapis.com/v1/models/example:generateContent', 'POST', 'fetch')).toBe('modelRequests');
  expect(decision('https://content-firebaseappcheck.googleapis.com/v1/projects/demo/apps/app:exchangeRecaptchaEnterpriseToken', 'POST', 'fetch')).toBe('allow');
});

it('admits only CSP-listed public teacher POST connections from the reader', () => {
  const reader = 'https://reader.invalid', companion = 'https://companion.invalid';
  const model = 'https://firebasevertexai.googleapis.com';
  const endpoint = model + '/v1/models/example:generateContent';
  const csp = "default-src 'none'; connect-src " + model;
  for (const kind of ['fetch', 'xhr']) {
    expect(requestDecision(endpoint, 'POST', kind, reader, companion, csp)).toBe('allow');
    for (const method of ['GET', 'HEAD', 'OPTIONS', 'PUT', 'PATCH', 'DELETE'])
      expect(requestDecision(endpoint, method, kind, reader, companion, csp)).toBe('modelRequests');
  }
  for (const kind of ['script', 'document', 'navigation', 'worker', 'websocket', 'other'])
    expect(requestDecision(endpoint, 'POST', kind, reader, companion, csp)).toBe('modelRequests');
  for (const policy of [null, "default-src 'none'; connect-src 'self'", 'connect-src *', 'connect-src https://*.googleapis.com'])
    expect(requestDecision(endpoint, 'POST', 'fetch', reader, companion, policy)).toBe('modelRequests');
  expect(requestDecision(endpoint, 'POST', 'fetch', companion, companion, csp)).toBe('modelRequests');
  for (const origin of ['https://generativelanguage.googleapis.com', 'https://aiplatform.googleapis.com',
    'https://us-central1-aiplatform.googleapis.com', 'https://firebasevertexai.googleapis.com.invalid',
    'https://child.firebasevertexai.googleapis.com', 'https://firebasevertexai.googleapis.com:8443',
    'http://firebasevertexai.googleapis.com', 'https://unlisted.invalid'])
    expect(requestDecision(origin + '/v1/models/example:generateContent', 'POST', 'fetch', reader, companion,
      csp + ' ' + origin)).toBe('modelRequests');
});

it('checks each external host against the directive for its own resource type', () => {
  const reader = 'https://reader.invalid', gstatic = 'https://www.gstatic.com/recaptcha/releases/fixture/recaptcha__en.js';
  const csp = "default-src 'none'; script-src 'self' https://www.gstatic.com/recaptcha/; style-src 'self'; img-src 'self'; " +
    "connect-src https://service.invalid wss://socket.invalid; frame-src https://recaptcha.google.com/recaptcha/";
  expect(outsideHost(gstatic, 'script', reader, csp)).toBe(false);
  expect(outsideHost(gstatic, 'fetch', reader, csp)).toBe(true);
  expect(outsideHost(gstatic, 'xhr', reader, csp)).toBe(true);
  expect(outsideHost('https://service.invalid/library.js', 'script', reader, csp)).toBe(true);
  expect(outsideHost('https://recaptcha.google.com/recaptcha/enterprise/anchor', 'document', reader, csp)).toBe(false);
  expect(outsideHost('https://service.invalid/frame', 'document', reader, csp)).toBe(true);
  expect(outsideHost('https://service.invalid/status', 'fetch', reader, csp)).toBe(false);
  expect(outsideHost('https://service.invalid:8443/status', 'xhr', reader, csp)).toBe(true);
  expect(outsideHost('wss://socket.invalid/stream', 'websocket', reader, csp)).toBe(false);
  expect(outsideHost('https://unlisted.invalid/beacon', 'other', reader, csp)).toBe(true);
  // Passive resources follow their initiating document's own policy, which requestDecision and Chrome enforce.
  expect(outsideHost('https://www.gstatic.com/recaptcha/releases/fixture/styles.css', 'stylesheet', reader, csp)).toBe(false);
  expect(outsideHost(reader + '/assets/index.js', 'fetch', reader, csp)).toBe(false);
});

it('lets reCAPTCHA Enterprise attestation POSTs and the App Check exchange through while refusing every application write', () => {
  const reader = 'https://reader.invalid', companion = 'https://companion.invalid', frame = 'https://www.google.com';
  const csp = "default-src 'none'; connect-src https://firestore.googleapis.com https://content-firebaseappcheck.googleapis.com https://www.google.com/recaptcha/";
  for (const url of ['https://www.google.com/recaptcha/enterprise/reload?k=fixture', 'https://www.google.com/recaptcha/enterprise/clr?k=fixture',
    'https://recaptcha.google.com/recaptcha/enterprise/reload?k=fixture']) {
    expect(requestDecision(url, 'POST', 'xhr', frame, companion, null)).toBe('allow');
    expect(requestDecision(url, 'POST', 'xhr', reader, companion, csp)).toBe(url.startsWith(frame) ? 'allow' : 'outsidePolicy');
  }
  expect(requestDecision('https://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:exchangeRecaptchaEnterpriseToken', 'POST', 'fetch', reader, companion, csp)).toBe('allow');
  for (const [url, method, owner, policy] of [
    ['https://firestore.googleapis.com/v1/projects/fixture/databases/(default)/documents:commit', 'POST', reader, csp],
    ['https://firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel', 'POST', reader, csp],
    [reader + '/api', 'POST', reader, csp],
    ['https://www.google.com/recaptcha/enterprise/reload', 'PUT', frame, null],
    ['https://www.google.com/recaptcha/api2/reload', 'POST', frame, null],
    ['https://www.google.com/search', 'POST', frame, null],
    ['https://www.google.com.invalid/recaptcha/enterprise/reload', 'POST', frame, null],
    ['https://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:exchangeDebugToken', 'POST', reader, csp],
  ] as const) expect(requestDecision(url, method, 'xhr', owner, companion, policy)).toBe('writeAttempts');
});

it('uses the admitted child policy for worker imports without admitting the same reader connection', () => {
  const reader = 'https://reader.invalid', companion = 'https://companion.invalid';
  const csp = "default-src 'none'; script-src https://www.gstatic.com/recaptcha/; connect-src https://www.google.com/recaptcha/";
  const url = 'https://www.gstatic.com/recaptcha/releases/fixture/recaptcha__en.js';
  expect(outsideHost(url, 'other', reader, null)).toBe(false);
  expect(requestDecision(url, 'GET', 'other', reader, companion, null)).toBe('allow');
  expect(outsideHost(url, 'other', reader, csp)).toBe(true);
  expect(requestDecision(url, 'GET', 'other', reader, companion, csp)).toBe('outsidePolicy');
  expect(outsideHost(url, 'fetch', reader, "default-src 'none'; connect-src 'self'")).toBe(true);
  expect(outsideHost(url.replace('www.gstatic.com', 'www.gstatic.com.invalid'), 'other', reader, csp)).toBe(true);
});

it('uses browser fetch metadata and a consumed declaration rather than Origin or POST as proof of CORS', () => {
  const headers = { origin: 'https://reader.invalid' };
  expect(requiresCors('fetch', 'POST', headers, 'no-cors')).toBe(false);
  expect(requiresCors('fetch', 'POST', {}, 'no-cors')).toBe(false);
  expect(requiresCors('fetch', 'POST', headers, 'cors')).toBe(true);
  expect(requiresCors('fetch', 'POST', { 'sec-fetch-mode': 'cors' }, 'no-cors')).toBe(true);
  expect(requiresCors('fetch', 'POST', { ...headers, 'sec-fetch-mode': 'no-cors' })).toBe(false);
  expect(requiresCors('fetch', 'POST', { ...headers, 'sec-fetch-mode': 'same-origin' }, 'no-cors')).toBe(true);
  expect(requiresCors('xhr', 'POST', {}, 'cors')).toBe(true);
  expect(requiresCors('fetch', 'GET', {})).toBe(true);
  expect(requiresCors('script', 'GET', {})).toBe(false);
  expect(requiresCors('fetch', 'POST', headers)).toBe(true);
  expect(requestDecision('https://reader.invalid/api', 'POST', 'fetch', 'https://reader.invalid', 'https://companion.invalid', null)).toBe('writeAttempts');
});

it('never lets concurrent no-cors declarations erase stronger grants for the same endpoint', () => {
  const cors = { mode: 'cors' as const, credentials: true, unsafeHeaders: ['x-fixture'] };
  const noCors = { mode: 'no-cors' as const, credentials: false, unsafeHeaders: [] };
  expect(mergeCorsDeclaration(undefined, noCors, 'one')).toEqual({ ...noCors, pending: ['one'] });
  for (const [first, second] of [[cors, noCors], [noCors, cors]]) {
    const declarations = new Map([['endpoint', mergeCorsDeclaration(mergeCorsDeclaration(undefined, first, 'one'), second, 'two')]]);
    expect(consumeCorsDeclaration(declarations, 'endpoint')).toMatchObject(cors);
    expect(declarations.get('endpoint')?.pending).toEqual(['two']);
    cancelCorsDeclaration(declarations, 'endpoint', 'one');
    expect(declarations.get('endpoint')?.pending).toEqual(['two']);
    expect(consumeCorsDeclaration(declarations, 'endpoint')).toMatchObject(cors);
    expect(declarations.size).toBe(0);
    expect(consumeCorsDeclaration(declarations, 'endpoint')).toBeUndefined();
  }
});

it.each([
  ['PUT', {}], ['DELETE', {}], ['OPTIONS', {}],
  ['GET', { authorization: 'Bearer fictional' }], ['POST', { 'x-worker': 'fixture' }],
  ['POST', { 'content-type': 'application/json' }], ['POST', { 'content-type': 'text/plain; charset="utf-8"' }],
  ['POST', { 'content-type': 'text/plain\u00a0; charset=utf-8' }],
  ['GET', { accept: 'text/html\n' }], ['GET', { accept: 'a'.repeat(129) }],
  ['GET', { 'accept-language': 'en_US' }], ['GET', { 'content-language': 'en:US' }],
  ['GET', { 'accept-language': 'en\n' }], ['GET', { range: 'bytes=0-1\n' }],
  ['GET', { range: 'bytes=-5' }], ['GET', { range: 'bytes=0-1,3-4' }], ['GET', { range: 'bytes=5-1' }],
  ['GET', { range: 'bytes=9007199254740993-9007199254740992' }],
] as [string, Record<string, string>][])('requires CORS for a forged no-cors declaration with %s %j', (method, headers) => {
  expect(requiresCors('fetch', method, headers, 'no-cors')).toBe(true);
  expect(requiresCors('fetch', method, { ...headers, 'sec-fetch-mode': 'no-cors' }, 'no-cors')).toBe(true);
});

it('never exempts an XHR that consumes a fetch no-cors declaration', () => {
  expect(requiresCors('xhr', 'GET', {}, 'no-cors')).toBe(true);
});

it('admits only simple no-cors shapes, including safe values and browser-generated headers', () => {
  const headers = { accept: 'text/html, */*;q=0.8', 'accept-language': 'en-US,en;q=0.9', 'content-language': 'en',
    'content-type': 'text/plain; charset=utf-8', range: 'bytes=0-5', origin: 'https://reader.invalid',
    'accept-encoding': 'gzip, br', connection: 'keep-alive', 'content-length': '1', cookie: 'fixture=one',
    host: 'provider.invalid', referer: 'https://reader.invalid/', 'user-agent': 'browser', 'sec-ch-ua': 'browser' };
  for (const method of ['GET', 'HEAD', 'POST']) expect(requiresCors('fetch', method, headers, 'no-cors')).toBe(false);
  for (const type of ['application/x-www-form-urlencoded', 'multipart/form-data; boundary=fixture', 'text/plain ; charset=utf-8'])
    expect(requiresCors('fetch', 'POST', { 'content-type': type }, 'no-cors')).toBe(false);
  expect(requiresCors('fetch', 'GET', { range: 'bytes=5-' }, 'no-cors')).toBe(false);
});

it('requires preflight and grants when a worker-shaped CORS request consumes a pending page no-cors declaration', async () => {
  let forwarded = 0, fulfilled = 0, aborted = 0;
  const origin = createServer((_, res) => { forwarded++; res.writeHead(204); res.end(); });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  try {
    const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/fixture';
    const declarations = new Map([[url, mergeCorsDeclaration(undefined, { mode: 'no-cors', credentials: false, unsafeHeaders: [] }, 'page')]]);
    const declared = consumeCorsDeclaration(declarations, url);
    const headers = { origin: 'https://reader.invalid', 'x-worker': 'fixture' };
    const cors = requiresCors('fetch', 'POST', headers, declared?.mode) ?
      { url, origin: headers.origin, method: 'POST', credentials: false, unsafeHeaders: ['x-worker'] } : undefined;
    const response = { status: () => 200, url: () => url, headers: () => ({}), dispose: async () => {} };
    const result = await dispatchJudgeRequest({ fetch: async () => { forwarded++; return response; },
      fulfill: async () => { fulfilled++; }, abort: async () => { aborted++; } }, false, cors);
    expect(result).toBe('corsFailures');
    expect(forwarded).toBe(1);
    expect(fulfilled).toBe(0);
    expect(aborted).toBe(1);
    expect(declarations.size).toBe(0);
  } finally {
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('prevents synthesized CORS grants only for responses passed under a no-cors declaration', async () => {
  const grants: Record<string, string>[] = [{}, { 'access-control-allow-credentials': 'true' }, { 'access-control-allow-origin': '*' },
    { 'access-control-allow-origin': 'https://reader.invalid', 'access-control-allow-credentials': 'true' }];
  for (const original of grants) {
    const response = { raw: true as const, status: () => 200, url: () => 'https://provider.invalid',
      headers: (): Record<string, string> => ({ ...original }), body: async () => Buffer.from('fixture'), dispose: async () => {} };
    for (const noCors of [true, false]) {
      const route: Pick<Route, 'fulfill'> = { fulfill: async options => {
        expect(options!.headers).toEqual(noCors ? { 'access-control-allow-origin': '', 'access-control-allow-credentials': '', ...original } : original);
      } };
      await fulfillJudgeResponse(route, response, noCors);
    }
  }
});

it('cancels an unsent no-cors declaration without exempting a later undeclared CORS request', () => {
  const noCors = { mode: 'no-cors' as const, credentials: false, unsafeHeaders: [] };
  const declarations = new Map([['endpoint', mergeCorsDeclaration(undefined, noCors, 'aborted')]]);
  cancelCorsDeclaration(declarations, 'endpoint', 'aborted');
  expect(declarations.size).toBe(0);
  expect(requiresCors('fetch', 'POST', {}, consumeCorsDeclaration(declarations, 'endpoint')?.mode)).toBe(true);
});

it('consumes a no-cors declaration once and requires CORS for the next undeclared request to the same endpoint', async () => {
  const received: string[] = [];
  const origin = createServer((req, res) => { received.push(req.method + ' ' + req.headers.origin); res.end('opaque attestation'); });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  const client = await http.newContext();
  const headers = { origin: 'https://reader.invalid' };
  const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/recaptcha/enterprise/clr';
  const key = headers.origin + ' POST ' + url;
  const declarations = new Map([[key, mergeCorsDeclaration(undefined, { mode: 'no-cors', credentials: false, unsafeHeaders: [] }, 'one')]]);
  let fulfilled = 0, aborted = 0;
  const route: Pick<Route, 'fetch' | 'abort' | 'fulfill'> = {
    fetch: options => client.fetch(url, { ...options, method: 'POST', headers }),
    fulfill: async () => { fulfilled++; }, abort: async () => { aborted++; },
  };
  try {
    // Local intercepted requests can lack Sec-Fetch-Mode even in allHeaders().
    for (const attempt of [0, 1]) {
      const declared = consumeCorsDeclaration(declarations, key);
      const cors = requiresCors('fetch', 'POST', headers, declared?.mode) ? { url, origin: headers.origin, method: 'POST', credentials: false, unsafeHeaders: [] } : undefined;
      expect(await dispatchJudgeRequest(route, false, cors)).toBe(attempt ? 'corsFailures' : undefined);
    }
    expect(declarations.size).toBe(0);
    expect(received).toEqual(['POST https://reader.invalid', 'OPTIONS https://reader.invalid']);
    expect(fulfilled).toBe(1);
    expect(aborted).toBe(1);
    expect(await dispatchJudgeRequest(route, true)).toBe('offlineNetworkAttempts');
    expect(received).toHaveLength(2);
  } finally {
    await client.dispose();
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('preserves a binary request with no Content-Type and retains genuine provider failures', async () => {
  const body = Buffer.from([0, 255, 1, 128]);
  const received: { type: string | undefined; mode: string | string[] | undefined; body: Buffer }[] = [];
  const origin = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    received.push({ type: req.headers['content-type'], mode: req.headers['sec-fetch-mode'], body: Buffer.concat(chunks) });
    res.writeHead(400, { 'Set-Cookie': ['fixture=one', 'fixture2=two'] }); res.end('rejected');
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  try {
    const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/attestation';
    const response = await rawJudgeRequest(url, 'POST', { 'sec-fetch-mode': 'no-cors' }, body);
    expect(received).toEqual([{ type: undefined, mode: 'no-cors', body }]);
    expect(response.status()).toBe(400);
    expect(response.url()).toBe(url);
    expect(response.headers()['set-cookie']).toBe('fixture=one\nfixture2=two');
    expect(await response.body()).toEqual(Buffer.from('rejected'));
    expect(providerFailure('https://www.google.com/recaptcha/enterprise/clr', response.status())).toBe('appCheckErrors');
    await response.dispose();
  } finally {
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('decodes raw upstream bodies before fulfilling intercepted responses', async () => {
  const body = Buffer.from('fictional attestation response');
  const encodings = { gzip: gzipSync(body), deflate: deflateSync(body), br: brotliCompressSync(body), zstd: zstdCompressSync(body),
    'gzip, br': brotliCompressSync(gzipSync(body)), unsupported: Buffer.from('unknown encoding'), bad: Buffer.from('invalid gzip') };
  const origin = createServer((req, res) => {
    const encoding = decodeURIComponent(req.url!.slice(1)) as keyof typeof encodings;
    res.writeHead(200, { 'Content-Encoding': encoding === 'bad' ? 'gzip' : encoding }); res.end(encodings[encoding]);
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  try {
    for (const encoding of Object.keys(encodings)) {
      const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/' + encoding;
      const response = await rawJudgeRequest(url, 'POST', {}, Buffer.from('fixture'));
      if (encoding === 'bad' || encoding === 'unsupported') {
        let fulfilled = 0, aborted = 0;
        const route = { fulfill: async () => { fulfilled++; } };
        expect(await dispatchJudgeRequest({ fetch: async () => response, fulfill: ({ response }) => fulfillJudgeResponse(route, response), abort: async () => { aborted++; } }, false)).toBe('transportErrors');
        expect(fulfilled).toBe(0);
        expect(aborted).toBe(1);
      } else expect(await response.body()).toEqual(body);
      await response.dispose();
    }
  } finally {
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('fulfils decoded raw and API responses without encoded-body headers', async () => {
  const body = Buffer.from('fictional attestation response');
  const encoded = { gzip: gzipSync(body), zstd: zstdCompressSync(body), 'gzip, br': brotliCompressSync(gzipSync(body)) };
  const origin = createServer((req, res) => {
    const encoding = decodeURIComponent(req.url!.slice(1)) as keyof typeof encoded;
    res.writeHead(200, { 'Content-Encoding': encoding, 'Content-Length': encoded[encoding].length, 'Content-Type': 'text/plain', 'Set-Cookie': 'fixture=one' });
    res.end(encoded[encoding]);
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  const client = await http.newContext();
  let fulfilled = 0;
  try {
    for (const encoding of Object.keys(encoded)) for (const raw of [true, false]) {
      const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/' + encoding;
      const response = raw ? await rawJudgeRequest(url, 'POST', {}, Buffer.from('fixture')) : await client.get(url);
      const route: Pick<Route, 'fulfill'> = { fulfill: async options => {
        const headers = options!.headers ?? options!.response!.headers();
        expect(headers['content-encoding']).toBeUndefined();
        expect(headers['content-length']).toBeUndefined();
        expect(headers['content-type']).toBe('text/plain');
        expect(headers['set-cookie']).toBe('fixture=one');
        expect(options!.status ?? options!.response!.status()).toBe(200);
        expect(options!.body ?? await options!.response!.body()).toEqual(body);
        fulfilled++;
      } };
      expect(await dispatchJudgeRequest({ fetch: async () => response, fulfill: ({ response }) => fulfillJudgeResponse(route, response), abort: async () => {} }, false)).toBeUndefined();
    }
    expect(fulfilled).toBe(6);
  } finally {
    await client.dispose();
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('fulfils encoded bodyless HEAD and 204 responses without attempting decompression', async () => {
  const origin = createServer((req, res) => {
    res.writeHead(req.method === 'HEAD' ? 200 : 204, { 'Content-Encoding': req.method === 'HEAD' ? 'zstd' : 'gzip', 'Content-Length': req.method === 'HEAD' ? 25 : 0 });
    res.end();
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  const client = await http.newContext();
  const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/fixture';
  let fulfilled = 0;
  try {
    for (const response of [await client.head(url), await rawJudgeRequest(url, 'POST', {}, Buffer.from('fixture'))]) {
      const route: Pick<Route, 'fulfill'> = { fulfill: async options => {
        expect(options!.body).toEqual(Buffer.alloc(0));
        expect(options!.headers!['content-encoding']).toBeUndefined();
        expect(options!.headers!['content-length']).toBeUndefined();
        fulfilled++;
      } };
      expect(await dispatchJudgeRequest({ fetch: async () => response, fulfill: ({ response }) => fulfillJudgeResponse(route, response), abort: async () => {} }, false)).toBeUndefined();
    }
    expect(fulfilled).toBe(2);
  } finally {
    await client.dispose();
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('selects raw transport only for a captured body without Content-Type and strips uncredentialed cookies', async () => {
  const body = Buffer.from([0, 255, 1, 128]);
  const received: { type: string | undefined; cookie: string | undefined; body: Buffer }[] = [];
  const origin = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    received.push({ type: req.headers['content-type'], cookie: req.headers.cookie, body: Buffer.concat(chunks) });
    res.end('fixture');
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  const client = await http.newContext();
  const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/fixture';
  const options = { maxRedirects: 0, maxRetries: 0, timeout: 12_000 };
  let clients = 0;
  try {
    for (const typed of [false, true]) for (const credentials of [false, true, undefined]) {
      const headers: Record<string, string> = { cookie: 'fixture=one', ...(typed ? { 'content-type': 'text/plain' } : {}) };
      const req = { url: () => url, method: () => 'POST', headers: () => headers, postDataBuffer: () => body } as unknown as Request;
      const cors = credentials === undefined ? undefined : { url, origin: 'https://reader.invalid', method: 'POST', credentials, unsafeHeaders: [] };
      const response = await fetchCrossOriginJudgeRequest(req, headers, async () => { clients++; return client; }, options, cors);
      expect('raw' in response).toBe(!typed);
      expect(received.at(-1)).toEqual({ type: typed ? 'text/plain' : undefined, cookie: credentials === false ? undefined : 'fixture=one', body });
      expect(headers.cookie).toBe('fixture=one');
      await response.dispose();
    }
    expect(clients).toBe(3);
    const empty = { url: () => url, method: () => 'GET', headers: () => ({}), postDataBuffer: () => null } as unknown as Request;
    const response = await fetchCrossOriginJudgeRequest(empty, {}, async () => { clients++; return client; }, options);
    expect('raw' in response).toBe(false);
    expect(received.at(-1)).toEqual({ type: undefined, cookie: undefined, body: Buffer.alloc(0) });
    expect(clients).toBe(4);
    await response.dispose();
  } finally {
    await client.dispose();
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('derives CORS credentials from the declared mode or the cookies the request actually carries, never by default', () => {
  expect(corsCredentials(undefined, {})).toBe(false);
  expect(corsCredentials(undefined, { authorization: 'Bearer fictional' })).toBe(false);
  expect(corsCredentials(undefined, { cookie: 'fixture=one' })).toBe(true);
  expect(corsCredentials(true, {})).toBe(true);
  expect(corsCredentials(false, { cookie: 'fixture=one' })).toBe(true);
  expect(corsCredentials(false, {})).toBe(false);
});

it('classifies 4xx and 5xx responses from App Check, reCAPTCHA and Firebase endpoints as walk failures', () => {
  const exchange = 'https://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:exchangeRecaptchaEnterpriseToken';
  expect(providerFailure(exchange, 403)).toBe('appCheckErrors');
  expect(providerFailure(exchange, 503)).toBe('appCheckErrors');
  expect(providerFailure(exchange, 200)).toBeUndefined();
  expect(providerFailure(exchange, 304)).toBeUndefined();
  for (const url of ['https://www.google.com/recaptcha/enterprise/reload?k=fixture', 'https://recaptcha.google.com/recaptcha/enterprise/anchor',
    'https://www.gstatic.com/recaptcha/releases/fixture/recaptcha__en.js', 'https://recaptchaenterprise.googleapis.com/v1/fixture'])
    expect(providerFailure(url, 400)).toBe('appCheckErrors');
  for (const url of ['https://firestore.googleapis.com/v1/projects/fixture/databases', 'https://identitytoolkit.googleapis.com/v1/accounts:lookup',
    'https://securetoken.googleapis.com/v1/token', 'https://firebaseinstallations.googleapis.com/v1/projects/fixture', 'https://fixture.firebaseapp.com/__/auth/iframe'])
    expect(providerFailure(url, 500)).toBe('firebaseErrors');
  expect(providerFailure('https://www.google.com/search', 404)).toBeUndefined();
  expect(providerFailure('https://unrelated.invalid/', 500)).toBeUndefined();
});

it('counts a 403 from the App Check exchange as a failure even when its response lacks CORS grants', async () => {
  const exchange = 'https://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:exchangeRecaptchaEnterpriseToken';
  const outcomes: string[] = [];
  for (const allowOrigin of ['https://reader.invalid', undefined]) {
    const upstream = { status: () => 403, url: () => exchange, headers: () => allowOrigin ? { 'access-control-allow-origin': allowOrigin } : {}, dispose: async () => {} };
    const route = {
      fetch: async () => upstream, fulfill: async () => { outcomes.push('fulfilled'); }, abort: async () => { outcomes.push('aborted'); },
    } as unknown as Pick<Route, 'fetch' | 'abort' | 'fulfill'>;
    expect(await dispatchJudgeRequest(route, false, { url: exchange, origin: 'https://reader.invalid', method: 'GET', credentials: false, unsafeHeaders: [] }))
      .toBe('appCheckErrors');
  }
  expect(outcomes).toEqual(['fulfilled', 'aborted']);
});

it('counts only a delivered 2xx Enterprise exchange that the reader itself initiated', () => {
  const reader = 'https://reader.invalid', app = 'https://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:';
  const exchange = app + 'exchangeRecaptchaEnterpriseToken?key=fixture';
  expect(enterpriseExchange(exchange, 'POST', 200, reader, reader)).toBe(true);
  expect(enterpriseExchange(exchange.replace('/v1/', '/v1beta/'), 'POST', 204, reader, reader)).toBe(true);
  for (const status of [199, 304, 400, 403, 429, 500, 503]) expect(enterpriseExchange(exchange, 'POST', status, reader, reader)).toBe(false);
  for (const url of [app + 'exchangeDebugToken', app + 'exchangeRecaptchaV3Token', app + 'exchangeRecaptchaEnterpriseTokenSuffix',
    app + 'exchangeRecaptchaEnterpriseToken/extra', 'https://content-firebaseappcheck.googleapis.com.invalid/v1/projects/fixture/apps/1:1:web:1:exchangeRecaptchaEnterpriseToken',
    'http://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:exchangeRecaptchaEnterpriseToken',
    'https://www.google.com/recaptcha/enterprise/reload?k=fixture'])
    expect(enterpriseExchange(url, 'POST', 200, reader, reader)).toBe(false);
  expect(enterpriseExchange(exchange, 'GET', 200, reader, reader)).toBe(false);
  for (const initiator of ['https://companion.invalid', 'https://www.google.com', 'https://reader.invalid.example'])
    expect(enterpriseExchange(exchange, 'POST', 200, initiator, reader)).toBe(false);
});

it('reports the exchange counter outside the zero-diagnostic counts', () => {
  const report = newJudgeReport({ reader: 'https://reader.invalid', companion: 'https://companion.invalid', local: false });
  expect(report.appCheck.enterpriseExchanges).toBe(0);
  expect(Object.keys(report.counts)).not.toContain('enterpriseExchanges');
});

it('requires an Enterprise exchange for a provided-URL walk and not for the local demo walk', () => {
  expect(enterpriseProof(false, 0)).toBe(false);
  expect(enterpriseProof(false, 1)).toBe(true);
  expect(enterpriseProof(true, 0)).toBe(true);
  expect(enterpriseProof(true, 2)).toBe(true);
});

it('fulfils a 2xx exchange only with genuine CORS grants, so an aborted one cannot count', async () => {
  const exchange = 'https://content-firebaseappcheck.googleapis.com/v1/projects/fixture/apps/1:1:web:1:exchangeRecaptchaEnterpriseToken';
  const results: (string | undefined)[] = [];
  for (const allowOrigin of ['https://reader.invalid', undefined]) {
    const upstream = { status: () => 200, url: () => exchange, headers: () => allowOrigin ? { 'access-control-allow-origin': allowOrigin } : {}, dispose: async () => {} };
    const route = { fetch: async () => upstream, fulfill: async () => {}, abort: async () => {} } as unknown as Pick<Route, 'fetch' | 'abort' | 'fulfill'>;
    results.push(await dispatchJudgeRequest(route, false, { url: exchange, origin: 'https://reader.invalid', method: 'GET', credentials: false, unsafeHeaders: [] }));
  }
  expect(results).toEqual([undefined, 'corsFailures']);
});

it('checks iframe navigations against frame-src and bounds top-level navigations to the two sites', () => {
  const reader = 'https://reader.invalid', companion = 'https://companion.invalid', provider = 'https://provider.invalid';
  const csp = "default-src 'none'; frame-src https://provider.invalid; connect-src https://provider.invalid";
  expect(requestDecision(companion + '/', 'GET', 'document', reader, companion, csp)).toBe('outsidePolicy');
  expect(requestDecision(reader + '/', 'GET', 'document', reader, companion, csp)).toBe('outsidePolicy');
  expect(requestDecision(provider + '/', 'GET', 'document', reader, companion, csp)).toBe('allow');
  expect(requestDecision(reader + '/teacher', 'GET', 'navigation', reader, companion, csp)).toBe('allow');
  expect(requestDecision(companion + '/', 'GET', 'navigation', reader, companion, csp)).toBe('allow');
  expect(requestDecision(provider + '/', 'GET', 'navigation', reader, companion, csp)).toBe('outsidePolicy');
});

it('separates the initiating document from its nearest judged ancestor, including navigation and worker requests', () => {
  const reader = 'https://reader.invalid', companion = 'https://companion.invalid', child = 'https://provider.invalid';
  const target = child + '/facts.json';
  const origin = (frames: string[], nav = false, worker?: string) => judgeRequestOrigins(target, worker, nav, frames, reader, companion);
  expect(origin([child + '/frame', reader + '/teacher'])).toEqual({ initiator: child, owner: reader, top: false });
  expect(origin(['about:blank', reader + '/teacher'], true)).toEqual({ initiator: reader, owner: reader, top: false });
  expect(origin(['about:blank', child + '/frame', companion + '/'], true)).toEqual({ initiator: child, owner: companion, top: false });
  expect(origin([], false, reader + '/sw.js')).toEqual({ initiator: reader, owner: reader, top: false });
  expect(origin([], false, child + '/sw.js')).toBeUndefined();
  expect(origin([])).toBeUndefined();
  expect(origin(['about:blank', reader + '/'])).toBeUndefined();
  expect(origin([child + '/frame'])).toBeUndefined();
});

it('lets Chrome enforce an admitted child document policy and retains read-only and host checks', () => {
  const reader = 'https://reader.invalid', companion = 'https://companion.invalid', child = 'https://provider.invalid';
  const readerPolicy = "default-src 'none'; style-src 'self'; frame-src https://provider.invalid; connect-src https://provider.invalid";
  expect(requestDecision(child + '/style.css', 'GET', 'stylesheet', reader, companion, readerPolicy)).toBe('outsidePolicy');
  expect(requestDecision(child + '/style.css', 'GET', 'stylesheet', child, companion, null)).toBe('allow');
  expect(requestDecision(child + '/facts.json', 'GET', 'fetch', child, companion, null)).toBe('allow');
  expect(requestDecision(child + '/synthetic-write', 'POST', 'fetch', child, companion, null)).toBe('writeAttempts');
  expect(requestDecision(child + '/accounts:signInWithPassword', 'GET', 'fetch', child, companion, null)).toBe('signInAttempts');
  expect(requestDecision(child + '/:generateContent', 'GET', 'fetch', child, companion, null)).toBe('modelRequests');
  expect(outsideHost('https://unlisted.invalid/read', 'fetch', reader, readerPolicy)).toBe(true);
});

it('stops redirects before forwarding the request body or exposing Location, and dispatches no offline traffic', async () => {
  const received: string[] = [];
  const origin = createServer((req, res) => {
    received.push(req.method + ' ' + req.url);
    if (req.url === '/first') res.writeHead(307, { Location: '/second' });
    res.end();
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  const client = await http.newContext();
  let fulfilled = 0, aborted = 0;
  try {
    const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + '/first';
    const route: Pick<Route, 'fetch' | 'abort' | 'fulfill'> = {
      fetch: options => client.fetch(url, { ...options, method: 'POST', data: 'fictional attestation' }),
      fulfill: async () => { fulfilled++; },
      abort: async () => { aborted++; },
    };
    expect(await dispatchJudgeRequest(route, false)).toBe('blockedRedirects');
    expect(await dispatchJudgeRequest(route, true)).toBe('offlineNetworkAttempts');
    expect(received).toEqual(['POST /first']);
    expect(fulfilled).toBe(0);
    expect(aborted).toBe(2);
  } finally {
    await client.dispose();
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});

it('checks the real preflight and actual CORS response before fulfilling a cross-origin request', async () => {
  const received: string[] = [];
  const allowed = 'http://127.0.0.1:40001';
  const origin = createServer((req, res) => {
    received.push(req.method + ' ' + req.url);
    if (req.url !== '/missing' && req.url !== '/deny') {
      if (req.url === '/wildcard' && req.method === 'POST') res.setHeader('Set-Cookie', ['fixture-one=one', 'fixture-two=two']);
      res.setHeader('Access-Control-Allow-Origin', req.url === '/wildcard' ? '*' : allowed);
      if (req.url !== '/no-credentials') res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', req.url === '/wrong-method' ? 'GET' : 'GET, POST');
      res.setHeader('Access-Control-Allow-Headers', req.url === '/wrong-header' ? 'content-type' : 'content-type, x-firebase-client');
    }
    if (req.method === 'OPTIONS') {
      expect(req.headers.origin).toBe(allowed);
      expect(req.headers['access-control-request-method']).toBe('POST');
      expect(req.headers['access-control-request-headers']).toBe('content-type, x-firebase-client');
      expect(req.headers.cookie).toBeUndefined();
      expect(req.headers['x-firebase-client']).toBeUndefined();
      res.writeHead(req.url === '/deny' ? 403 : 204);
    }
    res.end('fictional');
  });
  await new Promise<void>(done => origin.listen(0, '127.0.0.1', done));
  const client = await http.newContext();
  let fulfilled = 0, aborted = 0;
  try {
    async function dispatch(path: string, method: string, credentials: boolean) {
      const url = 'http://127.0.0.1:' + (origin.address() as AddressInfo).port + path;
      const route: Pick<Route, 'fetch' | 'abort' | 'fulfill'> = {
        fetch: options => client.fetch(url, { ...options, method, headers: { origin: allowed } }),
        abort: async () => { aborted++; },
        fulfill: async () => { fulfilled++; },
      };
      return dispatchJudgeRequest(route, false, { url, origin: allowed, method, credentials, unsafeHeaders: method === 'POST' ? ['content-type', 'x-firebase-client'] : [] });
    }
    expect(await dispatch('/missing', 'GET', false)).toBe('corsFailures');
    for (const path of ['/deny', '/wrong-method', '/wrong-header', '/no-credentials', '/wildcard'])
      expect(await dispatch(path, 'POST', true)).toBe('corsFailures');
    expect(fulfilled).toBe(0);
    expect(aborted).toBe(6);
    expect(received.filter(value => value.startsWith('POST '))).toEqual([]);
    expect(await dispatch('/allowed', 'POST', true)).toBeUndefined();
    expect(await dispatch('/wildcard', 'POST', false)).toBeUndefined();
    // An uninstrumented request that carries no cookie is uncredentialed, so a wildcard grant satisfies it.
    expect(await dispatch('/wildcard', 'GET', corsCredentials(undefined, {}))).toBeUndefined();
    expect(received.filter(value => value.startsWith('POST '))).toEqual(['POST /allowed', 'POST /wildcard']);
    expect(fulfilled).toBe(3);
  } finally {
    await client.dispose();
    await new Promise<void>(done => { origin.close(() => done()); origin.closeAllConnections(); });
  }
});
