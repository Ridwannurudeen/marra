// Build the evidence index from a parsed config: for each receipt, read the
// file, dispatch to its strict reader, seal to the allowlist, and record the
// file's SHA-256 and basename. Missing required receipts and malformed
// receipts stop with a clear error; missing OPTIONAL receipts (b2,
// release-audit, whose receipts do not exist yet) become blocked/pending
// entries.
import path from "node:path";
import { READERS, KINDS } from "./readers.mjs";
import { badConfig, missingReceipt, unknownKind, malformedReceipt } from "./errors.mjs";
import { readJson, sha256File, exists, resolveReceiptPath } from "./fsutil.mjs";
import { seal } from "./summary.mjs";

export const OPTIONAL_KINDS = new Set(["b2", "release-audit"]);

function pendingRaw(kind) {
  const base = {
    runTimeUtc: null,
    finishedAtUtc: null,
    model: null,
    version: null,
    schemaVersion: null,
    requestedInference: null,
    observedInference: null,
    outcome: "blocked",
    hashes: {},
  };
  if (kind === "b2") {
    return { ...base, headline: { total: 25, pending: true } };
  }
  if (kind === "release-audit") {
    return {
      ...base,
      headline: { checksPassed: 0, checksTotal: 0, pending: true },
    };
  }
  return { ...base, headline: { pending: true } };
}

export function parseConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw badConfig("config must be a JSON object");
  }
  const receipts = raw.receipts;
  if (!Array.isArray(receipts) || receipts.length === 0) {
    throw badConfig('config must list a non-empty "receipts" array');
  }
  return receipts.map((entry, i) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw badConfig(`receipts[${i}] must be an object`);
    }
    const kind = entry.kind;
    if (!KINDS.includes(kind)) throw unknownKind(kind);
    if (typeof entry.file !== "string" || !entry.file.trim()) {
      throw badConfig(`receipts[${i}] (${kind}) needs a "file" path`);
    }
    return {
      kind,
      file: entry.file,
      optional: entry.optional === true || OPTIONAL_KINDS.has(kind),
    };
  });
}

export async function buildIndex(configPath, config) {
  const entries = parseConfig(config);
  const out = [];
  for (const entry of entries) {
    const file = resolveReceiptPath(configPath, entry.file);
    const fileExists = await exists(file);

    if (!fileExists) {
      if (entry.optional) {
        const sealed = seal(pendingRaw(entry.kind), {
          kind: entry.kind,
          receiptSha256: null,
          receiptFile: path.basename(entry.file),
        });
        out.push(sealed);
        continue;
      }
      throw missingReceipt(file, entry.kind);
    }

    const sha = await sha256File(file);
    let json;
    try {
      json = await readJson(file);
    } catch (err) {
      throw malformedReceipt(entry.kind, err.message);
    }
    if (json === null) throw missingReceipt(file, entry.kind);

    let raw;
    try {
      raw = READERS[entry.kind](json);
    } catch (err) {
      // Readers throw EvidenceBuildError for structural problems; let those
      // through unchanged, but wrap unexpected JSON errors with context.
      throw err;
    }

    out.push(
      seal(raw, {
        kind: entry.kind,
        receiptSha256: sha,
        receiptFile: path.basename(file),
      }),
    );
  }
  return out;
}
