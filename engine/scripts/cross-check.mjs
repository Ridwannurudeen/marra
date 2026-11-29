import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve, delimiter, isAbsolute, relative, sep } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const kotlin = resolve(root, "engine/kotlin");
const windows = process.platform === "win32";
const javaHome = process.env.JAVA_HOME;
assert.ok(javaHome, "Set JAVA_HOME to a JDK 21 installation before running the cross-check");
const buildCache = resolve(kotlin, ".gradle");
mkdirSync(buildCache, { recursive: true });
const isolated = mkdtempSync(resolve(buildCache, "cross-check-"));
const isolatedRelative = relative(buildCache, isolated);
assert.ok(isolatedRelative && !isAbsolute(isolatedRelative) && !isolatedRelative.startsWith(`..${sep}`));
process.on("exit", () => rmSync(isolated, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }));
const env = { ...process.env, PATH: `${resolve(javaHome, "bin")}${delimiter}${process.env.PATH}`,
  MARRA_KOTLIN_BUILD_DIR: resolve(isolated, "build") };
function run(command, args, cwd, input) {
  const inputPath = resolve(isolated, "cross-check-input.json");
  let inputFd;
  if (input !== undefined) {
    writeFileSync(inputPath, input, "utf8");
    inputFd = openSync(inputPath, "r");
  }
  let result;
  try {
    result = spawnSync(command, args, { cwd, env, encoding: "utf8", maxBuffer: 128 * 1024 * 1024,
      ...(inputFd === undefined ? {} : { stdio: [inputFd, "pipe", "pipe"] }) });
  } finally {
    if (inputFd !== undefined) { closeSync(inputFd); unlinkSync(inputPath); }
  }
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${command} failed:\n${result.stdout}\n${result.stderr}`);
  return result.stdout.trim();
}
run(windows ? "cmd.exe" : "npm", windows ? ["/d", "/s", "/c", "npm run build"] : ["run", "build"], resolve(root, "engine/ts"));
const wrapperArgs = ["--console=plain", "--dependency-verification", "strict", "--offline", "--no-daemon",
  "--init-script", resolve(root, "engine/scripts/isolate-kotlin.gradle"), "-q", "crossCheckClasspath"];
const classpathOutput = windows
  ? run("cmd.exe", ["/d", "/s", "/c", ".\\gradlew.bat", ...wrapperArgs], kotlin)
  : run("sh", ["./gradlew", ...wrapperArgs], kotlin);
const classpath = classpathOutput.split(/\r?\n/).filter(Boolean).at(-1);
assert.ok(classpath, "Gradle did not report the test runtime classpath");
const java = resolve(javaHome, "bin", windows ? "java.exe" : "java");
const ts = await import(pathToFileURL(resolve(root, "engine/ts/dist/index.js")).href);

let state = 0x4d415252;
function random(max) { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) % max; }
const clone = value => structuredClone(value);
const bytes = value => ({ $bytes: [...value] });
const rawNumber = value => ({ $number: value });
function materialize(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if (Object.hasOwn(value, "$bytes")) return Uint8Array.from(value.$bytes);
    if (Object.hasOwn(value, "$number")) return JSON.parse(value.$number);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, materialize(item)]));
  }
  return Array.isArray(value) ? value.map(materialize) : value;
}
function output(value) {
  if (value === undefined) return null;
  if (value instanceof Uint8Array) return [...value];
  if (Array.isArray(value)) return value.map(output);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, output(item)]));
  return value;
}
async function dispatch(api, rawArgs) {
  const args = materialize(rawArgs);
  if (api === "EngineError") {
    const error = new ts.EngineError(args[0]);
    return { message: error.message, stage: error.stage };
  }
  if (api === "BalanceTracker.exportState") {
    const tracker = new ts.BalanceTracker();
    for (const event of args[0]) tracker.ingest(event);
    return tracker.exportState(args[1]);
  }
  if (api === "BalanceTracker.restoreState") {
    const tracker = ts.BalanceTracker.restoreState(args[0], args[1], args[2]);
    return { outcomes: args[3].map(event => tracker.ingest(event)), state: tracker.exportState(args[4]) };
  }
  if (api === "BalanceTracker.ingest") {
    const tracker = new ts.BalanceTracker();
    if (args.length > 1) tracker.exportState(args[1]);
    return args[0].map(event => tracker.ingest(event));
  }
  if ((api === "scan" || api === "scanNormalized") && !Array.isArray(args[0])) args[0] = ts.compileAnchors(args[0].compiled);
  if (api === "matchLibrary") {
    const entries = [];
    for (const entry of args[0]) {
      const frame = await ts.installFrame(entry.input);
      entries.push({ frame: entry.registered === false ? { ...frame } : frame, kind: entry.kind });
    }
    return ts.matchLibrary(entries, ...args.slice(1));
  }
  return ts[api](...args);
}
async function outcome(api, args) {
  try { return { ok: true, stage: null, output: output(await dispatch(api, args)) }; }
  catch (error) {
    if (!(error instanceof ts.EngineError)) throw error;
    return { ok: false, stage: error.stage };
  }
}

const cases = new Map();
const recipe = (stage, args, label = stage ?? "ok") => ({ stage, args: typeof args === "function" ? args : () => clone(args), label });
function add(api, ...recipes) { cases.set(api, [...(cases.get(api) ?? []), ...recipes]); }
const ok = (...args) => recipe(null, args);
const bad = (stage, ...args) => recipe(stage, args);
const normalFailures = [
  ["decode", "\ud800"], ["raw-limit", "a".repeat(4097)],
  ["forbidden-character", "public\ufeffbank"], ["normalized-limit", " \t\r\n"],
  ["token-limit", Array(257).fill("a").join(" ")],
];
const A = ["Public bank debit ", " to ", " balance ", " end"];
const P = { version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"] };
const text = "Public bank debit 10 to Ada balance 100 end";
function literalTokens(words, positions = words.map((_, index) => index)) {
  return words.map((text, id) => ({ id, text, occurrences: [{ sampleIndex: 0, tokenIndex: positions[id], start: positions[id] * 10, end: positions[id] * 10 + [...text].length }] }));
}
const context = { observedSource: true, classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true };
const samples = ["Ada", "Bo", "Cy", "Eko"].map((party, index) => `Public bank debit ${10 + index} to ${party} balance ${100 + index} end`);
const largeAnchors = Array.from({ length: 10 }, (_, index) => `${index ? " " : ""}${"é".repeat(240)}${index < 9 ? " " : ""}`);
const anchorFailures = [
  ["decode", ["\ud800 ", " end"]], ["grammar", ["", ""]],
  ["anchor-limit", ["a".repeat(513) + " ", " end"]],
  ["forbidden-character", ["Public \ufeffbank ", " end"]],
  ["anchor-edge", ["Public bank", " end"]], ["number-literal", ["Public bank 7 ", " end"]],
  ["anchor-minimum", ["a ", " b"]], ["canonical-limit", largeAnchors],
];
const canonical = ts.serialize(A);
const installedInput = { canonical, hash: await ts.sha256(canonical), typing: P };
const proof = { activated: true, released: true, anchors: A, typing: P };
const typingHash = await ts.typingDigest(P);
const reading = { version: "READING-A", hash: installedInput.hash, typingDigest: typingHash, promptVersion: "explain-a",
  phrasebookVersion: "PHRASEBOOK-A", modelKey: "model", modelVersion: "one/1", temperature: 0, kind: "debit", effect: "debit",
  feeMode: "none", steps: [{ phrase: "money-left", slot: "amount" }], tariffId: "none", tariffPage: 0 };
const readingContext = { model: { key: "model", modelVersion: "one/1", enabled: true, temperatureZeroVerified: true, requestedTemperature: 0 }, hash: reading.hash, typingDigest: typingHash };
const readingHash = await ts.readingDigest(reading, P, readingContext);
const explainVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/EXPLAIN.json"), "utf8"));
assert.equal(explainVectors.family, "EXPLAIN");
assert.equal(explainVectors.version, 1);
const promptRefusals = explainVectors.vectors.filter(vector => vector.id === "EXPLAIN-PROMPT-REFUSE");
assert.equal(promptRefusals.length, 1);
assert.equal(promptRefusals[0].cases.length, 9);
assert.ok(promptRefusals[0].cases.every(item => item.operation === "explainPrompt" && item.expected?.ok === false));
for (const vector of explainVectors.vectors) for (const item of vector.cases) {
  assert.ok(["explainPrompt", "composeReading"].includes(item.operation));
  const input = item.input;
  const args = item.operation === "explainPrompt" ? [input.skeleton, input.typing]
    : [input.decision, input.typing, input.context];
  const stage = item.expected?.ok === false ? item.expected.stage : null;
  const value = item.operation === "composeReading" ? item.expected.payload : item.expected;
  assert.deepEqual(await outcome(item.operation, args), stage === null
    ? { ok: true, stage: null, output: value } : { ok: false, stage }, `${vector.id}/${item.name}`);
  add(item.operation, recipe(stage, args, `${vector.id}/${item.name}`));
}
for (const [stage, anchors] of anchorFailures) {
  const skeleton = ts.HEADER + anchors.join(ts.US);
  add("explainPrompt", bad(stage, skeleton, P));
  add("composeReading", bad(stage, { kind: "debit", feeMode: "none" }, P, { ...readingContext, skeleton }));
}
add("explainPrompt", bad("typing", canonical, {}), bad("typing", canonical, { ...P, slots: ["amount"] }));
const allowedVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/ALLOWED.json"), "utf8"));
assert.equal(allowedVectors.family, "ALLOWED");
assert.equal(allowedVectors.version, 1);
const decisionEvidence = { debit: "Kopa Bank debited", credit: "Vezqari Bank credited",
  failed: "Qelvorie Bank transaction failed", reversal: "Kopa Bank reversal", fee: "Vezqari Bank fee charged",
  loan_due: "Qelvorie Bank loan repayment overdue", token: "Kopa Bank electricity voucher" };
for (const vector of allowedVectors.vectors) for (const item of vector.cases) {
  assert.equal(item.operation, "allowedDecisions");
  const plan = item.input.typing;
  const stage = item.expected?.ok === false ? item.expected.stage : null;
  assert.deepEqual(await outcome("allowedDecisions", [plan]), stage === null
    ? { ok: true, stage: null, output: item.expected } : { ok: false, stage }, `${vector.id}/${item.name}`);
  add("allowedDecisions", recipe(stage, [plan], `${vector.id}/${item.name}`));
  if (stage !== null) continue;
  for (const [kind, evidence] of Object.entries(decisionEvidence)) for (const feeMode of ["none", "additional", "included", "unknown"]) {
    const decision = { kind, feeMode };
    const anchors = [`${evidence} `, ...plan.slots.slice(1).map(() => " detail "), " end"];
    const context = { skeleton: ts.serialize(anchors), model: readingContext.model };
    const accepted = item.expected.some(pair => pair.kind === kind && pair.feeMode === feeMode);
    add("composeReading", recipe(accepted ? null : "reading", [decision, plan, context], `${item.name}/${kind}/${feeMode}`));
  }
}
for (const direction of ["debit", "credit", "none"]) for (let mask = 0; mask < 32; mask++) {
  const slots = ["amount", "fee", "counterparty", "balance", "availableBalance"].filter((_, bit) => mask & (1 << bit));
  add("allowedDecisions", ok({ ...P, direction, slots: slots.length ? slots : ["redacted"] }));
}
const senderPlan = { readingDigest: readingHash, typingDigest: typingHash, kind: "debit", effect: "debit", feeMode: "none" };
const records = [{ status: "confirmed", digest: readingHash, payload: reading }];
function teaching(messages = samples, plan = P) {
  return { source: { kind: "app", package: "com.public.bank" }, context: { ...context },
    samples: messages.map((message, index) => ({ text: message, extraction: { sourceVerified: true, unsupportedComposite: false,
      fields: { ...ts.emptyFields(plan.direction), amount: String(10 + index), counterparty: ["Ada", "Bo", "Cy", "Eko"][index], balance: String(100 + index) } } })),
    typing: clone(plan) };
}
function changed(value, mutate) { const copy = clone(value); mutate(copy); return copy; }
const B = teaching();
const scalarTexts = ["Café", "👩‍💻", "🇳🇬", "किरण", "Straße", "İ", "العربية", "a\u200bb", "[]{}\\.*+?^$()|", "Public", "𐀀"];
function generatedText() { return scalarTexts[random(scalarTexts.length)] + scalarTexts[random(scalarTexts.length)]; }
const profiles = Object.keys(ts.MONEY_PROFILES);
const blocks = [0x30, 0x660, 0x6f0, 0x966, 0xff10, 0x1d7d8];
function generatedScan() {
  const moneyProfile = profiles[random(profiles.length)];
  const direction = moneyProfile === "NONE" ? "none" : random(2) ? "debit" : "credit";
  const anchors = [`Public bank ${generatedText()} ${direction === "none" ? "failed" : direction} `, " to ", " balance ", " end"];
  const slots = moneyProfile === "NONE" ? ["reference", "counterparty", "other"] : ["amount", "counterparty", "balance"];
  const typing = { version: "TYPING-A", direction, moneyProfile, slots };
  const block = blocks[random(blocks.length)];
  const profile = ts.MONEY_PROFILES[moneyProfile];
  const money = () => `${1 + random(999999)}${profile.minorDigits === 0 ? "" : `${profile.decimal}${String(random(100)).padStart(2, "0")}`}`.replace(/[0-9]/g, digit => String.fromCodePoint(block + Number(digit)));
  const values = [moneyProfile === "NONE" ? `ref${random(10000)}` : money(), scalarTexts[random(scalarTexts.length)], moneyProfile === "NONE" ? `private${random(10000)}` : money()];
  if (random(2)) { anchors.unshift(""); anchors[1] = " " + anchors[1]; typing.slots.unshift("account"); values.unshift(`XX${random(10000)}`); }
  if (random(2)) { anchors[anchors.length - 1] += " "; anchors.push(""); typing.slots.push("branch"); values.push(`branch${random(10000)}`); }
  return [anchors, anchors[0] + values.map((value, index) => value + anchors[index + 1]).join(""), typing];
}

add("EngineError", recipe(null, () => [generatedText()]));
add("reject", bad("input", "input"));
for (const api of ["category", "decimal"]) add(api, recipe(null, () => [random(0x110000)]));
for (const api of ["hasNumber", "utf8", "nfc", "fold"]) add(api, recipe(null, () => [generatedText() + random(100)]), bad("decode", "\ud800"));
add("assertCharacters", recipe(null, () => [generatedText()]), bad("decode", "\ud800"), bad("forbidden-character", "\ufeff"));
add("decode", recipe(null, () => [[...ts.utf8(generatedText())]]), ...[[0xc0, 0xaf], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0xe2], [0x80]].map(value => bad("decode", value)));
add("checkLimit", ...["raw-bytes", "raw-scalars", "normalized-bytes", "normalized-scalars", "tokens", "anchor-bytes", "capture-scalars", "capture-bytes"].flatMap(target => [recipe(null, () => [target, generatedText().repeat(random(600))]), recipe(target === "tokens" ? null : "decode", [target, "\ud800"])]));
for (const [target, limit] of [["raw-bytes", 16384], ["raw-scalars", 4096], ["normalized-bytes", 16384], ["normalized-scalars", 4096], ["tokens", 256], ["anchor-bytes", 512], ["capture-scalars", 512], ["capture-bytes", 2048]]) {
  add("checkLimit", ok(target, target === "tokens" ? Array(limit).fill("a").join(" ") : "a".repeat(limit)), ok(target, target === "tokens" ? Array(limit + 1).fill("a").join(" ") : "a".repeat(limit + 1)));
}
add("normalize", recipe(null, () => [`\t ${generatedText()}\u00a0 \r\n`]), ok(bytes(ts.utf8(text))), bad("decode", bytes([0xff])), ...normalFailures.map(([stage, value]) => bad(stage, value)));
add("tokenize", recipe(null, () => [generatedText() + " " + generatedText()]), bad("decode", "\ud800"), bad("token-limit", normalFailures.at(-1)[1]));
add("compareUtf8", recipe(null, () => [generatedText(), generatedText()]), bad("decode", "\ud800", "x"));
add("validateCapture", recipe(null, () => [generatedText()]), ...["", " a", "a ", "a".repeat(513), "\ud800", "a\ufeff", "e\u0301", "a  b"].map(value => bad("capture", value)));
for (const api of ["detectDiscriminators", "isOtp"]) add(api, recipe(null, () => [`${generatedText()} ${Object.values(ts.DISCRIMINATORS).flat()[random(Object.values(ts.DISCRIMINATORS).flat().length)]}`]), bad("decode", "\ud800"), bad("token-limit", normalFailures.at(-1)[1]));
add("exactKeys", ok(null, []), ok([], []), ok({ x: 1 }, ["x"]), recipe(null, () => [{ [generatedText()]: random(100) }, ["x"]]));
add("validateTyping", ok(P), bad("typing", {}), bad("typing", null), bad("typing", { ...P, slots: ["direction"] }), bad("typing", P, 4));
for (const api of ["typingCanonical", "typingDigest"]) add(api, ok(P), bad("typing", {}), recipe(null, () => [generatedScan()[2]]));
add("parseMoney", recipe(null, () => [`${random(10000)}.50`, ["NGN_DOT", "KES_DOT", "TZS_DOT", "INR_DOT", "USD_DOT", "EUR_DOT", "GBP_DOT", "ZMW_DOT"][random(8)]]), ok("١٢٣.٤٥", "NGN_DOT"), ok("-0.01", "NGN_DOT", true), bad("capture", "", "NGN_DOT"), bad("typing", "1", "NONE"), bad("typing", "1.234", "NGN_DOT"), bad("typing", "١2", "NGN_DOT"));
add("parseMoney", ok("15 000 FCFA", "XOF_COMMA"), ok("6 500,00", "MZN_COMMA"), ok("185.000,00", "IDR_COMMA"), ok("١٬٢٥٠٫٠٠", "SAR_ARABIC"),
  bad("typing", "6.500,00", "MZN_COMMA"), bad("typing", "185,000.00", "IDR_COMMA"), bad("typing", "١٬250٫٠٠", "SAR_ARABIC"));
add("parseMoney", ok("GHS 125.00", "GHS_DOT"), ok("Ksh1,250.00", "KES_DOT"), ok("K1,020.75", "ZMW_DOT"),
  bad("typing", "3 473.50", "GHS_DOT"), bad("typing", "K125.00", "KES_DOT"), bad("typing", "Ksh125.00", "ZMW_DOT"));
add("parseTime", recipe(null, () => [`${String(random(24)).padStart(2, "0")}:${String(random(60)).padStart(2, "0")}`]), bad("capture", ""), bad("typing", "24:00"), bad("typing", "1:00"));
add("parseSlot", recipe(null, () => [generatedText(), "counterparty", "NONE"]), ok("31 Jan 2026", "date", "NONE"), ok("+234 (80) 1234", "phone", "NONE"), ok("NGN", "currency", "NGN_DOT"), bad("capture", "", "reference", "NONE"), bad("typing", "tomorrow", "date", "NONE"), bad("typing", "1", "phone", "NONE"), bad("typing", "USD", "currency", "NGN_DOT"), bad("typing", "x".repeat(129), "account", "NONE"));
add("emptyFields", recipe(null, () => [["debit", "credit", "none"][random(3)]]));
add("extract", ok(["10", "Ada", "100"], P, A), bad("typing", ["10"], P), bad("capture", ["", "Ada", "100"], P), bad("discriminator", ["credit", "Ada", "100"], P), bad("currency", ["10", "Ada", "100"], P, ["Public USD bank debit ", " end"]), ...normalFailures.map(([stage, value]) => bad(stage, ["10", "Ada", "100"], P, [value])));
const derivationVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/TYPING-DERIVATION.json"), "utf8"));
assert.equal(derivationVectors.family, "TYPING-DERIVATION");
assert.equal(derivationVectors.version, 1);
for (const vector of derivationVectors.vectors) for (const item of vector.cases) {
  assert.equal(item.operation, "deriveTyping");
  const args = [item.input.structure, item.input.extractions];
  const stage = item.expected.ok === false ? item.expected.stage : null;
  assert.deepEqual(await outcome("deriveTyping", args), stage === null
    ? { ok: true, stage: null, output: item.expected } : { ok: false, stage }, `${vector.id}/${item.name}`);
  add("deriveTyping", recipe(stage, args, `${vector.id}/${item.name}`));
}
const derivationBase = derivationVectors.vectors[0].cases[0].input;
add("deriveTyping", bad("typing", derivationBase.structure, []),
  bad("typing", { ...derivationBase.structure, captures: [] }, derivationBase.extractions),
  bad("typing", derivationBase.structure, changed(derivationBase.extractions, value => { delete value[0].fields.other; })),
  bad("otp", { ...derivationBase.structure, anchors: ["Public otp ", " to ", " balance ", " end"] }, derivationBase.extractions),
  ...normalFailures.map(([stage, value]) => bad(stage, derivationBase.structure,
    changed(derivationBase.extractions, extractions => { extractions[0].fields.amount = value; }))));
add("deriveTyping", recipe(null, () => {
  const moneyProfile = profiles[random(profiles.length)];
  const profile = ts.MONEY_PROFILES[moneyProfile];
  const direction = moneyProfile === "NONE" ? "none" : random(2) ? "debit" : "credit";
  const extractions = Array.from({ length: 4 }, (_, index) => ({ moneyProfile,
    fields: { ...ts.emptyFields(direction), counterparty: ts.normalize(generatedText()),
      [moneyProfile === "NONE" ? "reference" : "amount"]: `${index + 1}${profile.decimal}${profile.minorDigits > 0 ? "00" : ""}` } }));
  const marker = profile.currency === null ? "" : [profile.currency, ...profile.symbols][random(profile.symbols.length + 1)];
  const captures = extractions.map(({ fields }) => [marker + (fields.amount ?? fields.reference), fields.counterparty]);
  if (random(2)) extractions[0].fields.counterparty += " changed";
  if (moneyProfile !== "NONE" && random(2)) for (const extraction of extractions) extraction.fields.balance = extraction.fields.amount;
  return [{ anchors: [`Public bank ${direction === "none" ? "failed" : direction} `, " to ", " end"], captures }, extractions];
}));
const typingFix3 = JSON.parse(await readFile(resolve(root, "engine/vectors/TYPING-FIX3.json"), "utf8"));
for (const item of typingFix3.vectors[0].cases) {
  const stage = item.expected.ok === false ? item.expected.stage : null;
  const args = item.operation === "deriveTyping" ? [item.input.structure, item.input.extractions] : [item.input];
  add(item.operation, recipe(stage, args, `TYPING-FIX3/${item.name}`));
}
for (const item of typingFix3.defects) {
  const structure = ts.buildStructure(item.input.samples.map(sample => sample.text));
  const extractions = structure.samples.map(text => ({
    fields: item.input.samples.find(sample => ts.normalize(sample.text) === text).extraction.fields,
    moneyProfile: item.input.typing.moneyProfile,
  }));
  assert.deepEqual(ts.typingRepairSamples(structure, extractions), item.repairSamples);
  add("typingRepairSamples", ok(structure, extractions));
}
add("typingRepairSamples", bad("typing", derivationBase.structure, []),
  bad("direction", derivationBase.structure, changed(derivationBase.extractions, value => { value[0].fields.direction = "credit"; })),
  bad("otp", { ...derivationBase.structure, anchors: ["Public otp ", " to ", " balance ", " end"] }, derivationBase.extractions),
  ...normalFailures.map(([stage, value]) => bad(stage, derivationBase.structure,
    changed(derivationBase.extractions, extractions => { extractions[0].fields.amount = value; }))));
for (const item of typingFix3.fallbackCases) {
  const args = [item.structure, item.slots, item.blankIndex, item.moneyProfile];
  assert.deepEqual(ts.typingFallbackContext(...args), item.expected);
  add("typingFallbackContext", ok(...args));
}
const fallbackBase = typingFix3.fallbackCases[0];
add("typingFallbackContext", bad("typing", fallbackBase.structure, [], 0, "NGN_DOT"),
  bad("typing", fallbackBase.structure, fallbackBase.slots, 99, "NGN_DOT"),
  bad("decode", changed(fallbackBase.structure, value => { value.anchors[1] = "\ud800"; }), fallbackBase.slots, 1, "NGN_DOT"),
  bad("token-limit", changed(fallbackBase.structure, value => { value.anchors[1] = Array(257).fill("Bal").join(" "); }), fallbackBase.slots, 1, "NGN_DOT"));
add("matchesTypingCapture", ok("NGN1,250.00", "1250.00", "amount", "NGN_DOT", "Amt: "),
  ok("1250.00", "12,50.00", "amount", "NGN_DOT", "Amt: "),
  ok("Neruli", "Neruli", "holderName", "NONE", "Dear "),
  bad("typing", "10", "10", "direction", "NGN_DOT", ""),
  bad("typing", "10", "10", "amount", "UNKNOWN", ""),
  ...normalFailures.map(([stage, value]) => bad(stage, "10", value, "amount", "NGN_DOT", "")));
add("auditLiterals", ok(literalTokens(["Account", "Bank", "Neruli"])),
  ok(literalTokens(["VEZQARI", "Bank"]), ["Vezqari Bank"]),
  ok(literalTokens(["Vezqari", "Bank"], [0, 2]), ["Vezqari Bank"]),
  recipe(null, () => [literalTokens([generatedText(), "DR", "Compte:"])]),
  bad("sender-name", [], ["Invalid7"]), bad("decode", literalTokens(["\ud800"])));
add("partitionSamples", recipe(null, () => [samples.map(message => ({ sender: `sms-id:${["KITE", "BANK"][random(2)]}`, text: message }))]), ...normalFailures.map(([stage, value]) => bad(stage, [{ sender: "sms-id:KITE", text: value }])));
add("lcsPairs", recipe(null, () => [Array.from({ length: random(10) }, () => String(random(3))), Array.from({ length: random(10) }, () => String(random(3)))]));
const builderFailures = [
  ["sample-count", samples.slice(0, 3)], ["otp", samples.map(value => value.replace("debit", "otp"))],
  ["discriminator-number", samples.map((value, i) => value.replace(/debit \d+/, `NGN${100 + i}(Dr)`))],
  ["partition", samples.map((value, i) => i ? value : value.replace("debit", "credit"))],
  ["discriminator-erased", ["Public A X debit 10 end", "Public debit A X 20 end", "Public debit A X 30 end", "Public debit A X 40 end"]],
  ["optional-gap", samples.map((value, i) => i ? value : value.replace("Public", "Public optional"))],
  ["capture", samples.map((value, i) => value.replace(/debit \d+/, `debit ${"1".repeat(513)}${i}`))],
];
add("buildStructure", recipe(null, () => [samples.map(message => message.replace("Public", `Public ${generatedText()}`))]), ok(samples), ...builderFailures.map(([stage, value]) => bad(stage, value)), ...normalFailures.map(([stage, value]) => bad(stage, [value, ...samples.slice(1)])), bad("discriminator-flagged", samples.map(message => message.replace("debit", "debit/Neruli"))), bad("sender-name", samples, ["Invalid7"]));
// A verified institution occurrence cannot rescue a personal duplicate elsewhere.
for (const [verified, duplicate] of [["Kigali", "Kigali"], ["Kigali", "KIGALI"], ["Stra\u00dfe", "STRASSE"]]) {
  const messages = [10, 20, 30, 40].map(amount => `Bank of ${verified} debit ${amount} branch ${duplicate} end`);
  add("buildStructure", recipe("audit", [messages, [`Bank of ${verified}`]], `folded-duplicate:${duplicate}`));
}
add("assertTeachingContext", ok(context), bad("source", { ...context, observedSource: false }), bad("source", { ...context, typingSourceVerified: false }), bad("category", { ...context, remoteBlocked: true }));
add("assertCategoryContext", ok(context), ok({ classificationAvailable: true, categoryAllowed: true, remoteBlocked: false }));
for (const [key, valid] of [["classificationAvailable", true], ["categoryAllowed", true], ["remoteBlocked", false]]) {
  for (const value of [!valid, null, 0, 1, "true", "false", {}, []]) {
    add("assertCategoryContext", bad("category", { ...context, [key]: value }));
  }
  add("assertCategoryContext", bad("category", changed(context, value => { delete value[key]; })));
}
add("enforceCopiedValueVeto", ok(A, [{ slot: "counterparty", surface: "Ada" }], "NGN_DOT"), bad("typing", A, [], "bad"), bad("number-literal", ["Public 7 bank"], [], "NGN_DOT"), bad("currency", A, [{ slot: "currency", surface: "USD" }], "NGN_DOT"), bad("copied-value", A, [{ slot: "holderName", surface: "PUBLIC BANK" }], "NGN_DOT"), ...normalFailures.map(([stage, value]) => bad(stage, A, [{ slot: "account", surface: value }], "NGN_DOT")));
for (const slot of ["holderName", "counterparty", "branch", "account", "phone", "reference", "other"]) {
  add("enforceCopiedValueVeto", bad("copied-value", ["Public ", " Le end"], [{ slot, surface: "Thi Le" }], "NONE",
    { text: "Public Thi Le end", retainedTokenIndices: [0, 2, 3] }));
}
add("enforceCopiedValueVeto",
  ok(["Public ", " le end"], [{ slot: "holderName", surface: "Thi Le" }], "NONE", { text: "Public Thi Le le end", retainedTokenIndices: [0, 3, 4] }),
  bad("copied-value", ["Public ", " Le end"], [{ slot: "holderName", surface: "STRASSE LE" }], "NONE", { text: "Public Straße Le end", retainedTokenIndices: [0, 2, 3] }),
  bad("copied-value", ["Public ", " Le end"], [{ slot: "holderName", surface: "Thi Le" }], "NONE", { text: "Public 𐐀Thi Le end", retainedTokenIndices: [0, 2, 3] }));
for (const api of ["validateAnchors", "serialize", "compileAnchors", "skeletonHash"]) add(api, recipe(null, () => [generatedScan()[0]]), ...anchorFailures.map(([stage, value]) => bad(stage, value)));
add("parseCanonical", ok(canonical), ok(bytes(ts.utf8(canonical))), bad("decode", bytes([0xc0])), ...anchorFailures.map(([stage, value]) => bad(stage, ts.HEADER + value.join(ts.US))), bad("grammar", canonical + "\n"));
add("admit", ok(A), ...anchorFailures.map(([stage, value]) => bad(stage, value)), bad("negative-corpus", A, []), bad("negative-corpus", A, [...ts.NEGATIVE_CORPUS, text]), ...normalFailures.map(([stage, value]) => bad(stage, A, [...ts.NEGATIVE_CORPUS, value])));
add("kmpOccurrences", recipe(null, () => ["ab".repeat(1 + random(30)) + generatedText(), ["aba", "b", "ab"][random(3)], random(2)]), ok("\ud800", "a"), ok("a\ud800b\ud800", "\ud800"), bad("grammar", "abc", ""), bad("grammar", "abc", "a", -1), bad("grammar", "abc", "a", 4));
const scanFailures = [
  ["prefix", A, "Other" + text], ["missing-anchor", A, text.replace(" end", " stop")],
  ["capture", A, text.replace("10", "1".repeat(513))], ["discriminator", A, text.replace("10", "credit")],
  ["typing", A, text.replace("10", "oops")], ["ambiguity", A, text + " to more"],
  ["suffix", A, text + " tail"], ["currency", A.map(value => value.replace("Public", "Public USD")), text.replace("Public", "Public USD")],
];
for (const api of ["scan", "scanNormalized"]) {
  add(api, recipe(null, generatedScan), ok({ compiled: A }, text, P), ...anchorFailures.map(([stage, value]) => bad(stage, value, text, P)), ...scanFailures.map(([stage, anchors, message]) => bad(stage, anchors, message, P)), bad("typing", A, text, { ...P, slots: ["amount"] }));
  if (api === "scan") add(api, ok(A, bytes(ts.utf8(text)), P), bad("decode", A, bytes([0xff]), P), ...normalFailures.map(([stage, value]) => bad(stage, A, value, P)));
  else add(api, bad("prefix", A, "\ud800", P), bad("capture", A, text.replace("Ada", "\ud800"), P));
}
for (const api of ["unknownShape", "planUnknownRequest"]) {
  const args = (value, shapeProof) => api === "unknownShape" ? [value, shapeProof] : [value, true, shapeProof];
  add(api, recipe(null, () => api === "unknownShape" ? [generatedText() + random(999)] : [generatedText() + random(999), true]), ok(...args(text, proof)), bad("shape-proof", ...args(text, { ...proof, released: false })), ...normalFailures.map(([stage, value]) => bad(stage, ...args(value, proof))), ...anchorFailures.map(([stage, value]) => bad(stage, ...args(text, { ...proof, anchors: value }))), bad("negative-corpus", ...args(text, { ...proof, negativeCorpus: [] })), bad("typing", ...args(text, { ...proof, typing: { ...P, slots: ["amount"] } })), ...scanFailures.map(([stage, anchors, value]) => bad(stage, ...args(value, { ...proof, anchors }))));
}
add("isHash", recipe(null, () => [random(2) ? installedInput.hash : generatedText()]));
add("sha256", recipe(null, () => [generatedText()]), recipe(null, () => [bytes(Array.from({ length: random(80) }, () => random(256)))]), bad("decode", "\ud800"));
for (const api of ["accountTag", "behaviourDigest"]) {
  const args = uid => api === "accountTag" ? [installedInput.hash, uid] : [installedInput.hash, readingHash, uid];
  add(api, recipe(null, () => args(generatedText() + random(99999))), bad("identity", ...args("")), bad("identity", ...args("uid\u001e")), bad("decode", ...args("\ud800")), bad("identity", "bad", ...(api === "accountTag" ? ["uid"] : [readingHash, "uid"])));
}
for (const api of ["senderDigest", "validateSender"]) add(api, recipe(null, () => [`sms-code:${100 + random(99900)}`]), ok("app:com.public.bank"), bad("sender", "sms-id:123"), bad("sender", "app:com.android.mms"), bad("decode", "app:com.\ud800"));
add("identifySource", recipe(null, () => [{ kind: "sms", originProof: "receiver", originatingAddress: String(100 + random(99900)) }]), ok({ kind: "sms", originProof: "p4", originatingAddress: "+234 801 123 4567" }), ok({ kind: "paste", title: "Kite" }), ok({ kind: "app", package: "com.android.mms" }), ok({ kind: "app", package: "com.public.bank", osMessagingPackages: ["com.public.bank"] }), bad("decode", { kind: "app", package: "com.\ud800" }));
add("validateVerifiedNames", recipe(null, () => [[scalarTexts[random(1)] + " Bank"]]), ok(["Kite Bank", "Banque Café"]), bad("sender-name", []), bad("sender-name", ["Ada", "Ada"]), bad("sender-name", ["Bank 123"]), bad("decode", ["\ud800"]));
const tariffReading = { ...reading, tariffId: "guide", tariffPage: 1, steps: [...reading.steps, { phrase: "tariff-note", slot: "none" }] };
const tariffContext = { ...readingContext, tariff: { id: "guide", enabled: true, pageCount: 2000, senderKeys: ["sms-id:KITE"] } };
for (const api of ["validateReading", "readingCanonical", "readingDigest"]) {
  add(api, ok(reading, P, readingContext), ok(tariffReading, P, tariffContext), ok({ ...tariffReading, tariffPage: 2000 }, P, tariffContext), bad("typing", reading, {}, readingContext), bad("reading", { ...reading, temperature: 1 }, P, readingContext), bad("reading", { ...tariffReading, tariffPage: 2001 }, P, tariffContext));
  for (const value of [undefined, 0, 1.5, 2001, 1e21, "2000", null]) add(api, bad("reading", tariffReading, P, changed(tariffContext, item => { if (value === undefined) delete item.tariff.pageCount; else item.tariff.pageCount = value; })));
  for (const value of [false, 1, "yes", {}, []]) add(api, bad("reading", tariffReading, P, changed(tariffContext, item => { item.tariff.enabled = value; })), bad("reading", reading, P, changed(readingContext, item => { item.model.enabled = value; })));
}
add("selectReading", ok(senderPlan, records, P, readingContext), bad("binding", senderPlan, [], P, readingContext), bad("binding", senderPlan, [...records, ...records], P, readingContext), bad("typing", senderPlan, records, {}, readingContext), bad("reading", senderPlan, changed(records, value => { value[0].payload.temperature = 1; }), P, readingContext), bad("binding", senderPlan, changed(records, value => { value[0].payload.steps.push({ phrase: "party-private", slot: "counterparty" }); }), P, readingContext));
add("tariffApplies", recipe(null, () => [{ senderKey: random(2) ? "sms-id:KITE" : "sms-id:OTHER", tariffId: "guide", catalog: tariffContext.tariff }]), ok({ senderKey: null, tariffId: "guide", catalog: tariffContext.tariff, localPairing: { tariffId: "guide", verified: true } }), ok({ senderKey: null, tariffId: "none", catalog: null }));
add("otpPolicy", recipe(null, () => [{ text: generatedText() }]), ok({ text: "Your OTP is 123456" }), ...normalFailures.map(([stage, value]) => bad(stage, { text: value })));
const otpVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/P1-FIX4-OTP.json"), "utf8"));
assert.equal(otpVectors.family, "P1-FIX4-OTP");
assert.equal(otpVectors.version, 1);
for (const vector of otpVectors.vectors) {
  for (const item of vector.cases) {
    assert.equal(item.operation, "otpPolicy");
    assert.equal(ts.otpPolicy(item.input).teaching, item.expected.teaching, `${vector.id}/${item.name}`);
    add("otpPolicy", recipe(null, [item.input], `${vector.id}/${item.name}`));
    for (const api of ["isOtp", "detectDiscriminators"]) add(api, recipe(null, [ts.normalize(item.input.text)], `${vector.id}/${item.name}`));
  }
  console.log(`${vector.id}: ${vector.cases.length} shared cases over otpPolicy, isOtp and detectDiscriminators`);
}
add("guardInference", ok({ job: "teach", platform: "web", languageModelPresent: true, availability: "available" }), ok({ job: "teach", platform: "android", availability: "unavailable" }), ok({ job: "unknown-shape", consent: false }), ok({ job: "unknown-shape", consent: true, shape: "{WORD} {NUM}" }), bad("shape", { job: "unknown-shape", consent: true, shape: "private" }), ...normalFailures.map(([stage, value]) => bad(stage, { job: "unknown-shape", consent: true, shape: value })));
add("unknownSpeech", recipe(null, () => [{ independentNonOtpEvidence: random(2) === 1 }]));
add("planUnknownRequest", ok("Your OTP is 123456", true), ok("\ud800", false));
add("auditOutbound", recipe(null, () => [{ sdk: [{ text: generatedText(), count: random(9999) }], log: ["CANARY"] }, ["CANARY", "not-present"]]), bad("canary", { sdk: ["hello"] }, [""]));
const fields = { ...ts.emptyFields("debit"), amount: "1000", currency: "NGN", counterparty: "Ada", balance: "10000", availableBalance: "9900", fee: "20" };
const speech = { kind: "debit", fields, verified: true, sender: "Kite", action: "arrival" };
add("speechEvents", recipe(null, () => [{ ...speech, kind: ["debit", "credit", "otp", "failed", "reversal", "fee", "loan_due", "token", "unknown"][random(9)], action: ["arrival", "replay", "balance-tap", "at-ear", "accessibility"][random(5)], atEarVerified: random(2) === 1, offlineNameVoice: random(2) === 1, balanceMismatch: random(2) === 1 }]), ok({ ...speech, reading: { ...reading, steps: [{ phrase: "money-left", slot: "amount" }, { phrase: "tariff-note", slot: "none" }] }, tariffApplicable: true, allowedOptionalPhrases: ["tariff-note"] }));
const balance = { previous: "10000", kind: "debit", effect: "debit", feeMode: "none", amount: "1000", fee: null, balance: "9000", knownSource: true };
const event = { ...balance, sender: "sms-id:KITE", currency: "NGN", account: "XX12", profile: "NGN_DOT", message: text, receivedAt: 1000, eventTime: 1000 };
delete event.previous;
add("checkBalance", recipe(null, () => [{ ...balance, amount: String(random(2000)), balance: String(random(20000)) }]), ok({ ...balance, kind: "fee", amount: "999", fee: "100", balance: "9900" }), ...["-0", "01", "x", "-1"].map(value => bad("balance", { ...balance, amount: value })), bad("balance", { ...balance, balance: "01" }));
add("BalanceTracker.ingest", recipe(null, () => [[event, { ...event, message: text + ` ref${random(9999)}`, receivedAt: 2000, eventTime: 2000, balance: "8000" }]]), ok([event, event]), ok([event, { ...event, message: "changed", currency: "USD", profile: "USD_DOT", coverageGap: true }]), ok([{ ...event, account: null }]), bad("balance", [{ ...event, receivedAt: rawNumber("1e400") }]), bad("balance", [{ ...event, eventTime: rawNumber("-1e400") }]), ...normalFailures.map(([stage, value]) => bad(stage, [{ ...event, message: value }])));
add("BalanceTracker.ingest", ok([event, { ...event, message: text + " fee", receivedAt: 2000, eventTime: 2000, feeMode: "unknown", fee: "100", balance: "8900" }, { ...event, message: text + " next", receivedAt: 3000, eventTime: 3000, amount: "500", balance: "8400" }]));
add("BalanceTracker.ingest", bad("balance-state-time", [event], 1001));
for (const key of ["receivedAt", "eventTime"]) {
  for (const value of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    add("BalanceTracker.ingest", bad("balance-state-time", [{ ...event, [key]: value }]));
  }
}
add("BalanceTracker.ingest", bad("balance-state-time", [{ ...event, eventTime: event.receivedAt + 1 }]),
  bad("normalized-limit", [{ ...event, message: "" }]),
  ok([{ ...event, sender: "\u00e9".repeat(72) }]),
  ok([{ ...event, account: "x".repeat(128) }]),
  ok([{ ...event, balance: "9".repeat(1024) }]));
for (const [key, value] of [
  ["sender", ""], ["sender", "\ud800"], ["sender", " sms-id:KITE"],
  ["sender", "e\u0301"], ["sender", "x".repeat(145)], ["sender", "\u00e9".repeat(73)],
  ["account", "x".repeat(129)], ["account", " account"], ["account", "\ud800"],
  ["profile", "bad"], ["profile", "NONE"], ["currency", "USD"], ["balance", "9".repeat(1025)],
]) add("BalanceTracker.ingest", bad("balance-state", [{ ...event, [key]: value }]));
add("BalanceTracker.ingest", bad("balance-state-size", Array.from({ length: 16 }, (_, index) =>
  ({ ...event, knownSource: false, message: String.fromCodePoint(0x1f600 + index).repeat(4096) }))));
for (const value of [true, 1, "yes", {}, [], 0, "", null, false]) {
  for (const flag of ["otpSignal", "uncertainCode", "redacted"]) {
    add("otpPolicy", ok({ text, [flag]: value }), ok({ text: "\ud800", redacted: true, [flag]: value === false || value === null ? true : value }));
    add("speechEvents", ok({ ...speech, [flag]: value }));
    add("planUnknownRequest", ok(text, true, null, { [flag]: value }));
    if (flag !== "redacted") add("unknownSpeech", ok({ independentNonOtpEvidence: true, [flag]: value }));
  }
  add("checkBalance", ok({ ...balance, pending: value }));
}
add("assertSupportedExtraction", ok({ unsupportedComposite: false }), bad("unsupported-composite", { unsupportedComposite: true }), bad("unsupported-composite", {}));
add("assertSemanticEvidence", recipe(null, () => [[`Public ${generatedText()} debit `], "debit"]), ok(["Public failed"], "none"), bad("otp", ["Public otp"], "none"), bad("direction", ["Public credit"], "debit"), bad("decode", ["\ud800"], "debit"), bad("token-limit", [normalFailures.at(-1)[1]], "debit"));
add("assertKindEvidence", ok(A, "debit", P), ok(["Public debit fee"], "fee", { ...P, slots: ["fee"] }), bad("kind", A, "credit", P), bad("kind", ["Public debit fee loan repayment"], "fee", { ...P, slots: ["fee"] }), bad("decode", ["\ud800"], "debit", P), bad("token-limit", [normalFailures.at(-1)[1]], "debit", P));
add("prepareTeaching", ok(B), ...builderFailures.map(([stage, value]) => bad(stage, teaching(value))), ...normalFailures.map(([stage, value]) => bad(stage, changed(B, input => { input.samples[0].text = value; }))));
for (const [label, copiedLabel, stage] of [
  ["TRF FROM", "TRF FROM", null], ["TRANSFER FROM", "TRANSFER FROM", null], ["VIREMENT DE", "VIREMENT DE", null],
  ["TrF fRoM", "TrF fRoM", null], ["TRANSFER FROM BANK", "BANK", "copied-value"],
  ["TRANSFER FROM BANK", "TRANSFER FROM BANK", "copied-value"],
]) {
  const input = changed(B, item => item.samples.forEach((sample, index) => {
    const party = sample.extraction.fields.counterparty;
    const capture = stage === null && index === 0 ? "BANK " + party : party;
    sample.text = sample.text.replace(" to " + party + " balance ", " " + label + " " + capture + " balance ");
    sample.extraction.fields.counterparty = copiedLabel + " " + capture;
  }));
  add("prepareTeaching", recipe(stage, [input], `counterparty-prefix/${label}/${copiedLabel}`));
}
for (const [stage, mutate] of [
  ["source", input => { input.source = { kind: "paste" }; }],
  ["source", input => { input.samples[0].extraction.sourceVerified = false; }],
  ["category", input => { input.context.categoryAllowed = false; }],
  ["unsupported-composite", input => { input.samples[0].extraction.unsupportedComposite = true; }],
  ["sender-name", input => { input.verifiedInstitutionNames = ["Invalid7"]; }],
  ["discriminator-flagged", input => { input.samples.forEach(sample => { sample.text = sample.text.replace("debit", "debit/Neruli"); }); }],
  ["typing", input => { input.typing.slots = ["amount"]; }],
  ["typing", input => { input.samples[0].extraction.fields.amount = "99"; }],
  ["direction", input => { input.typing.direction = "credit"; }],
  ["negative-corpus", input => { input.negativeCorpus = []; }],
  ["currency", input => { input.samples.forEach(sample => { sample.text = sample.text.replace("Public", "Public USD"); }); }],
  ["copied-value", input => { input.samples[0].extraction.fields.holderName = "PUBLIC"; }],
  ["input", input => { input.samples[0] = null; }], ["input", input => { delete input.samples[0].text; }],
]) add("prepareTeaching", bad(stage, changed(B, mutate)));
for (const [stage, messages, plan] of [
  ["anchor-limit", samples.map(message => "account ".repeat(70) + message), P],
  ["anchor-minimum", ["fee 1", "fee 2", "fee 3", "fee 4"], { ...P, direction: "none", slots: ["reference"] }],
  ["ambiguity", ["Public bank debit 10 ending end", "Public bank debit 20 beta end", "Public bank debit 30 gamma end", "Public bank debit 40 theta end"], { ...P, slots: ["amount"] }],
]) add("prepareTeaching", bad(stage, teaching(messages, plan)));
const longVerifiedName = "\u00e9".repeat(60);
const canonicalLimitMessages = [1, 2, 3, 4].map(number => `Public bank debit ${Array.from({ length: 9 }, () => Array(4).fill(longVerifiedName).join(" ")).join(` ${number} `)} end`);
add("prepareTeaching", bad("canonical-limit", { ...teaching(canonicalLimitMessages, { ...P, slots: Array(8).fill("amount") }), verifiedInstitutionNames: [longVerifiedName] }));
const duplicateInstitution = [10, 20, 30, 40].map(number => `Bank of Kigali debit ${number} branch KIGALI end`);
add("prepareTeaching", bad("audit", { ...teaching(duplicateInstitution), verifiedInstitutionNames: ["Bank of Kigali"] }));
add("installFrame", ok(installedInput), bad("hash", { ...installedInput, hash: "bad" }), bad("negative-corpus", { ...installedInput, negativeCorpus: [] }), bad("typing", { ...installedInput, typing: {} }), bad("direction", { ...installedInput, typing: { ...P, direction: "credit" } }));
for (const [stage, anchors] of anchorFailures) {
  const candidate = ts.HEADER + anchors.join(ts.US);
  // Invalid scalars reject while hashing, before any hash comparison can run.
  add("installFrame", bad(stage, { canonical: candidate, hash: stage === "decode" ? installedInput.hash : await ts.sha256(candidate), typing: P }));
}
const otpCanonical = canonical.replace("debit", "otp");
add("installFrame", bad("otp", { ...installedInput, canonical: otpCanonical, hash: await ts.sha256(otpCanonical) }));
add("installFrame", ...normalFailures.map(([stage, value]) => bad(stage, { ...installedInput, negativeCorpus: [...ts.NEGATIVE_CORPUS, value] })));
const eligible = { kind: "debit", captures: ["10"], typing: P };
add("selectMatch", ok([eligible]), ok([eligible, eligible]), bad("no-match", []), bad("ambiguous-reading", [eligible, { ...eligible, kind: "credit" }]), bad("ambiguous-reading", [eligible, { ...eligible, captures: ["11"] }]));
const library = [{ input: installedInput, kind: "debit" }];
add("matchLibrary", ok(library, text), ok(library, bytes(ts.utf8(text))), bad("otp", library, "Your OTP is 123456"), bad("otp", library, text, { otpSignal: true }), bad("installation", [{ ...library[0], registered: false }], text), bad("kind", [{ ...library[0], kind: "credit" }], text), bad("no-match", library, "No public bank match here"), ...normalFailures.map(([stage, value]) => bad(stage, library, value)));
const otherPlan = { ...P, slots: ["amount", "holderName", "balance"] };
add("matchLibrary", bad("ambiguous-reading", [...library, { input: { ...installedInput, typing: otherPlan }, kind: "debit" }], text));

const practiceCreditText = "Kite Practice Bank credit 12.50 from Ada balance 100 end";
const genericPracticeAnchors = ["", " Bank credit ", " from ", " balance ", " end"];
const genericPracticeCanonical = ts.serialize(genericPracticeAnchors);
const genericPracticeTyping = { ...P, direction: "credit", slots: ["holderName", "amount", "counterparty", "balance"] };
const genericPracticeInput = { canonical: genericPracticeCanonical, hash: await ts.sha256(genericPracticeCanonical), typing: genericPracticeTyping };
add("matchLibrary", ok([{ input: genericPracticeInput, kind: "credit" }], "Other Institution Bank credit 12.50 from Ada balance 100 end"));
add("preparePractice", ok("debit"), ok("credit"), ...["", "otp", "failed", "Debit", "credit ", "unknown"].map(kind => bad("practice", kind)));
for (const bank of ["Marra Practice Bank", "Kite Practice Bank", "Cedar Practice Bank", "Kite Practice Bank,",
  "Kite Practice Bank:", "kite practice bank", "KITE PRACTICE BANK", "通知（kItE pRaCtIcE bAnK）：",
  "\u0345Kite Practice Bank", "Kite Practice Bank\u0345"]) {
  for (const kind of ["debit", "credit"]) {
    const anchors = [`${ts.normalize(bank)} ${kind} `, kind === "debit" ? " to " : " from ", " balance ", " end"];
    const typing = { ...P, direction: kind };
    const candidate = ts.serialize(anchors);
    const input = { canonical: candidate, hash: await ts.sha256(candidate), typing };
    add("installFrame", bad("practice-isolation", input));
    add("matchLibrary", bad("practice-isolation", [{ input, kind }], practiceCreditText));
    const messages = samples.map(message => message.replace("Public bank debit", `${bank} ${kind}`).replace(" to ", anchors[1]));
    add("prepareTeaching", bad("practice-isolation", teaching(messages, typing)));
    if (kind === "credit") {
      add("matchLibrary", bad("practice-isolation", [{ input: genericPracticeInput, kind }], practiceCreditText.replace("Kite Practice Bank", bank)));
      const prefixedCanonical = ts.serialize([`Alert ${ts.normalize(bank)} credit `, ...anchors.slice(1)]);
      add("installFrame", bad("practice-isolation", { canonical: prefixedCanonical, hash: await ts.sha256(prefixedCanonical), typing }));
      const erasedName = teaching(messages, genericPracticeTyping);
      for (const sample of erasedName.samples) sample.extraction.fields.holderName = bank.slice(0, -5);
      add("prepareTeaching", bad("practice-isolation", erasedName));
    }
  }
}
const bankersCanonical = ts.serialize(["Alert Kite Practice Bankers credit ", " from ", " balance ", " end"]);
add("installFrame", ok({ canonical: bankersCanonical, hash: await ts.sha256(bankersCanonical), typing: { ...P, direction: "credit" } }));
const holderPracticeAnchors = ["Public credit ", " from ", " balance ", " end"];
const holderPracticeCanonical = ts.serialize(holderPracticeAnchors);
const holderPracticeInput = { canonical: holderPracticeCanonical, hash: await ts.sha256(holderPracticeCanonical),
  typing: { ...P, direction: "credit", slots: ["amount", "holderName", "balance"] } };
for (const bank of ["Kite Practice Bank,", "Kite Practice Bank:", "kite practice bank", "KITE PRACTICE BANK",
  "通知（kItE pRaCtIcE bAnK）：", "\u0345Kite Practice Bank", "Kite Practice Bank\u0345"]) {
  add("matchLibrary", bad("practice-isolation", [{ input: holderPracticeInput, kind: "credit" }], `Public credit 10 from ${bank} balance 100 end`));
}
for (const bank of ["Kite Practice Bankers", "SuperKite Practice Bank", "中Kite Practice Bank", "Kite Practice Bank中",
  "١Kite Practice Bank", "Kite Practice Bank١", "𐐀Kite Practice Bank", "Kite Practice Bank𐐀", "İKite Practice Bank"]) {
  add("matchLibrary", ok([{ input: holderPracticeInput, kind: "credit" }], `Public credit 10 from ${bank} balance 100 end`));
}
add("readPractice",
  ok("credit", practiceCreditText),
  ok("debit", "Kite Practice Bank debit NGN12.50 to Ada balance -0.01 end"),
  ok("credit", bytes(ts.utf8(practiceCreditText))),
  bad("decode", "credit", bytes([0xff])),
  bad("practice", "failed", practiceCreditText),
  ...[null, [], "yes", 1].map(value => bad("input", "credit", practiceCreditText, value)),
  ...[null, [], {}, 1].map(value => bad("input", "credit", value)),
  ...normalFailures.map(([stage, value]) => bad(stage, "credit", value)),
  bad("prefix", "credit", practiceCreditText.replace("Kite Practice", "Other Practice")),
  bad("missing-anchor", "credit", practiceCreditText.replace(" from ", " to ")),
  bad("capture", "credit", practiceCreditText.replace("12.50", "1".repeat(513))),
  bad("discriminator", "credit", practiceCreditText.replace("Ada", "Dr")),
  bad("typing", "credit", practiceCreditText.replace("12.50", "1.001")),
  bad("typing", "credit", practiceCreditText.replace("12.50", "USD10")),
  bad("ambiguity", "credit", practiceCreditText.replace("Ada", "Ada from Bo")),
  bad("suffix", "credit", practiceCreditText + " tail"),
  bad("otp", "credit", practiceCreditText.replace("Ada", "code")));
for (const value of [true, 1, "yes", {}, [], 0, "", null, false]) {
  for (const flag of ["otpSignal", "uncertainCode", "redacted"]) {
    add("readPractice", recipe(value === false || value === null ? null : "otp", ["credit", practiceCreditText, { [flag]: value }]));
  }
}
add("pastedSpeechEvents", ok({ source: { kind: "paste" }, text: practiceCreditText }),
  recipe(null, () => [{ source: { kind: "paste" }, text: `${generatedText()} ${random(100000)}`, verified: true, sender: generatedText(), fields: { amount: String(random(100000)) }, independentNonOtpEvidence: true }]),
  ...[null, [], "paste", 1, { source: { kind: "paste" } }, { source: { kind: "paste" }, text: null }, { source: { kind: "paste" }, text: 10 }].map(value => bad("input", value)),
  bad("source", {}), bad("source", { text: practiceCreditText }),
  ...[null, "paste", [], {}, { kind: "share" }, { kind: "app", package: "com.public.bank" }, { kind: "sms", originProof: "receiver", originatingAddress: "KITE" }].flatMap(source =>
    [bad("source", { source, text: practiceCreditText }), ...["otpSignal", "uncertainCode", "redacted"].map(flag => bad("source", { source, text: "\ud800", [flag]: true }))]),
  ...normalFailures.map(([stage, value]) => bad(stage, { source: { kind: "paste" }, text: value })));
for (const word of ["passcode", "mot de passe", "lambar sirri", "msimbo", "कोड"]) {
  add("pastedSpeechEvents", ok({ source: { kind: "paste" }, text: `${word} 123456`, verified: true, sender: "MUST NOT SPEAK" }));
}
for (const value of [true, 1, "yes", {}, [], 0, "", null, false]) {
  for (const flag of ["otpSignal", "uncertainCode", "redacted"]) {
    add("pastedSpeechEvents", ok({ source: { kind: "paste" }, text: practiceCreditText, [flag]: value }));
    if (value !== null && value !== false) {
      add("readPractice", bad("otp", "credit", "\ud800", { [flag]: value }));
      add("readPractice", bad("otp", "credit", null, { [flag]: value }));
      add("pastedSpeechEvents", ok({ source: { kind: "paste" }, text: "\ud800", [flag]: value }), ok({ source: { kind: "paste" }, [flag]: value }));
    }
  }
}

const confirmation = { ...clone(B), existingHash: installedInput.hash, source: { kind: "paste" } };
for (const item of cases.get("prepareTeaching")) {
  const input = clone(item.args()[0]);
  input.source = { kind: "paste" };
  input.existingHash = item.stage === null
    ? await ts.sha256(ts.serialize(ts.buildStructure(input.samples.map(sample => sample.text), input.verifiedInstitutionNames).anchors))
    : installedInput.hash;
  if (item.stage === "source" && input.samples.every(sample => sample?.extraction?.sourceVerified === true)) continue;
  add("prepareConfirmation", recipe(item.stage, [input], item.label));
}
add("prepareConfirmation", bad("hash", { ...confirmation, existingHash: "bad" }), bad("hash", { ...confirmation, existingHash: "A".repeat(64) }), bad("source", { ...confirmation, source: B.source }), bad("source", changed(confirmation, input => { input.context.typingSourceVerified = false; })));
const snapshot = { version: "BALANCE-A", savedAt: 1000, baselines: [{ sender: event.sender, account: event.account, currency: event.currency, value: event.balance, eventTime: event.eventTime, profile: event.profile, receivedAt: event.receivedAt }], seen: [{ sender: event.sender, message: event.message, receivedAt: event.receivedAt }] };
const serializedSnapshot = JSON.stringify(snapshot);
const continuation = [{ ...event, message: "Public following alert", receivedAt: 2000, eventTime: 2000, balance: "8000" }];
add("BalanceTracker.ingest", bad("balance-state-time", [event], 1001));
add("BalanceTracker.exportState", ok([event], 1000), ok([], 0), ok([event], 86401000), bad("balance-state-time", [event], 999), bad("balance-state-time", [], -1), bad("balance-state-time", [], 0.5));
add("BalanceTracker.restoreState", ok(serializedSnapshot, 1000, true, continuation, 2000), ok(serializedSnapshot, 1000, false, continuation, 2000), ok(serializedSnapshot, 1000, true, [{ ...event, receivedAt: 2000 }], 2000), ok(serializedSnapshot, 86401000, true, [], 86401000), bad("balance-state", "{", 1000, true, [], 1000), bad("balance-state", serializedSnapshot + " ", 1000, true, [], 1000), bad("balance-state", serializedSnapshot, 1000, "yes", [], 1000), bad("balance-state-time", serializedSnapshot, 999, true, [], 1000));
for (const [stage, mutate] of [
  ["balance-state-version", state => { state.version = "BALANCE-B"; }],
  ["balance-state", state => { state.baselines[0].value = "01"; }],
  ["balance-state", state => { state.baselines[0].profile = "USD_DOT"; }],
  ["balance-state", state => { state.seen[0].message = "  Public"; }],
  ["balance-state", state => { state.seen.push(state.seen[0]); }],
  ["balance-state", state => { state.baselines.push(state.baselines[0]); }],
  ["balance-state-time", state => { state.seen[0].receivedAt = 1001; }],
  ["balance-state-time", state => { state.baselines[0].eventTime = 1001; }],
  ["balance-state-size", state => { state.seen = Array(1025).fill(state.seen[0]); }],
]) add("BalanceTracker.restoreState", bad(stage, JSON.stringify(changed(snapshot, mutate)), 1000, true, [], 1000));
add("BalanceTracker.restoreState", bad("balance-state-size", " ".repeat(262145), 1000, true, [], 1000));

const numberVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/numbers.json"), "utf8"));
assert.equal(numberVectors.family, "NUMBERS");
assert.equal(numberVectors.version, 1);
const additionalNumberVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/numbers-more.json"), "utf8"));
assert.equal(additionalNumberVectors.family, "NUMBERS-MORE");
assert.equal(additionalNumberVectors.version, 1);
const sharedNumberVectors = [...numberVectors.vectors, ...additionalNumberVectors.vectors];
const superseded = new Map();
const successVectors = [];
for (const entry of additionalNumberVectors.supersedes) {
  const source = sharedNumberVectors.find(vector => vector.id === entry.id);
  const replacement = sharedNumberVectors.find(vector => vector.id === entry.by);
  assert.ok(source && replacement && source !== replacement);
  assert.ok(typeof entry.reason === "string" && entry.reason.length > 0);
  assert.equal(new Set(entry.cases).size, entry.cases.length);
  assert.deepEqual(entry.now.map(item => item.name).sort(), [...entry.cases].sort());
  for (const name of entry.cases) {
    const original = source.cases.find(item => item.name === name);
    const rejectCase = replacement.cases.find(item => item.name === name);
    const current = entry.now.find(item => item.name === name);
    assert.ok(original && rejectCase && !superseded.has(original));
    assert.deepEqual(rejectCase, { ...original, input: { ...original.input, lang: "und" } });
    assert.equal(current.operation, original.operation);
    assert.equal(current.input.lang, original.input.lang);
    assert.ok(Object.hasOwn(current, "originalExpected") && Object.hasOwn(current, "expected"));
    assert.notEqual(current.expected?.ok, false);
    superseded.set(original, current.originalExpected);
  }
  successVectors.push({ id: `${entry.id}/now`, cases: entry.now });
}
for (const vector of [...sharedNumberVectors, ...successVectors]) {
  for (const item of vector.cases) {
    const input = item.input;
    assert.ok(["spell", "parse", "spellAmount"].includes(item.operation));
    const args = item.operation === "spell" ? [input.lang, input.n]
      : item.operation === "parse" ? [input.lang, input.words]
      : [input.lang, input.profile, input.minorUnits];
    const value = superseded.has(item) ? superseded.get(item) : item.expected;
    const stage = value?.ok === false ? value.stage : null;
    const expected = stage === null ? { ok: true, stage: null, output: value } : { ok: false, stage };
    assert.deepEqual(await outcome(item.operation, args), expected, `${vector.id}/${item.name}: shared number expectation`);
    add(item.operation, recipe(stage, args, `${vector.id}/${item.name}`));
  }
}
const numberLanguages = ["en", "fr", "sw", "hi", "ha", "ny", "pcm", "ig", "yo", "zh", "ar", "es", "pt", "bn", "id", "am", "so", "ak", "ur", "zu"];
const localNumberProfiles = { en: "USD_DOT", fr: "EUR_COMMA", sw: "KES_DOT", hi: "INR_DOT", ha: "NGN_DOT", ny: "ZMW_DOT",
  ...Object.fromEntries(await Promise.all(numberLanguages.slice(6).map(async lang => [lang,
    JSON.parse(await readFile(resolve(root, `engine/numbers/${lang}.json`), "utf8")).demoProfile]))) };
add("spell", recipe(null, () => [numberLanguages[random(numberLanguages.length)], random(1_000_000) * 1_000_000 + random(1_000_000)]));
add("parse", recipe(null, () => {
  const lang = numberLanguages[random(numberLanguages.length)];
  return [lang, ts.spell(lang, random(1_000_000) * 1_000_000 + random(1_000_000))];
}));
add("spellAmount", recipe(null, () => {
  const lang = numberLanguages[random(numberLanguages.length)];
  return [lang, localNumberProfiles[lang], String(random(1_000_000) * 1_000_000 + random(1_000_000))];
}));
add("spellAmount", ok("pt", "MZN_COMMA", "650001"), ok("id", "IDR_COMMA", "18500001"), ok("ar", "SAR_ARABIC", "125023"));
add("spellAmount", ok("en", "GHS_DOT", "12501"), ok("ak", "GHS_DOT", "101"));
add("spell", ok("en", rawNumber("1.0")), ok("en", rawNumber("1e0")), ok("en", rawNumber("1e-400")),
  bad("number-range", "en", rawNumber("1e400")), bad("number-language", "und", null));
add("parse", bad("number-language", "und", null));
add("spellAmount", bad("number-language", "und", null, null), bad("number-profile", "en", "NONE", null),
  bad("number-profile", "en", null, null));
add("parse", bad("number-words", "zh", "一千".repeat(2048)));
add("spellAmount", bad("number-profile", "ar", "USD_DOT", null), bad("number-range", "zh", "CNY_DOT", null));

for (const flag of ["coverageGap", "outOfOrder"]) {
  const duplicate = { ...event, [flag]: true, receivedAt: 2000, eventTime: 2000 };
  const following = { ...event, message: "Public after duplicate gap", receivedAt: 3000, eventTime: 3000, balance: "1" };
  add("BalanceTracker.restoreState", ok(serializedSnapshot, 1000, true, [duplicate, following], 3000));
  add("BalanceTracker.ingest", ok([event, duplicate, following]));
}
for (const [serialized, now] of [
  ["[".repeat(20000) + "0" + "]".repeat(20000), 1000],
  ['{"extra":' + "[".repeat(20000) + "0" + "]".repeat(20000) + "}", 1000],
  ['{"version":"BALANCE-A","savedAt":1e-400,"baselines":[],"seen":[]}', 0],
  ['{"version":"BALANCE-A","savedAt":9007199254740991.1,"baselines":[],"seen":[]}', Number.MAX_SAFE_INTEGER],
]) add("BalanceTracker.restoreState", bad("balance-state", serialized, now, true, [], now));

const N = ["decode", "raw-limit", "forbidden-character", "normalized-limit", "token-limit"];
const C = ["decode", "grammar", "anchor-limit", "forbidden-character", "anchor-edge", "number-literal", "anchor-minimum", "canonical-limit"];
const S = [...N, ...C, "typing", "prefix", "missing-anchor", "capture", "discriminator", "ambiguity", "suffix", "currency"];
const liftVectors = JSON.parse(await readFile(resolve(root, "engine/vectors/P1-LIFT.json"), "utf8"));
for (const item of liftVectors.vectors.find(vector => vector.id === "P1-LIFT-MONEY").cases) {
  const { text, fields, suggested } = item.input;
  assert.deepEqual(ts.resolvePrintedMoney(text, fields, suggested), item.expected.result);
  add("resolvePrintedMoney", ok(text, fields, suggested));
}
for (const item of liftVectors.vectors.find(vector => vector.id === "P1-LIFT-MONEY-COPY").cases) {
  const { text, surface, profile } = item.input;
  assert.equal(ts.copiedMoneyOccurs(text, surface, profile), item.expected);
  add("copiedMoneyOccurs", ok(text, surface, profile));
}
const expectedStages = new Map();
for (const item of liftVectors.vectors.find(vector => vector.id === "P1-LIFT-ID-COPY").cases) {
  const { text, surface } = item.input;
  if (typeof item.expected === "boolean") {
    assert.equal(ts.copiedIdentifierOccurs(text, surface), item.expected);
    add("copiedIdentifierOccurs", ok(text, surface));
  } else add("copiedIdentifierOccurs", bad(item.expected.stage, text, surface));
}
for (const item of liftVectors.vectors.find(vector => vector.id === "P1-LIFT-SPANS").cases) {
  const { captures, typing, anchors = [] } = item.input;
  add("extract", item.expected.ok ? ok(captures, typing, anchors) : bad(item.expected.stage, captures, typing, anchors));
}
for (const item of liftVectors.vectors.find(vector => vector.id === "P1-LIFT-RAW-SPANS").cases) {
  const { text, fields, profile } = item.input;
  const args = [text, { ...ts.emptyFields("none"), ...fields }, profile];
  add("arbitrateTypedSpans", item.expected.ok ? ok(...args) : bad(item.expected.stage, ...args));
}
function stages(apis, values) { for (const api of apis.split(" ")) expectedStages.set(api, [...new Set(values)].sort()); }
stages("EngineError category decimal exactKeys emptyFields lcsPairs isHash tariffApplies unknownSpeech speechEvents", []);
stages("resolvePrintedMoney copiedMoneyOccurs", []);
stages("arbitrateTypedSpans copiedIdentifierOccurs", ["decode"]);
stages("reject", ["input"]);
stages("hasNumber utf8 decode nfc fold compareUtf8 checkLimit sha256 identifySource", ["decode"]);
stages("assertCharacters", ["decode", "forbidden-character"]);
stages("normalize partitionSamples otpPolicy", N);
stages("tokenize detectDiscriminators isOtp", ["decode", "token-limit"]);
stages("validateCapture", ["capture"]);
stages("validateTyping typingCanonical typingDigest allowedDecisions", ["typing"]);
stages("parseMoney parseTime parseSlot", ["capture", "typing"]);
stages("extract", [...N, "typing", "capture", "discriminator", "currency"]);
stages("deriveTyping", [...N, "typing", "direction", "otp"]);
stages("typingRepairSamples", [...N, "typing", "direction", "otp"]);
stages("typingFallbackContext", ["typing", "decode", "token-limit"]);
stages("matchesTypingCapture", [...N, "typing"]);
stages("auditLiterals", ["sender-name", "decode"]);
stages("buildStructure", [...N, "sample-count", "otp", "discriminator-number", "partition", "discriminator-erased", "optional-gap", "capture", "audit", "discriminator-flagged", "sender-name"]);
stages("assertTeachingContext", ["source", "category"]);
stages("assertCategoryContext", ["category"]);
stages("enforceCopiedValueVeto", [...N, "typing", "number-literal", "currency", "copied-value"]);
stages("validateAnchors serialize parseCanonical compileAnchors skeletonHash", C);
stages("admit", [...N, ...C, "negative-corpus"]);
stages("kmpOccurrences", ["grammar"]);
stages("scan", S);
stages("scanNormalized", [...C, "typing", "prefix", "missing-anchor", "capture", "discriminator", "ambiguity", "suffix", "currency"]);
stages("unknownShape planUnknownRequest", [...S, "shape-proof", "negative-corpus"]);
stages("accountTag behaviourDigest", ["identity", "decode"]);
stages("senderDigest validateSender", ["sender", "decode"]);
stages("validateVerifiedNames", ["sender-name", "decode"]);
stages("validateReading readingCanonical readingDigest", ["typing", "reading"]);
stages("explainPrompt", [...C, "typing"]);
stages("composeReading", [...C, "typing", "reading", "kind"]);
stages("selectReading", ["typing", "reading", "binding"]);
stages("guardInference", [...N, "shape"]);
stages("auditOutbound", ["canary"]);
stages("checkBalance", ["balance"]);
stages("BalanceTracker.ingest", [...N, "balance", "balance-state", "balance-state-time", "balance-state-size"]);
stages("assertSupportedExtraction", ["unsupported-composite"]);
stages("assertSemanticEvidence", ["decode", "token-limit", "otp", "direction"]);
stages("assertKindEvidence", ["decode", "token-limit", "kind"]);
stages("prepareTeaching", [...N, "source", "category", "otp", "unsupported-composite", "sample-count", "discriminator-number", "partition", "discriminator-erased", "optional-gap", "capture", "audit", "discriminator-flagged", "sender-name", "typing", "direction", "anchor-limit", "anchor-minimum", "canonical-limit", "negative-corpus", "ambiguity", "currency", "copied-value", "input", "practice-isolation"]);
stages("prepareConfirmation", [...N, "source", "category", "otp", "unsupported-composite", "sample-count", "discriminator-number", "partition", "discriminator-erased", "optional-gap", "capture", "audit", "discriminator-flagged", "sender-name", "typing", "direction", "anchor-limit", "anchor-minimum", "canonical-limit", "negative-corpus", "ambiguity", "currency", "copied-value", "input", "hash", "practice-isolation"]);
stages("BalanceTracker.exportState", ["balance-state-time"]);
stages("BalanceTracker.restoreState", ["balance-state", "balance-state-version", "balance-state-time", "balance-state-size"]);
stages("installFrame", [...N, ...C, "hash", "negative-corpus", "typing", "otp", "direction", "practice-isolation"]);
stages("selectMatch", ["no-match", "ambiguous-reading"]);
stages("matchLibrary", [...N, "otp", "installation", "kind", "no-match", "ambiguous-reading", "practice-isolation"]);
stages("preparePractice", ["practice"]);
stages("readPractice", [...N, "input", "otp", "practice", "prefix", "missing-anchor", "capture", "discriminator", "typing", "ambiguity", "suffix"]);
stages("pastedSpeechEvents", [...N, "input", "source"]);
stages("spell", ["number-language", "number-range"]);
stages("parse", ["number-language", "number-words"]);
stages("spellAmount", ["number-language", "number-profile", "number-range"]);

async function seedArgs(api, item, index, recipes) {
  const args = clone(item.args());
  if (index < recipes.length) return args;
  const word = `Seed${index.toString(26).replace(/[0-9]/g, digit => String.fromCharCode(97 + Number(digit)))}${random(0xffffffff).toString(26).replace(/[0-9]/g, digit => String.fromCharCode(97 + Number(digit)))}`;
  if (api === "prepareConfirmation") {
        for (const sample of args[0].samples) if (typeof sample?.text === "string") sample.text = sample.text.replace("Public", "PUBLIC");
    if (item.stage === null) args[0].existingHash = await ts.sha256(ts.serialize(ts.buildStructure(args[0].samples.map(sample => sample.text), args[0].verifiedInstitutionNames).anchors));
  } else if (api === "BalanceTracker.exportState" && item.stage === null) {
    for (const event of args[0]) { event.sender = `sms-id:KITE`; event.message = event.message.replace("Public", `Public ${word}`); event.account = word; }
  } else if (api === "BalanceTracker.restoreState" && item.stage === null) {
    const snapshot = JSON.parse(args[0]);
    const account = word;
    for (const baseline of snapshot.baselines) baseline.account = account;
    args[0] = JSON.stringify(snapshot);
    for (const event of args[3]) event.account = account;
  } else if (api === "prepareTeaching") {
    args[0].source.package = `com.${word.toLowerCase()}.bank`;
        for (const sample of args[0].samples) if (typeof sample?.text === "string") sample.text = sample.text.replace("Public", "PUBLIC");
  } else if (api === "installFrame") {
    const input = args[0];
    if (input.canonical.includes("Public")) {
      const original = input.canonical;
      input.canonical = original.replace("Public", `Public ${word}`);
      if (ts.isHash(input.hash) && !original.includes("\ud800")) input.hash = await ts.sha256(input.canonical);
    }
  } else if (api === "explainPrompt" && item.stage === null) {
    args[0] = args[0].replace(/(?:Kopa|Kite) Bank/g, `${word} Bank`);
  } else if (api === "composeReading" && item.stage === null) {
    args[2].skeleton = args[2].skeleton.replace(/(?:Kopa|Kite) Bank/g, `${word} Bank`);
    args[2].hash = await ts.sha256(args[2].skeleton);
    args[2].model.modelVersion = word;
  } else if (["validateReading", "readingCanonical", "readingDigest"].includes(api)) {
    args[0].modelKey = word;
    args[2].model.key = word;
  } else if (api === "selectReading") {
    args[3].model.key = word;
    for (const record of args[1]) record.payload.modelKey = word;
    if (item.stage === null) {
      args[0].readingDigest = await ts.readingDigest(args[1][0].payload, args[2], args[3]);
      args[1][0].digest = args[0].readingDigest;
    }
  } else if (api === "allowedDecisions" && item.stage === null) {
    if (random(2)) args[0].slots.reverse();
    if (args[0].slots.length < 15 && random(2)) args[0].slots.push(args[0].slots[random(args[0].slots.length)]);
  } else if (api === "validateTyping") {
    if (item.stage === null) args[0] = generatedScan()[2];
  } else if (api === "assertTeachingContext") {
    if (item.stage === "source") args[0][args[0].observedSource === false ? "observedSource" : "typingSourceVerified"] = word;
    if (item.stage === "category") args[0].remoteBlocked = word;
  } else if (api === "assertCategoryContext") {
    if (item.stage === "category") args[0].remoteBlocked = word;
  } else if (api === "assertSupportedExtraction" && item.stage !== null) {
    args[0].unsupportedComposite = word;
  } else if (api === "assertSemanticEvidence" || api === "assertKindEvidence") {
    args[0] = args[0].map(anchor => `${word} ${anchor}`);
  } else if (api === "selectMatch") {
    for (const match of args[0]) match.captures = match.captures.map(capture => word + capture);
  } else if (api === "matchLibrary") {
    for (const entry of args[0]) {
      entry.input.canonical = entry.input.canonical.replace("Public", `Public ${word}`);
      entry.input.hash = await ts.sha256(entry.input.canonical);
    }
    if (typeof args[1] === "string") args[1] = args[1].replace("Public", `Public ${word}`);
    else if (args[1].$bytes) args[1] = bytes(ts.utf8(ts.decode(Uint8Array.from(args[1].$bytes)).replace("Public", `Public ${word}`)));
  } else if (api === "speechEvents") {
    args[0].sender = word;
    args[0].fields.counterparty = word;
    args[0].fields.amount = String(random(10000000));
  } else if (api === "preparePractice" && item.stage === "practice") {
    args[0] = word;
  } else if (api === "readPractice" && item.stage === null) {
    if (typeof args[1] === "string") args[1] = args[1].replace("Ada", word).replace("12.50", `${1 + random(999999)}.50`);
  } else if (api === "pastedSpeechEvents" && item.stage === null && args[0] && typeof args[0] === "object") {
    args[0].sender = word;
    args[0].fields = { amount: String(random(10000000)), balance: String(random(10000000)) };
  } else if (api === "checkBalance") {
    const scale = BigInt(1 + random(10000));
    for (const key of ["previous", "amount", "fee", "balance"]) if (/^(0|[1-9][0-9]*)$/.test(args[0][key] ?? "")) args[0][key] = String(BigInt(args[0][key]) * scale);
  } else if (api === "BalanceTracker.ingest") {
    for (const row of args[0]) { if (row.sender === event.sender) row.sender = word; row.message = row.message.replace("Public", `Public ${word}`); }
  }
  return args;
}

assert.deepEqual(Object.getOwnPropertyNames(ts.BalanceTracker.prototype).filter(name => name !== "constructor").sort(), ["exportState", "ingest"], "Every BalanceTracker instance method needs differential cases");
assert.deepEqual(Object.getOwnPropertyNames(ts.BalanceTracker).filter(name => !["length", "name", "prototype"].includes(name)).sort(), ["restoreState"], "Every BalanceTracker static method needs differential cases");
const exported = Object.entries(ts).filter(([, value]) => typeof value === "function").map(([key]) => key).filter(key => key !== "BalanceTracker");
assert.deepEqual([...cases.keys()].sort(), [...exported, "BalanceTracker.ingest", "BalanceTracker.exportState", "BalanceTracker.restoreState"].sort(), "Every exported callable needs differential cases");
assert.deepEqual([...expectedStages.keys()].sort(), [...cases.keys()].sort(), "Every callable needs a rejection-stage contract");
const table = [];
let total = 0;
for (const [api, recipes] of cases) {
  const requests = [];
  const expected = [];
  const hits = new Map();
  const returnedStages = new Map();
  const caseCount = Math.max(2000, recipes.length + (["spell", "parse", "spellAmount"].includes(api) ? 2000 : 0));
  for (let index = 0; index < caseCount; index++) {
    const item = recipes[index < recipes.length ? index : random(recipes.length)];
    const args = await seedArgs(api, item, index, recipes);
    const result = await outcome(api, args);
    assert.equal(result.stage, item.stage, `${api}/${item.label} did not reach its intended stage: ${JSON.stringify({ args, result })}`);
    requests.push({ api, args });
    expected.push(result);
    hits.set(result.stage ?? "ok", (hits.get(result.stage ?? "ok") ?? 0) + 1);
    if (result.ok && result.output?.ok === false && result.output.stage) returnedStages.set(result.output.stage, (returnedStages.get(result.output.stage) ?? 0) + 1);
  }
  const actualJson = run(java, ["-Xmx1g", "-cp", classpath, "marra.CrossCheckCliKt"], root, JSON.stringify(requests));
  if (api === "allowedDecisions") assert.equal(actualJson, JSON.stringify(expected), "Allowed decision JSON bytes differ");
  const actual = JSON.parse(actualJson);
  assert.equal(actual.length, requests.length, api);
  for (const [index, result] of actual.entries()) {
    try { assert.deepEqual(result, expected[index]); }
    catch (error) { throw new Error(`Cross-check divergence at ${api}[${index}]:\n${JSON.stringify(requests[index])}\nTS: ${JSON.stringify(expected[index])}\nKotlin: ${JSON.stringify(result)}`, { cause: error }); }
  }
  assert.deepEqual([...hits.keys()].filter(stage => stage !== "ok").sort(), expectedStages.get(api), `${api}: incomplete rejection-stage coverage`);
  if (api === "checkLimit") assert.deepEqual([...returnedStages.keys()].sort(), ["anchor-limit", "capture", "normalized-limit", "raw-limit", "token-limit"]);
  const row = { api, cases: requests.length, hits: Object.fromEntries([...hits].sort(([left], [right]) => left.localeCompare(right))), ...(returnedStages.size ? { returnedStages: Object.fromEntries(returnedStages) } : {}) };
  table.push(row);
  total += requests.length;
  console.log(`${api}: ${row.cases} cases; ${Object.entries(row.hits).map(([stage, count]) => `${stage}=${count}`).join(", ")}`);
}

const jsonLexemes = ["0", "-0", "1.0", "1e0", "3.0", "3e0", "1e-7", "1e-6", "1e20", "1e21", "1e23", "1.0000000000000001e18", "9007199254740993", "999999999999999999999", "5e-324", "2.2250738585072014e-308", "1.7976931348623157e308", "1e400", "-1e400"];
const numericBits = Buffer.alloc(8);
for (let index = 0; index < 2000;) {
  numericBits.writeUInt32BE(random(2 ** 32), 0);
  numericBits.writeUInt32BE(random(2 ** 32), 4);
  const value = numericBits.readDoubleBE();
  if (!Number.isFinite(value)) continue;
  jsonLexemes.push(JSON.stringify(value));
  index++;
}
jsonLexemes.push(...["", "\u0000\b\f\n\r\t\"\\", "\ud800", "\udc00", "a\ud800b", "👩‍💻", "\u2028\u2029",
  { z: 1, "10": 2, "2": 3, "01": 4, "4294967294": 5, "4294967295": 6, "-0": 7, a: "\ud800" },
  [1, -0, Number.MIN_VALUE, Number.MAX_VALUE, { "3": 0, "1": "nested", "0": ["\udfff"] }]].map(value => JSON.stringify(value)));
const compactExpected = jsonLexemes.map(raw => JSON.stringify(JSON.parse(raw)));
const compactActual = JSON.parse(run(java, ["-cp", classpath, "marra.CrossCheckCliKt", "--compact-json"], root, `[${jsonLexemes.join(",")}]`));
assert.deepEqual(compactActual, compactExpected);
const q5Requests = [
  { api: "validateReading", args: [{ ...reading, temperature: rawNumber("1e-400") }, P, readingContext] },
];
const q5Actual = JSON.parse(run(java, ["-cp", classpath, "marra.CrossCheckCliKt"], root, JSON.stringify(q5Requests)));
const ratifiedQ5 = [];
for (const [index, request] of q5Requests.entries()) {
  const reference = await outcome(request.api, request.args);
  assert.equal(reference.ok, true, `Q5/${request.api}: reference parser behavior changed`);
  assert.deepEqual(q5Actual[index], { ok: false, stage: "reading" });
  ratifiedQ5.push({ api: request.api, args: request.args, ts: reference, kotlin: q5Actual[index], status: "Ratified by the owner, 22 Nov 2026 (deliberate fail-closed difference)" });
}
const payloadRejection = await outcome("auditOutbound", [{ sdk: [undefined] }, []]);
assert.deepEqual(payloadRejection, { ok: false, stage: "payload" });
const report = { seed: "0x4D415252", minimumCasesPerApi: 2000, apiCount: table.length, total, compactJsonCases: compactExpected.length, divergences: 0, table,
  ratifiedQ5, tsOnlyRejections: [{ api: "auditOutbound", stage: "payload", cases: 1 }],
  coverageLimits: [
    "BalanceTracker.exportState/balance-state and balance-state-size guards are unreachable after accepted public ingest or restore: both validate stored rows and reserve byte capacity for a 16-digit savedAt before accepting state.",
    "buildStructure/structure is unreachable: common token strings and the preceding equal gap-presence check guarantee identical reconstructed anchors.",
    "auditOutbound/payload is reached in one additional TS-only assertion with undefined. Kotlin JsonElement and parsed JSON cannot represent undefined, so there is no paired Kotlin call for that stage.",
    "Q5 underflowed-temperature spelling remains an owner-ratified fail-closed difference; model audit IDs no longer exist; it is separate from the common-domain parity totals.",
    "The stage table counts caller-visible EngineError stages. Limit helpers return ok:false inside a successful call; policy refusals and blocked speech are compared as successful outputs.",
  ] };
await writeFile(resolve(kotlin, "cross-check-results.json"), JSON.stringify(report, null, 2) + "\n");
const totals = new Map();
for (const row of table) for (const [stage, count] of Object.entries(row.hits)) totals.set(stage, (totals.get(stage) ?? 0) + count);
await writeFile(resolve(kotlin, "CROSS-CHECK.md"), [
  "# Differential stage coverage", "", `Seed: \`${report.seed}\`. **${total.toLocaleString("en-US")} paired cases across ${table.length} callables, at least 2,000 per callable; zero common-domain divergences.**`, "",
  `${compactExpected.length.toLocaleString("en-US")} additional compact-JSON comparisons pass. The remaining Q5 difference and one TS-only payload rejection below are separate from these paired totals.`, "",
  "Each comparison checks `{ok, stage}` and the complete output on success. Every exported TS function, EngineError constructor and BalanceTracker method must have cases; a separate rejection-stage manifest requires every reachable caller-visible stage for each API. Seeded variants cover Unicode literals/digits/whitespace, money profiles, copied fields, source/model identity, frame hashes, speech values, balance events and targeted malformed inputs. The number APIs execute every old and additional shared fixture, followed by 2,000 seeded cases. Data-level supersession preserves the frozen Yoruba fixture inputs and asserts their current results, runs explicit canonical Yoruba success cases and moves unsupported-language checks to und replacement cases. Some finite guard fixtures repeat; these counts are executions, not a claim of distinct JSON values per callable.", "",
  "## All stages", "", "| Stage | Paired hits |", "|---|---:|",
  ...[...totals].sort(([left], [right]) => left.localeCompare(right)).map(([stage, count]) => `| ${stage} | ${count} |`), "",
  "## Per API", "", "`ok` means a completed call, including policy refusals, blocked speech and return-value limit failures. Rejection counts below are EngineError stages, not application decisions.", "",
  "| API | Cases | Stage hits |", "|---|---:|---|",
  ...table.map(row => `| ${row.api} | ${row.cases} | ${Object.entries(row.hits).map(([stage, count]) => `${stage}: ${count}`).join("; ")} |`), "",
  "checkLimit also returned these failure stages inside successful calls: " + Object.entries(table.find(row => row.api === "checkLimit").returnedStages).map(([stage, count]) => `${stage}: ${count}`).join("; ") + ".", "",
  "## Explicit bounds and ratified differences", "",
  "- Q5: raw reading temperature `1e-400` rounds to `0` and succeeds in TS; Kotlin rejects at reading. This deliberate fail-closed difference is asserted and was **ratified by the owner, 22 Nov 2026**; see [QUESTIONS.md](../QUESTIONS.md).",
  ...report.coverageLimits.filter(value => !value.startsWith("Q5")).map(value => `- ${value}`), "",
  "Machine-readable counts, outputs for the owner-ratified Q5 checks and coverage bounds: [cross-check-results.json](cross-check-results.json).", "",
].join("\n"));
console.log(`Cross-checked ${total} seeded API cases across ${table.length} APIs plus ${compactExpected.length} compact-JSON cases; 0 common-domain divergences. Separately verified ${ratifiedQ5.length} owner-ratified Q5 differences and 1 TS-only payload rejection.`);
