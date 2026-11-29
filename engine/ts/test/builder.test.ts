import assert from "node:assert/strict";
import test from "node:test";
import { buildStructure, lcsPairs, partitionSamples } from "../src/builder.js";
import { EngineError } from "../src/errors.js";
import { DISCRIMINATORS, PUBLIC_WORDS, detectDiscriminators, isOtp } from "../src/lexicon.js";
import { assertTeachingContext, enforceCopiedValueVeto, unknownShape } from "../src/privacy.js";
import type { TeachingContext } from "../src/privacy.js";
import type { TypingPlan } from "../src/typing.js";
import { hasNumber } from "../src/unicode.js";

const D = ["Kite Bank debit ", " to ", " balance ", " end"];
const teachD = [
  "Kite Bank debit 10 to Ada balance 100 end",
  "Kite Bank debit 20 to Bo balance 110 end",
  "Kite Bank debit 30 to Cy balance 120 end",
  "Kite Bank debit 40 to Eko balance 130 end",
];
const verifiedNames = ["Kite Bank"];
const plan: TypingPlan = {
  version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"],
};

test("B06 uses the lexicographically first longest pair list", () => {
  assert.deepEqual(lcsPairs(["A", "X", "A"], ["A", "A", "X"]), [[0, 0], [1, 2]]);
});

test("LCS agrees with exhaustive pair-list ordering for short repeated inputs", () => {
  const sequences: string[][] = [[]];
  for (let length = 1; length <= 4; length++) {
    for (let bits = 0; bits < 2 ** length; bits++) {
      sequences.push(Array.from({ length }, (_, index) => (bits >> index) & 1 ? "A" : "B"));
    }
  }
  for (const left of sequences) {
    for (const right of sequences) {
      const all: [number, number][][] = [];
      function visit(pairs: [number, number][], a: number, b: number): void {
        all.push(pairs);
        for (let i = a; i < left.length; i++) {
          for (let j = b; j < right.length; j++) {
            if (left[i] === right[j]) visit([...pairs, [i, j]], i + 1, j + 1);
          }
        }
      }
      visit([], 0, 0);
      all.sort((a, b) => b.length - a.length || a.flat().reduce((order, value, i) =>
        order || value - b.flat()[i], 0));
      assert.deepEqual(lcsPairs(left, right), all[0]);
    }
  }
});

test("B03 and B04 merge party words and ignore arrival order and duplicates", () => {
  const samples = [...teachD];
  samples[1] = samples[1].replace("Bo", "Bo Shop Town");
  function permutations(values: string[]): string[][] {
    if (values.length === 0) return [[]];
    return values.flatMap((value, index) => permutations(values.filter((_, i) => i !== index)).map((rest) => [value, ...rest]));
  }
  for (const order of permutations(samples)) {
    const result = buildStructure([...order, order[0]], verifiedNames);
    assert.deepEqual(result.anchors, D);
    assert.equal(result.captures[1][1], "Bo Shop Town");
    assert.equal(result.samples.length, 4);
  }
});

test("B05 distinct-count limits apply after exact normalization and deduplication", () => {
  assert.throws(() => buildStructure([...teachD.slice(0, 3), teachD[0]]), { stage: "sample-count" });
  assert.throws(() => buildStructure([teachD[0]]), { stage: "sample-count" });
  const samples = Array.from({ length: 16 }, (_, index) => `Public institution debit ${index} end`);
  assert.equal(buildStructure(samples).samples.length, 16);
  assert.throws(() => buildStructure([...samples, "Public institution debit 16 end"]), { stage: "sample-count" });
});

test("B07 optional token gaps reject before an audit can hide the difference", () => {
  const samples = [...teachD];
  samples[0] = samples[0].replace("Kite Bank", "Kite optional Bank");
  assert.throws(() => buildStructure(samples, verifiedNames), { stage: "optional-gap" });
});

test("B08 partitions exact discriminator spellings and source metadata", () => {
  const mixed = [
    ...teachD.map((text) => ({ sender: "app:com.kite.bank", text })),
    ...teachD.map((text) => ({ sender: "app:com.kite.bank", text: text.replace("debit", "credit") })),
    { sender: "app:com.other.bank", text: teachD[0] },
  ];
  const groups = partitionSamples(mixed);
  const debit = groups.find((group) => group.sender === "app:com.kite.bank" && group.signature[0] === "debit")!;
  assert.deepEqual(buildStructure(debit.samples).anchors, buildStructure(teachD).anchors);
  assert.equal(groups.length, 3);
  assert.equal(partitionSamples([
    { sender: "sms-id:KITE", text: "Public bank DR 10 end" },
    { sender: "sms-id:KITE", text: "Public bank Dr 20 end" },
  ]).length, 2);
  assert.throws(() => buildStructure([teachD[0], teachD[1], teachD[2], teachD[3].replace("debit", "credit")]), { stage: "partition" });
});

test("B09 number-bearing discriminator tokens never enter a public structure", () => {
  assert.throws(() => buildStructure(teachD.map((text, index) =>
    text.replace(/debit [0-9]+/, `NGN${index + 100}(Dr)`))), { stage: "discriminator-number" });
});

test("discriminator occurrence mapping is preserved rather than token membership", () => {
  assert.throws(() => buildStructure([
    "Public A X debit 10 end", "Public debit A X 20 end",
    "Public debit A X 30 end", "Public debit A X 40 end",
  ]), { stage: "discriminator-erased" });
});

test("B10 audits blank whole constant tokens using stable local token IDs", () => {
  const samples = teachD.map((text) => `Dear Ada, ${text.replace(" end", " branch Lagos end")}`);
  const initial = buildStructure(samples);
  const result = buildStructure(samples, verifiedNames);
  assert.equal(result.anchors.some((anchor) => anchor.includes("Ada,") || anchor.includes("Lagos")), false);
  assert.equal(result.captures.every((captures) => captures.includes("Ada,") && captures.includes("Lagos")), true);
  for (const token of initial.literalTokens) {
    for (const occurrence of token.occurrences) {
      assert.equal([...initial.samples[occurrence.sampleIndex]].slice(occurrence.start, occurrence.end).join(""), token.text);
    }
  }
});

test("B12 and B17 copied-value veto uses complete exact or folded tokens", () => {
  for (const surface of ["Kite Bank", "kite bank", "Kite\u00A0Bank"]) {
    assert.throws(() => enforceCopiedValueVeto(D, [{ slot: "counterparty", surface }], "NGN_DOT"), { stage: "copied-value" });
  }
  for (const surface of ["De", "a", "Ada", "Kite Bank debit to"]) {
    enforceCopiedValueVeto(D, [{ slot: "counterparty", surface }], "NGN_DOT");
  }
  for (const anchor of ["Public a ", "Public A "]) {
    assert.throws(() => enforceCopiedValueVeto([anchor, " end"], [{ slot: "holderName", surface: "a" }], "NONE"), { stage: "copied-value" });
  }
  assert.throws(() => enforceCopiedValueVeto(["Public Straße ", " end"], [{ slot: "branch", surface: "STRASSE" }], "NONE"), { stage: "copied-value" });
  assert.throws(() => enforceCopiedValueVeto(["Public Ada, ", " end"], [{ slot: "holderName", surface: "Ada" }], "NONE"), { stage: "copied-value" });
});

test("B13 grants the currency exception only to the selected uppercase ISO surface", () => {
  const anchors = ["Public bank NGN ", " end"];
  enforceCopiedValueVeto(anchors, [{ slot: "currency", surface: "NGN" }], "NGN_DOT");
  for (const slot of ["holderName", "counterparty", "branch", "other"]) {
    assert.throws(() => enforceCopiedValueVeto(anchors, [{ slot, surface: "NGN" }], "NGN_DOT"), { stage: "copied-value" });
  }
  assert.throws(() => enforceCopiedValueVeto(["Public USD ", " end"], [{ slot: "currency", surface: "USD" }], "NGN_DOT"), { stage: "currency" });
  assert.throws(() => enforceCopiedValueVeto(["Public ₦ ", " end"], [{ slot: "currency", surface: "₦" }], "NGN_DOT"), { stage: "copied-value" });
  assert.throws(() => enforceCopiedValueVeto(["Public ngn ", " end"], [{ slot: "currency", surface: "ngn" }], "NGN_DOT"), { stage: "currency" });
});

test("B14 teaching context fails closed on source, category, blocklist and inference evidence", () => {
  const context: TeachingContext = {
    observedSource: true, classificationAvailable: true, categoryAllowed: true,
    remoteBlocked: false, typingSourceVerified: true,
  };
  assertTeachingContext(context);
  assert.throws(() => assertTeachingContext({ ...context, observedSource: false }), { stage: "source" });
  assert.throws(() => assertTeachingContext({ ...context, typingSourceVerified: false }), { stage: "source" });
  for (const change of [{ classificationAvailable: false }, { categoryAllowed: false }, { remoteBlocked: true }]) {
    assert.throws(() => assertTeachingContext({ ...context, ...change }), { stage: "category" });
  }
});

test("B18 only full original L/M runs are discriminator evidence", () => {
  for (const text of ["Dr", "paid", "Dr Ada", "Paid Shop", "NGN100(Dr)", "Ada/paid"]) {
    assert.equal(detectDiscriminators(text).roles.includes("debit"), true);
  }
  for (const text of ["Drake", "Unpaid", "unpaid.shop"]) assert.deepEqual(detectDiscriminators(text).roles, []);
});

test("B19 every five-language OTP, failed and reversal entry protects its tokens", () => {
  for (const entry of DISCRIMINATORS.otp) {
    assert.equal(isOtp(`${entry} 123456`), true);
    assert.deepEqual(detectDiscriminators(entry).tokenIndices, entry.split(" ").map((_, i) => i));
    assert.throws(() => buildStructure(["10", "20", "30", "40"].map((code) => `${entry} ${code}`)), { stage: "otp" });
  }
  for (const role of ["failed", "reversal"] as const) {
    for (const entry of DISCRIMINATORS[role]) {
      assert.equal(detectDiscriminators(entry).roles.includes(role), true);
      assert.deepEqual(detectDiscriminators(entry).signature, entry.split(" "));
    }
  }
  for (const word of ["mot", "de", "passe", "lambar", "sirri", "kalmar", "tabbatarwa"]) assert.equal(isOtp(word), false);
  assert.equal(isOtp("mot de passe:"), false);
  assert.deepEqual(detectDiscriminators("MOT DE PASSE").signature, ["MOT", "DE", "PASSE"]);
});

test("public vocabulary contains generic EN and FR alert labels", () => {
  assert.equal(PUBLIC_WORDS.has("posted"), true);
  assert.equal(PUBLIC_WORDS.has("taluvin"), false);
  assert.equal(PUBLIC_WORDS.has("lambar"), false);
});

test("number-blanking property covers constant Nd, Nl and No tokens across generated samples", () => {
  const numbers = ["0", "A7", "XX**12", "١٢", "۱۲", "१२", "１２", "𝟙𝟚", "²", "①", "Ⅻ", "½"];
  for (const number of numbers) {
    for (let position = 0; position <= 5; position++) {
      const samples = teachD.map((sample) => {
        const tokens = sample.split(" ");
        tokens.splice(position, 0, `fixed${number}`);
        return tokens.join(" ");
      });
      const result = buildStructure(samples);
      assert.equal(result.anchors.some(hasNumber), false);
      assert.equal(result.literalTokens.some((token) => hasNumber(token.text)), false);
      assert.equal(result.captures.every((captures) => captures.some((capture) => capture.includes(`fixed${number}`))), true);
    }
  }
});

test("P07 and P11 unknown shapes retain no token without complete literal occurrence proof", () => {
  assert.equal(unknownShape("² ① Ⅻ ½ 2 ADA Ada {NUM} {CAPS} {WORD}"), "{NUM} {NUM} {NUM} {NUM} {NUM} {CAPS} {WORD} {WORD} {WORD} {WORD}");
  assert.equal(unknownShape("debit bank balance BANK"), "{WORD} {WORD} {WORD} {CAPS}");
});

test("unknown shape proof retains only literal occurrences from a complete active released frame", () => {
  const anchors = ["Kite Bank posted debit ", " to ", " balance ", " end"];
  const proof = { activated: true, released: true, anchors, typing: plan };
  assert.equal(unknownShape("Kite Bank posted debit 10 to bank balance 100 end", proof), "Kite Bank posted debit {NUM} to {WORD} balance {NUM} end");
  assert.throws(() => unknownShape(teachD[0], { ...proof, anchors: D }), { stage: "negative-corpus" });
  assert.throws(() => unknownShape(teachD[0], { ...proof, activated: false }), { stage: "shape-proof" });
  assert.throws(() => unknownShape("Different bank posted debit 10 to Ada balance 100 end", proof), EngineError);
});
