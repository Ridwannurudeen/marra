# P3 fix 3 — offline durability and aligned splitting

Implemented within `voice/` and the six descriptions in
`engine/vectors/numbers.json`, plus the approved test-only report-generator
scope exception. No live calls, deploy, commit or emulator.
Unrelated working-tree changes were left alone.

## Fixes and verification

| Item | Change | Verification |
|---|---|---|
| V1 | Pre-call reservations include raw paths. Every HTTP 200 is exclusively written to a flushed `.bin`, with redacted metadata, before Fetch returns to SDK parsing. Whole and accepted segment WAV/PCM files precede `ok` and `completed`. | All four live modes use mocked HTTP to verify raw bytes and metadata exist before SDK parsing. A 48-boundary EPERM interruption matrix starts immediately after the durable `.bin`, covers metadata, journal, all 42 WAV/PCM writes, completion and review sheet, and recovers each take with zero additional calls. |
| V1 recovery | Recover supports saved 200s from batch, clips, one and probe, including a crash before raw metadata/status publication. Valid completed audio is preserved and its review sheet can be regenerated. Probe recovery filenames include model, journal and take. | Four-mode offline recovery; idempotent recovery at the completion/review boundary; separate probe journals preserve both paid artifact sets. Existing blocked-project, superseded-attempt, invalid-body and blocked-candidate tests remain. |
| V2 | `--retry-failed` refuses a saved 200 `.bin` and prints the exact quoted absolute `--mode recover --raw` command. A durable raw file with an interrupted reserved status receives the same protection. | Exact-command assertion and refusal at every interruption boundary, with no SDK initialization. This also refuses selected completed 200 takes when `--retry-failed` is supplied; use `--lang` to select failed takes that have no saved 200. |
| V3 | PID/start time are stored in the lock. Live/inaccessible PIDs refuse; dead owners are reported and replaced. A nonempty directory guard prevents competing reapers from removing a successor. Synced owner metadata is atomically hard-linked into the lock, avoiding an empty-file crash window. Signals release it and exit; unlink and guard cleanup run even if close throws. | Live-lock exclusion, dead legacy PID takeover, concurrent stale reapers, an actual child-process crash, inaccessible PID refusal, SIGINT/130, SIGTERM/143 and injected close failure. Independent delayed-reaper check preserved the successor and made zero SDK calls. |
| V4 | Recovery stages `recovery.originalError` before removing `request.error`, and reuses the stored original across later recovery attempts. | A blocked PCM destination makes the first recovery partial; the second succeeds and retains the exact original error object. |
| E1 | All six amount-vector descriptions now say zero minor components are omitted. No engine behavior or expected values changed. | Deep JSON comparison isolated the six descriptions; the engine scan found no other stale claim. TypeScript and Kotlin passed; the approved report-generator synchronization is described below. |
| E2 | ROUNDTRIP and FIX1 distinguish dense local coverage from sampled higher values and all-profile coverage. The test-only report generator is synchronized under the approved scope exception. | Separate stricter offline run on the same 20,919,234 inputs: remove ASCII commas, change ASCII hyphens/apostrophes to spaces, collapse/trim whitespace, then lowercase. All 19 properties passed with zero collisions. |
| E3 | Native questions include all four Nyanja near-homophone pairs and exact Hausa `da kuma` / Nyanja `kudza` group-join examples, explicitly requiring native confirmation. | Eight near-homophone forms and 16 group-join phrases checked against the engine. All 1,200 comparison rows are unchanged. |
| Links | FIX1/FIX2 contain no Markdown links into ignored output. Local artifacts are described by path. | Scoped link scan and diff checks. |

Raw capture protects a response once its bytes have been durably saved; the
interruption matrix does not claim recovery of a response whose body never
finished arriving or could not be written to disk.

## Aligned splitter

`alignedSplitPcm` uses the existing 10 ms / RMS 0.01 detector with
`minSilenceMs: 200, paddingMs: 0`. Candidates are the gaps between consecutive
speech runs; leading and trailing silence are not boundary candidates.

Dynamic programming groups the runs into exactly 20 consecutive items and
minimizes

```text
Σ ln(segmentSpeechSeconds / (rate × itemCharacters))²
  − 0.5 × Σ ln(chosenGapSeconds)
rate = total candidate-run speech seconds / total item characters
```

Characters are Unicode code points in each numbered carrier entry, including
spaces and punctuation, excluding the inter-item pause tags. Speech duration
sums candidate-run durations and excludes candidate silences; exported PCM spans
retain pauses inside each item. The manifest records both speech and playback
durations so this distinction is explicit.

Acceptance requires every chosen gap ≥0.5 seconds, all duration ratios in
[0.5, 1.5], Pearson correlation ≥0.95, and weakest chosen gap ≥1.2 × strongest
unchosen candidate gap. A pass records `segments (aligned)`, parameters and all
fit metrics; any failure records `review whole` with rejection reasons and no
per-item segment references. No thresholds were relaxed.

Eight synthetic audio tests cover 20 items with internal pauses, exact PCM
spans, a brute-force partition oracle, every acceptance condition, insufficient
candidates, silence, equal-length/undefined correlation and Unicode characters.
Offline resplit tests also rebuild missing segments/review sheets and reject
damaged whole audio before updating the manifest.

## Resplit of the five real takes

Executed from the repository root with network access explicitly replaced by a
throwing Fetch implementation:

```powershell
node voice/p3.mjs --mode resplit --model gemini-3.8-flash-tts
```

The saved inputs are under `voice/out/gemini-3.8-flash-tts/batch/`.

| Language | Candidate runs | Accepted segments | State | Pearson r | Speech/expected ratio range | Weakest chosen / strongest unchosen gap (s) | Gap separation |
|---|---:|---:|---|---:|---|---|---:|
| French | 72 | 20 | segments (aligned) | 0.973271 | 0.765387–1.436128 | 1.00 / 0.79 | 1.265823 |
| Swahili | 60 | 0 | review whole | 0.980127 | 0.806155–1.243015 | 0.68 / 0.92 | 0.739130 |
| Hindi | 49 | 0 | review whole | 0.988127 | 0.908902–1.188703 | 0.75 / 0.83 | 0.903614 |
| Hausa | 83 | 20 | segments (aligned) | 0.996500 | 0.939149–1.128502 | 1.28 / 0.93 | 1.376344 |
| Nyanja | 51 | 0 | review whole | 0.992757 | 0.768999–1.419364 | 1.02 / 2.23 | 0.457399 |

| Language | Whole duration (s) | Candidate speech (s) | Characters | Rate (s/character) | Objective |
|---|---:|---:|---:|---:|---:|
| French | 111.04 | 67.33 | 1,459 | 0.046148 | −1.047289 |
| Swahili | 117.56 | 76.97 | 1,336 | 0.057612 | 0.813680 |
| Hindi | 111.88 | 75.53 | 893 | 0.084580 | 0.812574 |
| Hausa | 151.12 | 94.19 | 1,554 | 0.060611 | −4.041622 |
| Nyanja | 199.52 | 155.58 | 2,406 | 0.064663 | −2.431754 |

Swahili, Hindi and Nyanja each fail **only gap separation**. Even choosing the
19 largest gaps cannot satisfy the requested factor: their 19th/20th largest
gap ratios are 0.86/0.84 = 1.023810, 0.77/0.77 = 1.000000 and
1.10/1.07 = 1.028037, respectively. These upper bounds are below 1.2, so no
other 20-way consecutive grouping can pass that condition on these candidates.
The recordings do not support accepting all five under the stated thresholds.

All five original whole WAV and PCM SHA-256 values are unchanged, as are all
five requests and both quota timestamps. There are 40 accepted segment pairs,
five whole-take pairs (45 WAVs and 45 PCMs total), and five regenerated review
sheets. Resplit made **zero calls**. No English take exists in this saved set.

Local evidence paths, intentionally not Markdown links into ignored output:

- `voice/out/fix3-resplit.json`: full metrics and preserved whole hashes.
- `voice/out/fix3-batch-before.json`: manifest before resplit.
- `voice/out/gemini-3.8-flash-tts/batch/batch.json`: updated split metadata.
- `voice/out/gemini-3.8-flash-tts/batch/review-<lang>.html`: regenerated sheets.

## Test counts and approved scope exception

| Check | Passed | Failed | Skipped/cancelled |
|---|---:|---:|---:|
| `npm --prefix voice test` | 180 | 0 | 0 |
| `npm test` (TypeScript, including typecheck) | 4,960 | 0 | 0 |
| Kotlin offline strict-verification test run | 5,696 | 0 | 0 |
| Stricter offline collision/boundary properties | 19 | 0 | 0 |

The generator-prose scope exception was approved. The test-only
`engine/kotlin/src/test/kotlin/marra/NumberReferenceReport.kt` now includes the
collision wording and native-speaker questions and generates all 16 Hausa and
Nyanja group-join phrases with `spell()`. Its full-document equality assertion
keeps ROUNDTRIP synchronized. No numeric implementation or expected number value
changed. The fix 5 rerun passed all 5,696 Kotlin tests with zero failures, errors
or skips; its log is `voice/out/fix5-kotlin.log`.

Logs: `voice/out/fix3-voice-final.log`, `voice/out/fix3-engine-ts.log`,
`voice/out/fix3-engine-kotlin.log`, `voice/out/fix3-strict-collision.log`.
Independent runner review ended with zero outstanding findings. Scoped
`git diff --check` passed.
