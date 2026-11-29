import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { check, fingerprint, nonProductionHost, repo, scanEntries, secretIds } from './scan.mjs';

const requireWeb = createRequire(join(repo, 'web/package.json'));
export const webIds = ['contents', ...secretIds, 'debug-provider', 'source-maps', 'production-config', 'enterprise-provider'];
const companionIds = [...webIds, 'layout'];
export const idsForWeb = scope => scope === 'web' ? webIds : companionIds;

const releaseOrigin = /^https:\/\/(\[[a-f0-9:.]+\]|[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*)(?::\d+)?(?:\/[a-z0-9._~%/-]*)?$/;
const supportedDirectives = new Set(('default-src base-uri child-src connect-src font-src form-action frame-ancestors frame-src ' +
  'img-src manifest-src media-src object-src script-src script-src-attr script-src-elem style-src style-src-attr style-src-elem worker-src').split(' '));

function policyValue(value) {
  if (!value || /[^\t\n\f\r\x20-\x7e]|[$\\,]/.test(value)) throw new Error('Unsupported policy');
  const directives = new Map();
  for (const section of value.trim().split(';')) {
    const [name, ...tokens] = section.trim().toLowerCase().split(/\s+/);
    if (!name) continue;
    if (directives.has(name) || !/^[a-z][a-z0-9-]+$/.test(name)) throw new Error('Ambiguous policy');
    directives.set(name, tokens);
  }
  const connect = directives.get('connect-src'), unsafeEval = [...directives.values()].some(words => words.includes("'unsafe-eval'"));
  // A release CSP must target https origins only: plaintext http, loopback emulator hosts and
  // demo- prefixed Firebase project origins are all non-production and fail the check.
  const known = connect?.length > 0 && connect.every(word => {
    if (word === "'none'" || word === "'self'") return true;
    const origin = releaseOrigin.exec(word);
    return origin && URL.canParse(word) && !nonProductionHost(origin[1]);
  });
  const sources = directives.get('script-src-elem') ?? directives.get('script-src') ?? directives.get('default-src');
  const supported = [...directives.keys()].every(name => supportedDirectives.has(name)) &&
    (!sources || sources.every(word => word === "'none'" || word === "'self'" || releaseOrigin.test(word)));
  // Inline hashes, nonces, sandbox and conditional trust policies are outside this proof.
  return { unsafeEval, restrictedConnect: Boolean(known), connectsNowhere: connect?.length === 1 && connect[0] === "'none'",
    allowsSelfScript: supported && (!sources || sources.includes("'self'")), allowsInlineScript: supported && !sources };
}
export function csp(scope, bytes) {
  const id = scope + '.csp';
  if (!bytes) return check(id, 'blocked', { reason: 'Generated nginx include unavailable' });
  try {
    const text = bytes.toString('utf8');
    const token = /\s+|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[;{}]|[^\s{};#"'\\]+/gy;
    const root = { selector: '', headers: 0 }, locations = [root], stack = [root];
    let directive = [], at = 0;
    for (let m; (m = token.exec(text));) {
      const word = m[0]; at = token.lastIndex;
      if (/^[#\s]/.test(word)) continue;
      if (word === '{') {
        if (directive[0] !== 'location' || stack.length !== 1 || directive.length < 2) throw new Error('Unexpected block');
        const child = { selector: directive.slice(1).join(' '), headers: 0 };
        if (locations.some(s => s.selector === child.selector)) throw new Error('Duplicate location');
        stack.push(child); locations.push(child); directive = [];
      } else if (word === '}') {
        if (directive.length || stack.length !== 2) throw new Error('Unbalanced location');
        stack.pop();
      } else if (word === ';') {
        const current = stack.at(-1), [name, key, value, always] = directive;
        if (name === 'add_header') {
          current.headers++;
          if (key?.toLowerCase() === 'content-security-policy') {
            if (current.policy || directive.length !== 4 || always !== 'always') throw new Error('Ambiguous CSP header');
            current.policy = policyValue(value);
          }
        } else if (!['try_files', 'return'].includes(name)) throw new Error('Unknown serving directive');
        directive = [];
      } else directive.push(/^["']/.test(word) ? word.slice(1, -1) : word);
    }
    if (at !== text.length || directive.length || stack.length !== 1 || !root.policy) throw new Error('Incomplete policy');
    // Any local add_header suppresses inherited headers in these generated nginx includes.
    const effective = location => location.headers ? location.policy : root.policy;
    const policies = locations.map(effective);
    if (policies.some(value => !value)) throw new Error('A location drops its inherited CSP');
    // Intersect every potential document location; only these generated worker and
    // asset selectors are provably unrelated to the document.
    const assetSelector = /^(?:= \/sw\.js|(?:\^~ )?\/assets\/|~ \^\/assets\/\([a-z0-9_|\[\].-]+\)\$)$/i;
    const documents = locations.filter(location => !assetSelector.test(location.selector)).map(effective);
    const unsafeEval = policies.some(value => value.unsafeEval), restrictedConnect = policies.every(value => value.restrictedConnect);
    return check(id, !unsafeEval && restrictedConnect ? 'pass' : 'fail', { unsafeEval, restrictedConnect,
      connectsNowhere: documents.every(p => p.connectsNowhere), allowsSelfScript: documents.every(p => p.allowsSelfScript),
      allowsInlineScript: documents.every(p => p.allowsInlineScript), locations: locations.length - 1 });
  } catch { return check(id, 'fail', { reason: 'Generated nginx document or location CSP is missing or ambiguous' }); }
}

function scriptsFromDocument(parse5, html) {
  const scripts = [], policies = [];
  let ambiguous = false;
  function visit(node) {
    const attrs = Object.fromEntries((node.attrs ?? []).map(a => [a.name, a.value]));
    if (['iframe', 'frame', 'object', 'embed', 'form', 'base'].includes(node.tagName) ||
        Object.keys(attrs).some(k => k.startsWith('on')) || Object.values(attrs).some(v => /^\s*javascript:/i.test(v)) ||
        node.tagName === 'meta' && attrs['http-equiv']?.toLowerCase() === 'refresh') ambiguous = true;
    if (node.tagName === 'meta' && attrs['http-equiv']?.toLowerCase() === 'content-security-policy')
      policies.push(policyValue(attrs.content));
    if (node.tagName === 'script') {
      const type = attrs.type?.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '').toLowerCase();
      if (['application/json', 'application/ld+json'].includes(type) && !Object.hasOwn(attrs, 'src')) return;
      if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || type !== 'module' ||
          Object.keys(attrs).some(key => !['type', 'src', 'crossorigin'].includes(key)) || attrs.src === '') ambiguous = true;
      scripts.push({ src: attrs.src, text: (node.childNodes ?? []).map(n => n.value ?? '').join('') });
    }
    for (const child of node.childNodes ?? []) visit(child);
  }
  visit(parse5.parse(html));
  return { scripts, policies, ambiguous };
}

function resolveImport(from, ref) {
  if (typeof ref !== 'string' || ref.includes('//') || !/^(?:\/|\.\.?\/)/.test(ref) || !/^[a-z0-9._/-]+$/i.test(ref)) return null;
  const origin = 'https://artifact.invalid', target = new URL(ref, new URL('/' + from, origin));
  return target.origin === origin && /\.m?js$/i.test(target.pathname) ? target.pathname.slice(1) : null;
}

// A positive proof admits one plain ESM entry, named static imports, direct calls
// to synchronous functions, immutable inputs and a provider with unique instance
// methods. Its returned request has exactly a URL and a one-field token body.
// Dynamic loading, browser callbacks and unsupported prerequisites block the entry.
function providerEvidence(ts, parse5, entries, header) {
  const blocked = { used: false, inert: false, blocked: true };
  const document = entries.get('index.html');
  if (!document) return blocked;
  const { scripts, policies, ambiguous } = scriptsFromDocument(parse5, document.toString('utf8'));
  if (ambiguous || scripts.length > 1) return blocked;
  if (!scripts.length) return { used: false, inert: true, blocked: false };
  const admission = scripts[0].src === undefined ? 'allowsInlineScript' : 'allowsSelfScript';
  if (![header, ...policies].every(policy => policy[admission])) return blocked;

  const unsupported = Symbol(), stopped = Symbol(), uninitialized = Symbol(), functionValue = Symbol();
  const modules = new Map(), linking = new Set(), order = [], inCall = new Set();
  const K = ts.SyntaxKind;
  let bytesRead = 0, steps = 0, active = false, straight = true, witness = false;
  const name = n => n && (ts.isIdentifier(n) || ts.isStringLiteralLike(n)) ? n.text : undefined;
  function budget() { if (++steps > 16000) throw unsupported; }
  function scope(parent = null) { return { parent, bindings: new Map() }; }
  function declare(env, id, role, value) {
    if (!id || env.bindings.has(id)) throw unsupported;
    env.bindings.set(id, { role, value });
  }
  function imported(path, ref) {
    const target = resolveImport(path, ref);
    if (!target) throw unsupported;
    if (!entries.has(target)) throw stopped;
    return loadModule(target, entries.get(target));
  }
  function loadModule(file, bytes) {
    if (linking.has(file)) throw unsupported;
    if (modules.has(file)) return modules.get(file);
    bytesRead += bytes.length;
    if (modules.size >= 64 || bytes.length > 4 * 1024 * 1024 || bytesRead > 8 * 1024 * 1024) throw unsupported;
    // Reject native early syntax errors before any dependency can produce evidence.
    // The fixed parser receives bytes on stdin, inherits no preload flags and discards diagnostics.
    const grammar = spawnSync(process.execPath, ['--check', '--input-type=module', '-'], { input: bytes,
      env: {}, stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true, timeout: 3000, maxBuffer: 1024 });
    if (grammar.error || grammar.signal || ![0, 1].includes(grammar.status)) throw unsupported;
    if (grammar.status === 1) throw stopped;
    const source = ts.createSourceFile(file, bytes.toString('utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    if (source.parseDiagnostics.length) throw stopped;
    const mod = { source, env: scope(), exports: new Map(), imports: [] };
    modules.set(file, mod); linking.add(file);
    prepare(source.statements, mod.env);
    for (const n of source.statements) {
      budget();
      const inert = ts.isEmptyStatement(n) || ts.isExpressionStatement(n) && ts.isStringLiteralLike(n.expression) && n.expression.text === 'use strict' ||
        ts.isExportDeclaration(n) && !n.moduleSpecifier && n.exportClause?.elements?.length === 0;
      if (!inert) active = true;
      if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) {
        if (n.attributes || n.assertClause) throw unsupported;
        const dep = n.moduleSpecifier && imported(file, n.moduleSpecifier.text);
        if (ts.isImportDeclaration(n)) {
          const c = n.importClause;
          if (c?.name || c?.namedBindings && !ts.isNamedImports(c.namedBindings)) throw unsupported;
          for (const e of c?.namedBindings?.elements ?? []) {
            const ref = { dep, id: name(e.propertyName ?? e.name) };
            declare(mod.env, name(e.name), 'import', ref); mod.imports.push(ref);
          }
        } else {
          if (!n.exportClause || !ts.isNamedExports(n.exportClause)) throw unsupported;
          for (const e of n.exportClause.elements) mod.exports.set(name(e.name), { dep, id: name(e.propertyName ?? e.name) });
        }
      } else if (n.modifiers?.some(m => m.kind === K.ExportKeyword)) {
        if (n.modifiers.some(m => m.kind === K.DefaultKeyword)) throw unsupported;
        if (ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n)) mod.exports.set(name(n.name), { id: name(n.name) });
        else if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) mod.exports.set(name(d.name), { id: name(d.name) });
        else throw unsupported;
      } else if (ts.isExportAssignment(n)) throw unsupported;
    }
    linking.delete(file); order.push(mod);
    return mod;
  }
  function exported(mod, id, depth = 0) {
    budget();
    if (depth > 64) throw unsupported;
    const entry = mod.exports.get(id);
    if (!entry) throw stopped;
    if (entry.dep) return exported(entry.dep, entry.id, depth + 1);
    const cell = mod.env.bindings.get(entry.id);
    if (!cell) throw stopped;
    return cell.role === 'import' ? exported(cell.value.dep, cell.value.id, depth + 1) : cell;
  }
  function binding(env, id) {
    for (let here = env; here; here = here.parent) {
      const cell = here.bindings.get(id);
      if (!cell) continue;
      const found = cell.role === 'import' ? exported(cell.value.dep, cell.value.id) : cell;
      if (found.value === uninitialized) throw stopped;
      return found;
    }
    throw unsupported;
  }
  function prepare(statements, env) {
    for (const n of statements) {
      budget();
      if (ts.isFunctionDeclaration(n)) declare(env, name(n.name), 'function', { node: n, env });
      else if (ts.isClassDeclaration(n)) declare(env, name(n.name), 'class', uninitialized);
      else if (ts.isVariableStatement(n)) {
        if ((n.declarationList.flags & ts.NodeFlags.BlockScoped) !== ts.NodeFlags.Const) throw unsupported;
        for (const d of n.declarationList.declarations) {
          if (!ts.isIdentifier(d.name)) throw unsupported;
          declare(env, d.name.text, 'const', uninitialized);
        }
      } else if (!ts.isExpressionStatement(n) && !ts.isReturnStatement(n) && !ts.isEmptyStatement(n) &&
          !ts.isImportDeclaration(n) && !ts.isExportDeclaration(n)) straight = false;
    }
  }
  function instanceClass(n, env) {
    if (n.heritageClauses?.length) throw unsupported;
    const methods = new Map();
    for (const m of n.members) {
      if (!ts.isMethodDeclaration(m) || !ts.isIdentifier(m.name) || m.modifiers?.length || m.asteriskToken || methods.has(m.name.text)) throw unsupported;
      methods.set(m.name.text, { node: m, env });
    }
    return { methods };
  }
  function requestDescriptor(v) {
    if (!v?.fields) return false;
    if (v.fields.size !== 2 || !v.fields.has('url') || !v.fields.has('body')) throw unsupported;
    const url = v.fields.get('url'), body = v.fields.get('body');
    if (!body?.fields || body.fields.size !== 1 || !body.fields.has('recaptcha_enterprise_token')) throw unsupported;
    const token = body.fields.get('recaptcha_enterprise_token');
    if (url === functionValue || token === functionValue) throw unsupported;
    if (typeof token !== 'string' || !token.length || typeof url !== 'string') return false;
    if (url === 'exchangeRecaptchaEnterpriseToken') return true;
    const endpoint = URL.parse(url);
    return endpoint?.origin === 'https://content-firebaseappcheck.googleapis.com' &&
      !endpoint.username && !endpoint.password && !endpoint.hash &&
      /^\/v1\/projects\/[a-zA-Z0-9_-]+\/apps\/[a-zA-Z0-9_-]+(?:(?:[.:]|%3[aA])[a-zA-Z0-9_-]+)*:exchangeRecaptchaEnterpriseToken$/.test(endpoint.pathname);
  }
  function call(fn, args) {
    const { node, env } = fn;
    budget();
    if (inCall.has(node) || inCall.size >= 32 || node.asteriskToken || node.modifiers?.some(m => m.kind === K.AsyncKeyword) ||
        !node.body || node.parameters.some(p => !ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken)) throw unsupported;
    inCall.add(node);
    const local = scope(env);
    for (const [i, p] of node.parameters.entries()) declare(local, p.name.text, 'parameter', args[i]);
    // The service must directly return the actual option provider's token method.
    // A declaration, an unused helper or another instance cannot authorize this call.
    if (ts.isFunctionDeclaration(node) && name(node.name) === 'initializeAppCheck') {
      const stmt = node.body.statements.length === 1 && node.body.statements[0];
      const invoke = stmt && ts.isReturnStatement(stmt) && stmt.expression;
      const method = invoke && ts.isCallExpression(invoke) && !invoke.questionDotToken && invoke.expression;
      const owner = method && ts.isPropertyAccessExpression(method) && !method.questionDotToken && method.name.text === 'getToken' && method.expression;
      const options = owner && ts.isPropertyAccessExpression(owner) && !owner.questionDotToken && owner.name.text === 'provider' && owner.expression;
      if (node.parameters.length !== 2 || !options || !ts.isIdentifier(options) || options.text !== node.parameters[1].name.text ||
          invoke.arguments.length !== 1 || !ts.isIdentifier(invoke.arguments[0]) || invoke.arguments[0].text !== node.parameters[0].name.text) throw unsupported;
      const fields = args[1]?.fields, provider = fields?.get('provider');
      if (!fields || [...fields.keys()].some(key => !['provider', 'isTokenAutoRefreshEnabled'].includes(key)) || !provider?.instance) throw unsupported;
      if (fields.has('isTokenAutoRefreshEnabled') && typeof fields.get('isTokenAutoRefreshEnabled') !== 'boolean') throw unsupported;
      const methodFn = provider.instance.methods.get('getToken');
      if (!methodFn) throw stopped;
      const result = call(methodFn, [args[0]]);
      if (requestDescriptor(result)) {
        if (!straight) throw unsupported;
        witness = true;
      }
      inCall.delete(node);
      return result;
    }
    prepare(node.body.statements, local);
    const result = run(node.body.statements, local);
    inCall.delete(node);
    return result?.value;
  }
  function expression(n, env, depth = 0) {
    budget();
    if (depth > 64) throw unsupported;
    const sub = child => expression(child, env, depth + 1);
    if (ts.isStringLiteralLike(n)) return n.text;
    if (ts.isNumericLiteral(n)) return Number(n.text);
    if (n.kind === K.NullKeyword) return null;
    if (n.kind === K.TrueKeyword || n.kind === K.FalseKeyword) return n.kind === K.TrueKeyword;
    if (ts.isIdentifier(n)) return binding(env, n.text).value;
    if (ts.isParenthesizedExpression(n)) return sub(n.expression);
    if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return functionValue;
    if (ts.isObjectLiteralExpression(n)) {
      const fields = new Map();
      for (const p of n.properties) {
        budget();
        const key = name(p.name);
        if (key === undefined || ['__proto__', 'prototype', 'constructor', 'then', 'toJSON'].includes(key) || fields.has(key)) throw unsupported;
        if (ts.isPropertyAssignment(p)) fields.set(key, sub(p.initializer));
        else if (ts.isMethodDeclaration(p) || ts.isGetAccessorDeclaration(p) || ts.isSetAccessorDeclaration(p)) fields.set(key, functionValue);
        else throw unsupported;
      }
      return { fields };
    }
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && !n.arguments?.length) {
      const cls = binding(env, n.expression.text);
      if (cls.role !== 'class') throw unsupported;
      return { instance: cls.value };
    }
    if (ts.isCallExpression(n) && !n.questionDotToken) {
      if (ts.isIdentifier(n.expression)) {
        const callee = binding(env, n.expression.text);
        if (callee.role !== 'function') throw unsupported;
        return call(callee.value, n.arguments.map(sub));
      }
      // A literal console statement can establish absence; a host call cannot support a positive proof.
      if (ts.isPropertyAccessExpression(n.expression) && name(n.expression.expression) === 'console' &&
          n.expression.name.text === 'log' && n.arguments.every(a => ts.isStringLiteralLike(a))) { straight = false; return undefined; }
      throw unsupported;
    }
    // Known skipped branches can establish absence. Conditional execution never grants a positive proof.
    if (ts.isBinaryExpression(n) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken].includes(n.operatorToken.kind)) {
      straight = false;
      const left = sub(n.left), op = n.operatorToken.kind;
      return (op === K.QuestionQuestionToken ? left == null : op === K.AmpersandAmpersandToken ? Boolean(left) : !left) ? sub(n.right) : left;
    }
    if (ts.isConditionalExpression(n)) { straight = false; return sub(sub(n.condition) ? n.whenTrue : n.whenFalse); }
    throw unsupported;
  }
  function run(statements, env, depth = 0) {
    if (depth > 64) throw unsupported;
    for (const n of statements) {
      budget();
      if (ts.isFunctionDeclaration(n) || ts.isEmptyStatement(n) || ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) continue;
      if (ts.isClassDeclaration(n)) env.bindings.get(n.name.text).value = instanceClass(n, env);
      else if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) env.bindings.get(d.name.text).value = expression(d.initializer, env);
      else if (ts.isExpressionStatement(n)) expression(n.expression, env);
      else if (ts.isReturnStatement(n)) return { value: n.expression && expression(n.expression, env) };
      else if (ts.isThrowStatement(n)) { expression(n.expression, env); throw stopped; }
      else if (ts.isBlock(n) || ts.isIfStatement(n)) {
        straight = false;
        const child = ts.isBlock(n) ? n : expression(n.expression, env) ? n.thenStatement : n.elseStatement;
        if (child) {
          const nested = ts.isBlock(child) ? child.statements : [child], local = scope(env);
          prepare(nested, local);
          const result = run(nested, local, depth + 1);
          if (result) return result;
        }
      } else throw unsupported;
    }
  }
  try {
    const script = scripts[0];
    if (script.src !== undefined) imported('index.html', script.src);
    else loadModule('inline.js', Buffer.from(script.text));
    for (const mod of order) {
      for (const imp of mod.imports) exported(imp.dep, imp.id);
      for (const id of mod.exports.keys()) exported(mod, id);
    }
    for (const mod of order) run(mod.source.statements, mod.env);
    return witness && !straight ? blocked : { used: witness, inert: !active, blocked: false };
  } catch (e) {
    if (e === unsupported || e === stopped && witness) return blocked;
    if (e === stopped) return { used: false, inert: false, blocked: false };
    throw e;
  }
}

export function webChecks(scope, tree, policy) {
  const { entries, forbidden } = tree;
  const scans = scanEntries(scope, entries, forbidden).map(row => forbidden.length && row.result === 'pass'
    ? check(row.id, 'blocked', { ...row.detail, reason: 'A protected shipped entry was not opened' }) : row);
  const results = [check(scope + '.contents', forbidden.length ? 'blocked' : entries.has('index.html') ? 'pass' : 'fail',
    { filesRead: entries.size, restrictedEntries: forbidden.length }), ...scans];
  if (scope === 'unknown') {
    const findings = [];
    for (const name of [...entries.keys(), ...forbidden]) {
      if (name !== 'index.html' && !/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:[cm]?js|css|woff2?|png|svg|webp|ico|jpe?g|gif|avif|wasm)$/i.test(name))
        findings.push(fingerprint(name, entries.get(name) ?? name));
    }
    results.push(check('unknown.layout', entries.has('index.html') && !findings.length ? 'pass' : 'fail', { findings }));
  }
  const id = scope + '.enterprise-provider';
  let ts, html;
  try { ts = requireWeb('typescript'); html = requireWeb('parse5'); }
  catch { results.push(check(id, 'blocked', { reason: 'Install the locked web parser dependencies' })); return results; }
  try {
    const proof = providerEvidence(ts, html, entries, policy.detail);
    const inert = scope === 'unknown' && proof.inert && policy.result === 'pass' && policy.detail.connectsNowhere;
    const result = proof.used || inert ? 'pass' : proof.blocked ? 'blocked' : 'fail';
    results.push(check(id, result, { mode: inert ? 'inert' : 'active', reason: inert ? 'Inert companion document with no network connections' :
      proof.used ? 'A direct synchronous installer call returns the Enterprise request data from its provider instance' :
      proof.blocked ? 'Static proof requires one plain module entry and a closed synchronous installer, provider and request path' :
      'No complete direct Enterprise provider installation was found in the examined entry' }));
  } catch { results.push(check(id, 'blocked', { reason: 'Production module graph could not be verified' })); }
  return results;
}
