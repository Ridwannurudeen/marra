import { createHash } from 'node:crypto';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { DocumentReference } from 'firebase-admin/firestore';
import { intendedDocuments, validateModelKey } from './intended.mjs';
import { GateReceiptError, loadGateReceipt } from './receipt.mjs';

export class SeedError extends Error {}

export function parseOptions(args) {
  let parsed;
  try {
    parsed = parseArgs({ args, strict: true, allowPositionals: true, tokens: true, options: {
      project: { type: 'string' }, 'model-key': { type: 'string' }, 'gate-receipt': { type: 'string' }, yes: { type: 'boolean' },
    } });
  } catch {
    throw new SeedError('Invalid arguments; use [plan|apply|verify|set-model-key] --project <project> --model-key <key> --gate-receipt <path> [--yes]');
  }
  const flags = parsed.tokens.filter(token => token.kind === 'option').map(token => token.name);
  if (new Set(flags).size !== flags.length) throw new SeedError('Duplicate flags are not allowed');
  const command = parsed.positionals[0] ?? 'plan';
  if (parsed.positionals.length > 1 || !['plan', 'apply', 'verify', 'set-model-key'].includes(command)) throw new SeedError('Unknown command');
  const project = parsed.values.project;
  if (!['marra-dev-r80', 'marra-aad9c'].includes(project)) throw new SeedError('--project must be marra-dev-r80 or marra-aad9c');
  try { validateModelKey(parsed.values['model-key']); }
  catch { throw new SeedError('--model-key must contain 1–128 ASCII letters, digits, dots, underscores or hyphens'); }
  const yes = parsed.values.yes === true;
  if (['apply', 'set-model-key'].includes(command) && !yes) throw new SeedError(`${command} requires --yes`);
  const gateReceiptPath = parsed.values['gate-receipt'];
  if (command !== 'set-model-key' && !gateReceiptPath) throw new SeedError('--gate-receipt is required for plan, apply and verify');
  return { command, project, modelKey: parsed.values['model-key'], gateReceiptPath, yes };
}

export function assertProductionEnvironment(environment) {
  if (Object.entries(environment).some(([key, value]) => value !== undefined && /EMULATOR/i.test(key))) throw new SeedError('Emulator environment variables must be unset');
  if (Object.entries(environment).some(([key, value]) => value !== undefined && key.toUpperCase() === 'GOOGLE_APPLICATION_CREDENTIALS')) throw new SeedError('GOOGLE_APPLICATION_CREDENTIALS must be unset; use owner ADC login');
}

export function canonicalJSON(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (value instanceof DocumentReference) return canonicalJSON({ $reference: [value.firestore.projectId, value.firestore.databaseId, value.path] });
  if (typeof value.toJSON === 'function') return canonicalJSON(value.toJSON());
  if (Array.isArray(value)) return `[${value.map(canonicalJSON).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJSON(value[key])}`).join(',')}}`;
}

export const canonicalSHA256 = value => createHash('sha256').update(canonicalJSON(value), 'utf8').digest('hex');

export function safeErrorCode(error) {
  const code = error?.code;
  if (Number.isInteger(code) && code >= 1 && code <= 16) return code;
  const grpc = 'CANCELLED UNKNOWN INVALID_ARGUMENT DEADLINE_EXCEEDED NOT_FOUND ALREADY_EXISTS PERMISSION_DENIED RESOURCE_EXHAUSTED FAILED_PRECONDITION ABORTED OUT_OF_RANGE UNIMPLEMENTED INTERNAL UNAVAILABLE DATA_LOSS UNAUTHENTICATED'.split(' ');
  const sdk = [
    ...'app-deleted duplicate-app invalid-argument internal-error invalid-app-name invalid-app-options invalid-credential network-error network-timeout no-app unable-to-parse-response'.split(' ').map(value => `app/${value}`),
    ...'failed-precondition invalid-argument invalid-credential missing-dependencies'.split(' ').map(value => `firestore/${value}`),
  ];
  return typeof code === 'string' && [...grpc, ...grpc.map(value => value.toLowerCase().replaceAll('_', '-')), ...sdk].includes(code) ? code : 'unknown';
}

function printDiff(log, path, current, intended) {
  if (isDeepStrictEqual(current, intended)) { log(`${path}: identical (no-op)`); return; }
  function visit(before, after, field) {
    if (isDeepStrictEqual(before, after)) return;
    const map = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
    if (map(after) && (before === undefined || map(before)) && !(before === undefined && Object.keys(after).length === 0)) {
      for (const key of Object.keys(after).sort()) visit(before?.[key], after[key], `${field}.${key}`);
      for (const key of Object.keys(before ?? {}).filter(key => !Object.hasOwn(after, key))) {
        log(`${field}.[unexpected field sha256:${canonicalSHA256(key)}]: remove (existing value withheld)`);
      }
    } else {
      const prior = before === undefined ? '<missing>' : `sha256:${canonicalSHA256(before)}`;
      const next = path.startsWith('models/') && field === `${path}.checkedAt` ? '<receipt timestamp withheld>' : canonicalJSON(after);
      log(`${field}: ${prior} -> ${next}`);
    }
  }
  visit(current, intended, path);
}

export async function runSeed(firestore, options, log = console.log, receipt) {
  const { command, modelKey, yes } = options;
  if (['apply', 'set-model-key'].includes(command) && !yes) throw new SeedError(`${command} requires --yes`);
  validateModelKey(modelKey);
  const gateReceipt = receipt ?? (command !== 'set-model-key' || options.gateReceiptPath !== undefined ? await loadGateReceipt(options.gateReceiptPath, modelKey) : undefined);
  if (command === 'set-model-key') {
    const ref = firestore.doc('settings/contracts');
    const before = await ref.get();
    if (!before.exists) throw new SeedError('settings/contracts must already exist');
    printDiff(log, 'settings/contracts', { modelKey: before.get('modelKey') }, { modelKey });
    await firestore.runTransaction(async transaction => {
      const current = await transaction.get(ref);
      if (!current.exists || !current.updateTime.isEqual(before.updateTime)) throw new SeedError('settings/contracts changed after the diff; run again');
      // listDocuments includes virtual roots with arbitrary descendants. This
      // names-only catch-all also detects root documents and unknown Admin
      // collections. Run with other administrators/writers quiescent: this
      // namespace enumeration is not part of the transaction's read set.
      if ((await firestore.collection('readings').listDocuments()).length) throw new SeedError('Model key cannot change while readings documents exist');
      if (current.get('modelKey') !== modelKey) transaction.update(ref, { modelKey });
    });
    log('settings/contracts.modelKey: verified update/no-op');
    return true;
  }

  const documents = intendedDocuments(modelKey, gateReceipt);
  const entries = [];
  for (const [path, intended] of Object.entries(documents)) {
    const ref = firestore.doc(path), snapshot = await ref.get();
    const current = snapshot.exists ? snapshot.data() : undefined;
    entries.push({ path, intended, ref, snapshot, current });
  }
  if (command === 'verify') {
    let passed = true;
    for (const { path, intended, current } of entries) {
      const matches = isDeepStrictEqual(current, intended);
      log(`${path}: ${matches ? 'PASS' : 'FAIL'} canonical SHA-256 ${current === undefined ? '<missing>' : canonicalSHA256(current)}; intended ${canonicalSHA256(intended)}`);
      passed &&= matches;
    }
    return passed;
  }
  for (const { path, current, intended } of entries) printDiff(log, path, current, intended);
  if (command === 'plan') return true;
  if (command !== 'apply') throw new SeedError('Unknown command');
  if (entries.some(entry => entry.snapshot.exists && !isDeepStrictEqual(entry.current, entry.intended))) throw new SeedError('Existing document differs; no documents were written');
  for (const entry of entries) {
    if (entry.snapshot.exists) continue;
    // Recheck the full preflight before enabling contributions. A concurrent
    // creator is never overwritten: create() fails and security is not reached.
    for (const prior of entries.slice(0, entries.indexOf(entry))) {
      const current = await prior.ref.get();
      if (!current.exists || !isDeepStrictEqual(current.data(), prior.intended)) throw new SeedError('A prerequisite changed; stopped before enabling contributions');
    }
    await entry.ref.create(entry.intended);
    log(`${entry.path}: created`);
  }
  return true;
}

async function main() {
  let app;
  try {
    const options = parseOptions(process.argv.slice(2));
    assertProductionEnvironment(process.env);
    const gateReceipt = options.command !== 'set-model-key' || options.gateReceiptPath !== undefined ? await loadGateReceipt(options.gateReceiptPath, options.modelKey) : undefined;
    const { applicationDefault, initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    app = initializeApp({ projectId: options.project, credential: applicationDefault() });
    console.log(`${options.command}: ${options.project}`);
    if (!await runSeed(getFirestore(app), options, console.log, gateReceipt)) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof SeedError || error instanceof GateReceiptError ? error.message : `Seed operation failed (code: ${safeErrorCode(error)}); stopped without overwriting existing documents. Check ADC, permissions and connectivity, then run plan.`);
    process.exitCode = 1;
  } finally {
    if (app) {
      const { deleteApp } = await import('firebase-admin/app');
      try { await deleteApp(app); }
      catch (error) { console.error(`Could not close the Admin SDK client (code: ${safeErrorCode(error)})`); process.exitCode = 1; }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
