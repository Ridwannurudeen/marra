// Evidence-card build errors. Every input problem (missing/malformed/unknown)
// becomes one of these so the CLI can print a clear one-line message and exit
// non-zero, while a valid-but-failing receipt is NOT an error.
export class EvidenceBuildError extends Error {
  constructor(message, code = "EVIDENCE_BUILD") {
    super(message);
    this.name = "EvidenceBuildError";
    this.code = code;
  }
}

export const missingReceipt = (path, kind) =>
  new EvidenceBuildError(
    `missing receipt for kind "${kind}": ${path} (no such file)`,
    "MISSING_RECEIPT",
  );

export const malformedReceipt = (kind, detail) =>
  new EvidenceBuildError(
    `malformed "${kind}" receipt: ${detail}`,
    "MALFORMED_RECEIPT",
  );

export const unknownKind = (kind) =>
  new EvidenceBuildError(
    `unknown receipt kind "${kind}" (expected p1, teaching-gate, reading-gate, p1-replay, b2 or release-audit)`,
    "UNKNOWN_KIND",
  );

export const badConfig = (detail) =>
  new EvidenceBuildError(`invalid config: ${detail}`, "BAD_CONFIG");
