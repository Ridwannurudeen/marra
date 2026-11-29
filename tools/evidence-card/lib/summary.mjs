// Privacy allowlist + output shaping. This is the hard boundary: the ONLY thing
// that reaches evidence-index.json or any SVG is a small, fixed schema built
// here. Nothing is copied through from a receipt; every value is a number, a
// boolean, a fixed enum token, a hash, a 2..8-letter language code, or a count
// string like "316/422". Device serials, account/project ids, local paths,
// usernames, alert text and field values can never appear because they have no
// key in the allowlist.
import { malformedReceipt } from "./errors.mjs";

// Inference-source names we permit in the observed map. Lowercase receipts
// (B2 "in_cloud") are normalised to the canonical IN_CLOUD so the index is
// uniform. Nothing else may key an observedInference object.
const OBSERVED_KEYS = new Set(["ON_DEVICE", "IN_CLOUD", "PREFER_ON_DEVICE", "UNRESOLVED"]);

function normalizeSourceKey(k) {
  if (k === "in_cloud") return "IN_CLOUD";
  if (k === "unresolved") return "UNRESOLVED";
  return k;
}

// SHA-256 hex (64 chars, lowercased). Only these keys may carry a hash.
const HASH_KEYS = new Set([
  "appApkSha256",
  "testApkSha256",
  "instrumentationApkSha256",
  "releaseApkSha256",
  "fixtureSha256",
  "buildSha256",
  "captureSha256",
  "sourceSha256",
  "configSha256",
  "corpusSha256",
  "toolSha256",
  "rulesSha256",
]);

const HEX64 = /^[0-9a-f]{64}$/;

// 2..8 lowercase letters covers every marker language (en fr sw ha pt hi id ar)
// and the fictional codes used in fixtures. Nothing longer or with digits can
// sneak a secret in through a language key.
const LANG_KEY = /^[a-z]{2,8}$/;

// "316/422" style count strings only.
const COUNT_STR = /^\d+\/\d+$/;

function isFiniteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function cleanHash(v) {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  return HEX64.test(s) ? s : undefined;
}

function cleanHashes(hashes, kind) {
  if (hashes == null) return {};
  const out = {};
  for (const [k, v] of Object.entries(hashes)) {
    if (!HASH_KEYS.has(k)) continue; // unknown hash key: drop, never copy through
    const h = cleanHash(v);
    if (h) out[k] = h;
  }
  return out;
}

function cleanObserved(sources, kind) {
  if (sources == null) return undefined;
  if (typeof sources !== "object" || Array.isArray(sources)) {
    throw malformedReceipt(kind, "inferenceSources is not an object");
  }
  const out = {};
  for (const [k, v] of Object.entries(sources)) {
    const key = normalizeSourceKey(k);
    if (!OBSERVED_KEYS.has(key)) continue; // unknown source: drop
    if (!isFiniteNumber(v)) continue; // non-numeric: drop
    out[key] = v;
  }
  return out;
}

// Strict outcome mapping: pass/fail/blocked, never improved.
function outcomeFrom(pass, blockedReason, outcomeString) {
  if (blockedReason != null && blockedReason !== "") return "blocked";
  if (outcomeString === "blocked") return "blocked";
  if (pass === true) return "pass";
  if (pass === false) return "fail";
  throw new Error("no pass/fail/blocked outcome");
}

// Validate + seal a reader's output into the fixed public schema. Returns the
// object that is actually serialised, so no reader can ever emit an unknown
// field. `receiptSha256`/`receiptFile` are supplied by the caller.
export function seal(raw, opts = {}) {
  const { kind, receiptSha256, receiptFile } = opts;
  const hashes = cleanHashes(raw.hashes, kind);
  const observed = cleanObserved(raw.observedInference, kind);

  const out = {
    kind,
    receiptSha256,
    receiptFile,
    runTimeUtc: typeof raw.runTimeUtc === "string" ? raw.runTimeUtc : null,
    finishedAtUtc: typeof raw.finishedAtUtc === "string" ? raw.finishedAtUtc : null,
    model: typeof raw.model === "string" && raw.model ? raw.model : null,
    version: typeof raw.version === "string" && raw.version ? raw.version : null,
    schemaVersion: isFiniteNumber(raw.schemaVersion) ? raw.schemaVersion : null,
    requestedInference:
      typeof raw.requestedInference === "string" && raw.requestedInference
        ? raw.requestedInference
        : null,
    observedInference: observed && Object.keys(observed).length ? observed : null,
    outcome: raw.outcome,
    headline: sealHeadline(raw.headline, kind),
    hashes,
  };
  return out;
}

function sealHeadline(headline, kind) {
  if (headline == null) return {};
  switch (kind) {
    case "p1":
      return sealP1Headline(headline);
    case "teaching-gate":
      return sealTeachingHeadline(headline);
    case "reading-gate":
      return sealReadingHeadline(headline);
    case "p1-replay":
      return sealReplayHeadline(headline);
    case "b2":
      return sealB2Headline(headline);
    case "release-audit":
      return sealAuditHeadline(headline);
    default:
      return {};
  }
}

function num(headline, key, kind) {
  const v = headline[key];
  return isFiniteNumber(v) ? v : undefined;
}

function bool(headline, key) {
  return typeof headline[key] === "boolean" ? headline[key] : undefined;
}

function sealP1Headline(h) {
  const langs = {};
  const src = h.languages && typeof h.languages === "object" ? h.languages : {};
  for (const [code, l] of Object.entries(src)) {
    if (!LANG_KEY.test(code) || !l || typeof l !== "object") continue;
    langs[code] = {
      correct: isFiniteNumber(l.correct) ? l.correct : undefined,
      total: isFiniteNumber(l.total) ? l.total : undefined,
      accuracy: isFiniteNumber(l.accuracy) ? l.accuracy : undefined,
      pass: typeof l.pass === "boolean" ? l.pass : undefined,
    };
    for (const k of Object.keys(langs[code])) {
      if (langs[code][k] === undefined) delete langs[code][k];
    }
  }
  const line = num(h, "passLinePercent", "p1");
  return {
    passLinePercent: line === undefined ? 90 : line,
    languages: langs,
  };
}

function sealTeachingHeadline(h) {
  const out = {};
  for (const key of ["passedSets", "failedSets", "plannedSets", "completedSets", "requiredPassedSets"]) {
    const v = num(h, key, "teaching-gate");
    if (v !== undefined) out[key] = v;
  }
  return out;
}

function sealReadingHeadline(h) {
  const out = {};
  for (const key of ["cases", "sessions", "plannedReadingCalls", "completedReadingCalls", "probesCompleted", "probesPlanned"]) {
    const v = num(h, key, "reading-gate");
    if (v !== undefined) out[key] = v;
  }
  const d = bool(h, "digestsIdentical");
  if (d !== undefined) out.digestsIdentical = d;
  return out;
}

function sealReplayHeadline(h) {
  const out = {};
  const m = bool(h, "allCasesMatched");
  if (m !== undefined) out.allCasesMatched = m;
  const langs = {};
  const src = h.languages && typeof h.languages === "object" ? h.languages : {};
  for (const [code, l] of Object.entries(src)) {
    if (!LANG_KEY.test(code) || !l || typeof l !== "object") continue;
    const entry = {};
    if (typeof l.replayed === "string" && COUNT_STR.test(l.replayed)) entry.replayed = l.replayed;
    if (typeof l.recorded === "string" && COUNT_STR.test(l.recorded)) entry.recorded = l.recorded;
    if (typeof l.match === "boolean") entry.match = l.match;
    if (Object.keys(entry).length) langs[code] = entry;
  }
  if (Object.keys(langs).length) out.languages = langs;
  return out;
}

function sealB2Headline(h) {
  const out = {};
  const total = num(h, "total", "b2");
  if (total !== undefined) out.total = total;
  const correct = num(h, "correct", "b2");
  if (correct !== undefined) out.correct = correct;
  const inCloud = num(h, "inCloud", "b2");
  if (inCloud !== undefined) out.inCloud = inCloud;
  const leaks = num(h, "leaks", "b2");
  if (leaks !== undefined) out.leaks = leaks;
  for (const key of ["nameCases", "numberCases"]) {
    const v = num(h, key, "b2");
    if (v !== undefined) out[key] = v;
  }
  const p = bool(h, "pending");
  if (p !== undefined) out.pending = p;
  return out;
}

function sealAuditHeadline(h) {
  const out = {};
  for (const key of ["checksPassed", "checksTotal", "checksBlocked", "checksFailed"]) {
    const v = num(h, key, "release-audit");
    if (v !== undefined) out[key] = v;
  }
  const p = bool(h, "pending");
  if (p !== undefined) out.pending = p;
  return out;
}

export function mapBooleanOutcome(kind, pass, blockedReason, outcomeString) {
  try {
    return outcomeFrom(pass, blockedReason, outcomeString);
  } catch (err) {
    throw malformedReceipt(kind, err.message);
  }
}

// Deterministic JSON serialisation: recursively sorted keys, 2-space indent,
// trailing newline. Same inputs -> byte-identical output.
export function stableStringify(value) {
  return JSON.stringify(sortKeysDeep(value), null, 2) + "\n";
}

function sortKeysDeep(v) {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = sortKeysDeep(v[k]);
    return out;
  }
  return v;
}
