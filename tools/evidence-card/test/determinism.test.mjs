// Determinism: the same inputs produce byte-identical index JSON and SVG.
import test from "node:test";
import assert from "node:assert/strict";
import { stableStringify } from "../lib/summary.mjs";
import { renderCard, renderCombined, escapeXml } from "../lib/card.mjs";
import { p1Fixture, teachingFixture, readingFixture, replayFixture, b2Fixture, auditFixture, buildReceipts } from "./helpers.mjs";

const SPECS = [
  { kind: "p1", name: "p1.json", content: p1Fixture() },
  { kind: "teaching-gate", name: "t.json", content: teachingFixture() },
  { kind: "reading-gate", name: "r.json", content: readingFixture() },
  { kind: "p1-replay", name: "replay.json", content: replayFixture() },
  { kind: "b2", name: "b2.json", content: b2Fixture({ correct: 22, leaks: 0 }) },
  { kind: "release-audit", name: "a.json", content: auditFixture({ results: ["pass", "blocked", "pass"] }) },
];

function allArtifacts(entries) {
  const out = [stableStringify({ receipts: entries })];
  for (const e of entries) {
    out.push(renderCard(e, "landscape"), renderCard(e, "portrait"));
  }
  out.push(renderCombined(entries, "landscape"), renderCombined(entries, "portrait"));
  return out;
}

test("two builds of identical inputs are byte-identical", async () => {
  const a = await buildReceipts(SPECS);
  const b = await buildReceipts(SPECS);
  const aa = allArtifacts(a.entries);
  const bb = allArtifacts(b.entries);
  assert.equal(aa.length, bb.length);
  for (let i = 0; i < aa.length; i++) {
    assert.equal(aa[i], bb[i], `artifact ${i} differs between identical builds`);
  }
});

test("stableStringify sorts keys so field order cannot change the output", async () => {
  const { entries } = await buildReceipts(SPECS);
  const s1 = stableStringify({ receipts: entries });
  const s2 = stableStringify({ receipts: entries.map((e) => ({ ...e })) });
  assert.equal(s1, s2);
});

test("escapeXml neutralizes special characters", () => {
  assert.equal(escapeXml(`a<b>&"c"`), "a&lt;b&gt;&amp;&quot;c&quot;");
});
