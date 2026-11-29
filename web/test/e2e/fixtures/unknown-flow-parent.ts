import '../../../src/styles.css';
import { addUnknownReview } from '../../../src/reader/unknown-view';
import { prepareUnknownReview } from '../../../src/reader/unknown';
import { READER_LANGUAGES } from '../../../src/reader';
import type { ReaderLanguage } from '../../../src/reader';
import { requestUnknownExplanation } from '../../../src/unknown/channel';
import { installLocalVoiceFixture } from '../local-voice';

interface FlowFixture {
  spoken: string[];
  listening: boolean;
  recognitionLanguage: string;
  localRecognition: boolean;
  requests: number;
  settled: number;
  stopped: number;
  current: boolean;
  completePrompt(): void;
  answer(word: string): void;
  invalidate(): void;
}
declare global { interface Window { unknownFlow: FlowFixture } }

const language = document.querySelector<HTMLMetaElement>('meta[name="flow-language"]')!.content as ReaderLanguage;
if (!READER_LANGUAGES.includes(language)) throw new Error('Invalid fixture language');
const childOrigin = document.querySelector<HTMLMetaElement>('meta[name="child-origin"]')!.content;
const enabled = document.querySelector<HTMLMetaElement>('meta[name="flow-enabled"]')!.content === 'true';
const pending = document.querySelector<HTMLMetaElement>('meta[name="flow-pending"]')!.content === 'true';
const controller = new AbortController();
let utterance: SpeechSynthesisUtterance | undefined;
let recognition: FixtureRecognition | undefined;
const state: FlowFixture = {
  spoken: [], listening: false, recognitionLanguage: '', localRecognition: false,
  requests: 0, settled: 0, stopped: 0, current: true,
  completePrompt() { if (!utterance) throw new Error('No prompt'); utterance.dispatchEvent(new Event('end')); },
  answer(word) {
    if (!recognition || !state.listening) throw new Error('Not listening');
    recognition.onresult?.({ results: [Object.assign([{ transcript: word, confidence: 0.99 }], { isFinal: true })] });
  },
  invalidate() { state.current = false; controller.abort(); },
};
window.unknownFlow = state;
installLocalVoiceFixture();
speechSynthesis.speak = current => { utterance = current; state.spoken.push(current.text); };
speechSynthesis.cancel = () => { state.listening = false; };
class FixtureRecognition {
  static async available() { return 'available'; }
  processLocally = false;
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 3;
  onresult: ((event: unknown) => void) | null = null;
  onerror: (() => void) | null = null;
  onend: (() => void) | null = null;
  constructor() { recognition = this; }
  start() { state.listening = true; state.recognitionLanguage = this.lang; state.localRecognition = this.processLocally; }
  abort() { state.listening = false; }
}
Reflect.set(window, 'SpeechRecognition', FixtureRecognition);
const review = prepareUnknownReview(pending ? 'Notice 19.75 Virelcanary' : 'Another notice 19.75 Virelcanary', {}, language)!;
addUnknownReview(document.querySelector<HTMLElement>('footer')!, review, {
  release: enabled ? { parentOrigin: location.origin, companionUrl: childOrigin + '/' } : null,
  signal: controller.signal,
  isCurrent: () => state.current,
  stopPlayback: () => { state.stopped++; },
  request: async (...args: Parameters<typeof requestUnknownExplanation>) => {
    state.requests++;
    try { return await requestUnknownExplanation(...args); }
    finally { state.settled++; }
  },
});
