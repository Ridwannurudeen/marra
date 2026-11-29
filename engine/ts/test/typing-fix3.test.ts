import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildStructure } from "../src/builder.js";
import * as engine from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";
import { EngineError } from "../src/errors.js";
import { PUBLIC_WORDS } from "../src/lexicon.js";
import type { CapturableSlot, MoneyProfile, TypingSlot } from "../src/typing.js";
import { fold, normalize } from "../src/unicode.js";

interface Fixture {
  name: string;
  input: TeachingInput;
  expectedSlots: (TypingSlot | null)[];
  repairSamples: number[];
  refusal?: string;
}
interface FallbackCase {
  name: string;
  structure: { anchors: string[]; captures: string[][] };
  slots: (TypingSlot | null)[];
  blankIndex: number;
  moneyProfile: MoneyProfile;
  expected: { before: string[]; after: string[]; availableRoles: CapturableSlot[] };
}
const data = JSON.parse(await readFile(new URL("../../vectors/TYPING-FIX3.json", import.meta.url), "utf8")) as {
  defects: Fixture[];
  fallbackCases: FallbackCase[];
};
for (const fixture of data.defects) {
  test(`typing fix 3 ${fixture.name} derives and prepares through unchanged checks`, async () => {
    const input = structuredClone(fixture.input);
    const structure = buildStructure(input.samples.map(sample => sample.text));
    const extractions = structure.samples.map(text => ({
      fields: input.samples.find(sample => normalize(sample.text) === text)!.extraction.fields,
      moneyProfile: input.typing.moneyProfile,
    }));
    const result = engine.deriveTyping(structure, extractions);
    assert.deepEqual(result.slots, fixture.expectedSlots);
    assert.deepEqual(engine.typingRepairSamples(structure, extractions), fixture.repairSamples);
    if (fixture.refusal !== undefined) {
      await assert.rejects(engine.prepareTeaching(input), error =>
        error instanceof EngineError && error.validationCheck === fixture.refusal);
      return;
    }
    assert.equal(result.unresolved.length, 0);
    input.typing.slots = result.slots as TypingSlot[];
    const prepared = await engine.prepareTeaching(input);
    for (const sample of input.samples) {
      for (const [slot, value] of Object.entries(sample.extraction.fields)) {
        if (["direction", "currency"].includes(slot) || value === null) continue;
        for (const surface of Array.isArray(value) ? value : [value]) {
          assert.equal(prepared.anchors.some(anchor => anchor.includes(normalize(surface))), false);
        }
      }
    }
  });
}

for (const fixture of data.fallbackCases) {
  test(`typing fix 3 fallback ${fixture.name}`, () => {
    const context = engine.typingFallbackContext(fixture.structure, fixture.slots, fixture.blankIndex, fixture.moneyProfile);
    assert.deepEqual(context, fixture.expected);
    for (const token of [...context.before, ...context.after]) assert.ok(PUBLIC_WORDS.has(fold(token)));
  });
}
