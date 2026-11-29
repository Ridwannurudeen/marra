import { closeSync, existsSync, lstatSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { androidTools, apkChecks, apkIds } from './apk.mjs';
import { check, directory, fileIdentity, protectedName, regular, repo, sha, treeIdentity, within } from './scan.mjs';
import { csp, idsForWeb, webChecks } from './web.mjs';

const toolDir = fileURLToPath(new URL('./', import.meta.url));
const runtime = ['audit.mjs', 'apk.mjs', 'android-format.mjs', 'scan.mjs', 'web.mjs'];
const unavailable = () => ({ sha256: null, size: null });
const asPath = value => {
  if (typeof value !== 'string' || !value.trim() || protectedName(value)) throw new Error('Invalid artifact path');
  return resolve(value);
};
function paths(options) {
  const apk = asPath(options.apk), web = asPath(options.webDist), unknown = asPath(options.unknownDist);
  if (extname(apk).toLowerCase() !== '.apk') throw new Error('Expected an APK');
  for (const [dir, name] of [[web, 'dist'], [unknown, 'dist-unknown']]) {
    if (within(dir, repo) || within(repo, dir) && dir !== join(repo, 'web', name)) throw new Error('Expected a build output');
  }
  if (within(web, unknown) || within(unknown, web) || within(web, apk) || within(unknown, apk)) throw new Error('Inputs must be separate');
  let out = asPath(options.out);
  if (existsSync(out) && lstatSync(out).isDirectory()) out = join(out, 'release-audit.json');
  const parent = dirname(out);
  if (realpathSync(parent) !== parent || !lstatSync(parent).isDirectory()) throw new Error('Expected an existing output directory');
  for (const name of [out, out + '.sha256', out + '.lock']) {
    if (within(repo, name) || within(web, name) || within(unknown, name) ||
        [apk, web + '.nginx.conf', unknown + '.nginx.conf'].includes(name) || protectedName(name)) throw new Error('Unsafe output destination');
    if (existsSync(name)) {
      const stat = lstatSync(name);
      if (!stat.isFile() || stat.nlink !== 1 || realpathSync(name) !== name) throw new Error('Unsafe output entry');
    }
  }
  return { apk, web, unknown, out };
}
function publish(out, receipt) {
  const lock = out + '.lock', descriptor = openSync(lock, 'wx', 0o600);
  let scratch;
  try {
    scratch = mkdtempSync(join(dirname(out), '.marra-audit-'));
    const bytes = JSON.stringify(receipt, null, 2) + '\n';
    writeFileSync(join(scratch, 'receipt'), bytes, { flag: 'wx', mode: 0o600 });
    if (receipt.result === 'pass') writeFileSync(join(scratch, 'digest'), sha(bytes) + '\n', { flag: 'wx', mode: 0o600 });
    if (existsSync(out + '.sha256')) unlinkSync(out + '.sha256');
    renameSync(join(scratch, 'receipt'), out);
    if (receipt.result === 'pass') renameSync(join(scratch, 'digest'), out + '.sha256');
  } finally {
    if (scratch) {
      for (const name of ['receipt', 'digest']) if (existsSync(join(scratch, name))) unlinkSync(join(scratch, name));
      rmdirSync(scratch);
    }
    closeSync(descriptor); unlinkSync(lock);
  }
}
export function audit(options, sdk = androidTools()) {
  const files = paths(options);
  const code = new Map(runtime.map(name => [name, readFileSync(join(toolDir, name))]));
  const tool = { sha256: treeIdentity(code).sha256, entrySha256: sha(code.get('audit.mjs')),
    modules: Object.fromEntries([...code].map(([name, bytes]) => [name, sha(bytes)])) };
  const artifacts = {}, checks = [];
  let apk;
  try { apk = regular(files.apk, 512 * 1024 * 1024); }
  catch { apk = null; }
  artifacts.apk = apk ? fileIdentity(apk) : unavailable();
  if (apk) checks.push(...apkChecks(apk, sdk));
  else checks.push(...apkIds.map(id => check('apk.' + id, 'blocked', { reason: 'APK unavailable or exceeds safe input limits' })));
  for (const scope of ['web', 'unknown']) {
    const dir = files[scope];
    let header, tree;
    try { header = regular(dir + '.nginx.conf', 1024 * 1024); }
    catch { header = null; }
    const policy = csp(scope, header);
    artifacts[scope + 'Csp'] = header ? fileIdentity(header) : unavailable();
    try { tree = directory(dir); }
    catch { tree = null; }
    artifacts[scope] = tree && !tree.forbidden.length ? treeIdentity(tree.entries) : unavailable();
    if (tree) checks.push(...webChecks(scope, tree, policy));
    else checks.push(...idsForWeb(scope).map(id => check(scope + '.' + id, 'blocked', { reason: 'Static root unavailable or cannot be read safely' })));
    checks.push(policy);
  }
  checks.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const result = checks.some(c => c.result === 'fail') ? 'fail' : checks.some(c => c.result === 'blocked') ? 'blocked' : 'pass';
  const receipt = { schema: 'marra-release-audit-v1', utc: new Date().toISOString(), result, tool, artifacts, checks };
  publish(files.out, receipt);
  return receipt;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const args = process.argv.slice(2), flags = new Map([['--apk', 'apk'], ['--web-dist', 'webDist'], ['--unknown-dist', 'unknownDist'], ['--out', 'out']]);
    const options = {};
    if (args.length !== 8) throw new Error('Expected four options');
    for (let i = 0; i < args.length; i += 2) {
      const key = flags.get(args[i]);
      if (!key || Object.hasOwn(options, key) || args[i + 1].startsWith('--')) throw new Error('Invalid option');
      options[key] = args[i + 1];
    }
    const receipt = audit(options);
    process.stdout.write(JSON.stringify(receipt, null, 2) + '\n');
    process.exitCode = receipt.result === 'pass' ? 0 : 1;
  } catch {
    process.stderr.write('Release audit could not write a receipt. Use distinct artifact roots and a writable external output with an existing parent. Usage: node tools/release-audit/audit.mjs --apk APK --web-dist DIST --unknown-dist COMPANION --out RECEIPT\n');
    process.exitCode = 2;
  }
}
