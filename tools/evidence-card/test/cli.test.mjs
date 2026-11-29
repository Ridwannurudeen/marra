// End-to-end: build.mjs writes the index and all cards, exits 0 on success and
// non-zero with a clear message on a missing required receipt.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { p1Fixture, teachingFixture } from "./helpers.mjs";

const BUILD = join(dirname(fileURLToPath(import.meta.url)), "..", "build.mjs");

function runner(fixtureFiles) {
  const dir = mkdtempSync(join(tmpdir(), "evidence-card-cli-"));
  const out = join(dir, "out");
  const receipts = fixtureFiles.map(([kind, name, content]) => {
    const p = join(dir, name);
    writeFileSync(p, JSON.stringify(content, null, 2), "utf8");
    return { kind, file: p };
  });
  const configPath = join(dir, "config.json");
  writeFileSync(configPath, JSON.stringify({ receipts }, null, 2), "utf8");
  return { dir, out, configPath };
}

test("build.mjs writes evidence-index.json and cards, exit 0", () => {
  const { out, configPath } = runner([
    ["p1", "p1.json", p1Fixture()],
    ["teaching-gate", "t.json", teachingFixture()],
  ]);
  const res = spawnSync(process.execPath, [BUILD, "--config", configPath, "--out", out], { encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr || res.stdout);

  const index = JSON.parse(readFileSync(join(out, "evidence-index.json"), "utf8"));
  assert.equal(index.receipts.length, 2);
  assert.equal(index.receipts[0].kind, "p1");
  assert.equal(index.receipts[1].kind, "teaching-gate");

  for (const name of [
    "card-01-p1-1920x1080.svg", "card-01-p1-1080x1920.svg",
    "card-02-teaching-gate-1920x1080.svg", "card-02-teaching-gate-1080x1920.svg",
    "combined-1920x1080.svg", "combined-1080x1920.svg",
  ]) {
    assert.ok(existsSync(join(out, name)), `missing ${name}`);
  }

  // Cards are real SVG documents with embedded fonts.
  const svg = readFileSync(join(out, "card-01-p1-1920x1080.svg"), "utf8");
  assert.match(svg, /<svg /);
  assert.match(svg, /data:font\/woff2;base64,/);
  assert.match(svg, /FAIL/); // p1 is a FAIL and reads as FAIL
});

test("build.mjs exits non-zero with a clear message on a missing required receipt", () => {
  const dir = mkdtempSync(join(tmpdir(), "evidence-card-cli-"));
  const configPath = join(dir, "config.json");
  writeFileSync(
    configPath,
    JSON.stringify({ receipts: [{ kind: "p1", file: join(dir, "missing.json") }] }, null, 2),
    "utf8",
  );
  const res = spawnSync(process.execPath, [BUILD, "--config", configPath, "--out", join(dir, "out")], { encoding: "utf8" });
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /missing receipt/);
});

test("build.mjs printing a help line for bad args", () => {
  const res = spawnSync(process.execPath, [BUILD], { encoding: "utf8" });
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /--config/);
});
