import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EventEmitter, once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { open } from "node:fs/promises";
import { hostname } from "node:os";
import { BLOCKED_PROJECT_ID, BATCH_STYLE, LANGUAGES, batchSpecs, clipSpecs, main, parseOptions, readConfig, refuseProject, reviewHtml, runP3, writeAtomic } from "../p3.mjs";
import { packWav, parseWav } from "../audio.mjs";
import { sdkMock, response, wave } from "./fixtures.mjs";

const baseOutput = fileURLToPath(new URL("../out/", import.meta.url));
const configText = 'VITE_FIREBASE_PROJECT_ID=voice-unit-only\nVITE_FIREBASE_API_KEY="synthetic-api-key"\nVITE_FIREBASE_APP_ID="1:123:web:unit"\n';
const numbers = { spellAmount: (lang, profile, minor) => `${lang} ${profile} amount ${minor}`, spell: (lang, n) => `${lang} ${n}` };

function batchWave(count = 20, texts = batchSpecs(numbers.spellAmount, numbers.spell).find(take => take.lang === "fr").entries.map(entry => entry.text)) {
  const runs = Array.from({ length: count }, (_, index) => {
    const voiced = Buffer.alloc([...texts[index]].length * 480);
    for (let offset = 0; offset < voiced.length; offset += 2) voiced.writeInt16LE(offset % 4 ? 8000 : -8000, offset);
    return index ? [Buffer.alloc(72_000), voiced] : [voiced];
  });
  const pcm = Buffer.concat(runs.flat());
  return packWav(pcm, parseWav(wave()).format);
}

async function context(t, mode, extra = {}) {
  await mkdir(baseOutput, { recursive: true });
  const outputRoot = await mkdtemp(join(baseOutput, "test-"));
  t.after(() => rm(outputRoot, { recursive: true, force: true }));
  const configPath = join(outputRoot, "synthetic-config.txt");
  await writeFile(configPath, configText);
  let current = 1_800_000_000_000;
  let elapsed = 0;
  const waits = [];
  const logs = [];
  const sdk = sdkMock();
  const options = parseOptions(["--config", configPath, "--mode", mode, "--i-understand-this-is-live", ...(mode === "clips" ? ["--lang", "en", "--delay-ms", "0"] : []), ...(extra.args ?? [])]);
  const output = ["clips", "batch"].includes(mode) ? join(outputRoot, options.model, mode) : outputRoot;
  return { options, output, outputRoot, configPath, sdk, logs, waits, dependencies: {
    sdk, output: outputRoot, numbers, environment: {}, now: () => current,
    monotonic: () => ++elapsed,
    sleep: async duration => { waits.push(duration); current += duration; }, log: value => logs.push(value),
    ...extra.dependencies,
  } };
}

async function recoveryContext(t, count = 20) {
  const wav = batchWave(count);
  const wire = Buffer.from(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } }] }, finishReason: "STOP" }], usageMetadata: { totalTokenCount: 123 } }));
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(wire, { status: 200, headers: { "content-type": "application/json", "content-encoding": "gzip" } });
  const sdk = sdkMock(async () => {
    await (await fetch("https://never-network.invalid")).json();
    return response(Buffer.from("invalid WAV"));
  });
  const ctx = await context(t, "batch", { args: ["--lang", "fr"], dependencies: { sdk } });
  try { await assert.rejects(runP3(ctx.options, ctx.dependencies), /RIFF/); }
  finally { globalThis.fetch = original; }
  const manifestPath = join(ctx.output, "batch.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const rawPath = join(ctx.output, manifest.requests[0].rawResponseFile);
  assert.deepEqual(await readFile(rawPath), wire);
  const noSdk = sdkMock(() => { throw new Error("Recovery must not initialize Firebase"); });
  return { ...ctx, wav, wire, rawPath, manifestPath, recover: parseOptions(["--mode", "recover", "--raw", rawPath]), dependencies: { ...ctx.dependencies, sdk: noSdk }, noSdk };
}

function savedResponseSdk(t, wav = wave(), inspect = async () => {}) {
  const wire = Buffer.from(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } }] }, finishReason: "STOP" }] }));
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(wire, { status: 200, headers: { "content-type": "application/json", authorization: "synthetic-api-key" } });
  t.after(() => { globalThis.fetch = original; });
  return { wire, sdk: sdkMock(async () => {
    const reply = await fetch("https://never-network.invalid");
    await inspect();
    await reply.json();
    return response(wav);
  }) };
}

test("recover CLI requires only a raw path and keeps live mode guards", () => {
  const options = parseOptions(["--mode", "recover", "--raw", "fixture.bin"]);
  assert.equal(options.mode, "recover");
  assert.ok(options.rawPath.endsWith("fixture.bin"));
  assert.throws(() => parseOptions(["--mode", "recover"]), /--raw/);
  assert.throws(() => parseOptions(["--config", "fixture.txt", "--mode", "batch", "--raw", "fixture.bin", "--i-understand-this-is-live"]), /--raw.*recover/);
});

test("recover uses the saver's decompressed JSON, writes twenty segments and resumes only remaining languages", async t => {
  const ctx = await recoveryContext(t);
  await rm(ctx.configPath);
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("Recovery must not call the network"); };
  let result;
  try { result = await runP3(ctx.recover, ctx.dependencies); }
  finally { globalThis.fetch = original; }
  assert.equal(result.ok, true);
  assert.equal(result.calls, 0);
  assert.equal(result.durationSeconds, parseWav(ctx.wav).durationSeconds);
  assert.equal(result.segmentCount, 20);
  assert.equal(result.reviewSheet, join(ctx.output, "review-fr.html"));
  assert.equal(ctx.noSdk.calls.length, 0);
  const manifest = JSON.parse(await readFile(ctx.manifestPath, "utf8"));
  assert.equal(manifest.requests.length, 1);
  assert.equal(manifest.requests[0].outcome, "ok");
  assert.equal(manifest.requests[0].recovered, true);
  assert.match(manifest.requests[0].recovery.originalError.message, /RIFF/);
  assert.equal(manifest.requests[0].usageMetadata.totalTokenCount, 123);
  assert.equal(manifest.completed["batch-fr"].recovered, true);
  assert.equal(manifest.completed["batch-fr"].segments.length, 20);
  assert.deepEqual(await readFile(join(ctx.output, "batch-fr.wav")), ctx.wav);
  assert.deepEqual(await readFile(join(ctx.output, "batch-fr.pcm")), parseWav(ctx.wav).pcm);
  for (const segment of manifest.completed["batch-fr"].segments) {
    assert.deepEqual(parseWav(await readFile(join(ctx.output, segment.wavFile))).pcm, await readFile(join(ctx.output, segment.pcmFile)));
  }
  assert.equal(((await readFile(result.reviewSheet, "utf8")).match(/<audio /g) ?? []).length, 21);
  const sdk = sdkMock(async () => response(batchWave()));
  await writeFile(ctx.configPath, configText);
  const resumed = await runP3({ ...ctx.options, languages: Object.keys(LANGUAGES), resume: true }, { ...ctx.dependencies, sdk });
  assert.equal(resumed.calls, 5);
  assert.deepEqual(sdk.calls.filter(call => call[0] === "getGenerativeModel").map(call => call[2].generationConfig.speechConfig.languageCode), ["en", "sw", "hi", "ha", "ny"]);
});

test("recover main needs no config, App Check, live acknowledgement or built engine", async t => {
  const ctx = await recoveryContext(t, 19);
  await rm(ctx.configPath);
  const errors = [];
  const status = await main(["--mode", "recover", "--raw", ctx.rawPath], { ...ctx.dependencies, numbers: {}, environment: { MARRA_APP_CHECK_TOKEN: "unused" }, error: value => errors.push(value) });
  assert.equal(status, 0);
  assert.deepEqual(errors, []);
  assert.equal(ctx.noSdk.calls.length, 0);
  const manifest = JSON.parse(await readFile(ctx.manifestPath, "utf8"));
  assert.equal(manifest.completed["batch-fr"].segmentCount, 19);
  assert.equal(manifest.completed["batch-fr"].review, "review whole");
  assert.deepEqual(manifest.completed["batch-fr"].segments, []);
});

test("recover refuses blocked projects and unjournaled or superseded raw responses without changing the manifest", async t => {
  const ctx = await recoveryContext(t);
  const original = await readFile(ctx.manifestPath, "utf8");
  for (const change of [
    manifest => { manifest.projectId = BLOCKED_PROJECT_ID; },
    manifest => { manifest.projectId = "demo-voice"; },
    manifest => { manifest.requests[0].rawResponseFile += ".other"; },
    manifest => { manifest.requests.push({ ...manifest.requests[0], rawResponseFile: "newer.bin" }); },
  ]) {
    const manifest = JSON.parse(original);
    change(manifest);
    const before = JSON.stringify(manifest);
    await writeFile(ctx.manifestPath, before);
    await assert.rejects(runP3(ctx.recover, ctx.dependencies), /Refusing|journal|latest/);
    assert.equal(await readFile(ctx.manifestPath, "utf8"), before);
  }
  assert.equal(ctx.noSdk.calls.length, 0);
});

test("recover journals invalid JSON and audio failures against the exact saved bytes", async t => {
  const ctx = await recoveryContext(t);
  const before = await readFile(ctx.manifestPath, "utf8");
  for (const raw of ["invalid JSON", JSON.stringify({ candidates: [] }), JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/wav", data: "AA==AAAA" } }] } }] })]) {
    await writeFile(ctx.rawPath, raw);
    await assert.rejects(runP3(ctx.recover, ctx.dependencies), /JSON|exactly one|base64/);
    const manifest = JSON.parse(await readFile(ctx.manifestPath, "utf8"));
    const failure = manifest.requests[0].recoveryFailures.at(-1);
    assert.equal(failure.rawResponseSha256, createHash("sha256").update(raw).digest("hex"));
    assert.ok(Number.isFinite(Date.parse(failure.attemptedAt)));
    assert.match(failure.error.message, /JSON|exactly one|base64/);
    assert.deepEqual(manifest.requests[0].error, JSON.parse(before).requests[0].error);
    assert.equal(manifest.requests[0].outcome, "error");
    assert.deepEqual(await readFile(ctx.rawPath), Buffer.from(raw));
    assert.equal(manifest.lastFinishedAt, JSON.parse(before).lastFinishedAt);
    assert.equal(manifest.nextAllowedAt, JSON.parse(before).nextAllowedAt);
  }
  assert.equal(ctx.noSdk.calls.length, 0);
});

test("recover refuses blocked candidate finish reasons just as the live SDK does", async t => {
  const ctx = await recoveryContext(t);
  const before = await readFile(ctx.manifestPath, "utf8");
  const body = JSON.parse(ctx.wire.toString("utf8"));
  body.candidates[0].finishReason = "SAFETY";
  await writeFile(ctx.rawPath, JSON.stringify(body));
  await assert.rejects(runP3(ctx.recover, ctx.dependencies), /blocked.*SAFETY/);
  const manifest = JSON.parse(await readFile(ctx.manifestPath, "utf8"));
  assert.match(manifest.requests[0].recoveryFailures[0].error.message, /blocked.*SAFETY/);
  assert.deepEqual(manifest.requests[0].error, JSON.parse(before).requests[0].error);
  assert.equal(ctx.noSdk.calls.length, 0);
});

test("CLI refuses absent live acknowledgement, unknown options and invalid modes", () => {
  assert.throws(() => parseOptions(["--config", "synthetic.txt", "--mode", "one"]), /requires --i-understand/);
  assert.throws(() => parseOptions(["--config", "synthetic.txt", "--mode", "unknown", "--i-understand-this-is-live"]), /one\|probe\|clips/);
  assert.throws(() => parseOptions(["--unknown"]), /Unknown option/);
  assert.deepEqual(parseOptions(["--help"]), { help: true });
});

test("CLI validates languages, observed delay, model availability and voice names", () => {
  const args = ["--config", "synthetic.txt", "--i-understand-this-is-live"];
  assert.throws(() => parseOptions([...args, "--mode", "one", "--lang", "yo"]), /Supported --lang/);
  assert.throws(() => parseOptions([...args, "--mode", "one", "--lang", "en,ha"]), /exactly one/);
  assert.throws(() => parseOptions([...args, "--mode", "clips"]), /requires --delay-ms/);
  assert.throws(() => parseOptions([...args, "--mode", "clips", "--delay-ms=-1"]), /nonnegative/);
  assert.throws(() => parseOptions([...args, "--mode", "probe", "--delay-ms", "1"]), /back to back/);
  assert.throws(() => parseOptions([...args, "--mode", "one", "--resume"]), /apply only/);
  assert.throws(() => parseOptions([...args, "--mode", "one", "--voice", "unknown"]), /Unsupported TTS/);
  assert.throws(() => parseOptions([...args, "--mode", "clips", "--delay-ms", "0", "--model", "gemini-3.8-flash-lite-tts"]), /Swahili/);
  assert.deepEqual(parseOptions([...args, "--mode", "clips", "--delay-ms", "0", "--lang", "en,ha", "--lang", "en"]).languages, ["en", "ha"]);
  assert.equal(parseOptions([...args, "--mode", "one", "--model", "gemini-3.8-flash-lite-tts"]).model, "gemini-3.8-flash-lite-tts");
});

test("batch defaults to six languages and safe spacing; retries require explicit resume", () => {
  const args = ["--config", "synthetic.txt", "--i-understand-this-is-live", "--mode", "batch"];
  const options = parseOptions(args);
  assert.deepEqual(options.languages, Object.keys(LANGUAGES));
  assert.equal(options.delayMs, 21_000);
  assert.throws(() => parseOptions([...args, "--retry-failed"]), /requires --resume/);
  assert.throws(() => parseOptions([...args, "--model", "gemini-3.8-flash-lite-tts"]), /Swahili/);
  assert.equal(parseOptions([...args, "--lang", "ha", "--model", "gemini-3.8-flash-lite-tts"]).model, "gemini-3.8-flash-lite-tts");
});

test("refusal guard rejects the judged project, demo projects and malformed identifiers", () => {
  for (const id of [BLOCKED_PROJECT_ID, "demo-voice", undefined, "VOICE", " voice-unit-only", "voice/other"]) assert.throws(() => refuseProject(id));
  assert.doesNotThrow(() => refuseProject("voice-unit-only"));
});

test("dotenv is parsed as data, loads only known Firebase keys, and never executes values", async t => {
  const ctx = await context(t, "one");
  await writeFile(ctx.configPath, `${configText}VITE_FIREBASE_AUTH_DOMAIN='voice-unit-only.example'\nMARRA_APP_CHECK_TOKEN=synthetic-token\nIGNORED=$(throw)\n`);
  const config = await readConfig(ctx.configPath, {});
  assert.equal(config.firebase.authDomain, "voice-unit-only.example");
  assert.equal(config.appCheckToken, "synthetic-token");
  assert.deepEqual(config.secrets, ["synthetic-api-key", "synthetic-token"]);
  assert.equal(config.firebase.IGNORED, undefined);
  assert.equal((await readConfig(ctx.configPath, { MARRA_APP_CHECK_TOKEN: "env-token" })).appCheckToken, "env-token");
});

test("project refusal occurs before SDK initialization or any output write", async t => {
  const ctx = await context(t, "one");
  await writeFile(ctx.configPath, configText.replace("voice-unit-only", BLOCKED_PROJECT_ID));
  await assert.rejects(runP3(ctx.options, ctx.dependencies), /Refusing/);
  assert.equal(ctx.sdk.calls.length, 0);
  assert.deepEqual(await readdir(ctx.outputRoot), ["synthetic-config.txt"]);
});

test("every parsed config value is guarded, including unknown and optional keys", async t => {
  const ctx = await context(t, "one");
  for (const key of ["VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_STORAGE_BUCKET", "IGNORED"]) {
    await writeFile(ctx.configPath, `${configText}${key}=prefix-${BLOCKED_PROJECT_ID}.example\n`);
    await assert.rejects(runP3(ctx.options, ctx.dependencies), /Refusing/);
  }
  assert.equal(ctx.sdk.calls.length, 0);
});

test("config missing a required field fails before SDK initialization", async t => {
  const ctx = await context(t, "one");
  await writeFile(ctx.configPath, "VITE_FIREBASE_PROJECT_ID=voice-unit-only\n");
  await assert.rejects(runP3(ctx.options, ctx.dependencies), /Missing VITE_FIREBASE_API_KEY/);
  assert.equal(ctx.sdk.calls.length, 0);
});

test("one makes one mocked call, saves WAV, and reports parsed format and duration", async t => {
  const ctx = await context(t, "one");
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 1);
  assert.equal(result.record.mimeType, "audio/wav");
  assert.equal(result.record.format.sampleRate, 24_000);
  assert.equal(result.record.pcmBytes, 8);
  assert.equal(result.record.durationSeconds, 8 / 48_000);
  assert.deepEqual(await readFile(join(ctx.output, result.record.wavFile)), wave());
  assert.equal(ctx.sdk.calls.filter(value => value[0] === "generateContent").length, 1);
  assert.equal(ctx.sdk.calls.at(-1)[0], "deleteApp");
  assert.equal(ctx.waits.length, 0);
});

test("probe runs 20 mocked calls sequentially without any sleep", async t => {
  const ctx = await context(t, "probe");
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 20);
  assert.equal(ctx.sdk.calls.filter(value => value[0] === "generateContent").length, 20);
  assert.equal(ctx.waits.length, 0);
  const file = (await readdir(ctx.output)).find(name => name.startsWith("probe-"));
  const report = JSON.parse(await readFile(join(ctx.output, file), "utf8"));
  assert.equal(report.requests.length, 20);
  assert.equal(report.requests[19].call, 20);
});

test("probe stops at its first 429 and stores full SDK errors without secrets", async t => {
  let count = 0;
  const sdk = sdkMock(async () => {
    if (++count === 3) throw Object.assign(new Error("synthetic-api-key exceeded a limit"), { code: "fetch-error", customErrorData: { status: 429, statusText: "Too Many Requests", errorDetails: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "9s" }] } });
    return response();
  });
  const ctx = await context(t, "probe", { dependencies: { sdk } });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.calls, 3);
  assert.equal(result.report.calls[2].status, 429);
  assert.equal(result.report.calls[2].error.code, "fetch-error");
  assert.equal(result.report.calls[2].error.retryDelayMs, 9000);
  assert.deepEqual(result.report.calls[2].error.customErrorData.errorDetails[0].retryDelay, "9s");
  assert.ok(!JSON.stringify(ctx.logs).includes("synthetic-api-key"));
  const file = (await readdir(ctx.output)).find(name => name.startsWith("probe-"));
  assert.ok(!(await readFile(join(ctx.output, file), "utf8")).includes("synthetic-api-key"));
});

test("probe records non-429 failures and continues until 20", async t => {
  const sdk = sdkMock(async () => { throw Object.assign(new Error("Denied"), { code: "fetch-error", customErrorData: { status: 403 } }); });
  const ctx = await context(t, "probe", { dependencies: { sdk } });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.calls, 20);
  assert.equal(result.report.calls.every(record => record.status === 403), true);
});

test("SDK initialization failures are recorded with secrets redacted", async t => {
  const sdk = sdkMock();
  sdk.initializeApp = () => { throw Object.assign(new Error("synthetic-api-key cannot initialize"), { code: "app/invalid-options" }); };
  const ctx = await context(t, "one", { dependencies: { sdk } });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, false);
  assert.equal(result.record.error.code, "app/invalid-options");
  assert.equal(result.record.error.message, "[redacted] cannot initialize");
  assert.ok(!JSON.stringify(ctx.logs).includes("synthetic-api-key"));
});

test("SDK cleanup failures cannot expose configured secrets", async t => {
  const sdk = sdkMock();
  sdk.deleteApp = async () => { throw new Error("synthetic-api-key cleanup failed"); };
  const ctx = await context(t, "one", { dependencies: { sdk } });
  await assert.rejects(runP3(ctx.options, ctx.dependencies), error => error.message === "[redacted] cleanup failed");
  assert.ok(!JSON.stringify(ctx.logs).includes("synthetic-api-key"));
});

test("top-level errors redact configured API keys, tokens and additional secret fields", async t => {
  const ctx = await context(t, "one");
  await writeFile(ctx.configPath, `${configText}MARRA_APP_CHECK_TOKEN=synthetic-token\nOTHER_SECRET=synthetic-secondary-secret\n`);
  ctx.sdk.deleteApp = async () => { throw new Error("synthetic-api-key synthetic-token synthetic-secondary-secret"); };
  const errors = [];
  const status = await main(["--config", ctx.configPath, "--mode", "one", "--i-understand-this-is-live"], { ...ctx.dependencies, error: value => errors.push(value) });
  assert.equal(status, 1);
  assert.deepEqual(errors, ["[redacted] [redacted] [redacted]"]);
});

test("20 synthetic joined amounts exist for each language with explicit language codes", () => {
  const specs = clipSpecs(numbers.spellAmount);
  assert.equal(specs.length, 120);
  for (const language of Object.keys(LANGUAGES)) {
    const clips = specs.filter(clip => clip.lang === language);
    assert.equal(clips.length, 20);
    assert.equal(clips.every(clip => clip.languageCode === language && clip.text.includes(clip.amountWords)), true);
    assert.equal(new Set(clips.map(clip => clip.minorUnits)).size, 20);
    assert.equal(clips.at(-1).minorUnits, "99999999999999");
  }
});

test("clips saves full WAV, headerless PCM and approval sheets; resume avoids calls", async t => {
  const ctx = await context(t, "clips");
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 20);
  const manifest = JSON.parse(await readFile(join(ctx.output, "clips.json"), "utf8"));
  assert.equal(Object.keys(manifest.completed).length, 20);
  assert.deepEqual(await readFile(join(ctx.output, "en-01.wav")), wave());
  assert.deepEqual(await readFile(join(ctx.output, "en-01.pcm")), Buffer.from([0, 0, 1, 0, 255, 127, 0, 128]));
  const page = await readFile(join(ctx.output, "review-en.html"), "utf8");
  assert.equal((page.match(/<audio /g) ?? []).length, 20);
  assert.equal((page.match(/value="approve"/g) ?? []).length, 20);
  assert.equal((page.match(/value="reject"/g) ?? []).length, 20);
  assert.match(page, /Save review JSON/);
  const noCallSdk = sdkMock(() => { throw new Error("Resume must not generate completed clips"); });
  const resumed = await runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: noCallSdk });
  assert.equal(resumed.calls, 0);
  assert.equal(noCallSdk.calls.length, 0);
  await assert.rejects(runP3(ctx.options, ctx.dependencies), /already exists/);
});

test("resume refuses to spend on tampered or missing audio without explicit retry-failed", async t => {
  const ctx = await context(t, "clips");
  await runP3(ctx.options, ctx.dependencies);
  await writeFile(join(ctx.output, "en-01.pcm"), Buffer.alloc(8));
  await rm(join(ctx.output, "en-02.wav"));
  const sdk = sdkMock();
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk }), /retry-failed/);
  assert.equal(sdk.calls.length, 0);
  await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk });
  assert.equal(sdk.calls.filter(value => value[0] === "generateContent").length, 2);
});

test("resume rejects a changed voice, project, number rules or corrupt manifest before calling SDK", async t => {
  const ctx = await context(t, "clips");
  await runP3(ctx.options, ctx.dependencies);
  const sdk = sdkMock();
  for (const changed of [{ voice: "Puck" }]) {
    await assert.rejects(runP3({ ...ctx.options, resume: true, ...changed }, { ...ctx.dependencies, sdk }), /Resume manifest differs/);
  }
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk, numbers: { spellAmount: () => "changed" } }), /Resume manifest differs/);
  await writeFile(ctx.configPath, configText.replace("voice-unit-only", "different-unit-project"));
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk }), /Resume manifest differs/);
  await writeFile(ctx.configPath, configText);
  await writeFile(join(ctx.output, "clips.json"), "invalid JSON");
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk }), SyntaxError);
  assert.equal(sdk.calls.length, 0);
});

test("clips honors configured delay and persists observed retry cooldown through resume", async t => {
  let count = 0;
  const sdk = sdkMock(async () => {
    if (++count === 2) throw Object.assign(new Error("Rate limited"), { code: "fetch-error", customErrorData: { status: 429, errorDetails: [{ retryDelay: "3s" }] } });
    return response();
  });
  const ctx = await context(t, "clips", { args: ["--delay-ms", "250"], dependencies: { sdk } });
  const first = await runP3(ctx.options, ctx.dependencies);
  assert.equal(first.stoppedAt, "en-02");
  assert.deepEqual(ctx.waits, [250]);
  const stored = JSON.parse(await readFile(join(ctx.output, "clips.json"), "utf8"));
  assert.equal(stored.nextAllowedAt - stored.lastFinishedAt, 3000);
  const resumedSdk = sdkMock();
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: resumedSdk }), /retry-failed/);
  assert.equal(resumedSdk.calls.length, 0);
  await runP3({ ...ctx.options, resume: true, retryFailed: true, delayMs: 100 }, { ...ctx.dependencies, sdk: resumedSdk });
  assert.equal(ctx.waits[1], 3000);
  assert.equal(resumedSdk.calls.filter(value => value[0] === "generateContent").length, 19);
});

test("clips retry-failed skips the completed HTTP 200 bin and retries only the failed prior take", async t => {
  const ctx = await context(t, "clips");
  const wire = JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/wav", data: wave().toString("base64") } }] } }] });
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => ++calls === 2
    ? new Response('{"error":{"message":"Rate limited"}}', { status: 429 })
    : new Response(wire, { status: 200 });
  t.after(() => { globalThis.fetch = original; });
  const sdk = sdkMock(async () => {
    const reply = await fetch("https://never-network.invalid");
    const body = await reply.json();
    if (!reply.ok) throw Object.assign(new Error(body.error.message), { customErrorData: { status: reply.status } });
    return response();
  });
  const first = await runP3(ctx.options, { ...ctx.dependencies, sdk });
  assert.equal(first.stoppedAt, "en-02");
  const before = JSON.parse(await readFile(join(ctx.output, "clips.json"), "utf8"));
  const rawPath = resolve(ctx.output, before.requests[0].rawResponseFile);
  assert.deepEqual(await readFile(rawPath), Buffer.from(wire));
  const resumed = await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk });
  assert.equal(resumed.calls, 19);
  const after = JSON.parse(await readFile(join(ctx.output, "clips.json"), "utf8"));
  const newRequests = after.requests.slice(before.requests.length);
  assert.deepEqual(newRequests.filter(request => before.requests.some(prior => prior.takeId === request.takeId)).map(request => request.takeId), ["en-02"]);
  assert.equal(after.requests.filter(request => request.takeId === "en-01").length, 1);
  assert.equal(Object.keys(after.completed).length, 20);
  assert.deepEqual(await readFile(rawPath), Buffer.from(wire));
});

test("a failed recovery unlocks retry-failed only for those exact bin bytes and preserves the evidence", async t => {
  const ctx = await recoveryContext(t);
  const broken = Buffer.from('{"candidates": truncated');
  await writeFile(ctx.rawPath, broken);
  await assert.rejects(runP3(ctx.recover, ctx.dependencies), /JSON/);
  await writeFile(ctx.rawPath, ctx.wire);
  await assert.rejects(runP3({ ...ctx.options, resume: true, retryFailed: true }, ctx.dependencies), /--mode recover/);
  await writeFile(ctx.rawPath, broken);
  await assert.rejects(runP3({ ...ctx.options, resume: true }, ctx.dependencies), /--retry-failed/);
  const captured = savedResponseSdk(t, ctx.wav);
  const retried = await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: captured.sdk });
  assert.equal(retried.calls, 1);
  assert.deepEqual(await readFile(ctx.rawPath), broken);
  const manifest = JSON.parse(await readFile(ctx.manifestPath, "utf8"));
  assert.equal(manifest.requests.length, 2);
  assert.equal(manifest.requests[0].recoveryFailures.length, 1);
  assert.equal(manifest.requests[1].outcome, "ok");
  assert.notEqual(manifest.requests[0].rawResponseFile, manifest.requests[1].rawResponseFile);
});

test("accept-raw-loss requires explicit resume and retry-failed", () => {
  const args = ["--config", "fixture.txt", "--mode", "batch", "--i-understand-this-is-live", "--accept-raw-loss"];
  assert.throws(() => parseOptions(args), /--accept-raw-loss requires --resume --retry-failed/);
  assert.throws(() => parseOptions([...args, "--resume"]), /--accept-raw-loss requires --resume --retry-failed/);
  assert.equal(parseOptions([...args, "--resume", "--retry-failed"]).acceptRawLoss, true);
});

for (const code of ["EPERM", "EBUSY"]) test(`raw bin retries transient ${code} from the same in-memory response`, async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"] });
  const captured = savedResponseSdk(t);
  let writes = 0;
  const result = await runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk, writeRaw: async (path, bytes) => {
    assert.deepEqual(bytes, captured.wire);
    if (++writes < 3) throw Object.assign(new Error(`transient ${code}`), { code });
    await writeAtomic(path, bytes);
  } });
  assert.equal(result.ok, true);
  assert.equal(result.calls, 1);
  assert.equal(writes, 3);
  assert.deepEqual(ctx.waits, [25, 50]);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.requests[0].status, 200);
  assert.equal(manifest.requests[0].rawNotPersisted, false);
  assert.deepEqual(await readFile(resolve(ctx.output, manifest.requests[0].rawResponseFile)), captured.wire);
});

test("exhausted raw bin writes preserve parsed audio and require operator acceptance before spending again", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"] });
  let parsed = 0, writes = 0;
  const captured = savedResponseSdk(t, wave(), async () => { parsed++; });
  const result = await runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk, writeRaw: async () => {
    writes++;
    throw Object.assign(new Error("synthetic-api-key file sync busy"), { code: "EBUSY" });
  } });
  assert.equal(result.ok, true);
  assert.equal(result.calls, 1);
  assert.equal(parsed, 1);
  assert.equal(writes, 5);
  const manifestPath = join(ctx.output, "batch.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const request = manifest.requests[0];
  assert.equal(request.status, 200);
  assert.equal(request.outcome, "ok");
  assert.equal(request.rawNotPersisted, true);
  assert.equal(request.rawPersistenceError.code, "EBUSY");
  assert.ok(!JSON.stringify(manifest).includes("synthetic-api-key"));
  assert.deepEqual(await readFile(join(ctx.output, "batch-fr.wav")), wave());
  const metadata = JSON.parse(await readFile(resolve(ctx.output, request.rawMetadataFile), "utf8"));
  assert.equal(metadata.rawNotPersisted, true);
  const noSpend = sdkMock();
  assert.equal((await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSpend })).calls, 0);
  await writeFile(join(ctx.output, "batch-fr.pcm"), Buffer.alloc(8));
  await assert.rejects(runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSpend }), /raw.*not persisted.*--accept-raw-loss/i);
  assert.equal(noSpend.calls.length, 0);
  const retried = await runP3({ ...ctx.options, resume: true, retryFailed: true, acceptRawLoss: true }, { ...ctx.dependencies, sdk: captured.sdk });
  assert.equal(retried.calls, 1);
});

test("raw loss is journaled even when the in-memory HTTP 200 fails audio validation", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"] });
  let parsed = false;
  const captured = savedResponseSdk(t, Buffer.from("invalid WAV"), async () => { parsed = true; });
  await assert.rejects(runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk, writeRaw: async () => {
    throw Object.assign(new Error("raw storage denied"), { code: "EACCES" });
  } }), /RIFF/);
  assert.equal(parsed, true);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.requests[0].rawNotPersisted, true);
  assert.equal(manifest.requests[0].status, 200);
  assert.equal(manifest.requests[0].outcome, "error");
  await assert.rejects(runP3({ ...ctx.options, resume: true, retryFailed: true }, ctx.dependencies), /--accept-raw-loss/);
});

test("a raw metadata write failure cannot interrupt parsing after raw bin persistence fails", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"] });
  let parsed = false;
  const captured = savedResponseSdk(t, wave(), async () => { parsed = true; });
  const result = await runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk,
    writeRaw: async () => { throw Object.assign(new Error("raw bin denied"), { code: "EACCES" }); },
    writeAtomic: async (path, value) => {
      if (path.includes(join("raw", ctx.options.model))) throw Object.assign(new Error("raw metadata busy"), { code: "EBUSY" });
      await writeAtomic(path, value);
    },
  });
  assert.equal(parsed, true);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 1);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.requests[0].rawNotPersisted, true);
  assert.equal(manifest.requests[0].rawMetadataError.code, "EBUSY");
  assert.equal(manifest.requests[0].outcome, "ok");
  assert.deepEqual(await readFile(join(ctx.output, "batch-fr.wav")), wave());
});

test("raw bin appears only after a complete temp write, sync and close", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"] });
  const captured = savedResponseSdk(t);
  const originalOpen = fs.open;
  const originalRename = fs.rename;
  let synced = false, closed = false, renamed = false;
  t.mock.method(fs, "open", async (path, ...args) => {
    const handle = await originalOpen(path, ...args);
    if (!String(path).includes(join("raw", ctx.options.model)) || !/\.bin(?:\.tmp)?$/.test(String(path))) return handle;
    assert.ok(String(path).endsWith(".bin.tmp"));
    const destination = String(path).slice(0, -4);
    return {
      writeFile: async bytes => {
        const half = Math.floor(bytes.length / 2);
        await handle.writeFile(bytes.subarray(0, half));
        await assert.rejects(readFile(destination), { code: "ENOENT" });
        await handle.writeFile(bytes.subarray(half));
      },
      sync: async () => { await handle.sync(); synced = true; },
      close: async () => { await handle.close(); closed = true; },
    };
  });
  t.mock.method(fs, "rename", async (from, to) => {
    if (String(to).endsWith(".bin")) {
      assert.equal(from, `${to}.tmp`);
      assert.equal(synced, true);
      assert.equal(closed, true);
      assert.deepEqual(await readFile(from), captured.wire);
      renamed = true;
    }
    return originalRename(from, to);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const result = await runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk });
  assert.equal(result.ok, true);
  assert.equal(renamed, true);
  assert.ok(!(await readdir(join(ctx.outputRoot, "raw", ctx.options.model))).some(name => name.endsWith(".tmp")));
});

test("atomic raw persistence syncs the parent directory on POSIX", async t => {
  const ctx = await context(t, "one");
  const path = join(ctx.outputRoot, "fixture.bin");
  const originalOpen = fs.open;
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  const events = [];
  t.mock.method(fs, "open", async (file, ...args) => {
    if (file === ctx.outputRoot) return { sync: async () => { events.push("directory sync"); }, close: async () => { events.push("directory close"); } };
    return originalOpen(file, ...args);
  });
  Object.defineProperty(process, "platform", { ...platform, value: "linux" });
  syncBuiltinESMExports();
  t.after(() => { Object.defineProperty(process, "platform", platform); t.mock.restoreAll(); syncBuiltinESMExports(); });
  await writeAtomic(path, Buffer.from("complete raw response"));
  assert.deepEqual(events, ["directory sync", "directory close"]);
  assert.equal(await readFile(path, "utf8"), "complete raw response");
});

test("review HTML escapes transcript and metadata and labels pending clips honestly", () => {
  const manifest = { model: '<img src=x onerror="bad()">', voice: "Kore", updatedAt: "unit time", specs: [{ id: "en-01", lang: "en", profile: "USD_DOT", minorUnits: "100", text: "</script><b>unsafe</b>", amountWords: "one dollar" }], completed: {} };
  const page = reviewHtml(manifest, "en");
  assert.ok(!page.includes("<img src=x"));
  assert.ok(!page.includes("</script><b>unsafe"));
  assert.match(page, /Clip has not been generated/);
  assert.match(page, /does not isolate the amount/);
  assert.match(page, /\\u003c\/script>/);
});

test("compiled engine, all six SDK language configurations and 120 saved clip pairs agree offline", async t => {
  const engine = await import("../../engine/ts/dist/index.js");
  const ctx = await context(t, "clips", { dependencies: { numbers: engine } });
  const result = await runP3({ ...ctx.options, languages: Object.keys(LANGUAGES) }, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 120);
  const modelCalls = ctx.sdk.calls.filter(value => value[0] === "getGenerativeModel");
  assert.deepEqual(modelCalls.map(value => value[2].generationConfig.speechConfig.languageCode), Object.keys(LANGUAGES));
  const manifest = JSON.parse(await readFile(join(ctx.output, "clips.json"), "utf8"));
  for (const language of Object.keys(LANGUAGES)) {
    assert.equal(manifest.requests.filter(request => request.language === language).length, 20);
    const page = await readFile(join(ctx.output, `review-${language}.html`), "utf8");
    assert.equal((page.match(/<audio /g) ?? []).length, 20);
  }
  assert.equal(manifest.requests.every(request => !/[\p{Nd}]/u.test(request.text)), true);
  assert.equal((await readdir(ctx.output)).filter(name => name.endsWith(".wav")).length, 120);
  assert.equal((await readdir(ctx.output)).filter(name => name.endsWith(".pcm")).length, 120);
});

test("batch text uses native spelled numbering, the carrier and nineteen documented pause cues", async () => {
  const engine = await import("../../engine/ts/dist/index.js");
  const takes = batchSpecs(engine.spellAmount, engine.spell);
  assert.equal(takes.length, 6);
  for (const take of takes) {
    assert.equal(take.entries.length, 20);
    assert.equal((take.text.match(/<long pause>/g) ?? []).length, 19);
    assert.equal(take.style, BATCH_STYLE);
    assert.ok(!/[\p{Nd}]/u.test(take.text));
    for (const [index, entry] of take.entries.entries()) {
      assert.ok(entry.text.startsWith(engine.spell(take.lang, index + 1)));
      assert.ok(entry.text.includes(clipSpecs(engine.spellAmount).find(clip => clip.id === entry.clipId).text));
    }
    assert.equal(take.inputSize.utf8Bytes, Buffer.byteLength(take.text));
    assert.equal(take.inputSize.codePoints, [...take.text].length);
    assert.ok(take.inputSize.requestUtf8Bytes > take.inputSize.utf8Bytes);
    assert.ok(take.inputSize.tokenUpperBound < 8192);
  }
});

test("batch generates all six languages in six offline calls and saves whole takes plus twenty segments", async t => {
  const engine = await import("../../engine/ts/dist/index.js");
  const sdk = sdkMock(async parts => response(batchWave(20, parts[0].text.split("\n<long pause>\n"))));
  const ctx = await context(t, "batch", { dependencies: { sdk, numbers: engine } });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 6);
  assert.equal(sdk.calls.filter(call => call[0] === "generateContent").length, 6);
  assert.deepEqual(ctx.waits, [21_000, 21_000, 21_000, 21_000, 21_000]);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.requests.length, 6);
  for (const lang of Object.keys(LANGUAGES)) {
    const record = manifest.completed[`batch-${lang}`];
    assert.equal(record.review, "segments (aligned)");
    assert.equal(record.segmentCount, 20);
    assert.equal(record.segments.length, 20);
    const wav = batchWave(20, manifest.takes.find(take => take.lang === lang).entries.map(entry => entry.text));
    assert.deepEqual(await readFile(join(ctx.output, record.wavFile)), wav);
    assert.deepEqual(await readFile(join(ctx.output, record.pcmFile)), parseWav(wav).pcm);
    for (const segment of record.segments) {
      assert.deepEqual(parseWav(await readFile(join(ctx.output, segment.wavFile))).pcm, await readFile(join(ctx.output, segment.pcmFile)));
    }
  }
  const sdkNoSpend = sdkMock();
  const resumed = await runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: sdkNoSpend });
  assert.equal(resumed.calls, 0);
  assert.equal(sdkNoSpend.calls.length, 0);
});

test("a batch split with any count other than twenty preserves the whole take for review", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.completed["batch-en"].review, "review whole");
  assert.equal(manifest.completed["batch-en"].segmentCount, 1);
  assert.deepEqual(manifest.completed["batch-en"].segments, []);
  assert.deepEqual(await readFile(join(ctx.output, "batch-en.wav")), wave());
  assert.ok(!(await readdir(ctx.output)).includes("en-01.wav"));
});

test("batch rejects oversized requests before initializing the SDK", async t => {
  const ctx = await context(t, "batch", { dependencies: { numbers: { ...numbers, spellAmount: () => "word ".repeat(100) } } });
  await assert.rejects(runP3(ctx.options, ctx.dependencies), /conservative input budget/);
  assert.equal(ctx.sdk.calls.length, 0);
  assert.deepEqual(await readdir(ctx.output), []);
});

test("batch enforces its conservative rolling ten-thousand-token budget", async t => {
  const ctx = await context(t, "batch", { args: ["--delay-ms", "0"], dependencies: { numbers: { ...numbers, spellAmount: () => "a".repeat(100) } } });
  await runP3(ctx.options, ctx.dependencies);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.ok(ctx.waits.length > 0);
  for (const request of manifest.requests) {
    const start = Date.parse(request.startedAt);
    const rolling = manifest.requests.filter(row => Date.parse(row.startedAt) <= start && Date.parse(row.startedAt) > start - 60_000);
    assert.ok(rolling.reduce((sum, row) => sum + row.inputSize.tokenUpperBound, 0) <= 10_000);
  }
});

test("batch honors retry-after once, then stops on a second 429 without automatic resume spending", async t => {
  const sdk = sdkMock(async () => { throw Object.assign(new Error("Rate limited"), { customErrorData: { status: 429, errorDetails: [{ retryDelay: "42s" }] } }); });
  const ctx = await context(t, "batch", { args: ["--lang", "en"], dependencies: { sdk } });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, false);
  assert.equal(result.calls, 2);
  assert.equal(result.stoppedAt, "batch-en");
  assert.deepEqual(ctx.waits, [30_000, 12_000]);
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.requests.length, 2);
  assert.equal(manifest.requests.every(request => request.status === 429 && request.outcome === "error"), true);
  const noSpend = sdkMock();
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: noSpend }), /retry-failed/);
  assert.equal(noSpend.calls.length, 0);
  const resumed = await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSpend });
  assert.equal(resumed.calls, 1);
  assert.deepEqual(ctx.waits, [30_000, 12_000, 30_000, 12_000]);
});

test("batch recovers after its single 429 retry succeeds", async t => {
  let calls = 0;
  const sdk = sdkMock(async () => {
    if (++calls === 1) throw Object.assign(new Error("Rate limited"), { customErrorData: { status: 429, errorDetails: [{ retryDelay: "42s" }] } });
    return response();
  });
  const ctx = await context(t, "batch", { args: ["--lang", "en"], dependencies: { sdk } });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 2);
  assert.equal(result.reason, "rate-limited");
  assert.deepEqual(ctx.waits, [30_000, 12_000]);
});

test("after any 429 batch stops after its one retry, then plain resume continues later languages", async t => {
  let calls = 0;
  const sdk = sdkMock(async () => {
    if (++calls === 1) throw Object.assign(new Error("Rate limited"), { customErrorData: { status: 429, errorDetails: [{ retryDelay: "42s" }] } });
    return response();
  });
  const ctx = await context(t, "batch", { dependencies: { sdk } });
  const first = await runP3(ctx.options, ctx.dependencies);
  assert.deepEqual(first, { ok: false, calls: 2, stoppedAt: "batch-en", reason: "rate-limited" });
  const stored = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.deepEqual(Object.keys(stored.completed), ["batch-en"]);
  assert.equal(sdk.calls.filter(call => call[0] === "generateContent").length, 2);
  const nextSdk = sdkMock();
  const resumed = await runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: nextSdk });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.calls, 5);
  assert.deepEqual(nextSdk.calls.filter(call => call[0] === "getGenerativeModel").map(call => call[2].generationConfig.speechConfig.languageCode), ["fr", "sw", "hi", "ha", "ny"]);
});

test("batch models retain separate manifests and audio while sharing the output lock", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  await runP3(ctx.options, ctx.dependencies);
  const lite = { ...ctx.options, model: "gemini-3.8-flash-lite-tts" };
  const otherSdk = sdkMock(async () => response(batchWave()));
  const other = await runP3(lite, { ...ctx.dependencies, sdk: otherSdk });
  assert.equal(other.calls, 1);
  const liteOutput = join(ctx.outputRoot, lite.model, "batch");
  const first = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  const second = JSON.parse(await readFile(join(liteOutput, "batch.json"), "utf8"));
  assert.equal(first.model, ctx.options.model);
  assert.equal(second.model, lite.model);
  assert.notEqual(first.completed["batch-en"].wavSha256, second.completed["batch-en"].wavSha256);
  const noSpend = sdkMock();
  for (const options of [ctx.options, lite]) {
    const resumed = await runP3({ ...options, resume: true }, { ...ctx.dependencies, sdk: noSpend });
    assert.equal(resumed.calls, 0);
  }
  assert.equal(noSpend.calls.length, 0);
});

test("clips and batch preserve each other's paid artifacts and resume without calls", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  const clips = { ...ctx.options, mode: "clips", delayMs: 0 };
  await runP3(clips, ctx.dependencies);
  const batchSdk = sdkMock(async () => response(batchWave()));
  await runP3(ctx.options, { ...ctx.dependencies, sdk: batchSdk });
  const clipsOutput = join(ctx.outputRoot, ctx.options.model, "clips");
  assert.deepEqual(await readFile(join(clipsOutput, "en-01.wav")), wave());
  assert.notDeepEqual(await readFile(join(ctx.output, "en-01.wav")), wave());
  const noSpend = sdkMock();
  for (const options of [clips, ctx.options]) assert.equal((await runP3({ ...options, resume: true }, { ...ctx.dependencies, sdk: noSpend })).calls, 0);
  assert.equal(noSpend.calls.length, 0);
});

test("legacy root manifests are never ignored when beginning a model-scoped set", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  await writeFile(join(ctx.outputRoot, "batch.json"), '{"version":1}');
  await assert.rejects(runP3(ctx.options, ctx.dependencies), /legacy manifest/);
  assert.equal(ctx.sdk.calls.length, 0);
});

test("HTTP 200 validation and SDK parsing failures retain exact raw response bytes before rethrow", async t => {
  for (const kind of ["invalid-wav", "invalid-json"]) await t.test(kind, async t => {
    const wire = Buffer.from(kind === "invalid-json" ? '{"candidates": invalid JSON' : JSON.stringify({ fixture: "unusable audio body" }));
    const original = globalThis.fetch;
    globalThis.fetch = async () => new Response(wire, { status: 200, headers: { "content-type": "application/json", authorization: "synthetic-api-key" } });
    t.after(() => { globalThis.fetch = original; });
    const sdk = sdkMock(async () => {
      const reply = await fetch("https://never-network.invalid");
      await reply.json();
      return response(Buffer.from("invalid WAV"));
    });
    const ctx = await context(t, "batch", { args: ["--lang", "en"], dependencies: { sdk } });
    await assert.rejects(runP3(ctx.options, ctx.dependencies), /JSON|RIFF/);
    const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
    const record = manifest.requests[0];
    assert.equal(record.status, 200);
    assert.equal(record.outcome, "error");
    assert.deepEqual(await readFile(join(ctx.output, record.rawResponseFile)), wire);
    const metadata = JSON.parse(await readFile(join(ctx.output, record.rawMetadataFile), "utf8"));
    assert.equal(metadata.status, 200);
    assert.equal(metadata.rawBytes, wire.length);
    assert.equal(metadata.headers.authorization, "[redacted]");
    const noSpend = sdkMock();
    await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: noSpend }), /--mode recover/);
    assert.equal(noSpend.calls.length, 0);
    assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.lock"));
  });
});

test("all modes reserve a request atomically before entering the SDK", async t => {
  for (const mode of ["one", "probe", "clips", "batch"]) await t.test(mode, async t => {
    let observed = 0;
    const ctx = await context(t, mode, { args: mode === "batch" ? ["--lang", "en"] : [] });
    const sdk = sdkMock(async () => {
      const file = (await readdir(ctx.output)).find(name => name.endsWith(".json"));
      const manifest = JSON.parse(await readFile(join(ctx.output, file), "utf8"));
      assert.equal(manifest.requests.at(-1).outcome, "reserved");
      assert.equal(manifest.requests.length, ++observed);
      return response();
    });
    const result = await runP3(ctx.options, { ...ctx.dependencies, sdk });
    assert.equal(result.ok, true);
    assert.ok(observed > 0);
  });
});

test("an exclusive output lock prevents two concurrent modes from spending", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  let entered;
  const ready = new Promise(resolve => { entered = resolve; });
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  const sdk = sdkMock(async () => { entered(); await blocked; return response(); });
  const running = runP3(ctx.options, { ...ctx.dependencies, sdk });
  await ready;
  const otherSdk = sdkMock();
  try {
    const lock = JSON.parse(await readFile(join(ctx.outputRoot, ".p3.lock"), "utf8"));
    assert.equal(lock.pid, process.pid);
    assert.equal(lock.hostname, hostname());
    assert.equal(lock.platform, process.platform);
    assert.ok(Number.isFinite(Date.parse(lock.startedAt)));
    await assert.rejects(runP3({ ...ctx.options, mode: "one" }, { ...ctx.dependencies, sdk: otherSdk }), /locked/);
    assert.equal(otherSdk.calls.length, 0);
  } finally { release(); }
  await running;
  assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.lock"));
});

test("a malformed crash lock refuses spending and remains available for inspection", async t => {
  const ctx = await context(t, "one");
  await writeFile(join(ctx.output, ".p3.lock"), '{"pid":-1}');
  await assert.rejects(runP3(ctx.options, ctx.dependencies), /lock/i);
  assert.equal(ctx.sdk.calls.length, 0);
  assert.equal(await readFile(join(ctx.output, ".p3.lock"), "utf8"), '{"pid":-1}');
});

test("an audio-write failure never publishes completed metadata before audio", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  await mkdir(join(ctx.output, "batch-en.wav"), { recursive: true });
  await assert.rejects(runP3(ctx.options, ctx.dependencies));
  const manifest = JSON.parse(await readFile(join(ctx.output, "batch.json"), "utf8"));
  assert.equal(manifest.requests.length, 1);
  assert.equal(manifest.requests[0].outcome, "reserved");
  assert.equal(manifest.completed["batch-en"], undefined);
  const noSpend = sdkMock();
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: noSpend }), /retry-failed/);
  assert.equal(noSpend.calls.length, 0);
  await rm(join(ctx.output, "batch-en.wav"), { recursive: true });
  const resumed = await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSpend });
  assert.equal(resumed.calls, 1);
});

test("retry-failed refuses a saved HTTP 200 and prints its exact offline recovery command", async t => {
  const ctx = await recoveryContext(t);
  const before = await readFile(ctx.manifestPath, "utf8");
  await assert.rejects(runP3({ ...ctx.options, resume: true, retryFailed: true }, ctx.dependencies), error => {
    assert.ok(error.message.includes(`node voice/p3.mjs --mode recover --raw "${ctx.rawPath}"`));
    return true;
  });
  assert.equal(await readFile(ctx.manifestPath, "utf8"), before);
  assert.equal(ctx.noSdk.calls.length, 0);
});

test("a second recovery preserves the original error after a partial first recovery", async t => {
  const ctx = await recoveryContext(t);
  const originalError = JSON.parse(await readFile(ctx.manifestPath, "utf8")).requests[0].error;
  const blockedPath = join(ctx.output, "batch-fr.pcm");
  await mkdir(blockedPath);
  await assert.rejects(runP3(ctx.recover, ctx.dependencies));
  await rm(blockedPath, { recursive: true });
  await runP3(ctx.recover, ctx.dependencies);
  const manifest = JSON.parse(await readFile(ctx.manifestPath, "utf8"));
  assert.deepEqual(manifest.requests[0].recovery.originalError, originalError);
  assert.equal(ctx.noSdk.calls.length, 0);
});

test("a dead pid lock is reported and safely taken over", async t => {
  const ctx = await context(t, "one");
  const child = spawnSync(process.execPath, ["-e", ""], { windowsHide: true });
  assert.equal(child.status, 0);
  assert.throws(() => process.kill(child.pid, 0), { code: "ESRCH" });
  await writeFile(join(ctx.outputRoot, ".p3.lock"), JSON.stringify({ pid: child.pid, hostname: hostname(), platform: process.platform, startedAt: "2000-01-01T00:00:00.000Z" }));
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.ok(ctx.logs.some(value => typeof value === "string" && value.includes(String(child.pid)) && /stale/i.test(value)));
  assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.lock"));
});

test("lock unlink still runs when the handle close throws", async t => {
  const ctx = await context(t, "one");
  const openLock = async (...args) => {
    const handle = await open(...args);
    return { writeFile: (...values) => handle.writeFile(...values), sync: () => handle.sync(), close: async () => {
      await handle.close();
      throw new Error("injected lock close failure");
    } };
  };
  await assert.rejects(runP3(ctx.options, { ...ctx.dependencies, openLock }), /injected lock close failure/);
  assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.lock"));
});

for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) test(`${signal} releases the lock and exits with ${code}`, async t => {
  const ctx = await context(t, "one");
  const runtime = new EventEmitter();
  runtime.pid = process.pid;
  runtime.kill = process.kill.bind(process);
  let exited;
  const exit = new Promise(resolve => { exited = resolve; });
  runtime.exit = exited;
  let entered, release;
  const ready = new Promise(resolve => { entered = resolve; });
  const blocked = new Promise(resolve => { release = resolve; });
  const sdk = sdkMock(async () => { entered(); await blocked; return response(); });
  const running = runP3(ctx.options, { ...ctx.dependencies, process: runtime, sdk });
  try {
    await ready;
    runtime.emit(signal);
    assert.equal(await exit, code);
    assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.lock"));
  } finally { release(); }
  await running;
  assert.equal(runtime.listenerCount(signal), 0);
});

test("every HTTP 200 in all four live modes has raw bytes and metadata before SDK parsing, and recovers offline", async t => {
  for (const mode of ["one", "probe", "clips", "batch"]) await t.test(mode, async t => {
    const ctx = await context(t, mode, { args: mode === "batch" ? ["--lang", "en"] : [] });
    const journal = () => readdir(ctx.output).then(names => names.find(name => /^(one|probe|clips|batch).*\.json$/.test(name)));
    const captured = savedResponseSdk(t, wave(), async () => {
      const manifest = JSON.parse(await readFile(join(ctx.output, await journal()), "utf8"));
      const request = manifest.requests.at(-1);
      assert.equal(request.outcome, "reserved");
      assert.equal(request.status, 200);
      assert.deepEqual(await readFile(resolve(ctx.output, request.rawResponseFile)), captured.wire);
      const metadata = JSON.parse(await readFile(resolve(ctx.output, request.rawMetadataFile), "utf8"));
      assert.equal(metadata.status, 200);
      assert.equal(metadata.headers.authorization, "[redacted]");
    });
    const result = await runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk });
    assert.equal(result.ok, true);
    const manifest = JSON.parse(await readFile(join(ctx.output, await journal()), "utf8"));
    for (const request of manifest.requests) assert.deepEqual(await readFile(resolve(ctx.output, request.rawResponseFile)), captured.wire);
    await rm(ctx.configPath);
    const noSdk = sdkMock(() => { throw new Error("Offline recovery initialized Firebase"); });
    const rawPath = resolve(ctx.output, manifest.requests.at(-1).rawResponseFile);
    const recovered = await runP3(parseOptions(["--mode", "recover", "--raw", rawPath]), { ...ctx.dependencies, numbers: {}, sdk: noSdk });
    assert.equal(recovered.ok, true);
    assert.equal(recovered.calls, 0);
    assert.equal(noSdk.calls.length, 0);
  });
});

test("every persistence boundary after saving a paid raw response survives an EPERM interruption without another call", async t => {
  const wav = batchWave();
  const steps = [];
  const baseline = await context(t, "batch", { args: ["--lang", "fr"] });
  const captured = savedResponseSdk(t, wav);
  let started = false;
  await runP3(baseline.options, { ...baseline.dependencies, sdk: captured.sdk, writeAtomic: async (path, value) => {
    if (!started && path.includes(`${join("raw", baseline.options.model)}`)) {
      started = true;
      steps.push("raw .bin before metadata");
    }
    await writeAtomic(path, value);
    if (started) steps.push(basename(path));
  } });
  assert.equal(steps.filter(step => step.endsWith(".wav")).length, 21);
  assert.equal(steps.filter(step => step.endsWith(".pcm")).length, 21);
  for (const [failureIndex, label] of steps.entries()) await t.test(`${failureIndex}: ${label}`, async t => {
    const ctx = await context(t, "batch", { args: ["--lang", "fr"] });
    const captured = savedResponseSdk(t, wav);
    let index = -1, active = false, crashed = false;
    const interrupt = () => {
      if (++index === failureIndex) crashed = true;
      if (crashed) throw Object.assign(new Error("injected EPERM interruption"), { code: "EPERM" });
    };
    await assert.rejects(runP3(ctx.options, { ...ctx.dependencies, sdk: captured.sdk, writeAtomic: async (path, value) => {
      if (crashed) throw Object.assign(new Error("injected EPERM interruption"), { code: "EPERM" });
      if (!active && path.includes(`${join("raw", ctx.options.model)}`)) { active = true; interrupt(); }
      await writeAtomic(path, value);
      if (active) interrupt();
    } }), /injected EPERM/);
    assert.equal(crashed, true);
    const path = join(ctx.output, "batch.json");
    const interrupted = JSON.parse(await readFile(path, "utf8"));
    assert.equal(interrupted.requests.length, 1);
    const rawPath = resolve(ctx.output, interrupted.requests[0].rawResponseFile);
    assert.deepEqual(await readFile(rawPath), captured.wire);
    const noSdk = sdkMock(() => { throw new Error("Recovery must not spend again"); });
    if (interrupted.completed["batch-fr"]) {
      assert.equal((await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSdk })).calls, 0);
    } else {
      await assert.rejects(runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSdk }), /--mode recover/);
    }
    const result = await runP3(parseOptions(["--mode", "recover", "--raw", rawPath]), { ...ctx.dependencies, numbers: {}, sdk: noSdk });
    assert.equal(result.ok, true);
    assert.equal(result.calls, 0);
    assert.equal(noSdk.calls.length, 0);
    const recovered = JSON.parse(await readFile(path, "utf8"));
    assert.equal(recovered.requests.length, 1);
    assert.equal(recovered.requests[0].outcome, "ok");
    assert.equal(recovered.completed["batch-fr"].segments.length, 20);
    assert.deepEqual(await readFile(join(ctx.output, "batch-fr.wav")), wav);
    for (const artifact of [recovered.completed["batch-fr"], ...recovered.completed["batch-fr"].segments]) {
      assert.deepEqual(parseWav(await readFile(join(ctx.output, artifact.wavFile))).pcm, await readFile(join(ctx.output, artifact.pcmFile)));
    }
    assert.match(await readFile(join(ctx.output, "review-fr.html"), "utf8"), /segments \(aligned\)/);
  });
});

test("resplit CLI and main rebuild segments and review sheets offline without changing requests or whole audio", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"], dependencies: { sdk: sdkMock(async () => response(batchWave())) } });
  await runP3(ctx.options, ctx.dependencies);
  const path = join(ctx.output, "batch.json");
  const before = JSON.parse(await readFile(path, "utf8"));
  await rm(join(ctx.output, "fr-01.wav"));
  await rm(join(ctx.output, "review-fr.html"));
  await rm(ctx.configPath);
  const noSdk = sdkMock(() => { throw new Error("Resplit must not initialize Firebase"); });
  const errors = [];
  const wholeFiles = new Set([join(ctx.output, "batch-fr.wav"), join(ctx.output, "batch-fr.pcm")]);
  const status = await main(["--mode", "resplit", "--lang", "fr"], { ...ctx.dependencies, sdk: noSdk, numbers: {}, error: error => errors.push(error), writeAtomic: async (path, value) => {
    assert.ok(!wholeFiles.has(path), `Resplit rewrote whole audio: ${path}`);
    await writeAtomic(path, value);
  } });
  assert.equal(status, 0);
  assert.deepEqual(errors, []);
  assert.equal(noSdk.calls.length, 0);
  const after = JSON.parse(await readFile(path, "utf8"));
  assert.deepEqual(after.requests, before.requests);
  assert.equal(after.lastFinishedAt, before.lastFinishedAt);
  assert.equal(after.nextAllowedAt, before.nextAllowedAt);
  assert.equal(after.completed["batch-fr"].wavSha256, before.completed["batch-fr"].wavSha256);
  assert.equal(after.completed["batch-fr"].pcmSha256, before.completed["batch-fr"].pcmSha256);
  assert.equal(after.completed["batch-fr"].review, "segments (aligned)");
  assert.equal(after.completed["batch-fr"].segments.length, 20);
  assert.equal(after.completed["batch-fr"].splitter.metrics.checks.correlation, true);
  assert.match(await readFile(join(ctx.output, "review-fr.html"), "utf8"), /fr-01\.wav/);
  const options = parseOptions(["--mode", "resplit", "--lang", "fr,ha", "--model", "gemini-3.8-flash-lite-tts"]);
  assert.deepEqual(options.languages, ["fr", "ha"]);
  assert.equal(options.model, "gemini-3.8-flash-lite-tts");
});

test("resplit removes old segment files when a previously accepted take is rejected", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"], dependencies: { sdk: sdkMock(async () => response(batchWave())) } });
  await runP3(ctx.options, ctx.dependencies);
  const path = join(ctx.output, "batch.json");
  const before = JSON.parse(await readFile(path, "utf8"));
  assert.equal(before.completed["batch-fr"].segments.length, 20);
  before.takes.find(take => take.lang === "fr").entries.forEach(entry => { entry.text = "same length"; });
  await writeFile(path, JSON.stringify(before));
  const result = await runP3(parseOptions(["--mode", "resplit", "--lang", "fr"]), ctx.dependencies);
  assert.equal(result.results[0].review, "review whole");
  const after = JSON.parse(await readFile(path, "utf8"));
  assert.deepEqual(after.completed["batch-fr"].segments, []);
  assert.equal(after.lastFinishedAt, before.lastFinishedAt);
  assert.equal(after.nextAllowedAt, before.nextAllowedAt);
  for (const segment of before.completed["batch-fr"].segments) for (const file of [segment.wavFile, segment.pcmFile]) {
    await assert.rejects(readFile(join(ctx.output, file)), { code: "ENOENT" });
  }
  assert.deepEqual(await readFile(join(ctx.output, "batch-fr.wav")), batchWave());
});

test("resplit refuses orphan deletion paths outside the take's segment filenames", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "fr"], dependencies: { sdk: sdkMock(async () => response(batchWave())) } });
  await runP3(ctx.options, ctx.dependencies);
  const path = join(ctx.output, "batch.json");
  const manifest = JSON.parse(await readFile(path, "utf8"));
  manifest.takes.find(take => take.lang === "fr").entries.forEach(entry => { entry.text = "same length"; });
  manifest.completed["batch-fr"].segments[1].wavFile = ctx.configPath;
  await writeFile(path, JSON.stringify(manifest));
  const before = await readFile(path, "utf8");
  await assert.rejects(runP3(parseOptions(["--mode", "resplit", "--lang", "fr"]), ctx.dependencies), /segment.*path/i);
  assert.equal(await readFile(path, "utf8"), before);
  assert.equal(await readFile(ctx.configPath, "utf8"), configText);
  assert.ok((await readFile(join(ctx.output, "fr-01.wav"))).length > 0);
});

test("resplit refuses damaged whole audio before publishing a new manifest", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  await runP3(ctx.options, ctx.dependencies);
  const path = join(ctx.output, "batch.json");
  const before = await readFile(path, "utf8");
  await writeFile(join(ctx.output, "batch-en.pcm"), Buffer.alloc(8));
  const noSdk = sdkMock();
  await assert.rejects(runP3(parseOptions(["--mode", "resplit", "--lang", "en"]), { ...ctx.dependencies, sdk: noSdk }), /invalid whole-take/);
  assert.equal(await readFile(path, "utf8"), before);
  assert.equal(noSdk.calls.length, 0);
});

test("concurrent stale-lock reapers cannot both enter the SDK", { timeout: 15000 }, async t => {
  const ctx = await context(t, "one");
  const child = spawnSync(process.execPath, ["-e", ""], { windowsHide: true });
  assert.equal(child.status, 0);
  const owner = { pid: child.pid, hostname: hostname(), platform: process.platform, startedAt: "2000-01-01T00:00:00.000Z", token: "00000000-0000-4000-8000-000000000001" };
  await mkdir(join(ctx.outputRoot, ".p3.guard"));
  await writeFile(join(ctx.outputRoot, ".p3.guard", "owner.json"), JSON.stringify(owner));
  await writeFile(join(ctx.outputRoot, ".p3.lock"), JSON.stringify(owner));
  let entered, release;
  const ready = new Promise(resolve => { entered = resolve; });
  const blocked = new Promise(resolve => { release = resolve; });
  const sdk = sdkMock(async () => { entered(); await blocked; return response(); });
  const attempts = [0, 1].map(() => runP3(ctx.options, { ...ctx.dependencies, sdk }).then(result => ({ result }), error => ({ error })));
  try {
    await ready;
    const refused = await Promise.race(attempts);
    assert.match(refused.error?.message ?? "", /locked/);
    assert.equal(sdk.calls.filter(call => call[0] === "generateContent").length, 1);
  } finally { release(); }
  const settled = await Promise.all(attempts);
  assert.equal(settled.filter(outcome => outcome.result?.ok).length, 1);
  assert.equal((await readdir(ctx.outputRoot)).filter(name => name.startsWith(".p3-stale-")).length, 1);
  assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.guard"));
});

test("a real process crash leaves a dead guard that the next run can retire", { timeout: 15000 }, async t => {
  const ctx = await context(t, "one");
  const code = `import { runP3 } from './voice/p3.mjs'; import { sdkMock } from './voice/test/fixtures.mjs'; const timer=setInterval(()=>{},1000); await runP3({mode:'one',model:'gemini-3.8-flash-tts',voice:'Kore',languages:['en'],delayMs:0},{output:process.argv[1],config:{firebase:{projectId:'voice-unit-only'},secrets:[]},log:()=>{},sdk:sdkMock(async()=>{process.stdout.write('ready');await new Promise(()=>{});})});clearInterval(timer);`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", code, ctx.outputRoot], { cwd: fileURLToPath(new URL("../../", import.meta.url)), windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL"); });
  let stderr = "";
  child.stderr.on("data", data => { stderr += data; });
  const [data] = await Promise.race([once(child.stdout, "data"), once(child, "exit").then(([code]) => { throw new Error(`Crash fixture exited before readiness (${code}): ${stderr}`); })]);
  assert.equal(data.toString(), "ready");
  const exited = once(child, "exit");
  child.kill("SIGKILL");
  await exited;
  assert.throws(() => process.kill(child.pid, 0), { code: "ESRCH" });
  const result = await runP3(ctx.options, ctx.dependencies);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 1);
  assert.equal((await readdir(ctx.outputRoot)).filter(name => name.startsWith(".p3-stale-")).length, 1);
  assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.guard"));
});

test("an inaccessible lock pid is preserved without SDK initialization", async t => {
  const ctx = await context(t, "one");
  const contents = JSON.stringify({ pid: process.pid, hostname: hostname(), platform: process.platform, startedAt: "2000-01-01T00:00:00.000Z" });
  await writeFile(join(ctx.outputRoot, ".p3.lock"), contents);
  const runtime = { pid: process.pid, kill: () => { throw Object.assign(new Error("inaccessible pid"), { code: "EPERM" }); } };
  await assert.rejects(runP3(ctx.options, { ...ctx.dependencies, process: runtime }), /locked/);
  assert.equal(await readFile(join(ctx.outputRoot, ".p3.lock"), "utf8"), contents);
  assert.equal(ctx.sdk.calls.length, 0);
  assert.ok(!(await readdir(ctx.outputRoot)).includes(".p3.guard"));
});

test("recovering separate probe journals preserves both paid artifact sets", async t => {
  const ctx = await context(t, "probe");
  const first = savedResponseSdk(t);
  await runP3(ctx.options, { ...ctx.dependencies, sdk: first.sdk });
  const firstJournal = (await readdir(ctx.outputRoot)).find(name => /^probe-.*\.json$/.test(name));
  const second = savedResponseSdk(t, batchWave(2));
  const secondOptions = { ...ctx.options, model: "gemini-3.8-flash-lite-tts" };
  await runP3(secondOptions, { ...ctx.dependencies, sdk: second.sdk, now: () => ctx.dependencies.now() + 1000 });
  const secondJournal = (await readdir(ctx.outputRoot)).find(name => /^probe-.*\.json$/.test(name) && name !== firstJournal);
  const records = [];
  for (const name of [firstJournal, secondJournal]) {
    const journalPath = join(ctx.outputRoot, name);
    const before = JSON.parse(await readFile(journalPath, "utf8"));
    const rawPath = resolve(ctx.outputRoot, before.requests[0].rawResponseFile);
    const result = await runP3(parseOptions(["--mode", "recover", "--raw", rawPath]), { ...ctx.dependencies, sdk: sdkMock(() => { throw new Error("Offline only"); }) });
    assert.equal(result.calls, 0);
    records.push(JSON.parse(await readFile(journalPath, "utf8")).completed["probe-1"]);
  }
  assert.notEqual(records[0].wavFile, records[1].wavFile);
  assert.deepEqual(await readFile(join(ctx.outputRoot, records[0].wavFile)), wave());
  assert.deepEqual(await readFile(join(ctx.outputRoot, records[1].wavFile)), batchWave(2));
});

test("an interrupted durable reservation cannot be re-spent by resume", async t => {
  const ctx = await context(t, "batch", { args: ["--lang", "en"] });
  await runP3(ctx.options, ctx.dependencies);
  const path = join(ctx.output, "batch.json");
  const manifest = JSON.parse(await readFile(path, "utf8"));
  manifest.requests[0].outcome = "reserved";
  delete manifest.completed["batch-en"];
  await writeFile(path, JSON.stringify(manifest));
  const noSpend = sdkMock();
  await assert.rejects(runP3({ ...ctx.options, resume: true }, { ...ctx.dependencies, sdk: noSpend }), /retry-failed/);
  assert.equal(noSpend.calls.length, 0);
  const resumed = await runP3({ ...ctx.options, resume: true, retryFailed: true }, { ...ctx.dependencies, sdk: noSpend });
  assert.equal(resumed.calls, 1);
});

test("locks and guards from another host, platform or legacy owner are preserved", async t => {
  for (const guard of [false, true]) for (const provenance of [
    {}, { hostname: "another-host", platform: process.platform },
    { hostname: hostname(), platform: process.platform === "win32" ? "linux" : "win32" },
  ]) await t.test(`${guard ? "guard" : "lock"}: ${JSON.stringify(provenance)}`, async t => {
    const ctx = await context(t, "one");
    const owner = { pid: process.pid, startedAt: "2000-01-01T00:00:00.000Z", token: "00000000-0000-4000-8000-000000000001", ...provenance };
    const path = guard ? join(ctx.outputRoot, ".p3.guard", "owner.json") : join(ctx.outputRoot, ".p3.lock");
    if (guard) await mkdir(join(ctx.outputRoot, ".p3.guard"));
    const contents = JSON.stringify(owner);
    await writeFile(path, contents);
    let probes = 0;
    const runtime = { pid: process.pid, on: process.on.bind(process), off: process.off.bind(process), kill: () => {
      probes++;
      throw Object.assign(new Error("dead pid in this namespace"), { code: "ESRCH" });
    } };
    await assert.rejects(runP3(ctx.options, { ...ctx.dependencies, process: runtime }), error => {
      assert.match(error.message, /locked.*hostname.*platform/);
      assert.ok(error.message.includes(provenance.hostname ?? "unknown"));
      assert.ok(error.message.includes(provenance.platform ?? "unknown"));
      return true;
    });
    assert.equal(probes, 0);
    assert.equal(ctx.sdk.calls.length, 0);
    assert.equal(await readFile(path, "utf8"), contents);
  });
});

test("guard rename contention exhausts eight attempts with bounded backoff before spending", async t => {
  const ctx = await context(t, "one");
  let attempts = 0;
  await assert.rejects(runP3(ctx.options, { ...ctx.dependencies, renameGuard: async () => {
    attempts++;
    throw Object.assign(new Error("transient guard rename collision"), { code: "EPERM" });
  } }), /guard acquisition failed after 8 attempts.*no request was made/);
  assert.equal(attempts, 8);
  assert.deepEqual(ctx.waits, [25, 50, 75, 100, 125, 150, 175]);
  assert.equal(ctx.sdk.calls.length, 0);
  assert.deepEqual(await readdir(ctx.outputRoot), ["synthetic-config.txt"]);
});
