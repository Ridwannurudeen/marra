# Differential stage coverage

Seed: `0x4D415252`. **190,751 paired cases across 91 callables, at least 2,000 per callable; zero common-domain divergences.**

2,028 additional compact-JSON comparisons pass. The remaining Q5 difference and one TS-only payload rejection below are separate from these paired totals.

Each comparison checks `{ok, stage}` and the complete output on success. Every exported TS function, EngineError constructor and BalanceTracker method must have cases; a separate rejection-stage manifest requires every reachable caller-visible stage for each API. Seeded variants cover Unicode literals/digits/whitespace, money profiles, copied fields, source/model identity, frame hashes, speech values, balance events and targeted malformed inputs. The number APIs execute every old and additional shared fixture, followed by 2,000 seeded cases. Data-level supersession preserves the frozen Yoruba fixture inputs and asserts their current results, runs explicit canonical Yoruba success cases and moves unsupported-language checks to und replacement cases. Some finite guard fixtures repeat; these counts are executions, not a claim of distinct JSON values per callable.

## All stages

| Stage | Paired hits |
|---|---:|
| ambiguity | 344 |
| ambiguous-reading | 839 |
| anchor-edge | 1625 |
| anchor-limit | 1630 |
| anchor-minimum | 1692 |
| audit | 352 |
| balance | 696 |
| balance-state | 1660 |
| balance-state-size | 222 |
| balance-state-time | 1685 |
| balance-state-version | 84 |
| binding | 994 |
| canary | 1020 |
| canonical-limit | 1651 |
| capture | 3242 |
| category | 2408 |
| copied-value | 1158 |
| currency | 490 |
| decode | 17117 |
| direction | 620 |
| discriminator | 415 |
| discriminator-erased | 141 |
| discriminator-flagged | 135 |
| discriminator-number | 163 |
| forbidden-character | 4249 |
| grammar | 2869 |
| hash | 94 |
| identity | 2394 |
| input | 2395 |
| installation | 36 |
| kind | 717 |
| missing-anchor | 338 |
| negative-corpus | 447 |
| no-match | 410 |
| normalized-limit | 1950 |
| number-language | 13 |
| number-literal | 2008 |
| number-profile | 19 |
| number-range | 37 |
| number-words | 64 |
| ok | 95265 |
| optional-gap | 157 |
| otp | 2065 |
| partition | 157 |
| practice | 1481 |
| practice-isolation | 3939 |
| prefix | 402 |
| raw-limit | 1844 |
| reading | 7072 |
| sample-count | 166 |
| sender | 1560 |
| sender-name | 1476 |
| shape | 174 |
| shape-proof | 111 |
| source | 1621 |
| suffix | 324 |
| token-limit | 3499 |
| typing | 9675 |
| unsupported-composite | 1340 |

## Per API

`ok` means a completed call, including policy refusals, blocked speech and return-value limit failures. Rejection counts below are EngineError stages, not application decisions.

| API | Cases | Stage hits |
|---|---:|---|
| explainPrompt | 2000 | anchor-edge: 205; anchor-limit: 99; anchor-minimum: 93; canonical-limit: 103; decode: 99; forbidden-character: 109; grammar: 182; number-literal: 409; ok: 96; typing: 605 |
| composeReading | 2000 | anchor-edge: 4; anchor-limit: 2; anchor-minimum: 2; canonical-limit: 3; decode: 1; forbidden-character: 3; grammar: 8; kind: 7; number-literal: 4; ok: 193; reading: 1769; typing: 4 |
| allowedDecisions | 2000 | ok: 1924; typing: 76 |
| EngineError | 2000 | ok: 2000 |
| reject | 2000 | input: 2000 |
| category | 2000 | ok: 2000 |
| decimal | 2000 | ok: 2000 |
| hasNumber | 2000 | decode: 1006; ok: 994 |
| utf8 | 2000 | decode: 1008; ok: 992 |
| nfc | 2000 | decode: 1019; ok: 981 |
| fold | 2000 | decode: 996; ok: 1004 |
| assertCharacters | 2000 | decode: 632; forbidden-character: 709; ok: 659 |
| decode | 2000 | decode: 1641; ok: 359 |
| checkLimit | 2000 | decode: 445; ok: 1555 |
| normalize | 2000 | decode: 518; forbidden-character: 243; normalized-limit: 256; ok: 524; raw-limit: 221; token-limit: 238 |
| tokenize | 2000 | decode: 661; ok: 672; token-limit: 667 |
| compareUtf8 | 2000 | decode: 1003; ok: 997 |
| validateCapture | 2000 | capture: 1804; ok: 196 |
| detectDiscriminators | 2000 | decode: 38; ok: 1919; token-limit: 43 |
| isOtp | 2000 | decode: 45; ok: 1924; token-limit: 31 |
| exactKeys | 2000 | ok: 2000 |
| validateTyping | 2000 | ok: 420; typing: 1580 |
| typingCanonical | 2000 | ok: 1340; typing: 660 |
| typingDigest | 2000 | ok: 1345; typing: 655 |
| parseMoney | 2000 | capture: 107; ok: 995; typing: 898 |
| parseTime | 2000 | capture: 509; ok: 468; typing: 1023 |
| parseSlot | 2000 | capture: 234; ok: 876; typing: 890 |
| emptyFields | 2000 | ok: 2000 |
| extract | 2000 | capture: 28; currency: 25; decode: 37; discriminator: 104; forbidden-character: 36; normalized-limit: 23; ok: 1346; raw-limit: 37; token-limit: 27; typing: 337 |
| deriveTyping | 2000 | decode: 34; direction: 70; forbidden-character: 36; normalized-limit: 40; ok: 1540; otp: 35; raw-limit: 42; token-limit: 31; typing: 172 |
| prepareTeaching | 2000 | ambiguity: 21; anchor-limit: 22; anchor-minimum: 24; audit: 19; canonical-limit: 16; capture: 21; category: 25; copied-value: 102; currency: 21; decode: 21; direction: 20; discriminator-erased: 25; discriminator-flagged: 22; discriminator-number: 28; forbidden-character: 27; input: 48; negative-corpus: 27; normalized-limit: 27; ok: 224; optional-gap: 24; otp: 29; partition: 23; practice-isolation: 762; raw-limit: 18; sample-count: 28; sender-name: 31; source: 56; token-limit: 25; typing: 250; unsupported-composite: 14 |
| typingRepairSamples | 2000 | decode: 99; direction: 110; forbidden-character: 91; normalized-limit: 100; ok: 1166; otp: 119; raw-limit: 115; token-limit: 100; typing: 100 |
| typingFallbackContext | 2000 | decode: 214; ok: 1107; token-limit: 225; typing: 454 |
| matchesTypingCapture | 2000 | decode: 202; forbidden-character: 214; normalized-limit: 183; ok: 624; raw-limit: 185; token-limit: 173; typing: 419 |
| auditLiterals | 2000 | decode: 334; ok: 1353; sender-name: 313 |
| partitionSamples | 2000 | decode: 323; forbidden-character: 338; normalized-limit: 339; ok: 345; raw-limit: 314; token-limit: 341 |
| lcsPairs | 2000 | ok: 2000 |
| buildStructure | 2000 | audit: 302; capture: 127; decode: 108; discriminator-erased: 94; discriminator-flagged: 88; discriminator-number: 110; forbidden-character: 101; normalized-limit: 108; ok: 204; optional-gap: 108; otp: 116; partition: 116; raw-limit: 101; sample-count: 117; sender-name: 105; token-limit: 95 |
| assertTeachingContext | 2000 | category: 503; ok: 519; source: 978 |
| assertCategoryContext | 2000 | category: 1859; ok: 141 |
| enforceCopiedValueVeto | 2000 | copied-value: 965; currency: 107; decode: 102; forbidden-character: 100; normalized-limit: 120; number-literal: 90; ok: 197; raw-limit: 117; token-limit: 97; typing: 105 |
| validateAnchors | 2000 | anchor-edge: 197; anchor-limit: 239; anchor-minimum: 219; canonical-limit: 208; decode: 235; forbidden-character: 225; grammar: 233; number-literal: 244; ok: 200 |
| serialize | 2000 | anchor-edge: 231; anchor-limit: 220; anchor-minimum: 218; canonical-limit: 230; decode: 216; forbidden-character: 212; grammar: 227; number-literal: 222; ok: 224 |
| compileAnchors | 2000 | anchor-edge: 206; anchor-limit: 231; anchor-minimum: 229; canonical-limit: 216; decode: 223; forbidden-character: 234; grammar: 230; number-literal: 209; ok: 222 |
| skeletonHash | 2000 | anchor-edge: 226; anchor-limit: 200; anchor-minimum: 223; canonical-limit: 224; decode: 234; forbidden-character: 225; grammar: 231; number-literal: 219; ok: 218 |
| parseCanonical | 2000 | anchor-edge: 154; anchor-limit: 161; anchor-minimum: 158; canonical-limit: 190; decode: 345; forbidden-character: 180; grammar: 316; number-literal: 143; ok: 353 |
| admit | 2000 | anchor-edge: 115; anchor-limit: 125; anchor-minimum: 150; canonical-limit: 126; decode: 265; forbidden-character: 247; grammar: 134; negative-corpus: 211; normalized-limit: 118; number-literal: 119; ok: 133; raw-limit: 111; token-limit: 146 |
| kmpOccurrences | 2000 | grammar: 977; ok: 1023 |
| scan | 2000 | ambiguity: 85; anchor-edge: 68; anchor-limit: 67; anchor-minimum: 102; canonical-limit: 79; capture: 85; currency: 78; decode: 230; discriminator: 72; forbidden-character: 147; grammar: 72; missing-anchor: 79; normalized-limit: 74; number-literal: 74; ok: 204; prefix: 75; raw-limit: 86; suffix: 90; token-limit: 84; typing: 149 |
| scanNormalized | 2000 | ambiguity: 90; anchor-edge: 82; anchor-limit: 102; anchor-minimum: 99; canonical-limit: 88; capture: 174; currency: 102; decode: 86; discriminator: 99; forbidden-character: 91; grammar: 104; missing-anchor: 105; number-literal: 111; ok: 178; prefix: 201; suffix: 87; typing: 201 |
| unknownShape | 2000 | ambiguity: 63; anchor-edge: 66; anchor-limit: 70; anchor-minimum: 81; canonical-limit: 84; capture: 80; currency: 77; decode: 141; discriminator: 86; forbidden-character: 167; grammar: 83; missing-anchor: 79; negative-corpus: 82; normalized-limit: 73; number-literal: 84; ok: 156; prefix: 78; raw-limit: 79; shape-proof: 82; suffix: 80; token-limit: 68; typing: 141 |
| planUnknownRequest | 2000 | ambiguity: 36; anchor-edge: 38; anchor-limit: 35; anchor-minimum: 37; canonical-limit: 37; capture: 37; currency: 41; decode: 69; discriminator: 33; forbidden-character: 73; grammar: 39; missing-anchor: 56; negative-corpus: 49; normalized-limit: 34; number-literal: 39; ok: 1113; prefix: 34; raw-limit: 25; shape-proof: 29; suffix: 50; token-limit: 35; typing: 61 |
| isHash | 2000 | ok: 2000 |
| sha256 | 2000 | decode: 688; ok: 1312 |
| accountTag | 2000 | decode: 371; identity: 1212; ok: 417 |
| behaviourDigest | 2000 | decode: 411; identity: 1182; ok: 407 |
| senderDigest | 2000 | decode: 438; ok: 792; sender: 770 |
| validateSender | 2000 | decode: 399; ok: 811; sender: 790 |
| identifySource | 2000 | decode: 348; ok: 1652 |
| validateVerifiedNames | 2000 | decode: 320; ok: 677; sender-name: 1003 |
| validateReading | 2000 | ok: 270; reading: 1636; typing: 94 |
| readingCanonical | 2000 | ok: 272; reading: 1646; typing: 82 |
| readingDigest | 2000 | ok: 246; reading: 1685; typing: 69 |
| selectReading | 2000 | binding: 994; ok: 341; reading: 336; typing: 329 |
| tariffApplies | 2000 | ok: 2000 |
| otpPolicy | 2000 | decode: 21; forbidden-character: 17; normalized-limit: 14; ok: 1924; raw-limit: 11; token-limit: 13 |
| guardInference | 2000 | decode: 201; forbidden-character: 207; normalized-limit: 214; ok: 797; raw-limit: 197; shape: 174; token-limit: 210 |
| unknownSpeech | 2000 | ok: 2000 |
| auditOutbound | 2000 | canary: 1020; ok: 980 |
| speechEvents | 2000 | ok: 2000 |
| checkBalance | 2000 | balance: 600; ok: 1400 |
| BalanceTracker.ingest | 2000 | balance: 96; balance-state: 641; balance-state-size: 57; balance-state-time: 440; decode: 51; forbidden-character: 46; normalized-limit: 103; ok: 477; raw-limit: 43; token-limit: 46 |
| assertSupportedExtraction | 2000 | ok: 698; unsupported-composite: 1302 |
| assertSemanticEvidence | 2000 | decode: 339; direction: 357; ok: 678; otp: 294; token-limit: 332 |
| assertKindEvidence | 2000 | decode: 327; kind: 678; ok: 668; token-limit: 327 |
| installFrame | 2000 | anchor-edge: 33; anchor-limit: 41; anchor-minimum: 35; canonical-limit: 28; decode: 81; direction: 38; forbidden-character: 77; grammar: 33; hash: 51; negative-corpus: 47; normalized-limit: 37; number-literal: 41; ok: 77; otp: 43; practice-isolation: 1214; raw-limit: 43; token-limit: 43; typing: 38 |
| selectMatch | 2000 | ambiguous-reading: 810; no-match: 383; ok: 807 |
| matchLibrary | 2000 | ambiguous-reading: 29; decode: 32; forbidden-character: 29; installation: 36; kind: 32; no-match: 27; normalized-limit: 31; ok: 380; otp: 70; practice-isolation: 1257; raw-limit: 41; token-limit: 36 |
| preparePractice | 2000 | ok: 539; practice: 1461 |
| readPractice | 2000 | ambiguity: 25; capture: 14; decode: 46; discriminator: 21; forbidden-character: 22; input: 175; missing-anchor: 19; normalized-limit: 21; ok: 176; otp: 1337; practice: 20; prefix: 14; raw-limit: 19; suffix: 17; token-limit: 30; typing: 44 |
| pastedSpeechEvents | 2000 | decode: 13; forbidden-character: 14; input: 124; normalized-limit: 13; ok: 1295; raw-limit: 16; source: 512; token-limit: 13 |
| prepareConfirmation | 2000 | ambiguity: 24; anchor-limit: 16; anchor-minimum: 22; audit: 31; canonical-limit: 19; capture: 22; category: 21; copied-value: 91; currency: 39; decode: 27; direction: 25; discriminator-erased: 22; discriminator-flagged: 25; discriminator-number: 25; forbidden-character: 29; hash: 43; input: 48; negative-corpus: 31; normalized-limit: 22; ok: 218; optional-gap: 25; otp: 22; partition: 18; practice-isolation: 706; raw-limit: 23; sample-count: 21; sender-name: 24; source: 75; token-limit: 23; typing: 239; unsupported-composite: 24 |
| BalanceTracker.exportState | 2000 | balance-state-time: 992; ok: 1008 |
| BalanceTracker.restoreState | 2000 | balance-state: 1019; balance-state-size: 165; balance-state-time: 253; balance-state-version: 84; ok: 479 |
| spell | 6048 | number-language: 4; number-range: 5; ok: 6039 |
| parse | 6077 | number-language: 2; number-words: 64; ok: 6011 |
| spellAmount | 2626 | number-language: 7; number-profile: 19; number-range: 32; ok: 2568 |
| resolvePrintedMoney | 2000 | ok: 2000 |
| copiedMoneyOccurs | 2000 | ok: 2000 |
| copiedIdentifierOccurs | 2000 | decode: 351; ok: 1649 |
| arbitrateTypedSpans | 2000 | decode: 23; ok: 1977 |

checkLimit also returned these failure stages inside successful calls: anchor-limit: 121; capture: 232; raw-limit: 113; normalized-limit: 145; token-limit: 61.

## Explicit bounds and ratified differences

- Q5: raw reading temperature `1e-400` rounds to `0` and succeeds in TS; Kotlin rejects at reading. This deliberate fail-closed difference is asserted and was **ratified by the owner, 22 Nov 2026**; see [QUESTIONS.md](../QUESTIONS.md).
- BalanceTracker.exportState/balance-state and balance-state-size guards are unreachable after accepted public ingest or restore: both validate stored rows and reserve byte capacity for a 16-digit savedAt before accepting state.
- buildStructure/structure is unreachable: common token strings and the preceding equal gap-presence check guarantee identical reconstructed anchors.
- auditOutbound/payload is reached in one additional TS-only assertion with undefined. Kotlin JsonElement and parsed JSON cannot represent undefined, so there is no paired Kotlin call for that stage.
- The stage table counts caller-visible EngineError stages. Limit helpers return ok:false inside a successful call; policy refusals and blocked speech are compared as successful outputs.

Machine-readable counts, outputs for the owner-ratified Q5 checks and coverage bounds: [cross-check-results.json](cross-check-results.json).
