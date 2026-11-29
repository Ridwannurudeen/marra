import { afterEach, describe, expect, it, vi } from 'vitest';
import { OfflinePlayback } from '../../src/reader/speech';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function delayedVoices() {
  class Utterance {
    voice: unknown;
    lang = '';
    onend: (() => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    constructor(readonly text: string) {}
  }
  const events = new EventTarget();
  let voices: { localService: boolean; lang: string }[] = [];
  const getVoices = vi.fn(() => voices);
  const speak = vi.fn((utterance: Utterance) => { queueMicrotask(() => utterance.onend?.()); });
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), getVoices, speak,
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) });
  return { getVoices, speak, publish: (next: typeof voices) => { voices = next; events.dispatchEvent(new Event('voiceschanged')); } };
}

function cachedAudio() {
  const events = new EventTarget();
  class Audio {
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    play = vi.fn(async () => { events.dispatchEvent(new Event('play')); });
    pause = vi.fn();
    constructor(public src = '') { clips.push(this); }
  }
  const clips: Audio[] = [];
  const match = vi.fn(async () => new Response(new Blob(['cached phrase'], { type: 'audio/wav' })));
  const fetch = vi.fn();
  vi.stubGlobal('Audio', Audio);
  vi.stubGlobal('location', { href: 'https://example.invalid/reader', origin: 'https://example.invalid' });
  vi.stubGlobal('caches', { match });
  vi.stubGlobal('fetch', fetch);
  const nextPlay = () => new Promise(resolve => events.addEventListener('play', resolve, { once: true }));
  return { clips, match, fetch, nextPlay };
}

describe('offline playback', () => {
  it('primes voices and waits for asynchronous local voices on the first replay', async () => {
    const voices = delayedVoices();
    const playback = new OfflinePlayback();
    expect(voices.getVoices).toHaveBeenCalledTimes(1);
    const result = playback.replay([{ text: 'Private message.' }], 'en');
    expect(voices.speak).not.toHaveBeenCalled();
    voices.publish([{ localService: false, lang: 'en-US' }, { localService: true, lang: 'en_NG' }]);
    expect(await result).toBe('finished');
    expect(voices.speak.mock.calls[0][0].lang).toBe('en_NG');
  });

  it('cancels while waiting for voices and never starts speech afterwards', async () => {
    const voices = delayedVoices();
    const playback = new OfflinePlayback();
    const result = playback.replay([{ text: 'Private message.' }], 'en');
    playback.stop();
    expect(await result).toBe('cancelled');
    voices.publish([{ localService: true, lang: 'en' }]);
    expect(voices.speak).not.toHaveBeenCalled();
  });

  it('bounds an empty voice wait and reports unavailable after 1.5 seconds', async () => {
    vi.useFakeTimers();
    const voices = delayedVoices();
    const playback = new OfflinePlayback();
    let settled = false;
    const result = playback.replay([{ text: 'Private message.' }], 'en').then(value => { settled = true; return value; });
    await vi.advanceTimersByTimeAsync(1499);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBe('offline-voice-unavailable');
    expect(voices.speak).not.toHaveBeenCalled();
  });

  it('refuses a network voice and never fetches a missing cached phrase', async () => {
    const fetch = vi.fn();
    const speak = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('location', { href: 'https://example.invalid/reader', origin: 'https://example.invalid' });
    const match = vi.fn(async () => undefined);
    vi.stubGlobal('caches', { match });
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), getVoices: () => [{ localService: false, lang: 'en-NG' }], speak });
    const playback = new OfflinePlayback();
    const result = await playback.replay([{ text: 'Private message.', publicAudioUrl: '/audio/en/private.wav' }], 'en');
    expect(result).toBe('offline-voice-unavailable');
    expect(match).toHaveBeenCalledWith('https://example.invalid/audio/en/private.wav', { cacheName: 'marra-knowledge-a' });
    expect(fetch).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  });

  it('synthesizes only with the local voice and requested language', async () => {
    class Utterance {
      voice: unknown;
      lang = '';
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(readonly text: string) {}
    }
    const localVoice = { localService: true, lang: 'fr-FR' };
    const speak = vi.fn((utterance: Utterance) => { queueMicrotask(() => utterance.onend?.()); });
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), getVoices: () => [localVoice], speak });
    const playback = new OfflinePlayback();
    expect(await playback.replay([{ text: 'Message privé.' }], 'fr')).toBe('finished');
    const utterance = speak.mock.calls[0][0];
    expect(utterance.voice).toBe(localVoice);
    expect(utterance.lang).toBe('fr-FR');
  });

  it('cancels an active speech without waiting for its browser end event', async () => {
    class Utterance { constructor(readonly text: string) {} }
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    vi.stubGlobal('speechSynthesis', { cancel, getVoices: () => [{ localService: true, lang: 'en' }], speak });
    const playback = new OfflinePlayback();
    const result = playback.replay([{ text: 'First.' }, { text: 'Second.' }], 'en');
    playback.stop();
    expect(await result).toBe('cancelled');
    expect(speak).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalled();
  });

  it('cancels stalled local speech at 30 seconds without starting the next phrase', async () => {
    vi.useFakeTimers();
    const voices = delayedVoices();
    voices.publish([{ localService: true, lang: 'en' }]);
    voices.speak.mockImplementationOnce(() => undefined);
    const playback = new OfflinePlayback();
    const result = playback.replay([{ text: 'First.' }, { text: 'Second.' }], 'en');
    vi.mocked(speechSynthesis.cancel).mockClear();
    await vi.advanceTimersByTimeAsync(29_999);
    expect(speechSynthesis.cancel).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBe('cancelled');
    expect(voices.speak.mock.calls.map(([utterance]) => utterance.text)).toEqual(['First.']);
    expect(speechSynthesis.cancel).toHaveBeenCalledOnce();
  });

  it('cancels a stalled cached clip at 30 seconds without starting the next phrase', async () => {
    vi.useFakeTimers();
    const audio = cachedAudio();
    const voices = delayedVoices();
    voices.publish([{ localService: true, lang: 'en' }]);
    const playback = new OfflinePlayback();
    const result = playback.replay([{ text: 'First.', publicAudioUrl: '/audio/first.wav' }, { text: 'Second.' }], 'en');
    await audio.nextPlay();
    await vi.advanceTimersByTimeAsync(29_999);
    expect(audio.match).toHaveBeenCalledWith('https://example.invalid/audio/first.wav', { cacheName: 'marra-knowledge-a' });
    expect(audio.clips[0].src).toMatch(/^blob:/);
    expect(audio.clips[0].play).toHaveBeenCalledOnce();
    expect(audio.clips[0].pause).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBe('cancelled');
    expect(audio.clips[0].pause).toHaveBeenCalledOnce();
    expect(voices.speak).not.toHaveBeenCalled();
    expect(audio.fetch).not.toHaveBeenCalled();
    const retry = playback.replay([{ text: 'First.', publicAudioUrl: '/audio/first.wav' }], 'en');
    await audio.nextPlay();
    audio.clips[1].onended!();
    expect(await retry).toBe('finished');
  });

  it.each(['local speech', 'cached audio'])('keeps a new prompt stoppable after late events from %s', async source => {
    vi.useFakeTimers();
    const audio = cachedAudio();
    const voices = delayedVoices();
    voices.publish([{ localService: true, lang: 'en' }]);
    voices.speak.mockImplementation(() => undefined);
    const playback = new OfflinePlayback();
    const part = source === 'cached audio' ? { text: 'First.', publicAudioUrl: '/audio/first.wav' } : { text: 'First.' };
    const first = playback.replay([part], 'en');
    if (source === 'cached audio') await audio.nextPlay();
    const ended = source === 'cached audio' ? audio.clips[0].onended : voices.speak.mock.calls[0][0].onend;
    const failed = source === 'cached audio' ? audio.clips[0].onerror : voices.speak.mock.calls[0][0].onerror;
    await vi.advanceTimersByTimeAsync(30_000);
    const settled = vi.fn();
    const next = playback.replay([{ text: 'Replacement.' }], 'en').then(settled);
    ended!();
    failed!({ error: 'interrupted' });
    playback.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toHaveBeenCalledWith('cancelled');
    await next;
    expect(await first).toBe('cancelled');
  });

  it.each(['local speech', 'cached audio'])('cancels %s before it starts when onPart stops playback', async source => {
    vi.useFakeTimers();
    const audio = cachedAudio();
    const voices = delayedVoices();
    voices.publish([{ localService: true, lang: 'en' }]);
    const playback = new OfflinePlayback();
    let stopped!: () => void;
    const stopRequested = new Promise<void>(resolve => { stopped = resolve; });
    const settled = vi.fn();
    const part = source === 'cached audio' ? { text: 'First.', publicAudioUrl: '/audio/first.wav' } : { text: 'First.' };
    const result = playback.replay([part, { text: 'Second.' }], 'en', current => {
      if (current) { playback.stop(); stopped(); }
    }).then(settled);
    await stopRequested;
    await vi.advanceTimersByTimeAsync(0);
    expect(voices.speak).not.toHaveBeenCalled();
    if (source === 'cached audio') expect(audio.clips[0].play).not.toHaveBeenCalled();
    expect(settled).toHaveBeenCalledWith('cancelled');
    expect(vi.getTimerCount()).toBe(0);
    await result;
  });

  it('keeps the replacement clip stoppable when onPart starts a new cached replay', async () => {
    vi.useFakeTimers();
    const audio = cachedAudio();
    const playback = new OfflinePlayback();
    let started!: () => void;
    const replacing = new Promise<void>(resolve => { started = resolve; });
    let next!: ReturnType<OfflinePlayback['replay']>;
    const first = playback.replay([{ text: 'First.', publicAudioUrl: '/audio/first.wav' }], 'en', part => {
      if (part) next = playback.replay([{ text: 'Next.', publicAudioUrl: '/audio/next.wav' }], 'en', current => {
        if (current) started();
      });
    });
    await replacing;
    expect(audio.clips[1].play).toHaveBeenCalledOnce();
    audio.clips[0].onended?.();
    expect(await first).toBe('cancelled');
    playback.stop();
    expect(audio.clips[1].pause).toHaveBeenCalledOnce();
    expect(await next).toBe('cancelled');
  });

  it('follows spoken targets, waits before the amount, and clears the final underline', async () => {
    vi.useFakeTimers();
    const voices = delayedVoices();
    voices.publish([{ localService: true, lang: 'en-NG' }]);
    const playback = new OfflinePlayback();
    const onPart = vi.fn();
    const sender = { text: 'Kite Bank', target: 'sender' as const };
    const amount = { text: '10 NGN', target: 'amount' as const, pauseBefore: 250 };
    const result = playback.replay([sender, amount], 'en', onPart);
    await vi.advanceTimersByTimeAsync(249);
    expect(voices.speak).toHaveBeenCalledTimes(1);
    expect(onPart.mock.calls).toEqual([[sender]]);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBe('finished');
    expect(voices.speak.mock.calls.map(([utterance]) => utterance.text)).toEqual(['Kite Bank', '10 NGN']);
    expect(onPart.mock.calls).toEqual([[sender], [amount], [null]]);
    expect(voices.speak.mock.calls[1][0]).toMatchObject({ rate: 0.9, pitch: 1 });
  });

  it('cancels during the amount pause without speaking or highlighting the old amount', async () => {
    vi.useFakeTimers();
    const voices = delayedVoices();
    voices.publish([{ localService: true, lang: 'en-NG' }]);
    const playback = new OfflinePlayback();
    const onPart = vi.fn();
    const sender = { text: 'Kite Bank', target: 'sender' as const };
    const first = playback.replay([sender, { text: '10 NGN', target: 'amount', pauseBefore: 250 }], 'en', onPart);
    await vi.advanceTimersByTimeAsync(100);
    const next = playback.replay([{ text: 'Ready.' }], 'en');
    await vi.runAllTimersAsync();
    expect(await first).toBe('cancelled');
    expect(await next).toBe('finished');
    expect(voices.speak.mock.calls.map(([utterance]) => utterance.text)).toEqual(['Kite Bank', 'Ready.']);
    expect(onPart.mock.calls).toEqual([[sender], [null]]);
  });
});
