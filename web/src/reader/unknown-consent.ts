import { OfflinePlayback } from "./speech";
import type { UnknownReview } from "./unknown";
import type { ReaderLanguage } from "./index";
import { locale } from "../locales";

export const UNKNOWN_CONSENT_PROMPT = locale("en").ui.unknownConsent;
const recognitionTags: Record<ReaderLanguage, string> = {
  en: "en-US",
  fr: "fr-FR",
  ha: "ha-NG",
  sw: "sw-KE",
  hi: "hi-IN",
};

interface LocalRecognition {
  processLocally: boolean;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: unknown) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
interface LocalRecognitionConstructor {
  new (): LocalRecognition;
  available(options: {
    langs: string[];
    processLocally: true;
  }): Promise<string>;
}

const ENGLISH_NEGATIONS: readonly string[] = [
  "no",
  "nope",
  "nah",
  "not",
  "don't",
  "stop",
  "cancel",
];
// ha, sw and hi lists need native review.
const NEGATIONS: Record<ReaderLanguage, ReadonlySet<string>> = {
  en: new Set(ENGLISH_NEGATIONS),
  fr: new Set([
    ...ENGLISH_NEGATIONS,
    "non",
    "pas",
    "ne",
    "arrête",
    "arrete",
    "annule",
    "annuler",
  ]),
  ha: new Set([...ENGLISH_NEGATIONS, "a'a", "babu", "kar", "ba"]),
  sw: new Set([...ENGLISH_NEGATIONS, "hapana", "la", "acha", "si"]),
  hi: new Set([
    ...ENGLISH_NEGATIONS,
    "नहीं",
    "नही",
    "ना",
    "मत",
    "रुको",
    "रद्द",
    "nahin",
    "nahi",
  ]),
};
const NEGATION_PREFIXES: Partial<Record<ReaderLanguage, string>> = {
  fr: "n'",
  sw: "usi",
};

function isNegation(word: string, language: ReaderLanguage): boolean {
  const prefix = NEGATION_PREFIXES[language];
  return (
    NEGATIONS[language].has(word) ||
    (prefix !== undefined && word.startsWith(prefix))
  );
}

function explicitApproval(
  event: unknown,
  language: ReaderLanguage,
  affirmative: string,
): boolean | null {
  if (typeof event !== "object" || event === null || !("results" in event))
    return false;
  const results = event.results as {
    length?: unknown;
    [index: number]: unknown;
  } | null;
  if (!results || results.length !== 1) return false;
  const result = results[0] as
    | { isFinal?: unknown; length?: unknown; [index: number]: unknown }
    | undefined;
  if (result?.isFinal === false) return null;
  if (
    !result ||
    result.isFinal !== true ||
    typeof result.length !== "number" ||
    !Number.isInteger(result.length) ||
    result.length < 1 ||
    result.length > 3
  )
    return false;
  const transcripts: string[] = [];
  for (let index = 0; index < result.length; index++) {
    const alternative = result[index] as { transcript?: unknown } | undefined;
    if (typeof alternative?.transcript !== "string") return false;
    const transcript = alternative.transcript
      .trim()
      .toLocaleLowerCase(language)
      .normalize("NFC");
    if (
      transcript
        .replaceAll("\u2019", "'")
        .split(/[^\p{L}\p{M}\p{N}']+/u)
        .some((word) => isNegation(word.replace(/^'+|'+$/g, ""), language))
    )
      return false;
    transcripts.push(transcript);
  }
  const top = result[0] as { confidence?: unknown };
  return (
    transcripts[0] === affirmative &&
    typeof top.confidence === "number" &&
    Number.isFinite(top.confidence) &&
    top.confidence >= 0.8 &&
    top.confidence <= 1
  );
}

function listenLocally(
  signal: AbortSignal,
  language: ReaderLanguage,
  affirmative: string,
): Promise<boolean> {
  const Recognition = (
    globalThis as typeof globalThis & {
      SpeechRecognition?: LocalRecognitionConstructor;
    }
  ).SpeechRecognition;
  if (
    !Recognition ||
    typeof Recognition.available !== "function" ||
    signal.aborted
  )
    return Promise.resolve(false);
  return new Promise((resolve) => {
    const tag = recognitionTags[language];
    const deadline = performance.now() + 15_000;
    let settled = false;
    let recognition: LocalRecognition | undefined;
    const finish = (approved: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      if (recognition) {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        try {
          recognition.abort();
        } catch {
          approved = false;
        }
      }
      resolve(approved && !signal.aborted && performance.now() < deadline);
    };
    const cancel = (): void => finish(false);
    const timer = setTimeout(cancel, 15_000);
    signal.addEventListener("abort", cancel, { once: true });
    void (async () => {
      try {
        const available = await Recognition.available({
          langs: [tag],
          processLocally: true,
        });
        if (settled) return;
        if (
          available !== "available" ||
          signal.aborted ||
          performance.now() >= deadline
        ) {
          finish(false);
          return;
        }
        recognition = new Recognition();
        if (!("processLocally" in recognition)) {
          finish(false);
          return;
        }
        recognition.processLocally = true;
        if (recognition.processLocally !== true) {
          finish(false);
          return;
        }
        recognition.lang = tag;
        if (recognition.lang !== tag) {
          finish(false);
          return;
        }
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 3;
        recognition.onresult = (event) => {
          const approved = explicitApproval(event, language, affirmative);
          if (approved !== null)
            finish(
              approved &&
                recognition?.processLocally === true &&
                recognition.lang === tag,
            );
        };
        recognition.onerror = cancel;
        recognition.onend = cancel;
        recognition.start();
      } catch {
        finish(false);
      }
    })();
  });
}

export class UnknownVoiceApproval {
  private busy = false;
  constructor(
    private readonly playback: Pick<
      OfflinePlayback,
      "replay" | "stop"
    > = new OfflinePlayback(),
  ) {}

  async approve(review: UnknownReview, signal?: AbortSignal): Promise<boolean> {
    if (this.busy || signal?.aborted || document.visibilityState !== "visible")
      return false;
    this.busy = true;
    const request = JSON.stringify(review.request);
    const controller = new AbortController();
    const cancel = (): void => {
      controller.abort();
      this.playback.stop();
    };
    const visibility = (): void => {
      if (document.visibilityState !== "visible") cancel();
    };
    signal?.addEventListener("abort", cancel, { once: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", cancel, { once: true });
    try {
      const language = review.request.locale;
      const ui = locale(language).ui;
      const spoken = await this.playback.replay(
        [{ text: ui.unknownConsent }],
        language,
      );
      if (
        spoken !== "finished" ||
        controller.signal.aborted ||
        JSON.stringify(review.request) !== request ||
        document.visibilityState !== "visible"
      )
        return false;
      const approved = await listenLocally(
        controller.signal,
        language,
        ui.unknownYes,
      );
      return (
        approved &&
        !controller.signal.aborted &&
        JSON.stringify(review.request) === request &&
        document.visibilityState === "visible"
      );
    } catch {
      return false;
    } finally {
      signal?.removeEventListener("abort", cancel);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", cancel);
      this.busy = false;
    }
  }
}
