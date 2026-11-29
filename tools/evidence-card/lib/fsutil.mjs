// Filesystem + hashing helpers. No new dependencies.
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { malformedReceipt } from "./errors.mjs";

export function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

export async function sha256File(filePath) {
  const bytes = await readFile(filePath);
  return sha256Hex(bytes);
}

// Read and parse a JSON receipt. A parse/read failure is a clear error, never a
// guessed empty object.
export async function readJson(filePath) {
  let text;
  try {
    text = await readFile(filePath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`invalid JSON: ${err.message}`);
  }
}

// Return true when the file exists (used for optional receipts).
export async function exists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

// Require a raw (non-null, non-array) object at a key path. Used by strict
// readers so an unexpected/missing field is a malformed receipt, not a silent
// "undefined" that flows into the output.
export function requireObject(cfg, kind, parent, key) {
  if (parent == null || typeof parent !== "object" || Array.isArray(parent)) {
    throw malformedReceipt(kind, `missing "${key}" object`);
  }
  const v = parent[key];
  if (v == null) throw malformedReceipt(kind, `missing required field "${key}"`);
  return v;
}

export function requireArray(cfg, kind, arr, key) {
  if (!Array.isArray(arr)) {
    throw malformedReceipt(kind, `field "${key}" must be an array`);
  }
  return arr;
}

// Resolve a receipt path from config: absolute as-is, otherwise relative to the
// config file's directory (so a config committed as an example, and a private
// config next to the receipts, both work).
export function resolveReceiptPath(configPath, file) {
  if (path.isAbsolute(file)) return file;
  // Windows drive-letter paths and WSL (/mnt/...) are absolute already.
  if (/^[a-zA-Z]:[\\/]/.test(file)) return file;
  return path.resolve(path.dirname(configPath), file);
}
