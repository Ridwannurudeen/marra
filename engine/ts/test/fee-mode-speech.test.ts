import assert from "node:assert/strict";
import test from "node:test";
import { BalanceTracker, FEE_MODE_UNCONFIRMED, checkBalance, emptyFields, speechEvents } from "../src/index.js";
import type { BalanceEvent } from "../src/index.js";

test("unknown fee treatment speaks the fee locally without a fee step or derived total", () => {
  for (const kind of ["debit", "credit", "reversal"] as const) {
    const fields = { ...emptyFields("debit"), currency: "NGN", amount: "1000", fee: "100", balance: "8900" };
    const reading = { feeMode: "unknown" as const, steps: [{ phrase: kind === "credit" ? "money-in" as const : kind === "debit" ? "money-left" as const : "reversal" as const, slot: "amount" as const }] };
    const events = speechEvents({ kind, fields, verified: true, action: "replay", reading, allowedOptionalPhrases: [] });
    assert.deepEqual(events, [{ ...reading.steps[0], value: "1000" }, { phrase: "fee-mode-unconfirmed", slot: "fee", value: "100" }]);
    assert.deepEqual(checkBalance({ previous: "10000", kind, effect: kind === "credit" ? "credit" : "debit", feeMode: "unknown", amount: fields.amount, fee: fields.fee, balance: fields.balance, knownSource: true }),
      { comparison: "none", expected: null, baseline: "8900" });
  }
});

test("unknown fee treatment re-anchors only when it is the sole reason no claim was made", () => {
  const base = { previous: "10000", kind: "debit" as const, effect: "debit" as const, feeMode: "unknown" as const, amount: "1000", fee: "100", balance: "8900", knownSource: true };
  const kept = { comparison: "none", expected: null, baseline: "10000" };
  assert.deepEqual(checkBalance({ ...base, pending: true }), kept);
  assert.deepEqual(checkBalance({ ...base, knownSource: false }), kept);
  assert.deepEqual(checkBalance({ ...base, kind: "failed" }), kept);
  assert.deepEqual(checkBalance({ ...base, kind: "otp" }), kept);
  assert.deepEqual(checkBalance({ ...base, balance: null }), kept);
  assert.deepEqual(checkBalance({ ...base, kind: "reversal", effect: "none" }), kept);
  assert.deepEqual(checkBalance({ ...base, previous: null }), { comparison: "none", expected: null, baseline: "8900" });
  assert.throws(() => checkBalance({ ...base, fee: "-1" }), { stage: "balance" });
});

test("an unknown fee alert re-anchors the tracker so the next alert follows", () => {
  const event = (message: string, receivedAt: number, patch: Partial<BalanceEvent>): BalanceEvent => ({ sender: "sms-id:KITE", currency: "NGN",
    account: "XX12", profile: "NGN_DOT", message, receivedAt, eventTime: receivedAt, kind: "debit", effect: "debit", feeMode: "none",
    amount: "1000", fee: null, balance: "10000", knownSource: true, ...patch });
  const tracker = new BalanceTracker();
  assert.deepEqual(tracker.ingest(event("fictional-first", 1000, {})), { comparison: "none", expected: null, baseline: "10000" });
  assert.deepEqual(tracker.ingest(event("fictional-fee", 2000, { feeMode: "unknown", fee: "100", balance: "8900" })),
    { comparison: "none", expected: null, baseline: "8900" });
  assert.deepEqual(tracker.ingest(event("fictional-next", 3000, { amount: "500", balance: "8400" })),
    { comparison: "follows", expected: "8400", baseline: "8400" });

  const held = new BalanceTracker();
  held.ingest(event("fictional-first", 1000, {}));
  for (const [message, patch] of [["fictional-pending", { pending: true }], ["fictional-failed", { kind: "failed" as const }],
    ["fictional-otp", { kind: "otp" as const }]] as const) {
    assert.deepEqual(held.ingest(event(message, 2000, { feeMode: "unknown", fee: "100", balance: "8900", ...patch })),
      { comparison: "none", expected: null, baseline: "10000" });
  }
  assert.deepEqual(held.ingest(event("fictional-unknown-source", 2000, { feeMode: "unknown", fee: "100", balance: "8900", knownSource: false })),
    { comparison: "none", expected: null, baseline: null });
  assert.deepEqual(held.ingest(event("fictional-next", 3000, { amount: "500", balance: "9500" })),
    { comparison: "follows", expected: "9500", baseline: "9500" });
});

test("the fee disclosure keeps the amount out of its sentences and only English is reviewed", () => {
  assert.deepEqual(FEE_MODE_UNCONFIRMED.en, { charged: "A fee was charged.",
    treatment: "Whether it was added to the amount or included in it is not confirmed.", reviewed: true });
  assert.deepEqual(FEE_MODE_UNCONFIRMED.fr, { charged: "Des frais ont été prélevés.",
    treatment: "Il n\u2019est pas confirmé s\u2019ils ont été ajoutés au montant ou inclus dans celui-ci.", reviewed: false });
  assert.deepEqual(Object.keys(FEE_MODE_UNCONFIRMED), ["en", "ha", "sw", "hi", "fr"]);
  for (const [language, entry] of Object.entries(FEE_MODE_UNCONFIRMED)) {
    assert.equal(entry.reviewed, language === "en");
    assert.doesNotMatch(entry.charged + entry.treatment, /\d|[^\u202f][;:?!]/u);
  }
});
