import { readFileSync, writeFileSync } from 'node:fs';
import { readerHosting } from './unknown-release.ts';

// The production template keeps the auth domain placeholder that the reader build substitutes in index.html.
export function hostingHeadersTemplate(html: string): string {
  const headers = Object.entries(readerHosting(html, null).headers).map(([key, value]) => ({ key, value }));
  return JSON.stringify({ headers: [{ source: '**', headers }] }, null, 2) + '\n';
}

if (import.meta.main) {
  const page = new URL('../index.html', import.meta.url), output = new URL('../hosting-headers.json', import.meta.url);
  writeFileSync(output, hostingHeadersTemplate(readFileSync(page, 'utf8')));
}
