import assert from "node:assert/strict";
import test from "node:test";
import { buildStructure } from "../src/builder.js";
import { admit, HEADER, parseCanonical, serialize, validateAnchors } from "../src/canonical.js";
import { readingDigest, typingDigest } from "../src/digests.js";
import { EngineError } from "../src/errors.js";
import { kmpOccurrences, scan } from "../src/scanner.js";
import { category, hasNumber, utf8 } from "../src/unicode.js";
import { emptyFields, extract, parseMoney, validateTyping } from "../src/typing.js";
import type { CapturableSlot, Direction, Fields, TypingPlan } from "../src/typing.js";
import { selectReading, validateReading } from "../src/reading.js";
import type { FeeMode, PublishedKind, Reading, ReadingContext, Step } from "../src/reading.js";
import { identifySource, MESSAGING_PACKAGES, validateSender, validateVerifiedNames } from "../src/sender.js";
import { BALANCE_WARNING, BalanceTracker, checkBalance } from "../src/balance.js";
import type { BalanceEvent, BalanceInput } from "../src/balance.js";
import { speechEvents } from "../src/speech.js";
import type { SpeechInput } from "../src/speech.js";
import { prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";

function rejected(stage: string): (error: unknown) => boolean {
  return (error) => error instanceof EngineError && error.stage === stage;
}

function typing(slots: CapturableSlot[], direction: Direction = "none"): TypingPlan {
  return { version: "TYPING-A", moneyProfile: "NGN_DOT", direction, slots };
}

const primary: Record<PublishedKind, Step> = {
  debit: { phrase: "money-left", slot: "amount" },
  credit: { phrase: "money-in", slot: "amount" },
  reversal: { phrase: "reversal", slot: "amount" },
  fee: { phrase: "fee-charged", slot: "fee" },
  failed: { phrase: "failed", slot: "none" },
  loan_due: { phrase: "loan-private", slot: "none" },
  token: { phrase: "token-private", slot: "none" },
};

function reading(kind: PublishedKind, effect: Direction, feeMode: FeeMode = "none", steps: Step[] = [primary[kind]]): Reading {
  return {
    version: "READING-A", hash: "A".repeat(64), typingDigest: "B".repeat(64),
    promptVersion: "explain-a", phrasebookVersion: "PHRASEBOOK-A", modelKey: "test-model",
    modelVersion: "test-version", temperature: 0, kind, effect, feeMode, steps,
    tariffId: "none", tariffPage: 0,
  };
}

function event(overrides: Partial<BalanceEvent> = {}): BalanceEvent {
  return {
    kind: "debit", effect: "debit", feeMode: "none", amount: "1000", fee: null,
    balance: "10000", knownSource: true, sender: "app:com.test.bank", currency: "NGN",
    account: "invented-account", profile: "NGN_DOT", message: "Invented initial event",
    receivedAt: 0, eventTime: 0, ...overrides,
  };
}

test("KMP has a linear comparison bound on adversarial repeated and overlapping scalars", () => {
  for (const length of [16, 64, 256, 1024, 4096, 16384, 65536, 131072]) {
    for (const [text, literal] of [
      ["a".repeat(length), "a".repeat(Math.min(1024, length / 2)) + "b"],
      ["ab".repeat(length / 2), "ab".repeat(Math.min(512, length / 4)) + "ac"],
      ["👩".repeat(length), "👩".repeat(Math.min(256, length / 2)) + "💻"],
      ["a".repeat(length), "aaa"],
    ]) {
      const result = kmpOccurrences(text, literal);
      const n = [...text].length;
      const m = [...literal].length;
      assert.equal(result.stats.textVisits, n);
      assert(result.stats.comparisons <= 4 * (n + m), `${n} text / ${m} pattern scalars`);
      if (literal === "aaa") assert.equal(result.positions.length, n - 2);
      else assert.deepEqual(result.positions, []);
    }
  }
  assert.deepEqual(kmpOccurrences("ababa", "aba").positions, [0, 2]);
  const suffix = kmpOccurrences("👩ababa", "aba", 3);
  assert.deepEqual(suffix.positions, [3]);
  assert.equal(suffix.stats.textVisits, 3);
});

test("scanner statistics stay within fifteen suffix scans and never retry a failed capture", () => {
  const anchors = ["Public bank notice ", " " + "a".repeat(200) + "b ", " closing"];
  for (const length of [1, 64, 128, 256, 512]) {
    const result = scan(anchors, `Public bank notice ${"a".repeat(length)} ${"a".repeat(200)}b ${"z".repeat(length)} closing`, undefined, false);
    assert.deepEqual(result.captures, ["a".repeat(length), "z".repeat(length)]);
    assert(result.stats.textVisits <= 15 * result.stats.messageScalars);
    assert(result.stats.comparisons <= 4 * (15 * result.stats.messageScalars + result.stats.anchorScalars));
  }
  const plan = typing(["amount", "counterparty", "balance"], "debit");
  const frame = ["Kite Bank debit ", " to ", " balance ", " end"];
  assert.throws(() => scan(frame, "Kite Bank debit bad to 10 to Ada balance 100 end", plan), rejected("typing"));
  assert.throws(() => scan(frame, "Kite Bank debit 10 to Ada balance 100 end then end", plan), rejected("ambiguity"));
  assert.throws(() => scan(["Bank payment to ", " for ", " posted successfully"],
    "Bank payment to Alice for lunch for Bob posted successfully", typing(["counterparty", "other"])), rejected("ambiguity"));
  assert.deepEqual(scan(["Public bank notice ", " end"], "Public bank notice Public bank notice Ada end",
    typing(["counterparty"])).captures, ["Public bank notice Ada"]);
  const maximal = ["Public bank notice ", ...Array.from({ length: 14 }, (_, i) => ` mark${String.fromCharCode(97 + i)} `), " closing"];
  const message = maximal[0] + maximal.slice(1).map((anchor) => "x".repeat(100) + anchor).join("");
  const result = scan(maximal, message, undefined, false);
  assert.equal(result.captures.length, 15);
  assert(result.captures.every((capture) => capture === "x".repeat(100)));
  assert(result.stats.textVisits <= 15 * result.stats.messageScalars);
  assert(result.stats.comparisons <= 4 * (15 * result.stats.messageScalars + result.stats.anchorScalars));
});

test("empty edge captures retain markerless money and profile currency without normalizing empty anchors", () => {
  const plan = typing(["amount", "balance"]);
  const result = scan(["", " Public bank notice ", ""], "10 Public bank notice 100", plan);
  assert.deepEqual(result.captures, ["10", "100"]);
  assert.deepEqual(result.fields, { ...emptyFields("none"), amount: "1000", balance: "10000", currency: "NGN" });
});

test("canonical serialization round-trips varied Unicode and every empty-edge combination", () => {
  const fragments = ["Café", "👩‍💻", "🇳🇬", "किरण", "Straße", "İ", "العربية", "a\u200bb", "[]{}\\.*+?^$()|"];
  for (let seed = 0; seed < 256; seed++) {
    const literal = fragments[seed % fragments.length] + fragments[(seed * 7 + 2) % fragments.length];
    const anchors = ["Public bank " + literal + " ", " middle " + literal + " ", " closing"];
    if (seed % 4 === 1 || seed % 4 === 3) anchors.unshift("");
    if (seed % 4 === 2 || seed % 4 === 3) anchors.push("");
    if (anchors[0] === "") anchors[1] = " " + anchors[1];
    if (anchors.at(-1) === "") anchors[anchors.length - 2] += " ";
    const wire = serialize(anchors);
    assert(wire.startsWith(HEADER));
    assert.deepEqual(parseCanonical(wire), anchors);
    assert.deepEqual(parseCanonical(utf8(wire)), anchors);
    assert.equal(serialize(parseCanonical(wire)), wire);
    assert.equal(hasNumber(wire), false);
  }
});

test("every Unicode N scalar is wholly blanked by structure and rejected in canonical literals", () => {
  let count = 0;
  for (let cp = 0; cp <= 0x10ffff; cp++) {
    const kind = category(cp);
    if (kind !== "Nd" && kind !== "Nl" && kind !== "No") continue;
    const numberToken = "X" + String.fromCodePoint(cp) + "Y";
    const structure = buildStructure(["Ada", "Bo", "Cy", "Eko"].map((party) => `Public bank notice ${numberToken} to ${party} end`));
    assert.deepEqual(structure.anchors, ["Public bank notice ", " to ", " end"]);
    assert(structure.captures.every((captures) => captures[0] === numberToken));
    assert.equal(hasNumber(serialize(structure.anchors)), false);
    assert.throws(() => serialize([`Public bank notice ${numberToken} `, " end"]), rejected("number-literal"));
    count++;
  }
  assert(count > 1000);
});

test("anchor grammar, literal edges and the structural negative corpus fail closed", () => {
  for (const anchors of [
    ["Kite Bank debit", " to ", " balance ", " end"],
    ["Kite Bank debit ", "to ", " balance ", " end"],
    ["Kite Bank debit ", " to", " balance ", " end"],
    ["Kite Bank debit ", " to ", " balance ", "end"],
  ]) assert.throws(() => validateAnchors(anchors), rejected("anchor-edge"));
  for (const anchors of [["Public bank notice ", "", " end"], ["Public bank notice ", " ", " end"],
    ["Public bank notice"], Array(17).fill(" public bank notice ")]) {
    assert.throws(() => validateAnchors(anchors), rejected("grammar"));
  }
  assert.throws(() => admit(["Kite Bank debit ", " to ", " balance ", " end"]), rejected("negative-corpus"));
  assert.doesNotThrow(() => admit(["Kite Bank posted debit ", " to ", " balance ", " end"]));
});

test("duplicate slots compare normalized semantic values and other preserves ordered repetition", () => {
  assert.equal(extract(["10", "10.00"], typing(["amount", "amount"])).amount, "1000");
  assert.equal(extract(["NGN", "₦"], typing(["currency", "currency"])).currency, "NGN");
  assert.equal(extract(["12:34", "१२:३४"], typing(["time", "time"])).time, "12:34");
  assert.equal(extract(["Ada", "Ada"], typing(["counterparty", "counterparty"])).counterparty, "Ada");
  for (const [captures, slots] of [
    [["10", "11"], ["amount", "amount"]],
    [["12:34", "12:35"], ["time", "time"]],
    [["Ada", "ada"], ["counterparty", "counterparty"]],
  ] as [string[], CapturableSlot[]][]) assert.throws(() => extract(captures, typing(slots)), rejected("typing"));
  assert.deepEqual(extract(["first value", "second value", "first value"], typing(["other", "other", "other"])).other,
    ["first value", "second value", "first value"]);
  assert.equal(extract(["10"], typing(["amount"])).currency, "NGN");
  assert.throws(() => parseMoney("1٢", "NGN_DOT"), rejected("typing"));
  assert.throws(() => parseMoney("²", "NGN_DOT"), rejected("typing"));
});

test("typing enum fields reject values that merely stringify as a valid enum", () => {
  for (const direction of [["debit"], { toString: () => "debit" }]) {
    assert.throws(() => validateTyping({ ...typing(["amount"], "debit"), direction }), rejected("typing"));
  }
});

test("public preparation audits automatically and rejects malformed verified names", async () => {
  const input: TeachingInput = {
    source: { kind: "app", package: "com.test.bank" },
    context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
    typing: typing(["amount", "counterparty", "balance"], "debit"),
    samples: ["Ada", "Bo", "Cy", "Eko"].map((party, index) => {
      const amount = String((index + 1) * 10);
      const balance = String(100 + index * 10);
      return { text: `Public bank posted debit ${amount} to ${party} balance ${balance} end`,
        extraction: { sourceVerified: true, unsupportedComposite: false,
          fields: { ...emptyFields("debit"), amount, counterparty: party, balance } } };
    }),
  };
  assert((await prepareTeaching(input)).hash.length === 64);
  for (const names of [null, false, 0, "", ["Invalid7"], [7]]) {
    const malformed = { ...input };
    Reflect.set(malformed, "verifiedInstitutionNames", names);
    await assert.rejects(prepareTeaching(malformed), rejected("sender-name"));
  }
});

test("reading kind/fee-slot/mode/fee-step combinations exactly match the complete fee table", () => {
  for (const kind of Object.keys(primary) as PublishedKind[]) {
    const effect = kind === "credit" ? "credit" : ["debit", "reversal", "fee"].includes(kind) ? "debit" : "none";
    for (const hasFee of [false, true]) {
      const plan = typing(hasFee ? ["amount", "fee"] : ["amount"], effect);
      for (const mode of ["none", "additional", "included", "unknown"] as FeeMode[]) {
        for (const optionalFee of [false, true]) {
          const steps = [primary[kind], ...(optionalFee ? [{ phrase: "fee-charged", slot: "fee" } as const] : [])];
          const value = reading(kind, effect, mode, steps);
          const valid = kind === "fee" ? hasFee && mode === "none" && !optionalFee
            : ["failed", "loan_due", "token"].includes(kind) || !hasFee ? mode === "none" && !optionalFee
            : mode === "additional" ? optionalFee : (mode === "included" || mode === "unknown") && !optionalFee;
          if (valid) assert.doesNotThrow(() => validateReading(value, plan), `${kind}/${hasFee}/${mode}/${optionalFee}`);
          else assert.throws(() => validateReading(value, plan), rejected("reading"), `${kind}/${hasFee}/${mode}/${optionalFee}`);
        }
      }
    }
  }
});

test("reading maps reject language, coercible fee modes, duplicate and misordered steps", () => {
  const plan = typing(["amount", "counterparty", "fee", "balance", "availableBalance"], "debit");
  const value = reading("debit", "debit", "included");
  assert.throws(() => validateReading({ ...value, lang: "en" }, plan), rejected("reading"));
  for (const feeMode of [["included"], { toString: () => "included" }]) {
    assert.throws(() => validateReading({ ...value, feeMode }, plan), rejected("reading"));
  }
  for (const steps of [
    [primary.debit, { phrase: "party-private", slot: "counterparty" }, { phrase: "party-private", slot: "counterparty" }],
    [primary.debit, { phrase: "balance-private", slot: "balance" }, { phrase: "party-private", slot: "counterparty" }],
    [primary.debit, { phrase: "money-in", slot: "amount" }],
  ]) assert.throws(() => validateReading({ ...value, steps }, plan), rejected("reading"));
  assert.doesNotThrow(() => validateReading(reading("failed", "none"), typing(["other"])));
  assert.throws(() => validateReading({ ...reading("failed", "none"), kind: "otp" }, typing(["other"])), rejected("reading"));
});

test("a sender selects only its exact confirmed digest and rejects extra plan fields", async () => {
  const plan = typing(["amount"], "debit");
  const value = { ...reading("debit", "debit"), typingDigest: await typingDigest(plan) };
  const context: ReadingContext = { model: { key: "test-model", modelVersion: "test-version", enabled: true,
    temperatureZeroVerified: true, requestedTemperature: 0 }, hash: value.hash, typingDigest: value.typingDigest };
  const digest = await readingDigest(value, plan, context);
  const senderPlan = { readingDigest: digest, typingDigest: value.typingDigest, kind: value.kind, effect: value.effect, feeMode: value.feeMode };
  const record = { digest, payload: value, status: "confirmed" as const };
  assert.deepEqual(await selectReading(senderPlan, [record], plan, context), value);
  const extraLanguage = { ...senderPlan, lang: "en" };
  await assert.rejects(selectReading(extraLanguage, [record], plan, context), rejected("binding"));
  await assert.rejects(selectReading(senderPlan, [{ ...record, digest: "F".repeat(64) }], plan, context), rejected("binding"));
  await assert.rejects(selectReading(senderPlan, [record, record], plan, context), rejected("binding"));
});

test("maximal six-step readings require enabled exact model and bounded tariff context", () => {
  const plan = typing(["amount", "counterparty", "fee", "balance", "availableBalance"], "debit");
  const value = { ...reading("debit", "debit", "additional", [primary.debit,
    { phrase: "party-private", slot: "counterparty" }, { phrase: "fee-charged", slot: "fee" },
    { phrase: "tariff-note", slot: "none" }, { phrase: "balance-private", slot: "balance" },
    { phrase: "available-private", slot: "availableBalance" }]), tariffId: "public-tariff", tariffPage: 3 };
  const context: ReadingContext = {
    model: { key: value.modelKey, modelVersion: value.modelVersion, enabled: true,
      temperatureZeroVerified: true, requestedTemperature: 0 },
    tariff: { id: "public-tariff", enabled: true, pageCount: 3, senderKeys: ["app:com.test.bank"] },
    hash: value.hash, typingDigest: value.typingDigest,
  };
  assert.doesNotThrow(() => validateReading(value, plan, context));
  for (const tariffPage of [0, 4, 1.5]) assert.throws(() => validateReading({ ...value, tariffPage }, plan, context), rejected("reading"));
  for (const changes of [{ enabled: false }, { id: "different-tariff" }, { pageCount: 2 }]) {
    assert.throws(() => validateReading(value, plan, { ...context, tariff: { ...context.tariff!, ...changes } }), rejected("reading"));
  }
  assert.throws(() => validateReading(value, plan, { ...context, tariff: undefined }), rejected("reading"));
  for (const changes of [{ enabled: false }, { temperatureZeroVerified: false }, { requestedTemperature: 1 },
    { key: "different-model" }, { modelVersion: "different-version" }]) {
    assert.throws(() => validateReading(value, plan, { ...context, model: { ...context.model, ...changes } }), rejected("reading"));
  }
  for (const changes of [{ hash: "C".repeat(64) }, { typingDigest: "D".repeat(64) }]) {
    assert.throws(() => validateReading(value, plan, { ...context, ...changes }), rejected("reading"));
  }
  const base: SpeechInput = { kind: "debit", verified: true, action: "arrival", reading: value,
    fields: { ...emptyFields("debit"), amount: "1000", fee: "100" } };
  assert(!speechEvents(base).some((item) => item.phrase === "tariff-note"));
  assert(speechEvents({ ...base, tariffApplicable: true }).some((item) => item.phrase === "tariff-note"));
  assert(!speechEvents({ ...base, tariffApplicable: true, allowedOptionalPhrases: [] }).some((item) => item.phrase === "tariff-note"));
});

test("sender grammar and intake metadata keep display names and relay packages out of identity", () => {
  for (const key of ["app:com.test.bank", "app:a.b", "sms-id:AB", "sms-id:ABCDEFGHIJKLMNOP", "sms-id:A1B2C3D4E5F6", "sms-code:123", "sms-code:123456"]) {
    assert.doesNotThrow(() => validateSender(key), key);
  }
  for (const key of ["app:Com.test.bank", "app:com..bank", "app:com.1bank", "sms-id:ADA1234567", "sms-id:ada", "sms-code:12", "sms-code:1234567", "sms-id:KⅠTE"]) {
    assert.throws(() => validateSender(key), rejected("sender"), key);
  }
  for (const name of MESSAGING_PACKAGES) assert.throws(() => validateSender("app:" + name), rejected("sender"));
  assert.throws(() => validateSender("app:com.test.relay", ["com.test.relay"]), rejected("sender"));
  assert.deepEqual(identifySource({ kind: "sms", title: "ADA", originatingAddress: "KITE", originProof: "unproven" }), { status: "unknown" });
  assert.deepEqual(identifySource({ kind: "sms", title: "ADA", originatingAddress: "KITE", originProof: "p4" }), { status: "public", key: "sms-id:KITE" });
  assert.deepEqual(identifySource({ kind: "sms", originatingAddress: "+2341234567890", originProof: "receiver" }), { status: "local" });
  assert.deepEqual(identifySource({ kind: "sms", originatingAddress: "12345", originProof: "receiver" }), { status: "public", key: "sms-code:12345" });
  assert.deepEqual(identifySource({ kind: "share", package: "com.test.bank" }), { status: "unknown" });
  assert.deepEqual(identifySource({ kind: "app", package: "com.test.relay", osMessagingPackages: ["com.test.relay"] }), { status: "unknown" });
  assert.doesNotThrow(() => validateVerifiedNames(["Café Bank", "बैंक"]));
  for (const names of [["Kite-Bank"], ["Bank  Name"], [" Bank"], ["Bank1"], ["Cafe\u0301 Bank"], ["Same", "Same"]]) {
    assert.throws(() => validateVerifiedNames(names), rejected("sender-name"));
  }
});

test("balance arithmetic applies confirmed direction and each explicit fee exactly once", () => {
  const base: BalanceInput = { previous: "10000", kind: "debit", effect: "debit", feeMode: "none", amount: "1000", fee: null, balance: "9000", knownSource: true };
  const cases: [Partial<BalanceInput>, string][] = [
    [{ fee: "100", feeMode: "additional", balance: "8900" }, "8900"],
    [{ fee: "100", feeMode: "included" }, "9000"],
    [{ kind: "credit", effect: "credit", fee: "100", feeMode: "additional", balance: "10900" }, "10900"],
    [{ kind: "credit", effect: "credit", fee: "100", feeMode: "included", balance: "11000" }, "11000"],
    [{ kind: "reversal", effect: "credit", balance: "11000" }, "11000"],
    [{ kind: "reversal", effect: "debit" }, "9000"],
    [{ kind: "fee", amount: null, fee: "100", balance: "9900" }, "9900"],
    [{ previous: "9007199254740993123456", kind: "credit", effect: "credit", balance: "9007199254740993124456" }, "9007199254740993124456"],
    [{ previous: "-500", kind: "credit", effect: "credit", balance: "500" }, "500"],
  ];
  for (const [overrides, expected] of cases) assert.deepEqual(checkBalance({ ...base, ...overrides }), { comparison: "follows", expected, baseline: expected });
  for (const overrides of [{ feeMode: "unknown", fee: "100" }, { kind: "failed" }, { kind: "loan_due" }, { kind: "token" },
    { kind: "otp" }, { pending: true }, { knownSource: false }, { amount: null }, { balance: null },
    { kind: "reversal", effect: "none" }] as Partial<BalanceInput>[]) {
    assert.equal(checkBalance({ ...base, ...overrides }).comparison, "none");
  }
  for (const invalid of ["01", "-0", "1.0", "+1"]) assert.throws(() => checkBalance({ ...base, previous: invalid }), rejected("balance"));
});

test("balance discontinuities replace the baseline while suppressed events leave it intact", () => {
  const tracker = new BalanceTracker();
  assert.equal(tracker.ingest(event()).comparison, "none");
  assert.equal(tracker.ingest(event({ message: "Invented next event", receivedAt: 1, eventTime: 1, balance: "9000" })).comparison, "follows");
  const warning = tracker.ingest(event({ message: "Invented gap event", receivedAt: 2, eventTime: 2, balance: "8500" }));
  assert.deepEqual(warning, { comparison: "warning", expected: "8000", baseline: "8500", warning: BALANCE_WARNING });
  assert.equal(tracker.ingest(event({ message: "Invented resumed event", receivedAt: 3, eventTime: 3, balance: "7500" })).comparison, "follows");
  for (const [index, overrides] of ([{ pending: true }, { kind: "failed" }, { knownSource: false }, { amount: null },
    { account: null }] as Partial<BalanceEvent>[]).entries()) {
    assert.equal(tracker.ingest(event({ message: `Invented suppressed event ${index}`, receivedAt: index + 4, eventTime: index + 4,
      balance: "123456", ...overrides })).comparison, "none");
  }
  assert.equal(tracker.ingest(event({ message: "Invented resumed posted event", receivedAt: 20, eventTime: 20, balance: "6500", availableBalance: "42" })).comparison, "follows");
});

test("balance state separates accounts and resets for gaps, out-of-order events and profiles", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  assert.equal(tracker.ingest(event({ account: "other-invented-account", message: "Other account", receivedAt: 1, eventTime: 1 })).comparison, "none");
  assert.equal(tracker.ingest(event({ sender: "app:com.other.bank", message: "Other sender", receivedAt: 2, eventTime: 2 })).comparison, "none");
  assert.equal(tracker.ingest(event({ message: "Gap reset", coverageGap: true, receivedAt: 3, eventTime: 3, balance: "8000" })).comparison, "none");
  assert.equal(tracker.ingest(event({ message: "After gap", receivedAt: 4, eventTime: 4, balance: "7000" })).comparison, "follows");
  assert.equal(tracker.ingest(event({ message: "Out of order", outOfOrder: true, receivedAt: 5, eventTime: 2, balance: "6000" })).comparison, "none");
  assert.equal(tracker.ingest(event({ message: "After out of order", receivedAt: 6, eventTime: 6, balance: "5000" })).comparison, "follows");
  assert.equal(tracker.ingest(event({ message: "Earlier timestamp", receivedAt: 7, eventTime: 1, balance: "4000" })).comparison, "none");
  const euro = new BalanceTracker();
  euro.ingest(event({ currency: "EUR", profile: "EUR_DOT" }));
  assert.equal(euro.ingest(event({ currency: "EUR", profile: "EUR_COMMA", message: "Profile changed", receivedAt: 1, eventTime: 1, balance: "9000" })).comparison, "none");
  assert.equal(euro.ingest(event({ currency: "EUR", profile: "EUR_COMMA", message: "Same profile", receivedAt: 2, eventTime: 2, balance: "8000" })).comparison, "follows");
});

test("switching currency resets an account before returning to an earlier currency", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  assert.equal(tracker.ingest(event({ message: "Different currency", currency: "USD", profile: "USD_DOT", receivedAt: 1, eventTime: 1 })).comparison, "none");
  assert.equal(tracker.ingest(event({ message: "Original currency again", receivedAt: 2, eventTime: 2, balance: "9000" })).comparison, "none");
});

test("normalized dedup expires at twenty-four hours and evicts the oldest then byte-order key", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  const duplicate = tracker.ingest(event({ message: "  Invented\tinitial event\r\n", receivedAt: 1000, eventTime: 1000 }));
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.comparison, "none");
  assert.notEqual(tracker.ingest(event({ receivedAt: 86400000, eventTime: 86400000 })).duplicate, true);
  const capped = new BalanceTracker();
  capped.ingest(event({ message: "aaa", knownSource: false }));
  for (let i = 0; i < 1024; i++) capped.ingest(event({ message: `zzz ${i}`, knownSource: false }));
  assert.notEqual(capped.ingest(event({ message: "aaa", knownSource: false, receivedAt: 1, eventTime: 1 })).duplicate, true);
});

test("OTP and unknown-source speech never expose values on any playback path", () => {
  const fields: Fields = { ...emptyFields("debit"), amount: "123456", currency: "NGN", balance: "999999", counterparty: "Invented Person" };
  for (const action of ["arrival", "replay", "balance-tap", "at-ear", "accessibility"] as const) {
    for (const safety of [{ kind: "otp" }, { kind: "debit", otpSignal: true }, { kind: "unknown", uncertainCode: true }] as const) {
      const events = speechEvents({ fields, verified: true, sender: "Test Bank", action, atEarVerified: true, ...safety });
      assert.deepEqual(events, [{ phrase: "sender", value: "Test Bank" }, { phrase: "secret-code", value: "Secret code. Tell no one." }]);
    }
    assert.deepEqual(speechEvents({ fields, kind: "debit", verified: false, action }), [{ phrase: "unknown-sender" }, { phrase: "private-message" }]);
    assert.deepEqual(speechEvents({ fields, kind: "debit", verified: true, redacted: true, action }), [{ phrase: "private-message" }]);
    assert.deepEqual(speechEvents({ fields, kind: "unknown", verified: true, action }), [{ phrase: "private-message" }]);
  }
});

test("money speech respects private balance actions, offline names and tightened optional policy", () => {
  const fields: Fields = { ...emptyFields("debit"), amount: "1000", currency: "NGN", fee: "100", balance: "8900",
    availableBalance: "7000", counterparty: "Invented Person", account: "invented-account", reference: "invented-reference",
    phone: "+123456789", other: ["invented-secret"] };
  const value = reading("debit", "debit", "additional", [primary.debit, { phrase: "party-private", slot: "counterparty" },
    { phrase: "fee-charged", slot: "fee" }, { phrase: "balance-private", slot: "balance" }, { phrase: "available-private", slot: "availableBalance" }]);
  const base: SpeechInput = { fields, kind: "debit", verified: true, sender: "Test Bank", action: "arrival", reading: value };
  for (const action of ["arrival", "replay", "accessibility", "at-ear"] as const) {
    const events = speechEvents({ ...base, action });
    assert.equal(events[0].phrase, "sender");
    assert(events.some((item) => item.phrase === "money-left" && item.value === "1000"));
    assert(events.some((item) => item.phrase === "other-party"));
    assert(!events.some((item) => item.slot === "balance" || item.slot === "availableBalance"));
    for (const secret of [fields.counterparty, fields.account, fields.reference, fields.phone, fields.other![0]]) assert(!events.some((item) => item.value === secret));
  }
  for (const action of ["balance-tap", "at-ear"] as const) {
    const events = speechEvents({ ...base, action, atEarVerified: true, offlineNameVoice: true });
    assert(events.some((item) => item.phrase === "party-private" && item.value === fields.counterparty));
    assert(events.some((item) => item.phrase === "balance-private" && item.value === fields.balance));
    assert(events.some((item) => item.phrase === "available-private" && item.value === fields.availableBalance));
  }
  assert.deepEqual(speechEvents({ ...base, allowedOptionalPhrases: [] }), [
    { phrase: "sender", value: "Test Bank" }, { phrase: "money-left", slot: "amount", value: "1000" },
  ]);
  assert.equal(speechEvents({ ...base, balanceMismatch: true })[0].value, BALANCE_WARNING);
  for (const feeMode of ["included", "unknown"] as const) {
    assert(!speechEvents({ ...base, reading: reading("debit", "debit", feeMode) }).some((item) => item.phrase === "fee-charged"));
  }
});

test("seven-to-fifteen-digit personal senders and phone slots never become spoken sender values", () => {
  for (let length = 7; length <= 15; length++) {
    const digits = "123456789012345".slice(0, length);
    assert.throws(() => validateSender("sms-code:" + digits), rejected("sender"));
    assert.deepEqual(identifySource({ kind: "sms", originatingAddress: digits, originProof: "receiver" }), { status: "local" });
    for (const action of ["arrival", "replay", "balance-tap", "at-ear", "accessibility"] as const) {
      const fields = { ...emptyFields("debit"), amount: "1000", phone: "+" + digits, account: digits,
        reference: digits, other: [digits] };
      const events = speechEvents({ kind: "debit", fields, verified: true, sender: "Test Bank", action, atEarVerified: true });
      assert(!events.some((item) => item.value?.includes(digits)));
      const unknown = speechEvents({ kind: "debit", fields, verified: false, action });
      assert(!unknown.some((item) => item.value?.includes(digits)));
    }
  }
});
