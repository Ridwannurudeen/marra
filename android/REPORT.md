# Android fix 4 verification

Current status, 29 Nov 2026: the 28 November extraction and teaching runs and the passing 29 November reading gate supersede the device status in this 22 November report. See [the measured results](../README.md#measured-results) and [current device gates](DEVICE-GATES.md). Historical test counts and limitations below remain unchanged.

Completed on 22 November 2026 inside `android/`. No commit, deployment, submission,
Android emulator or Firestore emulator startup occurred. No source in `engine/`,
`web/`, `firebase/`, `docs/` or `voice/` was edited. The existing
`serverEvidenceThatHashIsRetired` seam remains for Rules Revision 6.2.

## Findings and regressions

| Requirement | Fix | Tests |
|---|---|---|
| 1. Ready parent loses sender plans | Validate ACTIVE sender-plan metadata before fetching readings. Empty plans or no ACTIVE plan enter the retirement seam and quarantine the template under the existing confirmation/batch rules. If another ACTIVE plan remains, remove only inactive cached bindings, even when later reading/tariff validation skips the template. | `readyParentWithEmptyPlansQuarantinesCachedTemplateAndKeepsDormantPairing`; `readyParentWithOnlyPendingPlansQuarantinesItsCachedTemplate`; `inactiveCachedBindingIsRemovedEvenWhenOtherActivePlanIsSkipped`. |
| 2. Repeated skips | Persist `localSkipCounts`; a hash skipped on three consecutive completed FULL syncs becomes suspended and silent, regardless of skip reason. Selected-hash syncs do not increment the streak. Validated material clears it; later document evidence follows normal quarantine confirmation. Uncached suspended hashes are individually rechecked if omitted by a later query. | `thirdConsecutiveFullSyncSkipSuspendsAcrossRestartAndValidationClearsIt`; `partialSkipsDoNotCountAndValidatedFullSyncBreaksSkipStreak`; `mixedTariffsSkipBrokenTemplateAndRefreshGoodOnesWithoutQuarantiningCache` now checks suspension after the third real mixed-tariff skip; `documentEvidenceAfterThreeSkipsQuarantinesSuspendedHashesNormally`; `uncachedRepeatedSkipIsSuspendedThenIndividuallyConfirmedWhenOmitted`. |
| 3. Quarantined pairings | Remove both quarantine-based row-deletion paths. Keep every saved pairing through sync and restart; install only validated active rows. Pairings for quarantined templates remain dormant. | `laterSyncConfirmingSuspendedHashesQuarantinesThem` now asserts all four exact pairing rows survive and remain dormant after restart. Existing missing-reading, takedown and proportional-threshold tests now require original pairing retention. |
| 4. Reactivation | Require the exact digest/plan in an ACTIVE binding: support at least two and no rival at least two for that sender. A digest in `localQuarantine.readingDigests` requires explicit helper re-pairing. Private `localPairingApprovals` scope that approval to the originating address, hash, digest and quarantine check; approving one local sender cannot revive another. Ordinary sync and another digest's removal preserve approval; renewed retirement of the approved digest revokes it. | `dormantPairingNeedsTwoSenderVotesWithoutARivalQuorum` covers support one, rival two and a valid two-versus-one winner. `confirmedDigestWithoutActiveSenderPlanDoesNotReactivatePairing`; `quarantinedDigestCannotReactivateEvenWhenItsPlanIsActive`; `quarantinedDigestRequiresExplicitHelperPairingBeforeReactivation` checks exact sender scope and restart; `helperApprovalSurvivesOrdinarySyncAndOtherDigestRemovalButNotRenewedRetirement`. |
| 5. Helper-confirmed restore recovery | Expose failed restore to the unlocked helper screen. The native dialog names all four erased categories and requires “Erase and resync”; Cancel does nothing. Confirmation erases library, preferences, pairings, balance and their dedicated keystore alias, clears the in-memory balance tracker/trust and stale presentation/audio, then performs a full sync. Failed erasure leaves recovery available and write guards closed; successful erasure with an offline sync permits a normal retry. Reset never runs automatically. | `failedRestoreResetRequiresConfirmationErasesAllPartsAndResyncs`; `failedResetRemainsRecoverableAndOfflineResyncDoesNotRestoreErasedState`; `failedResetClearsPreviouslyMatchedReplayBeforeErasure`; `DeviceReaderTest.resetClearsTrustPairingsAndBalanceUntilAValidatedLibraryReturns`; `ReaderSessionTest.resetWaitsForDeliveryAndBlocksNewArrivalsUntilItsChangesFinish`; three `RestoreResetTest` cases cover explicit confirmation, Cancel/healthy state and busy guards at 375 dp. |
| 6. Status counts | Quarantined counts intersect hashes actually cached before the sync. Dormant pairing counts exclude pairings on suspended hashes. | `uncachedUntypedParentDoesNotCountAsQuarantined`; strengthened `massTakedownSuspendsSpeechAndPreservesRowsAndPairingsAcrossRestart`; the mixed-tariff test also rejects double-counted dormant pairings. |

**Accepted fail-safe from review item 6:** suspension is checked before sender
selection. An alert matching a suspended frame stays silent even if another
overlapping sender/frame could otherwise read it. This behavior is intentional
and retained.

The original regressions failed before the corresponding fixes. Separate review
regressions reproduced stale replay after failed erasure, an omitted uncached
suspended parent, and an approval invalidated by an unrelated digest's removal.
Their ignored logs are `fix4-behavior-before.log`, `fix4-pairing-before.log`,
`fix4-review-before.log` and `fix4-approval-before.log`.

The five reset API/UI regressions first failed compilation while the APIs were
absent (`fix4-regressions-before.log`).

Current protocol behavior is documented in [PROTOCOL.md](PROTOCOL.md). Earlier
fix 3 evidence is preserved in [FIX3-REPORT.md](FIX3-REPORT.md).

## Final verification

Executed with Temurin JDK `21.0.13.1+2` and the supplied Android SDK:

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA/Programs/jdk-21.0.13.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA/Android/Sdk"
./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest assembleDebug assembleRelease lint --dependency-verification=strict --console=plain
```

**BUILD SUCCESSFUL in 4m 24s**; 303 tasks, 63 executed and 240 up-to-date.
The complete ignored log is `fix4-final-verification.log`.

| Check | Result |
|---|---|
| App JVM / Robolectric | **235 tests, 27 suites**, zero failures, errors or skips |
| Protocol JVM | **70 tests, 5 suites**, zero failures, errors or skips |
| Total | **305 tests, 32 suites**; 20 additional app test methods over fix 3 |
| `assembleDebug` | All three flavours passed |
| `assembleRelease` | All three unsigned flavours passed |
| Requested `lint` | **0 errors / fatal findings**, 13 warnings |
| UI source detector | No findings for the changed helper surface |
| Final read-only reviews | Pairing/sync and restore/reset reviews found no remaining actionable issue |

Counts come from the final JUnit XML and lint XML. Focused and review regression
runs are included in the 305 total, not added again. The `emulator` task name is
the build flavour; tests ran on the JVM with Robolectric. No Android or Firestore
emulator ran. Native pixel screenshots, actual AndroidKeyStore erasure and the
existing real-device acceptance gates are not claimed by these checks.

## Fix 4 APK outputs

All paths are relative to `app/build/outputs/apk/`. Every APK's DEX payload contains
`localSkipCounts`, `localPairingApprovals`, `serverEvidenceThatHashIsRetired` and
the “Erase and resync” confirmation action.

| APK | Bytes | SHA-256 |
|---|---:|---|
| `emulator/debug/app-emulator-debug.apk` | 45,358,209 | `E5C439C14DA98BD9364C6CF4F68691D791CC3CC702EA2F77677901DFDCF3807F` |
| `production/debug/app-production-debug.apk` | 45,358,077 | `4F9A551F380CC129D12C860A33FA2CC71D633BC6A3B43C7ABE0E7BF3DBA3B4B4` |
| `sideload/debug/app-sideload-debug.apk` | 45,358,197 | `63A1BDBC800AED10F574CFB627733C4D348A43760E9E85897AFFF829D743F5DF` |
| `emulator/release/app-emulator-release-unsigned.apk` | 38,835,358 | `F60DD5DF94EC843C117D91C232A12C2329FBA41FE944C2027FECE20FB3A54833` |
| `production/release/app-production-release-unsigned.apk` | 38,835,206 | `F0A4A9A61E53D252745325B2E6981B5DEE668F16A09D50D2B902AB83DC4EC7E7` |
| `sideload/release/app-sideload-release-unsigned.apk` | 38,835,326 | `3A0108D6CCFFC12FB5D7588E31C862FCA44B993748533D8E774D2CD93092E749` |

---

# Historical Android component fix 2 verification

This section records the earlier fix 2 run. Its absolute quarantine breaker and pairing-retention behavior are superseded by [fix 3](FIX3-REPORT.md) and the fix 4 report above.

Verified on 22 November 2026 on Windows with the supplied JDK 21.0.13.1+2 and Android SDK. All Android component source changes are under `android/`. No commit, deployment, submission, real Firebase configuration, Android system image or emulator startup occurred. Other components' changes outside this directory were left in place.

## Modules and behavior

| Module | Responsibility |
|---|---|
| `:app` | Compose reader/helper/proof surfaces; notification and protected SMS intake; encrypted ER2 state; local speech; Firebase/Nano adapters; CameraX QR scanning; sender pairing |
| `:protocol` | JVM protocol composers, exact-field validators, library eligibility/revalidation, contributor identity and web-compatible QR codec |
| Included `../engine/kotlin` | `marra:marra-engine:0.1.0`; existing scanner, teaching, confirmation, digests and device-state APIs, with no copied implementation |

The default `emulator` flavour uses `demo-marra-android`, Auth on port 9099 and Firestore on 8080 at `10.0.2.2`. `-PemulatorHost=127.0.0.1` supports adb reverse. `production` provides notification/share intake; `sideload` adds the protected SMS receiver. All three build without a real `google-services.json`; placeholder production builds refuse live networking. [BUILD.md](BUILD.md) explains optional configuration and commands.

The reader has no per-alert model call. It quarantines OTP/uncertain-code/redacted intake, excludes balance/account/reference/original text from the lock slip, supports arrival speech and replay, and implements the unknown-sender and balance-mismatch warnings. Show-and-speak is the working default; the helper's only-after-unlock setting covers speech, notifications and lock-screen presentation. Keystore AES-256-GCM state uses atomic writes in `noBackupFilesDir`, with cloud/device backup excluded. See [PRIVACY.md](PRIVACY.md).

Teaching checks model/structured-output availability before creating an inference model, uses on-device-only inference, validates the SDK origin, and has a 60-second deadline plus one retry on a fresh session. It uses four distinct samples and the engine's ER1 paste-confirmation path. Commit precedes skeleton reveal. Unknown uses one separately approved `PREFER_ON_DEVICE` request containing only an engine-produced blank shape; values are restored locally and the result remains untrusted. Spoken approval requires a completed local prompt and an API 31+ on-device recognizer; older APIs or missing recognizers refuse that action.

Protocol steps follow Revision 6.1 SPEC/Rules, including immutable private usage salt and salted B-domain tags. Android uses Google-subject member hashes, strict initial typing majority, exact sender/reading pairs, typing-specific candidate paths and immutable practice ownership. Only missing exact documents or individually readable not-ready parents supply quarantine evidence. Denials preserve the cache; more than two quarantines abort the whole sync. Sender-quorum conflicts and overlapping frame hashes refuse numeric reading. See [PROTOCOL.md](PROTOCOL.md).

## Fix 2 findings and regressions

| Finding | Fix | Verification |
|---|---|---|
| 1: teacher-readable takedown stayed trusted | An individually read parent failing readiness quarantines that hash, bindings and pairings even when the teacher's GET succeeds. | `AppGraphRevalidationTest.readableTakenDownParentOnTeacherPhoneIsQuarantined`: synthetic teacher-visible `trusted=false` response, no denial. |
| 2: broad reading refusals wiped cache | No denial is quarantine evidence. A denied parent/reading/control/query aborts without installing or persisting any pending refresh. **More than two quarantines** also aborts visibly; exactly two are allowed. | Every reading denied; denial after a missing reading; repeated/one-shot App Check denials; query denial; two versus three missing readings; network interruption. Tests assert unchanged library, bindings and stored pairings. |
| 3: restore failure overwrote pairings | Restore pairings independently, then preferences/library/balance separately. Never write pairings that were not loaded. Install only revalidated pairings; merge and retain unknown-hash stored pairings through partial sync and restart. Package refresh and rebind run in `finally`. | Failed preferences/library/pairing reads; partial sync followed by a second AppGraph startup and later full recovery; unrefreshed pairing beside a usable one; invalid balance still refreshes both bound/enabled packages and requests platform rebind. |
| 4: integral doubles | **Owner decision:** readers accept integral stored support doubles such as `2.0` as exact integer values, including readiness/quorum and contribution reads. Fractions and numeric strings refuse. Changed values are written as integers; leaf updates preserve untouched doubles. Teacher counts, usage, temperatures and page/sample counts stay integer-pinned. | `LibraryValidationRev6Test.integralDoubleSupportIsReadAsItsIntegerValue`; `Rev6ProtocolTest.typeVoteReadsStoredIntegralDoubleAndWritesAnIntegerIncrement`; `ProtocolTest` sender increment/withdrawal and unchanged-field tests; `FirebaseBoundaryTest` codec/strict usage tests. |
| 5 / M3: resolver chat apps entered SMS intake | Implicit admission is only the current default SMS package; bound/helper-enabled packages retain explicit app admission. Remove resolver/dialer/historical allowlists. Fresh default lookup runs on IO before each admission and parsing, with FIFO locking and original timestamps; changing defaults needs no reconnect. | `NotificationServiceTest`: non-default `smsto:` WhatsApp resolver flood never parses malformed extras or emits an alert; explicit binding remains an app source; uninterrupted default switch; 100 ordered SMS among 1,000 malformed unrelated events, all default lookups off main, zero coverage resets. Graph flood test retains balance-mismatch detection. |
| 6 / M2: rebind could be a no-op | Check access on disconnect/start/resume, coalesce attempts, then after **five seconds** toggle the still-unbound listener off/on with `DONT_KILL_APP`. Re-enable in `finally`; access revocation, connection and replacement invalidate stale recovery. | `ListenerConnectionTest`, `ListenerLifecycleAndroidTest` on API 26/34: requests, no-access disconnect, timeout toggle, reconnect/revocation cancellation, replacement callbacks and disable-after-effect exception restoration. Actual-phone checks in [DEVICE-GATES.md](DEVICE-GATES.md). |
| 7: explicit App Check token acquisition blocked reads | Remove the separate token acquisition; Firestore attaches App Check itself. Token/auth/permission failure supplies no revocation evidence. | App Check/read/query failure cases preserve the byte-for-byte stored cache; pinned SDK source inspection in [VERSIONS.md](VERSIONS.md). |
| 8: cold-start share lost as busy; history replay | Queue shares behind restoration/current work; preserve the existing visible refusal for other busy actions. Add the `FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY` guard alongside rotation/consume-once handling. | Latch-held cold-start restore followed by a share; existing busy-action feedback; all six `SharedTextIntentTest` cases. |
| 8: one parent decode/validation failure aborted sync | Defer `FirebaseCodec.decode` into each `inspect`; skip per-template decoder and non-IAE/ISE validation exceptions. Keep cancellation/account/outbound/network/Firestore failures fatal without cache changes. | Undecodable parent and `UnsupportedOperationException` among good templates; mixed tariffs and malformed tariff URL; 101-template paging remains covered. |
| 8: paging never terminated | Cap at **100 queries**, at most 5,000 examined parents; if another page is needed, abort without partial installation. Require strictly ascending IDs and advancing cursors. | Repeated page/cursor and 100-full-page cap tests assert visible status and unchanged cache/pairings. |
| 8: stale rules fingerprint | Record the current Rev 6.1 source hash below. | SHA-256 read from the actual rules file after verification. |
| Rev 6.1: usage salt and public tags | Read usage for every charged/tagged action. Only when absent, generate 32 CSPRNG bytes once outside the transaction composer and encode 64 uppercase hex. Reuse the stored salt unchanged. Protocol adapters implement exact salted B-domain RS recipes for proposal/blind/reveal and candidate/behaviour tags. | `Rev61ProtocolTest` pins the SPEC's independent reading/behaviour vectors and malformed-boundary cases; composer tests assert every public tag and salt-free public records; every usage action includes the same salt and integer count. |
| Rev 6.1: contention, migration and salt privacy | Reread the winning usage in a first-create race and stop for another review. Compare raw operations/field updates privately, including salt; redact salt from `writePayload`, review and outbound events while counting the full private application JSON bytes. Existing saltless usage stops for administrative migration without resetting used; withdrawals need no salt. | Nine `ReviewedContributionTest` cases cover stable retries, two-device reuse, untagged/tagged first-create races, identical redacted reviews with different salts, changed quota/field writes, migration and uncharged withdrawal. `FirebaseBoundaryTest` checks data and field-update redaction. |

The member fixture remains `synthetic-teacher-a` → `48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70`. With the SPEC's intentionally public synthetic salt, the independent Rev 6.1 reading tag is `5BEDCB5A0A0F445F1B1FFCBE1A9ABB9DF6966C70EC82A8A42EE47FF1864164B5` (210-byte preimage) and behaviour tag is `36B80BB95BB0B1D5CDBFA7AC6DC93889160621457DA75FEDEA4D27D00BD5BBCB` (277 bytes). Actual salts are private CSPRNG output. Shared-engine gaps are recorded in [ENGINE-REQUESTS.md](ENGINE-REQUESTS.md); no engine implementation or vectors were edited.

Pinned Firestore 27.2.0/App Check 20.1.0 source confirms there is no document-scope/App Check discriminator in a server permission exception. A successful `settings/contracts` read proves only bare-reader access, so the previous protected-control retry heuristic is removed. `FirebaseFirestore`/`TransactionRunner` also preserve user-callback exceptions; the salt/state review-required error stops a transaction rather than being silently recomposed with a new tag. Source artifacts and references are in [VERSIONS.md](VERSIONS.md).

The SPEC specifies **no automatic migration**. An existing usage document without a valid salt requires the administrator's freeze/seed/migrate/verify procedure, including affected tag references and preserved lifetime usage. This change performs no migration. Rejected unrelated notifications may transiently queue metadata-only admission coroutines while a fresh default lookup completes; they cannot parse text, enter the DeviceAlert channel or reset balance coverage. No bounded metadata drop policy was added that could lose a newly selected default app's first alert.

## Verified API and pins

Firebase AI Logic's Android hybrid API is real: `firebase-ai` uses the `firebase-ai-ondevice` bridge to ML Kit Prompt/AICore. The teacher uses Firebase's `@Generable`, `@Serializable`, KSP-generated `firebaseAISchema()`, `generateObject()`, `response.inferenceSource` and `getObject()`. Acceptance compares the SDK value to `InferenceSource.ON_DEVICE`. STABLE is the default; PREVIEW is an explicit helper option. The status/download client uses ML Kit without receiving alert text. The teacher uses `ONLY_ON_DEVICE`; only the explicitly approved Unknown action uses `PREFER_ON_DEVICE`.

| Component | Pin |
|---|---|
| Gradle / AGP / D8-R8 | 8.13 / 8.13.2 / 9.5.33 |
| Kotlin / Compose compiler / KSP | 2.3.21 / 2.3.21 / 2.3.12 |
| Compose BoM | 2025.05.01 |
| Firebase BoM / AI Logic | 35.2.0 / 18.2.0 |
| Firebase on-device bridge / AI KSP processor | 16.0.0-beta08 / 17.0.0 |
| ML Kit Prompt / schema | 1.0.0-beta5 / 1.0.0-alpha2 |
| App Check Play Integrity / debug | 20.1.0; debug provider dependency only in debug |
| CameraX / bundled ML Kit barcode | 1.5.1 / 17.3.0 |
| Android | minSdk 26; compileSdk/targetSdk 36; build tools 36.0.0 |

[VERSIONS.md](VERSIONS.md) records official documentation, inspected published artifacts, additional direct pins, fingerprints and compatibility findings. The R8 override handles the dependencies' Kotlin 2.4 metadata without bypassing checks or changing the engine compiler. Gradle lockfiles are present for both modules; all 1,613 artifact entries in `gradle/verification-metadata.xml` have SHA-256 checksums. The wrapper distribution also has its pinned SHA-256. Robolectric's framework JVM jars resolve through Gradle verification and run offline; they are not system images.

## Executed checks

The final fix 2 aggregate command exited successfully in **4 minutes 12 seconds** (303 tasks: 63 executed, 240 up-to-date). It passed **271 tests** with zero failures, errors or skips. The complete log is `fix2-final-verification.log` (ignored build evidence).

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA/Programs/jdk-21.0.13.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA/Android/Sdk"
./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest assembleDebug assembleRelease lint --dependency-verification=strict --console=plain
```

| Check | Result |
|---|---|
| App JVM/Robolectric | 201 tests, 25 suites; zero failures, errors or skips |
| Protocol JVM | 70 tests, 5 suites; zero failures, errors or skips |
| Firestore emulator regressions | Not run; the owner owns the final Revision 6.1 gate |
| `assembleDebug` | All three flavours passed |
| `assembleRelease` | All three unsigned flavours passed |
| `lint` | Zero fatal/errors; 13 warnings |

Coverage includes the finding map above plus existing intake/OTP/lock privacy, M4 warnings/continuity, mocked B1 guards, timeout/fresh retry, Unknown canaries/voice approval, exact QR interoperability and Compose layout/semantics at 320/375/800 dp. These counts exclude the included engine's separate test suite. Original defects were reproduced by failing tests before their fixes; a second review found and closed restart retention and uninterrupted default-switch gaps. Independent final source review found no blocking implementation defect; it does not establish device or live release acceptance.

Lint warnings comprise one Credential Manager warning and twelve dependency/tool upgrade notices. The removed resolver code also removes the earlier KTX suggestion. No lint baseline or error suppression was introduced.

The earlier eight emulator successes apply only to Rules SHA-256 `658B501C882DF27AFD0003DE06EA5A2598050F40B6E6131C43CB52FE0107E8B6`, not current Rules. **No Firestore emulator was started in fix 2.** Current `tools/library-revalidation.test.mjs` removes the obsolete refusal-pruning simulation and adds a real teacher-readable takedown case; both tool files pass `node --check`. The owner must run all **nine** current first-commit/library Rules tests against the fingerprint below, and complete the Rev 6.1 salt lifecycle/race/migration gate. The Kotlin coordination regressions use synthetic server responses and the actual AppGraph install/persist path. No current-Rules emulator success is claimed here.

Contract fingerprints at final verification:

| File | SHA-256 |
|---|---|
| `firebase/firestore.rules` | `A5120FEE8A3B22D1B76DD126D81B9BB9B7920FB13AF22267FD680F8DCAA2612C` |
| `docs/SPEC-firestore.md` | `45A1396B205225294DC1F736FDA78C4D2A5D9D556C7CD8BFA3DC72848C058252` |
| `docs/SPEC-template.md` | `B0B69D96E86D509CDEB26775D1E1E2BB645D92C8909E15871569B717070205F7` |

## APK outputs

All paths below are relative to `app/build/outputs/apk/`. MiB means 1,048,576 bytes. These are universal APKs with all four supported native ABIs and no release shrinking.

| APK | Bytes | MiB |
|---|---:|---:|
| `emulator/debug/app-emulator-debug.apk` | 45,358,209 | 43.257 |
| `production/debug/app-production-debug.apk` | 45,358,077 | 43.257 |
| `sideload/debug/app-sideload-debug.apk` | 45,358,197 | 43.257 |
| `emulator/release/app-emulator-release-unsigned.apk` | 38,818,974 | 37.021 |
| `production/release/app-production-release-unsigned.apk` | 38,818,822 | 37.021 |
| `sideload/release/app-sideload-release-unsigned.apk` | 38,818,942 | 37.021 |

| APK | SHA-256 |
|---|---|
| Emulator debug | `FFD1AEF8EA66DFB797C4F780046AA9B2D526FE5697F09FCDA023BA48223FB909` |
| Production debug | `0471BF6C158BD2E3155FB923B93484372AB5BFF52C168F73FE913C084ABF8153` |
| Sideload debug | `8B91004EE31EED457B305D3DE5A199F0EC864F127FE3FCE77412B4C10E8B2211` |
| Emulator unsigned release | `84F7DF5C7199F7993CC991D51B24A915A8D5B6895483612B9D5D70BCB69B0A0F` |
| Production unsigned release | `85D03AFE344C1320E84A8E18F3D312D1C45D7E80EF4596BB3623292C2C862AA5` |
| Sideload unsigned release | `AFBE49E6C931262B768C983E75CF2CCEA4A9CB5B0934186BC6EC9CBC9C4EA1A0` |

All six final APK DEX payloads contain the salted B-domain tags and quarantine circuit-breaker status. Release outputs remain unsigned by build configuration and need owner signing for device gates. The builds use demo/placeholder configuration; no live Firebase acceptance, release certificate or debug App Check token is supplied.

## Design and remaining gates

Counterfoil remains the working identity pending owner approval, with tokens centralized in `Theme.kt`. Andika regular/bold are bundled from Google Fonts commit `fffdadf0f0c9cc1ec8b407063424a8bfbee05611` with the OFL license. SHA-256: regular `202B96B1F174A4A43BAEFE885B40DACACB81786755EFD08ED4B7704E79C45515`; bold `4361126189A2D0E0DA66999352DB58AAF1B4CA940FAF8A8239D725F8303D890D`. Measured theme contrast ratios are 17.29 for ink/white, 6.41 for print/paper, 6.61 for white/green, 10.94 for ink/caution and 7.52 for white/blue. The UI source check returned no findings. Windows Application Control blocked native Robolectric pixel rendering; layout/semantics checks passed, but no screenshot or visual approval is claimed.

[DEVICE-GATES.md](DEVICE-GATES.md) maps the review's complete P1/P4 list to the Pixel and cheap phone with adb commands. Hardware must establish actual model availability/version/source and download behavior, extraction accuracy, real SMS/package/sender provenance, low-RAM listener behavior, lock-screen/audio/reboot behavior, same-language offline voices, real camera operation and enforced production Play Integrity for both AI Logic and Firestore. Actual production acceptance and cross-account convergence remain separate from emulator/mock results.

Reviewed multilingual phrasebook/PCM assets and binding the server's number-grammar artifact to executable semantics remain release dependencies; their validation/cache path is implemented, but reviewed pronunciation is not claimed. Current amount speech uses decimal digits and currency through a local voice. See [ENGINE-REQUESTS.md](ENGINE-REQUESTS.md). Native-speaker P3 checks, synthetic-data screenshots, TalkBack/large-font checks and owner design approval remain open. A reader-only flavour for a phone below API 26 is conditional work and is not implemented; the current APK refuses installation there. On-device spoken approval is unavailable below API 31.

Pre-existing ignored SDK inspection artifacts were retained.
