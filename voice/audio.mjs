export function parseWav(input) {
  if (!(input instanceof Uint8Array)) throw new Error("WAV must be bytes");
  const wav = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  if (wav.length < 12 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 8, 12) !== "WAVE") {
    throw new Error("Expected a little-endian RIFF/WAVE file");
  }
  const end = wav.readUInt32LE(4) + 8;
  if (end !== wav.length) throw new Error("RIFF size does not match WAV byte length");
  const chunks = [];
  const data = [];
  let format;
  for (let offset = 12; offset < end;) {
    if (end - offset < 8) throw new Error("Truncated RIFF chunk header");
    const id = wav.toString("latin1", offset, offset + 4);
    const length = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    const next = start + length + (length % 2);
    if (next > end) throw new Error("Truncated RIFF chunk or padding");
    chunks.push({ id, offset: start, byteLength: length });
    if (id === "fmt ") {
      if (format || length < 16) throw new Error("WAV needs one complete fmt chunk");
      format = {
        audioFormat: wav.readUInt16LE(start),
        channels: wav.readUInt16LE(start + 2),
        sampleRate: wav.readUInt32LE(start + 4),
        byteRate: wav.readUInt32LE(start + 8),
        blockAlign: wav.readUInt16LE(start + 12),
        bitsPerSample: wav.readUInt16LE(start + 14),
      };
      if (format.audioFormat !== 1 || format.channels < 1 || format.sampleRate < 1 ||
          format.bitsPerSample < 8 || format.bitsPerSample % 8 !== 0 ||
          format.blockAlign !== format.channels * format.bitsPerSample / 8 ||
          format.byteRate !== format.sampleRate * format.blockAlign) {
        throw new Error("Invalid or unsupported PCM WAV format");
      }
    } else if (id === "data") {
      data.push(wav.subarray(start, start + length));
    }
    offset = next;
  }
  if (!format || data.length === 0) throw new Error("WAV needs fmt and data chunks");
  if (data.some(chunk => chunk.length % format.blockAlign !== 0)) throw new Error("PCM data ends inside a sample frame");
  const pcm = Buffer.concat(data);
  return { format, chunks, pcm, pcmBytes: pcm.length, durationSeconds: pcm.length / format.byteRate };
}

function pcm16Bytes(input, format) {
  if (!(input instanceof Uint8Array)) throw new Error("PCM must be bytes");
  if (format.audioFormat !== 1 || format.bitsPerSample !== 16 ||
      !Number.isSafeInteger(format.channels) || format.channels < 1 || format.channels > 32767 ||
      !Number.isSafeInteger(format.sampleRate) || format.sampleRate < 1 ||
      format.blockAlign !== format.channels * 2 || format.byteRate !== format.sampleRate * format.blockAlign ||
      format.byteRate > 0xffff_ffff) {
    throw new Error("Invalid or unsupported PCM16 format");
  }
  if (input.byteLength % format.blockAlign !== 0) throw new Error("PCM data ends inside a sample frame");
  return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
}

export function packWav(input, format) {
  const pcm = pcm16Bytes(input, format);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(format.audioFormat, 20);
  header.writeUInt16LE(format.channels, 22);
  header.writeUInt32LE(format.sampleRate, 24);
  header.writeUInt32LE(format.byteRate, 28);
  header.writeUInt16LE(format.blockAlign, 32);
  header.writeUInt16LE(format.bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export function splitPcm(input, format, { thresholdRms = 0.01, frameMs = 10, minSilenceMs = 1200, paddingMs = 100 } = {}) {
  const pcm = pcm16Bytes(input, format);
  const windowFrames = Math.round(frameMs * format.sampleRate / 1000);
  const silenceFrames = Math.ceil(minSilenceMs * format.sampleRate / 1000);
  const paddingFrames = Math.round(paddingMs * format.sampleRate / 1000);
  if (!Number.isFinite(thresholdRms) || thresholdRms <= 0 || thresholdRms > 1 ||
      !Number.isFinite(frameMs) || frameMs <= 0 ||
      !Number.isFinite(minSilenceMs) || minSilenceMs < frameMs ||
      !Number.isFinite(paddingMs) || paddingMs < 0 || paddingMs * 2 >= minSilenceMs ||
      !Number.isSafeInteger(windowFrames) || windowFrames < 1 ||
      !Number.isSafeInteger(silenceFrames) || silenceFrames < 1 ||
      !Number.isSafeInteger(paddingFrames)) {
    throw new Error("Invalid PCM splitter settings");
  }
  const frames = pcm.length / format.blockAlign;
  const thresholdSquared = (thresholdRms * 32768) ** 2;
  const ranges = [];
  let start;
  let speechEnd = 0;
  // Long, low-energy runs separate carriers; short pauses stay inside them.
  // These are candidates, never a forced count or a transcript alignment.
  for (let offset = 0; offset < frames; offset += windowFrames) {
    const end = Math.min(frames, offset + windowFrames);
    let audible = false;
    for (let channel = 0; channel < format.channels && !audible; channel += 1) {
      let energy = 0;
      for (let frame = offset; frame < end; frame += 1) {
        const sample = pcm.readInt16LE(frame * format.blockAlign + channel * 2);
        energy += sample * sample;
      }
      audible = energy / (end - offset) >= thresholdSquared;
    }
    if (audible) {
      if (start === undefined) start = offset;
      speechEnd = end;
    } else if (start !== undefined && end - speechEnd >= silenceFrames) {
      ranges.push([start, speechEnd]);
      start = undefined;
    }
  }
  if (start !== undefined) ranges.push([start, speechEnd]);
  const segments = ranges.map(([speechStart, end]) => {
    const startFrame = Math.max(0, speechStart - paddingFrames);
    const endFrame = Math.min(frames, end + paddingFrames);
    return {
      pcm: pcm.subarray(startFrame * format.blockAlign, endFrame * format.blockAlign),
      startFrame,
      endFrame,
      durationSeconds: (endFrame - startFrame) / format.sampleRate,
    };
  });
  return { segments, thresholdRms, frameMs, minSilenceMs, paddingMs };
}

export function alignedSplitPcm(input, format, itemTexts) {
  if (!Array.isArray(itemTexts) || itemTexts.length < 2 ||
      itemTexts.some(text => typeof text !== "string" || text.length === 0)) {
    throw new Error("Invalid alignment item texts");
  }
  const { segments: runs, ...settings } = splitPcm(input, format, { minSilenceMs: 200, paddingMs: 0 });
  const pcm = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  const characters = itemTexts.map(text => [...text].length);
  const totalCharacters = characters.reduce((sum, count) => sum + count, 0);
  const speechFrames = [0];
  for (const run of runs) speechFrames.push(speechFrames.at(-1) + run.endFrame - run.startFrame);
  const totalSpeechSeconds = speechFrames.at(-1) / format.sampleRate;
  const rate = totalSpeechSeconds / totalCharacters;
  const gaps = runs.slice(1).map((run, index) => (run.startFrame - runs[index].endFrame) / format.sampleRate);
  const parameters = {
    expectedSegments: itemTexts.length, gapPenalty: 0.5,
    minChosenGapSeconds: 0.5, minDurationRatio: 0.5, maxDurationRatio: 1.5,
    minPearsonCorrelation: 0.95, minGapSeparationRatio: 1.2,
    characterCount: "Unicode code points, including spaces and punctuation",
    segmentDuration: "sum of candidate speech-run durations (silences excluded); output spans retain internal pauses",
    playbackDuration: "first speech-run start to last speech-run end; accepted output adds up to 100 ms per side, bounded by the recording and adjacent runs",
  };
  const metrics = {
    candidateRunCount: runs.length, candidateGapCount: gaps.length,
    totalSpeechSeconds, totalCharacters, rateSecondsPerCharacter: rate,
    objective: null, pearsonCorrelation: null, durationRatios: [], segmentSpeechSeconds: [], segmentPlaybackSeconds: [],
    chosenGapSeconds: [], weakestChosenGapSeconds: null, strongestUnchosenGapSeconds: null,
    gapSeparationRatio: null,
  };
  let segments = [];
  if (runs.length >= itemTexts.length) {
    const costs = Array.from({ length: itemTexts.length + 1 }, () => new Float64Array(runs.length + 1).fill(Infinity));
    const previous = Array.from({ length: itemTexts.length + 1 }, () => new Int32Array(runs.length + 1).fill(-1));
    costs[0][0] = 0;
    for (let count = 1; count <= itemTexts.length; count += 1) {
      const expected = rate * characters[count - 1];
      for (let end = count; end <= runs.length - (itemTexts.length - count); end += 1) {
        for (let start = count - 1; start < end; start += 1) {
          const seconds = (speechFrames[end] - speechFrames[start]) / format.sampleRate;
          const score = costs[count - 1][start] + Math.log(seconds / expected) ** 2 -
            (start === 0 ? 0 : parameters.gapPenalty * Math.log(gaps[start - 1]));
          if (score < costs[count][end]) {
            costs[count][end] = score;
            previous[count][end] = start;
          }
        }
      }
    }
    const groups = new Array(itemTexts.length);
    let end = runs.length;
    for (let count = itemTexts.length; count > 0; count -= 1) {
      const start = previous[count][end];
      groups[count - 1] = [start, end];
      end = start;
    }
    segments = groups.map(([start, end]) => {
      const startFrame = runs[start].startFrame;
      const endFrame = runs[end - 1].endFrame;
      return {
        pcm: pcm.subarray(startFrame * format.blockAlign, endFrame * format.blockAlign),
        startFrame, endFrame, durationSeconds: (endFrame - startFrame) / format.sampleRate,
      };
    });
    const chosen = new Set(groups.slice(1).map(([start]) => start - 1));
    metrics.objective = costs[itemTexts.length][runs.length];
    metrics.segmentSpeechSeconds = groups.map(([start, end]) => (speechFrames[end] - speechFrames[start]) / format.sampleRate);
    metrics.segmentPlaybackSeconds = segments.map(segment => segment.durationSeconds);
    metrics.durationRatios = metrics.segmentSpeechSeconds.map((seconds, index) => seconds / (rate * characters[index]));
    metrics.chosenGapSeconds = gaps.filter((_, index) => chosen.has(index));
    metrics.weakestChosenGapSeconds = Math.min(...metrics.chosenGapSeconds);
    metrics.strongestUnchosenGapSeconds = gaps.reduce((strongest, gap, index) => chosen.has(index) ? strongest : Math.max(strongest, gap), 0);
    if (metrics.strongestUnchosenGapSeconds > 0) {
      metrics.gapSeparationRatio = metrics.weakestChosenGapSeconds / metrics.strongestUnchosenGapSeconds;
    }
    const meanCharacters = totalCharacters / itemTexts.length;
    const meanSeconds = totalSpeechSeconds / itemTexts.length;
    let covariance = 0;
    let characterVariance = 0;
    let durationVariance = 0;
    for (let index = 0; index < itemTexts.length; index += 1) {
      const characterDelta = characters[index] - meanCharacters;
      const durationDelta = metrics.segmentSpeechSeconds[index] - meanSeconds;
      covariance += characterDelta * durationDelta;
      characterVariance += characterDelta ** 2;
      durationVariance += durationDelta ** 2;
    }
    if (characterVariance > 0 && durationVariance > 0) {
      metrics.pearsonCorrelation = Math.max(-1, Math.min(1, covariance / Math.sqrt(characterVariance * durationVariance)));
    }
  }
  metrics.checks = {
    candidateCount: runs.length >= itemTexts.length,
    chosenGaps: metrics.weakestChosenGapSeconds !== null && metrics.weakestChosenGapSeconds >= parameters.minChosenGapSeconds,
    durationRatios: metrics.durationRatios.length === itemTexts.length && metrics.durationRatios.every(ratio => ratio >= parameters.minDurationRatio && ratio <= parameters.maxDurationRatio),
    correlation: metrics.pearsonCorrelation !== null && metrics.pearsonCorrelation >= parameters.minPearsonCorrelation,
    gapSeparation: metrics.weakestChosenGapSeconds !== null && metrics.weakestChosenGapSeconds >= parameters.minGapSeparationRatio * metrics.strongestUnchosenGapSeconds,
  };
  const rejectionReasons = Object.entries(metrics.checks).filter(([, passed]) => !passed).map(([name]) => name);
  const accepted = rejectionReasons.length === 0;
  if (accepted) {
    const paddingFrames = Math.round(0.1 * format.sampleRate);
    segments = segments.map(segment => {
      const first = runs.findIndex(run => run.startFrame === segment.startFrame);
      const last = runs.findIndex(run => run.endFrame === segment.endFrame);
      const startFrame = Math.max(0, runs[first - 1]?.endFrame ?? 0, segment.startFrame - paddingFrames);
      const endFrame = Math.min(pcm.length / format.blockAlign, runs[last + 1]?.startFrame ?? pcm.length / format.blockAlign, segment.endFrame + paddingFrames);
      return {
        pcm: pcm.subarray(startFrame * format.blockAlign, endFrame * format.blockAlign),
        startFrame, endFrame, durationSeconds: (endFrame - startFrame) / format.sampleRate,
      };
    });
    metrics.segmentPlaybackSeconds = segments.map(segment => segment.durationSeconds);
  }
  return { ...settings, paddingMs: 100, method: "expected-duration", parameters, metrics, accepted, rejectionReasons, segments: accepted ? segments : [] };
}

export function storageBudget(pcmBytes, format, documentOverheadBytes = 0) {
  if (!Number.isSafeInteger(pcmBytes) || pcmBytes < 0 ||
      !Number.isSafeInteger(documentOverheadBytes) || documentOverheadBytes < 0 ||
      !Number.isSafeInteger(format.byteRate) || format.byteRate < 1 ||
      !Number.isSafeInteger(format.blockAlign) || format.blockAlign < 1 || pcmBytes % format.blockAlign !== 0) {
    throw new Error("Invalid PCM storage size");
  }
  const maxPcmBytes = Math.floor(Math.max(0, Math.min(1_048_487, 1_048_576 - documentOverheadBytes)) / format.blockAlign) * format.blockAlign;
  return {
    firestoreBytesValueBytes: pcmBytes,
    base64Characters: 4 * Math.ceil(pcmBytes / 3),
    bytesPerSecond: format.byteRate,
    documentOverheadBytes,
    maxPcmBytes,
    maxDurationSeconds: maxPcmBytes / format.byteRate,
    fitsDocumentByteBudget: pcmBytes <= maxPcmBytes && pcmBytes + documentOverheadBytes <= 1_048_576,
  };
}

export function extractAudio(result) {
  const parts = result.response.inlineDataParts();
  if (!Array.isArray(parts) || parts.length !== 1) throw new Error("Unary TTS must return exactly one inline audio part");
  const { mimeType, data } = parts[0].inlineData;
  if (typeof mimeType !== "string" || mimeType.split(";")[0].trim().toLowerCase() !== "audio/wav") {
    throw new Error("Unary TTS returned a MIME type other than audio/wav");
  }
  if (typeof data !== "string" || data.length === 0 || data.length % 4 !== 0 ||
      /[^A-Za-z0-9+/=]/.test(data)) {
    throw new Error("Unary TTS returned invalid base64 audio");
  }
  const padding = data.indexOf("=");
  if (padding !== -1 && (padding < data.length - 2 ||
      padding === data.length - 2 && data.at(-1) !== "=")) {
    throw new Error("Unary TTS returned invalid base64 audio");
  }
  const wav = Buffer.from(data, "base64");
  if (wav.toString("base64") !== data) throw new Error("Unary TTS returned noncanonical base64 audio");
  const parsed = parseWav(wav);
  const { sampleRate, channels, bitsPerSample } = parsed.format;
  if (sampleRate !== 24_000 || channels !== 1 || bitsPerSample !== 16 || parsed.pcmBytes === 0) {
    throw new Error("Unary TTS WAV differs from documented nonempty 24 kHz mono PCM16");
  }
  return { wav, mimeType, ...parsed, storage: storageBudget(parsed.pcmBytes, parsed.format) };
}
