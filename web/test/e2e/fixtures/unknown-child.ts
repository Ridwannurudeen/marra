import { acceptUnknownExplanation } from '../../../src/unknown/channel';
import type { UnknownRequest } from '../../../src/reader/unknown';

declare global {
  interface Window {
    unknownChild: {
      requests: UnknownRequest[];
      windowMessages: unknown[];
      portMessages: unknown[];
      aborted: boolean;
      parentDomDenied: boolean;
      parentStorageAbsent: boolean;
      parentDatabaseAbsent: boolean;
    };
  }
}

const parentOrigin = document.querySelector<HTMLMetaElement>('meta[name="parent-origin"]')!.content;
window.unknownChild = { requests: [], windowMessages: [], portMessages: [], aborted: false,
  parentDomDenied: false, parentStorageAbsent: false, parentDatabaseAbsent: false };
window.addEventListener('message', event => {
  if (event.source !== parent) return;
  window.unknownChild.windowMessages.push(event.data as unknown);
  for (const port of event.ports) {
    port.addEventListener('message', message => { window.unknownChild.portMessages.push(message.data as unknown); });
  }
});
window.addEventListener('message', event => {
  const data: unknown = event.data;
  const peer = event.source === parent && event.origin === parentOrigin ||
    event.source === window && event.origin === location.origin;
  if (!peer || typeof data !== 'object' || data === null || !('type' in data) ||
      data.type !== 'fixture-widget' || event.ports.length !== 1) return;
  const port = event.ports[0];
  port.onmessage = () => { port.postMessage('widget-ack'); port.close(); };
});
acceptUnknownExplanation(parentOrigin, async (request, signal) => {
  const state = window.unknownChild;
  state.requests.push(request);
  try { void parent.document.body; }
  catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'SecurityError') throw error;
    state.parentDomDenied = true;
  }
  state.parentStorageAbsent = localStorage.getItem('marra-private-fixture') === null;
  state.parentDatabaseAbsent = !(await indexedDB.databases()).some(database => database.name === 'marra-private-fixture');
  if (request.locale === 'fr' && request.shape.split(' ').length === 3) await new Promise<never>((_resolve, reject) => {
    const cancel = (): void => { state.aborted = true; reject(new DOMException('Cancelled', 'AbortError')); };
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, { once: true });
  });
  const markers = request.shape.split(' ');
  return { decision: { kind: 'unknown', moneyProfile: 'NGN_DOT',
    slots: markers.map((_marker, index) => index === markers.indexOf('{NUM}') ? 'amount' : 'none'), phraseIds: ['private-message'] },
    inferenceSource: 'in_cloud' };
});
