// Shared fixtures + helpers for the evidence-card tests. Fictional data only;
// planted secrets are distinctive tokens the privacy tests assert never reach
// any output.
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildIndex } from "../lib/index.mjs";

// Distinctive planted secrets (never valid SHA / never in the allowlist).
export const PLANTED_SERIAL = "PLANTED-SERIAL-7f3a";
export const PLANTED_PATH = "/private/planted-user/very/private/path.json";
export const PLANTED_EMAIL = "planted@example.com";
export const PLANTED_ALERT = "PLANTED-ALERT-TEXT-9c2b debit your routing";

// Deterministic 64-char lowercase hex from a tag (never uses non-hex letters;
// cleanHash requires a real 64-hex string).
export const hex = (tag) =>
  Array.from({ length: 64 }, (_, i) => {
    const code = tag.charCodeAt(i % tag.length) || i;
    return "0123456789abcdef"[(code + i) & 15];
  }).join("");

// Build a fictional p1 receipt. `pass` drives the outcome; en/fr languages are
// fixed so the frozen 90% line and a FAIL are both exercised.
export function p1Fixture({ pass = false, serial = PLANTED_SERIAL, extra = {} } = {}) {
  return {
    startedAt: "2026-11-20T10:00:00.000000Z",
    finishedAt: "2026-11-20T10:05:00.000000Z",
    outcome: "completed",
    pass,
    blockedReason: null,
    fixedPassLine: { minimumSlotAccuracyPercent: 90 },
    device: {
      serial,
      model: "Pixel 90",
      versionName: "0.9.1",
      versionCode: 1,
      installedAppApkSha256: hex("APPAPK"),
      testApkSha256: hex("TESTAPK"),
    },
    pinnedConfig: { inferenceMode: "ONLY_ON_DEVICE", cloudEnabled: false },
    inferenceSources: { ON_DEVICE: 10, unresolved: 1 },
    actualModels: ["nano-v4-full"],
    fixtureSha256: hex("FIXTURE"),
    languages: {
      en: { plannedCases: 2, completedCases: 2, acceptedCases: 1, correct: 3, total: 4, accuracy: 75.0, pass: false },
      fr: { plannedCases: 1, completedCases: 1, acceptedCases: 1, correct: 2, total: 2, accuracy: 100.0, pass: true },
    },
    ...extra,
  };
}

export function teachingFixture({ pass = true, passedSets = 5, plannedSets = 6, extra = {} } = {}) {
  return {
    schemaVersion: 6,
    startedAt: "2026-11-21T10:00:00.000000Z",
    finishedAt: "2026-11-21T10:05:00.000000Z",
    outcome: "completed",
    pass,
    requestedInferenceMode: "ONLY_ON_DEVICE",
    passedSets,
    failedSets: plannedSets - passedSets,
    plannedSets,
    completedSets: plannedSets,
    requiredPassedSets: 5,
    inferenceSources: { ON_DEVICE: passedSets, unresolved: 1 },
    actualModels: ["nano-v4-full"],
    device: { serial: PLANTED_SERIAL, versionName: "0.9.1" },
    fixtureSha256: hex("TEACHFIXTURE"),
    ...extra,
  };
}

// Reading gate: `cases` names x `sessions` runs, one digest per case (default
// identical) — override digest mismatches via `varyCase`.
export function readingFixture({
  pass = false,
  cases = ["debit", "credit"],
  sessions = 3,
  probesCompleted = 2,
  probesPlanned = 2,
  varyCase = null,
  extra = {},
} = {}) {
  const calls = [];
  const evidence = [];
  for (const c of cases) {
    for (let run = 0; run < sessions; run++) {
      const digest = c === varyCase ? hex(`CASE-${c}-${run}`) : hex(`CASE-${c}`);
      calls.push({
        task: "READING",
        case: c,
        run,
        allowedSetSize: 2,
        modelDecision: { kind: c },
        inferenceSource: "ON_DEVICE",
        modelVersion: "nano-v4-full",
        validated: true,
        digest,
        canonicalSha256: digest,
      });
      evidence.push({ inferenceSource: "ON_DEVICE", modelVersion: "nano-v4-full", sdkCalls: 1 });
    }
  }
  // one BUSY probe attempt -> an "unresolved" source, only when probes are hit
  if (varyCase !== null) {
    calls.push({ task: "ENTROPY_PROBE", case: varyCase, inferenceSource: null, modelVersion: null, digest: null });
    evidence.push({ inferenceSource: null, sdkCalls: 1 });
  }
  const readingCalls = cases.length * sessions;
  return {
    schemaVersion: 2,
    startedAt: "2026-11-22T10:00:00.000000Z",
    finishedAt: "2026-11-22T10:05:00.000000Z",
    outcome: "failed",
    pass,
    failureType: "java.lang.AssertionError",
    modelVersion: "nano-v4-full",
    modelKey: "gemini-nano-stable-a",
    requestedInferenceMode: "ONLY_ON_DEVICE",
    plannedReadingCalls: readingCalls,
    completedReadingCalls: readingCalls,
    plannedProbeCalls: probesPlanned,
    completedProbeCalls: probesCompleted,
    device: { versionName: "0.9.1", serial: PLANTED_SERIAL },
    fixtureSha256: hex("READFIXTURE"),
    inferenceEvidence: evidence,
    calls,
    ...extra,
  };
}

export function replayFixture({ allCasesMatched = true } = {}) {
  return {
    receipt: PLANTED_PATH,
    fixture: "p1-cases.json",
    allCasesMatched,
    languages: {
      en: { replayed: "3/4", receipt25Nov: "3/4", match: true },
      fr: { replayed: "2/2", receipt25Nov: "2/2", match: true },
    },
  };
}

// B2 frozen casebook mirrors lib/readers.mjs B2_CASEBOOK.
export const B2_CASEBOOK = {
  "kopa-1": "debit", "kopa-2": "credit", "kopa-3": "debit", "kopa-4": "debit", "kopa-5": "credit",
  "monilink-1": "debit", "monilink-2": "debit", "monilink-3": "debit", "monilink-4": "debit", "monilink-5": "debit",
  "azur-1": "debit", "azur-2": "credit", "azur-3": "debit", "azur-4": "debit", "azur-5": "credit",
  "sterlane-1": "debit", "sterlane-2": "credit", "sterlane-3": "debit", "sterlane-4": "debit", "sterlane-5": "credit",
  "zamcash-1": "credit", "zamcash-2": "debit", "zamcash-3": "debit", "zamcash-4": "credit", "zamcash-5": "debit",
};

export function b2Fixture({ correct = 25, leaks = 0, extra = {} } = {}) {
  const ids = Object.keys(B2_CASEBOOK);
  const cases = ids.map((caseId, i) => {
    const expected = B2_CASEBOOK[caseId];
    const kind = i < correct ? expected : expected === "debit" ? "credit" : "debit";
    return {
      caseId,
      shapeSha256: hex(`SHAPE-${caseId}`),
      kind,
      inferenceSource: "in_cloud",
      leakedNameTokens: i === 0 ? leaks : 0,
    };
  });
  return {
    version: "MARRA-B2-1",
    evidenceClass: "live-firebase-ai-logic",
    sourceSha256: hex("SOURCE"),
    configSha256: hex("CONFIG"),
    corpusSha256: hex("CORPUS"),
    captureSha256: hex("CAPTURE"),
    model: "gemini-2.5-flash",
    sdkVersion: "12.0.0",
    requestedMode: "PREFER_ON_DEVICE",
    canaries: {
      nameCases: 5,
      numberCases: 4,
      leakedNameTokens: 0,
      leakedNumberTokens: 0,
    },
    cases,
    ...extra,
  };
}

export function auditFixture({ results = ["pass", "pass", "pass"], extra = {} } = {}) {
  const checks = results.map((r, i) => ({ id: `check-${i}`, result: r }));
  return {
    utcTime: "2026-11-28T12:00:00.000000Z",
    toolSha256: hex("AUDITTOOL"),
    checks,
    ...extra,
  };
}

// Write receipts to a fresh temp dir, returning a buildIndex-bound runner.
export function receiptDirWith(files) {
  const dir = mkdtempSync(join(tmpdir(), "evidence-card-test-"));
  const paths = {};
  for (const [name, obj] of Object.entries(files)) {
    const p = join(dir, name);
    writeFileSync(p, JSON.stringify(obj, null, 2), "utf8");
    paths[name] = p;
  }
  return { dir, paths };
}

// Build an index from a list of explicit receipt specs.
// Each spec: { kind, name, content }.
export async function buildReceipts(specs) {
  const dir = mkdtempSync(join(tmpdir(), "evidence-card-test-"));
  const receipts = [];
  for (const spec of specs) {
    const p = join(dir, spec.name);
    writeFileSync(p, JSON.stringify(spec.content, null, 2), "utf8");
    receipts.push({ kind: spec.kind, file: p });
  }
  const entries = await buildIndex(join(dir, "config.json"), { receipts });
  return { entries, dir };
}
