import { RS, US, serialize } from "./canonical.js";
import { reject } from "./errors.js";
import { utf8 } from "./unicode.js";
import { validateTyping } from "./typing.js";
import type { TypingPlan } from "./typing.js";
import { validateSender } from "./sender.js";
import { validateReading } from "./reading.js";
import type { Reading, ReadingContext } from "./reading.js";

export function isHash(value: unknown): value is string {
  return typeof value === "string" && value.length === 64 && [...value].every(scalar => "0123456789ABCDEF".includes(scalar));
}

export async function sha256(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === "string" ? utf8(input) : input;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)));
  return [...hash].map(byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export async function skeletonHash(anchors: readonly string[]): Promise<string> {
  return sha256(serialize(anchors));
}

export function typingCanonical(plan: TypingPlan): string {
  validateTyping(plan);
  return `TYPING-A${US}${plan.direction}${US}${plan.moneyProfile}${RS}${plan.slots.join(US)}`;
}

export async function typingDigest(plan: TypingPlan): Promise<string> {
  return sha256(typingCanonical(plan));
}

export function readingCanonical(reading: Reading, plan: TypingPlan, context?: ReadingContext): string {
  validateReading(reading, plan, context);
  const prefix = [reading.version, reading.hash, reading.typingDigest, reading.promptVersion,
    reading.phrasebookVersion, reading.modelKey, reading.modelVersion, "ZERO", reading.kind,
    reading.effect, reading.feeMode, reading.tariffId, String(reading.tariffPage)].join(US);
  return prefix + RS + reading.steps.map(step => `${step.phrase}=${step.slot}`).join(US);
}

export async function readingDigest(reading: Reading, plan: TypingPlan, context?: ReadingContext): Promise<string> {
  if (await typingDigest(plan) !== reading.typingDigest) reject("reading");
  const canonical = readingCanonical(reading, plan, context);
  if (utf8(canonical).length > 2048) reject("reading");
  return sha256(canonical);
}

function validateUid(uid: string): void {
  if (typeof uid !== "string" || uid.length === 0 || uid.includes(US) || uid.includes(RS)) reject("identity");
  utf8(uid);
}

export async function accountTag(hash: string, uid: string): Promise<string> {
  if (!isHash(hash)) reject("identity");
  validateUid(uid);
  return sha256(`MARRA-READING-A${RS}${hash}${RS}${uid}`);
}

export async function senderDigest(key: string): Promise<string> {
  validateSender(key);
  return sha256(`MARRA-SENDER-A${RS}${key}`);
}

export async function behaviourDigest(senderHash: string, candidateHash: string, uid: string): Promise<string> {
  if (!isHash(senderHash) || !isHash(candidateHash)) reject("identity");
  validateUid(uid);
  return sha256(`MARRA-BEHAVIOUR-A${RS}${senderHash}${RS}${candidateHash}${RS}${uid}`);
}
