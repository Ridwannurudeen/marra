import { completeUnknownReview, prepareUnknownReview } from '../../../src/reader/unknown';
import type { UnknownReading } from '../../../src/reader/unknown';
import { requestUnknownExplanation } from '../../../src/unknown/channel';

declare global {
  interface Window {
    unknownParent: {
      start(locale?: 'en' | 'fr'): Promise<UnknownReading>;
      cancel(): void;
      rejected: boolean;
    };
  }
}

const frame = document.querySelector<HTMLIFrameElement>('iframe')!;
const childOrigin = new URL(frame.src).origin;
const privateAlert = 'Notice 19.75 Virelcanary';
localStorage.setItem('marra-private-fixture', privateAlert);
const seeded = new Promise<void>((resolve, reject) => {
  const request = indexedDB.open('marra-private-fixture', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('values');
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const db = request.result;
    const transaction = db.transaction('values', 'readwrite');
    transaction.objectStore('values').put(privateAlert, 'alert');
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  };
});
let controller: AbortController | undefined;
window.unknownParent = {
  rejected: false,
  async start(locale = 'en') {
    await seeded;
    const review = prepareUnknownReview(privateAlert, {}, locale)!;
    controller = new AbortController();
    const response = await requestUnknownExplanation(frame, childOrigin, review.request, controller.signal);
    return completeUnknownReview(review, response.decision, response.inferenceSource);
  },
  cancel() { controller?.abort(); },
};
