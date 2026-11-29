# P3 fix 2 — offline recovery, 22 November 2026

Historical fix-2 results. [FIX3.md](FIX3.md) records subsequent durability,
recovery and aligned-splitter behavior, including the later French resplit.

Replaced the repeated-group base64 regex with a linear negated character-class
scan, length and trailing-padding checks. The canonical Buffer round-trip check
is retained. A synthetic PCM16 WAV with over 16 MiB of base64 reproduced the
original stack overflow before the fix and passes afterward. Invalid characters,
lengths, padding and nonzero pad bits remain rejected.

The payload-size audit also replaced recursive SDK error redaction with an
explicit work stack and removed argument spread over retry details. Regressions
cover 20,000 nested objects/arrays and 200,000 retry details; both reproduced
stack overflows before their fixes. Remaining regexes have no repeated-group
payload scans. WAV parsing and PCM splitting already use loops; saved-artifact
verification traverses the generated take/segment hierarchy, not samples.

`--mode recover --raw <path>` reads the saver's decompressed JSON, associates it
with the latest HTTP 200 batch request and enforces project refusal. It requires
no config, App Check, live acknowledgement, built engine or SDK initialization.
It uses the live take's audio validator, splitter and artifact writer, preserves
the original error and request count, and marks the request and completed take
as recovered with a timestamp and raw-response hash. The pinned SDK's blocked
candidate finish reasons also refuse offline. A fixture generated through the
actual saver verifies recovery and a subsequent mocked batch resume making
exactly five calls, excluding French.

## Real French response

Executed offline from the repository root:

```powershell
node voice/p3.mjs --mode recover --raw voice/out/raw/gemini-3.8-flash-tts/2026-11-22T13-04-16-616Z-batch-fr-attempt-1.bin
```

- Raw file: 7,117,588 bytes of decompressed JSON, despite its saved gzip header.
- Duration: **111.04 seconds**; 5,329,920 PCM bytes, 24 kHz mono PCM16.
- Detected segments: **7**, so the saved status is **review whole**.
- Only six internal low-energy runs met the existing 1.2-second boundary
  threshold: 1.59, 1.31, 1.35, 1.27, 1.29 and 1.36 seconds, starting at
  3.11, 8.21, 13.69, 23.43, 29.10 and 35.33 seconds. Another 38 internal
  runs lasted at least 0.3 seconds but less than 1.2 seconds. The splitter
  settings are unchanged; no twenty-way alignment was fabricated.
- Whole WAV and PCM saved with matching hashes and exact parsed PCM equality.
- Review sheet path, under ignored local output:
  `voice/out/gemini-3.8-flash-tts/batch/review-fr.html`.
- Manifest path: `voice/out/gemini-3.8-flash-tts/batch/batch.json`; French is recovered,
  request count remains one, and plain batch resume skips it after validation.

## Validation and remaining work

`npm --prefix voice test`: **105 passed, 0 failed, 0 skipped**.

Only `voice/` was changed. No live call, deployment, commit or emulator ran.
The whole French take needs native review; twenty distinct carrier boundaries
are not established by this silence scan. The owner can resume the
remaining five languages using the existing authorized live batch command.
