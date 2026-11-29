// Exact headline numbers from small fictional fixtures, one per kind, plus the
// rule that a FAIL is never recomputed into a better verdict.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hex, p1Fixture, teachingFixture, readingFixture, replayFixture,
  b2Fixture, auditFixture, buildReceipts,
} from "./helpers.mjs";

function one(entries) {
  assert.equal(entries.length, 1);
  return entries[0];
}

test("p1: correct/total per language, frozen 90% line, honest FAIL", async () => {
  const { entries } = await buildReceipts([{ kind: "p1", name: "p1.json", content: p1Fixture({ pass: false }) }]);
  const e = one(entries);
  assert.equal(e.kind, "p1");
  assert.equal(e.outcome, "fail");
  assert.equal(e.headline.passLinePercent, 90);
  assert.deepEqual(e.headline.languages.en, { correct: 3, total: 4, accuracy: 75, pass: false });
  assert.deepEqual(e.headline.languages.fr, { correct: 2, total: 2, accuracy: 100, pass: true });
  assert.deepEqual(e.observedInference, { ON_DEVICE: 10, UNRESOLVED: 1 });
  assert.equal(e.model, "nano-v4-full");
  assert.equal(e.version, "0.9.1");
  assert.equal(e.requestedInference, "ONLY_ON_DEVICE");
  assert.equal(e.hashes.appApkSha256, hex("APPAPK"));
  assert.equal(e.hashes.testApkSha256, hex("TESTAPK"));
  assert.equal(e.hashes.fixtureSha256, hex("FIXTURE"));
});

test("p1: a passing receipt maps to pass", async () => {
  const { entries } = await buildReceipts([{ kind: "p1", name: "p1.json", content: p1Fixture({ pass: true }) }]);
  assert.equal(one(entries).outcome, "pass");
});

test("p1: receipt SHA-256 matches the file bytes", async () => {
  const { entries, dir } = await buildReceipts([{ kind: "p1", name: "p1.json", content: p1Fixture() }]);
  const bytes = readFileSync(join(dir, "p1.json"));
  const want = createHash("sha256").update(bytes).digest("hex");
  assert.equal(one(entries).receiptSha256, want);
});

test("teaching-gate: 5 passed / 6 planned, pass", async () => {
  const { entries } = await buildReceipts([
    { kind: "teaching-gate", name: "t.json", content: teachingFixture({ pass: true, passedSets: 5, plannedSets: 6 }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "pass");
  assert.deepEqual(e.headline, {
    passedSets: 5, failedSets: 1, plannedSets: 6, completedSets: 6, requiredPassedSets: 5,
  });
  assert.equal(e.schemaVersion, 6);
  assert.equal(e.requestedInference, "ONLY_ON_DEVICE");
  assert.equal(e.version, "0.9.1");
});

test("teaching-gate: 4/6 stays FAIL, never softened", async () => {
  const { entries } = await buildReceipts([
    { kind: "teaching-gate", name: "t.json", content: teachingFixture({ pass: false, passedSets: 4, plannedSets: 6 }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "fail");
  assert.equal(e.headline.passedSets, 4);
  assert.equal(e.headline.plannedSets, 6);
});

test("reading-gate: cases x sessions, digests identical, probes", async () => {
  const { entries } = await buildReceipts([
    { kind: "reading-gate", name: "r.json", content: readingFixture({ pass: false, cases: ["debit", "credit"], sessions: 3 }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "fail");
  assert.equal(e.headline.cases, 2);
  assert.equal(e.headline.sessions, 3);
  assert.equal(e.headline.digestsIdentical, true);
  assert.equal(e.headline.probesCompleted, 2);
  assert.equal(e.headline.probesPlanned, 2);
  assert.equal(e.headline.completedReadingCalls, 6);
  assert.equal(e.headline.plannedReadingCalls, 6);
  assert.equal(e.model, "nano-v4-full");
  assert.equal(e.version, "0.9.1");
  assert.deepEqual(e.observedInference, { ON_DEVICE: 6 });
});

test("reading-gate: a varied digest flips digestsIdentical to false", async () => {
  const { entries } = await buildReceipts([
    { kind: "reading-gate", name: "r.json", content: readingFixture({ sessions: 3, varyCase: "debit" }) },
  ]);
  const e = one(entries);
  assert.equal(e.headline.digestsIdentical, false);
  assert.deepEqual(e.observedInference, { ON_DEVICE: 6, UNRESOLVED: 1 });
});

test("p1-replay: allCasesMatched -> pass, with per-language counts", async () => {
  const { entries } = await buildReceipts([
    { kind: "p1-replay", name: "replay.json", content: replayFixture({ allCasesMatched: true }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "pass");
  assert.equal(e.headline.allCasesMatched, true);
  assert.deepEqual(e.headline.languages.en, { replayed: "3/4", recorded: "3/4", match: true });
  assert.deepEqual(e.headline.languages.fr, { replayed: "2/2", recorded: "2/2", match: true });
  assert.equal(e.model, null);
});

test("p1-replay: a mismatch is a FAIL, not pass", async () => {
  const { entries } = await buildReceipts([
    { kind: "p1-replay", name: "replay.json", content: replayFixture({ allCasesMatched: false }) },
  ]);
  assert.equal(one(entries).outcome, "fail");
});

test("b2: clean run -> 25 correct, IN_CLOUD 25, 0 leaks, pass", async () => {
  const { entries } = await buildReceipts([
    { kind: "b2", name: "b2.json", content: b2Fixture({ correct: 25, leaks: 0 }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "pass");
  assert.equal(e.headline.correct, 25);
  assert.equal(e.headline.inCloud, 25);
  assert.equal(e.headline.leaks, 0);
  assert.equal(e.headline.total, 25);
  assert.equal(e.headline.pending, false);
  assert.deepEqual(e.observedInference, { IN_CLOUD: 25 });
  assert.equal(e.requestedInference, "PREFER_ON_DEVICE");
  assert.equal(e.model, "gemini-2.5-flash");
  assert.equal(e.hashes.captureSha256, hex("CAPTURE"));
});

test("b2: 19 correct + a leak -> FAIL, not pass", async () => {
  const { entries } = await buildReceipts([
    { kind: "b2", name: "b2.json", content: b2Fixture({ correct: 19, leaks: 2 }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "fail");
  assert.equal(e.headline.correct, 19);
  assert.equal(e.headline.leaks, 2);
});

test("release-audit: all-pass -> pass", async () => {
  const { entries } = await buildReceipts([
    { kind: "release-audit", name: "a.json", content: auditFixture({ results: ["pass", "pass", "pass"] }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "pass");
  assert.equal(e.headline.checksPassed, 3);
  assert.equal(e.headline.checksTotal, 3);
  assert.equal(e.headline.checksBlocked, 0);
  assert.equal(e.headline.checksFailed, 0);
  assert.equal(e.hashes.toolSha256, hex("AUDITTOOL"));
});

test("release-audit: a fail wins over a blocked check", async () => {
  const { entries } = await buildReceipts([
    { kind: "release-audit", name: "a.json", content: auditFixture({ results: ["pass", "blocked", "fail"] }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "fail");
  assert.equal(e.headline.checksBlocked, 1);
  assert.equal(e.headline.checksFailed, 1);
});

test("release-audit: blocked only (no fail) -> blocked", async () => {
  const { entries } = await buildReceipts([
    { kind: "release-audit", name: "a.json", content: auditFixture({ results: ["pass", "blocked", "pass"] }) },
  ]);
  const e = one(entries);
  assert.equal(e.outcome, "blocked");
  assert.equal(e.headline.checksPassed, 2);
  assert.equal(e.headline.checksBlocked, 1);
});
