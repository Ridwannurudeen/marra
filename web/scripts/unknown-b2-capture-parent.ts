import { requestUnknownExplanation } from '../src/unknown/channel';
import { UNKNOWN_VERSION, type UnknownRequest } from '../src/unknown/wire';

declare const __B2_TARGET__: { parentOrigin: string; companionUrl: string };
declare const __B2_INPUTS__: readonly Pick<UnknownRequest, 'shape' | 'locale'>[];
declare global {
  interface Window {
    marraB2Case(index: number): ReturnType<typeof requestUnknownExplanation>;
  }
}

if (location.href === __B2_TARGET__.parentOrigin + '/' && window === window.top && !window.opener) {
  const frame = document.querySelector<HTMLIFrameElement>('iframe')!;
  let used = false;
  window.marraB2Case = async index => {
    if (used || !Number.isSafeInteger(index) || index < 0 || index >= __B2_INPUTS__.length ||
        frame.src !== __B2_TARGET__.companionUrl) throw new Error('Invalid capture case');
    used = true;
    const { shape, locale } = __B2_INPUTS__[index];
    return requestUnknownExplanation(frame, new URL(frame.src).origin,
      { version: UNKNOWN_VERSION, requestId: crypto.randomUUID(), shape, locale }, new AbortController().signal);
  };
}

