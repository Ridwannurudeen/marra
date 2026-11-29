import { reject } from "./errors.js";
import {
  bidiControlRanges,
  canonicalDecomposition,
  caseFolding,
  categories,
  categoryRanges,
  combiningRanges,
  composition,
  decimalRanges,
  noncharacterRanges,
  whiteSpaceRanges,
} from "./unicode-data.js";

export interface Token {
  text: string;
  start: number;
  end: number;
}

function scalarValues(text: string, stage = "decode"): number[] {
  const result: number[] = [];
  for (const scalar of text) {
    const cp = scalar.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) reject(stage);
    result.push(cp);
  }
  return result;
}

function rangeValue(cp: number, ranges: readonly number[]): number | undefined {
  let low = 0;
  let high = ranges.length / 3 - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const offset = middle * 3;
    if (cp < ranges[offset]) high = middle - 1;
    else if (cp > ranges[offset + 1]) low = middle + 1;
    else return ranges[offset + 2];
  }
  return undefined;
}

function inRanges(cp: number, ranges: readonly number[]): boolean {
  for (let i = 0; i < ranges.length; i += 2) {
    if (cp < ranges[i]) return false;
    if (cp <= ranges[i + 1]) return true;
  }
  return false;
}

export function category(cp: number): string {
  const index = rangeValue(cp, categoryRanges);
  return index === undefined ? "Cn" : categories[index];
}

export function decimal(cp: number): number | null {
  const zero = rangeValue(cp, decimalRanges);
  return zero === undefined ? null : cp - zero;
}

export function hasNumber(text: string): boolean {
  return scalarValues(text).some((cp) => {
    const value = category(cp);
    return value === "Nd" || value === "Nl" || value === "No";
  });
}

function checkCharacters(points: readonly number[], stage: string): void {
  for (const cp of points) {
    const kind = category(cp);
    if (
      cp === 0xfeff || cp === 0x1e || cp === 0x1f || kind === "Cn" ||
      inRanges(cp, noncharacterRanges) || inRanges(cp, bidiControlRanges) ||
      (kind === "Cc" && !inRanges(cp, whiteSpaceRanges))
    ) reject(stage);
  }
}

export function assertCharacters(text: string): void {
  checkCharacters(scalarValues(text), "forbidden-character");
}

export function utf8(text: string): Uint8Array {
  const output: number[] = [];
  for (const cp of scalarValues(text)) {
    if (cp <= 0x7f) output.push(cp);
    else if (cp <= 0x7ff) output.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp <= 0xffff) {
      output.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      output.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
  }
  return Uint8Array.from(output);
}

export function decode(input: Uint8Array): string {
  const output: string[] = [];
  for (let i = 0; i < input.length;) {
    const first = input[i++];
    let count: number;
    let cp: number;
    if (first <= 0x7f) {
      count = 1;
      cp = first;
    } else if (first >= 0xc2 && first <= 0xdf) {
      count = 2;
      cp = first & 0x1f;
    } else if (first >= 0xe0 && first <= 0xef) {
      count = 3;
      cp = first & 0x0f;
    } else if (first >= 0xf0 && first <= 0xf4) {
      count = 4;
      cp = first & 0x07;
    } else reject("decode");
    for (let j = 1; j < count; j++) {
      if (i >= input.length || input[i] < 0x80 || input[i] > 0xbf) reject("decode");
      cp = (cp << 6) | (input[i++] & 0x3f);
    }
    if (
      (count === 2 && cp < 0x80) || (count === 3 && cp < 0x800) ||
      (count === 4 && cp < 0x10000) || cp > 0x10ffff ||
      (cp >= 0xd800 && cp <= 0xdfff)
    ) reject("decode");
    output.push(String.fromCodePoint(cp));
  }
  return output.join("");
}

function decompose(cp: number, result: number[]): void {
  const syllable = cp - 0xac00;
  if (syllable >= 0 && syllable < 11172) {
    result.push(0x1100 + Math.floor(syllable / 588), 0x1161 + Math.floor((syllable % 588) / 28));
    const trailing = syllable % 28;
    if (trailing !== 0) result.push(0x11a7 + trailing);
    return;
  }
  const mapping = canonicalDecomposition[cp];
  if (mapping === undefined) result.push(cp);
  else for (const child of mapping) decompose(child, result);
}

function compose(first: number, second: number): number | undefined {
  const leading = first - 0x1100;
  const vowel = second - 0x1161;
  if (leading >= 0 && leading < 19 && vowel >= 0 && vowel < 21) {
    return 0xac00 + (leading * 21 + vowel) * 28;
  }
  const syllable = first - 0xac00;
  const trailing = second - 0x11a7;
  if (syllable >= 0 && syllable < 11172 && syllable % 28 === 0 && trailing > 0 && trailing < 28) {
    return first + trailing;
  }
  return composition[first * 0x110000 + second];
}

export function nfc(text: string): string {
  const decomposed: number[] = [];
  for (const cp of scalarValues(text)) decompose(cp, decomposed);
  const classes = decomposed.map((cp) => rangeValue(cp, combiningRanges) ?? 0);
  for (let i = 1; i < decomposed.length; i++) {
    let cursor = i;
    while (cursor > 0 && classes[cursor] !== 0 && classes[cursor - 1] > classes[cursor]) {
      [decomposed[cursor - 1], decomposed[cursor]] = [decomposed[cursor], decomposed[cursor - 1]];
      [classes[cursor - 1], classes[cursor]] = [classes[cursor], classes[cursor - 1]];
      cursor--;
    }
  }
  const output: number[] = [];
  let starter = -1;
  let previousClass = 0;
  for (let i = 0; i < decomposed.length; i++) {
    const cp = decomposed[i];
    const currentClass = classes[i];
    const composite = starter >= 0 && (previousClass === 0 || previousClass < currentClass)
      ? compose(output[starter], cp)
      : undefined;
    if (composite !== undefined) output[starter] = composite;
    else {
      if (currentClass === 0) starter = output.length;
      output.push(cp);
      previousClass = currentClass;
    }
  }
  return output.map((cp) => String.fromCodePoint(cp)).join("");
}

export function fold(text: string): string {
  const result: string[] = [];
  for (const cp of scalarValues(text)) {
    const mapping = caseFolding[cp];
    if (mapping === undefined) result.push(String.fromCodePoint(cp));
    else for (const child of mapping) result.push(String.fromCodePoint(child));
  }
  return nfc(result.join(""));
}

function collapseSpaces(text: string): string {
  const result: string[] = [];
  let pendingSpace = false;
  for (const scalar of text) {
    if (inRanges(scalar.codePointAt(0)!, whiteSpaceRanges)) pendingSpace = result.length > 0;
    else {
      if (pendingSpace) result.push(" ");
      result.push(scalar);
      pendingSpace = false;
    }
  }
  return result.join("");
}

export type LimitTarget = "raw-bytes" | "raw-scalars" | "normalized-bytes" | "normalized-scalars" |
  "tokens" | "anchor-bytes" | "capture-scalars" | "capture-bytes";

export function checkLimit(target: LimitTarget, text: string): { ok: boolean; actual: number; limit: number; stage?: string } {
  const limits: Record<LimitTarget, readonly [number, string]> = {
    "raw-bytes": [16384, "raw-limit"], "raw-scalars": [4096, "raw-limit"],
    "normalized-bytes": [16384, "normalized-limit"], "normalized-scalars": [4096, "normalized-limit"],
    tokens: [256, "token-limit"], "anchor-bytes": [512, "anchor-limit"],
    "capture-scalars": [512, "capture"], "capture-bytes": [2048, "capture"],
  };
  const [limit, stage] = limits[target];
  const actual = target === "tokens" ? text.split(" ").filter(token => token !== "").length
    : target.endsWith("bytes") ? utf8(text).length : scalarValues(text).length;
  const ok = actual <= limit && (!target.startsWith("capture") || actual > 0);
  return ok ? { ok, actual, limit } : { ok, actual, limit, stage };
}

export function normalize(input: string | Uint8Array): string {
  const raw = typeof input === "string" ? input : decode(input);
  const points = scalarValues(raw);
  if (!checkLimit("raw-scalars", raw).ok || !checkLimit("raw-bytes", raw).ok) reject("raw-limit");
  checkCharacters(points, "forbidden-character");
  const result = collapseSpaces(nfc(raw));
  if (result.length === 0 || !checkLimit("normalized-scalars", result).ok || !checkLimit("normalized-bytes", result).ok) {
    reject("normalized-limit");
  }
  tokenize(result);
  return result;
}

export function tokenize(normalized: string): Token[] {
  const points = scalarValues(normalized);
  if (!checkLimit("tokens", normalized).ok) reject("token-limit");
  const result: Token[] = [];
  let start = 0;
  for (let end = 0; end <= points.length; end++) {
    if (end === points.length || points[end] === 0x20) {
      if (end > start) {
        result.push({ text: points.slice(start, end).map((cp) => String.fromCodePoint(cp)).join(""), start, end });
      }
      start = end + 1;
    }
  }
  return result;
}

export function compareUtf8(a: string, b: string): number {
  const left = utf8(a);
  const right = utf8(b);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return left.length - right.length;
}

export function validateCapture(text: string): void {
  const points = scalarValues(text, "capture");
  if (!checkLimit("capture-scalars", text).ok || text.startsWith(" ") || text.endsWith(" ")) reject("capture");
  checkCharacters(points, "capture");
  if (!checkLimit("capture-bytes", text).ok || collapseSpaces(nfc(text)) !== text) reject("capture");
}
