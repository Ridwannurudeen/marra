export function chunk(id, payload) {
  const header = Buffer.alloc(8);
  header.write(id, 0, 4, "ascii");
  header.writeUInt32LE(payload.length, 4);
  return Buffer.concat([header, payload, Buffer.alloc(payload.length % 2)]);
}

export function fmt({ channels = 1, sampleRate = 24_000, bitsPerSample = 16, extension = 0, audioFormat = 1 } = {}) {
  const value = Buffer.alloc(16 + extension);
  value.writeUInt16LE(audioFormat, 0);
  value.writeUInt16LE(channels, 2);
  value.writeUInt32LE(sampleRate, 4);
  value.writeUInt32LE(sampleRate * channels * bitsPerSample / 8, 8);
  value.writeUInt16LE(channels * bitsPerSample / 8, 12);
  value.writeUInt16LE(bitsPerSample, 14);
  return value;
}

export function wave(chunks = [chunk("fmt ", fmt()), chunk("data", Buffer.from([0, 0, 1, 0, 255, 127, 0, 128]))]) {
  const body = Buffer.concat([Buffer.from("WAVE"), ...chunks]);
  const header = Buffer.alloc(8);
  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

export function response(wav = wave(), mimeType = "audio/wav") {
  return { response: { inlineDataParts: () => [{ inlineData: { mimeType, data: wav.toString("base64") } }] } };
}

export function pcm16(durationMs, { sampleRate = 24_000, channels = 1, amplitude = 6000, frequency = 220, noise = false } = {}) {
  const frames = Math.round(durationMs * sampleRate / 1000);
  const pcm = Buffer.alloc(frames * channels * 2);
  let seed = 17;
  for (let frame = 0; frame < frames; frame += 1) {
    if (noise) seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const sample = Math.round(amplitude * (noise ? seed / 0x8000_0000 - 1 : Math.sin(frame * 2 * Math.PI * frequency / sampleRate)));
    for (let channel = 0; channel < channels; channel += 1) pcm.writeInt16LE(sample, (frame * channels + channel) * 2);
  }
  return pcm;
}

export function sdkMock(generateContent = async () => response()) {
  const calls = [];
  return {
    calls,
    initializeApp(config, settings) { calls.push(["initializeApp", config, settings]); return { options: config }; },
    initializeServerApp(config, settings) { calls.push(["initializeServerApp", config, settings]); return { options: config }; },
    getAI(app, options) { calls.push(["getAI", app, options]); return {}; },
    GoogleAIBackend: class GoogleAIBackend {},
    ResponseModality: { AUDIO: "AUDIO" },
    getGenerativeModel(ai, options) {
      calls.push(["getGenerativeModel", ai, options]);
      return { generateContent: async request => { calls.push(["generateContent", request]); return generateContent(request); } };
    },
    deleteApp: async app => { calls.push(["deleteApp", app]); },
  };
}
