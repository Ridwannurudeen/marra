import type { Fields, Slot } from "./typing.js";
import type { Kind, Reading } from "./reading.js";
import { reject } from "./errors.js";
import { otpPolicy } from "./policy.js";
import type { IntakeSignals } from "./policy.js";

/** The fee amount goes between the two sentences. Only a reviewed entry may be spoken. */
export const FEE_MODE_UNCONFIRMED = {
  en: { charged: "A fee was charged.", treatment: "Whether it was added to the amount or included in it is not confirmed.", reviewed: true },
  ha: { charged: "An caje kuɗin hidima.", treatment: "Ba a tabbatar ko an ƙara shi ko an haɗa shi cikin adadin ba.", reviewed: false }, // needs native check
  sw: { charged: "Ada imetozwa.", treatment: "Haijathibitishwa kama iliongezwa au ilijumuishwa.", reviewed: false }, // needs native check
  hi: { charged: "शुल्क लिया गया है।", treatment: "इसकी पुष्टि नहीं हुई है कि इसे अलग से जोड़ा गया था या राशि में शामिल किया गया था।", reviewed: false }, // needs native check
  fr: { charged: "Des frais ont été prélevés.", treatment: "Il n’est pas confirmé s’ils ont été ajoutés au montant ou inclus dans celui-ci.", reviewed: false }, // needs native check
} as const;

export interface SpeechEvent { phrase: string; slot?: Slot; value?: string }
export interface SpeechInput {
  kind: Kind | "unknown";
  fields: Fields;
  verified: boolean;
  sender?: string;
  action: "arrival" | "replay" | "balance-tap" | "at-ear" | "accessibility";
  atEarVerified?: boolean;
  offlineNameVoice?: boolean;
  otpSignal?: boolean;
  uncertainCode?: boolean;
  redacted?: boolean;
  balanceMismatch?: boolean;
  tariffApplicable?: boolean;
  reading?: Pick<Reading, "steps"> & Partial<Pick<Reading, "feeMode">>;
  allowedOptionalPhrases?: readonly string[];
}

export function speechEvents(input: SpeechInput): SpeechEvent[] {
  const events: SpeechEvent[] = [];
  const sender = (): void => {
    if (input.sender) events.push({ phrase: "sender", value: input.sender });
  };
  if (input.kind === "otp" || (input.otpSignal != null && input.otpSignal !== false) ||
      (input.uncertainCode != null && input.uncertainCode !== false)) {
    sender();
    events.push({ phrase: "secret-code", value: "Secret code. Tell no one." });
    return events;
  }
  if (input.redacted != null && input.redacted !== false) return [{ phrase: "private-message" }];
  if (!input.verified) return [{ phrase: "unknown-sender" }, { phrase: "private-message" }];
  if (input.kind === "loan_due" || input.kind === "unknown") return [{ phrase: "private-message" }];
  if (input.balanceMismatch) events.push({ phrase: "balance-mismatch", value: "The balance does not follow from the previous alert." });
  sender();
  if (input.kind === "token") return [...events, { phrase: "token-private" }];
  if (input.kind === "failed") return [...events, { phrase: "failed" }];
  const primary = input.kind === "debit" ? "money-left" : input.kind === "credit" ? "money-in" : input.kind === "fee" ? "fee-charged" : "reversal";
  const primarySlot = input.kind === "fee" ? "fee" : "amount";
  const primaryValue = input.fields[primarySlot];
  if (primaryValue === null) return [...events, { phrase: "private-message" }];
  events.push({ phrase: primary, slot: primarySlot, value: primaryValue });
  const optional = (phrase: string): boolean => input.allowedOptionalPhrases === undefined || input.allowedOptionalPhrases.includes(phrase);
  const steps = input.reading?.steps;
  const hasStep = (phrase: string): boolean => steps === undefined || steps.some(step => step.phrase === phrase);
  if (input.fields.counterparty !== null && hasStep("party-private") && optional("party-private")) {
    events.push(input.offlineNameVoice
      ? { phrase: "party-private", slot: "counterparty", value: input.fields.counterparty }
      : { phrase: "other-party", value: "the other party" });
  }
  if (input.kind !== "fee" && input.fields.fee !== null) {
    if (input.reading?.feeMode === "unknown") events.push({ phrase: "fee-mode-unconfirmed", slot: "fee", value: input.fields.fee });
    else if (hasStep("fee-charged") && optional("fee-charged")) events.push({ phrase: "fee-charged", slot: "fee", value: input.fields.fee });
  }
  if (input.tariffApplicable && steps?.some(step => step.phrase === "tariff-note") && optional("tariff-note")) events.push({ phrase: "tariff-note" });
  const privateBalance = input.action === "balance-tap" || (input.action === "at-ear" && input.atEarVerified === true);
  if (privateBalance) {
    for (const [slot, phrase] of [["balance", "balance-private"], ["availableBalance", "available-private"]] as const) {
      if (input.fields[slot] !== null && hasStep(phrase) && optional(phrase)) events.push({ phrase, slot, value: input.fields[slot] });
    }
  }
  return events;
}

export function pastedSpeechEvents(input: IntakeSignals & { text: string; source: { kind: "paste" } }): SpeechEvent[] {
  if (input === null || typeof input !== "object" || Array.isArray(input)) reject("input");
  if (input.source === null || typeof input.source !== "object" || Array.isArray(input.source) || input.source.kind !== "paste") reject("source");
  let policy = otpPolicy({ otpSignal: input.otpSignal, uncertainCode: input.uncertainCode, redacted: input.redacted });
  if (policy.phraseId === "secret-code") return [{ phrase: "secret-code", value: "Secret code. Tell no one." }];
  if (policy.phraseId === "private-message") return [{ phrase: "private-message" }];
  if (typeof input.text !== "string") reject("input");
  policy = otpPolicy(input);
  if (policy.phraseId === "secret-code") return [{ phrase: "secret-code", value: "Secret code. Tell no one." }];
  return [{ phrase: "pasted-message", value: "This message was pasted. Its sender cannot be checked." }, { phrase: "private-message" }];
}
