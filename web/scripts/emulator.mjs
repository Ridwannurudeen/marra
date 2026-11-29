import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, stat, writeFile, unlink } from 'node:fs/promises';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { setTimeout } from 'node:timers/promises';

const mode = process.argv[2];
if (!['emulator', 'legacy', 'e2e', 'android'].includes(mode)) throw new Error('Expected emulator, legacy, e2e or android');
if (mode === 'android') {
  if (JSON.parse(await readFile('node_modules/firebase-tools/package.json', 'utf8')).version !== '15.37.0') throw new Error('Expected the installed Firebase CLI 15.37.0');
  const cached = resolve(process.env.FIREBASE_EMULATORS_PATH || resolve(homedir(), '.cache/firebase/emulators'), 'cloud-firestore-emulator-v1.22.0.jar');
  if ((await stat(cached)).size !== 136707194) throw new Error('The pinned Firestore 1.22.0 emulator must already be cached; downloads are not allowed');
  if (createHash('sha256').update(await readFile(cached)).digest('hex').toUpperCase() !== '9B6498B7F62714D67F48F59B3818883CD682DBCD46B9F59511DE81C97BB5166C') throw new Error('Cached Firestore emulator SHA-256 differs from the pinned CLI artifact');
}
const config = JSON.parse(await readFile('test/emulator/firebase.json', 'utf8'));
// Legacy source: 74165e7b0f956fe738a3a28ff0460be721b52949:firebase/firestore.rules.
config.firestore.rules = mode === 'legacy' ? resolve('test/legacy-emulator/firestore-6.1.rules')
  : resolve('test/emulator', config.firestore.rules);
const rulesHash = createHash('sha256').update(await readFile(config.firestore.rules)).digest('hex');
if (mode === 'legacy' && rulesHash !== 'd0da3268aef374ec4d8bb2f0b4304d130ba34e580ffb3576f0f023f85735ee2f') throw new Error('Legacy 6.1 rules fixture differs from the pinned source');
process.stdout.write(`Firestore rules SHA-256 ${rulesHash}: ${config.firestore.rules}\n`);
// Check every Firestore/Auth lane before starting either suite; never share emulators.
async function free(port) {
  const server = createServer();
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen({ host: '127.0.0.1', port, exclusive: true }, resolve); });
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    return true;
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    return false;
  }
}
while (!(await Promise.all([8080, 8088, 9099].map(free))).every(Boolean)) {
  process.stdout.write('Waiting for emulator ports 8080, 8088 and 9099 to be free.\n');
  await setTimeout(5000);
}
const runtime = `test/emulator/firebase.runtime.${process.pid}.json`;
await writeFile(runtime, JSON.stringify(config));
try {
  const command = mode === 'emulator'
    ? 'node node_modules/vitest/vitest.mjs run --config test/emulator/vitest.config.ts'
    : mode === 'legacy' ? 'node node_modules/vitest/vitest.mjs run --config test/legacy-emulator/vitest.config.ts'
    : mode === 'android' ? 'node scripts/android-client.mjs'
    : 'node node_modules/playwright/cli.js test';
  const child = spawn(process.execPath, ['node_modules/firebase-tools/lib/bin/firebase.js', 'emulators:exec', '--config', runtime, '--project', mode === 'android' ? 'demo-marra-android' : 'demo-marra-web', '--only', 'auth,firestore', command], { stdio: 'inherit', windowsHide: true });
  process.exitCode = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', code => resolve(code ?? 1)); });
} finally {
  await unlink(runtime);
}
