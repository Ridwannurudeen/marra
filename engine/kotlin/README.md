# Kotlin engine, version A

Pure Kotlin/JVM counterpart of the reviewed [TypeScript engine](../ts/src/index.ts), using
[SPEC-template](../../docs/SPEC-template.md), its fee-only reading requirements,
and [answered decisions](../QUESTIONS.md). No Android dependencies or runtime
network requests. Unicode 15.1 tables are a bundled resource; JVM Unicode tables
and normalization are not used.

From the repository root in PowerShell, set `JAVA_HOME` for each invocation:

```powershell
$env:JAVA_HOME = "<JDK 21 home>"
./engine/kotlin/gradlew.bat -p engine/kotlin clean build --console=plain --dependency-verification strict

$env:JAVA_HOME = "<JDK 21 home>"
node engine/scripts/cross-check.mjs

node engine/scripts/generate-kotlin-unicode.mjs --check
```

On other JVM platforms set `JAVA_HOME` to JDK 21, then use
`sh engine/kotlin/gradlew -p engine/kotlin build`. The cross-check needs Node 22+
and the TypeScript development dependencies installed with
`npm --prefix engine/ts ci --ignore-scripts`. It builds TypeScript and the Kotlin
test CLI itself. After the first dependency download, Gradle also supports
`--offline`; runtime engine calls never download anything.

The wrapper pins Gradle 8.12.1 and its distribution SHA-256. Kotlin 2.1.20,
kotlinx.serialization JSON 1.8.1, JUnit Jupiter 5.12.2 and Platform 1.12.2 are
pinned; `gradle.lockfile` records resolved dependency versions and
`buildscript-gradle.lockfile` locks the plugin classpath. Gradle verifies SHA-256
for all 102 resolved artifacts and metadata files using
`gradle/verification-metadata.xml`. The JVM
toolchain and bytecode target are 21. Build output is
`engine/kotlin/build/libs/marra-engine-0.1.0.jar`.

All APIs are in package `marra`, with the same function names and observable
JSON shapes as TypeScript. Structured plans and fields use `JsonObject` and
`JsonArray`, preserving exact field validation and nulls at input boundaries.
Unicode tokens, compiled anchors, installed frames and library matches have
Kotlin classes. Digests are synchronous uppercase strings from
`java.security.MessageDigest`; offsets count Unicode scalars. Money parsing and
balance calculations use `BigInteger`, with decimal strings at the boundary.

`prepareTeaching` returns value-free anchors, canonical text, skeleton hash,
typing and typing digest. `installFrame` validates and registers a frame with
immutable typing and cached KMP tables. `matchLibrary` accepts `LibraryEntry`
objects and refuses unregistered frames, unsafe intake and ambiguous matches.
Use `selectReading` with the exact bound confirmed digest before speech. Inference
helpers produce request plans and byte arrays represented as JSON integer lists;
they do not call an SDK. Platform adapters still supply verified source,
classification and inference evidence.

`prepareConfirmation` takes the same audited input with `source.kind = paste`
and `existingHash`, and returns structural confirmation with no observed sender.
`preparePractice`, `readPractice` (String/ByteArray) and `pastedSpeechEvents`
follow the shared [practice and paste contract](../README.md#synthetic-practice-and-pasted-message-speech).
Practice cannot enter production intake or installation; paste grants no sender
or numeric speech capability. Reviewed ER4 translations and public audio remain
pending under Q11; the event-policy implementation is not audio-release evidence.
`BalanceTracker.exportState(now: Double): String` and
`BalanceTracker.restoreState(serialized: String, now: Double,
coverageContinuous: Boolean = false): BalanceTracker` implement the shared
[device-local checkpoint contract](../README.md#device-local-balance-checkpoints).
With `coverageContinuous = true`, the adapter attests uninterrupted listener
coverage and the engine trusts stored baselines without an integrity check;
otherwise restore keeps only unexpired duplicate history. These private strings must never
enter QR payloads, Firestore, analytics or public caches.

Tests load every JSON file directly from `engine/vectors/`. They also check the
complete pinned NFC corpus, all code-point categories/decimal values, full
folding, deterministic LCS/convergence, scalar KMP bounds, privacy, teaching,
reading, speech and balance state transitions. The Unicode generator reads and
hash-verifies all six existing source files; regenerate without `--check`.

See [REPORT.md](REPORT.md) for measured counts and fixes.
The cross-check compares 2,000 seeded cases for each of 77 callables, including
rejections and complete successful outputs. It writes the per-stage hit table to
[CROSS-CHECK.md](CROSS-CHECK.md) and machine-readable counts to
[cross-check-results.json](cross-check-results.json). Q5's two owner-ratified raw-number
differences are asserted separately; see [QUESTIONS.md](../QUESTIONS.md).
