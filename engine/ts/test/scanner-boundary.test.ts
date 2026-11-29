import assert from "node:assert/strict";
import test from "node:test";
import { parseCanonical, serialize } from "../src/canonical.js";
import { EngineError } from "../src/errors.js";
import { compileAnchors, scan } from "../src/scanner.js";
import type { TypingPlan } from "../src/typing.js";
import { normalize, utf8 } from "../src/unicode.js";

function rejected(stage: string): (error: unknown) => boolean {
  return error => error instanceof EngineError && error.stage === stage;
}

test("compiled anchors snapshot their source and support repeated scans", () => {
  const anchors = ["Public bank notice ", " ababab closing"];
  const compiled = compileAnchors(anchors);
  anchors[1] = " changed closing";
  assert(Object.isFrozen(compiled));
  assert(Object.isFrozen(compiled.anchors));
  for (const value of ["Alice", "Bob", "Alice"]) {
    const message = `Public bank notice ${value} ababab closing`;
    const result = scan(compiled, message);
    assert.deepEqual(result.captures, [value]);
    assert.deepEqual(result, scan(compiled.anchors, message));
  }
});

test("compiled KMP tables retain overlapping suffix ambiguity and capture failure precedence", () => {
  const compiled = compileAnchors(["Public bank notice ", " aba aba"]);
  assert.throws(() => scan(compiled, "Public bank notice Alice aba aba aba"), rejected("ambiguity"));
  assert.throws(() => scan(compiled, "Public bank notice debit aba aba aba"), rejected("discriminator"));
  const plan: TypingPlan = { version: "TYPING-A", direction: "none", moneyProfile: "NGN_DOT", slots: ["amount"] };
  assert.throws(() => scan(compiled, "Public bank notice Alice aba aba aba", plan), rejected("typing"));
});

test("empty final anchors still validate capture contents and typing", () => {
  const compiled = compileAnchors(["Public bank notice ", ""]);
  const plan: TypingPlan = { version: "TYPING-A", direction: "none", moneyProfile: "NGN_DOT", slots: ["amount"] };
  assert.deepEqual(scan(compiled, "Public bank notice 10", plan).captures, ["10"]);
  assert.throws(() => scan(compiled, "Public bank notice debit", plan), rejected("discriminator"));
  assert.throws(() => scan(compiled, "Public bank notice Alice", plan), rejected("typing"));
  assert.throws(() => scan(compiled, "Public bank notice " + "a".repeat(513)), rejected("capture"));
});

test("canonical bytes use the strict decoder without the host TextDecoder", () => {
  const anchors = ["Public bank notice ", " closed"];
  const bytes = utf8(serialize(anchors));
  const decoder = Object.getOwnPropertyDescriptor(globalThis, "TextDecoder")!;
  Object.defineProperty(globalThis, "TextDecoder", { ...decoder, value: undefined });
  try {
    assert.deepEqual(parseCanonical(bytes), anchors);
  } finally {
    Object.defineProperty(globalThis, "TextDecoder", decoder);
  }
});

test("canonical and normalization byte paths reject the same malformed UTF-8", () => {
  for (const bytes of [[0xc0, 0xaf], [0xe0, 0x80, 0xaf], [0xed, 0xa0, 0x80], [0xf0, 0x80, 0x80, 0xaf],
    [0xf4, 0x90, 0x80, 0x80], [0x80], [0xc2], [0xe2, 0x28, 0xa1]]) {
    const input = Uint8Array.from(bytes);
    assert.throws(() => normalize(input), rejected("decode"));
    assert.throws(() => parseCanonical(input), rejected("decode"));
  }
});
