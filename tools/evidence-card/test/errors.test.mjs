// Missing and malformed receipts stop with a clear error; optional receipts
// (b2, release-audit) that are absent become pending, never an error.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildIndex, OPTIONAL_KINDS } from "../lib/index.mjs";
import { EvidenceBuildError } from "../lib/errors.mjs";
import { p1Fixture, b2Fixture, auditFixture, readingFixture, hex } from "./helpers.mjs";

// Write one+ receipts to a temp dir and return a configured runner.
function withReceipts(specs) {
  const dir = mkdtempSync(join(tmpdir(), "evidence-card-err-"));
  const configPath = join(dir, "config.json");
  const receipts = specs.map((s) => {
    const p = join(dir, s.name);
    if (s.content !== undefined) writeFileSync(p, s.content, "utf8");
    return { kind: s.kind, file: p };
  });
  writeFileSync(configPath, JSON.stringify({ receipts }, null, 2), "utf8");
  return { configPath, receipts };
}

async function rejects(specs, code) {
  const { configPath, receipts } = withReceipts(specs);
  await assert.rejects(() => buildIndex(configPath, { receipts }), (err) => {
    assert.ok(err instanceof EvidenceBuildError, `got ${err && err.name}: ${err && err.message}`);
    assert.equal(err.code, code);
    return true;
  });
}

test("missing required p1 receipt -> MISSING_RECEIPT", async () => {
  await rejects([{ kind: "p1", name: "p1.json", content: undefined }], "MISSING_RECEIPT");
});

test("malformed p1 (missing languages) -> MALFORMED_RECEIPT", async () => {
  const bad = { ...p1Fixture(), languages: undefined };
  await rejects(
    [{ kind: "p1", name: "p1.json", content: JSON.stringify(bad) }],
    "MALFORMED_RECEIPT",
  );
});

test("invalid JSON file -> clear error", async () => {
  await rejects(
    [{ kind: "p1", name: "p1.json", content: "{ not valid json" }],
    "MALFORMED_RECEIPT",
  );
});

test("malformed b2 (wrong version) -> MALFORMED_RECEIPT", async () => {
  const bad = { ...b2Fixture(), version: "MARRA-B2-2" };
  await rejects(
    [{ kind: "b2", name: "b2.json", content: JSON.stringify(bad) }],
    "MALFORMED_RECEIPT",
  );
});

test("malformed b2 (25 cases required) -> MALFORMED_RECEIPT", async () => {
  const bad = { ...b2Fixture(), cases: b2Fixture().cases.slice(0, 23) };
  await rejects(
    [{ kind: "b2", name: "b2.json", content: JSON.stringify(bad) }],
    "MALFORMED_RECEIPT",
  );
});

test("malformed reading-gate (calls not an array) -> MALFORMED_RECEIPT", async () => {
  const bad = { ...readingFixture(), calls: "not-an-array" };
  await rejects(
    [{ kind: "reading-gate", name: "r.json", content: JSON.stringify(bad) }],
    "MALFORMED_RECEIPT",
  );
});

test("malformed release-audit (empty checks) -> MALFORMED_RECEIPT", async () => {
  const bad = { ...auditFixture(), checks: [] };
  await rejects(
    [{ kind: "release-audit", name: "a.json", content: JSON.stringify(bad) }],
    "MALFORMED_RECEIPT",
  );
});

test("missing optional b2 receipt -> blocked/pending entry, no error", async () => {
  const { configPath, receipts } = withReceipts([{ kind: "b2", name: "b2.json", content: undefined }]);
  const entries = await buildIndex(configPath, { receipts });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].outcome, "blocked");
  assert.equal(entries[0].headline.pending, true);
});

test("missing optional release-audit receipt -> blocked/pending entry", async () => {
  const { configPath, receipts } = withReceipts([{ kind: "release-audit", name: "a.json", content: undefined }]);
  const entries = await buildIndex(configPath, { receipts });
  assert.equal(entries[0].outcome, "blocked");
  assert.equal(entries[0].headline.pending, true);
});

test("empty b2 receipt {} -> blocked/pending entry", async () => {
  const { configPath, receipts } = withReceipts([{ kind: "b2", name: "b2.json", content: "{}" }]);
  const entries = await buildIndex(configPath, { receipts });
  assert.equal(entries[0].outcome, "blocked");
  assert.equal(entries[0].headline.pending, true);
});

test("only b2 and release-audit are optional kinds", () => {
  assert.deepEqual([...OPTIONAL_KINDS].sort(), ["b2", "release-audit"]);
});

test("unknown receipt kind -> UNKNOWN_KIND", async () => {
  await rejects([{ kind: "not-a-kind", name: "x.json", content: "{}" }], "UNKNOWN_KIND");
});

test("config without receipts array -> BAD_CONFIG", async () => {
  await assert.rejects(
    () => buildIndex(join(tmpdir(), "c.json"), { receipts: "nope" }),
    (err) => err instanceof EvidenceBuildError && err.code === "BAD_CONFIG",
  );
});

test("a valid-but-failing receipt is NOT an error (FAIL stays FAIL)", async () => {
  const { configPath, receipts } = withReceipts([
    { kind: "p1", name: "p1.json", content: JSON.stringify(p1Fixture({ pass: false })) },
  ]);
  const entries = await buildIndex(configPath, { receipts });
  assert.equal(entries[0].outcome, "fail");
});
