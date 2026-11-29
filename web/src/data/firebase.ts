import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { CustomProvider, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInAnonymously, signInWithPopup, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { createDataClient, type DataClientOptions } from './index';
import { assertFirebaseProjectApp, developmentProject, selectFirebaseProject } from './firebase-project';
import { recordLibrarySource } from './library-source';
export interface DataFirebaseOptions {
  firebaseConfig?: FirebaseOptions;
  useEmulators?: boolean;
  persistentCache?: boolean;
  appCheckSiteKey?: string;
  appName?: string;
  approveOutbound?: DataClientOptions['approveOutbound'];
  onOutbound?: DataClientOptions['onOutbound'];
  canaries?: readonly string[];
  emulatorHost?: string;
  firestorePort?: number;
  authPort?: number;
}
export function initializeDataFirebase(options: DataFirebaseOptions = {}) {
  const emulatorBuild = import.meta.env?.PROD !== true || import.meta.env.VITE_FIREBASE_MODE === 'emulator';
  if (!emulatorBuild && options.useEmulators !== false) throw new Error('Emulators are excluded from production builds');
  const emulators = emulatorBuild && options.useEmulators !== false;
  const dev = import.meta.env?.DEV === true && import.meta.env.VITE_FIREBASE_MODE === 'dev';
  const config: FirebaseOptions = options.firebaseConfig ?? (emulatorBuild ? {
    projectId: 'demo-marra-web', apiKey: 'demo-marra-web-placeholder', authDomain: 'demo-marra-web.firebaseapp.com',
    appId: '1:000000000000:web:demo-marra-web',
  } : {});
  if (emulators && config.projectId !== 'demo-marra-web') throw new Error('Emulators require demo-marra-web');
  if (!emulators) {
    const project = selectFirebaseProject(import.meta.env?.VITE_FIREBASE_PROJECT_ID);
    assertFirebaseProjectApp(project, config);
    if (!config.apiKey?.trim() || !config.authDomain?.trim() || (!dev && !options.appCheckSiteKey?.trim())) {
      throw new Error('Firebase registration and production App Check required');
    }
    const registration = [
      [config.appId, import.meta.env?.VITE_FIREBASE_APP_ID],
      [config.apiKey, import.meta.env?.VITE_FIREBASE_API_KEY],
      [config.authDomain, import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN],
      [options.appCheckSiteKey, dev ? undefined : import.meta.env?.VITE_APP_CHECK_SITE_KEY],
    ];
    if (registration.some(([actual, configured]) => configured !== undefined && actual !== configured)) {
      throw new Error('Firebase options differ from the configured web registration');
    }
    if (project !== developmentProject && (import.meta.env?.VITE_FIREBASE_MODE === 'dev' || import.meta.env?.VITE_APPCHECK_DEBUG_TOKEN !== undefined)) {
      throw new Error('App Check debug configuration is restricted to the development project');
    }
    if (!dev && typeof self !== 'undefined' && 'FIREBASE_APPCHECK_DEBUG_TOKEN' in self) throw new Error('Enterprise App Check required');
    if (dev && !import.meta.env.VITE_APPCHECK_DEBUG_TOKEN?.trim()) throw new Error('Development App Check debug token required');
  }
  const app = initializeApp(config, options.appName);
  if (!emulators) {
    if (dev) {
      (self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
      const log = console.log;
      console.log = (...args: unknown[]) => {
        if (args.length === 1 && args[0] === `Firebase App Check debug token: ${import.meta.env.VITE_APPCHECK_DEBUG_TOKEN}`) console.log = log;
        else log(...args);
      };
    }
    initializeAppCheck(app, {
      provider: dev ? new CustomProvider({ getToken: async () => { throw new Error('App Check debug provider required'); } }) : new ReCaptchaEnterpriseProvider(options.appCheckSiteKey!),
      isTokenAutoRefreshEnabled: true,
    });
  }
  const auth = getAuth(app);
  const persistent = options.persistentCache ?? typeof window !== 'undefined';
  const db = initializeFirestore(app, { localCache: persistent ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache() });
  if (emulators) {
    const host = options.emulatorHost ?? '127.0.0.1';
    connectAuthEmulator(auth, `http://${host}:${options.authPort ?? 9099}`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, options.firestorePort ?? 8080);
  }
  const client = createDataClient({ db, auth, approveOutbound: options.approveOutbound, onOutbound: options.onOutbound, canaries: options.canaries });
  recordLibrarySource(client, emulators);
  return { app, auth, db, client };
}
export function signInGoogle(auth: Auth) { return signInWithPopup(auth, new GoogleAuthProvider()); }
export async function signInReader(auth: Auth) {
  await auth.authStateReady();
  return auth.currentUser ?? (await signInAnonymously(auth)).user;
}
