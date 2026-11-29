# Build and run

Run from `android/`, with any JDK 21 and an Android SDK containing platform 36 and Build Tools 36.0.0. Set the paths below to your installations. No phone, system image or Firebase registration is required for the JVM tests, assembly or lint. The first build needs access to the pinned Gradle and Maven dependencies.

```powershell
$env:JAVA_HOME = "<JDK 21 home>"
$env:ANDROID_HOME = "<Android SDK home>"
./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest --dependency-verification=strict --console=plain
```

On Linux or macOS:

```sh
export JAVA_HOME="<JDK 21 home>"
export ANDROID_HOME="<Android SDK home>"
chmod +x ./gradlew
./gradlew :protocol:test :app:testEmulatorDebugUnitTest --dependency-verification=strict --console=plain
```

The bundled P1 case-count and label assertions always run. The separate source-hash check skips only when all private P1 source fixtures are absent; if any is present, every source must exist and match its pinned hash. Those source files are held privately by the owner. The optional recorded-response replay also skips unless its private receipt is supplied. `scripts/generate-p1-fixtures.mjs` needs those private source fixtures and cannot regenerate them from a public clone.

Release-flavour unit tests are not a supported target: placeholder builds without the private Firebase configuration deliberately refuse live Firebase in `AppGraph.kt` and `FirebaseEnvironment.kt`, and the Compose test manifest is a debug-only dependency in `app/build.gradle.kts`.

To assemble every flavour and run lint on Windows:

```powershell
./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest assembleDebug assembleRelease lint --dependency-verification=strict --console=plain
```

Use `./gradlew` for the same tasks on Linux or macOS. Add `--offline` after the dependencies have been cached.

Dependencies are locked and checked with Gradle SHA-256 verification. The wrapper checks its distribution checksum. Robolectric's four pinned Android JVM framework jars also resolve through Gradle verification; tests use an offline directory and cannot download a different SDK themselves. These jars are not Android system images. Do not regenerate locks or checksums to conceal a verification failure.

`:app` contains Compose, Android intake/storage/audio, Firebase/Nano adapters, QR scanning and helper/proof surfaces. `:protocol` contains the exact public protocol operations, validators and QR codec. Both depend on `../engine/kotlin` through a composite build; no engine implementation is copied.

## Environments

| Flavour | Package | Backend and intake |
|---|---|---|
| `emulator` | `xyz.marra.android.emulator` | `demo-marra-android`, Auth 9099 and Firestore 8080 at `10.0.2.2`; SMS receiver and notification listener |
| `production` | `xyz.marra.android` | Owner-configured Firebase; notification listener and share intake |
| `sideload` | `xyz.marra.android` | Same Firebase registration; also requests the protected SMS-receiver permission |

`assembleDebug` builds all three debug APKs; `assembleRelease` builds all three **unsigned** release APKs under `app/build/outputs/apk/<flavour>/<type>/`. Production and sideload share an application ID and cannot coexist. Release compiles only the Play Integrity App Check provider; debug compiles the debug provider. No debug token is supplied or registered by this project.

No real `google-services.json` is required to build. For production networking, supply an untracked `android/google-services.json` in the example's format, selecting the `xyz.marra.android` client. The build reads its public project/app/API-key identifiers and web OAuth client ID directly; it does not apply the Google Services plugin. An optional `-PgoogleWebClientId=...` overrides that OAuth ID. The owner must register the actual signing certificate/package, configure Google sign-in and enforcement, and provide reviewed library/configuration data. Placeholder builds refuse live Firebase networking. Do not commit configuration or signing material.

To use forwarded Firebase emulators on a connected phone, build with `-PemulatorHost=127.0.0.1` and run `adb reverse tcp:9099 tcp:9099` and `adb reverse tcp:8080 tcp:8080`. On a standard Android emulator, use the default `10.0.2.2`. These build steps install no emulator or system image. Firebase has no AI Logic emulator, so the emulator flavour refuses the cloud branch of the Unknown action.

## Android unknown-alert release evidence

The Unknown action is unavailable until the owner independently approves a native B2 capture for the selected Firebase target, release flavour and model stage. Debug and emulator builds always keep this action closed. Teaching and private extraction use their existing on-device mode.

Run the matching task from `android/` to obtain the bindings for a capture. Both tasks run locally and print hashes and public model metadata.

```powershell
./gradlew.bat :app:printProductionReleaseUnknownB2Bindings --offline --dependency-verification=strict
./gradlew.bat :app:printSideloadReleaseUnknownB2Bindings --offline --dependency-verification=strict
```

Use the native Firebase AI Logic SDK, the selected model stage and the frozen 25 synthetic T1 cases. Keep the private capture outside the APK. The reviewer checks the actual SDK origin for each case, hashes the exact outgoing category markers, compares predictions with the frozen labels and inspects the capture for planted names, numbers and phone strings. The build requires zero leaked name or number tokens, all 25 cases in cloud and at least 20 correct kinds.

Store the reviewed, value-free receipt at `android/release/<variant>.unknown-b2.json`. The receipt contains exactly the following fields.

| Fields | Values |
|---|---|
| `version`, `evidenceClass` | `MARRA-ANDROID-B2-1`, `live-android-firebase-ai-logic` |
| `variant`, `sourceSha256`, `configSha256`, `corpusSha256`, `provider`, `model`, `sdkVersion`, `bridgeVersion`, `mlKitVersion`, `requestedMode` | Copy the binding task's exact values |
| `modelRelease`, `captureSha256` | The measured `STABLE` or `PREVIEW` stage and the lowercase SHA-256 of the independent capture |
| `canaries` | Positive integer counts for `publicNameCases`, `unfamiliarNameCases`, `numberCases` and `phoneCases`, with `leakedNameTokens` and `leakedNumberTokens` both zero |
| `cases` | One row per frozen ID with `caseId`, `shapeSha256`, the observed `kind`, SDK `inferenceSource` equal to `IN_CLOUD`, and zero `leakedNameTokens` and `leakedNumberTokens` |

After inspecting the capture and exact receipt bytes, the owner records the receipt's lowercase SHA-256 under its variant name in `android/release/unknown-b2-approvals.json`. The checked-in empty map keeps both variants closed. Gradle verifies the pinned bytes and all bindings before embedding the digest and approved stage. A changed receipt, target, relevant source or dependency invalidates the approval. The receipt and capture stay outside the APK. An approved build still shows the exact category markers and requires spoken permission for each individual request.

The build verifier requires Node.js when checking a pin or printing bindings. From the repository root, `node --test android/scripts/unknown-release.test.mjs` exercises the verifier with temporary synthetic receipts.

### Prepare the native capture

The capture uses a separately built instrumentation APK. Ordinary debug instrumentation continues to run the existing P1 and teaching tests. From `android/`, select the release flavour explicitly. These tasks build locally.

```powershell
./gradlew.bat -PnativeB2Instrumentation=true :app:assembleProductionRelease :app:assembleProductionReleaseAndroidTest --offline --dependency-verification=strict
./gradlew.bat -q :app:printProductionReleaseUnknownB2Bindings --offline --dependency-verification=strict | Set-Content -Encoding utf8NoBOM bindings.json
```

Use the corresponding `SideloadRelease` tasks for sideload evidence. Keep the binding JSON and build transcript in the private evidence directory. The owner signs the target and test APKs with the same registered release signer. Verify both with `apksigner verify --verbose --print-certs` and independently compute SHA-256 on the final signed bytes, including any installed splits. Play Integrity must accept the actual distribution channel, app registration and signing certificate. A successful token refresh or model response alone cannot establish backend enforcement.

Before the run, record a fresh UUID v4, the declared Nano stage, project ID and both verified artifact identities in a private `manifest.json`. Its exact keys are `runId`, `modelRelease`, `projectId`, `target` and `test`. Each artifact has `packageName`, `baseSha256`, `signerSha256` and `splits`. Use `xyz.marra.android` and `xyz.marra.android.test`. An unsplit APK has `[]`. Each split has `name` and `sha256`, sorted by name. Use lowercase hashes. Retain the build transcript and signed artifacts so the reviewer can connect the source snapshot to these binaries. The target digest identifies the measured preapproval build. A subsequent build embedding an approved receipt has different bytes.

Install the owner-signed artifacts on the designated physical device through the approved distribution path. The following command begins the 25 synthetic attempts. Supply the paths to the pre-recorded private manifests and select the intended device. Test discovery without the acknowledgement skips before launching the activity or requesting App Check.

```powershell
$b = Get-Content -LiteralPath bindings.json -Raw | ConvertFrom-Json
$m = Get-Content -LiteralPath manifest.json -Raw | ConvertFrom-Json
adb -s $deviceSerial shell am instrument -w -e class 'xyz.marra.b2.NativeB2CaptureTest#capture' -e nativeB2Ack RUN_25_SYNTHETIC_RELEASE_CASES -e runId $m.runId -e variant $b.variant -e modelRelease $m.modelRelease -e sourceSha256 $b.sourceSha256 -e configSha256 $b.configSha256 -e targetApkSha256 $m.target.baseSha256 -e testApkSha256 $m.test.baseSha256 -e signerSha256 $m.target.signerSha256 xyz.marra.android.test/androidx.test.runner.AndroidJUnitRunner
adb -s $deviceSerial pull "/sdcard/Android/data/xyz.marra.android/files/native-b2/$($m.runId).json" capture.json
node scripts/unknown-capture.mjs assess capture.json bindings.json manifest.json
```

The capture runs in the real foreground activity and requests a fresh Play Integrity token. It measures the selected Nano stage's structured-output availability, then uses the production Google AI model settings and `PREFER_ON_DEVICE` for each case. A pause, cancellation or 60-second timeout ends the run. Keep partial and unsuccessful runs. A run ID can be used once on that installation. The report records the SDK origin and returned model version on qualifying cases. Cloud fallback can occur for several reasons, including errors on a device that reported availability.

For each frozen case, the Android shaper first processes the original synthetic alert. It then processes four planted values in matching marker positions, covering a public-vocabulary name, an unfamiliar name, a numeric identifier and a phone number. Both results must match the frozen marker shape. Only that marker string enters the model. The pinned Firebase client exposes its private model transport to this test through checked field names. Ktor supplies the serialized HTTP entity before dispatch. The test validates the complete entity, forwards it unchanged once, and reads the saved successful response without consuming the SDK copy. The private capture retains the validated request bytes, a bounded response digest and closed decision fields. Headers, token values, challenge responses and error bodies stay outside the evidence. This observation does not measure TLS packets or count OkHttp's internal retries.

The assessor recomputes the source and harness bindings, the 25 marker hashes, the closed request shapes and the score. An eligible result is ready for independent review. The assessor cannot create a release receipt or write an approval pin. Run its local checks with `node --test scripts/unknown-capture.test.mjs scripts/unknown-release.test.mjs` and exercise the native guards, Firebase serializer and Ktor body replay with `./gradlew.bat :app:testEmulatorDebugUnitTest --tests 'xyz.marra.b2.*' --offline --dependency-verification=strict`.

## Local Rules regression

The JVM suite checks Android composition. The additional local Firestore regressions load the production Rules bytes without changing or deploying them:

```powershell
Set-Location tools
npx.cmd --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-marra-android --config firebase-regression.json "node --test --test-concurrency=1 first-commit-regression.test.mjs library-revalidation.test.mjs"
```

This uses the existing repository's pinned Firebase test packages. It covers initial commit permissions/races and removal of cached trust after server refusal or loss of the exact confirmed reading. See [PROTOCOL.md](PROTOCOL.md).

Real hardware requirements and adb commands are in [DEVICE-GATES.md](DEVICE-GATES.md); API verification is in [VERSIONS.md](VERSIONS.md). Final test counts, APK sizes and remaining gates are in [REPORT.md](REPORT.md).
