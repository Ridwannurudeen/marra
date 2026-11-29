import { createHash } from 'node:crypto';
import { crc32, inflateRawSync } from 'node:zlib';

function need(condition) { if (!condition) throw new Error('Invalid Android artifact structure'); }
const utf8 = new TextDecoder('utf-8', { fatal: true });

export function unpack(apk) {
  let end = apk.length - 22;
  for (; end >= Math.max(0, apk.length - 65557); end--) {
    if (apk.readUInt32LE(end) === 0x06054b50 && end + 22 + apk.readUInt16LE(end + 20) === apk.length) break;
  }
  need(end >= Math.max(0, apk.length - 65557));
  const count = apk.readUInt16LE(end + 10), central = apk.readUInt32LE(end + 16);
  need(!apk.readUInt32LE(end + 4) && count > 0 && count <= 10000 && apk.readUInt16LE(end + 8) === count && central + apk.readUInt32LE(end + 12) === end);
  let p = central, total = 0;
  const entries = new Map(), names = new Set(), spans = [];
  for (let i = 0; i < count; i++) {
    need(p + 46 <= end && apk.readUInt32LE(p) === 0x02014b50);
    const flags = apk.readUInt16LE(p + 8), method = apk.readUInt16LE(p + 10), crc = apk.readUInt32LE(p + 16);
    const packed = apk.readUInt32LE(p + 20), size = apk.readUInt32LE(p + 24), nameSize = apk.readUInt16LE(p + 28);
    const local = apk.readUInt32LE(p + 42), next = p + 46 + nameSize + apk.readUInt16LE(p + 30) + apk.readUInt16LE(p + 32);
    need(next <= end && nameSize && nameSize <= 2048 && (flags & ~0x080e) === 0 && [0, 8].includes(method) && !apk.readUInt16LE(p + 34));
    const nameBytes = apk.subarray(p + 46, p + 46 + nameSize), name = utf8.decode(nameBytes), isDir = name.endsWith('/');
    const parts = (isDir ? name.slice(0, -1) : name).split('/'), clean = parts.join('/').normalize('NFC');
    need(!parts.some(part => !part || part === '.' || part === '..' || /[\\:\x00-\x1f\x7f]/.test(part)) && !names.has(clean));
    names.add(clean);
    need((apk.readUInt32LE(p + 38) >>> 16 & 0xf000) !== 0xa000 && local + 30 <= central && apk.readUInt32LE(local) === 0x04034b50);
    need(apk.readUInt16LE(local + 6) === flags && apk.readUInt16LE(local + 8) === method && apk.readUInt16LE(local + 26) === nameSize);
    need(apk.subarray(local + 30, local + 30 + nameSize).equals(nameBytes));
    const start = local + 30 + nameSize + apk.readUInt16LE(local + 28);
    let stop = start + packed;
    total += size;
    need(stop <= central && size <= 96 * 1024 * 1024 && total <= 512 * 1024 * 1024);
    if (flags & 8) {
      if (apk.readUInt32LE(stop) === 0x08074b50) stop += 4;
      need(stop + 12 <= central && apk.readUInt32LE(stop) === crc && apk.readUInt32LE(stop + 4) === packed && apk.readUInt32LE(stop + 8) === size);
      stop += 12;
    } else need(apk.readUInt32LE(local + 14) === crc && apk.readUInt32LE(local + 18) === packed && apk.readUInt32LE(local + 22) === size);
    const encoded = apk.subarray(start, start + packed);
    let bytes = encoded;
    if (method === 8) {
      const inflated = inflateRawSync(encoded, { maxOutputLength: Math.max(1, size), info: true });
      need(inflated.engine.bytesWritten === packed); bytes = inflated.buffer;
    }
    need(bytes.length === size && crc32(bytes) === crc && (!isDir || !size));
    if (!isDir) entries.set(name, bytes);
    spans.push([local, stop]); p = next;
  }
  need(p === end);
  spans.sort((a, b) => a[0] - b[0]);
  need(!spans[0][0] && spans.every(([start], i) => !i || start === spans[i - 1][1]));
  const last = spans.at(-1)[1], magic = 'APK Sig Block 42';
  const signingBlock = central >= 32 && apk.toString('latin1', central - 16, central) === magic;
  if (signingBlock) {
    const length = apk.readBigUInt64LE(central - 24);
    need(length >= 24n && length <= BigInt(central - last - 8));
    const start = central - Number(length) - 8;
    // apksigner pads the ZIP with zeroes up to a page boundary before the signing block.
    need(apk.readBigUInt64LE(start) === length && (start === last ||
      start % 4096 === 0 && start - last < 65536 && apk.subarray(last, start).every(byte => byte === 0)));
  } else need(last === central);
  return { entries, signingBlock };
}

const androidNS = 'http://schemas.android.com/apk/res/android';
const attrIds = { name: 0x01010003, allowBackup: 0x01010280, usesCleartextTraffic: 0x010104ec, debuggable: 0x0101000f };
const nil = 0xffffffff;
function stringPool(bytes, off, header, end) {
  const count = bytes.readUInt32LE(off + 8), start = off + bytes.readUInt32LE(off + 20), isUtf8 = bytes.readUInt32LE(off + 16) & 0x100;
  need(header >= 28 && count <= 200000 && off + header + count * 4 <= start && start <= end);
  const strings = [], cache = new Map();
  let decoded = 0;
  for (let i = 0; i < count; i++) {
    const position = start + bytes.readUInt32LE(off + header + 4 * i);
    if (cache.has(position)) { strings.push(cache.get(position)); continue; }
    let p = position, text;
    need(p < end);
    function length8() { let value = bytes[p++]; if (value & 128) value = (value & 127) * 256 + bytes[p++]; return value; }
    if (isUtf8) {
      const chars = length8(), len = length8(); need(p + len < end && bytes[p + len] === 0);
      decoded += chars; need(decoded <= 1024 * 1024);
      text = utf8.decode(bytes.subarray(p, p + len)); need(text.length === chars);
    } else {
      let len = bytes.readUInt16LE(p); p += 2;
      if (len & 0x8000) { len = (len & 0x7fff) * 65536 + bytes.readUInt16LE(p); p += 2; }
      decoded += len; need(decoded <= 1024 * 1024);
      need(p + len * 2 + 2 <= end && !bytes.readUInt16LE(p + len * 2)); text = bytes.toString('utf16le', p, p + len * 2);
    }
    cache.set(position, text); strings.push(text);
  }
  return strings;
}

export function binaryManifest(bytes) {
  need(bytes.readUInt16LE(0) === 3 && bytes.readUInt16LE(2) === 8 && bytes.readUInt32LE(4) === bytes.length);
  let strings, resources = [], root = 0, application = 0;
  const stack = [], out = { permissions: [], application: {} };
  const str = i => { need(i < strings.length); return strings[i]; };
  for (let off = 8; off < bytes.length;) {
    const type = bytes.readUInt16LE(off), header = bytes.readUInt16LE(off + 2), end = off + bytes.readUInt32LE(off + 4);
    need(header >= 8 && off + header <= end && end <= bytes.length);
    const p = off + header;
    if (type === 1) { need(!strings); strings = stringPool(bytes, off, header, end); }
    if (type === 0x180) { need(strings && !resources.length && (end - p) % 4 === 0); for (let q = p; q < end; q += 4) resources.push(bytes.readUInt32LE(q)); }
    if (type === 0x102) {
      need(strings && header >= 16 && p + 20 <= end);
      const el = str(bytes.readUInt32LE(p + 4)), namespace = bytes.readUInt32LE(p);
      need(namespace === nil);
      const start = p + bytes.readUInt16LE(p + 8), size = bytes.readUInt16LE(p + 10), count = bytes.readUInt16LE(p + 12);
      need(start >= p + 20 && size >= 20 && start + count * size <= end);
      const attrs = new Map();
      for (let i = 0; i < count; i++) {
        const a = start + size * i, ns = bytes.readUInt32LE(a), nameId = bytes.readUInt32LE(a + 4), key = str(nameId);
        const uri = ns === nil ? '' : str(ns), id = resources[nameId];
        if (uri === androidNS && Object.hasOwn(attrIds, key)) need(id === attrIds[key]);
        if (Object.values(attrIds).includes(id)) need(uri === androidNS && id === attrIds[key]);
        const name = uri + ':' + key, type = bytes[a + 15], value = bytes.readUInt32LE(a + 16);
        need(!attrs.has(name) && bytes.readUInt16LE(a + 12) === 8);
        attrs.set(name, type === 3 ? str(value) : type === 18 ? value !== 0 : null);
      }
      if (!stack.length) { need(el === 'manifest' && ++root === 1); out.pkg = attrs.get(':package'); }
      if (stack.length === 1 && el === 'application') {
        need(++application === 1);
        out.applicationClass = attrs.get(androidNS + ':name');
        for (const key of ['debuggable', 'allowBackup', 'usesCleartextTraffic']) if (attrs.has(androidNS + ':' + key)) {
          const value = attrs.get(androidNS + ':' + key);
          out.application[key] = typeof value === 'boolean' ? value : null;
        }
      }
      if (stack.length === 1 && /^uses-permission(?:-sdk-(?:23|m))?$/.test(el)) {
        const value = attrs.get(androidNS + ':name'); need(typeof value === 'string'); out.permissions.push(value);
      }
      stack.push(el);
    }
    if (type === 0x103) need(p + 8 <= end && stack.pop() === str(bytes.readUInt32LE(p + 4)));
    need([1, 0x180, 0x100, 0x101, 0x102, 0x103, 0x104].includes(type)); off = end;
  }
  need(root && application && !stack.length && typeof out.pkg === 'string');
  return out;
}

const configType = 'Lxyz/marra/android/BuildConfig;';
const installType = 'Lxyz/marra/android/data/AppCheckProvider;';
const playType = 'Lcom/google/firebase/appcheck/playintegrity/PlayIntegrityAppCheckProviderFactory;';
const checkType = 'Lcom/google/firebase/appcheck/FirebaseAppCheck;';
const firebaseApp = 'Lcom/google/firebase/FirebaseApp;';
const environment = 'Lxyz/marra/android/data/FirebaseEnvironment;';
const graph = 'Lxyz/marra/android/AppGraph;';
const lazyType = 'Lkotlin/Lazy;';
const installKey = installType + '->install(' + firebaseApp + ')V';
const getterKey = environment + '->getApp()' + firebaseApp;

// Standard Dalvik instruction lengths in 16-bit code units. Payload pseudo-instructions
// carry a variable length and are never executable control-flow destinations.
const widths = new Uint8Array(256).fill(1);
for (const [start, end] of [[0x2d, 0x3d], [0x44, 0x6d], [0x90, 0xaf], [0xd0, 0xe2]]) widths.fill(2, start, end + 1);
for (const op of [2, 5, 8, 0x13, 0x15, 0x16, 0x19, 0x1a, 0x1c, 0x1f, 0x20, 0x22, 0x23, 0x29, 0xfe, 0xff]) widths[op] = 2;
for (const op of [3, 6, 9, 0x14, 0x17, 0x1b, 0x24, 0x25, 0x26, 0x2a, 0x2b, 0x2c, 0xfc, 0xfd]) widths[op] = 3;
widths.fill(3, 0x6e, 0x73); widths.fill(3, 0x74, 0x79); widths[0x18] = 5; widths[0xfa] = 4; widths[0xfb] = 4;
function codeFlow(bytes, code) {
  const size = bytes.readUInt32LE(code + 12), start = code + 16;
  need(size > 0 && size <= 512 * 1024 && start + size * 2 <= bytes.length);
  const word = i => { need(i >= 0 && i < size); return bytes.readUInt16LE(start + 2 * i); };
  const delta = i => bytes.readInt32LE(start + 2 * i);
  const items = new Map(), live = new Set(), pending = [0];
  for (let i = 0; i < size;) {
    const raw = word(i), op = raw & 255, regs = raw >> 8;
    let width = widths[op];
    if (!op && regs) {
      if (regs === 1) width = 4 + word(i + 1) * 2;
      else if (regs === 2) width = 2 + word(i + 1) * 4;
      else if (regs === 3) width = 4 + Math.ceil(word(i + 1) * bytes.readUInt32LE(start + 2 * (i + 2)) / 2);
      else throw new Error('Unknown DEX payload');
    }
    need(i + width <= size);
    items.set(i, { i, op, regs, next: i + width, arg: width > 1 ? word(i + 1) : 0, encodedArgs: width > 2 ? word(i + 2) : 0 });
    i += width;
  }
  while (pending.length) {
    const i = pending.pop(); if (live.has(i)) continue;
    const n = items.get(i); need(n && (n.op || !n.regs)); live.add(i);
    if (n.op >= 0x0e && n.op <= 0x11 || n.op === 0x27) continue;
    if (n.op === 0x28 || n.op === 0x29 || n.op === 0x2a) {
      pending.push(i + (n.op === 0x28 ? n.regs << 24 >> 24 : n.op === 0x29 ? n.arg << 16 >> 16 : delta(i + 1))); continue;
    }
    if (n.op >= 0x32 && n.op <= 0x3d) pending.push(i + (n.arg << 16 >> 16));
    if (n.op === 0x2b || n.op === 0x2c) {
      const table = i + delta(i + 1), length = word(table + 1);
      need(word(table) === (n.op === 0x2b ? 0x100 : 0x200));
      const first = n.op === 0x2b ? table + 4 : table + 2 + 2 * length;
      for (let k = 0; k < length; k++) pending.push(i + delta(first + 2 * k));
    }
    pending.push(n.next);
  }
  return new Map([...live].map(i => [i, items.get(i)]));
}
const isInvoke = op => op >= 0x6e && op <= 0x72 || op >= 0x74 && op <= 0x78;
function registers(op, regs, values) {
  if (op >= 0x74) return Array.from({ length: regs }, (_, i) => values + i);
  const count = regs >> 4; need(count <= 5);
  return [values & 15, values >> 4 & 15, values >> 8 & 15, values >> 12, regs & 15].slice(0, count);
}
export function inspectDex(bytes, application) {
  need(/^dex\n0(?:35|37|38|39|40)\x00$/.test(bytes.toString('latin1', 0, 8)) && bytes.length >= 112 && bytes.readUInt32LE(32) === bytes.length &&
    bytes.readUInt32LE(36) === 112 && bytes.readUInt32LE(40) === 0x12345678 && createHash('sha1').update(bytes.subarray(32)).digest().equals(bytes.subarray(12, 32)));
  const u32 = offset => bytes.readUInt32LE(offset), u16 = offset => bytes.readUInt16LE(offset);
  const tables = [56, 64, 80, 88, 96].map((offset, i) => {
    const count = u32(offset), first = u32(offset + 4), width = [4, 4, 8, 8, 32][i];
    need(first + count * width <= bytes.length);
    return index => { need(index >= 0 && index < count); return first + index * width; };
  });
  const [stringId, typeId, fieldId, methodId, classDef] = tables;
  function uleb(cursor) {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const b = bytes[cursor.p++]; need(b !== undefined && (i !== 4 || b <= 15)); value += (b & 127) * 2 ** (i * 7);
      if (b < 128) return value;
    }
    throw new Error('Invalid DEX integer');
  }
  const strings = new Map();
  function string(index) {
    if (strings.has(index)) return strings.get(index);
    const cursor = { p: u32(stringId(index)) }, length = uleb(cursor), start = cursor.p;
    const end = bytes.indexOf(0, start); need(end >= start && length <= end - start);
    // Modified UTF-8 encodes a UTF-16 code unit at a time, including encoded NUL.
    let value = '';
    for (let i = start; i < end;) {
      const a = bytes[i++]; let code = a;
      if (a >= 128) {
        const b = bytes[i++]; need((b & 192) === 128);
        if ((a & 224) === 192) { code = (a & 31) * 64 + (b & 63); need(code === 0 || code >= 128); }
        else { const c = bytes[i++]; need((a & 240) === 224 && (c & 192) === 128); code = (a & 15) * 4096 + (b & 63) * 64 + (c & 63); need(code >= 2048); }
      }
      value += String.fromCharCode(code);
    }
    need(value.length === length); strings.set(index, value); return value;
  }
  const type = i => string(u32(typeId(i)));
  function method(i) {
    const m = methodId(i), owner = type(u16(m)), name = string(u32(m + 4)), proto = u16(m + 2);
    need(proto < u32(72)); const at = u32(76) + 12 * proto, params = u32(at + 8);
    const count = params ? u32(params) : 0; need(count <= 255 && (!params || params + 4 + count * 2 <= bytes.length));
    const args = Array.from({ length: count }, (_, j) => type(u16(params + 4 + 2 * j)));
    const returns = type(u32(at + 4));
    return { owner, name, returns, key: owner + '->' + name + '(' + args.join('') + ')' + returns };
  }
  function appField(i) {
    const f = fieldId(i);
    return type(u16(f)) === environment && type(u16(f + 2)) === lazyType && string(u32(f + 4)) === 'app$delegate';
  }
  function installs(code) {
    const units = u32(code + 12), start = code + 16, tags = new Map([[u16(code) - 1, 'app']]);
    need(start + units * 2 <= bytes.length);
    const word = i => { need(i < units); return u16(start + 2 * i); };
    let pending, installed = false;
    for (let i = 0; i < units;) {
      const op = word(i) & 255, r = word(i) >> 8;
      if (op === 0x0c) { tags.set(r, pending); pending = undefined; i++; continue; }
      pending = undefined;
      if (op >= 0x6e && op <= 0x72 || op >= 0x74 && op <= 0x78) {
        const target = method(word(i + 1)), args = registers(op, r, word(i + 2));
        const isStatic = op === 0x71 || op === 0x77;
        if (isStatic && target.key === playType + '->getInstance()' + playType) pending = 'factory';
        if (isStatic && target.key === checkType + '->getInstance(' + firebaseApp + ')' + checkType && tags.get(args[0]) === 'app') pending = 'check';
        if (target.owner === checkType && target.name === 'installAppCheckProviderFactory') {
          if (args.length !== 2 || tags.get(args[0]) !== 'check' || tags.get(args[1]) !== 'factory') return false;
          installed = true;
        }
        i += 3;
      } else if (op === 0x1f) { word(i + 1); i += 2; }
      else if (op === 0x1a || op === 0x1b) { tags.delete(r); i += op === 0x1a ? 2 : 3; }
      else if (op === 0x07) { tags.set(r & 15, tags.get(r >> 4)); i++; }
      else if (op === 0x0e && i + 1 === units) return installed;
      else return false;
    }
    return false;
  }
  function firebasePath(code, fn) {
    const flow = codeFlow(bytes, code), info = { key: fn.key, calls: [], callbacks: [], initializes: false, readsDelegate: false };
    const target = n => n && isInvoke(n.op) ? method(n.arg) : null;
    for (const n of flow.values()) {
      const callee = target(n), next = flow.get(n.next);
      if (callee) info.calls.push(callee.key);
      if (fn.owner === environment && callee?.owner === firebaseApp && callee.name === 'initializeApp' && callee.returns === firebaseApp && next?.op === 0x0c) {
        const apps = new Set([next.regs]);
        for (let p = flow.get(next.next), steps = 0; p && steps++ < 32; p = flow.get(p.next)) {
          const invoking = target(p);
          if (invoking) {
            const args = registers(p.op, p.regs, p.encodedArgs);
            if (invoking.key === installKey && apps.has(args.at(-1))) { info.initializes = true; break; }
          } else if (p.op === 7) { if (apps.has(p.regs >> 4)) apps.add(p.regs & 15); else apps.delete(p.regs & 15); }
          else if (p.op === 0x1f || p.op === 0) continue;
          else if ([0x0a, 0x0b, 0x0c, 0x1a, 0x1b, 0x60, 0x61, 0x62, 0x63, 0x64, 0x65, 0x66].includes(p.op)) apps.delete(p.regs);
          else break;
        }
      }
      if (fn.key === getterKey && n.op === 0x54 && appField(n.arg) && target(next)?.key === lazyType + '->getValue()Ljava/lang/Object;' &&
        registers(next.op, next.regs, next.encodedArgs)[0] === (n.regs & 15)) info.readsDelegate = true;
      if (fn.owner === environment && fn.name === '<init>' && n.op === 0x22 && next && target(next)?.name === '<init>') {
        const callback = type(n.arg), initArgs = registers(next.op, next.regs, next.encodedArgs);
        const make = flow.get(next.next), value = make && flow.get(make.next), store = value && flow.get(value.next);
        if (target(next).owner === callback && initArgs[0] === n.regs && target(make)?.key === 'Lkotlin/LazyKt;->lazy(Lkotlin/jvm/functions/Function0;)' + lazyType &&
          registers(make.op, make.regs, make.encodedArgs)[0] === n.regs && value?.op === 0x0c && store?.op === 0x5b &&
          (store.regs & 15) === value.regs && appField(store.arg)) info.callbacks.push(callback + '->invoke()Ljava/lang/Object;');
      }
    }
    return info;
  }
  const result = { configs: [], factories: 0, installs: [], methods: [] };
  for (let i = 0; i < u32(96); i++) {
    const at = classDef(i), owner = type(u32(at));
    if (owner === playType) result.factories++;
    const appClass = application && owner === application && u32(at + 8) !== nil && type(u32(at + 8)) === 'Landroid/app/Application;';
    const delegate = owner.startsWith(environment.slice(0, -1) + '$');
    if (owner !== configType && owner !== installType && !appClass && owner !== graph && owner !== environment && !delegate) continue;
    const cursor = { p: u32(at + 24) }; need(cursor.p > 0);
    const counts = Array.from({ length: 4 }, () => uleb(cursor)), fields = [];
    for (let k = 0; k < 2; k++) {
      let index = 0;
      for (let n = 0; n < counts[k]; n++) {
        index += uleb(cursor); uleb(cursor);
        if (!k) fields.push(string(u32(fieldId(index) + 4)));
      }
    }
    if (owner === configType) {
      const statics = { p: u32(at + 28) }; need(statics.p > 0);
      const count = uleb(statics), config = {}; need(count <= fields.length);
      for (let n = 0; n < count; n++) {
        const tag = bytes[statics.p++], kind = tag & 31, width = (tag >> 5) + 1;
        need([0, 2, 3, 4, 6, 16, 17, 23, 30, 31].includes(kind));
        if (kind === 30 || kind === 31) continue;
        need(statics.p + width <= bytes.length);
        if (kind === 23) { need(width <= 4); if (['FLAVOR', 'BUILD_TYPE'].includes(fields[n])) config[fields[n]] = string(bytes.readUIntLE(statics.p, width)); }
        statics.p += width;
      }
      result.configs.push(config);
    }
    for (let k = 2; k < 4; k++) {
      let index = 0;
      for (let n = 0; n < counts[k]; n++) {
        index += uleb(cursor); uleb(cursor); const code = uleb(cursor);
        const fn = method(index);
        if (fn.key === installKey) result.installs.push(code > 0 && installs(code));
        if (code && (appClass && fn.name === 'onCreate' || owner === graph && fn.name === '<init>' || owner === environment || delegate && fn.name === 'invoke'))
          result.methods.push(firebasePath(code, fn));
      }
    }
  }
  return result;
}

export function reachableInitializer(dex, application) {
  const methods = new Map(), visited = new Set(), pending = [application + '->onCreate()V'];
  for (const fn of dex.flatMap(d => d.methods)) { if (methods.has(fn.key)) return false; methods.set(fn.key, fn); }
  while (pending.length) {
    const key = pending.pop(), fn = methods.get(key);
    if (!fn || visited.has(key)) continue;
    visited.add(key);
    if (fn.initializes) return true;
    for (const call of fn.calls) if (!visited.has(call)) pending.push(call);
    if (methods.get(getterKey)?.readsDelegate) pending.push(...fn.callbacks);
  }
  return false;
}
