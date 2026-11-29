# P3 verified versions and wire contract

Checked 2026-11-22 against the official Firebase documentation, the installed
`web/package-lock.json`, and the installed SDK source. The checks recorded here made
no live TTS request. The owner's successful Spark-plan 200/WAV call and
measured quota are recorded in private evidence held by the owner; native speaker
approval and live batch quality remain separate P3 gate work.

## SDK and backend

| Item | Verified value | Source |
| --- | --- | --- |
| Firebase JS SDK | `firebase` 13.4.0, exact installed and lockfile version | [Firebase JS release notes](https://firebase.google.com/support/release-notes/js#version_1340_-_november_16_2026); `web/node_modules/firebase/package.json`; `web/package-lock.json` |
| AI package | `@firebase/ai` 3.1.0, installed and locked | `web/node_modules/@firebase/ai/package.json`; `web/package-lock.json` |
| AI Node engine requirement | `>=24.12.0`; verified local runtime `v24.22.3` | `web/node_modules/@firebase/ai/package.json`; `node --version` |
| SDK import | `firebase/ai`, `getAI(app, { backend: new GoogleAIBackend() })` | [Official Web sample](https://firebase.google.com/docs/ai-logic/generate-speech#single-speaker); installed `firebase/ai` wrapper and `@firebase/ai/dist/index.node.mjs` |
| Node module resolution | `createRequire` rooted at `web/package.json` resolves the installed SDK's public `firebase/app` and `firebase/ai` exports; dynamic import loads these verified Node entry points | `voice/sdk.mjs`; installed `firebase/package.json` exports; offline real-SDK HTTP-mock test |

No separate SDK install or Firebase configuration mutation is required in
`voice/`. `loadSdk()` refuses an installed Firebase version other than 13.4.0.

## Models, languages and voices

| Model | Availability stated in the documentation | Harness |
| --- | --- | --- |
| `gemini-3.8-flash-tts` | 132 languages | Default; covers all six requested languages |
| `gemini-3.8-flash-lite-tts` | 103 languages | Optional; Swahili requests refuse before SDK initialization |

Source: [Firebase TTS models and language table](https://firebase.google.com/docs/ai-logic/generate-speech#supported-languages).
The table's actual HTML `compare-yes` / `compare-no` markers were checked; text
extraction alone discards these support indicators. The full factual matrix is
recorded below, including all 132 rows and 103 Flash-Lite affirmative markers.

The six harness languages are `en`, `fr`, `sw`, `hi`, `ha`, `ny`. Hausa, Hindi,
Nyanja, English and French appear for both models; Swahili appears for Flash
only. Igbo and Bemba appear for Flash only; Kikuyu appears for both. Yoruba has
no row in the checked table and receives no harness speech support. These facts
come from the same [official table](https://firebase.google.com/docs/ai-logic/generate-speech#supported-languages).

The harness sends each primary language tag explicitly in `languageCode`.
The SDK declares it as a BCP-47 string; the official page permits explicit codes
beyond its example locale list. Bare `ha`, `ny`, and `sw` are valid BCP-47 primary
tags, but this harness has not made a live request to establish the service's
acceptance or accent for any tag. The examples include `en-US`, `fr-FR`, and
`hi-IN`; the supported-language table does not itself specify regional codes.
Sources: [language-code guidance](https://firebase.google.com/docs/ai-logic/generate-speech#supported-languages),
[SDK speech configuration reference](https://firebase.google.com/docs/reference/js/ai.singlespeakerspeechconfig).

Core prebuilt voice names, checked against the official table:

```text
Achernar Achird Algenib Algieba Alnilam Aoede Autonoe Callirrhoe Charon Despina
Enceladus Erinome Fenrir Gacrux Iapetus Kore Laomedeia Leda Orus Puck
Pulcherrima Rasalgethi Sadachbia Sadaltager Schedar Sulafat Umbriel Vindemiatrix Zephyr Zubenelgenubi
```

Source: [30 core prebuilt voices](https://firebase.google.com/docs/ai-logic/generate-speech#supported-voices).
`Kore` is the harness default. Voice quality and pronunciation are pending native
review. Library/custom voice management is outside this harness.

## Exact Web SDK request shape

```js
const ai = getAI(app, { backend: new GoogleAIBackend() });
const model = getGenerativeModel(ai, {
  model: "gemini-3.8-flash-tts",
  generationConfig: {
    responseModalities: [ResponseModality.AUDIO],
    speechConfig: {
      voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
      languageCode: "ha",
    },
  },
});
const result = await model.generateContent([
  {
    type: "text",
    text: syntheticCarrierText,
    speechMetadata: { style: "Clear, measured speech." },
  },
]);
const parts = result.response.inlineDataParts();
const { mimeType, data: base64Wav } = parts[0].inlineData;
```

Sources: [official Web single-speaker sample](https://firebase.google.com/docs/ai-logic/generate-speech#single-speaker);
installed `@firebase/ai/dist/ai-public.d.ts` (`GenerationConfig`,
`BaseSpeechConfig`, `SingleSpeakerSpeechConfig`, `TextPart`,
`EnhancedGenerateContentResponse`); the offline test executes the pinned SDK
against mocked HTTP and checks its serialized request.

`type: "text"` is part of the SDK's public `TextPart` input. The Google backend
adapter serializes the text and optional `speechMetadata` inside
`contents: [{ role: "user", parts: [...] }]`. The observed offline request route
is `https://firebasevertexai.googleapis.com/v1beta/projects/<project>/models/<model>:generateContent`.
The API key is a request header, not a URL query parameter. Source: installed
`@firebase/ai/dist/index.node.mjs`, confirmed by the offline real-SDK test.

The harness omits `systemInstruction`, `temperature`, and other sampling knobs.
The documentation specifies `400 INVALID_ARGUMENT` for unsupported parameters,
an input limit of 8,192 tokens and an output limit of 16,384 tokens. TTS
`countTokens` is unsupported, so no counting call is made.
Source: [TTS limitations](https://firebase.google.com/docs/ai-logic/generate-speech#limitations-and-requirements).

Current 3.x TTS reads the transcript verbatim. Batch requests separate entries
with inline `<long pause>` tags, including in non-English transcripts, and use
`TextPart.speechMetadata.style` for sustained pacing. The docs do not guarantee
a pause duration; a failed 20-way silence split therefore retains the whole
take for review. Source: [metadata and pacing controls](https://firebase.google.com/docs/ai-logic/generate-speech#control-speech-output-with-metadata-and-inline-tags).

Offline request sizing records transcript bytes/code points, style bytes and
the serialized body, including the pinned SDK's implicit `safetySettings: []`.
The real-SDK HTTP mock checks byte equality. Transcript/style byte counts plus
256 form the conservative token budget; this is not a tokenizer measurement.
Response `usageMetadata`, when present, supplies actual token counts.

## Unary audio and Bytes sizing

| Property | Documented unary `generateContent` response |
| --- | --- |
| MIME | `audio/wav` |
| Encoding | 16-bit linear PCM, little endian inside RIFF/WAVE |
| Sample rate | 24,000 Hz |
| Channels | 1 (mono) |
| Header | Present; the documentation describes a standard 44-byte RIFF header |
| Payload | Base64 in `inlineData.data` |
| Streaming difference | `generateContentStream` supplies headerless PCM; this harness uses unary only |

Source: [unary TTS response and migration format table](https://firebase.google.com/docs/ai-logic/generate-speech).
The implementation independently walks RIFF chunks and their even-byte padding,
checks the declared RIFF length and PCM format, and concatenates complete `data`
chunks in file order. It never treats byte 44 as a universal PCM offset. `fmt`
can occur after `data`; ancillary chunks and extended `fmt` payloads are allowed.
Unsupported non-PCM formats, partial frames and inconsistent rates reject.
RIFF chunk lengths, arbitrary chunk order and WORD padding are independently
documented in [Microsoft's RIFF specification](https://learn.microsoft.com/en-us/windows/win32/xaudio2/resource-interchange-file-format--riff-).

Derived from those verified format values: `24000 × 1 × 2 = 48000` PCM bytes per
second. Firestore Bytes occupy the raw byte length; base64 instead requires
`4 × ceil(n / 3)` characters. A later authorized uploader should use
`Bytes.fromUint8Array(pcm)`; the offline tests verify that API with the installed
SDK. Sources: [Firestore Bytes API](https://firebase.google.com/docs/reference/js/firestore.bytes),
[storage size calculation](https://firebase.google.com/docs/firestore/storage-size).

For Standard edition, a Bytes field is capped at 1,048,487 bytes. The 1 MiB
document budget also includes the document name, field names, other values and
32 bytes. `storageBudget` applies both limits and rounds down to whole sample
frames; its default zero-overhead result is only an upper bound. At the format
above it allows at most 1,048,486 PCM bytes (about 21.84346 seconds) before actual
document overhead. With 1,024 bytes reserved for all non-PCM document content,
the payload budget is 1,047,552 bytes (21.824 seconds). This harness writes no
Firestore documents. Sources: [Bytes field limit](https://firebase.google.com/docs/firestore/manage-data/data-types),
[document sizing](https://firebase.google.com/docs/firestore/storage-size).

## Authentication, errors and quotas

The official Firebase pages state that AI Logic App Check enforcement was
automatically enabled for all projects on 2026-11-02. A successful live probe
therefore needs an authorized valid App Check token. The Node harness accepts
`MARRA_APP_CHECK_TOKEN` from the process environment or the provided config
file. When supplied, it uses the supported
`initializeServerApp(config, { appCheckToken })` path; the SDK attaches that
token to `X-Firebase-AppCheck`. The harness does not generate, exchange or print
credentials. Without a token it uses ordinary `initializeApp` and records any
real server refusal as failure. A raw registered debug secret is not an App
Check JWT. Sources: [Firebase AI Logic enforcement notice](https://firebase.google.com/docs/ai-logic/generate-speech),
[FirebaseServerApp settings](https://firebase.google.com/docs/reference/js/app.firebaseserverappsettings);
installed `@firebase/app/dist/app-public.d.ts` and AI `initApiSettings`/`getHeaders`.

Installed SDK errors retain `code`, `message`, `stack`, and
`customErrorData.status`, `statusText`, `errorDetails`; they discard the HTTP
`Retry-After` header. The harness captures response status, status text,
the raw retry header and error response body around each SDK call. For HTTP 200,
it copies exact response bytes before the SDK parses them. Extraction or
validation failures retain those bytes and response metadata under
`voice/out/raw/`, journal the failure and rethrow. It restores the original fetch
in `finally` and redacts configured secrets from errors and metadata. Source: installed
`@firebase/ai/dist/index.node.mjs` `makeRequest`, verified by offline tests.

The owner measured 3 RPM, 10K TPM and 10 RPD for free-tier TTS on
2026-11-22, with a roughly 42-second retry-after at the observed 429. These are
the owner's measurements in private evidence held by the owner, not a generic quota
promise. Batch uses six successful requests, a default 21-second spacing and a
conservative rolling 10K input budget. After a 429 it waits, retries that take
once and stops, including when the retry succeeds. Failed/ambiguous attempts
require explicit `--resume --retry-failed` to spend again. Sources for interpreting
the measured limits: [Firebase quotas](https://firebase.google.com/docs/ai-logic/quotas),
[Gemini rate-limit guidance](https://ai.google.dev/gemini-api/docs/rate-limits).

## Full supported-language matrix

Source: [official English table checked 2026-11-22](https://firebase.google.com/docs/ai-logic/generate-speech?hl=en#supported-languages).
This is a factual availability record, not a pronunciation approval.

| Language | Flash TTS | Flash-Lite TTS |
| --- | --- | --- |
| Acehnese (Arab script) | yes | yes |
| Afrikaans | yes | yes |
| Akan | yes | yes |
| Amharic | yes | yes |
| Armenian | yes | yes |
| Assamese | yes | yes |
| Awadhi | yes | yes |
| Balinese | yes | yes |
| Bangla | yes | yes |
| Banjar (Arab script) | yes | no |
| Banjar (Latn script) | yes | yes |
| Bashkir | yes | no |
| Basque | yes | yes |
| Belarusian | yes | yes |
| Bemba | yes | no |
| Bhojpuri | yes | yes |
| Bosnian | yes | yes |
| Buginese | yes | yes |
| Bulgarian | yes | yes |
| Burmese | yes | no |
| Cantonese | yes | yes |
| Catalan | yes | yes |
| Cebuano | yes | yes |
| Central Kurdish | yes | yes |
| Chhattisgarhi | yes | yes |
| Chinese (Hans script) | yes | yes |
| Chinese (Hant script) | yes | yes |
| Crimean Tatar | yes | no |
| Croatian | yes | yes |
| Czech | yes | yes |
| Danish | yes | yes |
| Dutch | yes | yes |
| Dyula | yes | no |
| Dzongkha | yes | no |
| Egyptian Arabic | yes | yes |
| English | yes | yes |
| Estonian | yes | yes |
| Filipino | yes | yes |
| Finnish | yes | no |
| French | yes | yes |
| Galician | yes | yes |
| Ganda | yes | yes |
| Georgian | yes | yes |
| German | yes | yes |
| Greek | yes | yes |
| Guarani | yes | no |
| Gujarati | yes | yes |
| Haitian Creole | yes | yes |
| Halh Mongolian | yes | yes |
| Hausa | yes | yes |
| Hebrew | yes | yes |
| Hindi | yes | yes |
| Hungarian | yes | yes |
| Icelandic | yes | yes |
| Igbo | yes | no |
| Iloko | yes | yes |
| Indonesian | yes | yes |
| Iranian Persian | yes | yes |
| Italian | yes | yes |
| Japanese | yes | yes |
| Javanese | yes | yes |
| Kabyle | yes | no |
| Kamba | yes | yes |
| Kannada | yes | yes |
| Kashmiri (Arab script) | yes | yes |
| Kashmiri (Deva script) | yes | yes |
| Kazakh | yes | yes |
| Khmer | yes | yes |
| Kikuyu | yes | yes |
| Kinyarwanda | yes | yes |
| Kongo | yes | yes |
| Korean | yes | yes |
| Kyrgyz | yes | yes |
| Lao | yes | yes |
| Latgalian | yes | no |
| Lingala | yes | yes |
| Lithuanian | yes | no |
| Luxembourgish | yes | no |
| Macedonian | yes | yes |
| Magahi | yes | yes |
| Maithili | yes | yes |
| Malayalam | yes | yes |
| Maltese | yes | yes |
| Manipuri | yes | yes |
| Marathi | yes | yes |
| Minangkabau (Arab script) | yes | yes |
| Minangkabau (Latn script) | yes | no |
| Mizo | yes | yes |
| Nepali (individual language) | yes | yes |
| Nigerian Fulfulde | yes | yes |
| North Azerbaijani | yes | yes |
| Northern Sotho | yes | yes |
| Northern Uzbek | yes | yes |
| Norwegian Bokmål | yes | yes |
| Norwegian Nynorsk | yes | yes |
| Nyanja | yes | yes |
| Occitan | yes | no |
| Odia (individual language) | yes | yes |
| Pangasinan | yes | no |
| Persian (Afghanistan) | yes | yes |
| Polish | yes | yes |
| Portuguese | yes | yes |
| Punjabi | yes | yes |
| Romanian | yes | yes |
| Russian | yes | yes |
| Santali | yes | yes |
| Serbian | yes | yes |
| Sindhi | yes | no |
| Sinhala | yes | yes |
| Slovak | yes | yes |
| Slovenian | yes | no |
| Somali | yes | no |
| South Azerbaijani | yes | yes |
| Southern Pashto | yes | yes |
| Southern Sotho | yes | no |
| Spanish | yes | yes |
| Standard Arabic (Arab script) | yes | yes |
| Standard Arabic (Latn script) | yes | yes |
| Standard Latvian | yes | yes |
| Standard Malay | yes | yes |
| Swahili (individual language) | yes | no |
| Swati | yes | no |
| Swedish | yes | no |
| Tajik | yes | no |
| Tamil | yes | yes |
| Telugu | yes | yes |
| Thai | yes | no |
| Tigrinya | yes | no |
| Tosk Albanian | yes | no |
| Turkish | yes | yes |
| Uyghur | yes | no |
| Vietnamese | yes | yes |
