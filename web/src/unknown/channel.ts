import { closedUnknownRecord as closed, UNKNOWN_VERSION, validateUnknownDecision, validateUnknownRequest } from './wire';
import type { UnknownDecision, UnknownOrigin, UnknownRequest } from './wire';

interface UnknownExplanation {
  readonly decision: UnknownDecision;
  readonly inferenceSource: UnknownOrigin;
}

type Control = 'probe' | 'ready' | 'accepted' | 'start' | 'cancel';
const version = UNKNOWN_VERSION;
const timeout = 60_000;
const usedFrames = new WeakSet<HTMLIFrameElement>();
const usedReceivers = new WeakSet<Document>();
// Retain only spent nonces for the lifetime of the reader page, including cancelled requests.
const usedRequests = new Set<string>();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function channelMessage(value: unknown): boolean {
  return typeof value === 'object' && value !== null && Object.getOwnPropertyDescriptor(value, 'version')?.value === version;
}

function control(type: Control, requestId: string) {
  return { version, type, requestId };
}

function matches(value: unknown, type: Control, requestId: string): boolean {
  return closed(value, ['version', 'type', 'requestId']) && value.version === version &&
    value.type === type && value.requestId === requestId;
}

function loopback(url: URL): boolean {
  return url.hostname === 'localhost' || url.hostname === '[::1]' || /^127\.[0-9]+\.[0-9]+\.[0-9]+$/.test(url.hostname);
}

function requireOrigins(local: string, remote: string): void {
  if (local === remote || !URL.canParse(local) || !URL.canParse(remote)) throw new Error('Invalid unknown-alert origin');
  const own = new URL(local);
  const peer = new URL(remote);
  if (own.origin !== local || peer.origin !== remote || ![own, peer].every(url => url.protocol === 'https:' || url.protocol === 'http:') ||
      ((own.protocol === 'http:' || peer.protocol === 'http:') && !(loopback(own) && loopback(peer)))) {
    throw new Error('Invalid unknown-alert origin');
  }
}

function cleanSource(src: string, origin: string): boolean {
  if (!URL.canParse(src)) return false;
  const url = new URL(src);
  return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin === origin &&
    !url.username && !url.password && !/[?#]/.test(url.href);
}

function allowedFrame(frame: HTMLIFrameElement): boolean {
  return !frame.hasAttribute('srcdoc') && !frame.getAttribute('name') && !frame.hasAttribute('allowfullscreen') &&
    !frame.hasAttribute('allowpaymentrequest') && frame.referrerPolicy === 'no-referrer' &&
    (frame.allow === 'language-model' || frame.allow === "language-model 'src'") && frame.sandbox.length === 2 &&
    frame.sandbox.contains('allow-scripts') && frame.sandbox.contains('allow-same-origin');
}

function explanation(decision: unknown, source: unknown, tokenCount: number): UnknownExplanation {
  if (source !== 'on_device' && source !== 'in_cloud') throw new Error('Invalid unknown-alert source');
  return Object.freeze({ decision: validateUnknownDecision(decision, tokenCount), inferenceSource: source });
}

function tryPost(send: () => void): boolean {
  try { send(); return true; }
  catch { return false; }
}

export async function requestUnknownExplanation(frame: HTMLIFrameElement, childOrigin: string, request: UnknownRequest,
  signal: AbortSignal): Promise<UnknownExplanation> {
  const host = window;
  const page = document;
  requireOrigins(host.origin, childOrigin);
  const dto = validateUnknownRequest(request);
  const { requestId } = dto;
  const src = frame.src;
  const child = frame.contentWindow;
  const deadline = performance.now() + timeout;
  const current = () => !signal.aborted && page.visibilityState === 'visible' && performance.now() < deadline &&
    frame.ownerDocument === page && frame.isConnected && frame.contentWindow === child && frame.src === src && allowedFrame(frame);
  if (!child || !cleanSource(src, childOrigin) || !current() || usedFrames.has(frame) || usedRequests.has(requestId)) {
    throw new Error('Unknown explanation unavailable');
  }
  usedFrames.add(frame);
  usedRequests.add(requestId);
  const tokenCount = dto.shape.split(' ').length;

  return new Promise((resolve, reject) => {
    const lifetime = new AbortController();
    const options = { signal: lifetime.signal };
    let channel: MessageChannel | undefined;
    let probed = false;
    let transferred = false;
    let started = false;
    const observer = new MutationObserver(records => {
      if (records.some(record => record.type === 'attributes' && record.target === frame) || !current()) stop();
    });
    const timer = setTimeout(stop, timeout);

    function finish(result?: UnknownExplanation): void {
      if (lifetime.signal.aborted) return;
      lifetime.abort();
      clearTimeout(timer);
      observer.disconnect();
      if (!result) {
        const cancel = control('cancel', requestId);
        if (channel && transferred) tryPost(() => channel!.port1.postMessage(cancel));
        else if (probed && frame.contentWindow === child) tryPost(() => child!.postMessage(cancel, childOrigin));
      }
      channel?.port1.close();
      if (!transferred) channel?.port2.close();
      if (result) resolve(result);
      else reject(new Error('Unknown explanation unavailable'));
    }

    function stop(): void { finish(); }

    function probe(): void {
      if (channel || lifetime.signal.aborted) return;
      if (!current()) { stop(); return; }
      probed = tryPost(() => child!.postMessage(control('probe', requestId), childOrigin));
      if (!probed) stop();
    }

    function reply(event: MessageEvent<unknown>): void {
      if (event.ports.length) { event.ports.forEach(port => port.close()); stop(); return; }
      if (!current()) { stop(); return; }
      const data = event.data;
      if (matches(data, 'accepted', requestId)) {
        if (started) return;
        started = true;
        if (!tryPost(() => channel!.port1.postMessage(control('start', requestId)))) stop();
        return;
      }
      if (!started || !closed(data, ['version', 'requestId', 'decision', 'inferenceSource']) ||
          data.version !== version || data.requestId !== requestId) { stop(); return; }
      try { finish(explanation(data.decision, data.inferenceSource, tokenCount)); }
      catch { stop(); }
    }

    function ready(event: MessageEvent<unknown>): void {
      const data = event.data;
      if (event.source !== child || event.origin !== childOrigin || !channelMessage(data)) return;
      if (event.ports.length) { event.ports.forEach(port => port.close()); return; }
      if (channel) return;
      if (closed(data, ['version', 'type']) && data.version === version && data.type === 'listening') { probe(); return; }
      if (!matches(data, 'ready', requestId)) return;
      if (!current()) { stop(); return; }
      try {
        channel = new MessageChannel();
        channel.port1.addEventListener('message', reply, options);
        channel.port1.addEventListener('messageerror', stop, options);
        channel.port1.addEventListener('close', stop, options);
        channel.port1.start();
        child!.postMessage({ version, type: 'explain', request: dto }, childOrigin, [channel.port2]);
        transferred = true;
      } catch { stop(); }
    }

    host.addEventListener('message', ready, options);
    host.addEventListener('pagehide', stop, options);
    page.addEventListener('visibilitychange', () => { if (page.visibilityState !== 'visible') stop(); }, options);
    signal.addEventListener('abort', stop, options);
    frame.addEventListener('load', () => { if (channel) stop(); else probe(); }, options);
    frame.addEventListener('error', stop, options);
    observer.observe(frame, { attributes: true,
      attributeFilter: ['allow', 'allowfullscreen', 'allowpaymentrequest', 'name', 'referrerpolicy', 'sandbox', 'src', 'srcdoc'] });
    observer.observe(page, { childList: true, subtree: true });
    probe();
  });
}

export function acceptUnknownExplanation(parentOrigin: string,
  generate: (request: UnknownRequest, signal: AbortSignal) => Promise<UnknownExplanation>): () => void {
  const host = window;
  const page = document;
  const parent = host.parent;
  requireOrigins(host.origin, parentOrigin);
  const src = host.location.href;
  if (parent === host || host.opener || host.name || page.referrer || !cleanSource(src, host.origin) ||
      page.visibilityState !== 'visible' || usedReceivers.has(page)) throw new Error('Invalid unknown-alert companion');
  usedReceivers.add(page);

  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const generation = new AbortController();
  let requestId: string | undefined;
  let port: MessagePort | undefined;
  let ready = false;
  let started = false;
  let deadline = Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const current = () => !lifetime.signal.aborted && page.visibilityState === 'visible' && host.parent === parent &&
    host.location.href === src && performance.now() < deadline;

  function finish(result?: UnknownExplanation): void {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    clearTimeout(timer);
    if (!result) generation.abort();
    if (port) {
      const reply = result ? { version, requestId, ...result } : { version, requestId, failed: true };
      tryPost(() => port!.postMessage(reply));
      port.close();
    }
  }

  function stop(): void { finish(); }

  function announce(): void {
    if (!current()) { stop(); return; }
    if (page.readyState !== 'complete' || port) return;
    const data = requestId ? control('ready', requestId) : { version, type: 'listening' };
    ready = requestId !== undefined;
    if (!tryPost(() => parent.postMessage(data, parentOrigin))) stop();
  }

  async function run(dto: UnknownRequest): Promise<void> {
    try {
      const value: unknown = await generate(dto, generation.signal);
      if (!current() || !closed(value, ['decision', 'inferenceSource'])) { stop(); return; }
      finish(explanation(value.decision, value.inferenceSource, dto.shape.split(' ').length));
    } catch { stop(); }
  }

  function receive(event: MessageEvent<unknown>): void {
    const data = event.data;
    const ports = event.ports;
    if (event.origin !== parentOrigin || event.source !== parent || !channelMessage(data)) return;
    if (!current()) { ports.forEach(incoming => incoming.close()); stop(); return; }
    if (!ports.length && closed(data, ['version', 'type', 'requestId']) && data.version === version &&
        data.type === 'probe' && typeof data.requestId === 'string' && uuid.test(data.requestId) && !port &&
        (requestId === undefined || data.requestId === requestId)) {
      if (!requestId) {
        requestId = data.requestId;
        deadline = performance.now() + timeout;
        timer = setTimeout(stop, timeout);
      }
      announce();
      return;
    }
    if (!ports.length && requestId && matches(data, 'cancel', requestId)) { stop(); return; }
    if (!ready || !requestId || port || ports.length !== 1 || !closed(data, ['version', 'type', 'request']) ||
        data.version !== version || data.type !== 'explain' || typeof data.request !== 'object' ||
        data.request === null || !('requestId' in data.request) || data.request.requestId !== requestId) {
      ports.forEach(incoming => incoming.close());
      return;
    }
    port = ports[0];
    let dto: UnknownRequest;
    try { dto = validateUnknownRequest(data.request); }
    catch { stop(); return; }
    port.addEventListener('message', (command: MessageEvent<unknown>) => {
      if (command.ports.length) { command.ports.forEach(incoming => incoming.close()); stop(); return; }
      if (!current() || !matches(command.data, 'start', dto.requestId)) { stop(); return; }
      if (started) return;
      started = true;
      void run(dto);
    }, options);
    port.addEventListener('messageerror', stop, options);
    port.addEventListener('close', stop, options);
    port.start();
    if (!tryPost(() => port!.postMessage(control('accepted', dto.requestId)))) stop();
  }

  host.addEventListener('message', receive, options);
  host.addEventListener('load', announce, options);
  host.addEventListener('pagehide', stop, options);
  host.addEventListener('hashchange', stop, options);
  host.addEventListener('popstate', stop, options);
  page.addEventListener('visibilitychange', () => { if (page.visibilityState !== 'visible') stop(); }, options);
  announce();
  return stop;
}
