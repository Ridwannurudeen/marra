// Requires the owner's private P1 source fixtures; unavailable in a public clone.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { FORMATS_T1 } from "../../../spikes/f2-nano/cases-t1.js";
import { FORMATS_H } from "../../../spikes/p0b/cases-heldout.js";
import { scoreSlots } from "../../../spikes/p0b/score-p0b.js";

// Run from any directory: node android/scripts/generate-p1-fixtures.mjs [--check].
const sourcePaths = [
  "spikes/f2-nano/cases-t1.js", "spikes/p0b/cases-heldout.js",
  "spikes/p0b/score-p0b.js", "spikes/p0b/template.js",
  "spikes/f2-nano/t1.js", "spikes/p0b/RULES.md", "spikes/p0b/FROZEN.md",
];
const sources = await Promise.all(sourcePaths.map(async (path) => ({
  path,
  sha256: createHash("sha256").update(await readFile(new URL(`../../../${path}`, import.meta.url))).digest("hex"),
})));
const cases = [["t1", FORMATS_T1], ["heldout", FORMATS_H]].flatMap(([dataset, formats]) =>
  formats.flatMap((format) => format.messages.map((message, index) => ({
    id: `${dataset}:${format.id}:${index + 1}`,
    dataset, formatId: format.id, provider: format.provider, language: format.language,
    labelled: format.labelled ?? null, kind: message.kind ?? null,
    index, text: message.text, truth: message.truth,
  }))),
);
assert.equal(cases.filter((item) => item.dataset === "t1").length, 25);
assert.equal(cases.filter((item) => item.dataset === "heldout").length, 96);
assert.equal(new Set(cases.map((item) => item.id)).size, 121);
for (const item of cases) {
  // Both source modules explicitly declare invented data; reject contact/account
  // regressions rather than copying an unmasked personal identifier to a device.
  assert.doesNotMatch(item.text, /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|https?:\/\//u);
  for (const slot of ["account", "phone"]) {
    if (item.truth[slot]) assert.match(item.truth[slot], /[Xx*•]/u, `${item.id}:${slot}`);
  }
}
const vectors = [];
function vector(id, truth, extraction) {
  vectors.push({ id, truth, extraction, expected: scoreSlots(truth, extraction) });
}
for (const item of cases) {
  vector(`${item.id}:perfect`, item.truth, item.truth);
  vector(`${item.id}:missing`, item.truth, null);
  vector(`${item.id}:partial`, item.truth, { direction: item.truth.direction, branch: "invented extra" });
}
const numbers = [
  "1,250.00", "1 250,00", "1250", "१,२५०.००", "١٬٢٥٠٫٠٠", "۱٬۲۵۰٫۰۰", "𝟙,𝟚𝟝𝟘.𝟘𝟘",
  "1.250,00", "NGN 1,250.00", "1,250", "1.250", "1,2", "1,20", "1,234,56", "1.2.3",
  "", " ", "none", "-1.00", "1e2", ".", ",", "0", "0.00", "NaN", "Infinity",
  "\u00a01250\u202f", "\uFEFF1250\uFEFF", "1\u0085250", "\u200b1250", "１２５０",
];
for (const [i, truth] of numbers.entries()) {
  for (const [j, extraction] of numbers.entries()) {
    vector(`number:${i}:${j}`, { amount: truth, fee: truth, other: truth },
      { amount: extraction, fee: extraction, other: extraction });
  }
}
vector("exact-text-and-extras", { direction: "none", counterparty: "Ada", reference: "00123", currency: "Ksh" },
  { direction: "none", counterparty: "ada", reference: "123", currency: " Ksh ", unexpected: "extra" });
vector("trim", { counterparty: "\uFEFF Ada\u00a0", direction: "none" }, { counterparty: "Ada", direction: " none " });
vector("unknown-truth-slot", { unknown: "ignored" }, { unknown: "ignored" });
const outputs = [
  ["../app/src/androidTest/assets/p1-cases.json", { schemaVersion: 1, synthetic: true, sources, cases }],
  ["../app/src/androidTest/assets/p1-score-vectors.json", { schemaVersion: 1, sources, vectors }],
];
for (const [relative, value] of outputs) {
  const target = new URL(relative, import.meta.url);
  const content = `${JSON.stringify(value, null, 2)}\n`;
  if (process.argv.includes("--check")) assert.equal(await readFile(target, "utf8"), content, fileURLToPath(target));
  else {
    await mkdir(new URL(".", target), { recursive: true });
    await writeFile(target, content);
  }
}
console.log(`${cases.length} synthetic cases; ${vectors.length} scorer oracle vectors; source hashes verified`);
