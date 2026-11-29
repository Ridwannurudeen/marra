export function installLocalVoiceFixture(): void {
  const NativeUtterance = window.SpeechSynthesisUtterance;
  class FixtureUtterance extends NativeUtterance {
    constructor(text?: string) {
      super(text);
      Object.defineProperty(this, 'voice', { value: null, writable: true });
    }
  }
  Reflect.set(window, 'SpeechSynthesisUtterance', FixtureUtterance);
  speechSynthesis.getVoices = () => ['en-NG', 'ha-NG', 'sw-KE', 'hi-IN', 'fr-SN']
    .map(lang => ({ localService: true, lang } as SpeechSynthesisVoice));
  speechSynthesis.speak = utterance => queueMicrotask(() => utterance.dispatchEvent(new Event('end')));
}
