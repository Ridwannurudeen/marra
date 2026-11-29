# P3 voice harness

Offline tests and a guarded live runner for the owner. Tests make no live calls.
The runner generates cloud speech through Firebase AI Logic's `GoogleAIBackend`; it is outside the apps' reading path. The owner's 22 November measurements in
[the voice verification record](VERSIONS.md) establish a successful Spark-plan
WAV call and free-tier limits of 3 RPM, 10K TPM and 10 RPD per project/model.
Use `batch`: six successful calls produce the 120-amount review set.

Use Node 24.12 or newer and the pinned `web/node_modules/firebase` 13.4.0:

```powershell
npm --prefix engine/ts run build
npm --prefix voice test
```

Tests generate PCM/WAV locally and mock SDK calls and HTTP, including tests of
the real pinned SDK. No Firebase call or emulator is used.
[VERSIONS.md](VERSIONS.md) records the wire contract and official sources;
[ROUNDTRIP.md](ROUNDTRIP.md) records number comparisons and native speaker questions.

## Live runner commands

Point `$config` at an existing private configuration file for a separately
authorized voice project. It is parsed as data and never executed. Required
keys: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`,
`VITE_FIREBASE_APP_ID`. Standard auth/storage/messaging keys are optional.
The judged project's identifier is refused in every config value, including
unknown keys; `demo-` project IDs also refuse before SDK initialization.

An authorized unexpired App Check JWT may be supplied as
`MARRA_APP_CHECK_TOKEN` in the process environment or config; environment takes
precedence. It uses `initializeServerApp`. The harness does not mint or refresh
tokens, and a raw App Check debug secret is insufficient. Configured secrets
are redacted from errors and reports.

```powershell
$config = '<private voice configuration>'
node voice/p3.mjs --config "$config" --mode batch --model gemini-3.8-flash-tts --delay-ms 21000 --i-understand-this-is-live
node voice/p3.mjs --config "$config" --mode batch --model gemini-3.8-flash-tts --delay-ms 21000 --resume --i-understand-this-is-live
```

Defaults are all six languages, `gemini-3.8-flash-tts`, `Kore` and 21,000 ms
between attempts. A comma list or repeated `--lang` selects a subset.
The other verified model has separate saved output:

```powershell
node voice/p3.mjs --config "$config" --mode batch --lang en,fr,hi,ha,ny --model gemini-3.8-flash-lite-tts --delay-ms 21000 --i-understand-this-is-live
```

Swahili refuses Flash-Lite. Only the two current documented model IDs are
accepted; a quota row does not establish an older model's availability.

The original modes remain available:

```powershell
node voice/p3.mjs --config "$config" --mode one --lang en --i-understand-this-is-live
node voice/p3.mjs --config "$config" --mode probe --lang en --i-understand-this-is-live
node voice/p3.mjs --config "$config" --mode clips --lang ha --delay-ms 21000 --i-understand-this-is-live
```

`one` makes one short unary call. `probe` makes up to 20 calls back to back,
stopping at its first 429; it consumes the same quota. `clips` makes one call
per amount and requires an explicit delay. A full 120-amount clips set cannot
fit a 10 RPD allowance.

## Batch input and review

Each request contains 20 joined amounts in the language's carrier phrase,
introduced by a native spelled number. English/USD, French/EUR, Swahili/KES,
Hindi/INR, Hausa/NGN and Nyanja/ZMW cover zero, small numbers, scale boundaries,
a billion and the maximum major amount. Zero minor units are omitted.

The transcript uses the documented `<long pause>` tag between entries. Pacing
is supplied separately as `TextPart.speechMetadata.style`; instructions are
never put in spoken text. No fixed pause duration is promised.
Source: [official pacing controls](https://firebase.google.com/docs/ai-logic/generate-speech#pacing-pauses-pitch-and-emphasis).

Requests record text UTF-8 bytes, Unicode code points, style bytes, serialized
SDK body bytes and a conservative input budget: text bytes + style bytes + 256.
The runner rejects a budget above 8,192 and spaces attempts to keep a rolling
60-second budget within 10,000. This is an offline estimate. Actual token counts
are retained from response `usageMetadata` when present; no counting call is made.

Measured offline with current rules and the default voice:

| Language | Text UTF-8 bytes | Code points | SDK request bytes | Conservative token budget |
| --- | ---: | ---: | ---: | ---: |
| English | 1,665 | 1,665 | 2,049 | 2,017 |
| French | 1,726 | 1,725 | 2,110 | 2,078 |
| Swahili | 1,602 | 1,602 | 1,986 | 1,954 |
| Hindi | 2,615 | 1,159 | 2,999 | 2,967 |
| Hausa | 1,877 | 1,820 | 2,261 | 2,229 |
| Nyanja | 2,672 | 2,672 | 3,056 | 3,024 |

Style contributes 96 bytes per request. Body sizing includes the pinned SDK's
implicit `safetySettings: []`; a real-SDK HTTP mock checks exact byte equality.

Output is separate under `out/<model>/batch/` and `out/<model>/clips/`.
Each batch language saves `batch-<lang>.wav` and headerless `.pcm`, plus
`<lang>-<nn>.wav/.pcm` when the 20-item duration alignment passes every check.
`batch.json` contains transcripts, sizes, request reservations, hashes and
split metadata. `review-<lang>.html` plays the whole take and available segments
and has 20 per-amount approve/reject rows.

The energy splitter uses 10 ms windows, 0.01 normalized RMS and silence of at
least 200 ms, with no padding, to find candidate speech runs. Dynamic programming
groups them into 20 consecutive items using the expected speech duration of each
numbered carrier text. Speech duration excludes candidate silences; exported
segments retain pauses inside an item. Accepted segments add up to 100 ms of
padding on each side, bounded by the recording and adjacent speech runs; this
changes playback edges and duration only, leaving acceptance metrics unchanged.
Characters are Unicode code points,
including spaces and punctuation.

The score is the sum of squared log duration ratios minus half the log of each
chosen boundary gap in seconds. The speech rate is total candidate-run speech
seconds divided by total item characters. Acceptance requires every chosen gap
at least 0.5 seconds, every duration ratio from 0.5 to 1.5, Pearson correlation
at least 0.95, and the weakest chosen gap at least 1.2 times the strongest
unchosen candidate gap. The manifest records the parameters and fit metrics.
Passing takes are **segments (aligned)**; any failed check retains the whole
take as **review whole**. Timing does not verify the spoken transcript. Native speakers review
grammar, currency words, joins and pronunciation before approving each amount.
**Save review JSON** downloads decisions, transcripts and hashes; it submits nothing.

Browser verification uses Playwright from `web/node_modules`:

```powershell
node voice/test/review-browser.mjs
```

`MARRA_REVIEW_BROWSERS=chromium` or `firefox` selects an installed browser if
one host cannot launch both. Verified on 22 November: Chromium 159 on Windows
and Firefox 159 on Ubuntu 24.04 WSL each played all 42 players across three
`file://` fixtures under the original CSP. JSON downloads passed; 320, 375 and
1,280 px layouts had no horizontal overflow. Only local tone fixtures were used.

## Quota protection and recovery

All modes hold exclusive `out/.p3.lock` before SDK setup, recording the PID,
hostname, platform and start time. Takeover requires the same hostname and
platform and a confirmed dead PID. Windows records `win32`; WSL records `linux`.
Live or inaccessible PIDs, foreign hosts/platforms, and legacy owners without
provenance refuse with details for operator inspection. A nonempty `out/.p3.guard`
directory serializes takeover. Guard acquisition stops after eight rename
attempts with 25–175 ms backoff and a clear error. Dead guard generations are atomically
retired to nonempty `out/.p3-stale-<token>/` directories so delayed contenders
cannot remove a successor's lock. These are local crash evidence, not active
locks. SIGINT and SIGTERM release the active lock and guard before exiting.

Before every SDK attempt, an atomic, flushed manifest entry reserves the
request, including its planned raw-response paths. Every HTTP 200 attempts to save
its exact raw bytes before Fetch returns to SDK parsing. The saver writes a
`.bin.tmp`, syncs and closes it, then renames it to `.bin`; POSIX also syncs the
parent directory. A partial temp file is never treated as a complete saved response.
WAV/PCM and all accepted segment files are written before the
request becomes `ok` and the manifest publishes `completed`. Resume verifies project,
model, voice, current rules, WAV/PCM hashes, format, duration and PCM equality,
including segments. Failed, interrupted or damaged attempts refuse another call
unless you explicitly add `--resume --retry-failed` after inspection. Completed,
validated takes are skipped even with that flag. An incomplete take whose latest
attempt has a saved HTTP 200 `.bin` first prints its exact offline recovery command.
Legacy flat manifests in `out/` also refuse; inspect and archive that set first.
Different mode/model sets preserve each other's paid results.

On a batch 429 the runner persists the failure, waits for the larger of the
configured delay and `Retry-After`/`RetryInfo`, retries that take once and
stops before later languages, even when the retry succeeds. Plain resume skips
a successful retry. A second 429 retains its cooldown and requires
`--retry-failed` to spend again on that take. Other errors stop immediately.

Raw response bytes and redacted metadata are saved under `out/raw/<model>/`,
including successful takes and parsing/validation failures. Timestamped attempt
names preserve evidence across runs. Transient `EPERM`/`EBUSY` raw-write failures
retry from the same in-memory bytes, with up to five attempts and backoff. If raw
persistence still fails, SDK parsing and audio processing continue. The HTTP 200
journal and metadata record `rawNotPersisted: true` and `rawPersistenceError`.
Before re-requesting that take, `--retry-failed` asks the operator to inspect the
journal and explicitly accept the lost raw evidence:

```powershell
node voice/p3.mjs --config "$config" --mode batch --resume --retry-failed --accept-raw-loss --i-understand-this-is-live
```

`--accept-raw-loss` requires `--resume --retry-failed` in clips or batch mode.
Valid completed audio still skips without this extra flag.
If raw metadata also cannot be written, `rawMetadataError` is retained in the
manifest and SDK parsing continues after the manifest is flushed.

Recover a saved response from any mode entirely offline:

```powershell
node voice/p3.mjs --mode recover --raw 'voice/out/raw/<model>/<saved-response>.bin'
```

Recovery reads the decompressed JSON bytes captured by Fetch, even when the
saved HTTP headers say `content-encoding: gzip`. Keep the raw file in the
saver's model directory and retain the matching journal: `out/<model>/batch/batch.json`,
`out/<model>/clips/clips.json`, or a timestamped `out/one-*.json` / `out/probe-*.json`.
The journal supplies the project, model, voice, language and original transcript;
the project refusal still applies. No config, App Check token, live acknowledgement,
built number engine or SDK initialization is needed. Only the latest journaled
HTTP 200 attempt for a take can be recovered; a durable raw `.bin` also permits
recovery after a crash before its metadata or status update. Valid completed
audio is preserved, and recovery regenerates its review sheet without another call.

The same audio validation, silence splitter, WAV/PCM writer and review sheet
are used as for live takes. The request and completed take are marked
`recovered`, with the recovery time and raw SHA-256; the original failure is
retained under the request's `recovery.originalError`. No request is added and
quota timestamps are retained. Plain `--mode batch --resume` skips recovered
audio after checking the normal hashes, format and current number rules.
Any failed alignment check retains the whole take with **review whole** status.

If recovery cannot parse the saved JSON or validate its audio, including a
blocked candidate or an older truncated `.bin`, it appends a `recoveryFailures`
entry with the timestamp, error and SHA-256 of the bytes examined. After that
failure, `--resume --retry-failed` may re-request the take. The failed `.bin` is
retained unchanged; the new attempt gets a different filename. Changing the
saved bytes requires recovery of those bytes first. An artifact-write failure
after successful parsing does not waive offline recovery. Recovery failures add
no requests and leave both quota timestamps unchanged.

Re-run alignment and regenerate review sheets from existing whole WAV/PCM
pairs without configuration, SDK initialization or network access:

```powershell
node voice/p3.mjs --mode resplit --model gemini-3.8-flash-tts
```

Optional `--lang fr,ha` limits the existing takes processed. Resplit verifies
whole-take hashes and PCM equality, rebuilds missing segments, and records fit
metrics without rewriting whole WAV/PCM files or changing requests or quota
timestamps. If a formerly accepted take is rejected, its old segment files are
removed. It requires the saved
transcripts, not a built number engine.

`one` and `probe` save timestamped JSON journals in `out/`; `one` also saves
its WAV/PCM pair there. `out/` and `.env*` are ignored. The harness makes no Firestore
write, upload, deployment or cache activation. Live batch quality and native
speaker approval remain owner work.
