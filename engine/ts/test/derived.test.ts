import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const checker = fileURLToPath(new URL("../../scripts/check-derived.py", import.meta.url));
const directory = new URL("../../vectors/", import.meta.url);
interface DerivedCase {
  name: string;
  derived?: string;
  input: { hex?: string };
  expected: { hash?: string; hex?: string; byteLength?: number };
}
interface Fixture { vectors: { id: string; cases: DerivedCase[] }[] }

test("exactly the eight unprinted U/C hashes carry derivation provenance", async () => {
  const cases: string[] = [];
  const derivedCases = ["U05/flag-canonical", "U05/skin-tone-canonical", "U05/vs16-canonical",
    "U05/no-vs16-canonical", "U10/Straße-canonical", "U10/STRASSE-canonical", "C05/terminal-lf-bytes", "C05/bom-bytes"];
  for (const file of ["U.json", "C.json"]) {
    const fixture: Fixture = JSON.parse(await readFile(new URL(file, directory), "utf8"));
    for (const vector of fixture.vectors) for (const c of vector.cases) {
      if (!c.expected.hash) continue;
      assert.equal(c.derived, derivedCases.includes(`${vector.id}/${c.name}`) ? "sha256(hex)" : undefined, `${vector.id}/${c.name}`);
      if (c.derived) cases.push(`${vector.id}/${c.name}`);
    }
  }
  assert.deepEqual(cases, derivedCases);
});

test("exactly the two unprinted ER3 hashes carry derivation provenance", async () => {
  const cases: string[] = [];
  const derivedCases = ["ER3-CLOSED-TEMPLATES/debit-canonical-bytes", "ER3-CLOSED-TEMPLATES/credit-canonical-bytes"];
  const fixture: Fixture = JSON.parse(await readFile(new URL("ER3.json", directory), "utf8"));
  for (const vector of fixture.vectors) for (const c of vector.cases) {
    if (!c.expected.hash) continue;
    assert.equal(c.derived, derivedCases.includes(`${vector.id}/${c.name}`) ? "sha256(hex)" : undefined, `${vector.id}/${c.name}`);
    if (c.derived) cases.push(`${vector.id}/${c.name}`);
  }
  assert.deepEqual(cases, derivedCases);
});

test("Python hashlib checker validates every repository derived hash", () => {
  const result = spawnSync("python", [checker], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Checked 10 derived hashes\./);
});

test("derived checker rejects corrupted hashes, invalid hex, lengths and unknown derivations", async () => {
  const temp = await mkdtemp(join(tmpdir(), "marra-derived-"));
  try {
    const fixture: Fixture = JSON.parse(await readFile(new URL("C.json", directory), "utf8"));
    const original = fixture.vectors.find(v => v.id === "C05")!.cases.find(c => c.name === "terminal-lf-bytes")!;
    for (const mutation of ["hash", "hex", "length", "derivation"]) {
      const c = structuredClone(original);
      c.derived = "sha256(hex)";
      if (mutation === "hash") c.expected.hash = "0".repeat(64);
      if (mutation === "hex") c.input.hex = "GG";
      if (mutation === "length") c.expected.byteLength = 0;
      if (mutation === "derivation") c.derived = "sha256(text)";
      const path = join(temp, `${mutation}.json`);
      await writeFile(path, JSON.stringify({ vectors: [{ id: "C05", cases: [c] }] }));
      const result = spawnSync("python", [checker, path], { encoding: "utf8" });
      assert.equal(result.status, 1, `${mutation}: ${result.stderr}`);
      assert.match(result.stderr, /C05\/terminal-lf-bytes/);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
