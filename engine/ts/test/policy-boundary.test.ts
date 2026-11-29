import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { otpPolicy } from "../src/policy.js";
import { assertSemanticEvidence, installFrame, matchLibrary } from "../src/engine.js";
import { serialize } from "../src/canonical.js";
import { skeletonHash } from "../src/digests.js";

test("redacted empty or unusable bodies use P20 private speech without decoding the hidden content", async () => {
  const family = JSON.parse(await readFile(new URL("../../vectors/P.json", import.meta.url), "utf8")) as {
    vectors: { id: string; cases: { name: string; expected: unknown }[] }[];
  };
  const expected = family.vectors.find(vector => vector.id === "P20")!
    .cases.find(item => item.name === "redacted-no-signal")!.expected;
  for (const text of [null, undefined, "", "   ", "\ud800", "Your code is 123456"]) {
    assert.deepEqual(otpPolicy({ text, redacted: true, otpSignal: false }), expected);
  }
});

test("literal direction and kind evidence cannot be replaced by a non-movement claim", async () => {
  const anchors = ["Public bank posted debit ", " end"];
  assert.throws(() => assertSemanticEvidence(anchors, "none"), { stage: "direction" });
  const frame = await installFrame({ canonical: serialize(anchors), hash: await skeletonHash(anchors),
    typing: { version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount"] } });
  assert.throws(() => matchLibrary([{ frame, kind: "failed" }], "Public bank posted debit 10 end"), { stage: "kind" });
});
