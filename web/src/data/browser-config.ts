import type { DataFirebaseOptions } from './firebase';
import { developmentProject, selectFirebaseProject } from './firebase-project';

export const isEmulatorMode = import.meta.env.VITE_FIREBASE_MODE === 'emulator';
export const browserProjectId = isEmulatorMode ? 'demo-marra-web' : selectFirebaseProject(import.meta.env.VITE_FIREBASE_PROJECT_ID);
export const isDevMode = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_MODE === 'dev' && browserProjectId === developmentProject;
export const browserDataOptions: DataFirebaseOptions = isEmulatorMode ? {} : {
  useEmulators: false,
  firebaseConfig: {
    projectId: browserProjectId,
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  },
  appCheckSiteKey: import.meta.env.VITE_APP_CHECK_SITE_KEY,
};
