import assert from "node:assert/strict";
import test from "node:test";
import { validateReading } from "../src/reading.js";
import type { Reading, ReadingContext } from "../src/reading.js";
import type { TypingPlan } from "../src/typing.js";
import { emptyFields } from "../src/typing.js";
import { otpPolicy, planUnknownRequest, unknownSpeech } from "../src/policy.js";
import type { IntakeSignals } from "../src/policy.js";
import { speechEvents } from "../src/speech.js";
import type { SpeechInput } from "../src/speech.js";
import { checkBalance } from "../src/balance.js";
import type { BalanceInput } from "../src/balance.js";
import { prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";

const plan: TypingPlan = { version: "TYPING-A", moneyProfile: "NGN_DOT", direction: "debit", slots: ["amount"] };
const reading: Reading = {
  version: "READING-A", hash: "A".repeat(64), typingDigest: "B".repeat(64),
  promptVersion: "explain-a", phrasebookVersion: "PHRASEBOOK-A", modelKey: "test-model",
  modelVersion: "test-version", temperature: 0, kind: "debit", effect: "debit", feeMode: "none",
  steps: [{ phrase: "money-left", slot: "amount" }, { phrase: "tariff-note", slot: "none" }],
  tariffId: "public-tariff", tariffPage: 1,
};
const context: ReadingContext = {
  model: { key: "test-model", modelVersion: "test-version", enabled: true, temperatureZeroVerified: true, requestedTemperature: 0 },
  tariff: { id: "public-tariff", enabled: true, pageCount: 2000, senderKeys: [] },
};

test("tariff catalog requires a boolean enabled and integer pageCount within 1–2000", () => {
  validateReading({ ...reading, tariffPage: 2000 }, plan, context);
  for (const pageCount of [undefined, null, "2000", 0, 1.5, 2001, 1e21, Infinity]) {
    const malformed = { ...context, tariff: { ...context.tariff, pageCount } } as unknown as ReadingContext;
    assert.throws(() => validateReading(reading, plan, malformed), { stage: "reading" });
  }
  for (const enabled of [undefined, null, false, 1, "yes", {}, []]) {
    const malformed = { ...context, tariff: { ...context.tariff, enabled } } as unknown as ReadingContext;
    assert.throws(() => validateReading(reading, plan, malformed), { stage: "reading" });
  }
  assert.throws(() => validateReading({ ...reading, tariffPage: 2001 }, plan, context), { stage: "reading" });
});

test("reading model requires literal enabled and temperature-zero verification", () => {
  for (const key of ["enabled", "temperatureZeroVerified"]) {
    for (const value of [1, "yes", {}, [], 0, ""]) {
      const malformed = { ...context, model: { ...context.model, [key]: value } } as unknown as ReadingContext;
      assert.throws(() => validateReading(reading, plan, malformed), { stage: "reading" });
    }
  }
});

test("malformed intake flags block OTP policy and cloud shape requests", () => {
  for (const value of [1, "yes", {}, [], 0, ""]) {
    for (const key of ["otpSignal", "uncertainCode", "redacted"]) {
      const intake = { [key]: value } as IntakeSignals;
      assert.equal(otpPolicy(intake).teaching, false, `${key}=${JSON.stringify(value)}`);
      assert.equal(planUnknownRequest("Invented alert 10", true, undefined, intake).calls, 0);
    }
  }
  for (const value of [undefined, null, false]) {
    for (const key of ["otpSignal", "uncertainCode", "redacted"]) assert.equal(otpPolicy({ [key]: value } as IntakeSignals).teaching, true);
  }
});

test("malformed intake flags block known and unknown amount speech", () => {
  for (const value of [1, "yes", {}, [], 0, ""]) {
    for (const key of ["otpSignal", "uncertainCode", "redacted"]) {
      const input = { kind: "debit", verified: true, action: "balance-tap", fields: { ...emptyFields("debit"), amount: "1000", balance: "9000" }, [key]: value } as SpeechInput;
      assert.equal(speechEvents(input).some(event => event.slot !== undefined), false, `${key}=${JSON.stringify(value)}`);
    }
    for (const key of ["otpSignal", "uncertainCode"]) {
      assert.equal(unknownSpeech({ independentNonOtpEvidence: true, [key]: value }).numericBlankSpeech, false);
    }
  }
});

test("malformed pending flags prevent balance comparisons", () => {
  const input: BalanceInput = { previous: "11000", kind: "debit", effect: "debit", feeMode: "none", amount: "1000", fee: null, balance: "10000", knownSource: true };
  for (const pending of [1, "yes", {}, [], 0, ""]) assert.equal(checkBalance({ ...input, pending } as BalanceInput).comparison, "none");
  for (const pending of [undefined, null, false]) assert.equal(checkBalance({ ...input, pending } as BalanceInput).comparison, "follows");
});

test("malformed teaching samples reject at input", async () => {
  const input = {
    source: { kind: "app", package: "com.public.bank" },
    context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
  };
  for (const sample of [null, 1, "bad", [], {}, { text: null }, { text: "Public debit" }, { text: "Public debit", extraction: null }, { text: "Public debit", extraction: [] }]) {
    await assert.rejects(prepareTeaching({ ...input, samples: [sample] } as unknown as TeachingInput), { stage: "input" });
  }
  for (const samples of [undefined, null, 1, {}]) {
    await assert.rejects(prepareTeaching({ ...input, samples } as unknown as TeachingInput), { stage: "input" });
  }
});
