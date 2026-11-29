import { randomUUID } from 'node:crypto';
import { deleteApp, getApps, initializeApp } from 'firebase/app';
import { getAI } from 'firebase/ai';
import { CustomProvider, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { terminate } from 'firebase/firestore';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { initializeDataFirebase } from '../../src/data/firebase';

const sdk = vi.hoisted(() => ({ initializeAppCheck: vi.fn() }));
vi.mock('firebase/app-check', async original => ({
  ...await original<typeof import('firebase/app-check')>(),
  initializeAppCheck: sdk.initializeAppCheck,
}));

const debugToken = randomUUID();
const config = {
  projectId: 'marra-dev-r80',
  apiKey: 'placeholder-public-api-key',
  authDomain: 'marra-dev-r80.firebaseapp.com',
  appId: '1:575737209181:web:a96d18c28e57ef625808b4',
};
const judged = {
  projectId: 'marra-aad9c', apiKey: 'fixture-public-api-key', authDomain: 'auth.example.test',
  appId: '1:100000000001:web:judgedfixture',
};
const runtimes: ReturnType<typeof initializeDataFirebase>[] = [];
let originalLog: typeof console.log;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv('VITE_FIREBASE_MODE', 'dev');
  vi.stubEnv('DEV', true);
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', debugToken);
  vi.stubGlobal('self', {});
  originalLog = console.log;
  vi.spyOn(console, 'log').mockImplementation(() => {});
  sdk.initializeAppCheck.mockImplementation(() => {
    const token = Reflect.get(self, 'FIREBASE_APPCHECK_DEBUG_TOKEN');
    if (typeof token === 'string') void Promise.resolve().then(() => {
      console.log(`Firebase App Check debug token: ${token}`);
    });
  });
});

afterEach(async () => {
  await Promise.resolve();
  for (const runtime of runtimes.splice(0)) {
    await terminate(runtime.db);
    await deleteApp(runtime.app);
  }
  console.log = originalLog;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('sets the registered debug override before App Check without requiring a site key', async () => {
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  let assignedBeforeInitialization = false;
  sdk.initializeAppCheck.mockImplementationOnce(() => {
    assignedBeforeInitialization = Reflect.get(self, 'FIREBASE_APPCHECK_DEBUG_TOKEN') === debugToken;
    void Promise.resolve().then(() => console.log(`Firebase App Check debug token: ${debugToken}`));
  });
  const runtime = initializeDataFirebase({ useEmulators: false, firebaseConfig: config, persistentCache: false });
  runtimes.push(runtime);
  expect(assignedBeforeInitialization).toBe(true);
  expect(runtime.app.options.projectId).toBe('marra-dev-r80');
  expect(runtime.app.options.appId).toBe(config.appId);
  expect(sdk.initializeAppCheck).toHaveBeenCalledOnce();
  const options = sdk.initializeAppCheck.mock.calls[0][1];
  expect(options.provider).toBeInstanceOf(CustomProvider);
  expect(options.isTokenAutoRefreshEnabled).toBe(true);
  await expect(options.provider.getToken()).rejects.toThrow('App Check debug provider required');
});

it.each([undefined, '', '   '])('refuses absent or blank dev debug configuration, case %#', async token => {
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', token);
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  expect(() => initializeDataFirebase({ useEmulators: false, firebaseConfig: config, persistentCache: false }))
    .toThrow('Development App Check debug token required');
  expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
  expect(Object.hasOwn(self, 'FIREBASE_APPCHECK_DEBUG_TOKEN')).toBe(false);
});

it.each([
  { mode: 'dev', dev: false },
  { mode: 'production', dev: true },
  { mode: 'production', dev: false },
])('retains production App Check for $mode with DEV=$dev', async ({ mode, dev }) => {
  vi.stubEnv('VITE_FIREBASE_MODE', mode);
  vi.stubEnv('DEV', dev);
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  expect(() => initializeDataFirebase({ useEmulators: false, firebaseConfig: config, persistentCache: false }))
    .toThrow('Firebase registration and production App Check required');
  const runtime = initializeDataFirebase({ useEmulators: false, firebaseConfig: config, appCheckSiteKey: 'placeholder-public-site-key', persistentCache: false });
  runtimes.push(runtime);
  expect(sdk.initializeAppCheck.mock.calls[0][1].provider).toBeInstanceOf(ReCaptchaEnterpriseProvider);
  expect(Object.hasOwn(self, 'FIREBASE_APPCHECK_DEBUG_TOKEN')).toBe(false);
});

it.each([
  { firebaseConfig: { ...config, projectId: 'another-project' }, reason: 'does not match the selected project' },
  { firebaseConfig: { ...config, apiKey: '' }, reason: 'Firebase registration and production App Check required' },
])('keeps the existing Firebase project and API configuration guard, case %#', async ({ firebaseConfig, reason }) => {
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  expect(() => initializeDataFirebase({ useEmulators: false, firebaseConfig, persistentCache: false }))
    .toThrow(reason);
  expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
});

it('leaves emulators free of App Check debug configuration', async () => {
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  const runtime = initializeDataFirebase({ persistentCache: false });
  runtimes.push(runtime);
  expect(runtime.app.options.projectId).toBe('demo-marra-web');
  expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
  expect(Object.hasOwn(self, 'FIREBASE_APPCHECK_DEBUG_TOKEN')).toBe(false);
});

it('binds Enterprise App Check, Auth, Firestore and the teacher SDK to the selected judged app without a request', async () => {
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', judged.projectId);
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', undefined);
  vi.stubEnv('VITE_FIREBASE_APP_ID', judged.appId);
  const fetch = vi.fn(() => { throw new Error('Unexpected network request'); });
  vi.stubGlobal('fetch', fetch);
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  const runtime = initializeDataFirebase({ useEmulators: false, firebaseConfig: judged, appCheckSiteKey: 'fixture-site-key', persistentCache: false });
  runtimes.push(runtime);
  expect(runtime.app.options).toEqual(judged);
  expect(runtime.auth.app).toBe(runtime.app);
  expect(runtime.db.app).toBe(runtime.app);
  expect(getAI(runtime.app).app).toBe(runtime.app);
  expect(sdk.initializeAppCheck.mock.calls[0][0]).toBe(runtime.app);
  expect(sdk.initializeAppCheck.mock.calls[0][1].provider).toBeInstanceOf(ReCaptchaEnterpriseProvider);
  expect(fetch).not.toHaveBeenCalled();
  expect(Object.hasOwn(self, 'FIREBASE_APPCHECK_DEBUG_TOKEN')).toBe(false);
});

it.each([
  { name: 'other selected project', project: 'marra-aad9c', options: config },
  { name: 'judged without explicit selection', project: undefined, options: judged },
  { name: 'unrelated project', project: 'not-marra', options: { ...judged, projectId: 'not-marra' } },
  { name: 'emulator project', project: 'demo-marra-web', options: { ...judged, projectId: 'demo-marra-web' } },
  { name: 'dev app number under judged', project: 'marra-aad9c', options: { ...judged, appId: config.appId } },
  { name: 'foreign app number under dev', project: 'marra-dev-r80', options: { ...config, appId: judged.appId } },
  { name: 'different registered web app', project: 'marra-aad9c', options: { ...judged, appId: '1:100000000001:web:otherfixture' }, registeredAppId: judged.appId },
  { name: 'different sender number', project: 'marra-aad9c', options: { ...judged, messagingSenderId: '100000000002' } },
  { name: 'foreign Firebase auth host', project: 'marra-aad9c', options: { ...judged, authDomain: config.authDomain } },
  { name: 'non-web app', project: 'marra-aad9c', options: { ...judged, appId: '1:100000000001:android:fixture' } },
  { name: 'missing web app', project: 'marra-aad9c', options: { ...judged, appId: undefined } },
  { name: 'missing auth domain', project: 'marra-aad9c', options: { ...judged, authDomain: undefined } },
  { name: 'missing API key', project: 'marra-aad9c', options: { ...judged, apiKey: '  ' } },
])('rejects $name before creating a Firebase app or provider', async ({ project, options, registeredAppId }) => {
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', project);
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', undefined);
  vi.stubEnv('VITE_FIREBASE_APP_ID', registeredAppId);
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  const apps = getApps();
  expect(() => runtimes.push(initializeDataFirebase({ useEmulators: false, firebaseConfig: options, appCheckSiteKey: 'fixture-site-key', persistentCache: false })))
    .toThrow();
  expect(getApps()).toEqual(apps);
  expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
});

it.each(['dev server', 'missing site key', 'page debug override'])('refuses judged initialization with %s', async reason => {
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', judged.projectId);
  vi.stubEnv('VITE_FIREBASE_MODE', reason === 'dev server' ? 'dev' : 'production');
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', reason === 'dev server' ? debugToken : undefined);
  if (reason === 'page debug override') vi.stubGlobal('self', { FIREBASE_APPCHECK_DEBUG_TOKEN: true });
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  const apps = getApps();
  expect(() => runtimes.push(initializeDataFirebase({ useEmulators: false, firebaseConfig: judged,
    appCheckSiteKey: reason === 'missing site key' ? '   ' : 'fixture-site-key', persistentCache: false }))).toThrow();
  expect(getApps()).toEqual(apps);
  expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
});

it('rejects a previously initialized named app bound to the other project before starting services', async () => {
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', judged.projectId);
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', undefined);
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  const app = initializeApp(config, 'project-collision');
  try {
    expect(() => initializeDataFirebase({ useEmulators: false, appName: app.name, firebaseConfig: judged, appCheckSiteKey: 'fixture-site-key' }))
      .toThrow('duplicate-app');
    expect(getApps().find(current => current.name === app.name)?.options).toEqual(config);
    expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
  } finally { await deleteApp(app); }
});

it.each([
  { setting: 'VITE_FIREBASE_API_KEY', value: 'other-public-api-key' },
  { setting: 'VITE_FIREBASE_AUTH_DOMAIN', value: 'other-auth.example.test' },
  { setting: 'VITE_APP_CHECK_SITE_KEY', value: 'other-enterprise-site-key' },
])('refuses options crossing the registered $setting before starting services', async ({ setting, value }) => {
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', judged.projectId);
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', undefined);
  vi.stubEnv(setting, value);
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  expect(() => runtimes.push(initializeDataFirebase({ useEmulators: false, firebaseConfig: judged,
    appCheckSiteKey: 'fixture-site-key', persistentCache: false }))).toThrow('configured web registration');
  expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
});

it('suppresses only the SDK secret message and restores logging across overlapping initializations', async () => {
  const log = console.log;
  const { initializeDataFirebase } = await import('../../src/data/firebase');
  for (const appName of ['dev-log-first', 'dev-log-second']) {
    runtimes.push(initializeDataFirebase({ useEmulators: false, firebaseConfig: config, appName, persistentCache: false }));
  }
  console.log('Unrelated diagnostic');
  await Promise.resolve();
  expect(log).toHaveBeenCalledExactlyOnceWith('Unrelated diagnostic');
  expect(console.log).toBe(log);
});
