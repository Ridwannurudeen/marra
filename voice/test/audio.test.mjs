import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { parseWav, extractAudio, storageBudget, splitPcm, alignedSplitPcm, packWav } from "../audio.mjs";
import { chunk, fmt, wave, response, pcm16 } from "./fixtures.mjs";

test("generated standard WAV parses all format fields and exact PCM", () => {
  const parsed = parseWav(wave());
  assert.deepEqual(parsed.format, { audioFormat: 1, channels: 1, sampleRate: 24_000, byteRate: 48_000, blockAlign: 2, bitsPerSample: 16 });
  assert.deepEqual(parsed.pcm, Buffer.from([0, 0, 1, 0, 255, 127, 0, 128]));
  assert.equal(parsed.durationSeconds, 8 / 48_000);
  assert.equal(parsed.chunks[1].offset, 44);
});

test("odd JUNK and LIST chunks, extended fmt and data before fmt use chunk sizes", () => {
  const pcm = Buffer.from([1, 2, 3, 4]);
  const wav = wave([chunk("JUNK", Buffer.from([9, 8, 7])), chunk("data", pcm), chunk("fmt ", fmt({ extension: 2 })), chunk("LIST", Buffer.from("test"))]);
  const parsed = parseWav(wav);
  assert.deepEqual(parsed.pcm, pcm);
  assert.notEqual(parsed.chunks.find(value => value.id === "data").offset, 44);
});

test("typed array subviews preserve byte offsets", () => {
  const original = wave();
  const larger = Buffer.concat([Buffer.alloc(7, 255), original, Buffer.alloc(3)]);
  const view = new Uint8Array(larger.buffer, larger.byteOffset + 7, original.length);
  assert.deepEqual(parseWav(view).pcm, parseWav(original).pcm);
});

test("multiple complete data chunks concatenate in their RIFF order", () => {
  const parsed = parseWav(wave([chunk("data", Buffer.from([1, 2])), chunk("fmt ", fmt()), chunk("data", Buffer.from([3, 4]))]));
  assert.deepEqual(parsed.pcm, Buffer.from([1, 2, 3, 4]));
});

test("high-bit RIFF, WAVE and fmt lookalikes reject", () => {
  for (const offset of [0, 8, 12]) {
    const wav = wave();
    wav[offset] |= 0x80;
    assert.throws(() => parseWav(wav));
  }
});

const invalid = [
  ["not bytes", "RIFF", /must be bytes/],
  ["short header", Buffer.alloc(11), /RIFF\/WAVE/],
  ["wrong RIFF magic", Buffer.from("RIFX0000WAVE"), /RIFF\/WAVE/],
  ["missing fmt", wave([chunk("data", Buffer.alloc(2))]), /fmt and data/],
  ["missing data", wave([chunk("fmt ", fmt())]), /fmt and data/],
  ["duplicate fmt", wave([chunk("fmt ", fmt()), chunk("fmt ", fmt()), chunk("data", Buffer.alloc(2))]), /one complete fmt/],
  ["short fmt", wave([chunk("fmt ", Buffer.alloc(14)), chunk("data", Buffer.alloc(2))]), /one complete fmt/],
  ["compressed format", wave([chunk("fmt ", fmt({ audioFormat: 3 })), chunk("data", Buffer.alloc(2))]), /unsupported PCM/],
  ["partial sample", wave([chunk("fmt ", fmt()), chunk("data", Buffer.alloc(3))]), /sample frame/],
  ["individually partial data chunks", wave([chunk("fmt ", fmt()), chunk("data", Buffer.alloc(1)), chunk("data", Buffer.alloc(1))]), /sample frame/],
];
for (const [name, wav, error] of invalid) test(`rejects ${name}`, () => assert.throws(() => parseWav(wav), error));

for (const [name, mutate] of [
  ["declared RIFF length too small", value => value.writeUInt32LE(value.length - 9, 4)],
  ["declared RIFF length too large", value => value.writeUInt32LE(value.length, 4)],
  ["truncated chunk header", value => { value.writeUInt32LE(value.length - 12, 4); return value.subarray(0, value.length - 4); }],
  ["oversize chunk length", value => value.writeUInt32LE(0xffff_ffff, 40)],
  ["zero channels", value => value.writeUInt16LE(0, 22)],
  ["zero sample rate", value => value.writeUInt32LE(0, 24)],
  ["bad block alignment", value => value.writeUInt16LE(4, 32)],
  ["bad byte rate", value => value.writeUInt32LE(44_100, 28)],
  ["non-byte sample size", value => value.writeUInt16LE(12, 34)],
]) {
  test(`rejects ${name}`, () => {
    let value = wave();
    const changed = mutate(value);
    if (changed instanceof Uint8Array) value = changed;
    assert.throws(() => parseWav(value));
  });
}

test("missing odd ancillary padding rejects instead of skipping into another header", () => {
  const wav = wave([chunk("fmt ", fmt()), chunk("data", Buffer.alloc(2)), chunk("JUNK", Buffer.from([1]))]);
  const truncated = wav.subarray(0, -1);
  truncated.writeUInt32LE(truncated.length - 8, 4);
  assert.throws(() => parseWav(truncated), /padding/);
});

test("unary audio extraction validates MIME, base64 and documented format", () => {
  assert.deepEqual(extractAudio(response()).pcm, parseWav(wave()).pcm);
  assert.throws(() => extractAudio(response(wave(), "audio/l16")), /audio\/wav/);
  assert.throws(() => extractAudio({ response: { inlineDataParts: () => [] } }), /exactly one/);
  assert.throws(() => extractAudio({ response: { inlineDataParts: () => [{ inlineData: { mimeType: "audio/wav", data: "!!==" } }] } }), /base64/);
  assert.throws(() => extractAudio(response(wave([chunk("fmt ", fmt({ channels: 2 })), chunk("data", Buffer.alloc(4))]))), /24 kHz mono/);
  assert.throws(() => extractAudio(response(wave([chunk("fmt ", fmt()), chunk("data", Buffer.alloc(0))]))), /nonempty/);
});

test("unary audio extraction accepts a synthetic WAV with over 16 MiB of base64", () => {
  const pcm = Buffer.alloc(12 * 1024 * 1024, 17);
  const wav = wave([chunk("fmt ", fmt()), chunk("data", pcm)]);
  const result = response(wav);
  assert.ok(result.response.inlineDataParts()[0].inlineData.data.length >= 16 * 1024 * 1024);
  const audio = extractAudio(result);
  assert.deepEqual(audio.wav, wav);
  assert.deepEqual(audio.pcm, pcm);
  assert.equal(audio.durationSeconds, pcm.length / 48_000);
});

test("unary audio extraction rejects invalid base64 characters, length, padding and pad bits", () => {
  for (const data of ["", "A", "AAA", "AAAAA", "!!==", "AA A", "AA\nA", "AA_A", "AA-A", "AAéA", "=AAA", "A=AA", "AA=A", "A===", "====", "AA==AAAA", "AAA=AAAA", "AB==", "AAB="]) {
    assert.throws(() => extractAudio({ response: { inlineDataParts: () => [{ inlineData: { mimeType: "audio/wav", data } }] } }), /base64/, JSON.stringify(data));
  }
  for (const size of [2, 4, 6]) {
    const wav = wave([chunk("fmt ", fmt()), chunk("data", Buffer.alloc(size))]);
    assert.deepEqual(extractAudio(response(wav)).wav, wav);
  }
});

test("Firestore Bytes use PCM byte length without base64 inflation and reserve document overhead", () => {
  const pcm = Buffer.alloc(48_000);
  const format = parseWav(wave()).format;
  const require = createRequire(new URL("../../web/package.json", import.meta.url));
  const { Bytes } = require("firebase/firestore");
  assert.equal(Bytes.fromUint8Array(pcm).toUint8Array().byteLength, 48_000);
  const info = storageBudget(pcm.length, format, 1024);
  assert.equal(info.firestoreBytesValueBytes, 48_000);
  assert.equal(info.base64Characters, 64_000);
  assert.equal(info.bytesPerSecond, 48_000);
  assert.equal(info.maxPcmBytes, 1_047_552);
  assert.equal(info.maxDurationSeconds, 21.824);
  assert.equal(storageBudget(0, format).maxPcmBytes, 1_048_486);
  assert.equal(storageBudget(0, format).maxDurationSeconds, 1_048_486 / 48_000);
  assert.equal(storageBudget(2, format).base64Characters, 4);
  assert.equal(storageBudget(1_048_576, format, 1024).fitsDocumentByteBudget, false);
  assert.equal(storageBudget(1_048_488, format).fitsDocumentByteBudget, false);
  assert.equal(storageBudget(0, format, 1_048_577).fitsDocumentByteBudget, false);
  assert.throws(() => storageBudget(1, format), /storage size/);
  assert.throws(() => storageBudget(2, format, -1), /storage size/);
});

test("batch splitter preserves 20 numbered carriers, short natural pauses and low-level background noise", () => {
  const format = parseWav(wave()).format;
  const noise = duration => pcm16(duration, { amplitude: 35, noise: true });
  const carriers = Array.from({ length: 20 }, (_, index) => Buffer.concat([
    pcm16(170, { frequency: 200 + index }), noise(300), pcm16(530, { frequency: 400 + index }),
  ]));
  const pcm = Buffer.concat([noise(1500), ...carriers.flatMap(carrier => [carrier, noise(1500)])]);
  const result = splitPcm(pcm, format);
  assert.equal(result.segments.length, 20);
  assert.equal(result.frameMs, 10);
  assert.equal(result.minSilenceMs, 1200);
  assert.equal(result.paddingMs, 100);
  assert.equal(result.thresholdRms, 0.01);
  result.segments.forEach((segment, index) => {
    assert.ok(segment.pcm.includes(carriers[index]), `carrier ${index + 1} was trimmed or split`);
    assert.deepEqual(segment.pcm, pcm.subarray(segment.startFrame * format.blockAlign, segment.endFrame * format.blockAlign));
    assert.equal(segment.durationSeconds, (segment.endFrame - segment.startFrame) / format.sampleRate);
    assert.equal(segment.pcm.length % format.blockAlign, 0);
  });
});

test("batch splitter does not force a desired count or discard the source PCM", () => {
  const format = parseWav(wave()).format;
  for (const count of [1, 19, 21]) {
    const pcm = Buffer.concat(Array.from({ length: count }, () => Buffer.concat([pcm16(250), pcm16(1500, { amplitude: 0 })])));
    const original = Buffer.from(pcm);
    assert.equal(splitPcm(pcm, format).segments.length, count);
    assert.deepEqual(pcm, original);
  }
});

test("batch splitter uses long boundaries and retains shorter pauses inside one carrier", () => {
  const format = parseWav(wave()).format;
  for (const [silenceMs, expected] of [[1190, 1], [1200, 2], [1500, 2]]) {
    const pcm = Buffer.concat([pcm16(250), pcm16(silenceMs, { amplitude: 0 }), pcm16(250)]);
    const result = splitPcm(pcm, format);
    assert.equal(result.segments.length, expected, `${silenceMs} ms pause`);
    if (expected === 1) assert.deepEqual(result.segments[0].pcm, pcm);
  }
});

test("batch splitter trims leading and trailing silence with frame-aligned padding", () => {
  const format = parseWav(wave()).format;
  const pcm = Buffer.concat([pcm16(300, { amplitude: 0 }), pcm16(500), pcm16(400, { amplitude: 0 })]);
  const { segments } = splitPcm(pcm, format);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].startFrame, 4800);
  assert.equal(segments[0].endFrame, 21600);
  assert.deepEqual(segments[0].pcm, pcm.subarray(9600, 43200));
});

test("batch splitter retains clipped peaks and final incomplete analysis windows without half-sample cuts", () => {
  const format = parseWav(wave()).format;
  const pcm = Buffer.alloc(1013 * 2);
  for (let frame = 0; frame < 1013; frame += 1) pcm.writeInt16LE(frame % 2 ? -32768 : 32767, frame * 2);
  const larger = Buffer.concat([Buffer.from([123]), pcm, Buffer.from([45])]);
  const input = new Uint8Array(larger.buffer, larger.byteOffset + 1, pcm.length);
  const { segments } = splitPcm(input, format);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].startFrame, 0);
  assert.equal(segments[0].endFrame, 1013);
  assert.deepEqual(segments[0].pcm, pcm);
});

test("batch splitter finds speech on any PCM16 channel without cancelling opposite phases", () => {
  const format = parseWav(wave([chunk("fmt ", fmt({ channels: 2 })), chunk("data", Buffer.alloc(0))])).format;
  const signal = pcm16(250, { channels: 2 });
  for (let offset = 0; offset < signal.length; offset += 4) signal.writeInt16LE(-signal.readInt16LE(offset), offset + 2);
  const pcm = Buffer.concat([signal, pcm16(1500, { channels: 2, amplitude: 0 }), signal]);
  const { segments } = splitPcm(pcm, format);
  assert.equal(segments.length, 2);
  assert.ok(segments.every(segment => segment.pcm.includes(signal) && segment.pcm.length % 4 === 0));
});

test("batch splitter returns no candidates for empty PCM, silence or sub-threshold noise", () => {
  const format = parseWav(wave()).format;
  for (const pcm of [Buffer.alloc(0), pcm16(3000, { amplitude: 0 }), pcm16(3000, { amplitude: 35, noise: true })]) {
    assert.deepEqual(splitPcm(pcm, format).segments, []);
  }
});

test("batch splitter options control the documented energy threshold and pause duration", () => {
  const format = parseWav(wave()).format;
  const pcm = Buffer.concat([pcm16(100, { amplitude: 100 }), pcm16(400, { amplitude: 0 }), pcm16(100, { amplitude: 100 })]);
  assert.equal(splitPcm(pcm, format).segments.length, 0);
  const result = splitPcm(pcm, format, { thresholdRms: 0.001, minSilenceMs: 400, paddingMs: 0, frameMs: 10 });
  assert.equal(result.segments.length, 2);
  assert.equal(result.segments[0].endFrame, 2400);
  assert.equal(result.segments[1].startFrame, 12000);
});

test("batch splitter rejects invalid PCM formats, partial frames and invalid analysis settings", () => {
  const format = parseWav(wave()).format;
  assert.throws(() => splitPcm("not PCM", format), /PCM must be bytes/);
  assert.throws(() => splitPcm(Buffer.alloc(3), format), /sample frame/);
  for (const change of [{ bitsPerSample: 8 }, { audioFormat: 3 }, { channels: 0 }, { sampleRate: 0 }, { byteRate: 1 }, { blockAlign: 1 }]) {
    assert.throws(() => splitPcm(Buffer.alloc(0), { ...format, ...change }), /PCM16 format/);
  }
  for (const options of [{ thresholdRms: 0 }, { thresholdRms: 2 }, { thresholdRms: NaN }, { frameMs: 0 }, { frameMs: Infinity }, { minSilenceMs: 0 }, { minSilenceMs: 5 }, { paddingMs: -1 }, { paddingMs: 600 }]) {
    assert.throws(() => splitPcm(Buffer.alloc(0), format, options), /splitter settings/);
  }
});

test("packaged PCM segments round-trip as WAV without changing signed samples or subview offsets", () => {
  const format = parseWav(wave()).format;
  const pcm = pcm16(103);
  const larger = Buffer.concat([Buffer.alloc(7, 255), pcm, Buffer.alloc(5)]);
  const input = new Uint8Array(larger.buffer, larger.byteOffset + 7, pcm.length);
  const parsed = parseWav(packWav(input, format));
  assert.deepEqual(parsed.pcm, pcm);
  assert.deepEqual(parsed.format, format);
  assert.equal(parsed.durationSeconds, 0.103);
  assert.throws(() => packWav(Buffer.alloc(3), format), /sample frame/);
});

test("aligned splitter groups 20 items with internal candidate pauses and retains exact PCM spans", () => {
  const format = parseWav(wave([chunk("fmt ", fmt({ sampleRate: 1000 })), chunk("data", Buffer.alloc(0))])).format;
  const texts = Array.from({ length: 20 }, (_, index) => "a".repeat(19 + index * 2) + "💷");
  const silence = duration => pcm16(duration, { sampleRate: 1000, amplitude: 0 });
  const items = texts.map(text => Buffer.concat([
    pcm16([...text].length * 20, { sampleRate: 1000 }), silence(600),
    pcm16([...text].length * 20, { sampleRate: 1000 }),
  ]));
  const pcm = Buffer.concat([silence(2000), ...items.flatMap((item, index) => [item, silence(index === items.length - 1 ? 3000 : 900)])]);
  const original = Buffer.from(pcm);
  const result = alignedSplitPcm(pcm, format, texts);
  assert.equal(result.accepted, true);
  assert.equal(result.method, "expected-duration");
  assert.equal(result.segments.length, 20);
  assert.deepEqual(result.rejectionReasons, []);
  assert.equal(result.minSilenceMs, 200);
  assert.equal(result.paddingMs, 100);
  assert.equal(result.metrics.candidateRunCount, 40);
  assert.equal(result.metrics.candidateGapCount, 39);
  assert.equal(result.metrics.totalCharacters, 780);
  assert.ok(Math.abs(result.metrics.rateSecondsPerCharacter - 0.04) < 1e-12);
  assert.ok(Math.abs(result.metrics.pearsonCorrelation - 1) < 1e-12);
  assert.ok(result.metrics.durationRatios.every(ratio => Math.abs(ratio - 1) < 1e-12));
  result.metrics.segmentSpeechSeconds.forEach((seconds, index) => assert.ok(Math.abs(seconds - [...texts[index]].length * 0.04) < 1e-12));
  assert.deepEqual(result.metrics.segmentPlaybackSeconds, items.map(item => (item.length + silence(200).length) / format.byteRate));
  assert.equal(result.metrics.chosenGapSeconds.length, 19);
  assert.equal(result.metrics.weakestChosenGapSeconds, 0.9);
  assert.equal(result.metrics.strongestUnchosenGapSeconds, 0.6);
  assert.ok(Object.values(result.metrics.checks).every(Boolean));
  result.segments.forEach((segment, index) => {
    assert.deepEqual(segment.pcm, Buffer.concat([silence(100), items[index], silence(100)]));
    assert.deepEqual(segment.pcm, pcm.subarray(segment.startFrame * format.blockAlign, segment.endFrame * format.blockAlign));
    assert.equal(segment.durationSeconds, (segment.endFrame - segment.startFrame) / format.sampleRate);
  });
  assert.deepEqual(pcm, original);
});

test("aligned splitter bounds padding by the recording and neighboring speech runs", () => {
  const format = parseWav(wave()).format;
  const texts = ["a".repeat(20), "b".repeat(30), "c".repeat(40)];
  const pcm = Buffer.concat([pcm16(30, { amplitude: 0 }),
    ...texts.flatMap((text, index) => [pcm16(text.length * 20), pcm16(index === 2 ? 40 : 500, { amplitude: 0 })])]);
  const result = alignedSplitPcm(pcm, format, texts);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.segments.map(segment => [segment.startFrame, segment.endFrame]), [[0, 12720], [19920, 39120], [46320, 68880]]);
  assert.deepEqual(result.metrics.segmentSpeechSeconds, [0.4, 0.6, 0.8]);
  assert.deepEqual(result.metrics.segmentPlaybackSeconds, result.segments.map(segment => segment.durationSeconds));
  for (let index = 1; index < result.segments.length; index += 1) assert.ok(result.segments[index - 1].endFrame <= result.segments[index].startFrame);
});

test("aligned splitter finds the global duration-and-gap objective rather than forcing longest gaps", () => {
  const format = parseWav(wave([chunk("fmt ", fmt({ sampleRate: 1000 })), chunk("data", Buffer.alloc(0))])).format;
  const durations = [300, 500, 300, 700, 400, 600];
  const gaps = [220, 600, 250, 700, 300];
  const texts = ["a".repeat(10), "b".repeat(20), "c".repeat(15)];
  const pcm = Buffer.concat(durations.flatMap((duration, index) => [
    pcm16(duration, { sampleRate: 1000 }),
    pcm16(gaps[index] ?? 0, { sampleRate: 1000, amplitude: 0 }),
  ]));
  const rate = durations.reduce((sum, duration) => sum + duration / 1000, 0) / 45;
  let minimum = Infinity;
  let chosenSpeech;
  let chosenPlayback;
  let chosenGaps;
  for (let first = 1; first < durations.length - 1; first += 1) {
    for (let second = first + 1; second < durations.length; second += 1) {
      const boundaries = [0, first, second, durations.length];
      const seconds = texts.map((_, index) => {
        const start = boundaries[index];
        const end = boundaries[index + 1];
        return durations.slice(start, end).reduce((sum, duration) => sum + duration, 0) / 1000;
      });
      const selected = [gaps[first - 1] / 1000, gaps[second - 1] / 1000];
      const objective = seconds.reduce((sum, duration, index) => sum + Math.log(duration / (rate * texts[index].length)) ** 2, 0) -
        0.5 * selected.reduce((sum, gap) => sum + Math.log(gap), 0);
      if (objective < minimum) {
        minimum = objective;
        chosenSpeech = seconds;
        chosenPlayback = texts.map((_, index) => seconds[index] +
          gaps.slice(boundaries[index], boundaries[index + 1] - 1).reduce((sum, duration) => sum + duration, 0) / 1000);
        chosenGaps = selected;
      }
    }
  }
  const result = alignedSplitPcm(pcm, format, texts);
  assert.ok(Math.abs(result.metrics.objective - minimum) < 1e-12);
  result.metrics.segmentSpeechSeconds.forEach((seconds, index) => assert.ok(Math.abs(seconds - chosenSpeech[index]) < 1e-12));
  result.metrics.segmentPlaybackSeconds.forEach((seconds, index) => assert.ok(Math.abs(seconds - chosenPlayback[index]) < 1e-12));
  assert.deepEqual(result.metrics.chosenGapSeconds, chosenGaps);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.segments, []);
});

test("aligned splitter requires every chosen gap to be at least half a second", () => {
  const format = parseWav(wave()).format;
  const texts = ["a".repeat(20), "b".repeat(30), "c".repeat(40)];
  for (const gap of [490, 500]) {
    const pcm = Buffer.concat(texts.flatMap(text => [pcm16(text.length * 20), pcm16(gap, { amplitude: 0 })]));
    const result = alignedSplitPcm(pcm, format, texts);
    assert.equal(result.accepted, gap === 500);
    assert.equal(result.metrics.checks.chosenGaps, gap === 500);
    assert.equal(result.metrics.checks.gapSeparation, true);
    assert.equal(result.metrics.strongestUnchosenGapSeconds, 0);
    assert.equal(result.metrics.gapSeparationRatio, null);
    if (gap === 490) assert.deepEqual(result.rejectionReasons, ["chosenGaps"]);
  }
});

test("aligned splitter requires length ratios even when correlation and boundary gaps are strong", () => {
  const format = parseWav(wave()).format;
  const texts = ["a", "b".repeat(10), "c".repeat(20)];
  const pcm = Buffer.concat(texts.flatMap(text => [pcm16(text.length * 100 + 900), pcm16(600, { amplitude: 0 })]));
  const result = alignedSplitPcm(pcm, format, texts);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.segments, []);
  assert.ok(result.metrics.durationRatios[0] > 1.5);
  assert.ok(Math.abs(result.metrics.pearsonCorrelation - 1) < 1e-12);
  assert.deepEqual(result.rejectionReasons, ["durationRatios"]);
  const boundaryTexts = [10, 20, 30].map(length => "a".repeat(length));
  for (const first of [490, 500]) {
    const boundaryPcm = Buffer.concat([first, 1000, 5000 - first].flatMap(duration => [pcm16(duration), pcm16(600, { amplitude: 0 })]));
    const boundary = alignedSplitPcm(boundaryPcm, format, boundaryTexts);
    assert.equal(boundary.metrics.checks.durationRatios, first === 500);
    if (first === 500) assert.deepEqual(boundary.metrics.durationRatios, [0.5, 0.5, 1.5]);
  }
});

test("aligned splitter requires Pearson correlation even when every length ratio is within range", () => {
  const format = parseWav(wave()).format;
  const texts = [20, 30, 40, 50].map(length => "a".repeat(length));
  const pcm = Buffer.concat([700, 900, 800, 1000].flatMap(duration => [pcm16(duration), pcm16(600, { amplitude: 0 })]));
  const result = alignedSplitPcm(pcm, format, texts);
  assert.equal(result.accepted, false);
  assert.ok(result.metrics.durationRatios.every(ratio => ratio >= 0.5 && ratio <= 1.5));
  assert.ok(Math.abs(result.metrics.pearsonCorrelation - 0.8) < 1e-12);
  assert.deepEqual(result.rejectionReasons, ["correlation"]);
});

test("aligned splitter requires chosen gaps to exceed unchosen candidates by the full separation factor", () => {
  const format = parseWav(wave()).format;
  const texts = [20, 30, 40, 50].map(length => "a".repeat(length));
  for (const internalGap of [500, 510]) {
    const pcm = Buffer.concat(texts.flatMap(text => [
      pcm16(text.length * 30), pcm16(internalGap, { amplitude: 0 }), pcm16(text.length * 30),
      pcm16(600, { amplitude: 0 }),
    ]));
    const result = alignedSplitPcm(pcm, format, texts);
    assert.equal(result.accepted, internalGap === 500);
    assert.equal(result.metrics.weakestChosenGapSeconds, 0.6);
    assert.equal(result.metrics.strongestUnchosenGapSeconds, internalGap / 1000);
    assert.equal(result.metrics.checks.gapSeparation, internalGap === 500);
    if (internalGap === 510) assert.deepEqual(result.rejectionReasons, ["gapSeparation"]);
  }
});

test("aligned splitter falls back for too few candidates, silence and undefined Pearson correlation", () => {
  const format = parseWav(wave()).format;
  for (const pcm of [Buffer.alloc(0), pcm16(3000, { amplitude: 0 }), pcm16(3000)]) {
    const result = alignedSplitPcm(pcm, format, ["one", "longer second"]);
    assert.equal(result.accepted, false);
    assert.deepEqual(result.segments, []);
    assert.equal(result.metrics.checks.candidateCount, false);
    assert.equal(result.metrics.objective, null);
    assert.ok(result.rejectionReasons.includes("candidateCount"));
    assert.doesNotThrow(() => JSON.stringify(result));
  }
  const pcm = Buffer.concat([pcm16(500), pcm16(600, { amplitude: 0 }), pcm16(500)]);
  const result = alignedSplitPcm(pcm, format, ["one", "two"]);
  assert.equal(result.accepted, false);
  assert.equal(result.metrics.pearsonCorrelation, null);
  assert.deepEqual(result.rejectionReasons, ["correlation"]);
});

test("aligned splitter rejects invalid expected texts and preserves PCM validation", () => {
  const format = parseWav(wave()).format;
  for (const texts of [undefined, [], ["one"], ["one", ""], ["one", 2]]) {
    assert.throws(() => alignedSplitPcm(Buffer.alloc(0), format, texts), /alignment item texts/);
  }
  assert.throws(() => alignedSplitPcm(Buffer.alloc(3), format, ["one", "two"]), /sample frame/);
});
