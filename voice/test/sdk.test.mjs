import assert from "node:assert/strict";
import test from "node:test";
import { createClient, describeError, retryDelay, loadSdk, redact } from "../sdk.mjs";
import { inputSize } from "../p3.mjs";
import { sdkMock, wave } from "./fixtures.mjs";

const config = { firebase: { projectId: "voice-unit-only", apiKey: "unit-key", appId: "1:123:web:unit" } };
const options = { model: "gemini-3.8-flash-tts", voice: "Kore" };

test("mock SDK gets the exact Web request shape without unsupported config", async () => {
  const sdk = sdkMock();
  const client = await createClient(config, options, sdk);
  await client.generate("The amount is one naira.", "ha");
  await client.generate("The amount is two naira.", "ha");
  assert.deepEqual(sdk.calls.find(value => value[0] === "getGenerativeModel")[2], {
    model: options.model,
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } }, languageCode: "ha" } },
  });
  assert.deepEqual(sdk.calls.find(value => value[0] === "generateContent")[1], [{ type: "text", text: "The amount is one naira." }]);
  assert.equal(sdk.calls.filter(value => value[0] === "getGenerativeModel").length, 1);
  assert.ok(sdk.calls.find(value => value[0] === "getAI")[2].backend instanceof sdk.GoogleAIBackend);
  await client.close();
  assert.equal(sdk.calls.at(-1)[0], "deleteApp");
});

test("a supplied App Check token uses the supported FirebaseServerApp settings", async () => {
  const sdk = sdkMock();
  const client = await createClient({ ...config, appCheckToken: "synthetic-token" }, options, sdk);
  assert.deepEqual(sdk.calls[0], ["initializeServerApp", config.firebase, { appCheckToken: "synthetic-token", automaticDataCollectionEnabled: false }]);
  await client.close();
});

test("batch pacing is a TextPart speechMetadata style, never spoken prompt instructions", async () => {
  const sdk = sdkMock();
  const client = await createClient(config, options, sdk);
  await client.generate("One. The amount is one dollar.\n<long pause>\nTwo. The amount is two dollars.", "en", "Clear, measured speech.");
  assert.deepEqual(sdk.calls.find(value => value[0] === "generateContent")[1], [{
    type: "text", text: "One. The amount is one dollar.\n<long pause>\nTwo. The amount is two dollars.",
    speechMetadata: { style: "Clear, measured speech." },
  }]);
  await client.close();
});

test("HTTP 200 bytes survive a later SDK JSON parsing failure", async () => {
  const sdk = await loadSdk();
  const original = globalThis.fetch;
  const bytes = Buffer.from('{"candidates": malformed response');
  globalThis.fetch = async () => new Response(bytes, { status: 200, headers: { "content-type": "application/json", "x-fixture": "retained" } });
  try {
    const client = await createClient(config, options, sdk);
    const result = await client.generate("Synthetic test.", "en");
    assert.ok(result.error);
    assert.equal(result.http.status, 200);
    assert.deepEqual(result.raw.bytes, bytes);
    assert.equal(result.raw.metadata.headers["x-fixture"], "retained");
    assert.equal(result.raw.metadata.status, 200);
    await client.close();
  } finally { globalThis.fetch = original; }
});

test("HTTP Retry-After and SDK details are recorded, secrets redacted, fetch restored on errors", async () => {
  const original = globalThis.fetch;
  const mockFetch = async () => new Response(JSON.stringify({ error: { code: 429, message: "unit-key synthetic-token", details: [{ retryDelay: "2.5s" }] } }), { status: 429, headers: { "retry-after": "7" } });
  globalThis.fetch = mockFetch;
  const sdk = sdkMock(async () => {
    const reply = await fetch("https://never-network.invalid");
    const body = await reply.json();
    throw Object.assign(new Error(body.error.message), { code: "fetch-error", customErrorData: { status: 429, errorDetails: body.error.details } });
  });
  try {
    const client = await createClient(config, options, sdk);
    const attempt = await client.generate("Synthetic test.", "en");
    assert.equal(globalThis.fetch, mockFetch);
    const error = describeError(attempt.error, attempt.http, ["unit-key", "synthetic-token"], 0);
    assert.equal(error.status, 429);
    assert.equal(error.retryAfter, "7");
    assert.equal(error.retryDelayMs, 7000);
    assert.equal(error.message, "[redacted] [redacted]");
    assert.ok(!JSON.stringify(error).includes("unit-key"));
    assert.ok(!JSON.stringify(error).includes("synthetic-token"));
    await client.close();
  } finally { globalThis.fetch = original; }
});

test("RetryInfo and HTTP dates determine the largest nonnegative wait", () => {
  assert.equal(retryDelay({ customErrorData: { errorDetails: [{ retryDelay: "4.2s" }] } }, {}, 0), 4200);
  assert.equal(retryDelay({}, { retryAfter: "Thu, 01 Jan 1970 00:00:10 GMT" }, 3000), 7000);
  assert.equal(retryDelay({}, { retryAfter: "invalid" }, 0), 0);
  assert.equal(retryDelay({}, { retryAfter: "Thu, 01 Jan 1970 00:00:00 GMT" }, 3000), 0);
});

test("response-sized retry details do not exhaust the argument stack", () => {
  const errorDetails = Array.from({ length: 200_000 }, () => ({ retryDelay: "1s" }));
  errorDetails.push({ retryDelay: "4.2s" }, { retryDelay: "9".repeat(400) + "s" });
  assert.equal(retryDelay({ customErrorData: { errorDetails } }, { retryAfter: "2" }, 0), 4200);
});

test("deep response objects redact secrets without recursive stack growth", () => {
  let input = { token: "hidden", message: "unit/key unit%2Fkey", keep: null };
  for (let depth = 0; depth < 20_000; depth++) input = { child: [input] };
  let result = redact(input, ["unit/key"]);
  assert.notEqual(result, input);
  for (let depth = 0; depth < 20_000; depth++) result = result.child[0];
  assert.deepEqual(result, { token: "[redacted]", message: "[redacted] [redacted]", keep: null });
  assert.equal(redact("unit/key", ["unit/key"]), "[redacted]");
  assert.equal(redact(42), 42);
  const special = redact(JSON.parse('{"__proto__":{"message":"unit/key"},"ok":true}'), ["unit/key"]);
  assert.equal(Object.getPrototypeOf(special), Object.prototype);
  assert.deepEqual(Object.keys(special), ["__proto__", "ok"]);
  assert.deepEqual(special.__proto__, { message: "[redacted]" });
});

test("actual pinned SDK uses mocked HTTP only for successful unary TTS", async () => {
  const sdk = await loadSdk();
  const original = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), init });
    return new Response(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ inlineData: { mimeType: "audio/wav", data: wave().toString("base64") } }] }, finishReason: "STOP" }] }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const client = await createClient(config, options, sdk);
    const attempt = await client.generate("Synthetic test.", "en");
    assert.equal(attempt.error, undefined);
    assert.equal(attempt.http.status, 200);
    assert.equal(attempt.result.response.inlineDataParts()[0].inlineData.mimeType, "audio/wav");
    assert.equal(requests.length, 1);
    const request = JSON.parse(requests[0].init.body);
    assert.deepEqual(request.contents, [{ role: "user", parts: [{ text: "Synthetic test." }] }]);
    assert.deepEqual(request.generationConfig, { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } }, languageCode: "en" } });
    assert.equal(requests[0].url, "https://firebasevertexai.googleapis.com/v1beta/projects/voice-unit-only/models/gemini-3.8-flash-tts:generateContent");
    await client.close();
  } finally { globalThis.fetch = original; }
});

test("actual SDK preserves batch style and agrees with the recorded serialized request size", async () => {
  const sdk = await loadSdk();
  const original = globalThis.fetch;
  const text = "ɗaya. Adadin kuɗin shi ne naira ɗaya.\n<long pause>\nbiyu. Adadin kuɗin shi ne naira biyu.";
  const style = "Clear, measured speech.";
  let body;
  const usageMetadata = { promptTokenCount: 33, candidatesTokenCount: 48, totalTokenCount: 81 };
  globalThis.fetch = async (url, init) => {
    body = init.body;
    return new Response(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ inlineData: { mimeType: "audio/wav", data: wave().toString("base64") } }] }, finishReason: "STOP" }], usageMetadata }), { status: 200 });
  };
  try {
    const client = await createClient(config, options, sdk);
    const generated = await client.generate(text, "ha", style);
    assert.equal(generated.error, undefined);
    assert.deepEqual(JSON.parse(body).contents[0].parts[0], { text, speechMetadata: { style } });
    assert.deepEqual(JSON.parse(body).safetySettings, []);
    assert.equal(inputSize(text, style, "ha", "Kore").requestUtf8Bytes, Buffer.byteLength(body));
    assert.deepEqual(generated.result.response.usageMetadata, usageMetadata);
    await client.close();
  } finally { globalThis.fetch = original; }
});

test("actual SDK 429 keeps full error details and the otherwise discarded Retry-After", async () => {
  const sdk = await loadSdk();
  const original = globalThis.fetch;
  let count = 0;
  const body = { error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "unit-key exceeded quota", details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "6s" }] } };
  const mockedFetch = async () => { count++; return new Response(JSON.stringify(body), { status: 429, statusText: "Too Many Requests", headers: { "retry-after": "8", "content-type": "application/json" } }); };
  globalThis.fetch = mockedFetch;
  try {
    const client = await createClient(config, options, sdk);
    const result = await client.generate("Synthetic test.", "en");
    assert.equal(result.http.status, 429);
    assert.equal(result.http.retryAfter, "8");
    assert.equal(result.error.customErrorData.status, 429);
    assert.deepEqual(result.error.customErrorData.errorDetails, body.error.details);
    assert.equal(describeError(result.error, result.http, ["unit-key"], 0).retryDelayMs, 8000);
    assert.ok(!JSON.stringify(describeError(result.error, result.http, ["unit-key"], 0)).includes("unit-key"));
    assert.equal(count, 1);
    assert.equal(globalThis.fetch, mockedFetch);
    await client.close();
  } finally { globalThis.fetch = original; }
});

test("actual SDK transports the supplied synthetic App Check JWT only as a header", async () => {
  const sdk = await loadSdk();
  const original = globalThis.fetch;
  const token = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify({ exp: 4_000_000_000 })).toString("base64url")}.fixture-signature`;
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), headers: init.headers, body: init.body });
    return new Response(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ inlineData: { mimeType: "audio/wav", data: wave().toString("base64") } }] }, finishReason: "STOP" }] }), { status: 200 });
  };
  try {
    const client = await createClient({ ...config, appCheckToken: token }, options, sdk);
    const result = await client.generate("Synthetic test.", "ha");
    assert.equal(result.error, undefined);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].headers.get("X-Firebase-AppCheck"), token);
    assert.ok(!requests[0].url.includes(token));
    assert.ok(!requests[0].body.includes(token));
    await client.close();
  } finally { globalThis.fetch = original; }
});

test("HTTP 200 is durably saved before the SDK can parse the response", async () => {
  const original = globalThis.fetch;
  const bytes = Buffer.from('{"fixture":"paid response"}');
  let saved = false;
  globalThis.fetch = async () => new Response(bytes, { status: 200 });
  const sdk = sdkMock(async () => {
    const reply = await fetch("https://never-network.invalid");
    assert.equal(saved, true, "the saver must finish before Fetch returns to the SDK");
    await reply.json();
    return { response: { inlineDataParts: () => [] } };
  });
  try {
    const client = await createClient(config, options, sdk);
    const generated = await client.generate("Synthetic test.", "en", undefined, async raw => {
      assert.deepEqual(raw.bytes, bytes);
      assert.equal(raw.metadata.status, 200);
      saved = true;
    });
    assert.equal(generated.error, undefined);
    assert.equal(saved, true);
    await client.close();
  } finally { globalThis.fetch = original; }
});
