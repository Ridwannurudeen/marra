import { afterEach, describe, expect, it, vi } from 'vitest';
import { readerCue } from '../../src/reader/feedback';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function fixture(reducedMotion = false, reducedSound = false) {
  const frequencies: number[] = [], starts: number[] = [], stops: number[] = [];
  const vibrate = vi.fn();
  const resume = vi.fn(async () => {});
  const close = vi.fn(async () => {});
  const construct = vi.fn();
  class Context {
    currentTime = 0;
    destination = {};
    constructor() { construct(); }
    resume = resume;
    close = close;
    createOscillator() {
      const node = { type: '', frequency: { setValueAtTime: (frequency: number) => frequencies.push(frequency) },
        connect: () => {}, start: (time: number) => starts.push(time), onended: null as (() => void) | null,
        stop: (time: number) => { stops.push(time); queueMicrotask(() => node.onended?.()); } };
      return node;
    }
    createGain() { return { gain: { setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} }; }
  }
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') ? reducedMotion : reducedSound }));
  vi.stubGlobal('localStorage', { getItem: () => null });
  vi.stubGlobal('navigator', { vibrate });
  return { frequencies, starts, stops, vibrate, resume, close, construct };
}
describe('offline earcons and tapped haptics', () => {
  it.each([
    ['in', [392, 587.33], [60, 80, 60]], ['out', [587.33, 392], [220]],
    ['caution', [220, 220], [300, 150, 300, 150, 300]], ['secret', [261.63], [40]],
    ['ready', [392, 493.88, 587.33], [40, 60, 40, 60, 40]],
  ] as const)('plays the %s cue before closing its audio context', async (kind, notes, haptics) => {
    const state = fixture();
    await readerCue(kind, true);
    expect(state.frequencies).toEqual(notes);
    expect(state.vibrate).toHaveBeenCalledWith(haptics);
    expect(state.close).toHaveBeenCalledTimes(1);
    expect(state.stops.every((end, index) => end > state.starts[index])).toBe(true);
  });
  it('does not vibrate on automatic playback or with reduced motion', async () => {
    const automatic = fixture(); await readerCue('in', false);
    expect(automatic.vibrate).not.toHaveBeenCalled();
    const reduced = fixture(true); await readerCue('in', true);
    expect(reduced.vibrate).not.toHaveBeenCalled();
  });
  it('respects reduced sound from the media query and the local setting', async () => {
    const media = fixture(false, true); await readerCue('in', true);
    expect(media.construct).not.toHaveBeenCalled();
    const setting = fixture();
    vi.stubGlobal('localStorage', { getItem: () => 'true' });
    await readerCue('in', true);
    expect(setting.construct).not.toHaveBeenCalled();
  });
  it('has no tone for unavailable speech, but keeps its caution vibration', async () => {
    const state = fixture(); await readerCue('no-voice', true);
    expect(state.construct).not.toHaveBeenCalled();
    expect(state.vibrate).toHaveBeenCalledWith([300, 150, 300, 150, 300]);
  });
  it('times out a stalled audio resume without starting notes and closes the context', async () => {
    vi.useFakeTimers();
    const state = fixture();
    state.resume.mockImplementation(() => new Promise<void>(() => {}));
    let failure: unknown;
    const cue = readerCue('in', true).catch(error => { failure = error; });
    await vi.advanceTimersByTimeAsync(201);
    expect(failure).toEqual(new Error('Audio cue resume timed out'));
    await cue;
    expect(state.frequencies).toEqual([]);
    expect(state.close).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(['throw', 'reject'] as const)('closes the context when resume fails by %s', async failure => {
    vi.useFakeTimers();
    const state = fixture();
    state.resume.mockImplementation(() => {
      if (failure === 'throw') throw new Error('Audio unavailable');
      return Promise.reject(new Error('Audio unavailable'));
    });
    await expect(readerCue('in', true)).rejects.toThrow('Audio unavailable');
    expect(state.close).toHaveBeenCalledTimes(1);
    expect(state.frequencies).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
