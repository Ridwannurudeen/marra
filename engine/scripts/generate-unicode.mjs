import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const source = new URL('../unicode/15.1.0/', import.meta.url);
const target = new URL('../ts/src/unicode-data.ts', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', source), 'utf8'));
const files = new Map();
for (const file of manifest.files) {
  const bytes = await readFile(new URL(file.name, source));
  assert.equal(bytes.length, file.bytes, `${file.name}: source byte length`);
  const hash = createHash('sha256').update(bytes).digest('hex').toUpperCase();
  assert.equal(hash, file.sha256, `${file.name}: source SHA-256`);
  console.log(`${file.name}: ${bytes.length} bytes ${hash}`);
  files.set(file.name, bytes.toString('utf8'));
}

function rows(name) {
  return files.get(name).split('\n').map(line => line.split('#')[0].trim()).filter(Boolean);
}

function range(text) {
  const parts = text.split('..').map(value => Number.parseInt(value, 16));
  return [parts[0], parts[1] ?? parts[0]];
}

function properties(name, wanted) {
  return rows(name).flatMap(line => {
    const [span, property] = line.split(';').map(value => value.trim());
    return property === wanted ? [range(span)] : [];
  });
}

function appendRange(output, start, end, value) {
  if (output.length && output[output.length - 2] + 1 === start && output[output.length - 1] === value) {
    output[output.length - 2] = end;
  } else {
    output.push(start, end, value);
  }
}

const categories = [];
const categoryRanges = [];
const combiningRanges = [];
const decimalRanges = [];
const canonicalDecomposition = {};
let pending;
for (const line of rows('UnicodeData.txt')) {
  const fields = line.split(';');
  const cp = Number.parseInt(fields[0], 16);
  if (fields[1].endsWith(', First>')) {
    pending = { cp, fields };
    continue;
  }
  let start = cp;
  if (fields[1].endsWith(', Last>')) {
    assert(pending, 'UnicodeData range has a matching First row');
    start = pending.cp;
    assert.equal(fields[2], pending.fields[2]);
    assert.equal(fields[3], pending.fields[3]);
    pending = undefined;
  }
  let categoryIndex = categories.indexOf(fields[2]);
  if (categoryIndex < 0) categoryIndex = categories.push(fields[2]) - 1;
  appendRange(categoryRanges, start, cp, categoryIndex);
  const combining = Number(fields[3]);
  if (combining !== 0) appendRange(combiningRanges, start, cp, combining);
  if (fields[6] !== '') {
    assert.equal(start, cp);
    appendRange(decimalRanges, cp, cp, cp - Number(fields[6]));
  }
  if (fields[5] !== '' && !fields[5].startsWith('<')) {
    canonicalDecomposition[cp] = fields[5].split(' ').map(value => Number.parseInt(value, 16));
  }
}
assert.equal(pending, undefined, 'UnicodeData ranges are closed');

const fullExclusions = new Set(properties('DerivedNormalizationProps.txt', 'Full_Composition_Exclusion')
  .flatMap(([start, end]) => Array.from({ length: end - start + 1 }, (_, i) => start + i)));
const primaryExclusions = rows('CompositionExclusions.txt').flatMap(line => {
  const [start, end] = range(line);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
});
for (const cp of primaryExclusions) assert(fullExclusions.has(cp), `composition exclusion U+${cp.toString(16)}`);
const composition = {};
for (const [encoded, mapping] of Object.entries(canonicalDecomposition)) {
  const cp = Number(encoded);
  if (mapping.length === 2 && !fullExclusions.has(cp)) {
    const key = mapping[0] * 0x110000 + mapping[1];
    assert.equal(composition[key], undefined, 'composition pairs are unique');
    composition[key] = cp;
  }
}

const caseFolding = {};
for (const line of rows('CaseFolding.txt')) {
  const [encoded, status, mapped] = line.split(';').map(value => value.trim());
  if (status === 'C' || status === 'F') {
    const cp = Number.parseInt(encoded, 16);
    assert.equal(caseFolding[cp], undefined, 'full case folding has one selected mapping');
    caseFolding[cp] = mapped.split(' ').map(value => Number.parseInt(value, 16));
  }
}

const whiteSpaceRanges = properties('PropList.txt', 'White_Space').flat();
assert.equal(whiteSpaceRanges.reduce((count, value, i) => count + (i % 2 ? value + 1 : -value), 0), 25);
const bidiControlRanges = properties('PropList.txt', 'Bidi_Control').flat();
const noncharacterRanges = properties('PropList.txt', 'Noncharacter_Code_Point').flat();
const tables = {
  categories: ['readonly string[]', categories],
  categoryRanges: ['readonly number[]', categoryRanges],
  combiningRanges: ['readonly number[]', combiningRanges],
  decimalRanges: ['readonly number[]', decimalRanges],
  canonicalDecomposition: ['Readonly<Record<number, readonly number[]>>', canonicalDecomposition],
  composition: ['Readonly<Record<number, number>>', composition],
  caseFolding: ['Readonly<Record<number, readonly number[]>>', caseFolding],
  whiteSpaceRanges: ['readonly number[]', whiteSpaceRanges],
  bidiControlRanges: ['readonly number[]', bidiControlRanges],
  noncharacterRanges: ['readonly number[]', noncharacterRanges],
};
const generated = '// Generated by engine/scripts/generate-unicode.mjs from SHA-256-verified Unicode 15.1.0 files.\n'
  + Object.entries(tables).map(([name, [type, value]]) => `export const ${name}: ${type} = ${JSON.stringify(value)};\n`).join('');

if (process.argv.includes('--check')) {
  assert.equal(await readFile(target, 'utf8'), generated, 'generated Unicode table is reproducible');
  console.log('Generated Unicode table matches the verified sources.');
} else {
  await writeFile(target, generated, 'utf8');
  console.log(`Generated Unicode table: ${Buffer.byteLength(generated)} bytes.`);
}
