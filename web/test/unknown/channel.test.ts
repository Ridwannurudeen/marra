import { MessageChannel as NativeMessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNKNOWN_VERSION, validateUnknownRequest } from '../../src/reader/unknown';
import type { UnknownDecision, UnknownOrigin, UnknownRequest } from '../../src/reader/unknown';
import { acceptUnknownExplanation, requestUnknownExplanation } from '../../src/unknown/channel';

const reader = 'https://reader.example';
const companion = 'https://companion.example';
const version = UNKNOWN_VERSION;
const decision: UnknownDecision = { kind: 'unknown', moneyProfile: 'NGN_DOT', slots: ['none', 'amount'], phraseIds: ['private-message'] };
const result = { decision, inferenceSource: 'in_cloud' as UnknownOrigin };
const request = () => validateUnknownRequest({ version, requestId: crypto.randomUUID(), shape: '{CAPS} {NUM}', locale: 'en' });
const control = (type: string, requestId: string) => ({ version, type, requestId });

function message(target: EventTarget, data: unknown, source: unknown = null, origin = '', ports: readonly unknown[] = []) {
  target.dispatchEvent(Object.assign(new Event('message'), { data, source, origin, ports }));
}

function expectOtherListenerCanUsePort(target: EventTarget, data: unknown, source: unknown, origin: string) {
  const channel = new NativeMessageChannel();
  try {
    target.addEventListener('message', event => { (event as MessageEvent).ports[0].postMessage('widget ready'); }, { once: true });
    message(target, data, source, origin, [channel.port1]);
    expect(receiveMessageOnPort(channel.port2)).toEqual({ message: 'widget ready' });
  } finally { channel.port1.close(); channel.port2.close(); }
}

class Port extends EventTarget {
  postMessage = vi.fn<(data: unknown) => void>();
  close = vi.fn();
  start = vi.fn();
}

function page(origin: string) {
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible', readyState: 'complete' });
  const peer = { postMessage: vi.fn<(data: unknown, targetOrigin: string, ports?: Port[]) => void>() };
  const host = Object.assign(new EventTarget(), { origin, location: new URL(origin), parent: peer, document: doc });
  vi.stubGlobal('window', host);
  vi.stubGlobal('document', doc);
  const hide = () => { doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange')); };
  return { doc, host, peer, hide };
}

function parent(local = reader, remote = companion) {
  const { doc, host, peer, hide } = page(local);
  const attributes = new Map<string, string>([['src', remote + '/unknown/'], ['sandbox', 'allow-scripts allow-same-origin'],
    ['referrerpolicy', 'no-referrer'], ['allow', 'language-model']]);
  const frame = Object.assign(new EventTarget(), { ownerDocument: doc, isConnected: true, contentWindow: peer,
    getAttribute: (name: string) => attributes.get(name) ?? null, hasAttribute: (name: string) => attributes.has(name) });
  Object.defineProperties(frame, {
    src: { get: () => attributes.get('src') ?? '' }, referrerPolicy: { get: () => attributes.get('referrerpolicy') ?? '' },
    allow: { get: () => attributes.get('allow') ?? '' }, sandbox: { get: () => {
      const tokens = new Set(attributes.get('sandbox')?.split(/[\t\n\f\r ]+/));
      return { length: tokens.size, contains: (token: string) => tokens.has(token) };
    } },
  });
  const channels: { port1: Port; port2: Port }[] = [];
  vi.stubGlobal('MessageChannel', class {
    port1 = new Port();
    port2 = new Port();
    constructor() { channels.push(this); }
  });
  const disconnect = vi.fn();
  let changed!: (records: unknown[]) => void;
  vi.stubGlobal('MutationObserver', class {
    constructor(callback: (records: unknown[]) => void) { changed = callback; }
    observe = vi.fn();
    disconnect = disconnect;
  });
  const dto = request();
  const controller = new AbortController();
  const start = (value = dto, origin = remote) => requestUnknownExplanation(frame as unknown as HTMLIFrameElement, origin, value, controller.signal);
  const ready = () => message(host, control('ready', dto.requestId), peer, remote);
  const accept = () => message(channels[0].port1, control('accepted', dto.requestId));
  const success = () => ({ version, requestId: dto.requestId, ...result });
  return { doc, host, peer, hide, frame, attributes, channels, disconnect, changed: () => changed([{ type: 'attributes', target: frame }]),
    dto, controller, start, ready, accept, success };
}

function child() {
  const { doc, host, peer, hide } = page(companion);
  const dto = request();
  const port = new Port();
  const generate = vi.fn(async (_request: UnknownRequest, _signal: AbortSignal) => result);
  const install = () => acceptUnknownExplanation(reader, generate);
  const probe = () => message(host, control('probe', dto.requestId), peer, reader);
  const explain = (value: unknown = dto, ports = [port]) => message(host, { version, type: 'explain', request: value }, peer, reader, ports);
  const start = () => message(port, control('start', dto.requestId));
  return { doc, host, peer, hide, dto, port, generate, install, probe, explain, start };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('unknown explanation parent', () => {
  it('transfers only the checked request once to the pinned ready window and accepts a validated private-port result', async () => {
    const state = parent();
    const pending = state.start();
    expect(state.peer.postMessage).toHaveBeenCalledWith(control('probe', state.dto.requestId), companion);
    expect(state.channels).toHaveLength(0);
    state.frame.dispatchEvent(new Event('load'));
    state.ready(); state.ready();
    expect(state.channels).toHaveLength(1);
    const { port1, port2 } = state.channels[0];
    const transfers = state.peer.postMessage.mock.calls.filter(call => call[2]);
    expect(transfers).toEqual([[{ version, type: 'explain', request: state.dto }, companion, [port2]]]);
    expect(port1.postMessage).not.toHaveBeenCalled();
    state.accept();
    expect(port1.postMessage).toHaveBeenCalledExactlyOnceWith(control('start', state.dto.requestId));
    message(port1, state.success());
    await expect(pending).resolves.toEqual(result);
    expect(port1.close).toHaveBeenCalledOnce();
    expect(state.disconnect).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
    await expect(state.start(request())).rejects.toThrow();
    expect(state.channels).toHaveLength(1);
  });

  it('ignores wrong origin, source, nonce, version, extra keys and unexpected ports before transferring a request', async () => {
    const s = parent(); const pending = s.start(); const valid = control('ready', s.dto.requestId);
    message(s.host, valid, s.peer, 'https://other.example');
    message(s.host, valid, {}, companion);
    message(s.host, { ...valid, requestId: crypto.randomUUID() }, s.peer, companion);
    message(s.host, { ...valid, version: 'other' }, s.peer, companion);
    message(s.host, { ...valid, text: 'private' }, s.peer, companion);
    const unexpected = new Port(); message(s.host, valid, s.peer, companion, [unexpected]);
    expect(unexpected.close).toHaveBeenCalledOnce();
    expect(s.channels).toHaveLength(0);
    s.ready(); s.accept(); message(s.channels[0].port1, s.success());
    await expect(pending).resolves.toEqual(result);
  });

  it('leaves other window protocols and foreign sibling ports usable by their own listeners', async () => {
    const s = parent(); const pending = s.start();
    expectOtherListenerCanUsePort(s.host, { version: 'widget' }, s.peer, companion);
    expectOtherListenerCanUsePort(s.host, control('ready', s.dto.requestId), {}, companion);
    expectOtherListenerCanUsePort(s.host, control('ready', s.dto.requestId), s.peer, 'https://widget.example');
    s.controller.abort(); await expect(pending).rejects.toThrow();
  });

  it.each([reader, '*', 'null', 'http://child.example', companion + '/', companion + '?x', companion + '#x',
    'https://user@companion.example', 'https://companion.example:443', 'HTTPS://companion.example',
    'http://127.0.0.1:8000', 'data:text/html,x'])('rejects the unpinned origin %s before sending', async origin => {
    const s = parent(); await expect(s.start(s.dto, origin)).rejects.toThrow(); expect(s.peer.postMessage).not.toHaveBeenCalled();
  });

  it('allows different loopback HTTP origins to negotiate locally', async () => {
    const s = parent('http://127.0.0.1:5000', 'http://127.0.0.1:5001'); const pending = s.start();
    s.ready(); s.accept(); message(s.channels[0].port1, s.success()); await expect(pending).resolves.toEqual(result);
  });

  it.each([
    ['src', reader + '/'], ['src', 'blob:' + companion + '/id'], ['src', companion + '/?private'], ['src', companion + '/#private'],
    ['src', 'https://person@companion.example/'], ['srcdoc', ''], ['sandbox', 'allow-scripts'],
    ['sandbox', 'allow-scripts allow-same-origin allow-top-navigation'], ['sandbox', 'allow-scripts allow-same-origin allow-popups'],
    ['allow', 'language-model *'], ['allow', 'language-model; microphone'], ['allow', 'language-model; clipboard-read'],
    ['referrerpolicy', 'origin'], ['allowfullscreen', ''], ['allowpaymentrequest', ''], ['name', 'private'],
  ])('refuses unsafe frame attribute %s=%s before probing', async (name, value) => {
    const s = parent(); s.attributes.set(name, value); await expect(s.start()).rejects.toThrow();
    expect(s.peer.postMessage).not.toHaveBeenCalled(); expect(s.channels).toHaveLength(0);
  });

  it.each(['aborted', 'hidden', 'detached', 'invalid DTO'])('sends nothing while %s', async reason => {
    const s = parent();
    if (reason === 'aborted') s.controller.abort();
    if (reason === 'hidden') s.hide();
    if (reason === 'detached') s.frame.isConnected = false;
    const dto = reason === 'invalid DTO' ? { ...s.dto, text: 'canary' } : s.dto;
    await expect(s.start(dto)).rejects.toThrow(); expect(s.peer.postMessage).not.toHaveBeenCalled();
  });

  it('retains the validated snapshot and refuses a reused nonce on a fresh frame', async () => {
    const a = parent(); const mutable = { ...a.dto }; const pending = a.start(mutable);
    mutable.shape = 'private'; a.ready();
    expect(a.peer.postMessage.mock.calls.at(-1)?.[0]).toEqual({ version, type: 'explain', request: a.dto });
    a.controller.abort(); await expect(pending).rejects.toThrow();
    const b = parent(); await expect(b.start({ ...a.dto })).rejects.toThrow(); expect(b.peer.postMessage).not.toHaveBeenCalled();
  });

  it('recovers a probe lost before child installation and withholds start when cancelled during transfer', async () => {
    const s = parent(); const pending = s.start(); const listening = { version, type: 'listening' };
    message(s.host, listening, {}, companion); expect(s.peer.postMessage).toHaveBeenCalledOnce();
    message(s.host, listening, s.peer, companion);
    expect(s.peer.postMessage.mock.calls).toEqual(Array(2).fill([control('probe', s.dto.requestId), companion]));
    s.ready(); s.controller.abort(); s.accept();
    expect(s.channels[0].port1.postMessage).toHaveBeenCalledExactlyOnceWith(control('cancel', s.dto.requestId));
    await expect(pending).rejects.toThrow(); expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects a result that beats a delayed timer callback after the monotonic deadline', async () => {
    const s = parent(); const pending = s.start(); s.ready(); s.accept();
    const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 60_001);
    try { message(s.channels[0].port1, s.success()); await expect(pending).rejects.toThrow(); }
    finally { now.mockRestore(); }
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['nonce', 'extra', 'source', 'slots', 'version', 'extra port', 'failure', 'messageerror', 'early result'])(
    'rejects a %s reply on the transferred channel', async reason => {
      const s = parent(); const pending = s.start(); s.ready();
      if (reason !== 'early result') s.accept();
      const port = s.channels[0].port1;
      const reply: Record<string, unknown> = { ...s.success() };
      if (reason === 'nonce') reply.requestId = crypto.randomUUID();
      if (reason === 'extra') reply.text = 'private';
      if (reason === 'source') reply.inferenceSource = 'guess';
      if (reason === 'slots') reply.decision = { ...decision, slots: ['none'] };
      if (reason === 'version') reply.version = 'old';
      if (reason === 'messageerror') port.dispatchEvent(new Event('messageerror'));
      else if (reason === 'failure') message(port, { version, requestId: s.dto.requestId, failed: true });
      else message(port, reply, null, '', reason === 'extra port' ? [new Port()] : []);
      await expect(pending).rejects.toThrow(); expect(port.close).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0);
    });

  it.each(['abort', 'hidden', 'pagehide', 'load', 'changed policy', 'replaced window', 'detached', 'timeout'])(
    'withdraws on %s and ignores late success', async reason => {
      const s = parent(); const pending = expect(s.start()).rejects.toThrow(); s.ready(); s.accept();
      const port = s.channels[0].port1;
      if (reason === 'abort') s.controller.abort();
      if (reason === 'hidden') s.hide();
      if (reason === 'pagehide') s.host.dispatchEvent(new Event('pagehide'));
      if (reason === 'load') s.frame.dispatchEvent(new Event('load'));
      if (reason === 'changed policy') { s.attributes.set('allow', 'microphone'); s.changed(); }
      if (reason === 'replaced window') s.frame.contentWindow = { postMessage: vi.fn() };
      if (reason === 'detached') s.frame.isConnected = false;
      if (reason === 'timeout') await vi.advanceTimersByTimeAsync(60_000);
      message(port, s.success());
      await pending;
      expect(port.postMessage).toHaveBeenCalledWith(control('cancel', s.dto.requestId));
      expect(port.close).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0);
    });

  it('cleans up a failed transfer and expires a never-ready frame', async () => {
    const s = parent(); const pending = s.start();
    s.peer.postMessage.mockImplementationOnce(() => { throw new DOMException('Unavailable', 'DataCloneError'); });
    s.ready(); await expect(pending).rejects.toThrow();
    expect(s.channels[0].port1.close).toHaveBeenCalledOnce(); expect(s.channels[0].port2.close).toHaveBeenCalledOnce();
    const idle = parent(); const expired = expect(idle.start()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(60_000); await expired; idle.ready();
    expect(idle.channels).toHaveLength(0); expect(vi.getTimerCount()).toBe(0);
  });
});

describe('isolated unknown explanation receiver', () => {
  it('leaves third-party widget MessagePorts usable for independent listeners in the companion', () => {
    const s = child(); const dispose = s.install();
    try {
      expectOtherListenerCanUsePort(s.host, control('probe', s.dto.requestId), {}, reader);
      expectOtherListenerCanUsePort(s.host, control('probe', s.dto.requestId), s.peer, 'https://widget.example');
      expectOtherListenerCanUsePort(s.host, { version: 'widget' }, s.peer, reader);
      expect(s.generate).not.toHaveBeenCalled();
    } finally { dispose(); }
  });

  it('binds one exact probe, transfer and start to one generation, projects a closed reply and disposes', async () => {
    const s = child(); const dispose = s.install();
    s.probe(); expect(s.peer.postMessage).toHaveBeenCalledWith(control('ready', s.dto.requestId), reader);
    s.explain(); expect(s.port.postMessage).toHaveBeenCalledExactlyOnceWith(control('accepted', s.dto.requestId));
    expect(s.generate).not.toHaveBeenCalled();
    const duplicate = new Port(); s.explain(s.dto, [duplicate]);
    s.start(); s.start(); await Promise.resolve();
    expect(s.generate).toHaveBeenCalledOnce(); expect(s.generate.mock.calls[0][0]).toEqual(s.dto);
    expect(Object.isFrozen(s.generate.mock.calls[0][0])).toBe(true);
    expect(s.port.postMessage).toHaveBeenLastCalledWith({ version, requestId: s.dto.requestId, ...result });
    expect(s.port.close).toHaveBeenCalledOnce(); expect(duplicate.close).toHaveBeenCalledOnce();
    s.probe(); s.explain(); s.start(); dispose(); expect(s.generate).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('requires the pinned current parent, complete child load, exact envelope, matching UUID and one port', async () => {
    const s = child(); s.doc.readyState = 'loading'; s.install(); const probe = control('probe', s.dto.requestId);
    const envelope = { version, type: 'explain', request: s.dto };
    message(s.host, probe, {}, reader); message(s.host, probe, s.peer, companion);
    message(s.host, { ...probe, requestId: 'private' }, s.peer, reader); message(s.host, { ...probe, extra: 1 }, s.peer, reader);
    message(s.host, probe, s.peer, reader, [new Port()]); s.explain();
    expect(s.peer.postMessage).not.toHaveBeenCalled(); expect(s.generate).not.toHaveBeenCalled();
    s.probe(); expect(s.peer.postMessage).not.toHaveBeenCalled();
    s.doc.readyState = 'complete'; s.host.dispatchEvent(new Event('load'));
    expect(s.peer.postMessage).toHaveBeenCalledExactlyOnceWith(control('ready', s.dto.requestId), reader);
    message(s.host, envelope, {}, reader, [new Port()]); message(s.host, envelope, s.peer, companion, [new Port()]);
    message(s.host, { ...envelope, raw: 'private' }, s.peer, reader, [new Port()]);
    s.explain({ ...s.dto, requestId: crypto.randomUUID() }, [new Port()]); s.explain(s.dto, []); s.explain(s.dto, [new Port(), new Port()]);
    expect(s.generate).not.toHaveBeenCalled();
    const accepted = new Port(); s.explain(s.dto, [accepted]); message(accepted, control('start', s.dto.requestId));
    await Promise.resolve(); expect(s.generate).toHaveBeenCalledOnce();
  });

  it.each(['raw shape', 'extra field', 'too many markers'])('refuses %s on the child boundary', reason => {
    const s = child(); const dispose = s.install(); s.probe();
    const dto = reason === 'raw shape' ? { ...s.dto, shape: 'private' } : reason === 'extra field' ? { ...s.dto, fields: {} }
      : { ...s.dto, shape: Array(257).fill('{NUM}').join(' ') };
    s.explain(dto); s.start(); expect(s.generate).not.toHaveBeenCalled(); expect(s.port.close).toHaveBeenCalledOnce(); dispose();
  });

  it.each(['cancel before start', 'wrong start nonce', 'start with extra key', 'extra port', 'messageerror'])(
    'refuses generation on %s', reason => {
      const s = child(); const dispose = s.install(); s.probe(); s.explain();
      const start = control('start', s.dto.requestId);
      if (reason === 'cancel before start') message(s.port, control('cancel', s.dto.requestId));
      else if (reason === 'wrong start nonce') message(s.port, { ...start, requestId: crypto.randomUUID() });
      else if (reason === 'start with extra key') message(s.port, { ...start, text: 'private' });
      else if (reason === 'extra port') message(s.port, start, null, '', [new Port()]);
      else s.port.dispatchEvent(new Event('messageerror'));
      s.start(); expect(s.generate).not.toHaveBeenCalled(); expect(s.port.close).toHaveBeenCalledOnce(); dispose();
    });

  it.each(['cancel', 'hidden', 'pagehide', 'dispose', 'close', 'timeout'])('aborts generation on %s and discards late success', async reason => {
    const s = child(); let complete!: (value: typeof result) => void;
    s.generate.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
    const dispose = s.install(); s.probe(); s.explain(); s.start();
    const signal = s.generate.mock.calls[0][1];
    if (reason === 'cancel') message(s.port, control('cancel', s.dto.requestId));
    if (reason === 'hidden') s.hide();
    if (reason === 'pagehide') s.host.dispatchEvent(new Event('pagehide'));
    if (reason === 'dispose') dispose();
    if (reason === 'close') s.port.dispatchEvent(new Event('close'));
    if (reason === 'timeout') await vi.advanceTimersByTimeAsync(60_000);
    expect(signal.aborted).toBe(true); complete(result); await Promise.resolve(); s.start();
    expect(s.generate).toHaveBeenCalledOnce(); expect(s.port.close).toHaveBeenCalledOnce();
    expect(s.port.postMessage.mock.calls.flat().some(value => value !== null && typeof value === 'object' && 'decision' in value)).toBe(false);
    dispose(); expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['throw', 'source', 'slots', 'extra property'])('sends only the closed failure for an invalid generator %s', async reason => {
    const s = child();
    if (reason === 'throw') s.generate.mockRejectedValue(new Error('private error prose'));
    if (reason === 'source') s.generate.mockResolvedValue({ ...result, inferenceSource: 'guessed' as UnknownOrigin });
    if (reason === 'slots') s.generate.mockResolvedValue({ ...result, decision: { ...decision, slots: [] } });
    if (reason === 'extra property') s.generate.mockResolvedValue(Object.assign({}, result, { private: 'canary' }));
    s.install(); s.probe(); s.explain(); s.start(); await Promise.resolve();
    expect(s.port.postMessage).toHaveBeenLastCalledWith({ version, requestId: s.dto.requestId, failed: true });
    expect(s.port.close).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0);
  });

  it('does not install twice or accept a top-level, same-origin, hidden or URL-parameterized companion', () => {
    const first = child(); const dispose = first.install(); expect(first.install).toThrow(); dispose();
    const same = child(); expect(() => acceptUnknownExplanation(companion, same.generate)).toThrow();
    const top = child(); Object.assign(top.host, { parent: top.host }); expect(top.install).toThrow();
    const hidden = child(); hidden.hide(); expect(hidden.install).toThrow();
    const query = child(); query.host.location.search = '?private'; expect(query.install).toThrow();
    const hash = child(); hash.host.location.hash = '#private'; expect(hash.install).toThrow();
    const named = child(); Object.assign(named.host, { name: 'private' }); expect(named.install).toThrow();
    const referred = child(); Object.assign(referred.doc, { referrer: reader + '/private' }); expect(referred.install).toThrow();
  });
});
