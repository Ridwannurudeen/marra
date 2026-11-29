import { EngineError, FEE_MODE_UNCONFIRMED, MONEY_PROFILES, spellAmount } from '../../../engine/ts/src/index';
import type { MoneyProfile } from '../../../engine/ts/src/index';
import type { ReaderLanguage, ReaderResult } from './index';
import { KNOWLEDGE_CACHE } from '../storage';

const SPEAK_AMOUNT_WORDS = true;

export interface SpeechPhrasebook {
  language: ReaderLanguage;
  phrases: Readonly<Record<string, string>>;
  publicAudio?: Readonly<Record<string, string>>;
}
export interface SpeechPart { text: string; publicAudioUrl?: string; target?: 'sender' | 'amount' | 'party'; pauseBefore?: number }

export function formatMinorUnits(value: string, currency: string): string {
  const profile = Object.values(MONEY_PROFILES).find(item => item.currency === currency);
  if (!profile || !/^-?(0|[1-9][0-9]*)$/.test(value)) throw new Error('Invalid spoken amount');
  const negative = value.startsWith('-');
  const digits = (negative ? value.slice(1) : value).padStart(profile.minorDigits + 1, '0');
  const amount = profile.minorDigits === 0 ? digits : `${digits.slice(0, -profile.minorDigits)}.${digits.slice(-profile.minorDigits)}`;
  return `${negative ? '-' : ''}${amount} ${currency}`;
}

function spokenAmount(value: string, currency: string, language: ReaderLanguage): string {
  if (SPEAK_AMOUNT_WORDS && language === 'en') {
    const profile = (Object.keys(MONEY_PROFILES) as MoneyProfile[]).find(key => MONEY_PROFILES[key].currency === currency);
    if (!profile) throw new Error('Invalid spoken amount');
    try { return spellAmount(language, profile, value); }
    catch (error) {
      // The reader accepts exact minor-unit amounts beyond the number rules' range.
      if (!(error instanceof EngineError) || error.stage !== 'number-range' || !/^[1-9][0-9]*$/.test(value)) throw error;
    }
  }
  return formatMinorUnits(value, currency);
}

/** Fixed phrases and public sender names only; personal names use the engine's fixed substitute. */
export function renderSpeech(result: ReaderResult, book: SpeechPhrasebook): SpeechPart[] {
  const parts: SpeechPart[] = [];
  for (const event of result.events) {
    if (event.slot && !['amount', 'fee'].includes(event.slot)) throw new Error('Private speech event refused');
    if (event.phrase === 'sender') {
      if (event.value) parts.push({ text: event.value, target: 'sender' });
      continue;
    }
    if (event.phrase === 'fee-mode-unconfirmed') {
      const disclosure = FEE_MODE_UNCONFIRMED[book.language];
      // An unreviewed sentence may be shown but never spoken.
      if (!disclosure.reviewed) throw new Error('Reviewed speech is unavailable for this language');
      if (!event.value || !result.fields?.currency) throw new Error('Missing spoken currency');
      parts.push({ text: disclosure.charged }, { text: spokenAmount(event.value, result.fields.currency, book.language), pauseBefore: 250 },
        { text: disclosure.treatment });
      continue;
    }
    const text = book.phrases[event.phrase];
    if (!text) throw new Error(`Missing speech phrase: ${event.phrase}`);
    const part: SpeechPart = { text, publicAudioUrl: book.publicAudio?.[event.phrase] };
    if (event.slot === 'amount' || event.slot === 'fee') part.target = 'amount';
    if (event.phrase === 'other-party') part.target = 'party';
    parts.push(part);
    if ((event.slot === 'amount' || event.slot === 'fee') && event.value) {
      if (!result.fields?.currency) throw new Error('Missing spoken currency');
      parts.push({ text: spokenAmount(event.value, result.fields.currency, book.language), target: 'amount', pauseBefore: 250 });
    }
  }
  return parts;
}

export type PlaybackResult = 'finished' | 'cancelled' | 'offline-voice-unavailable';

/** Reads cached blobs without fetching. All synthesized text uses an explicitly local voice. */
export class OfflinePlayback {
  private generation = 0;
  private audio: HTMLAudioElement | null = null;
  private stopCurrent: (() => void) | null = null;
  private waitedForVoices = false;

  constructor() {
    if ('speechSynthesis' in globalThis) speechSynthesis.getVoices();
  }

  private waitForVoices(generation: number): Promise<void> {
    return new Promise(resolve => {
      const finish = (): void => {
        clearTimeout(timer);
        speechSynthesis.removeEventListener('voiceschanged', changed);
        this.stopCurrent = null;
        this.waitedForVoices = generation === this.generation;
        resolve();
      };
      const changed = (): void => { if (speechSynthesis.getVoices().length > 0) finish(); };
      const timer = setTimeout(finish, 1500);
      this.stopCurrent = finish;
      speechSynthesis.addEventListener('voiceschanged', changed);
      changed();
    });
  }

  private async waitForEnd(generation: number, start: (end: () => void, fail: (error: unknown) => void) => void): Promise<void> {
    if (generation !== this.generation) return;
    const timer = setTimeout(() => { if (generation === this.generation) this.stop(); }, 30_000);
    try {
      await new Promise<void>((resolve, reject) => {
        this.stopCurrent = resolve;
        start(() => resolve(), reject);
      });
    } finally {
      clearTimeout(timer);
      if (generation === this.generation) this.stopCurrent = null;
    }
  }

  stop(): void {
    this.generation++;
    this.audio?.pause();
    this.audio = null;
    this.stopCurrent?.();
    this.stopCurrent = null;
    if ('speechSynthesis' in globalThis) speechSynthesis.cancel();
  }

  async replay(parts: readonly SpeechPart[], language: ReaderLanguage, onPart?: (part: SpeechPart | null) => void): Promise<PlaybackResult> {
    this.stop();
    const generation = this.generation;
    let voices = 'speechSynthesis' in globalThis ? speechSynthesis.getVoices() : [];
    try { for (const part of parts) {
      if (generation !== this.generation) return 'cancelled';
      if (part.pauseBefore) {
        await new Promise<void>(resolve => {
          const timer = setTimeout(() => { this.stopCurrent = null; resolve(); }, part.pauseBefore);
          this.stopCurrent = () => { clearTimeout(timer); resolve(); };
        });
        if (generation !== this.generation) return 'cancelled';
      }
      let clip: Response | undefined;
      if (part.publicAudioUrl && 'caches' in globalThis) {
        const url = new URL(part.publicAudioUrl, location.href);
        if (url.origin !== location.origin) throw new Error('Audio must be same-origin');
        clip = await caches.match(url.href, { cacheName: KNOWLEDGE_CACHE });
      }
      if (generation !== this.generation) return 'cancelled';
      if (clip) {
        const blob = await clip.blob();
        if (generation !== this.generation) return 'cancelled';
        const audio = new Audio();
        const blobUrl = URL.createObjectURL(blob);
        try {
          audio.src = blobUrl;
          this.audio = audio;
          onPart?.(part);
          await this.waitForEnd(generation, (end, fail) => {
            audio.onended = end;
            audio.onerror = () => fail(new Error('Cached audio playback failed'));
            void audio.play().catch(fail);
          });
        } finally { URL.revokeObjectURL(blobUrl); if (this.audio === audio) this.audio = null; }
      } else {
        if (voices.length === 0 && !this.waitedForVoices && 'speechSynthesis' in globalThis) {
          await this.waitForVoices(generation);
          if (generation !== this.generation) return 'cancelled';
          voices = speechSynthesis.getVoices();
        }
        const voice = voices.find(candidate => candidate.localService && candidate.lang.split(/[-_]/)[0].toLowerCase() === language);
        if (!voice) return 'offline-voice-unavailable';
        onPart?.(part);
        await this.waitForEnd(generation, (end, fail) => {
          const utterance = new SpeechSynthesisUtterance(part.text);
          utterance.voice = voice;
          utterance.lang = voice.lang;
          utterance.rate = 0.9;
          utterance.pitch = 1;
          utterance.onend = end;
          utterance.onerror = event => fail(new Error(`Local speech failed: ${event.error}`));
          speechSynthesis.speak(utterance);
        });
      }
    }
    return generation === this.generation ? 'finished' : 'cancelled';
    } finally { onPart?.(null); }
  }
}
