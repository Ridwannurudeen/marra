import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
const read = (path: string) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const endpoints = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://firestore.googleapis.com', 'https://content-firebaseappcheck.googleapis.com', 'https://www.google.com/recaptcha/', 'https://firebasevertexai.googleapis.com', 'https://recaptchaenterprise.googleapis.com'];
const root = fileURLToPath(new URL('../../', import.meta.url));
const productionConfig = {
  NODE_ENV: 'production',
  VITE_FIREBASE_MODE: 'production',
  VITE_FIREBASE_API_KEY: 'placeholder-public-api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'marra-placeholder.firebaseapp.com',
  VITE_FIREBASE_APP_ID: '1:575737209181:web:fixture',
  VITE_APP_CHECK_SITE_KEY: 'placeholder-public-site-key',
};
function buildHtml(config: Record<string, string>) {
  const temporary = mkdtempSync(join(root, '.security-build-'));
  try {
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', join(temporary, 'dist'), '--logLevel', 'error'], { cwd: root, env: { ...process.env, ...productionConfig, ...config }, stdio: 'pipe' });
    return readFileSync(join(temporary, 'dist/index.html'), 'utf8');
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}
const csp = (html: string) => html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
describe('network disclosure boundary', () => {
  it('registers no share target or service-worker POST intake', () => {
    expect(JSON.parse(read('public/manifest.webmanifest'))).not.toHaveProperty('share_target');
    expect(read('service-worker.js')).not.toContain('/reader/share');
  });
  it('ships only production Auth, Firestore, App Check and the exact public teacher model origin in HTML and Hosting CSP', () => {
    const meta = csp(buildHtml({}));
    const hosting = JSON.parse(read('hosting-headers.json')).headers[0].headers.find((header: { key: string }) => header.key === 'Content-Security-Policy').value;
    expect(meta).toBe(hosting.split('; frame-ancestors ')[0].replace('__FIREBASE_AUTH_DOMAIN__', productionConfig.VITE_FIREBASE_AUTH_DOMAIN));
    expect(hosting).toContain("; frame-ancestors 'none'");
    expect(meta).not.toContain('frame-ancestors');
    expect(hosting).toContain('https://__FIREBASE_AUTH_DOMAIN__');
    for (const policy of [meta, hosting, csp(read('index.html'))]) expect(policy).not.toMatch(/127\.0\.0\.1|localhost|demo-/);
    expect(meta).toContain('https://marra-placeholder.firebaseapp.com');
    for (const policy of [meta, hosting, csp(read('index.html'))]) {
      const connect = policy?.split(';').map((part: string) => part.trim()).find((part: string) => part.startsWith('connect-src '))?.split(/\s+/).slice(1);
      expect(connect).toEqual(endpoints);
      expect(connect?.filter((source: string) => /firebasevertexai|generativelanguage|aiplatform/.test(source))).toEqual(['https://firebasevertexai.googleapis.com']);
      expect(connect?.join(' ')).not.toMatch(/\*|generativelanguage|aiplatform|https?:\/\/$/);
    }
  }, 60_000);
  it('adds emulator connections and frames only with an explicit emulator build', () => {
    const meta = csp(buildHtml({ VITE_FIREBASE_MODE: 'emulator', VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '', VITE_FIREBASE_APP_ID: '', VITE_APP_CHECK_SITE_KEY: '' }));
    expect(meta).toContain('http://127.0.0.1:9099 http://127.0.0.1:8080');
    expect(meta).toContain('frame-src http://127.0.0.1:9099 https://demo-marra-web.firebaseapp.com');
    expect(meta).toContain('https://firebasevertexai.googleapis.com');
    expect(meta).not.toMatch(/__FIREBASE_AUTH_DOMAIN__|generativelanguage|aiplatform|\*/);
  }, 60_000);
  it.each(['', 'production', 'emualtor'])('refuses a build with mode %j and missing production config', mode => {
    expect(() => buildHtml({ VITE_FIREBASE_MODE: mode, VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '', VITE_FIREBASE_APP_ID: '', VITE_APP_CHECK_SITE_KEY: '' })).toThrow('Production Firebase configuration required');
  }, 60_000);
  it.each(['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_APP_ID', 'VITE_APP_CHECK_SITE_KEY'])('requires production setting %s before building', key => {
    expect(() => buildHtml({ [key]: '' })).toThrow(`Production Firebase configuration required: ${key}`);
  }, 60_000);
  it.each(['localhost', '127.0.0.1', 'demo-marra-web.firebaseapp.com', 'marra.example; connect-src *', 'marra.example"'])('refuses unsafe production auth domain %j', authDomain => {
    expect(() => buildHtml({ VITE_FIREBASE_AUTH_DOMAIN: authDomain })).toThrow('Production Firebase auth domain must be a non-demo DNS hostname');
  }, 60_000);
  it.each(['/__/', '/__/auth/handler', '/__/firebase/init.json'])('leaves reserved Firebase path %s to the network', pathname => {
    const handlers: Record<string, (event: unknown) => void> = {};
    runInNewContext(read('service-worker.js').replace('__PRECACHE__', '[]'), { URL, self: { location: { origin: 'https://marra.example' }, addEventListener: (kind: string, handler: (event: unknown) => void) => { handlers[kind] = handler; } } });
    let intercepted = false;
    handlers.fetch({ request: { url: 'https://marra.example' + pathname, method: 'GET', mode: 'navigate' }, respondWith: () => { intercepted = true; } });
    expect(intercepted).toBe(false);
  });
});
