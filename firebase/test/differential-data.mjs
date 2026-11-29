import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sha } from './common.mjs';
const spec = readFileSync(new URL('../../docs/SPEC-firestore.md', import.meta.url), 'utf8');
const table = spec.split('| Lowercase | Title-case | UPPER |')[1].split('These exceptions accept')[0];
const words = [...new Set([...table.matchAll(/^\| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \|$/gm)].flatMap(match => match.slice(1)))];
assert.equal(words.length, 397);
const punctuation = ['|', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];
const US = '\u001f';
const RS = '\u001e';
export const seed = 0x9e3779b9;
export const caseCount = 5000;
const header = ['MARRA-A', 'UNICODE-FIFTEEN-ONE', 'LEXICON-A'].join(US) + RS;
const publicTokens = new Set([...words, ...punctuation]);
const allowedSlots = ['amount', 'currency', 'counterparty', 'balance', 'date', 'reference', 'account', 'holderName', 'time', 'fee', 'availableBalance', 'phone', 'branch', 'other'];
const allowedProfiles = ['NGN_DOT', 'KES_DOT', 'TZS_DOT', 'INR_DOT', 'USD_DOT', 'EUR_DOT', 'EUR_COMMA', 'GBP_DOT', 'ZMW_DOT', 'XOF_COMMA', 'NONE'];
const typingKeys = ['version', 'direction', 'moneyProfile', 'slots', 'canonical', 'digest'];
export const referenceValue = Object.freeze({ firestoreReference: 'synthetic/differential-reference' });
const nonAsciiWhitespace = new Set([0x85, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000]);
const bidiControls = new Set([0x61c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]);

function namesOracle(names) {
  return Array.isArray(names) && names.length <= 4 && new Set(names).size === names.length
    && names.every(name => typeof name === 'string' && Buffer.byteLength(name) >= 1
      && Buffer.byteLength(name) <= 128 && /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u.test(name));
}

function closedTokensOracle(tokens, names) {
  const reached = new Set([0]);
  const phrases = names.map(name => name.split(' '));
  for (let index = 0; index < tokens.length; index++) {
    if (!reached.has(index)) continue;
    if (publicTokens.has(tokens[index])) reached.add(index + 1);
    for (const phrase of phrases) {
      if (phrase.every((part, offset) => tokens[index + offset] === part)) reached.add(index + phrase.length);
    }
  }
  return reached.has(tokens.length);
}

function forbiddenScalar(scalar) {
  const point = scalar.codePointAt(0);
  return point <= 0x1f || (point >= 0x7f && point <= 0x9f)
    || point === 0xfeff || nonAsciiWhitespace.has(point) || bidiControls.has(point);
}

export function skeletonOracle(value, closed) {
  const { anchors, canonical, hash, names } = value;
  if (closed && !namesOracle(names)) return false;
  if (!Array.isArray(anchors) || anchors.length < 2 || anchors.length > 16
    || typeof canonical !== 'string' || Buffer.byteLength(canonical) > 4096
    || typeof hash !== 'string' || !/^[0-9A-F]{64}$/u.test(hash)) return false;
  const counts = [];
  for (let index = 0; index < anchors.length; index++) {
    const anchor = anchors[index];
    if (typeof anchor !== 'string' || Buffer.byteLength(anchor) > 512) return false;
    if (anchor === '') {
      if (index !== 0 && index !== anchors.length - 1) return false;
      counts.push(0);
      continue;
    }
    if ((index > 0 && !anchor.startsWith(' ')) || (index < anchors.length - 1 && !anchor.endsWith(' '))) return false;
    let core = anchor;
    if (core.startsWith(' ')) core = core.slice(1);
    if (core.endsWith(' ')) core = core.slice(0, -1);
    const tokens = core.split(' ');
    if (!core || tokens.some(token => !token || [...token].some(forbiddenScalar))) return false;
    if (closed && !closedTokensOracle(tokens, names)) return false;
    counts.push([...anchor].filter(scalar => scalar !== ' ').length);
  }
  return Math.max(...counts) >= 8 && counts.reduce((sum, count) => sum + count, 0) >= 12
    && canonical === header + anchors.join(US) && !/\p{N}/u.test(canonical) && sha(canonical) === hash;
}

export function typingOracle(typing, count) {
  if (!typing || typeof typing !== 'object' || Array.isArray(typing)
    || Object.keys(typing).length !== typingKeys.length || !typingKeys.every(key => Object.hasOwn(typing, key))
    || typing.version !== 'TYPING-A' || !['debit', 'credit', 'none'].includes(typing.direction)
    || !allowedProfiles.includes(typing.moneyProfile) || !Array.isArray(typing.slots)
    || typing.slots.length !== count - 1 || !typing.slots.every(slot => allowedSlots.includes(slot))
    || typeof typing.canonical !== 'string' || Buffer.byteLength(typing.canonical) > 1024
    || typeof typing.digest !== 'string' || !/^[0-9A-F]{64}$/u.test(typing.digest)) return false;
  return typing.canonical === ['TYPING-A', typing.direction, typing.moneyProfile].join(US) + RS + typing.slots.join(US)
    && sha(typing.canonical) === typing.digest;
}

function makeTyping(count, options = {}) {
  const direction = Object.hasOwn(options, 'direction') ? options.direction : 'debit';
  const moneyProfile = Object.hasOwn(options, 'moneyProfile') ? options.moneyProfile : 'NGN_DOT';
  const slots = options.slots ?? Array.from({ length: Math.max(0, count - 1) }, (_, index) => allowedSlots[index % allowedSlots.length]);
  const canonical = ['TYPING-A', direction, moneyProfile].join(US) + RS + slots.map(value => typeof value === 'string' ? value : '[invalid]').join(US);
  return { version: 'TYPING-A', direction, moneyProfile, slots, canonical, digest: sha(canonical) };
}

function makeCase(label, anchors, options = {}) {
  const count = options.count ?? (Array.isArray(anchors) ? anchors.length : 2);
  const joined = Array.isArray(anchors)
    ? anchors.map(anchor => anchor === referenceValue
      ? '/databases/(default)/documents/' + referenceValue.firestoreReference
      : anchor !== null && typeof anchor === 'object' ? '[unsupported-map]' : String(anchor)).join(US)
    : 'transaction debit ' + US + ' end';
  const canonical = options.canonical ?? header + joined;
  return {
    label, names: Object.hasOwn(options, 'names') ? options.names : ['Kite Bank', 'Kite Bank Nigeria'], anchors, canonical,
    hash: options.hash ?? sha(canonical), count,
    typing: Object.hasOwn(options, 'typing') ? options.typing : makeTyping(count),
  };
}

function filledAnchor(bytes, index, count, initial = 'transaction debit') {
  const leading = index === 0 ? '' : ' ';
  const trailing = index === count - 1 ? '' : ' ';
  const remainder = bytes - Buffer.byteLength(leading + initial + trailing);
  for (let fees = 0; fees <= remainder / 4; fees++) {
    if ((remainder - fees * 4) % 3 === 0) return leading + initial + ' fee'.repeat(fees) + ' to'.repeat((remainder - fees * 4) / 3) + trailing;
  }
  throw new Error(`Cannot construct ${bytes}-byte anchor`);
}

export function generateCases() {
  let state = seed;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x100000000;
  };
  const pick = values => values[Math.floor(random() * values.length)];
  const cases = [];
  const seen = new Map();
  const duplicates = [];
  const add = value => {
    const { label, ...input } = value;
    const key = JSON.stringify(input);
    if (seen.has(key)) {
      duplicates.push({ label, duplicateOf: seen.get(key) });
      return;
    }
    seen.set(key, label);
    cases.push(value);
  };
  const base = ['transaction debit ', ...Array(14).fill(' fee '), ' end'];
  const replaced = (index, value) => base.map((anchor, position) => position === index ? value : anchor);
  for (const [index, word] of [...words, ...punctuation].entries()) {
    add(makeCase(`public-token-first-${index}`, [`transaction debit ${word} `, ' end']));
    add(makeCase(`public-token-index-fifteen-${index}`, replaced(15, ' ' + word)));
  }
  const wrongTypes = [7, -4, null, true, false, 1.25, { word: 'debit' }, referenceValue];
  for (let index = 0; index < 16; index++) {
    add(makeCase(`single-space-${index}`, replaced(index, ' ')));
    add(makeCase(`empty-anchor-${index}`, replaced(index, '')));
    add(makeCase(`embedded-us-${index}`, replaced(index, ' fee ' + US + ' to ')));
    for (const [typeIndex, value] of wrongTypes.entries()) add(makeCase(`wrong-type-${typeIndex}-at-${index}`, replaced(index, value)));
  }
  for (const [label, anchors] of [
    ['two-empty-edges', ['', ' transaction debit ', '']],
    ['leading-space-first', [' transaction debit ', ' end']],
    ['trailing-space-last', ['transaction debit ', ' end ']],
    ['double-space-first', [' transaction  debit ', ' end']],
    ['double-space-last-edge', ['transaction debit ', ' end  ']],
    ['double-space-leading-edge', ['transaction debit ', '  start']],
    ['missing-nonfinal-space', ['transaction debit', ' end']],
    ['missing-nonfirst-space', ['transaction debit ', 'end']],
    ['seventeen-anchors', [...base.slice(0, 15), ' fee ', ' end']],
    ['one-anchor', ['transaction debit']],
    ['zero-anchors', []],
    ['not-a-list-string', 'transaction debit'],
    ['not-a-list-map', { first: 'transaction debit ' }],
    ['not-a-list-null', null],
  ]) add(makeCase(label, anchors));
  const disallowed = [0, 9, 10, 13, 0x1e, 0x1f, 0x7f, ...nonAsciiWhitespace, ...bidiControls, 0xfeff];
  for (const point of disallowed) {
    for (const index of [0, 7, 15]) add(makeCase(`forbidden-${point.toString(16)}-at-${index}`, replaced(index, ' transaction' + String.fromCodePoint(point) + 'debit ')));
  }
  for (const number of ['0', '7', '12', '\u00b2', '\u2460', '\u216b', '\u00bd', '\u0667', '\u096d', '\uff17', '\u{1d7df}']) {
    add(makeCase(`number-${number.codePointAt(0).toString(16)}`, ['transaction debit ' + number + ' ', ' end']));
  }
  for (const bytes of [512, 513]) {
    for (const index of [0, 7, 15]) {
      add(makeCase(`ascii-${bytes}-bytes-at-${index}`, replaced(index, filledAnchor(bytes, index, 16))));
      add(makeCase(`multibyte-${bytes}-bytes-at-${index}`, replaced(index, filledAnchor(bytes, index, 16, 'transaction d\u00e9bit'))));
    }
  }
  const sizes = [512, ...Array(14).fill(240)];
  sizes.push(4096 - Buffer.byteLength(header) - 15 - sizes.reduce((sum, value) => sum + value, 0));
  const maximal = sizes.map((bytes, index) => filledAnchor(bytes, index, 16));
  add(makeCase('canonical-exactly-4096', maximal));
  add(makeCase('canonical-exactly-4097', maximal.map((anchor, index) => index === 15 ? filledAnchor(sizes[15] + 1, 15, 16) : anchor)));
  for (const bytes of [128, 129]) {
    for (const multibyte of [false, true]) {
      const name = multibyte ? '\u00e9'.repeat(Math.floor(bytes / 2)) + 'A'.repeat(bytes % 2) : 'A'.repeat(bytes);
      assert.equal(Buffer.byteLength(name), bytes);
      add(makeCase(`name-${multibyte ? 'multibyte' : 'ascii'}-${bytes}`, [name + ' transaction debit ', ' end'], { names: [name] }));
    }
  }
  for (const [index, names] of [
    [], ['Kite Bank'], ['Kite Bank', 'Kite Bank Nigeria'], ['Kite Bank Nigeria', 'Kite Bank'],
    ['Bank', 'Kite Bank', 'Bank Kite'], ['Kite Bank', 'Kite Bank'], ['A', 'B', 'C', 'D', 'E'],
    ['Kite' + US + 'Bank'], [''], [' '], [' Bank'], ['Bank '], ['Bank  Name'], ['Bank.*'],
    ['Bank1'], ['Caf\u00e9 Bank'], ['Cafe\u0301 Bank'], ['\u{10400}\u{10401} Bank'],
    ['Kite Bank', 'Cedar Bank', 'Marra Bank', referenceValue],
    ['Kite Bank', 'Cedar Bank', 'Marra Bank', 1.25], null, 'Kite Bank', { name: 'Kite Bank' },
  ].entries()) add(makeCase(`name-list-${index}`, ['Kite Bank Kite Bank Nigeria transaction debit ', ' end'], { names }));
  for (const [label, anchors] of [
    ['repeated-name', ['Kite Bank Kite Bank transaction debit ', ' end']],
    ['overlapping-name-short-first', ['Kite Bank Nigeria Kite Bank transaction debit ', ' end']],
    ['name-split-by-blank', ['Kite ', ' Bank transaction debit ', ' end']],
    ['partial-name', ['Kite transaction debit ', ' end']],
    ['glued-name', ['Kite BankNigeria transaction debit ', ' end']],
    ['mixed-case-token', ['transaction dEbIt ', ' end']],
    ['unlisted-name', ['Ada Lagos transaction debit ', ' end']],
    ['regex-metacharacters-as-data', ['ordinary \\backslash [ ] { } ( ) | + * ? ^ $ . ', ' end']],
  ]) add(makeCase(label, anchors));
  for (const length of [7, 8]) {
    const letterName = '\u{10400}'.repeat(length);
    add(makeCase(`nonbmp-qualifier-${length}-at-fifteen`, ['fee ', ...Array(14).fill(' fee '), ' ' + letterName], { names: [letterName] }));
    add(makeCase(`emoji-qualifier-${length}-at-fifteen`, ['fee ', ...Array(14).fill(' fee '), ' ' + '\u{1f600}'.repeat(length)]));
  }
  for (const [total, last] of [[11, 'fee'], [12, 'code']]) {
    const name = '\u{10400}'.repeat(8);
    add(makeCase(`nonbmp-total-${total}`, [name + ' ', ' ' + last], { names: [name] }));
  }
  add(makeCase('distributed-short-evidence', ['fee to ', ' fee to ', ' fee to ', ' end']));
  add(makeCase('eight-and-twelve-exact', ['refunded ', ' code']));
  for (const slot of allowedSlots) {
    for (let index = 0; index < 15; index++) {
      const slots = [...makeTyping(16).slots];
      slots[index] = slot;
      add(makeCase(`typing-${slot}-at-${index}`, base, { typing: makeTyping(16, { slots }) }));
    }
  }
  for (const [index, slot] of ['direction', 'unknown', '', US, 'amount' + US + 'fee', 7, null, false, 1.25, { slot: 'amount' }, referenceValue].entries()) {
    const slots = [...makeTyping(16).slots];
    slots[14] = slot;
    add(makeCase(`typing-invalid-last-${index}`, base, { typing: makeTyping(16, { slots }) }));
  }
  for (const direction of ['debit', 'credit', 'none', 'unknown', null, 0]) {
    for (const moneyProfile of allowedProfiles) add(makeCase(`typing-direction-${direction}-${moneyProfile}`, base, { typing: makeTyping(16, { direction, moneyProfile }) }));
  }
  for (const [label, mutate] of [
    ['version', typing => { typing.version = 'TYPING-B'; }],
    ['extra-key', typing => { typing.debug = 'extra'; }],
    ['missing-key', typing => { delete typing.direction; }],
    ['canonical', typing => { typing.canonical += ' '; }],
    ['digest', typing => { typing.digest = 'A' + typing.digest.slice(1); if (sha(typing.canonical) === typing.digest) typing.digest = 'B' + typing.digest.slice(1); }],
    ['profile', typing => { typing.moneyProfile = 'UNLISTED'; }],
    ['slot-count', typing => { typing.slots = typing.slots.slice(1); }],
    ['slots-not-list', typing => { typing.slots = 'amount'; }],
  ]) {
    const typing = makeTyping(16);
    mutate(typing);
    add(makeCase(`typing-bad-${label}`, base, { typing }));
  }
  for (const typing of [null, false, 'TYPING-A', 7]) add(makeCase(`typing-not-map-${typing}`, base, { typing }));
  const nameSets = [[], ['Kite Bank'], ['Kite Bank', 'Kite Bank Nigeria'], ['Bank', 'Bank Kite', 'Kite Bank'], ['Marra Practice Bank', 'Kite Practice Bank', 'Cedar Practice Bank'], ['Zenith', 'Caf\u00e9 Bank']];
  let generated = 0;
  while (cases.length < caseCount) {
    assert.ok(generated < 50000, 'Seeded generator must produce 5,000 unique inputs');
    const count = pick([2, 3, 4, 8, 16]);
    const names = [...pick(nameSets)];
    const anchors = Array.from({ length: count }, (_, index) => {
      const tokens = Array.from({ length: 1 + Math.floor(random() * 4) }, () => pick([...words, ...punctuation]));
      if (index === 0) tokens.unshift('transaction', 'debit');
      return (index > 0 || random() < 0.2 ? ' ' : '') + tokens.join(' ') + (index < count - 1 || random() < 0.2 ? ' ' : '');
    });
    const typing = makeTyping(count, {
      direction: pick(['debit', 'credit', 'none']), moneyProfile: pick(allowedProfiles),
      slots: Array.from({ length: count - 1 }, () => pick(allowedSlots)),
    });
    const options = { names, typing };
    const index = Math.floor(random() * count);
    const mode = Math.floor(random() * 18);
    if (mode === 1) anchors[index] = ' unlistedword ';
    if (mode === 2) anchors[index] = anchors[index].trim();
    if (mode === 3) anchors[index] = ' transaction  debit ';
    if (mode === 4) anchors[index] = ' debit \u00b2 ';
    if (mode === 5) anchors[index] = ' transaction' + pick(['\n', '\u00a0', RS, US, '\u202e']) + 'debit ';
    if (mode === 6) anchors[index] = pick(wrongTypes);
    if (mode === 7) anchors[index] = pick(['', ' ']);
    if (mode === 8) anchors[index] = filledAnchor(513, index, count, 'transaction d\u00e9bit');
    if (mode === 9) options.names = pick([['Kite Bank', 'Kite Bank'], ['Bank' + US + 'Name'], ['Bank.*'], ['A'.repeat(129)], [null]]);
    if (mode === 10) options.typing = makeTyping(count, { slots: Array(count - 1).fill(pick(['direction', 7, null, 'amount' + US + 'fee'])) });
    if (mode === 11) options.canonical = header + 'wrong canonical text';
    if (mode === 12) options.hash = 'A'.repeat(64);
    if (mode === 13) anchors.splice(0, count, 'fee to ', ' at ', ' end');
    if (mode === 14) options.typing = makeTyping(count, { moneyProfile: 'UNLISTED' });
    if (mode === 15) anchors.splice(0, count, 'refunded ', ' code');
    if (mode === 16 && names.length) anchors[0] = names[0] + ' transaction debit ';
    add(makeCase(`seeded-${generated++}-mode-${mode}`, anchors, options));
  }
  assert.equal(cases.length, caseCount);
  return { cases, duplicates, finalState: state, generated };
}

