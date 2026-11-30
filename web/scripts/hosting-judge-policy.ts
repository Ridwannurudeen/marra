import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { brotliDecompressSync, gunzipSync, inflateSync, zstdDecompressSync } from 'node:zlib';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { APIRequestContext, APIResponse, Request, Route } from 'playwright';

export function judgeOrigins(base?: string, peer?: string) {
  if (base === undefined && peer === undefined)
    return { reader: 'http://127.0.0.1:5000', companion: 'http://127.0.0.1:5005', local: true };
  function origin(value?: string) {
    if (!value || !URL.canParse(value)) throw new Error('Supply both judge origins');
    const url = new URL(value);
    if ((value !== url.origin && value !== url.origin + '/') ||
        (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))))
      throw new Error('Judge URLs must be bare HTTPS origins or loopback HTTP origins');
    return url.origin;
  }
  const reader = origin(base), companion = origin(peer);
  if (reader === companion) throw new Error('The companion needs a separate origin');
  return { reader, companion, local: false };
}

export const reportVersion = 'marra-hosted-judge-1';

export function judgeReportPath(value: string | undefined, repository: string): string {
  const path = resolve(value ?? join(tmpdir(), 'marra-judge-' + randomUUID() + '.json'));
  if (!path.toLowerCase().endsWith('.json') || path.split(/[\\/]/).some(name => /^\.env|^google-services\.json$|(?:^|[._-])(?:credentials?|secrets?|tokens?|keystore|private[-_]?key)(?:$|[._-])/i.test(name)))
    throw new Error('Choose a public-safe JSON report filename');
  const roots = [realpathSync(repository)];
  for (let parent = dirname(roots[0]); parent !== dirname(parent); parent = dirname(parent))
    if (existsSync(join(parent, '.git'))) roots.push(parent);
  const inside = (candidate: string) => roots.some(root => {
    const remainder = relative(root, candidate);
    return !isAbsolute(remainder) && remainder !== '..' && !remainder.startsWith('..' + sep);
  });
  let ancestor = dirname(path);
  while (!existsSync(ancestor)) ancestor = dirname(ancestor);
  const target = resolve(realpathSync(ancestor), relative(ancestor, path));
  if (inside(path) || inside(target)) throw new Error('JUDGE_REPORT must be outside the repository');
  const prior = lstatSync(target, { throwIfNoEntry: false });
  if (prior) {
    if (!prior.isFile() || prior.size > 64 * 1024) throw new Error('Choose a dedicated report file');
    let version;
    try { version = JSON.parse(readFileSync(target, 'utf8')).version; } catch { throw new Error('Choose a dedicated report file'); }
    if (version !== reportVersion) throw new Error('Choose a dedicated judge report file');
  }
  mkdirSync(dirname(target), { recursive: true });
  return target;
}

const stepIds = ['hosting', 'cold-start', 'service-worker', 'offline-practice', 'offline-reload', 'desk', 'unknown-preview', 'clear-local-data', 'network'] as const;
export type StepId = typeof stepIds[number];
export function newJudgeReport(origins: ReturnType<typeof judgeOrigins>) {
  return {
    version: reportVersion, utc: new Date().toISOString(), finishedUtc: null as string | null,
    mode: origins.local ? 'local-emulators' : 'provided-urls-read-only', baseUrl: origins.reader, companionUrl: origins.companion,
    buildSha256: null as string | null, buildHashSource: 'served reader /sw.js', companionHtmlSha256: null as string | null,
    result: 'incomplete' as 'incomplete' | 'pass' | 'fail',
    steps: stepIds.map(id => ({ id, result: 'not-run' as 'not-run' | 'pass' | 'fail' })),
    counts: { cspEvents: 0, cspConsole: 0, appCheckErrors: 0, firebaseErrors: 0, failedSameOrigin: 0, outsidePolicy: 0,
      outsideConnectHosts: 0, blockedRedirects: 0, offlineNetworkAttempts: 0, transportErrors: 0, corsFailures: 0,
      writeAttempts: 0, signInAttempts: 0, modelRequests: 0, nativeModelAttempts: 0, pageErrors: 0, monitorErrors: 0, nonLocalSpeech: 0 },
    speech: { evidence: 'native local SpeechSynthesis start and end events', started: 0, ended: 0, errors: 0, practiceAmountCompleted: false },
    appCheck: { evidence: 'delivered 2xx responses to reader-initiated App Check exchangeRecaptchaEnterpriseToken requests', enterpriseExchanges: 0 },
  };
}
export type JudgeReport = ReturnType<typeof newJudgeReport>;

export function consoleCounts(type: string, message: string) {
  const failure = type === 'error' || (['warning', 'warn'].includes(type) && /\berror|fail|reject|invalid/i.test(message));
  return {
    cspConsole: Number(/(?:violat(?:es|ion|ed)|refused|blocked).*(?:content security policy|CSP directive)|content security policy.*(?:violat|blocked)/i.test(message)),
    appCheckErrors: Number(failure && /app[ -]?check/i.test(message)),
    firebaseErrors: Number(failure && /\bFirebase(?:Error)?\b|@firebase\//i.test(message)),
  };
}

export function saveJudgeReport(path: string, report: JudgeReport) {
  const temporary = join(dirname(path), '.' + basename(path) + '-' + randomUUID());
  writeFileSync(temporary, JSON.stringify(report, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  renameSync(temporary, path);
}

function matchesSource(source: string, url: URL, origin: string): boolean {
  if (source === "'self'") return url.origin === origin;
  if (source === 'blob:' || source === 'data:') return url.protocol === source;
  if (!/^https?:\/\//.test(source)) return false;
  const allowed = new URL(source);
  return url.origin === allowed.origin && (allowed.pathname === '/' ||
    (allowed.pathname.endsWith('/') ? url.pathname.startsWith(allowed.pathname) : url.pathname === allowed.pathname));
}

function sources(csp: string, name: string): string[] {
  const directives = new Map(csp.split(';').map(part => {
    const [directive, ...values] = part.trim().split(/\s+/); return [directive, values];
  }));
  return directives.get(name) ?? directives.get('default-src') ?? [];
}

// requestDecision judges passive resources for judged documents; Chrome enforces an admitted child's own policy for them.
const passiveKinds = ['stylesheet', 'image', 'font', 'media', 'texttrack', 'manifest'];

export function outsideHost(raw: string, kind: string, owner: string, csp: string | null): boolean {
  const url = new URL(raw);
  if (csp === null || passiveKinds.includes(kind) || !url.hostname || url.origin === owner) return false;
  const directive = kind === 'script' ? 'script-src' : kind === 'document' ? 'frame-src' : 'connect-src';
  return !sources(csp, directive).some(source =>
    /^(?:https?|wss?):\/\//.test(source) && URL.canParse(source) && new URL(source).origin === url.origin);
}

export function preparedHosting<T extends { hosting: { target: string; headers?: unknown[] }[] }>(config: T): T {
  if (config.hosting.length !== 2 || !['reader', 'unknown'].every(target =>
    config.hosting.filter(site => site.target === target && Array.isArray(site.headers) && site.headers.length).length === 1))
    throw new Error('Build the reviewed production pair before judging provided URLs');
  return config;
}

export function corsCredentials(declared: boolean | undefined, carried: Record<string, string>): boolean {
  return Boolean(declared) || Object.hasOwn(carried, 'cookie');
}

export type CorsDeclaration = Pick<CorsRequest, 'credentials' | 'unsafeHeaders'> & { mode: 'cors' | 'no-cors' };
type PendingCorsDeclaration = CorsDeclaration & { pending: string[] };

export function mergeCorsDeclaration(prior: PendingCorsDeclaration | undefined, next: CorsDeclaration, id: string): PendingCorsDeclaration {
  return { mode: prior?.mode === 'cors' || next.mode === 'cors' ? 'cors' : 'no-cors',
    credentials: next.credentials || Boolean(prior?.credentials),
    unsafeHeaders: [...new Set([...(prior?.unsafeHeaders ?? []), ...next.unsafeHeaders])].sort(), pending: [...(prior?.pending ?? []), id] };
}

export function cancelCorsDeclaration(declarations: Map<string, PendingCorsDeclaration>, key: string, id: string) {
  const declared = declarations.get(key);
  if (!declared || !declared.pending.includes(id)) return;
  const pending = declared.pending.filter(value => value !== id);
  if (pending.length) declarations.set(key, { ...declared, pending });
  else declarations.delete(key);
}

export function consumeCorsDeclaration(declarations: Map<string, PendingCorsDeclaration>, key: string): CorsDeclaration | undefined {
  const declared = declarations.get(key);
  if (!declared) return undefined;
  cancelCorsDeclaration(declarations, key, declared.pending[0]);
  return declared;
}

export function corsUnsafeHeaders(headers: Record<string, string>): string[] {
  const generated = ['accept-encoding', 'connection', 'content-length', 'cookie', 'host', 'origin', 'referer', 'user-agent'];
  return Object.entries(headers).filter(([name, value]) => {
    if (generated.includes(name) || name.startsWith('sec-')) return false;
    if (value.length > 128) return true;
    if (name === 'accept' || name === 'content-type') {
      if (/[\x00-\x08\x0a-\x1f\x7f"():<>?@[\]\\{}]/.test(value)) return true;
      return name === 'content-type' && !/^[\t ]*(application\/x-www-form-urlencoded|multipart\/form-data|text\/plain)[\t ]*(?:;|$)/i.test(value);
    }
    if (name === 'accept-language' || name === 'content-language') return /[^A-Za-z0-9 *,.;=\-]/.test(value);
    if (name === 'range') {
      const range = /^bytes=([0-9]+)-([0-9]*)$/.exec(value);
      return !range || (range[2] !== '' && BigInt(range[1]) > BigInt(range[2]));
    }
    return true;
  }).map(([name]) => name);
}

export function requiresCors(kind: string, method: string, headers: Record<string, string>, mode?: CorsDeclaration['mode']): boolean {
  if (kind === 'xhr' || mode === 'cors' || headers['sec-fetch-mode'] === 'cors') return true;
  if (headers['sec-fetch-mode'] === 'no-cors' || (mode === 'no-cors' && !headers['sec-fetch-mode']))
    return !['GET', 'HEAD', 'POST'].includes(method) || corsUnsafeHeaders(headers).length > 0;
  return Boolean(headers.origin) || kind === 'fetch' || method === 'POST';
}

const appCheckOrigin = 'https://content-firebaseappcheck.googleapis.com';
const enterpriseExchangePath = /^\/v1(?:beta)?\/projects\/[^/]+\/apps\/[^/]+:exchangeRecaptchaEnterpriseToken$/;

export function enterpriseExchange(raw: string, method: string, status: number, initiator: string, reader: string): boolean {
  const url = new URL(raw);
  return initiator === reader && method === 'POST' && status >= 200 && status < 300 &&
    url.origin === appCheckOrigin && enterpriseExchangePath.test(url.pathname);
}

// A provided-URL walk must observe live Enterprise attestation. The local demo build has no App Check provider.
export function enterpriseProof(local: boolean, exchanges: number): boolean {
  return local || exchanges > 0;
}

export function providerFailure(raw: string, status: number): 'appCheckErrors' | 'firebaseErrors' | undefined {
  if (status < 400) return undefined;
  const url = new URL(raw);
  if (['https://content-firebaseappcheck.googleapis.com', 'https://recaptchaenterprise.googleapis.com'].includes(url.origin) ||
      (['https://www.google.com', 'https://recaptcha.google.com', 'https://www.gstatic.com'].includes(url.origin) && url.pathname.startsWith('/recaptcha/')))
    return 'appCheckErrors';
  if (url.protocol === 'https:' && (/^(?:identitytoolkit|securetoken|firestore|firebase[a-z]*)[.]googleapis[.]com$/.test(url.hostname) ||
      url.hostname.endsWith('.firebaseapp.com')))
    return 'firebaseErrors';
  return undefined;
}

export function judgeRequestOrigins(target: string, worker: string | undefined, navigation: boolean, frames: readonly string[], reader: string, companion: string) {
  const owned = (origin: string) => origin === reader || origin === companion;
  const networkOrigin = (url: string) => /^https?:\/\//.test(url) && URL.canParse(url) ? new URL(url).origin : undefined;
  if (worker) return worker === reader + '/sw.js' ? { initiator: reader, owner: reader, top: false } : undefined;
  if (navigation && frames.length === 1) {
    const owner = networkOrigin(target), previous = networkOrigin(frames[0]);
    if (owner && owned(owner) && (previous ? owned(previous) : frames[0] === 'about:blank'))
      return { initiator: previous ?? owner, owner, top: true };
    return undefined;
  }
  // A child navigation belongs to the embedding document. Its later resources belong to the loaded child.
  const ancestors = navigation ? frames.slice(1) : frames;
  if (!ancestors.length) return undefined;
  const initiator = networkOrigin(ancestors[0]);
  if (!initiator) return undefined;
  for (const ancestor of ancestors) {
    const owner = networkOrigin(ancestor);
    if (!owner) break;
    if (owned(owner)) return { initiator, owner, top: false };
  }
  return undefined;
}

export function requestDecision(raw: string, method: string, kind: string, owner: string, companion: string, csp: string | null) {
  const url = new URL(raw);
  const publicTeacher = url.origin === 'https://firebasevertexai.googleapis.com' && method === 'POST' &&
    ['fetch', 'xhr'].includes(kind) && owner !== companion && csp !== null &&
    sources(csp, 'connect-src').includes('https://firebasevertexai.googleapis.com');
  if (!publicTeacher && (/(?:^|[.])(?:firebasevertexai|aiplatform|generativelanguage)[.]googleapis[.]com$/i.test(url.hostname) ||
      /:(?:streamGenerateContent|generateContent|predict)(?:$|\/)/i.test(url.pathname))) return 'modelRequests';
  if (/\/accounts:(?:signIn|signUp|link|update|delete|sendOobCode|resetPassword)|\/__\/auth\/(?:handler|action)|\/o\/oauth2/i.test(url.pathname))
    return 'signInAttempts';
  // Enterprise's own challenge frames post their attestation state before App Check exchanges the resulting token.
  const attestation = (url.origin === appCheckOrigin && enterpriseExchangePath.test(url.pathname)) ||
    (['https://www.google.com', 'https://recaptcha.google.com'].includes(url.origin) && url.pathname.startsWith('/recaptcha/enterprise/'));
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !(attestation && method === 'POST') && !publicTeacher) return 'writeAttempts';
  if (kind === 'navigation') return url.origin === owner || url.origin === companion ? 'allow' : 'outsidePolicy';
  // Chrome enforces an admitted foreign document's own policy and reports violations to the monitor.
  if (csp === null) return ['http:', 'https:', 'blob:', 'data:'].includes(url.protocol) ? 'allow' : 'outsidePolicy';
  if (kind === 'other' && url.origin === owner && url.pathname === '/icon.svg') kind = 'image';
  if (kind === 'other' && url.origin === owner && url.pathname === '/manifest.webmanifest') kind = 'manifest';
  const name = ({ document: 'frame-src', script: 'script-src', stylesheet: 'style-src', image: 'img-src', font: 'font-src',
    media: 'media-src', manifest: 'manifest-src', worker: 'worker-src', serviceworker: 'worker-src' } as Record<string, string>)[kind] ?? 'connect-src';
  return sources(csp, name).some(source => matchesSource(source, url, owner)) ? 'allow' : 'outsidePolicy';
}

export type CorsRequest = { url: string; origin: string; method: string; credentials: boolean; unsafeHeaders: string[] };

function corsOrigin(allowed: string | null | undefined, credentials: string | null | undefined, request: CorsRequest) {
  return (allowed === request.origin || (!request.credentials && allowed === '*')) &&
    (!request.credentials || credentials === 'true');
}

async function corsPreflight(request: CorsRequest) {
  if (['GET', 'HEAD'].includes(request.method) && !request.unsafeHeaders.length) return true;
  const headers: Record<string, string> = { Origin: request.origin, 'Access-Control-Request-Method': request.method };
  if (request.unsafeHeaders.length) headers['Access-Control-Request-Headers'] = request.unsafeHeaders.join(', ');
  // The browser automation layer answers its own preflights. Ask the origin without cookies, body or redirects.
  const response = await fetch(request.url, { method: 'OPTIONS', headers, credentials: 'omit', redirect: 'manual', signal: AbortSignal.timeout(12_000) });
  try {
    if (!response.ok || !corsOrigin(response.headers.get('access-control-allow-origin'), response.headers.get('access-control-allow-credentials'), request)) return false;
    const methods = (response.headers.get('access-control-allow-methods') ?? '').split(',').map(value => value.trim());
    const names = (response.headers.get('access-control-allow-headers') ?? '').toLowerCase().split(',').map(value => value.trim());
    return (methods.includes(request.method) || (!request.credentials && methods.includes('*'))) &&
      request.unsafeHeaders.every(name => names.includes(name) || (!request.credentials && name !== 'authorization' && names.includes('*')));
  } finally { await response.body?.cancel(); }
}

export type RawJudgeResponse = Pick<APIResponse, 'status' | 'url' | 'headers' | 'body' | 'dispose'> & { raw: true };

function decodedJudgeBody(bytes: Buffer, encodings: string | undefined): Buffer {
  let decoded = bytes;
  for (const encoding of (encodings ?? '').toLowerCase().split(',').map(value => value.trim()).reverse()) {
    if (!decoded.length && ['gzip', 'x-gzip', 'deflate', 'br', 'zstd'].includes(encoding)) continue;
    if (encoding === 'gzip' || encoding === 'x-gzip') decoded = gunzipSync(decoded);
    else if (encoding === 'deflate') decoded = inflateSync(decoded);
    else if (encoding === 'br') decoded = brotliDecompressSync(decoded);
    else if (encoding === 'zstd') decoded = zstdDecompressSync(decoded);
    else if (encoding && encoding !== 'identity') throw new Error('Unsupported judge response encoding');
  }
  return decoded;
}

// Playwright adds application/octet-stream to an untyped captured body. Preserve the browser's actual header absence.
export function rawJudgeRequest(url: string, method: string, headers: Record<string, string>, body: Buffer): Promise<RawJudgeResponse> {
  return new Promise((resolve, reject) => {
    const send = new URL(url).protocol === 'https:' ? httpsRequest : httpRequest;
    const req = send(url, { method, headers, signal: AbortSignal.timeout(12_000) }, res => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const bytes = Buffer.concat(chunks);
        const received = Object.fromEntries(Object.entries(res.headers).filter((entry): entry is [string, string | string[]] => entry[1] !== undefined)
          .map(([name, value]) => [name, Array.isArray(value) ? value.join('\n') : value]));
        resolve({ raw: true, status: () => res.statusCode!, url: () => url, headers: () => received,
          body: async () => decodedJudgeBody(bytes, received['content-encoding']), dispose: async () => { res.destroy(); } });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
}

export async function fetchCrossOriginJudgeRequest(req: Request, headers: Record<string, string>,
  createClient: () => Promise<Pick<APIRequestContext, 'fetch'>>, options: Parameters<Route['fetch']>[0], cors?: CorsRequest): Promise<APIResponse | RawJudgeResponse> {
  const actual = { ...headers };
  if (cors && !cors.credentials) delete actual.cookie;
  const body = req.postDataBuffer();
  if (body && !Object.hasOwn(actual, 'content-type')) return rawJudgeRequest(req.url(), req.method(), actual, body);
  const client = await createClient();
  return client.fetch(req, { ...options, headers: actual });
}

export async function fulfillJudgeResponse(route: Pick<Route, 'fulfill'>, response: APIResponse | RawJudgeResponse, noCorsDeclaration = false) {
  const headers = { ...response.headers() }, encoding = headers['content-encoding']?.toLowerCase();
  const bytes = await response.body();
  // Playwright 1.65 decodes only these single encodings, retaining the upstream headers.
  const body = 'raw' in response || ['gzip', 'x-gzip', 'br', 'deflate'].includes(encoding ?? '') ? bytes : decodedJudgeBody(bytes, encoding);
  delete headers['content-encoding'];
  delete headers['content-length'];
  if (noCorsDeclaration) {
    // A worker can consume its frame's declaration. Never let fulfill synthesize grants for it.
    headers['access-control-allow-origin'] ??= '';
    headers['access-control-allow-credentials'] ??= '';
  }
  await route.fulfill({ status: response.status(), headers, body });
}

export async function dispatchJudgeRequest<T extends Pick<APIResponse, 'status' | 'url' | 'headers' | 'dispose'>>(route: {
  fetch: (options: Parameters<Route['fetch']>[0]) => Promise<T>; fulfill: (options: { response: T }) => Promise<unknown>; abort: Route['abort'];
}, offline: boolean, cors?: CorsRequest) {
  if (offline) {
    await route.abort('internetdisconnected');
    return 'offlineNetworkAttempts';
  }
  let response: T | undefined;
  try {
    if (cors && !await corsPreflight(cors)) {
      await route.abort('blockedbyclient');
      return 'corsFailures';
    }
    // Chromium continues redirected routes without invoking the route handler again.
    response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 12_000 });
    const status = response.status();
    if (status >= 300 && status < 400 && status !== 304) {
      await route.abort('blockedbyclient');
      return 'blockedRedirects';
    }
    // Judge the provider's own status first: its error responses often omit CORS grants.
    const failure = providerFailure(response.url(), status);
    // fulfill() adds CORS grants to a response missing ACAO. Verify the actual origin's headers first.
    const headers = response.headers();
    if (cors && !corsOrigin(headers['access-control-allow-origin'], headers['access-control-allow-credentials'], cors)) {
      await route.abort('blockedbyresponse');
      return failure ?? 'corsFailures';
    }
    await route.fulfill({ response });
    return failure;
  } catch {
    await route.abort('failed');
    return 'transportErrors';
  } finally {
    await response?.dispose();
  }
}
