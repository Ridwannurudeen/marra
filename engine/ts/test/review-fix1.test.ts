import assert from "node:assert/strict";
import test from "node:test";
import { BalanceTracker, checkBalance } from "../src/balance.js";
import type { BalanceEvent } from "../src/balance.js";
import { buildStructure } from "../src/builder.js";
import { serialize } from "../src/canonical.js";
import { skeletonHash } from "../src/digests.js";
import { assertKindEvidence, assertSemanticEvidence, installFrame, matchLibrary, prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";
import { DISCRIMINATORS } from "../src/lexicon.js";
import { planUnknownRequest } from "../src/policy.js";
import { emptyFields } from "../src/typing.js";
import type { Direction, TypingPlan } from "../src/typing.js";
import { utf8 } from "../src/unicode.js";

const debitTyping: TypingPlan = {
  version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"],
};
const debitAnchors = ["Public bank posted debit ", " to ", " balance ", " end"];

function teachingInput(words: string, direction: Direction = "debit"): TeachingInput {
  return {
    source: { kind: "app", package: "com.public.bank" },
    context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
    samples: [["10", "Ada", "100"], ["20", "Bo", "110"], ["30", "Cy", "120"], ["40", "Eko", "130"]]
      .map(([amount, counterparty, balance]) => ({
        text: `Public bank posted ${words} ${amount} to ${counterparty} balance ${balance} end`,
        extraction: { sourceVerified: true, unsupportedComposite: false,
          fields: { ...emptyFields(direction), amount, counterparty, balance } },
      })),
    typing: { ...debitTyping, direction, slots: [...debitTyping.slots] },
  };
}

async function installedFrame(anchors: string[], typing: TypingPlan) {
  return installFrame({ canonical: serialize(anchors), hash: await skeletonHash(anchors), typing });
}

for (const direction of ["debit", "credit", "none"] as const) {
  test(`claimed direction ${direction} needs matching literal evidence`, async () => {
    const anchors = ["Public bank posted ", " to ", " balance ", " end"];
    assert.throws(() => assertSemanticEvidence(anchors, direction), { stage: "direction" });
    await assert.rejects(installedFrame(anchors, { ...debitTyping, direction }), { stage: "direction" });
    await assert.rejects(prepareTeaching(teachingInput("", direction)), { stage: "direction" });
  });
}

for (const kind of ["debit", "credit", "failed", "reversal", "fee", "loan_due", "token"]) {
  test(`claimed kind ${kind} needs its own discriminator role`, () => {
    assert.throws(() => assertKindEvidence(["Public bank posted ", " end"], kind), { stage: "kind" });
    for (const other of ["debit", "credit", "failed", "reversal", "fee", "repayment", "voucher"]) {
      const role = other === "repayment" ? "loan_due" : other === "voucher" ? "token" : other;
      if (role !== kind) assert.throws(() => assertKindEvidence([`Public bank posted ${other} `, " end"], kind), { stage: "kind" });
    }
  });
}

test("each supported kind and direction keeps its positive discriminator path", async () => {
  for (const [word, kind, direction] of [
    ["debit", "debit", "debit"], ["credit", "credit", "credit"], ["failed", "failed", "none"],
    ["reversal", "reversal", "none"], ["fee", "fee", "none"], ["repayment", "loan_due", "none"],
    ["voucher", "token", "none"],
  ] as const) {
    const input = teachingInput(word, direction);
    const frame = await installFrame(await prepareTeaching(input));
    assert.equal(matchLibrary([{ frame, kind }], input.samples[0].text).kind, kind);
  }
  assert.throws(() => assertSemanticEvidence(["Public bank fee ", " end"], "debit"), { stage: "direction" });
  assert.throws(() => assertSemanticEvidence(["Public bank reversal ", " end"], "credit"), { stage: "direction" });
});

test("fee plus debit words allow fee kind only with a fee slot and no amount slot", async () => {
  for (const words of ["fee debited", "debited fee", "fee debited fees", "FEE PAID"]) {
    const anchors = [`Public bank posted ${words} `, " balance ", " end"];
    const frame = await installedFrame(anchors, { ...debitTyping, slots: ["fee", "balance"] });
    const match = matchLibrary([{ frame, kind: "fee" }], `Public bank posted ${words} 1 balance 99 end`);
    assert.equal(match.kind, "fee");
    assert.equal(match.result.fields!.fee, "100");
    assert.equal(match.result.fields!.amount, null);
    assert.equal(match.result.fields!.balance, "9900");
  }
});

test("fee kind refuses every unapproved conflicting role or typing combination", () => {
  const feeTyping: TypingPlan = { ...debitTyping, slots: ["fee", "balance"] };
  const anchors = ["Public bank posted fee debited ", " balance ", " end"];
  for (const slots of [["amount"], ["amount", "fee"], ["balance"]] as TypingPlan["slots"][]) {
    assert.throws(() => assertKindEvidence(anchors, "fee", { ...feeTyping, slots }), { stage: "kind" });
  }
  assert.throws(() => assertKindEvidence(anchors, "fee"), { stage: "kind" });
  for (const words of ["fee credited", "fee debited credited", "fee debited failed", "fee debited reversal",
    "fee debited repayment", "fee debited voucher", "fee debited pending", "fee debited otp"]) {
    assert.throws(() => assertKindEvidence([`Public bank posted ${words} `, " end"], "fee", feeTyping), { stage: "kind" });
  }
  assert.throws(() => assertKindEvidence(["Public bank posted debited ", " end"], "fee", feeTyping), { stage: "kind" });
  assert.doesNotThrow(() => assertKindEvidence(anchors, "debit", { ...feeTyping, slots: ["amount", "fee"] }));
});

test("public matching quarantines OTP, uncertain-code and redacted intake metadata", async () => {
  const frame = await installedFrame(debitAnchors, debitTyping);
  const entries = [{ frame, kind: "debit" }];
  const text = "Public bank posted debit 10 to Ada balance 100 end";
  assert.equal(matchLibrary(entries, text, { otpSignal: false, uncertainCode: false, redacted: false }).kind, "debit");
  for (const intake of [{ otpSignal: true }, { uncertainCode: true }, { redacted: true },
    { redacted: true, otpSignal: true }, { redacted: true, uncertainCode: true }]) {
    for (const input of [text, utf8(text), "", "\ud800", Uint8Array.of(0xc0, 0x80)]) {
      assert.throws(() => matchLibrary(entries, input, intake), { stage: "otp" });
    }
  }
});

test("public teaching threads redaction metadata before inspecting hidden content", async () => {
  const input = teachingInput("debit");
  input.redacted = true;
  input.samples[0].text = "\ud800";
  await assert.rejects(prepareTeaching(input), { stage: "otp" });
});

test("known OTP text never produces a cloud request even with consent or a frame proof", () => {
  const proof = { activated: true, released: true, anchors: debitAnchors, typing: debitTyping };
  for (const word of DISCRIMINATORS.otp) {
    const text = `${word} 123456`;
    for (const input of [text, utf8(text)]) {
      assert.deepEqual(planUnknownRequest(input, true), { calls: 0, payload: null, trusted: false });
      assert.deepEqual(planUnknownRequest(input, true, proof), { calls: 0, payload: null, trusted: false });
    }
  }
  assert.deepEqual(planUnknownRequest("\ud800", false), { calls: 0, payload: null, trusted: false });
  const ordinary = planUnknownRequest("Invented alert 10", true);
  assert.deepEqual(ordinary, { calls: 1, payload: utf8("{WORD} {WORD} {NUM}"), trusted: false });
});

test("known OTP or redacted intake metadata never produces an unknown-shape request", () => {
  for (const intake of [{ otpSignal: true }, { uncertainCode: true }, { redacted: true }]) {
    for (const input of ["Invented alert 123456", "", "\ud800", Uint8Array.of(0xc0, 0x80)]) {
      assert.deepEqual(planUnknownRequest(input, true, undefined, intake), { calls: 0, payload: null, trusted: false });
    }
  }
});

test("flagged duplicate institution words veto exact and folded retained occurrences", () => {
  for (const [verified, duplicate] of [["Kigali", "Kigali"], ["Kigali", "KIGALI"], ["Stra\u00dfe", "STRASSE"]]) {
    const samples = [10, 20, 30, 40].map(amount => `Bank of ${verified} debit ${amount} branch ${duplicate} end`);
    assert.throws(() => buildStructure(samples, [`Bank of ${verified}`]), { stage: "audit" });
  }
});

test("institution duplicate veto compares whole folded tokens", () => {
  for (const duplicate of ["Kigali,", "Kigalina"]) {
    const samples = [10, 20, 30, 40].map(amount => `Bank of Kigali debit ${amount} branch ${duplicate} end`);
    const built = buildStructure(samples, ["Bank of Kigali"]);
    assert.ok(built.anchors.some(anchor => anchor.includes("Kigali")));
    assert.ok(built.captures.every(captures => captures.includes(duplicate)));
  }
});

test("fee-only arithmetic ignores amount when both amount and fee are present", () => {
  const input = { previous: "10000", kind: "fee" as const, effect: "debit" as const, feeMode: "none" as const,
    amount: "1000", fee: "100", balance: "9900", knownSource: true };
  assert.deepEqual(checkBalance(input), { comparison: "follows", expected: "9900", baseline: "9900" });
  assert.deepEqual(checkBalance({ ...input, balance: "8900" }), { comparison: "warning", expected: "9900", baseline: "8900",
    warning: "The balance does not follow from the previous alert." });
});

test("missing accounts never establish a baseline or borrow a known account's balance", () => {
  const tracker = new BalanceTracker();
  const event: BalanceEvent = { sender: "app:com.public.bank", currency: "NGN", account: "synthetic-account",
    profile: "NGN_DOT", message: "Known account first", receivedAt: 0, eventTime: 0, knownSource: true,
    kind: "debit", effect: "debit", feeMode: "none", amount: "1000", fee: null, balance: "10000" };
  assert.deepEqual(tracker.ingest(event), { comparison: "none", expected: null, baseline: "10000" });
  for (const [index, account] of [null, "", null].entries()) {
    assert.deepEqual(tracker.ingest({ ...event, account, message: `Absent account ${index}`,
      receivedAt: index + 1, eventTime: index + 1, balance: String(9000 - index * 1000) }),
    { comparison: "none", expected: null, baseline: null });
  }
  assert.deepEqual(tracker.ingest({ ...event, message: "Known account resumes", receivedAt: 4, eventTime: 4, balance: "9000" }),
    { comparison: "follows", expected: "9000", baseline: "9000" });
});

test("one alert and its normalized duplicates never build or hash a frame", async () => {
  const input = teachingInput("debit");
  input.samples = [input.samples[0]];
  assert.throws(() => buildStructure(input.samples.map(sample => sample.text)), { stage: "sample-count" });
  await assert.rejects(prepareTeaching(input), { stage: "sample-count" });
  input.samples = Array.from({ length: 4 }, (_, index) => ({ ...input.samples[0],
    text: index % 2 ? `  ${input.samples[0].text}\r\n` : input.samples[0].text }));
  await assert.rejects(prepareTeaching(input), { stage: "sample-count" });
});
