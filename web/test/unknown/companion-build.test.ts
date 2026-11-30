import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { companionHeaders, readerHosting } from '../../scripts/unknown-release';
import { unknownCompanionBuild } from '../../vite.unknown.config';

const web = fileURLToPath(new URL('../../', import.meta.url));
const parentOrigin = 'https://reader.invalid';
const companionUrl = 'https://companion.invalid/';
const synthetic = { parentOrigin, companionUrl, firebase: { expectedProjectId: 'demo-synthetic',
  firebaseOptions: { projectId: 'demo-synthetic', appId: '1:111:web:synthetic', apiKey: 'synthetic' }, appCheckSiteKey: 'synthetic' } };

describe('two separate production build roots', () => {
  it.each([
    { root: web },
    { publicDir: join(web, 'public') },
    { appType: 'spa' as const },
  ])('refuses Vite overrides of the isolated document boundary (%#)', async override => {
    const result = build({ configFile: join(web, 'vite.unknown.config.ts'), ...override, envDir: false, logLevel: 'silent',
      build: { write: false } }).then(output => {
      if (!Array.isArray(output) && 'output' in output && output.output.some(item => item.type === 'chunk' &&
          item.moduleIds.some(id => id.replaceAll('\\', '/').endsWith('/web/src/main.ts')))) return 'raw reader entry emitted';
      return 'non-isolated companion configuration accepted';
    });
    await expect(result).rejects.toThrow('Companion requires its isolated root, disabled public directory and multi-page routing');
  });

  it('produces an inert default document and a real HTTP-only frame policy with no public/Vite environment loaded', () => {
    const directory = mkdtempSync(join(tmpdir(), 'marra-companion-build-'));
    const out = join(directory, 'site');
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(VITE_|MARRA_UNKNOWN_)/i.test(key)));
    try {
      execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.unknown.config.ts', '--outDir', out],
        { cwd: web, env: { ...env, NODE_ENV: 'production', VITE_FIREBASE_MODE: 'emulator', MARRA_UNKNOWN_PARENT_ORIGIN: parentOrigin,
          MARRA_UNKNOWN_COMPANION_ORIGIN: new URL(companionUrl).origin }, stdio: 'pipe' });
      expect(readdirSync(out)).toEqual(['index.html']);
      const html = readFileSync(join(out, 'index.html'), 'utf8');
      expect(html).toContain("connect-src 'none'");
      expect(html).not.toMatch(/<script|<iframe|frame-ancestors|\.invalid|__UNKNOWN|firebase|manifest/i);
      const nginx = readFileSync(out + '.nginx.conf', 'utf8');
      expect(nginx).toContain("frame-ancestors 'none'");
      expect(nginx).toContain('add_header X-Frame-Options "DENY" always;');
      expect(nginx).toContain('language-model=()');
      expect(nginx).toContain('location / { return 404; }');
      expect(nginx).not.toContain('try_files $uri /index.html');
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });

  it('compiles the real isolated entry and lazy Firebase import against a synthetic target in memory', async () => {
    const config = unknownCompanionBuild(synthetic);
    const built = await build({ ...config, configFile: false, logLevel: 'silent', build: { ...config.build, write: false } });
    if (Array.isArray(built) || !('output' in built)) throw new Error('One build output required');
    const chunks = built.output.filter(item => item.type === 'chunk');
    expect(built.output.filter(item => item.type === 'asset').map(item => item.fileName)).toEqual(['index.html']);
    const names = chunks.flatMap(chunk => chunk.moduleIds).map(id => id.replaceAll('\\', '/'));
    expect(names.filter(id => /\/engine\/ts\/src\/|\/web\/src\/(?:teacher\/|data\/|locales\/|main\.ts|storage\.ts|reader\/(?:unknown|index)\.ts)|\/@firebase\/(?:auth|firestore)\//.test(id))).toEqual([]);
    expect(names.some(id => id.endsWith('/web/src/unknown/channel.ts'))).toBe(true);
    expect(names.some(id => id.endsWith('/web/src/unknown/firebase.ts'))).toBe(true);
    expect(names.some(id => id.includes('/@firebase/app-check/'))).toBe(true);
    const entry = chunks.find(chunk => chunk.isEntry)!;
    const firebase = chunks.find(chunk => chunk.moduleIds.some(id => id.includes('/@firebase/ai/')))!;
    expect(entry.imports).not.toContain(firebase.fileName);
    expect(entry.dynamicImports).toContain(firebase.fileName);
    const bytes = chunks.map(chunk => chunk.code).join('\n');
    expect(bytes).not.toMatch(/MARRA-READER-|MARRA-SETUP|firestore\.googleapis|identitytoolkit\.googleapis|securetoken\.googleapis|marra-reader|MARRA-B2-1|leakedNameTokens|kopa-1/i);
  });

  it('delegates the unknown model to the named child and preserves the public teacher reader connection policy', () => {
    const raw = readFileSync(join(web, 'index.html'), 'utf8');
    const blocked = readerHosting(raw, null);
    const live = readerHosting(raw, synthetic);
    const base = blocked.headers['Content-Security-Policy'];
    expect(live.headers['Content-Security-Policy']).toBe(base.replace('frame-src ', 'frame-src https://companion.invalid '));
    expect(live.html).toBe(raw.replace('frame-src ', 'frame-src https://companion.invalid '));
    expect(live.headers['Permissions-Policy']).toMatch(/microphone=\(self\).*language-model=\(self "https:\/\/companion\.invalid"\)/);
    for (const policy of [base, live.headers['Content-Security-Policy']]) {
      const connect = policy.split('; ').find(part => part.startsWith('connect-src'))!.split(' ').slice(1);
      expect(connect.filter(source => /firebasevertexai|generativelanguage|aiplatform/.test(source))).toEqual(['https://firebasevertexai.googleapis.com']);
      expect(connect.join(' ')).not.toMatch(/\*|generativelanguage|aiplatform/);
    }
    const child = companionHeaders(parentOrigin);
    expect(child['Content-Security-Policy'].split('; ').find(part => part.startsWith('connect-src'))?.split(' ').slice(1)).toEqual([
      'https://content-firebaseappcheck.googleapis.com', 'https://recaptchaenterprise.googleapis.com', 'https://www.google.com/recaptcha/',
      'https://firebasevertexai.googleapis.com',
    ]);
    expect(child['Content-Security-Policy']).toContain('frame-ancestors https://reader.invalid');
    expect(child['Content-Security-Policy']).not.toMatch(/\*|unsafe-|firestore|securetoken|identitytoolkit|worker-src|blob:/);
    expect(child['Permissions-Policy']).toMatch(/microphone=\(\).*clipboard-read=\(\).*clipboard-write=\(\).*language-model=\(self\)/);
  });
});
