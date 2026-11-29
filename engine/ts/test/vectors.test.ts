import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { BalanceTracker } from "../src/balance.js";
import type { BalanceEvent } from "../src/balance.js";
import { buildStructure, lcsPairs, partitionSamples, auditLiterals } from "../src/builder.js";
import type { LiteralToken } from "../src/builder.js";
import { admit, parseCanonical, serialize, validateAnchors } from "../src/canonical.js";
import {
  accountTag, behaviourDigest, isHash, readingCanonical, readingDigest, senderDigest,
  sha256, typingCanonical, typingDigest,
} from "../src/digests.js";
import { EngineError, reject } from "../src/errors.js";
import { assertSupportedExtraction, deriveTyping, installFrame, matchLibrary, prepareConfirmation, prepareTeaching, selectMatch } from "../src/engine.js";
import type { ConfirmationInput, EligibleMatch, TeachingInput } from "../src/engine.js";
import { detectDiscriminators, PUBLIC_WORDS } from "../src/lexicon.js";
import { parse, spell, spellAmount } from "../src/numbers.js";
import { auditOutbound, guardInference, otpPolicy, unknownSpeech } from "../src/policy.js";
import type { InferenceGuardInput } from "../src/policy.js";
import { assertTeachingContext, enforceCopiedValueVeto, unknownShape } from "../src/privacy.js";
import { allowedDecisions, composeReading, explainPrompt, selectReading, tariffApplies } from "../src/reading.js";
import type { CompositionContext, ConfirmedReading, Kind, Reading, SenderPlan } from "../src/reading.js";
import { identifySource, validateSender } from "../src/sender.js";
import type { SourceObservation } from "../src/sender.js";
import { kmpOccurrences, scan, scanNormalized } from "../src/scanner.js";
import { pastedSpeechEvents, speechEvents } from "../src/speech.js";
import { preparePractice, readPractice } from "../src/practice.js";
import type { PracticeKind } from "../src/practice.js";
import type { IntakeSignals } from "../src/policy.js";
import type { SpeechInput } from "../src/speech.js";
import { emptyFields, extract, parseMoney, parseSlot, parseTime, SLOT_IDS, validateTyping } from "../src/typing.js";
import { copiedMoneyOccurs, resolvePrintedMoney } from "../src/money-evidence.js";
import { arbitrateTypedSpans, copiedIdentifierOccurs } from "../src/typed-spans.js";
import type { CapturableSlot, MoneyProfile, TypingPlan } from "../src/typing.js";
import { checkLimit, compareUtf8, fold, hasNumber, normalize, tokenize, utf8, validateCapture } from "../src/unicode.js";
import type { LimitTarget } from "../src/unicode.js";

interface FixtureCase {
  name: string;
  operation: string;
  input: Record<string, unknown>;
  expected: unknown;
}
interface Vector {
  id: string;
  spec: string;
  description: string;
  cases: FixtureCase[];
}
interface Family { family: string; version: number; vectors: Vector[] }

function object(value: unknown): Record<string, unknown> {
  assert.ok(typeof value === "object" && value !== null && !Array.isArray(value));
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  assert.equal(typeof value, "string");
  return value as string;
}
function strings(value: unknown): string[] {
  assert.ok(Array.isArray(value) && value.every(item => typeof item === "string"));
  return value as string[];
}
function array(value: unknown): unknown[] {
  assert.ok(Array.isArray(value));
  return value;
}
function typing(value: unknown): TypingPlan {
  validateTyping(value);
  return value;
}
function bytes(input: Record<string, unknown>): string | Uint8Array {
  if (input.hex !== undefined) return Uint8Array.from(Buffer.from(string(input.hex), "hex"));
  return string(input.text);
}
async function canonicalResult(canonical: string, hash?: string): Promise<unknown> {
  const data = utf8(canonical);
  return { canonical, hex: Buffer.from(data).toString("hex").toUpperCase(), byteLength: data.length,
    hash: hash ?? await sha256(data) };
}

const directory = new URL("../../vectors/", import.meta.url);
const families: Family[] = [];
const supersessions: Record<string, unknown>[] = [];
for (const file of (await readdir(directory)).filter(name => name.endsWith(".json")).sort()) {
  const raw = object(JSON.parse(await readFile(new URL(file, directory), "utf8")) as unknown);
  assert.equal(raw.version, 1, `${file}: unsupported fixture schema`);
  if (raw.supersedes !== undefined) supersessions.push(...array(raw.supersedes).map(object));
  const family: Family = { family: string(raw.family), version: 1, vectors: [] };
  for (const item of array(raw.vectors)) {
    const value = object(item);
    family.vectors.push({ id: string(value.id), spec: string(value.spec), description: string(value.description),
      cases: array(value.cases).map(entry => {
        const c = object(entry);
        assert.ok(Object.hasOwn(c, "expected"));
        return { name: string(c.name), operation: string(c.operation), input: object(c.input), expected: c.expected };
      }) });
  }
  families.push(family);
}
const allVectors = families.flatMap(family => family.vectors);
const superseded = new Map<FixtureCase, unknown>();
for (const entry of supersessions) {
  const source = allVectors.find(vector => vector.id === string(entry.id));
  const replacement = allVectors.find(vector => vector.id === string(entry.by));
  assert.ok(source && replacement && source !== replacement);
  assert.ok(string(entry.reason).length > 0);
  const names = strings(entry.cases);
  assert.equal(new Set(names).size, names.length);
  const now = array(entry.now).map(object);
  assert.deepEqual(now.map(c => string(c.name)).sort(), [...names].sort());
  for (const name of names) {
    const original: FixtureCase | undefined = source.cases.find(c => c.name === name);
    const rejectCase: FixtureCase | undefined = replacement.cases.find(c => c.name === name);
    const current = now.find(c => c.name === name)!;
    assert.ok(original && rejectCase);
    assert.ok(!superseded.has(original));
    assert.deepEqual(rejectCase, { ...original, input: { ...original.input, lang: "und" } });
    assert.equal(current.operation, original.operation);
    assert.equal(object(current.input).lang, original.input.lang);
    assert.ok(Object.hasOwn(current, "originalExpected") && Object.hasOwn(current, "expected"));
    assert.ok(typeof current.expected !== "object" || current.expected === null || object(current.expected).ok !== false);
    superseded.set(original, current.originalExpected);
    test(`${source.id}/${name} now succeeds [${current.operation}]`, async () => {
      assertProjection(await dispatch({ name, operation: string(current.operation), input: object(current.input), expected: current.expected }), current.expected);
    });
  }
}
const readingFixture = allVectors.find(vector => vector.id === "DIGEST-READING-P")!
  .cases.find(c => c.operation === "readingDigest")!.input;
const baseReading = object(readingFixture.reading) as unknown as Reading;
const baseTyping = typing(readingFixture.typing);

function sourceInput(input: Record<string, unknown>): SourceObservation {
  const intake = string(input.intake);
  return {
    kind: intake.startsWith("sms-") ? "sms" : intake === "app-listener" ? "app" : intake === "paste" ? "paste" : "share",
    originatingAddress: input.originatingAddress as string | null | undefined,
    originProof: input.originProof === true ? intake === "sms-receiver" ? "receiver" : "p4" : "unproven",
    package: input.package as string | undefined,
    title: input.notificationTitle as string | undefined,
    osMessagingPackages: input.osPackageRole === "sms" || input.osPackageRole === "dialer"
      ? [string(input.package)] : [],
  };
}

function speechInput(input: Record<string, unknown>): SpeechInput {
  const fields = emptyFields("none");
  for (const slot of SLOT_IDS) {
    if (slot !== "direction" && slot !== "other" && typeof input[slot] === "string") fields[slot] = string(input[slot]);
  }
  const result: SpeechInput = {
    kind: string(input.kind) as Kind,
    fields,
    verified: input.verified !== false && input.senderKnown !== false,
    ...(input.senderKnown !== false && typeof input.sender === "string" ? { sender: input.sender } : {}),
    action: (input.action === "accessibility-tts" ? "accessibility" : input.action) as SpeechInput["action"],
    offlineNameVoice: input.offlineNameVoice === true,
    atEarVerified: input.atEarVerified === true,
    redacted: input.redacted === true,
  };
  if (typeof input.tariffId === "string") {
    result.tariffApplicable = tariffApplies({ senderKey: string(input.senderKey), tariffId: input.tariffId,
      catalog: { id: input.tariffId, enabled: true, senderKeys: strings(input.tariffSenderKeys) } });
    result.reading = { steps: [baseReading.steps[0], { phrase: "tariff-note", slot: "none" }] };
  }
  return result;
}

function balanceEvent(value: unknown): BalanceEvent {
  const input = object(value);
  return { ...input, eventTime: input.eventTime ?? input.receivedAt } as unknown as BalanceEvent;
}

async function dispatch(c: FixtureCase): Promise<unknown> {
  const input = c.input;
  switch (c.operation) {
    case "allowedDecisions": return allowedDecisions(input.typing as TypingPlan);
    case "explainPrompt": return explainPrompt(string(input.skeleton), input.typing as TypingPlan);
    case "composeReading": {
      const plan = input.typing as TypingPlan;
      const payload = await composeReading(input.decision, plan, input.context as CompositionContext);
      return { payload, canonical: readingCanonical(payload, plan), digest: await readingDigest(payload, plan) };
    }
    case "validateTyping": {
      validateTyping(input.typing, input.blankCount as number | undefined);
      return { ok: true };
    }
    case "deriveTyping": return deriveTyping(input.structure as unknown as Parameters<typeof deriveTyping>[0],
      input.extractions as Parameters<typeof deriveTyping>[1]);
    case "spell": return spell(string(input.lang), input.n as number);
    case "parse": return parse(string(input.lang), string(input.words));
    case "spellAmount": return spellAmount(string(input.lang), string(input.profile) as MoneyProfile, string(input.minorUnits));
    case "preparePractice": return preparePractice(input.kind as PracticeKind);
    case "readPractice": return readPractice(input.kind as PracticeKind, input.text as string, input.intake as IntakeSignals | undefined);
    case "pastedSpeechEvents": return pastedSpeechEvents(input as unknown as Parameters<typeof pastedSpeechEvents>[0]);
    case "installFrame": return installFrame(input as unknown as Parameters<typeof installFrame>[0]);
    case "matchLibrary": {
      const frames = await Promise.all(array(input.frames).map(async value => {
        const entry = object(value);
        return { frame: await installFrame(entry as unknown as Parameters<typeof installFrame>[0]), kind: string(entry.kind) };
      }));
      const match = matchLibrary(frames, string(input.text), input.intake as IntakeSignals | undefined);
      return { kind: match.kind, captures: match.captures, fields: match.result.fields };
    }
    case "normalize": return normalize(bytes(input));
    case "fold": return fold(string(input.text));
    case "tokenize": return tokenize(string(input.text));
    case "numberToken": return hasNumber(string(input.text));
    case "lcs": {
      const left = strings(input.left);
      const pairs = lcsPairs(left, strings(input.right));
      return { pairs, tokens: pairs.map(pair => left[pair[0]]) };
    }
    case "structure": {
      const result = buildStructure(strings(input.samples), input.verifiedInstitutionNames as string[] | undefined);
      return { ok: true, anchors: result.anchors };
    }
    case "partition": return partitionSamples(strings(input.samples).map(text => ({ sender: string(input.sender), text })))
      .map(({ signature, samples }) => ({ signature, samples }));
    case "auditLiterals": return { ok: true, flaggedTokenIds: auditLiterals(input.tokens as unknown as LiteralToken[], input.verifiedInstitutionNames as string[] | undefined) };
    case "publicWords": return [...PUBLIC_WORDS].sort(compareUtf8);
    case "veto": {
      enforceCopiedValueVeto(strings(input.anchors), array(input.copiedValues).map(value => {
        const copied = object(value);
        return { slot: string(copied.slot), surface: string(copied.text) };
      }), string(input.profile), input.sample as { text: string; retainedTokenIndices: number[] } | undefined);
      return { ok: true };
    }
    case "teachGate": {
      assertTeachingContext({ observedSource: true, classificationAvailable: input.classificationAvailable === true,
        categoryAllowed: input.categoryAllowed === true,
        remoteBlocked: input.remoteBlocked !== false, typingSourceVerified: input.source === "ON_DEVICE" });
      return { ok: true };
    }
    case "typingPlan": {
      assertSupportedExtraction({ unsupportedComposite: input.unsupportedComposite as boolean });
      return { ok: true };
    }
    case "admit": {
      admit(strings(input.anchors), input.negativeCorpus as string[] | undefined);
      return { ok: true };
    }
    case "anchorEdges": validateAnchors(strings(input.anchors)); return { ok: true };
    case "serialize": return canonicalResult(serialize(strings(input.anchors)));
    case "parseCanonical": {
      const anchors = parseCanonical(string(input.canonical));
      if (input.hash !== undefined) {
        if (!isHash(input.hash)) reject("digest-format");
        if (await sha256(serialize(anchors)) !== input.hash) reject("hash");
      }
      return { ok: true, anchors };
    }
    case "limits": return checkLimit(string(input.target) as LimitTarget, string(input.text));
    case "capture": {
      const text = string(input.text);
      validateCapture(text);
      if (detectDiscriminators(text).roles.length > 0) reject("discriminator");
      return { ok: true, value: parseSlot(text, string(input.slot) as CapturableSlot, string(input.profile) as MoneyProfile) };
    }
    case "scan": case "scanRaw": {
      const scanner = c.operation === "scanRaw" ? scanNormalized : scan;
      return { ok: true, captures: scanner(strings(input.anchors), string(input.text), typing(input.typing)).captures };
    }
    case "kmp": return kmpOccurrences(string(input.text), string(input.pattern)).positions;
    case "selectMatch": return selectMatch(input.matches as EligibleMatch[]);
    case "extract": return { ok: true, result: extract(strings(input.captures), typing(input.typing), input.anchors === undefined ? [] : strings(input.anchors)) };
    case "resolvePrintedMoney": return { ok: true, result: resolvePrintedMoney(string(input.text), object(input.fields), input.suggested as MoneyProfile) };
    case "copiedMoneyOccurs": return copiedMoneyOccurs(string(input.text), string(input.surface), input.profile as MoneyProfile);
    case "copiedIdentifierOccurs": return copiedIdentifierOccurs(string(input.text), string(input.surface));
    case "arbitrateTypedSpans": return { ok: true, result: arbitrateTypedSpans(string(input.text),
      { ...emptyFields("none"), ...object(input.fields) }, input.profile as MoneyProfile) };
    case "money": {
      const parsed = parseMoney(string(input.text), string(input.profile) as MoneyProfile,
        input.slot === "balance" || input.slot === "availableBalance");
      return { ok: true, value: parsed.minor, currency: parsed.currency };
    }
    case "time": return { ok: true, value: parseTime(string(input.text)) };
    case "detect": {
      const detected = detectDiscriminators(string(input.text));
      return { roles: detected.roles, protectedTokens: detected.tokenIndices, quarantine: detected.roles.includes("otp") };
    }
    case "shape": return unknownShape(string(input.text));
    case "otpPolicy": return otpPolicy(input);
    case "inference": {
      const plan = guardInference(input as unknown as InferenceGuardInput);
      return { ...plan, payloadHex: plan.payload === null ? null : Buffer.from(plan.payload).toString("hex").toUpperCase() };
    }
    case "unknownSpeech": return unknownSpeech({ independentNonOtpEvidence: input.independentNonOtpEvidence === true });
    case "privacy": return auditOutbound(input.payloads as Record<string, unknown[]>, strings(input.canaries));
    case "sender": validateSender(string(input.key)); return { ok: true };
    case "source": {
      const identity = identifySource(sourceInput(input));
      return { key: identity.status === "public" ? identity.key : null,
        status: identity.status === "local" ? "local-only" : identity.status, public: identity.status === "public" };
    }
    case "speech": {
      const events = speechEvents(speechInput(input));
      return {
        senderFirst: events[0]?.phrase === "sender", sourceWarningFirst: events[0]?.phrase === "unknown-sender",
        money: events.some(event => ["money-left", "money-in", "reversal"].includes(event.phrase)),
        fee: events.some(event => event.phrase === "fee-charged"),
        balance: events.some(event => event.slot === "balance"),
        availableBalance: events.some(event => event.slot === "availableBalance"),
        code: events.some(event => event.slot === "reference" || event.value?.includes("123456")),
        name: events.some(event => event.phrase === "party-private") ? "offline"
          : events.some(event => event.phrase === "other-party") ? "fixed" : "none",
        tariffNote: events.some(event => event.phrase === "tariff-note"),
      };
    }
    case "prepareConfirmation": return prepareConfirmation(input as unknown as ConfirmationInput);
    case "prepareTeaching": return prepareTeaching(input as unknown as TeachingInput);
    case "balanceExport": {
      const tracker = new BalanceTracker();
      for (const event of array(input.events)) tracker.ingest(balanceEvent(event));
      return JSON.parse(tracker.exportState(input.now as number)) as unknown;
    }
    case "balanceRestore": {
      const serialized = typeof input.serialized === "string" ? input.serialized : JSON.stringify(input.state);
      const tracker = BalanceTracker.restoreState(serialized, input.now as number, input.coverageContinuous as boolean | undefined);
      const outcomes = array(input.events).map(event => tracker.ingest(balanceEvent(event)));
      return { outcomes, state: JSON.parse(tracker.exportState(input.finalNow as number)) as unknown };
    }
    case "balance": {
      const tracker = new BalanceTracker();
      if (input.previous !== null) tracker.ingest(balanceEvent(input.previous));
      const event = balanceEvent(input.event);
      const actual = tracker.ingest(event);
      const subsequent = input.subsequent === undefined ? undefined : tracker.ingest(balanceEvent(input.subsequent));
      return { ...actual, replay: actual.duplicate !== true,
        availableComparison: "availableComparison" in actual ? actual.availableComparison : "none",
        ...(subsequent === undefined ? {} : { subsequent }) };
    }
    case "readingSelection": {
      const records: ConfirmedReading[] = array(input.confirmedReadings).map(value => {
        const { digest, ...patch } = object(value);
        return { digest: string(digest), status: "confirmed", payload: { ...baseReading, ...patch } as Reading };
      });
      const senderPlan = input.plan as SenderPlan;
      await selectReading(senderPlan, records, baseTyping, { model: { key: baseReading.modelKey,
        modelVersion: baseReading.modelVersion, enabled: true, temperatureZeroVerified: true,
        requestedTemperature: 0 }, hash: string(input.hash), typingDigest: baseReading.typingDigest });
      return { ok: true, readingDigest: senderPlan.readingDigest };
    }
    case "sha256": {
      const data = Uint8Array.from(Buffer.from(string(input.hex), "hex"));
      return { byteLength: data.length, hash: await sha256(data) };
    }
    case "unicodeFile": {
      const data = await readFile(new URL(string(input.path), directory));
      return { byteLength: data.length, hash: await sha256(data) };
    }
    case "typingDigest": {
      const plan = typing(input.typing);
      return canonicalResult(typingCanonical(plan), await typingDigest(plan));
    }
    case "readingDigest": {
      const plan = typing(input.typing);
      const reading = input.reading as Reading;
      return canonicalResult(readingCanonical(reading, plan), await readingDigest(reading, plan));
    }
    case "accountTag": return { hash: await accountTag(string(input.hash), string(input.uid)) };
    case "senderDigest": return { hash: await senderDigest(string(input.key)) };
    case "behaviourDigest": return { hash: await behaviourDigest(string(input.senderHash), string(input.candidateHash), string(input.uid)) };
    default: throw new Error(`Undispatched shared operation: ${c.operation}`);
  }
}

function assertProjection(actual: unknown, expected: unknown, path = "result"): void {
  if (typeof expected === "object" && expected !== null && !Array.isArray(expected)) {
    const value = object(actual);
    for (const [key, expectedChild] of Object.entries(expected)) {
      assert.ok(Object.hasOwn(value, key), `${path}.${key} is missing`);
      assertProjection(value[key], expectedChild, `${path}.${key}`);
    }
  } else assert.deepEqual(actual, expected, path);
}

for (const family of families) {
  for (const vector of family.vectors) {
    assert.equal(new Set(vector.cases.map(c => c.name)).size, vector.cases.length, `${vector.id}: duplicate case names`);
    for (const c of vector.cases) {
      test(`${vector.id}/${c.name} [${c.operation}]`, async () => {
        let actual: unknown;
        try {
          actual = await dispatch(c);
        } catch (error) {
          if (!(error instanceof EngineError)) throw error;
          actual = { ok: false, stage: error.stage, validationCheck: error.validationCheck };
        }
        assertProjection(actual, superseded.has(c) ? superseded.get(c) : c.expected);
      });
    }
  }
}

test("shared fixture inventory includes every section-12 ID exactly once", () => {
  const ids = Object.entries({ U: 11, B: 19, C: 10, S: 12, T: 5, P: 20 })
    .flatMap(([family, count]) => Array.from({ length: count }, (_, index) => `${family}${String(index + 1).padStart(2, "0")}`));
  assert.equal(ids.length, 77);
  const named = allVectors.map(vector => vector.id).filter(id => /^[UBCSTP]\d{2}$/.test(id));
  assert.deepEqual(named.sort(), ids.sort());
  assert.equal(new Set(allVectors.map(vector => vector.id)).size, allVectors.length);
  assert.equal(families.find(family => family.family === "DIGEST")!.vectors.length, 13);
  assert.equal(families.find(family => family.family === "UNICODE")!.vectors.length, 6);
  assert.deepEqual(allVectors.filter(vector => vector.id === "EXPLAIN-PROMPT-REFUSE").flatMap(vector => vector.cases.map(c => c.name)), [
    "ascii-digit-anchor", "unicode-digit-anchor", "unicode-number-anchor", "extra-amount-key", "extra-reference-key",
    "too-few-slots", "too-many-slots", "malformed-header", "malformed-anchor-edge",
  ]);
});

test("number vectors add 200 distinct spellings and inverse forms per language", () => {
  const numbers = families.find(family => family.family === "NUMBERS")!;
  for (const lang of ["en", "fr", "sw", "hi", "ha", "ny"]) {
    const vector = numbers.vectors.find(vector => vector.id === `NUMBERS-${lang.toUpperCase()}`)!;
    assert.equal(vector.cases.filter(c => c.operation === "spell").length, 200);
    assert.equal(new Set(vector.cases.filter(c => c.operation === "spell").map(c => c.input.n)).size, 200);
    assert.equal(vector.cases.filter(c => c.operation === "parse").length, 200);
  }
});

test("number-language supersession is declared in fixture data", async () => {
  const more = object(JSON.parse(await readFile(new URL("numbers-more.json", directory), "utf8")) as unknown);
  assert.equal(array(more.supersedes).length, 1);
  assert.ok(allVectors.some(vector => vector.id === "NUMBERS-MORE-REJECT"));
});

test("B14 teaching adapter preserves classification and remote-block evidence", async () => {
  const base = allVectors.find(vector => vector.id === "B14")!.cases.find(c => c.operation === "teachGate")!;
  const allowed = { ...base.input, categoryAllowed: true };
  assert.deepEqual(await dispatch({ ...base, input: allowed }), { ok: true });
  for (const patch of [{ classificationAvailable: false }, { remoteBlocked: true }]) {
    await assert.rejects(dispatch({ ...base, input: { ...allowed, ...patch } }),
      (error: unknown) => error instanceof EngineError && error.stage === "category");
  }
});
