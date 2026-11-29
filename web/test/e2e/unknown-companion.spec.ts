import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { companionHeaders } from '../../scripts/unknown-release';
import { unknownCompanionBuild } from '../../vite.unknown.config';

// Reserved HTTPS hosts are fulfilled inside Chromium. Every unexpected request is aborted.
const parent = 'https://reader.invalid';
const child = 'https://companion.invalid';

test('the built companion loads its real SDK only for a started shape and returns its observed source', async ({ page, context }) => {
  const config = unknownCompanionBuild({ parentOrigin: parent, companionUrl: child + '/', firebase: {
    expectedProjectId: 'demo-isolated', firebaseOptions: { projectId: 'demo-isolated', appId: '1:100000000001:web:fixture', apiKey: 'fixture' }, appCheckSiteKey: 'fixture',
  } });
  const builds = await Promise.all([
    build({ ...config, configFile: false, logLevel: 'silent', build: { ...config.build, write: false } }),
    build({ configFile: false, envDir: false, publicDir: false, logLevel: 'silent', build: { write: false,
      lib: { entry: fileURLToPath(new URL('./fixtures/unknown-parent.ts', import.meta.url)), formats: ['es'], fileName: 'parent' } } }),
  ]);
  const [childBuild, parentBuild] = builds.map(result => {
    const outputs = Array.isArray(result) ? result : [result];
    if (outputs.length !== 1 || !('output' in outputs[0])) throw new Error('One output per origin required');
    return outputs[0];
  });
  const headers = companionHeaders(parent);
  const unexpected: string[] = [];
  const loaded: string[] = [];
  const firebase = childBuild.output.find(item => item.type === 'chunk' && item.moduleIds.some(id => id.includes('/@firebase/ai/')))!.fileName;
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && !url.search && !url.hash) {
      if (url.origin === parent && url.pathname === '/') {
        await route.fulfill({ contentType: 'text/html', headers: { 'Permissions-Policy': `language-model=(self "${child}")`,
          'Content-Security-Policy': `default-src 'none'; script-src 'self'; frame-src ${child}`, 'Referrer-Policy': 'no-referrer' },
          body: `<iframe src="${child}/" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" allow="language-model"></iframe><script type="module" src="/parent.js"></script>` });
        return;
      }
      const bundle = url.origin === child ? childBuild : url.origin === parent ? parentBuild : null;
      const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const asset = bundle?.output.find(item => item.fileName === path);
      if (asset) {
        loaded.push(url.href);
        await route.fulfill({ headers: url.origin === child ? headers : {}, contentType: asset.type === 'chunk' ? 'text/javascript' : 'text/html',
          body: asset.type === 'chunk' ? asset.code : typeof asset.source === 'string' ? asset.source : Buffer.from(asset.source) });
        return;
      }
    }
    unexpected.push(request.method() + ' ' + url.href);
    await route.abort();
  });
  await context.addInitScript(childOrigin => {
    if (location.origin !== childOrigin) return;
    let verified: () => void;
    const calls: string[] = [];
    Object.defineProperty(window, 'fixtureCalls', { value: calls });
    Object.defineProperty(window, 'LanguageModel', { value: undefined, configurable: true });
    Object.defineProperty(window, 'grecaptcha', { value: { enterprise: {
      ready: (ready: () => void) => ready(),
      render: (_element: string, options: { callback: () => void }) => { verified = options.callback; return 1; },
      execute: async () => { verified(); return 'fixture-challenge'; },
    } } });
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const body = String(init?.body);
      calls.push(url.hostname);
      if (url.hostname === 'content-firebaseappcheck.googleapis.com' && url.pathname.endsWith(':exchangeRecaptchaEnterpriseToken') &&
          JSON.parse(body).recaptcha_enterprise_token === 'fixture-challenge') {
        return Response.json({ token: 'fixture-attestation', ttl: '3600s' });
      }
      if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith('/models/gemini-3.5-flash-lite:generateContent') &&
          new Headers(init?.headers).get('X-Firebase-AppCheck') === 'fixture-attestation' &&
          JSON.parse(body).contents[0].parts[0].text === '{WORD} {NUM} {WORD}' && !/19\.75|Notice|Virelcanary/.test(body)) {
        const value = { kind: 'unknown', moneyProfile: 'NGN_DOT', slots: ['none', 'amount', 'none'], phraseIds: ['private-message'] };
        return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(value) }] } }] });
      }
      throw new Error('Unexpected synthetic SDK request');
    };
  }, child);
  await page.goto(parent);
  await page.waitForFunction(() => typeof window.unknownParent !== 'undefined');
  const frame = page.frames().find(scope => scope.url() === child + '/')!;
  expect(await frame.evaluate(() => Reflect.get(window, 'fixtureCalls'))).toEqual([]);
  expect(loaded).not.toContain(child + '/' + firebase);
  const result = await page.evaluate(() => window.unknownParent.start());
  expect(result).toMatchObject({ origin: 'in_cloud', trusted: false, localFields: { amount: '1975' } });
  expect(await frame.evaluate(() => Reflect.get(window, 'fixtureCalls'))).toEqual(['content-firebaseappcheck.googleapis.com', 'firebasevertexai.googleapis.com']);
  expect(loaded.filter(url => url === child + '/' + firebase)).toHaveLength(1);
  expect(unexpected).toEqual([]);
});
