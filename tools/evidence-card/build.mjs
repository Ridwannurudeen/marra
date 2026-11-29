#!/usr/bin/env node
// Public-safe evidence index + evidence-card builder.
//
//   node tools/evidence-card/build.mjs --config <config.json> --out <dir>
//
// Reads the receipt files named in the config, seals each to the public
// allowlist, and writes, under <dir>:
//   evidence-index.json              the sealed index
//   card-<NN>-<kind>-1920x1080.svg   one landscape card per receipt
//   card-<NN>-<kind>-1080x1920.svg   one portrait card per receipt
//   combined-1920x1080.svg           the film's combined evidence card
//   combined-1080x1920.svg
// No timestamps and no randomness, so identical inputs give byte-identical
// outputs. Required receipts that are missing or malformed stop with a clear
// error and exit code 1; optional receipts (b2, release-audit) become pending.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildIndex } from "./lib/index.mjs";
import { stableStringify } from "./lib/summary.mjs";
import { renderCard, renderCombined } from "./lib/card.mjs";
import { EvidenceBuildError } from "./lib/errors.mjs";

function usage(detail) {
  const msg = "usage: node tools/evidence-card/build.mjs --config <config.json> --out <dir>\n";
  return new EvidenceBuildError(detail ? `${detail}\n${msg}` : msg, "BAD_ARGS");
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--config" || a === "--out") {
      const v = argv[i + 1];
      if (v == null || v.startsWith("--")) throw usage(`missing value for ${a}`);
      out[a.slice(2)] = v;
      i++;
    } else if (a === "--help" || a === "-h") {
      throw usage("");
    } else {
      throw usage(`unknown argument "${a}"`);
    }
  }
  if (!out.config) throw usage("--config <path> is required");
  if (!out.out) throw usage("--out <dir> is required");
  return out;
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }

  const configPath = path.resolve(args.config);
  const outDir = path.resolve(args.out);

  const configText = await readFile(configPath, "utf8");
  let config;
  try {
    config = JSON.parse(configText);
  } catch (err) {
    console.error(`invalid config JSON in ${configPath}: ${err.message}`);
    process.exit(1);
  }

  const entries = await buildIndex(configPath, config);
  await mkdir(outDir, { recursive: true });

  const files = [["evidence-index.json", stableStringify({ receipts: entries })]];

  entries.forEach((entry, i) => {
    const n = String(i + 1).padStart(2, "0");
    files.push([`card-${n}-${entry.kind}-1920x1080.svg`, renderCard(entry, "landscape")]);
    files.push([`card-${n}-${entry.kind}-1080x1920.svg`, renderCard(entry, "portrait")]);
  });

  files.push(["combined-1920x1080.svg", renderCombined(entries, "landscape")]);
  files.push(["combined-1080x1920.svg", renderCombined(entries, "portrait")]);

  for (const [name, content] of files) {
    await writeFile(path.join(outDir, name), content, "utf8");
  }

  console.log(`wrote ${files.length} files to ${outDir}`);
  for (const [name] of files) console.log(`  ${name}`);
}

main().catch((err) => {
  const detail = err instanceof EvidenceBuildError ? err.message : `error: ${err.message}`;
  console.error(detail);
  process.exit(1);
});
