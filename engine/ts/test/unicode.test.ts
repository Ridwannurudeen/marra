import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { EngineError } from "../src/errors.js";
import {
  assertCharacters, category, compareUtf8, decimal, fold, hasNumber,
  nfc, normalize, tokenize, utf8, validateCapture,
} from "../src/unicode.js";

const source = new URL("../../unicode/15.1.0/", import.meta.url);
const whitespace = [9, 10, 11, 12, 13, 32, 133, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288];
const ordinary = "Kite Bank debit 10 to Ada balance 100 end";

function rejected(stage: string): (error: unknown) => boolean {
  return (error) => error instanceof EngineError && error.stage === stage;
}

test("the six Unicode source files preserve the pinned byte lengths and hashes", async () => {
  const manifest: { files: { name: string; bytes: number; sha256: string }[] } = JSON.parse(await readFile(new URL("manifest.json", source), "utf8"));
  assert.equal(manifest.files.length, 6);
  for (const file of manifest.files) {
    const bytes = await readFile(new URL(file.name, source));
    assert.equal(bytes.length, file.bytes, file.name);
    assert.equal(createHash("sha256").update(bytes).digest("hex").toUpperCase(), file.sha256, file.name);
  }
});

test("complete pinned NormalizationTest NFC invariants and Part 1 scalar identity", async (context) => {
  const corpus = await readFile(new URL("NormalizationTest.txt", source), "utf8");
  let part = "";
  let count = 0;
  const listed = new Set<number>();
  for (const line of corpus.split("\n")) {
    if (line.startsWith("@")) { part = line.split(" ")[0]; continue; }
    const content = line.split("#")[0].trim();
    if (content === "") continue;
    const fields = content.split(";").slice(0, 5).map((field) => field.trim().split(" ").map((value) => Number.parseInt(value, 16)));
    const [c1, c2, c3, c4, c5] = fields.map((points) => String.fromCodePoint(...points));
    if (part === "@Part1") for (const cp of fields[0]) listed.add(cp);
    assert.equal(nfc(c1), c2, `row ${count}: NFC(c1)`);
    assert.equal(nfc(c2), c2, `row ${count}: NFC(c2)`);
    assert.equal(nfc(c3), c2, `row ${count}: NFC(c3)`);
    assert.equal(nfc(c4), c4, `row ${count}: NFC(c4)`);
    assert.equal(nfc(c5), c4, `row ${count}: NFC(c5)`);
    count++;
  }
  assert.equal(count, 19074);
  let identityCount = 0;
  for (let cp = 0; cp <= 0x10ffff; cp++) {
    const kind = category(cp);
    if (kind === "Cn" || kind === "Cs" || listed.has(cp)) continue;
    const scalar = String.fromCodePoint(cp);
    assert.equal(nfc(scalar), scalar, `unlisted assigned U+${cp.toString(16)}`);
    identityCount++;
  }
  context.diagnostic(`${count} corpus rows; ${count * 5} NFC invariants; ${identityCount} unlisted assigned scalar identity checks`);
});

test("all C/F default full case-fold mappings use pinned data followed by NFC", async () => {
  const corpus = await readFile(new URL("CaseFolding.txt", source), "utf8");
  let count = 0;
  for (const line of corpus.split("\n")) {
    const [encoded, status, mapped] = line.split("#")[0].split(";").map((field) => field.trim());
    if (status !== "C" && status !== "F") continue;
    const input = String.fromCodePoint(Number.parseInt(encoded, 16));
    const expected = String.fromCodePoint(...mapped.split(" ").map((field) => Number.parseInt(field, 16)));
    assert.equal(fold(input), nfc(expected));
    count++;
  }
  assert.equal(count, 1530);
  assert.equal(fold("Straße"), "strasse");
  assert.equal(fold("STRASSE"), "strasse");
  assert.equal(fold("İ"), "i\u0307");
  assert.notEqual(normalize("Straße"), normalize("STRASSE"));
});

test("general categories and decimal values match UnicodeData across every code point", async () => {
  const corpus = await readFile(new URL("UnicodeData.txt", source), "utf8");
  const expectedCategories = Array<string>(0x110000).fill("Cn");
  const expectedDecimals = new Int8Array(0x110000).fill(-1);
  let start = 0;
  for (const line of corpus.split("\n")) {
    if (line === "") continue;
    const fields = line.split(";");
    const cp = Number.parseInt(fields[0], 16);
    if (fields[1].endsWith(", First>")) { start = cp; continue; }
    const first = fields[1].endsWith(", Last>") ? start : cp;
    expectedCategories.fill(fields[2], first, cp + 1);
    if (fields[6] !== "") expectedDecimals[cp] = Number(fields[6]);
  }
  for (let cp = 0; cp < 0x110000; cp++) {
    assert.equal(category(cp), expectedCategories[cp], `category U+${cp.toString(16)}`);
    assert.equal(decimal(cp), expectedDecimals[cp] < 0 ? null : expectedDecimals[cp], `decimal U+${cp.toString(16)}`);
  }
});

test("normalization uses the exact 25 White_Space scalars and preserves non-whitespace", () => {
  assert.equal(normalize("  Kite\u00a0Bank\tdebit 10\u202fto Ada\r\nbalance 100 end  "), ordinary);
  for (const cp of whitespace) {
    const space = String.fromCodePoint(cp);
    assert.equal(normalize(ordinary.split(" ").join(space)), ordinary);
    assert.equal(normalize(space + ordinary.split(" ").join(space.repeat(3)) + space), ordinary);
  }
  assert.equal(normalize("Cafe\u0301"), "Café");
  for (const text of ["a\u200bb", "👩‍💻", "🇳🇬", "👍🏿", "♥️", "♥", "𝟙𝟚"]) assert.equal(normalize(text), text);
  assert.notEqual(normalize("♥️"), normalize("♥"));
  for (const end of ["\r\n", "\n", ""]) assert.equal(normalize(ordinary + end), ordinary);
});

test("strict UTF-8 and native strings reject malformed scalars before admission", () => {
  for (const value of ["\ud800", "\udfff", "a\ud800b"]) assert.throws(() => normalize(value), rejected("decode"));
  for (const bytes of [[0xc0, 0x80], [0xc1, 0xbf], [0xe0, 0x80, 0x80], [0xf0, 0x80, 0x80, 0x80], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0xf5, 0x80, 0x80, 0x80], [0x80], [0xe2, 0x82], [0xe2, 0x20, 0xac], [0xff]]) {
    assert.throws(() => normalize(Uint8Array.from(bytes)), rejected("decode"));
  }
  for (const text of ["A", "é", "क", "👩‍💻", "𐐀", "𝟙𝟚", "\ufffd"]) assert.equal(normalize(utf8(text)), text);
  assert.deepEqual(Array.from(utf8("é👩")), [0xc3, 0xa9, 0xf0, 0x9f, 0x91, 0xa9]);
});

test("forbidden characters, unassigned scalars and noncharacters never normalize", () => {
  for (const cp of [0xfeff, 0x1e, 0x1f, 0, 0x7f, 0x061c, 0x200e, 0x200f, 0x202a, 0x202e, 0x2066, 0x2069, 0x0378, 0xfdd0, 0x1fffe, 0x10ffff]) {
    for (const value of [String.fromCodePoint(cp) + "x", "x" + String.fromCodePoint(cp)]) {
      assert.throws(() => normalize(value), rejected("forbidden-character"));
    }
  }
  assert.throws(() => normalize(Uint8Array.of(0xef, 0xbb, 0xbf, 0x41)), rejected("forbidden-character"));
  assert.throws(() => normalize("\u1c89"), rejected("forbidden-character"));
  assert.equal(category(0x1c89), "Cn");
  assert.equal(category(0x2ebf0), "Lo");
  assert.doesNotThrow(() => assertCharacters("\t\n\r\u0085\u200b👩‍💻"));
});

test("tokenization records half-open scalar offsets and never splits punctuation", () => {
  assert.deepEqual(tokenize("👩‍💻 NGN12,500.00 XX**12 {Ada} Ref:AB12"), [
    { text: "👩‍💻", start: 0, end: 3 },
    { text: "NGN12,500.00", start: 4, end: 16 },
    { text: "XX**12", start: 17, end: 23 },
    { text: "{Ada}", start: 24, end: 29 },
    { text: "Ref:AB12", start: 30, end: 38 },
  ]);
  assert.deepEqual(tokenize("a\u200bb"), [{ text: "a\u200bb", start: 0, end: 3 }]);
});

test("number categories include Nd, Nl and No while decimal values include only Nd", () => {
  for (const text of ["XX**12", "A7", "12", "١٢", "۱۲", "१२", "１２", "𝟙𝟚", "²", "①", "Ⅻ", "½"]) {
    assert.equal(hasNumber(text), true, text);
    assert.equal(hasNumber("prefix" + text + "suffix"), true, text);
  }
  for (const text of ["plain", "👩‍💻", "VIII"]) assert.equal(hasNumber(text), false, text);
  for (const [cp, expected] of [[0x30, 0], [0x39, 9], [0x661, 1], [0x6f2, 2], [0x967, 1], [0xff12, 2], [0x1d7d9, 1]]) assert.equal(decimal(cp), expected);
  for (const cp of [0xb2, 0x2460, 0x216b, 0xbd]) assert.equal(decimal(cp), null);
});

test("normalization enforces exact raw/normalized scalar, byte and token ceilings", () => {
  assert.equal(normalize("a".repeat(4096)), "a".repeat(4096));
  assert.equal(utf8(normalize("😀".repeat(4096))).length, 16384);
  assert.throws(() => normalize("a".repeat(4097)), rejected("raw-limit"));
  assert.throws(() => normalize("😀".repeat(4097)), rejected("raw-limit"));
  assert.throws(() => normalize("\u0344".repeat(2049)), rejected("normalized-limit"));
  assert.equal(Array.from(normalize("\u0344".repeat(2048))).length, 4096);
  assert.equal(tokenize(normalize(Array(256).fill("a").join(" "))).length, 256);
  assert.throws(() => normalize(Array(257).fill("a").join(" ")), rejected("token-limit"));
  for (const value of ["", "\t \n"]) assert.throws(() => normalize(value), rejected("normalized-limit"));
});

test("capture validation rejects empty, edge-space, unnormalized and over-limit captures", () => {
  for (const value of ["", " Ada", "Ada ", "Ada  Bo", "Ada\tBo", "Cafe\u0301", "\ud800", "\u202e", "a".repeat(513), "😀".repeat(513)]) {
    assert.throws(() => validateCapture(value), rejected("capture"));
  }
  for (const value of ["Ada", "Ada Bo", "Café", "a".repeat(512), "😀".repeat(512)]) assert.doesNotThrow(() => validateCapture(value));
});

test("UTF-8 lexicographic ordering compares unsigned bytes and shorter prefixes", () => {
  assert(compareUtf8("a", "aa") < 0);
  assert(compareUtf8("é", "z") > 0);
  assert(compareUtf8("\ue000", "𐀀") < 0);
  assert(compareUtf8("𐀀", "\ue000") > 0);
  assert.equal(compareUtf8("same", "same"), 0);
});
