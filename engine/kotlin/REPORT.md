# Kotlin fix 1, 21 November 2026

All requested fixes are applied within `engine/`. No commit, Firebase command,
deployment or submission was performed. The two working-copy specifications were
read only; neither excluded spike directory was accessed.

## Validation

| Check | Result |
|---|---|
| TypeScript `npm --prefix engine/ts test` | **748 passed**, zero failures/skips; strict typecheck passed. Baseline: 742. |
| Kotlin clean offline build with strict dependency verification | **706 JUnit tests passed**, zero failures/errors/skips. Baseline: 700. |
| Differential APIs | **140,000 paired calls**, 2,000 each across 68 exported functions, the EngineError constructor and BalanceTracker.ingest; zero common-domain divergences. |
| Compact JSON | **2,028 paired inputs**, zero divergences in binary64 spelling, escaping and property ordering. |
| Q5 | **Two explicitly asserted owner-ratified differences**: fractional audit ID and underflowed reading temperature. They are outside the common-domain parity total. |
| TS-only non-JSON rejection | **One `auditOutbound/undefined` case** reaches `payload`; Kotlin JsonElement cannot represent undefined. |
| Derived vectors | **8/8** hashes independently verified by `scripts/check-derived.py`. |
| Unicode regeneration | Both TS and Kotlin checks pass, including all six source byte lengths/SHA-256 values. |
| Gradle integrity | **22 plugin classpath modules locked; 53 components / 102 artifacts with SHA-256; zero missing hashes or trust bypasses.** |

The full **per-stage hit table for every API**, aggregate stage counts, returned
limit-stage counts and precise coverage bounds are in
[CROSS-CHECK.md](CROSS-CHECK.md). The reproducible machine-readable result is
[cross-check-results.json](cross-check-results.json).

Commands run from the repository root, with `JAVA_HOME` pointing to the owner's
JDK 21 installation:

```powershell
npm --prefix engine/ts test
./engine/kotlin/gradlew.bat -p engine/kotlin --console=plain --dependency-verification strict --offline clean build
python engine/scripts/check-derived.py
node engine/scripts/generate-unicode.mjs --check
node engine/scripts/generate-kotlin-unicode.mjs --check
node engine/scripts/cross-check.mjs
```

The clean build and differential run were completed sequentially. The first
overlapping clean attempt encountered open test logs, so it was rerun after the
cross-check process ended. The successful counts above come from the clean
sequential rerun. Regression failures were reproduced before production fixes.

## Rejection and output coverage

The CLI and runner return `{ok, stage}` for EngineError rejections and compare
complete successful outputs. Unexpected exceptions still fail the run. An
export inventory assertion prevents missing APIs, and a separate stage manifest
requires every reachable caller-visible rejection stage for each callable.

Seeded cases include source/category failures; unsupported composites; malformed
sample intake; OTP and redaction; invalid audit metadata; exact, repeated and
case-folded flagged-token survival; copied-value/currency vetoes; direction/kind
evidence; negative-corpus admission; typing; canonical limits and grammar;
scanner ambiguity and work counters; reading bindings and catalogs; balances;
and speech/refusal outputs. Valid variants retain all eleven money profiles,
six decimal digit blocks, Unicode literals and empty anchor edges. Seeds vary
teaching/source/model identities, frame hashes, extracted values and balance
events. Finite guard fixtures can repeat; counts are executions, not a claim of
2,000 distinct JSON inputs for every finite-domain predicate.

`buildStructure/structure` is a defensive unreachable guard: the common token
sequence and preceding equal-gap-presence check guarantee identical rebuilt
anchors. It is documented rather than reported as a fabricated hit.
`auditOutbound/payload` is exercised by the extra TS-only undefined case.
Limit helpers and policy refusals return normal outputs; their outputs are
compared, and returned limit stages have their own hit counts.

## Kotlin fixes

- Balance timestamps must convert to finite doubles before exact-decimal state
  processing; raw `1e400` and `-1e400` reject at `balance`.
- Only the four safety flags `otpSignal`, `uncertainCode`, `redacted` and
  `pending` use fail-closed flag decoding: absent/null/false are unset; every
  other present value is set. Permission/attestation booleans remain strict.
  Tests cover `1`, `"yes"`, `{}`, `[]`, `0` and `""` through speech/policy/balance.
- Malformed teaching samples, missing/non-string text and malformed extraction
  objects reject at `input` instead of throwing cast/missing-key exceptions.
- Catalog pageCount must be an integer from 1 to 2,000. The 2,000 boundary
  succeeds and 2,001 fails in both engines.
- Raw KMP and already-normalized scanner primitives now preserve TS native
  string iteration for isolated surrogates, so prefix/capture rejection stages
  agree. Normal intake `scan` still strictly rejects malformed strings at
  `decode`; anchors and captures retain their validation. Two added regression
  methods cover both raw/compiled overloads and supplementary offsets.

## Every TypeScript change

| File | Change and regression coverage |
|---|---|
| `ts/src/reading.ts` | Tariff `enabled` must be literal true; pageCount is required, integer and 1–2,000. Model `enabled` and `temperatureZeroVerified` must also be literal true, matching Kotlin. Tests cover missing/non-boolean values and 2,000/2,001. |
| `ts/src/policy.ts` | OTP/redaction policy and unknown amount speech treat every non-null/non-false safety flag as set. Malformed flags cannot authorize teaching or cloud shape calls. |
| `ts/src/speech.ts` | The same fail-closed OTP/uncertain/redacted checks protect every speech action, including explicit private balance actions. |
| `ts/src/balance.ts` | Every non-null/non-false pending flag suppresses arithmetic claims. |
| `ts/src/engine.ts` | Malformed sample arrays, sample shapes, text and extraction objects reject at input; safe-intake checks keep their prior ordering. |
| `ts/test/validation-fix1.test.ts` | Six new regression tests for tariff metadata, policy flags, known/unknown speech, pending flags, malformed teaching intake and model booleans. |
| `ts/test/derived.test.ts` | Derivation provenance comes from the exact eight expected vector cases, retaining independent byte/hash and corruption checks; no spec read. |
| `ts/test/vectors.test.ts` | Inventory asserts the complete 77 named IDs from the fixed family ranges, retaining uniqueness, 13 digest rows and six Unicode rows; no spec read. |

## Spec decision and fixture isolation

Q5 in [QUESTIONS.md](../QUESTIONS.md) was **ratified by the owner, 22 Nov 2026**.
The runner explicitly asserts both deliberate fail-closed differences:
TS JSON parsing rounds `1.0000000000000001` to an integral audit ID and `1e-400`
to zero temperature; Kotlin rejects the raw decimals at `audit` and `reading`.
They are reported separately instead of being hidden or counted as parity.

Q6 records the missing-pageCount/non-boolean-enabled divergence and resolution.
Read-only SPEC-firestore section 2 explicitly requires tariff pageCount integer
1–2,000 and enabled boolean; its model manifest requires enabled boolean and
temperatureZeroVerified true. SPEC-template section 10 requires catalog
sender/local-pairing authorization and provides no optional-field override.
Both engines now fail closed. The bound makes the `1e+21` tariff-page digest
spelling difference unreachable.

SharedVectors and both TS fixture tests now derive expectations only from
`engine/vectors/` and fixed fixture inventories. Spec text is unnecessary: the
existing eight derivation markers/preimages and all 77 named IDs provide the
required assertions. Unicode tests independently read the pinned local Unicode
assets. No test reads working-copy specifications.

## Build supply chain

`buildscript-gradle.lockfile` locks the plugin classpath using Gradle's
buildscript dependency-locking API; project configurations remain locked in
`gradle.lockfile`. `gradle/verification-metadata.xml` was generated with
`--write-verification-metadata sha256`, including metadata verification.
The clean build passes with `--dependency-verification strict --offline`.
No PGP key or trusted-artifact bypass was added. The wrapper's pinned Gradle
8.12.1 distribution checksum remains in force.

Removed the unused crossCheck task and marra.repo property. The runner uses
crossCheckClasspath and requires JAVA_HOME; it contains no hardcoded JDK path.

No normative digest changed. Android/SDK/Rules/audio/device and release gates
remain outside this pure-engine report. The owner ratified Q5 on 22 Nov 2026.

## Review follow-ups (21 Nov; not blocking)
- The balance timestamp difference was resolved in the checkpoint implementation: both engines use binary64 timestamps, and ingest now requires nonnegative safe integers with `eventTime <= receivedAt`. Raw `1e-400` becomes zero in both; `stateTimestampsFollowBinary64ButRequireCanonicalSpelling` verifies the boundary. The two separate Q5 metadata differences were ratified by the owner on 22 Nov 2026.
- Other Kotlin flags (`verified`, `knownSource`) require a literal `true`, where TS accepts any truthy value. Kotlin is stricter, so this fails closed. Align TS to the strict form in a later pass.
