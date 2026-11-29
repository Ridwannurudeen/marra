import assert from "node:assert/strict";
import test from "node:test";
import { preparePractice, readPractice } from "../src/practice.js";
import type { PracticeKind } from "../src/practice.js";
import { pastedSpeechEvents, speechEvents } from "../src/speech.js";
import { installFrame, matchLibrary, prepareConfirmation, prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";
import { skeletonHash, typingDigest } from "../src/digests.js";
import { serialize } from "../src/canonical.js";
import { emptyFields } from "../src/typing.js";
import { normalize } from "../src/unicode.js";

test("ER3 fixed debit and credit records contain only reviewed synthetic structure", async () => {
  for (const kind of ["debit", "credit"] as const) {
    const template = await preparePractice(kind);
    assert.deepEqual(template.anchors, [`Kite Practice Bank ${kind} `, kind === "debit" ? " to " : " from ", " balance ", " end"]);
    assert.equal(template.canonical, serialize(template.anchors));
    assert.equal(template.hash, await skeletonHash(template.anchors));
    assert.equal(template.typingDigest, await typingDigest(template.typing));
    assert.deepEqual(template.typing, { version: "TYPING-A", direction: kind, moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"] });
    assert.deepEqual(template.steps, [{ phrase: kind === "debit" ? "money-left" : "money-in", slot: "amount" }, { phrase: "party-private", slot: "counterparty" }, { phrase: "balance-private", slot: "balance" }]);
    assert.equal(template.practice, true);
    assert.equal(template.observedSource, false);
    assert.equal(template.bankName, "Kite Practice Bank");
    assert.equal(template.kind, kind);
    assert.deepEqual(Object.keys(template), ["practice", "observedSource", "bankName", "kind", "anchors", "canonical", "hash", "typing", "typingDigest", "steps"]);
    template.anchors[0] = "Changed ";
    template.typing.slots[0] = "account";
    template.steps[0].phrase = "failed";
    assert.notDeepEqual(await preparePractice(kind), template);
  }
});

test("ER3 one practice alert yields exact local fields and arrival speech", async () => {
  for (const kind of ["debit", "credit"] as const) {
    const result = await readPractice(kind, `Kite Practice Bank ${kind} 12,500.50 ${kind === "debit" ? "to" : "from"} Ada balance 90.25 end`);
    assert.deepEqual(result.captures, ["12,500.50", "Ada", "90.25"]);
    assert.deepEqual(result.fields, { ...emptyFields(kind), amount: "1250050", currency: "NGN", counterparty: "Ada", balance: "9025" });
    assert.deepEqual(result.events, [{ phrase: "sender", value: "Kite Practice Bank" }, { phrase: kind === "debit" ? "money-left" : "money-in", slot: "amount", value: "1250050" }, { phrase: "other-party", value: "the other party" }]);
    assert.equal(result.practice, true);
    assert.equal(result.observedSource, false);
    assert.equal(result.hash, (await preparePractice(kind)).hash);
    assert.equal(JSON.stringify(await preparePractice(kind)).includes("Ada"), false);
  }
});

test("ER3 unknown kinds and unsafe or malformed captures fail closed", async () => {
  await assert.rejects(preparePractice("reversal" as PracticeKind), { stage: "practice" });
  for (const [text, stage] of [
    ["Kite Practice Bank credit 10 from Ada balance 100 end", "prefix"],
    ["Kite Practice Bank debit bad to Ada balance 100 end", "typing"],
    ["Kite Practice Bank debit 10 to paid balance 100 end", "discriminator"],
    ["Kite Practice Bank debit 10 to Ada balance 100 end end", "ambiguity"],
  ]) await assert.rejects(readPractice("debit", text), { stage });
});

test("ER3 intake quarantine precedes normalization, kind selection and scanning", async () => {
  for (const intake of [{ otpSignal: true }, { uncertainCode: true }, { redacted: true }]) {
    await assert.rejects(readPractice("bad" as PracticeKind, "\ud800", intake), { stage: "otp" });
  }
  await assert.rejects(readPractice("credit", "Your code is 123456"), { stage: "otp" });
  await assert.rejects(readPractice("credit", "safe", null as never), { stage: "input" });
  await assert.rejects(readPractice("credit", 1 as never), { stage: "input" });
  await assert.rejects(readPractice("credit", Uint8Array.from([0xc0, 0xaf])), { stage: "decode" });
  const text = "Kite Practice Bank credit 10 from Ada balance 100 end";
  assert.deepEqual(await readPractice("credit", new TextEncoder().encode(text)), await readPractice("credit", text));
});

test("ER3 practice names cannot be installed or publicly taught", async () => {
  for (const bank of ["Kite Practice Bank", "Marra Practice Bank", "Cedar Practice Bank"]) {
    const anchors = [`${bank} credit `, " from ", " balance ", " end"];
    const typing = (await preparePractice("credit")).typing;
    await assert.rejects(installFrame({ hash: await skeletonHash(anchors), canonical: serialize(anchors), typing }), { stage: "practice-isolation" });
    const input: TeachingInput = {
      source: { kind: "app", package: "com.public.bank" },
      context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
      typing,
      samples: [["10", "Ada", "100"], ["20", "Bo", "110"], ["30", "Cy", "120"], ["40", "Eko", "130"]].map(([amount, counterparty, balance]) => ({ text: `${bank} credit ${amount} from ${counterparty} balance ${balance} end`, extraction: { sourceVerified: true, unsupportedComposite: false, fields: { ...emptyFields("credit"), amount, counterparty, balance } } })),
    };
    await assert.rejects(prepareTeaching(input), { stage: "practice-isolation" });
    await assert.rejects(prepareConfirmation({ ...input, existingHash: await skeletonHash(anchors), source: { kind: "paste" } }), { stage: "practice-isolation" });
  }
  const template = await preparePractice("credit");
  assert.throws(() => matchLibrary([{ frame: template, kind: "credit" }], "Kite Practice Bank credit 10 from Ada balance 100 end"), { stage: "practice-isolation" });
});

test("ER3 production matching rejects practice names captured by a generic frame", async () => {
  const anchors = ["", " Bank credit ", " from ", " balance ", " end"];
  const typing = { ...(await preparePractice("credit")).typing, slots: ["holderName", "amount", "counterparty", "balance"] as const };
  const frame = await installFrame({ hash: await skeletonHash(anchors), canonical: serialize(anchors), typing: { ...typing, slots: [...typing.slots] } });
  for (const bank of ["Kite Practice Bank", "Marra Practice Bank", "Cedar Practice Bank"]) {
    assert.throws(() => matchLibrary([{ frame, kind: "credit" }], `${bank} credit 10 from Ada balance 100 end`), { stage: "practice-isolation" });
  }
  for (const bank of ["Public Bank", "SuperKite Practice Bank", "Kite Practiceful Bank"]) {
    assert.equal(matchLibrary([{ frame, kind: "credit" }], `${bank} credit 10 from Ada balance 100 end`).result.fields!.amount, "1000");
  }
  assert.throws(() => matchLibrary([{ frame, kind: "credit" }], "Kite Practice Bank credit 10 from Ada balance 100 end", { uncertainCode: true }), { stage: "otp" });
});

test("ER3 prefixed and blanked practice names cannot enter production teaching", async () => {
  const typing = (await preparePractice("credit")).typing;
  const anchors = ["Alert Kite Practice Bank credit ", " from ", " balance ", " end"];
  await assert.rejects(installFrame({ hash: await skeletonHash(anchors), canonical: serialize(anchors), typing }), { stage: "practice-isolation" });
  const input: TeachingInput = {
    source: { kind: "app", package: "com.public.bank" },
    context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
    typing,
    samples: [["10", "Ada", "100"], ["20", "Bo", "110"], ["30", "Cy", "120"], ["40", "Eko", "130"]].map(([amount, counterparty, balance]) => ({ text: `Alert Kite Practice Bank credit ${amount} from ${counterparty} balance ${balance} end`, extraction: { sourceVerified: true, unsupportedComposite: false, fields: { ...emptyFields("credit"), amount, counterparty, balance } } })),
  };
  await assert.rejects(prepareTeaching(input), { stage: "practice-isolation" });
});

test("ER3 practice isolation uses folded names and original Unicode word boundaries", async () => {
  const typing = (await preparePractice("credit")).typing;
  const broadAnchors = ["Public credit ", " from ", " balance ", " end"];
  const broadFrame = await installFrame({ hash: await skeletonHash(broadAnchors), canonical: serialize(broadAnchors),
    typing: { ...typing, slots: ["amount", "holderName", "balance"] } });
  for (const bank of ["Kite Practice Bank,", "Kite Practice Bank:", "kite practice bank", "KITE PRACTICE BANK",
    "通知（kItE pRaCtIcE bAnK）：", "\u0345Kite Practice Bank", "Kite Practice Bank\u0345"]) {
    const anchors = [`${normalize(bank)} credit `, " from ", " balance ", " end"];
    await assert.rejects(installFrame({ hash: await skeletonHash(anchors), canonical: serialize(anchors), typing }), { stage: "practice-isolation" }, bank);
    const input: TeachingInput = {
      source: { kind: "app", package: "com.public.bank" },
      context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
      typing,
      samples: [["10", "Ada", "100"], ["20", "Bo", "110"], ["30", "Cy", "120"], ["40", "Eko", "130"]].map(([amount, counterparty, balance]) => ({ text: `${bank} credit ${amount} from ${counterparty} balance ${balance} end`, extraction: { sourceVerified: true, unsupportedComposite: false, fields: { ...emptyFields("credit"), amount, counterparty, balance } } })),
      };
    await assert.rejects(prepareTeaching(input), { stage: "practice-isolation" }, bank);
    await assert.rejects(prepareConfirmation({ ...input, existingHash: "A".repeat(64), source: { kind: "paste" } }), { stage: "practice-isolation" }, bank);
    const text = `Public credit 10 from ${bank} balance 100 end`;
    assert.throws(() => matchLibrary([{ frame: broadFrame, kind: "credit" }], text), { stage: "practice-isolation" }, bank);
    assert.throws(() => matchLibrary([{ frame: broadFrame, kind: "credit" }], new TextEncoder().encode(text)), { stage: "practice-isolation" }, bank);
  }
  for (const bank of ["Kite Practice Bankers", "SuperKite Practice Bank", "中Kite Practice Bank", "Kite Practice Bank中",
    "١Kite Practice Bank", "Kite Practice Bank١", "𐐀Kite Practice Bank", "Kite Practice Bank𐐀", "İKite Practice Bank"]) {
    const text = `Public credit 10 from ${bank} balance 100 end`;
    assert.equal(matchLibrary([{ frame: broadFrame, kind: "credit" }], text).result.fields!.holderName, bank);
  }
});

test("ER4 paste speech rejects non-paste sources before text and OTP handling", () => {
  for (const source of [undefined, null, "paste", [], {}, { kind: "share" }, { kind: "sms", origin: "listener", sender: "KITE" }, { kind: "app", package: "com.public.bank" }]) {
    for (const signals of [{}, { otpSignal: true }, { uncertainCode: true }, { redacted: true }]) {
      assert.throws(() => pastedSpeechEvents({ source, text: "\ud800", ...signals } as never), { stage: "source" });
    }
  }
});

test("ER4 pasted speech gives a provenance caveat and private explanation only", () => {
  assert.deepEqual(pastedSpeechEvents({ source: { kind: "paste" }, text: "Kite Bank credit 10 balance 100 end" }), [
    { phrase: "pasted-message", value: "This message was pasted. Its sender cannot be checked." }, { phrase: "private-message" },
  ]);
  assert.deepEqual(pastedSpeechEvents({ source: { kind: "paste" }, text: "Credit 10", ...{ verified: true, sender: "KITE", fields: { amount: "1000" } } }), pastedSpeechEvents({ source: { kind: "paste" }, text: "Credit 10" }));
});

test("ER4 OTP and uncertain-code quarantine win and never speak an inferred sender", () => {
  for (const input of [{ text: "Your code is 123456" }, { text: "\ud800", otpSignal: true }, { text: "", uncertainCode: true }, { text: "otp 123456", redacted: true, otpSignal: true }]) {
    assert.deepEqual(pastedSpeechEvents({ ...input, source: { kind: "paste" } }), [{ phrase: "secret-code", value: "Secret code. Tell no one." }]);
  }
  assert.deepEqual(pastedSpeechEvents({ source: { kind: "paste" }, text: "\ud800", redacted: true }), [{ phrase: "private-message" }]);
  assert.deepEqual(pastedSpeechEvents({ source: { kind: "paste" }, text: "Your code is 123456", redacted: true }), [{ phrase: "private-message" }]);
});

test("ER4 malformed pasted inputs reject before any ordinary speech", () => {
  for (const input of [null, [], { source: { kind: "paste" } }, { source: { kind: "paste" }, text: 1 }]) assert.throws(() => pastedSpeechEvents(input as never), { stage: "input" });
  assert.throws(() => pastedSpeechEvents({ source: { kind: "paste" }, text: "\ud800" }), { stage: "decode" });
  assert.throws(() => pastedSpeechEvents({ source: { kind: "paste" }, text: "" }), { stage: "normalized-limit" });
});

test("ER4 existing unknown listener and private events stay unchanged", () => {
  assert.deepEqual(speechEvents({ kind: "credit", fields: { ...emptyFields("credit"), amount: "1000" }, verified: false, action: "arrival" }), [{ phrase: "unknown-sender" }, { phrase: "private-message" }]);
  assert.deepEqual(speechEvents({ kind: "unknown", fields: emptyFields("none"), verified: true, action: "arrival" }), [{ phrase: "private-message" }]);
});
