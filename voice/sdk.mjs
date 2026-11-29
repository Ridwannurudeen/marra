import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const webRequire = createRequire(new URL("../web/package.json", import.meta.url));

export const MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];
export const VOICES = [
  "Achernar", "Achird", "Algenib", "Algieba", "Alnilam", "Aoede", "Autonoe", "Callirrhoe", "Charon", "Despina",
  "Enceladus", "Erinome", "Fenrir", "Gacrux", "Iapetus", "Kore", "Laomedeia", "Leda", "Orus", "Puck",
  "Pulcherrima", "Rasalgethi", "Sadachbia", "Sadaltager", "Schedar", "Sulafat", "Umbriel", "Vindemiatrix", "Zephyr", "Zubenelgenubi",
];

export async function loadSdk() {
  const packageInfo = JSON.parse(await readFile(webRequire.resolve("firebase/package.json"), "utf8"));
  if (packageInfo.version !== "13.4.0") throw new Error("P3 requires the pinned firebase 13.4.0 SDK in web/node_modules");
  const [app, ai] = await Promise.all([
    import(pathToFileURL(webRequire.resolve("firebase/app")).href),
    import(pathToFileURL(webRequire.resolve("firebase/ai")).href),
  ]);
  return { ...app, ...ai };
}

export function redact(value, secrets = []) {
  const root = {};
  const pending = [{ value, target: root, key: "value" }];
  while (pending.length) {
    const { value: item, target, key, redacted } = pending.pop();
    let result = item;
    if (redacted) result = "[redacted]";
    else if (typeof item === "string") {
      for (const secret of secrets) {
        if (secret) {
          result = result.replaceAll(secret, "[redacted]");
          result = result.replaceAll(encodeURIComponent(secret), "[redacted]");
        }
      }
    } else if (Array.isArray(item)) {
      result = new Array(item.length);
      for (let index = item.length - 1; index >= 0; index--) {
        if (index in item) pending.push({ value: item[index], target: result, key: index });
      }
    } else if (item && typeof item === "object") {
      result = {};
      const entries = Object.entries(item);
      for (let index = entries.length - 1; index >= 0; index--) {
        const [key, value] = entries[index];
        pending.push({ value, target: result, key, redacted: /^(authorization|x-goog-api-key|x-firebase-appcheck|token|apiKey)$/i.test(key) });
      }
    }
    Object.defineProperty(target, key, { value: result, enumerable: true, configurable: true, writable: true });
  }
  return root.value;
}

export function retryDelay(error, http, now) {
  const waits = [];
  const header = http?.retryAfter;
  if (typeof header === "string") {
    if (/^\d+(?:\.\d+)?$/.test(header.trim())) waits.push(Number(header) * 1000);
    else {
      const date = Date.parse(header);
      if (Number.isFinite(date)) waits.push(date - now);
    }
  }
  for (const detail of error?.customErrorData?.errorDetails ?? []) {
    if (typeof detail.retryDelay === "string" && /^\d+(?:\.\d+)?s$/.test(detail.retryDelay)) {
      waits.push(Number(detail.retryDelay.slice(0, -1)) * 1000);
    }
  }
  return waits.reduce((maximum, wait) => Number.isFinite(wait) ? Math.max(maximum, wait) : maximum, 0);
}

export function describeError(error, http, secrets = [], now = Date.now()) {
  return redact({
    name: error?.name ?? "Error",
    code: error?.code ?? null,
    message: error?.message ?? String(error),
    stack: error?.stack ?? null,
    customErrorData: error?.customErrorData ?? null,
    cause: error?.cause ? { name: error.cause.name, code: error.cause.code, message: error.cause.message } : null,
    status: http?.status ?? error?.customErrorData?.status ?? null,
    statusText: http?.statusText ?? error?.customErrorData?.statusText ?? null,
    retryAfter: http?.retryAfter ?? null,
    retryDelayMs: retryDelay(error, http, now),
    responseError: http?.responseError ?? null,
  }, secrets);
}

export async function createClient(config, options, sdk) {
  sdk ??= await loadSdk();
  const app = config.appCheckToken
    ? sdk.initializeServerApp(config.firebase, { appCheckToken: config.appCheckToken, automaticDataCollectionEnabled: false })
    : sdk.initializeApp(config.firebase, { name: "marra-p3", automaticDataCollectionEnabled: false });
  const ai = sdk.getAI(app, { backend: new sdk.GoogleAIBackend() });
  const models = new Map();
  return {
    async generate(text, languageCode, style, saveResponse) {
      if (!models.has(languageCode)) {
        models.set(languageCode, sdk.getGenerativeModel(ai, {
          model: options.model,
          generationConfig: {
            responseModalities: [sdk.ResponseModality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: options.voice } },
              languageCode,
            },
          },
        }));
      }
      const originalFetch = globalThis.fetch;
      let http;
      let raw;
      globalThis.fetch = async (url, init) => {
        const response = await originalFetch(url, init);
        http = { status: response.status, statusText: response.statusText, retryAfter: response.headers.get("retry-after") };
        if (response.status === 200) {
          raw = {
            bytes: Buffer.from(await response.clone().arrayBuffer()),
            metadata: { ...http, headers: Object.fromEntries(response.headers.entries()) },
          };
          if (saveResponse) await saveResponse(raw);
        }
        if (!response.ok) http.responseError = await response.clone().text();
        return response;
      };
      try {
        const part = { type: "text", text };
        if (style) part.speechMetadata = { style };
        const result = await models.get(languageCode).generateContent([part]);
        return { result, http, raw };
      } catch (error) {
        return { error, http, raw };
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
    close: () => sdk.deleteApp(app),
  };
}
