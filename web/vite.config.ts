import { defineConfig, loadEnv } from 'vite';
import { unknownReaderBuild } from './scripts/unknown-release';
import { assertFirebaseProjectApp, developmentProject, selectFirebaseProject } from './src/data/firebase-project';

export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd());
  const emulators = env.VITE_FIREBASE_MODE === 'emulator';
  const dev = command === 'serve' && !isPreview && env.VITE_FIREBASE_MODE === 'dev';
  if (command === 'build' && (env.VITE_FIREBASE_MODE === 'dev' || env.VITE_APPCHECK_DEBUG_TOKEN !== undefined)) throw new Error('App Check debug configuration is forbidden in builds');
  if (!emulators) {
    const projectId = selectFirebaseProject(env.VITE_FIREBASE_PROJECT_ID);
    if (projectId !== developmentProject && (env.VITE_FIREBASE_MODE === 'dev' || env.VITE_APPCHECK_DEBUG_TOKEN !== undefined)) {
      throw new Error('App Check debug configuration is restricted to the development project');
    }
    const required = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_APP_ID', 'VITE_APP_CHECK_SITE_KEY'];
    const missing = required.filter(key => !(dev && key === 'VITE_APP_CHECK_SITE_KEY') && !env[key]?.trim());
    if (missing.length) throw new Error(`Production Firebase configuration required: ${missing.join(', ')}`);
    assertFirebaseProjectApp(projectId, { projectId, appId: env.VITE_FIREBASE_APP_ID, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN });
  }
  if (dev && !env.VITE_APPCHECK_DEBUG_TOKEN?.trim()) throw new Error('Development App Check debug token required');
  return {
    plugins: [{
      name: 'firebase-csp',
      configResolved(config) {
        if (command === 'build' && !emulators && !config.isProduction) throw new Error('Non-production NODE_ENV is forbidden in builds');
      },
      transformIndexHtml(html) {
        const configured = html.replaceAll('__FIREBASE_AUTH_DOMAIN__', emulators ? 'demo-marra-web.firebaseapp.com' : env.VITE_FIREBASE_AUTH_DOMAIN);
        if (dev) return configured.replace('connect-src ', "connect-src 'self' ws://127.0.0.1:* ");
        return emulators ? configured
          .replace('https://recaptchaenterprise.googleapis.com;', 'https://recaptchaenterprise.googleapis.com http://127.0.0.1:9099 http://127.0.0.1:8080;')
          .replace('frame-src ', 'frame-src http://127.0.0.1:9099 ') : configured;
      },
    }, unknownReaderBuild(env)],
    build: { manifest: true, target: 'es2022' },
    server: { fs: { allow: ['..'] } },
  };
});
