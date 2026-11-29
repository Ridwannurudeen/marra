import { reject } from "./errors.js";
import { DISCRIMINATORS, PUBLIC_WORDS, detectDiscriminators, isOtp } from "./lexicon.js";
import { validateVerifiedNames } from "./sender.js";
import { category, compareUtf8, fold, hasNumber, normalize, tokenize, validateCapture } from "./unicode.js";
import type { Token } from "./unicode.js";

export interface LiteralToken {
  id: number;
  text: string;
  occurrences: { sampleIndex: number; tokenIndex: number; start: number; end: number }[];
}

export interface Structure {
  samples: string[];
  anchors: string[];
  captures: string[][];
  literalTokens: LiteralToken[];
  mappings: number[][];
}

export interface SamplePartition {
  sender: string;
  signature: string[];
  samples: string[];
}

export function auditLiterals(tokens: readonly LiteralToken[], verifiedNames: readonly string[] = []): number[] {
  if (!Array.isArray(verifiedNames)) reject("sender-name");
  if (verifiedNames.length > 0) validateVerifiedNames(verifiedNames);
  const publicRunIds = new Set<number>();
  const publicRuns = [...verifiedNames, ...Object.values(DISCRIMINATORS).flat().filter(entry => entry.includes(" "))];
  for (const name of publicRuns.map(value => tokenize(fold(value)).map(token => token.text))) {
    for (let start = 0; start + name.length <= tokens.length; start++) {
      const first = tokens[start];
      if (first.occurrences.length === 0) continue;
      if (name.every((word, offset) => {
        const token = tokens[start + offset];
        return fold(token.text) === word && token.occurrences.length === first.occurrences.length &&
          first.occurrences.every(occurrence => token.occurrences.some(candidate =>
            candidate.sampleIndex === occurrence.sampleIndex && candidate.tokenIndex === occurrence.tokenIndex + offset));
      })) {
        for (let offset = 0; offset < name.length; offset++) publicRunIds.add(tokens[start + offset].id);
      }
    }
  }
  return tokens.filter(token => {
    if (hasNumber(token.text)) return true;
    if (publicRunIds.has(token.id)) return false;
    const scalars = [...token.text];
    if (scalars.length > 0 && scalars.every(scalar => {
      const kind = category(scalar.codePointAt(0)!);
      return kind.startsWith("P") || scalar === "|";
    })) return false;
    let start = 0;
    let end = scalars.length;
    while (start < end && category(scalars[start].codePointAt(0)!).startsWith("P")) start++;
    while (end > start && category(scalars[end - 1].codePointAt(0)!).startsWith("P")) end--;
    return !PUBLIC_WORDS.has(fold(scalars.slice(start, end).join("")));
  }).map(token => token.id).sort((left, right) => left - right);
}

export function partitionSamples(samples: readonly { sender: string; text: string }[]): SamplePartition[] {
  const groups = new Map<string, SamplePartition>();
  for (const sample of samples) {
    const text = normalize(sample.text);
    const signature = detectDiscriminators(text).signature;
    const key = JSON.stringify([sample.sender, signature]);
    const group = groups.get(key);
    if (group) group.samples.push(text);
    else groups.set(key, { sender: sample.sender, signature, samples: [text] });
  }
  const partitions = [...groups.values()];
  for (const partition of partitions) {
    partition.samples = [...new Set(partition.samples)].sort(compareUtf8);
  }
  return partitions.sort((left, right) => compareUtf8(left.sender, right.sender) ||
    compareUtf8(left.signature.join("\u001F"), right.signature.join("\u001F")));
}

export function lcsPairs(left: readonly string[], right: readonly string[]): [number, number][] {
  const lengths = Array.from({ length: left.length + 1 }, () =>
    new Uint16Array(right.length + 1),
  );
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      lengths[i][j] = left[i] === right[j]
        ? lengths[i + 1][j + 1] + 1
        : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }

  const pairs: [number, number][] = [];
  let nextLeft = 0;
  let nextRight = 0;
  let remaining = lengths[0][0];
  while (remaining > 0) {
    let found = false;
    for (let i = nextLeft; i < left.length && !found; i++) {
      for (let j = nextRight; j < right.length; j++) {
        if (left[i] === right[j] && lengths[i + 1][j + 1] === remaining - 1) {
          pairs.push([i, j]);
          nextLeft = i + 1;
          nextRight = j + 1;
          remaining--;
          found = true;
          break;
        }
      }
    }
  }
  return pairs;
}

function reconstruct(tokens: readonly Token[], mapped: readonly number[]): { anchors: string[]; captures: string[] } {
  const retained = new Set(mapped);
  const anchors = [""];
  const captures: string[] = [];
  for (let index = 0; index < tokens.length; index++) {
    if (retained.has(index)) {
      anchors[anchors.length - 1] += (index > 0 ? " " : "") + tokens[index].text;
    } else if (index === 0 || retained.has(index - 1)) {
      if (index > 0) anchors[anchors.length - 1] += " ";
      captures.push(tokens[index].text);
      anchors.push("");
    } else captures[captures.length - 1] += " " + tokens[index].text;
  }
  for (const capture of captures) validateCapture(capture);
  return { anchors, captures };
}

function reconstructSamples(tokens: readonly Token[][], common: readonly { text: string; indices: number[] }[]): {
  anchors: string[];
  captures: string[][];
  mappings: number[][];
} {
  const mappings = tokens.map((_, sampleIndex) => common.map((token) => token.indices[sampleIndex]));
  for (let gap = 0; gap <= common.length; gap++) {
    const presence = mappings.map((mapped, sampleIndex) => {
      const before = gap === 0 ? -1 : mapped[gap - 1];
      const after = gap === common.length ? tokens[sampleIndex].length : mapped[gap];
      return after - before > 1;
    });
    if (presence.some((present) => present !== presence[0])) reject("optional-gap");
  }
  const rebuilt = tokens.map((sample, index) => reconstruct(sample, mappings[index]));
  const anchors = rebuilt[0].anchors;
  if (rebuilt.some((sample) => sample.anchors.length !== anchors.length ||
    sample.anchors.some((anchor, index) => anchor !== anchors[index]))) reject("structure");
  return { anchors, captures: rebuilt.map((sample) => sample.captures), mappings };
}

export function buildStructure(input: readonly string[], verifiedNames: readonly string[] = []): Structure {
  const samples = [...new Set(input.map((sample) => normalize(sample)))].sort(compareUtf8);
  if (samples.length < 4 || samples.length > 16) reject("sample-count");
  const tokens = samples.map(tokenize);
  const discriminators = samples.map(detectDiscriminators);
  if (samples.some(isOtp)) reject("otp");
  if (discriminators.some((found, sampleIndex) => found.tokenIndices.some((index) =>
    hasNumber(tokens[sampleIndex][index].text)))) reject("discriminator-number");
  const signature = JSON.stringify(discriminators[0].signature);
  if (discriminators.some((found) => JSON.stringify(found.signature) !== signature)) reject("partition");
  const projections = tokens.map((sample) => sample.flatMap((token, index) =>
    hasNumber(token.text) ? [] : [{ text: token.text, index }]));
  let common = projections[0].map((token) => ({ text: token.text, indices: [token.index] }));
  for (let sampleIndex = 1; sampleIndex < projections.length; sampleIndex++) {
    const projection = projections[sampleIndex];
    common = lcsPairs(common.map((token) => token.text), projection.map((token) => token.text))
      .map(([left, right]) => ({ text: common[left].text, indices: [...common[left].indices, projection[right].index] }));
  }
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
    const mapped = new Set(common.map((token) => token.indices[sampleIndex]));
    if (discriminators[sampleIndex].tokenIndices.some((index) => !mapped.has(index))) reject("discriminator-erased");
  }
  const literalTokens = common.map((token, id) => ({
    id,
    text: token.text,
    occurrences: token.indices.map((tokenIndex, sampleIndex) => ({
      sampleIndex, tokenIndex, start: tokens[sampleIndex][tokenIndex].start, end: tokens[sampleIndex][tokenIndex].end,
    })),
  }));
  reconstructSamples(tokens, common);
  const flagged = new Set(auditLiterals(literalTokens, verifiedNames));
  for (const id of flagged) {
    if (discriminators.some((found, sampleIndex) => found.tokenIndices.includes(common[id].indices[sampleIndex]))) reject("discriminator-flagged");
  }
  const flaggedText = new Set([...flagged].map(id => common[id].text));
  const foldedFlaggedText = new Set([...flaggedText].map(fold));
  common = common.filter((_, id) => !flagged.has(id));
  if (common.some(token => flaggedText.has(token.text) || foldedFlaggedText.has(fold(token.text)))) reject("audit");
  const structure = reconstructSamples(tokens, common);
  return { samples, ...structure, literalTokens };
}
