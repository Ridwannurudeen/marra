# Verified Android dependencies

Verified 22 November 2026 against official documentation, Google Maven POMs, published Firebase source JARs and ML Kit AAR signatures. These are explicit compatible build pins, rather than a claim that every build tool is the newest release. The Gradle lockfiles and `gradle/verification-metadata.xml` record the resolved dependency graph and SHA-256 checksums.

| Component | Selected pin | Verification source |
|---|---|---|
| JDK/toolchain | 21; local Temurin `21.0.13.1+2` | Supplied JDK path; wrapper invocation uses this JDK; no toolchain download |
| Gradle | 8.13 | [Gradle distribution checksum](https://services.gradle.org/distributions/gradle-8.13-bin.zip.sha256): `20f1b1176237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78` |
| Android Gradle plugin | 8.13.2 | [AGP 8.13 release notes](https://developer.android.com/build/releases/agp-8-13-0-release-notes): API 36.1 maximum, Gradle 8.13 minimum, Kotlin 2.3 support |
| D8 / R8 | 9.5.33, explicit override | [Kotlin/D8/R8 support table](https://developer.android.com/build/kotlin-support): Kotlin 2.4 requires AGP 8.5.2+ and R8 9.1.29+; [Google Maven versions](https://dl.google.com/dl/android/maven2/com/android/tools/r8/maven-metadata.xml) lists 9.5.33 as the latest stable artifact on verification day; [official override instructions](https://r8.googlesource.com/r8/+/refs/heads/main/README.md#replacing-r8-in-android-gradle-plugin) |
| Kotlin Android/JVM, Compose compiler, serialization compiler | 2.3.21 | [Kotlin release history](https://kotlinlang.org/docs/releases.html), [KGP compatibility table](https://kotlinlang.org/docs/gradle-configure-project.html); the engine included build remains on its own Kotlin 2.1.20 |
| Kotlin standard library | 2.4.0 | [ML Kit Prompt beta5 POM](https://dl.google.com/dl/android/maven2/com/google/mlkit/genai-prompt/1.0.0-beta5/genai-prompt-1.0.0-beta5.pom); resolved dependency graph, no forced downgrade |
| KSP2 | 2.3.12 | [Google KSP release](https://github.com/google/ksp/releases/tag/2.3.12); newer than the processor's 2.3.6 symbol API baseline |
| Compose BoM | 2025.05.01 | [Google Maven POM](https://dl.google.com/dl/android/maven2/androidx/compose/compose-bom/2025.05.01/compose-bom-2025.05.01.pom): UI/foundation 1.8.2, Material 3 1.3.2 |
| Activity Compose / lifecycle runtime and process | 1.10.1 / 2.9.1 | Explicit Gradle declarations and the strictly verified resolved artifacts |
| Firebase BoM | 35.2.0 | [Firebase release notes](https://firebase.google.com/support/release-notes/android), [published BoM POM](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-bom/35.2.0/firebase-bom-35.2.0.pom) |
| Firebase AI Logic | 18.2.0, from BoM | Same BoM; published `firebase-ai-18.2.0-sources.jar` inspected |
| Firebase on-device bridge | 16.0.0-beta08, explicit | [Published POM](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-ai-ondevice/16.0.0-beta08/firebase-ai-ondevice-16.0.0-beta08.pom); not included in BoM |
| Firebase AI KSP processor | 17.0.0 | [Published POM](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-ai-ksp-processor/17.0.0/firebase-ai-ksp-processor-17.0.0.pom), [structured-output guide](https://firebase.google.com/docs/ai-logic/hybrid/android/generate-structured-output) |
| ML Kit Prompt | 1.0.0-beta5, explicit | On-device bridge POM; `javap` of the published AAR confirms `Generation.getClient(config)`, `checkStatus`, feature check, model name and `close` |
| ML Kit schema | 1.0.0-alpha2, explicit | On-device bridge POM, used by Firebase's generated ML Kit companion classes |
| App Check Play Integrity / debug | 20.1.0, from BoM | BoM POM. Debug dependency is `debugImplementation`; production uses [Play Integrity](https://firebase.google.com/docs/app-check/android/play-integrity-provider) |
| Firebase Authentication / Firestore | 25.0.0 / 27.2.0, from BoM | BoM POM |
| Credential Manager / Play services adapter / Google ID | 1.3.0 / 1.3.0 / 1.1.1 | Explicit Gradle declarations and the strictly verified resolved artifacts |
| Firebase Auth token-result API | firebase-auth-interop 20.0.0, transitive | [Auth 25.0.0 POM](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-auth/25.0.0/firebase-auth-25.0.0.pom); published bytecode confirms `GetTokenResult.getClaims()` and `getSignInProvider()` |
| Firebase Remote Config | 24.0.1, from BoM | BoM POM; [Android API](https://firebase.google.com/docs/reference/android/com/google/firebase/remoteconfig/FirebaseRemoteConfig), used for the fail-closed teaching policy |
| CameraX camera2/lifecycle/view | 1.5.1 | [CameraX release notes](https://developer.android.com/jetpack/androidx/releases/camera#1.5.1) |
| ML Kit bundled barcode | 17.3.0 | [Official barcode guide](https://developers.google.com/ml-kit/vision/barcode-scanning/android); bundled model works without a first-run model download |
| Coroutines Android, Play services, test | 1.11.0 | ML Kit Prompt beta5 POM requires core/Guava/reactive 1.11.0; direct pins align all coroutines modules |
| kotlinx.serialization JSON | 1.8.1 | Included engine API dependency and Firebase AI POM |
| Core-library desugaring | 2.1.5 | Explicit `desugar_jdk_libs` declaration and the strictly verified resolved artifact |
| JUnit / Robolectric | 4.13.2 / 4.15.1 | Declared build pins; JVM and Android-resource tests run without a system image |
| Robolectric Android framework JVM jars | API 26 `8.0.0_r4-robolectric-r1-i7`; API 27 `8.1.0-robolectric-4611349-i7`; API 28 `9-robolectric-4913185-2-i7`; API 34 `14-robolectric-10818077-i7` | [Tagged SDK mapping](https://github.com/robolectric/robolectric/blob/robolectric-4.15.1/robolectric/src/main/java/org/robolectric/plugins/DefaultSdkProvider.java); each version resolves in a separate nontransitive Gradle configuration with SHA-256 verification, then [offline resolution](https://robolectric.org/configuring/#system-properties) |
| Android SDK | min 26; compile/target 36; build tools 36.0.0 | Installed SDK, plan/review and [hybrid guide](https://firebase.google.com/docs/ai-logic/hybrid/android/get-started) |

The first KSP build with Kotlin 2.1.20 failed with the exact missing ABI `KotlinJvmCompilerOptions.getJvmDefault()`. Kotlin 2.2.21 then ran KSP successfully, but compilation exposed metadata 2.4.0 in Firebase Authentication 25.0.0 and the ML Kit beta5/alpha2 artifacts. The selected Android compiler is therefore 2.3.21, which supports the next minor metadata; AGP/Gradle/KSP were aligned to the table above. The engine's compiler remains 2.1.20. No metadata-check bypass or runtime downgrade is used. Build results in the Android report are the compatibility proof; a version listed here alone is not a passing build claim.

AGP 8.13.2 embeds D8/R8 8.13.19, whose Kotlin metadata reader accepts at most 2.3.0. The first APK build exposed metadata rewrite warnings on these 2.4.0 dependencies despite successful Kotlin compilation. The published R8 override mechanism loads `com.android.tools:r8:9.5.33` from a `buildscript` block inside the top-level settings' `pluginManagement`; this preserves the engine's toolchain and avoids an AGP/Gradle major-version migration. A standalone D8 comparison on the actual ML Kit Prompt beta5 `classes.jar` reproduced the diagnostic with 8.13.19 and succeeded without it on 9.5.33; Firebase Authentication 25.0.0 also processed without diagnostics. The subsequent full Gradle toolchain verification completed successfully with 303 tasks, all three debug and all three unsigned release APK assemblies, and zero lint errors. That run contained zero Kotlin metadata rewrite diagnostics, proving the AGP override was effective. Final source-tree verification results are recorded separately in the Android report; real model availability, inference origin and network behaviour remain device gates.

## The real Nano API

Firebase Android hybrid inference is real: `firebase-ai` routes through `firebase-ai-ondevice`, whose published source delegates to ML Kit Prompt and AICore. There is no separate bundled Nano model. Model availability is device-dependent. The [hybrid guide](https://firebase.google.com/docs/ai-logic/hybrid/android/get-started) documents the two libraries and their API 26 floor.

`OnDeviceConfig` supports `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE`, temperature, topK, seed and `OnDeviceModelOption.STABLE` / `PREVIEW`. The selected model is an AICore category, not a pinned model binary. We default to STABLE; P1 explicitly repeats with PREVIEW and records the actual SDK model name. [`InferenceSource`](https://firebase.google.com/docs/ai-logic/hybrid/android/configuration-options) is a Firebase value class, not a Kotlin enum or a trusted display string. Acceptance compares it to the real `InferenceSource.ON_DEVICE` constant.

Firebase structured hybrid output uses `com.google.firebase.ai.annotations.Generable`, `@Serializable`, an empty companion and the Firebase KSP processor. Generated `firebaseAISchema()` is passed to `generateObject`; the origin is `result.response.inferenceSource`, and the parsed object is `result.getObject()`. Firebase's processor also creates ML Kit companion classes; importing ML Kit's similarly named annotation directly would be a different API. See the [Firebase structured guide](https://firebase.google.com/docs/ai-logic/hybrid/android/generate-structured-output).

The direct ML Kit guide still names Prompt beta4/schema alpha1. The downloaded beta08 Firebase bridge POM requires Prompt beta5/schema alpha2, so this build follows the published bridge rather than mixing those versions. ML Kit's status API is used only to check/download the matching STABLE or PREVIEW model before creating a Firebase inference model; no alert text enters that client.

Cloud fallback is pinned to `gemini-3.5-flash-lite`, listed as supported without mandatory billing in the [official model catalog](https://firebase.google.com/docs/ai-logic/models). The actual returned model version and inference origin remain separate SDK evidence. No cloud inference is enabled in the emulator environment: the [Local Emulator Suite product list](https://firebase.google.com/docs/emulator-suite) has no AI Logic service.

The processor's list-item annotation handling was also exercised by compilation. Its source forwards all `@Guide` parameters to a string list's item when `enumValues` is present; adding `minItems`/`maxItems` to the same annotation triggers its invalid generic `toClassName()` warning path. The schemas retain enum constraints and enforce list sizes in engine/application validation. Numeric bounds are not attached to list-valued audit IDs; the engine validates each ID. See [processor source](https://github.com/firebase/firebase-android-sdk/blob/main/ai-logic/firebase-ai-ksp-processor/src/main/kotlin/com/google/firebase/ai/ksp/SchemaSymbolProcessorVisitor.kt).

## Auth member identity

The published Auth 25.0.0 `FirebaseUser.getIdToken(boolean)` returns `Task<GetTokenResult>`; Android requests a fresh token with `true`. Its transitive Auth interop 20.0.0 class exposes `getClaims(): Map<String, Object>` and reads `getSignInProvider()` from the nested `firebase.sign_in_provider` claim. These signatures were checked in the actual artifacts and against the [FirebaseUser](https://firebase.google.com/docs/reference/android/com/google/firebase/auth/FirebaseUser) and [GetTokenResult](https://firebase.google.com/docs/reference/android/com/google/firebase/auth/GetTokenResult) references.

The contributor boundary requires current provider `google.com`, verified email and exactly one nonempty string in `claims["firebase"]["identities"]["google.com"]`. Preserve that Google subject's exact bytes when deriving the Revision 6 member. The top-level `sub` is the Firebase UID. Rules independently derive ownership from the authenticated token; the client-computed member is not authorization proof. These claim meanings are documented in the [Firestore Request reference](https://firebase.google.com/docs/reference/rules/rules.firestore.Request#auth).

## Inspected artifact fingerprints

Fix 1 also inspected the published [Firestore 27.2.0 source JAR](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-firestore/27.2.0/firebase-firestore-27.2.0-sources.jar) and [App Check 20.1.0 source JAR](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-appcheck/20.1.0/firebase-appcheck-20.1.0-sources.jar), matching the locked runtime versions:

- `FirestoreCallCredentials.java:78-108` obtains the App Check token and sends it as `x-firebase-appcheck`. A failed token task maps to gRPC `UNAUTHENTICATED` (`:103`).
- `DefaultFirebaseAppCheck.java:201-218` can instead return a successful interop result containing a dummy token after exchange failure. `FirebaseAppCheckTokenProvider.java:90-100` forwards its token string. Server rejection therefore travels as an ordinary Firestore error; a `PERMISSION_DENIED` code alone does not establish a Rules refusal for one document.
- `Util.java:159-162` converts gRPC status into `FirebaseFirestoreException` with the same message, numeric code and status cause, adding no document path or App Check discriminator. The client does not infer scope from message text.
- `DefaultFirebaseAppCheck.java:248-264` shows the public `getAppCheckToken(false)` and the interop provider use the same cached credential. Fix 2 removes the extra application token acquisition and all denial-based quarantine: Firestore attaches the token itself. A successful bare-reader control read cannot establish the cause/scope of another denial. Any Firestore refusal or App Check failure aborts sync with cache/pairings unchanged. Only an exact missing document or individually readable not-ready parent supplies quarantine evidence, with the more-than-two circuit breaker. Tokens remain absent from review payloads, logs and persisted state.
- `Transaction.java:150-160` verifies the `update(DocumentReference, FieldPath, Object, Object...)` overload used for C19's exact leaf writes and explicit deletion sentinels.

Listener signatures were verified in installed `platforms/android-36/android.jar`: static `NotificationListenerService.requestRebind(ComponentName)` and `NotificationManager.isNotificationListenerAccessGranted(ComponentName)`. The latter starts at API 27, verified in installed `data/api-versions.xml`; API 26 uses exact `ComponentName` matching in `enabled_notification_listeners`. A still-unbound access-granted listener gets a five-second `PackageManager.setComponentEnabledSetting` disabled/enabled fallback with `DONT_KILL_APP` and re-enabling in `finally`.

SMS-default discovery uses `Telephony.Sms.getDefaultSmsPackage`, checked in the installed SDK. `ACTION_DEFAULT_SMS_PACKAGE_CHANGED` targets only the old/new default SMS packages ([Android contract](https://developer.android.com/reference/android/provider/Telephony.Sms.Intents#ACTION_DEFAULT_SMS_PACKAGE_CHANGED)); Marra cannot rely on receiving it, and the public SDK exposes no cross-app RoleManager change listener. A fresh IO lookup therefore precedes every admission; the cached default/explicit-bound sets are updated before any text is read. `CoroutineStart.UNDISPATCHED` enters the [fair FIFO mutex](https://kotlinlang.org/api/kotlinx.coroutines/kotlinx-coroutines-core/kotlinx.coroutines.sync/-mutex/lock.html) before dispatch so role lookups cannot reorder delivered alerts. The tests cover uninterrupted default changes, off-main lookup, ordering and rejected floods.

Queued arrival speech uses `SystemClock.elapsedRealtime`, verified in the installed SDK and [Android's clock reference](https://developer.android.com/reference/android/os/SystemClock). It includes deep sleep and expires only after 600,000 ms; a failed voice retry does not extend that age. Manual replay remains an explicit current-user action.

These checksums identify the exact artifacts inspected during API verification. Runtime Gradle verification remains authoritative for every build artifact and transitive dependency.

| Artifact | SHA-256 |
|---|---|
| `firebase-ai-18.2.0-sources.jar` | `ACD46CC82C1021E47DBAAF6BA1DB8D90A763868CA3725446C6477577C82AE007` |
| `firebase-ai-ondevice-16.0.0-beta08-sources.jar` | `547F02350FDCE7AF96DE5EC2F95709F27A41E96D47B754CCFF313424A8B68AAF` |
| `genai-prompt-1.0.0-beta5.aar` | `6CE6511BFD9212BE1E8D08BF88ED83C41A535B8CE63D38110D49D8BF379292FF` |
| `firebase-ai-ksp-processor-17.0.0.jar` | `F09FD3D932456D524B929E5D2FFD42EA67A79D531388EAA1979F04E338041BE1` |
| `r8-9.5.33.jar` | `9743E95DE295FB6F5490E21DA26536E4D0921809511423122FF20328A572E7F5` |
| `firebase-firestore-27.2.0-sources.jar` | `EEDB28664DBA2019D375678AA56134A1B7480D347660BFC7202D9C85CB9F16BD` |
| `firebase-appcheck-20.1.0-sources.jar` | `3BB91FD3FBB14E7669B6704DE0B62B7A2E8CCA7EB8A267C9EB23BB7B76D11156` |
