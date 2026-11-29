import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

async function fixtureBundle(name: 'parent' | 'child' | 'flow-parent'): Promise<Map<string, string | Uint8Array>> {
  const result = await build({
    configFile: false, envFile: false, publicDir: false, logLevel: 'silent',
    build: { write: false, minify: false, lib: { entry: fileURLToPath(new URL(`./fixtures/unknown-${name}.ts`, import.meta.url)),
      formats: ['es'], fileName: name === 'flow-parent' ? 'flow' : 'entry' } },
  });
  const outputs = Array.isArray(result) ? result : [result];
  if (outputs.length !== 1 || !('output' in outputs[0])) throw new Error('Unexpected fixture build output');
  return new Map(outputs[0].output.map(item => ['/' + item.fileName, item.type === 'chunk' ? item.code : item.source]));
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
}

export async function startUnknownServers(): Promise<{ parentOrigin: string; childOrigin: string; close(): Promise<void> }> {
  const [parentAssets, childAssets, flowAssets] = await Promise.all([
    fixtureBundle('parent'), fixtureBundle('child'), fixtureBundle('flow-parent'),
  ]);
  for (const [path, asset] of flowAssets) parentAssets.set(path, asset);
  let parentOrigin: string;
  let childOrigin: string;
  const parentServer = createServer((request, response) => {
    response.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' data:; connect-src 'none'; frame-src ${childOrigin}; base-uri 'none'; form-action 'none'; object-src 'none'`);
    response.setHeader('Permissions-Policy', `microphone=(self), on-device-speech-recognition=(self), language-model=(self "${childOrigin}")`);
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (request.method !== 'GET') { response.writeHead(405).end(); return; }
    const flow = /^\/(flow|flow-blocked|flow-pending)\/(en|ha|sw|hi|fr)$/.exec(request.url ?? '');
    if (flow) {
      response.setHeader('Content-Type', 'text/html');
      response.end(`<!doctype html><html lang="${flow[2]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="flow-language" content="${flow[2]}"><meta name="flow-enabled" content="${flow[1] !== 'flow-blocked'}"><meta name="flow-pending" content="${flow[1] === 'flow-pending'}"><meta name="child-origin" content="${childOrigin}"><link rel="stylesheet" href="/flow.css"><title>Synthetic explanation flow</title></head><body><main><h1>Marra</h1><p>Synthetic integration test</p><footer class="reader-foot"></footer></main><script type="module" src="/flow.js"></script></body></html>`);
      return;
    }
    if (request.url === '/') {
      response.setHeader('Content-Type', 'text/html');
      response.end(`<!doctype html><meta charset="utf-8"><title>Synthetic unknown transport test</title><p>Private reader fixture</p><iframe src="${childOrigin}/" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" allow="language-model"></iframe><script type="module" src="/entry.js"></script>`);
      return;
    }
    const asset = parentAssets.get(request.url ?? '');
    if (asset === undefined) { response.writeHead(404).end(); return; }
    response.setHeader('Content-Type', request.url?.endsWith('.css') ? 'text/css' : 'text/javascript'); response.end(asset);
  });
  const childServer = createServer((request, response) => {
    response.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'self'; connect-src 'none'; frame-ancestors ${parentOrigin}; base-uri 'none'; form-action 'none'; object-src 'none'`);
    response.setHeader('Permissions-Policy', 'microphone=(), camera=(), on-device-speech-recognition=(), language-model=(self)');
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (request.method !== 'GET') { response.writeHead(405).end(); return; }
    if (request.url === '/') {
      response.setHeader('Content-Type', 'text/html');
      response.end(`<!doctype html><meta charset="utf-8"><meta name="parent-origin" content="${parentOrigin}"><title>Synthetic isolated model fixture</title><script type="module" src="/entry.js"></script>`);
      return;
    }
    const asset = childAssets.get(request.url ?? '');
    if (asset === undefined) { response.writeHead(404).end(); return; }
    response.setHeader('Content-Type', 'text/javascript'); response.end(asset);
  });
  const close = async (): Promise<void> => {
    for (const server of [parentServer, childServer]) if (server.listening) {
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  };
  try {
    parentOrigin = await listen(parentServer);
    childOrigin = await listen(childServer);
    return { parentOrigin, childOrigin, close };
  } catch (error) { await close(); throw error; }
}
