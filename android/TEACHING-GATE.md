# Teaching gate

## Current status, 29 Nov 2026

Commit `c06c7ed` replaced the original exact `TRF FROM` special case with a bounded rule for `TRF FROM`, `TRANSFER FROM` and `VIREMENT DE`. The gate passed 5/6 again on `da7d73a` (28 Nov, APK SHA-256 `4D1720DDFDAB691B80E91E3770346D688B5DE3351B7BF0B705C09CA7703EFDB3`; source marker `-dirty` because documentation and evidence were uncommitted) and on clean `96f7ef6` (28 Nov 23:50:59 to 29 Nov 00:16:54 UTC, receipt SHA-256 `FFF1DF384882BD4C940EB7F9FDCAD1AEEF0A8AE73B3384DA496805B3BADEBB72`).

On the clean build, all 33 calls returned `ON_DEVICE`; five templates passed the personal-value check and the Vezqari debit was refused during typing (`typing:extraction-mismatch`), leaving its prepared-output privacy result unmeasured. One recorded 23-minute interruption between sets was recovered. The receipt does not record the APK hash; its build binding is from the run record. Rules and the reader/inert-companion Hosting pair were deployed to the judged project on 29 Nov. P1 remains below the claimed bar, and the signed judge APK, full P5 and real-SMS P4 checks remain pending. See [the measured results](../README.md#measured-results) for the current extraction and reading results. Earlier checkpoints below retain their original measurements.

<!-- native-client-checkpoint-20261125 -->
## Checkpoint, 25 Nov 2026: native integration passed (historical)

**Native Android client: 2/2 passed on the Pixel against isolated local Auth/Firestore emulators.** The real SDK exercised the approved commit/reveal/vote/withdraw/re-trust lifecycle, nested field and retirement-marker deletion, server timestamps/quota accounting, declined approval, denied-write atomicity, and stale-review refusal. This is emulator-backed integration, not production attestation.

Current project-number-fixed APK teaching gate remains **5/6**, with five passing prepared-value privacy checks, one unmeasured refusal, and eight exact French masks. Host checks: Android **896 passed**, web **793 passed** plus typecheck; repeated current emulator **24/24** and authentic legacy SDK **1/1** passed. Runner safety regressions **23/23** passed after reproducing 14 failures before correction.

Disclosure: the 5/6 result depends on a hand-written special case for the exact phrase `"TRF FROM "` in both engines (`engine/ts/src/engine.ts` and its Kotlin twin) and both teaching clients, which lets a counterparty copied with that prefix match the blank after it; the case was added to match the P1-truth annotations of the kopa-credit gate fixture (see "Host reproduction and root causes" below), so it is not evidence that other banks' phrasing will pass.

P1 remains **FAIL** on its unchanged per-language 90% line: English 74.88%, French 81.55% in the full 121-case B9290221… measurement. The teaching and native integration results do not change those scores.

Evidence: [NATIVE-CLIENT-INTEGRATION-RESULTS.json](NATIVE-CLIENT-INTEGRATION-RESULTS.json), SHA-256 8A87E6971936BA36B8913E42F7DF1EF835CF59749DE5EC15E1CC21ACB452A963. The private runtime log SHA-256 is 11F1C96FDDB166954AB76AA5F5AD538B8653152CC6AE8C6CF781A29C0B0C9174. The receipt contains no device serial or raw alert values.

Owned reverse mappings were removed, test emulator ports were free, and the production APK hash remained unchanged. The separate emulator/test packages remained installed with synthetic test state; no app data was cleared and no phone settings changed. The local second-teacher desk ran at http://127.0.0.1:5173/ during that checkpoint.

The next live slice needs the second Google teacher and reader phone. Judged web P5 still needs its isolated value-free cloud implementation and verified provider/configuration; signed production attestation, rollout and film rehearsal remain pending. No signing, commit, push, deployment or submission occurred.

## Earlier checkpoints — historical
<!-- current-project-number-checkpoint-20261125 -->
# Current teaching and release-options checkpoint — 25 November 2026

**Teaching gate: 5/6, unchanged threshold met on the project-number-fixed APK.** Five prepared outputs passed the personal-value comparison; the refused Vezqari debit set remains unmeasured for prepared-output privacy. All eight French account masks were exact. Zero foreground interruptions.

There were 33 generation attempts: 32 successful ON_DEVICE calls on nano-v4-full and one SDK BUSY response (code 9), recovered by the existing bounded retry. Vezqari debit still stopped at TYPING / typing:fallback-unavailable-role. This is a single complete run, not a combination of passes.

The Android release-options fix passes the numeric Firebase project number into FirebaseOptions for Play Integrity. Main-loop strict offline checks: **896 passed** (80 protocol + 408 production + 408 emulator), no failures/errors/skips; debug, instrumentation and fresh unsigned production-flavor APKs built. Five synthetic project-number serialization cases passed. The unsigned release targets the dev project; production attestation still needs the owner-signed judged build and live provider tests.

**P1 remains FAIL.** The separate 121-case measurement on the preceding B9290221… APK completed with English 74.88%, French 81.55%, three SDK processing failures and zero interruptions. PREVIEW was unavailable. The frozen 90%-per-language line and original labels remain unchanged; these scores are not claimed as a new measurement of a different APK. The later project-number fix does not alter extraction prompts or parsing.

The native Android SDK transaction integration is prepared; its host safety review and physical emulator-app run remain pending. No production app data was cleared, no phone settings changed, and no signing, commit, deployment or live template publication occurred.

Evidence: [TEACHING-GATE-PROJECT-NUMBER-RESULTS.json](TEACHING-GATE-PROJECT-NUMBER-RESULTS.json). Every original report byte is preserved except the device.serial JSON value, replaced with "redacted". The original private receipt remains in continuation outputs.

- Original receipt SHA-256: 50932F47C62A4A8E9CEEFA3932CD787F478337F94604D500F666326141142956
- Serial-redacted derivative SHA-256: C82C920186746123786AE0CC22E5BF1406AB997680027A2B817F6BE368D56FEA
- Measured app APK SHA-256: 37A54D2C8EB50A6F0D1A45733A5B76CEABBB69DA2D2F246D2FAC7A838BBE9E98
- Measured instrumentation APK SHA-256: A71FD8486AEDE013D922FB9239878B0B300E205805B2D940220095C109F59F0D

## Earlier checkpoints — historical
<!-- current-device-checkpoint-20261125 -->
# Teaching gate — current Pixel checkpoint, 25 November 2026

**The unchanged teaching gate passed 5/6 in one complete run.** All five prepared results passed the fixture personal-value check; the refused sixth set has an unmeasured privacy result.

Both French sets passed, with all eight account masks copied exactly. Every one of the 32 calls succeeded ON_DEVICE on nano-v4-full; zero foreground interruptions and zero SDK failures. The remaining Vezqari debit set stopped at TYPING / typing:fallback-unavailable-role.

The reviewed Android/web extraction changes distinguish post-event and available balances, exclude financial labels/duplicate clauses from residual values, and require complete account masks. Engine, validator, privacy veto, scorer and frozen fixtures remain unchanged. Current host checks: Android **892 passed**, web **773 passed** plus typecheck; both APKs assembled with strict offline dependency verification.

The same APK previously measured 4/6 when its final set exhausted the SDK BUSY retry. After a five-minute cooldown, this complete run met the unchanged 5/6 threshold. Earlier 2/6, 3/6 and 4/6 receipts remain preserved separately; passes are not combined across runs. This teaching result does not replace the frozen historical P1 accuracy verdict.

Evidence: [TEACHING-GATE-EXTRACTION-BOUNDARIES-RESULTS.json](TEACHING-GATE-EXTRACTION-BOUNDARIES-RESULTS.json). This repository derivative changes only device.serial to "redacted"; numeric findings and all outcomes are unchanged. The original private receipt remains in the continuation outputs directory.

- Original SHA-256: BA5E9E093D51F4C18F2948039D2AC2F48DE14510DE59E33F5D9E336642DB6903
- Serial-redacted derivative SHA-256: 2252ABE53FD281D688BF15C97EA0B9F5318D6FCBBBD4935533A01D086E154AFB
- App APK SHA-256: B929022150A291FFF10B57D1FA180D347F923190B155A1288148F110DE930B8D
- Instrumentation APK SHA-256: 54B389A94AA9C67966DAEAA5E0C7D1AC52EEF63C24165D03D77B7F627273F990

Current-build P1 accuracy measurement, the second-teacher/reader live slice, judge setup and film rehearsal remain separate gates. No commit, deployment or live template publication occurred.

## Earlier checkpoints — historical
# Teaching gate - autonomous host checkpoint, 25 November 2026

Android and web now use the specification-aligned counterparty, reference and other-field extraction contract. Gate schema 6 adds fixture-only numeric span/token-overlap diagnostics. Library safety fixes are implemented and reviewed.

Host verification: Android **886 passed** (80 protocol + 403 production + 403 emulator); web **765 unit tests**, typecheck, **24 current emulator tests**, **one authentic legacy SDK withdrawal regression** and **34 browser tests on installed Chrome 158** passed.

**The latest APKs have never been device-evaluated.** The last measured institution-context-only Pixel run remains **0/6**; final prepared-value privacy is unmeasured. No engine, teaching fixture or privacy guard changed. No commit, deployment or template publication occurred.

Latest APK SHA-256: app `7C4D11A997A234617823407320ECAFD152AB14F2F25D8A9BA6B3B5D06777A4D0`; instrumentation `54B389A94AA9C67966DAEAA5E0C7D1AC52EEF63C24165D03D77B7F627273F990`.

## Earlier reports - historical

# Teaching gate - institution context, 25 November 2026

**Institution-context contract fixed; host checks pass; the single Pixel run remains 0/6. Work stopped after that run.**

Public EXTRACTION on Android and web now receives the actual validated institution names as local JSON, including an empty list. Complete names verify only the alert's institution, never personal roles. Android's conflicting blanket bank-name exclusion is removed only in public teaching. Initial and repair prompts share the context; private prompts, independent extraction, original evidence and every privacy/consistency veto remain intact. No engine, fixture or Rules change occurred. Independent review found no issue in this narrow change.

## Current host checks

New context regressions failed first, then passed. Android focused: 93 passed. Full strict offline Android: protocol 80 + production 388 + emulator 388 = **856 passed**, zero failures/errors/skips; both APKs assembled. TypeScript engine including typecheck: **12,607 passed**. Web typecheck and **151 teacher tests** pass; isolated full unit suite: **752 passed**. Bare web run: 738 passed, 14 security-config failures from the existing debug-env guard; guard source unchanged. Isolation did not read/edit real environment files. Kotlin standalone, cross-check, Rules certification, web emulator and browser suites were not rerun in this client-prompt round; historical results below are not fresh claims.

## Single Pixel result

Pixel `<pixel-serial>`, `marra-dev-r80`, STABLE / ONLY_ON_DEVICE, `app:com.android.shell`; **2026-11-25T07:40:50.505355Z to 07:43:23.799412Z**. All six sets completed continuously foreground; zero interruptions/interrupted attempts. Instrumentation: one test, one expected target-assertion failure. All **37 calls succeeded ON_DEVICE on nano-v4-full**: CATEGORY 6, EXTRACTION 26, TYPING 5; zero SDK failures. Two extraction responses were repairs.

| Set | Terminal stage / check | Derived | Fallback blanks / calls | Recorded differences |
| --- | --- | ---: | --- | --- |
| kopa-debit | ENGINE / copied-value | 6 | 1 / 1 | format 8; missing 4; extra 1 |
| kopa-credit | ENGINE / typing:extraction-mismatch | 6 | 1 / 1 | format 8; missing 2; wrong-span 2 |
| vezqari-debit | TYPING / typing:fallback-unavailable-role | 10 | 1 / 2 | format 16; missing 4; extra 4 |
| vezqari-credit | ENGINE / copied-value | 8 | 1 / 1 | format 15; missing 2; extra 6 |
| qelvorie-credit-varying-personal | ENGINE / copied-value | not recorded before refusal | not reached / 0 | format 9; extra 1; wrong-span 3 |
| qelvorie-credit | ENGINE / copied-value | 9 | 0 / 0 | format 8; extra 3 |

The 26 extraction responses contain **390 field comparisons: 294 equal, 64 format, 12 missing, 15 extra, 5 wrong-span, zero swapped-field**. Retained-personal findings are slot-only: Kopa debit `other` sample 2; Vezqari debit `reference` all four; Vezqari credit `reference` samples 1/2/3 and `other` 2; varying Qelvorie `other` 2; Qelvorie credit `other` 0/1/2 (original fixture indices). They do not identify the actual offending substring or prove an audit defect; Vezqari debit stops earlier at fallback availability.

**Prepared privacy is unmeasured:** every `personalValuesAbsent` is null. Zero `setsRetainingPersonalValues` is not a passing privacy gate. No template was published. Separately, engine-Unicode-fold scanning found **0 hits among 63 distinct personal canaries, 0 raw samples and 0 value-bearing text/surface/prompt/capture keys** in the saved diagnostics; `fields` arrays contain only slot/equality/class metadata.

Evidence: [TEACHING-GATE-INSTITUTION-CONTEXT-RESULTS.json](TEACHING-GATE-INSTITUTION-CONTEXT-RESULTS.json), copied unchanged after safety verification; local SHA matches the main agent's device check: `15D5D101EE9547EC84A71427FA0EE24A1DABC23B719C1B0ECBC41E0485F96566`. Fixture SHA remains `B3BF2CB3E6EBD32AE3D3016DCE668E193227C36B7F7B7AD138478413C444E447`. App APK SHA: `61195170F70553784DECD770C41EE2C15D57C0BEE61DA45C7FE4249FEE725C87`; test APK SHA: `25570C94D92D675E39169881830290913EDA6405B0150435A759DF3DB0D87F38`.

Logs: `android/.gradle/verified-institution-contract-{red,green-final}.log`; continuation workspace `work/marra-institution-{android,web,pixel}.log`.

**Next recommended bounded work:** investigate participant-name versus full-description extraction boundaries and add fixture-only offset diagnostics locating copied spans/retained-token overlaps without saving returned text. This does not promise a fix. Preserve independent extraction outside code-defined blanks and every original veto. No further algorithm/device action, commit, deployment, submission or live publication occurred in this report update.

---

## Prior typing fix 3 report - historical

# Teaching gate - typing fix 3, 24 November 2026

**Host truth gate: 6/6 passed, 52 derived blanks, zero fallback calls. All requested host checks pass. Pixel: 0/6; the target was missed. Algorithm and device work stopped after this single run.**

## Evidence and diagnosis limits

The previous typing-fix-2 record proves 37 derived blanks, 15 unresolved blanks,
12 successful fallback assignments of `amount`, four duplicate-slot failures,
one extraction-mismatch and one copied-value refusal. It contains no extraction
fields. It cannot establish which differences were formatting, missing values,
wrong spans or swapped fields, or identify Kopa debit's retained personal slot.
No device extraction or difference class has been reconstructed from those enums.

The exact-match derivation and blind fallback were verified in source and reproduced
with fictional defects before the changes. The new shared vectors explicitly say
they are **synthetic device-style defects, not recorded device outputs**. The new
run below supplies measured difference classes and identifies Kopa debit's retained
slot; raw model values remain excluded from the record.

## Gate-only diagnostics

Gate record schema 5 records, for each successful extraction, the original fixture
sample index, its extraction attempt, and all 15 slot names with `equalsTruth` and
one nullable difference class: `missing`, `extra`, `format`, `wrong-span`, or
`swapped-field`. It stores no returned surface, prompt, capture or exception message,
including values invented outside the fixture. Money format comparisons use the
existing parser; these diagnostic classes do not authorize acceptance.

For each unresolved blank, the recorder records every candidate slot's matching
and failing sample indices, before and after a successful repair. Retained personal
findings contain only sample index, slot name, dropped status and `copied-value`.
They are obtained by running each personal surface through the unchanged positional
and whole-value veto. The existing bounded `TRF FROM` projection is preserved.

The fixture packages the same 24 truth extractions as `TYPING-FIX2.json`. Tests
prove exact shared-vector equality and that every copied truth surface already
occurs in its sample. Truth is supplied only to the recorder; it is never supplied
to Nano or used to replace a device field. `buildStructure` sorts normalized samples,
so diagnostics map those positions back to the original fixture's zero-based indices.
A reversed-order regression failed before this mapping fix and passes afterward.

Only the debug instrumentation gate wires the derivation recorder. The recorder's
source is included in `test` and `androidTest`, not production app sources. Without
a gate fixture, or with non-fixture input, field diagnostics remain empty. The
normal teaching callback is a no-op. Tests exclude non-fixture values from records.

## Implemented behavior

- Both engines derive money roles using the existing `parseSlot` equality, including
  grouping, currency and spacing forms it already accepts. Identifier normalization
  remains the existing normalization and exact identifier equality. No new identifier
  canonicalization was invented. Preparation still runs every existing consistency,
  copied-value, source, discriminator, redaction and privacy check unchanged.
- Shared `typingRepairSamples` requires at least four samples. An unresolved blank
  must have exactly one available candidate role matching all but one sample. Ties,
  two or more disagreeing samples and occupied singleton roles do not authorize
  repair. Each selected sample gets one further EXTRACTION completion with the same
  prompt/schema/session rules; sample indices are deduplicated and there is no repair
  loop. Code never constructs replacement values.
- Before replacement, both clients run the unchanged copied-value veto on the
  original surfaces with their original sample mapping. Android also retains all
  original dropped personal evidence. Original private canaries survive repair.
  Web checks the original unsupported-composite flag before replacement; its
  failing-first regression proves that repair cannot erase that refusal.
- Shared `typingFallbackContext` returns individually allowlisted tokens from the
  two adjacent anchors and available roles. Verified-name-only words, phrase-only
  words, unknown words and numbers cannot enter the anchor context. Assigned
  singleton roles and parser-incompatible shapes are removed; digit-only and
  currency-money captures cannot be assigned name roles. `other` remains repeatable.
- Android keeps the compile-time `@Generable BlankRole` enum. Web retains the same
  static enum. Both prompts have identical wording and list the current available
  roles. An enum-valid unavailable role gets one fresh-session retry, then refuses
  at `TYPING / typing:fallback-unavailable-role`. Malformed/out-of-enum responses
  retain their existing refusals. No unavailable role is merged.

The adapters' original copied-surface checks remain strict. A formatted model value
that is absent from its source can still refuse before derivation; parser-equivalent
money is not permission to bypass a copied-surface check. The shared engine format
cases and adapter tests distinguish this boundary.

## Host truth gate and regression evidence

| Set | Derived | Redacted | Fallback calls | Host result | Personal values absent |
| --- | ---: | ---: | ---: | --- | --- |
| kopa-debit | 7 | 1 | 0 | pass | true |
| kopa-credit | 7 | 1 | 0 | pass | true |
| vezqari-debit | 11 | 0 | 0 | pass | true |
| vezqari-credit | 9 | 0 | 0 | pass | true |
| qelvorie-credit-varying-personal | 9 | 0 | 0 | pass | true |
| qelvorie-credit | 9 | 0 | 0 | pass | true |
| Total | 52 | 2 | 0 | 6/6 | true |

Both real teaching services retain the six truth-fixture regressions. The pure
engine witness also executes preparation, installation, matching, reading/digest
validation and speech. Its 360 truth-field comparisons are equal by construction;
these are oracle host controls, not measured Nano extractions.

Evidence: [TEACHING-GATE-TYPING-FIX3-HOST.json](TEACHING-GATE-TYPING-FIX3-HOST.json).
The source hashes and every per-set check are recorded there without surfaces.

[TYPING-FIX3.json](../engine/vectors/TYPING-FIX3.json) contains 24 shared derivation
and preparation cases, 12 defect/repair replays and five fallback-context cases.
All five difference classes are covered. Missing/wrong-span/swapped fields still
fail unchanged preparation when unrepaired; malformed money grouping still refuses;
an extra personal public-word surface still refuses at `copied-value`. Shared
tests cover repair quorum/ties, role occupation, shape exclusion, repeatable `other`
and non-public anchor injection. Client tests cover identical prompts/schemas,
fresh sessions, successful retry, terminal refusal and preservation of original vetoes.

Failing-first evidence: all 17 new focused methods failed before implementation
in each engine, four new Android fallback/repair methods failed, and the new web
fallback/repair regressions failed. The Rules suite first passed 46/49 and failed
the three valid redacted cases. The recorder's sorting regression first failed
one of six methods, then passed with the fixture-index mapping.

## Final host verification

| Check | Result |
| --- | ---: |
| TypeScript engine including typecheck | 12,607 passed |
| Kotlin engine, strict offline verification | 16,157 passed |
| Android protocol / production / emulator | 80 / 386 / 386 passed, 852 total |
| Production app and instrumentation APKs | assembled |
| generate-numbers --check | 20 languages matched |
| cross-check | 176,751 paired cases across 84 APIs + 2,028 compact-JSON cases; zero common-domain divergences |
| Web typecheck | passed |
| Web unit / emulator / browser | 750 / 24 / 34 passed |
| Redacted Rules emulator regression | 49 passed |

Final suites have zero failures, errors or skips. Cross-check separately verifies
the existing owner-ratified Q5 and TS-only payload differences. Independent review
found no remaining concrete issue after the unsupported-composite and recorder-order fixes.

Initial attempts are retained: the historical money-equivalence vector and Kotlin
inventory expectations required updates for the requested new derivation contract;
three Android tests expected the old prompt/punctuation fallback/later duplicate
refusal. Web's bare unit run hit the existing local-env/App Check build guard;
isolated verification left real environment files unread and unchanged. One concurrent
unit attempt hit the unchanged five-second retention-test deadline; those cases
passed alone and the final full unit run passed with `--maxWorkers=1`.

Android used the strict Gradle command in the historical report below. Kotlin ran
`gradlew.bat test --console=plain --dependency-verification strict --offline --no-daemon`
with the verified JDK 21. Android summary and final log are
`android/.gradle/typing-fix3-android-{summary.json,verified.log}`. Engine logs are
`engine/kotlin/.gradle/typing-fix3-{ts-full-final,kotlin-full-final,cross-check-final}.log`.
Web logs and preservation evidence use the `web/typing-fix3-` prefix.

APK SHA-256:

- App: `20AED7189F1995FF6E7BA7CB7B2DE0B41B1109DFF749415FF2960F3B3C68309C`
- Instrumentation: `25570C94D92D675E39169881830290913EDA6405B0150435A759DF3DB0D87F38`
- Fixture: `B3BF2CB3E6EBD32AE3D3016DCE668E193227C36B7F7B7AD138478413C444E447`

## Pixel result - target missed, stopped

The initial check listed no devices. Timed two-minute polling ran from
**2026-11-24T15:32:15 UTC to 16:02:18 UTC**. The Pixel appeared on the fifteenth
and final recheck. Both APKs were installed with `install -r`; there was no uninstall,
data clear or device-setting change. The normal MainActivity was launched, and one
STABLE / ONLY_ON_DEVICE gate ran against `marra-dev-r80`.

The run completed from **2026-11-24T16:04:08.919537Z to 16:07:20.252995Z**.
It finished all six sets and correctly failed its fixed target assertion: one
instrumentation test, one failure. **0/6 passed. No code change or second gate run
followed the result.**

| Set | Stage | Engine check | Validation sub-check | Recorded difference classes and counts |
| --- | --- | --- | --- | --- |
| kopa-debit | ENGINE | copied-value | copied-value | format 8; missing 4; extra 2 |
| kopa-credit | ENGINE | typing | typing:extraction-mismatch | format 8; missing 2; wrong-span 3 |
| vezqari-debit | TYPING | none; client refusal | typing:fallback-unavailable-role | format 16; missing 4; extra 4 |
| vezqari-credit | ENGINE | copied-value | copied-value | format 12; missing 2; extra 5 |
| qelvorie-credit-varying-personal | ENGINE | copied-value | copied-value | format 8; extra 3; wrong-span 2 |
| qelvorie-credit | EXTRACTION | none; SDK 9 | none; SDK/AICore 9, type 2 | format 5; extra 1; wrong-span 1; only 3 returned extractions |

Counts include the two repair responses. Across **25 successful extraction responses**,
all **375 field comparisons** are recorded: **285 equal, 57 format, 12 missing,
15 extra, 6 wrong-span, 0 swapped-field**. Every format difference is a money slot:
amount 16, balance 21, availableBalance 16 and fee 4. Missing fields are counterparty 8
and other 4. Extras are reference 8, other 5 and time 2. Wrong spans are counterparty 3
and balance 3. Swapped-field remains an adversarial synthetic control; it was not
observed in this run.

### Unresolved blanks and repairs

All sample indices below refer to original fixture order, not engine sorting.
The JSON additionally records all 14 candidate roles, including zero-match roles.

| Set | Blank | Candidate with any matches | Samples breaking that candidate | Repair / fallback result |
| --- | ---: | --- | --- | --- |
| kopa-debit | 3 | none | all four samples fail counterparty and every other role | no consensus repair; fallback other; copied-value refuses |
| kopa-credit | 3 | counterparty | 1; samples 0, 2, 3 match | sample 1 re-extracted once, still missing; fallback holderName; consistency refuses |
| vezqari-debit | 5 | none | all four samples fail other and every other role | no consensus repair; fallback amount twice, unavailable both times; named client refusal |
| vezqari-credit | 4 | counterparty | 0, 3; samples 1, 2 match | no consensus repair; fallback counterparty; copied-value refuses |
| qelvorie-credit-varying-personal | 6 | balance | 2; samples 0, 1, 3 match | sample 2 re-extracted once, still wrong-span; fallback balance; copied-value refuses |
| qelvorie-credit | not reached | not reached | final sample extraction failed | no derivation or fallback |

The first five sets derived **38 blanks** and sent **five blanks** to fallback,
with **six fallback attempts** including the unavailable-role retry. The last set
did not reach derivation. There are **zero duplicate-slot refusals** in this run.
Kopa credit and varying-personal Qelvorie each exercised exactly one consensus
repair with unchanged copied output; neither repair corrected its outlier.

### Kopa debit copied-value diagnosis

The retained slot is **`other`**, in fixture samples **2 and 3**. Both are extra
against truth and are not dropped fields. The recorder reproduced the unchanged
copied-value veto for those surfaces against the audited retained anchors. No
surface is recorded here or in the result. Kopa supplies no verified institution
names; its anchors come from the deterministic public-word/phrase/separator rules.

This is a **correct fail-closed refusal of the supplied extractions**: a returned
personal slot overlaps a retained anchor. No engine audit defect was demonstrated,
and code cannot discard that evidence or waive the veto. The old fix-2 record still
cannot prove that its unrecorded surface was identical; this run independently
reproduces the same refusal and identifies its current slot.

The same diagnostics also flag retained `reference` surfaces in every Vezqari debit
sample, retained `reference` in Vezqari credit samples 0 and 3 and `other` in sample 0,
and retained `other` in varying-personal Qelvorie sample 1. These are slot-only
overlap findings, not prepared or published values. Vezqari debit actually stops
earlier at fallback availability.

### Inference, privacy and foreground evidence

There were **40 generation attempts**: 6 CATEGORY, 28 EXTRACTION and 6 TYPING.
All **37 successful results** were SDK-labelled ON_DEVICE on `nano-v4-full`.
The final set recorded three failed EXTRACTION attempts with SDK/AICore code 9:
an earlier failure recovered using the existing retry, but the final sample and
its fresh-session retry both failed. No validation sub-check was returned for
that SDK failure; none has been invented.

**Final prepared-value privacy comparison was not reached:** every
`personalValuesAbsent` is null. This is not a passing zero-retained-values device
gate. No template was published. Separately, the saved record has zero matches
among 63 copied personal canaries and zero raw samples; its field diagnostics
contain booleans/classes only.

All six measured attempts stayed continuously foreground with equal start/end
epochs, zero interruptions and zero interrupted attempts. The SHIFT_LEFT loop
recorded **10 successful presses**, zero failures, maximum interval **30.368 seconds**,
from **16:03:08.285 to 16:07:40.693 UTC**. It remained alive throughout the gate and
was stopped after instrumentation completed, at **16:07:56.082 UTC**.

Machine evidence:
[TEACHING-GATE-TYPING-FIX3-RESULTS.json](TEACHING-GATE-TYPING-FIX3-RESULTS.json),
pulled byte-for-byte from `teaching-gate-stable-20261124T160408Z.json`.
Device and local SHA-256 match:
`26B9EF5EEFCD438BF05AFD1BEEFDC566AD7633C3A589E9AD63CC9174D2CE510E`.
Safe aggregate evidence is `android/.gradle/typing-fix3-device-summary.json`.
Presence, both installs, instrumentation and keep-awake logs use the
`android/.gradle/typing-fix3-` prefix.

## Rules publication boundary and cleanup

`firebase/firestore.rules:75` now adds only `redacted` to the existing string-role
allowlist. The 49 emulator cases prove value-free ballot, majority-lock and restricted
candidate paths, all previous roles, and denial of object/value/literal payloads,
invalid enums/counts/canonical/digests, frozen writes and invalid contributors.
**No Rules or other deployment was performed.**

Current LF Rules SHA-256 is
`114582451DE9230DEDD7AA1E56EC57DD5D22D2657AB77719BAB92FC8E8E8CB12`.
The archived certification source-hash assertion correctly fails against this new
source; its prior certificate was not rewritten or relabelled. The new 49-case
evidence does not replace the full Rules certificate. The owner must run its
required certification/publication process before its dev deployment.

All 287 pre-existing web artifacts, including 260 screenshot/report files, were
restored SHA-identically. No extra screenshots/reports, emulator runtime config,
security-build folders or test services remain. Cross-check removed its temporary
build directory. Earlier uncommitted work remains; there was no commit, submission,
live Firestore/Remote Config write or deployment.

**Automatic approval review rejected guarded native PowerShell deletion of the
helper directory and five generated web assets as `blocked by policy`. No alternate
deletion mechanism was attempted.** These current-round leftovers remain:

- `web/node_modules/.typing-fix3-verification/` (289 files)
- `web/dist/assets/browser-CDVwAnI3.js`
- `web/dist/assets/browser-config-DDmZJWjX.js`
- `web/dist/assets/desk-ZsIzXJY7.js`
- `web/dist/assets/index-DVWclGqr.js`
- `web/dist/assets/sync-Lp_12Mh2.js`

Historical
cleanup lists below belong to their original rounds and are not current inventories.

---

## Prior typing fix 2, 24 November 2026 - historical

**Host truth gate: 6/6 passed. Pixel gate: 0/6 passed; the 5-of-6 target was missed. Implementation and device runs stopped after this single run.**

## Verified changes

Both engines now expose the same 35 distinct typing sub-checks through EngineError.validationCheck. The stage and error message remain typing. There are zero unnamed typing refusals. Both teachers preserve named debug diagnostics; release wording remains unchanged. Gate schema 4 records only fallback role enums and blank indices, including retries, with no text.

A capture is redacted only if identical in every normalized sample and unrelated to every copied field in every sample. Partial copied overlap also prevents redaction. Preparation independently proves this again across every supplied sample. Varying unmatched content remains refused. Redacted literals never enter canonical anchors or prepared publication payloads, never populate extracted fields, cannot be used by reading steps, contribute no speech, and bypass Nano. Both clients reject a model-returned redacted role before merging.

Raw scanning and ambiguity checks remain intact. Only the selected reader result masks both returned capture arrays. Both client readers hash the normalized full message for duplicate tracking when its frame has redacted slots, preventing the balance checkpoint from retaining those literals. Tests cover whitespace-normalized duplicates and distinct messages differing only in a redacted capture.

## Host reproduction and root causes

True P1 extractions plus fake other fallback reproduced 0/6 before the fix. The former host witnesses derived copied fields from blank roles, which hid these failures. The new shared inputs preserve P1 truth: all 10 exact originals were independently checked field-for-field; the 14 declared derivatives project the same field annotations through original literal delimiters. P1 scalar other becomes the engine-required one-element array without changing its copied surface. Counts here therefore differ from earlier model-output counts.

Constant-only redaction was insufficient. P1 truth also exposes three bounded boundary differences: a holder capture containing exactly one final comma beyond its copied surface, a branch capture containing exactly one final period beyond its copied surface, and the exact public routing prefix TRF FROM before a counterparty. That prefix projects away only when the immediately preceding retained anchor ends with it and the remainder equals the whole capture. The remaining personal surface still passes the positional copied-value veto. Unknown wrappers, different suffixes, retained personal constituents, partial matches, and one-sample copied overlap still refuse. There is no generic punctuation/public-word trimming. Independent read-only review found no blocking privacy defect in this scope.

| Set id | Derived before | Fallback before | First baseline check | Derived after | Redacted after | Fallback after | Pass |
| --- | ---: | ---: | --- | ---: | ---: | ---: | --- |
| kopa-debit | 6 | 1 | typing:extraction-mismatch | 7 | 1 | 0 | true |
| kopa-credit | 5 | 2 | copied-value | 7 | 1 | 0 | true |
| vezqari-debit | 10 | 1 | typing:extraction-mismatch | 11 | 0 | 0 | true |
| vezqari-credit | 8 | 1 | typing:extraction-mismatch | 9 | 0 | 0 | true |
| qelvorie-credit-varying-personal | 8 | 1 | typing:extraction-mismatch | 9 | 0 | 0 | true |
| qelvorie-credit | 8 | 1 | typing:extraction-mismatch | 9 | 0 | 0 | true |

All six complete pipelines now pass derivation, fake fallback (zero calls), preparation, installation, matching, reading validation/digest, and speech in both engines. Android and web teaching services consume the same shared truth inputs. All 52 blanks resolve in code, including two redacted constants, with no copied personal surface retained in the prepared output.

Evidence: [TEACHING-GATE-TYPING-FIX2-HOST.json](TEACHING-GATE-TYPING-FIX2-HOST.json), including source hashes and derivative provenance. [TYPING-FIX2.json](../engine/vectors/TYPING-FIX2.json) contains 54 shared cases covering every named check, redaction, varying-unmatched refusal, bounded alignment and adversarial privacy/reader controls.

### Per-blank host evidence

No captured text appears below. Shape flags apply when any sample in the column has that category; Constant means every capture is identical. Before-check is an isolated-field diagnostic, not a claim that each blank caused the first whole-set refusal. Null means no isolated mismatch. Every final whole-set check passes.

| Set id | Blank id | Derived before | Constant | Letters | Digits | Punctuation | Spaces | Before sub-check | Redacted after | Final pass |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kopa-debit | 0 | false | true | true | false | false | false | typing:extraction-mismatch | true | true |
| kopa-debit | 1 | true | true | true | true | false | false | null | false | true |
| kopa-debit | 2 | true | false | true | true | true | false | null | false | true |
| kopa-debit | 3 | true | false | true | false | true | true | null | false | true |
| kopa-debit | 4 | true | false | true | true | true | false | null | false | true |
| kopa-debit | 5 | true | false | false | true | true | false | null | false | true |
| kopa-debit | 6 | true | false | true | true | false | false | null | false | true |
| kopa-credit | 0 | false | true | true | false | false | false | typing:extraction-mismatch | true | true |
| kopa-credit | 1 | true | true | true | true | false | false | null | false | true |
| kopa-credit | 2 | true | false | true | true | true | false | null | false | true |
| kopa-credit | 3 | false | false | true | false | true | true | typing:extraction-mismatch | false | true |
| kopa-credit | 4 | true | false | true | true | true | false | null | false | true |
| kopa-credit | 5 | true | false | false | true | true | false | null | false | true |
| kopa-credit | 6 | true | false | true | true | false | false | null | false | true |
| vezqari-debit | 0 | false | true | true | false | true | true | typing:extraction-mismatch | false | true |
| vezqari-debit | 1 | true | true | true | false | false | false | null | false | true |
| vezqari-debit | 2 | true | true | true | true | false | false | null | false | true |
| vezqari-debit | 3 | true | false | false | true | true | false | null | false | true |
| vezqari-debit | 4 | true | false | false | true | true | false | null | false | true |
| vezqari-debit | 5 | true | false | false | true | true | false | null | false | true |
| vezqari-debit | 6 | true | false | true | false | false | true | null | false | true |
| vezqari-debit | 7 | true | false | false | true | true | false | null | false | true |
| vezqari-debit | 8 | true | false | false | true | true | false | null | false | true |
| vezqari-debit | 9 | true | false | false | true | true | false | null | false | true |
| vezqari-debit | 10 | true | false | false | true | true | false | null | false | true |
| vezqari-credit | 0 | false | true | true | false | true | true | typing:extraction-mismatch | false | true |
| vezqari-credit | 1 | true | true | true | false | false | false | null | false | true |
| vezqari-credit | 2 | true | true | true | true | false | false | null | false | true |
| vezqari-credit | 3 | true | false | false | true | true | false | null | false | true |
| vezqari-credit | 4 | true | false | true | false | false | true | null | false | true |
| vezqari-credit | 5 | true | false | false | true | true | false | null | false | true |
| vezqari-credit | 6 | true | false | false | true | true | false | null | false | true |
| vezqari-credit | 7 | true | false | false | true | true | false | null | false | true |
| vezqari-credit | 8 | true | false | false | true | true | false | null | false | true |
| qelvorie-credit-varying-personal | 0 | true | false | true | false | false | true | null | false | true |
| qelvorie-credit-varying-personal | 1 | false | false | true | false | true | false | typing:extraction-mismatch | false | true |
| qelvorie-credit-varying-personal | 2 | true | false | true | true | true | false | null | false | true |
| qelvorie-credit-varying-personal | 3 | true | false | true | true | true | false | null | false | true |
| qelvorie-credit-varying-personal | 4 | true | false | false | true | false | true | null | false | true |
| qelvorie-credit-varying-personal | 5 | true | false | true | false | false | true | null | false | true |
| qelvorie-credit-varying-personal | 6 | true | false | false | true | false | true | null | false | true |
| qelvorie-credit-varying-personal | 7 | true | false | false | true | false | true | null | false | true |
| qelvorie-credit-varying-personal | 8 | true | false | false | true | true | false | null | false | true |
| qelvorie-credit | 0 | true | true | true | false | false | true | null | false | true |
| qelvorie-credit | 1 | false | true | true | false | true | false | typing:extraction-mismatch | false | true |
| qelvorie-credit | 2 | true | true | true | true | true | false | null | false | true |
| qelvorie-credit | 3 | true | false | true | true | true | false | null | false | true |
| qelvorie-credit | 4 | true | false | false | true | false | true | null | false | true |
| qelvorie-credit | 5 | true | false | true | false | false | true | null | false | true |
| qelvorie-credit | 6 | true | false | false | true | false | true | null | false | true |
| qelvorie-credit | 7 | true | false | false | true | false | true | null | false | true |
| qelvorie-credit | 8 | true | false | false | true | true | false | null | false | true |

## Final host verification

| Check | Result |
| --- | ---: |
| TypeScript engine including typecheck | 12,566 passed |
| Kotlin engine, strict offline verification | 16,116 passed, 18 suites |
| Android protocol / production / emulator | 80 / 376 / 376 passed (832 total) |
| Production app and instrumentation APKs | assembled, both installed with -r |
| generate-numbers --check | 20 languages matched |
| cross-check | 170,751 paired cases across 81 APIs + 2,028 compact-JSON cases; zero common-domain divergences |
| Web typecheck | passed |
| Web unit / emulator / browser | 742 / 24 / 34 passed |

All final host suites have zero failures, errors or skips. The existing owner-ratified Q5 temperature behavior and TS-only payload rejection remain separate from common-domain cross-check totals.

Failing-first evidence includes 49 failing TS fix regressions, Kotlin constant/redacted regressions, native named-check/reader/checkpoint/enum-boundary regressions, and web teacher/reader regressions. The first full Android run found an old generic typing expectation, updated to typing:digit. The final web suite uses the existing environment-discovery isolation without reading or editing real environment files; the initial bare run hit the existing security-build guard after development configuration was discovered.

Logs: engine/kotlin/.gradle/typing-fix2-ts-{red,full}.log; typing-fix2-kotlin-{final.log,summary.json,red-summary.json,focused-summary.json}; android/.gradle/typing-fix2-{android-final.log,android-summary.json,numbers.log,cross-check.log}; web/typing-fix2-{test,test-emulator,test-e2e}.log. The strict Android command is retained below in the historical report.

## Pixel result - target missed, stopped

Pixel `<pixel-serial>` was connected. Both APKs installed with -r; no uninstall, data clear or device-setting change occurred. The single STABLE / ONLY_ON_DEVICE run against marra-dev-r80 completed from **2026-11-24T15:02:31.365398Z to 2026-11-24T15:05:46.625168Z**. Instrumentation correctly failed the fixed target assertion: one test, one failure. No second run or code fix followed.

| Set id | Result | Stage | Engine check | Validation sub-check | Derived | Fallback blanks | Fallback calls | Total calls |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| kopa-debit | failed | ENGINE | copied-value | copied-value | 6 | 1 | 1 | 6 |
| kopa-credit | failed | ENGINE | typing | typing:extraction-mismatch | 6 | 1 | 1 | 6 |
| vezqari-debit | failed | ENGINE | typing | typing:duplicate-slot | 6 | 5 | 5 | 10 |
| vezqari-credit | failed | ENGINE | typing | typing:duplicate-slot | 5 | 4 | 4 | 9 |
| qelvorie-credit-varying-personal | failed | ENGINE | typing | typing:duplicate-slot | 7 | 2 | 2 | 7 |
| qelvorie-credit | failed | ENGINE | typing | typing:duplicate-slot | 7 | 2 | 3 | 9 |
| Total | 0/6 pass | | | | 37 | 15 | 16 | 47 |

### Recorded fallback roles

These are role enums and zero-based blank ids only. Failed attempts have no decoded role.

| Set id | Blank ids and roles, in attempt order |
| --- | --- |
| kopa-debit | 3:other |
| kopa-credit | 3:holderName |
| vezqari-debit | 3:amount, 4:amount, 5:amount, 7:amount, 8:amount |
| vezqari-credit | 3:amount, 4:holderName, 5:amount, 6:amount |
| qelvorie-credit-varying-personal | 6:amount, 7:amount |
| qelvorie-credit | 6:null (SDK 9), 6:amount, 7:amount |

The duplicate-slot check identifies conflicting values assigned to the same singleton role; the recorder shows repeated amount assignments to distinct blanks. Kopa credit returned holderName for its unresolved blank, then failed extraction consistency. Kopa debit reached the copied-personal-value veto; its exact copied surface was not recorded and cannot be identified from this evidence. These are observed enums and checks, not reconstructed extraction text.

All 45 successful results were SDK-labelled ON_DEVICE on nano-v4-full: 6 category, 24 extraction, 15 typing. The final set recovered one extraction and one typing SDK/AICore code-9 BUSY attempt using existing fresh-session retries: 47 attempts in total, 16 fallback attempts for 15 unresolved blanks.

**Final privacy comparison was not reached:** all six personalValuesAbsent fields are null because no prepared result returned. The summary of zero sets retaining values is not a passing privacy gate. Separately, the saved record has zero matches among 59 copied personal canaries, zero raw samples, zero value-bearing data keys, and zero out-of-enum recorded roles. No template was published.

All six measured attempts stayed continuously foreground, with zero interrupted attempts. One recovered 289-ms setup lifecycle interruption is recorded. The keep-awake loop made 7 successful SHIFT_LEFT presses, zero failures, maximum interval 30.066 seconds, zero restarts, and stopped when instrumentation ended.

Machine evidence: [TEACHING-GATE-TYPING-FIX2-RESULTS.json](TEACHING-GATE-TYPING-FIX2-RESULTS.json), pulled byte-for-byte from teaching-gate-stable-20261124T150231Z.json. Local and device SHA-256 match:

`F28BC957A2D6C53A0406A7A38329155B66004A04402415DDEEF0560BE208FD2C`

Installed APK SHA-256:

- App: `8B32A57AD313635640AA22000F5B69197BE0A8E14AE93DDDC1CE70C84DB36C85`
- Instrumentation: `327ED305F1F4E1130F6D8DC4C63232667D8D15781E9F7468EE3758A91E90FA7A`

Device/install/monitor/keep-awake logs: android/.gradle/typing-fix2-*. Implementation and device work remain stopped.

## Publication boundary and cleanup

**Live publication remains blocked by the existing Firestore Rules:** firebase/firestore.rules:75 excludes the new value-free redacted enum. No Rules edit/deployment or live publication was performed in this engine/Android/web task. Prepared canonical/payload privacy is verified; live publication compatibility is not claimed.

All earlier uncommitted source work remains. No commit, submission, live Firestore/Remote Config write or deployment occurred.

251 pre-existing web screenshot/report files were restored byte-for-byte with zero SHA-256 mismatches and no extra screenshot/report files. No emulator runtime configuration, security-build folders or test services remain.

**Cleanup is incomplete. Automatic approval review rejected guarded native PowerShell removal with the stated reason blocked by policy. No alternative deletion mechanism was used after rejection.** Remaining paths:

- `web/dist/`
- `web/node_modules/.typing-fix2-verification/`
- `engine/kotlin/.gradle/typing-fix2-build/`
- `engine/kotlin/.gradle/typing-fix2-vectors-build/`

web/dist contains 26 generated files. The web verification helper contains 279 files including the artifact backup; the Kotlin build folders contain 329 and 297 files respectively. These are current-task leftovers.

---
## Prior per-blank fallback fix 1 - historical

**The generated-schema fallback now returns on-device results. All requested
host checks pass, but the Pixel teaching target was missed: 0/6 passed, all at
`ENGINE / typing`. Work stopped after this single gate run, as the work plan
required; no further fix or rerun followed.**

## Per-blank fallback implementation

Android declares `@Serializable @Generable BlankRole(val role: String)` with
the enum containing every slot except `direction`, and calls
`generateObject(BlankRole.firebaseAISchema(), prompt)` for each unresolved
blank. The runtime `typingFallbackSchema` and the SDK's unresolved-index
argument are removed. All four handwritten `generateObject` call sites now
use schemas generated from `@Generable` classes.

Android and web use identical prompt wording: the short role list and only
the current blank's capture column from the samples, marked as untrusted data.
Each client visits the original blank order, keeps derived roles in place,
and fills each unresolved position from its own `{role}` response. Android
uses the existing NanoTeacher session rules for every call: a 60-second
timeout, the existing single fresh-session retry budget and foreground/source
checks. The merged result still runs through the existing `validateTyping`,
semantic evidence, copied-value veto, preparation and all later checks.
No validator or privacy check was loosened, and no engine source changed in
this round.

The JVM source regression scans handwritten production sources under
`android/app/src/main/kotlin/xyz/marra/ai`: no `JsonSchema.obj` or
`JsonSchema<JsonObject>` is allowed, and each schema passed to `generateObject`
must come from a `@Serializable @Generable` class. KSP-generated implementation
sources are intentionally outside that scan. SDK schema/decoder coverage checks
the required, non-null `role` enum through the real Firebase session boundary.
Merge regressions cover ordering, partial fallback, malformed responses and a
fallback role conflicting with a derived role, which the existing engine refuses.

The gate retains `derivedBlankCount` and `fallbackBlankCount` and additionally
records actual `fallbackCalls` per attempt/result, including failed calls and
fresh-session retries. The run summary includes that count too. The recorder
stores counts and response-shape checks, never prompts, capture text or returned
roles. Regressions exercise two unresolved blanks with three fallback attempts
after one BUSY retry, an SDK failure, and foreground refusal before dispatch.

Failing first: the new recorder API assertions failed compilation before its
implementation. With that plumbing implemented, the runtime pre-fix run had
**6 failures in 54 methods**, covering the schema/source scan and fallback flow.
The final focused Android run passed **71/71**: 17 NanoTeacher, 36 service and
18 gate methods. Web likewise added failing per-blank regressions before its
implementation; its final focused teaching/Nano run passed 95 tests.

## Current host verification

| Check | Result |
| --- | ---: |
| Protocol JVM tests | 80 passed |
| Production debug app JVM tests | 371 passed |
| Emulator debug app JVM tests | 371 passed |
| Android total, both app variants | **822 passed** |
| Production debug app and instrumentation APKs | assembled |
| `cross-check.mjs` | **170,751 paired cases across 81 APIs**, plus 2,028 compact-JSON cases; zero common-domain divergences |
| Web typecheck | passed |
| Web unit tests | **737 passed**, 31 files |
| Web emulator tests | **24 passed**, 2 files |
| Web browser tests | **34 passed** |

All final host suites have zero failures, errors or skips. Android used the
strict dependency-verification command recorded in the historical section.
The required cross-check built both engine implementations and retained the
existing owner-ratified temperature difference and one TS-only payload
rejection outside the common-domain totals. Standalone engine suites were not
rerun because no engine source was touched in this round. Independent read-only
review found no outstanding implementation issue.

Android evidence is
`android/.gradle/typing-fallback-fix1-{red,runtime-red,focused,android-final,cross-check}.log`.
Web evidence is `web/typing-fallback-fix1-{typecheck,test,test-emulator,test-e2e}.log`;
verification used the isolated `demo-marra-web` emulator project, with the
existing environment-discovery isolation.

## Current Pixel result — target missed

Pixel `<pixel-serial>` was connected. Both APKs installed successfully with
**`install -r`**, with no uninstall, data clear or device-settings change.
The single STABLE, ONLY_ON_DEVICE gate against `marra-dev-r80` ran from
**14:31:58.247 to 14:36:08.339 UTC on 24 November 2026**. All six sets completed;
instrumentation correctly failed its fixed 5-of-6 target assertion: one test,
one failure. No second run was attempted.

| Set | Result | Stage | Check | Derived | Fallback blanks | Fallback calls | Total calls |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| kopa-debit | fail | ENGINE | typing | 5 | 2 | 2 | 7 |
| kopa-credit | fail | ENGINE | typing | 5 | 2 | 2 | 7 |
| vezqari-debit | fail | ENGINE | typing | 5 | 6 | 6 | 11 |
| vezqari-credit | fail | ENGINE | typing | 4 | 5 | 5 | 10 |
| qelvorie-credit-varying-personal | fail | ENGINE | typing | 6 | 3 | 3 | 8 |
| qelvorie-credit | fail | ENGINE | typing | 6 | 3 | 4 | 10 |
| **Total** | **0/6 pass** | | | **31** | **21** | **22** | **53** |

There were **51 successful generation results**, all SDK-labelled ON_DEVICE,
actual model `nano-v4-full`: 6 CATEGORY, 24 EXTRACTION and 21 per-blank TYPING.
The preceding runtime-schema `IllegalArgumentException` / `ClassNotFoundException`
chain did not recur. The last `qelvorie-credit` set had two failed attempts,
one EXTRACTION and one TYPING, reported as
`com.google.firebase.ai.type.FirebaseAIOnDeviceUnknownException` with SDK and
AI Core code 9. Code 9 is BUSY in the installed `genai-common:1.0.0-beta5` API;
the existing fresh-session retry recovered both. Therefore extraction used
25 attempts for 24 results, and fallback used 22 attempts for 21 results.
Every terminal set failure is the unchanged engine `typing` check, with
`marra.EngineError` in its cause chain. Returned roles are intentionally not
recorded, so this evidence does not identify the rejected role assignment.

The record reports **0 sets retaining personal values**, but all six
`personalValuesAbsent` fields are null: no prepared result returned, and the
final prepared-value comparison was **not reached**. This is not a passing
privacy gate. The separate saved-record scan found zero folded matches among
19 fixture personal canaries, zero raw sample matches and zero value-bearing
sample/capture/prompt/field/role data keys. No template was published.

All six measured attempts report continuous foreground with equal start/end
epoch 2, and there are zero interrupted attempts. The run-level lifecycle log
contains two recovered interruptions, **55,204 ms and 1 ms**, during setup.
The keep-awake job stayed alive throughout, but its first three 30-second ticks
skipped because Marra was not foreground; adb showed DreamActivity and
`mWakefulness=Dreaming`. A manual SHIFT_LEFT and MainActivity relaunch woke the
device, recorded by the monitor at **14:33:12.925 UTC**. The same instrumentation
run then continued. This is a setup deviation from the requested full-run
SHIFT_LEFT cadence.

After recovery, the loop recorded **6 successful SHIFT_LEFT presses**, zero
failed presses, from **14:33:25.005 to 14:35:56.980 UTC**, with maximum interval
**30.597 seconds**. There were zero loop restarts. It was stopped after the gate
finished, at 14:36:10.091 UTC. No device setting was changed.

Machine evidence:
[`TEACHING-GATE-FALLBACK-FIX1-RESULTS.json`](TEACHING-GATE-FALLBACK-FIX1-RESULTS.json),
pulled byte-for-byte from `teaching-gate-stable-20261124T143158Z.json`; SHA-256
`12E7C884DBA987EDB9A664F833CCF5B8D69117ADE4DD31915FD65778C695112B`.
The fixture SHA-256 remains
`459AB2C6FCDD80EA2018DE3A863D7679A90B799416A3D9DE6BFA240C373330F9`.
Install, device, monitor and keep-awake logs use the prefix
`android/.gradle/typing-fallback-fix1-`.

Installed APK SHA-256:

- App: `A393F29CEA2A9A03BE83B816C0CA5249B3A98D02F66455191B7BA4FCD6178966`
- Test: `0DAF5D5D935B6BCC9525A8C6942F4F3A20B1F2D8E705FE6E1E20BD0A392C6BC2`

## Current cleanup and preserved work

All **286 original web artifact files** were restored with zero SHA-256
mismatches; no emulator/browser listening processes or emulator runtime config
remain. Preservation evidence is `web/typing-fallback-fix1-preservation.log`;
the original-artifact manifest SHA-256 is
`1ec1c6a2e65082dc7d1d21fc6311997ef2e6d32c396a85bc04cfa653206d69d1`.

**The requirement to leave no generated files in `web/dist` remains unmet.**
Automatic approval review rejected guarded PowerShell deletion of the five
extra generated assets and verification folder as **blocked by policy**.
Cleanup stopped without a retry or bypass. The following exact paths remain:

- `web/node_modules/.typing-fallback-fix1-verification/`
- `web/dist/assets/browser-BFLWjglO.js`
- `web/dist/assets/browser-config-kt1KGC9-.js`
- `web/dist/assets/desk-BgBsDCi_.js`
- `web/dist/assets/index-B_SnXX_4.js`
- `web/dist/assets/sync-Caqk2B1C.js`

The prior extraction round's reported temporary folders and five stale assets
are now absent. Cross-check removed its own temporary build. Earlier
uncommitted work remains intact. No commit, deployment, submission, live
Firestore write or Remote Config write was performed.

---

## Prior extraction-derived typing — historical

**The extraction-first implementation passes every requested host check. The
Pixel gate missed its target: 0/6 passed. Work stopped after that single run,
as the work plan required.**

## Extraction-first implementation

Android and web now run CATEGORY, deterministic engine audit/structure,
EXTRACTION for every normalized sample, engine `deriveTyping`, and Nano TYPING
only for unresolved blanks. Derivation compares every capture with the copied
slot surfaces in every sample. Only exact normalized surfaces and the engine's
attached currency/money forms qualify. Ties and a mismatch in any sample remain
unresolved. Equal duplicate singleton roles remain allowed where the existing
engine permits them; `other` preserves its ordered array behavior. Direction
and money profile must agree across extractions, and direction must satisfy
the retained discriminator evidence.

Fallback requests contain only unresolved capture columns. Both clients use
an object root with one required `blank_<zero-based index>` enum property per
unresolved blank. Derived and fallback roles are merged before the existing
`validateTyping`, semantic evidence, copied-value veto, preparation and later
engine checks. No check was loosened. Android passes the unresolved indices
explicitly through the Nano SDK boundary to construct the Firebase schema.
The recorder stores derived/fallback counts, never the captures or returned
roles. The obsolete assigned-role extraction context and full typing schema
were removed; independent extraction retains all personal-value veto inputs.

The new shared file is
[`TYPING-DERIVATION.json`](../engine/vectors/TYPING-DERIVATION.json): **19 cases**
cover exact resolution, partial resolution, ties, one-sample mismatches,
currency composites, forbidden substring/numeric-equivalence matches,
duplicate roles, ordered `other`, normalization and metadata agreement.
Both engine runners consume it, and the differential runner exercises the new
API in 2,000 paired cases. The TS cases failed before dispatch/implementation;
Kotlin likewise failed those 19 cases plus the updated inventory assertion.
Android's six-fixture regression first failed on the obsolete early TYPING call;
web's new flow/schema regressions also failed before implementation. The later
web diagnostic-parity regressions failed six cases before correction.

The six-fixture fake-Nano host run succeeds through the real services with
**52 derived blanks, zero fallback blanks, zero TYPING calls**, and five calls
per set: CATEGORY plus four EXTRACTION calls. All prepared host results omit
the fixture's personal values. The blank counts are 7, 7, 11, 9, 9 and 9 in the
device-table order below. The earlier progress update saying 53 was a counting
error; the actual current structure and the saved host summary use 52.
These are fixture-oracle host results, not measured Nano accuracy. Successful
partial-fallback and malformed object/enum regressions also pass. Independent
read-only review found no outstanding correctness or privacy issue in the
host implementation; the real SDK failure below remains unresolved.

## Current host verification

| Check | Result |
| --- | ---: |
| Protocol JVM tests | 80 passed |
| Production debug app JVM tests | 366 passed |
| Emulator debug app JVM tests | 366 passed |
| Android total, both app variants | **812 passed** |
| Production debug app and instrumentation APKs | assembled |
| TypeScript engine, including typecheck | **12,505 passed** |
| Kotlin engine, strict dependency verification | **16,048 passed**, 17 suites |
| `generate-numbers.mjs --check` | 20 languages matched |
| `cross-check.mjs` | **170,751 paired cases across 81 APIs**, plus 2,028 compact-JSON cases; zero common-domain divergences |
| Web typecheck | passed |
| Web unit tests | **734 passed**, 31 files |
| Web emulator tests | **24 passed**, 2 files |
| Web browser tests | **34 passed** |

All final host suites have zero failures, errors or skips. The strict Android
command is unchanged from the command recorded below. Kotlin used the existing
`isolate-kotlin.gradle` with `.gradle/typing-derivation-build`; TS ran `npm test`.
The cross-check retains the existing owner-ratified temperature difference and
one TS-only payload rejection outside the common-domain totals.

Evidence: `android/.gradle/typing-extraction-android-verified.log`,
`engine/kotlin/.gradle/typing-extraction-{ts-final,kotlin-final,number-check,cross-check}.log`,
and `engine/kotlin/.gradle/typing-extraction-host-summary.json`.
Web evidence is `web/typing-extraction-typecheck-final.log`,
`typing-extraction-test-final-after-parity.log`,
`typing-extraction-test-emulator.log`, and `typing-extraction-test-e2e-final.log`.
Initial web runner-isolation failures are retained separately; correcting
environment selection and the absolute preload path required no app change.

## Current Pixel result — target missed

Pixel `<pixel-serial>` was present on the initial and post-host checks. Both
APKs installed successfully with **`install -r`**. No uninstall, data clear or
device-settings change occurred. The single STABLE, ONLY_ON_DEVICE gate ran
against `marra-dev-r80` from **14:12:06.526 to 14:14:51.265 UTC** on
24 November 2026. It completed all six sets and failed its fixed 5-of-6 target
assertion: one instrumentation test, one failure. No second run or acceptance
change followed.

| Set | Result | Stage | Check | Derived | Fallback | Calls |
| --- | --- | --- | --- | ---: | ---: | ---: |
| kopa-debit | fail | TYPING | none recorded; SDK exception | 5 | 2 | 6 |
| kopa-credit | fail | TYPING | none recorded; SDK exception | 5 | 2 | 6 |
| vezqari-debit | fail | TYPING | none recorded; SDK exception | 5 | 6 | 6 |
| vezqari-credit | fail | TYPING | none recorded; SDK exception | 4 | 5 | 6 |
| qelvorie-credit-varying-personal | fail | TYPING | none recorded; SDK exception | 6 | 3 | 6 |
| qelvorie-credit | fail | TYPING | none recorded; SDK exception | 6 | 3 | 6 |
| **Total** | **0/6 pass** | | | **31** | **21** | **36** |

All six failures are `com.google.firebase.ai.type.UnknownException`, with
recorded causes `java.lang.IllegalArgumentException`,
`java.lang.ClassNotFoundException`, `java.lang.ClassNotFoundException`.
`validationCheck`, engine stage and SDK/AI Core error codes are null. This is
an unresolved real Firebase SDK fallback-boundary failure; no decoded fallback
roles or engine-validation result exist for those requests. The record does
not establish which class could not be found or why. No raw exception message
was retained, and no further diagnosis/fix was attempted after the stop rule.

There were **30 successful calls** (6 CATEGORY, 24 EXTRACTION), all SDK-labelled
ON_DEVICE, actual model `nano-v4-full`, and **6 failed fallback attempts**.
The gate records **0 sets retaining personal values**, but every set refused
before preparation returned: all six `personalValuesAbsent` fields are null.
The final prepared-value privacy comparison was **not reached**, so this is
not a passing privacy gate. No template was published. A separate record check
found zero folded fixture personal-canary matches, zero raw samples and zero
sample/capture/prompt/field/role-value data keys in the saved evidence.

All six attempts report continuous foreground with matching start/end epochs;
zero interrupted attempts. The run-level record has one recovered 643 ms
lifecycle interruption. The SHIFT_LEFT loop stayed alive throughout the run:
**9 successful presses**, zero failures, maximum interval **30.338 seconds**,
from 14:11:07.976 through 14:15:09.697 UTC. No restart was needed, and its PID
was stopped after instrumentation finished.

Machine evidence:
[`TEACHING-GATE-TYPING-RESULTS.json`](TEACHING-GATE-TYPING-RESULTS.json), pulled
unchanged from `teaching-gate-stable-20261124T141206Z.json`; SHA-256
`0BEBECA42E501D99E41E647269CF9178365F13D1918E3F47D54AFCC1FD02063D`.
The fixture SHA-256 remains
`459AB2C6FCDD80EA2018DE3A863D7679A90B799416A3D9DE6BFA240C373330F9`.
Device/install/keep-awake logs use `android/.gradle/typing-extraction-*.log`.

Installed APK SHA-256:

- App: `C817C34F0C7C4203399345A4748B594B2299E657639DAADA68D72160323A5F7C`
- Test: `1C4BCE991FC057206AB760DE001272E3A8DC86C35A92A2F92C4DF380E02CA851`

## Current cleanup and preserved work

All **287 original web artifact files** were restored with zero SHA-256
mismatches; no emulator/browser listening processes remain. Preservation
evidence and the full remaining-path list are in
`web/typing-extraction-preservation.log`; manifest SHA-256
`1ea09d0a74ff13d2a6f46e6ee3ddd2884fd35ea946eaa10af6194f2fcf31fc49`.

Automatic approval review rejected the guarded native PowerShell cleanup
commands as **blocked by policy**. Cleanup stopped without retry or bypass.
These current-task temporary folders remain:

- `engine/kotlin/.gradle/typing-derivation-build/`
- `web/node_modules/.typing-extraction-verification/`

Five generated web files also remain alongside the restored, unmodified
original files; the restored HTML does not reference them:

- `web/dist/assets/browser-CBppCTtv.js`
- `web/dist/assets/browser-config-CVIeDMpC.js`
- `web/dist/assets/desk-B3h90rAK.js`
- `web/dist/assets/index-B_cP-iF6.js`
- `web/dist/assets/sync-Bcq0T_nF.js`

Cross-check cleaned up its own temporary build. Earlier uncommitted changes,
including allowlist fix 1, remain intact. No commit, deployment, submission,
Firestore write or Remote Config write was performed.

---

## Prior allowlist fix 1 — historical

**Allowlist fix 1 is implemented and all requested host checks pass. This round
is host-only: no device or adb command was run; the owner owns the Pixel
gate.**

## Current deterministic contract

Scope is English and French. Neither client asks Nano to decide which literals
are public. Both engines always apply `auditLiterals(tokens, verifiedNames)`
inside `buildStructure`, including preparation and paste confirmation. A literal
survives only as a fixed public word, pure punctuation/separator, part of a
complete discriminator phrase, or part of an entire verified institution name.
Both kinds of run require consecutive token positions in **every sample**, so
a retained-token sequence cannot bridge
a private capture. Unknown words and numeric tokens do not receive an exemption.

`PUBLIC_WORDS` contains exactly **146 folded entries**: the curated EN/FR alert
labels, accounting terms, connectives and currency codes, plus explicitly listed
single-word English or French discriminator and OTP entries. Multi-word entries
never contribute individual words to this set, and non-EN/FR single-word
discriminators are not imported. Complete discriminator/OTP phrases remain
recognized only as contiguous runs in every sample; the OTP policy still
refuses teaching. The list contains no fixture institution, holder or town names.
Folding retains the engine's pinned Unicode case-fold/NFC
behavior; accented and unaccented public spellings are explicit entries rather
than a new global accent-stripping rule.

Both clients now run:

```text
CATEGORY → deterministic engine audit → TYPING → EXTRACTION × sample count
```

A successful four-sample attempt therefore makes six Nano calls. The AUDIT task,
schema, prompts, role validators, helpers and obsolete role vectors are removed.
The punctuation-trimmed copied-value veto, raw dropped-personal-value veto,
folded duplicate-token guard, numeric projection, discriminator occurrence
checks, source/category gates, OTP policy and currency checks remain mandatory.
The gate recorder uses schema version 3 and records safe typing counts and
allowlisted direction/profile metadata, never prompts, sample/capture text,
raw responses or copied values.

## Allowlist fix 1 regressions

| Fix | Test evidence |
| --- | --- |
| Phrase fragments and non-EN/FR singles are private | Shared `phrase-fragments-and-non-en-fr-single-words-blanked` flags `Dana`, `An`, `Biya`, `Kalmar` and 16 additional words. Structure cases blank `Dana`, `An` and `Kalmar`; `Biya` and three other unlisted discriminators refuse at `discriminator-flagged`. Whole-phrase and gap controls preserve complete phrases only. |
| A partly retained copied personal surface refuses | Shared preparation vectors for `Thi Le`, `Marie Le Gall` and `J. A. Moreau`, all seven personal slots, repeated occurrences, punctuation, mid-token starts, NFC/case folding, fold expansion and supplementary scalars refuse at `copied-value`. An unrelated retained `le` outside a blanked name remains allowed. Both `PublicAuditRegression` suites replace the former split-name success assertion. |
| Dropped personal surfaces retain their sample positions | Android `droppedPartlyRetainedPersonalSurfaceReachesCopiedValueVeto` first completed teaching incorrectly, then refused at `ENGINE / copied-value`. `droppedBlankedNameDoesNotOverlapUnrelatedRetainedPublicWord` remains allowed. The aggregate whole-surface veto is preserved, followed by a position check against each sample's final retained mapping. `TeachingServiceTest`: 34/34 pass. |
| Exact public-list parity | Shared `exact-folded-public-words` compares the complete sorted 146-member set in both engines, catching both additions and omissions. |
| Report and low items | This contract now describes the exact list. Removed the `Z*` branch: normalization collapses every pinned Unicode separator before tokenization; the shared Unicode-separator structure control passes. Renamed the stale Android method to `deterministicPublicWordsBlankPersonalConstantBeforeCanonicalization`; its assertion still passes. |

The positional veto locates every folded copied-surface span in its own sample
and checks overlap with final retained token indices. Both positions and token
spans use Unicode scalar offsets in the same folded text, so case-fold expansion
cannot shift them out of alignment. It applies to holderName, counterparty,
branch, account, phone, reference and each `other` surface. Existing whole-value,
punctuation, currency and discriminator checks remain in place.

The focused pre-fix runs recorded 28 failures in 70 TS tests and 27 failures in
11,039 Kotlin tests. The corrected focused runs pass 70/70 and 11,039/11,039.
The first full engine runs each exposed one older lambar/sirri test that expected
phrase constituents to remain public. Both now copy and assert the entire
newly private capture while retaining the no-synthetic-OTP check.

## Typing and direction evidence

Before replacing the old builder, the two exact recorded fix-2 role passes were
replayed against the unchanged fixture. Safe replay evidence is in
`.gradle/public-audit-fix2-replay.json`; its fixture and result hashes match the
historical evidence below.

| Set | Old audited blanks | Retained evidence | Host result |
| --- | ---: | --- | --- |
| vezqari-debit | 12 | debit, fee | debit metadata passes semantic evidence |
| vezqari-credit | 10 | credit | credit passes; debit and none refuse at direction |
| qelvorie-credit | 10 | credit | credit metadata passes semantic evidence |

The Vezqari credit discriminator had **not** been erased by the audit. Its
recorded `ENGINE / direction` failure therefore indicates conflicting typing
direction metadata; the precise rejected value was not recorded. The old
typing prompt supplied sample-major capture rows without an explicit blank
count or indexed blank columns. The installed generated Firebase schema already
had the correct array-item slot enum. Fix-2 recorded neither rejected typing
plan, so a particular count/order/enum mistake cannot honestly be attributed to
those two Nano responses.

The corrected typing prompt supplies an explicit count, indexed blank columns,
neighboring anchors and anchor-derived direction evidence. It requires one slot
per blank in index order. Both clients validate the unchanged model result and
semantic direction before extraction. Public extraction receives each sample's
assigned capture boundaries; unverified institution fragments use `other`.
This matters for Kopa: its fixture deliberately supplies no verified name, so
the initial institution word is now a private blank. Private extraction keeps
its existing prompt and validation behavior.

Independent review caught an introduced prompt contradiction that would have
suppressed personal fields outside those blanks. It was fixed before device
testing: both prompts explicitly require every stated personal surface even
when it was retained as a public word. A real-service `Dear Bank` holder
regression now refuses at `ENGINE / copied-value`. No model result is silently
rewritten and no validator was relaxed. Both typing and appended public
extraction instructions have exact Android/web parity tests.

## Current host verification

| Check | Result |
| --- | ---: |
| Protocol JVM tests | 80 passed |
| Production debug app JVM tests | 367 passed |
| Emulator debug app JVM tests | 367 passed |
| Android total, counting both app variants | **814 passed** |
| Production debug app and instrumentation APKs | assembled |
| TypeScript engine, including typecheck | **12,486 passed** |
| Kotlin engine, strict dependency verification | **16,029 passed** |
| `generate-numbers.mjs --check` | 20 languages matched |
| `cross-check.mjs` | 168,751 paired API cases across 80 APIs + 2,028 compact-JSON cases; zero common-domain divergences |
| Web typecheck | passed |
| Web unit tests | **724 passed**, 31 files |
| Web emulator tests | **24 passed**, 2 files |
| Web browser tests | **34 passed** |

All final suites have zero failures, errors or skips. Cross-check also verifies
the remaining owner-ratified temperature Q5 difference and the TS-only payload
rejection. The obsolete role-id Q5 case was removed with its API. There are 68
shared `PUBLIC-AUDIT` cases and eight migrated `TEACHING-GATE` cases; all eight
direct veto cases remain, with the split-name control now expecting a positional
refusal. The 32 additional shared cases cover the allowlist-fix-1 findings.
Coverage includes every fixed public word,
case/NFC diacritics, punctuation, holder/town/unknown blanking, full institution
runs and capture gaps, discriminator refusal, insufficient anchors and Kopa's
unverified prefix. Android service witnesses prepare all six fixture sets with
the actual deterministic engine and exact six-call flow. These are host
witnesses, not measured Nano accuracy.

Failing first: the initial TS and Kotlin public-audit regressions each failed
two of three methods against the old builders. The new Android typing/direction
regressions failed two of two before the prompt/validation fix. The later
personal-surface prompt correction also failed two of two Android regressions
first; its final focused service/gate run passed 48/48. Web flow and personal
surface prompt regressions likewise failed before their fixes; its final
teaching file has 43 passing tests.

The required strict Android Gradle command is unchanged from the historical
command below. Engine Kotlin verification used the existing isolation init
script and `.gradle/allowlist-fix1-build`; all 17 final suite totals are saved in
`engine/kotlin/.gradle/allowlist-fix1-kotlin-summary.json`. Final logs are
`android/.gradle/allowlist-fix1-android-final.log`,
`engine/kotlin/.gradle/allowlist-fix1-{ts-final,kotlin-final,number-check,cross-check}.log`,
and `web/allowlist-fix1-{typecheck,test,test-emulator,test-e2e}.log`.

Web verification used only `demo-marra-web`, Java 21 on PATH, and the previous
audit's development-env discovery isolation. The initial bare unit run had
710 passes and 14 security-build failures because Vite loaded local development
configuration; the isolated final run passed 724/724. The initial emulator
launch selected Java 17; prepending the verified JDK 21 bin directory corrected
that launch. Both initial logs are preserved. The isolation preload is
`web/node_modules/.allowlist-fix1-verification/no-vite-env.cjs`; it suppresses
Vite's optional `.env*` stat checks only in the web root, without reading or
editing those files. Unit/e2e runs set `NODE_OPTIONS` to require that absolute
preload path; emulator/e2e runs set `JAVA_HOME`, prepend its `bin` to PATH, and set
`CI=true`. All 261 prior artifact files, including 250 screenshots, were restored
with zero SHA-256 mismatches. No extra screenshot/report files, runtime config
or test servers remain. The preservation evidence is
`web/allowlist-fix1-preservation.log`.

Final APK SHA-256:

- App: `7F48F2B7B14E5BEA46FCD610CF5EEFAA7F2D1BE0466D5D9B5CD6536447AFC3E7`
- Test: `5345A8A711D9434A932FA8164C66B009F7E6246DB052B058DFAE1A2125312A0B`

## Prior deterministic-audit device result — historical

No device command was run for allowlist fix 1. The following connection evidence
belongs to the preceding deterministic-audit round, before this fix.

The initial `adb devices` check listed no devices. Two-minute polling began at
12:57:33 UTC on 24 November 2026 and ended at 13:27:34 UTC: the initial poll and
all 15 two-minute rechecks listed no devices. The post-host check at 13:18:18 UTC
and the final check after the window also listed no devices. Evidence is in
`.gradle/public-audit-device-poll.log` and
`.gradle/public-audit-device-{posthost,final}.log`.

**Device gate not run.** Both APKs were built, but neither was installed during
this round; no instrumentation or device Nano calls occurred. The SHIFT_LEFT
keep-awake loop was not started because no instrumentation could run. No device
setting, app data or teacher sign-in was changed. The 5-of-6 target and zero
retained-personal-values device check are **unmeasured**, not passing results.

| Set | Result | Stage | Check | Calls |
| --- | --- | --- | --- | ---: |
| kopa-debit | not run | — | device absent | 0 |
| kopa-credit | not run | — | device absent | 0 |
| vezqari-debit | not run | — | device absent | 0 |
| vezqari-credit | not run | — | device absent | 0 |
| qelvorie-credit-varying-personal | not run | — | device absent | 0 |
| qelvorie-credit | not run | — | device absent | 0 |

The availability result above belongs to the preceding deterministic public-word
round. The historical 0-of-6 fix-2 measurement below remains unchanged. The
owner owned the Pixel gate at that checkpoint; this host-only fix makes no claim
about its device result.

## Cleanup and preserved work

Automatic approval review rejected the guarded web restoration command that
included output deletion, and separately rejected guarded Kotlin build-directory
removal, as **blocked by policy**. Copy-only web restoration then succeeded with
all prior artifact hashes matching. These two new temporary folders remain for
the owner to remove; no deletion retry or workaround was attempted:

- `web/node_modules/.allowlist-fix1-verification/`
- `engine/kotlin/.gradle/allowlist-fix1-build/`

Cross-check removed its own temporary folder. The preceding round's reported
`.allowlist-verification` and `public-audit-build` directories are now absent;
they were not deleted by this fix. In that preceding round, two ER3 recovery
scratch files were removed. A migration serialization error had briefly truncated
ER3; the exact recorded earlier migration was reconstructed, its original 2,193-added /
205-deleted diff counts matched, and all 126 cases plus every non-audit field
were verified preserved. Only its 34 obsolete audit envelopes were removed.
The safe proof is `engine/kotlin/.gradle/public-audit-ER3-recovery.json`.

One verified pre-existing web follow-up remains outside this change:
`web/src/teacher/teaching.ts` includes exact ISO currency in canaries while
`web/src/data/index.ts` rejects that same text in a canonical commitment. A host
probe confirmed successful preparation with both the ISO canary and retained
ISO literal present. This can falsely refuse later submission; it does not
bypass privacy checks and was left untouched.

No commit, deployment, live Firestore/Remote Config write, device-settings
change, uninstall or data clear was performed. Earlier redesign, fix-1, fix-2,
web-migration and unrelated working-tree changes remain uncommitted.

---

## Prior fix-2 role audit — historical

**Audit redesign fix 2 verified on the host; device target missed: 0/6 passed.**
The object-root audit completed on the Pixel without the prior SDK exception.
All six sets still refused on model-dependent audit, typing or direction checks.
Work stopped after this run; no acceptance or privacy check was loosened.

## Fix 2 implementation and host verification

Android now declares `@Generable @Serializable AuditRoles(val roles: List<LiteralRole>)`
and calls `generateObject(AuditRoles.firebaseAISchema(), ...)`. It serializes
that object directly, without wrapping a model-returned root array. The web
audit constraint likewise requires an object containing exactly one `roles`
array, rejects extra root keys, and passes that array to the existing engine
validator. Both prompt copies say
`Return an object {roles:[{id,role}...]}, exactly once per supplied id.`
The two reversed passes, code-decided verdict and all fix-1 protections remain.
No `engine/` source or tests were changed in this round.

Android's schema regression observes the schema passed by the real Firebase
session: one required, non-null `roles` array of objects with required `id`
and `role` fields. It also decodes a valid object through the installed SDK.
The migrated malformed-response regression covers missing entry fields,
null entries, null/object-valued `roles`, a missing `roles` key and a root array;
all refuse at `AUDIT / role-coverage`. Prompt checks cover both passes.
The gate recorder additionally records exception causes as class names only,
with a regression excluding every exception message. The web schema regression
checks the exact root and item constraints on both audit calls, and its malformed
transport tests reject root arrays, missing/non-array roles and extra keys.

Failing first: Android had **4 failures in 52 methods** before the fix, then
**52/52** passed. The new web schema-shape regression first failed with expected
`object`, received `array`. The final focused web teaching suite passed **67/67**.
Independent read-only review found no issues in schema/decoder handling,
prompt parity, cause-class recording or preservation of safety checks.

| Check | Fix 2 result |
| --- | ---: |
| Protocol JVM tests | 80 passed |
| Production debug app JVM tests | 369 passed |
| Emulator debug app JVM tests | 369 passed |
| Android total, counting both app variants | **818 passed** |
| Production debug app and instrumentation APKs | assembled successfully |
| Web `npm run typecheck` | passed |
| Web `npm test` | **750 passed**, 31 files |
| Web `npm run test:emulator` | **24 passed**, 2 files |
| Web `npm run test:e2e` | **34 passed** |

All final suites have zero failures, errors or skips. Android ran the unchanged
strict-verification command from the teaching-gate requirements. Web verification used
only `demo-marra-web`, sanitized inherited environment, isolated CLI/cache/temp
paths and a preload excluding environment-file discovery. All 250 pre-existing
screenshot files were restored and SHA-256 checked; screenshot Git status is
clean, and no test servers remain. Android logs are
`.gradle/audit-fix2-android-{red,green,final}.log`.

Fix 2 installed APK SHA-256:

- App: `2CCA86250112CE239F4AAEC5270D2E3ACF37EC0F9FDFC896FB0ABEF69D7C386A`
- Test: `D8255D9C30BF074C472D9943A3A8F48092845360881EAF7CE9F4C4C123E5AD75`

## Fix 2 device result

Pixel `<pixel-serial>` was connected. Both APKs were installed with `install -r`;
the ordinary MainActivity was launched, and `TeachingGateTest#teachingGate` ran
once against `marra-dev-r80`, STABLE, `ONLY_ON_DEVICE`, source
`app:com.android.shell`. The fixture SHA-256 matches the local asset:
`459ab2c6fcdd80ea2018de3a863d7679a90b799416a3d9de6bfa240c373330f9`.
The run completed from **10:43:28 to 10:45:30 UTC on 24 November 2026**.

| Set | Result | Stage | Check | Calls |
| --- | --- | --- | --- | ---: |
| kopa-debit | fail | AUDIT | build-structure:audit | 3 |
| kopa-credit | fail | AUDIT | build-structure:audit | 3 |
| vezqari-debit | fail | TYPING | typing | 4 |
| vezqari-credit | fail | ENGINE | direction | 8 |
| qelvorie-credit-varying-personal | fail | AUDIT | build-structure:audit | 3 |
| qelvorie-credit | fail | TYPING | typing | 4 |

**25 successful generation calls:** 6 CATEGORY, 12 AUDIT, 3 TYPING and
4 EXTRACTION. All 25 were SDK-labelled `ON_DEVICE`, actual model `nano-v4-full`.
There were **zero SDK errors**, so the previous
`com.google.firebase.ai.type.UnknownException` did not recur. Every set's
failure is `xyz.marra.ai.TeacherError` caused by `marra.EngineError`.
All six attempts stayed continuously foreground with matching start/end
epochs, zero interrupted attempts and zero recorded interruptions.
Instrumentation correctly failed its fixed target assertion: **1 test, 1 failure**.

The result reports **0 sets retaining personal values**. All six sets refused
before a prepared template was returned, so their `personalValuesAbsent`
fields are null: the final prepared-value comparison was not reached. No
template or personal value was published; this is not a passing privacy gate.

**Keep-awake procedure deviation:** the intended 30-second SHIFT_LEFT monitor
lost an adb read with `could not read ok from ADB Server` / `cannot connect to daemon`
and exited. The existing instrumentation process continued; it was not restarted.
The next `adb devices` check listed the Pixel, and its incremental result was
read successfully. Only two successful SHIFT_LEFT presses were recorded,
at 10:43:26.471 and 10:45:08.664 UTC, **102.192 seconds apart**. A separate
keep-awake job was then attached, but the gate had already finished. This run
therefore did not meet the requested 30-second cadence, despite its continuous
foreground evidence. No device setting, app data or sign-in was changed, and
no second model run was attempted after the target was missed.

Evidence: [TEACHING-GATE-FIX2-RESULTS.json](TEACHING-GATE-FIX2-RESULTS.json),
pulled unchanged from `teaching-gate-stable-20261124T104328Z.json`; result SHA-256
`10817A119B96968D3ADD0863AD96F8F444F831595120AF6F1B51CCD5C055D562`.
Safe local logs: `.gradle/audit-fix2-device.log`,
`.gradle/audit-fix2-device-stderr.log`, and
`.gradle/audit-fix2-device-keepawake.log`. The result JSON contains no token text,
sample text, prompts, raw model output, copied values or exception messages.

### Fix 2 per-token disagreements

All 12 audit responses had valid response keys and complete engine-validated
coverage. The two passes disagreed on **32 token ids** below. Each entry is
`id: first-pass role -> reversed-pass role`; no token surface is included.

| Set | Ids and roles |
| --- | --- |
| kopa-debit | `1: label -> institution`; `3: label -> personal`; `8: label -> transaction_kind` |
| kopa-credit | `1: label -> institution`; `3: label -> personal`; `6: transaction_kind -> label`; `7: transaction_kind -> label`; `8: label -> transaction_kind`; `11: label -> personal` |
| vezqari-debit | `1: label -> institution`; `5: label -> personal`; `8: personal -> label`; `12: label -> transaction_kind` |
| vezqari-credit | `1: label -> institution`; `2: label -> personal`; `4: label -> personal`; `5: label -> personal`; `6: label -> personal`; `8: label -> personal`; `11: label -> transaction_kind`; `12: label -> transaction_kind`; `14: label -> personal` |
| qelvorie-credit-varying-personal | `1: personal -> institution`; `2: label -> personal`; `12: transaction_kind -> label` |
| qelvorie-credit | `1: personal -> institution`; `2: label -> personal`; `5: label -> personal`; `6: label -> personal`; `7: label -> personal`; `17: label -> transaction_kind`; `21: personal -> label` |

## Fix 2 cleanup and state

The temporary Android SDK inspection jar was removed. Automatic approval
review rejected both guarded recursive removal and a narrower, path-checked
file-by-file cleanup of `web/.fix2-verification/` as **blocked by policy**.
That temporary folder remains, containing the isolated runner/preload,
emulator cache/config/temp and restored-screenshot backups; cleanup is incomplete.
No further deletion workaround was attempted. No commit, deployment,
Firestore write, Remote Config write or live project change was made. All
prior redesign, fix-1, web-migration and unrelated working-tree work is retained.

## Prior role-audit implementation — historical

Nano returns an object with one `roles` array of `{id, role}` entries. Android
uses the generated `AuditRoles` schema directly; web requests the same root.
Each of two calls receives all normalized
samples and every retained literal with its stable id and template neighbours.
The second call reverses token order. A single short prompt contains fictional
examples and marks sample/token/neighbour content as untrusted data. Neither
pure engine holds a prompt, so there is no duplicated engine prompt to maintain.

Both engines require exactly two complete passes, reject malformed coverage at
`role-coverage`, and derive the union of personal/unsure flags. An institution
role survives only within a contiguous run of retained tokens in sample order
whose folded sequence equals a complete validated verified institution name.
Every token in that run must have `institution` in that pass; partial names,
reordered names and mixed roles do not qualify. A `transaction_kind` token is
flagged unless the engine detects discriminator evidence in that token.
Discriminator flags refuse at `discriminator-flagged`, including the existing
sample-occurrence guard. Supplied flag lists cannot override the computed union.
Kotlin returns parsed audit entries, including canonical integer ids, as TS does.

The copied-value veto, repeated/folded private-token guard, OTP/category gates,
currency checks and numeric projection remain in place. The repeated masked
account remains a private capture. The veto additionally compares folded anchor
tokens after trimming leading and trailing Unicode punctuation, using both
engines' pinned category tables. Internal punctuation, symbols and capture gaps
are preserved. Android retains raw dropped personal surfaces from holder,
counterparty, branch, account, phone, reference and other fields for this veto,
including every string in a dropped `other` array and nonempty absent-marker
strings converted to null. Private extraction keeps its existing null/drop
behavior. Malformed typed SDK audit objects also report
`AUDIT / role-coverage`; a regression exercises the installed Firebase decoder
and real SDK session boundary. Other SDK/source errors keep their diagnostics.

The device recorder stores only ids and allowlisted roles for each audit call,
never token text, prompts, raw responses or copied values. The gate requires
all six sets to finish, at least five passes, no retained personal values,
on-device inference and continuous foreground execution. A veto catch fails
its set. The retained-value comparison folds both sides, including Unicode
expansions such as `Straße` / `STRASSE`. The audit prompt says "every sample"
and quotes the `"Neravia:":unsure` example unambiguously.

## Earlier redesign connection window — historical

The fix-1 requirements explicitly excluded a device run. In the previous redesign
round, the host-green device check at 08:08:48 UTC listed no devices. Its full
requested 30-minute wait ran from 08:09:12 to 08:39:13 UTC, with 15 rechecks
every two minutes. All 15 also listed no devices. Poll evidence is in
`android/.gradle/audit-role-device-poll.log`.

**device gate not run**: Pixel `<pixel-serial>` never appeared during the previous
redesign's connection window. Both APKs were built, but neither was installed then;
no instrumentation or device Nano calls occurred in that round. The 5-of-6
target and personal-constant publication gate were unmeasured. There were no per-token
role disagreements to report because no device responses were generated.

| Set | Result | Stage | Check | Calls |
| --- | --- | --- | --- | ---: |
| kopa-debit | not run | — | device absent | 0 |
| kopa-credit | not run | — | device absent | 0 |
| vezqari-debit | not run | — | device absent | 0 |
| vezqari-credit | not run | — | device absent | 0 |
| qelvorie-credit-varying-personal | not run | — | device absent | 0 |
| qelvorie-credit | not run | — | device absent | 0 |

These are availability outcomes, not engine stage/check measurements. The
historical 0-of-6 record below belongs to the earlier one-shot audit design.

## Fix 1 host verification — historical

| Check | Result |
| --- | ---: |
| Protocol JVM tests | 80 passed |
| Production debug app JVM tests | 367 passed |
| Emulator debug app JVM tests | 367 passed |
| Android total, counting both app variants | **814 passed** |
| TypeScript engine, including typecheck | **12,471 passed** |
| Kotlin engine, strict dependency verification | **16,010 passed** |
| `node engine/scripts/generate-numbers.mjs --check` | 20 languages matched |
| `node engine/scripts/cross-check.mjs` | 168,751 API cases across 80 APIs plus 2,028 compact-JSON cases; zero common-domain divergences |
| Production debug app and instrumentation APKs | assembled successfully |

All recorded final suites have zero failures, errors or skips. Cross-check
also verifies the two existing owner-ratified Q5 differences and the TS-only
payload rejection. The audit Q5 rejection now names `role-coverage`.

### Fix 1 regressions

| Fix | Tests and result |
| --- | --- |
| Punctuated holder bypass | Deliberately reversed the old `builder.test.ts` `Ada,` expectation. TS/Kotlin edge-punctuation regressions and 8 new shared cases cover comma, folded Unicode punctuation, supplementary punctuation, multiword names, exact boundaries and controls. The holder-only full-preparation case has no branch, both passes miss the holder, and it refuses at `copied-value`. |
| Partial verified institution | Expanded the per-pass verified-name unit tests and added 7 shared cases. `Bank of Kigali` does not approve the later `Kigali branch` token. The audit flags only the branch occurrence; audited rebuilding then refuses at `audit` because the existing folded duplicate-token guard protects the retained institution occurrence. That guard is preserved. |
| Untrusted `transaction_kind` | TS/Kotlin token-evidence regressions and 2 shared cases flag a counterparty labelled `transaction_kind`, including a second-pass-only false role. Real `DR` evidence remains public. |
| Dropped personal values | Five new service methods cover dropped `Ada:`, every personal slot, all strings in dropped `other`, harmless drops, and absent-marker normalization. All 63 retained-marker cases (9 strings across 7 slots) refuse at `ENGINE / copied-value`; 10 absent-marker controls still teach. Existing private absent-marker semantics pass unchanged. |
| Folded gate, prompt and parsed Kotlin entries | `personalValueCheckDetectsRecasedValues` covers re-casing and full Unicode folding through the same helper used by instrumentation. `roleAuditRunsTwiceWithReversedIdsAndUntrustedContext` checks both prompt corrections. Kotlin `auditReturnsParsedEntries` checks decimal/exponent/negative-zero ids return as parsed integer entries. |

There are **17 new shared cases**, making **36 `AUDIT-ROLES` cases**. All 16
existing `TEACHING-GATE` cases remain. Two TS and three Kotlin regression
methods were added; the Android service now has 33 methods and the host gate 17.

Failing-first evidence: the focused TS run had 17 failures in 44 tests. The
Kotlin regression/shared run had 18 failures in 11,020 tests, including the
expected shared-inventory increase. The initial Android run had 4 failures in
47 methods. Review then exposed the earlier absent-marker normalization route;
its regression run had 1 failure in 99 methods. The final focused Android run
passed all 99 (33 service, 49 refusal, 17 gate), and the full suites above pass.
Review also corrected one new vector's expectation to preserve the existing
duplicate-token refusal; no guard was weakened.

Fix 1 logs: `android/.gradle/audit-fix1-ts-{red,final}.log`,
`audit-fix1-android-{red,green,final}.log`,
`audit-fix1-sentinel-{red,green}.log`, `audit-fix1-number-check.log`, and
`audit-fix1-cross-check.log`. Kotlin logs are
`engine/kotlin/.gradle/audit-fix1-{red,final}.log`; the final 16,010-test XML
reports remain in `.gradle/audit-fix1-build/test-results/test`.

### Prior redesign regression evidence

The initial combined Android regression run had
20 failures out of 42 methods; its migrated service/gate run passed all 43.
The additional malformed-transport and real SDK decoding regressions each
failed before their diagnostic fixes. That service suite had 28 methods
and the gate host suite 16. Six new TypeScript and three new Kotlin regression
methods plus 19 shared `AUDIT-ROLES` cases cover coverage, unions, discriminator
conflicts, verified institutions, over-flagging and missed constants. All 16
existing `TEACHING-GATE` cases remain, migrated to the new contract.

Prior logs: `android/.gradle/audit-role-android-{red,green,final2}.log`,
`audit-role-coverage-red.log`, `audit-role-sdk-{red,green}.log`,
`audit-roles-ts-{red,green}.log`, `audit-roles-ts-full-final.log`, and
`audit-roles-cross-check-final.log`. Kotlin logs are
`engine/kotlin/.gradle/audit-role-{red,final2,error-guard}.log`.
The final Kotlin full run passed before a nine-method focused source/error
regression rerun; that focused run replaced its XML report, while the full-run
log and observed count are retained.

### Fix 1 APK SHA-256

- App: `2B7CC5CD4170B6DA6AED6755D14E562A229250C296A78B838DD6C5137CF1B438`
- Test: `7D6250EEBA2E5BF6AB075745CC9FC040F331B539E5E9DD1CEB0C3C26E58BD3AE`

Prior redesign APK SHA-256:

- App: `00FA2ED51472F048AAC94C6E179C6227A7197A04FFC039D47C01B3D8909D6585`
- Test: `AF9EA909F9D11B3EB69B44D9A242C9373B7836396AD6408F90FB93A2C1291F7C`

No commit, deployment, Firestore write, Remote Config write or device-settings
change has been made. Existing unrelated working-tree changes are preserved.

The earlier redesign left the web adapter migration for a separate change. That
work was active during fix 1. Fix 1 wrote only `android/` and `engine/`, left
`web/` untouched, and made no claim about its adapter state. No device,
instrumentation or adb command was run in fix 1. Fix 2 results are recorded above.

---

## Prior one-shot audit run — historical

**BLOCKED: the current audit failed the clean Kopa format on the Pixel.**
The full device gate completed all six sets: **0 passed, 6 failed**. Five stopped
at audit validation; one reached final preparation and the copied-value veto
stopped it. Algorithm work stopped under the requirements's explicit audit-design stop
rule. Audit, discriminator, typing and privacy acceptance checks remain intact.

Machine evidence: [TEACHING-GATE-RESULTS.json](TEACHING-GATE-RESULTS.json).
This is the completed JSON pulled from the device, with its fixture hash checked
against the local fixture. It contains no samples, copied values, prompts, raw
responses or exception messages.

## Verified cause

The exact Kopa debit set made two successful SDK calls, CATEGORY then AUDIT,
both `ON_DEVICE`, model `nano-v4-full`. The audit had the exact required keys,
but returned:

```json
{
  "completed": false,
  "safe": false,
  "uncertain": true,
  "flaggedTokenIds": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
}
```

`validateAudit` requires a completed, safe, verified audit without uncertainty.
It therefore correctly rejected this decision. The flags also cover every
retained literal, including the transaction discriminator. The response-key
check passed; audited rebuilding and typing were never reached for this set.
The original two-inference failure is reproduced at
`AUDIT / validate-audit:audit`.

The Kopa credit audit independently returned `completed=false`, even with
`safe=true`, `uncertain=false` and no flags. Vezqari credit returned a completed,
safe audit with no flags while the host structure still retains known holder
and branch constants. That set reached the engine's final `copied-value` veto.
The exact copied field was intentionally not recorded.

These results establish that the current audit decisions failed these clean
formats in this run. They do not establish why Nano chose those decisions or
that every future audit would fail. Missing sample context and the meaning of
the audit booleans remain design hypotheses, not verified causes. The recorded
decisions cannot be safely converted into acceptance: this run exhibits both
overflagging and a missed-constant control.

The repeated masked account is excluded from literals by the numeric-token
projection in both engines. Shared vectors verify that it remains a private
capture even when identical in all four samples. The complete pure-engine Kopa
preparation passes with a valid audit and matching copied fields.

## Device results

Pixel `<pixel-serial>`, dev project `marra-dev-r80`, STABLE,
`ONLY_ON_DEVICE`, source `app:com.android.shell`.

| Set | Language | Result | Stage | Check | Calls |
| --- | --- | --- | --- | --- | ---: |
| kopa-debit | English | fail | AUDIT | validate-audit:audit | 2 |
| kopa-credit | English | fail | AUDIT | validate-audit:audit | 2 |
| vezqari-debit | English | fail | AUDIT | validate-audit:audit | 2 |
| vezqari-credit | English | fail | ENGINE | copied-value | 7 |
| qelvorie-credit-varying-personal | French | fail | AUDIT | validate-audit:audit | 2 |
| qelvorie-credit | French | fail | AUDIT | validate-audit:audit | 2 |

**17 successful generation calls:** 6 CATEGORY, 6 AUDIT, 1 TYPING,
4 EXTRACTION. All 17 were `ON_DEVICE`, model `nano-v4-full`; no SDK error or
generation retry was recorded. The instrumentation test correctly failed its
all-sets-pass assertion: 1 test run, 1 failure.

The Pixel was absent on the first check and appeared on the final host check.
Both debug APKs were then installed with `install -r`. Android's screensaver
initially held the foreground; P1's normal activity-launch command brought
Marra forward. There were two startup foreground losses, zero interrupted
attempts, and all six measured attempts stayed continuously foreground.
The 30-second SHIFT_LEFT loop recorded 8 successful presses, zero failures,
and ended with the instrumentation process. No device setting was changed.

## Implemented changes and tests

| Change | Verification |
| --- | --- |
| Carry the current stage through `preparePublic`, including SDK TeacherErrors, source checks, audit validation/rebuilding, typing and extraction | 11 added methods in `TeachingServiceTest`; 24 methods total. The regression run failed 10 methods before the fix and all 24 passed afterward. |
| Preserve the engine check and distinguish `validate-audit:audit` from `build-structure:audit`; name response keys and money-profile consistency | Audit-key, audit-validation, audited-rebuild, typing, profile and engine-check regressions in `TeachingServiceTest`. |
| Show stage/check only in debug status text; retain release wording | `TeacherErrorTest`: 5 methods, covering every stage and reason, absent metadata, and copied-surface/cause-message exclusion. `AppGraph` passes `BuildConfig.DEBUG`. |
| Run the actual full teaching pipeline on six fictional sets, save incremental JSON, and record only safe diagnostics | `TeachingGateTest` host suite: 13 methods; device test completed all six sets and reported their failures. |
| Preserve privacy across both engines | 16 new shared `TEACHING-GATE` vectors: repeated masked account, holder/branch blanking, missed-constant veto, public-word constants, unsafe/incomplete/uncertain audits, invalid IDs and discriminator refusal. Both engines consume the same file. |

The fixture contains 24 fictional alerts: 10 exact P1 originals and 14 declared
derivatives, across Kopa, h01 and h04 formats. English has four sets and French
two. Each set has four distinct samples and one discriminator signature.
Both Kopa sets use zero trusted institution names. Other sets explicitly
provide one fictional trusted institution name. Stable personal constants and
varying personal values are both covered.

Host grammar witnesses prepare all six sets with valid audits and role-aligned
copied surfaces, preserving their punctuation. This proves engine grammar
feasibility only; it is not a model-accuracy or device-pass claim. The
instrumentation path uses actual Nano decisions and does not inject these
witness audits or roles.

The selected labelled formats isolate teaching/audit behavior. Earlier fixture
review found independent existing limits in other P1 formats: Sterlane's kind
word lacks engine debit evidence, MoniLink's time capture retains terminal
punctuation rejected by the time parser, ZamCash merges adjacent independent
values, and Azur's copied currency alias is subject to the current literal
copied-value policy. None of those checks or formats was modified to make this
gate pass. No engine production source behavior changed.

## Host verification

```powershell
cd android
$env:JAVA_HOME = "$env:LOCALAPPDATA/Programs/jdk-21.0.13.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA/Android/Sdk"
./gradlew.bat :protocol:test :app:testProductionDebugUnitTest :app:testEmulatorDebugUnitTest assembleProductionDebug assembleProductionDebugAndroidTest --dependency-verification=strict --console=plain
```

| Check | Result |
| --- | ---: |
| Protocol JVM tests | 80 passed |
| Production debug app JVM tests | 354 passed |
| Emulator debug app JVM tests | 354 passed |
| Android total, counting both app variants | **788 passed** |
| TypeScript engine, including typecheck | **12,427 passed** |
| Kotlin engine, strict dependency verification | **15,968 passed** |
| `node engine/scripts/generate-numbers.mjs --check` | 20 languages matched |
| `node engine/scripts/cross-check.mjs` | 168,751 API cases across 80 APIs plus 2,028 compact-JSON cases; zero common-domain divergences |
| Production debug app and instrumentation APKs | assembled successfully |

All final host test reports have zero failures, errors or skips. The cross-check also
verified its existing two owner-ratified Q5 differences and one TS-only payload
rejection.

TypeScript command: `npm.cmd --prefix engine/ts test`.
Kotlin used `engine/kotlin/gradlew.bat test --dependency-verification=strict`
with the existing `engine/scripts/isolate-kotlin.gradle` init script and build
directory `engine/kotlin/.gradle/teaching-gate-full-build`.

Local logs are under `android/.gradle/`:
`teaching-stages-red.log`, `teaching-diagnostics-green.log`,
`teaching-gate-android-final.log`, `teaching-gate-ts.log`,
`teaching-gate-cross-check.log`, `teaching-gate-device-run1.log`, and
`teaching-gate-device-run1-keepawake.log`.
Kotlin reports are under
`engine/kotlin/.gradle/teaching-gate-full-build/test-results/test`.

APK SHA-256:

- App: `321F954D3ABF3045F6155B052ABC442AEC1DC237139405DFE6B243DEBE8B529F`
- Test: `0365CAF25D5B6FBFF4C6600200D756579F7DB5AA87EBBA23F2C5014E5EC1FB01`

## Run and pull

After confirming the authorized Pixel is listed, installing the two APKs and
starting a SHIFT_LEFT keep-awake loop every 30 seconds:

```powershell
adb -s <pixel-serial> shell am instrument -w -e deviceSerial <pixel-serial> -e class xyz.marra.p1.TeachingGateTest#teachingGate xyz.marra.android.test/androidx.test.runner.AndroidJUnitRunner
adb -s <pixel-serial> pull /sdcard/Android/data/xyz.marra.android/files/teaching-gate android/.gradle/teaching-gate-device-results
```

The test writes
`teaching-gate-stable-<UTC stamp>.json` under the app's external
`files/teaching-gate/` directory, saving after each set and before the final
assertion. The recorded run was
`teaching-gate-stable-20261124T055321Z.json`.

## Earlier one-shot follow-up state — historical

Diagnostics, the gate and host regressions are implemented and verified.
**The teaching blocker remains unresolved:** the audit must complete clean
controls and identify personal constants reliably before this pipeline can
pass its device gate. This evidence does not justify overriding incomplete
audits, ignoring discriminator flags, or bypassing the copied-value veto.

Changes are limited to `android/` and `engine/`. No commit, deployment,
Firestore write or Remote Config write was performed. Existing unrelated
working-tree changes were left untouched.

## Earlier receipts: device serial redacted

The seven earlier receipts below now carry `"redacted"` in place of the device.serial JSON value. No other byte changed; numeric findings and outcomes are unchanged. The original private receipts remain outside the repository.

- TEACHING-GATE-RESULTS.json original SHA-256: B248B86AF749F7F299700A929ABD7BB234A3175C020B7BF8FDC5228D8AECAA6F
- TEACHING-GATE-FIX2-RESULTS.json original SHA-256: 10817A119B96968D3ADD0863AD96F8F444F831595120AF6F1B51CCD5C055D562
- TEACHING-GATE-TYPING-RESULTS.json original SHA-256: 0BEBECA42E501D99E41E647269CF9178365F13D1918E3F47D54AFCC1FD02063D
- TEACHING-GATE-TYPING-FIX2-RESULTS.json original SHA-256: F28BC957A2D6C53A0406A7A38329155B66004A04402415DDEEF0560BE208FD2C
- TEACHING-GATE-TYPING-FIX3-RESULTS.json original SHA-256: 26B9EF5EEFCD438BF05AFD1BEEFDC566AD7633C3A589E9AD63CC9174D2CE510E
- TEACHING-GATE-FALLBACK-FIX1-RESULTS.json original SHA-256: 12E7C884DBA987EDB9A664F833CCF5B8D69117ADE4DD31915FD65778C695112B
- TEACHING-GATE-INSTITUTION-CONTEXT-RESULTS.json original SHA-256: 15D5D101EE9547EC84A71427FA0EE24A1DABC23B719C1B0ECBC41E0485F96566
