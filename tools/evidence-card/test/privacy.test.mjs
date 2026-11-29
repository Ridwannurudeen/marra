// Privacy plants: a device serial, a local path, an email and an alert text are
// planted in fictional receipts and must never reach the index JSON or any SVG.
import test from "node:test";
import assert from "node:assert/strict";
import { stableStringify } from "../lib/summary.mjs";
import { renderCard, renderCombined } from "../lib/card.mjs";
import {
  p1Fixture, teachingFixture, readingFixture, replayFixture, b2Fixture, auditFixture,
  buildReceipts, PLANTED_SERIAL, PLANTED_PATH, PLANTED_EMAIL, PLANTED_ALERT,
} from "./helpers.mjs";

const PLANTS = [PLANTED_SERIAL, PLANTED_PATH, PLANTED_EMAIL, PLANTED_ALERT];

test("planted secrets never reach the index or any card", async () => {
  const { entries } = await buildReceipts([
    { kind: "p1", name: "p1.json", content: p1Fixture({ extra: { operatorEmail: PLANTED_EMAIL, alertText: PLANTED_ALERT } }) },
    { kind: "teaching-gate", name: "t.json", content: teachingFixture({}) },
    { kind: "reading-gate", name: "r.json", content: readingFixture({}) },
    { kind: "p1-replay", name: "replay.json", content: replayFixture({}) },
    { kind: "b2", name: "b2.json", content: b2Fixture({ correct: 25 }) },
    { kind: "release-audit", name: "a.json", content: auditFixture({}) },
  ]);

  const artifacts = [stableStringify({ receipts: entries })];
  for (const e of entries) {
    artifacts.push(renderCard(e, "landscape"));
    artifacts.push(renderCard(e, "portrait"));
  }
  artifacts.push(renderCombined(entries, "landscape"));
  artifacts.push(renderCombined(entries, "portrait"));

  for (const blob of artifacts) {
    for (const p of PLANTS) {
      assert.ok(!blob.includes(p), `planted value "${p}" leaked into an output`);
    }
  }
});

test("the literal field name 'serial' never appears in the index", async () => {
  const { entries } = await buildReceipts([
    { kind: "p1", name: "p1.json", content: p1Fixture() },
  ]);
  const json = stableStringify({ receipts: entries });
  assert.ok(!json.includes("serial"), "index contains the word 'serial'");
});

test("p1 indexes the allowlisted languages and nothing beyond them", async () => {
  const { entries } = await buildReceipts([
    { kind: "p1", name: "p1.json", content: p1Fixture({ extra: { operatorEmail: PLANTED_EMAIL } }) },
  ]);
  const json = stableStringify({ receipts: entries });
  assert.ok(!json.includes("operatorEmail"));
  assert.ok(!json.includes(PLANTED_EMAIL));
  // the language codes en/fr are present, and so is the frozen line
  assert.ok(json.includes('"en"'));
  assert.ok(json.includes('"fr"'));
  assert.ok(json.includes('"passLinePercent"'));
});
