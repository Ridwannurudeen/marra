import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { googleTokenFor, uidB } from './fixtures.mjs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, collectionGroup, doc, documentId, getDoc, getDocFromServer, getDocs, limit, orderBy, query, where, writeBatch } from 'firebase/firestore';

export const PROJECT_ID = 'demo-marra-rules';
export const googleToken = googleTokenFor(uidB);
const host = '127.0.0.1';
const port = 8088;
const base = `http://${host}:${port}/emulator/v1/projects/${PROJECT_ID}`;
const evidence = new URL('../evidence/', import.meta.url);
const databases = new WeakMap();
export const sha = value => createHash('sha256').update(value, 'utf8').digest('hex').toUpperCase();
export const productionSource = async () => (await readFile(new URL('../firestore.rules', import.meta.url), 'utf8')).replace(/\r\n?/g, '\n');

function localOnly() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, `${host}:${port}`);
  assert.equal(process.env.GCLOUD_PROJECT, PROJECT_ID);
}

export async function createEnvironment(source) {
  localOnly();
  const env = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { host, port, rules: source ?? await productionSource() } });
  await env.clearFirestore();
  return env;
}

export async function loadRules(source) {
  localOnly();
  const response = await fetch(`${base}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ content: source }] } }), signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, await response.text());
}

export async function seedDocuments(env, entries = {}) {
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    const values = Object.entries(entries);
    for (let first = 0; first < values.length; first += 400) {
      const batch = writeBatch(db);
      for (const [path, data] of values.slice(first, first + 400)) batch.set(doc(db, path), data);
      await batch.commit();
    }
  });
}

export function scenarioDatabase(env, scenario) {
  if (!databases.has(env)) databases.set(env, new Map());
  const cache = databases.get(env);
  const key = JSON.stringify([scenario.uid, scenario.token ?? googleTokenFor(scenario.uid)]);
  if (!cache.has(key)) cache.set(key, (scenario.uid === null ? env.unauthenticatedContext() : env.authenticatedContext(scenario.uid, scenario.token ?? googleTokenFor(scenario.uid))).firestore());
  return cache.get(key);
}

export async function submitScenario(env, scenario) {
  if (scenario.submit) return scenario.submit(env);
  const db = scenarioDatabase(env, scenario);
  if (scenario.operation === 'get') return getDoc(doc(db, scenario.path));
  if (scenario.operation === 'list') {
    const ref = scenario.collectionGroup ? collectionGroup(db, scenario.path) : collection(db, scenario.path);
    const constraints = (scenario.filters ?? []).map(([field, op, value]) => where(field === '__name__' ? documentId() : field, op, value));
    if (scenario.orderById) constraints.push(orderBy(documentId()));
    if (scenario.limit !== null) constraints.push(limit(scenario.limit ?? 50));
    return getDocs(query(ref, ...constraints));
  }
  const batch = writeBatch(db);
  for (const { path, data, op = 'set' } of scenario.writes) {
    if (op === 'delete') batch.delete(doc(db, path));
    else if (op === 'update') batch.update(doc(db, path), data);
    else batch.set(doc(db, path), data);
  }
  return batch.commit();
}

export async function resetScenario(env, scenario) {
  await env.clearFirestore();
  const seed = typeof scenario.seed === 'function' ? scenario.seed() : scenario.seed;
  await seedDocuments(env, seed);
  return seed ?? {};
}

export async function runScenario(env, scenario) {
  await resetScenario(env, scenario);
  return submitScenario(env, scenario);
}

export function errorCauses(value, path = '$', errors = []) {
  if (!value || typeof value !== 'object') return errors;
  if (typeof value.causeMessage === 'string' && value.causeMessage) errors.push({ path, message: value.causeMessage, position: value.sourcePosition });
  for (const [key, child] of Object.entries(value)) errorCauses(child, `${path}.${key}`, errors);
  return errors;
}

export async function saveResult(label, value) {
  assert.match(label, /^[a-zA-Z0-9_-]+$/);
  const mutant = label.startsWith('mutant-');
  const directory = mutant ? new URL('superseded/mutants/', evidence) : evidence;
  const filename = mutant ? label.slice('mutant-'.length) : label;
  assert.match(filename, /^[a-zA-Z0-9_-]+$/);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL(`${filename}.json`, directory), `${JSON.stringify(value, null, 2)}\n`);
}

export async function flushTraceRing(env) {
  const db = scenarioDatabase(env, { uid: 'trace-ring-reader' });
  for (let index = 0; index < 50; index++) await getDocFromServer(doc(db, 'settings/security'));
}

export async function captureTrace(label, submit, { allowed = true } = {}) {
  localOnly();
  const snapshot = () => new Promise(resolve => {
    const socket = new WebSocket(`ws://${host}:9158/requests`);
    const finish = value => { clearTimeout(timer); socket.close(); resolve(value); };
    const timer = setTimeout(() => finish({ reason: 'Local emulator request-trace snapshot timed out after 3000 ms' }), 3000);
    socket.addEventListener('message', event => {
      const records = JSON.parse(String(event.data));
      assert.ok(Array.isArray(records), 'Emulator request trace must be a request ring snapshot');
      finish({ records });
    }, { once: true });
    socket.addEventListener('error', () => finish({ reason: 'Local emulator request-trace connection unavailable' }), { once: true });
  });
  const before = await snapshot();
  const result = await outcome(submit);
  const report = await coverage(`${label}-isolated`);
  const after = await snapshot();
  const previousIds = new Set(before.records?.map(record => record.requestId));
  const records = before.records && after.records ? after.records.filter(record => !previousIds.has(record.requestId)) : [];
  await saveResult(`${label}-trace`, { available: records.length > 0, method: 'Subtract the before requestId set from the after request-ring snapshot; the interval contains one client operation', ringCapacity: 50, possiblyTruncated: records.length === 50, beforeRequestIds: [...previousIds], afterRequestIds: after.records?.map(record => record.requestId), records, ...(!records.length ? { reason: before.reason ?? after.reason ?? 'No new request records appeared in the bounded trace snapshots' } : {}), result });
  assert.equal(result.allowed, allowed, JSON.stringify(result));
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors.slice(0, 3)));
  return { result, records, available: records.length > 0 };
}

export async function coverage(label) {
  localOnly();
  const response = await fetch(`${base}:ruleCoverage`, { signal: AbortSignal.timeout(30000) });
  const body = await response.text();
  assert.equal(response.status, 200, body.slice(0, 1000));
  const report = JSON.parse(body);
  if (label) await saveResult(`${label}-coverage`, report);
  return { report, errors: errorCauses(report) };
}

export async function outcome(submit) {
  try { await submit(); return { allowed: true }; }
  catch (error) { return { allowed: false, code: error.code, message: error.message }; }
}

function newBooleanPermissions(before, after, boolean, { operations = ['create', 'update', 'delete', 'get', 'list'], markers } = {}) {
  const source = after.rules.files[0].content;
  const old = new Map(before.report.map(node => [node.sourcePosition.currentOffset, node]));
  return after.report.filter(node => {
    const offset = node.sourcePosition.currentOffset;
    const start = source.lastIndexOf('allow ', offset);
    if (start < 0 || source.indexOf(';', start) < offset) return false;
    const permission = source.slice(start, source.indexOf(';', start));
    const verbs = permission.slice(6, permission.indexOf(':')).split(',').map(value => value.trim());
    const relevant = verbs.some(verb => operations.includes(verb) || verb === 'read' && operations.some(op => ['get', 'list'].includes(op)) || verb === 'write' && operations.some(op => ['create', 'update', 'delete'].includes(op)));
    if (!relevant || markers && !markers.some(marker => permission.includes(marker))) return false;
    const count = entry => entry?.values?.find(value => value.value.boolValue === boolean)?.count ?? 0;
    return count(node) > count(old.get(offset));
  });
}

export function newFalsePermissions(before, after, options) {
  return newBooleanPermissions(before, after, false, options);
}

function submittedOperations(scenario, seed) {
  return scenario.operation ? [{ path: scenario.path, operation: scenario.operation }] : scenario.writes.map(write => ({ path: write.path, operation: write.op === 'delete' ? 'delete' : write.op === 'update' || Object.hasOwn(seed, write.path) ? 'update' : 'create' }));
}

function sourcePermissions(source) {
  const permissions = [];
  let matchPath;
  let permission = '';
  let start;
  let offset = 0;
  for (const line of source.split('\n')) {
    const match = line.match(/^\s*match\s+(\S+)\s*\{/);
    if (match) matchPath = match[1];
    if (line.includes('allow ')) { start = offset + line.indexOf('allow '); permission = line.slice(line.indexOf('allow ')); }
    else if (permission) permission += line;
    if (permission.includes(';') && matchPath) {
      const pattern = new RegExp('^' + matchPath.slice(1).split('/').map(segment => segment.includes('=**') ? '.+' : segment.startsWith('{') ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('/') + '$');
      const verbs = permission.slice(6, permission.indexOf(':')).split(',').map(value => value.trim());
      permissions.push({ start, end: source.indexOf(';', start), line: source.slice(0, start).split('\n').length, endLine: source.slice(0, source.indexOf(';', start)).split('\n').length, pattern, verbs, marker: permission.match(/\/\* PAD_[A-Z_]+ \*\//)?.[0], literalCatchall: matchPath === '/{document=**}' && /^allow\s+read\s*,\s*write\s*:\s*if\s+false\s*;/.test(permission) });
      permission = '';
    }
    offset += line.length + 1;
  }
  return permissions;
}

function permits(verbs, operation) {
  return verbs.includes(operation) || verbs.includes('read') && ['get', 'list'].includes(operation) || verbs.includes('write') && ['create', 'update', 'delete'].includes(operation);
}

function matchesPath(permission, { path, operation }) {
  return permission.pattern.test(operation === 'list' ? path + '/__query__' : path);
}

function permissionHasValue(permission, nodes) {
  return nodes.some(node => node.sourcePosition.currentOffset >= permission.start && node.sourcePosition.currentOffset <= permission.end);
}

export function denyingSubmittedOperations({ before, after, submitted }) {
  const permissions = sourcePermissions(after.rules.files[0].content);
  const falses = newBooleanPermissions(before, after, false);
  const truths = newBooleanPermissions(before, after, true);
  return submitted.filter(item => {
    if (submitted.filter(other => other.path === item.path && other.operation === item.operation).length !== 1) return false;
    const applicable = permissions.filter(permission => permits(permission.verbs, item.operation) && matchesPath(permission, item));
    return applicable.some(permission => permissionHasValue(permission, falses)) && !applicable.some(permission => permissionHasValue(permission, truths));
  });
}

export function sourceDeniedOperations(source, submitted) {
  const permissions = sourcePermissions(source);
  return submitted.filter(item => submitted.filter(other => other.path === item.path && other.operation === item.operation).length === 1
    && permissions.some(permission => permission.literalCatchall && permits(permission.verbs, item.operation) && matchesPath(permission, item))
    && !permissions.some(permission => !permission.literalCatchall && permits(permission.verbs, item.operation) && matchesPath(permission, item)));
}

export function concreteTraceDenials({ records, source, submitted, uid }) {
  assert.equal(new Set(submitted.map(item => JSON.stringify(item))).size, submitted.length, 'Duplicate submitted mutations make trace proof ambiguous');
  const selected = [];
  for (const record of records) {
    const fields = record.rulesContext?.request?.mapValue?.fields;
    const segments = fields?.path?.pathValue?.segments?.map(segment => segment.simple);
    if (!segments || segments.slice(0, 3).join('/') !== 'databases/(default)/documents') continue;
    const path = segments.slice(3).join('/');
    const operation = fields.method?.stringValue;
    if (!submitted.some(item => item.path === path && item.operation === operation)) continue;
    if (!(record.rulesContext.resource?.nullValue === null || record.rulesContext.resource?.mapValue) || !fields.resource?.mapValue) continue;
    assert.equal(sha(record.rules), sha(source), 'Concrete trace source differs from loaded source');
    assert.equal(fields.auth?.mapValue?.fields.uid?.stringValue, uid);
    assert.equal(fields.auth?.mapValue?.fields.token?.mapValue?.fields.aud?.stringValue, PROJECT_ID);
    assert.ok(['allow', 'deny'].includes(record.outcome), 'Concrete submitted evaluation must never have an error outcome');
    assert.ok(fields.time?.timestampValue, 'Concrete trace requires the isolated request time');
    selected.push({ path, operation, requestId: record.requestId, time: fields.time.timestampValue, outcome: record.outcome });
  }
  assert.ok(selected.length, 'No concrete submitted evaluation in isolated trace');
  assert.equal(new Set(selected.map(record => record.time)).size, 1, 'Concrete traces span multiple request times');
  return selected.filter(record => record.outcome === 'deny');
}

export async function assertDeniedByTrace(env, scenario) {
  const production = await productionSource();
  const label = scenario.name.replace(/[^a-zA-Z0-9_-]/g, '-');
  const source = production;
  try {
    await loadRules(source);
    const seed = await resetScenario(env, scenario);
    const submitted = submittedOperations(scenario, seed);
    await flushTraceRing(env);
    const before = await coverage(`${label}-before`);
    assert.equal(before.errors.length, 0);
    const trace = await captureTrace(label, () => submitScenario(env, scenario), { allowed: false });
    const after = await coverage(label);
    assert.equal(trace.result.code, 'permission-denied');
    assert.doesNotMatch(trace.result.message, /1000 expressions|too long|service call error/i);
    assert.ok(trace.available && trace.records.length < 50, 'Isolated trace unavailable or possibly truncated');
    assert.equal(sha(before.report.rules.files[0].content), sha(source));
    assert.equal(sha(after.report.rules.files[0].content), sha(source));
    assert.equal(after.errors.length, 0);
    const deniers = concreteTraceDenials({ records: trace.records, source, submitted, uid: scenario.uid });
    assert.ok(deniers.length, 'No exact concrete boolean-false submitted evaluation');
    const falseNodes = newFalsePermissions(before.report, after.report);
    const permissions = sourcePermissions(source);
    for (const denier of deniers) assert.ok(permissions.some(permission => permits(permission.verbs, denier.operation) && matchesPath(permission, denier) && permissionHasValue(permission, falseNodes)), 'Concrete denial needs a fresh matching whole-permission false');
    await saveResult(`${label}-denial-proof`, { proof: 'Installed emulator listener maps boolean false to DENY and Throwable to ERROR; concrete per-document contexts distinguish final evaluations from undefined discovery contexts', sourceHash: sha(source), submitted, deniers, errorCauseNodes: 0, traceRecords: trace.records.length });
    return trace.result;
  } finally { await loadRules(production); }
}

function diagnosticGroups(source, message, submitted) {
  const permissions = sourcePermissions(source);
  const fallback = permissions.filter(permission => permission.literalCatchall);
  if (fallback.length !== 1 || fallback[0] !== permissions.at(-1)) return null;
  const tokens = message.trim().replace(/^\d+ PERMISSION_DENIED:\s*/, '').split(',').map(text => text.trim().replace(/\s+/g, ' '));
  const groups = [];
  let group = [];
  for (const token of tokens) {
    const match = /^(false|evaluation error at L\d+:\d+|Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached\.) for '(create|update|delete|get|list)' @ L(\d+)$/.exec(token);
    if (!match) return null;
    const [, result, operation, lineText] = match;
    const line = Number(lineText);
    const permission = permissions.find(item => line >= item.line && line <= item.endLine && permits(item.verbs, operation));
    if (!permission || group.some(item => item.operation !== operation)) return null;
    group.push({ result, operation, permission });
    if (permission.literalCatchall) { groups.push(group); group = []; }
  }
  if (group.length) return null;
  const validationErrors = [];
  for (const [index, entries] of groups.entries()) {
    if (entries.every(entry => entry.result === 'false')) continue;
    const operation = entries[0].operation;
    const candidates = submitted.filter(item => {
      const applicable = permissions.filter(permission => permits(permission.verbs, operation) && matchesPath(permission, { ...item, operation }));
      return applicable.length === entries.length && applicable.every((permission, position) => permission === entries[position].permission);
    });
    if (candidates.length !== 1) {
      const actual = candidates.some(item => item.operation === operation) || !candidates.length && entries.some(entry => entry.result !== 'false' && submitted.some(item => item.operation === operation && matchesPath(entry.permission, item)));
      validationErrors.push({ operation, paths: candidates.map(item => item.path), actual, reason: 'Error group does not uniquely identify one submitted hypothetical path' });
      continue;
    }
    const applicable = entries.map(entry => entry.permission);
    if (groups.slice(0, index).some(earlier => {
      let previous = -1;
      return earlier.every(entry => {
        const position = applicable.indexOf(entry.permission);
        const compatible = entry.operation === operation && position > previous;
        previous = position;
        return compatible;
      });
    })) validationErrors.push({ path: candidates[0].path, operation, actual: candidates[0].operation === operation, reason: 'An error follows an earlier compatible full or partial evaluation of this path and verb' });
  }
  return { permissions, groups, validationErrors };
}

export function completedFalseGroups({ message, before, after, submitted }) {
  const source = after.rules.files[0].content;
  if (source !== before.rules.files[0].content || new Set(submitted.map(item => item.path)).size !== submitted.length) return [];
  const parsed = diagnosticGroups(source, message, submitted);
  if (!parsed || parsed.validationErrors.length || parsed.groups.length < 2) return [];
  const { permissions, groups } = parsed;
  const terminal = groups.slice(-2);
  if (terminal[0][0].operation !== 'create' || terminal[1][0].operation !== 'update') return [];
  const falses = newBooleanPermissions(before, after, false);
  const truths = newBooleanPermissions(before, after, true);
  const proven = [];
  for (const entries of terminal) {
    const operation = entries[0].operation;
    const candidates = submitted.filter(item => {
      const applicable = permissions.filter(permission => permits(permission.verbs, operation) && matchesPath(permission, { ...item, operation }));
      return applicable.length === entries.length && applicable.every((permission, index) => permission === entries[index].permission);
    });
    if (candidates.length !== 1 || !['create', 'update'].includes(candidates[0].operation) || entries.some(entry => entry.result !== 'false')) return [];
    const business = entries.filter(entry => !entry.permission.literalCatchall);
    if (!business.length || !business.every(({ permission }) => permissionHasValue(permission, falses) && !permissionHasValue(permission, truths))) return [];
    proven.push({ ...candidates[0], hypotheticalOperation: operation, permissionLines: entries.map(entry => entry.permission.line) });
  }
  if (proven[0].path !== proven[1].path || proven[0].operation !== proven[1].operation) return [];
  return [{ path: proven[0].path, operation: proven[0].operation, groups: proven, proof: 'Terminal CREATE and UPDATE groups uniquely identify the same submitted upsert; every business whole root gained false and no true; both literal catchalls are false' }];
}

export function repeatedFinalFalseGroup({ message, before, after, submitted }) {
  const source = after.rules.files[0].content;
  if (source !== before.rules.files[0].content || new Set(submitted.map(item => item.path)).size !== submitted.length) return [];
  const parsed = diagnosticGroups(source, message, submitted);
  if (!parsed || parsed.validationErrors.length || parsed.groups.length < 2) return [];
  const { permissions, groups } = parsed;
  const terminal = groups.at(-1);
  const operation = terminal[0].operation;
  if (!['create', 'update', 'delete'].includes(operation) || terminal.some(entry => entry.result !== 'false')) return [];
  const candidates = submitted.filter(item => {
    const applicable = permissions.filter(permission => permits(permission.verbs, operation) && matchesPath(permission, { ...item, operation }));
    return applicable.length === terminal.length && applicable.every((permission, index) => permission === terminal[index].permission);
  });
  if (candidates.length !== 1 || candidates[0].operation !== operation) return [];
  const earlier = groups.slice(0, -1).filter(group => group.length === terminal.length && group.every((entry, index) => entry.operation === operation && entry.permission === terminal[index].permission));
  if (!earlier.length) return [];
  const falses = newBooleanPermissions(before, after, false);
  const truths = newBooleanPermissions(before, after, true);
  const business = terminal.filter(entry => !entry.permission.literalCatchall);
  if (!business.every(({ permission }) => permissionHasValue(permission, falses) && !permissionHasValue(permission, truths))) return [];
  return [{ ...candidates[0], permissionLines: terminal.map(entry => entry.permission.line), earlierOccurrences: earlier.length, proof: 'The uniquely attributed actual path and verb has a repeated complete terminal group after its one preflight evaluation; every business whole root gained false and no true, with exact literal false catchall' }];
}

export function classifyQuotaDiagnostics({ message, before, after, submitted }) {
  const source = after.rules.files[0].content;
  if (source !== before.rules.files[0].content) return { accepted: false, reason: 'Coverage source changed during the operation' };
  const clauses = [...message.matchAll(/Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached\. for '(create|update|delete|get|list)' @ L(\d+)/g)];
  if (!clauses.length || (message.match(/1000 expressions/g) ?? []).length !== clauses.length) return { accepted: false, reason: 'Unrecognized quota diagnostic' };
  const permissions = sourcePermissions(source);
  const diagnostic = diagnosticGroups(source, message, submitted);
  if (permissions.some(permission => permission.literalCatchall) && !diagnostic) return { accepted: false, reason: 'Unknown, unfinished or unrecognized diagnostic permission group' };
  const actualErrors = diagnostic?.validationErrors.filter(item => item.actual) ?? [];
  if (actualErrors.length) return { accepted: false, reason: 'A repeated or ambiguously attributed actual error cannot be excused by coverage from another evaluation', actualErrors };
  const finalFalse = newFalsePermissions(before, after);
  const finalTrue = newBooleanPermissions(before, after, true);
  const classifications = clauses.map(([, operation, lineText]) => {
    const line = Number(lineText);
    const permission = permissions.find(item => line >= item.line && line <= item.endLine && permits(item.verbs, operation));
    if (!permission) return { operation, line, accepted: false, reason: 'Quota source does not identify a permission' };
    const applicable = submitted.filter(item => item.operation === operation && matchesPath(permission, item));
    const paths = [...new Set(applicable.map(item => item.path))];
    if (!paths.length) return { operation, line, marker: permission.marker, accepted: true, reason: 'Permission is inapplicable to submitted paths and verbs' };
    if (permission.literalCatchall) return { operation, line, paths, accepted: true, reason: 'Exact source catchall is constant false; this proves only the catchall permission' };
    if (applicable.length > 1) return { operation, line, paths, mutations: applicable.length, accepted: false, reason: 'Multiple submitted mutations make aggregate coverage ambiguous' };
    const samePermissionFalse = permissionHasValue(permission, finalFalse);
    const earlierGrant = permissions.find(earlier => earlier.end < permission.start && permits(earlier.verbs, operation) && matchesPath(earlier, applicable[0]) && permissionHasValue(earlier, finalTrue) && submitted.filter(item => item.operation === operation && matchesPath(earlier, item)).length === 1);
    if (earlierGrant) return { operation, line, paths, marker: permission.marker, accepted: true, reason: 'An earlier whole permission freshly granted this unique submitted path and verb', earlierGrantLine: earlierGrant.line, earlierGrantMarker: earlierGrant.marker };
    return { operation, line, paths, marker: permission.marker, accepted: samePermissionFalse, reason: samePermissionFalse ? 'The same whole submitted permission gained a final false' : 'The same whole submitted permission has no new final false' };
  });
  if (classifications.some(item => !item.accepted)) {
    const phaseOneDenials = completedFalseGroups({ message, before, after, submitted });
    if (phaseOneDenials.length) return { accepted: true, classifications, phaseOneDenials, reason: 'A terminal conclusive upsert denial aborts phase one before any final resource evaluation; earlier quota diagnostics are discovery only' };
    const phaseTwoDenials = repeatedFinalFalseGroup({ message, before, after, submitted });
    if (phaseTwoDenials.length) return { accepted: true, classifications, phaseTwoDenials, reason: 'The repeated terminal actual evaluation is false; every error-containing signature occurs only once, in its mandatory discovery evaluation' };
  }
  return { accepted: classifications.every(item => item.accepted), classifications };
}

export function classifyNegativeBudgetAttempt({ before, after, submitted, target, result }) {
  const unproved = reason => ({ kind: 'unproved', reason });
  const source = after.rules.files[0].content;
  if (source !== before.rules.files[0].content || errorCauses(before).length || errorCauses(after).length) return unproved('Source changed or coverage contains an error cause');
  if (result.allowed || result.code !== 'permission-denied' || /too long|service call error/i.test(result.message)) return unproved('Operation is not a clean permission denial');
  if (new Set(submitted.map(item => item.path)).size !== submitted.length || submitted.filter(item => item.path === target.path && item.operation === target.operation).length !== 1) return unproved('Target mutation is absent or ambiguous');
  const parsed = diagnosticGroups(source, result.message, submitted);
  if (!parsed) return unproved('Unrecognized or incomplete diagnostic groups');
  const expected = parsed.permissions.filter(permission => permits(permission.verbs, target.operation) && matchesPath(permission, target));
  const candidates = submitted.filter(item => {
    const applicable = parsed.permissions.filter(permission => permits(permission.verbs, target.operation) && matchesPath(permission, { ...item, operation: target.operation }));
    return applicable.length === expected.length && applicable.every((permission, index) => permission === expected[index]);
  });
  if (candidates.length !== 1 || candidates[0].path !== target.path) return unproved('Hypothetical target signatures are ambiguous');
  const business = expected.filter(permission => !permission.literalCatchall);
  if (!business.length) return unproved('Target has no business permission to measure');
  const truths = newBooleanPermissions(before, after, true);
  if (business.some(permission => permissionHasValue(permission, truths))) return unproved('Target permission gained true');
  const targetGroups = parsed.groups.map((group, index) => ({ group, index })).filter(({ group }) => group.length === expected.length && group.every((entry, index) => entry.operation === target.operation && entry.permission === expected[index]));
  const repeated = targetGroups.filter(({ index }) => parsed.groups.slice(0, index).some(earlier => {
    let previous = -1;
    return earlier.every(entry => {
      const position = expected.indexOf(entry.permission);
      const compatible = entry.operation === target.operation && position > previous;
      previous = position;
      return compatible;
    });
  }));
  const otherActualErrors = parsed.validationErrors.filter(error => error.actual && (error.path !== target.path || error.operation !== target.operation));
  if (otherActualErrors.length) return unproved('A different or ambiguous actual evaluation has an error');
  if (repeated.some(({ group }) => group.some(entry => entry.result.startsWith('evaluation error')))) return unproved('Repeated target evaluation has a non-quota error');
  const quota = repeated.find(({ group }) => group.some(entry => entry.result.startsWith('Unable to evaluate')));
  if (quota && parsed.validationErrors.some(error => error.actual && error.path === target.path && error.operation === target.operation)) return { kind: 'quota', target, permissionLines: expected.map(permission => permission.line), groupIndex: quota.index };
  if (parsed.validationErrors.some(error => error.actual)) return unproved('Actual evaluation has an unclassified error');
  const falses = newBooleanPermissions(before, after, false);
  const completeFalse = repeated.find(({ group }) => group.every(entry => entry.result === 'false'));
  if (!completeFalse || !business.every(permission => permissionHasValue(permission, falses))) return unproved('No repeated complete target evaluation with every whole business root freshly false');
  if (/1000 expressions/i.test(result.message) && !classifyQuotaDiagnostics({ message: result.message, before, after, submitted }).accepted) return unproved('Other quota diagnostics have no strict discovery proof');
  return { kind: 'false', target, permissionLines: expected.map(permission => permission.line), groupIndex: completeFalse.index };
}

export async function assertCleanDenial(label, submit, markers, operations, { defaultOnly = false, submitted } = {}) {
  assert.ok(submitted?.length, `${label}: denial proof requires actual submitted paths and verbs`);
  const before = await coverage(`${label}-before`);
  assert.equal(before.errors.length, 0, `${label}: baseline coverage already contains errors`);
  const result = await outcome(submit);
  const after = await coverage(label);
  assert.equal(result.allowed, false, label);
  assert.equal(result.code, 'permission-denied', JSON.stringify(result));
  assert.doesNotMatch(result.message, /too long|service call error/i, label);
  assert.equal(after.errors.length, 0, `${label}: ${JSON.stringify(after.errors.slice(0, 3))}`);
  assert.equal(sha(before.report.rules.files[0].content), sha(after.report.rules.files[0].content), `${label}: source changed during denial proof`);
  if (/1000 expressions/i.test(result.message)) {
    assert.ok(submitted, `${label}: quota diagnostic requires actual submitted paths and verbs`);
    const proof = classifyQuotaDiagnostics({ message: result.message, before: before.report, after: after.report, submitted });
    await saveResult(`${label}-quota-classification`, proof);
    assert.equal(proof.accepted, true, `${label}: ${JSON.stringify(proof)}`);
  }
  if (defaultOnly) {
    const source = after.report.rules.files[0].content;
    const sourceDeniers = sourceDeniedOperations(source, submitted);
    assert.ok(sourceDeniers.length, `${label}: default flag requires an actual unmatched submitted path`);
    const fallback = /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read\s*,\s*write\s*:\s*if\s+false\s*;\s*\}/.exec(source);
    assert.ok(fallback, `${label}: explicit constant-false catchall required`);
    const start = fallback.index;
    const end = start + fallback[0].length;
    const evaluated = after.report.report.filter(node => node.sourcePosition.currentOffset >= start && node.sourcePosition.currentOffset < end);
    assert.equal(evaluated.length, 0, `${label}: expected emulator to elide constant-false catchall from coverage`);
    await saveResult(`${label}-denial-proof`, { proof: 'Explicit constant-false catchall for a submitted operation with no matching allow permission', paths: sourceDeniers, sourceHash: sha(source), compilerElidesLiteralCoverage: true, runtimeFalseCountAvailable: false, errorCauseNodes: 0, result });
  } else {
    const sourceDeniers = sourceDeniedOperations(after.report.rules.files[0].content, submitted);
    assert.ok(sourceDeniers.length || newFalsePermissions(before.report, after.report, { markers, operations }).length, `${label}: no new false permission for submitted operation`);
    assert.ok(sourceDeniers.length || denyingSubmittedOperations({ before: before.report, after: after.report, submitted }).length, `${label}: no fresh false on a submitted path without a matching fresh true`);
    if (sourceDeniers.length) await saveResult(`${label}-denial-proof`, { proof: 'Unique submitted paths have no applicable noncatchall permission and match the exact constant-false catchall', paths: sourceDeniers, sourceHash: sha(after.report.rules.files[0].content), runtimeFalseCountAvailable: false, errorCauseNodes: 0, result });
  }
  return result;
}

export async function assertAllowed(env, scenario) {
  await runScenario(env, scenario);
  const snapshot = await coverage();
  assert.equal(snapshot.errors.length, 0, `${scenario.name}: ${JSON.stringify(snapshot.errors.slice(0, 3))}`);
}

export async function assertDeniedFalse(env, scenario) {
  const seed = await resetScenario(env, scenario);
  const submitted = submittedOperations(scenario, seed);
  const operations = [...new Set(submitted.map(item => item.operation))];
  const markers = scenario.markers ?? sourcePermissions(await productionSource()).filter(permission => permission.marker && submitted.some(item => permits(permission.verbs, item.operation) && matchesPath(permission, item))).map(permission => permission.marker);
  return assertCleanDenial(scenario.name.replace(/[^a-zA-Z0-9_-]/g, '-'), () => submitScenario(env, scenario), markers.length ? markers : undefined, operations, { defaultOnly: markers.length === 0, submitted });
}

export async function measureBudget({ label, source, marker, env, reset, submit }) {
  assert.ok(env);
  assert.equal(source.split(marker).length, 2, `Expected unique ${marker}`);
  const attempts = [];
  const attempt = async (k, capture = false) => {
    const padded = source.replace(marker, k ? `&& [${Array(k).fill("'x'").join(',')}].size() == ${k} ${marker}` : marker);
    await loadRules(padded);
    await reset();
    const result = await outcome(submit);
    attempts.push({ pad: k, ...result });
    if (!result.allowed) assert.match(result.message, /maximum of 1000 expressions|1000 expressions to evaluate/, JSON.stringify(result));
    if (capture) {
      const snapshot = await coverage(`${label}-pad-${k}`);
      assert.equal(sha(snapshot.report.rules.files[0].content), sha(padded), `${label}: coverage source differs from the loaded padded rules`);
      if (result.allowed) assert.equal(snapshot.errors.length, 0, JSON.stringify(snapshot.errors.slice(0, 3)));
      await saveResult(`${label}-pad-${k}`, { ...result, sourceHash: sha(padded), errorCauses: snapshot.errors });
    }
    return result.allowed;
  };
  try {
    assert.equal(await attempt(0, true), true, `${label} baseline`);
    let lo = 0, hi = 1000;
    assert.equal(await attempt(hi), false);
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (await attempt(mid)) lo = mid; else hi = mid;
    }
    assert.equal(await attempt(lo, true), true);
    assert.equal(await attempt(hi, true), false);
    const result = { label, units: 1000 - lo - 6, headroom: lo + 6, marginTo800: 800 - (1000 - lo - 6), maxPassingPad: lo, firstFailingPad: hi, sourceHash: sha(source), sourceBytes: Buffer.byteLength(source), paddingOverhead: 6, attempts };
    await saveResult(label, result);
    console.log('EXPRESSION_BUDGET', JSON.stringify({ label, units: result.units, headroom: result.headroom, marginTo800: result.marginTo800 }));
    return result;
  } finally { await loadRules(source); }
}

export function isolateNegativeTarget(source, submitted, target) {
  assert.equal(new Set(submitted.map(item => item.path)).size, submitted.length, 'Duplicate mutations cannot be isolated');
  assert.equal(submitted.filter(item => item.path === target.path && item.operation === target.operation).length, 1, 'Target must be uniquely submitted');
  const permissions = sourcePermissions(source), grants = [];
  for (const [index, companion] of submitted.filter(item => item.path !== target.path).entries()) {
    assert.ok(['create', 'update'].includes(companion.operation));
    assert.ok(companion.path.split('/').every(segment => /^[A-Za-z0-9._-]+$/.test(segment)), 'Unsafe companion path segment');
    const first = permissions.find(permission => !permission.literalCatchall && permits(permission.verbs, companion.operation) && matchesPath(permission, companion));
    assert.ok(first, 'Companion needs a matching business permission');
    assert.equal(matchesPath(first, target), false, 'Companion match pattern must not overlap target');
    const match = [...source.slice(0, first.start).matchAll(/^\s*match\s+(\S+)\s*\{/gm)].at(-1);
    assert.ok(match);
    const segments = match[1].slice(1).split('/'), values = companion.path.split('/'), guards = [];
    assert.equal(segments.length, values.length);
    for (const [position, segment] of segments.entries()) {
      const variable = /^\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(segment);
      if (variable) guards.push(`${variable[1]} == '${values[position]}'`);
      else assert.equal(segment, values[position], 'Companion literal path differs');
    }
    const blockPermissions = permissions.filter(permission => permission.start >= match.index && permission.start <= first.start);
    const offset = source.lastIndexOf('\n', blockPermissions[0].start) + 1;
    assert.ok(offset > match.index, 'Companion block must have a separate first allow line');
    const text = `   allow ${companion.operation}: if ${guards.join(' && ') || 'true'} /* MEASURE_COMPANION_${index} */;\n`;
    grants.push({ path: companion.path, operation: companion.operation, exactPath: values.join('/'), match: match[1], verbs: [companion.operation], guard: guards.join(' && ') || 'true', originalOffset: offset, text, targetPatternOverlap: false });
  }
  let instrumented = source;
  for (const grant of [...grants].sort((a, b) => b.originalOffset - a.originalOffset)) instrumented = instrumented.slice(0, grant.originalOffset) + grant.text + instrumented.slice(grant.originalOffset);
  let reconstructed = instrumented;
  for (const grant of grants) { assert.equal(reconstructed.split(grant.text).length, 2); reconstructed = reconstructed.replace(grant.text, ''); }
  assert.equal(reconstructed, source, 'Removing grants must reconstruct production byte-for-byte');
  return { source: instrumented, productionHash: sha(source), instrumentedHash: sha(instrumented), reconstructionHash: sha(reconstructed), grants };
}

export async function measureNegativeBudget({ label, source, marker, env, scenario, target, isolate = true }) {
  assert.ok(env);
  const snapshot = JSON.stringify({ uid: scenario.uid, token: scenario.token ?? googleTokenFor(scenario.uid), seed: scenario.seed, writes: scenario.writes });
  const requestHash = sha(snapshot), submitted = submittedOperations(scenario, scenario.seed);
  const instrumentation = isolate ? isolateNegativeTarget(source, submitted, target) : { source, productionHash: sha(source), instrumentedHash: sha(source), reconstructionHash: sha(source), grants: [] };
  const measuredSource = instrumentation.source;
  const permissions = sourcePermissions(measuredSource);
  const permission = permissions.find(permission => permission.marker === marker);
  assert.ok(permission && matchesPath(permission, target) && permits(permission.verbs, target.operation));
  assert.equal(permissions.find(permission => permits(permission.verbs, target.operation) && matchesPath(permission, target)), permission, 'Prefix padding must start the first applicable target permission');
  const condition = measuredSource.indexOf('if ', permission.start) + 3;
  assert.ok(condition > permission.start && condition < permission.end);
  const attempts = [];
  const attempt = async k => {
    const prefix = k ? `[${Array(k).fill("'x'").join(',')}].size() == ${k} && ` : '';
    const padded = measuredSource.slice(0, condition) + prefix + measuredSource.slice(condition);
    assert.equal(padded.slice(0, condition) + padded.slice(condition + prefix.length), measuredSource);
    await loadRules(padded);
    const seed = await resetScenario(env, scenario);
    const submitted = submittedOperations(scenario, seed);
    const before = await coverage();
    const result = await outcome(() => submitScenario(env, scenario));
    const afterRequestHash = sha(JSON.stringify({ uid: scenario.uid, token: scenario.token ?? googleTokenFor(scenario.uid), seed: scenario.seed, writes: scenario.writes }));
    assert.equal(afterRequestHash, requestHash, 'Measurement must preserve auth, seed and every atomic write');
    const after = await coverage(`${label}-prefix-${k}`);
    assert.equal(sha(before.report.rules.files[0].content), sha(padded));
    assert.equal(sha(after.report.rules.files[0].content), sha(padded));
    const proof = classifyNegativeBudgetAttempt({ before: before.report, after: after.report, submitted, target, result });
    await saveResult(`${label}-prefix-${k}`, { pad: k, sourceHash: sha(padded), productionHash: sha(source), instrumentedHash: instrumentation.instrumentedHash, requestBeforeHash: requestHash, requestAfterHash: afterRequestHash, result, proof, errorCauses: after.errors });
    attempts.push({ pad: k, paddedHash: sha(padded), requestBeforeHash: requestHash, requestAfterHash: afterRequestHash, ...proof });
    return proof.kind;
  };
  try {
    assert.equal(await attempt(0), 'false', `${label}: baseline target must deny by false`);
    let lo = 0, hi = 128;
    while (await attempt(hi) === 'false') {
      lo = hi;
      hi *= 2;
      assert.ok(hi <= 1024, 'No proven final quota boundary within calibrated expression ceiling');
    }
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (await attempt(mid) === 'false') lo = mid; else hi = mid;
    }
    assert.ok(lo > 0, 'Negative baseline leaves no measurable prefix headroom');
    assert.equal(await attempt(lo), 'false');
    assert.equal(await attempt(hi), 'quota');
    const units = 1000 - lo - 6;
    const result = { label, outcome: 'false', units, headroom: 1000 - units, marginTo800: 800 - units, maxPassingPad: lo, firstFailingPad: hi, paddingOverhead: 6, measurementScope: instrumentation.grants.length ? 'isolated target evaluation with exact disjoint companion grants' : 'ordinary production request', method: 'TRUE prefix padding preserves the complete target predicate/helpers and authenticated atomic writes/after-state; exact companion-only grants isolate target validation; the failing boundary requires repeated actual target quota', sourceHash: sha(source), sourceBytes: Buffer.byteLength(source), instrumentation: { ...instrumentation, source: undefined }, requestHash, requestSnapshot: JSON.parse(snapshot), requestAfterHash: sha(JSON.stringify({ uid: scenario.uid, token: scenario.token ?? googleTokenFor(scenario.uid), seed: scenario.seed, writes: scenario.writes })), afterStateDefinition: 'The unchanged seed plus these exact atomic writes determines getAfter documents; serverTimestamp sentinels resolve to the same request.time within each isolated request', attempts };
    await saveResult(label, result);
    console.log('NEGATIVE_EXPRESSION_BUDGET', JSON.stringify({ label, measurementScope: result.measurementScope, units, headroom: result.headroom, marginTo800: result.marginTo800, maxPassingPad: lo, firstFailingPad: hi, sourceHash: result.sourceHash, instrumentedHash: instrumentation.instrumentedHash }));
    return result;
  } finally { await loadRules(source); }
}
