import assert from "node:assert/strict";
import test from "node:test";
import { reviewHtml } from "../p3.mjs";

const specs = Array.from({ length: 20 }, (_, index) => ({
  id: `en-${String(index + 1).padStart(2, "0")}`,
  lang: "en", profile: "USD_DOT", minorUnits: String(index * 100),
  amountWords: `synthetic amount ${index}`, text: `The amount is synthetic amount ${index}.`,
}));
const manifest = {
  mode: "batch", model: "Offline synthetic fixture", voice: "Test tone", updatedAt: "Offline fixture",
  specs, takes: [{ id: "batch-en", lang: "en", clipIds: specs.map(clip => clip.id) }],
  completed: { "batch-en": {
    wavFile: "batch-en.wav", pcmFile: "batch-en.pcm", wavSha256: "whole fixture hash",
    review: "segments", segmentCount: 20,
    segments: specs.map(clip => ({ clipId: clip.id, wavFile: `${clip.id}.wav`, pcmFile: `${clip.id}.pcm`, wavSha256: `${clip.id} fixture hash` })),
  } },
};

test("batch review offers the whole take and all twenty segment players and decisions", () => {
  const page = reviewHtml(manifest, "en");
  assert.match(page, /src="batch-en\.wav"/);
  assert.equal((page.match(/<audio /g) ?? []).length, 21);
  assert.equal((page.match(/value="approve"/g) ?? []).length, 20);
  assert.equal((page.match(/value="reject"/g) ?? []).length, 20);
  for (const clip of specs) assert.ok(page.includes(`src="${clip.id}.wav"`));
  assert.match(page, /whole fixture hash/);
  assert.match(page, /en-01 fixture hash/);
});

test("wrong segment count keeps whole playback and per-amount review without fictitious segments", () => {
  const whole = structuredClone(manifest);
  Object.assign(whole.completed["batch-en"], { review: "review whole", segmentCount: 19, segments: [] });
  const page = reviewHtml(whole, "en");
  assert.equal((page.match(/<audio /g) ?? []).length, 1);
  assert.equal((page.match(/value="approve"/g) ?? []).length, 20);
  assert.equal((page.match(/value="reject"/g) ?? []).length, 20);
  assert.match(page, /Review whole/i);
  assert.ok(!page.includes('src="en-01.wav"'));
});

test("review sheet restricts file media while retaining its network-denying CSP", () => {
  const page = reviewHtml(manifest, "en");
  assert.match(page, /default-src 'none'/);
  assert.match(page, /media-src 'self'(?: file:)?;/);
  assert.match(page, /base-uri 'none'/);
  assert.match(page, /form-action 'none'/);
  assert.ok(!page.includes("media-src *"));
});
