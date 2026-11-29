import { reject } from "./errors.js";
import { isOtp } from "./lexicon.js";
import { unknownShape } from "./privacy.js";
import type { LiteralFrameProof } from "./privacy.js";
import { normalize, utf8 } from "./unicode.js";

export interface IntakeSignals {
  otpSignal?: boolean;
  uncertainCode?: boolean;
  redacted?: boolean;
}

export interface IntakePolicy {
  teaching: boolean;
  hash: boolean;
  commit: boolean;
  cacheValue: boolean;
  cloudValue: false;
  audioValue: false;
  phraseId: "secret-code" | "private-message" | null;
  text: string | null;
}

export function otpPolicy(input: IntakeSignals & { text?: string | null }): IntakePolicy {
  const redacted = input.redacted != null && input.redacted !== false;
  const secret = (input.otpSignal != null && input.otpSignal !== false) ||
    (input.uncertainCode != null && input.uncertainCode !== false) ||
    (!redacted && typeof input.text === "string" && isOtp(normalize(input.text)));
  const blocked = secret || redacted;
  return { teaching: !blocked, hash: !blocked, commit: !blocked, cacheValue: !blocked,
    cloudValue: false, audioValue: false, phraseId: secret ? "secret-code" : blocked ? "private-message" : null,
    text: secret ? "Secret code. Tell no one." : null };
}

export interface InferenceGuardInput {
  job: "teach" | "unknown-shape";
  platform?: "web" | "android";
  languageModelPresent?: boolean;
  availability?: string;
  consent?: boolean;
  shape?: string;
}
export interface InferencePlan {
  calls: 0 | 1;
  acceptsInput?: boolean;
  throws?: boolean;
  payload: Uint8Array | null;
  trusted: false;
}

export function guardInference(input: InferenceGuardInput): InferencePlan {
  if (input.job === "teach") {
    const available = input.availability === "available" &&
      (input.platform === "android" || (input.platform === "web" && input.languageModelPresent === true));
    return { calls: 0, acceptsInput: available, throws: !available && input.platform === "android", payload: null, trusted: false };
  }
  if (input.consent !== true) return { calls: 0, payload: null, trusted: false };
  if (typeof input.shape !== "string" || input.shape.length === 0 || normalize(input.shape) !== input.shape ||
      input.shape.split(" ").some(token => !["{CAPS}", "{WORD}", "{NUM}"].includes(token))) reject("shape");
  return { calls: 1, payload: utf8(input.shape), trusted: false };
}

export function planUnknownRequest(input: string | Uint8Array, consent: boolean, proof?: LiteralFrameProof, intake: IntakeSignals = {}): InferencePlan {
  if (consent !== true || otpPolicy(intake).teaching === false) return { calls: 0, payload: null, trusted: false };
  const text = normalize(input);
  if (otpPolicy({ ...intake, text }).phraseId === "secret-code") return { calls: 0, payload: null, trusted: false };
  return { calls: 1, payload: utf8(unknownShape(text, proof)), trusted: false };
}

export function unknownSpeech(input: { independentNonOtpEvidence: boolean; otpSignal?: boolean; uncertainCode?: boolean }): {
  numericBlankSpeech: boolean; verified: false; privateDisplay: true; genericExplanation: boolean;
} {
  const numericBlankSpeech = input.independentNonOtpEvidence === true &&
    (input.otpSignal == null || input.otpSignal === false) && (input.uncertainCode == null || input.uncertainCode === false);
  return { numericBlankSpeech, verified: false, privateDisplay: true, genericExplanation: !numericBlankSpeech };
}

export function auditOutbound(payloads: Readonly<Record<string, readonly unknown[]>>, canaries: readonly string[]): {
  ok: boolean; leaks: string[]; bytes: Record<string, number>;
} {
  const bytes: Record<string, number> = {};
  const leaks = new Set<string>();
  for (const [channel, messages] of Object.entries(payloads)) {
    bytes[channel] = 0;
    for (const message of messages) {
      const serialized = JSON.stringify(message);
      if (serialized === undefined) reject("payload");
      bytes[channel] += utf8(serialized).length;
      for (const canary of canaries) {
        if (canary.length === 0) reject("canary");
        if (serialized.includes(canary)) leaks.add(canary);
      }
    }
  }
  return { ok: leaks.size === 0, leaks: [...leaks], bytes };
}
