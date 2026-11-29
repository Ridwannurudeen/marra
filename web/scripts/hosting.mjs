import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const web = fileURLToPath(new URL('../', import.meta.url));
const firebase = resolve(web, '../firebase');
const [action, target] = process.argv.slice(2);
if (!['prepare', 'check', 'predeploy'].includes(action) || !['reader', 'unknown'].includes(target))
  throw new Error('Expected hosting.mjs prepare|check|predeploy reader|unknown');

const reader = target === 'reader';
const dist = join(web, reader ? 'dist' : 'dist-unknown');
const include = dist + '.nginx.conf';
const configPath = join(firebase, 'firebase.json');
const snapshots = join(firebase, '.firebase/judge-hosting');
const marker = '# Marra static resource policies\n';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const entries = headers => Object.entries(headers).map(([key, value]) => ({ key, value }));
const nginxHeaders = headers => entries(headers).map(({ key, value }) =>
  '  add_header ' + key + ' "' + value.replaceAll('"', '\\"') + '" always;').join('\n');
// Superstatic normalizes request path separators on Windows. RE2 matches the same URLs there and on Hosting.
const slash = '[/\\\\]';
const readerRoutes = '^' + slash + '(reader(' + slash + '(input|practice))?|qr|privacy|teacher|proof|practice|setup|library|desk)?$';

const manifestDirectory = join(dist, '.vite');
const manifestPath = join(manifestDirectory, 'manifest.json');
const companionAsset = /^assets\/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{8}[.]js$/;
const revisionFor = (headers, rewrites, hashes) => digest(JSON.stringify([target, headers, rewrites, hashes]));

function companionInventory(selected) {
  if (!/^\.firebase\/judge-hosting\/unknown-[a-f0-9]{64}$/.test(selected.public))
    throw new Error('Unrecognized companion snapshot');
  const metadata = join(firebase, selected.public + '.inventory.json');
  if (!lstatSync(metadata).isFile()) throw new Error('Ordinary private companion inventory required');
  const raw = readFileSync(metadata, 'utf8');
  const hashes = JSON.parse(raw);
  if (!Array.isArray(hashes) || raw !== JSON.stringify(hashes) + '\n' ||
      selected.public !== '.firebase/judge-hosting/unknown-' + revisionFor(selected.headers, selected.rewrites, hashes))
    throw new Error('Companion inventory differs from the selected Hosting revision');
  const document = selected.rewrites[0].destination.slice(1);
  const assets = [];
  let rootDocument = false;
  for (const [name, sha] of hashes) {
    if (name === document && name === 'assets/document-' + sha.slice(0, 24) + '.html') rootDocument = true;
    else if (companionAsset.test(name)) assets.push(name);
    else throw new Error('Unapproved Hosting file in private companion inventory');
  }
  if (!rootDocument) throw new Error('Companion root document missing from private inventory');
  return { files: readInventory(dist, ['index.html', ...assets]), assets };
}

function buildInventory(selected) {
  if (!reader && action !== 'prepare') return companionInventory(selected);
  if (!lstatSync(dist).isDirectory() || !lstatSync(manifestDirectory).isDirectory() || !lstatSync(manifestPath).isFile())
    throw new Error('Ordinary Vite build and manifest required');
  const freshManifest = readFileSync(manifestPath);
  const manifest = JSON.parse(freshManifest.toString('utf8'));
  const assets = new Set();
  const allowedAsset = reader ? /^assets\/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{8}[.](js|css|woff2?)$/
    : companionAsset;
  for (const record of Object.values(manifest)) {
    for (const file of [record.file, ...(record.css ?? []), ...(record.assets ?? [])]) {
      if (typeof file !== 'string' || !allowedAsset.test(file)) throw new Error('Unapproved Hosting file in the Vite manifest');
      assets.add(file);
    }
  }
  if (reader && !manifest['index.html']?.isEntry) throw new Error('Reader Vite entry missing');
  const names = new Set(['index.html', ...assets]);
  const publicNames = [];
  if (reader) {
    if (!lstatSync(join(web, 'public')).isDirectory()) throw new Error('Ordinary reviewed public directory required');
    names.add('sw.js');
    // Reviewed static files keep their original MIME types; an optional evidence.json must match its public source.
    for (const name of ['google-sign-in.png', 'icon.svg', 'manifest.webmanifest', 'privacy-policy.html', 'evidence.json']) {
      const source = join(web, 'public', name);
      if (!existsSync(source)) continue;
      if (!lstatSync(source).isFile()) throw new Error('Ordinary reviewed public source required');
      names.add(name);
      publicNames.push(name);
    }
  }
  const files = readInventory(dist, names, true);
  for (const name of publicNames)
    if (!files.get(name).equals(readFileSync(join(web, 'public', name)))) throw new Error('Reviewed public file differs from build');
  return { files, assets: [...assets].sort(), freshManifest };
}

function readInventory(directory, names, withManifest = false) {
  const publicNames = [...names].sort();
  const expected = new Set(publicNames);
  if (withManifest) expected.add('.vite/manifest.json');
  const found = new Set();
  function inspect(prefix) {
    for (const entry of readdirSync(join(directory, prefix), { withFileTypes: true })) {
      const name = prefix + entry.name;
      if (entry.isDirectory() && ((name === 'assets' && [...expected].some(file => file.startsWith('assets/'))) || (withManifest && name === '.vite')))
        inspect(name + '/');
      else if (entry.isFile() && expected.has(name)) found.add(name);
      else throw new Error('Unapproved Hosting file or directory');
    }
  }
  if (!lstatSync(directory).isDirectory()) throw new Error('Ordinary Hosting directory required');
  inspect('');
  if (!isDeepStrictEqual(found, expected)) throw new Error('Missing public Hosting build file');
  return new Map(publicNames.map(name => [name, readFileSync(join(directory, name))]));
}

function readPolicy(assets) {
  if (!lstatSync(include).isFile()) throw new Error('Ordinary generated nginx policy required');
  const actual = readFileSync(include, 'utf8');
  const base = actual.replaceAll('\r\n', '\n').split(marker)[0].trimEnd() + '\n';
  const headers = {};
  const locations = [];
  for (const line of base.trimEnd().split('\n')) {
    if (line.startsWith('location ')) { locations.push(line); continue; }
    const match = /^add_header ([A-Za-z0-9-]+) "((?:\\"|[^"\\])*)" always;$/.exec(line);
    if (!match || Object.hasOwn(headers, match[1])) throw new Error('Unrecognized generated nginx header');
    headers[match[1]] = match[2].replaceAll('\\"', '"');
  }
  for (const key of ['Content-Security-Policy', 'Permissions-Policy', 'Referrer-Policy', 'X-Content-Type-Options'])
    if (!headers[key]) throw new Error('Incomplete generated nginx policy: ' + key);
  const companionLocations = ['location = / { try_files /index.html =404; }',
    'location ^~ /assets/ { try_files $uri =404; }', 'location / { return 404; }'];
  if (!isDeepStrictEqual(locations, reader ? [] : companionLocations)) throw new Error('Generated nginx routes changed; review Firebase routing');
  const ancestors = headers['Content-Security-Policy'].split(';').map(part => part.trim()).filter(part => /^frame-ancestors(?:\s|$)/i.test(part));
  const parent = ancestors[0]?.slice('frame-ancestors '.length);
  const denied = parent === "'none'";
  if (ancestors.length !== 1 || (reader || denied
    ? !denied || headers['X-Frame-Options'] !== 'DENY'
    : !URL.canParse(parent) || new URL(parent).protocol !== 'https:' || new URL(parent).origin !== parent || Object.keys(headers).some(key => key.toLowerCase() === 'x-frame-options')))
    throw new Error('Invalid Hosting framing policy');
  if (!reader && headers['Cache-Control'] !== 'no-store') throw new Error('Companion cache policy required');
  const rules = [{ regex: '^.*$', headers: entries(headers) }];
  let nginx = base;
  if (reader) {
    const worker = { 'Content-Security-Policy': "default-src 'none'; connect-src 'self'", 'Cache-Control': 'no-cache' };
    const immutable = { 'Cache-Control': 'public, max-age=31536000, immutable' };
    const files = '(' + assets.map(name => name.slice('assets/'.length).replaceAll('.', '[.]')).join('|') + ')$';
    rules.push({ regex: '^' + slash + 'sw[.]js$', headers: entries(worker) },
      { regex: '^' + slash + 'assets' + slash + files, headers: entries(immutable) });
    // Adding a header inside an nginx location requires restating its inherited security headers.
    nginx += marker + 'location = /sw.js {\n' + nginxHeaders({ ...headers, ...worker }) + '\n  try_files $uri =404;\n}\n' +
      'location ~ "^/assets/' + files + '" {\n' + nginxHeaders({ ...headers, ...immutable }) + '\n  try_files $uri =404;\n}\n' +
      'location /assets/ { try_files $uri =404; }\n';
  }
  return { rules, actual, nginx, csp: headers['Content-Security-Policy'] };
}

function localDirectory(path) {
  if (!existsSync(path)) mkdirSync(path);
  if (!lstatSync(path).isDirectory()) throw new Error('Hosting staging requires ordinary local directories');
}

localDirectory(join(firebase, '.firebase'));
localDirectory(snapshots);
const lock = join(snapshots, 'prepare.lock');
try { mkdirSync(lock); } catch (error) {
  if (error.code === 'EEXIST') throw new Error('Another Hosting operation holds the preparation lock. Retry after it finishes.');
  throw error;
}
try {
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const index = config.hosting.findIndex(value => value.target === target);
  if (index < 0 || config.hosting.filter(value => value.target === target).length !== 1)
    throw new Error('Expected exactly one configured Hosting target: ' + target);
  // The committed base has no generated policy, routes or snapshot. Only a reviewed build may select them.
  if (action !== 'prepare' && !config.hosting[index].headers)
    throw new Error('Unprepared Hosting target: build ' + target + ' before checking or deploying it');
  if (action !== 'prepare' && (action === 'predeploy' || process.env.RESOURCE_DIR !== undefined) &&
      (!process.env.RESOURCE_DIR || resolve(process.env.RESOURCE_DIR) !== resolve(firebase, config.hosting[index].public)))
    throw new Error('Firebase selected a different Hosting snapshot. Review and restart the deploy.');
  const { files, assets, freshManifest } = buildInventory(config.hosting[index]);
  const policy = readPolicy(assets);
  let destination = '/index.html';
  if (!reader) {
    const name = 'assets/document-' + digest(files.get('index.html')).slice(0, 24) + '.html';
    files.set(name, files.get('index.html'));
    files.delete('index.html');
    destination = '/' + name;
  }
  const rewrites = [{ regex: reader ? readerRoutes : '^' + slash + '$', destination }];
  const hashes = [...files].map(([name, bytes]) => [name, digest(bytes)]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const revision = revisionFor(policy.rules, rewrites, hashes);
  const publicPath = '.firebase/judge-hosting/' + target + '-' + revision;
  const staged = join(firebase, publicPath);
  const site = { target, public: publicPath, ignore: ['**/.*', '**/.*/**', '**/node_modules/**'], predeploy: ['node ../web/scripts/hosting.mjs predeploy ' + target],
    headers: policy.rules, rewrites };
  if (action !== 'prepare') {
    if (!isDeepStrictEqual(site, config.hosting[index]) || policy.actual.replaceAll('\r\n', '\n') !== policy.nginx)
      throw new Error('Hosting configuration differs from the generated nginx policy. Rebuild and review.');
    if (!isDeepStrictEqual(files, readInventory(staged, files.keys()))) throw new Error('Staged Hosting bytes differ from the build.');
    if (reader && process.env.GCLOUD_PROJECT && !process.env.GCLOUD_PROJECT.startsWith('demo-') && policy.csp.includes('http://127.0.0.1:'))
      throw new Error('An emulator reader cannot be deployed to a live project.');
  } else {
    const transaction = mkdtempSync(join(snapshots, 'prepare-'));
    try {
      if (existsSync(staged)) {
        if (!isDeepStrictEqual(files, readInventory(staged, files.keys()))) throw new Error('Existing immutable Hosting snapshot changed.');
      } else {
        const next = join(transaction, 'files');
        mkdirSync(next);
        for (const [name, bytes] of files) {
          const file = join(next, name);
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, bytes);
        }
        renameSync(next, staged);
      }
      config.hosting[index] = site;
      writeFileSync(join(transaction, 'firebase.json'), JSON.stringify(config, null, 2) + '\n');
      const metadata = staged + '.inventory.json';
      if (!reader) {
        const inventory = JSON.stringify(hashes) + '\n';
        if (existsSync(metadata)) {
          if (!lstatSync(metadata).isFile() || readFileSync(metadata, 'utf8') !== inventory) throw new Error('Private companion inventory changed.');
        } else {
          writeFileSync(join(transaction, 'inventory.json'), inventory);
          renameSync(join(transaction, 'inventory.json'), metadata);
        }
      }
      let changedNginx = false;
      let movedManifest = false;
      try {
        if (policy.actual !== policy.nginx) {
          writeFileSync(join(transaction, 'original.nginx.conf'), policy.actual);
          writeFileSync(join(transaction, 'next.nginx.conf'), policy.nginx);
          renameSync(join(transaction, 'next.nginx.conf'), include);
          changedNginx = true;
        }
        if (!reader) {
          const canonical = join(realpathSync(web), 'dist-unknown', '.vite', 'manifest.json');
          if (!lstatSync(dist).isDirectory() || !lstatSync(manifestDirectory).isDirectory() || !lstatSync(manifestPath).isFile() ||
              realpathSync(manifestPath) !== canonical || !isDeepStrictEqual(readdirSync(manifestDirectory), ['manifest.json']) ||
              !readFileSync(manifestPath).equals(freshManifest)) throw new Error('Companion build manifest changed during preparation');
          renameSync(manifestPath, join(transaction, 'vite-manifest.json'));
          movedManifest = true;
          rmdirSync(manifestDirectory);
        }
        renameSync(join(transaction, 'firebase.json'), configPath);
      } catch (error) {
        if (changedNginx) renameSync(join(transaction, 'original.nginx.conf'), include);
        if (movedManifest) {
          localDirectory(manifestDirectory);
          if (existsSync(manifestPath)) throw new Error('A concurrent companion build replaced its manifest during rollback.');
          renameSync(join(transaction, 'vite-manifest.json'), manifestPath);
        }
        throw error;
      }
    } finally { rmSync(transaction, { recursive: true, force: true }); }
  }
} finally { rmdirSync(lock); }
