import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { serialize } from "../src/canonical.js";
import { EngineError } from "../src/errors.js";
import { allowedDecisions, composeReading, validateReading } from "../src/reading.js";
import type { FeeMode, PublishedKind, ReadingDecision } from "../src/reading.js";
import type { Direction, TypingPlan, TypingSlot } from "../src/typing.js";

interface AllowedCase {
  name: string;
  input: { typing: TypingPlan };
  expected: ReadingDecision[] | { ok: false; stage: string };
}
const fixture: { vectors: { cases: AllowedCase[] }[] } = JSON.parse(
  await readFile(new URL("../../vectors/ALLOWED.json", import.meta.url), "utf8"),
);
const cases = fixture.vectors.flatMap(vector => vector.cases);
const kinds: PublishedKind[] = ["debit", "credit", "failed", "reversal", "fee", "loan_due", "token"];
const feeModes: FeeMode[] = ["none", "additional", "included", "unknown"];
const evidence: Record<PublishedKind, string> = {
  debit: "Kopa Bank debited", credit: "Vezqari Bank credited", failed: "Qelvorie Bank transaction failed",
  reversal: "Kopa Bank reversal", fee: "Vezqari Bank fee charged", loan_due: "Qelvorie Bank loan repayment overdue",
  token: "Kopa Bank electricity voucher",
};
const model = { key: "fictional-model", modelVersion: "fictional-nano-a", enabled: true,
  temperatureZeroVerified: true, requestedTemperature: 0 };

test("code fixes fee treatment while legacy readings retain server compatibility", async () => {
  const plan: TypingPlan = { version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount", "fee"] };
  const context = { skeleton: serialize(["Kopa Bank debited ", " separate fee ", " end"]), model };
  assert.deepEqual(allowedDecisions(plan), [{ kind: "debit", feeMode: "unknown" }, { kind: "reversal", feeMode: "unknown" }, { kind: "fee", feeMode: "none" }]);
  const reading = await composeReading({ kind: "debit", feeMode: "unknown" }, plan, context);
  assert(!reading.steps.some(step => step.phrase === "fee-charged"));
  for (const feeMode of ["additional", "included"] as const) {
    const steps = feeMode === "additional" ? [...reading.steps, { phrase: "fee-charged" as const, slot: "fee" as const }] : reading.steps;
    validateReading({ ...reading, feeMode, steps }, plan, context);
    await assert.rejects(composeReading({ kind: "debit", feeMode }, plan, context), { stage: "reading" });
  }
});

for (const item of cases) test(`allowed set exhausts 7 x 4 decisions: ${item.name}`, async () => {
  const plan = item.input.typing;
  if (!Array.isArray(item.expected)) {
    assert.throws(() => allowedDecisions(plan), { stage: item.expected.stage });
    return;
  }
  const before = JSON.stringify(plan);
  const allowed = allowedDecisions(plan);
  assert.deepEqual(allowed, item.expected);
  assert.equal(JSON.stringify(allowed), JSON.stringify(item.expected));
  assert.equal(JSON.stringify(plan), before);
  for (const kind of kinds) for (const feeMode of feeModes) {
    const decision = { kind, feeMode };
    const anchors = [`${evidence[kind]} `, ...plan.slots.slice(1).map(() => " detail "), " end"];
    const context = { skeleton: serialize(anchors), model };
    if (item.expected.some(pair => pair.kind === kind && pair.feeMode === feeMode)) {
      const reading = await composeReading(decision, plan, context);
      validateReading(reading, plan, context);
    } else {
      await assert.rejects(composeReading(decision, plan, context), { stage: "reading" });
    }
  }
});

test("all 96 states restrict composition while preserving the stored-reading contract", async () => {
  const slots: TypingSlot[] = ["amount", "fee", "counterparty", "balance", "availableBalance"];
  for (const direction of ["debit", "credit", "none"] as Direction[]) for (let mask = 0; mask < 32; mask++) {
    const present = slots.filter((_, bit) => (mask & (1 << bit)) !== 0);
    const plan: TypingPlan = { version: "TYPING-A", direction, moneyProfile: "NGN_DOT",
      slots: present.length ? present : ["redacted"] };
    const allowed = allowedDecisions(plan);
    for (const kind of kinds) for (const feeMode of feeModes) {
      const primary = {
        debit: { phrase: "money-left", slot: "amount" }, credit: { phrase: "money-in", slot: "amount" },
        failed: { phrase: "failed", slot: "none" }, reversal: { phrase: "reversal", slot: "amount" },
        fee: { phrase: "fee-charged", slot: "fee" }, loan_due: { phrase: "loan-private", slot: "none" },
        token: { phrase: "token-private", slot: "none" },
      }[kind];
      const steps = [primary];
      if (present.includes("counterparty")) steps.push({ phrase: "party-private", slot: "counterparty" });
      if (!["failed", "loan_due", "token"].includes(kind)) {
        if (kind !== "fee" && present.includes("fee") && feeMode === "additional") steps.push({ phrase: "fee-charged", slot: "fee" });
        if (present.includes("balance")) steps.push({ phrase: "balance-private", slot: "balance" });
        if (present.includes("availableBalance")) steps.push({ phrase: "available-private", slot: "availableBalance" });
      }
      const reading = { version: "READING-A", hash: "A".repeat(64), typingDigest: "B".repeat(64),
        promptVersion: "explain-a", phrasebookVersion: "PHRASEBOOK-A", modelKey: model.key,
        modelVersion: model.modelVersion, temperature: 0, kind, effect: direction, feeMode, steps,
        tariffId: "none", tariffPage: 0 };
      const includes = allowed.some(pair => pair.kind === kind && pair.feeMode === feeMode);
      const storedCompatible = includes || (["additional", "included"].includes(feeMode) &&
        allowed.some(pair => pair.kind === kind && pair.feeMode === "unknown"));
      if (storedCompatible) validateReading(reading, plan);
      else assert.throws(() => validateReading(reading, plan), { stage: "reading" });
      const anchors = [`${evidence[kind]} `, ...plan.slots.slice(1).map(() => " detail "), " end"];
      const context = { skeleton: serialize(anchors), model };
      if (includes) validateReading(await composeReading({ kind, feeMode }, plan, context), plan, context);
      else await assert.rejects(composeReading({ kind, feeMode }, plan, context), { stage: "reading" });
    }
  }
});

test("anchor evidence remains an additional veto after structural inclusion", async () => {
  const plan = cases.find(item => item.name === "gate-debit")!.input.typing;
  assert.deepEqual(allowedDecisions(plan), [{ kind: "debit", feeMode: "none" }, { kind: "reversal", feeMode: "none" }]);
  await assert.rejects(composeReading({ kind: "reversal", feeMode: "none" }, plan,
    { skeleton: serialize(["Kopa Bank debited ", " to ", " balance ", " end"]), model }),
  (error: unknown) => error instanceof EngineError && error.stage === "kind");
});
