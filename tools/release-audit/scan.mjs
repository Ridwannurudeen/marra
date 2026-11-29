import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repo = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const requireWeb = createRequire(join(repo, 'web/package.json'));
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const byteOrder = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));
export const check = (id, result, detail) => ({ id, result, detail });
export const protectedName = path => path.split(/[/\\]/).some(part =>
  /^(?:\.env|google-services\.json$|(?:service[-_]?account|credentials|secrets?|tokens?)(?:\.(?:json|txt|pem|key)|$))|\.(?:keystore|jks|p12|pfx)$/i.test(part));
export const within = (root, file) => {
  const rel = relative(root, file);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep));
};
export function regular(path, maxBytes) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes || realpathSync(path) !== resolve(path)) throw new Error('Unsafe or oversized input');
  const data = readFileSync(path);
  if (data.length !== stat.size) throw new Error('Input changed during read');
  return data;
}
const publicNumbers = new Set([
  ...'ak am ar bn en es fr ha hi id ig ny pcm profiles pt so sw ur yo zh zu'.split(' ').map(code => code + '.json'),
  ...'ak am ar bn es id ig pcm pt so ur yo zh zu'.split(' ').map(code => code + '.notes.md'),
].map(file => 'marra/numbers/' + file));
export function publicPath(name) {
  if (publicNumbers.has(name) || /^(?:AndroidManifest\.xml|resources\.arsc|classes(?:[1-9]\d{0,3})?\.dex|index\.html|sw\.js|manifest\.webmanifest|privacy-policy\.html|marra\/(?:counterparty-prefixes\.json|unicode-15\.1\.0\.json))$/.test(name)) return name;
  const ext = extname(name).toLowerCase();
  const safeExt = /^\.(?:js|mjs|css|html|json|map|xml|txt|so|dex|md|woff2?|png|svg)$/.test(ext) ? ext : '';
  const prefix = /^(assets|res|lib|marra|META-INF)\//.exec(name)?.[1];
  return (prefix ? prefix + '/' : '') + '[path-' + sha(name).slice(0, 12) + ']' + safeExt;
}
export const fingerprint = (name, evidence) => ({ path: publicPath(name), sha256Prefix: sha(evidence).slice(0, 12) });
export const fileIdentity = bytes => ({ sha256: sha(bytes), size: bytes.length });
export function treeIdentity(entries) {
  const rows = [...entries].sort(([a], [b]) => byteOrder(a, b)).map(([name, bytes]) => [name, bytes.length, sha(bytes)]);
  return { sha256: sha(JSON.stringify(rows)), size: rows.reduce((size, row) => size + row[1], 0), files: rows.length };
}
export function directory(path) {
  if (!lstatSync(path).isDirectory() || realpathSync(path) !== resolve(path)) throw new Error('Expected an independent directory');
  const entries = new Map(), forbidden = [], seen = new Set();
  let size = 0;
  function walk(prefix, depth) {
    if (depth > 25) throw new Error('Directory depth exceeds audit limit');
    for (const entry of readdirSync(join(path, prefix), { withFileTypes: true })) {
      const name = prefix + entry.name, folded = name.normalize('NFC').toLowerCase();
      if (seen.has(folded) || seen.size >= 10000) throw new Error('Ambiguous or oversized directory');
      seen.add(folded);
      if (protectedName(name)) { forbidden.push(name); continue; }
      if (entry.isDirectory()) { walk(name + '/', depth + 1); continue; }
      const bytes = regular(join(path, name), 96 * 1024 * 1024);
      size += bytes.length;
      if (size > 512 * 1024 * 1024) throw new Error('Directory exceeds audit limit');
      entries.set(name, bytes);
    }
  }
  walk('', 0);
  return { entries, forbidden };
}

const uuidV4 = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const debugTokenKey = '(?:FIREBASE_APPCHECK_DEBUG_TOKEN|VITE_APPCHECK_DEBUG_TOKEN|app[\\s_-]?check[\\s_-]+debug[\\s_-]+(?:token|secret)|appcheck[\\s_-]?debug[\\s_-]?(?:token|secret)|debug[\\s_-](?:token|secret))';

// PEM may be a text file or a JS/JSON string. Count body characters across wrapped
// lines, including traditional encrypted PEM headers, without treating delimiters as keys.
const pemBreak = String.raw`(?:\r\n?|\n)`;
const pemMetadata = `(?:(?:Proc-Type|DEK-Info):[ \\t]*[A-Z0-9, -]{1,160}${pemBreak}){0,2}`;
const pemWrap = `(?:${pemBreak}[ \\t]*)`;
const pemChar = '[A-Za-z0-9+/=]';
const privateKeyPattern = new RegExp(
  `-----BEGIN (?:[A-Z0-9][A-Z0-9 -]{0,35} )?PRIVATE KEY(?: BLOCK)?-----[ \\t]*${pemBreak}${pemMetadata}` +
  `(?:[ \\t]*${pemBreak})?[ \\t]*(?=(?:${pemChar}${pemWrap}?){32})${pemChar}+(?:${pemWrap}${pemChar}+)*`, 'i');

const environmentName = String.raw`(?:export[ \t]+[A-Za-z_][A-Za-z0-9_]*|(?:VITE|FIREBASE|MARRA)_[A-Z0-9_]+|[A-Z][A-Z0-9_]*_(?:KEY|TOKEN|PASSWORD|SECRET))`;
const environmentBoundary = String.raw`(?:^|[\r\n\0"'\x60])[ \t]*`;
const environmentData = new RegExp(environmentBoundary + environmentName + String.raw`[ \t]*=[^\r\n\0]*`, 'g');
const environmentCode = new RegExp(environmentBoundary + environmentName + String.raw`[ \t]*=(?![=>])[^\r\n\0]*`, 'g');

const patterns = new Map([
  ['private-key', privateKeyPattern],
  ['service-account', /(?:["']private_key["']\s*:|\bprivate_key\s*:\s*["']|["']?client_email["']?\s*:\s*["'][^"'\s]{1,254}@(?:[a-z0-9.-]+\.)?iam\.gserviceaccount\.com["']|["']type["']\s*:\s*["']service_account["'])/i],
  ['dotenv', environmentData],
  ['public-api-key', /AIza[0-9A-Za-z_-]{35}(?![A-Za-z0-9_-])/g],
]);

// debug-token is scope-dependent (like debug-provider) and is installed per scope below.
export const secretIds = [...patterns.keys(), 'debug-token'];

const debugClass = /(?:DebugAppCheckProvider(?:Factory)?|(?:com[./])?google[./]firebase[./]appcheck[./]debug[./][A-Z][$\w]*)/i;
// Web: fail on app-side debug activation only. Never flag @firebase/app-check's own
// internal "exchangeDebugToken" string (referenced unconditionally by initializeAppCheck and
// therefore never tree-shaken out of any App Check web app).
const webDebugKey = '(?:FIREBASE|VITE)_APPCHECK_DEBUG_TOKEN';
const webDebugBinding = `${webDebugKey}[\\s"'\\]]*=(?!=)|[{,]\\s*(?:\\[\\s*)?["']?${webDebugKey}["']?(?:\\s*\\])?\\s*:` +
  `|\\b(?:Object\\.defineProperty|Reflect\\.(?:set|defineProperty))\\s*\\(\\s*(?:self|window|globalThis)\\s*,\\s*["']${webDebugKey}["']\\s*,`;
const debugExchange = /\bfetch\s*\(\s*["'`](?:[^"'`\s\\?#]{0,2048}[/:])?exchangeDebugToken(?:[?#][^"'`\s]*)?["'`]\s*[,)]/i;
const webDebug = new RegExp(webDebugBinding + '|' + debugExchange.source +
  '|CustomProvider|DebugAppCheckProvider(?:Factory)?|(?:initialize|enable)DebugMode|App Check debug provider', 'i');
const mapComment = /(?:\/\/[\x20\t]*[#@][\x20\t]*sourceMappingURL[\x20\t]*=|\/\*[\x20\t\r\n]*[#@][\x20\t\r\n]*sourceMappingURL[\x20\t]*=)/i;

// apk.debug-token: require App Check debug context — a debug-token key/variable name next to a
// UUIDv4, or (in app config/resources) a key with a value binding. A bare UUIDv4 (RFC 6455
// WebSocket GUID, ML Kit native IDs, Material anchor URLs) is never a token.
const apkDebugKeyUuid = new RegExp(`${debugTokenKey}[\\s"'=:()\\[\\]{},]{0,32}${uuidV4}`, 'gi');
const apkDebugKeyBound = new RegExp(`${debugTokenKey}[\\s"']*[=:]`, 'gi');
const apkXmlDebugKey = new RegExp(`\\bname\\s*=\\s*["'](?:firebase[._-]?)?${debugTokenKey}["']`, 'gi');
const binaryDebugKey = /(?:firebase[._-]?)?app[_-]?check[_-]?debug[_-]?(?:token|secret)/i;
const appConfigResource = /^(?:res\/|assets\/)|(?:AndroidManifest\.xml|resources\.arsc)$|\.(?:json|xml|txt|properties|conf|config)$/i;

// web.debug-token: an assignment or injected value — never the SDK's own read/log strings or
// the app's defensive `'FIREBASE_APPCHECK_DEBUG_TOKEN' in self` guard.
const webDebugToken = new RegExp(
  webDebugBinding +
  '|VITE_APPCHECK_DEBUG_TOKEN' +
  `|${debugTokenKey}[\\s"\'\u00a0]*[:=][\\s"\'\u00a0]*["']?(?:${uuidV4}|[A-Za-z0-9_-]{8,})`, 'gi');

// Read complete authorities and bound Firebase options. URL normalizes alternate IPv4
// and IPv6 spellings before the shared dist and CSP decision.
const hostOrFirebaseOption = /(?:\b(?:https?|wss?):|["'`(=]\s*)\/\/(?:[^\s/?#@"'`\\<>]{1,512}@)?(\[[a-f0-9:.]+\]|[a-z0-9.%_-]+)|\b(?:projectId|authDomain|VITE_FIREBASE_PROJECT_ID|VITE_FIREBASE_AUTH_DOMAIN)["']?\s*[:=]\s*["'`]([a-z0-9.:%_[\]-]+)["'`]/gi;
// Exact vendor spans from @firebase/auth 1.13.11: PT through the OAuthCredential class,
// ED through the popup function and its reachable anchor-navigation helper kD.
// Minified names depend on the bundler. Any SDK or Vite change fails closed until repinned.
// Pinned classes, functions and bindings remain reachable outside these spans; their callers
// are not proven. The pin proves only that the vendor bytes are exact.
const sdkLocalhostPin = '@firebase/auth 1.13.11';
const sdkLocalhostSpans = [
  { binding: 'PT', length: 1540, sha256: '58243c6d419f10ec05e8065d69dddf57b2f60192ce4c16e2bbef4ce30f2ed8f6' },
  { binding: 'ED', length: 836, sha256: 'f1d6571fe27b3d0353b0b2b7e000e290ff3cefa32c7536ba9191b364423ec651' },
];
function sdkLocalhostPins(entries) {
  const matches = [], literals = new Map();
  for (const pin of sdkLocalhostSpans) {
    const occurrences = [], prefix = pin.binding + '=\x60http://localhost\x60';
    for (const [name, bytes] of entries) {
      for (let index = bytes.indexOf(prefix); index !== -1; index = bytes.indexOf(prefix, index + 1)) {
        if (sha(bytes.subarray(index, index + pin.length)) === pin.sha256) occurrences.push({ name, bytes, index, pin });
      }
    }
    if (occurrences.length !== 1) return new Map();
    matches.push(occurrences[0]);
  }
  try {
    const ts = requireWeb('typescript');
    for (const { name, bytes, index, pin } of matches) {
      if (!/\.js$/i.test(name) || bytes.length > 4 * 1024 * 1024) return new Map();
      const reference = new RegExp('(?<![\\w$])' + pin.binding + '(?![\\w$])', 'g');
      const expected = [...bytes.subarray(index, index + pin.length).toString('latin1').matchAll(reference)].length;
      let safe = true;
      const complete = inspectLiteralViews(bytes.toString('latin1'), decoded => {
        if ([...decoded.matchAll(reference)].length !== expected) safe = false;
      });
      if (!safe || !complete) return new Map();
      const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const file = ts.createSourceFile('/audit-source.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
      if (file.parseDiagnostics.length) return new Map();
      const nodes = [file], offset = index + pin.binding.length + 2;
      let declared = false;
      while (nodes.length) {
        const node = nodes.pop();
        if (ts.isStringLiteralLike(node) && node.text === 'http://localhost' &&
            ts.isVariableDeclaration(node.parent) && node.parent.initializer === node &&
            ts.isIdentifier(node.parent.name) && node.parent.name.text === pin.binding &&
            Buffer.byteLength(source.slice(0, node.getStart(file) + 1)) === offset) declared = true;
        ts.forEachChild(node, child => { nodes.push(child); });
      }
      if (!declared) return new Map();
      if (!literals.has(name)) literals.set(name, new Set());
      literals.get(name).add(offset);
    }
  } catch { return new Map(); }
  return literals;
}
export function nonProductionHost(candidate) {
  const authority = !candidate.startsWith('[') && candidate.split(':').length > 2 ? '[' + candidate + ']' : candidate;
  let host = URL.parse('https://' + authority)?.hostname.replace(/\.$/, '');
  const mapped = /^\[::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})\]$/.exec(host);
  if (mapped) {
    const high = parseInt(mapped[1], 16), low = parseInt(mapped[2], 16);
    host = [high >>> 8, high & 255, low >>> 8, low & 255].join('.');
  }
  return Boolean(host && (host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' ||
    /^127(?:\.\d+){3}$/.test(host) || host === '10.0.2.2' || host.startsWith('demo-')));
}

const serializedEscape = /\\(?:([\\/"'bfnrtv])|x([\da-fA-F]{2})|u([\da-fA-F]{4})|u\{([\da-fA-F]{1,6})\})/g;
const controls = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };
function inspectLiteralViews(text, inspect) {
  // Visit the original and each complete decoded layer, including the last
  // available layer when the per-entry size, escape or depth limit is reached.
  for (let depth = 0; ; depth++) {
    text = inspect(text, depth === 0) ?? text;
    if (depth === 6 || text.length > 96 * 1024 * 1024) return text.search(serializedEscape) === -1;
    const parts = [];
    let offset = 0;
    for (const match of text.matchAll(serializedEscape)) {
      if (parts.length === 2 * 65536) return false;
      const [, simple, byte, unit, braced] = match;
      const code = simple ? 0 : parseInt(byte ?? unit ?? braced, 16);
      if (code > 0x10ffff) return false;
      const value = simple ? controls[simple] ?? simple : String.fromCodePoint(code);
      parts.push(text.slice(offset, match.index), value);
      offset = match.index + match[0].length;
    }
    if (!parts.length) return true;
    parts.push(text.slice(offset));
    text = parts.join('');
  }
}

const emulatorMethods = new Set(['Auth', 'DataConnect', 'Database', 'Firestore', 'Functions', 'Storage'].map(service => 'connect' + service + 'Emulator'));
function executableSources(name, text, data) {
  if (!/\.html$/i.test(name)) return [text];
  const sources = [], nodes = [requireWeb('parse5').parse(text)];
  while (nodes.length) {
    const node = nodes.pop();
    if (node.tagName === 'script') {
      const type = node.attrs?.find(attr => attr.name === 'type')?.value?.trim().toLowerCase();
      const content = (node.childNodes ?? []).map(child => child.value ?? '').join('');
      if (['application/json', 'application/ld+json'].includes(type)) data?.(content);
      else sources.push(content);
    } else for (const child of node.childNodes ?? []) nodes.push(child);
    for (const attr of node.attrs ?? []) {
      if (attr.name.startsWith('on')) sources.push(attr.value);
      else if (/^\s*javascript:/i.test(attr.value)) sources.push(attr.value.replace(/^\s*javascript:/i, ''));
    }
  }
  return sources;
}
function inspectEmulatorCalls(name, bytes, finding) {
  if (!/\.(?:[cm]?js|html)$/i.test(name)) return true;
  const html = /\.html$/i.test(name);
  if (!bytes.includes('Emulator') && !bytes.includes('\\') && !(html && bytes.includes('&'))) return true;
  if (bytes.length > 4 * 1024 * 1024) return false;
  try {
    const ts = requireWeb('typescript');
    const sources = executableSources(name, bytes.toString('utf8'));
    let complete = true;
    for (const source of sources) {
      const sourceName = '/audit-source.js';
      const file = ts.createSourceFile(sourceName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
      if (file.parseDiagnostics.length) { complete = false; continue; }
      const options = { noLib: true, noEmit: true, noResolve: true, allowJs: true, types: [], target: ts.ScriptTarget.Latest, module: ts.ModuleKind.ESNext };
      const host = {
        getSourceFile: path => path === sourceName ? file : undefined,
        getDefaultLibFileName: () => '', getCurrentDirectory: () => '/',
        getCanonicalFileName: path => path, useCaseSensitiveFileNames: () => true,
        getNewLine: () => '\n', fileExists: path => path === sourceName,
        readFile: path => path === sourceName ? source : undefined,
        writeFile: () => { throw new Error('Unexpected compiler emit'); },
      };
      const checker = ts.createProgram([sourceName], options, host).getTypeChecker();
      const importsBySymbol = new Map(), handled = new Set();
      for (const stmt of file.statements) {
        const imports = ts.isImportDeclaration(stmt) && stmt.importClause?.namedBindings;
        if (!imports || !ts.isNamedImports(imports)) continue;
        for (const spec of imports.elements) {
          const original = (spec.propertyName ?? spec.name).text;
          if (emulatorMethods.has(original)) {
            const symbol = checker.getSymbolAtLocation(spec.name);
            if (symbol) importsBySymbol.set(symbol, original);
            else complete = false;
          }
        }
      }
      function localProperty(receiver, key) {
        const symbol = checker.getTypeAtLocation(receiver).getProperty(key);
        const declarations = symbol?.declarations;
        if (!declarations?.length) return undefined;
        return declarations.every(declaration => ts.isPropertyAssignment(declaration) &&
          (ts.isStringLiteralLike(declaration.initializer) || ts.isNumericLiteral(declaration.initializer) ||
           [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(declaration.initializer.kind)) ||
          ts.isMethodDeclaration(declaration) && declaration.parameters.length === 0 && declaration.body?.statements.length === 0) ? 'inert' : 'unresolved';
      }
      function identifierMethod(node) {
        const symbol = ts.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
        if (importsBySymbol.has(symbol)) return importsBySymbol.get(symbol);
        return emulatorMethods.has(node.text) && !symbol ? node.text : null;
      }
      const nodes = [file];
      while (nodes.length) {
        const node = nodes.pop();
        if (ts.isImportDeclaration(node)) continue;
        if (ts.isFunctionExpression(node) && node.name && emulatorMethods.has(node.name.text)) complete = false;
        if (ts.isCallExpression(node)) {
          let target = node.expression;
          while (ts.isParenthesizedExpression(target)) target = target.expression;
          const member = ts.isPropertyAccessExpression(target) ? target.name :
            ts.isElementAccessExpression(target) && ts.isStringLiteralLike(target.argumentExpression) ? target.argumentExpression : null;
          const method = member ? emulatorMethods.has(member.text) && localProperty(target.expression, member.text) === undefined && member.text :
            ts.isIdentifier(target) && identifierMethod(target);
          if (method) {
            handled.add(member ?? target);
            finding(method);
          } else if (member?.text === 'useEmulator') {
            handled.add(member);
            const host = node.arguments[0];
            if (host && ts.isStringLiteralLike(host) && nonProductionHost(host.text)) finding(host.text);
            else complete = false;
          }
        }
        if (ts.isBindingElement(node)) {
          let key = node.propertyName ?? node.name;
          if (ts.isComputedPropertyName(key)) key = key.expression;
          if ((ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && emulatorMethods.has(key.text)) {
            const declaration = node.parent.parent;
            if (!ts.isVariableDeclaration(declaration) || !declaration.initializer || localProperty(declaration.initializer, key.text) !== 'inert') complete = false;
          }
        }
        if (!handled.has(node) && (ts.isIdentifier(node) || ts.isStringLiteralLike(node) && ts.isElementAccessExpression(node.parent) &&
            node.parent.argumentExpression === node)) {
          const parent = node.parent;
          const member = ts.isPropertyAccessExpression(parent) && parent.name === node ||
            ts.isElementAccessExpression(parent) && parent.argumentExpression === node;
          const write = member && (ts.isAssignmentTarget(parent) || ts.isDeleteExpression(parent.parent));
          const declared = parent.name === node && (ts.isFunctionDeclaration(parent) || ts.isFunctionExpression(parent) || ts.isMethodDeclaration(parent) ||
            ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isPropertyAssignment(parent) || ts.isClassDeclaration(parent));
          const known = member ? emulatorMethods.has(node.text) && localProperty(parent.expression, node.text) !== 'inert' :
            ts.isIdentifier(node) && identifierMethod(node);
          const localConnector = ts.isIdentifier(node) && emulatorMethods.has(node.text) &&
            checker.getSymbolAtLocation(node)?.declarations?.some(declaration => ts.isFunctionDeclaration(declaration) || ts.isVariableDeclaration(declaration));
          if (!declared && (known || localConnector || member && node.text === 'useEmulator' || write && emulatorMethods.has(node.text))) complete = false;
        }
        ts.forEachChild(node, child => { nodes.push(child); });
      }
    }
    return complete;
  } catch { return false; }
}

function* decodedText(bytes, dex) {
  const raw = bytes.toString('latin1');
  yield dex ? raw.replaceAll('\xc0\x80', '\0') : raw;
  if (bytes.includes(0)) {
    yield bytes.toString('utf16le');
    // Odd-aligned UTF-16 content (a leading stray byte) is decoded by shifting the bytes into a
    // zero-offset buffer. Node's `toString('utf16le', 1)` corrupts the heap on large buffers.
    if (bytes.length > 1) {
      const odd = Buffer.allocUnsafe(bytes.length - 1);
      bytes.copy(odd, 0, 1);
      yield odd.toString('utf16le');
    }
  }
}
export function scanEntries(scope, entries, forbidden = []) {
  const checks = new Map(patterns);
  checks.set('debug-provider', scope === 'apk' ? debugClass : webDebug);
  checks.set('debug-token', scope === 'apk' ? apkDebugKeyUuid : webDebugToken);
  if (scope !== 'apk') {
    checks.set('source-maps', mapComment);
    checks.set('production-config', hostOrFirebaseOption);
  }
  const findings = new Map([...checks.keys()].map(id => [id, new Map()]));
  const unresolved = new Set(), sdkLocalhostExemptions = new Set();
  const pinnedLocalhost = scope === 'apk' ? new Map() : sdkLocalhostPins(entries);
  let unresolvedResource = false;
  function add(id, name, value) {
    const item = fingerprint(name, value);
    findings.get(id).set(item.path + ':' + item.sha256Prefix, item);
  }
  for (const name of forbidden) add('dotenv', name, name);
  for (const [name, bytes] of entries) {
    if (protectedName(name)) add('dotenv', name, name);
    if (scope !== 'apk' && /\.map$/i.test(name)) add('source-maps', name, bytes);
    if (scope !== 'apk' && !inspectEmulatorCalls(name, bytes, value => add('production-config', name, value))) unresolved.add('production-config');
    const dex = /^classes(?:\d+)?\.dex$/.test(name);
    const config = appConfigResource.test(name);
    const xml = /\.xml$/i.test(name);
    const compiled = scope === 'apk' && (name === 'resources.arsc' || xml && bytes.length >= 8 && bytes.readUInt16LE(0) === 3);
    const executable = /\.(?:[cm]?js|html)$/i.test(name);
    let rawBytes = true;
    function inspect(text, raw) {
      const sdkLiterals = [];
      if (raw && text.length < 1024 * 1024 && /^[\x20-\x7e\t\r\n]+$/.test(text)) {
        const lines = text.trim().split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith('#'));
        const assignments = lines.length && lines.every(line => /^\s*(?:export\s+)?[A-Za-z_]\w*\s*=(?![=>])\s*[^;\r\n]+\s*$/.test(line));
        // Java .properties also uses key=value, including the SDK's lowercase version metadata.
        if (assignments && (!/\.properties$/i.test(name) || lines.some(line => /^\s*(?:export\s+|[A-Z][A-Z0-9_]+\s*=)/.test(line)))) add('dotenv', name, lines[0]);
      }
      if (raw && executable && (text.includes('=') || text.includes('\\') || /\.html$/i.test(name))) {
        if (bytes.length > 4 * 1024 * 1024) unresolved.add('dotenv');
        else try {
          const ts = requireWeb('typescript');
          const inspectData = value => {
            const complete = inspectLiteralViews(value, decoded => {
              for (const match of decoded.matchAll(environmentData)) add('dotenv', name, match[0]);
            });
            if (!complete) unresolved.add('dotenv');
          };
          const code = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          for (const source of executableSources(name, code, inspectData)) {
            const file = ts.createSourceFile('/audit-source.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
            if (file.parseDiagnostics.length) unresolved.add('dotenv');
            const nodes = [file];
            while (nodes.length) {
              const node = nodes.pop();
              if (ts.isStringLiteralLike(node)) inspectData(node.text);
              ts.forEachChild(node, child => { nodes.push(child); });
            }
          }
        } catch { unresolved.add('dotenv'); }
      }
      for (const [id, pattern] of checks) {
        if (id === 'source-maps' && !raw) continue;
        if (id === 'debug-provider' && scope === 'apk' && !dex) continue;
        if (id === 'debug-token' && scope === 'apk') {
          for (const match of text.matchAll(pattern)) add(id, name, match[0]);
          if (config) for (const match of text.matchAll(apkDebugKeyBound)) add(id, name, match[0]);
          if (xml && !compiled) for (const match of text.matchAll(apkXmlDebugKey)) add(id, name, match[0]);
          if (compiled && binaryDebugKey.test(text)) unresolvedResource = true;
          continue;
        }
        // Global scanning surfaces every finding in a file so a benign first match can never
        // hide a real secret later in the same file (bounded per file for pathological inputs).
        const global = id === 'dotenv' && executable ? environmentCode : pattern.global ? pattern : new RegExp(pattern.source, pattern.flags + 'g');
        let budget = 0;
        for (const match of text.matchAll(global)) {
          if (id === 'production-config' && !nonProductionHost(match[1] ?? match[2])) continue;
          if (id === 'production-config' && raw && rawBytes && pinnedLocalhost.get(name)?.has(match.index)) {
            sdkLocalhostExemptions.add(name + ':' + match.index);
            sdkLiterals.push(match.index);
            continue;
          }
          add(id, name, match[0]); if (++budget >= 1000) break;
        }
      }
      if (sdkLiterals.length) return sdkLiterals.reduceRight((decoded, index) =>
        decoded.slice(0, index) + ' '.repeat('http://localhost'.length) + decoded.slice(index + 'http://localhost'.length), text);
    }
    for (const representation of decodedText(bytes, dex)) {
      if (!inspectLiteralViews(representation, inspect)) {
        for (const id of checks.keys())
          if (id !== 'source-maps' && (id !== 'debug-provider' || scope !== 'apk' || dex)) unresolved.add(id);
      }
      rawBytes = false;
    }
  }
  return [...findings].map(([id, hits]) => {
    const detail = { count: hits.size, findings: [...hits.values()] };
    if (id === 'production-config' && !hits.size && !unresolved.has(id) && sdkLocalhostExemptions.size) {
      if (sdkLocalhostExemptions.size !== 2) return check(scope + '.' + id, 'fail', { ...detail, reason: 'Expected both Firebase Auth localhost pins' });
      detail.sdkLocalhostExemptions = 2;
      detail.sdkLocalhostPin = sdkLocalhostPin;
    }
    if (id === 'public-api-key') {
      detail.level = 'info';
      if (unresolved.has(id)) detail.complete = false;
    } else if (!hits.size && unresolved.has(id))
      return check(scope + '.' + id, 'blocked', { ...detail, reason: 'A serialized value or emulator configuration exceeded the supported static checks' });
    if (id === 'debug-token' && !hits.size && unresolvedResource)
      return check(scope + '.' + id, 'blocked', { ...detail, reason: 'A compiled Android debug setting has an unresolved resource binding' });
    return check(scope + '.' + id, hits.size && id !== 'public-api-key' ? 'fail' : 'pass', detail);
  });
}
