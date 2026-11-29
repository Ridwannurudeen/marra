import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const assets = (await readdir(new URL('../dist/assets/', import.meta.url))).sort().map(file => `/assets/${file}`);
const files = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/privacy-policy.html', '/google-sign-in.png', ...assets];
const source = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
const digest = createHash('sha256').update(source).update(JSON.stringify(files));
for (const path of files) digest.update(await readFile(new URL('../dist' + (path === '/' ? '/index.html' : path), import.meta.url)));
const revision = digest.digest('hex').slice(0, 16);
await writeFile(new URL('../dist/sw.js', import.meta.url), source
  .replace('__REVISION__', revision).replace('__PRECACHE__', JSON.stringify(files)));
