# Android fix 3 verification

Completed on 22 November 2026, inside `android/`. No commit, deployment, submission or emulator startup occurred. No source under `engine/`, `web/`, `firebase/`, `docs/` or `voice/` was edited.

Reader-visible retirement (review finding 1 / Revision 6.2) remains unimplemented. Existing per-document evidence enters through one `serverEvidenceThatHashIsRetired` function in `LibraryDownload.kt`. Permission denials still supply no retirement evidence.

## Findings and tests

| Requirement | Fix | Tests |
|---|---|---|
| 1 / finding 2: query parent fails readiness | Every exception from the server parent's `requireReady` check enters per-document quarantine, including a queried parent whose typing support fell to one. Arithmetic failures from fractional or overflowing support counts also quarantine. Parent decode errors outside readiness retain their existing skip behavior. | `LibraryDownloadTest.queryParentWithInsufficientTypingSupportQuarantinesCachedHash`; `nonIntegralOrOverflowingTypingSupportIsAlsoQuarantineEvidence`. The support-one regression failed before the fix; the arithmetic regression independently failed before widening the readiness catch. |
| 2 / finding 3: absolute breaker discarded evidence | Replace the download abort with a merge decision: new removals of cached hashes exceeding `max(2, 25% of cached templates)` become persisted `localSuspended` hashes. Keep template rows, bindings and pairings; exclude suspended hashes from trusted interpretation and local pairing activation. Matching alerts have a silent `suspended` result and show "Reading suspended". Sync clears pending arrivals, replay state and speech already playing. Sender metadata remains available for app-alert admission without granting bound trust. | `AppGraphRevalidationTest.exactlyTwoMissingReadingsQuarantineWithoutTrippingBreaker` (2/3); `proportionalThresholdAllowsThreeOfTwelveAndSuspendsFour`; `massTakedownSuspendsSpeechAndPreservesRowsAndPairingsAcrossRestart`; `laterSyncConfirmingSuspendedHashesQuarantinesThem`; `laterSyncClearingSuspendedHashesRestoresTheirSpeechAndPairings`; `skippedSuspendedHashStaysSuspendedWhileOtherHashesRecover`; `suspensionStopsSpeechAlreadyPlaying`. Also `LibraryRevalidationTest.suspendedTemplateMakesItsPairingInactiveUntilCleared`, `DeviceReaderTest.suspendedSenderEvidenceAdmitsStatusWithoutGrantingBoundTrust` (binding and conflict metadata), and `ReaderRenderTest.suspendedReadingShowsItsStatusWithoutNumericReading`. |
| 3 / finding 4: failed restores allowed destructive writes | Add `libraryRestored` and `preferencesRestored`, set only after the corresponding read and validation succeed. A failed library restore blocks sync before outbound reads or persistence. A failed preferences restore prevents writes from sync, helper edits and practice setup. An absent file remains a successful restore. | Strengthened `failedLibraryRestoreKeepsUnrefreshedStoredPairingsDuringPartialSync` now asserts the exact stored library and quarantine history before restart, after restart and after recovery. `failedLibraryValidationCannotOverwriteTheStoredLibrary` covers a readable invalid cache and no outbound reads. Strengthened `failedPreferencesRestoreStillLoadsStoredPairingsBeforeSync` asserts exact saved preferences, including enabled packages, survive all three write paths. |
| 4 / finding 5: invalid known-hash pairings were deleted | Sync and restore retain every pairing whose hash is still in the library. Only validated pairings activate; the others stay stored as dormant, with a helper status, and reactivate after successful revalidation. An old digest's quarantine history cannot delete a pairing for a currently present hash. Engine source confirms `EngineError` extends `IllegalArgumentException`; the existing per-pairing catch already handles it. No redundant catch was added. | `invalidPairingForKnownHashStaysDormantAcrossRestartAndReactivates` covers a changed confirmed digest, dormant storage, restart, inactive reading and later reactivation. `engineInvalidPairingDoesNotAbortSyncOrRemoveTheNextValidPairing` covers an invalid engine plan beside a usable pairing through the actual sync. `LibraryRevalidationTest.engineValidationErrorInOnePairingDoesNotAbortTheNextPairing` proves the engine exception and the surviving valid pairing. |
| 5: verify the three earlier regression suites | Read each full suite and its production fix. Each suite killed a narrow temporary mutant, so no permanent strengthening was needed. Original production bytes were restored after every mutant. | Cached SMS-role admission failed `changingSmsDefaultWhileConnectedRejectsFormerDefaultAndAdmitsNewDefault`; removing stale service ownership guards failed `oldServiceDestructionAndDisconnectCannotUnbindItsReplacement`; removing the history-launch guard failed `historyLaunchDoesNotReplayTheOriginalShare`. Each mutant produced one targeted failure. The clean run passed all 22 tests: NotificationService 8, ListenerConnection 8, SharedTextIntent 6. |

Suspension is cleared only by validated refreshed material. Repeated per-document evidence quarantines a previously suspended hash even during another mass takedown. Skipped entries and failed syncs do not clear suspension. Quarantine history continues to be stored privately in the encrypted library.

## Verification

Executed with Temurin JDK `21.0.13.1+2` and the supplied Android SDK:

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA/Programs/jdk-21.0.13.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA/Android/Sdk"
./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest assembleDebug assembleRelease lint --dependency-verification=strict --console=plain
```

**BUILD SUCCESSFUL in 6m 46s**; 303 tasks, 48 executed and 255 up-to-date. The ignored full log is `fix3-final-verification.log`.

| Check | Result |
|---|---|
| App JVM / Robolectric | **215 tests, 26 suites**, zero failures, errors or skips |
| Protocol JVM | **70 tests, 5 suites**, zero failures, errors or skips |
| Total | **285 tests, 31 suites**, zero failures, errors or skips; 14 additional app test methods over fix 2 |
| Debug assembly | All three flavours passed |
| Release assembly | All three unsigned flavours passed |
| Lint | **0 errors / fatal findings**, 13 warnings |
| UI source detector | No findings |
| Read-only final source review | No additional actionable findings |

The focused change run passed 81 tests before the aggregate command. The full total already includes the focused and earlier 22-test suites; they are not added again. New defects were reproduced by failing regressions before their fixes. The regression logs are ignored local verification evidence, not source files.

The "emulator" task name selects the build flavour; these are JVM / Robolectric tests. No Android or Firestore emulator ran. Device acceptance and native pixel screenshots are not claimed.

## APKs

All six APK DEX payloads were checked for `localSuspended`, `serverEvidenceThatHashIsRetired` and the visible "Reading suspended" status. All three checks passed in every APK. Paths are relative to `app/build/outputs/apk/`.

| APK | Bytes | SHA-256 |
|---|---:|---|
| `emulator/debug/app-emulator-debug.apk` | 45,358,209 | `BDE6BBF956F4F3FB38445AC47EFF9BBD6800818AFCF57799DF880198FF776F36` |
| `production/debug/app-production-debug.apk` | 45,358,077 | `CEC4A0BC5E40832499FCDEF483D68BB6C13B4A309C2E3AEF549A6493E627DC66` |
| `sideload/debug/app-sideload-debug.apk` | 45,358,197 | `80F95A2C84B4F5C76C90E68C5FB0450CC393F3457A83234ACD5B2D256E2BEDCD` |
| `emulator/release/app-emulator-release-unsigned.apk` | 38,818,974 | `65E42F9478775385334EF46235D9507CB26737FD545F405790B24B27F5F10C38` |
| `production/release/app-production-release-unsigned.apk` | 38,818,822 | `E19745F3A1CB4914B48A82B638461ADD4EF469BA7F57CFE01D689CD10B7A4711` |
| `sideload/release/app-sideload-release-unsigned.apk` | 38,818,942 | `86650824550E8B30F126235BAA49CACA8DF2284B22F56915CC11ACA64D986268` |

The Android protocol notes describe the final state in [PROTOCOL.md](PROTOCOL.md). [REPORT.md](REPORT.md) preserves the historical fix 2 verification and points here for the superseding behavior.
