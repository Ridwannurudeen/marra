# P3 fix 1 — offline validation, 22 November 2026

Historical fix-1 results. [FIX3.md](FIX3.md) records subsequent durability,
recovery and aligned-splitter behavior and current verification counts.

All requested changes are implemented locally. No live TTS call, deployment,
commit, Firestore emulator or edit to other components was made in this run.
The successful live call and 3 RPM / 10K TPM / 10 RPD limits are the
owner's measurements supplied in the recorded requirements.

## Number rules

Hausa now uses `da kuma` between thousand/million/billion groups and their
remainders, keeping `da` inside coefficients. This reinforced coordinator
preserves the scale-first structure and distinguishes 20,001 from 21,000
without punctuation. Its systematic use here is a deliberate careful reading
style awaiting native approval. The source and reasoning are in
[ha.json](../engine/numbers/ha.json), including
[Abdoulaye's coordination chapter](https://doi.org/10.1075/tsl.58.10abd).

Nyanja now uses `kudza` at the same group boundaries, keeping `ndi` and
`ndi mphambu` within coefficients. This additive numeral linker is documented
in Gerdes §2.6, pp58–59, reproducing the Cinyanja grammar pp56–58; applying it
to million/billion loanwords remains provisional. See the review note in
[ny.json](../engine/numbers/ny.json) and
[the source](https://www.academia.edu/166077866/A_Numeração_em_Moçambique_Contribuição_para_uma_reflexão_sobre_cultura_língua_e_educação_matemática).
English, French, Swahili and Hindi connectors are unchanged.

Both engines omit a zero minor component. The vectors and amount tests agree.
The disputed Hausa, Nyanja and Swahili forms remain unchanged and appear as
explicit questions under each language's **Questions for the native speaker**
in [ROUNDTRIP.md](ROUNDTRIP.md). Hindi reference classification compares the
complete strings against the expected alternative grouping.

## Verification

| Check | Result |
|---|---:|
| Full TypeScript suite, including typecheck | 4,960 passed; 0 failed/skipped |
| Full Kotlin suite, offline with strict dependency verification | 5,696 passed; 0 failed/error/skipped |
| Voice unit and mocked SDK tests | 95 passed; 0 failed/skipped |
| Normalized collision inputs per engine | 20,919,234; zero collisions across all six languages |
| TS/Kotlin differential APIs | 160,000 paired cases across 80 callables; zero common-domain divergences |
| Compact-JSON cross-check | 2,028 passed |
| Independent runner safety review | 19 focused tests passed; findings resolved |
| Chromium 159 on Windows and Firefox 159 on Ubuntu 24.04 / WSL | Each played all 42 fixture players; decisions downloaded; no CSP violations or network requests |

Each language's collision checks are dense for integers 0–1,200,000 inclusive
and for minor-unit inputs 0–1,200,000 inclusive in its local two-decimal profile.
Above those ranges, coverage is sampled: the 200-number fixed corpus and selected
million/billion coefficient/remainder combinations supply 1,094 distinct major
values in total. The integer check adds only values above 1,200,000; the local
amount check adds every minor remainder 0–99 at the sampled major values when
the resulting minor-unit input exceeds 1,200,000. The separate all-profile check
uses those same 1,094 sampled major values with every supported minor remainder
(0–99 for each of nine decimal profiles; 0 for XOF). It does not densely exhaust
every profile or the full supported number range.

The per-language counts are 1,200,944 integer inputs, 1,299,901 local minor-unit
inputs and 985,694 all-profile forms: 20,919,234 inputs across six languages per
engine. The unchanged engine tests remove ASCII commas and hyphens, collapse
whitespace and trim; they do not lowercase or remove apostrophes. Complete
normalized strings determine equality, with hashes used only to bucket
candidates. Fix 3 also records an offline stricter check on the same inputs:
remove ASCII commas, replace ASCII hyphens and apostrophes with spaces, collapse
whitespace, trim, then lowercase. It passed all 19 offline properties with zero
collisions across 20,919,234 inputs. This check is separate from the engine
tests; neither is a pronunciation or near-homophone test.

The two Q5 metadata differences remain separately asserted and are now labelled
**ratified by the owner** in the generator, machine report and all engine
handoff text. See [CROSS-CHECK.md](../engine/kotlin/CROSS-CHECK.md).

Browser verification uses Playwright 1.65.1 from `web/node_modules`, opens actual
`file://` pages, advances every audio player's clock, exports approve/reject
decisions and checks 320px, 375px and 1280px widths. The original
`media-src 'self'` CSP works in both engines and is retained. Windows Firefox
could not start because of a missing `mozglue` side-by-side assembly, so its
engine checks ran under WSL. Generated tones are labelled offline fixtures;
these tests establish playback, not native pronunciation. The repeatable test
is `node voice/test/review-browser.mjs`; `MARRA_REVIEW_BROWSERS` can select
`chromium` or `firefox` individually.

## Batch run

From the repository root, point `$config` at the existing authorized project's
private config. These are commands for the owner; they were not run here.

```powershell
npm --prefix engine/ts run build
node voice/p3.mjs --config "$config" --mode batch --model gemini-3.8-flash-tts --delay-ms 21000 --i-understand-this-is-live
```

This schedules six calls, each containing 20 native numbered carrier phrases.
It uses documented inline `<long pause>` tags and TextPart speech metadata for
delivery, without a system instruction or sampling parameters.
[Firebase documents the controls, 8,192-token input limit, 16,384-token output
limit and unsupported countTokens method](https://firebase.google.com/docs/ai-logic/generate-speech).

The runner records text/style bytes, code points, exact serialized request
bytes, a conservative input-token budget and response usage metadata. The
default delay is 21,000ms; a rolling 10K input-token budget can wait longer.
On a 429 it honours the largest Retry-After/RetryInfo delay, retries once, saves
any resulting take, then stops before the next language.

Whole WAV/PCM, segments, review sheets and the manifest live under
`voice/out/<model>/batch/`. Exactly 20 detected segments produce 20 amount
players beside the whole-take player. Any other count keeps the full take and
marks **review whole**, retaining approve/reject choices for every amount.
Segments retain their numbered lead-in and carrier; silence detection cannot
prove transcript alignment or native correctness.

`--resume` skips only validated completed takes. Failed, interrupted or damaged
attempts require `--resume --retry-failed` before another call. Raw HTTP 200
response bytes and redacted metadata survive extraction/validation failures
under `voice/out/raw/<model>/`. An exclusive output lock and atomic pre-call
reservations prevent concurrent or crash-triggered automatic repeat spending.
Model and mode output sets are isolated; verified selectable models are the
3.8 Flash and 3.8 Flash-Lite TTS IDs. Swahili requires Flash.

## Measured batch input sizes

Measured offline from the final built rules, default `Kore` voice and 96-byte
delivery style. Request bytes include the pinned SDK's `safetySettings: []`
and speech metadata; a mocked real-SDK test checks exact serialization.

| Language | Text code points | Text UTF-8 bytes | Request UTF-8 bytes | Conservative input-token budget |
|---|---:|---:|---:|---:|
| en | 1,665 | 1,665 | 2,049 | 2,017 |
| fr | 1,725 | 1,726 | 2,110 | 2,078 |
| sw | 1,602 | 1,602 | 1,986 | 1,954 |
| hi | 1,159 | 2,615 | 2,999 | 2,967 |
| ha | 1,820 | 1,877 | 2,261 | 2,229 |
| ny | 2,672 | 2,672 | 3,056 | 3,024 |

These are measured input sizes and conservative budgets, not measured live
token usage. Live pause duration, segmentation and the 20 native-speaker
approvals per language remain with the owner.

Automatic approval review rejected removal of the ignored temporary Kotlin
build/cache as “blocked by policy”; that cache remains.
