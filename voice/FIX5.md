# P3 fix 5 — recovery, locking and resplit corrections

Completed locally on `main`. Repository edits are confined to `voice/` and the
approved test-only `engine/kotlin/src/test/kotlin/marra/NumberReferenceReport.kt`.
Existing unrelated changes were preserved. No live calls, deployment, commit or
emulator was used.

## Findings, fixes and tests

| Finding | Fix | Verification |
|---|---|---|
| F1: completed 200 responses block clips retries | Apply the saved-response refusal only when completed artifacts are invalid or absent. Remove the `options.retryFailed` refusal arm. | A clips SDK mock traverses the real fetch hook: en-01 saves a 200 `.bin`, en-02 gets 429, and resume retries en-02 while skipping en-01 and generating the remaining 18 new takes. The interruption matrix also verifies zero-call resume once completion is published. |
| F2: an unusable saved 200 cannot be retried | Journal `recoveryFailures` with time, error and the SHA-256 of the exact bytes examined. An explicit retry may proceed after a failed recovery of those bytes; the original `.bin` stays intact. Publish new raw bytes through a synced, closed `.bin.tmp` followed by rename. | Invalid JSON, missing/invalid audio and SAFETY recovery failures are recorded. Changed bytes require another recovery attempt. A subsequent request preserves the old evidence and uses a new filename. An instrumented filesystem test checks that no final `.bin` exists during the partial temp write and that sync/close precede rename. |
| F3: transient raw persistence failures discard parseable audio | Retry EPERM/EBUSY from the same captured in-memory bytes, without another request. If persistence fails, record `rawNotPersisted` and `rawPersistenceError`, then continue SDK parsing. A later request requires `--resume --retry-failed --accept-raw-loss`. Raw metadata failures are recorded as `rawMetadataError` without interrupting parsing after the manifest is flushed. POSIX syncs the parent directory. | Both transient error codes, retry exhaustion, permanent denial, valid and invalid in-memory audio, combined bin/metadata failure, secret redaction, operator refusal/acceptance and parent-directory sync are covered. Valid completed audio still skips without accepting raw loss. |
| F4: PID namespaces make stale takeover unsafe | Store hostname and actual platform on both lock and guard. Takeover requires matching hostname/platform and an ESRCH-confirmed dead PID. Foreign and legacy owners refuse with details before a PID probe. | Six foreign/legacy lock/guard cases remain intact; dead-local, live/inaccessible PID, actual process crash and concurrent stale-reaper tests pass. |
| F5: guard acquisition can spin forever | Bound candidate rename acquisition to eight attempts with 25–175 ms backoff, then fail clearly and clean the candidate. | Injected persistent rename contention makes exactly eight attempts, observes all seven waits and never initializes the SDK. |
| F6: stale generator/scope prose and literal phrases | Synchronize generator and ROUNDTRIP prose; generate all 16 Hausa/Nyanja group-join phrases with `spell()`. Correct FIX3 to the approved scope exception and Kotlin 5,696 passed / zero failed. | The full-document golden assertion failed before regeneration and passed afterward. All 5,696 Kotlin tests pass, including `referenceReportIsCurrentAndNoLocaleFallbackClaimsCoverage`. |
| F7: clip edges and resplit artifacts | Pad accepted clips by up to 100 ms per side, bounded by the recording and adjacent runs. Resplit never rewrites whole WAV/PCM; rejected takes lose their old segment files after path validation. | Padding/PCM-span tests, no-whole-write assertions, orphan removal, unsafe-path refusal and unchanged `lastFinishedAt` / `nextAllowedAt` assertions pass. The five real takes were resplit offline as detailed below. |

Recovery failure records cover parsing and audio validation. Failure to write an
artifact after successful parsing does not waive offline recovery of saved raw
bytes. Recovery failures leave requests and quota timestamps unchanged.

## Required verification

| Check | Passed | Failed/errors | Skipped/cancelled |
|---|---:|---:|---:|
| `npm --prefix voice test` | 201 | 0 | 0 |
| Kotlin `test`, offline with strict dependency verification and JDK 21.0.13.1+2 | 5,696 | 0 | 0 |
| `npm test`, including TypeScript typecheck | 4,960 | 0 | 0 |
| **Total** | **10,857** | **0** | **0** |

Kotlin used the requested JDK under
`$LOCALAPPDATA/Programs/jdk-21.0.13.1+2`. Build output and project cache were
isolated under `voice/out/fix5-f6-kotlin/` through a temporary Gradle init script;
no build configuration was changed. The script was removed after verification.
JUnit XML reports 14 suites, 5,696 tests and zero failures/errors/skips.

Regression checks failed before implementation. Independent final review found
no remaining findings. Scoped `git diff --check` passes.

## Offline resplit of real recordings

Executed the `--mode resplit --model gemini-3.8-flash-tts` path with fetch replaced
by a throwing function, an SDK mock that refuses initialization and no number
engine. Requests, both quota timestamps, fit/acceptance metrics, whole-file
SHA-256 values, modification/change timestamps and file identities were checked
before and after. All remained unchanged; accepted playback durations changed
with the padded clip edges.

| Language | Candidate runs | Saved segments | State | Accepted clip duration range (s) |
|---|---:|---:|---|---|
| French | 72 | 20 | segments (aligned) | 2.84–9.73 |
| Swahili | 60 | 0 | review whole: gap separation | — |
| Hindi | 49 | 0 | review whole: gap separation | — |
| Hausa | 83 | 20 | segments (aligned) | 3.88–15.37 |
| Nyanja | 51 | 0 | review whole: gap separation | — |

All 40 accepted clips gained exactly 100 ms on each side. French segment
playback totals 91.75 seconds; Hausa totals 125.15 seconds. Every segment's PCM
matches the indicated span of its unchanged whole-take PCM. There are 45 WAVs,
45 PCMs and five review sheets. No English take exists in the saved set.
Resplit made zero network calls and zero SDK initializations.

Local evidence paths (ignored output, retained for inspection):

- `voice/out/fix5-voice-final.log`
- `voice/out/fix5-kotlin.log`
- `voice/out/fix5-typescript.log`
- `voice/out/fix5-batch-before.json`
- `voice/out/fix5-resplit.json`: all metrics, whole-file evidence and all 40 clip edges
- `voice/out/gemini-3.8-flash-tts/batch/`: updated manifest, segments and review sheets

Native-speaker approval of pronunciation, grammar and the recorded words remains
pending. Timing alignment does not verify the transcript.
