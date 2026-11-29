import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export async function generateUnicodePatterns() {
  const source = new URL('../../engine/unicode/15.1.0/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', source), 'utf8'));
  const entry = manifest.files.find(file => file.name === 'UnicodeData.txt');
  assert.equal(manifest.version, '15.1.0');
  assert.ok(entry);
  const bytes = await readFile(new URL(entry.name, source));
  const sourceSha256 = createHash('sha256').update(bytes).digest('hex').toUpperCase();
  assert.equal(bytes.length, entry.bytes);
  assert.equal(sourceSha256, entry.sha256);

  const assigned = [], numbers = [];
  let pending;
  for (const line of bytes.toString('utf8').split('\n').filter(Boolean)) {
    const fields = line.split(';'), end = Number.parseInt(fields[0], 16);
    if (fields[1].endsWith(', First>')) {
      assert.equal(pending, undefined);
      pending = { start: end, category: fields[2] };
      continue;
    }
    let start = end;
    if (fields[1].endsWith(', Last>')) {
      assert.ok(pending);
      assert.equal(pending.category, fields[2]);
      start = pending.start;
      pending = undefined;
    }
    assigned.push([start, end]);
    if (fields[2].startsWith('N')) numbers.push([start, end]);
  }
  assert.equal(pending, undefined);

  const unassigned = [];
  let next = 0;
  for (const [start, end] of assigned) {
    assert.ok(start >= next);
    if (start > next) unassigned.push([next, start - 1]);
    next = end + 1;
  }
  if (next <= 0x10ffff) unassigned.push([next, 0x10ffff]);
  const forbidden = [];
  for (const [start, end] of [...unassigned, ...numbers].sort((a, b) => a[0] - b[0])) {
    const prior = forbidden.at(-1);
    if (prior && start <= prior[1] + 1) prior[1] = Math.max(prior[1], end);
    else forbidden.push([start, end]);
  }

  const patterns = [];
  let body = '';
  for (const [start, end] of forbidden) {
    const first = '\\x{' + start.toString(16).toUpperCase() + '}';
    const token = first + (start === end ? '' : '-\\x{' + end.toString(16).toUpperCase() + '}');
    if (body.length + token.length + 10 > 3800) {
      patterns.push('(?s).*[' + body + '].*');
      body = '';
    }
    body += token;
  }
  patterns.push('(?s).*[' + body + '].*');
  assert.equal(patterns.length, 3);
  assert.ok(patterns.every(pattern => pattern.length <= 3800));
  return { unicodeVersion: manifest.version, sourceSha256, forbiddenRangeCount: forbidden.length, patterns };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(await generateUnicodePatterns(), null, 2));
}
