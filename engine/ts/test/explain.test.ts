import assert from "node:assert/strict";
import test from "node:test";
import { serialize } from "../src/canonical.js";
import { readingDigest } from "../src/digests.js";
import { composeReading, explainPrompt } from "../src/reading.js";
import type { TypingPlan } from "../src/typing.js";

const skeleton = serialize(["Kite Bank posted debit ", " to ", " balance ", " end"]);
const typing: TypingPlan = { version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"] };
const context = { skeleton, model: { key: "fixture-model", modelVersion: "fixture-v-one", enabled: true,
  temperatureZeroVerified: true, requestedTemperature: 0 } };

test("explain-a uses only the public canonical skeleton and an ordered locked typing plan", () => {
  const prompt = explainPrompt(skeleton, typing);
  assert.equal(prompt, explainPrompt(skeleton, { slots: [...typing.slots], moneyProfile: "NGN_DOT", direction: "debit", version: "TYPING-A" }));
  assert.ok(prompt.startsWith("explain-a\n"));
  assert.throws(() => explainPrompt(skeleton, { ...typing, amount: "938271.49" } as TypingPlan), { stage: "typing" });
  assert.throws(() => explainPrompt(skeleton.replace("posted debit", "posted debit 938271"), typing), { stage: "number-literal" });
});

test("code composition reproduces DIGEST-READING-P without model-written steps", async () => {
  const payload = await composeReading({ kind: "debit", feeMode: "none" }, typing, context);
  assert.equal(await readingDigest(payload, typing), "D117F7946E39D642DA5B2095511C0792FF3D6ABF68E7AB9A195CCA5DD3633AC2");
  await assert.rejects(composeReading({ kind: "debit", feeMode: "none", steps: [] }, typing, context), { stage: "reading" });
  await assert.rejects(composeReading({ kind: "credit", feeMode: "none" }, typing, context), { stage: "reading" });
});

test("composition refuses invented kind evidence and changed public identities", async () => {
  await assert.rejects(composeReading({ kind: "debit", feeMode: "none" }, typing,
    { ...context, skeleton: skeleton.replace("posted debit", "posted notice") }), { stage: "kind" });
  await assert.rejects(composeReading({ kind: "debit", feeMode: "none" }, typing,
    { ...context, hash: "F".repeat(64) }), { stage: "reading" });
  await assert.rejects(composeReading({ kind: "debit", feeMode: "none" }, typing,
    { ...context, model: { ...context.model, enabled: false } }), { stage: "reading" });
});
