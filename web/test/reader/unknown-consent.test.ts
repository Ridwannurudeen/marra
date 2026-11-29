import { afterEach, describe, expect, it, vi } from "vitest";
import { UnknownVoiceApproval } from "../../src/reader/unknown-consent";
import type { UnknownReview } from "../../src/reader/unknown";
import type { PlaybackResult } from "../../src/reader/speech";
import { locale } from "../../src/locales";
import type { ReaderLanguage } from "../../src/reader";

const review = (locale: ReaderLanguage = "en") =>
  Object.freeze({
    request: Object.freeze({
      version: "MARRA-UNKNOWN-1" as const,
      requestId: crypto.randomUUID(),
      shape: String("{CAPS} {NUM}"),
      locale,
    }),
    byteCount: 12,
  });

function fixture() {
  const page = new EventTarget();
  Object.assign(page, { visibilityState: "visible" });
  const window = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", window);
  const playback = {
    replay: vi.fn(async (): Promise<PlaybackResult> => "finished"),
    stop: vi.fn(),
  };
  const sessions: Recognition[] = [];
  class Recognition {
    static available = vi.fn(async () => "available");
    processLocally = false;
    lang = "";
    continuous = true;
    interimResults = true;
    maxAlternatives = 1;
    onresult: ((event: unknown) => void) | null = null;
    onerror: (() => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn();
    abort = vi.fn();
    constructor() {
      sessions.push(this);
    }
  }
  vi.stubGlobal("SpeechRecognition", Recognition);
  const approval = new UnknownVoiceApproval(playback);
  const result = (words = ["yes"], confidence = 0.9, final = true) => ({
    results: [
      Object.assign(
        words.map((transcript) => ({ transcript, confidence })),
        { isFinal: final },
      ),
    ],
  });
  return { page, window, playback, sessions, Recognition, approval, result };
}
const ranked = (
  alternatives: readonly (readonly [unknown, unknown])[],
  final = true,
) => ({
  results: [
    Object.assign(
      alternatives.map(([transcript, confidence]) => ({
        transcript,
        confidence,
      })),
      { isFinal: final },
    ),
  ],
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("unknown-alert local voice consent", () => {
  it.each([
    ["en", "en-US", "yes"],
    ["fr", "fr-FR", "oui"],
    ["ha", "ha-NG", "i"],
    ["sw", "sw-KE", "ndiyo"],
    ["hi", "hi-IN", "हाँ"],
  ] as const)(
    "uses the reviewed %s language for both local speech and the exact affirmative",
    async (language, tag, yes) => {
      const state = fixture();
      const answer = state.approval.approve(review(language));
      await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
      expect(state.playback.replay).toHaveBeenCalledWith(
        [{ text: locale(language).ui.unknownConsent }],
        language,
      );
      expect(locale(language).ui.unknownConsent.toLowerCase()).toContain(yes);
      expect(state.Recognition.available).toHaveBeenCalledWith({
        langs: [tag],
        processLocally: true,
      });
      expect(state.sessions[0]).toMatchObject({
        lang: tag,
        processLocally: true,
      });
      state.sessions[0].onresult?.(
        state.result([yes.toLocaleUpperCase(language)]),
      );
      expect(await answer).toBe(true);
    },
  );
  it.each(["fr", "ha", "sw", "hi"] as const)(
    "refuses English approval for a %s review",
    async (language) => {
      const state = fixture();
      const answer = state.approval.approve(review(language));
      await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
      state.sessions[0].onresult?.(state.result(["yes"]));
      expect(await answer).toBe(false);
    },
  );
  it.each([
    [
      "fr",
      [
        ["oui", 0.9],
        ["non", 0.2],
      ],
    ],
    [
      "fr",
      [
        ["oui", 0.9],
        ["n'importe", 0.2],
      ],
    ],
    [
      "hi",
      [
        ["हाँ", 0.9],
        ["नहीं", 0.2],
      ],
    ],
    [
      "sw",
      [
        ["ndiyo", 0.9],
        ["hapana", 0.1],
      ],
    ],
    [
      "ha",
      [
        ["i", 0.9],
        ["a'a", 0.1],
      ],
    ],
  ] as const)(
    "refuses a %s approval when a lower alternative is a negation",
    async (language, alternatives) => {
      const state = fixture();
      const answer = state.approval.approve(review(language));
      await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
      state.sessions[0].onresult?.(ranked(alternatives));
      expect(await answer).toBe(false);
    },
  );
  it("judges confidence on the top alternative only", async () => {
    const state = fixture();
    const answer = state.approval.approve(review());
    await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
    const event = state.result(["yes", "yes"]);
    event.results[0][1].confidence = 0.3;
    state.sessions[0].onresult?.(event);
    expect(await answer).toBe(true);
  });
  it.each([
    {
      alternatives: [
        ["yes", 0.96],
        ["yeah", 0.45],
      ],
      approved: true,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["no", 0.2],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["no", 0.95],
        ["yes", 0.2],
      ],
      approved: false,
    },
    { alternatives: [["yes", 0.79]], approved: false },
    { alternatives: [["Yes ", 0.9]], approved: true },
    { alternatives: [["yes", 1]], approved: true },
    {
      alternatives: [
        ["yes", 0.8],
        ["yes", 0.1],
        ["yep", 0.05],
      ],
      approved: true,
    },
    {
      alternatives: [
        ["yeah", 0.95],
        ["yes", 0.9],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["nope", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["NOT", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["don't", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["DON’T", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["do  not", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        [" Stop ", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["cancel", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["no thanks", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["yes, no.", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["not now", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["yes", 0.8],
        ["No", 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        ["nobody", 0.1],
      ],
      approved: true,
    },
    {
      alternatives: [
        ["yes", 0.9],
        [null, 0.1],
      ],
      approved: false,
    },
    {
      alternatives: [
        ["yes", 0.9],
        [7, 0.1],
      ],
      approved: false,
    },
    { alternatives: [["yes", null]], approved: false },
    { alternatives: [["yes", Infinity]], approved: false },
    {
      alternatives: [
        ["yes", 0.9],
        ["yes", 0.9],
        ["yes", 0.9],
        ["yes", 0.9],
      ],
      approved: false,
    },
  ] as const)(
    "accepts only a confident top yes with no negation in $alternatives",
    async ({ alternatives, approved }) => {
      const state = fixture();
      const answer = state.approval.approve(review());
      await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
      state.sessions[0].onresult?.(ranked(alternatives));
      expect(await answer).toBe(approved);
    },
  );
  it("leaves a non-final result undecided until a final answer arrives", async () => {
    const state = fixture();
    const answer = state.approval.approve(review());
    await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
    let settled = false;
    void answer.then(() => {
      settled = true;
    });
    state.sessions[0].onresult?.(ranked([["yes", 0.99]], false));
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);
    expect(state.sessions[0].abort).not.toHaveBeenCalled();
    state.sessions[0].onresult?.(
      ranked([
        ["yes", 0.96],
        ["yeah", 0.45],
      ]),
    );
    expect(await answer).toBe(true);
  });
  it("refuses more than one result even when each says yes", async () => {
    const state = fixture();
    const answer = state.approval.approve(review());
    await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
    const one = ranked([["yes", 0.9]]).results[0];
    state.sessions[0].onresult?.({ results: [one, one] });
    expect(await answer).toBe(false);
  });
  it("speaks before starting an explicitly local recognizer, then accepts a confident final yes", async () => {
    const state = fixture();
    const answer = state.approval.approve(review());
    await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
    expect(state.playback.replay).toHaveBeenCalledOnce();
    expect(state.Recognition.available).toHaveBeenCalledWith({
      langs: ["en-US"],
      processLocally: true,
    });
    const recognizer = state.sessions[0];
    expect(recognizer.processLocally).toBe(true);
    expect(recognizer.lang).toBe("en-US");
    expect(recognizer.interimResults).toBe(false);
    recognizer.onresult?.(state.result([" YES ", "yes"]));
    expect(await answer).toBe(true);
    expect(recognizer.abort).toHaveBeenCalledOnce();
  });
  it.each(["cancelled", "offline-voice-unavailable"] as const)(
    "never listens after %s playback",
    async (outcome) => {
      const state = fixture();
      state.playback.replay.mockResolvedValue(outcome);
      expect(await state.approval.approve(review())).toBe(false);
      expect(state.Recognition.available).not.toHaveBeenCalled();
      expect(state.sessions).toHaveLength(0);
    },
  );
  it.each(["downloadable", "downloading", "unavailable"])(
    "does not start or install a %s language pack",
    async (availability) => {
      const state = fixture();
      state.Recognition.available.mockResolvedValue(availability);
      expect(await state.approval.approve(review())).toBe(false);
      expect(state.sessions).toHaveLength(0);
    },
  );
  it.each([
    { words: ["no"], confidence: 0.99 },
    { words: ["yes", "no"], confidence: 0.99 },
    { words: ["yes please"], confidence: 0.99 },
    { words: [], confidence: 0.99 },
    { words: ["yes"], confidence: 0.79 },
    { words: ["yes"], confidence: NaN },
    { words: ["yes"], confidence: 1.01 },
  ])(
    "rejects uncertain or non-exact results %j",
    async ({ words, confidence }) => {
      const state = fixture();
      const answer = state.approval.approve(review());
      await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
      state.sessions[0].onresult?.(state.result(words, confidence));
      expect(await answer).toBe(false);
    },
  );
  it("ignores interim results and refuses an end without final consent", async () => {
    const state = fixture();
    const answer = state.approval.approve(review());
    await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
    state.sessions[0].onresult?.(state.result(["yes"], 0.99, false));
    state.sessions[0].onend?.();
    expect(await answer).toBe(false);
  });
  it("refuses browsers that only expose remote recognition", async () => {
    const state = fixture();
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", state.Recognition);
    expect(await state.approval.approve(review())).toBe(false);
    expect(state.sessions).toHaveLength(0);
  });
  it("requires native local-processing support before assigning the flag", async () => {
    const state = fixture();
    vi.stubGlobal(
      "SpeechRecognition",
      class extends state.Recognition {
        constructor() {
          super();
          Reflect.deleteProperty(this, "processLocally");
        }
      },
    );
    expect(await state.approval.approve(review())).toBe(false);
    expect(state.sessions[0].start).not.toHaveBeenCalled();
  });
  it.each(["visibilitychange", "pagehide", "abort"])(
    "refuses and cleans up on %s, ignoring a late yes",
    async (reason) => {
      const state = fixture();
      const controller = new AbortController();
      const answer = state.approval.approve(review(), controller.signal);
      await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
      const late = state.sessions[0].onresult;
      if (reason === "abort") controller.abort();
      else if (reason === "pagehide")
        state.window.dispatchEvent(new Event(reason));
      else {
        Object.assign(state.page, { visibilityState: "hidden" });
        state.page.dispatchEvent(new Event(reason));
      }
      late?.(state.result());
      expect(await answer).toBe(false);
      expect(state.sessions[0].abort).toHaveBeenCalledOnce();
    },
  );
  it("times out a stalled availability check without starting later", async () => {
    vi.useFakeTimers();
    const state = fixture();
    let available!: (value: string) => void;
    state.Recognition.available.mockImplementation(
      () =>
        new Promise((resolve) => {
          available = resolve;
        }),
    );
    const answer = state.approval.approve(review());
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await answer).toBe(false);
    available("available");
    await Promise.resolve();
    expect(state.sessions).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("does not overlap approval attempts or accept a changed preview", async () => {
    const state = fixture();
    const first = state.approval.approve(review());
    await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
    expect(await state.approval.approve(review())).toBe(false);
    state.sessions[0].onend?.();
    expect(await first).toBe(false);
    const mutable = { ...review(), request: { ...review().request } };
    state.playback.replay.mockImplementation(async () => {
      mutable.request.shape = "{WORD} {NUM}";
      return "finished";
    });
    expect(await state.approval.approve(mutable as UnknownReview)).toBe(false);
    expect(state.sessions).toHaveLength(1);
  });
  it.each(["hidden", "aborted"])(
    "refuses an already %s page or request before speaking",
    async (reason) => {
      const state = fixture();
      const controller = new AbortController();
      if (reason === "hidden")
        Object.assign(state.page, { visibilityState: "hidden" });
      else controller.abort();
      expect(await state.approval.approve(review(), controller.signal)).toBe(
        false,
      );
      expect(state.playback.replay).not.toHaveBeenCalled();
      expect(state.Recognition.available).not.toHaveBeenCalled();
    },
  );
  it("does not start a recognizer after cancellation while the prompt was speaking", async () => {
    const state = fixture();
    const controller = new AbortController();
    let finish!: (outcome: PlaybackResult) => void;
    state.playback.replay.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const answer = state.approval.approve(review(), controller.signal);
    controller.abort();
    finish("finished");
    expect(await answer).toBe(false);
    expect(state.Recognition.available).not.toHaveBeenCalled();
    expect(state.playback.stop).toHaveBeenCalledOnce();
  });
  it.each(["availability", "start", "recognition"])(
    "refuses %s errors and permits a fresh attempt",
    async (failure) => {
      const state = fixture();
      if (failure === "availability")
        state.Recognition.available.mockRejectedValueOnce(
          new Error("Unavailable"),
        );
      if (failure === "start")
        vi.stubGlobal(
          "SpeechRecognition",
          class extends state.Recognition {
            start = vi.fn(() => {
              throw new Error("Permission denied");
            });
          },
        );
      const first = state.approval.approve(review());
      if (failure === "recognition") {
        await vi.waitFor(() => expect(state.sessions).toHaveLength(1));
        state.sessions[0].onerror?.();
      }
      expect(await first).toBe(false);
      vi.stubGlobal("SpeechRecognition", state.Recognition);
      const count = state.sessions.length;
      const retry = state.approval.approve(review());
      await vi.waitFor(() => expect(state.sessions).toHaveLength(count + 1));
      state.sessions[count].onresult?.(state.result(["yes"], 0.8));
      expect(await retry).toBe(true);
    },
  );
  it("times out listening and removes every pending timer", async () => {
    vi.useFakeTimers();
    const state = fixture();
    const answer = state.approval.approve(review());
    await vi.advanceTimersByTimeAsync(0);
    expect(state.sessions).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await answer).toBe(false);
    expect(state.sessions[0].abort).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
