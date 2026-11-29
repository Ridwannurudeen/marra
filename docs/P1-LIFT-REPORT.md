# P1 extraction lift

The host replay runs 121 recorded alert cases from 25 November 2026 through the production teacher. The score counts correct fields that have a label. The frozen replay also compares each result to the original receipt. An improvement therefore fails its final receipt-equality assertion after it writes the scores.

## Lever 1 · Printed currency evidence

Commit `dd3e5e91d107d91239ff7403a7f9fbb6c18a9be6` selects a money profile from the printed currency marker and the numeric surfaces that fit it. The model breaks ties between fitting profiles. A separate, credible occurrence must establish the currency when a marker also occurs inside a private identifier.

| Language | Before | After |
| --- | ---: | ---: |
| English | 316/422 | 348/422 |
| French | 168/206 | 168/206 |
| Swahili | 89/173 | 89/173 |
| Hausa | 16/88 | 47/88 |
| Portuguese | 61/85 | 61/85 |
| Hindi | 10/86 | 10/86 |
| Indonesian | 57/84 | 57/84 |
| Arabic | 51/90 | 51/90 |

Ten cases gained 63 fields. Every previously correct field stayed correct.

| Cases | Fields gained per case |
| --- | --- |
| `t1:kopa:2`, `t1:sterlane:2` | 8, 1 |
| `heldout:h01:7`, `heldout:h01:8` | 10, 11 |
| `heldout:h02:7`, `heldout:h02:8` | 1, 1 |
| `heldout:h08:2`, `heldout:h08:3`, `heldout:h08:7`, `heldout:h08:8` | 9, 7, 8, 7 |

The shared implementation is in `engine/ts/src/money-evidence.ts`, `engine/ts/src/index.ts` and `engine/kotlin/src/main/kotlin/marra/MoneyEvidence.kt`. Both `android/app/src/main/kotlin/xyz/marra/ai/TeachingService.kt` and `web/src/teacher/teaching.ts` consume it. The 83 new shared fixtures are in `engine/vectors/P1-LIFT.json`. The runners are `engine/ts/test/vectors.test.ts`, `engine/kotlin/src/test/kotlin/marra/SharedVectors.kt`, `engine/kotlin/src/test/kotlin/marra/CrossCheckCli.kt` and `engine/scripts/cross-check.mjs`.

Adapter coverage is in `TeachingRefusalTest.kt`, `TeachingServiceTest.kt`, `TypingFix3Test.kt`, `web/test/teacher/teaching.test.ts`, `web/test/e2e/teacher-confirmation.spec.ts` and `web/test/e2e/retirement.spec.ts`. Web public teaching now requires a printed currency for money. The positive synthetic teaching fixtures print the currency, and a separate test preserves the old unmarked input as a refusal. The unchanged installed-template reader can still read unmarked captures with its verified profile.

The independent runs passed 12,858 TypeScript engine tests, the full Kotlin engine suite, all six Android build and unit-test tasks, and 1,317 web tests in the clean local copy. One web test exceeded its five-second limit on the first pass. Its file then passed all 16 tests and the clean full run passed. In the original workspace, the two local configuration files produced the documented 24 failures and 26 passes. The cross-check compared 186,751 seeded API calls and 2,028 compact JSON cases with zero common-domain divergences. The eight frozen SDK prompt hashes matched on both teaching clients.

The privacy regression tests cover masked identifiers, copied currency claims that contain a private word, and a displaced currency symbol on either side of a model repair. Each original private value still reaches the existing veto and local disclosure canary checks.

The baseline used replay harness SHA-256 `3D5A7C63D2A02BDE74ED48D4F5239DF0E3DAB5245FE17DC0D751AE28DD7333EE`. The harness owner subsequently added receipt and prompt diagnostics. The independent lever 1 run and the lever 2 run below used `F089B2195EE9147C4BE9540A1ACC783F92716467E5E686F73F635B58BD2B7A2B`. The scorer was `C877FD3D0032112DEBCC68560C153F584970DC0345566FB635B67999226353DA` and the case labels were `B29787F52F28387F7C8CD7FC5324EFDBEA39CA8A6D6F302D3D53BB0E6AA11EBA` throughout.

## Lever 2 · Typed spans in shared extraction

Commit `66bfb0c729e7120ce0e5c6aee7052c807a99f042` adds typed-span arbitration. The teachers identify printed money, dates, times, masked identifiers and field boundaries. A verified template refines each declared capture at its own position and keeps its declared role. The reviewed source base was `982c34651c7d827c04af3f5f6feda889978cc49b`. The 15-file source and test manifest has SHA-256 `94A2069224AAF2F334D39B0393702CD90825778A95B92EAC51B3F58119485EEC`.

| Language | After lever 1 | After lever 2 | Fields gained |
| --- | ---: | ---: | ---: |
| English | 348/422 | 365/422 | 17 |
| French | 168/206 | 187/206 | 19 |
| Swahili | 89/173 | 97/173 | 8 |
| Hausa | 47/88 | 52/88 | 5 |
| Portuguese | 61/85 | 64/85 | 3 |
| Hindi | 10/86 | 11/86 | 1 |
| Indonesian | 57/84 | 59/84 | 2 |
| Arabic | 51/90 | 52/90 | 1 |

The 121 recorded alerts gained 56 correct fields in 44 cases. Every field correct after lever 1 stayed correct. Accounts gained 25, `other` gained 15, branches gained six, dates gained five, directions gained three, and counterparty and time gained one each. English finished five fields below the 370 minimum and 15 below the 380 target. French exceeded 186 by one. An earlier candidate scored 380/187 before independent review found cases where it accepted incomplete identifiers and unsupported field assignments.

| Case family | Improved suffixes | Fields gained, in suffix order |
| --- | --- | --- |
| `t1:sterlane` | 1, 3, 4, 5 | 1, 1, 1, 1 |
| `heldout:h01` | 2, 4, 5, 6 | 1, 1, 1, 1 |
| `heldout:h02` | 1, 3, 4, 6, 8 | 1, 2, 1, 1, 1 |
| `heldout:h03` | 2, 3, 6 | 1, 1, 1 |
| `heldout:h04` | 3, 7, 8 | 1, 1, 1 |
| `heldout:h05` | 1, 2, 3, 5, 6, 7, 8 | 2, 3, 2, 2, 3, 2, 2 |
| `heldout:h07` | 1, 2, 3, 4, 5, 7, 8 | 1, 1, 1, 1, 1, 1, 2 |
| `heldout:h08` | 3, 5, 7, 8 | 1, 2, 1, 1 |
| `heldout:h09` | 2, 6, 7 | 1, 1, 1 |
| `heldout:h10` | 5 | 1 |
| `heldout:h11` | 5, 8 | 1, 1 |
| `heldout:h12` | 2 | 1 |

### Independent review findings

| Finding | Disposition and verified behavior |
| --- | --- |
| 1. Fabricated account or phone | A new mask can fill an absent slot or complete a literal fragment of the same printed mask. A different proposed identifier reaches the normal whole-copy check. A real Android private extraction records the optional drop. Web teaching refuses it. |
| 2. Unicode case folding | The claimed missing JVM flag was disproved. Kotlin 2.1.20 on JDK 21 set both `CASE_INSENSITIVE` and `UNICODE_CASE` (flags 66), and the uppercase French and Hausa examples agreed with JavaScript before the fix. Java also matched dotted and dotless Turkish I against the ASCII letter in `id`. The fixed public-label matcher now follows the JavaScript literal for that case. |
| 3. Line endings, whitespace and Unicode boundaries | Kotlin uses strict end anchors and the ECMAScript whitespace set. The fixtures cover line breaks, NBSP, FEFF and NEL. Both engines use Marra’s pinned Unicode 15.1 categories and decimal values for neighbouring characters and field content. Cases cover supplementary letters, emoji, original numeric glyphs, overlapping labels and typed decoding failures on unpaired surrogates. |
| 4. Verified template contract | Extraction validates the original captures, refines only the declared slot’s own text, and compares repeated parsed values. Independent equal-valued roles survive. Conflicting account captures reject with `typing:duplicate-slot`. The review’s literal `NOT_AN_ACCOUNT` example already failed the prior discriminator check. Alphabetic and alphanumeric inputs reproduced the duplicate-slot defect directly. |
| 5. Mask connectors | A trailing plus or joined identifier prevents a partial copy. A verified phone uses its declared offset. A matching value in a different capture cannot authorize the first capture. |
| 6. Mask and role breadth | Grouped identifiers reserve their entire occurrence before role assignment. A phone cue or leading plus identifies an eligible masked telephone. Explicit account, card, invoice, order and terminal cues disambiguate competing roles. Dimensions, grouped-card fragments, cropped phones and unrelated alphanumeric accounts have regression coverage. |
| 7. Free-text boundaries | Names such as `EV Charge 360`, `POS Ref 8899`, `Lagos Branch 12` and `Store N 12` survive. A delimited label or sufficiently specific printed money span can terminate an overlong value. |
| 8. Failed-event direction | A bounded affirmative status requires the public failure discriminator. Refunds, posted fee debits, completed retries, help instructions, hypothetical statements, merchant descriptions and mid-message counts retain their direction. Hausa punctuation follows the same discriminator contract. A verified template also requires evidence in its anchors. |
| 9. Punctuated totals | The arbiter distinguishes independent monetary occurrences, counts a punctuated assigned amount once and reduces a punctuated labelled `other` value to one copied core. A terminal period in the Saudi currency marker belongs to that marker. The original `other` example reproduced a failure to reduce the copied label. The pre-fix result contained one raw entry. |
| 10. Time cores | The normal time parser checks the proposed 12-hour or 24-hour core. The reducer accepts terminal punctuation, a separate identifier or a labelled next field. It preserves ambiguity between two plausible times. |
| 11. Subtotals | Spaced and hyphenated English and French subtotals cannot create a transaction total. A separately printed final total remains eligible. |

The earlier independent review also checked repeated date and branch captures, the role of a complete masked phone after a preposition, nested personal references and totals inside merchant text. Reassigning a copied reference as an account requires either an explicit matching account context or a unique two-ended transfer with an independently copied party and amount. A separately labelled reference or phone retains its own occurrence.

Android and web carry arbitration-replaced private strings through model repair, both publication vetoes and local disclosure canaries. Android also retains a standalone canary for an optional identifier dropped by the whole-copy check, on either side of repair; web refuses that extraction. The Android test also constructs a second-contributor publication locally and runs the outbound canary check with normalized absence markers.

### Files and verification

The shared code is in `engine/ts/src/typed-spans.ts`, `engine/ts/src/typing.ts`, `engine/ts/src/index.ts`, `engine/kotlin/src/main/kotlin/marra/TypedSpans.kt` and `engine/kotlin/src/main/kotlin/marra/Typing.kt`. The client adapters are `android/app/src/main/kotlin/xyz/marra/ai/TeachingService.kt` and `web/src/teacher/teaching.ts`.

The 283 new entries bring `engine/vectors/P1-LIFT.json` to 366 examples. Its runners are `engine/ts/test/vectors.test.ts`, `engine/kotlin/src/test/kotlin/marra/SharedVectors.kt`, `engine/kotlin/src/test/kotlin/marra/CrossCheckCli.kt` and `engine/scripts/cross-check.mjs`. Android adapter tests are in `TeachingServiceTest.kt` and `TeachingRefusalTest.kt`. Web adapter tests are in `web/test/teacher/teaching.test.ts`.

The focused release candidate passed 1,741 TypeScript engine tests, 11,619 Kotlin shared-vector tests, 144 Android teaching, prompt and gate tests, and 134 web teaching tests. All 366 final vector return values or typed failure stages matched between the native engines. Independent review confirmed all 407 paired checks, including 41 additional probes. Both clients’ SDK-dispatch tests checked the eight prompt hashes frozen before lever 1.

The strict replay wrote `p1-lift-lever2-scalar-final-20261128.json`, SHA-256 `3EE2ACD348EE67641F8A85B0E03EBCB7FFFC86032AF6CDCCF3B2411C319510B7`. It recorded `strictPrompt=true` and `anyPromptDrift=false`. JUnit reported one failure and zero errors. The sole failure was the historical assertion `replay diverged from the 25 Nov receipt` after it wrote the scores. The receipt had no prompt digest for any of its 234 replayed dispatches, so this run could not compare historical prompt bytes. The independent Android and web SDK tests matched eight pre-lift example hashes per client.

The root independently passed all 13,141 TypeScript engine tests and 16,687 Kotlin tests. Its cross-check compared 190,751 seeded cases across 91 APIs and 2,028 compact-JSON cases with zero common-domain divergences. The six Android build and test tasks passed: 80 protocol tests, 554 production unit tests and 555 emulator unit tests passed. Each app variant skipped its one receipt-dependent replay test during the ordinary suite. The explicit receipt-backed replay then reproduced the same 56 gains and zero losses, with only the approved historical equality failure. Its SHA-256 is `CEA1D129DA325757938896EB830BA724FF240FB9D262042973683C208ECF68E7`; all case results match the builder run, and only the receipt path spelling differs.

The clean web copy also included the concurrent Hosting and audit commits through `a616af6c09229ede020673f4e2501f1788e18528`. Typechecking and all 1,385 web tests passed before the local lever 2 commit. Rebuilt artifact hashes and the final release-audit receipt are recorded after the last source changes.

The privacy-sensitive review point is the original and repaired occurrence of every arbitration-replaced private value and each Android identifier drop introduced by the whole-copy check. Both publication vetoes and the local outbound canary must still receive those values.

## Lever 3 · One fresh SDK retry

Commit `da7d73afdd056ed9106753ac9e9db81e8d1f4578` permits one fresh, device-only retry for generation-time SDK code 11. It shares the existing two-attempt limit with BUSY and timeouts. The task, release, schema and prompt stay unchanged; reading keeps one attempt. Typed source, cancellation and hard SDK failures remain final. A session that loses foreground during setup never dispatches generation.

Files: `android/app/src/main/kotlin/xyz/marra/ai/NanoTeacher.kt`, `android/app/src/test/kotlin/xyz/marra/ai/NanoTeacherTest.kt`, and `android/app/src/androidTest/kotlin/xyz/marra/p1/P1GateTest.kt`. The three-file review manifest is `9636C5A3BA12A540240EEAA3F03B9B54CBA9CFFE4636F61677E298FD52E2032B`.

`InferenceEvidence.retries` records actual repeat generation calls: zero for the first dispatch or a setup failure, one for a second dispatch in that invocation. Both device receipt paths serialize zero and sum completed-case retry evidence over the same scope as `generationCalls`. Separately recorded interrupted attempts retain their existing scope.

Independent review cleared disposal, cancellation, foreground checks, typed exception priority and receipt encoding. The focused suite passed 170 tests, including 26 SDK tests and the frozen prompt examples. The root then passed all six Android build and test tasks: 80 protocol tests, 563 production unit tests and 564 emulator unit tests passed, with one receipt-dependent skip in each app variant. The production-flavour debug app, its AndroidTest APK and the unsigned sideload release APK built. The engine and web source stayed unchanged, so the complete engine, parity and web results above still apply.

| Language | After lever 2 | After lever 3 |
| --- | ---: | ---: |
| English | 365/422 | 365/422 |
| French | 187/206 | 187/206 |
| Swahili | 97/173 | 97/173 |
| Hausa | 52/88 | 52/88 |
| Portuguese | 64/85 | 64/85 |
| Hindi | 11/86 | 11/86 |
| Indonesian | 59/84 | 59/84 |
| Arabic | 52/90 | 52/90 |

The root replay preserved every outcome, scored field and field source across all 121 cases. Its only JUnit failure was the approved historical equality assertion, with zero errors. Receipt SHA-256: `D9721A2183E39CFB6202CA84B1615727D1F204C168E3293EEB327C1550AB5770`.

Three historical code-11 rows had no recorded second answer: English `heldout:h03:5`, Swahili `heldout:h06:2` and `heldout:h06:3`. All three remain refused and receive no host credit. Their error metadata changes from SDK code 11 to an absent recorded retry; the scores do not change. Actual device recovery was unmeasured when lever 3 was committed; on the sealed device run at `96f7ef6`, none of the 8 code-11 retries recovered, and on the frozen device run none of the 3 did (see Device results). Historical prompt comparisons remain unknown; the separate SDK tests validate the eight fixed pre-lift prompt examples.

No P1 lever was reverted. The earlier unsafe lever 2 candidates were corrected before commit. English remained five fields below the 370 minimum and fifteen below the 380 target; the review required reporting the stricter result and committing the corrected implementation.

## Post-lever-3 APK artifacts (`da7d73a-dirty`)

The root rebuilt all three artifacts after the SDK commit and kept independent copies outside the repository. Each contains source marker `da7d73afdd056ed9106753ac9e9db81e8d1f4578-dirty`. The suffix records an unclean working tree; local documentation and evidence changes were present. These are debug/test and unsigned release artifacts, not a signed production distribution.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `app-production-debug.apk` | 45,623,910 | `4d1720ddfdab691b80e91e3770346d688b5de3351b7bf0b705c09ca7703efdb3` |
| `app-production-debug-androidTest.apk` | 870,645 | `235e69d35f062e3e58b9b86a853367cd9c76de19a81b1a7f4612a095c1b023dd` |
| `app-sideload-release-unsigned.apk` | 39,054,283 | `ea227f864cfbcd89ba8e23f30f5524ab3660eff91a8d5958c402960f2e28719d` |

The final static release audit and its explicit production blockers are in [RELEASE-AUDIT-REPORT.md](RELEASE-AUDIT-REPORT.md). No device P1 result is claimed for these rebuilt artifacts. The 28 Nov teaching re-run (5/6) used the production debug APK above; the device results on the clean `96f7ef6` build are at the end of this report.


## Lever 4 · Masked-number roles

Final source commit: `96f7ef68db44ca62dfcbf96339c9554189c26083`. All seven rules were committed locally in order, after their required full verification. Every accepted source snapshot completed its strict replay before 21:00 UTC on 28 November 2026.

**English: FAIL — 376/422 (89.10%), four fields below the 380 target. French: PASS on this frozen set — 187/206 (90.78%), above 186; it fails the sealed blind set (80.46%, below), so 90% is claimed for neither language.** The accepted changes add 21 correct fields, from 887 to 908 of 1,234, with zero previously correct fields lost.

### Rules and replay qualification

| Rule | Local commit | Replay finished, UTC | Behavior |
| --- | --- | --- | --- |
| N2 | `a57dc3e545b8ba34522fa40134a3de4e7a7a209b` | 19:16:58Z | A complete grouped mask wholly inside a copied free-text span ends that span, independent of its assigned role. |
| Phone | `9f55ecd80b9d81ce07b551739579bb078eee512a` | 19:48:45Z | Infer an uncued grouped phone only from a whole parenthesis immediately after the proved party; preserve cue, card-shape, boundary and independent-occurrence vetoes. |
| N1 | `e7b1c811dce2013e84b8b24b2b0ee817c296745b` | 20:37:13Z | Keep party-position masks out of account; preserve separately supported own-account occurrences, including equal printed values. |
| N3 | `8b831dc95d0489d29bf38dcd122e40eced489002` | 20:45:03Z | Allow a preceding public identifier label across ECMAScript whitespace, without borrowing a private name suffix or a competing heading. |
| N4 | `bc68091b71ea2f76726e523e667db9dfe4e6b028` | 20:48:06Z | Recognize a whole sub/sous prefix with arbitrary horizontal spacing or a hyphen, while retaining independent totals and copied names. |
| N5 | `99c1e2bc1a02d04d150745ca83a93fee07cba6c4` | 20:52:30Z | At an actual free-text cut, remove one sentence period followed by source whitespace; retain uncut punctuation, internal dots and ellipses. |
| N7 | `96f7ef68db44ca62dfcbf96339c9554189c26083` | 20:54:22Z | Both adapters omit a whole plus-prefixed numeric masked account while preserving the transaction and the complete dropped value through both vetoes and standalone canaries. |

The first six rules each change these four files:

- `engine/ts/src/typed-spans.ts`
- `engine/kotlin/src/main/kotlin/marra/TypedSpans.kt`
- `engine/vectors/P1-LIFT.json`
- `engine/kotlin/src/test/kotlin/marra/SharedVectors.kt`

N7 changes the vector and inventory files above plus these four client files; its production span-engine files retain N5’s hashes:

- `web/src/teacher/teaching.ts`
- `web/test/teacher/teaching.test.ts`
- `android/app/src/main/kotlin/xyz/marra/ai/TeachingService.kt`
- `android/app/src/test/kotlin/xyz/marra/ai/TeachingServiceTest.kt`

N1 uses occurrence positions rather than a digit-led-mask shortcut. An omitted intervening name can establish a transfer route only as one capitalized orthographic token; an independently copied complete multiword name keeps its existing support. Copied-name exceptions across a period require a proved party lead and a bounded abbreviation or dotted initialism. Unrelated existing account candidates survive; withdrawing a party claim cannot create a new account from a memo.

### Replay results for every rule

| Language | Before N2 | After N2 | After Phone | After N1 | After N3 | After N4 | After N5 | After N7 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| English | 365/422 | 370/422 | 376/422 | 376/422 | 376/422 | 376/422 | 376/422 | 376/422 |
| French | 187/206 | 187/206 | 187/206 | 187/206 | 187/206 | 187/206 | 187/206 | 187/206 |
| Swahili | 97/173 | 99/173 | 101/173 | 101/173 | 101/173 | 101/173 | 101/173 | 101/173 |
| Hausa | 52/88 | 52/88 | 52/88 | 52/88 | 52/88 | 52/88 | 52/88 | 52/88 |
| Portuguese | 64/85 | 64/85 | 64/85 | 64/85 | 64/85 | 64/85 | 64/85 | 64/85 |
| Hindi | 11/86 | 11/86 | 11/86 | 11/86 | 11/86 | 11/86 | 11/86 | 11/86 |
| Indonesian | 59/84 | 62/84 | 65/84 | 65/84 | 65/84 | 65/84 | 65/84 | 65/84 |
| Arabic | 52/90 | 52/90 | 52/90 | 52/90 | 52/90 | 52/90 | 52/90 | 52/90 |

N2 gains ten `counterparty` fields: `heldout:h02:{1,4,5,6,8}`, `heldout:h07:{2,8}` and `heldout:h11:{1,3,6}`. Phone gains the `phone` field in those same ten cases and `direction` in `heldout:h02:6`. Every other rule has zero gained and zero lost fields versus its accepted predecessor. All seven accepted deltas have zero field losses, incorrect-field changes or error changes. N1 therefore needs no exception for withdrawing a formerly correct account. The six genuine accounts lost by an early uncommitted candidate were restored before acceptance.

The baseline replay SHA-256 is `CD8B2DF3C8F78678E794EBE8821B90878652A86CD9431BE7BE4B514F818C1A33`; N2 is `1C2325C59DC0ACED85E59EAB95A75EB68B03DA287B139776E112D7CE203CE471`. Phone and every later accepted replay are byte-identical, SHA-256 `0C3603E191FFAF738C0DF0F0E6EBDF6826D2610D2C3BF4433C3CA11CEB0556AF`.

The strict replays used the unchanged canonical harness in an isolated copy. The harness owner’s concurrent override additions in the main tree were preserved; the actual-workspace N2 compatibility run returned the same JSON bytes as canonical N2. Each explicit replay had one test, one approved historical receipt-equality failure and zero errors. Historical prompt hashes remain absent for 234 dispatch comparisons; separate Android and web SDK tests verify the eight frozen pre-lift prompt examples per client. No prompt instruction or schema text changed.

### Shared-vector changes and reverts

- The original Dori vector expected `counterparty: "Dori (*** ** **94)"`, `phone: null`, `account: null`. N2 narrows the name to `Dori`; Phone intentionally sets `phone: "*** ** **94"`, with account still null. Its new name is `a whole parenthesized grouped mask after the copied counterparty supplies its phone`. A separate unparenthesized Dori control still has no inferred phone; copied four-wide card masks have red-first negative coverage.
- N3 renames `a line break breaks the immediately preceding reference cue` to `a line break retains the immediately preceding reference cue`: `Ref:\n****1234` no longer becomes account. It likewise renames the phone-cue case from `breaks` to `retains`: `Phone:\n****4837` now gives the complete phone and no account. These are shared regression expectations; the frozen P1 truth labels and scorer were not edited.
- Shared P1 case counts are 366 before Lever 4, then 369, 453, 598, 623, 633, 643 and 645 after the seven rules. Adapter red tests cover N7’s raw-null and raw-exact paths, original and repaired extractions, both veto inputs and standalone canaries.
- No committed rule was reverted. Rejected uncommitted candidates were corrected before their acceptance; no failing candidate is counted as a released rule.
- N6 is report-only and unchanged: `action` remains in `fieldLabel` and `statusLabel`; `postedRetry` retains its narrower `retried and …` and `second attempt …` forms.

### Full verification before each local commit

| Rule | TypeScript passed | Kotlin passed | Protocol passed | Production passed | Emulator passed | Clean web passed | Working web passed / expected failures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| N2 | 13,144 | 16,690 | 80 | 565 | 566 | 1,389 | 1,365 / 24 |
| Phone | 13,228 | 16,774 | 80 | 565 | 566 | 1,389 | 1,365 / 24 |
| N1 | 13,373 | 16,919 | 80 | 565 | 566 | 1,389 | 1,365 / 24 |
| N3 | 13,398 | 16,944 | 80 | 565 | 566 | 1,389 | 1,365 / 24 |
| N4 | 13,408 | 16,954 | 80 | 565 | 566 | 1,389 | 1,365 / 24 |
| N5 | 13,418 | 16,964 | 80 | 565 | 566 | 1,389 | 1,365 / 24 |
| N7 | 13,420 | 16,966 | 80 | 566 | 567 | 1,395 | 1,371 / 24 |

All engine suites had zero skips. Each ordinary Android app suite skipped its one receipt-dependent replay; the explicit strict replay was run separately. Every rule passed all six requested Android test/build tasks. `TeachingGateTest`, `TeachingGateDiagnosticsTest`, `TypingFix*` and the frozen SDK prompt tests were included. The final Android teaching-service class passed all 48 tests; the final web teaching class passed all 140.

Every rule’s global cross-check compared 190,751 seeded calls across 91 APIs plus 2,028 compact-JSON cases with zero common-domain divergences. Its separately reported one pre-existing owner-ratified Q5 difference and one TS-only payload rejection remain explicit. Cross-check outputs were generated only in the isolated verification copy. Both web typechecks passed before every commit. The working copy’s 24 expected failures were confined to `test/data/firebase-dev.test.ts` and `test/data/security-config.test.ts`; the local configuration file was not opened. Each clean web copy passed in full.

### Clean final-commit APKs

A fresh detached worktree at `96f7ef68db44ca62dfcbf96339c9554189c26083` built all three APKs with strict dependency verification and offline dependencies. Git status was clean before and after the build. The generated app and test BuildConfigs and all three APK DEX payloads contain exactly `96f7ef68db44ca62dfcbf96339c9554189c26083`, without a `-dirty` suffix. The APK archives passed integrity checks; the sideload release was separately verified as unsigned.

These three APKs were built with the repository's placeholder Firebase configuration, so they were not used for device gates. The device gate APKs below were rebuilt from a clean detached worktree at the same commit with the project's Firebase registration.

The report append is intentionally outside the final source commit so that its artifact hashes do not create a new source marker. Prior report sections and audit receipts remain historical evidence. This section adds no device or live-release claim; the device results follow.

**Hardest privacy review:** every original or repaired surface that a rule replaces or drops—including a whole plus mask inferred by code—must reach both publication vetoes and the standalone disclosure canary on Android and web. Teaching remains device-only; OTP refusal, literal-copy helpers and the publication guards retain their existing contracts.

## Device results at `96f7ef6` (Pixel, 28 to 29 Nov 2026)

Clean detached worktree at `96f7ef68db44ca62dfcbf96339c9554189c26083`, git status clean, strict dependency verification, offline. Production debug APK SHA-256 `b6081309ab913ab2290b6d34b21a557a92826f990b688a8986bc51088dc82dda`, androidTest APK `ff04d93293cba89ee95d56e3e0f545fd75362988b427e8745d9b9aa3e7fef034`.

| Run | UTC | Result | Receipt SHA-256 |
| --- | --- | --- | --- |
| Sealed set, 65 cases | 28 Nov 22:34:20 to 22:48:58 | English 287/354 (81.07%) FAIL; French 140/174 (80.46%) FAIL. 125 SDK calls: 109 `ON_DEVICE`, 16 code 11 (unresolved source); all 8 retries failed | `b4ac7b1c45464496e531a5f0ee091c4fedccf96d0ada648a8025cdae60903f36` |
| Frozen set, 121 cases | 28 Nov 22:58:43 to 23:33:14 | English 376/422 (89.10%) FAIL; French 187/206 (90.78%) PASS. 252 SDK calls: 212 `ON_DEVICE`, 40 unresolved (36 BUSY, 4 code 11); 37 retries: the 34 after BUSY succeeded, the 3 after code 11 failed | `b861c4a79e24ff603ccdef4c5622a383829df0194d5c3cb4e58000bed0ea1c18` |
| Negatives, 30 cases | 28 Nov 23:33:19 to 23:40:19 | 30/30 refused at category | `c16cd62ed1063322267b4984f1f41ae972285eb0ca43518a60eeedabb98fa426` |
| Teaching gate | 28 Nov 23:50:59 to 29 Nov 00:16:54 | PASS, 5/6 (Vezqari debit failed at typing); 33 calls `ON_DEVICE`; one recorded, recovered 23-minute interruption between sets | `fff1df384882bd4c940eb7f9fdcad1aeef0a8ae73b3384da496805b3badebb72` |
| Reading gate | 29 Nov 00:52:20 to 00:56:17 | PASS, 130/130 readings, 20/20 probes, 2 BUSY probe attempts retried under the declared policy. An attempt at 00:27 stopped after 1.4 s with a background error (phone locked, no model call) and is not counted | `b18a95abe662e9d3ec356710ef4073124fdb46efc46f6ccd6e0b468327f89d6b` |

The P1 receipts record the app commit and the installed APK hash. The teaching and reading receipts record neither; their binding to these APKs is from the run record.

The frozen device scores match the strict replay at `96f7ef6` exactly.

**Sealed set.** The 65-case file was hashed before the lift (see `P1-SEALED-SET.md`); all five hashes matched before use. For the run it was wrapped with `schemaVersion` and a `sources` list of those five files and hashes; the cases are byte-identical. Wrapped fixture SHA-256 `f2424bf84cb72b1252bb5be48c2bc28cc7e7b12ebf45003139d449cb19629d58`.

**Decision rule.** Agreed and written in a private run checklist before the set was opened (it is not in this repository): a lever that adds a wrong value or breaks a right one on the sealed set is reverted as a whole commit, in reverse order; 90% is claimed only where both sets reach it.

**Attribution.** The strict replay of the sealed receipt (`--rerun`, `P1_REPLAY_STRICT_PROMPT=1`, no prompt drift) was run at the commit before each lever and after it. Commits before `2cfdcde` lack the override, so the replay test and its recording helper from `c375944` were overlaid for those runs only.

| Point | Commit | English | French | Cases matching the device record |
| --- | --- | ---: | ---: | ---: |
| Before lever 1 | `0290b72` | 269/354 | 94/174 | 56/65 |
| After lever 1 | `dd3e5e9` | 286/354 | 140/174 | 64/65 |
| After lever 2 | `66bfb0c` | 287/354 | 140/174 | 65/65 |
| After lever 3 | `da7d73a` | 287/354 | 140/174 | 65/65 |
| Before lever 4 | `c375944` | 287/354 | 140/174 | 65/65 |
| After lever 4 (each of its seven rules) | `a57dc3e` … `96f7ef6` | 287/354 | 140/174 | 65/65 |

No step lost a sealed field: lever 1 gained 63 fields, lever 2 one, levers 3 and 4 none. The reports at `c375944` and every lever 4 commit are byte-identical. The same harness on the frozen receipt gives English 365 at `c375944` and 376 at `96f7ef6`, so it does see code changes. Every step replayed the same recorded calls with byte-identical prompts (an unrecorded call fails the test). The cases whose score differed from the device record (9 before lever 1, 1 before lever 2) are exactly the cases those levers improved. Under the rule, no lever is reverted.

**Claim.** The 90% line is claimed for neither language. English fails both sets. French passes the frozen set only; on the sealed set it is 80.46%.
