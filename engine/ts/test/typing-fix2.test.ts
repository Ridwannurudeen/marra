import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildStructure } from "../src/builder.js";
import { readingDigest } from "../src/digests.js";
import { deriveTyping, installFrame, matchesTypingCapture, matchLibrary, prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";
import { validateReading } from "../src/reading.js";
import type { Reading } from "../src/reading.js";
import { speechEvents } from "../src/speech.js";
import { normalize } from "../src/unicode.js";

interface Fixture { name: string; input: TeachingInput }
const family = JSON.parse(await readFile(new URL("../../vectors/TYPING-FIX2.json", import.meta.url), "utf8")) as {
  vectors: { cases: Fixture[] }[];
};
const cases = family.vectors[0].cases;

function kopaWithPrefix(prefix: string): TeachingInput {
  const input = structuredClone(cases.find(item => item.name === "host-kopa-credit")!.input);
  for (const sample of input.samples) {
    sample.text = sample.text.replace("TRF FROM ", prefix + " ");
    sample.extraction.fields.counterparty = sample.extraction.fields.counterparty!.replace("TRF FROM ", prefix + " ");
  }
  return input;
}
for (const prefix of ["TRANSFER FROM", "VIREMENT DE", "TrF fRoM"]) {
  test(`teaching and reading keep the full counterparty after the public ${prefix} label`, async () => {
    const input = kopaWithPrefix(prefix);
    const first = input.samples[0];
    first.text = first.text.replace(prefix + " ", prefix + " BANK ");
    first.extraction.fields.counterparty = first.extraction.fields.counterparty!.replace(prefix + " ", prefix + " BANK ");
    const prepared = await prepareTeaching(input);
    assert(prepared.anchors.some(anchor => anchor.endsWith(" " + prefix + " ")));
    const frame = await installFrame(prepared);
    const matched = matchLibrary([{ frame, kind: "credit" }], first.text);
    const name = first.extraction.fields.counterparty!.slice(prefix.length + 1);
    assert(name.startsWith("BANK "));
    assert.equal(matched.result.fields!.counterparty, name);
    assert(!prepared.canonical.includes(name));
  });
}
for (const fieldPrefix of ["BANK", "TRANSFER FROM BANK"]) {
  test(`a retained BANK in the copied counterparty ${fieldPrefix} is vetoed by prepareTeaching itself`, async () => {
    const input = kopaWithPrefix("TRANSFER FROM BANK");
    for (const sample of input.samples) sample.extraction.fields.counterparty =
      sample.extraction.fields.counterparty!.replace("TRANSFER FROM BANK ", fieldPrefix + " ");
    await assert.rejects(prepareTeaching(input), { stage: "copied-value" });
  });
}
test("public labels require a nonempty counterparty capture and never shorten a different role", () => {
  assert.equal(matchesTypingCapture("", "TRF FROM", "counterparty", "NGN_DOT", "TRF FROM "), false);
  for (const slot of ["holderName", "branch", "other"] as const) {
    assert.equal(matchesTypingCapture("Vezqari", "TRF FROM Vezqari", slot, "NGN_DOT", "TRF FROM "), false);
  }
});

for (const fixture of cases.filter(c => c.name.startsWith("host-"))) {
  test(`${fixture.name} uses P1 truth through real derivation, teaching, installation, reader and speech`, async () => {
    const input = structuredClone(fixture.input);
    const structure = buildStructure(input.samples.map(sample => sample.text), input.verifiedInstitutionNames);
    const derivation = deriveTyping(structure, structure.samples.map(text => ({
      fields: input.samples.find(sample => normalize(sample.text) === text)!.extraction.fields,
      moneyProfile: input.typing.moneyProfile,
    })));
    let fallbackCalls = 0;
    input.typing.slots = derivation.slots.map(slot => {
      if (slot !== null) return slot;
      fallbackCalls++;
      return "other";
    });
    assert.equal(fallbackCalls, 0);
    const prepared = await prepareTeaching(input);
    assert.deepEqual(prepared.typing, fixture.input.typing);
    const published = JSON.stringify(prepared);
    for (const sample of input.samples) {
      for (const [slot, value] of Object.entries(sample.extraction.fields)) {
        if (slot === "direction" || slot === "currency" || value === null) continue;
        for (const surface of typeof value === "string" ? [value] : value) {
          assert.equal(prepared.canonical.includes(normalize(surface)), false);
          assert.equal(prepared.anchors.some(anchor => anchor.includes(normalize(surface))), false);
        }
      }
    }
    const frame = await installFrame(prepared);
    const match = matchLibrary([{ frame, kind: prepared.typing.direction }], input.samples[0].text);
    const reading: Reading = {
      version: "READING-A", hash: prepared.hash, typingDigest: prepared.typingDigest,
      promptVersion: "explain-a", phrasebookVersion: "PHRASEBOOK-A", modelKey: "synthetic",
      modelVersion: "1", temperature: 0, kind: prepared.typing.direction as "debit" | "credit",
      effect: prepared.typing.direction, feeMode: prepared.typing.slots.includes("fee") ? "included" : "none",
      steps: [{ phrase: prepared.typing.direction === "debit" ? "money-left" : "money-in", slot: "amount" }],
      tariffId: "none", tariffPage: 0,
    };
    validateReading(reading, prepared.typing);
    assert.equal((await readingDigest(reading, prepared.typing)).length, 64);
    const speech = speechEvents({ kind: reading.kind, fields: match.result.fields!, verified: true, action: "arrival", reading });
    for (const [index, slot] of prepared.typing.slots.entries()) {
      if (slot !== "redacted") continue;
      const surface = structure.captures[0][index];
      assert.equal(published.includes(surface), false);
      assert.equal(match.captures[index], "");
      assert.equal(match.result.captures[index], "");
      assert.equal(JSON.stringify(match).includes(surface), false);
      assert.equal(JSON.stringify(speech).includes(surface), false);
    }
  });
}

test("a redacted constant never becomes a reading slot or a retained reader value", async () => {
  const input = cases.find(c => c.name === "redacted-constant")!.input;
  const prepared = await prepareTeaching(input);
  const frame = await installFrame(prepared);
  const match = matchLibrary([{ frame, kind: "debit" }], input.samples[0].text);
  assert.equal(match.captures[0], "");
  assert.equal(match.result.captures[0], "");
  assert.equal(JSON.stringify(prepared).includes("Fictional Institution"), false);
  assert.equal(JSON.stringify(match).includes("Fictional Institution"), false);
  const reading = {
    version: "READING-A", hash: prepared.hash, typingDigest: prepared.typingDigest,
    promptVersion: "explain-a", phrasebookVersion: "PHRASEBOOK-A", modelKey: "synthetic", modelVersion: "1",
    temperature: 0, kind: "debit", effect: "debit", feeMode: "none",
    steps: [{ phrase: "money-left", slot: "amount" }, { phrase: "party-private", slot: "redacted" }],
    tariffId: "none", tariffPage: 0,
  };
  assert.throws(() => validateReading(reading, prepared.typing), { stage: "reading" });
});
