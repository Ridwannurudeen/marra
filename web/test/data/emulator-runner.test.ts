import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';

const source = readFileSync(new URL('../../scripts/emulator.mjs', import.meta.url), 'utf8').replace(/^import .*;\r?$/gm, '');
const config = readFileSync(new URL('../emulator/firebase.json', import.meta.url), 'utf8');
const legacy = readFileSync(new URL('../legacy-emulator/firestore-6.1.rules', import.meta.url));
const androidSource = readFileSync(new URL('../../scripts/android-client.mjs', import.meta.url), 'utf8').replace(/^import .*;\r?$/gm, '');
const cachedJarSha = '9B6498B7F62714D67F48F59B3818883CD682DBCD46B9F59511DE81C97BB5166C';
const cachedJar = Buffer.from('synthetic cached Firestore binary');
const emulatorSource = () => source.replace(cachedJarSha, createHash('sha256').update(cachedJar).digest('hex').toUpperCase());
const nativeClass = 'xyz.marra.android.data.FirebaseProtocolClientIntegrationTest';
const nativeMethods = ['nativeTransactionsPreserveDisclosureNullDeletionRetirementAndRetrust', 'changedUsageDuringApprovalRefusesTheStaleOuterTransactionWithoutACharge'];
const nativeOutput = nativeMethods.map((method, index) => [1, 0].map(code =>
  `INSTRUMENTATION_STATUS: class=${nativeClass}\nINSTRUMENTATION_STATUS: test=${method}\nINSTRUMENTATION_STATUS: id=AndroidJUnitRunner\nINSTRUMENTATION_STATUS: numtests=2\nINSTRUMENTATION_STATUS: current=${index + 1}\nINSTRUMENTATION_STATUS_CODE: ${code}\n`).join('')).join('') +
  'INSTRUMENTATION_RESULT: stream=\nTime: 0.1\n\nOK (2 tests)\n\nINSTRUMENTATION_CODE: -1\n';

it.each(['emulator', 'e2e', 'android'])('keeps concurrent %s and legacy launches on their own rules and cleanup paths', async mode => {
  const files = new Map<string, string>();
  const launches: { mode: string; path: string; args: string[]; child: EventEmitter }[] = [];
  let ready!: () => void;
  let closing = false;
  const started = new Promise<void>(resolve => { ready = resolve; });
  const run = (mode: string, pid: number): Promise<void> => runInNewContext(`(async () => {${emulatorSource()}\n})()`, {
    process: { argv: ['node', 'scripts/emulator.mjs', mode], pid, execPath: process.execPath, env: {}, stdout: { write() {} } },
    createHash, resolve, homedir: () => '/synthetic-home', stat: async () => ({ size: 136707194 }),
    readFile: async (path: string) => path === 'node_modules/firebase-tools/package.json' ? '{"version":"15.37.0"}' : path === 'test/emulator/firebase.json' ? config
      : path.endsWith('cloud-firestore-emulator-v1.22.0.jar') ? cachedJar
      : path === resolve('test/legacy-emulator/firestore-6.1.rules') ? legacy : Buffer.from('current rules'),
    writeFile: async (path: string, content: string) => { files.set(path, content); },
    unlink: async (path: string) => { if (!files.delete(path)) throw new Error('Another runner removed this runtime config'); },
    setTimeout: async () => { throw new Error('Mocked ports must be free'); },
    createServer: () => Object.assign(new EventEmitter(), {
      listen(options: { host: string; port: number; exclusive: boolean }, done: () => void) {
        expect(options.host).toBe('127.0.0.1');
        expect(options.exclusive).toBe(true);
        expect([8080, 8088, 9099]).toContain(options.port);
        queueMicrotask(done);
      },
      close(done: (error?: Error) => void) { queueMicrotask(() => done()); },
    }),
    spawn: (_executable: string, args: string[]) => {
      const child = new EventEmitter();
      launches.push({ mode, path: args[args.indexOf('--config') + 1], args, child });
      if (launches.length === 2) ready();
      if (closing) queueMicrotask(() => child.emit('exit', 1));
      return child;
    },
  });
  const current = run(mode, 101), old = run('legacy', 202);
  const settled = Promise.allSettled([current, old]);
  try {
    await Promise.race([started, current]);
    const first = launches.find(launch => launch.mode === mode)!;
    const second = launches.find(launch => launch.mode === 'legacy')!;
    expect(first.path).not.toBe(second.path);
    expect(first.args[first.args.indexOf('--project') + 1]).toBe(mode === 'android' ? 'demo-marra-android' : 'demo-marra-web');
    if (mode === 'android') expect(first.args.at(-1)).toBe('node scripts/android-client.mjs');
    expect(JSON.parse(files.get(first.path)!).firestore.rules).toBe(resolve('test/emulator', JSON.parse(config).firestore.rules));
    expect(JSON.parse(files.get(second.path)!).firestore.rules).toBe(resolve('test/legacy-emulator/firestore-6.1.rules'));
    first.child.emit('exit', 0);
    await current;
    expect(files.has(first.path)).toBe(false);
    expect(files.has(second.path)).toBe(true);
    second.child.emit('exit', 0);
    await old;
    expect(files.size).toBe(0);
  } finally {
    closing = true;
    for (const launch of launches) launch.child.emit('exit', 1);
    await settled;
  }
});

it('rejects a same-size cached emulator with the wrong SHA before launching or writing configuration', async () => {
  expect(source).toContain(cachedJarSha);
  let writes = 0, launches = 0;
  const execution = runInNewContext(`(async () => {${emulatorSource()}\n})()`, {
    process: { argv: ['node', 'scripts/emulator.mjs', 'android'], env: {} },
    createHash, resolve, homedir: () => '/synthetic-home', stat: async () => ({ size: 136707194 }),
    readFile: async (path: string) => path === 'node_modules/firebase-tools/package.json' ? '{"version":"15.37.0"}' : Buffer.from('corrupted cached Firestore binary'),
    writeFile: async () => { writes++; }, spawn: () => { launches++; },
  });
  await expect(execution).rejects.toThrow(/SHA/);
  expect(writes).toBe(0);
  expect(launches).toBe(0);
});

it('refuses a legacy suite on different active emulator rules before deleting or seeding any documents', async () => {
  const file = new URL('../legacy-emulator/withdrawal.test.ts', import.meta.url);
  const compiled = transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
  }).outputText.replace(/^import .*;\r?$/gm, '').replaceAll('import.meta.url', JSON.stringify(file.href)).replace(/^export \{\};?\r?$/gm, '');
  const requests: string[] = [];
  let setup!: () => Promise<void>;
  runInNewContext(compiled, {
    createHash, readFileSync, URL, expect,
    process: { env: { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' } },
    describe: (_title: string, define: () => void) => define(),
    beforeAll: (callback: () => Promise<void>) => { setup = callback; },
    afterAll() {}, it() {}, initializeDataFirebase: () => ({}),
    fetch: async (url: string) => {
      requests.push(url);
      return { ok: true, json: async () => ({ rules: { files: [{ content: 'different current emulator rules' }] } }) };
    },
  });
  await expect(setup()).rejects.toThrow();
  expect(requests).toEqual(['http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web:ruleCoverage']);
});

it.each(['wrong-project', 'wrong-apk', 'wrong-rules', 'multiple-instrumentations', 'existing-package', 'late-package', 'empty-pm', 'malformed-pm', 'install-race', 'conflicting-reverse', 'instrumentation-failure', 'bare-ok', 'unrelated-status', 'wrong-method', 'premature-terminal', 'cleanup-remove-failure', 'cleanup-list-failure', 'success'])('guards native client execution at the %s boundary', async scenario => {
  const rules = readFileSync(new URL('../../../firebase/firestore.rules', import.meta.url));
  const calls: string[][] = [];
  const seeds: object[] = [];
  const owned = new Set<string>();
  let initialized = false;
  let replaced = false, reverseLists = 0;
  const execution: Promise<void> = runInNewContext(`(async () => {${androidSource}\n})()`, {
    assert, createHash, resolve, AbortSignal, AggregateError,
    process: { env: { GCLOUD_PROJECT: scenario === 'wrong-project' ? 'real-project' : 'demo-marra-android',
      FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      MARRA_ANDROID_SERIAL: 'synthetic-device', ANDROID_HOME: '/synthetic-sdk' }, platform: 'win32', stdout: { write() {} } },
    access: async () => {}, readFile: async () => rules,
    execFileSync: (_executable: string, args: string[]) => args[1] === 'xmltree'
      ? scenario === 'multiple-instrumentations'
        ? 'E: manifest\n  E: instrumentation\n    A: android:name(0x1)="androidx.test.runner.AndroidJUnitRunner"\n    A: android:targetPackage(0x2)="unrelated.package"\n  E: instrumentation\n    A: android:name(0x1)="unrelated.Runner"\n    A: android:targetPackage(0x2)="xyz.marra.android.emulator"'
        : 'E: manifest\n  E: instrumentation\n    A: android:targetPackage(0x1)="xyz.marra.android.emulator"\n    A: android:name(0x2)="androidx.test.runner.AndroidJUnitRunner"'
      : args[2].endsWith('androidTest.apk') ? "package: name='xyz.marra.android.emulator.test'"
      : `package: name='${scenario === 'wrong-apk' ? 'xyz.marra.android' : 'xyz.marra.android.emulator'}'\napplication-debuggable`,
    fetch: async (url: string) => {
      expect(url).toBe('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-android:ruleCoverage');
      return { status: 200, json: async () => ({ rules: { files: [{ content: scenario === 'wrong-rules' ? 'wrong' : rules.toString() }] } }) };
    },
    initializeTestEnvironment: async (options: object) => {
      initialized = true;
      expect(options).toEqual({ projectId: 'demo-marra-android', firestore: { host: '127.0.0.1', port: 8080 } });
      return { cleanup: async () => {} };
    },
    baseSeed: () => ({ 'settings/security': {}, 'settings/contracts': {}, 'models/excluded': {} }),
    seedDocuments: async (_environment: object, documents: object) => { seeds.push(documents); },
    spawn: (_executable: string, args: string[]) => {
      calls.push(args);
      expect(args.slice(0, 2)).toEqual(['-s', 'synthetic-device']);
      const command = args.slice(2);
      let output = '';
      let code = 0;
      if (command[0] === 'get-state') output = 'device\n';
      else if (command[0] === 'shell' && command[1] === 'pm') output = scenario === 'existing-package' ? 'package:xyz.marra.android.emulator\n'
        : scenario === 'late-package' ? 'package:xyz.marra.android.' : scenario === 'empty-pm' ? ''
        : scenario === 'malformed-pm' ? 'Error: package manager unavailable' : 'package:android\npackage:com.android.settings\n';
      else if (command[0] === 'reverse') {
        if (command[1] === '--list') {
          reverseLists++;
          output = scenario === 'conflicting-reverse' ? 'device tcp:8080 tcp:8888\n'
            : [...owned].map(endpoint => `device ${endpoint} ${endpoint}`).join('\n');
          if (scenario === 'cleanup-list-failure' && reverseLists === 3) { code = 1; output = 'cleanup list failed'; }
        }
        else if (command[1] === '--no-rebind') owned.add(command[2]);
        else if (command[1] === '--remove') {
          expect(owned.has(command[2])).toBe(true);
          if (scenario === 'cleanup-remove-failure' && command[2] === 'tcp:9099') { code = 1; output = 'cleanup remove failed'; }
          else owned.delete(command[2]);
        }
      } else if (command[0] === 'install') {
        if (scenario === 'install-race' && command.includes('-R')) { code = 1; output = 'Failure [INSTALL_FAILED_ALREADY_EXISTS]'; }
        else { replaced ||= scenario === 'install-race'; output = 'Success'; }
      } else if (command[0] === 'shell' && command[1] === 'am') output = ['instrumentation-failure', 'cleanup-remove-failure', 'cleanup-list-failure'].includes(scenario) ? 'FAILURES!!!\nTests run: 2, Failures: 1'
        : scenario === 'bare-ok' ? 'OK (2 tests)\nINSTRUMENTATION_CODE: -1\n'
        : scenario === 'unrelated-status' ? nativeOutput.replaceAll(nativeClass, 'unrelated.Test')
        : scenario === 'wrong-method' ? nativeOutput.replaceAll(nativeMethods[1], 'unrelatedMethod')
        : scenario === 'premature-terminal' ? 'INSTRUMENTATION_CODE: -1\n' + nativeOutput : nativeOutput;
      const stream = () => Object.assign(new EventEmitter(), { setEncoding() {} });
      const child = Object.assign(new EventEmitter(), { stdout: stream(), stderr: stream() });
      queueMicrotask(() => {
        child.stdout.emit('data', output); child.emit('exit', code);
        queueMicrotask(() => {
          if (scenario === 'late-package' && command[0] === 'shell' && command[1] === 'pm') child.stdout.emit('data', 'emulator\n');
          child.emit('close', code);
        });
      });
      return child;
    },
  });
  const failure = await execution.then(() => null, (error: Error & { errors?: Error[] }) => error);
  if (scenario === 'success') expect(failure).toBeNull();
  else expect(failure).not.toBeNull();
  expect(replaced).toBe(false);
  if (['wrong-project', 'wrong-apk', 'wrong-rules', 'multiple-instrumentations'].includes(scenario)) {
    expect(initialized).toBe(false);
    expect(seeds).toEqual([]);
    expect(calls).toEqual([]);
  } else {
    expect(seeds).toEqual([{ 'settings/security': {}, 'settings/contracts': {} }]);
    if (scenario.startsWith('cleanup-')) {
      expect(owned.has('tcp:8080')).toBe(false);
      expect(owned.has('tcp:9099')).toBe(true);
      expect(failure?.errors?.some(error => error.message.includes('Native instrumentation reported a failure'))).toBe(true);
      expect(failure?.errors?.some(error => error.message.includes('cleanup'))).toBe(true);
    } else expect(owned.size).toBe(0);
    const installs = calls.filter(call => call[2] === 'install');
    const noInstall = ['existing-package', 'late-package', 'empty-pm', 'malformed-pm', 'conflicting-reverse'].includes(scenario);
    expect(installs).toHaveLength(noInstall ? 0 : scenario === 'install-race' ? 1 : 2);
    for (const install of installs) expect(install[3]).toBe('-R');
    if (!noInstall && scenario !== 'install-race') expect(calls.find(call => call.includes('instrument'))).toEqual([
      '-s', 'synthetic-device', 'shell', 'am', 'instrument', '-w', '-r', '-e', 'class',
      'xyz.marra.android.data.FirebaseProtocolClientIntegrationTest',
      'xyz.marra.android.emulator.test/androidx.test.runner.AndroidJUnitRunner',
    ]);
  }
});
