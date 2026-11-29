import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { judgeOrigins, judgeReportPath, newJudgeReport, preparedHosting, saveJudgeReport } from './hosting-judge-policy.ts';

const web = fileURLToPath(new URL('../', import.meta.url));
const repo = resolve(web, '..');
const origins = judgeOrigins(process.env.JUDGE_BASE_URL, process.env.JUDGE_COMPANION_URL);
const output = judgeReportPath(process.env.JUDGE_REPORT, repo);
const initial = newJudgeReport(origins);
const working = mkdtempSync(join(realpathSync(tmpdir()), 'marra-judge-run-'));
const ownReport = join(working, 'judge-result.json');
saveJudgeReport(ownReport, initial);
const privateHome = join(working, 'home');
mkdirSync(privateHome);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(path|pathext|comspec|systemroot|systemdrive|windir|programfiles(?:\(x86\))?|programw6432|temp|tmp|tmpdir|java_home|lang|lc_all|ld_library_path|display|wayland_display|xdg_runtime_dir|number_of_processors|processor_architecture|playwright_browsers_path)$/i.test(key)));
Object.assign(env, {
  HOME: privateHome, USERPROFILE: privateHome, APPDATA: privateHome, LOCALAPPDATA: privateHome, XDG_CONFIG_HOME: privateHome,
  CI: '1', NO_UPDATE_NOTIFIER: '1', GCE_METADATA_HOST: '127.0.0.1:1', FIREBASE_API_URL: 'http://127.0.0.1:1',
  FIREBASE_HOSTING_API_URL: 'http://127.0.0.1:1', FIREBASE_AUTH_URL: 'http://127.0.0.1:1', FIREBASE_TOKEN_URL: 'http://127.0.0.1:1',
  JUDGE_REPORT: ownReport, JUDGE_BASE_URL: origins.reader, JUDGE_COMPANION_URL: origins.companion,
  MARRA_JUDGE_WORK: working, MARRA_JUDGE_MODE: origins.local ? 'local' : 'provided',
});
const links = [];
// Chrome uses the OS profile directories to distinguish its fresh temporary profile from the default one.
for (const name of ['HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'])
  if (process.env[name]) env['MARRA_JUDGE_CHROME_' + name] = process.env[name];

function run(file, args, cwd) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [file, ...args], { cwd, env, stdio: 'inherit', windowsHide: true });
    child.once('error', fail);
    child.once('close', code => code === 0 ? done() : fail(new Error('Judge command failed with status ' + (code ?? 'interrupted'))));
  });
}

function copy(name) {
  const source = join(repo, name), destination = join(working, name);
  if (!lstatSync(source).isFile()) throw new Error('A regular build source is required');
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

function copySources(name) {
  if (!lstatSync(join(repo, name)).isDirectory()) throw new Error('Ordinary source directories required');
  for (const item of readdirSync(join(repo, name), { withFileTypes: true })) {
    if (item.name.startsWith('.') || /^(?:credentials|secrets[.]|google-services[.]json$|app-check-debug-token)/i.test(item.name)) continue;
    const file = name + '/' + item.name;
    if (item.isDirectory()) copySources(file);
    else if (item.isFile() && (/[.](ts|css)$/.test(file) || file === 'engine/ts/src/counterparty-prefixes.json')) copy(file);
  }
}

async function requireFreePort(port) {
  const server = createServer();
  await new Promise((done, fail) => {
    server.once('error', () => fail(new Error('A judge emulator port is already in use: ' + port)));
    server.listen({ host: '127.0.0.1', port, exclusive: true }, done);
  });
  await new Promise((done, fail) => server.close(error => error ? fail(error) : done()));
}

try {
  const deps = join(web, 'node_modules');
  if (origins.local) {
    const version = JSON.parse(readFileSync(join(deps, 'firebase-tools/package.json'), 'utf8')).version;
    if (version !== '15.37.0') throw new Error('The locked Firebase CLI 15.37.0 is required');
    env.FIREBASE_EMULATORS_PATH = resolve(process.env.FIREBASE_EMULATORS_PATH ?? join(homedir(), '.cache/firebase/emulators'));
    const jar = join(env.FIREBASE_EMULATORS_PATH, 'cloud-firestore-emulator-v1.22.0.jar');
    if (!existsSync(jar) || lstatSync(jar).size !== 136707194 ||
        createHash('sha256').update(readFileSync(jar)).digest('hex') !== '9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c')
      throw new Error('The pinned Firestore emulator must already be cached');
    // Vite's project config explicitly calls loadEnv(process.cwd()). Build in a source-only copy.
    for (const name of ['web/src', 'engine/ts/src', 'web/test/judge']) copySources(name);
    for (const name of ['package.json', 'package-lock.json', 'tsconfig.json', 'index.html', 'service-worker.js', 'vite.config.ts', 'vite.unknown.config.ts',
      'playwright.judge.config.ts', 'unknown-companion/index.html', 'unknown-companion/entry.ts', 'scripts/unknown-release.ts',
      'scripts/unknown-b2-cases.json', 'scripts/sw.mjs', 'scripts/hosting.mjs', 'scripts/hosting-judge-policy.ts',
      'public/icon.svg', 'public/manifest.webmanifest', 'public/privacy-policy.html', 'public/google-sign-in.png'])
      copy('web/' + name);
    if (existsSync(join(web, 'public/evidence.json'))) copy('web/public/evidence.json');
    for (const name of ['firebase/firebase.json', 'firebase/firestore.rules']) copy(name);
    const copiedWeb = join(working, 'web'), linked = join(copiedWeb, 'node_modules');
    symlinkSync(deps, linked, process.platform === 'win32' ? 'junction' : 'dir');
    links.push(linked);
    const npm = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
    env.VITE_FIREBASE_MODE = 'emulator';
    await run(npm, ['run', 'build'], copiedWeb);
    await run(npm, ['run', 'build:unknown'], copiedWeb);
    const configPath = join(working, 'firebase/firebase.json');
    env.MARRA_JUDGE_CONFIG = configPath;
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    const local = JSON.parse(readFileSync(join(web, 'test/emulator/firebase.json'), 'utf8'));
    config.emulators = { ...local.emulators, hosting: { host: '127.0.0.1', port: 5000 } };
    writeFileSync(configPath, JSON.stringify(config));
    writeFileSync(join(working, 'firebase/.firebaserc'), JSON.stringify({ projects: { default: 'demo-marra-web' }, targets: {
      'demo-marra-web': { hosting: { reader: ['demo-marra-judge-reader'], unknown: ['demo-marra-judge-unknown'] } },
    } }));
    await Promise.all([5000, 5005, 8080, 9099, 9150, 4400, 4500].map(requireFreePort));
    await run(join(deps, 'firebase-tools/lib/bin/firebase.js'), ['emulators:exec', '--only', 'hosting,auth,firestore',
      '--project', 'demo-marra-web', '--config', configPath, 'node node_modules/playwright/cli.js test --config playwright.judge.config.ts'], copiedWeb);
  } else {
    env.MARRA_JUDGE_CONFIG = join(repo, 'firebase/firebase.json');
    preparedHosting(JSON.parse(readFileSync(env.MARRA_JUDGE_CONFIG, 'utf8')));
    await run(join(deps, 'playwright/cli.js'), ['test', '--config', join(web, 'playwright.judge.config.ts')], web);
  }
  if (JSON.parse(readFileSync(ownReport, 'utf8')).result !== 'pass') throw new Error('The judge did not finish every step');
} catch (error) {
  const report = JSON.parse(readFileSync(ownReport, 'utf8'));
  report.result = 'fail';
  report.finishedUtc = new Date().toISOString();
  saveJudgeReport(ownReport, report);
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
} finally {
  const completed = JSON.parse(readFileSync(ownReport, 'utf8'));
  // Remove only our links and our unique temporary workspace. Never traverse the installed dependencies.
  for (const link of links) {
    if (!lstatSync(link).isSymbolicLink()) throw new Error('Unexpected judge dependency link');
    unlinkSync(link);
  }
  if (dirname(realpathSync(working)) !== realpathSync(tmpdir())) throw new Error('Unexpected judge workspace');
  rmSync(working, { recursive: true, force: true });
  saveJudgeReport(output, completed);
  process.stdout.write('Judge report ' + output + '\n');
}
