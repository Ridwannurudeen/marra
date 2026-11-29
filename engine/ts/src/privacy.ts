import { admit } from "./canonical.js";
import { reject } from "./errors.js";
import { PUBLIC_WORDS } from "./lexicon.js";
import { kmpOccurrences, scan } from "./scanner.js";
import { MONEY_PROFILES } from "./typing.js";
import type { MoneyProfile, TypingPlan } from "./typing.js";
import { category, fold, hasNumber, normalize, tokenize } from "./unicode.js";

export interface TeachingContext {
  observedSource: boolean;
  classificationAvailable: boolean;
  categoryAllowed: boolean;
  remoteBlocked: boolean;
  typingSourceVerified: boolean;
}

export interface CopiedValue {
  slot: string;
  surface: string;
}

export function assertCategoryContext(context: Pick<TeachingContext, "classificationAvailable" | "categoryAllowed" | "remoteBlocked">): void {
  if (context.classificationAvailable !== true || context.categoryAllowed !== true ||
    context.remoteBlocked !== false) reject("category");
}

export function assertTeachingContext(context: TeachingContext): void {
  if (context.observedSource !== true) reject("source");
  assertCategoryContext(context);
  if (context.typingSourceVerified !== true) reject("source");
}

export function enforceCopiedValueVeto(
  anchors: readonly string[], copiedValues: readonly CopiedValue[], moneyProfile: string,
  sample?: { text: string; retainedTokenIndices: readonly number[] },
): void {
  if (!Object.hasOwn(MONEY_PROFILES, moneyProfile)) reject("typing", "typing:copied-money-profile");
  if (anchors.some(hasNumber)) reject("number-literal");
  const profile = MONEY_PROFILES[moneyProfile as MoneyProfile];
  const iso = profile.currency;
  const foldedSample = sample === undefined ? undefined : fold(normalize(sample.text));
  const retained = new Set(sample?.retainedTokenIndices);
  const retainedSpans = foldedSample === undefined ? [] : tokenize(foldedSample).filter((_, index) => retained.has(index));
  const anchorTokens = anchors.map((anchor) => tokenize(anchor).map((token) => token.text));
  const foldedAnchors = anchorTokens.map((tokens) => tokens.map(fold));
  const trimmedAnchors = anchorTokens.map(tokens => tokens.map(token => {
    const scalars = [...token];
    let start = 0;
    let end = scalars.length;
    while (start < end && category(scalars[start].codePointAt(0)!).startsWith("P")) start++;
    while (end > start && category(scalars[end - 1].codePointAt(0)!).startsWith("P")) end--;
    return fold(scalars.slice(start, end).join(""));
  }));
  for (const value of copiedValues) {
    if (value.slot === "direction" || value.surface === "") continue;
    const surface = normalize(value.surface);
    if (value.slot === "currency") {
      if (iso === null || (surface !== iso && !new Set<string>(profile.symbols).has(surface))) reject("currency");
      if (surface === iso && PUBLIC_WORDS.has(fold(surface))) continue;
    }
    if (foldedSample !== undefined &&
      ["holderName", "counterparty", "branch", "account", "phone", "reference", "other"].includes(value.slot)) {
      const foldedSurface = fold(surface);
      const length = [...foldedSurface].length;
      for (const start of kmpOccurrences(foldedSample, foldedSurface).positions) {
        if (retainedSpans.some(token => token.start < start + length && token.end > start)) reject("copied-value");
      }
    }
    const tokens = tokenize(surface).map((token) => token.text);
    const folded = tokens.map(fold);
    for (let anchor = 0; anchor < anchorTokens.length; anchor++) {
      for (let start = 0; start + tokens.length <= anchorTokens[anchor].length; start++) {
        if (tokens.every((token, offset) => token === anchorTokens[anchor][start + offset]) ||
          folded.every((token, offset) => token === foldedAnchors[anchor][start + offset]) ||
          folded.every((token, offset) => token === trimmedAnchors[anchor][start + offset])) reject("copied-value");
      }
    }
  }
}

export interface LiteralFrameProof {
  activated: boolean;
  released: boolean;
  anchors: readonly string[];
  typing: TypingPlan;
  negativeCorpus?: readonly string[];
}

export function unknownShape(input: string | Uint8Array, proof?: LiteralFrameProof): string {
  const text = normalize(input);
  const tokens = tokenize(text);
  const literalIndices = new Set<number>();
  const releasedLiterals = new Set<string>();
  if (proof) {
    if (proof.activated !== true || proof.released !== true) reject("shape-proof");
    admit(proof.anchors, proof.negativeCorpus);
    const match = scan(proof.anchors, text, proof.typing);
    let cursor = 0;
    for (let anchorIndex = 0; anchorIndex < proof.anchors.length; anchorIndex++) {
      const anchor = proof.anchors[anchorIndex];
      const end = cursor + [...anchor].length;
      for (let index = 0; index < tokens.length; index++) {
        if (tokens[index].start >= cursor && tokens[index].end <= end) literalIndices.add(index);
      }
      for (const token of tokenize(anchor)) releasedLiterals.add(token.text);
      cursor = end + (anchorIndex < match.captures.length ? [...match.captures[anchorIndex]].length : 0);
    }
  }
  return tokens.map((token, index) => {
    if (hasNumber(token.text)) return "{NUM}";
    if (token.text === "{NUM}" || token.text === "{CAPS}" || token.text === "{WORD}") return "{WORD}";
    if (literalIndices.has(index) &&
      (PUBLIC_WORDS.has(fold(token.text)) || releasedLiterals.has(token.text))) return token.text;
    const cased = [...token.text].map((scalar) => category(scalar.codePointAt(0)!))
      .filter((kind) => kind === "Lu" || kind === "Ll" || kind === "Lt");
    return cased.length > 0 && cased.every((kind) => kind === "Lu") ? "{CAPS}" : "{WORD}";
  }).join(" ");
}
