import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { installFrame, matchLibrary, prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";
import { readingDigest } from "../src/digests.js";
import { selectReading, validateReading } from "../src/reading.js";
import type { Reading, ReadingContext, SenderPlan } from "../src/reading.js";
import { scan } from "../src/scanner.js";
import { speechEvents } from "../src/speech.js";
import type { SpeechInput } from "../src/speech.js";
import { emptyFields, validateTyping } from "../src/typing.js";
import type { Fields, TypingPlan } from "../src/typing.js";
import { hasNumber } from "../src/unicode.js";

interface FixtureFile {
  vectors: { id: string; cases: { name: string; input: unknown; expected: unknown }[] }[];
}

const [scannerFixtures, digestFixtures, builderFixtures] = await Promise.all(["S", "DIGEST", "B"].map(async (family) =>
  JSON.parse(await readFile(new URL(`../../vectors/${family}.json`, import.meta.url), "utf8")) as FixtureFile));

function sharedCase<Input, Expected>(file: FixtureFile, id: string, name: string): { input: Input; expected: Expected } {
  const vector = file.vectors.find((item) => item.id === id);
  assert.ok(vector, `missing shared vector ${id}`);
  const fixture = vector.cases.find((item) => item.name === name);
  assert.ok(fixture, `missing shared case ${id}/${name}`);
  return { input: fixture.input as Input, expected: fixture.expected as Expected };
}

const teaching = sharedCase<{ samples: string[]; verifiedInstitutionNames?: string[] }, { anchors: string[] }>(scannerFixtures, "S10", "structure");
const canonical = sharedCase<{ anchors: string[] }, { canonical: string; hash: string }>(scannerFixtures, "S10", "canonical");
const scanned = sharedCase<{ anchors: string[]; text: string; typing: TypingPlan }, { captures: string[] }>(scannerFixtures, "S10", "scan");
const extracted = sharedCase<{ captures: string[]; typing: TypingPlan }, { result: Fields }>(scannerFixtures, "S10", "extract");
const selection = sharedCase<{ plan: SenderPlan; hash: string }, { readingDigest: string }>(scannerFixtures, "S10", "confirmed-selection");
const arrival = sharedCase<Pick<SpeechInput, "kind" | "sender" | "action" | "offlineNameVoice">,
  { senderFirst: boolean; money: boolean; balance: boolean; code: boolean }>(scannerFixtures, "S10", "arrival");
const digest = sharedCase<{ reading: Reading; typing: TypingPlan }, { hash: string }>(digestFixtures, "DIGEST-READING-P", "construct-preimage");
const sender = sharedCase<{ key: string }, { hash: string }>(digestFixtures, "DIGEST-SENDER-KITE", "construct-preimage");
const dFrame = sharedCase<{ anchors: string[] }, { canonical: string; hash: string }>(digestFixtures, "C01-D", "construct-preimage");
const wrongCurrency = sharedCase<{ copiedValues: { text: string }[] }, { stage: string }>(builderFixtures, "B13", "wrong-profile");
const otpPhrase = sharedCase<{ text: string }, { quarantine: boolean }>(builderFixtures, "B19", "ha-otp-03");

validateTyping(scanned.input.typing, scanned.input.anchors.length - 1);
assert.ok(sender.input.key.startsWith("app:"));

function teachingInput(): TeachingInput {
  return {
    source: { kind: "app", package: sender.input.key.slice(4) },
    context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
    samples: teaching.input.samples.map((text) => {
      const captures = scan(scanned.input.anchors, text, scanned.input.typing).captures;
      const fields = emptyFields(scanned.input.typing.direction);
      scanned.input.typing.slots.forEach((slot, index) => {
        if (slot === "other") (fields.other ??= []).push(captures[index]);
        else if (slot !== "redacted") fields[slot] = captures[index];
      });
      return { text, extraction: { sourceVerified: true, unsupportedComposite: false, fields } };
    }),
    verifiedInstitutionNames: teaching.input.verifiedInstitutionNames,
    typing: { ...scanned.input.typing, slots: [...scanned.input.typing.slots] },
  };
}

function readingContext(): ReadingContext {
  return {
    model: { key: digest.input.reading.modelKey, modelVersion: digest.input.reading.modelVersion,
      enabled: true, temperatureZeroVerified: true, requestedTemperature: 0 },
    hash: selection.input.hash,
    typingDigest: selection.input.plan.typingDigest,
  };
}

test("S10 shared fixtures traverse teaching, installation, library matching, bound reading and speech", async () => {
  const input = teachingInput();
  const prepared = await prepareTeaching(input);
  assert.deepEqual(prepared.anchors, teaching.expected.anchors);
  assert.equal(prepared.canonical, canonical.expected.canonical);
  assert.equal(prepared.hash, canonical.expected.hash);
  assert.equal(prepared.typingDigest, selection.input.plan.typingDigest);
  assert.deepEqual(Object.keys(prepared).sort(), ["anchors", "canonical", "hash", "typing", "typingDigest"].sort());
  assert.equal(prepared.anchors.some(hasNumber), false);
  const serialized = JSON.stringify(prepared);
  for (const sample of input.samples) {
    assert.equal(serialized.includes(sample.text), false);
    assert.equal(serialized.includes(JSON.stringify(sample.extraction.fields)), false);
    for (const slot of input.typing.slots) {
      if (slot === "redacted") continue;
      const surface = sample.extraction.fields[slot];
      if (typeof surface === "string") assert.equal(serialized.includes(JSON.stringify(surface)), false);
    }
  }

  const frame = await installFrame(prepared);
  const matched = matchLibrary([{ frame, kind: digest.input.reading.kind }], scanned.input.text);
  assert.deepEqual(matched.captures, scanned.expected.captures);
  assert.deepEqual(matched.result.fields, extracted.expected.result);
  const context = readingContext();
  validateReading(digest.input.reading, matched.frame.typing, context);
  assert.equal(await readingDigest(digest.input.reading, matched.frame.typing, context), digest.expected.hash);
  const reading = await selectReading(selection.input.plan,
    [{ status: "confirmed", digest: digest.expected.hash, payload: digest.input.reading }], frame.typing, context);
  const events = speechEvents({ ...arrival.input, fields: matched.result.fields!, verified: true, reading });
  assert.equal(events[0].phrase === "sender", arrival.expected.senderFirst);
  assert.equal(events.some((event) => event.phrase === "money-left" || event.phrase === "money-in"), arrival.expected.money);
  assert.equal(events.some((event) => event.slot === "balance" || event.slot === "availableBalance"), arrival.expected.balance);
  assert.equal(events.some((event) => event.phrase === "secret-code"), arrival.expected.code);
  assert.equal(events.some((event) => event.value === matched.result.fields!.counterparty), false);
});

test("public teaching rejects OTP signals, source/category failures, composites and invalid institution metadata", async () => {
  const changes: { stage: string; change: (input: TeachingInput) => void }[] = [
    { stage: "sender-name", change: (input) => { input.verifiedInstitutionNames = ["Invalid7"]; } },
    { stage: "otp", change: (input) => { input.otpSignal = true; } },
    { stage: "otp", change: (input) => { input.uncertainCode = true; } },
    { stage: "source", change: (input) => { input.source = { kind: "paste" }; } },
    { stage: "source", change: (input) => { input.context.typingSourceVerified = false; } },
    { stage: "source", change: (input) => { input.samples[0].extraction.sourceVerified = false; } },
    { stage: "category", change: (input) => { input.context.categoryAllowed = false; } },
    { stage: "category", change: (input) => { input.context.remoteBlocked = true; } },
    { stage: "category", change: (input) => { input.context.classificationAvailable = false; } },
    { stage: "unsupported-composite", change: (input) => { input.samples[0].extraction.unsupportedComposite = true; } },
  ];
  for (const failure of changes) {
    const input = teachingInput();
    failure.change(input);
    await assert.rejects(prepareTeaching(input), { stage: failure.stage });
  }
});

test("copied personal constants veto preparation before a public object exists", async () => {
  const input = teachingInput();
  input.samples[0].extraction.fields.holderName = arrival.input.sender!;
  await assert.rejects(prepareTeaching(input), { stage: "copied-value" });
});

test("typed extraction must report the exact closed slot schema and agree with local captures", async () => {
  const mismatch = teachingInput();
  mismatch.samples[0].extraction.fields.amount = mismatch.samples[1].extraction.fields.amount;
  await assert.rejects(prepareTeaching(mismatch), { stage: "typing" });
  const extraField = teachingInput();
  Object.assign(extraField.samples[0].extraction.fields, { note: extraField.samples[0].text });
  await assert.rejects(prepareTeaching(extraField), { stage: "typing" });
  const missingField = teachingInput();
  delete (missingField.samples[0].extraction.fields as Partial<Fields>).phone;
  await assert.rejects(prepareTeaching(missingField), { stage: "typing" });
});

test("retained ISO literals cannot contradict a markerless money profile when the model omits raw currency", async () => {
  const input = teachingInput();
  for (const sample of input.samples) {
    sample.text = sample.text.replace(`${input.typing.direction} `,
      `${wrongCurrency.input.copiedValues[0].text} ${input.typing.direction} `);
  }

  await assert.rejects(prepareTeaching(input), { stage: wrongCurrency.expected.stage });
});

test("separated phrase constituents stay private without creating an OTP discriminator", async () => {
  const input = teachingInput();
  const [first, second] = otpPhrase.input.text.split(" ");
  for (const sample of input.samples) {
    const party = sample.extraction.fields.counterparty!;
    sample.text = sample.text.replace(` ${party} `, ` ${first} ${party} ${second} `);
    sample.extraction.fields.counterparty = `${first} ${party} ${second}`;
  }

  const prepared = await prepareTeaching(input);
  const frame = await installFrame(prepared);
  const result = matchLibrary([{ frame, kind: digest.input.reading.kind }], input.samples[0].text);
  assert.deepEqual(result.captures, scanned.expected.captures.map((capture, index) =>
    index === 1 ? `${first} ${capture} ${second}` : capture));
});

test("D stays a scanner fixture and cannot be prepared or installed as a released frame", async () => {
  const input = teachingInput();
  for (const sample of input.samples) sample.text = sample.text.replace(scanned.input.anchors[0], dFrame.input.anchors[0]);

  await assert.rejects(prepareTeaching(input), { stage: "negative-corpus" });
  await assert.rejects(installFrame({ hash: dFrame.expected.hash, canonical: dFrame.expected.canonical, typing: input.typing }), { stage: "negative-corpus" });
});

test("selected reading payload must reproduce the bound confirmed digest", async () => {
  const prepared = await prepareTeaching(teachingInput());
  const changed: Reading = { ...digest.input.reading,
    steps: digest.input.reading.steps.filter((step) => step.phrase !== "party-private") };
  await assert.rejects(selectReading(selection.input.plan,
    [{ status: "confirmed", digest: digest.expected.hash, payload: changed }], prepared.typing, readingContext()), { stage: "binding" });
  await assert.rejects(selectReading(selection.input.plan, [], prepared.typing, readingContext()), { stage: "binding" });
  const duplicate = { status: "confirmed" as const, digest: digest.expected.hash, payload: digest.input.reading };
  await assert.rejects(selectReading(selection.input.plan, [duplicate, duplicate], prepared.typing, readingContext()), { stage: "binding" });
});

test("installation verifies the canonical hash and library matching requires an installed object", async () => {
  const prepared = await prepareTeaching(teachingInput());
  await assert.rejects(installFrame({ ...prepared, hash: prepared.hash.toLowerCase() }), { stage: "hash" });
  const frame = await installFrame(prepared);
  assert.throws(() => matchLibrary([{ frame: { ...frame }, kind: digest.input.reading.kind }], scanned.input.text), { stage: "installation" });
});
