import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type UserConfig } from 'vite';
import { companionHeaders, loadUnknownRelease, writeNginxHeaders } from './scripts/unknown-release.ts';
import type { UnknownCompanionRelease } from './unknown-companion/entry.ts';

const web = fileURLToPath(new URL('./', import.meta.url));
const root = resolve(web, 'unknown-companion');
const outDir = resolve(web, 'dist-unknown');

export function unknownCompanionBuild(release: UnknownCompanionRelease | null): UserConfig {
  const headers = companionHeaders(release?.parentOrigin ?? null);
  if (release === null) headers['X-Frame-Options'] = 'DENY';
  return {
    root, publicDir: false, envDir: false, appType: 'mpa',
    define: { 'import.meta.env.MARRA_UNKNOWN_COMPANION': JSON.stringify(release) },
    // This document has no offline cache. The Firebase chunk is fetched only by a consented start.
    build: { outDir, emptyOutDir: true, modulePreload: false, target: 'es2022' },
    server: { headers, host: '127.0.0.1' },
    preview: { headers, host: '127.0.0.1' },
    plugins: [{
      name: 'unknown-companion-origin',
      configResolved(config) {
        if (resolve(config.root) !== root || config.publicDir !== '' || config.appType !== 'mpa') {
          throw new Error('Companion requires its isolated root, disabled public directory and multi-page routing');
        }
        const destination = resolve(config.root, config.build.outDir);
        const existing = existsSync(destination);
        if (existing && realpathSync(destination) !== resolve(realpathSync(dirname(destination)), basename(destination))) {
          throw new Error('Companion output must not be a symlink');
        }
        const outside = relative(resolve(web, '..'), destination);
        if (destination !== outDir && (!(outside.startsWith('..' + sep) || isAbsolute(outside)) ||
            (existing && readdirSync(destination).length !== 0))) throw new Error('Companion output must be a separate empty directory');
      },
      transformIndexHtml(html) {
        // frame-ancestors requires an actual HTTP response header.
        return html.replace('__UNKNOWN_CSP__', headers['Content-Security-Policy'].split('; frame-ancestors ')[0]);
      },
      writeBundle({ dir }) {
        if (!dir) throw new Error('Companion output directory required');
        writeNginxHeaders(dir, headers, true);
      },
    }],
  };
}

export default defineConfig(({ command, mode }) => unknownCompanionBuild(
  command === 'build' && mode === 'production' ? loadUnknownRelease(process.env) : null,
));
