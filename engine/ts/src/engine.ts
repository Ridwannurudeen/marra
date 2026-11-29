import { buildStructure } from "./builder.js";
import type { Structure } from "./builder.js";
import { admit, parseCanonical, serialize } from "./canonical.js";
import counterpartyPrefixes from "./counterparty-prefixes.json" with { type: "json" };
import { isHash, sha256, skeletonHash, typingDigest } from "./digests.js";
import { EngineError, reject } from "./errors.js";
import { detectDiscriminators, PUBLIC_WORDS } from "./lexicon.js";
import { assertCategoryContext, assertTeachingContext, enforceCopiedValueVeto } from "./privacy.js";
import type { TeachingContext } from "./privacy.js";
import { otpPolicy } from "./policy.js";
import type { IntakeSignals } from "./policy.js";
import { compileAnchors, scan } from "./scanner.js";
import type { CompiledAnchors, ScanResult } from "./scanner.js";
import { identifySource } from "./sender.js";
import type { SourceObservation } from "./sender.js";
import { MONEY_PROFILES, SLOT_IDS, emptyFields, exactKeys, parseSlot, validateTyping } from "./typing.js";
import type { CapturableSlot, Direction, Fields, MoneyProfile, Slot, TypingPlan, TypingSlot } from "./typing.js";
import { category, compareUtf8, fold, normalize, tokenize } from "./unicode.js";

const publicCounterpartyPrefixes = new Set(counterpartyPrefixes.map(fold));

export type CopiedFields = Record<Exclude<Slot, "other" | "direction">, string | null> & { direction: Direction; other: string[] | null };
export interface TypedExtraction { sourceVerified: boolean; unsupportedComposite: boolean; fields: CopiedFields }
export interface TeachingInput extends IntakeSignals {
  source: SourceObservation;
  context: Omit<TeachingContext, "observedSource">;
  samples: { text: string; extraction: TypedExtraction }[];
  verifiedInstitutionNames?: readonly string[];
  typing: TypingPlan;
  negativeCorpus?: readonly string[];
}
export interface PreparedTeaching { anchors: string[]; canonical: string; hash: string; typing: TypingPlan; typingDigest: string }
export interface ConfirmationInput extends TeachingInput { existingHash: string; source: { kind: "paste" } }
export interface PreparedConfirmation extends PreparedTeaching { source: "paste"; observedSource: false }

export interface TypingDerivation {
  direction: Direction;
  moneyProfile: MoneyProfile;
  slots: (TypingSlot | null)[];
  unresolved: number[];
}

export function deriveTyping(
  structure: Pick<Structure, "anchors" | "captures">,
  extractions: readonly { fields: CopiedFields; moneyProfile: MoneyProfile }[],
): TypingDerivation {
  const blankCount = structure.anchors.length - 1;
  if (blankCount < 1 || blankCount > 15 || extractions.length === 0 ||
      structure.captures.length !== extractions.length ||
      structure.captures.some(captures => captures.length !== blankCount)) reject("typing", "typing:derivation-shape");
  const { moneyProfile } = extractions[0];
  if (!Object.hasOwn(MONEY_PROFILES, moneyProfile)) reject("typing", "typing:derivation-money-profile");
  const direction = extractions[0].fields.direction;
  for (const extraction of extractions) {
    if (!exactKeys(extraction.fields, SLOT_IDS) || extraction.moneyProfile !== moneyProfile) reject("typing", "typing:derivation-fields");
    if (!["debit", "credit", "none"].includes(extraction.fields.direction) ||
        extraction.fields.direction !== direction) reject("direction");
    for (const slot of SLOT_IDS) {
      if (slot === "direction") continue;
      const value = extraction.fields[slot];
      if (value === null) continue;
      if (slot === "other" ? !Array.isArray(value) || value.length === 0 ||
          value.some(surface => typeof surface !== "string" || surface.length === 0)
        : typeof value !== "string" || value.length === 0) reject("typing", "typing:derivation-field-shape");
    }
  }
  assertSemanticEvidence(structure.anchors, direction);
  const slots: (TypingSlot | null)[] = Array.from({ length: blankCount }, (_, index) => {
    const candidates = SLOT_IDS.filter((slot): slot is CapturableSlot => slot !== "direction")
      .filter(slot => extractions.every((extraction, sampleIndex) => {
        const capture = structure.captures[sampleIndex][index];
        const value = extraction.fields[slot];
        const surfaces = value === null ? [] : typeof value === "string" ? [value] : value;
        return surfaces.some(surface => {
          return matchesTypingCapture(capture, surface, slot, moneyProfile, structure.anchors[index]);
        });
      }));
    if (candidates.length === 1) return candidates[0];
    const column = structure.captures.map(captures => captures[index]);
    if (candidates.length === 0 && column.every(capture => capture === column[0]) &&
        !anyCopiedOverlap(column, extractions.map(extraction => extraction.fields))) return "redacted";
    return null;
  });
  return { direction, moneyProfile, slots, unresolved: slots.flatMap((slot, index) => slot === null ? [index] : []) };
}

function framedCopiedSurface(capture: string, copied: string, slot: Slot): boolean {
  return slot === "holderName" && capture === copied + "," || slot === "branch" && capture === copied + ".";
}

export function matchesTypingCapture(capture: string, copiedSurface: string, slot: CapturableSlot, profileName: MoneyProfile, anchor: string): boolean {
  if (!Object.hasOwn(MONEY_PROFILES, profileName) ||
      !SLOT_IDS.some(value => value !== "direction" && value === slot)) reject("typing", "typing:derivation-fields");
  const copied = normalize(copiedSurface);
  if (capture === copied || framedCopiedSurface(capture, copied, slot)) return true;
  if (slot === "counterparty" && capture.length > 0 && copied.endsWith(" " + capture)) {
    const prefix = copied.slice(0, -capture.length - 1);
    const folded = fold(prefix);
    return publicCounterpartyPrefixes.has(folded) && folded.split(" ").every(word => PUBLIC_WORDS.has(word)) &&
      (anchor === prefix + " " || anchor.endsWith(" " + prefix + " "));
  }
  const profile = MONEY_PROFILES[profileName];
  const markers = profile.currency === null ? [] : [profile.currency, ...profile.symbols];
  if (!["amount", "balance", "fee", "availableBalance"].includes(slot)) return false;
  if (markers.some(marker => capture === marker + copied || capture === marker + " " + copied ||
      capture === copied + marker || capture === copied + " " + marker)) return true;
  try {
    return parseSlot(capture, slot, profileName) === parseSlot(copied, slot, profileName);
  } catch (error) {
    if (!(error instanceof EngineError)) throw error;
    return false;
  }
}

export function typingRepairSamples(
  structure: Pick<Structure, "anchors" | "captures">,
  extractions: readonly { fields: CopiedFields; moneyProfile: MoneyProfile }[],
): number[] {
  const derivation = deriveTyping(structure, extractions);
  if (extractions.length < 4) return [];
  const occupied = new Set(derivation.slots);
  const repairs = new Set<number>();
  for (const index of derivation.unresolved) {
    const candidates = SLOT_IDS.filter((slot): slot is CapturableSlot => slot !== "direction")
      .filter(slot => slot === "other" || !occupied.has(slot))
      .map(slot => ({ slot, broken: extractions.flatMap((extraction, sampleIndex) => {
        const value = extraction.fields[slot];
        const surfaces = value === null ? [] : typeof value === "string" ? [value] : value;
        return surfaces.some(surface => matchesTypingCapture(structure.captures[sampleIndex][index],
          surface, slot, derivation.moneyProfile, structure.anchors[index])) ? [] : [sampleIndex];
      }) }))
      .filter(candidate => candidate.broken.length === 1);
    if (candidates.length === 1) repairs.add(candidates[0].broken[0]);
  }
  return [...repairs].sort((left, right) => left - right);
}

export interface TypingFallbackContext {
  before: string[];
  after: string[];
  availableRoles: CapturableSlot[];
}

export function typingFallbackContext(
  structure: Pick<Structure, "anchors" | "captures">,
  slots: readonly (TypingSlot | null)[],
  blankIndex: number,
  moneyProfile: MoneyProfile,
): TypingFallbackContext {
  if (!Object.hasOwn(MONEY_PROFILES, moneyProfile) || slots.length !== structure.anchors.length - 1 ||
      !Number.isInteger(blankIndex) || blankIndex < 0 || blankIndex >= slots.length ||
      structure.captures.length === 0 || structure.captures.some(row => row.length !== slots.length)) {
    reject("typing", "typing:fallback-context-shape");
  }
  const availableRoles = SLOT_IDS.filter((slot): slot is CapturableSlot => slot !== "direction")
    .filter(slot => slot === "other" || !slots.includes(slot))
    .filter(slot => structure.captures.every(row => {
      const capture = row[blankIndex];
      if (["holderName", "counterparty", "branch"].includes(slot)) {
        if (![...capture].some(scalar => category(scalar.codePointAt(0)!).startsWith("L"))) return false;
        try {
          parseSlot(capture, "balance", moneyProfile);
          return false;
        } catch (error) {
          if (!(error instanceof EngineError)) throw error;
        }
      }
      try {
        parseSlot(capture, slot, moneyProfile);
        return true;
      } catch (error) {
        if (!(error instanceof EngineError)) throw error;
        return false;
      }
    }));
  const publicTokens = (anchor: string): string[] => tokenize(anchor).flatMap(token => {
    const scalars = [...token.text];
    let start = 0;
    let end = scalars.length;
    while (start < end && category(scalars[start].codePointAt(0)!).startsWith("P")) start++;
    while (end > start && category(scalars[end - 1].codePointAt(0)!).startsWith("P")) end--;
    const word = scalars.slice(start, end).join("");
    return PUBLIC_WORDS.has(fold(word)) ? [word] : [];
  });
  return { before: publicTokens(structure.anchors[blankIndex]),
    after: publicTokens(structure.anchors[blankIndex + 1]), availableRoles };
}

function anyCopiedOverlap(captures: readonly string[], fields: readonly CopiedFields[]): boolean {
  return fields.some(field => SLOT_IDS.some(slot => {
    if (slot === "direction") return false;
    const value = field[slot];
    const surfaces = value === null ? [] : typeof value === "string" ? [value] : value;
    return surfaces.some(surface => {
      const copied = normalize(surface);
      return captures.some(capture => capture.includes(copied) || copied.includes(capture));
    });
  }));
}

function assertPracticeIsolation(texts: readonly string[]): void {
  for (const text of texts) {
    const parts: string[] = [];
    let word = "";
    for (const scalar of text) {
      const kind = category(scalar.codePointAt(0)!);
      if (kind.startsWith("L") || kind === "Nd") word += scalar;
      else {
        if (word !== "") parts.push(fold(word));
        word = "";
        parts.push(scalar);
      }
    }
    if (word !== "") parts.push(fold(word));
    for (let i = 0; i + 4 < parts.length; i++) {
      if (["marra", "kite", "cedar"].includes(parts[i]) && parts[i + 1] === " " &&
          parts[i + 2] === "practice" && parts[i + 3] === " " && parts[i + 4] === "bank") reject("practice-isolation");
    }
  }
}

export function assertSupportedExtraction(extraction: { unsupportedComposite: boolean }): void {
  if (extraction.unsupportedComposite !== false) reject("unsupported-composite");
}

function copiedExtraction(extraction: TypedExtraction, typing: TypingPlan, anchors: readonly string[], text: string, retainedTokenIndices: readonly number[], captures: readonly string[]): Fields {
  if (extraction.sourceVerified !== true) reject("source");
  assertSupportedExtraction(extraction);
  if (!exactKeys(extraction.fields, SLOT_IDS) || extraction.fields.direction !== typing.direction) reject("typing", "typing:extraction-fields");
  const copied: { slot: string; surface: string }[] = [];
  const result = emptyFields(typing.direction);
  for (const slot of SLOT_IDS) {
    if (slot === "direction") continue;
    const value = extraction.fields[slot];
    if (value === null) continue;
    if (slot === "other") {
      if (!Array.isArray(value) || value.length === 0 || value.some(item => typeof item !== "string" || item.length === 0)) reject("typing", "typing:extraction-other-shape");
      result.other = value.map(surface => {
        copied.push({ slot, surface });
        return parseSlot(normalize(surface), "other", typing.moneyProfile);
      });
    } else {
      if (typeof value !== "string" || value.length === 0) reject("typing", "typing:extraction-field-shape");
      let surface = normalize(value);
      if (slot === "counterparty") {
        const index = typing.slots.findIndex((assigned, index) => assigned === slot && captures[index] !== surface &&
          matchesTypingCapture(captures[index], surface, slot, typing.moneyProfile, anchors[index]));
        if (index >= 0) surface = captures[index];
      }
      copied.push({ slot, surface });
      result[slot] = parseSlot(surface, slot, typing.moneyProfile);
    }
    if (["amount", "fee", "balance", "availableBalance"].includes(slot)) result.currency = MONEY_PROFILES[typing.moneyProfile].currency;
  }
  enforceCopiedValueVeto(anchors, copied, typing.moneyProfile, { text, retainedTokenIndices });
  return result;
}

export function assertSemanticEvidence(anchors: readonly string[], direction: Direction): void {
  const roles = anchors.flatMap(anchor => detectDiscriminators(anchor).roles);
  if (roles.includes("otp")) reject("otp");
  if (direction === "none" ? !roles.some(role => ["failed", "reversal", "fee", "loan_due", "token"].includes(role))
    : !roles.includes(direction)) reject("direction");
  if (roles.includes("debit") && roles.includes("credit")) reject("direction");
  if (direction === "debit" && roles.includes("credit")) reject("direction");
  if (direction === "credit" && roles.includes("debit")) reject("direction");
  if (direction === "none" && !roles.includes("failed") && !roles.includes("reversal") &&
      (roles.includes("debit") || roles.includes("credit"))) reject("direction");
  if (direction !== "none" && roles.includes("failed")) reject("direction");
  if (roles.includes("negative")) reject("direction");
}

export function assertKindEvidence(anchors: readonly string[], kind: string, typing?: Pick<TypingPlan, "slots">): void {
  if (!["debit", "credit", "failed", "reversal", "fee", "loan_due", "token"].includes(kind)) reject("kind");
  const roles = anchors.flatMap(anchor => detectDiscriminators(anchor).roles);
  if (!roles.some(role => role === kind)) reject("kind");
  if (kind === "fee" && roles.includes("debit") && roles.every(role => role === "fee" || role === "debit") &&
      typing?.slots.includes("fee") && !typing.slots.includes("amount")) return;
  const evidence = roles.filter(role => ["failed", "reversal", "loan_due", "token"].includes(role));
  if (!roles.includes("failed") && !roles.includes("reversal")) {
    if (roles.includes("debit")) evidence.push("debit");
    if (roles.includes("credit")) evidence.push("credit");
  }
  if (evidence.length === 0 && roles.includes("fee")) evidence.push("fee");
  if (roles.includes("otp") || roles.includes("negative") || evidence.some(role => role !== kind)) reject("kind");
}

export async function prepareTeaching(input: TeachingInput): Promise<PreparedTeaching> {
  const source = identifySource(input.source);
  assertTeachingContext({ ...input.context, observedSource: source.status === "public" });
  return prepareAuditedTeaching(input);
}

export async function prepareConfirmation(input: ConfirmationInput): Promise<PreparedConfirmation> {
  if (!isHash(input.existingHash)) reject("hash");
  if (input.source?.kind !== "paste") reject("source");
  if (input.context === null || typeof input.context !== "object" || Array.isArray(input.context)) reject("input");
  assertCategoryContext(input.context);
  if (input.context.typingSourceVerified !== true) reject("source");
  const prepared = await prepareAuditedTeaching(input);
  if (prepared.hash !== input.existingHash) reject("hash");
  return { ...prepared, source: "paste", observedSource: false };
}

async function prepareAuditedTeaching(input: TeachingInput): Promise<PreparedTeaching> {
  if (!Array.isArray(input.samples)) reject("input");
  for (const sample of input.samples) {
    if (sample === null || typeof sample !== "object" || Array.isArray(sample) || typeof sample.text !== "string") reject("input");
    const policy = otpPolicy({ text: sample.text, otpSignal: input.otpSignal, uncertainCode: input.uncertainCode, redacted: input.redacted });
    if (!policy.teaching) reject("otp");
    if (sample.extraction === null || typeof sample.extraction !== "object" || Array.isArray(sample.extraction)) reject("input");
    if (sample.extraction.sourceVerified !== true) reject("source");
    assertSupportedExtraction(sample.extraction);
  }
  assertPracticeIsolation(input.samples.map(sample => normalize(sample.text)));
  const structure = buildStructure(input.samples.map(sample => sample.text), input.verifiedInstitutionNames);
  assertPracticeIsolation(structure.anchors);
  validateTyping(input.typing, structure.anchors.length - 1);
  assertSemanticEvidence(structure.anchors, input.typing.direction);
  admit(structure.anchors, input.negativeCorpus);
  const checked = input.samples.map(sample => {
    const match = scan(structure.anchors, sample.text, input.typing);
    const sampleIndex = structure.samples.indexOf(normalize(sample.text));
    const modelFields = copiedExtraction(sample.extraction, input.typing, structure.anchors, sample.text, structure.mappings[sampleIndex], match.captures);
    return { match, modelFields };
  });
  const fields = input.samples.map(sample => sample.extraction.fields);
  const captures = checked.map(({ match }) => match.captures);
  const derivation = deriveTyping({ anchors: structure.anchors, captures },
    fields.map(fields => ({ fields, moneyProfile: input.typing.moneyProfile })));
  input.typing.slots.forEach((slot, index) => {
    if (slot === "redacted" && derivation.slots[index] !== "redacted") reject("typing", "typing:redacted-mismatch");
    const column = captures.map(sample => sample[index]);
    if (column.some(capture => capture !== column[0]) && !anyCopiedOverlap(column, fields)) reject("typing", "typing:unmatched-varying");
  });
  for (const { match, modelFields } of checked) {
    for (const slot of SLOT_IDS) {
      const actual = match.fields![slot];
      const proposed = modelFields[slot];
      if (Array.isArray(actual) && Array.isArray(proposed)) {
        if (actual.length !== proposed.length || actual.some((value, i) => value !== proposed[i])) reject("typing", "typing:extraction-list-mismatch");
      } else if (actual !== proposed && !(typeof actual === "string" && typeof proposed === "string" &&
          framedCopiedSurface(actual, proposed, slot))) reject("typing", "typing:extraction-mismatch");
    }
  }
  const anchors = structure.anchors;
  return { anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors),
    typing: { ...input.typing, slots: [...input.typing.slots] }, typingDigest: await typingDigest(input.typing) };
}

export interface InstalledFrame { readonly hash: string; readonly canonical: string; readonly anchors: readonly string[]; readonly typing: TypingPlan }
const installed = new WeakMap<InstalledFrame, CompiledAnchors>();

export async function installFrame(input: { hash: string; canonical: string; typing: TypingPlan; negativeCorpus?: readonly string[] }): Promise<InstalledFrame> {
  if (!isHash(input.hash) || await sha256(input.canonical) !== input.hash) reject("hash");
  const anchors = parseCanonical(input.canonical);
  assertPracticeIsolation(anchors);
  admit(anchors, input.negativeCorpus);
  validateTyping(input.typing, anchors.length - 1);
  assertSemanticEvidence(anchors, input.typing.direction);
  const typing = Object.freeze({ ...input.typing, slots: Object.freeze([...input.typing.slots]) as TypingSlot[] });
  const frame = Object.freeze({ hash: input.hash, canonical: input.canonical, anchors: Object.freeze(anchors), typing });
  installed.set(frame, compileAnchors(frame.anchors));
  return frame;
}

export interface EligibleMatch { kind: string; captures: readonly string[]; typing?: unknown }
export function selectMatch<T extends EligibleMatch>(matches: readonly T[]): T {
  if (matches.length === 0) reject("no-match");
  const first = matches[0];
  if (matches.slice(1).some(match => match.kind !== first.kind || match.captures.length !== first.captures.length ||
      match.captures.some((capture, index) => capture !== first.captures[index]) ||
      JSON.stringify(match.typing) !== JSON.stringify(first.typing))) reject("ambiguous-reading");
  return first;
}

export function matchLibrary(frames: readonly { frame: InstalledFrame; kind: string }[], input: string | Uint8Array, intake: IntakeSignals = {}): {
  frame: InstalledFrame; kind: string; captures: string[]; result: ScanResult;
} {
  if (otpPolicy(intake).teaching === false) reject("otp");
  const text = normalize(input);
  if (otpPolicy({ ...intake, text }).teaching === false) reject("otp");
  assertPracticeIsolation([text]);
  const matches: { frame: InstalledFrame; kind: string; captures: string[]; typing: TypingPlan; result: ScanResult }[] = [];
  for (const entry of [...frames].sort((left, right) => compareUtf8(left.frame.hash, right.frame.hash))) {
    const anchors = installed.get(entry.frame);
    if (!anchors) reject("installation");
    assertKindEvidence(entry.frame.anchors, entry.kind, entry.frame.typing);
    try {
      const result = scan(anchors, text, entry.frame.typing);
      matches.push({ ...entry, captures: result.captures, typing: entry.frame.typing, result });
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
    }
  }
  const selected = selectMatch(matches);
  const captures = selected.captures.map((capture, index) => selected.typing.slots[index] === "redacted" ? "" : capture);
  return { ...selected, captures, result: { ...selected.result, captures } };
}
