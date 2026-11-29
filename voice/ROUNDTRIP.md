# Number round-trip and ICU comparison

Offline synthetic data only. ICU4J 79.1 is a test-only independent formatter; the production interpreter reads the six canonical JSON rule files. Exact string comparison includes spelling, punctuation and word order. Differences are reported without changing the plan's grammar to fit ICU.

Each language has the same fixed 200 distinct numbers: required boundaries and seeded values from `engine/vectors/numbers.json`. Every row spells and parses back to its original integer in the Kotlin tests. TypeScript runs the same vectors. These checks do not approve pronunciation or currency grammar; the 20 joined-amount native-speaker approvals per language are still pending.

The TypeScript and Kotlin collision properties are dense for integers 0–1,200,000 inclusive and minor-unit inputs 0–1,200,000 inclusive in each language's local two-decimal profile. Higher values are sampled, using the fixed 200-number corpus and selected million/billion coefficient/remainder combinations: 1,094 distinct major values in total. The integer check adds sampled values above 1,200,000; the local amount check adds every minor remainder 0–99 at those sampled majors where the resulting minor-unit input exceeds 1,200,000. The separate all-profile check uses the same 1,094 sampled majors with every supported minor remainder: 0–99 for each of nine decimal profiles, and 0 for XOF. Other profiles and the full supported number range are not densely exhausted. Per language the checks contain 1,200,944 integer inputs, 1,299,901 local minor-unit inputs and 985,694 all-profile forms, totalling 20,919,234 across six languages per engine. The exact coefficient/remainder sets are in [the TypeScript property](../engine/ts/test/numbers.test.ts) and [its Kotlin counterpart](../engine/kotlin/src/test/kotlin/marra/NumberProperties.kt).

The unchanged engine properties remove ASCII commas and hyphens, collapse whitespace and trim; they do not lowercase or remove apostrophes. A separate stricter offline check uses the same inputs, removes ASCII commas, replaces ASCII hyphens and apostrophes with spaces, collapses whitespace, trims, then lowercases. All 19 offline properties passed with zero collisions across 20,919,234 inputs. Complete normalized strings decide equality; hashes only bucket candidates. Neither check proves phonetic distinction or natural grammar. Whole amounts omit a zero minor component. Hausa `da kuma` and Nyanja `kudza` are constructed group joins in this implementation whose systematic use still needs native confirmation; the rationale and sources are in their rule-file review notes.

| Language | Round trips | ICU actual locale | Default rule set | Exact matches | Mismatches | No reference |
|---|---:|---|---|---:|---:|---:|
| en | 200/200 | en | `%spellout-numbering` | 200 | 0 | 0 |
| fr | 200/200 | fr | `%spellout-numbering` | 186 | 14 | 0 |
| sw | 200/200 | sw | `%spellout-numbering` | 200 | 0 | 0 |
| hi | 200/200 | hi | `%spellout-numbering` | 173 | 27 | 0 |
| ha | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |
| ny | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |

ICU does not ship `ha.res` or `ny.res` RBNF resources in the pinned artifact. Constructing either locale silently selects English; the tests explicitly check `getLocale(ULocale.ACTUAL_LOCALE)` and reject that reference. All 200 rows for each are marked **needs native speaker** below. en, fr, sw and hi resolve to their own language and use `RuleBasedNumberFormat.SPELLOUT` with its actual default rule set.

ICU4J pin: `com.ibm.icu:icu4j:79.1`, SHA-256 `28b292e60d0d00c496bae88a15b2615f89f781be13670aeac9dc90f189570e07`. The JAR's SHA-1 was checked against Maven Central, then the SHA-256 of that download was checked against Gradle dependency verification. ICU is absent from the production runtime configuration.

Sources: [ICU RBNF guide](https://unicode-org.github.io/icu/userguide/format_parse/numbers/rbnf.html), [RuleBasedNumberFormat API](https://unicode-org.github.io/icu-docs/apidoc/released/icu4j/com/ibm/icu/text/RuleBasedNumberFormat.html), [pinned POM](https://repo.maven.apache.org/maven2/com/ibm/icu/icu4j/79.1/icu4j-79.1.pom), [pinned source JAR](https://repo.maven.apache.org/maven2/com/ibm/icu/icu4j/79.1/icu4j-79.1-sources.jar), [published JAR digest](https://repo.maven.apache.org/maven2/com/ibm/icu/icu4j/79.1/icu4j-79.1.jar.sha1), [OQLF French agreement rule](https://vitrinelinguistique.oqlf.gouv.qc.ca/21532/la-grammaire/les-determinants/determinants-numeraux/pluriel-de-vingt-de-cent-et-de-mille). Language-rule sources and provisional currency terms are recorded in each `engine/numbers/<lang>.json` review entry.

Rebuild the comparison tables offline after compiling the Kotlin test classes with `marra.NumberReferenceReport` on `crossCheckClasspath`. The generator includes these collision notes and native-speaker questions; a full-document equality assertion keeps this report synchronized with it. ICU runtime version: `79.1.0.0`.

## en: all 200 comparisons

### Questions for the native speaker

- Are the listed integer forms and all 20 joined-currency takes natural, unambiguous and correctly pronounced in your preferred regional register?
- Does omitting the zero minor component sound natural for whole amounts, while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.

| Integer | Marra | ICU | Result | Reason |
|---:|---|---|---|---|
| 0 | zero | zero | match | Exact match. |
| 1 | one | one | match | Exact match. |
| 2 | two | two | match | Exact match. |
| 3 | three | three | match | Exact match. |
| 4 | four | four | match | Exact match. |
| 5 | five | five | match | Exact match. |
| 6 | six | six | match | Exact match. |
| 7 | seven | seven | match | Exact match. |
| 8 | eight | eight | match | Exact match. |
| 9 | nine | nine | match | Exact match. |
| 10 | ten | ten | match | Exact match. |
| 11 | eleven | eleven | match | Exact match. |
| 12 | twelve | twelve | match | Exact match. |
| 13 | thirteen | thirteen | match | Exact match. |
| 14 | fourteen | fourteen | match | Exact match. |
| 15 | fifteen | fifteen | match | Exact match. |
| 16 | sixteen | sixteen | match | Exact match. |
| 17 | seventeen | seventeen | match | Exact match. |
| 18 | eighteen | eighteen | match | Exact match. |
| 19 | nineteen | nineteen | match | Exact match. |
| 20 | twenty | twenty | match | Exact match. |
| 21 | twenty-one | twenty-one | match | Exact match. |
| 29 | twenty-nine | twenty-nine | match | Exact match. |
| 30 | thirty | thirty | match | Exact match. |
| 31 | thirty-one | thirty-one | match | Exact match. |
| 39 | thirty-nine | thirty-nine | match | Exact match. |
| 40 | forty | forty | match | Exact match. |
| 41 | forty-one | forty-one | match | Exact match. |
| 49 | forty-nine | forty-nine | match | Exact match. |
| 50 | fifty | fifty | match | Exact match. |
| 51 | fifty-one | fifty-one | match | Exact match. |
| 59 | fifty-nine | fifty-nine | match | Exact match. |
| 60 | sixty | sixty | match | Exact match. |
| 61 | sixty-one | sixty-one | match | Exact match. |
| 69 | sixty-nine | sixty-nine | match | Exact match. |
| 70 | seventy | seventy | match | Exact match. |
| 71 | seventy-one | seventy-one | match | Exact match. |
| 79 | seventy-nine | seventy-nine | match | Exact match. |
| 80 | eighty | eighty | match | Exact match. |
| 81 | eighty-one | eighty-one | match | Exact match. |
| 89 | eighty-nine | eighty-nine | match | Exact match. |
| 90 | ninety | ninety | match | Exact match. |
| 91 | ninety-one | ninety-one | match | Exact match. |
| 99 | ninety-nine | ninety-nine | match | Exact match. |
| 100 | one hundred | one hundred | match | Exact match. |
| 101 | one hundred one | one hundred one | match | Exact match. |
| 199 | one hundred ninety-nine | one hundred ninety-nine | match | Exact match. |
| 200 | two hundred | two hundred | match | Exact match. |
| 201 | two hundred one | two hundred one | match | Exact match. |
| 499 | four hundred ninety-nine | four hundred ninety-nine | match | Exact match. |
| 500 | five hundred | five hundred | match | Exact match. |
| 501 | five hundred one | five hundred one | match | Exact match. |
| 599 | five hundred ninety-nine | five hundred ninety-nine | match | Exact match. |
| 600 | six hundred | six hundred | match | Exact match. |
| 601 | six hundred one | six hundred one | match | Exact match. |
| 899 | eight hundred ninety-nine | eight hundred ninety-nine | match | Exact match. |
| 900 | nine hundred | nine hundred | match | Exact match. |
| 901 | nine hundred one | nine hundred one | match | Exact match. |
| 999 | nine hundred ninety-nine | nine hundred ninety-nine | match | Exact match. |
| 1000 | one thousand | one thousand | match | Exact match. |
| 1001 | one thousand one | one thousand one | match | Exact match. |
| 9999 | nine thousand nine hundred ninety-nine | nine thousand nine hundred ninety-nine | match | Exact match. |
| 10000 | ten thousand | ten thousand | match | Exact match. |
| 10001 | ten thousand one | ten thousand one | match | Exact match. |
| 19999 | nineteen thousand nine hundred ninety-nine | nineteen thousand nine hundred ninety-nine | match | Exact match. |
| 20000 | twenty thousand | twenty thousand | match | Exact match. |
| 20001 | twenty thousand one | twenty thousand one | match | Exact match. |
| 20999 | twenty thousand nine hundred ninety-nine | twenty thousand nine hundred ninety-nine | match | Exact match. |
| 21000 | twenty-one thousand | twenty-one thousand | match | Exact match. |
| 21001 | twenty-one thousand one | twenty-one thousand one | match | Exact match. |
| 79999 | seventy-nine thousand nine hundred ninety-nine | seventy-nine thousand nine hundred ninety-nine | match | Exact match. |
| 80000 | eighty thousand | eighty thousand | match | Exact match. |
| 80001 | eighty thousand one | eighty thousand one | match | Exact match. |
| 99999 | ninety-nine thousand nine hundred ninety-nine | ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 100000 | one hundred thousand | one hundred thousand | match | Exact match. |
| 100001 | one hundred thousand one | one hundred thousand one | match | Exact match. |
| 199999 | one hundred ninety-nine thousand nine hundred ninety-nine | one hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 200000 | two hundred thousand | two hundred thousand | match | Exact match. |
| 200001 | two hundred thousand one | two hundred thousand one | match | Exact match. |
| 999999 | nine hundred ninety-nine thousand nine hundred ninety-nine | nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 1000000 | one million | one million | match | Exact match. |
| 1000001 | one million one | one million one | match | Exact match. |
| 9999999 | nine million nine hundred ninety-nine thousand nine hundred ninety-nine | nine million nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 10000000 | ten million | ten million | match | Exact match. |
| 10000001 | ten million one | ten million one | match | Exact match. |
| 99999999 | ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 100000000 | one hundred million | one hundred million | match | Exact match. |
| 100000001 | one hundred million one | one hundred million one | match | Exact match. |
| 999999999 | nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 1000000000 | one billion | one billion | match | Exact match. |
| 1000000001 | one billion one | one billion one | match | Exact match. |
| 9999999999 | nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 10000000000 | ten billion | ten billion | match | Exact match. |
| 10000000001 | ten billion one | ten billion one | match | Exact match. |
| 99999999999 | ninety-nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | ninety-nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 100000000000 | one hundred billion | one hundred billion | match | Exact match. |
| 100000000001 | one hundred billion one | one hundred billion one | match | Exact match. |
| 999999999999 | nine hundred ninety-nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | nine hundred ninety-nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine | match | Exact match. |
| 606 | six hundred six | six hundred six | match | Exact match. |
| 28968 | twenty-eight thousand nine hundred sixty-eight | twenty-eight thousand nine hundred sixty-eight | match | Exact match. |
| 9804474 | nine million eight hundred four thousand four hundred seventy-four | nine million eight hundred four thousand four hundred seventy-four | match | Exact match. |
| 192177532 | one hundred ninety-two million one hundred seventy-seven thousand five hundred thirty-two | one hundred ninety-two million one hundred seventy-seven thousand five hundred thirty-two | match | Exact match. |
| 551567238670 | five hundred fifty-one billion five hundred sixty-seven million two hundred thirty-eight thousand six hundred seventy | five hundred fifty-one billion five hundred sixty-seven million two hundred thirty-eight thousand six hundred seventy | match | Exact match. |
| 52 | fifty-two | fifty-two | match | Exact match. |
| 682 | six hundred eighty-two | six hundred eighty-two | match | Exact match. |
| 4804 | four thousand eight hundred four | four thousand eight hundred four | match | Exact match. |
| 1549430 | one million five hundred forty-nine thousand four hundred thirty | one million five hundred forty-nine thousand four hundred thirty | match | Exact match. |
| 966955032 | nine hundred sixty-six million nine hundred fifty-five thousand thirty-two | nine hundred sixty-six million nine hundred fifty-five thousand thirty-two | match | Exact match. |
| 339808290570 | three hundred thirty-nine billion eight hundred eight million two hundred ninety thousand five hundred seventy | three hundred thirty-nine billion eight hundred eight million two hundred ninety thousand five hundred seventy | match | Exact match. |
| 36 | thirty-six | thirty-six | match | Exact match. |
| 14624 | fourteen thousand six hundred twenty-four | fourteen thousand six hundred twenty-four | match | Exact match. |
| 999666 | nine hundred ninety-nine thousand six hundred sixty-six | nine hundred ninety-nine thousand six hundred sixty-six | match | Exact match. |
| 254351348 | two hundred fifty-four million three hundred fifty-one thousand three hundred forty-eight | two hundred fifty-four million three hundred fifty-one thousand three hundred forty-eight | match | Exact match. |
| 324638818630 | three hundred twenty-four billion six hundred thirty-eight million eight hundred eighteen thousand six hundred thirty | three hundred twenty-four billion six hundred thirty-eight million eight hundred eighteen thousand six hundred thirty | match | Exact match. |
| 24 | twenty-four | twenty-four | match | Exact match. |
| 994 | nine hundred ninety-four | nine hundred ninety-four | match | Exact match. |
| 29532 | twenty-nine thousand five hundred thirty-two | twenty-nine thousand five hundred thirty-two | match | Exact match. |
| 2427822 | two million four hundred twenty-seven thousand eight hundred twenty-two | two million four hundred twenty-seven thousand eight hundred twenty-two | match | Exact match. |
| 749611280 | seven hundred forty-nine million six hundred eleven thousand two hundred eighty | seven hundred forty-nine million six hundred eleven thousand two hundred eighty | match | Exact match. |
| 623046688962 | six hundred twenty-three billion forty-six million six hundred eighty-eight thousand nine hundred sixty-two | six hundred twenty-three billion forty-six million six hundred eighty-eight thousand nine hundred sixty-two | match | Exact match. |
| 64 | sixty-four | sixty-four | match | Exact match. |
| 10968 | ten thousand nine hundred sixty-eight | ten thousand nine hundred sixty-eight | match | Exact match. |
| 4884522 | four million eight hundred eighty-four thousand five hundred twenty-two | four million eight hundred eighty-four thousand five hundred twenty-two | match | Exact match. |
| 642683756 | six hundred forty-two million six hundred eighty-three thousand seven hundred fifty-six | six hundred forty-two million six hundred eighty-three thousand seven hundred fifty-six | match | Exact match. |
| 263643234686 | two hundred sixty-three billion six hundred forty-three million two hundred thirty-four thousand six hundred eighty-six | two hundred sixty-three billion six hundred forty-three million two hundred thirty-four thousand six hundred eighty-six | match | Exact match. |
| 482 | four hundred eighty-two | four hundred eighty-two | match | Exact match. |
| 26324 | twenty-six thousand three hundred twenty-four | twenty-six thousand three hundred twenty-four | match | Exact match. |
| 9416038 | nine million four hundred sixteen thousand thirty-eight | nine million four hundred sixteen thousand thirty-eight | match | Exact match. |
| 565402376 | five hundred sixty-five million four hundred two thousand three hundred seventy-six | five hundred sixty-five million four hundred two thousand three hundred seventy-six | match | Exact match. |
| 785078067066 | seven hundred eighty-five billion seventy-eight million sixty-seven thousand sixty-six | seven hundred eighty-five billion seventy-eight million sixty-seven thousand sixty-six | match | Exact match. |
| 798 | seven hundred ninety-eight | seven hundred ninety-eight | match | Exact match. |
| 42288 | forty-two thousand two hundred eighty-eight | forty-two thousand two hundred eighty-eight | match | Exact match. |
| 6326370 | six million three hundred twenty-six thousand three hundred seventy | six million three hundred twenty-six thousand three hundred seventy | match | Exact match. |
| 200002020 | two hundred million two thousand twenty | two hundred million two thousand twenty | match | Exact match. |
| 570149832374 | five hundred seventy billion one hundred forty-nine million eight hundred thirty-two thousand three hundred seventy-four | five hundred seventy billion one hundred forty-nine million eight hundred thirty-two thousand three hundred seventy-four | match | Exact match. |
| 48 | forty-eight | forty-eight | match | Exact match. |
| 730 | seven hundred thirty | seven hundred thirty | match | Exact match. |
| 27052 | twenty-seven thousand fifty-two | twenty-seven thousand fifty-two | match | Exact match. |
| 524446 | five hundred twenty-four thousand four hundred forty-six | five hundred twenty-four thousand four hundred forty-six | match | Exact match. |
| 943709184 | nine hundred forty-three million seven hundred nine thousand one hundred eighty-four | nine hundred forty-three million seven hundred nine thousand one hundred eighty-four | match | Exact match. |
| 87661261618 | eighty-seven billion six hundred sixty-one million two hundred sixty-one thousand six hundred eighteen | eighty-seven billion six hundred sixty-one million two hundred sixty-one thousand six hundred eighteen | match | Exact match. |
| 998 | nine hundred ninety-eight | nine hundred ninety-eight | match | Exact match. |
| 1672 | one thousand six hundred seventy-two | one thousand six hundred seventy-two | match | Exact match. |
| 9472410 | nine million four hundred seventy-two thousand four hundred ten | nine million four hundred seventy-two thousand four hundred ten | match | Exact match. |
| 192648540 | one hundred ninety-two million six hundred forty-eight thousand five hundred forty | one hundred ninety-two million six hundred forty-eight thousand five hundred forty | match | Exact match. |
| 921549914350 | nine hundred twenty-one billion five hundred forty-nine million nine hundred fourteen thousand three hundred fifty | nine hundred twenty-one billion five hundred forty-nine million nine hundred fourteen thousand three hundred fifty | match | Exact match. |
| 56 | fifty-six | fifty-six | match | Exact match. |
| 954 | nine hundred fifty-four | nine hundred fifty-four | match | Exact match. |
| 75300 | seventy-five thousand three hundred | seventy-five thousand three hundred | match | Exact match. |
| 2206550 | two million two hundred six thousand five hundred fifty | two million two hundred six thousand five hundred fifty | match | Exact match. |
| 52396536 | fifty-two million three hundred ninety-six thousand five hundred thirty-six | fifty-two million three hundred ninety-six thousand five hundred thirty-six | match | Exact match. |
| 579085519850 | five hundred seventy-nine billion eighty-five million five hundred nineteen thousand eight hundred fifty | five hundred seventy-nine billion eighty-five million five hundred nineteen thousand eight hundred fifty | match | Exact match. |
| 710 | seven hundred ten | seven hundred ten | match | Exact match. |
| 76032 | seventy-six thousand thirty-two | seventy-six thousand thirty-two | match | Exact match. |
| 6477394 | six million four hundred seventy-seven thousand three hundred ninety-four | six million four hundred seventy-seven thousand three hundred ninety-four | match | Exact match. |
| 655338452 | six hundred fifty-five million three hundred thirty-eight thousand four hundred fifty-two | six hundred fifty-five million three hundred thirty-eight thousand four hundred fifty-two | match | Exact match. |
| 376926392358 | three hundred seventy-six billion nine hundred twenty-six million three hundred ninety-two thousand three hundred fifty-eight | three hundred seventy-six billion nine hundred twenty-six million three hundred ninety-two thousand three hundred fifty-eight | match | Exact match. |
| 72 | seventy-two | seventy-two | match | Exact match. |
| 746 | seven hundred forty-six | seven hundred forty-six | match | Exact match. |
| 220 | two hundred twenty | two hundred twenty | match | Exact match. |
| 8373518 | eight million three hundred seventy-three thousand five hundred eighteen | eight million three hundred seventy-three thousand five hundred eighteen | match | Exact match. |
| 783839984 | seven hundred eighty-three million eight hundred thirty-nine thousand nine hundred eighty-four | seven hundred eighty-three million eight hundred thirty-nine thousand nine hundred eighty-four | match | Exact match. |
| 412484295074 | four hundred twelve billion four hundred eighty-four million two hundred ninety-five thousand seventy-four | four hundred twelve billion four hundred eighty-four million two hundred ninety-five thousand seventy-four | match | Exact match. |
| 622 | six hundred twenty-two | six hundred twenty-two | match | Exact match. |
| 30872 | thirty thousand eight hundred seventy-two | thirty thousand eight hundred seventy-two | match | Exact match. |
| 5769354 | five million seven hundred sixty-nine thousand three hundred fifty-four | five million seven hundred sixty-nine thousand three hundred fifty-four | match | Exact match. |
| 157618508 | one hundred fifty-seven million six hundred eighteen thousand five hundred eight | one hundred fifty-seven million six hundred eighteen thousand five hundred eight | match | Exact match. |
| 974320186462 | nine hundred seventy-four billion three hundred twenty million one hundred eighty-six thousand four hundred sixty-two | nine hundred seventy-four billion three hundred twenty million one hundred eighty-six thousand four hundred sixty-two | match | Exact match. |
| 626 | six hundred twenty-six | six hundred twenty-six | match | Exact match. |
| 42836 | forty-two thousand eight hundred thirty-six | forty-two thousand eight hundred thirty-six | match | Exact match. |
| 4750150 | four million seven hundred fifty thousand one hundred fifty | four million seven hundred fifty thousand one hundred fifty | match | Exact match. |
| 579496680 | five hundred seventy-nine million four hundred ninety-six thousand six hundred eighty | five hundred seventy-nine million four hundred ninety-six thousand six hundred eighty | match | Exact match. |
| 603873627226 | six hundred three billion eight hundred seventy-three million six hundred twenty-seven thousand two hundred twenty-six | six hundred three billion eight hundred seventy-three million six hundred twenty-seven thousand two hundred twenty-six | match | Exact match. |
| 44 | forty-four | forty-four | match | Exact match. |
| 390 | three hundred ninety | three hundred ninety | match | Exact match. |
| 39216 | thirty-nine thousand two hundred sixteen | thirty-nine thousand two hundred sixteen | match | Exact match. |
| 8760386 | eight million seven hundred sixty thousand three hundred eighty-six | eight million seven hundred sixty thousand three hundred eighty-six | match | Exact match. |
| 28697540 | twenty-eight million six hundred ninety-seven thousand five hundred forty | twenty-eight million six hundred ninety-seven thousand five hundred forty | match | Exact match. |
| 160169819542 | one hundred sixty billion one hundred sixty-nine million eight hundred nineteen thousand five hundred forty-two | one hundred sixty billion one hundred sixty-nine million eight hundred nineteen thousand five hundred forty-two | match | Exact match. |
| 68 | sixty-eight | sixty-eight | match | Exact match. |
| 658 | six hundred fifty-eight | six hundred fifty-eight | match | Exact match. |
| 94572 | ninety-four thousand five hundred seventy-two | ninety-four thousand five hundred seventy-two | match | Exact match. |
| 1998206 | one million nine hundred ninety-eight thousand two hundred six | one million nine hundred ninety-eight thousand two hundred six | match | Exact match. |
| 423018464 | four hundred twenty-three million eighteen thousand four hundred sixty-four | four hundred twenty-three million eighteen thousand four hundred sixty-four | match | Exact match. |
| 587787609106 | five hundred eighty-seven billion seven hundred eighty-seven million six hundred nine thousand one hundred six | five hundred eighty-seven billion seven hundred eighty-seven million six hundred nine thousand one hundred six | match | Exact match. |
| 32 | thirty-two | thirty-two | match | Exact match. |
| 174 | one hundred seventy-four | one hundred seventy-four | match | Exact match. |
| 37352 | thirty-seven thousand three hundred fifty-two | thirty-seven thousand three hundred fifty-two | match | Exact match. |
| 7057658 | seven million fifty-seven thousand six hundred fifty-eight | seven million fifty-seven thousand six hundred fifty-eight | match | Exact match. |
| 578749756 | five hundred seventy-eight million seven hundred forty-nine thousand seven hundred fifty-six | five hundred seventy-eight million seven hundred forty-nine thousand seven hundred fifty-six | match | Exact match. |
| 107932625870 | one hundred seven billion nine hundred thirty-two million six hundred twenty-five thousand eight hundred seventy | one hundred seven billion nine hundred thirty-two million six hundred twenty-five thousand eight hundred seventy | match | Exact match. |
| 274 | two hundred seventy-four | two hundred seventy-four | match | Exact match. |
| 97508 | ninety-seven thousand five hundred eight | ninety-seven thousand five hundred eight | match | Exact match. |
| 2126006 | two million one hundred twenty-six thousand six | two million one hundred twenty-six thousand six | match | Exact match. |
| 484543448 | four hundred eighty-four million five hundred forty-three thousand four hundred forty-eight | four hundred eighty-four million five hundred forty-three thousand four hundred forty-eight | match | Exact match. |
| 147518820554 | one hundred forty-seven billion five hundred eighteen million eight hundred twenty thousand five hundred fifty-four | one hundred forty-seven billion five hundred eighteen million eight hundred twenty thousand five hundred fifty-four | match | Exact match. |
| 92 | ninety-two | ninety-two | match | Exact match. |
| 77920 | seventy-seven thousand nine hundred twenty | seventy-seven thousand nine hundred twenty | match | Exact match. |
| 461874 | four hundred sixty-one thousand eight hundred seventy-four | four hundred sixty-one thousand eight hundred seventy-four | match | Exact match. |
| 88619956 | eighty-eight million six hundred nineteen thousand nine hundred fifty-six | eighty-eight million six hundred nineteen thousand nine hundred fifty-six | match | Exact match. |

## fr: all 200 comparisons

### Questions for the native speaker

- Are the listed integer forms and all 20 joined-currency takes natural, unambiguous and correctly pronounced in your preferred regional register?
- Does omitting the zero minor component sound natural for whole amounts, while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.

| Integer | Marra | ICU | Result | Reason |
|---:|---|---|---|---|
| 0 | zéro | zéro | match | Exact match. |
| 1 | un | un | match | Exact match. |
| 2 | deux | deux | match | Exact match. |
| 3 | trois | trois | match | Exact match. |
| 4 | quatre | quatre | match | Exact match. |
| 5 | cinq | cinq | match | Exact match. |
| 6 | six | six | match | Exact match. |
| 7 | sept | sept | match | Exact match. |
| 8 | huit | huit | match | Exact match. |
| 9 | neuf | neuf | match | Exact match. |
| 10 | dix | dix | match | Exact match. |
| 11 | onze | onze | match | Exact match. |
| 12 | douze | douze | match | Exact match. |
| 13 | treize | treize | match | Exact match. |
| 14 | quatorze | quatorze | match | Exact match. |
| 15 | quinze | quinze | match | Exact match. |
| 16 | seize | seize | match | Exact match. |
| 17 | dix-sept | dix-sept | match | Exact match. |
| 18 | dix-huit | dix-huit | match | Exact match. |
| 19 | dix-neuf | dix-neuf | match | Exact match. |
| 20 | vingt | vingt | match | Exact match. |
| 21 | vingt et un | vingt-et-un | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 29 | vingt-neuf | vingt-neuf | match | Exact match. |
| 30 | trente | trente | match | Exact match. |
| 31 | trente et un | trente-et-un | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 39 | trente-neuf | trente-neuf | match | Exact match. |
| 40 | quarante | quarante | match | Exact match. |
| 41 | quarante et un | quarante-et-un | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 49 | quarante-neuf | quarante-neuf | match | Exact match. |
| 50 | cinquante | cinquante | match | Exact match. |
| 51 | cinquante et un | cinquante-et-un | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 59 | cinquante-neuf | cinquante-neuf | match | Exact match. |
| 60 | soixante | soixante | match | Exact match. |
| 61 | soixante et un | soixante-et-un | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 69 | soixante-neuf | soixante-neuf | match | Exact match. |
| 70 | soixante-dix | soixante-dix | match | Exact match. |
| 71 | soixante et onze | soixante-et-onze | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 79 | soixante-dix-neuf | soixante-dix-neuf | match | Exact match. |
| 80 | quatre-vingts | quatre-vingts | match | Exact match. |
| 81 | quatre-vingt-un | quatre-vingt-un | match | Exact match. |
| 89 | quatre-vingt-neuf | quatre-vingt-neuf | match | Exact match. |
| 90 | quatre-vingt-dix | quatre-vingt-dix | match | Exact match. |
| 91 | quatre-vingt-onze | quatre-vingt-onze | match | Exact match. |
| 99 | quatre-vingt-dix-neuf | quatre-vingt-dix-neuf | match | Exact match. |
| 100 | cent | cent | match | Exact match. |
| 101 | cent un | cent un | match | Exact match. |
| 199 | cent quatre-vingt-dix-neuf | cent quatre-vingt-dix-neuf | match | Exact match. |
| 200 | deux cents | deux cents | match | Exact match. |
| 201 | deux cent un | deux cent un | match | Exact match. |
| 499 | quatre cent quatre-vingt-dix-neuf | quatre cent quatre-vingt-dix-neuf | match | Exact match. |
| 500 | cinq cents | cinq cents | match | Exact match. |
| 501 | cinq cent un | cinq cent un | match | Exact match. |
| 599 | cinq cent quatre-vingt-dix-neuf | cinq cent quatre-vingt-dix-neuf | match | Exact match. |
| 600 | six cents | six cents | match | Exact match. |
| 601 | six cent un | six cent un | match | Exact match. |
| 899 | huit cent quatre-vingt-dix-neuf | huit cent quatre-vingt-dix-neuf | match | Exact match. |
| 900 | neuf cents | neuf cents | match | Exact match. |
| 901 | neuf cent un | neuf cent un | match | Exact match. |
| 999 | neuf cent quatre-vingt-dix-neuf | neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 1000 | mille | mille | match | Exact match. |
| 1001 | mille un | mille un | match | Exact match. |
| 9999 | neuf mille neuf cent quatre-vingt-dix-neuf | neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 10000 | dix mille | dix mille | match | Exact match. |
| 10001 | dix mille un | dix mille un | match | Exact match. |
| 19999 | dix-neuf mille neuf cent quatre-vingt-dix-neuf | dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 20000 | vingt mille | vingt mille | match | Exact match. |
| 20001 | vingt mille un | vingt mille un | match | Exact match. |
| 20999 | vingt mille neuf cent quatre-vingt-dix-neuf | vingt mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 21000 | vingt et un mille | vingt-et-un mille | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 21001 | vingt et un mille un | vingt-et-un mille un | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 79999 | soixante-dix-neuf mille neuf cent quatre-vingt-dix-neuf | soixante-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 80000 | quatre-vingt mille | quatre-vingt mille | match | Exact match. |
| 80001 | quatre-vingt mille un | quatre-vingt mille un | match | Exact match. |
| 99999 | quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 100000 | cent mille | cent mille | match | Exact match. |
| 100001 | cent mille un | cent mille un | match | Exact match. |
| 199999 | cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 200000 | deux cent mille | deux cent mille | match | Exact match. |
| 200001 | deux cent mille un | deux cent mille un | match | Exact match. |
| 999999 | neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 1000000 | un million | un million | match | Exact match. |
| 1000001 | un million un | un million un | match | Exact match. |
| 9999999 | neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 10000000 | dix millions | dix millions | match | Exact match. |
| 10000001 | dix millions un | dix millions un | match | Exact match. |
| 99999999 | quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 100000000 | cent millions | cent millions | match | Exact match. |
| 100000001 | cent millions un | cent millions un | match | Exact match. |
| 999999999 | neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 1000000000 | un milliard | un milliard | match | Exact match. |
| 1000000001 | un milliard un | un milliard un | match | Exact match. |
| 9999999999 | neuf milliards neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | neuf milliards neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 10000000000 | dix milliards | dix milliards | match | Exact match. |
| 10000000001 | dix milliards un | dix milliards un | match | Exact match. |
| 99999999999 | quatre-vingt-dix-neuf milliards neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | quatre-vingt-dix-neuf milliards neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 100000000000 | cent milliards | cent milliards | match | Exact match. |
| 100000000001 | cent milliards un | cent milliards un | match | Exact match. |
| 999999999999 | neuf cent quatre-vingt-dix-neuf milliards neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | neuf cent quatre-vingt-dix-neuf milliards neuf cent quatre-vingt-dix-neuf millions neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf | match | Exact match. |
| 606 | six cent six | six cent six | match | Exact match. |
| 28968 | vingt-huit mille neuf cent soixante-huit | vingt-huit mille neuf cent soixante-huit | match | Exact match. |
| 9804474 | neuf millions huit cent quatre mille quatre cent soixante-quatorze | neuf millions huit cent quatre mille quatre cent soixante-quatorze | match | Exact match. |
| 192177532 | cent quatre-vingt-douze millions cent soixante-dix-sept mille cinq cent trente-deux | cent quatre-vingt-douze millions cent soixante-dix-sept mille cinq cent trente-deux | match | Exact match. |
| 551567238670 | cinq cent cinquante et un milliards cinq cent soixante-sept millions deux cent trente-huit mille six cent soixante-dix | cinq cent cinquante-et-un milliards cinq cent soixante-sept millions deux cent trente-huit mille six cent soixante-dix | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 52 | cinquante-deux | cinquante-deux | match | Exact match. |
| 682 | six cent quatre-vingt-deux | six cent quatre-vingt-deux | match | Exact match. |
| 4804 | quatre mille huit cent quatre | quatre mille huit cent quatre | match | Exact match. |
| 1549430 | un million cinq cent quarante-neuf mille quatre cent trente | un million cinq cent quarante-neuf mille quatre cent trente | match | Exact match. |
| 966955032 | neuf cent soixante-six millions neuf cent cinquante-cinq mille trente-deux | neuf cent soixante-six millions neuf cent cinquante-cinq mille trente-deux | match | Exact match. |
| 339808290570 | trois cent trente-neuf milliards huit cent huit millions deux cent quatre-vingt-dix mille cinq cent soixante-dix | trois cent trente-neuf milliards huit cent huit millions deux cent quatre-vingt-dix mille cinq cent soixante-dix | match | Exact match. |
| 36 | trente-six | trente-six | match | Exact match. |
| 14624 | quatorze mille six cent vingt-quatre | quatorze mille six cent vingt-quatre | match | Exact match. |
| 999666 | neuf cent quatre-vingt-dix-neuf mille six cent soixante-six | neuf cent quatre-vingt-dix-neuf mille six cent soixante-six | match | Exact match. |
| 254351348 | deux cent cinquante-quatre millions trois cent cinquante et un mille trois cent quarante-huit | deux cent cinquante-quatre millions trois cent cinquante-et-un mille trois cent quarante-huit | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 324638818630 | trois cent vingt-quatre milliards six cent trente-huit millions huit cent dix-huit mille six cent trente | trois cent vingt-quatre milliards six cent trente-huit millions huit cent dix-huit mille six cent trente | match | Exact match. |
| 24 | vingt-quatre | vingt-quatre | match | Exact match. |
| 994 | neuf cent quatre-vingt-quatorze | neuf cent quatre-vingt-quatorze | match | Exact match. |
| 29532 | vingt-neuf mille cinq cent trente-deux | vingt-neuf mille cinq cent trente-deux | match | Exact match. |
| 2427822 | deux millions quatre cent vingt-sept mille huit cent vingt-deux | deux millions quatre cent vingt-sept mille huit cent vingt-deux | match | Exact match. |
| 749611280 | sept cent quarante-neuf millions six cent onze mille deux cent quatre-vingts | sept cent quarante-neuf millions six cent onze mille deux cent quatre-vingts | match | Exact match. |
| 623046688962 | six cent vingt-trois milliards quarante-six millions six cent quatre-vingt-huit mille neuf cent soixante-deux | six cent vingt-trois milliards quarante-six millions six cent quatre-vingt-huit mille neuf cent soixante-deux | match | Exact match. |
| 64 | soixante-quatre | soixante-quatre | match | Exact match. |
| 10968 | dix mille neuf cent soixante-huit | dix mille neuf cent soixante-huit | match | Exact match. |
| 4884522 | quatre millions huit cent quatre-vingt-quatre mille cinq cent vingt-deux | quatre millions huit cent quatre-vingt-quatre mille cinq cent vingt-deux | match | Exact match. |
| 642683756 | six cent quarante-deux millions six cent quatre-vingt-trois mille sept cent cinquante-six | six cent quarante-deux millions six cent quatre-vingt-trois mille sept cent cinquante-six | match | Exact match. |
| 263643234686 | deux cent soixante-trois milliards six cent quarante-trois millions deux cent trente-quatre mille six cent quatre-vingt-six | deux cent soixante-trois milliards six cent quarante-trois millions deux cent trente-quatre mille six cent quatre-vingt-six | match | Exact match. |
| 482 | quatre cent quatre-vingt-deux | quatre cent quatre-vingt-deux | match | Exact match. |
| 26324 | vingt-six mille trois cent vingt-quatre | vingt-six mille trois cent vingt-quatre | match | Exact match. |
| 9416038 | neuf millions quatre cent seize mille trente-huit | neuf millions quatre cent seize mille trente-huit | match | Exact match. |
| 565402376 | cinq cent soixante-cinq millions quatre cent deux mille trois cent soixante-seize | cinq cent soixante-cinq millions quatre cent deux mille trois cent soixante-seize | match | Exact match. |
| 785078067066 | sept cent quatre-vingt-cinq milliards soixante-dix-huit millions soixante-sept mille soixante-six | sept cent quatre-vingt-cinq milliards soixante-dix-huit millions soixante-sept mille soixante-six | match | Exact match. |
| 798 | sept cent quatre-vingt-dix-huit | sept cent quatre-vingt-dix-huit | match | Exact match. |
| 42288 | quarante-deux mille deux cent quatre-vingt-huit | quarante-deux mille deux cent quatre-vingt-huit | match | Exact match. |
| 6326370 | six millions trois cent vingt-six mille trois cent soixante-dix | six millions trois cent vingt-six mille trois cent soixante-dix | match | Exact match. |
| 200002020 | deux cents millions deux mille vingt | deux cent millions deux mille vingt | mismatch | Agreement: Marra keeps plural cents before million/milliard nouns (OQLF); ICU uses cent. |
| 570149832374 | cinq cent soixante-dix milliards cent quarante-neuf millions huit cent trente-deux mille trois cent soixante-quatorze | cinq cent soixante-dix milliards cent quarante-neuf millions huit cent trente-deux mille trois cent soixante-quatorze | match | Exact match. |
| 48 | quarante-huit | quarante-huit | match | Exact match. |
| 730 | sept cent trente | sept cent trente | match | Exact match. |
| 27052 | vingt-sept mille cinquante-deux | vingt-sept mille cinquante-deux | match | Exact match. |
| 524446 | cinq cent vingt-quatre mille quatre cent quarante-six | cinq cent vingt-quatre mille quatre cent quarante-six | match | Exact match. |
| 943709184 | neuf cent quarante-trois millions sept cent neuf mille cent quatre-vingt-quatre | neuf cent quarante-trois millions sept cent neuf mille cent quatre-vingt-quatre | match | Exact match. |
| 87661261618 | quatre-vingt-sept milliards six cent soixante et un millions deux cent soixante et un mille six cent dix-huit | quatre-vingt-sept milliards six cent soixante-et-un millions deux cent soixante-et-un mille six cent dix-huit | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 998 | neuf cent quatre-vingt-dix-huit | neuf cent quatre-vingt-dix-huit | match | Exact match. |
| 1672 | mille six cent soixante-douze | mille six cent soixante-douze | match | Exact match. |
| 9472410 | neuf millions quatre cent soixante-douze mille quatre cent dix | neuf millions quatre cent soixante-douze mille quatre cent dix | match | Exact match. |
| 192648540 | cent quatre-vingt-douze millions six cent quarante-huit mille cinq cent quarante | cent quatre-vingt-douze millions six cent quarante-huit mille cinq cent quarante | match | Exact match. |
| 921549914350 | neuf cent vingt et un milliards cinq cent quarante-neuf millions neuf cent quatorze mille trois cent cinquante | neuf cent vingt-et-un milliards cinq cent quarante-neuf millions neuf cent quatorze mille trois cent cinquante | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 56 | cinquante-six | cinquante-six | match | Exact match. |
| 954 | neuf cent cinquante-quatre | neuf cent cinquante-quatre | match | Exact match. |
| 75300 | soixante-quinze mille trois cents | soixante-quinze mille trois cents | match | Exact match. |
| 2206550 | deux millions deux cent six mille cinq cent cinquante | deux millions deux cent six mille cinq cent cinquante | match | Exact match. |
| 52396536 | cinquante-deux millions trois cent quatre-vingt-seize mille cinq cent trente-six | cinquante-deux millions trois cent quatre-vingt-seize mille cinq cent trente-six | match | Exact match. |
| 579085519850 | cinq cent soixante-dix-neuf milliards quatre-vingt-cinq millions cinq cent dix-neuf mille huit cent cinquante | cinq cent soixante-dix-neuf milliards quatre-vingt-cinq millions cinq cent dix-neuf mille huit cent cinquante | match | Exact match. |
| 710 | sept cent dix | sept cent dix | match | Exact match. |
| 76032 | soixante-seize mille trente-deux | soixante-seize mille trente-deux | match | Exact match. |
| 6477394 | six millions quatre cent soixante-dix-sept mille trois cent quatre-vingt-quatorze | six millions quatre cent soixante-dix-sept mille trois cent quatre-vingt-quatorze | match | Exact match. |
| 655338452 | six cent cinquante-cinq millions trois cent trente-huit mille quatre cent cinquante-deux | six cent cinquante-cinq millions trois cent trente-huit mille quatre cent cinquante-deux | match | Exact match. |
| 376926392358 | trois cent soixante-seize milliards neuf cent vingt-six millions trois cent quatre-vingt-douze mille trois cent cinquante-huit | trois cent soixante-seize milliards neuf cent vingt-six millions trois cent quatre-vingt-douze mille trois cent cinquante-huit | match | Exact match. |
| 72 | soixante-douze | soixante-douze | match | Exact match. |
| 746 | sept cent quarante-six | sept cent quarante-six | match | Exact match. |
| 220 | deux cent vingt | deux cent vingt | match | Exact match. |
| 8373518 | huit millions trois cent soixante-treize mille cinq cent dix-huit | huit millions trois cent soixante-treize mille cinq cent dix-huit | match | Exact match. |
| 783839984 | sept cent quatre-vingt-trois millions huit cent trente-neuf mille neuf cent quatre-vingt-quatre | sept cent quatre-vingt-trois millions huit cent trente-neuf mille neuf cent quatre-vingt-quatre | match | Exact match. |
| 412484295074 | quatre cent douze milliards quatre cent quatre-vingt-quatre millions deux cent quatre-vingt-quinze mille soixante-quatorze | quatre cent douze milliards quatre cent quatre-vingt-quatre millions deux cent quatre-vingt-quinze mille soixante-quatorze | match | Exact match. |
| 622 | six cent vingt-deux | six cent vingt-deux | match | Exact match. |
| 30872 | trente mille huit cent soixante-douze | trente mille huit cent soixante-douze | match | Exact match. |
| 5769354 | cinq millions sept cent soixante-neuf mille trois cent cinquante-quatre | cinq millions sept cent soixante-neuf mille trois cent cinquante-quatre | match | Exact match. |
| 157618508 | cent cinquante-sept millions six cent dix-huit mille cinq cent huit | cent cinquante-sept millions six cent dix-huit mille cinq cent huit | match | Exact match. |
| 974320186462 | neuf cent soixante-quatorze milliards trois cent vingt millions cent quatre-vingt-six mille quatre cent soixante-deux | neuf cent soixante-quatorze milliards trois cent vingt millions cent quatre-vingt-six mille quatre cent soixante-deux | match | Exact match. |
| 626 | six cent vingt-six | six cent vingt-six | match | Exact match. |
| 42836 | quarante-deux mille huit cent trente-six | quarante-deux mille huit cent trente-six | match | Exact match. |
| 4750150 | quatre millions sept cent cinquante mille cent cinquante | quatre millions sept cent cinquante mille cent cinquante | match | Exact match. |
| 579496680 | cinq cent soixante-dix-neuf millions quatre cent quatre-vingt-seize mille six cent quatre-vingts | cinq cent soixante-dix-neuf millions quatre cent quatre-vingt-seize mille six cent quatre-vingts | match | Exact match. |
| 603873627226 | six cent trois milliards huit cent soixante-treize millions six cent vingt-sept mille deux cent vingt-six | six cent trois milliards huit cent soixante-treize millions six cent vingt-sept mille deux cent vingt-six | match | Exact match. |
| 44 | quarante-quatre | quarante-quatre | match | Exact match. |
| 390 | trois cent quatre-vingt-dix | trois cent quatre-vingt-dix | match | Exact match. |
| 39216 | trente-neuf mille deux cent seize | trente-neuf mille deux cent seize | match | Exact match. |
| 8760386 | huit millions sept cent soixante mille trois cent quatre-vingt-six | huit millions sept cent soixante mille trois cent quatre-vingt-six | match | Exact match. |
| 28697540 | vingt-huit millions six cent quatre-vingt-dix-sept mille cinq cent quarante | vingt-huit millions six cent quatre-vingt-dix-sept mille cinq cent quarante | match | Exact match. |
| 160169819542 | cent soixante milliards cent soixante-neuf millions huit cent dix-neuf mille cinq cent quarante-deux | cent soixante milliards cent soixante-neuf millions huit cent dix-neuf mille cinq cent quarante-deux | match | Exact match. |
| 68 | soixante-huit | soixante-huit | match | Exact match. |
| 658 | six cent cinquante-huit | six cent cinquante-huit | match | Exact match. |
| 94572 | quatre-vingt-quatorze mille cinq cent soixante-douze | quatre-vingt-quatorze mille cinq cent soixante-douze | match | Exact match. |
| 1998206 | un million neuf cent quatre-vingt-dix-huit mille deux cent six | un million neuf cent quatre-vingt-dix-huit mille deux cent six | match | Exact match. |
| 423018464 | quatre cent vingt-trois millions dix-huit mille quatre cent soixante-quatre | quatre cent vingt-trois millions dix-huit mille quatre cent soixante-quatre | match | Exact match. |
| 587787609106 | cinq cent quatre-vingt-sept milliards sept cent quatre-vingt-sept millions six cent neuf mille cent six | cinq cent quatre-vingt-sept milliards sept cent quatre-vingt-sept millions six cent neuf mille cent six | match | Exact match. |
| 32 | trente-deux | trente-deux | match | Exact match. |
| 174 | cent soixante-quatorze | cent soixante-quatorze | match | Exact match. |
| 37352 | trente-sept mille trois cent cinquante-deux | trente-sept mille trois cent cinquante-deux | match | Exact match. |
| 7057658 | sept millions cinquante-sept mille six cent cinquante-huit | sept millions cinquante-sept mille six cent cinquante-huit | match | Exact match. |
| 578749756 | cinq cent soixante-dix-huit millions sept cent quarante-neuf mille sept cent cinquante-six | cinq cent soixante-dix-huit millions sept cent quarante-neuf mille sept cent cinquante-six | match | Exact match. |
| 107932625870 | cent sept milliards neuf cent trente-deux millions six cent vingt-cinq mille huit cent soixante-dix | cent sept milliards neuf cent trente-deux millions six cent vingt-cinq mille huit cent soixante-dix | match | Exact match. |
| 274 | deux cent soixante-quatorze | deux cent soixante-quatorze | match | Exact match. |
| 97508 | quatre-vingt-dix-sept mille cinq cent huit | quatre-vingt-dix-sept mille cinq cent huit | match | Exact match. |
| 2126006 | deux millions cent vingt-six mille six | deux millions cent vingt-six mille six | match | Exact match. |
| 484543448 | quatre cent quatre-vingt-quatre millions cinq cent quarante-trois mille quatre cent quarante-huit | quatre cent quatre-vingt-quatre millions cinq cent quarante-trois mille quatre cent quarante-huit | match | Exact match. |
| 147518820554 | cent quarante-sept milliards cinq cent dix-huit millions huit cent vingt mille cinq cent cinquante-quatre | cent quarante-sept milliards cinq cent dix-huit millions huit cent vingt mille cinq cent cinquante-quatre | match | Exact match. |
| 92 | quatre-vingt-douze | quatre-vingt-douze | match | Exact match. |
| 77920 | soixante-dix-sept mille neuf cent vingt | soixante-dix-sept mille neuf cent vingt | match | Exact match. |
| 461874 | quatre cent soixante et un mille huit cent soixante-quatorze | quatre cent soixante-et-un mille huit cent soixante-quatorze | mismatch | Orthography: traditional et spacing in Marra; ICU uses et hyphens. |
| 88619956 | quatre-vingt-huit millions six cent dix-neuf mille neuf cent cinquante-six | quatre-vingt-huit millions six cent dix-neuf mille neuf cent cinquante-six | match | Exact match. |

## sw: all 200 comparisons

### Questions for the native speaker

- For 1,001, is `elfu moja na moja` preferable to the current ICU-style `elfu moja, moja`? Please check whether the connector can obscure a thousand coefficient when the remainder is read aloud.
- For 100,000, is `laki moja` preferable to the current `elfu mia moja`, and should that preference apply to the other lakh-sized values in joined amounts? The current ICU-style forms are unchanged pending your answer.
- Does omitting the zero minor component sound natural for whole amounts, while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.

| Integer | Marra | ICU | Result | Reason |
|---:|---|---|---|---|
| 0 | sifuri | sifuri | match | Exact match. |
| 1 | moja | moja | match | Exact match. |
| 2 | mbili | mbili | match | Exact match. |
| 3 | tatu | tatu | match | Exact match. |
| 4 | nne | nne | match | Exact match. |
| 5 | tano | tano | match | Exact match. |
| 6 | sita | sita | match | Exact match. |
| 7 | saba | saba | match | Exact match. |
| 8 | nane | nane | match | Exact match. |
| 9 | tisa | tisa | match | Exact match. |
| 10 | kumi | kumi | match | Exact match. |
| 11 | kumi na moja | kumi na moja | match | Exact match. |
| 12 | kumi na mbili | kumi na mbili | match | Exact match. |
| 13 | kumi na tatu | kumi na tatu | match | Exact match. |
| 14 | kumi na nne | kumi na nne | match | Exact match. |
| 15 | kumi na tano | kumi na tano | match | Exact match. |
| 16 | kumi na sita | kumi na sita | match | Exact match. |
| 17 | kumi na saba | kumi na saba | match | Exact match. |
| 18 | kumi na nane | kumi na nane | match | Exact match. |
| 19 | kumi na tisa | kumi na tisa | match | Exact match. |
| 20 | ishirini | ishirini | match | Exact match. |
| 21 | ishirini na moja | ishirini na moja | match | Exact match. |
| 29 | ishirini na tisa | ishirini na tisa | match | Exact match. |
| 30 | thelathini | thelathini | match | Exact match. |
| 31 | thelathini na moja | thelathini na moja | match | Exact match. |
| 39 | thelathini na tisa | thelathini na tisa | match | Exact match. |
| 40 | arobaini | arobaini | match | Exact match. |
| 41 | arobaini na moja | arobaini na moja | match | Exact match. |
| 49 | arobaini na tisa | arobaini na tisa | match | Exact match. |
| 50 | hamsini | hamsini | match | Exact match. |
| 51 | hamsini na moja | hamsini na moja | match | Exact match. |
| 59 | hamsini na tisa | hamsini na tisa | match | Exact match. |
| 60 | sitini | sitini | match | Exact match. |
| 61 | sitini na moja | sitini na moja | match | Exact match. |
| 69 | sitini na tisa | sitini na tisa | match | Exact match. |
| 70 | sabini | sabini | match | Exact match. |
| 71 | sabini na moja | sabini na moja | match | Exact match. |
| 79 | sabini na tisa | sabini na tisa | match | Exact match. |
| 80 | themanini | themanini | match | Exact match. |
| 81 | themanini na moja | themanini na moja | match | Exact match. |
| 89 | themanini na tisa | themanini na tisa | match | Exact match. |
| 90 | tisini | tisini | match | Exact match. |
| 91 | tisini na moja | tisini na moja | match | Exact match. |
| 99 | tisini na tisa | tisini na tisa | match | Exact match. |
| 100 | mia moja | mia moja | match | Exact match. |
| 101 | mia moja na moja | mia moja na moja | match | Exact match. |
| 199 | mia moja na tisini na tisa | mia moja na tisini na tisa | match | Exact match. |
| 200 | mia mbili | mia mbili | match | Exact match. |
| 201 | mia mbili na moja | mia mbili na moja | match | Exact match. |
| 499 | mia nne na tisini na tisa | mia nne na tisini na tisa | match | Exact match. |
| 500 | mia tano | mia tano | match | Exact match. |
| 501 | mia tano na moja | mia tano na moja | match | Exact match. |
| 599 | mia tano na tisini na tisa | mia tano na tisini na tisa | match | Exact match. |
| 600 | mia sita | mia sita | match | Exact match. |
| 601 | mia sita na moja | mia sita na moja | match | Exact match. |
| 899 | mia nane na tisini na tisa | mia nane na tisini na tisa | match | Exact match. |
| 900 | mia tisa | mia tisa | match | Exact match. |
| 901 | mia tisa na moja | mia tisa na moja | match | Exact match. |
| 999 | mia tisa na tisini na tisa | mia tisa na tisini na tisa | match | Exact match. |
| 1000 | elfu moja | elfu moja | match | Exact match. |
| 1001 | elfu moja, moja | elfu moja, moja | match | Exact match. |
| 9999 | elfu tisa, mia tisa na tisini na tisa | elfu tisa, mia tisa na tisini na tisa | match | Exact match. |
| 10000 | elfu kumi | elfu kumi | match | Exact match. |
| 10001 | elfu kumi, moja | elfu kumi, moja | match | Exact match. |
| 19999 | elfu kumi na tisa, mia tisa na tisini na tisa | elfu kumi na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 20000 | elfu ishirini | elfu ishirini | match | Exact match. |
| 20001 | elfu ishirini, moja | elfu ishirini, moja | match | Exact match. |
| 20999 | elfu ishirini, mia tisa na tisini na tisa | elfu ishirini, mia tisa na tisini na tisa | match | Exact match. |
| 21000 | elfu ishirini na moja | elfu ishirini na moja | match | Exact match. |
| 21001 | elfu ishirini na moja, moja | elfu ishirini na moja, moja | match | Exact match. |
| 79999 | elfu sabini na tisa, mia tisa na tisini na tisa | elfu sabini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 80000 | elfu themanini | elfu themanini | match | Exact match. |
| 80001 | elfu themanini, moja | elfu themanini, moja | match | Exact match. |
| 99999 | elfu tisini na tisa, mia tisa na tisini na tisa | elfu tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 100000 | elfu mia moja | elfu mia moja | match | Exact match. |
| 100001 | elfu mia moja, moja | elfu mia moja, moja | match | Exact match. |
| 199999 | elfu mia moja na tisini na tisa, mia tisa na tisini na tisa | elfu mia moja na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 200000 | elfu mia mbili | elfu mia mbili | match | Exact match. |
| 200001 | elfu mia mbili, moja | elfu mia mbili, moja | match | Exact match. |
| 999999 | elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 1000000 | milioni moja | milioni moja | match | Exact match. |
| 1000001 | milioni moja, moja | milioni moja, moja | match | Exact match. |
| 9999999 | milioni tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | milioni tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 10000000 | milioni kumi | milioni kumi | match | Exact match. |
| 10000001 | milioni kumi, moja | milioni kumi, moja | match | Exact match. |
| 99999999 | milioni tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | milioni tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 100000000 | milioni mia moja | milioni mia moja | match | Exact match. |
| 100000001 | milioni mia moja, moja | milioni mia moja, moja | match | Exact match. |
| 999999999 | milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 1000000000 | bilioni moja | bilioni moja | match | Exact match. |
| 1000000001 | bilioni moja, moja | bilioni moja, moja | match | Exact match. |
| 9999999999 | bilioni tisa, milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | bilioni tisa, milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 10000000000 | bilioni kumi | bilioni kumi | match | Exact match. |
| 10000000001 | bilioni kumi, moja | bilioni kumi, moja | match | Exact match. |
| 99999999999 | bilioni tisini na tisa, milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | bilioni tisini na tisa, milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 100000000000 | bilioni mia moja | bilioni mia moja | match | Exact match. |
| 100000000001 | bilioni mia moja, moja | bilioni mia moja, moja | match | Exact match. |
| 999999999999 | bilioni mia tisa na tisini na tisa, milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | bilioni mia tisa na tisini na tisa, milioni mia tisa na tisini na tisa, elfu mia tisa na tisini na tisa, mia tisa na tisini na tisa | match | Exact match. |
| 606 | mia sita na sita | mia sita na sita | match | Exact match. |
| 28968 | elfu ishirini na nane, mia tisa na sitini na nane | elfu ishirini na nane, mia tisa na sitini na nane | match | Exact match. |
| 9804474 | milioni tisa, elfu mia nane na nne, mia nne na sabini na nne | milioni tisa, elfu mia nane na nne, mia nne na sabini na nne | match | Exact match. |
| 192177532 | milioni mia moja na tisini na mbili, elfu mia moja na sabini na saba, mia tano na thelathini na mbili | milioni mia moja na tisini na mbili, elfu mia moja na sabini na saba, mia tano na thelathini na mbili | match | Exact match. |
| 551567238670 | bilioni mia tano na hamsini na moja, milioni mia tano na sitini na saba, elfu mia mbili na thelathini na nane, mia sita na sabini | bilioni mia tano na hamsini na moja, milioni mia tano na sitini na saba, elfu mia mbili na thelathini na nane, mia sita na sabini | match | Exact match. |
| 52 | hamsini na mbili | hamsini na mbili | match | Exact match. |
| 682 | mia sita na themanini na mbili | mia sita na themanini na mbili | match | Exact match. |
| 4804 | elfu nne, mia nane na nne | elfu nne, mia nane na nne | match | Exact match. |
| 1549430 | milioni moja, elfu mia tano na arobaini na tisa, mia nne na thelathini | milioni moja, elfu mia tano na arobaini na tisa, mia nne na thelathini | match | Exact match. |
| 966955032 | milioni mia tisa na sitini na sita, elfu mia tisa na hamsini na tano, thelathini na mbili | milioni mia tisa na sitini na sita, elfu mia tisa na hamsini na tano, thelathini na mbili | match | Exact match. |
| 339808290570 | bilioni mia tatu na thelathini na tisa, milioni mia nane na nane, elfu mia mbili na tisini, mia tano na sabini | bilioni mia tatu na thelathini na tisa, milioni mia nane na nane, elfu mia mbili na tisini, mia tano na sabini | match | Exact match. |
| 36 | thelathini na sita | thelathini na sita | match | Exact match. |
| 14624 | elfu kumi na nne, mia sita na ishirini na nne | elfu kumi na nne, mia sita na ishirini na nne | match | Exact match. |
| 999666 | elfu mia tisa na tisini na tisa, mia sita na sitini na sita | elfu mia tisa na tisini na tisa, mia sita na sitini na sita | match | Exact match. |
| 254351348 | milioni mia mbili na hamsini na nne, elfu mia tatu na hamsini na moja, mia tatu na arobaini na nane | milioni mia mbili na hamsini na nne, elfu mia tatu na hamsini na moja, mia tatu na arobaini na nane | match | Exact match. |
| 324638818630 | bilioni mia tatu na ishirini na nne, milioni mia sita na thelathini na nane, elfu mia nane na kumi na nane, mia sita na thelathini | bilioni mia tatu na ishirini na nne, milioni mia sita na thelathini na nane, elfu mia nane na kumi na nane, mia sita na thelathini | match | Exact match. |
| 24 | ishirini na nne | ishirini na nne | match | Exact match. |
| 994 | mia tisa na tisini na nne | mia tisa na tisini na nne | match | Exact match. |
| 29532 | elfu ishirini na tisa, mia tano na thelathini na mbili | elfu ishirini na tisa, mia tano na thelathini na mbili | match | Exact match. |
| 2427822 | milioni mbili, elfu mia nne na ishirini na saba, mia nane na ishirini na mbili | milioni mbili, elfu mia nne na ishirini na saba, mia nane na ishirini na mbili | match | Exact match. |
| 749611280 | milioni mia saba na arobaini na tisa, elfu mia sita na kumi na moja, mia mbili na themanini | milioni mia saba na arobaini na tisa, elfu mia sita na kumi na moja, mia mbili na themanini | match | Exact match. |
| 623046688962 | bilioni mia sita na ishirini na tatu, milioni arobaini na sita, elfu mia sita na themanini na nane, mia tisa na sitini na mbili | bilioni mia sita na ishirini na tatu, milioni arobaini na sita, elfu mia sita na themanini na nane, mia tisa na sitini na mbili | match | Exact match. |
| 64 | sitini na nne | sitini na nne | match | Exact match. |
| 10968 | elfu kumi, mia tisa na sitini na nane | elfu kumi, mia tisa na sitini na nane | match | Exact match. |
| 4884522 | milioni nne, elfu mia nane na themanini na nne, mia tano na ishirini na mbili | milioni nne, elfu mia nane na themanini na nne, mia tano na ishirini na mbili | match | Exact match. |
| 642683756 | milioni mia sita na arobaini na mbili, elfu mia sita na themanini na tatu, mia saba na hamsini na sita | milioni mia sita na arobaini na mbili, elfu mia sita na themanini na tatu, mia saba na hamsini na sita | match | Exact match. |
| 263643234686 | bilioni mia mbili na sitini na tatu, milioni mia sita na arobaini na tatu, elfu mia mbili na thelathini na nne, mia sita na themanini na sita | bilioni mia mbili na sitini na tatu, milioni mia sita na arobaini na tatu, elfu mia mbili na thelathini na nne, mia sita na themanini na sita | match | Exact match. |
| 482 | mia nne na themanini na mbili | mia nne na themanini na mbili | match | Exact match. |
| 26324 | elfu ishirini na sita, mia tatu na ishirini na nne | elfu ishirini na sita, mia tatu na ishirini na nne | match | Exact match. |
| 9416038 | milioni tisa, elfu mia nne na kumi na sita, thelathini na nane | milioni tisa, elfu mia nne na kumi na sita, thelathini na nane | match | Exact match. |
| 565402376 | milioni mia tano na sitini na tano, elfu mia nne na mbili, mia tatu na sabini na sita | milioni mia tano na sitini na tano, elfu mia nne na mbili, mia tatu na sabini na sita | match | Exact match. |
| 785078067066 | bilioni mia saba na themanini na tano, milioni sabini na nane, elfu sitini na saba, sitini na sita | bilioni mia saba na themanini na tano, milioni sabini na nane, elfu sitini na saba, sitini na sita | match | Exact match. |
| 798 | mia saba na tisini na nane | mia saba na tisini na nane | match | Exact match. |
| 42288 | elfu arobaini na mbili, mia mbili na themanini na nane | elfu arobaini na mbili, mia mbili na themanini na nane | match | Exact match. |
| 6326370 | milioni sita, elfu mia tatu na ishirini na sita, mia tatu na sabini | milioni sita, elfu mia tatu na ishirini na sita, mia tatu na sabini | match | Exact match. |
| 200002020 | milioni mia mbili, elfu mbili, ishirini | milioni mia mbili, elfu mbili, ishirini | match | Exact match. |
| 570149832374 | bilioni mia tano na sabini, milioni mia moja na arobaini na tisa, elfu mia nane na thelathini na mbili, mia tatu na sabini na nne | bilioni mia tano na sabini, milioni mia moja na arobaini na tisa, elfu mia nane na thelathini na mbili, mia tatu na sabini na nne | match | Exact match. |
| 48 | arobaini na nane | arobaini na nane | match | Exact match. |
| 730 | mia saba na thelathini | mia saba na thelathini | match | Exact match. |
| 27052 | elfu ishirini na saba, hamsini na mbili | elfu ishirini na saba, hamsini na mbili | match | Exact match. |
| 524446 | elfu mia tano na ishirini na nne, mia nne na arobaini na sita | elfu mia tano na ishirini na nne, mia nne na arobaini na sita | match | Exact match. |
| 943709184 | milioni mia tisa na arobaini na tatu, elfu mia saba na tisa, mia moja na themanini na nne | milioni mia tisa na arobaini na tatu, elfu mia saba na tisa, mia moja na themanini na nne | match | Exact match. |
| 87661261618 | bilioni themanini na saba, milioni mia sita na sitini na moja, elfu mia mbili na sitini na moja, mia sita na kumi na nane | bilioni themanini na saba, milioni mia sita na sitini na moja, elfu mia mbili na sitini na moja, mia sita na kumi na nane | match | Exact match. |
| 998 | mia tisa na tisini na nane | mia tisa na tisini na nane | match | Exact match. |
| 1672 | elfu moja, mia sita na sabini na mbili | elfu moja, mia sita na sabini na mbili | match | Exact match. |
| 9472410 | milioni tisa, elfu mia nne na sabini na mbili, mia nne na kumi | milioni tisa, elfu mia nne na sabini na mbili, mia nne na kumi | match | Exact match. |
| 192648540 | milioni mia moja na tisini na mbili, elfu mia sita na arobaini na nane, mia tano na arobaini | milioni mia moja na tisini na mbili, elfu mia sita na arobaini na nane, mia tano na arobaini | match | Exact match. |
| 921549914350 | bilioni mia tisa na ishirini na moja, milioni mia tano na arobaini na tisa, elfu mia tisa na kumi na nne, mia tatu na hamsini | bilioni mia tisa na ishirini na moja, milioni mia tano na arobaini na tisa, elfu mia tisa na kumi na nne, mia tatu na hamsini | match | Exact match. |
| 56 | hamsini na sita | hamsini na sita | match | Exact match. |
| 954 | mia tisa na hamsini na nne | mia tisa na hamsini na nne | match | Exact match. |
| 75300 | elfu sabini na tano, mia tatu | elfu sabini na tano, mia tatu | match | Exact match. |
| 2206550 | milioni mbili, elfu mia mbili na sita, mia tano na hamsini | milioni mbili, elfu mia mbili na sita, mia tano na hamsini | match | Exact match. |
| 52396536 | milioni hamsini na mbili, elfu mia tatu na tisini na sita, mia tano na thelathini na sita | milioni hamsini na mbili, elfu mia tatu na tisini na sita, mia tano na thelathini na sita | match | Exact match. |
| 579085519850 | bilioni mia tano na sabini na tisa, milioni themanini na tano, elfu mia tano na kumi na tisa, mia nane na hamsini | bilioni mia tano na sabini na tisa, milioni themanini na tano, elfu mia tano na kumi na tisa, mia nane na hamsini | match | Exact match. |
| 710 | mia saba na kumi | mia saba na kumi | match | Exact match. |
| 76032 | elfu sabini na sita, thelathini na mbili | elfu sabini na sita, thelathini na mbili | match | Exact match. |
| 6477394 | milioni sita, elfu mia nne na sabini na saba, mia tatu na tisini na nne | milioni sita, elfu mia nne na sabini na saba, mia tatu na tisini na nne | match | Exact match. |
| 655338452 | milioni mia sita na hamsini na tano, elfu mia tatu na thelathini na nane, mia nne na hamsini na mbili | milioni mia sita na hamsini na tano, elfu mia tatu na thelathini na nane, mia nne na hamsini na mbili | match | Exact match. |
| 376926392358 | bilioni mia tatu na sabini na sita, milioni mia tisa na ishirini na sita, elfu mia tatu na tisini na mbili, mia tatu na hamsini na nane | bilioni mia tatu na sabini na sita, milioni mia tisa na ishirini na sita, elfu mia tatu na tisini na mbili, mia tatu na hamsini na nane | match | Exact match. |
| 72 | sabini na mbili | sabini na mbili | match | Exact match. |
| 746 | mia saba na arobaini na sita | mia saba na arobaini na sita | match | Exact match. |
| 220 | mia mbili na ishirini | mia mbili na ishirini | match | Exact match. |
| 8373518 | milioni nane, elfu mia tatu na sabini na tatu, mia tano na kumi na nane | milioni nane, elfu mia tatu na sabini na tatu, mia tano na kumi na nane | match | Exact match. |
| 783839984 | milioni mia saba na themanini na tatu, elfu mia nane na thelathini na tisa, mia tisa na themanini na nne | milioni mia saba na themanini na tatu, elfu mia nane na thelathini na tisa, mia tisa na themanini na nne | match | Exact match. |
| 412484295074 | bilioni mia nne na kumi na mbili, milioni mia nne na themanini na nne, elfu mia mbili na tisini na tano, sabini na nne | bilioni mia nne na kumi na mbili, milioni mia nne na themanini na nne, elfu mia mbili na tisini na tano, sabini na nne | match | Exact match. |
| 622 | mia sita na ishirini na mbili | mia sita na ishirini na mbili | match | Exact match. |
| 30872 | elfu thelathini, mia nane na sabini na mbili | elfu thelathini, mia nane na sabini na mbili | match | Exact match. |
| 5769354 | milioni tano, elfu mia saba na sitini na tisa, mia tatu na hamsini na nne | milioni tano, elfu mia saba na sitini na tisa, mia tatu na hamsini na nne | match | Exact match. |
| 157618508 | milioni mia moja na hamsini na saba, elfu mia sita na kumi na nane, mia tano na nane | milioni mia moja na hamsini na saba, elfu mia sita na kumi na nane, mia tano na nane | match | Exact match. |
| 974320186462 | bilioni mia tisa na sabini na nne, milioni mia tatu na ishirini, elfu mia moja na themanini na sita, mia nne na sitini na mbili | bilioni mia tisa na sabini na nne, milioni mia tatu na ishirini, elfu mia moja na themanini na sita, mia nne na sitini na mbili | match | Exact match. |
| 626 | mia sita na ishirini na sita | mia sita na ishirini na sita | match | Exact match. |
| 42836 | elfu arobaini na mbili, mia nane na thelathini na sita | elfu arobaini na mbili, mia nane na thelathini na sita | match | Exact match. |
| 4750150 | milioni nne, elfu mia saba na hamsini, mia moja na hamsini | milioni nne, elfu mia saba na hamsini, mia moja na hamsini | match | Exact match. |
| 579496680 | milioni mia tano na sabini na tisa, elfu mia nne na tisini na sita, mia sita na themanini | milioni mia tano na sabini na tisa, elfu mia nne na tisini na sita, mia sita na themanini | match | Exact match. |
| 603873627226 | bilioni mia sita na tatu, milioni mia nane na sabini na tatu, elfu mia sita na ishirini na saba, mia mbili na ishirini na sita | bilioni mia sita na tatu, milioni mia nane na sabini na tatu, elfu mia sita na ishirini na saba, mia mbili na ishirini na sita | match | Exact match. |
| 44 | arobaini na nne | arobaini na nne | match | Exact match. |
| 390 | mia tatu na tisini | mia tatu na tisini | match | Exact match. |
| 39216 | elfu thelathini na tisa, mia mbili na kumi na sita | elfu thelathini na tisa, mia mbili na kumi na sita | match | Exact match. |
| 8760386 | milioni nane, elfu mia saba na sitini, mia tatu na themanini na sita | milioni nane, elfu mia saba na sitini, mia tatu na themanini na sita | match | Exact match. |
| 28697540 | milioni ishirini na nane, elfu mia sita na tisini na saba, mia tano na arobaini | milioni ishirini na nane, elfu mia sita na tisini na saba, mia tano na arobaini | match | Exact match. |
| 160169819542 | bilioni mia moja na sitini, milioni mia moja na sitini na tisa, elfu mia nane na kumi na tisa, mia tano na arobaini na mbili | bilioni mia moja na sitini, milioni mia moja na sitini na tisa, elfu mia nane na kumi na tisa, mia tano na arobaini na mbili | match | Exact match. |
| 68 | sitini na nane | sitini na nane | match | Exact match. |
| 658 | mia sita na hamsini na nane | mia sita na hamsini na nane | match | Exact match. |
| 94572 | elfu tisini na nne, mia tano na sabini na mbili | elfu tisini na nne, mia tano na sabini na mbili | match | Exact match. |
| 1998206 | milioni moja, elfu mia tisa na tisini na nane, mia mbili na sita | milioni moja, elfu mia tisa na tisini na nane, mia mbili na sita | match | Exact match. |
| 423018464 | milioni mia nne na ishirini na tatu, elfu kumi na nane, mia nne na sitini na nne | milioni mia nne na ishirini na tatu, elfu kumi na nane, mia nne na sitini na nne | match | Exact match. |
| 587787609106 | bilioni mia tano na themanini na saba, milioni mia saba na themanini na saba, elfu mia sita na tisa, mia moja na sita | bilioni mia tano na themanini na saba, milioni mia saba na themanini na saba, elfu mia sita na tisa, mia moja na sita | match | Exact match. |
| 32 | thelathini na mbili | thelathini na mbili | match | Exact match. |
| 174 | mia moja na sabini na nne | mia moja na sabini na nne | match | Exact match. |
| 37352 | elfu thelathini na saba, mia tatu na hamsini na mbili | elfu thelathini na saba, mia tatu na hamsini na mbili | match | Exact match. |
| 7057658 | milioni saba, elfu hamsini na saba, mia sita na hamsini na nane | milioni saba, elfu hamsini na saba, mia sita na hamsini na nane | match | Exact match. |
| 578749756 | milioni mia tano na sabini na nane, elfu mia saba na arobaini na tisa, mia saba na hamsini na sita | milioni mia tano na sabini na nane, elfu mia saba na arobaini na tisa, mia saba na hamsini na sita | match | Exact match. |
| 107932625870 | bilioni mia moja na saba, milioni mia tisa na thelathini na mbili, elfu mia sita na ishirini na tano, mia nane na sabini | bilioni mia moja na saba, milioni mia tisa na thelathini na mbili, elfu mia sita na ishirini na tano, mia nane na sabini | match | Exact match. |
| 274 | mia mbili na sabini na nne | mia mbili na sabini na nne | match | Exact match. |
| 97508 | elfu tisini na saba, mia tano na nane | elfu tisini na saba, mia tano na nane | match | Exact match. |
| 2126006 | milioni mbili, elfu mia moja na ishirini na sita, sita | milioni mbili, elfu mia moja na ishirini na sita, sita | match | Exact match. |
| 484543448 | milioni mia nne na themanini na nne, elfu mia tano na arobaini na tatu, mia nne na arobaini na nane | milioni mia nne na themanini na nne, elfu mia tano na arobaini na tatu, mia nne na arobaini na nane | match | Exact match. |
| 147518820554 | bilioni mia moja na arobaini na saba, milioni mia tano na kumi na nane, elfu mia nane na ishirini, mia tano na hamsini na nne | bilioni mia moja na arobaini na saba, milioni mia tano na kumi na nane, elfu mia nane na ishirini, mia tano na hamsini na nne | match | Exact match. |
| 92 | tisini na mbili | tisini na mbili | match | Exact match. |
| 77920 | elfu sabini na saba, mia tisa na ishirini | elfu sabini na saba, mia tisa na ishirini | match | Exact match. |
| 461874 | elfu mia nne na sitini na moja, mia nane na sabini na nne | elfu mia nne na sitini na moja, mia nane na sabini na nne | match | Exact match. |
| 88619956 | milioni themanini na nane, elfu mia sita na kumi na tisa, mia tisa na hamsini na sita | milioni themanini na nane, elfu mia sita na kumi na tisa, mia tisa na hamsini na sita | match | Exact match. |

## hi: all 200 comparisons

### Questions for the native speaker

- Are the listed integer forms and all 20 joined-currency takes natural, unambiguous and correctly pronounced in your preferred regional register?
- Does omitting the zero minor component sound natural for whole amounts, while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.

| Integer | Marra | ICU | Result | Reason |
|---:|---|---|---|---|
| 0 | शून्य | शून्य | match | Exact match. |
| 1 | एक | एक | match | Exact match. |
| 2 | दो | दो | match | Exact match. |
| 3 | तीन | तीन | match | Exact match. |
| 4 | चार | चार | match | Exact match. |
| 5 | पाँच | पाँच | match | Exact match. |
| 6 | छह | छह | match | Exact match. |
| 7 | सात | सात | match | Exact match. |
| 8 | आठ | आठ | match | Exact match. |
| 9 | नौ | नौ | match | Exact match. |
| 10 | दस | दस | match | Exact match. |
| 11 | ग्यारह | ग्यारह | match | Exact match. |
| 12 | बारह | बारह | match | Exact match. |
| 13 | तेरह | तेरह | match | Exact match. |
| 14 | चौदह | चौदह | match | Exact match. |
| 15 | पन्द्रह | पन्द्रह | match | Exact match. |
| 16 | सोलह | सोलह | match | Exact match. |
| 17 | सत्रह | सत्रह | match | Exact match. |
| 18 | अठारह | अठारह | match | Exact match. |
| 19 | उन्नीस | उन्नीस | match | Exact match. |
| 20 | बीस | बीस | match | Exact match. |
| 21 | इक्कीस | इक्कीस | match | Exact match. |
| 29 | उनतीस | उनतीस | match | Exact match. |
| 30 | तीस | तीस | match | Exact match. |
| 31 | इकतीस | इकतीस | match | Exact match. |
| 39 | उनतालीस | उनतालीस | match | Exact match. |
| 40 | चालीस | चालीस | match | Exact match. |
| 41 | इकतालीस | इकतालीस | match | Exact match. |
| 49 | उनचास | उनचास | match | Exact match. |
| 50 | पचास | पचास | match | Exact match. |
| 51 | इक्यावन | इक्यावन | match | Exact match. |
| 59 | उनसठ | उनसठ | match | Exact match. |
| 60 | साठ | साठ | match | Exact match. |
| 61 | इकसठ | इकसठ | match | Exact match. |
| 69 | उनहत्तर | उनहत्तर | match | Exact match. |
| 70 | सत्तर | सत्तर | match | Exact match. |
| 71 | इकहत्तर | इकहत्तर | match | Exact match. |
| 79 | उनासी | उनासी | match | Exact match. |
| 80 | अस्सी | अस्सी | match | Exact match. |
| 81 | इक्यासी | इक्यासी | match | Exact match. |
| 89 | नवासी | नवासी | match | Exact match. |
| 90 | नब्बे | नब्बे | match | Exact match. |
| 91 | इक्यानबे | इक्यानबे | match | Exact match. |
| 99 | निन्यानबे | निन्यानबे | match | Exact match. |
| 100 | एक सौ | एक सौ | match | Exact match. |
| 101 | एक सौ एक | एक सौ एक | match | Exact match. |
| 199 | एक सौ निन्यानबे | एक सौ निन्यानबे | match | Exact match. |
| 200 | दो सौ | दो सौ | match | Exact match. |
| 201 | दो सौ एक | दो सौ एक | match | Exact match. |
| 499 | चार सौ निन्यानबे | चार सौ निन्यानबे | match | Exact match. |
| 500 | पाँच सौ | पाँच सौ | match | Exact match. |
| 501 | पाँच सौ एक | पाँच सौ एक | match | Exact match. |
| 599 | पाँच सौ निन्यानबे | पाँच सौ निन्यानबे | match | Exact match. |
| 600 | छह सौ | छह सौ | match | Exact match. |
| 601 | छह सौ एक | छह सौ एक | match | Exact match. |
| 899 | आठ सौ निन्यानबे | आठ सौ निन्यानबे | match | Exact match. |
| 900 | नौ सौ | नौ सौ | match | Exact match. |
| 901 | नौ सौ एक | नौ सौ एक | match | Exact match. |
| 999 | नौ सौ निन्यानबे | नौ सौ निन्यानबे | match | Exact match. |
| 1000 | एक हज़ार | एक हज़ार | match | Exact match. |
| 1001 | एक हज़ार एक | एक हज़ार एक | match | Exact match. |
| 9999 | नौ हज़ार नौ सौ निन्यानबे | नौ हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 10000 | दस हज़ार | दस हज़ार | match | Exact match. |
| 10001 | दस हज़ार एक | दस हज़ार एक | match | Exact match. |
| 19999 | उन्नीस हज़ार नौ सौ निन्यानबे | उन्नीस हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 20000 | बीस हज़ार | बीस हज़ार | match | Exact match. |
| 20001 | बीस हज़ार एक | बीस हज़ार एक | match | Exact match. |
| 20999 | बीस हज़ार नौ सौ निन्यानबे | बीस हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 21000 | इक्कीस हज़ार | इक्कीस हज़ार | match | Exact match. |
| 21001 | इक्कीस हज़ार एक | इक्कीस हज़ार एक | match | Exact match. |
| 79999 | उनासी हज़ार नौ सौ निन्यानबे | उनासी हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 80000 | अस्सी हज़ार | अस्सी हज़ार | match | Exact match. |
| 80001 | अस्सी हज़ार एक | अस्सी हज़ार एक | match | Exact match. |
| 99999 | निन्यानबे हज़ार नौ सौ निन्यानबे | निन्यानबे हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 100000 | एक लाख | एक लाख | match | Exact match. |
| 100001 | एक लाख एक | एक लाख एक | match | Exact match. |
| 199999 | एक लाख निन्यानबे हज़ार नौ सौ निन्यानबे | एक लाख निन्यानबे हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 200000 | दो लाख | दो लाख | match | Exact match. |
| 200001 | दो लाख एक | दो लाख एक | match | Exact match. |
| 999999 | नौ लाख निन्यानबे हज़ार नौ सौ निन्यानबे | नौ लाख निन्यानबे हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 1000000 | दस लाख | दस लाख | match | Exact match. |
| 1000001 | दस लाख एक | दस लाख एक | match | Exact match. |
| 9999999 | निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 10000000 | एक करोड़ | एक करोड़ | match | Exact match. |
| 10000001 | एक करोड़ एक | एक करोड़ एक | match | Exact match. |
| 99999999 | नौ करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | नौ करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 100000000 | दस करोड़ | दस करोड़ | match | Exact match. |
| 100000001 | दस करोड़ एक | दस करोड़ एक | match | Exact match. |
| 999999999 | निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | match | Exact match. |
| 1000000000 | एक सौ करोड़ | एक अरब | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 1000000001 | एक सौ करोड़ एक | एक अरब एक | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 9999999999 | नौ सौ निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | नौ अरब निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 10000000000 | एक हज़ार करोड़ | दस अरब | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 10000000001 | एक हज़ार करोड़ एक | दस अरब एक | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 99999999999 | नौ हज़ार नौ सौ निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | निन्यानबे अरब निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 100000000000 | दस हज़ार करोड़ | एक खरब | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 100000000001 | दस हज़ार करोड़ एक | एक खरब एक | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 999999999999 | निन्यानबे हज़ार नौ सौ निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | नौ खरब निन्यानबे अरब निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 606 | छह सौ छह | छह सौ छह | match | Exact match. |
| 28968 | अट्ठाईस हज़ार नौ सौ अड़सठ | अट्ठाईस हज़ार नौ सौ अड़सठ | match | Exact match. |
| 9804474 | अट्ठानबे लाख चार हज़ार चार सौ चौहत्तर | अट्ठानबे लाख चार हज़ार चार सौ चौहत्तर | match | Exact match. |
| 192177532 | उन्नीस करोड़ इक्कीस लाख सतहत्तर हज़ार पाँच सौ बत्तीस | उन्नीस करोड़ इक्कीस लाख सतहत्तर हज़ार पाँच सौ बत्तीस | match | Exact match. |
| 551567238670 | पचपन हज़ार एक सौ छप्पन करोड़ बहत्तर लाख अड़तीस हज़ार छह सौ सत्तर | पाँच खरब इक्यावन अरब छप्पन करोड़ बहत्तर लाख अड़तीस हज़ार छह सौ सत्तर | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 52 | बावन | बावन | match | Exact match. |
| 682 | छह सौ बयासी | छह सौ बयासी | match | Exact match. |
| 4804 | चार हज़ार आठ सौ चार | चार हज़ार आठ सौ चार | match | Exact match. |
| 1549430 | पन्द्रह लाख उनचास हज़ार चार सौ तीस | पन्द्रह लाख उनचास हज़ार चार सौ तीस | match | Exact match. |
| 966955032 | छियानबे करोड़ उनहत्तर लाख पचपन हज़ार बत्तीस | छियानबे करोड़ उनहत्तर लाख पचपन हज़ार बत्तीस | match | Exact match. |
| 339808290570 | तैंतीस हज़ार नौ सौ अस्सी करोड़ बयासी लाख नब्बे हज़ार पाँच सौ सत्तर | तीन खरब उनतालीस अरब अस्सी करोड़ बयासी लाख नब्बे हज़ार पाँच सौ सत्तर | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 36 | छत्तीस | छत्तीस | match | Exact match. |
| 14624 | चौदह हज़ार छह सौ चौबीस | चौदह हज़ार छह सौ चौबीस | match | Exact match. |
| 999666 | नौ लाख निन्यानबे हज़ार छह सौ छियासठ | नौ लाख निन्यानबे हज़ार छह सौ छियासठ | match | Exact match. |
| 254351348 | पच्चीस करोड़ तैंतालीस लाख इक्यावन हज़ार तीन सौ अड़तालीस | पच्चीस करोड़ तैंतालीस लाख इक्यावन हज़ार तीन सौ अड़तालीस | match | Exact match. |
| 324638818630 | बत्तीस हज़ार चार सौ तिरेसठ करोड़ अट्ठासी लाख अठारह हज़ार छह सौ तीस | तीन खरब चौबीस अरब तिरेसठ करोड़ अट्ठासी लाख अठारह हज़ार छह सौ तीस | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 24 | चौबीस | चौबीस | match | Exact match. |
| 994 | नौ सौ चौरानबे | नौ सौ चौरानबे | match | Exact match. |
| 29532 | उनतीस हज़ार पाँच सौ बत्तीस | उनतीस हज़ार पाँच सौ बत्तीस | match | Exact match. |
| 2427822 | चौबीस लाख सत्ताईस हज़ार आठ सौ बाईस | चौबीस लाख सत्ताईस हज़ार आठ सौ बाईस | match | Exact match. |
| 749611280 | चौहत्तर करोड़ छियानबे लाख ग्यारह हज़ार दो सौ अस्सी | चौहत्तर करोड़ छियानबे लाख ग्यारह हज़ार दो सौ अस्सी | match | Exact match. |
| 623046688962 | बासठ हज़ार तीन सौ चार करोड़ छियासठ लाख अट्ठासी हज़ार नौ सौ बासठ | छह खरब तेईस अरब चार करोड़ छियासठ लाख अट्ठासी हज़ार नौ सौ बासठ | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 64 | चौंसठ | चौंसठ | match | Exact match. |
| 10968 | दस हज़ार नौ सौ अड़सठ | दस हज़ार नौ सौ अड़सठ | match | Exact match. |
| 4884522 | अड़तालीस लाख चौरासी हज़ार पाँच सौ बाईस | अड़तालीस लाख चौरासी हज़ार पाँच सौ बाईस | match | Exact match. |
| 642683756 | चौंसठ करोड़ छब्बीस लाख तिरासी हज़ार सात सौ छप्पन | चौंसठ करोड़ छब्बीस लाख तिरासी हज़ार सात सौ छप्पन | match | Exact match. |
| 263643234686 | छब्बीस हज़ार तीन सौ चौंसठ करोड़ बत्तीस लाख चौंतीस हज़ार छह सौ छियासी | दो खरब तिरेसठ अरब चौंसठ करोड़ बत्तीस लाख चौंतीस हज़ार छह सौ छियासी | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 482 | चार सौ बयासी | चार सौ बयासी | match | Exact match. |
| 26324 | छब्बीस हज़ार तीन सौ चौबीस | छब्बीस हज़ार तीन सौ चौबीस | match | Exact match. |
| 9416038 | चौरानबे लाख सोलह हज़ार अड़तीस | चौरानबे लाख सोलह हज़ार अड़तीस | match | Exact match. |
| 565402376 | छप्पन करोड़ चौवन लाख दो हज़ार तीन सौ छिहत्तर | छप्पन करोड़ चौवन लाख दो हज़ार तीन सौ छिहत्तर | match | Exact match. |
| 785078067066 | अठहत्तर हज़ार पाँच सौ सात करोड़ अस्सी लाख सड़सठ हज़ार छियासठ | सात खरब पचासी अरब सात करोड़ अस्सी लाख सड़सठ हज़ार छियासठ | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 798 | सात सौ अट्ठानबे | सात सौ अट्ठानबे | match | Exact match. |
| 42288 | बयालीस हज़ार दो सौ अट्ठासी | बयालीस हज़ार दो सौ अट्ठासी | match | Exact match. |
| 6326370 | तिरेसठ लाख छब्बीस हज़ार तीन सौ सत्तर | तिरेसठ लाख छब्बीस हज़ार तीन सौ सत्तर | match | Exact match. |
| 200002020 | बीस करोड़ दो हज़ार बीस | बीस करोड़ दो हज़ार बीस | match | Exact match. |
| 570149832374 | सत्तावन हज़ार चौदह करोड़ अट्ठानबे लाख बत्तीस हज़ार तीन सौ चौहत्तर | पाँच खरब सत्तर अरब चौदह करोड़ अट्ठानबे लाख बत्तीस हज़ार तीन सौ चौहत्तर | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 48 | अड़तालीस | अड़तालीस | match | Exact match. |
| 730 | सात सौ तीस | सात सौ तीस | match | Exact match. |
| 27052 | सत्ताईस हज़ार बावन | सत्ताईस हज़ार बावन | match | Exact match. |
| 524446 | पाँच लाख चौबीस हज़ार चार सौ छियालीस | पाँच लाख चौबीस हज़ार चार सौ छियालीस | match | Exact match. |
| 943709184 | चौरानबे करोड़ सैंतीस लाख नौ हज़ार एक सौ चौरासी | चौरानबे करोड़ सैंतीस लाख नौ हज़ार एक सौ चौरासी | match | Exact match. |
| 87661261618 | आठ हज़ार सात सौ छियासठ करोड़ बारह लाख इकसठ हज़ार छह सौ अठारह | सत्तासी अरब छियासठ करोड़ बारह लाख इकसठ हज़ार छह सौ अठारह | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 998 | नौ सौ अट्ठानबे | नौ सौ अट्ठानबे | match | Exact match. |
| 1672 | एक हज़ार छह सौ बहत्तर | एक हज़ार छह सौ बहत्तर | match | Exact match. |
| 9472410 | चौरानबे लाख बहत्तर हज़ार चार सौ दस | चौरानबे लाख बहत्तर हज़ार चार सौ दस | match | Exact match. |
| 192648540 | उन्नीस करोड़ छब्बीस लाख अड़तालीस हज़ार पाँच सौ चालीस | उन्नीस करोड़ छब्बीस लाख अड़तालीस हज़ार पाँच सौ चालीस | match | Exact match. |
| 921549914350 | बानबे हज़ार एक सौ चौवन करोड़ निन्यानबे लाख चौदह हज़ार तीन सौ पचास | नौ खरब इक्कीस अरब चौवन करोड़ निन्यानबे लाख चौदह हज़ार तीन सौ पचास | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 56 | छप्पन | छप्पन | match | Exact match. |
| 954 | नौ सौ चौवन | नौ सौ चौवन | match | Exact match. |
| 75300 | पचहत्तर हज़ार तीन सौ | पचहत्तर हज़ार तीन सौ | match | Exact match. |
| 2206550 | बाईस लाख छह हज़ार पाँच सौ पचास | बाईस लाख छह हज़ार पाँच सौ पचास | match | Exact match. |
| 52396536 | पाँच करोड़ तेईस लाख छियानबे हज़ार पाँच सौ छत्तीस | पाँच करोड़ तेईस लाख छियानबे हज़ार पाँच सौ छत्तीस | match | Exact match. |
| 579085519850 | सत्तावन हज़ार नौ सौ आठ करोड़ पचपन लाख उन्नीस हज़ार आठ सौ पचास | पाँच खरब उनासी अरब आठ करोड़ पचपन लाख उन्नीस हज़ार आठ सौ पचास | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 710 | सात सौ दस | सात सौ दस | match | Exact match. |
| 76032 | छिहत्तर हज़ार बत्तीस | छिहत्तर हज़ार बत्तीस | match | Exact match. |
| 6477394 | चौंसठ लाख सतहत्तर हज़ार तीन सौ चौरानबे | चौंसठ लाख सतहत्तर हज़ार तीन सौ चौरानबे | match | Exact match. |
| 655338452 | पैंसठ करोड़ तिरेपन लाख अड़तीस हज़ार चार सौ बावन | पैंसठ करोड़ तिरेपन लाख अड़तीस हज़ार चार सौ बावन | match | Exact match. |
| 376926392358 | सैंतीस हज़ार छह सौ बानबे करोड़ तिरेसठ लाख बानबे हज़ार तीन सौ अट्ठावन | तीन खरब छिहत्तर अरब बानबे करोड़ तिरेसठ लाख बानबे हज़ार तीन सौ अट्ठावन | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 72 | बहत्तर | बहत्तर | match | Exact match. |
| 746 | सात सौ छियालीस | सात सौ छियालीस | match | Exact match. |
| 220 | दो सौ बीस | दो सौ बीस | match | Exact match. |
| 8373518 | तिरासी लाख तिहत्तर हज़ार पाँच सौ अठारह | तिरासी लाख तिहत्तर हज़ार पाँच सौ अठारह | match | Exact match. |
| 783839984 | अठहत्तर करोड़ अड़तीस लाख उनतालीस हज़ार नौ सौ चौरासी | अठहत्तर करोड़ अड़तीस लाख उनतालीस हज़ार नौ सौ चौरासी | match | Exact match. |
| 412484295074 | इकतालीस हज़ार दो सौ अड़तालीस करोड़ बयालीस लाख पंचानबे हज़ार चौहत्तर | चार खरब बारह अरब अड़तालीस करोड़ बयालीस लाख पंचानबे हज़ार चौहत्तर | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 622 | छह सौ बाईस | छह सौ बाईस | match | Exact match. |
| 30872 | तीस हज़ार आठ सौ बहत्तर | तीस हज़ार आठ सौ बहत्तर | match | Exact match. |
| 5769354 | सत्तावन लाख उनहत्तर हज़ार तीन सौ चौवन | सत्तावन लाख उनहत्तर हज़ार तीन सौ चौवन | match | Exact match. |
| 157618508 | पन्द्रह करोड़ छिहत्तर लाख अठारह हज़ार पाँच सौ आठ | पन्द्रह करोड़ छिहत्तर लाख अठारह हज़ार पाँच सौ आठ | match | Exact match. |
| 974320186462 | सत्तानबे हज़ार चार सौ बत्तीस करोड़ एक लाख छियासी हज़ार चार सौ बासठ | नौ खरब चौहत्तर अरब बत्तीस करोड़ एक लाख छियासी हज़ार चार सौ बासठ | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 626 | छह सौ छब्बीस | छह सौ छब्बीस | match | Exact match. |
| 42836 | बयालीस हज़ार आठ सौ छत्तीस | बयालीस हज़ार आठ सौ छत्तीस | match | Exact match. |
| 4750150 | सैंतालीस लाख पचास हज़ार एक सौ पचास | सैंतालीस लाख पचास हज़ार एक सौ पचास | match | Exact match. |
| 579496680 | सत्तावन करोड़ चौरानबे लाख छियानबे हज़ार छह सौ अस्सी | सत्तावन करोड़ चौरानबे लाख छियानबे हज़ार छह सौ अस्सी | match | Exact match. |
| 603873627226 | साठ हज़ार तीन सौ सत्तासी करोड़ छत्तीस लाख सत्ताईस हज़ार दो सौ छब्बीस | छह खरब तीन अरब सत्तासी करोड़ छत्तीस लाख सत्ताईस हज़ार दो सौ छब्बीस | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 44 | चौवालीस | चौवालीस | match | Exact match. |
| 390 | तीन सौ नब्बे | तीन सौ नब्बे | match | Exact match. |
| 39216 | उनतालीस हज़ार दो सौ सोलह | उनतालीस हज़ार दो सौ सोलह | match | Exact match. |
| 8760386 | सत्तासी लाख साठ हज़ार तीन सौ छियासी | सत्तासी लाख साठ हज़ार तीन सौ छियासी | match | Exact match. |
| 28697540 | दो करोड़ छियासी लाख सत्तानबे हज़ार पाँच सौ चालीस | दो करोड़ छियासी लाख सत्तानबे हज़ार पाँच सौ चालीस | match | Exact match. |
| 160169819542 | सोलह हज़ार सोलह करोड़ अट्ठानबे लाख उन्नीस हज़ार पाँच सौ बयालीस | एक खरब साठ अरब सोलह करोड़ अट्ठानबे लाख उन्नीस हज़ार पाँच सौ बयालीस | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 68 | अड़सठ | अड़सठ | match | Exact match. |
| 658 | छह सौ अट्ठावन | छह सौ अट्ठावन | match | Exact match. |
| 94572 | चौरानबे हज़ार पाँच सौ बहत्तर | चौरानबे हज़ार पाँच सौ बहत्तर | match | Exact match. |
| 1998206 | उन्नीस लाख अट्ठानबे हज़ार दो सौ छह | उन्नीस लाख अट्ठानबे हज़ार दो सौ छह | match | Exact match. |
| 423018464 | बयालीस करोड़ तीस लाख अठारह हज़ार चार सौ चौंसठ | बयालीस करोड़ तीस लाख अठारह हज़ार चार सौ चौंसठ | match | Exact match. |
| 587787609106 | अट्ठावन हज़ार सात सौ अठहत्तर करोड़ छिहत्तर लाख नौ हज़ार एक सौ छह | पाँच खरब सत्तासी अरब अठहत्तर करोड़ छिहत्तर लाख नौ हज़ार एक सौ छह | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 32 | बत्तीस | बत्तीस | match | Exact match. |
| 174 | एक सौ चौहत्तर | एक सौ चौहत्तर | match | Exact match. |
| 37352 | सैंतीस हज़ार तीन सौ बावन | सैंतीस हज़ार तीन सौ बावन | match | Exact match. |
| 7057658 | सत्तर लाख सत्तावन हज़ार छह सौ अट्ठावन | सत्तर लाख सत्तावन हज़ार छह सौ अट्ठावन | match | Exact match. |
| 578749756 | सत्तावन करोड़ सत्तासी लाख उनचास हज़ार सात सौ छप्पन | सत्तावन करोड़ सत्तासी लाख उनचास हज़ार सात सौ छप्पन | match | Exact match. |
| 107932625870 | दस हज़ार सात सौ तिरानबे करोड़ छब्बीस लाख पच्चीस हज़ार आठ सौ सत्तर | एक खरब सात अरब तिरानबे करोड़ छब्बीस लाख पच्चीस हज़ार आठ सौ सत्तर | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 274 | दो सौ चौहत्तर | दो सौ चौहत्तर | match | Exact match. |
| 97508 | सत्तानबे हज़ार पाँच सौ आठ | सत्तानबे हज़ार पाँच सौ आठ | match | Exact match. |
| 2126006 | इक्कीस लाख छब्बीस हज़ार छह | इक्कीस लाख छब्बीस हज़ार छह | match | Exact match. |
| 484543448 | अड़तालीस करोड़ पैंतालीस लाख तैंतालीस हज़ार चार सौ अड़तालीस | अड़तालीस करोड़ पैंतालीस लाख तैंतालीस हज़ार चार सौ अड़तालीस | match | Exact match. |
| 147518820554 | चौदह हज़ार सात सौ इक्यावन करोड़ अट्ठासी लाख बीस हज़ार पाँच सौ चौवन | एक खरब सैंतालीस अरब इक्यावन करोड़ अट्ठासी लाख बीस हज़ार पाँच सौ चौवन | mismatch | Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales. |
| 92 | बानबे | बानबे | match | Exact match. |
| 77920 | सतहत्तर हज़ार नौ सौ बीस | सतहत्तर हज़ार नौ सौ बीस | match | Exact match. |
| 461874 | चार लाख इकसठ हज़ार आठ सौ चौहत्तर | चार लाख इकसठ हज़ार आठ सौ चौहत्तर | match | Exact match. |
| 88619956 | आठ करोड़ छियासी लाख उन्नीस हज़ार नौ सौ छप्पन | आठ करोड़ छियासी लाख उन्नीस हज़ार नौ सौ छप्पन | match | Exact match. |

## ha: all 200 comparisons

### Questions for the native speaker

- Are `ɗari` for 100 and `dubu ɗaya` for 1,000 the preferred spoken forms, including the omitted `ɗaya` after `ɗari` but retained `ɗaya` after `dubu`? Please confirm their use inside joined amounts; these forms are unchanged by this fix.
- Does the constructed group join `da kuma` sound natural in this careful reading, and does it keep these exact test phrases distinct without punctuation: `dubu ashirin da kuma ɗaya` (20,001) versus `dubu ashirin da ɗaya` (21,000); `dubu ɗari biyu da kuma uku` (200,003) versus `dubu ɗari biyu da uku` (203,000); `miliyan biyar da kuma dubu ɗaya` (5,001,000) versus `miliyan shida` (6,000,000); and `biliyan ashirin da kuma miliyan ɗaya` (20,001,000,000) versus `biliyan ashirin da ɗaya` (21,000,000,000)? The coordinator is sourced, but its systematic use at these number-group boundaries is constructed and needs native confirmation.
- Does omitting the zero minor component sound natural for whole amounts, while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.

| Integer | Marra | ICU | Result | Reason |
|---:|---|---|---|---|
| 0 | sifiri | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1 | ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 2 | biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 3 | uku | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 4 | huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 5 | biyar | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 6 | shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 7 | bakwai | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 8 | takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9 | tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10 | goma | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 11 | goma sha ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 12 | goma sha biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 13 | goma sha uku | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 14 | goma sha huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 15 | goma sha biyar | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 16 | goma sha shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 17 | goma sha bakwai | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 18 | goma sha takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 19 | goma sha tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 20 | ashirin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 21 | ashirin da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 29 | ashirin da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 30 | talatin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 31 | talatin da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 39 | talatin da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 40 | arba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 41 | arba'in da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 49 | arba'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 50 | hamsin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 51 | hamsin da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 59 | hamsin da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 60 | sittin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 61 | sittin da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 69 | sittin da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 70 | saba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 71 | saba'in da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 79 | saba'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 80 | tamanin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 81 | tamanin da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 89 | tamanin da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 90 | casa'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 91 | casa'in da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 99 | casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100 | ɗari | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 101 | ɗari da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 199 | ɗari da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 200 | ɗari biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 201 | ɗari biyu da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 499 | ɗari huɗu da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 500 | ɗari biyar | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 501 | ɗari biyar da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 599 | ɗari biyar da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 600 | ɗari shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 601 | ɗari shida da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 899 | ɗari takwas da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 900 | ɗari tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 901 | ɗari tara da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 999 | ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1000 | dubu ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1001 | dubu ɗaya da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9999 | dubu tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10000 | dubu goma | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10001 | dubu goma da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 19999 | dubu goma sha tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 20000 | dubu ashirin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 20001 | dubu ashirin da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 20999 | dubu ashirin da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 21000 | dubu ashirin da ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 21001 | dubu ashirin da ɗaya da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 79999 | dubu saba'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 80000 | dubu tamanin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 80001 | dubu tamanin da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 99999 | dubu casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100000 | dubu ɗari | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100001 | dubu ɗari da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 199999 | dubu ɗari da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 200000 | dubu ɗari biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 200001 | dubu ɗari biyu da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 999999 | dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1000000 | miliyan ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1000001 | miliyan ɗaya da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9999999 | miliyan tara da kuma dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10000000 | miliyan goma | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10000001 | miliyan goma da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 99999999 | miliyan casa'in da tara da kuma dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100000000 | miliyan ɗari | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100000001 | miliyan ɗari da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 999999999 | miliyan ɗari tara da casa'in da tara da kuma dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1000000000 | biliyan ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1000000001 | biliyan ɗaya da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9999999999 | biliyan tara da kuma miliyan ɗari tara da casa'in da tara da kuma dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10000000000 | biliyan goma | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10000000001 | biliyan goma da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 99999999999 | biliyan casa'in da tara da kuma miliyan ɗari tara da casa'in da tara da kuma dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100000000000 | biliyan ɗari | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 100000000001 | biliyan ɗari da kuma ɗaya | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 999999999999 | biliyan ɗari tara da casa'in da tara da kuma miliyan ɗari tara da casa'in da tara da kuma dubu ɗari tara da casa'in da tara da kuma ɗari tara da casa'in da tara | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 606 | ɗari shida da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 28968 | dubu ashirin da takwas da kuma ɗari tara da sittin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9804474 | miliyan tara da kuma dubu ɗari takwas da huɗu da kuma ɗari huɗu da saba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 192177532 | miliyan ɗari da casa'in da biyu da kuma dubu ɗari da saba'in da bakwai da kuma ɗari biyar da talatin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 551567238670 | biliyan ɗari biyar da hamsin da ɗaya da kuma miliyan ɗari biyar da sittin da bakwai da kuma dubu ɗari biyu da talatin da takwas da kuma ɗari shida da saba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 52 | hamsin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 682 | ɗari shida da tamanin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 4804 | dubu huɗu da kuma ɗari takwas da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1549430 | miliyan ɗaya da kuma dubu ɗari biyar da arba'in da tara da kuma ɗari huɗu da talatin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 966955032 | miliyan ɗari tara da sittin da shida da kuma dubu ɗari tara da hamsin da biyar da kuma talatin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 339808290570 | biliyan ɗari uku da talatin da tara da kuma miliyan ɗari takwas da takwas da kuma dubu ɗari biyu da casa'in da kuma ɗari biyar da saba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 36 | talatin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 14624 | dubu goma sha huɗu da kuma ɗari shida da ashirin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 999666 | dubu ɗari tara da casa'in da tara da kuma ɗari shida da sittin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 254351348 | miliyan ɗari biyu da hamsin da huɗu da kuma dubu ɗari uku da hamsin da ɗaya da kuma ɗari uku da arba'in da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 324638818630 | biliyan ɗari uku da ashirin da huɗu da kuma miliyan ɗari shida da talatin da takwas da kuma dubu ɗari takwas da goma sha takwas da kuma ɗari shida da talatin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 24 | ashirin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 994 | ɗari tara da casa'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 29532 | dubu ashirin da tara da kuma ɗari biyar da talatin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 2427822 | miliyan biyu da kuma dubu ɗari huɗu da ashirin da bakwai da kuma ɗari takwas da ashirin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 749611280 | miliyan ɗari bakwai da arba'in da tara da kuma dubu ɗari shida da goma sha ɗaya da kuma ɗari biyu da tamanin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 623046688962 | biliyan ɗari shida da ashirin da uku da kuma miliyan arba'in da shida da kuma dubu ɗari shida da tamanin da takwas da kuma ɗari tara da sittin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 64 | sittin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 10968 | dubu goma da kuma ɗari tara da sittin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 4884522 | miliyan huɗu da kuma dubu ɗari takwas da tamanin da huɗu da kuma ɗari biyar da ashirin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 642683756 | miliyan ɗari shida da arba'in da biyu da kuma dubu ɗari shida da tamanin da uku da kuma ɗari bakwai da hamsin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 263643234686 | biliyan ɗari biyu da sittin da uku da kuma miliyan ɗari shida da arba'in da uku da kuma dubu ɗari biyu da talatin da huɗu da kuma ɗari shida da tamanin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 482 | ɗari huɗu da tamanin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 26324 | dubu ashirin da shida da kuma ɗari uku da ashirin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9416038 | miliyan tara da kuma dubu ɗari huɗu da goma sha shida da kuma talatin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 565402376 | miliyan ɗari biyar da sittin da biyar da kuma dubu ɗari huɗu da biyu da kuma ɗari uku da saba'in da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 785078067066 | biliyan ɗari bakwai da tamanin da biyar da kuma miliyan saba'in da takwas da kuma dubu sittin da bakwai da kuma sittin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 798 | ɗari bakwai da casa'in da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 42288 | dubu arba'in da biyu da kuma ɗari biyu da tamanin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 6326370 | miliyan shida da kuma dubu ɗari uku da ashirin da shida da kuma ɗari uku da saba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 200002020 | miliyan ɗari biyu da kuma dubu biyu da kuma ashirin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 570149832374 | biliyan ɗari biyar da saba'in da kuma miliyan ɗari da arba'in da tara da kuma dubu ɗari takwas da talatin da biyu da kuma ɗari uku da saba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 48 | arba'in da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 730 | ɗari bakwai da talatin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 27052 | dubu ashirin da bakwai da kuma hamsin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 524446 | dubu ɗari biyar da ashirin da huɗu da kuma ɗari huɗu da arba'in da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 943709184 | miliyan ɗari tara da arba'in da uku da kuma dubu ɗari bakwai da tara da kuma ɗari da tamanin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 87661261618 | biliyan tamanin da bakwai da kuma miliyan ɗari shida da sittin da ɗaya da kuma dubu ɗari biyu da sittin da ɗaya da kuma ɗari shida da goma sha takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 998 | ɗari tara da casa'in da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1672 | dubu ɗaya da kuma ɗari shida da saba'in da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 9472410 | miliyan tara da kuma dubu ɗari huɗu da saba'in da biyu da kuma ɗari huɗu da goma | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 192648540 | miliyan ɗari da casa'in da biyu da kuma dubu ɗari shida da arba'in da takwas da kuma ɗari biyar da arba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 921549914350 | biliyan ɗari tara da ashirin da ɗaya da kuma miliyan ɗari biyar da arba'in da tara da kuma dubu ɗari tara da goma sha huɗu da kuma ɗari uku da hamsin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 56 | hamsin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 954 | ɗari tara da hamsin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 75300 | dubu saba'in da biyar da kuma ɗari uku | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 2206550 | miliyan biyu da kuma dubu ɗari biyu da shida da kuma ɗari biyar da hamsin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 52396536 | miliyan hamsin da biyu da kuma dubu ɗari uku da casa'in da shida da kuma ɗari biyar da talatin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 579085519850 | biliyan ɗari biyar da saba'in da tara da kuma miliyan tamanin da biyar da kuma dubu ɗari biyar da goma sha tara da kuma ɗari takwas da hamsin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 710 | ɗari bakwai da goma | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 76032 | dubu saba'in da shida da kuma talatin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 6477394 | miliyan shida da kuma dubu ɗari huɗu da saba'in da bakwai da kuma ɗari uku da casa'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 655338452 | miliyan ɗari shida da hamsin da biyar da kuma dubu ɗari uku da talatin da takwas da kuma ɗari huɗu da hamsin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 376926392358 | biliyan ɗari uku da saba'in da shida da kuma miliyan ɗari tara da ashirin da shida da kuma dubu ɗari uku da casa'in da biyu da kuma ɗari uku da hamsin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 72 | saba'in da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 746 | ɗari bakwai da arba'in da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 220 | ɗari biyu da ashirin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 8373518 | miliyan takwas da kuma dubu ɗari uku da saba'in da uku da kuma ɗari biyar da goma sha takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 783839984 | miliyan ɗari bakwai da tamanin da uku da kuma dubu ɗari takwas da talatin da tara da kuma ɗari tara da tamanin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 412484295074 | biliyan ɗari huɗu da goma sha biyu da kuma miliyan ɗari huɗu da tamanin da huɗu da kuma dubu ɗari biyu da casa'in da biyar da kuma saba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 622 | ɗari shida da ashirin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 30872 | dubu talatin da kuma ɗari takwas da saba'in da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 5769354 | miliyan biyar da kuma dubu ɗari bakwai da sittin da tara da kuma ɗari uku da hamsin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 157618508 | miliyan ɗari da hamsin da bakwai da kuma dubu ɗari shida da goma sha takwas da kuma ɗari biyar da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 974320186462 | biliyan ɗari tara da saba'in da huɗu da kuma miliyan ɗari uku da ashirin da kuma dubu ɗari da tamanin da shida da kuma ɗari huɗu da sittin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 626 | ɗari shida da ashirin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 42836 | dubu arba'in da biyu da kuma ɗari takwas da talatin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 4750150 | miliyan huɗu da kuma dubu ɗari bakwai da hamsin da kuma ɗari da hamsin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 579496680 | miliyan ɗari biyar da saba'in da tara da kuma dubu ɗari huɗu da casa'in da shida da kuma ɗari shida da tamanin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 603873627226 | biliyan ɗari shida da uku da kuma miliyan ɗari takwas da saba'in da uku da kuma dubu ɗari shida da ashirin da bakwai da kuma ɗari biyu da ashirin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 44 | arba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 390 | ɗari uku da casa'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 39216 | dubu talatin da tara da kuma ɗari biyu da goma sha shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 8760386 | miliyan takwas da kuma dubu ɗari bakwai da sittin da kuma ɗari uku da tamanin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 28697540 | miliyan ashirin da takwas da kuma dubu ɗari shida da casa'in da bakwai da kuma ɗari biyar da arba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 160169819542 | biliyan ɗari da sittin da kuma miliyan ɗari da sittin da tara da kuma dubu ɗari takwas da goma sha tara da kuma ɗari biyar da arba'in da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 68 | sittin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 658 | ɗari shida da hamsin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 94572 | dubu casa'in da huɗu da kuma ɗari biyar da saba'in da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 1998206 | miliyan ɗaya da kuma dubu ɗari tara da casa'in da takwas da kuma ɗari biyu da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 423018464 | miliyan ɗari huɗu da ashirin da uku da kuma dubu goma sha takwas da kuma ɗari huɗu da sittin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 587787609106 | biliyan ɗari biyar da tamanin da bakwai da kuma miliyan ɗari bakwai da tamanin da bakwai da kuma dubu ɗari shida da tara da kuma ɗari da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 32 | talatin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 174 | ɗari da saba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 37352 | dubu talatin da bakwai da kuma ɗari uku da hamsin da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 7057658 | miliyan bakwai da kuma dubu hamsin da bakwai da kuma ɗari shida da hamsin da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 578749756 | miliyan ɗari biyar da saba'in da takwas da kuma dubu ɗari bakwai da arba'in da tara da kuma ɗari bakwai da hamsin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 107932625870 | biliyan ɗari da bakwai da kuma miliyan ɗari tara da talatin da biyu da kuma dubu ɗari shida da ashirin da biyar da kuma ɗari takwas da saba'in | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 274 | ɗari biyu da saba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 97508 | dubu casa'in da bakwai da kuma ɗari biyar da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 2126006 | miliyan biyu da kuma dubu ɗari da ashirin da shida da kuma shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 484543448 | miliyan ɗari huɗu da tamanin da huɗu da kuma dubu ɗari biyar da arba'in da uku da kuma ɗari huɗu da arba'in da takwas | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 147518820554 | biliyan ɗari da arba'in da bakwai da kuma miliyan ɗari biyar da goma sha takwas da kuma dubu ɗari takwas da ashirin da kuma ɗari biyar da hamsin da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 92 | casa'in da biyu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 77920 | dubu saba'in da bakwai da kuma ɗari tara da ashirin | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 461874 | dubu ɗari huɗu da sittin da ɗaya da kuma ɗari takwas da saba'in da huɗu | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |
| 88619956 | miliyan tamanin da takwas da kuma dubu ɗari shida da goma sha tara da kuma ɗari tara da hamsin da shida | unavailable | needs native speaker | No ICU spellout rules for ha; en fallback rejected. Needs native speaker. |

## ny: all 200 comparisons

### Questions for the native speaker

- Should compound counts use class-6 concord on `makumi` and class-10 concord after `mphambu`, as the current rules do? Please compare 51, 60, 61, 70 and 71 and state the preferred Malawi/Zambia register.
- When is `imodzi` correct and when is `chimodzi` required in standalone numbers, after `mphambu`, after `chikwi`/`zikwi`, and in joined currency amounts? The current noun concord and atoms have not been changed to settle this question.
- Can listeners reliably distinguish these near-homophones in standalone numbers and joined currency amounts, including natural or rapid speech? Please confirm the concord and whether the difference is enough to identify the amount reliably.

| First value | Exact current form | Second value | Exact current form |
|---:|---|---:|---|
| 501 | mazana asanu ndi imodzi | 600 | mazana asanu ndi limodzi |
| 502 | mazana asanu ndi ziwiri | 700 | mazana asanu ndi awiri |
| 503 | mazana asanu ndi zitatu | 800 | mazana asanu ndi atatu |
| 504 | mazana asanu ndi zinayi | 900 | mazana asanu ndi anayi |

- Is the constructed group join `kudza` natural between a thousand/million/billion group and its remainder? Please compare these exact test phrases without punctuation: `zikwi makumi awiri kudza imodzi` (20,001) versus `zikwi makumi awiri ndi mphambu imodzi` (21,000); `zikwi mazana awiri kudza zitatu` (200,003) versus `zikwi mazana awiri ndi zitatu` (203,000); `mamiliyoni zisanu kudza chikwi` (5,001,000) versus `mamiliyoni zisanu ndi imodzi` (6,000,000); and `mabiliyoni makumi awiri kudza miliyoni imodzi` (20,001,000,000) versus `mabiliyoni makumi awiri ndi mphambu imodzi` (21,000,000,000)? The additive linker is sourced, but its systematic use at these group boundaries, especially with million/billion loanwords, is constructed and needs native confirmation.
- Does omitting the zero minor component sound natural for whole amounts, while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.

| Integer | Marra | ICU | Result | Reason |
|---:|---|---|---|---|
| 0 | ziro | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1 | imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 2 | ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 3 | zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 4 | zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 5 | zisanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 6 | zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 7 | zisanu ndi ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 8 | zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9 | zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10 | khumi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 11 | khumi ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 12 | khumi ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 13 | khumi ndi mphambu zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 14 | khumi ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 15 | khumi ndi mphambu zisanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 16 | khumi ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 17 | khumi ndi mphambu zisanu ndi ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 18 | khumi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 19 | khumi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 20 | makumi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 21 | makumi awiri ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 29 | makumi awiri ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 30 | makumi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 31 | makumi atatu ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 39 | makumi atatu ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 40 | makumi anayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 41 | makumi anayi ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 49 | makumi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 50 | makumi asanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 51 | makumi asanu ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 59 | makumi asanu ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 60 | makumi asanu ndi limodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 61 | makumi asanu ndi limodzi ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 69 | makumi asanu ndi limodzi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 70 | makumi asanu ndi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 71 | makumi asanu ndi awiri ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 79 | makumi asanu ndi awiri ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 80 | makumi asanu ndi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 81 | makumi asanu ndi atatu ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 89 | makumi asanu ndi atatu ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 90 | makumi asanu ndi anayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 91 | makumi asanu ndi anayi ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 99 | makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100 | zana | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 101 | zana ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 199 | zana ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 200 | mazana awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 201 | mazana awiri ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 499 | mazana anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 500 | mazana asanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 501 | mazana asanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 599 | mazana asanu ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 600 | mazana asanu ndi limodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 601 | mazana asanu ndi limodzi ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 899 | mazana asanu ndi atatu ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 900 | mazana asanu ndi anayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 901 | mazana asanu ndi anayi ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 999 | mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1000 | chikwi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1001 | chikwi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9999 | zikwi zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10000 | zikwi khumi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10001 | zikwi khumi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 19999 | zikwi khumi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 20000 | zikwi makumi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 20001 | zikwi makumi awiri kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 20999 | zikwi makumi awiri kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 21000 | zikwi makumi awiri ndi mphambu imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 21001 | zikwi makumi awiri ndi mphambu imodzi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 79999 | zikwi makumi asanu ndi awiri ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 80000 | zikwi makumi asanu ndi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 80001 | zikwi makumi asanu ndi atatu kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 99999 | zikwi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100000 | zikwi zana | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100001 | zikwi zana kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 199999 | zikwi zana ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 200000 | zikwi mazana awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 200001 | zikwi mazana awiri kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 999999 | zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1000000 | miliyoni imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1000001 | miliyoni imodzi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9999999 | mamiliyoni zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10000000 | mamiliyoni khumi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10000001 | mamiliyoni khumi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 99999999 | mamiliyoni makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100000000 | mamiliyoni zana | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100000001 | mamiliyoni zana kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 999999999 | mamiliyoni mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1000000000 | biliyoni imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1000000001 | biliyoni imodzi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9999999999 | mabiliyoni zisanu ndi zinayi kudza mamiliyoni mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10000000000 | mabiliyoni khumi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10000000001 | mabiliyoni khumi kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 99999999999 | mabiliyoni makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mamiliyoni mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100000000000 | mabiliyoni zana | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 100000000001 | mabiliyoni zana kudza imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 999999999999 | mabiliyoni mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mamiliyoni mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 606 | mazana asanu ndi limodzi ndi zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 28968 | zikwi makumi awiri ndi mphambu zisanu ndi zitatu kudza mazana asanu ndi anayi ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9804474 | mamiliyoni zisanu ndi zinayi kudza zikwi mazana asanu ndi atatu ndi zinayi kudza mazana anayi ndi makumi asanu ndi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 192177532 | mamiliyoni zana ndi makumi asanu ndi anayi ndi mphambu ziwiri kudza zikwi zana ndi makumi asanu ndi awiri ndi mphambu zisanu ndi ziwiri kudza mazana asanu ndi makumi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 551567238670 | mabiliyoni mazana asanu ndi makumi asanu ndi mphambu imodzi kudza mamiliyoni mazana asanu ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi ziwiri kudza zikwi mazana awiri ndi makumi atatu ndi mphambu zisanu ndi zitatu kudza mazana asanu ndi limodzi ndi makumi asanu ndi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 52 | makumi asanu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 682 | mazana asanu ndi limodzi ndi makumi asanu ndi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 4804 | zikwi zinayi kudza mazana asanu ndi atatu ndi zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1549430 | miliyoni imodzi kudza zikwi mazana asanu ndi makumi anayi ndi mphambu zisanu ndi zinayi kudza mazana anayi ndi makumi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 966955032 | mamiliyoni mazana asanu ndi anayi ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi imodzi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi mphambu zisanu kudza makumi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 339808290570 | mabiliyoni mazana atatu ndi makumi atatu ndi mphambu zisanu ndi zinayi kudza mamiliyoni mazana asanu ndi atatu ndi zisanu ndi zitatu kudza zikwi mazana awiri ndi makumi asanu ndi anayi kudza mazana asanu ndi makumi asanu ndi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 36 | makumi atatu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 14624 | zikwi khumi ndi mphambu zinayi kudza mazana asanu ndi limodzi ndi makumi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 999666 | zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi limodzi ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 254351348 | mamiliyoni mazana awiri ndi makumi asanu ndi mphambu zinayi kudza zikwi mazana atatu ndi makumi asanu ndi mphambu imodzi kudza mazana atatu ndi makumi anayi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 324638818630 | mabiliyoni mazana atatu ndi makumi awiri ndi mphambu zinayi kudza mamiliyoni mazana asanu ndi limodzi ndi makumi atatu ndi mphambu zisanu ndi zitatu kudza zikwi mazana asanu ndi atatu ndi khumi ndi mphambu zisanu ndi zitatu kudza mazana asanu ndi limodzi ndi makumi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 24 | makumi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 994 | mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 29532 | zikwi makumi awiri ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi makumi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 2427822 | mamiliyoni ziwiri kudza zikwi mazana anayi ndi makumi awiri ndi mphambu zisanu ndi ziwiri kudza mazana asanu ndi atatu ndi makumi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 749611280 | mamiliyoni mazana asanu ndi awiri ndi makumi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi limodzi ndi khumi ndi mphambu imodzi kudza mazana awiri ndi makumi asanu ndi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 623046688962 | mabiliyoni mazana asanu ndi limodzi ndi makumi awiri ndi mphambu zitatu kudza mamiliyoni makumi anayi ndi mphambu zisanu ndi imodzi kudza zikwi mazana asanu ndi limodzi ndi makumi asanu ndi atatu ndi mphambu zisanu ndi zitatu kudza mazana asanu ndi anayi ndi makumi asanu ndi limodzi ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 64 | makumi asanu ndi limodzi ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 10968 | zikwi khumi kudza mazana asanu ndi anayi ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 4884522 | mamiliyoni zinayi kudza zikwi mazana asanu ndi atatu ndi makumi asanu ndi atatu ndi mphambu zinayi kudza mazana asanu ndi makumi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 642683756 | mamiliyoni mazana asanu ndi limodzi ndi makumi anayi ndi mphambu ziwiri kudza zikwi mazana asanu ndi limodzi ndi makumi asanu ndi atatu ndi mphambu zitatu kudza mazana asanu ndi awiri ndi makumi asanu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 263643234686 | mabiliyoni mazana awiri ndi makumi asanu ndi limodzi ndi mphambu zitatu kudza mamiliyoni mazana asanu ndi limodzi ndi makumi anayi ndi mphambu zitatu kudza zikwi mazana awiri ndi makumi atatu ndi mphambu zinayi kudza mazana asanu ndi limodzi ndi makumi asanu ndi atatu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 482 | mazana anayi ndi makumi asanu ndi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 26324 | zikwi makumi awiri ndi mphambu zisanu ndi imodzi kudza mazana atatu ndi makumi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9416038 | mamiliyoni zisanu ndi zinayi kudza zikwi mazana anayi ndi khumi ndi mphambu zisanu ndi imodzi kudza makumi atatu ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 565402376 | mamiliyoni mazana asanu ndi makumi asanu ndi limodzi ndi mphambu zisanu kudza zikwi mazana anayi ndi ziwiri kudza mazana atatu ndi makumi asanu ndi awiri ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 785078067066 | mabiliyoni mazana asanu ndi awiri ndi makumi asanu ndi atatu ndi mphambu zisanu kudza mamiliyoni makumi asanu ndi awiri ndi mphambu zisanu ndi zitatu kudza zikwi makumi asanu ndi limodzi ndi mphambu zisanu ndi ziwiri kudza makumi asanu ndi limodzi ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 798 | mazana asanu ndi awiri ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 42288 | zikwi makumi anayi ndi mphambu ziwiri kudza mazana awiri ndi makumi asanu ndi atatu ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 6326370 | mamiliyoni zisanu ndi imodzi kudza zikwi mazana atatu ndi makumi awiri ndi mphambu zisanu ndi imodzi kudza mazana atatu ndi makumi asanu ndi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 200002020 | mamiliyoni mazana awiri kudza zikwi ziwiri kudza makumi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 570149832374 | mabiliyoni mazana asanu ndi makumi asanu ndi awiri kudza mamiliyoni zana ndi makumi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi atatu ndi makumi atatu ndi mphambu ziwiri kudza mazana atatu ndi makumi asanu ndi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 48 | makumi anayi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 730 | mazana asanu ndi awiri ndi makumi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 27052 | zikwi makumi awiri ndi mphambu zisanu ndi ziwiri kudza makumi asanu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 524446 | zikwi mazana asanu ndi makumi awiri ndi mphambu zinayi kudza mazana anayi ndi makumi anayi ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 943709184 | mamiliyoni mazana asanu ndi anayi ndi makumi anayi ndi mphambu zitatu kudza zikwi mazana asanu ndi awiri ndi zisanu ndi zinayi kudza zana ndi makumi asanu ndi atatu ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 87661261618 | mabiliyoni makumi asanu ndi atatu ndi mphambu zisanu ndi ziwiri kudza mamiliyoni mazana asanu ndi limodzi ndi makumi asanu ndi limodzi ndi mphambu imodzi kudza zikwi mazana awiri ndi makumi asanu ndi limodzi ndi mphambu imodzi kudza mazana asanu ndi limodzi ndi khumi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 998 | mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1672 | chikwi kudza mazana asanu ndi limodzi ndi makumi asanu ndi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 9472410 | mamiliyoni zisanu ndi zinayi kudza zikwi mazana anayi ndi makumi asanu ndi awiri ndi mphambu ziwiri kudza mazana anayi ndi khumi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 192648540 | mamiliyoni zana ndi makumi asanu ndi anayi ndi mphambu ziwiri kudza zikwi mazana asanu ndi limodzi ndi makumi anayi ndi mphambu zisanu ndi zitatu kudza mazana asanu ndi makumi anayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 921549914350 | mabiliyoni mazana asanu ndi anayi ndi makumi awiri ndi mphambu imodzi kudza mamiliyoni mazana asanu ndi makumi anayi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi anayi ndi khumi ndi mphambu zinayi kudza mazana atatu ndi makumi asanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 56 | makumi asanu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 954 | mazana asanu ndi anayi ndi makumi asanu ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 75300 | zikwi makumi asanu ndi awiri ndi mphambu zisanu kudza mazana atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 2206550 | mamiliyoni ziwiri kudza zikwi mazana awiri ndi zisanu ndi imodzi kudza mazana asanu ndi makumi asanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 52396536 | mamiliyoni makumi asanu ndi mphambu ziwiri kudza zikwi mazana atatu ndi makumi asanu ndi anayi ndi mphambu zisanu ndi imodzi kudza mazana asanu ndi makumi atatu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 579085519850 | mabiliyoni mazana asanu ndi makumi asanu ndi awiri ndi mphambu zisanu ndi zinayi kudza mamiliyoni makumi asanu ndi atatu ndi mphambu zisanu kudza zikwi mazana asanu ndi khumi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi atatu ndi makumi asanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 710 | mazana asanu ndi awiri ndi khumi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 76032 | zikwi makumi asanu ndi awiri ndi mphambu zisanu ndi imodzi kudza makumi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 6477394 | mamiliyoni zisanu ndi imodzi kudza zikwi mazana anayi ndi makumi asanu ndi awiri ndi mphambu zisanu ndi ziwiri kudza mazana atatu ndi makumi asanu ndi anayi ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 655338452 | mamiliyoni mazana asanu ndi limodzi ndi makumi asanu ndi mphambu zisanu kudza zikwi mazana atatu ndi makumi atatu ndi mphambu zisanu ndi zitatu kudza mazana anayi ndi makumi asanu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 376926392358 | mabiliyoni mazana atatu ndi makumi asanu ndi awiri ndi mphambu zisanu ndi imodzi kudza mamiliyoni mazana asanu ndi anayi ndi makumi awiri ndi mphambu zisanu ndi imodzi kudza zikwi mazana atatu ndi makumi asanu ndi anayi ndi mphambu ziwiri kudza mazana atatu ndi makumi asanu ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 72 | makumi asanu ndi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 746 | mazana asanu ndi awiri ndi makumi anayi ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 220 | mazana awiri ndi makumi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 8373518 | mamiliyoni zisanu ndi zitatu kudza zikwi mazana atatu ndi makumi asanu ndi awiri ndi mphambu zitatu kudza mazana asanu ndi khumi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 783839984 | mamiliyoni mazana asanu ndi awiri ndi makumi asanu ndi atatu ndi mphambu zitatu kudza zikwi mazana asanu ndi atatu ndi makumi atatu ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi atatu ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 412484295074 | mabiliyoni mazana anayi ndi khumi ndi mphambu ziwiri kudza mamiliyoni mazana anayi ndi makumi asanu ndi atatu ndi mphambu zinayi kudza zikwi mazana awiri ndi makumi asanu ndi anayi ndi mphambu zisanu kudza makumi asanu ndi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 622 | mazana asanu ndi limodzi ndi makumi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 30872 | zikwi makumi atatu kudza mazana asanu ndi atatu ndi makumi asanu ndi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 5769354 | mamiliyoni zisanu kudza zikwi mazana asanu ndi awiri ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi zinayi kudza mazana atatu ndi makumi asanu ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 157618508 | mamiliyoni zana ndi makumi asanu ndi mphambu zisanu ndi ziwiri kudza zikwi mazana asanu ndi limodzi ndi khumi ndi mphambu zisanu ndi zitatu kudza mazana asanu ndi zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 974320186462 | mabiliyoni mazana asanu ndi anayi ndi makumi asanu ndi awiri ndi mphambu zinayi kudza mamiliyoni mazana atatu ndi makumi awiri kudza zikwi zana ndi makumi asanu ndi atatu ndi mphambu zisanu ndi imodzi kudza mazana anayi ndi makumi asanu ndi limodzi ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 626 | mazana asanu ndi limodzi ndi makumi awiri ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 42836 | zikwi makumi anayi ndi mphambu ziwiri kudza mazana asanu ndi atatu ndi makumi atatu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 4750150 | mamiliyoni zinayi kudza zikwi mazana asanu ndi awiri ndi makumi asanu kudza zana ndi makumi asanu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 579496680 | mamiliyoni mazana asanu ndi makumi asanu ndi awiri ndi mphambu zisanu ndi zinayi kudza zikwi mazana anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi imodzi kudza mazana asanu ndi limodzi ndi makumi asanu ndi atatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 603873627226 | mabiliyoni mazana asanu ndi limodzi ndi zitatu kudza mamiliyoni mazana asanu ndi atatu ndi makumi asanu ndi awiri ndi mphambu zitatu kudza zikwi mazana asanu ndi limodzi ndi makumi awiri ndi mphambu zisanu ndi ziwiri kudza mazana awiri ndi makumi awiri ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 44 | makumi anayi ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 390 | mazana atatu ndi makumi asanu ndi anayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 39216 | zikwi makumi atatu ndi mphambu zisanu ndi zinayi kudza mazana awiri ndi khumi ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 8760386 | mamiliyoni zisanu ndi zitatu kudza zikwi mazana asanu ndi awiri ndi makumi asanu ndi limodzi kudza mazana atatu ndi makumi asanu ndi atatu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 28697540 | mamiliyoni makumi awiri ndi mphambu zisanu ndi zitatu kudza zikwi mazana asanu ndi limodzi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi ziwiri kudza mazana asanu ndi makumi anayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 160169819542 | mabiliyoni zana ndi makumi asanu ndi limodzi kudza mamiliyoni zana ndi makumi asanu ndi limodzi ndi mphambu zisanu ndi zinayi kudza zikwi mazana asanu ndi atatu ndi khumi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi makumi anayi ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 68 | makumi asanu ndi limodzi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 658 | mazana asanu ndi limodzi ndi makumi asanu ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 94572 | zikwi makumi asanu ndi anayi ndi mphambu zinayi kudza mazana asanu ndi makumi asanu ndi awiri ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 1998206 | miliyoni imodzi kudza zikwi mazana asanu ndi anayi ndi makumi asanu ndi anayi ndi mphambu zisanu ndi zitatu kudza mazana awiri ndi zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 423018464 | mamiliyoni mazana anayi ndi makumi awiri ndi mphambu zitatu kudza zikwi khumi ndi mphambu zisanu ndi zitatu kudza mazana anayi ndi makumi asanu ndi limodzi ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 587787609106 | mabiliyoni mazana asanu ndi makumi asanu ndi atatu ndi mphambu zisanu ndi ziwiri kudza mamiliyoni mazana asanu ndi awiri ndi makumi asanu ndi atatu ndi mphambu zisanu ndi ziwiri kudza zikwi mazana asanu ndi limodzi ndi zisanu ndi zinayi kudza zana ndi zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 32 | makumi atatu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 174 | zana ndi makumi asanu ndi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 37352 | zikwi makumi atatu ndi mphambu zisanu ndi ziwiri kudza mazana atatu ndi makumi asanu ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 7057658 | mamiliyoni zisanu ndi ziwiri kudza zikwi makumi asanu ndi mphambu zisanu ndi ziwiri kudza mazana asanu ndi limodzi ndi makumi asanu ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 578749756 | mamiliyoni mazana asanu ndi makumi asanu ndi awiri ndi mphambu zisanu ndi zitatu kudza zikwi mazana asanu ndi awiri ndi makumi anayi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi awiri ndi makumi asanu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 107932625870 | mabiliyoni zana ndi zisanu ndi ziwiri kudza mamiliyoni mazana asanu ndi anayi ndi makumi atatu ndi mphambu ziwiri kudza zikwi mazana asanu ndi limodzi ndi makumi awiri ndi mphambu zisanu kudza mazana asanu ndi atatu ndi makumi asanu ndi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 274 | mazana awiri ndi makumi asanu ndi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 97508 | zikwi makumi asanu ndi anayi ndi mphambu zisanu ndi ziwiri kudza mazana asanu ndi zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 2126006 | mamiliyoni ziwiri kudza zikwi zana ndi makumi awiri ndi mphambu zisanu ndi imodzi kudza zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 484543448 | mamiliyoni mazana anayi ndi makumi asanu ndi atatu ndi mphambu zinayi kudza zikwi mazana asanu ndi makumi anayi ndi mphambu zitatu kudza mazana anayi ndi makumi anayi ndi mphambu zisanu ndi zitatu | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 147518820554 | mabiliyoni zana ndi makumi anayi ndi mphambu zisanu ndi ziwiri kudza mamiliyoni mazana asanu ndi khumi ndi mphambu zisanu ndi zitatu kudza zikwi mazana asanu ndi atatu ndi makumi awiri kudza mazana asanu ndi makumi asanu ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 92 | makumi asanu ndi anayi ndi mphambu ziwiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 77920 | zikwi makumi asanu ndi awiri ndi mphambu zisanu ndi ziwiri kudza mazana asanu ndi anayi ndi makumi awiri | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 461874 | zikwi mazana anayi ndi makumi asanu ndi limodzi ndi mphambu imodzi kudza mazana asanu ndi atatu ndi makumi asanu ndi awiri ndi mphambu zinayi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
| 88619956 | mamiliyoni makumi asanu ndi atatu ndi mphambu zisanu ndi zitatu kudza zikwi mazana asanu ndi limodzi ndi khumi ndi mphambu zisanu ndi zinayi kudza mazana asanu ndi anayi ndi makumi asanu ndi mphambu zisanu ndi imodzi | unavailable | needs native speaker | No ICU spellout rules for ny; en fallback rejected. Needs native speaker. |
