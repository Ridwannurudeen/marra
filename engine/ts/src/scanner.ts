import { validateAnchors } from "./canonical.js";
import { reject } from "./errors.js";
import { normalize, validateCapture } from "./unicode.js";
import { detectDiscriminators } from "./lexicon.js";
import { emptyFields, extract, validateTyping } from "./typing.js";
import type { Fields, TypingPlan } from "./typing.js";

export interface ScanStats { comparisons: number; textVisits: number; anchorScalars: number; messageScalars: number }
export interface ScanResult { captures: string[]; fields: Fields | null; stats: ScanStats }
export interface CompiledAnchors { readonly anchors: readonly string[] }
interface CompiledPatterns { patterns: readonly (readonly string[])[]; tables: readonly (readonly number[])[] }
const compiledPatterns = new WeakMap<CompiledAnchors, CompiledPatterns>();

function failureTable(pattern: readonly string[], stats?: ScanStats): number[] {
  const table = new Array<number>(pattern.length).fill(0);
  for (let i = 1, j = 0; i < pattern.length; i++) {
    while (j > 0) {
      if (stats) stats.comparisons++;
      if (pattern[i] === pattern[j]) break;
      j = table[j - 1];
    }
    if (stats) stats.comparisons++;
    if (pattern[i] === pattern[j]) j++;
    table[i] = j;
  }
  return table;
}

export function compileAnchors(anchors: readonly string[]): CompiledAnchors {
  validateAnchors(anchors);
  const compiled = Object.freeze({ anchors: Object.freeze([...anchors]) });
  const patterns = Object.freeze(anchors.map(anchor => Object.freeze([...anchor])));
  const tables = Object.freeze(patterns.map(pattern => Object.freeze(failureTable(pattern))));
  compiledPatterns.set(compiled, { patterns, tables });
  return compiled;
}

export function kmpOccurrences(text: string, literal: string, start = 0): { positions: number[]; stats: ScanStats } {
  const message = [...text];
  const pattern = [...literal];
  if (pattern.length === 0 || !Number.isInteger(start) || start < 0 || start > message.length) reject("grammar");
  const stats: ScanStats = { comparisons: 0, textVisits: 0, anchorScalars: pattern.length, messageScalars: message.length };
  const table = failureTable(pattern, stats);
  const positions: number[] = [];
  for (let i = start, j = 0; i < message.length; i++) {
    stats.textVisits++;
    while (j > 0) {
      stats.comparisons++;
      if (message[i] === pattern[j]) break;
      j = table[j - 1];
    }
    stats.comparisons++;
    if (message[i] === pattern[j]) j++;
    if (j === pattern.length) {
      positions.push(i - pattern.length + 1);
      j = table[j - 1];
    }
  }
  return { positions, stats };
}

export function scan(anchors: readonly string[] | CompiledAnchors, input: string | Uint8Array, plan?: TypingPlan, validateTypes = true): ScanResult {
  return scanNormalized(anchors, normalize(input), plan, validateTypes);
}

export function scanNormalized(source: readonly string[] | CompiledAnchors, text: string, plan?: TypingPlan, validateTypes = true): ScanResult {
  const compiled = Array.isArray(source) ? compileAnchors(source) : source as CompiledAnchors;
  const prepared = compiledPatterns.get(compiled);
  if (!prepared) reject("grammar");
  const anchors = compiled.anchors;
  if (plan) validateTyping(plan, anchors.length - 1);
  const message = [...text];
  const { patterns, tables } = prepared;
  const stats: ScanStats = { comparisons: 0, textVisits: 0,
    anchorScalars: patterns.reduce((sum, pattern) => sum + pattern.length, 0), messageScalars: message.length };
  const first = patterns[0];
  for (let i = 0; i < first.length; i++) {
    stats.comparisons++;
    if (first[i] !== message[i]) reject("prefix");
  }
  let cursor = first.length;
  const captures: string[] = [];
  for (let blank = 0; blank < patterns.length - 1; blank++) {
    const pattern = patterns[blank + 1];
    let position = message.length;
    if (pattern.length > 0) {
      const table = tables[blank + 1];
      let found = false;
      let j = 0;
      let next = cursor;
      for (; next < message.length; next++) {
        stats.textVisits++;
        while (j > 0) {
          stats.comparisons++;
          if (message[next] === pattern[j]) break;
          j = table[j - 1];
        }
        stats.comparisons++;
        if (message[next] === pattern[j]) j++;
        if (j === pattern.length) {
          position = next - pattern.length + 1;
          j = table[j - 1];
          found = true;
          next++;
          break;
        }
      }
      if (!found) reject("missing-anchor");
      const capture = message.slice(cursor, position).join("");
      validateCapture(capture);
      if (validateTypes) {
        if (detectDiscriminators(capture).roles.length > 0) reject("discriminator");
        if (plan) extract([...captures, capture], { ...plan, slots: plan.slots.slice(0, blank + 1) });
      }
      for (; next < message.length; next++) {
        stats.textVisits++;
        while (j > 0) {
          stats.comparisons++;
          if (message[next] === pattern[j]) break;
          j = table[j - 1];
        }
        stats.comparisons++;
        if (message[next] === pattern[j]) j++;
        if (j === pattern.length) reject("ambiguity");
      }
    } else {
      const capture = message.slice(cursor, position).join("");
      validateCapture(capture);
      if (validateTypes && detectDiscriminators(capture).roles.length > 0) reject("discriminator");
      if (validateTypes && plan) extract([...captures, capture], { ...plan, slots: plan.slots.slice(0, blank + 1) });
    }
    const capture = message.slice(cursor, position).join("");
    captures.push(capture);
    cursor = position + pattern.length;
  }
  if (cursor !== message.length) reject("suffix");
  return { captures, fields: plan && validateTypes ? extract(captures, plan, anchors) : validateTypes ? emptyFields("none") : null, stats };
}
