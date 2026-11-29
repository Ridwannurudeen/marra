import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { describe, expect, it, vi } from 'vitest';
import { planUnknownRequest } from '../../../engine/ts/src/policy';
import { assessCase, captureCases, captureParentHeaders, inspectModelRequest, inspectModelResponse, observeCaptureCase, prepareCapture,
  summarizeCapture, watchStaticBudgets } from '../../scripts/capture-unknown-b2';
import book from '../../scripts/unknown-b2-cases.json';
import { companionHeaders, unknownReleaseInputs } from '../../scripts/unknown-release';
import { UNKNOWN_DECISION_SCHEMA } from '../../src/unknown/wire';

const web = fileURLToPath(new URL('../../', import.meta.url));
const corpusIt = existsSync(join(web, '../../spikes/f2-nano/cases-t1.js')) ? it : it.skip;
const env = { VITE_FIREBASE_MODE: 'production', VITE_FIREBASE_PROJECT_ID: 'marra-dev-r80',
  VITE_FIREBASE_APP_ID: '1:575737209181:web:fixtureReader', VITE_FIREBASE_AUTH_DOMAIN: 'reader.invalid',
  VITE_FIREBASE_API_KEY: 'fixture-reader-key', VITE_APP_CHECK_SITE_KEY: 'fixture-reader-site',
  MARRA_UNKNOWN_PARENT_ORIGIN: 'https://reader.invalid', MARRA_UNKNOWN_COMPANION_ORIGIN: 'https://companion.invalid',
  MARRA_UNKNOWN_APP_ID: '1:575737209181:web:fixtureChild', MARRA_UNKNOWN_API_KEY: 'fixture-child-key', MARRA_UNKNOWN_APP_CHECK_SITE_KEY: 'fixture-site' };
const { target, bindings } = unknownReleaseInputs(env);
const sha = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
const fixed = { maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: UNKNOWN_DECISION_SCHEMA };
const wire = (shape: string) => Buffer.from(JSON.stringify({ generationConfig: fixed, safetySettings: [],
  contents: [{ role: 'user', parts: [{ text: shape }] }] }));
const stamp = '2026-11-25T01:00:00.000Z';

describe('private unreviewed B2 benchmark (corpus checks require the owner-held cases-t1.js fixture)', () => {
  it('refuses recording before reading inputs, creating paths, or starting any browser without the exact live flag', () => {
    const directory = mkdtempSync(join(tmpdir(), 'marra-capture-refusal-'));
    try {
      const run = spawnSync(process.execPath, ['--import', '../engine/ts/node_modules/tsx/dist/loader.mjs',
        'scripts/capture-unknown-b2.ts', 'record', join(directory, 'missing')], { cwd: web, encoding: 'utf8' });
      expect(run.status).toBe(1);
      expect(run.stderr.trim()).toBe('Recording requires --i-understand-this-is-live.');
      expect(run.stdout).toBe('');
      expect(readdirSync(directory)).toEqual([]);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });

  corpusIt('binds the exact corpus bytes, all 25 ordered case IDs, labels and observed marker digests', async () => {
    await expect(captureCases('0'.repeat(64))).rejects.toThrow(/corpus/i);
    const rows = await captureCases(bindings.corpusSha256);
    expect(rows.map(r => r.caseId)).toEqual(Object.keys(book));
    for (const row of rows) {
      expect({ kind: row.expectedKind, shapeSha256: sha(row.shape) }).toEqual(book[row.caseId as keyof typeof book]);
      expect(row.nameTokens.length).toBeGreaterThan(0);
      expect(row.numberTokens.length).toBeGreaterThan(0);
    }
    const shapes = [...new Set(rows.map(r => r.shape))];
    expect(shapes.reduce((total, shape) => total + Math.max(...['debit', 'credit'].map(kind =>
      rows.filter(r => r.shape === shape && r.expectedKind === kind).length)), 0)).toBe(21);
  });

  corpusIt('audits measured marker bytes independently from the fixed schema, including names from public vocabulary', async () => {
    const [row] = await captureCases(bindings.corpusSha256);
    const planted = { ...row, nameTokens: ['credit', 'bank', 'user', 'text'], numberTokens: ['2048', '44997'] };
    expect(inspectModelRequest(wire(row.shape), planted)).toMatchObject({ exact: true, shape: row.shape,
      shapeSha256: sha(row.shape), leakedNameTokens: 0, leakedNumberTokens: 0 });
    const leak = inspectModelRequest(wire('Credit 44997'), planted);
    expect(leak).toMatchObject({ exact: false, shape: null, leakedNameTokens: 1, leakedNumberTokens: 1 });
    const extra = JSON.parse(wire(row.shape).toString());
    extra.systemInstruction = { parts: [{ text: 'Bank 44997 fixture-sensitive-value' }] };
    const result = inspectModelRequest(Buffer.from(JSON.stringify(extra)), planted);
    expect(result).toMatchObject({ exact: false, leakedNameTokens: 1, leakedNumberTokens: 1 });
    expect(JSON.stringify([result, leak])).not.toMatch(/fixture-sensitive|Credit|44997/i);
    expect(inspectModelRequest(Buffer.from(wire(row.shape).toString().replace('"contents":', '"extra":null,"contents":')), row).exact).toBe(false);
    expect(inspectModelRequest(Buffer.alloc(1024 * 1024), row).exact).toBe(false);
  });

  corpusIt('detects an actual planted token in an earlier duplicate JSON member, including escaped Unicode', async () => {
    const [row] = await captureCases(bindings.corpusSha256);
    const original = wire(row.shape).toString();
    const bad = original.replace('"text":', '"text":"H\\u0041LVERN 4821","text":');
    expect(inspectModelRequest(Buffer.from(bad), row)).toMatchObject({ exact: false, shape: null, leakedNameTokens: 1, leakedNumberTokens: 1 });
  });

  corpusIt('keeps planted public-vocabulary names and numbers out of marker bytes across local engine cases', async () => {
    const [row] = await captureCases(bindings.corpusSha256);
    for (const name of ['Credit', 'Debit', 'Bank', 'Sent', 'Payment', 'CAPS', 'Virelcanary']) {
      for (const number of ['947316', '2048', '55001371']) {
        const payload = planUnknownRequest('Transfer from ' + name + ' for ' + number, true).payload!;
        const shape = Buffer.from(payload).toString('utf8');
        const checked = inspectModelRequest(wire(shape), { ...row, shape, shapeSha256: sha(shape), nameTokens: [name.toLowerCase()], numberTokens: [number] });
        expect(checked).toMatchObject({ exact: true, nameTokensChecked: 1, numberTokensChecked: 1, leakedNameTokens: 0, leakedNumberTokens: 0 });
      }
    }
  });

  corpusIt('preserves HTTP errors, refusals, malformed decisions and missing or repeated transport without storing free text', async () => {
    const [row] = await captureCases(bindings.corpusSha256);
    const decision = { kind: 'credit', moneyProfile: 'NONE', slots: row.shape.split(' ').map(() => 'none'), phraseIds: ['private-message'] };
    const response = (data: unknown, status = 200) => inspectModelResponse(status, Buffer.from(JSON.stringify(data)), row);
    const approvedShape = { candidates: [{ content: { parts: [{ text: JSON.stringify(decision) }] } }] };
    const received = response(approvedShape);
    const post = { startedAt: stamp, finishedAt: stamp, request: inspectModelRequest(wire(row.shape), row), response: received };
    const sdk = { decision, inferenceSource: 'in_cloud' };
    const assess = (reply: unknown, posts: typeof post[], attestation = [200], intact = true) => assessCase(row, reply, posts, attestation, intact);
    expect(assess(sdk, [post])).toMatchObject({ outcome: 'cloud-observed', sdk });
    expect(assess(sdk, [])).toMatchObject({ outcome: 'model-post-count' });
    expect(assess(sdk, [post, post])).toMatchObject({ outcome: 'model-post-count' });
    expect(assess(sdk, [post], [])).toMatchObject({ outcome: 'enterprise-unverified' });
    expect(assess(sdk, [post], [200], false)).toMatchObject({ outcome: 'transport-mismatch' });
    expect(assess({ ...sdk, inferenceSource: 'on_device' }, [])).toMatchObject({ outcome: 'on-device', sdk: { inferenceSource: 'on_device' } });
    expect(assess({ ...sdk, decision: { ...decision, kind: 'debit' } }, [post])).toMatchObject({ outcome: 'decision-mismatch' });
    expect(assess(null, [post])).toMatchObject({ outcome: 'sdk-refused' });
    const bad = [
      response({ error: { message: 'fixture-sensitive-value' } }, 403),
      response({ promptFeedback: { blockReason: 'SAFETY', blockReasonMessage: 'fixture-sensitive-value' } }),
      response({ candidates: [{ content: { parts: [{ text: 'fixture-sensitive-value' }] } }] }),
      inspectModelResponse(200, Buffer.alloc(1024 * 1024), row),
    ];
    expect(bad.map(item => item.state)).toEqual(['http-error', 'refused', 'invalid-response', 'oversized']);
    expect(JSON.stringify(bad)).not.toContain('fixture-sensitive-value');
    expect(assess(null, [{ ...post, response: bad[0] }])).toMatchObject({ outcome: 'http-error' });
    expect(assess(null, [{ ...post, response: bad[1] }])).toMatchObject({ outcome: 'refused' });
  });

  corpusIt('counts all frozen slots once, keeping incomplete runs and the original 20/25 threshold', async () => {
    const rows = await captureCases(bindings.corpusSha256);
    const observed = rows.map((r, index) => ({ caseId: r.caseId, outcome: 'cloud-observed',
      sdk: { decision: { kind: index < 20 ? r.expectedKind : 'unknown' } } }));
    expect(summarizeCapture(rows, observed)).toEqual({ required: 20, expected: 25, cloudObserved: 25, correct: 20, complete: true });
    observed[0].sdk.decision.kind = 'unknown';
    expect(summarizeCapture(rows, observed).correct).toBe(19);
    expect(summarizeCapture(rows, observed.slice(1))).toMatchObject({ complete: false, cloudObserved: 24 });
    expect(summarizeCapture(rows, [observed[0], ...observed.slice(0, 24)])).toMatchObject({ complete: false });
  });

  it('rejects debug configuration and existing public destinations before generating an artifact', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'marra-capture-path-'));
    try {
      await expect(prepareCapture(join(directory, 'unused'), { ...env, FIREBASE_APPCHECK_DEBUG_TOKEN: 'fixture-sensitive-value' }))
        .rejects.toThrow(/debug/i);
      await expect(prepareCapture(join(web, 'dist'), env)).rejects.toThrow(/outside/i);
      expect(readdirSync(directory)).toEqual([]);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });

  corpusIt('prepares from the real CLI, contains private metadata, and refuses stale bytes before a live attempt', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'marra-capture-cli-'));
    const site = join(directory, 'private');
    const args = ['--import', '../engine/ts/node_modules/tsx/dist/loader.mjs', 'scripts/capture-unknown-b2.ts'];
    const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
      !/^(VITE_|MARRA_UNKNOWN_|FIREBASE_APPCHECK_|DEBUG$|PWDEBUG$|NODE_DEBUG$)/i.test(name)));
    const run = (...command: string[]) => spawnSync(process.execPath, [...args, ...command], { cwd: web, env: { ...inherited, ...env }, encoding: 'utf8' });
    try {
      const prep = run('prepare', site);
      expect({ status: prep.status, stderr: prep.stderr }).toEqual({ status: 0, stderr: '' });
      const manifest = readFileSync(join(site, 'preparation.json'), 'utf8');
      expect(manifest).not.toMatch(/fixture-child-key|fixture-reader-key|fixture-site|HALVERN|[?]key=/i);
      await expect(prepareCapture(join(site, 'parent', 'assets', 'nested'), env)).rejects.toThrow(/static root/i);
      const rerun = run('prepare', site);
      expect(rerun.status).toBe(1);
      expect(readFileSync(join(site, 'preparation.json'), 'utf8')).toBe(manifest);
      writeFileSync(join(site, 'parent', 'assets', 'capture.js'), 'fixture-sensitive-value');
      const stale = run('record', site, '--i-understand-this-is-live');
      expect({ status: stale.status, stderr: stale.stderr.trim() }).toEqual({ status: 1, stderr: 'Private calibration artifact mismatch.' });
      expect(existsSync(join(site, 'capture-unreviewed.json'))).toBe(false);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });

  corpusIt('checkpoints a redacted unreviewed run with all 25 untouched slots when the offline host preflight fails', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'marra-capture-checkpoint-'));
    const site = join(directory, 'private');
    try {
      await prepareCapture(site, env);
      const fixture = join(directory, 'offline-fetch.mjs');
      writeFileSync(fixture, "globalThis.fetch = () => { throw new Error('fixture-sensitive-value?key=fixture-child-key'); };");
      const inherited = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(VITE_|MARRA_UNKNOWN_|FIREBASE_APPCHECK_|DEBUG$|PWDEBUG$|NODE_DEBUG$)/i.test(key)));
      const run = () => spawnSync(process.execPath, ['--import', '../engine/ts/node_modules/tsx/dist/loader.mjs', '--import', pathToFileURL(fixture).href,
        'scripts/capture-unknown-b2.ts', 'record', site, '--i-understand-this-is-live'], { cwd: web, env: { ...inherited, ...env }, encoding: 'utf8' });
      const result = run();
      const output = join(site, 'capture-unreviewed.json');
      const bytes = readFileSync(output);
      const report = JSON.parse(bytes.toString());
      expect(result.status).toBe(1);
      expect(report).toMatchObject({ review: 'unreviewed', failure: 'host-preflight-failed', browserVersion: null,
        preparation: { bindings }, summary: { complete: false, cloudObserved: 0, correct: 0 } });
      expect(report.cases.map((r: { caseId: string }) => r.caseId)).toEqual(Object.keys(book));
      expect(report.cases.every((r: { outcome: string; startedAt: string | null }) => r.outcome === 'not-attempted' && r.startedAt === null)).toBe(true);
      expect(readFileSync(join(site, 'capture-unreviewed.sha256'), 'utf8').trim()).toBe(sha(bytes));
      expect(bytes.toString() + result.stdout + result.stderr).not.toMatch(/fixture-sensitive|fixture-child-key|[?]key=|Authorization|X-Firebase/i);
      expect(run().status).toBe(1);
      expect(readFileSync(output)).toEqual(bytes);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });

  it('cancels a real loopback chunked gzip response when decoded bytes exceed the pinned asset length', async () => {
    const budget = 4096;
    const compressed = gzipSync('<title>Private test</title>' + ' '.repeat(384 * 1024));
    expect(compressed.length).toBeLessThan(budget);
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'Content-Encoding': 'gzip', 'Content-Type': 'text/html' });
      response.write(compressed.subarray(0, 64));
      response.end(compressed.subarray(64));
    });
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
      const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/';
      const context = await browser.newContext({ serviceWorkers: 'block' });
      const page = await context.newPage();
      let closing: Promise<void> | undefined;
      await watchStaticBudgets(await context.newCDPSession(page), new Map([[url, budget]]), () => { closing ??= context.close(); });
      try { await page.goto(url); } catch (error) { if (!closing) throw error; }
      await vi.waitFor(() => expect(closing).toBeDefined());
      await closing;
      expect(page.isClosed()).toBe(true);
    } finally {
      await browser.close();
      if (server.listening) await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    }
  });

  corpusIt.each(['valid', 'oversized', 'oversized-static', 'oversized-child-document', 'same-length-mismatch'] as const)(
    'observes the %s case through the compiled parent/channel and SDK in a network-isolated Chrome fixture', async scenario => {
    const directory = mkdtempSync(join(tmpdir(), 'marra-capture-offline-'));
    const site = join(directory, 'private');
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const manifest = await prepareCapture(site, env);
      expect(readdirSync(join(site, 'parent')).sort()).toEqual(['assets', 'index.html']);
      expect(readdirSync(join(site, 'companion')).sort()).toEqual(['assets', 'index.html']);
      expect(existsSync(join(site, 'capture-unreviewed.json'))).toBe(false);
      const parentBytes = readFileSync(join(site, 'parent', 'assets', 'capture.js'), 'utf8');
      expect(parentBytes).not.toMatch(/HALVERN|4821|fixture-child-key|kopa-1|expectedKind/);
      const rows = await captureCases(bindings.corpusSha256);
      const row = rows[0];
      const context = await browser.newContext({ serviceWorkers: 'block' });
      const staticReads = vi.fn();
      const oversizedStatic = scenario === 'oversized-static' || scenario === 'oversized-child-document';
      const changedUrl = scenario === 'oversized-child-document' ? target.companionUrl : target.parentOrigin + '/assets/capture.js';
      context.on('response', response => {
        if (oversizedStatic && response.url() === changedUrl) {
          vi.spyOn(response, 'body').mockImplementation(async () => { staticReads(); throw new Error('Oversized asset body requested'); });
        }
      });
      // Test-only challenge and transport. Every request is fulfilled or aborted locally.
      await context.addInitScript(() => {
        let callback: () => void;
        Object.defineProperty(window, 'LanguageModel', { value: undefined });
        Object.defineProperty(window, 'grecaptcha', { value: { enterprise: { ready: (fn: () => void) => fn(),
          render: (_id: string, options: { callback: () => void }) => { callback = options.callback; return 1; },
          execute: async () => { callback(); return 'fixture-sensitive-challenge'; } } } });
      });
      const posts: string[] = [];
      await context.route('**/*', async route => {
        const req = route.request();
        const url = new URL(req.url());
        const role = url.origin === target.parentOrigin ? 'parent' : url.origin + '/' === target.companionUrl ? 'companion' : null;
        if (role && req.method() === 'GET') {
          const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
          if (!Object.hasOwn(manifest.assets[role], name)) { await route.abort(); return; }
          let body = readFileSync(join(site, role, name));
          if (oversizedStatic && url.href === changedUrl) body = Buffer.concat([body, Buffer.alloc(384 * 1024, 32)]);
          if (scenario === 'same-length-mismatch' && url.href === changedUrl) body = Buffer.from(body.toString().replace('Invalid capture case', 'Invalid capture CASE'));
          await route.fulfill({ body, contentType: name.endsWith('.html') ? 'text/html' : 'text/javascript',
            headers: url.pathname === '/' ? (role === 'companion' ? companionHeaders(target.parentOrigin) : captureParentHeaders(target)) : {} });
          return;
        }
        if (req.method() === 'POST') {
          posts.push(url.hostname);
          if (url.hostname === 'content-firebaseappcheck.googleapis.com' && url.pathname.endsWith(':exchangeRecaptchaEnterpriseToken')) {
            await route.fulfill({ json: { token: 'fixture-sensitive-attestation', ttl: '3600s' } }); return;
          }
          if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith(':generateContent')) {
            expect(req.postDataBuffer()).toEqual(wire(row.shape));
            const value = { kind: 'debit', moneyProfile: 'NONE', slots: row.shape.split(' ').map(() => 'none'), phraseIds: ['private-message'] };
            const response = { candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(value) }] } }] };
            if (scenario === 'valid') await route.fulfill({ json: response });
            else await route.fulfill({ json: { ...response, fixture: 'z'.repeat(256 * 1024) }, headers: { 'Content-Length': '32' } });
            return;
          }
        }
        await route.abort();
      });
      const record = await observeCaptureCase(await context.newPage(), target, manifest, row, 0);
      if (oversizedStatic) {
        expect(staticReads).not.toHaveBeenCalled();
        expect(record).toMatchObject({ outcome: 'static-size-mismatch', sdk: null, modelPosts: [] });
        expect(posts).toEqual([]);
        return;
      }
      if (scenario === 'same-length-mismatch') {
        expect(record.outcome).toBe('browser-or-host-error');
        expect(posts).toEqual([]);
        return;
      }
      expect(record).toMatchObject({ caseId: row.caseId, outcome: scenario === 'valid' ? 'cloud-observed' : 'oversized', sdk: { inferenceSource: 'in_cloud' },
        enterprise: [200], modelPosts: [{ request: { exact: true, shape: row.shape }, response: { state: scenario === 'valid' ? 'decision' : 'oversized' } }] });
      if (scenario === 'oversized') expect(record.modelPosts[0].response.sha256).toBeNull();
      expect(posts).toEqual(['content-firebaseappcheck.googleapis.com', 'firebasevertexai.googleapis.com']);
      expect(JSON.stringify(record)).not.toMatch(/fixture-sensitive|fixture-child-key|[?]key=|X-Firebase|Authorization|HALVERN/i);
    } finally { await browser.close(); rmSync(directory, { recursive: true, force: true }); }
  }, 30_000);
});
