import { deleteApp } from 'firebase/app';
import { terminate } from 'firebase/firestore';
import { afterEach, expect, it, vi } from 'vitest';
import { initializeDataFirebase } from '../../src/data/firebase';

afterEach(() => vi.unstubAllEnvs());

it.each([undefined, '', 'production', 'dev', 'emualtor', 'emulator'])('requires explicit emulator opt-in for browser mode %j', async mode => {
  vi.stubEnv('VITE_FIREBASE_MODE', mode);
  vi.resetModules();
  const { isEmulatorMode, browserDataOptions } = await import('../../src/data/browser-config');
  expect(isEmulatorMode).toBe(mode === 'emulator');
  expect(browserDataOptions.useEmulators).toBe(mode === 'emulator' ? undefined : false);
});

it.each([
  { mode: 'dev', dev: true, expected: true },
  { mode: 'dev', dev: false, expected: false },
  { mode: 'production', dev: true, expected: false },
  { mode: 'emulator', dev: true, expected: false },
  { mode: undefined, dev: true, expected: false },
])('enables dev project mode only for $mode with DEV=$dev', async ({ mode, dev, expected }) => {
  vi.stubEnv('VITE_FIREBASE_MODE', mode);
  vi.stubEnv('DEV', dev);
  vi.resetModules();
  const { isDevMode } = await import('../../src/data/browser-config');
  expect(isDevMode).toBe(expected);
});

it.each([
  { selected: undefined, expected: 'marra-dev-r80', appId: '1:575737209181:web:devfixture' },
  { selected: 'marra-dev-r80', expected: 'marra-dev-r80', appId: '1:575737209181:web:devfixture' },
  { selected: 'marra-aad9c', expected: 'marra-aad9c', appId: '1:100000000001:web:judgedfixture' },
])('passes the public registration unchanged to the selected project $expected', async ({ selected, expected, appId }) => {
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', selected);
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'fixture-public-api-key');
  vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'auth.example.test');
  vi.stubEnv('VITE_FIREBASE_APP_ID', appId);
  vi.stubEnv('VITE_APP_CHECK_SITE_KEY', 'fixture-site-key');
  vi.resetModules();
  const { browserDataOptions } = await import('../../src/data/browser-config');
  expect(browserDataOptions).toEqual({ useEmulators: false, firebaseConfig: {
    projectId: expected, apiKey: 'fixture-public-api-key', authDomain: 'auth.example.test', appId,
  }, appCheckSiteKey: 'fixture-site-key' });
});

it.each(['demo-marra-web', 'unrelated-project', '', ' marra-aad9c'])('rejects unsupported live selection %j', async selected => {
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', selected);
  vi.resetModules();
  await expect(import('../../src/data/browser-config')).rejects.toThrow('Unsupported Firebase project');
});

it('pins an emulator browser to demo-marra-web even with a live target in its environment', async () => {
  vi.stubEnv('VITE_FIREBASE_MODE', 'emulator');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'marra-aad9c');
  vi.resetModules();
  const { browserDataOptions } = await import('../../src/data/browser-config');
  expect(browserDataOptions).toEqual({});
  const runtime = initializeDataFirebase({ ...browserDataOptions, appName: 'pinned-browser-emulator', persistentCache: false });
  try {
    expect(runtime.app.options.projectId).toBe('demo-marra-web');
    expect(() => initializeDataFirebase({ useEmulators: true, firebaseConfig: { projectId: 'marra-aad9c' } }))
      .toThrow('Emulators require demo-marra-web');
  } finally {
    await terminate(runtime.db);
    await deleteApp(runtime.app);
  }
});

it('default emulator config supplies the app ID required by Firebase AI construction', async () => {
  const runtime = initializeDataFirebase({ persistentCache: false, appName: 'config-default-app-id' });
  try {
    expect(runtime.app.options.projectId).toBe('demo-marra-web');
    expect(runtime.app.options.appId).toBe('1:000000000000:web:demo-marra-web');
  } finally {
    await terminate(runtime.db);
    await deleteApp(runtime.app);
  }
});

it.each([{}, { useEmulators: true }])('refuses emulators in a production build with %j', options => {
  vi.stubEnv('PROD', true);
  vi.stubEnv('VITE_FIREBASE_MODE', 'production');
  expect(() => initializeDataFirebase({ ...options, persistentCache: false, appName: 'production-no-emulator' }))
    .toThrow('Emulators are excluded from production builds');
});

it('keeps emulators in an emulator-mode production build', async () => {
  vi.stubEnv('PROD', true);
  vi.stubEnv('VITE_FIREBASE_MODE', 'emulator');
  const runtime = initializeDataFirebase({ persistentCache: false, appName: 'emulator-mode-build' });
  try {
    expect(runtime.app.options.projectId).toBe('demo-marra-web');
  } finally {
    await terminate(runtime.db);
    await deleteApp(runtime.app);
  }
});
