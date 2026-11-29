import type { SlipKind } from './view';

export async function readerCue(kind: SlipKind, tapped: boolean): Promise<void> {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedSound = matchMedia('(prefers-reduced-sound: reduce)').matches || localStorage.getItem('marra-reduced-sound') === 'true';
  const patterns: Partial<Record<SlipKind, number[]>> = {
    in: [60, 80, 60], out: [220], caution: [300, 150, 300, 150, 300], secret: [40],
    pasted: [40], empty: [40], repeat: [30], ready: [40, 60, 40, 60, 40], 'no-voice': [300, 150, 300, 150, 300],
  };
  if (tapped && !reducedMotion && navigator.vibrate) navigator.vibrate(patterns[kind]!);
  if (reducedSound || kind === 'no-voice' || !('AudioContext' in globalThis)) return;
  const notes: Record<Exclude<SlipKind, 'no-voice'>, number[]> = {
    in: [392, 587.33], out: [587.33, 392], caution: [220, 220], secret: [261.63],
    pasted: [329.63], empty: [329.63], repeat: [523.25], ready: [392, 493.88, 587.33],
  };
  const context = new AudioContext();
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([context.resume(), new Promise<never>((_resolve, reject) => {
      resumeTimer = setTimeout(() => reject(new Error('Audio cue resume timed out')), 200);
    })]);
    clearTimeout(resumeTimer);
    const duration = kind === 'caution' ? 0.14 : kind === 'secret' ? 0.18 : 0.11;
    const gap = kind === 'caution' ? 0.09 : 0.03;
    await new Promise<void>(resolve => {
      notes[kind].forEach((frequency, index, frequencies) => {
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        const at = context.currentTime + index * (duration + gap);
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, at);
        envelope.gain.setValueAtTime(0, at);
        envelope.gain.linearRampToValueAtTime(kind === 'secret' ? 0.25 : 0.5, at + (kind === 'caution' ? 0.004 : 0.015));
        envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
        oscillator.connect(envelope);
        envelope.connect(context.destination);
        if (index === frequencies.length - 1) oscillator.onended = () => resolve();
        oscillator.start(at);
        oscillator.stop(at + duration);
      });
    });
  } finally { clearTimeout(resumeTimer); await context.close(); }
}
