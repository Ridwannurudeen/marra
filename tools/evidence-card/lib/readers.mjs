// Strict readers: each turns a receipt JSON into a small public-safe summary.
// Only allowlisted values are copied. Extra/unknown fields are ignored; a
// missing required field is a malformed-receipt error.
import { malformedReceipt } from "./errors.mjs";
import { requireObject, requireArray } from "./fsutil.mjs";
import { mapBooleanOutcome } from "./summary.mjs";

// ---------------------------------------------------------------------------
// p1  (owner-held private P1 receipt)
// ---------------------------------------------------------------------------
export function readP1(r) {
  const kind = "p1";
  if (!r || typeof r !== "object") throw malformedReceipt(kind, "root is not an object");

  const languages = requireObject(r, kind, r, "languages") && r.languages;
  const fixed = requireObject(r, kind, r, "fixedPassLine") && r.fixedPassLine;
  const langs = {};
  for (const [code, l] of Object.entries(languages)) {
    if (!l || typeof l !== "object") throw malformedReceipt(kind, `language "${code}" is not an object`);
    langs[code] = {
      correct: l.correct,
      total: l.total,
      accuracy: l.accuracy,
      pass: l.pass,
    };
  }

  const device = r.device && typeof r.device === "object" ? r.device : {};

  return {
    runTimeUtc: r.startedAt,
    finishedAtUtc: r.finishedAt,
    model: Array.isArray(r.actualModels) && r.actualModels.length ? r.actualModels[0] : null,
    version: device.versionName != null ? String(device.versionName) : null,
    schemaVersion: null,
    requestedInference:
      r.pinnedConfig && typeof r.pinnedConfig === "object" ? r.pinnedConfig.inferenceMode : null,
    observedInference: r.inferenceSources,
    outcome: mapBooleanOutcome(kind, r.pass, r.blockedReason, r.outcome),
    headline: {
      passLinePercent:
        fixed.minimumSlotAccuracyPercent != null ? fixed.minimumSlotAccuracyPercent : 90,
      languages: langs,
    },
    hashes: {
      fixtureSha256: r.fixtureSha256,
      appApkSha256: device.installedAppApkSha256,
      testApkSha256: device.testApkSha256,
    },
  };
}

// ---------------------------------------------------------------------------
// teaching-gate  (android/TEACHING-GATE-*-RESULTS.json, schemaVersion 6)
// ---------------------------------------------------------------------------
export function readTeachingGate(r) {
  const kind = "teaching-gate";
  if (!r || typeof r !== "object") throw malformedReceipt(kind, "root is not an object");
  const device = r.device && typeof r.device === "object" ? r.device : {};

  return {
    runTimeUtc: r.startedAt,
    finishedAtUtc: r.finishedAt,
    model: Array.isArray(r.actualModels) && r.actualModels.length ? r.actualModels[0] : null,
    version: device.versionName != null ? String(device.versionName) : null,
    schemaVersion: typeof r.schemaVersion === "number" ? r.schemaVersion : null,
    requestedInference: r.requestedInferenceMode,
    observedInference: r.inferenceSources,
    outcome: mapBooleanOutcome(kind, r.pass, r.blockedReason, r.outcome),
    headline: {
      passedSets: r.passedSets,
      failedSets: r.failedSets,
      plannedSets: r.plannedSets,
      completedSets: r.completedSets,
      requiredPassedSets: r.requiredPassedSets,
    },
    hashes: {
      fixtureSha256: r.fixtureSha256,
    },
  };
}

// ---------------------------------------------------------------------------
// reading-gate  (owner-held private reading-gate receipts)
// ---------------------------------------------------------------------------
export function readReadingGate(r) {
  const kind = "reading-gate";
  if (!r || typeof r !== "object") throw malformedReceipt(kind, "root is not an object");

  const calls = requireArray(r, kind, r.calls, "calls");
  // Cases and sessions from the recorded reading calls (task === "READING").
  const reading = calls.filter((c) => c && c.task === "READING");
  const caseNames = new Set();
  let maxRun = -1;
  let allDigestsIdentical = true;
  const byCase = new Map();
  for (const c of reading) {
    caseNames.add(c.case);
    if (typeof c.run === "number") maxRun = Math.max(maxRun, c.run);
    const digest = c.digest || c.canonicalSha256;
    if (digest != null) {
      const set = byCase.get(c.case) || new Set();
      set.add(digest);
      byCase.set(c.case, set);
    }
  }
  if (reading.length === 0) allDigestsIdentical = false;
  for (const set of byCase.values()) {
    if (set.size !== 1) {
      allDigestsIdentical = false;
      break;
    }
  }

  // Observed sources straight from the recorded calls.
  const sources = {};
  for (const c of calls) {
    const k = c && c.inferenceSource != null ? c.inferenceSource : "unresolved";
    sources[k] = (sources[k] || 0) + 1;
  }
  // Use sdkCalls from inferenceEvidence when present (more faithful to call
  // counts than per-call entries), else the call tally above.
  const evidence = Array.isArray(r.inferenceEvidence) ? r.inferenceEvidence : null;
  let observed = sources;
  if (evidence && evidence.length) {
    const fromEvidence = {};
    for (const e of evidence) {
      const k = e && e.inferenceSource != null ? e.inferenceSource : "unresolved";
      const n = typeof e.sdkCalls === "number" ? e.sdkCalls : 1;
      fromEvidence[k] = (fromEvidence[k] || 0) + n;
    }
    observed = fromEvidence;
  }

  const device = r.device && typeof r.device === "object" ? r.device : {};
  return {
    runTimeUtc: r.startedAt,
    finishedAtUtc: r.finishedAt,
    model: r.modelVersion || r.modelKey || null,
    version: device.versionName != null ? String(device.versionName) : null,
    schemaVersion: typeof r.schemaVersion === "number" ? r.schemaVersion : null,
    requestedInference: r.requestedInferenceMode,
    observedInference: observed,
    outcome: mapBooleanOutcome(kind, r.pass, r.blockedReason, r.outcome),
    headline: {
      cases: caseNames.size,
      sessions: maxRun + 1,
      plannedReadingCalls: r.plannedReadingCalls,
      completedReadingCalls: r.completedReadingCalls,
      digestsIdentical: allDigestsIdentical,
      probesCompleted: r.completedProbeCalls,
      probesPlanned: r.plannedProbeCalls,
    },
    hashes: {
      fixtureSha256: r.fixtureSha256,
    },
  };
}

// ---------------------------------------------------------------------------
// p1-replay  (owner-held private replay receipt)
// ---------------------------------------------------------------------------
export function readP1Replay(r) {
  const kind = "p1-replay";
  if (!r || typeof r !== "object") throw malformedReceipt(kind, "root is not an object");
  if (typeof r.allCasesMatched !== "boolean") {
    throw malformedReceipt(kind, 'missing boolean field "allCasesMatched"');
  }
  const languages = r.languages && typeof r.languages === "object" ? r.languages : {};
  const langs = {};
  for (const [code, l] of Object.entries(languages)) {
    if (!l || typeof l !== "object") continue;
    langs[code] = {
      replayed: l.replayed,
      recorded: l.receipt25Nov != null ? l.receipt25Nov : l.receipt,
      match: l.match,
    };
  }
  return {
    runTimeUtc: null,
    finishedAtUtc: null,
    model: null,
    version: null,
    schemaVersion: null,
    requestedInference: null,
    observedInference: null,
    outcome: r.allCasesMatched === true ? "pass" : "fail",
    headline: {
      allCasesMatched: r.allCasesMatched,
      languages: langs,
    },
    hashes: {},
  };
}

// ---------------------------------------------------------------------------
// b2  (web/release/unknown-b2.json, schema from web/UNKNOWN-COMPANION.md)
//
// The receipt carries the returned `kind` (the model's cloud decision on the
// frozen category-marker prompt) and `shapeSha256` (the frozen marker digest);
// the frozen expected kind is NOT in the receipt. "correct" is the count of
// rows whose returned kind matches the frozen kind for that case id, computed
// against the frozen casebook below — the same scoring rule the build applies
// in web/scripts/unknown-release.ts verifyUnknownB2. The casebook mirrors
// web/scripts/unknown-b2-cases.json (public, contains no alerts or results).
// ---------------------------------------------------------------------------
const B2_VERSION = "MARRA-B2-1";
const B2_EVIDENCE_CLASS = "live-firebase-ai-logic";
const B2_KINDS = ["debit", "credit", "failed", "reversal", "fee", "loan_due", "token", "unknown"];

const B2_CASEBOOK = {
  "kopa-1": "debit", "kopa-2": "credit", "kopa-3": "debit", "kopa-4": "debit", "kopa-5": "credit",
  "monilink-1": "debit", "monilink-2": "debit", "monilink-3": "debit", "monilink-4": "debit", "monilink-5": "debit",
  "azur-1": "debit", "azur-2": "credit", "azur-3": "debit", "azur-4": "debit", "azur-5": "credit",
  "sterlane-1": "debit", "sterlane-2": "credit", "sterlane-3": "debit", "sterlane-4": "debit", "sterlane-5": "credit",
  "zamcash-1": "credit", "zamcash-2": "debit", "zamcash-3": "debit", "zamcash-4": "credit", "zamcash-5": "debit",
};

function isEmptyB2Receipt(r) {
  if (r == null || typeof r !== "object") return true;
  if (Array.isArray(r)) return r.length === 0;
  return Object.keys(r).length === 0;
}

const HEX64 = /^[0-9a-f]{64}$/;

export function readB2(r) {
  const kind = "b2";

  // Absent/empty receipt (the file is `{}` in this build) -> blocked/pending.
  if (isEmptyB2Receipt(r)) {
    return {
      runTimeUtc: null,
      finishedAtUtc: null,
      model: null,
      version: null,
      schemaVersion: null,
      requestedInference: null,
      observedInference: null,
      outcome: "blocked",
      headline: { total: 25, correct: null, inCloud: null, leaks: null, pending: true },
      hashes: {},
    };
  }

  if (r.version !== B2_VERSION) throw malformedReceipt(kind, `version must be "${B2_VERSION}"`);
  if (r.evidenceClass !== B2_EVIDENCE_CLASS) {
    throw malformedReceipt(kind, `evidenceClass must be "${B2_EVIDENCE_CLASS}"`);
  }
  for (const key of ["sourceSha256", "configSha256", "corpusSha256", "captureSha256"]) {
    if (typeof r[key] !== "string" || !HEX64.test(r[key].trim().toLowerCase())) {
      throw malformedReceipt(kind, `"${key}" must be a lowercase 64-char SHA-256`);
    }
  }
  if (typeof r.model !== "string" || !r.model) throw malformedReceipt(kind, "missing model");
  if (typeof r.sdkVersion !== "string" || !r.sdkVersion) throw malformedReceipt(kind, "missing sdkVersion");
  if (typeof r.requestedMode !== "string" || !r.requestedMode) {
    throw malformedReceipt(kind, "missing requestedMode");
  }

  const canaries = requireObject(r, kind, r, "canaries");
  for (const key of ["nameCases", "numberCases", "leakedNameTokens", "leakedNumberTokens"]) {
    if (typeof canaries[key] !== "number" || !Number.isFinite(canaries[key])) {
      throw malformedReceipt(kind, `canaries.${key} must be a number`);
    }
  }
  if (!Number.isInteger(canaries.nameCases) || canaries.nameCases <= 0) {
    throw malformedReceipt(kind, "canaries.nameCases must be a positive integer");
  }
  if (!Number.isInteger(canaries.numberCases) || canaries.numberCases <= 0) {
    throw malformedReceipt(kind, "canaries.numberCases must be a positive integer");
  }

  const cases = requireArray(r, kind, r.cases, "cases");
  if (cases.length !== 25) {
    throw malformedReceipt(kind, `cases must contain exactly 25 records (got ${cases.length})`);
  }

  let correct = 0;
  let inCloud = 0;
  let caseLeaks = 0;
  const seen = new Set();
  for (const c of cases) {
    if (!c || typeof c !== "object") throw malformedReceipt(kind, "case record is not an object");
    if (typeof c.caseId !== "string" || !Object.hasOwn(B2_CASEBOOK, c.caseId)) {
      throw malformedReceipt(kind, `case record has unknown caseId ${JSON.stringify(c.caseId)}`);
    }
    if (seen.has(c.caseId)) throw malformedReceipt(kind, `duplicate caseId "${c.caseId}"`);
    seen.add(c.caseId);
    if (typeof c.shapeSha256 !== "string" || !HEX64.test(c.shapeSha256.trim().toLowerCase())) {
      throw malformedReceipt(kind, `case "${c.caseId}" shapeSha256 must be a 64-char SHA-256`);
    }
    if (typeof c.kind !== "string" || !B2_KINDS.includes(c.kind)) {
      throw malformedReceipt(kind, `case "${c.caseId}" has invalid kind ${JSON.stringify(c.kind)}`);
    }
    if (c.inferenceSource !== "in_cloud" && c.inferenceSource !== "on_device") {
      throw malformedReceipt(kind, `case "${c.caseId}" has invalid inferenceSource ${JSON.stringify(c.inferenceSource)}`);
    }
    if (typeof c.leakedNameTokens !== "number" || !Number.isFinite(c.leakedNameTokens)) {
      throw malformedReceipt(kind, `case "${c.caseId}" leakedNameTokens must be a number`);
    }

    if (c.kind === B2_CASEBOOK[c.caseId]) correct += 1;
    if (c.inferenceSource === "in_cloud") inCloud += 1;
    caseLeaks += c.leakedNameTokens;
  }

  const leaks = canaries.leakedNameTokens + canaries.leakedNumberTokens + caseLeaks;
  const pass = correct >= 20 && inCloud === cases.length && leaks === 0;

  return {
    runTimeUtc: null,
    finishedAtUtc: null,
    model: r.model,
    version: null,
    schemaVersion: null,
    requestedInference: r.requestedMode,
    observedInference: { IN_CLOUD: inCloud },
    outcome: pass ? "pass" : "fail",
    headline: {
      total: cases.length,
      correct,
      inCloud,
      leaks,
      nameCases: canaries.nameCases,
      numberCases: canaries.numberCases,
      pending: false,
    },
    hashes: {
      captureSha256: r.captureSha256,
      sourceSha256: r.sourceSha256,
      configSha256: r.configSha256,
      corpusSha256: r.corpusSha256,
    },
  };
}

// ---------------------------------------------------------------------------
// release-audit  (release audit receipt schema)
// ---------------------------------------------------------------------------
export function readReleaseAudit(r) {
  const kind = "release-audit";
  if (!r || typeof r !== "object") throw malformedReceipt(kind, "root is not an object");
  const checks = requireArray(r, kind, r.checks, "checks");
  if (checks.length === 0) throw malformedReceipt(kind, "checks must not be empty");

  let passed = 0;
  let failed = 0;
  let blocked = 0;
  for (const c of checks) {
    if (!c || typeof c !== "object" || typeof c.id !== "string" || typeof c.result !== "string") {
      throw malformedReceipt(kind, "check record must have string id and result");
    }
    if (c.result === "pass") passed += 1;
    else if (c.result === "fail") failed += 1;
    else if (c.result === "blocked") blocked += 1;
    else throw malformedReceipt(kind, `check "${c.id}" has invalid result "${c.result}"`);
  }

  // A failing check is never softened into "blocked". Fail wins over blocked,
  // blocked over pass.
  const outcome = failed > 0 ? "fail" : blocked > 0 ? "blocked" : "pass";

  return {
    runTimeUtc: typeof r.utcTime === "string" ? r.utcTime : typeof r.startedAt === "string" ? r.startedAt : null,
    finishedAtUtc: null,
    model: null,
    version: typeof r.tool === "string" ? r.tool : null,
    schemaVersion: null,
    requestedInference: null,
    observedInference: null,
    outcome,
    headline: {
      checksPassed: passed,
      checksTotal: checks.length,
      checksBlocked: blocked,
      checksFailed: failed,
    },
    hashes: {
      toolSha256: r.toolSha256,
    },
  };
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------
export const READERS = {
  p1: readP1,
  "teaching-gate": readTeachingGate,
  "reading-gate": readReadingGate,
  "p1-replay": readP1Replay,
  b2: readB2,
  "release-audit": readReleaseAudit,
};

export const KINDS = Object.keys(READERS);
