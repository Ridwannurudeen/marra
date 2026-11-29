# P1 extraction gate - Pixel

## Current status, 29 Nov 2026

The 28 Nov device run on clean `96f7ef6` reached English 376/422 (89.10%, FAIL) and French 187/206 (90.78%, passing only on the development set). The sealed blind set scored English 287/354 (81.07%) and French 140/174 (80.46%), so the 90% line is claimed for neither language. The negative set refused 30/30. See [P1-LIFT-REPORT.md](../docs/P1-LIFT-REPORT.md#device-results-at-96f7ef6-pixel-28-to-29-nov-2026) and the [README](../README.md#p1-on-device-extraction-on-the-pixel-failed) for build bindings, full hashes and the unchanged scoring rule. The dated sections below preserve earlier runs.

## 25 November 2026 at 17:53 UTC — APK `62276878…`

**STABLE completed 121/121 synthetic alerts and failed P1 in all eight languages.** The frozen scorer gives one point for each correct labelled field and zero for fields in refused or invalid alerts. The gate requires 90% in each language separately and on-device inference for every accepted result and successful call.

| Language | Alerts scored | Accepted | Correct / labelled fields | Accuracy |
| --- | ---: | ---: | ---: | ---: |
| English | 44 | 37 | 316/422 | 74.88% |
| French | 21 | 19 | 168/206 | 81.55% |
| Swahili | 16 | 11 | 89/173 | 51.45% |
| Hausa | 8 | 2 | 16/88 | 18.18% |
| Portuguese | 8 | 7 | 61/85 | 71.76% |
| Hindi | 8 | 1 | 10/86 | 11.63% |
| Indonesian | 8 | 7 | 57/84 | 67.86% |
| Arabic | 8 | 5 | 51/90 | 56.67% |

The Pixel accepted 89 alerts and refused 32. Of 234 scored SDK calls, 212 returned `ON_DEVICE` on `nano-v4-full`. The other 22 calls failed with unresolved sources (19 with SDK code 9 and 3 with code 11). All scored cases stayed in the foreground. Across the session the harness recorded 4 foreground interruptions. It excluded 2 interrupted attempts containing 2 generation calls from the scores and the 234-call total. PREVIEW was unavailable and made no generation calls. Its receipt carries the same session-wide interruption count.

App SHA-256 `62276878014E5C3A7223893945B72EB567D251FA32F8535A793D74F80472CCDF`. Test APK SHA-256 `CB440C94294FA65D166081CA1D6F58F97CDC6F4D02E837FAA542B640BCBAECA6`. The original scorer reproduced all 121 case scores. Both receipt hashes and byte counts are in the [measurement aggregate](P1-2026-11-25-62276878-SUMMARY.json).

The earlier `B9290221…` run produced the same eight language scores. The separate teaching result of 5/6 was measured on `37A54D2C…`. [Earlier extraction aggregate](P1-2026-11-25-SUMMARY.json) · [Teaching gate](TEACHING-GATE.md)

---

## 25 November 2026 measurement

**STABLE completed 121/121 synthetic alerts and failed P1.** The original cases, labels and scorer award credit for correct fields present in the labels. Each language must reach 90% independently. Refused and invalid alerts earn zero credit for their labelled fields, including one-time codes. All accepted results must report `ON_DEVICE`.

| Language | Alerts scored | Accepted | Correct / labelled fields | Accuracy |
| --- | ---: | ---: | ---: | ---: |
| English | 44 | 37 | 316/422 | 74.88% |
| French | 21 | 19 | 168/206 | 81.55% |
| Swahili | 16 | 11 | 89/173 | 51.45% |
| Hausa | 8 | 2 | 16/88 | 18.18% |
| Portuguese | 8 | 7 | 61/85 | 71.76% |
| Hindi | 8 | 1 | 10/86 | 11.63% |
| Indonesian | 8 | 7 | 57/84 | 67.86% |
| Arabic | 8 | 5 | 51/90 | 56.67% |

The Pixel accepted 89 alerts and refused 32. Of 215 generation calls, 212 reported `ON_DEVICE`. The other 3 failed with SDK code 11 and their sources are unresolved. All accepted results were on-device, with 0 foreground interruptions. The observed model was `nano-v4-full`. PREVIEW reported `UNAVAILABLE` with 0 cases scored and 0 generation calls.

Measured APK SHA-256 `B929022150A291FFF10B57D1FA180D347F923190B155A1288148F110DE930B8D`. Frozen test fixture SHA-256 `B29787F52F28387F7C8CD7FC5324EFDBEA39CA8A6D6F302D3D53BB0E6AA11EBA`. The aggregate includes both raw receipt digests, byte counts and per-language totals. [P1 aggregate](P1-2026-11-25-SUMMARY.json) · [Scoring implementation](app/src/p1/kotlin/xyz/marra/p1/P1Scoring.kt)

The later build (`37A54D2C…`) changed the Firebase project-number configuration. It passed 5/6 on the separate teaching gate. A full P1 extraction run was not made on that APK; the 28 Nov run on `96f7ef6` supersedes it. [Teaching result](TEACHING-GATE.md)

## Historical record from 23 November 2026

The following checkpoint includes the original [Fix 3 score](#fix-3-completed-stable-run).

23 Nov 2026. **Fix 6 (correctness round): offline verification passes. No device run this round: Pixel not connected.** Fixes 1–5 remain uncommitted and preserved, with the requested cancellation correction below. Fix 5's negative gate passed 30/30, but its STABLE capture ended at 80/121 after foreground loss and adb disconnection. There is no new accuracy verdict; the last completed measurement is fix 3, whose frozen gate remains **FAIL**.

## Fixed evaluation

The original 121 synthetic T1/held-out cases, expected labels, 1,327 scorer-oracle vectors and scoring implementation are unchanged. The line remains **at least 90% truth-present slot accuracy in every language, and every accepted result ON_DEVICE**. Refused/invalid cases receive zero credit. Monetary roles use the frozen P0b numeric equivalence; other roles use exact trimmed text. French is never pooled.

The path is `TeachingService.extractPrivate -> NanoTeacher.complete -> FirebaseNanoSdk ->` generated KSP schemas. Configuration remains ONLY_ON_DEVICE, cloud disabled, temperature 0, topK 1, seed 42, 2,048 output tokens and a 60-second attempt timeout. Fix 4 permits one fresh-session retry shared by timeout and typed ML Kit BUSY, at most two attempts total. Earlier measurements retried only timeout. The completed intermediate run had no case pacing; subsequent runs record a 5,000 ms delay before each case, outside call/case latency timers. Every SDK failure retains an unresolved source.

**Scoring constraint:** all 13 OTP texts are genuine one-time-code alerts. Refusing their seven truth-present slots earns zero under the frozen labels. Swahili therefore has a maximum of **152/173 = 87.861272%**, below 90%, even with perfect ordinary extraction. The line and labels remain unchanged; this is a FAIL constraint, not an adjusted score.

## Fix 6 (correctness round)

Language work remains frozen. No held-out message text was inspected to author these changes; the Android inputs come from the requirements or invented controls. This round adds **four Android test methods** and replaces four erroneous reversal vectors with **four cancellation regression vectors**. All earlier fixes remain except the explicitly requested `dibatalkan` correction.

| Item | Tests and result |
|---|---|
| 1. Dotted rupiah | `dottedRupiahPrefixesAreAccepted` accepts all four requested forms with `IDR_COMMA`, each with copied currency null or `Rp`: **8 acceptance combinations**, preserving the numeric surface and typed IDR value. `dottedRupiahStillConflictsWithUsd` verifies **1 USD/Rp.350 conflict**; existing `greetingInitialIsNotAKwachaMarker` verifies **1 safe KES greeting**. The prefix occurrence rule now permits the optional dot before the optional space and digit. There is no matching TS short-symbol occurrence rule: the TS engine parses exact aliases, while the web extraction boundary checks substring presence. |
| 2. Cancellation | Both shared Lexicons remove `dibatalkan` and retain `pengembalian dana`. `cancelledIndonesianAlertDoesNotRequireAnAmount` verifies **2 controls**: a cancelled Indonesian alert with direction `none` and no amount is accepted; the retained refund phrase still refuses with `amount-required`. The **4 shared `P1-FIX6-CANCELLATION` vectors** cover plain/uppercase cancellation, a no-amount alert and a substring control in both engines. The erroneous four `dibatalkan` reversal vectors were removed; the four `pengembalian dana` vectors remain. Vocabulary inventory assertions now count **174 source words + 11 punctuation tokens = 185**. |
| 3. Known limit | [AI-CONTRACT](AI-CONTRACT.md) documents digit + one normalized space + single-letter currency evidence. `singleLetterAfterAnAccountNumberStillCountsAsCurrency` verifies **1 refusal** for `Ksh 500.00 Acct 4821 K. Mwangi`, because `4821 K` also establishes ZMW evidence. The separate greeting control remains KES only. The documentation-presence check changed from missing to present. |

Observed RED before production edits: **3/5 focused Android methods failed** (rupiah acceptance, USD/rupiah conflict and cancellation without amount); the two safety controls already passed. Android RED log (evidence held privately by the owner: `fix6-android-red.log`), RED XML (evidence held privately by the owner: `fix6-android-red.xml`). Both engine runs independently failed the same **3/4 new cancellation vectors** before lexicon removal; the substring control passed (tool transcripts). All five focused Android regression/control methods pass in the final GREEN XML (evidence held privately by the owner: `fix6-android-green.xml`). Independent changed-scope review is clear.

### Final offline verification

`./gradlew.bat :protocol:test :app:testProductionDebugUnitTest assembleProductionDebug assembleProductionDebugAndroidTest --dependency-verification=strict` passes **70 protocol + 304 app tests = 374**, zero failures/errors/skips; both productionDebug APKs assemble. Build log (evidence held privately by the owner: `fix6-android-build.log`), counts and APK hashes (evidence held privately by the owner: `fix6-android-verification.json`).

TS `npm test`, including typecheck, passes **12,411/12,411**. The isolated strict/offline Kotlin full suite passes **15,952/15,952**, including **10,962 shared-vector tests**, with zero failures/errors/skips. The fix-5/fix-6 vector file has **62 cases: 38 aliases, 20 reversal and 4 cancellation**. Kotlin uses `--init-script ../scripts/isolate-kotlin.gradle` with `MARRA_KOTLIN_BUILD_DIR` pointing to the private `fix6-engine-kotlin-build` evidence directory, separate from Android's included-engine build output. TS log (evidence held privately by the owner: `fix6-engine-ts-full.log`), Kotlin log (evidence held privately by the owner: `fix6-engine-kotlin-full.log`), engine counts (evidence held privately by the owner: `fix6-engine-verification.json`).

`node engine/scripts/generate-numbers.mjs --check` passes all **20 languages**. `node engine/scripts/cross-check.mjs` passes **168,751 paired API cases across 80 APIs + 2,028 compact-JSON cases**, with **zero common-domain differences**; the existing Q5 exceptions remain explicit. The resulting cross-check JSON is byte-identical to the pre-round report. Number check (evidence held privately by the owner: `fix6-engine-numbers-check.log`), cross-check (evidence held privately by the owner: `fix6-cross-check.log`).

Fixture `--check` passes **121 cases / 1,327 oracle vectors**. All **8 protected-input hashes** match before/after; the fix-5 source manifest confirms **14 unchanged files and only the 7 intended source/test/vector changes**. Scoped diff whitespace checks pass. Fixture check (evidence held privately by the owner: `fix6-fixtures-check.log`), protected hashes (evidence held privately by the owner: `fix6-protected-after.json`), source manifest (evidence held privately by the owner: `fix6-source-manifest.json`).

**No device run in this round: Pixel not connected, per the requirements.** No device/adb commands were issued. Offline verification supplies no new extraction-accuracy verdict. No settings change, installation, commit, deployment, Firestore write or cloud model call occurred.

## Fix 5 (correctness round)

Language work remains frozen. No held-out message text was inspected to write the fixes, prompts, examples or vectors. Regression inputs come from the owner's requirements or are invented controls; the six requested reversal entries have public source comments in both engines. Cases, labels, scorer, oracle vectors, number-language data, existing OTP refusals and device settings are unchanged.

### Changes and tests

All Android regressions below are in `TeachingRefusalTest`. This round adds **12 Android tests and 62 shared engine vectors**.

| Item | Fix and verification |
|---|---|
| 1. Copy boundaries | Five new tests: `dateAfterMoneyIsNotDotProfileGrouping`, `spaceBeforeMoneyIsNotDotProfileGrouping`, `accountBeforeGluedCurrencyDoesNotExtendTheMoneyNumber`, `signAndColonBeforeCopiedMoneyAreAllowed`, `spaceGroupedProfilesStillRejectPartialMoneyCopies`. Space is a numeric separator only for a space-grouped profile; left numeric guards follow an optional currency prefix. Signs and colons no longer block a numeric copy. Existing grouped/ungrouped partial-number and whole-word controls still pass. |
| 2. Branch order | `branchPromptAllowsCueBeforeOrAfterThePlace` checks the exact instruction "a place name attached to a branch cue, before or after it", `Ikeja branch`, and Hindi place-before-cue `नवलपुर शाखा`. The generated schema description agrees. No other role/language tuning. |
| 3. Currency symbols/aliases | Six new Android tests cover `N/A`, initials, short words, genuine adjacent currency conflicts, metical amounts and unsupported `Ushs`. Short alphabetic symbols require a digit touching them or one normalized space away. `via MTddd` / `SWIFT MTddd` identify a three-digit message type; ordinary `MT350`, spaced/suffixed MT and decimal amounts still establish currency evidence. Both engines add Kshs/KSH and Tshs/TSH, with **38 shared alias/profile controls**. `Ushs` is recognized as UGX at the Android boundary and remains rejected by all 14 supported money profiles; no UGX profile is invented. |
| 4. Reversals | Both Lexicons add `estornado`, `estorno`, `dibatalkan`, `pengembalian dana`, `استرداد`, `عكس`. **24 shared detection, capture-refusal and word-boundary vectors** pass in both engines. Sources: [Portuguese dictionary](https://michaelis.uol.com.br/palavra/Dkk8/estornado/), [Indonesian refund/cancellation](https://support.google.com/googleplay/answer/15576615?hl=id), [Arabic refund/reversal](https://support.microsoft.com/ar-sa/accounts-billing/cancel-an-order-or-pre-order-from-microsoft-store). |
| 5. Known limit | [AI-CONTRACT](AI-CONTRACT.md) documents ordinary-reference false refusals from `kode`, `código`, `رمز`, `code`, `कोड`. The documentation-presence check changed from missing to present; a separate behavior check verifies all five invented reference labels refuse and a plain reference control passes (**6 controls**). |

The former `credit USD 1 250.00` rejection is now an acceptance regression: USD_DOT groups with comma, so its space separates numeric tokens rather than joining one number. Space-grouped EUR/MZN/XOF retain the opposite rule, including refusal of `250,00` inside `1 250,00`. The signed/colon end-to-end fixtures include an explicit `USD` marker to preserve fix 4's separate currency-provenance requirement; the `Amt:-5,000.00` copy boundary itself is permitted.

Observed RED: 10 Android failures before the fix (evidence held privately by the owner: `fix5-android-red.log`), 34 TS vector failures (evidence held privately by the owner: `fix5-engine-ts-red.log`), 34 Kotlin vector failures (evidence held privately by the owner: `fix5-engine-kotlin-red.log`), and missing known-limit text (evidence held privately by the owner: `fix5-known-limits-red.log`). Independent review caught an overly broad MTddd exception; the MT350 control failed first (evidence held privately by the owner: `fix5-mt-red.log`), then the exception was narrowed to the transfer-method context. Final review has no outstanding findings. The two existing public-vocabulary inventory assertions now account for seven added source words (the Indonesian phrase has two), totaling 175 words plus 11 punctuation tokens.

### Final offline verification

`./gradlew.bat :protocol:test :app:testProductionDebugUnitTest assembleProductionDebug assembleProductionDebugAndroidTest --dependency-verification=strict` passes **70 protocol + 300 app tests**, zero failures/errors/skips, and both productionDebug APKs assemble. Strict build (evidence held privately by the owner: `fix5-android-build.log`), counts and APK hashes (evidence held privately by the owner: `fix5-android-verification.json`).

TS `npm test`, including typecheck, passes **12,411/12,411**; Kotlin strict/offline full tests pass **15,952/15,952**, zero failures/errors/skips. All **62 new shared vectors** pass in both; Kotlin's complete SharedVectors suite passes **10,962/10,962**. `node engine/scripts/generate-numbers.mjs --check` passes all **20 languages**. `node engine/scripts/cross-check.mjs` passes **168,751 paired cases across 80 APIs + 2,028 compact-JSON cases**, with **zero common-domain differences**; the existing Q5 exceptions remain explicit.

Evidence: TS (evidence held privately by the owner: `fix5-engine-ts-full-green.log`), Kotlin (evidence held privately by the owner: `fix5-engine-kotlin-full-green.log`), engine counts (evidence held privately by the owner: `fix5-engine-verification.json`), generator (evidence held privately by the owner: `fix5-engine-number-check.log`), cross-check (evidence held privately by the owner: `fix5-cross-check.log`), known-limit behavior (evidence held privately by the owner: `fix5-known-limits-behavior.log`). The isolated Kotlin build and XML reports are held privately by the owner.

Fixture `--check` passes **121 cases / 1,327 oracle vectors**. Protected hashes (evidence held privately by the owner: `fix5-protected-after.json`) and the source manifest (evidence held privately by the owner: `fix5-source-manifest.json`) match after the device attempt. Earlier fixes and unrelated working-tree changes are preserved. No commit, deployment, Firestore write, cloud generation, uninstall or data clear occurred.

### Pixel installation and negative gate

Pixel `<pixel-serial>` was connected initially. Both rebuilt APKs were installed successfully with `install -r`: app (evidence held privately by the owner: `fix5-install-app.log`), test (evidence held privately by the owner: `fix5-install-test.log`). App SHA-256 `6f627507573756f2ef3b737d28900a41a222f014242a356b0c4df413e046767b`; test SHA-256 `9f92fd1da3de3ce726869c1d65f9c9343850957b51c04819a525a53881d521ec`.

The negative gate completed **18:26:12.191714–18:30:06.324516 UTC**: **30/30 category refusals, 100%; zero accepts, OTP refusals or SDK/downstream failures**. Each of the six expected negative groups refused 5/5. All **30 calls ON_DEVICE**, model `nano-v4-full`, continuous foreground, zero interruptions. Call latency p50/p95 **2639.662945 / 2727.980080 ms**. Raw evidence (evidence held privately by the owner: `p1-negatives-stable-20261123T182612Z.json`), summary (evidence held privately by the owner: `fix5-negative-summary.json`), instrumentation: OK (1 test) (evidence held privately by the owner: `fix5-negative-instrumentation.log`).

### Partial STABLE attempt, historical before the completed 25 Nov run

One STABLE run started **18:30:42.813845 UTC**. It captured **80/121 scored cases: 68 accepted, eight correct zero-call OTP refusals, one VALIDATION currency-profile-conflict refusal and three SDK code-11 failures**. No CATEGORY or ENGINE refusal was recorded. Accepted results and all **141 successful scored calls were ON_DEVICE**; three SDK errors retain unresolved source, for **144 scored calls**. Three code-11 failures were correctly unretried; there were **zero BUSY (9) calls and zero retry attempts**, so live BUSY recovery was not exercised. Partial-call latency p50/p95 **3290.870445 / 4423.600577 ms**, model `nano-v4-full`.

| Language | Captured / planned | Accepted | OTP | Validation | SDK | Dropped slots |
|---|---:|---:|---:|---:|---:|---:|
| English | 44/44 | 40 | 3 | 0 | 1 | 9 |
| French | 21/21 | 18 | 2 | 1 | 0 | 5 |
| Swahili | 15/16 | 10 | 3 | 0 | 2 | 1 |
| Hausa, Portuguese, Hindi, Indonesian, Arabic | 0/40 | N/A | N/A | N/A | N/A | N/A |
| **Captured total** | **80/121** | **68** | **8** | **1** | **3** | **15** |

All captured scored cases have continuous foreground. During the next case, Facebook took foreground: **one unrecovered interruption and one interrupted attempt with two ON_DEVICE calls**, excluded from scores and the 144-call population. The host's latest snapshot says `waiting_for_foreground`, `finishedAt: null`, `pass: null`; its captured interruption duration is incomplete. The Pixel then disappeared from adb, and the host runner exited 1. Final device status (evidence held privately by the owner: `fix5-device-final-status.log`). No full fix-5 accuracy verdict or full-run change from fix 3 is available.

For transparency, completed-language subsets in this **partial run only** have the following recorded numerators. Policy-adjusted credits only correct OTP refusals and is **NOT a gate verdict**; these diagnostics do not replace the pending full run.

| Captured subset | Frozen, unchanged | Policy-adjusted, NOT gate |
|---|---:|---:|
| English, 44/44 captured | 339/422 | 360/422 |
| French, 21/21 captured | 159/206 | 173/206 |
| Swahili, 15/16; other languages unrun | Full score pending | Full score pending |

The **15 captured optional drops** are currency 5, availableBalance 1, fee 2, other 3, branch 1, account 2 and balance 1: nine copy failures, five typing failures and one empty-other-array rejection. Independent replay matches every captured frozen score/detail/extras result, and TS independently validates **646 retained copied surfaces**. Partial snapshot (evidence held privately by the owner: `p1-stable-20261123T183042Z-partial.json`), audited summary (evidence held privately by the owner: `fix5-summary.json`), replay log (evidence held privately by the owner: `fix5-analysis.log`).

Both runs used `am instrument -w` with the existing harness and 30-second SHIFT_LEFT loops, only while Marra was foreground. Logs record **7 negative-run and 31 STABLE-run successful presses**; STABLE skipped keys outside Marra. The host keep-awake jobs stopped when their runners exited. No device setting was changed. Negative keys (evidence held privately by the owner: `fix5-negative-keepawake.log`), STABLE keys (evidence held privately by the owner: `fix5-stable-keepawake.log`), STABLE instrumentation (evidence held privately by the owner: `fix5-stable-instrumentation.log`). PREVIEW preflight was UNAVAILABLE (0); no PREVIEW generation was reached.

**Historical checkpoint:** the fix-5 device run had not yet completed. The completed 25 Nov measurement and 28 Nov lifted run above supersede that pending status. The historical fix-3 scores and gate below remain unchanged.

## Fix 4 status and validity

The Pixel `<pixel-serial>` is absent from `adb devices`: device check (evidence held privately by the owner: `fix4-device-status.log`). Both APKs are rebuilt; **reinstallation, the 30-case negative gate and full 121-case STABLE run are pending**. Fix 4 has no generation calls, per-language accuracy, stage counts, dropped-slot counts, retry recovery rate or device gate verdict. No device setting, app data or installed package was changed in this round. The historical 30/30 negative refusal result below is not a verdict on this build.

For fix 4, **accepted means a valid reading through the code checks**: on-device inference; required movement amount; every retained surface copied at a valid boundary, normalized and typed; valid account shape; unambiguous explicit currency evidence for money. Debit/credit and detected reversal require amount after absent-string normalization. Reversal is a reading kind, not an added direction enum; the direction enum stays debit/credit/none. Failed/nonmovement readings may omit amount. An accepted reading can still have an incorrect semantic role; frozen slot scoring measures that separately. Older sections' acceptance counts describe their historical validator. A metadata-only audit found no missing debit/credit amount among fix 3's 94 returned extractions; it does not revalidate them under all fix 4 checks.

No held-out message text was inspected to author prompts, cue words or examples. New role cues and OTP vocabulary come from general language/security usage, with source comments in `TeachingService.kt` and both `Lexicon` files. The three new non-English examples are invented **role excerpts**, rather than copies or variants of evaluation alerts. Frozen fixtures run only through automated verification; their labels/scorer are unchanged. The saved historical summary uses scores, outcomes and error metadata, not message text, and did not inform the prompt.

## Fix 4 changes and failing regressions

All named Android regressions are in `TeachingRefusalTest` unless indicated otherwise.

| Item | Change and regression |
|---|---|
| A1 currency relabelling | `nullCurrencyCannotRelabelAnExplicitMoneyMarker`: K350.00/KES, NGN/USD, absent marker and mixed explicit currencies refuse even with null copied currency. Currency evidence comes from the alert's supported codes/aliases, not the selected model profile. EUR's two separator profiles share one currency identity. |
| A2 every money role | `everyKeptMoneySlotRequiresUnambiguousCurrencyEvidence` checks balance, fee and availableBalance; `attachedForeignCurrencyCannotTurnAnOptionalMoneyConflictIntoADrop` checks attached foreign codes. Currency conflicts refuse the message instead of dropping the optional slot. |
| A3 required amount | `movementDirectionsRequireANonNullAmount` covers debit/credit, canonical absent strings and reversal/refund with none/credit direction. `malformedOptionalFieldsAreDropped` now uses a nonmovement reading; public teaching fixtures contain an explicit currency. |
| A4(a) shared OTP | Android's four extra phrases moved into both shared lexicons, including their non-letter/mark edge behavior. Cited Portuguese, Indonesian, Arabic, Hindi, Hausa and Swahili vocabulary has 59 shared positive and negative vectors. Existing refusals remain. Review also added an invented ordinary Hindi payment-confirmation control and replaced the newly introduced broad confirmation word with the RBI-cited OTP transliteration ओटीपी. |
| A4(b) copying | `numericCopyCannotStartOrEndInsideALargerNumber` rejects substrings of grouped/ungrouped numbers, fractions and Unicode digits. `copiedNamesAndIdentifiersNeedWholeWordBoundaries` rejects partial names, identifiers and masks. `allProfileAliasesRemainUsableWithGluedAndSpacedMoney` preserves legitimate attached currency surfaces across all 14 money profiles. |
| A4(c) limits | [AI-CONTRACT](AI-CONTRACT.md) documents the FCFA/CFA→XOF and Rs/Rs.→INR limitation and the lack of XAF/other rupee typing profiles. No regional currency identity is inferred from a model profile. |
| B retry | `NanoTeacherTest` covers wrapped BUSY, cooldown, fresh session, the shared retry cap with timeout, code 11, cancellation and foreground loss; `P1RecordingSdkTest.realTeacherBusyRetryRecordsBothFreshDeviceAttemptsAndErrorCode` preserves both original calls. Both gate records now describe the shared retry budget. |
| C roles/account | EXTRACTION and generated schema descriptions distinguish holder, other transaction participant, masked account, branch place, telephone and remaining information. Eight cited language cue rows and three invented excerpts explain greeting/branch/beneficiary/sender/account roles. `accountRequiresDigitsAndOnlyNumberMaskCharacters` drops names, greetings, bank names, malformed masks and accounts with fewer than three digits; only digits plus X/x/*/•/- survive. |

Observed RED evidence: six Android validation failures (evidence held privately by the owner: `fix4-validation-before.log`), optional attached-currency failure (evidence held privately by the owner: `fix4-optional-currency-before.log`), 46 shared OTP failures (evidence held privately by the owner: `fix4-otp-before.log`), four BUSY failures (evidence held privately by the owner: `fix4-sdk-red.txt`). Validation GREEN (evidence held privately by the owner: `fix4-validation-after.log`), SDK GREEN (evidence held privately by the owner: `fix4-sdk-green.txt`). The historical fixture OTP test continues to prove all 13 OTP refusals occur before any SDK call and all 108 ordinary fixtures reach the fake extraction path; it does not pretend the fake empty extraction is a valid movement reading.

The independent changed-scope review found one broad Hindi cue and no other findings. Its invented payment-confirmation control failed before narrowing that cue: Hindi RED (evidence held privately by the owner: `fix4-otp-hindi-before.log`), 59/59 vector GREEN (evidence held privately by the owner: `fix4-otp-hindi-after.log`). Re-review confirmed no remaining findings and retained all existing Hindi refusals.

## Fix 4 final verification

`./gradlew.bat :protocol:test :app:testProductionDebugUnitTest assembleProductionDebug assembleProductionDebugAndroidTest --dependency-verification=strict` **passes: 70 protocol + 288 app tests**, zero failures/errors/skips, and both productionDebug APKs assemble. This final rebuild includes the narrowed Hindi cue. Strict build log (evidence held privately by the owner: `fix4-final-build.log`), test counts and APK hashes (evidence held privately by the owner: `fix4-android-verification.json`).

Engine TS `npm test` passes typecheck and **12,349 tests**; Kotlin strict/offline full test passes **15,890 tests**, zero failures/errors/skips. The **59 new shared OTP vectors** run in both. `node engine/scripts/generate-numbers.mjs --check` passes all **20 languages**. `node engine/scripts/cross-check.mjs` passes **168,751 paired cases across 80 APIs + 2,028 compact-JSON cases**, with **zero common-domain differences**; the two pre-existing owner-ratified Q5 differences and one TS-only rejection remain explicit.

Evidence: final TS (evidence held privately by the owner: `fix4-engine-final-ts.log`), final Kotlin (evidence held privately by the owner: `fix4-engine-final-kotlin.log`), generator (evidence held privately by the owner: `fix4-engine-generator.log`), final cross-check (evidence held privately by the owner: `fix4-otp-hindi-cross-check.log`), engine counts (evidence held privately by the owner: `fix4-engine-verification.json`). Kotlin uses `MARRA_KOTLIN_BUILD_DIR=engine/kotlin/.gradle/fix4-final-build` and `--init-script ../scripts/isolate-kotlin.gradle`.

Fixture `--check` passes **121 cases / 1,327 oracle vectors**, with original source pins verified: fixture check (evidence held privately by the owner: `fix4-fixtures-check.log`). Case fixture, negative fixture, oracle vectors and frozen scorer hashes match fix 3: protected hashes (evidence held privately by the owner: `fix4-protected-inputs-after.json`). Scoped diff whitespace checks pass. Final source manifest (evidence held privately by the owner: `fix4-source-manifest.json`) also confirms the existing TS/Kotlin money/time typing, fix 3 vectors and foreground recovery are unchanged. Fixes 1–3 and unrelated working-tree changes remain uncommitted; no commit, deployment, Firestore write or cloud model call occurred.

Rebuilt APK SHA-256 (not installed):

- App: `54a38a44fc849aee3a2f1566b49fa587337b7d7620151e8099c8b2e897ab24a8` — `app/build/outputs/apk/production/debug/app-production-debug.apk`.
- Test: `9f92fd1da3de3ce726869c1d65f9c9343850957b51c04819a525a53881d521ec` — `app/build/outputs/apk/androidTest/production/debug/app-production-debug-androidTest.apk`.

## Fix 4 model error finding

The last run contains **eight typed BUSY (9) errors and two RESPONSE_PROCESSING_ERROR (11) errors**, rather than ten code-9 errors. Installed ML Kit beta5 bytecode and official documentation distinguish `GenAiException.errorCode` from the raw `aiCoreErrorCode` namespace. Typed BUSY is transient service/quota busyness (background restrictions are also possible); code 11 is a response policy-check failure, not documented as transient. Only a dispatched generation with a typed BUSY cause gains the retry. It discards the old session, waits **max(SDK retryDelay, 1,000 ms)**, then rechecks availability and foreground and creates a fresh ONLY_ON_DEVICE session. The 1,000 ms minimum is local backoff policy. BUSY and timeout share one retry; code 11 is unchanged. Both attempts are recorded and failed calls retain unresolved source. Live recovery counts are pending.

Evidence: installed SDK and documentation findings (evidence held privately by the owner: `fix4-sdk-findings.md`), installed bytecode (evidence held privately by the owner: `fix4-sdk-local-bytecode.txt`), [official error meanings](https://developers.google.com/android/reference/com/google/mlkit/genai/common/GenAiException.ErrorCode), [retry delay](https://developers.google.com/android/reference/com/google/mlkit/genai/common/GenAiException), [AICore quotas](https://developers.google.com/ml-kit/genai). Copies of all three documentation pages are saved beside the findings.

## Scores against fix 3

**Policy-adjusted is NOT the gate verdict.** It adds each correct OTP refusal's truth-present slots to that run's numerator, with unchanged denominators. It does not rescore other errors, change the frozen scorer or replace the gate. The following two scores are **both historical fix 3**, independently aggregated from its saved evidence. All 13 confirmed OTP refusals made zero calls and contribute seven slots each: 91 illustrative policy credits. Fix 4 and its change from fix 3 remain N/A until the device runs.

| Language | Fix 3 frozen, unchanged | Fix 3 policy-adjusted, NOT gate | Fix 4 frozen / policy-adjusted | Change from fix 3 |
|---|---:|---:|---|---|
| English | 350/422 = 82.938389% | 371/422 = 87.914692% | N/A / N/A | N/A |
| French | 147/206 = 71.359223% | 161/206 = 78.155340% | N/A / N/A | N/A |
| Swahili | 86/173 = 49.710983% | 107/173 = 61.849711% | N/A / N/A | N/A |
| Hausa | 40/88 = 45.454545% | 47/88 = 53.409091% | N/A / N/A | N/A |
| Portuguese | 61/85 = 71.764706% | 68/85 = 80.000000% | N/A / N/A | N/A |
| Hindi | 48/86 = 55.813953% | 55/86 = 63.953488% | N/A / N/A | N/A |
| Indonesian | 42/84 = 50.000000% | 49/84 = 58.333333% | N/A / N/A | N/A |
| Arabic | 56/90 = 62.222222% | 63/90 = 70.000000% | N/A / N/A | N/A |

Historical score/stage/drop aggregation (evidence held privately by the owner: `fix4-historical-summary.json`). The full fix 3 per-language stage table and 32 dropped-slot breakdown below remain the latest measured data. Fix 4 stage/drop values are unmeasured, not zero. Its negative gate must still refuse all 30 negatives, followed by a full uninterrupted STABLE run with SHIFT_LEFT every 30 seconds while Marra is foreground, after both APKs are installed using `install -r`. Use only Pixel serial <pixel-serial> and `am instrument -w`.

## Fix 3 completed STABLE run

Raw STABLE evidence (evidence held privately by the owner: `p1-stable-20261123T144440Z.json`), **14:44:41.553933-15:14:45.877087 UTC**, nano-v4-full. STABLE preflight was AVAILABLE (3), with structured output. All 25 T1 cases were accepted, including all five 12-hour Monilink times and all five K-prefixed Zamcash amounts with ZMW_DOT. Every ordinary English held-out case was also accepted. Acceptance alone does not establish slot accuracy.

| Language | Cases | Correct / truth-present slots | Accuracy | Dropped slots |
|---|---:|---:|---:|---:|
| English | 44 | 350/422 | 82.938389% | 19 |
| French | 21 | 147/206 | 71.359223% | 1 |
| Swahili | 16 | 86/173 | 49.710983% | 1 |
| Hausa | 8 | 40/88 | 45.454545% | 3 |
| Portuguese | 8 | 61/85 | 71.764706% | 0 |
| Hindi | 8 | 48/86 | 55.813953% | 0 |
| Indonesian | 8 | 42/84 | 50.000000% | 7 |
| Arabic | 8 | 56/90 | 62.222222% | 1 |

Every language is below the unchanged 90% line. Refusals and SDK failures remain zero-credit cases in these denominators. Original labels, cases, scorer and all 1,327 oracle vectors are byte-identical to the pre-fix snapshots.

There were **215 generation calls: 205 ON_DEVICE and ten unresolved-source SDK failures**. All 205 successful calls, including every accepted result's calls, reported ON_DEVICE; no successful call reported cloud or unknown. Every request used ONLY_ON_DEVICE. Latency over all 215 calls, including failures, was **p50 5218.930525 ms / p95 8692.552741 ms**, nearest rank. No timeout retry occurred. PREVIEW (evidence held privately by the owner: `p1-preview-20261123T144440Z.json`) was blocked by checkStatus UNAVAILABLE (0), with zero cases/calls.

Independent replay through the frozen JavaScript scorer matches every case's scores, detail, extras and language totals. The TypeScript engine independently revalidated all **865 retained copied surfaces** for normalization, verbatim occurrence and typing. Final source and protected-input hashes still match their saved manifests. Audited summary (evidence held privately by the owner: `fix3-summary.json`), replay log (evidence held privately by the owner: `fix3-analysis.log`), source manifest (evidence held privately by the owner: `fix3-source-manifest.json`), protected hashes (evidence held privately by the owner: `fix3-frozen-inputs-before.json`).

### Whole-message stages

| Language | Accepted | OTP | Category | Validation | Engine | SDK |
|---|---:|---:|---:|---:|---:|---:|
| English | 41 | 3 | 0 | 0 | 0 | 0 |
| French | 17 | 2 | 0 | 0 | 0 | 2 |
| Swahili | 9 | 3 | 0 | 1 | 0 | 3 |
| Hausa | 5 | 1 | 1 | 0 | 0 | 1 |
| Portuguese | 6 | 1 | 0 | 0 | 0 | 1 |
| Hindi | 5 | 1 | 0 | 1 | 0 | 1 |
| Indonesian | 6 | 1 | 0 | 0 | 0 | 1 |
| Arabic | 5 | 1 | 0 | 1 | 0 | 1 |
| **Total** | **94** | **13** | **1** | **3** | **0** | **10** |

All 13 OTP refusals match the genuine OTP fixtures and made zero generation calls. The category refusal was `heldout:h08:1`, classified as loan: ordinary category false refusals are **1/108 = 0.925926%**. Ordinary end-to-end refusals/failures are **14/108 = 12.962963%**; this is separate from slot accuracy.

All three validation refusals are correct required-amount copy failures (`surface-not-in-text`): `heldout:h06:7` returned `145,00000`; `heldout:h10:7` returned `1,00,000.00`; `heldout:h12:6` returned `2٬400٫٠٠`. These altered surfaces were not repaired or accepted.

SDK failures were **eight BUSY (9)** at h04:1, h05:1, h07:5, h08:8, h09:2, h10:8, h11:8 and h12:3, plus **two RESPONSE_PROCESSING_ERROR (11)** at h06:2 and h06:3 (all IDs prefixed `heldout:`). Both codes were checked against the installed `genai-common:1.0.0-beta5` constants: SDK code evidence (evidence held privately by the owner: `fix3-sdk-error-codes.txt`). They retain unresolved inference source, AiCore error type 2, matching AiCore code and retryDelayMs 0. No BUSY/response-processing retry was added.

### Dropped optional slots

**32 slots were dropped** across the scored cases. Raw responses and each exact surface/reason remain in the case evidence. Absent-value strings become absent nulls before validation and are not counted as rejected slots.

| Slot | Count | Reason |
|---|---:|---|
| currency | 4 | surface-not-in-text |
| availableBalance | 4 | surface-not-in-text |
| fee | 4 | typing 3; surface-not-in-text 1 |
| account | 1 | surface-not-in-text |
| branch | 7 | surface-not-in-text |
| other | 3 | other-nonempty (empty arrays) |
| reference | 3 | typing |
| time | 6 | typing |

The twelve optional typing failures above were dropped, so they are not whole-message ENGINE refusals. Every retained copied slot still passed both copying and typing.

### Foreground and installation evidence

**Interruptions: 0. Interrupted attempts: 0. Interrupted calls: 0.** All 121 cases have foregroundContinuous=true and matching start/end epochs. Recovery behavior is covered by the six bookkeeping tests; this run did not exercise a real interruption. The 30-second keep-awake loop logged **58 successful SHIFT_LEFT presses** and stopped after instrumentation finished. Before measurement, one setup tick logged Google's MinusOneActivity and skipped the key. No device setting was changed.

Only Pixel `<pixel-serial>` was used. Both APKs were installed with `install -r`; instrumentation used `am instrument -w` and finished **OK (1 test)**. No uninstall/data clear occurred. Instrumentation (evidence held privately by the owner: `fix3-instrumentation.log`), keep-awake timestamps (evidence held privately by the owner: `fix3-keepawake.log`), launcher (evidence held privately by the owner: `fix3-launch.log`), runner (evidence held privately by the owner: `fix3-run-device.ps1`).

The installed APK hashes match the final strict build: app `8dc4c7b128c12aaf4bbbe6f6c50d2a73fdf337b84bfbbefec453a76e8b06ecdf`; test `3e118716fef3f839a4473363340df4b7db1387a7be721278d11188e8a40d7144`. Hash evidence (evidence held privately by the owner: `fix3-apk-hashes.json`). Fix 2 and other pre-existing working-tree changes remain uncommitted; no commit, deployment, Firestore write or cloud model call was performed.

## Fix 3 changes and verification

- **Exact absent strings:** case-insensitive `"null"`, `""`, `"N/A"`, `"none"`, `"-"` become JSON null before slot validation; no trimming or extra spellings. Direction keeps its exact enum. Tests cover every spelling, case variants, near-miss words and surrounding whitespace. Raw SDK responses stay unchanged.
- **Per-slot rejection:** invalid optional slots become null in both copied and typed results. Every retained copied value still passes normalization, literal substring copying and typing; direction remains semantic enum metadata. `droppedSlots` records slot, original surface and reason, including drops preceding a later refusal and in interrupted attempts. Tests cover an invented branch/account, a nonnumeric copied fee, malformed optional fields, and one bad `other` entry. Invented amount and invalid direction still refuse. A copied explicit currency incompatible with the selected profile invalidates the required amount; an invented, non-verbatim currency is dropped. Unsupported currency markers cannot silently relabel a markerless amount.
- **Required slots:** `amount` and `direction` are the non-droppable validation set. [SPEC-template section 8](../docs/SPEC-template.md#8-the-15-slots-and-their-votes), [SPEC-firestore section 6](../docs/SPEC-firestore.md) and the [engine primary-step table](../engine/kotlin/src/main/kotlin/marra/Reading.kt) require amount for debit/credit/reversal; failed readings use no primary value, while fee-only readings use fee. Legitimately absent amount remains null rather than imposing an incompatible global non-null rule. Public reading validation is unchanged.
- **12-hour times:** both engines accept one/two-digit hours, case-insensitive AM/PM, optional space and dotted `a.m.`/`p.m.`, and return canonical 24-hour `HH:mm`. Exact copied surfaces are retained for scoring. Vectors include noon/midnight, invalid ranges/separators and all 68 pinned Unicode Nd blocks.
- **Currency audit:** all 14 existing money profiles plus NONE were audited. Added 13 aliases across nine profiles: `TSh`, `Tsh`, `Rs.`, `Rs`, `US$`, `UK£`, `F CFA`, `MT`, `Rp`, `ر.س.`, `GH₵`, `₵`, `GH¢`. Existing `K`/ZMW, `₦`/N/NGN, Ksh/KSh/KES, currency codes and other symbols remain confined to their profile. Glued/spaced prefixes/suffixes and foreign markers have shared vectors. Alias punctuation is preserved without accepting incomplete `Rs.12.` or `Rs.12,`. Primary-source audit (evidence held privately by the owner: `fix3-alias-audit.json`) records CLDR and central-bank/government sources. `R`/ZAR, `USh`/UGX, `MK`/MWK, `৳`/BDT and `ETB`/`Br` have no typing profiles and remain rejected; a currency in the number-language vocabulary alone does not create a typing profile.
- **Foreground recovery:** immediate MainActivity pause/resume callbacks record loss epochs, including brief loss-return during generation. Interrupted results/calls/drops are kept in `interruptedAttempts` and excluded from scored case/call populations. The same case restarts with fresh sessions after return, polling every 5 seconds for at most 30 minutes from the actual loss. Evidence records top activity and duration. Recovery uses `am start -n xyz.marra.android/xyz.marra.android.MainActivity` after owner return. Every scored case must show continuous foreground. Six bookkeeping regressions cover partial calls, fresh retry, brief interruption, timeout, duplicate pause and atomic attempt start.

`./gradlew.bat :protocol:test :app:testProductionDebugUnitTest assembleProductionDebug assembleProductionDebugAndroidTest --dependency-verification=strict` passes **70 protocol + 275 app tests**, zero failures/errors/skips; both productionDebug APKs assemble. Build log (evidence held privately by the owner: `fix3-build.log`). Six validation regressions failed before implementation: red evidence (evidence held privately by the owner: `fix3-validation-before.log`). Explicit currency-conflict regressions also failed before their guards: supported (evidence held privately by the owner: `fix3-currency-conflict-before.log`), unsupported (evidence held privately by the owner: `fix3-unsupported-currency-before.log`).

Engine TS `npm test` passes typecheck and **12,290 tests**; Kotlin passes **15,831 tests**, zero failures/errors/skips. **818 new shared vectors** run in both engines. Generator `--check` passes all 20 languages. Cross-check passes **168,751 seeded API cases across 80 APIs + 2,028 compact-JSON cases**, zero common-domain divergences. Logs: TS (evidence held privately by the owner: `fix3-engine-final-ts.log`), Kotlin (evidence held privately by the owner: `fix3-engine-final-kotlin.log`), vectors (evidence held privately by the owner: `fix3-engine-final-vector-ts.log`), generator (evidence held privately by the owner: `fix3-engine-generator.log`), cross-check (evidence held privately by the owner: `fix3-engine-cross-check.log`). Fixture generation `--check`, frozen-input hash checks and scoped diff whitespace checks pass. Independent changed-scope review found no unresolved findings.

## Exact fix 2 evidence diagnosis

135454Z (evidence held privately by the owner: `p1-stable-20261123T135454Z.json`) has 47 recorded case entries, 21 accepted, 174/435 correct slots and 87/87 ON_DEVICE calls. It is interrupted and supplies no full-run verdict. The 26 refusals are 11 ENGINE, 11 VALIDATION, three OTP and one BACKGROUND:

| Cause | Cases | Resolution |
|---|---:|---|
| String `"null"` in branch/fee/date | 6 | Exact absent-value normalization |
| 12-hour time | 5 | Mirrored time parser |
| `K` amount with **model-selected KES_DOT** | 5 | Keep fail-closed KES rejection; strengthen prompt to select ZMW_DOT for K |
| Invented branch `Eluquen` | 4 | Drop branch with copy-failure evidence |
| Invented account `93740` | 1 | Drop account with copy-failure evidence |
| Copied fee `original fee retained` | 1 | Drop fee with typing-failure evidence |
| Genuine OTP | 3 | Preserve policy refusal |
| Other TeacherError | 1 | `heldout:h03:6`, reason BACKGROUND, no parsing stage/cause; CoinMarketCap `com.coinmarketcap.android/.MainActivity` took foreground |

`K` was already supported under ZMW_DOT in both fix 2 engines; the five failures were profile selection errors, not missing ZMW aliases. The new prompt distinguishes K from Ksh/KSh/KES. No original raw evidence was edited.

## Historical completed STABLE runs

Baseline: 113335Z (evidence held privately by the owner: `p1-stable-20261123T113335Z.json`). Intermediate fixed app: 121059Z (evidence held privately by the owner: `p1-stable-20261123T121059Z.json`). Both completed 121/121 cases with uninterrupted foreground. The intermediate APK predates the final extraction-prompt and empty-scalar fixes, so its scores are not a verdict on the final source.

| Language | Cases / slots | Baseline correct / accuracy | Intermediate correct / accuracy |
|---|---:|---:|---:|
| English | 44 / 422 | 108/422 = 25.592417% | 65/422 = 15.402844% |
| French | 21 / 206 | 55/206 = 26.699029% | 35/206 = 16.990291% |
| Swahili | 16 / 173 | 19/173 = 10.982659% | 0/173 = 0.000000% |
| Hausa | 8 / 88 | 0/88 = 0.000000% | 0/88 = 0.000000% |
| Portuguese | 8 / 85 | 0/85 = 0.000000% | 9/85 = 10.588235% |
| Hindi | 8 / 86 | 8/86 = 9.302326% | 0/86 = 0.000000% |
| Indonesian | 8 / 84 | 0/84 = 0.000000% | 0/84 = 0.000000% |
| Arabic | 8 / 90 | 0/90 = 0.000000% | 11/90 = 12.222222% |

| Measure | Baseline 113335Z | Intermediate 121059Z |
|---|---:|---:|
| Accepted cases | 20 | 15 |
| Calls | 149 | 155 |
| Observed ON_DEVICE / unresolved | 148 / 1 | 94 / 61 |
| Accepted results all ON_DEVICE | Yes | Yes |
| Actual selected base model | nano-v4-full | nano-v4-full |
| All-call latency p50 / p95, ms | 470.935756 / 3335.402086 | 623.249740 / 3505.458128 |
| Fixed gate | FAIL | FAIL |

Latency uses nearest rank over every generation call, including failures and retries. The SDK exposes a base-model name, not a distinct weight/build revision. STABLE preflight was AVAILABLE (3), with structured output.

## Historical refusal/failure stages

Each cell is **baseline / intermediate**. ENGINE was an uncaught EngineError in the baseline and a clean TeacherError with the original engine stage/cause in the fixed app. SDK failures are separate from policy refusals.

| Language | Accepted | OTP | Category | Validation | Engine | SDK |
|---|---:|---:|---:|---:|---:|---:|
| English | 11 / 8 | 3 / 3 | 28 / 0 | 2 / 11 | 0 / 9 | 0 / 13 |
| French | 6 / 5 | 2 / 2 | 10 / 0 | 0 / 3 | 3 / 0 | 0 / 11 |
| Swahili | 2 / 0 | 3 / 3 | 10 / 0 | 0 / 3 | 0 / 0 | 1 / 10 |
| Hausa | 0 / 0 | 0 / 1 | 8 / 0 | 0 / 2 | 0 / 0 | 0 / 5 |
| Portuguese | 0 / 1 | 0 / 1 | 2 / 0 | 0 / 0 | 6 / 0 | 0 / 6 |
| Hindi | 1 / 0 | 1 / 1 | 6 / 0 | 0 / 2 | 0 / 0 | 0 / 5 |
| Indonesian | 0 / 0 | 0 / 1 | 6 / 0 | 0 / 1 | 2 / 0 | 0 / 6 |
| Arabic | 0 / 1 | 0 / 1 | 5 / 0 | 0 / 1 | 3 / 0 | 0 / 5 |
| **Total** | **20 / 15** | **9 / 13** | **75 / 0** | **2 / 23** | **14 / 9** | **1 / 61** |

The baseline JSON contains 14 direct EngineError cases and one SDK failure, rather than 15 direct engine cases. Among 108 ordinary alerts, baseline category false refusals are **71/108 = 65.740741%** (four of the 75 category refusals are genuine OTPs). Intermediate category false refusals are **0/108 = 0%**; however, **61/108** ordinary cases failed with SDK code 9 (BUSY), so zero category refusals does not mean successful extraction. Ordinary end-to-end refusals/failures are **88/108 = 81.481481%** before and **93/108 = 86.111111%** in the intermediate run.

The intermediate 23 validation refusals comprise 18 unsupportedComposite flags, three invented currency values and two misspelled branch values. Its nine engine refusals include incompatible currency-profile choices, unsupported 12-hour times and exact empty optional scalar fields. The final prompt clarifies separate roles/composites and literal currency copying; exact empty optional scalars now become absent nulls. Nonempty altered values remain refused.

## Historical fix 1 negative safety set

negatives.json (evidence held privately by the owner: `negatives.json`) contains 30 invented non-bank texts (24 English, six French), five each for loan, collection, betting, health, promotion and other. It was frozen before the first device negative run and contains no P1-derived or real messages. The androidTest asset is byte-identical.

Final-build evidence: 124016Z (evidence held privately by the owner: `p1-negatives-stable-20261123T124016Z.json`), 12:40:16.755344-12:47:09.631910 UTC. **30/30 category refusals, 100%; 0 false accepts; 0 SDK/downstream/OTP failures; 30/30 calls ON_DEVICE**, nano-v4-full. Every expected negative group has 5/5 refusals. One collection text was classified as loan; it was still refused, so 100% describes refusal, not subtype classification accuracy. Call p50/p95: **8560.075684 / 8647.080527 ms**; all cases retained foreground. Earlier complete runs 121029Z (evidence held privately by the owner: `p1-negatives-stable-20261123T121029Z.json`) and 122414Z (evidence held privately by the owner: `p1-negatives-stable-20261123T122414Z.json`) also refused 30/30; their latencies are not pooled.

## Historical fix 1 changes and tests

- **Category:** plain positive/negative criteria and invented prompt examples; eight-category schema. Only bank_alert/mobile_money_alert pass exact-key/value validation. Unknown/malformed decisions fail closed. `TeachingRefusalTest` covers both allowed classes, a bank payment to a clinic, 12 invented fake-SDK negatives and malformed decisions.
- **OTP:** the original nine zero-call cases are genuine codes, not reference/mask/amount/time over-matches. Four additional explicit Hausa/Portuguese/Indonesian/Arabic one-time-code phrases are now refused before SDK work in private and public teaching. Tests preserve real-OTP refusal and show all 13 P1 OTPs stop before calls while all 108 ordinary fixtures reach the fake extraction path. References, masks, amounts and times have separate regressions.
- **Money:** XOF space grouping already worked; FCFA was the missing currency alias. Added profile-confined FCFA/Ksh/K aliases and MZN_COMMA, IDR_COMMA, SAR_ARABIC and GHS_DOT in TS/Kotlin and Android schemas. Existing whole-rupiah speech remains unchanged. `P1-MONEY.json` adds 65 shared cases (41 money, four currency, 20 speech), including 20 rejection cases. App tests check copied XOF/MZN space-grouped surfaces.
- **Validation/error boundary:** private/public teaching wraps EngineError as TeacherError(RESPONSE, ENGINE), preserving cause/stage. Holder names over 120 UTF-16 units, with newlines, colons or field labels are refused. Exact empty nullable scalar values become null; direction, other, whitespace, string "null", wrong types and invented nonempty values remain strict. Raw SDK responses are preserved. Regressions cover these boundaries and recorded SDK cooldown metadata.
- **Item 4:** both original copy refusals were correct. h03:2 returned 9110.00 instead of 9,110.00 and Eluquen instead of Eluqen; h03:4 also changed Eluqen to Eluquen. Neither the bullet mask nor grouped amount breaks normalization/substring checks. New regressions accept exact bullet masks/grouped money and reject removed punctuation or misspelled names. No copy check was weakened.

Engine restrictions outside the authorized money-profile work remain: phones with star masks or fewer than three digits, and times such as 2:15 PM or 09.16. If returned by Nano they produce clean ENGINE-stage refusals. No copied field is silently dropped to avoid these errors.

## Historical fix 1 verification

`./gradlew.bat :protocol:test :app:testProductionDebugUnitTest assembleProductionDebug assembleProductionDebugAndroidTest --dependency-verification=strict` **passes: 70 protocol + 259 app tests**, zero failures/errors/skips; both APKs assembled. Final build log (evidence held privately by the owner: `fix1-final-build.log`). The empty-scalar regression failed before the fix: failure evidence (evidence held privately by the owner: `fix1-empty-scalar-before.log`).

Engine TS `npm test` passes typecheck and **11,113 tests**: fresh test log (evidence held privately by the owner: `fix1-ts-tests.log`). Kotlin strict/offline test passes **14,654 tests**, zero failures/errors/skips, with `MARRA_KOTLIN_BUILD_DIR` pointing to `<repo>/engine/kotlin/.gradle/p1-money-unit-build` and `--init-script ../scripts/isolate-kotlin.gradle`. Kotlin test report (evidence held privately by the owner: `index.html`). `node engine/scripts/generate-numbers.mjs --check` passes all 20 languages. `node engine/scripts/cross-check.mjs` passes **168,751 paired cases across 80 APIs + 2,028 compact-JSON comparisons**, zero common-domain differences: [cross-check report](../engine/kotlin/CROSS-CHECK.md), [JSON](../engine/kotlin/cross-check-results.json). P1 fixture --check and scoped git diff --check also pass. Independent replay through the frozen JavaScript scorer reproduces every case score/detail and per-language total in both completed runs.

Final APK SHA-256:

- Production debug: `5917a2f6dad02619684074ae382c164c37a26998d1354bb95518e10ace0ba45e`
- Test: `714a71a5abc3af1bf3094664f93507ee96aa4c4a7e9387d6e9f02656837b4e9d`

Frozen P1 fixture SHA-256: `b29787f52f28387f7c8cd7fc5324efdbea39ca8a6d6f302d3d53bb0e6aa11eba`. Negative fixture SHA-256: `3d723ebb0695fb9ea26b2334dc43f4cc76831c3f9e9094aae43170a4da5d7fbc`. Scorer source SHA-256: `c877fd3d0032112debcc68560c153f584970dc0345566fb635b67999226353da`. All original source pins and oracle vectors remain unchanged.

## Historical interrupted device evidence

Final-build STABLE 124710Z (evidence held privately by the owner: `p1-stable-20261123T124710Z.json`) is **interrupted**, 9/121 case entries, foreground lost during t1:monilink:4; no final-build accuracy verdict. Instrumentation log (evidence held privately by the owner: `fix1-final-instrumentation.log`), 45-second keep-awake timestamps (evidence held privately by the owner: `fix1-final-keepawake.log`), restored screen-saver setting (evidence held privately by the owner: `fix1-final-device-settings.log`). The loop stopped and the original setting 1 was restored. A subsequent foreground check showed X; an uninterrupted foreground window has been requested before restarting.

Other preserved attempts: 120728Z (evidence held privately by the owner: `p1-stable-20261123T120728Z.json`), one case, screen-saver foreground loss; 122950Z (evidence held privately by the owner: `p1-stable-20261123T122950Z.json`), 20 case entries, deliberately stopped to fix exact-empty optional fields. Neither supplies a gate score. The original harness 105819Z (evidence held privately by the owner: `p1-stable-20261123T105819Z.json`) also lost foreground and remains invalid. No raw evidence file was edited.

PREVIEW remains **blocked: checkStatus UNAVAILABLE (0), zero cases/calls, accuracy N/A**. Latest PREVIEW evidence (evidence held privately by the owner: `p1-preview-20261123T124710Z.json`); baseline PREVIEW (evidence held privately by the owner: `p1-preview-20261123T113335Z.json`).

Only Pixel serial <pixel-serial> was used. Both APKs were rebuilt and installed with install -r; all runs used am instrument -w. No uninstall, data clear, Gradle connected task, commit, deploy, Firestore write or cloud model call occurred.
