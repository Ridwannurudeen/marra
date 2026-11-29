import { createHash, randomUUID } from "node:crypto";
import { link, mkdir, mkdtemp, open, readFile, readdir, rename, rmdir, stat, unlink } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { hostname } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";
import { alignedSplitPcm, extractAudio, packWav, parseWav } from "./audio.mjs";
import { createClient, describeError, MODELS, VOICES, redact } from "./sdk.mjs";

export const LANGUAGES = {
  en: { name: "English", profile: "USD_DOT", carrier: amount => `The amount is ${amount}.`, short: "This is a synthetic voice test." },
  fr: { name: "French", profile: "EUR_COMMA", carrier: amount => `Le montant est de ${amount}.`, short: "Ceci est un test de voix synthétique." },
  sw: { name: "Swahili", profile: "KES_DOT", carrier: amount => `Kiasi ni ${amount}.`, short: "Hili ni jaribio la sauti." },
  hi: { name: "Hindi", profile: "INR_DOT", carrier: amount => `राशि ${amount} है।`, short: "यह आवाज़ का एक परीक्षण है।" },
  ha: { name: "Hausa", profile: "NGN_DOT", carrier: amount => `Adadin kuɗin shi ne ${amount}.`, short: "Wannan gwajin murya ne." },
  ny: { name: "Nyanja", profile: "ZMW_DOT", carrier: amount => `Ndalama ndi ${amount}.`, short: "Uku ndi kuyesa mawu." },
};
const OUTPUT = fileURLToPath(new URL("./out/", import.meta.url));
const AMOUNTS = ["0", "1", "21", "99", "100", "101", "999", "1000", "1001", "8400", "9999", "10000", "99999", "100000", "100001", "1000000", "10000000", "100000000", "1000000000", "999999999999"];
export const BATCH_STYLE = "Clear, measured speech. Keep a steady pace and leave a long silent pause between numbered items.";
const INPUT_TOKEN_LIMIT = 8192;
const TOKENS_PER_MINUTE = 10_000;

export const BLOCKED_PROJECT_ID = "marra-aad9c";
export function refuseProject(projectId) {
  if (typeof projectId !== "string" || projectId === BLOCKED_PROJECT_ID || projectId.startsWith("demo-")) {
    throw new Error("Refusing this Firebase project: use a separate, explicitly authorized live voice project");
  }
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) throw new Error("Invalid Firebase project id");
}

export function parseOptions(args) {
  const { values } = parseArgs({ args, allowPositionals: false, strict: true, options: {
    config: { type: "string" }, mode: { type: "string" }, raw: { type: "string" }, lang: { type: "string", multiple: true },
    model: { type: "string", default: MODELS[0] }, voice: { type: "string", default: "Kore" },
    "delay-ms": { type: "string" }, resume: { type: "boolean", default: false },
    "retry-failed": { type: "boolean", default: false },
    "accept-raw-loss": { type: "boolean", default: false },
    "i-understand-this-is-live": { type: "boolean", default: false }, help: { type: "boolean", default: false },
  } });
  if (values.help) return { help: true };
  if (values["accept-raw-loss"] && (!values.resume || !values["retry-failed"] || !["clips", "batch"].includes(values.mode))) throw new Error("--accept-raw-loss requires --resume --retry-failed in clips or batch mode");
  if (values.mode === "recover") {
    if (!values.raw) throw new Error("recover requires --raw <saved-response.bin>");
    return { mode: "recover", rawPath: resolve(values.raw) };
  }
  if (values.raw) throw new Error("--raw applies only to recover mode");
  if (values.mode === "resplit") {
    if (!MODELS.includes(values.model)) throw new Error("Unsupported TTS model; see VERSIONS.md");
    const languages = [...new Set((values.lang ?? Object.keys(LANGUAGES)).flatMap(value => value.split(",")))];
    if (languages.some(lang => !Object.hasOwn(LANGUAGES, lang)) || languages.length === 0) throw new Error("Supported --lang values: en,fr,sw,hi,ha,ny");
    return { mode: "resplit", model: values.model, languages };
  }
  if (!values.config || !["one", "probe", "clips", "batch"].includes(values.mode)) throw new Error("Required: --config <env-path> --mode one|probe|clips|batch");
  if (!values["i-understand-this-is-live"]) throw new Error("Live access requires --i-understand-this-is-live");
  if (!MODELS.includes(values.model) || !VOICES.includes(values.voice)) throw new Error("Unsupported TTS model or prebuilt voice; see VERSIONS.md");
  const multiple = ["clips", "batch"].includes(values.mode);
  const languages = [...new Set((values.lang ?? (multiple ? Object.keys(LANGUAGES) : ["en"])).flatMap(value => value.split(",")))];
  if (languages.some(lang => !Object.hasOwn(LANGUAGES, lang)) || languages.length === 0) throw new Error("Supported --lang values: en,fr,sw,hi,ha,ny");
  if (!multiple && languages.length !== 1) throw new Error("one and probe accept exactly one language");
  if (values.model === MODELS[1] && languages.includes("sw")) throw new Error("The official table does not support Swahili on Flash-Lite TTS; select Flash TTS");
  if (values.mode === "clips" && values["delay-ms"] === undefined) throw new Error("clips requires --delay-ms <observed-delay-ms>; read the project quota and probe first");
  const delayMs = values["delay-ms"] === undefined ? (values.mode === "batch" ? 21_000 : 0) : Number(values["delay-ms"]);
  if (values["delay-ms"] !== undefined && (!/^\d+$/.test(values["delay-ms"]) || !Number.isSafeInteger(delayMs))) throw new Error("--delay-ms must be a nonnegative integer");
  if (!multiple && (values.resume || values["retry-failed"] || delayMs !== 0)) throw new Error("--resume, --retry-failed and nonzero --delay-ms apply only to clips or batch; probe runs back to back");
  if (values["retry-failed"] && !values.resume) throw new Error("--retry-failed requires --resume");
  return { configPath: resolve(values.config), mode: values.mode, languages, model: values.model, voice: values.voice, delayMs, resume: values.resume, retryFailed: values["retry-failed"], acceptRawLoss: values["accept-raw-loss"] };
}

export async function readConfig(path, environment = process.env) {
  const env = parseEnv(await readFile(path, "utf8"));
  const appCheckToken = environment.MARRA_APP_CHECK_TOKEN || env.MARRA_APP_CHECK_TOKEN;
  if ([...Object.values(env), appCheckToken].some(value => typeof value === "string" && value.includes(BLOCKED_PROJECT_ID))) {
    throw new Error("Refusing this Firebase config: use a separate, explicitly authorized live voice project");
  }
  refuseProject(env.VITE_FIREBASE_PROJECT_ID);
  const firebase = {};
  for (const [key, field] of Object.entries({
    VITE_FIREBASE_API_KEY: "apiKey", VITE_FIREBASE_PROJECT_ID: "projectId", VITE_FIREBASE_APP_ID: "appId",
    VITE_FIREBASE_AUTH_DOMAIN: "authDomain", VITE_FIREBASE_STORAGE_BUCKET: "storageBucket", VITE_FIREBASE_MESSAGING_SENDER_ID: "messagingSenderId",
  })) {
    if (["apiKey", "projectId", "appId"].includes(field) && !env[key]) throw new Error(`Missing ${key}`);
    if (env[key]) firebase[field] = env[key];
  }
  const secrets = [...new Set([firebase.apiKey, appCheckToken, ...Object.entries(env).filter(([key]) => /key|token|secret|password/i.test(key)).map(([, value]) => value)].filter(Boolean))];
  return { firebase, appCheckToken, secrets };
}

export function clipSpecs(spellAmount) {
  return Object.entries(LANGUAGES).flatMap(([lang, settings]) => AMOUNTS.map((major, index) => {
    const minorUnits = String(BigInt(major) * 100n + BigInt(index % 4 === 0 ? 0 : index % 4 === 1 ? 1 : index % 4 === 2 ? 21 : 99));
    const amountWords = spellAmount(lang, settings.profile, minorUnits);
    return { id: `${lang}-${String(index + 1).padStart(2, "0")}`, lang, languageCode: lang, profile: settings.profile, minorUnits, amountWords, text: settings.carrier(amountWords) };
  }));
}

export function inputSize(text, style = "", languageCode = "", voice = "Kore") {
  const utf8Bytes = Buffer.byteLength(text, "utf8");
  const styleUtf8Bytes = Buffer.byteLength(style, "utf8");
  const part = { text };
  if (style) part.speechMetadata = { style };
  const requestUtf8Bytes = Buffer.byteLength(JSON.stringify({
    contents: [{ role: "user", parts: [part] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, languageCode } },
    safetySettings: [],
  }));
  return { utf8Bytes, codePoints: [...text].length, styleUtf8Bytes, requestUtf8Bytes, tokenUpperBound: utf8Bytes + styleUtf8Bytes + 256 };
}

export function batchSpecs(spellAmount, spell, voice = "Kore") {
  const clips = clipSpecs(spellAmount);
  return Object.keys(LANGUAGES).map(lang => {
    const selected = clips.filter(clip => clip.lang === lang);
    const entries = selected.map((clip, index) => ({ clipId: clip.id, text: `${spell(lang, index + 1)}${lang === "hi" ? "।" : "."} ${clip.text}` }));
    const text = entries.map(entry => entry.text).join("\n<long pause>\n");
    return { id: `batch-${lang}`, lang, languageCode: lang, clipIds: selected.map(clip => clip.id), entries, text, style: BATCH_STYLE, inputSize: inputSize(text, BATCH_STYLE, lang, voice) };
  });
}

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const html = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export function reviewHtml(manifest, language) {
  const specs = manifest.specs.filter(clip => clip.lang === language);
  const take = manifest.takes?.find(take => take.id === `batch-${language}`);
  const batch = manifest.mode === "batch" ? manifest.completed[`batch-${language}`] : undefined;
  const clips = specs.map(clip => {
    const record = manifest.mode === "batch" ? batch?.segments.find(segment => segment.clipId === clip.id) : manifest.completed[clip.id];
    return { ...clip, text: take?.entries?.find(entry => entry.clipId === clip.id)?.text ?? clip.text,
      wavFile: record?.wavFile ?? (record ? `${clip.id}.wav` : null), wavSha256: record?.wavSha256 ?? null,
      playback: record ? "segment" : batch ? "whole" : "pending" };
  });
  const wholeTake = batch ? { wavFile: batch.wavFile, wavSha256: batch.wavSha256, review: batch.review, segmentCount: batch.segmentCount } : null;
  const whole = batch ? `<section aria-label="Whole take"><h2>Whole take</h2><audio controls preload="none" src="${html(batch.wavFile)}" aria-label="Listen to the whole ${html(language)} take"></audio><p>${batch.review === "review whole" ? `Review whole take: the split did not pass alignment checks (${html(batch.segmentCount)} speech runs detected). Use the numbered entries below to review each amount in the whole recording.` : "Compare each segment with the whole take and its numbered transcript before approving it. Timing alignment does not verify the spoken words."}</p></section>` : "";
  const rows = clips.map(clip => {
    const id = html(clip.id);
    const available = clip.playback !== "pending";
    const player = clip.wavFile ? `<audio controls preload="none" src="${html(clip.wavFile)}" aria-label="Listen to ${id}"></audio>` : "";
    return `<article><h2>${id}</h2><p lang="${html(language)}">${html(clip.text)}</p><p>${html(clip.profile)} · minor units ${html(clip.minorUnits)}</p>${available ? `${player}<fieldset><legend>Review ${id}</legend><label><input type="radio" name="${id}" value="approve"> Approve</label> <label><input type="radio" name="${id}" value="reject"> Reject</label></fieldset><label>Notes for ${id}<textarea name="${id}-notes" rows="2"></textarea></label>` : "<p>Clip has not been generated.</p>"}</article>`;
  }).join("\n");
  const data = JSON.stringify({ language, mode: manifest.mode ?? "clips", model: manifest.model, voice: manifest.voice, generatedAt: manifest.updatedAt, wholeTake, clips }).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${html(LANGUAGES[language].name)} native speaker review</title><style>body{font:18px/1.5 system-ui,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#171717;background:#fff;overflow-wrap:anywhere}article{border-top:1px solid #aaa;padding:1rem 0;break-inside:avoid}h1{font-size:1.75rem}h2{font-size:1.1rem}audio,textarea{display:block;width:100%;box-sizing:border-box}fieldset{margin:1rem 0;min-width:0}input{width:1.1rem;height:1.1rem}button{font:inherit;padding:.5rem 1rem;margin:.5rem .5rem .5rem 0}@media print{audio,button{display:none}}</style><h1>${html(LANGUAGES[language].name)} native speaker review</h1><p>Pending native speaker approval. Check pronunciation, number grammar, currency words, and the join inside each carrier phrase. These translations are candidates for review.</p><p>Model ${html(manifest.model)} · voice ${html(manifest.voice)} · ${html(manifest.updatedAt)}</p><p>Full carrier audio is included. Raw PCM removes RIFF chunks only; it does not isolate the amount from the carrier.</p>${whole}<form>${rows}<button type="button" id="save">Save review JSON</button><button type="button" id="print">Print review</button></form><p id="saved" role="status">Save the review JSON before closing. No decisions are sent anywhere.</p><script>const review=${data};document.getElementById("save").addEventListener("click",()=>{const form=new FormData(document.querySelector("form"));const result={...review,reviewedAt:new Date().toISOString(),clips:review.clips.map(clip=>({...clip,decision:form.get(clip.id)||"pending",notes:form.get(clip.id+"-notes")||""}))};const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:"application/json"}));const link=document.createElement("a");link.href=url;link.download="review-"+review.language+"-decisions.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);document.getElementById("saved").textContent="Review downloaded. Keep the JSON with these audio files."});document.getElementById("print").addEventListener("click",()=>window.print());</script></html>`;
}

export async function writeAtomic(path, value) {
  const file = await open(`${path}.tmp`, "w", 0o600);
  try {
    await file.writeFile(value);
    await file.sync();
  } finally { await file.close(); }
  for (let attempt = 0;; attempt++) {
    try {
      await rename(`${path}.tmp`, path);
      break;
    } catch (error) {
      if (process.platform !== "win32" || !["EPERM", "EBUSY"].includes(error.code) || attempt === 4) throw error;
      await sleep(25 * (attempt + 1));
    }
  }
  if (process.platform !== "win32") {
    const directory = await open(dirname(path), "r");
    try { await directory.sync(); }
    finally { await directory.close(); }
  }
}

function audioRecord(id, audio) {
  return {
    wavFile: `${id}.wav`, pcmFile: `${id}.pcm`, wavSha256: hash(audio.wav), pcmSha256: hash(audio.pcm),
    wavBytes: audio.wav.length, pcmBytes: audio.pcmBytes, format: audio.format, durationSeconds: audio.durationSeconds,
  };
}

async function completedArtifact(output, record) {
  if (!record || typeof record.wavFile !== "string" || typeof record.pcmFile !== "string" || record.segments !== undefined && !Array.isArray(record.segments)) return false;
  try {
    const [wav, pcm] = await Promise.all([readFile(join(output, record.wavFile)), readFile(join(output, record.pcmFile))]);
    const parsed = parseWav(wav);
    const valid = wav.length === record.wavBytes && parsed.pcmBytes === record.pcmBytes &&
      hash(wav) === record.wavSha256 && hash(pcm) === record.pcmSha256 && parsed.pcm.equals(pcm) &&
      JSON.stringify(parsed.format) === JSON.stringify(record.format) && parsed.durationSeconds === record.durationSeconds;
    if (!valid) return false;
    for (const segment of record.segments ?? []) if (!await completedArtifact(output, segment)) return false;
    return true;
  } catch (error) {
    if (["ENOENT", "EISDIR"].includes(error.code) || error instanceof Error && /WAV|RIFF|PCM/.test(error.message)) return false;
    throw error;
  }
}

export async function runP3(options, dependencies = {}) {
  const outputRoot = dependencies.output ?? OUTPUT;
  const recovering = options.mode === "recover";
  const resplitting = options.mode === "resplit";
  const offline = recovering || resplitting;
  let offlineManifest, offlineManifestPath;
  if (recovering) {
    const model = basename(dirname(options.rawPath));
    if (!MODELS.includes(model) || dirname(options.rawPath) !== resolve(outputRoot, "raw", model)) throw new Error("Raw response must be in the saver's raw/<model>/ directory");
    const journals = [join(outputRoot, model, "batch", "batch.json"), join(outputRoot, model, "clips", "clips.json"),
      ...(await readdir(outputRoot)).filter(name => /^(one|probe)-.*\.json$/.test(name)).map(name => join(outputRoot, name))];
    for (const path of journals) {
      let candidate;
      try { candidate = JSON.parse(await readFile(path, "utf8")); }
      catch (error) { if (error.code === "ENOENT") continue; throw error; }
      if (candidate.requests?.some(request => typeof request.rawResponseFile === "string" && resolve(dirname(path), request.rawResponseFile) === options.rawPath)) {
        offlineManifest = candidate;
        offlineManifestPath = path;
        break;
      }
    }
    if (!offlineManifest) throw new Error("Raw response has no matching HTTP 200 request in a saved journal");
    if (offlineManifest.model !== model) throw new Error("Raw response model differs from the saved journal");
    options = { ...options, mode: offlineManifest.mode, model, voice: offlineManifest.voice, resume: true, languages: [] };
  } else if (resplitting) {
    offlineManifestPath = join(outputRoot, options.model, "batch", "batch.json");
    offlineManifest = JSON.parse(await readFile(offlineManifestPath, "utf8"));
    options = { ...options, mode: "batch", voice: offlineManifest.voice, resume: true };
  }
  if (offline) refuseProject(offlineManifest.projectId);
  const config = offline ? { firebase: { projectId: offlineManifest.projectId }, secrets: [] }
    : dependencies.config ?? await readConfig(options.configPath, dependencies.environment);
  const multiple = ["clips", "batch"].includes(options.mode);
  const output = multiple ? join(outputRoot, options.model, options.mode) : outputRoot;
  const now = dependencies.now ?? Date.now;
  const monotonic = dependencies.monotonic ?? (() => performance.now());
  const wait = dependencies.sleep ?? sleep;
  const persist = dependencies.writeAtomic ?? writeAtomic;
  const persistRaw = dependencies.writeRaw ?? writeAtomic;
  const writeJson = (path, value) => persist(path, `${JSON.stringify(value, null, 2)}\n`);
  const runtime = dependencies.process ?? process;
  const log = dependencies.log ?? (value => console.log(typeof value === "string" ? value : JSON.stringify(value)));
  const emit = value => log(redact(value, config.secrets));
  await mkdir(outputRoot, { recursive: true });
  const lockPath = join(outputRoot, ".p3.lock");
  const guardPath = join(outputRoot, ".p3.guard");
  const owner = { pid: runtime.pid, hostname: hostname(), platform: process.platform, startedAt: new Date(now()).toISOString(), token: randomUUID() };
  const candidatePath = await mkdtemp(join(outputRoot, ".p3-candidate-"));
  let guardOwned = false;
  async function releaseGuard() {
    const released = join(outputRoot, `.p3-released-${owner.token}`);
    await rename(guardPath, released);
    try { await unlink(join(released, "owner.json")); }
    finally { await rmdir(released); }
  }
  const openLock = dependencies.openLock ?? open;
  const renameGuard = dependencies.renameGuard ?? rename;
  let lock, publishedLock = false;
  try {
    await writeAtomic(join(candidatePath, "owner.json"), `${JSON.stringify(owner)}\n`);
    for (let attempt = 0; attempt < 8; attempt++) {
      if (attempt) await wait(25 * attempt);
      try { await renameGuard(candidatePath, guardPath); guardOwned = true; break; }
      catch (error) {
        if (!["EEXIST", "ENOTEMPTY", "EPERM", "EACCES"].includes(error.code)) throw error;
        let previous;
        try { previous = JSON.parse(await readFile(join(guardPath, "owner.json"), "utf8")); }
        catch (error) {
          if (error.code === "ENOENT" && !await stat(guardPath).then(() => true, error => { if (error.code === "ENOENT") return false; throw error; })) continue;
          throw new Error("Voice output is locked or its guard is malformed; no request was made");
        }
        if (!Number.isSafeInteger(previous.pid) || previous.pid <= 0 || !/^[a-f0-9-]{36}$/.test(previous.token)) throw new Error("Voice output lock guard is malformed; no request was made");
        if (previous.hostname !== owner.hostname || previous.platform !== owner.platform) throw new Error(`Voice output is locked by pid ${previous.pid}, hostname ${previous.hostname ?? "unknown"}, platform ${previous.platform ?? "unknown"}; current hostname ${owner.hostname}, platform ${owner.platform}; refusing takeover across hosts, platforms or missing provenance; no request was made`);
        let dead = false;
        try { runtime.kill(previous.pid, 0); }
        catch (error) { if (error.code === "ESRCH") dead = true; }
        if (!dead) throw new Error(`Voice output is locked by pid ${previous.pid}, hostname ${previous.hostname}, platform ${previous.platform}; no request was made`);
        // A nonempty retired generation cannot be replaced by a delayed reaper.
        try { await rename(guardPath, join(outputRoot, `.p3-stale-${previous.token}`)); }
        catch (error) {
          if (error.code === "ENOENT") continue;
          throw new Error("Voice output is locked or its guard changed during stale takeover; no request was made", { cause: error });
        }
        emit(`Retired stale voice output guard from pid ${previous.pid}, started ${previous.startedAt}`);
      }
    }
    if (!guardOwned) throw new Error("Voice output guard acquisition failed after 8 attempts; inspect .p3.guard and filesystem contention; no request was made");
    try { await link(join(guardPath, "owner.json"), lockPath); }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      let previous;
      try { previous = JSON.parse(await readFile(lockPath, "utf8")); }
      catch { throw new Error("Voice output lock is malformed; inspect .p3.lock before removing it; no request was made"); }
      if (!Number.isSafeInteger(previous.pid) || previous.pid <= 0) throw new Error("Voice output lock has no valid pid; inspect .p3.lock before removing it; no request was made");
      if (previous.hostname !== owner.hostname || previous.platform !== owner.platform) throw new Error(`Voice output is locked by pid ${previous.pid}, hostname ${previous.hostname ?? "unknown"}, platform ${previous.platform ?? "unknown"}; current hostname ${owner.hostname}, platform ${owner.platform}; refusing takeover across hosts, platforms or missing provenance; no request was made`);
      let dead = false;
      try { runtime.kill(previous.pid, 0); }
      catch (error) { if (error.code === "ESRCH") dead = true; }
      if (!dead) throw new Error(`Voice output is locked by pid ${previous.pid}, hostname ${previous.hostname}, platform ${previous.platform}; no request was made`);
      emit(`Taking over stale voice output lock from pid ${previous.pid}, started ${previous.startedAt ?? previous.createdAt ?? "unknown"}`);
      await unlink(lockPath);
      await link(join(guardPath, "owner.json"), lockPath);
    }
    publishedLock = true;
    lock = await openLock(lockPath, "r+");
  } catch (error) {
    if (guardOwned) {
      try { if (publishedLock) await unlink(lockPath); }
      finally { await releaseGuard(); }
    }
    else {
      try { await unlink(join(candidatePath, "owner.json")); }
      catch (cleanup) { if (cleanup.code !== "ENOENT") throw cleanup; }
      try { await unlink(join(candidatePath, "owner.json.tmp")); }
      catch (cleanup) { if (cleanup.code !== "ENOENT") throw cleanup; }
      await rmdir(candidatePath);
    }
    throw error;
  }
  let releasing;
  const releaseLock = () => releasing ??= (async () => {
    try { await lock.close(); }
    finally {
      try { await unlink(lockPath); }
      finally { await releaseGuard(); }
    }
  })();
  const signals = Object.entries({ SIGINT: 130, SIGTERM: 143 }).map(([signal, code]) => {
    const handler = () => { void releaseLock().then(() => runtime.exit(code), error => {
      emit({ outcome: "cleanup-error", error: describeError(error, undefined, config.secrets, now()) });
      runtime.exit(code);
    }); };
    runtime.on(signal, handler);
    return [signal, handler];
  });
  let client;
  try {
    await mkdir(output, { recursive: true });
    const timestamp = new Date(now()).toISOString().replaceAll(/[:.]/g, "-");
    let manifest;
    const manifestPath = offlineManifestPath ?? join(output, multiple ? `${options.mode}.json` : `${options.mode}-${timestamp}.json`);
    if (multiple) {
      try {
        await readFile(join(outputRoot, `${options.mode}.json`));
        throw new Error("A legacy manifest exists in the output root; inspect and archive that output set before starting model-scoped generation");
      } catch (error) { if (error.code !== "ENOENT") throw error; }
      let specs, takes;
      if (offline) {
        ({ specs, takes } = offlineManifest);
      } else {
        const numbers = dependencies.numbers ?? await import(new URL("../engine/ts/dist/index.js", import.meta.url));
        if (typeof numbers.spellAmount !== "function" || options.mode === "batch" && typeof numbers.spell !== "function") throw new Error("Build the engine first: npm --prefix engine/ts run build");
        specs = clipSpecs(numbers.spellAmount);
        takes = options.mode === "batch" ? batchSpecs(numbers.spellAmount, numbers.spell, options.voice) : specs.map(clip => ({ ...clip, inputSize: inputSize(clip.text, "", clip.languageCode, options.voice) }));
      }
      for (const take of takes) if (take.inputSize.tokenUpperBound > INPUT_TOKEN_LIMIT) throw new Error(`${take.id} exceeds the ${INPUT_TOKEN_LIMIT}-token conservative input budget`);
      try {
        manifest = JSON.parse(await readFile(manifestPath, "utf8"));
        if (!options.resume) throw new Error(`${options.mode} output already exists; use --resume to preserve generated audio`);
        if (manifest.version !== 2 || manifest.mode !== options.mode || manifest.projectId !== config.firebase.projectId || manifest.model !== options.model || manifest.voice !== options.voice ||
            JSON.stringify(manifest.specs) !== JSON.stringify(specs) || JSON.stringify(manifest.takes) !== JSON.stringify(takes) ||
            !manifest.completed || typeof manifest.completed !== "object" || Array.isArray(manifest.completed) || !Array.isArray(manifest.requests) ||
            !Number.isFinite(manifest.nextAllowedAt) || !Number.isFinite(manifest.lastFinishedAt)) {
          throw new Error("Resume manifest differs from this project, model, voice or number rules");
        }
        if (manifest.requests.some(request => !request || !takes.some(take => take.id === request.takeId) || !["reserved", "ok", "error"].includes(request.outcome) || !Number.isFinite(Date.parse(request.startedAt)) || !Number.isSafeInteger(request.inputSize?.tokenUpperBound))) {
          throw new Error("Malformed request journal; refusing to spend");
        }
      } catch (error) {
        if (offline || error.code !== "ENOENT") throw error;
        manifest = { version: 2, mode: options.mode, projectId: config.firebase.projectId, model: options.model, voice: options.voice, createdAt: new Date(now()).toISOString(), updatedAt: new Date(now()).toISOString(), specs, takes, completed: {}, requests: [], lastFinishedAt: 0, nextAllowedAt: 0 };
      }
      if (recovering) {
        const request = manifest.requests.find(request => typeof request.rawResponseFile === "string" && resolve(output, request.rawResponseFile) === options.rawPath);
        if (!request || request.status !== 200 && !(request.outcome === "reserved" && request.status == null)) throw new Error("Raw response has no matching HTTP 200 request in the saved journal");
        if (manifest.requests.findLast(row => row.takeId === request.takeId) !== request) throw new Error("Recover only the latest journaled attempt for this take");
        options.languages = [takes.find(take => take.id === request.takeId).lang];
      }
      for (const take of takes.filter(take => options.languages.includes(take.lang))) {
        const record = manifest.completed[take.id];
        const previous = manifest.requests.findLast(request => request.takeId === take.id);
        const valid = record && await completedArtifact(output, record);
        if (recovering) {
          continue;
        }
        if (resplitting) continue;
        if (!valid && previous?.rawNotPersisted && !options.acceptRawLoss) {
          throw new Error(`${take.id} has an HTTP 200 whose raw response was not persisted; inspect the journal, then add --accept-raw-loss with --resume --retry-failed to authorize another request`);
        }
        if (!valid && (previous?.status === 200 || previous?.outcome === "reserved" && previous.status == null) && typeof previous.rawResponseFile === "string") {
          if (await stat(resolve(output, previous.rawResponseFile)).then(info => info.isFile(), error => { if (error.code === "ENOENT") return false; throw error; })) {
            const rawSha256 = hash(await readFile(resolve(output, previous.rawResponseFile)));
            if (!previous.recoveryFailures?.some(failure => failure.rawResponseSha256 === rawSha256)) {
              throw new Error(`${take.id} has a saved HTTP 200 response; recover it offline: node voice/p3.mjs --mode recover --raw "${resolve(output, previous.rawResponseFile)}"`);
            }
          }
        }
        if (previous && previous.outcome !== "ok" || record && !valid || previous?.outcome === "ok" && !record) {
          if (!options.retryFailed) throw new Error(`${take.id} has a failed, interrupted or invalid saved attempt that may have consumed quota; inspect it, then use --resume --retry-failed to authorize another request`);
          delete manifest.completed[take.id];
        }
      }
    } else if (recovering) {
      manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    } else {
      try {
        await readFile(manifestPath);
        throw new Error("A voice journal already exists for this timestamp; refusing to overwrite it");
      } catch (error) { if (error.code !== "ENOENT") throw error; }
      manifest = { version: 2, mode: options.mode, projectId: config.firebase.projectId, model: options.model, voice: options.voice, language: options.languages[0], createdAt: new Date(now()).toISOString(), updatedAt: new Date(now()).toISOString(), requests: [], lastFinishedAt: 0, nextAllowedAt: 0 };
    }
    async function saveTake(take, audio, split, recovery = {}, request) {
      const saved = { ...audioRecord(take.artifactId ?? take.id, audio), ...recovery };
      const artifacts = resplitting ? [] : [{ ...saved, wav: audio.wav, pcm: audio.pcm }];
      if (options.mode === "batch") {
        saved.review = split.accepted ? "segments (aligned)" : "review whole";
        saved.segmentCount = split.accepted ? split.segments.length : split.metrics.candidateRunCount;
        saved.splitter = { method: split.method, thresholdRms: split.thresholdRms, frameMs: split.frameMs, minSilenceMs: split.minSilenceMs, paddingMs: split.paddingMs, parameters: split.parameters, metrics: split.metrics, rejectionReasons: split.rejectionReasons };
        saved.segments = [];
        if (split.accepted) for (const [index, segment] of split.segments.entries()) {
          const wav = packWav(segment.pcm, audio.format);
          const metadata = { clipId: take.clipIds[index], startFrame: segment.startFrame, endFrame: segment.endFrame, ...audioRecord(take.clipIds[index], { wav, pcm: segment.pcm, pcmBytes: segment.pcm.length, format: audio.format, durationSeconds: segment.durationSeconds }) };
          saved.segments.push(metadata);
          artifacts.push({ ...metadata, wav, pcm: segment.pcm });
        }
      }
      for (const artifact of artifacts) {
        await persist(join(output, artifact.wavFile), artifact.wav);
        await persist(join(output, artifact.pcmFile), artifact.pcm);
      }
      manifest.completed ??= {};
      manifest.completed[take.id] = saved;
      if (request) {
        request.outcome = "ok";
        delete request.error;
      }
      manifest.updatedAt = new Date(now()).toISOString();
      await writeJson(manifestPath, manifest);
      return saved;
    }
    if (resplitting) {
      const results = [];
      for (const take of manifest.takes.filter(take => options.languages.includes(take.lang) && manifest.completed[take.id])) {
        const previous = manifest.completed[take.id];
        if (!await completedArtifact(output, { ...previous, segments: undefined })) throw new Error(`${take.id} has invalid whole-take WAV/PCM; recover the saved response before resplitting`);
        const wav = await readFile(join(output, previous.wavFile));
        const audio = { wav, ...parseWav(wav) };
        const split = alignedSplitPcm(audio.pcm, audio.format, take.entries.map(entry => entry.text));
        if (!split.accepted) {
          const segmentFiles = (previous.segments ?? []).flatMap(segment => [segment.wavFile, segment.pcmFile]);
          const allowedFiles = new Set(take.clipIds.filter(id => new RegExp(`^${take.lang}-(?:0[1-9]|1[0-9]|20)$`).test(id)).flatMap(id => [`${id}.wav`, `${id}.pcm`]));
          if (segmentFiles.some(file => !allowedFiles.has(file) || dirname(resolve(output, file)) !== resolve(output))) throw new Error(`${take.id} has an unsafe segment cleanup path; no segment files were removed`);
          for (const file of segmentFiles) {
            try { await unlink(resolve(output, file)); }
            catch (error) { if (error.code !== "ENOENT") throw error; }
          }
        }
        const saved = await saveTake(take, audio, split, previous);
        const reviewSheet = join(output, `review-${take.lang}.html`);
        await persist(reviewSheet, reviewHtml(manifest, take.lang));
        results.push({ language: take.lang, takeId: take.id, segmentCount: saved.segments.length, candidateRunCount: split.metrics.candidateRunCount, review: saved.review, parameters: split.parameters, metrics: split.metrics, rejectionReasons: split.rejectionReasons, reviewSheet });
      }
      if (!results.length) throw new Error("No completed takes matched --lang for offline resplitting");
      const result = { ok: true, calls: 0, resplit: true, results };
      emit(result);
      return result;
    }
    if (recovering) {
      const request = manifest.requests.find(request => typeof request.rawResponseFile === "string" && resolve(output, request.rawResponseFile) === options.rawPath);
      if (!request || request.status !== 200 && !(request.outcome === "reserved" && request.status == null)) throw new Error("Raw response has no matching HTTP 200 request in the saved journal");
      if (manifest.requests.findLast(row => row.takeId === request.takeId) !== request) throw new Error("Recover only the latest journaled attempt for this take");
      const take = manifest.takes?.find(take => take.id === request.takeId) ?? { id: request.takeId, lang: request.language, text: request.text };
      if (options.mode === "probe") take.artifactId = `${options.model}-${basename(manifestPath, ".json")}-${request.takeId}`;
      const completed = manifest.completed?.[take.id];
      if (await completedArtifact(output, completed)) {
        const reviewSheet = multiple ? join(output, `review-${take.lang}.html`) : undefined;
        if (reviewSheet) await persist(reviewSheet, reviewHtml(manifest, take.lang));
        const result = { ok: true, calls: 0, alreadyComplete: true, takeId: take.id, segmentCount: completed.segmentCount, review: completed.review, reviewSheet };
        emit(result);
        return result;
      }
      const raw = await readFile(options.rawPath);
      let body, audio;
      try {
        body = JSON.parse(raw.toString("utf8"));
        const finishReason = body.candidates?.[0]?.finishReason;
        // Match firebase 13.4.0's inlineDataParts candidate validation offline.
        if (["RECITATION", "SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "MALFORMED_FUNCTION_CALL",
          "IMAGE_SAFETY", "IMAGE_PROHIBITED_CONTENT", "IMAGE_OTHER", "NO_IMAGE", "IMAGE_RECITATION", "LANGUAGE",
          "UNEXPECTED_TOOL_CALL", "TOO_MANY_TOOL_CALLS", "MISSING_THOUGHT_SIGNATURE", "MALFORMED_RESPONSE"].includes(finishReason)) {
          throw new Error(`Raw response candidate was blocked: ${finishReason}`);
        }
        const parts = body.candidates?.[0]?.content?.parts;
        audio = extractAudio({ response: { inlineDataParts: () => Array.isArray(parts) ? parts.filter(part => part?.inlineData) : [] } });
      } catch (error) {
        request.recoveryFailures ??= [];
        request.recoveryFailures.push({ attemptedAt: new Date(now()).toISOString(), rawResponseSha256: hash(raw), error: describeError(error, undefined, config.secrets, now()) });
        manifest.updatedAt = new Date(now()).toISOString();
        await writeJson(manifestPath, manifest);
        throw error;
      }
      const split = options.mode === "batch" ? alignedSplitPcm(audio.pcm, audio.format, take.entries.map(entry => entry.text)) : undefined;
      const recoveredAt = new Date(now()).toISOString();
      const recovery = { recovered: true, recoveredAt, rawResponseFile: request.rawResponseFile, rawResponseSha256: hash(raw) };
      const originalError = request.recovery?.originalError ?? request.error ?? null;
      request.recovery = { ...recovery, originalError };
      Object.assign(request, { status: 200, recovered: true, recoveredAt, mimeType: audio.mimeType, format: audio.format, pcmBytes: audio.pcmBytes, durationSeconds: audio.durationSeconds, storage: audio.storage, usageMetadata: body.usageMetadata ?? null });
      manifest.updatedAt = recoveredAt;
      await writeJson(manifestPath, manifest);
      const saved = await saveTake(take, audio, split, recovery, request);
      const reviewSheet = multiple ? join(output, `review-${take.lang}.html`) : undefined;
      if (reviewSheet) await persist(reviewSheet, reviewHtml(manifest, take.lang));
      const result = { ok: true, calls: 0, recovered: true, takeId: take.id, durationSeconds: audio.durationSeconds, segmentCount: saved.segmentCount, review: saved.review, reviewSheet };
      emit(result);
      return result;
    }
    await writeJson(manifestPath, manifest);
    if (multiple) for (const language of options.languages) await persist(join(output, `review-${language}.html`), reviewHtml(manifest, language));
    let calls = 0;
    async function attempt(take) {
      const reservation = {
        takeId: take.id, model: options.model, voice: options.voice, language: take.languageCode, text: take.text,
        inputSize: take.inputSize ?? inputSize(take.text, take.style, take.languageCode, options.voice), startedAt: new Date(now()).toISOString(), outcome: "reserved",
      };
      if (reservation.inputSize.tokenUpperBound > INPUT_TOKEN_LIMIT) throw new Error(`${take.id} exceeds the conservative input budget`);
      const rawDirectory = join(outputRoot, "raw", options.model);
      await mkdir(rawDirectory, { recursive: true });
      const rawId = `${timestamp}-${take.id}-attempt-${manifest.requests.length + 1}`;
      reservation.rawResponseFile = relative(output, join(rawDirectory, `${rawId}.bin`)).replaceAll("\\", "/");
      reservation.rawMetadataFile = relative(output, join(rawDirectory, `${rawId}.json`)).replaceAll("\\", "/");
      manifest.requests.push(reservation);
      manifest.updatedAt = new Date(now()).toISOString();
      await writeJson(manifestPath, manifest);
      const start = monotonic();
      let generated;
      calls++;
      try {
        client ??= await createClient(config, options, dependencies.sdk);
        generated = await client.generate(take.text, take.languageCode, take.style, async raw => {
          reservation.status = 200;
          reservation.rawResponseSha256 = hash(raw.bytes);
          for (let attempt = 0;; attempt++) {
            try {
              await persistRaw(resolve(output, reservation.rawResponseFile), raw.bytes);
              reservation.rawNotPersisted = false;
              break;
            } catch (error) {
              if (!["EPERM", "EBUSY"].includes(error.code) || attempt === 4) {
                reservation.rawNotPersisted = true;
                reservation.rawPersistenceError = describeError(error, raw.metadata, config.secrets, now());
                break;
              }
              await wait(25 * (attempt + 1));
            }
          }
          try {
            await writeJson(resolve(output, reservation.rawMetadataFile), redact({ ...raw.metadata, mode: options.mode, manifestFile: relative(outputRoot, manifestPath).replaceAll("\\", "/"), rawResponseFile: reservation.rawResponseFile, rawBytes: raw.bytes.length, rawResponseSha256: reservation.rawResponseSha256, rawNotPersisted: reservation.rawNotPersisted, rawPersistenceError: reservation.rawPersistenceError }, config.secrets));
          } catch (error) {
            reservation.rawMetadataError = describeError(error, raw.metadata, config.secrets, now());
          }
          await writeJson(manifestPath, manifest);
        });
        if (generated.error) throw generated.error;
        const audio = extractAudio(generated.result);
        const split = options.mode === "batch" ? alignedSplitPcm(audio.pcm, audio.format, take.entries.map(entry => entry.text)) : undefined;
        const { format, pcmBytes, durationSeconds, mimeType, storage } = audio;
        const record = { ...reservation, finishedAt: new Date(now()).toISOString(), outcome: "reserved", status: generated.http?.status ?? null, latencyMs: Math.round((monotonic() - start) * 100) / 100, mimeType, format, pcmBytes, durationSeconds, storage, usageMetadata: generated.result.response.usageMetadata ?? null };
        Object.assign(reservation, record);
        return { audio, split, record: reservation };
      } catch (error) {
        const http = generated?.http;
        Object.assign(reservation, { finishedAt: new Date(now()).toISOString(), outcome: "error", status: http?.status ?? error.customErrorData?.status ?? null, latencyMs: Math.round((monotonic() - start) * 100) / 100, error: describeError(error, http, config.secrets, now()) });
        const validationFailure = http?.status === 200;
        manifest.updatedAt = new Date(now()).toISOString();
        await writeJson(manifestPath, manifest);
        return { record: reservation, failure: validationFailure ? error : undefined };
      }
    }
    async function finish(record) {
      manifest.lastFinishedAt = now();
      manifest.nextAllowedAt = now() + Math.max(options.delayMs, record.error?.retryDelayMs ?? 0);
      manifest.updatedAt = new Date(now()).toISOString();
      await writeJson(manifestPath, manifest);
    }
    async function waitForTake(take) {
      for (;;) {
        const recent = manifest.requests.filter(request => Date.parse(request.startedAt) > now() - 60_000);
        let tokens = recent.reduce((sum, request) => sum + request.inputSize.tokenUpperBound, take.inputSize.tokenUpperBound);
        let budgetAt = now();
        for (const request of recent) {
          if (tokens <= TOKENS_PER_MINUTE) break;
          tokens -= request.inputSize.tokenUpperBound;
          budgetAt = Math.max(budgetAt, Date.parse(request.startedAt) + 60_000);
        }
        const next = Math.max(budgetAt, manifest.nextAllowedAt, manifest.lastFinishedAt ? manifest.lastFinishedAt + options.delayMs : 0);
        if (next <= now()) return;
        emit(`Waiting ${Math.ceil(next - now())} ms before ${take.id}`);
        await wait(Math.min(next - now(), 30_000));
      }
    }
    if (options.mode === "one") {
      const language = options.languages[0];
      const { audio, record, failure } = await attempt({ id: `one-${timestamp}`, text: LANGUAGES[language].short, languageCode: language });
      if (audio) {
        await saveTake({ id: record.takeId }, audio, undefined, {}, record);
        record.wavFile = `${record.takeId}.wav`;
        record.pcmFile = `${record.takeId}.pcm`;
      }
      await finish(record);
      emit(record);
      if (failure) throw failure;
      return { ok: record.outcome === "ok", calls, record };
    }
    if (options.mode === "probe") {
      const report = { model: options.model, voice: options.voice, language: options.languages[0], createdAt: new Date(now()).toISOString(), calls: manifest.requests };
      for (let index = 0; index < 20; index++) {
        const { audio, record, failure } = await attempt({ id: `probe-${index + 1}`, text: LANGUAGES[report.language].short, languageCode: report.language });
        record.call = index + 1;
        if (audio) record.outcome = "ok";
        await finish(record);
        emit(record);
        if (failure) throw failure;
        if (record.status === 429) break;
      }
      emit(`Saved ${report.calls.length} calls to ${manifestPath}`);
      return { ok: report.calls.every(record => record.outcome === "ok"), calls, report };
    }
    for (const take of manifest.takes.filter(take => options.languages.includes(take.lang))) {
      if (manifest.completed[take.id]) continue;
      await waitForTake(take);
      let attempted = await attempt(take);
      await finish(attempted.record);
      let rateLimited = false;
      if (attempted.record.status === 429 && options.mode === "batch") {
        rateLimited = true;
        emit({ takeId: take.id, ...attempted.record });
        await waitForTake(take);
        attempted = await attempt(take);
        await finish(attempted.record);
      }
      const { audio, split, record, failure } = attempted;
      if (audio) await saveTake(take, audio, split, {}, record);
      await persist(join(output, `review-${take.lang}.html`), reviewHtml(manifest, take.lang));
      emit({ takeId: take.id, ...record });
      if (failure) throw failure;
      if (rateLimited) return { ok: manifest.takes.filter(selected => options.languages.includes(selected.lang)).every(selected => manifest.completed[selected.id]), calls, stoppedAt: take.id, reason: "rate-limited" };
      if (!audio) return { ok: false, calls, stoppedAt: take.id };
    }
    return { ok: true, calls };
  } catch (error) {
    if (error instanceof Error) error.message = redact(error.message, config.secrets);
    throw error;
  } finally {
    try {
      if (client) {
        try { await client.close(); }
        catch (error) {
          emit({ outcome: "cleanup-error", error: describeError(error, undefined, config.secrets, now()) });
          throw new Error(redact(error.message, config.secrets));
        }
      }
    } finally {
      for (const [signal, handler] of signals) runtime.off(signal, handler);
      await releaseLock();
    }
  }
}

export async function main(args, dependencies = {}) {
  let secrets = [];
  try {
    const options = parseOptions(args);
    if (options.help) {
      (dependencies.log ?? console.log)("node voice/p3.mjs --config <env-path> --mode one|probe|clips|batch [--lang en,fr,sw,hi,ha,ny] --i-understand-this-is-live [--model <id>] [--voice <name>] [--delay-ms <milliseconds>] [--resume] [--retry-failed] [--accept-raw-loss]\nnode voice/p3.mjs --mode recover --raw <saved-response.bin>\nnode voice/p3.mjs --mode resplit [--model <id>] [--lang en,fr,sw,hi,ha,ny]");
      return 0;
    }
    if (["recover", "resplit"].includes(options.mode)) return (await runP3(options, dependencies)).ok ? 0 : 1;
    const config = await readConfig(options.configPath, dependencies.environment);
    secrets = config.secrets;
    return (await runP3(options, { ...dependencies, config })).ok ? 0 : 1;
  } catch (error) {
    (dependencies.error ?? console.error)(redact(error.message, secrets));
    return 1;
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) process.exitCode = await main(process.argv.slice(2));
