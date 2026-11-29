import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const vite = new URL('../../node_modules/vite/dist/node/index.js', import.meta.url).href;
const debugToken = randomUUID();
const productionConfig = {
  NODE_ENV: 'production',
  VITE_FIREBASE_MODE: 'production',
  VITE_FIREBASE_API_KEY: 'placeholder-public-api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'marra-dev-r80.firebaseapp.com',
  VITE_FIREBASE_APP_ID: '1:575737209181:web:a96d18c28e57ef625808b4',
  VITE_APP_CHECK_SITE_KEY: 'placeholder-public-site-key',
};
const judgedConfig = {
  VITE_FIREBASE_PROJECT_ID: 'marra-aad9c',
  VITE_FIREBASE_AUTH_DOMAIN: 'auth.example.test',
  VITE_FIREBASE_APP_ID: '1:100000000001:web:judgedfixture',
};

function runVite(config: NodeJS.ProcessEnv, command: 'build' | 'serve' | 'preview' = 'build') {
  const temporary = mkdtempSync(join(root, '.security-build-'));
  const outDir = join(temporary, 'dist');
  const env: NodeJS.ProcessEnv = { ...process.env, ...productionConfig, ...config };
  if (!Object.hasOwn(config, 'VITE_APPCHECK_DEBUG_TOKEN')) delete env.VITE_APPCHECK_DEBUG_TOKEN;
  delete env.VITE_USER_NODE_ENV;
  const options = JSON.stringify({ root, envDir: false, logLevel: 'silent', build: { outDir }, server: { middlewareMode: true, watch: null } });
  const script = command === 'build'
    ? `import { build } from ${JSON.stringify(vite)}; await build(${options});`
    : command === 'preview'
      ? `import { loadConfigFromFile } from ${JSON.stringify(vite)}; await loadConfigFromFile({ command: 'serve', mode: 'production', isPreview: true }, ${JSON.stringify(join(root, 'vite.config.ts'))});`
      : `import { createServer } from ${JSON.stringify(vite)}; import { readFile } from 'node:fs/promises'; const server = await createServer(${options}); try { process.stdout.write(await server.transformIndexHtml('/teacher', await readFile(${JSON.stringify(join(root, 'index.html'))}, 'utf8'))); } finally { await server.close(); }`;
  try {
    const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], { cwd: temporary, env, encoding: 'utf8', timeout: 60_000 });
    if (result.error) throw result.error;
    const outputCreated = existsSync(outDir);
    const artifacts = outputCreated ? readdirSync(outDir, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile()).map(entry => readFileSync(join(entry.parentPath, entry.name))) : [];
    return {
      status: result.status,
      diagnostics: result.stdout + result.stderr,
      outputCreated,
      tokenInArtifacts: artifacts.some(contents => contents.includes(debugToken)),
      settingInArtifacts: artifacts.some(contents => contents.includes('VITE_APPCHECK_DEBUG_TOKEN')),
      badgeInArtifacts: artifacts.some(contents => contents.includes('DEV project')),
    };
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}

it.each([
  { name: 'dev mode without a token', config: { VITE_FIREBASE_MODE: 'dev' } },
  { name: 'dev mode with a token', config: { VITE_FIREBASE_MODE: 'dev', VITE_APPCHECK_DEBUG_TOKEN: debugToken } },
  { name: 'production with a token', config: { VITE_APPCHECK_DEBUG_TOKEN: debugToken } },
  { name: 'emulators with a token', config: { VITE_FIREBASE_MODE: 'emulator', VITE_APPCHECK_DEBUG_TOKEN: debugToken } },
  { name: 'an empty token setting', config: { VITE_APPCHECK_DEBUG_TOKEN: '' } },
  { name: 'a whitespace token setting', config: { VITE_APPCHECK_DEBUG_TOKEN: '   ' } },
  { name: 'dev mode with NODE_ENV=development', config: { NODE_ENV: 'development', VITE_FIREBASE_MODE: 'dev' } },
])('refuses $name before emitting dist assets or secret diagnostics', ({ config }) => {
  const result = runVite(config);
  expect(result.status).not.toBe(0);
  expect(result.diagnostics.includes('App Check debug configuration is forbidden in builds')).toBe(true);
  expect(result.diagnostics.includes(debugToken)).toBe(false);
  expect(result.outputCreated).toBe(false);
  expect(result.tokenInArtifacts).toBe(false);
}, 60_000);

it.each(['production', 'emulator'])('emits no dev token setting or badge in an allowed %s build', mode => {
  const result = runVite({ VITE_FIREBASE_MODE: mode });
  expect(result.status).toBe(0);
  expect(result.outputCreated).toBe(true);
  expect(result.tokenInArtifacts).toBe(false);
  expect(result.settingInArtifacts).toBe(false);
  expect(result.badgeInArtifacts).toBe(false);
}, 60_000);

it('builds an explicitly selected judged registration with synthetic public settings', () => {
  const result = runVite(judgedConfig);
  expect(result.status).toBe(0);
  expect(result.outputCreated).toBe(true);
  expect(result.tokenInArtifacts).toBe(false);
  expect(result.settingInArtifacts).toBe(false);
  expect(result.badgeInArtifacts).toBe(false);
}, 60_000);

it.each([
  { name: 'unsupported selector', config: { VITE_FIREBASE_PROJECT_ID: 'unrelated-project' } },
  { name: 'demo selector', config: { VITE_FIREBASE_PROJECT_ID: 'demo-marra-web' } },
  { name: 'empty selector', config: { VITE_FIREBASE_PROJECT_ID: '' } },
  { name: 'dev app in a judged build', config: { VITE_FIREBASE_APP_ID: productionConfig.VITE_FIREBASE_APP_ID } },
  { name: 'foreign app in a dev project build', config: { VITE_FIREBASE_PROJECT_ID: 'marra-dev-r80' } },
  { name: 'dev auth host in a judged build', config: { VITE_FIREBASE_AUTH_DOMAIN: productionConfig.VITE_FIREBASE_AUTH_DOMAIN } },
  { name: 'judged Hosting domain in a dev build', config: { ...productionConfig, VITE_FIREBASE_PROJECT_ID: 'marra-dev-r80', VITE_FIREBASE_AUTH_DOMAIN: 'marra-aad9c.web.app' } },
  { name: 'non-web SDK registration', config: { VITE_FIREBASE_APP_ID: '1:100000000001:android:fixture' } },
  { name: 'emulator web app in a judged build', config: { VITE_FIREBASE_APP_ID: '1:000000000000:web:demo-marra-web' } },
  { name: 'missing Enterprise site key', config: { VITE_APP_CHECK_SITE_KEY: '' } },
])('rejects $name before emitting assets', ({ config }) => {
  const result = runVite({ ...judgedConfig, ...config });
  expect(result.status).not.toBe(0);
  expect(result.outputCreated).toBe(false);
}, 60_000);

it.each(['dev', 'production'])('refuses a debug-token setting on a judged %s server', mode => {
  const result = runVite({ ...judgedConfig, NODE_ENV: 'development', VITE_FIREBASE_MODE: mode,
    VITE_APPCHECK_DEBUG_TOKEN: debugToken }, 'serve');
  expect(result.status).not.toBe(0);
  expect(result.outputCreated).toBe(false);
  expect(result.diagnostics.includes(debugToken)).toBe(false);
}, 60_000);

it('accepts dev-server debug configuration without a reCAPTCHA site key', () => {
  const result = runVite({ NODE_ENV: 'development', VITE_FIREBASE_MODE: 'dev', VITE_APPCHECK_DEBUG_TOKEN: debugToken, VITE_APP_CHECK_SITE_KEY: '' }, 'serve');
  expect(result.status).toBe(0);
  expect(result.diagnostics.includes(debugToken)).toBe(false);
  expect(result.outputCreated).toBe(false);
  expect(result.diagnostics.includes("connect-src 'self' ws://127.0.0.1:* ")).toBe(true);
}, 60_000);

it('keeps the production App Check guard for preview even with dev configuration', () => {
  const result = runVite({ VITE_FIREBASE_MODE: 'dev', VITE_APPCHECK_DEBUG_TOKEN: debugToken, VITE_APP_CHECK_SITE_KEY: '' }, 'preview');
  expect(result.status).not.toBe(0);
  expect(result.diagnostics.includes('Production Firebase configuration required: VITE_APP_CHECK_SITE_KEY')).toBe(true);
  expect(result.diagnostics.includes(debugToken)).toBe(false);
}, 60_000);

it.each(['dev mode', 'debug token'])('npm run build refuses %s before the existing production guard', reason => {
  const env: NodeJS.ProcessEnv = { ...process.env, ...productionConfig, VITE_FIREBASE_MODE: reason === 'dev mode' ? 'dev' : 'production',
    VITE_FIREBASE_API_KEY: '', VITE_APP_CHECK_SITE_KEY: '' };
  delete env.VITE_APPCHECK_DEBUG_TOKEN;
  if (reason === 'debug token') env.VITE_APPCHECK_DEBUG_TOKEN = debugToken;
  const result = spawnSync('npm run build', { cwd: root, env, shell: true, encoding: 'utf8', timeout: 60_000 });
  if (result.error) throw result.error;
  expect(result.status).not.toBe(0);
  const diagnostics = result.stdout + result.stderr;
  expect(diagnostics.includes('App Check debug configuration is forbidden in builds')).toBe(true);
  expect(diagnostics.includes(debugToken)).toBe(false);
}, 60_000);
