import { admit, serialize } from "./canonical.js";
import { skeletonHash, typingDigest } from "./digests.js";
import { assertKindEvidence, assertSemanticEvidence } from "./engine.js";
import { reject } from "./errors.js";
import { otpPolicy } from "./policy.js";
import type { IntakeSignals } from "./policy.js";
import type { Step } from "./reading.js";
import { scan } from "./scanner.js";
import { speechEvents } from "./speech.js";
import type { SpeechEvent } from "./speech.js";
import { validateTyping } from "./typing.js";
import type { Fields, TypingPlan } from "./typing.js";
import { normalize } from "./unicode.js";

export type PracticeKind = "debit" | "credit";
export interface PracticeTemplate {
  practice: true;
  observedSource: false;
  bankName: "Kite Practice Bank";
  kind: PracticeKind;
  anchors: string[];
  canonical: string;
  hash: string;
  typing: TypingPlan;
  typingDigest: string;
  steps: Step[];
}

export async function preparePractice(kind: PracticeKind): Promise<PracticeTemplate> {
  if (kind !== "debit" && kind !== "credit") reject("practice");
  const anchors = [`Kite Practice Bank ${kind} `, kind === "debit" ? " to " : " from ", " balance ", " end"];
  const typing: TypingPlan = { version: "TYPING-A", direction: kind, moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"] };
  admit(anchors);
  validateTyping(typing, anchors.length - 1);
  assertSemanticEvidence(anchors, kind);
  assertKindEvidence(anchors, kind, typing);
  return { practice: true, observedSource: false, bankName: "Kite Practice Bank", kind,
    anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors), typing,
    typingDigest: await typingDigest(typing), steps: [
      { phrase: kind === "debit" ? "money-left" : "money-in", slot: "amount" },
      { phrase: "party-private", slot: "counterparty" }, { phrase: "balance-private", slot: "balance" },
    ] };
}

export async function readPractice(kind: PracticeKind, text: string | Uint8Array, intake: IntakeSignals = {}): Promise<{
  practice: true; observedSource: false; hash: string; captures: string[]; fields: Fields; events: SpeechEvent[];
}> {
  if (intake === null || typeof intake !== "object" || Array.isArray(intake)) reject("input");
  if (!otpPolicy(intake).teaching) reject("otp");
  if (typeof text !== "string" && !(text instanceof Uint8Array)) reject("input");
  const normalized = normalize(text);
  if (!otpPolicy({ ...intake, text: normalized }).teaching) reject("otp");
  const template = await preparePractice(kind);
  const result = scan(template.anchors, normalized, template.typing);
  const fields = result.fields!;
  const events = speechEvents({ kind, fields, verified: true, sender: template.bankName,
    action: "arrival", offlineNameVoice: false, reading: { steps: template.steps } });
  return { practice: true, observedSource: false, hash: template.hash, captures: result.captures, fields, events };
}
