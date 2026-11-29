import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, firefox } from "../../web/node_modules/playwright/index.mjs";
import { spell, spellAmount } from "../../engine/ts/dist/index.js";
import { batchSpecs, clipSpecs, reviewHtml } from "../p3.mjs";
import { chunk, fmt, wave } from "./fixtures.mjs";

const output = fileURLToPath(new URL("../out/review-browser/", import.meta.url));
const browsers = { chromium, firefox };
const selected = (process.env.MARRA_REVIEW_BROWSERS ?? "chromium,firefox").split(",");
assert.ok(selected.length && selected.every(name => Object.hasOwn(browsers, name)), "MARRA_REVIEW_BROWSERS must name chromium or firefox");
await mkdir(output, { recursive: true });
const pcm = Buffer.alloc(48_000);
for (let frame = 0; frame < 24_000; frame++) pcm.writeInt16LE(Math.round(5000 * Math.sin(frame * 2 * Math.PI * 440 / 24_000)), frame * 2);
const wav = wave([chunk("fmt ", fmt()), chunk("data", pcm)]);
const wavSha256 = createHash("sha256").update(wav).digest("hex");
const specs = clipSpecs(spellAmount).filter(clip => clip.lang === "en");
const takes = batchSpecs(spellAmount, spell).filter(take => take.lang === "en");
const segments = specs.map(clip => ({ clipId: clip.id, wavFile: `${clip.id}.wav`, pcmFile: `${clip.id}.pcm`, wavSha256 }));
await writeFile(resolve(output, "batch-en.wav"), wav);
await Promise.all(segments.map(segment => writeFile(resolve(output, segment.wavFile), wav)));
const base = {
  model: "Offline synthetic PCM fixtures; no TTS call", voice: "Test tone", updatedAt: "Offline browser regression",
  specs,
};
const fixtures = {
  segments: { ...base, mode: "batch", takes, completed: { "batch-en": { wavFile: "batch-en.wav", wavSha256, review: "segments", segmentCount: 20, segments } } },
  whole: { ...base, mode: "batch", takes, completed: { "batch-en": { wavFile: "batch-en.wav", wavSha256, review: "review whole", segmentCount: 19, segments: [] } } },
  clips: { ...base, mode: "clips", completed: Object.fromEntries(segments.map(segment => [segment.clipId, segment])) },
};
for (const [name, manifest] of Object.entries(fixtures)) await writeFile(resolve(output, `${name}.html`), reviewHtml(manifest, "en"));

const results = [];
for (const name of selected) {
  const browser = await browsers[name].launch({ headless: true });
  try {
    const context = await browser.newContext({ acceptDownloads: true });
    const network = [];
    await context.route(/^https?:/, route => { network.push(route.request().url()); return route.abort(); });
    for (const fixture of Object.keys(fixtures)) {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(pathToFileURL(resolve(output, `${fixture}.html`)).href);
      const firstTranscript = await page.locator("article p").first().textContent();
      assert.equal(firstTranscript, fixture === "clips" ? specs[0].text : takes[0].entries[0].text);
      assert.ok(!firstTranscript.includes("zero cents"));
      await page.evaluate(() => {
        window.cspViolations = [];
        document.addEventListener("securitypolicyviolation", event => window.cspViolations.push(event.effectiveDirective));
      });
      assert.equal(await page.locator("audio").count(), fixture === "segments" ? 21 : fixture === "whole" ? 1 : 20);
      const playbacks = [];
      for (let index = 0; index < await page.locator("audio").count(); index++) {
        const audio = page.locator("audio").nth(index);
        await audio.evaluate(element => element.play());
        await page.waitForFunction(index => document.querySelectorAll("audio")[index].currentTime > 0, index, { timeout: 10_000 });
        playbacks.push(await audio.evaluate(element => ({ currentTime: element.currentTime, duration: element.duration, error: element.error?.code ?? null })));
        await audio.evaluate(element => element.pause());
      }
      await page.locator('input[name="en-01"][value="approve"]').check();
      await page.locator('input[name="en-02"][value="reject"]').check();
      await page.locator('textarea[name="en-01-notes"]').fill("Offline browser check");
      const downloadPromise = page.waitForEvent("download");
      await page.locator("#save").click();
      const download = await downloadPromise;
      const decisionsPath = resolve(output, `${name}-${fixture}-decisions.json`);
      await download.saveAs(decisionsPath);
      const decisions = JSON.parse(await readFile(decisionsPath, "utf8"));
      assert.equal(decisions.clips[0].decision, "approve");
      assert.equal(decisions.clips[0].notes, "Offline browser check");
      assert.equal(decisions.clips[1].decision, "reject");
      assert.equal(decisions.clips[2].decision, "pending");
      for (const width of [1280, 375, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => scrollTo(0, 0));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}/${fixture}/${width}: horizontal overflow`);
        await page.screenshot({ path: resolve(output, `${name}-${fixture}-${width}.png`) });
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(await page.evaluate(() => window.cspViolations), []);
      results.push({ browser: name, version: browser.version(), fixture, protocol: "file:", players: playbacks.length, playbacks, widths: [1280, 375, 320], decisions: "passed", cspViolations: 0 });
      await page.close();
    }
    assert.deepEqual(network, [], "Review sheet attempted network access");
    await context.close();
  } finally { await browser.close(); }
}
await writeFile(resolve(output, `results-${selected.join("-")}.json`), `${JSON.stringify(results, null, 2)}\n`);
for (const result of results) console.log(JSON.stringify({ ...result, playbacks: `${result.playbacks.length} players advanced without media errors` }));
