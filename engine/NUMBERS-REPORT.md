# Fourteen additional number languages

Verified 23 November 2026. All fourteen languages are implemented in TypeScript
and Kotlin for integers 0–999,999,999,999 and their selected currency profiles.
All fourteen **need native-speaker review**. Source verification and canonical
round trips do not approve pronunciation or a banking/broadcast register.

The complete [ICU comparison](NUMBERS-REFERENCE.md) lists every one of the
2,800 comparisons and explains every difference. The
[review sheet](NUMBERS-REVIEW.md) has twenty produced amounts per language and
specific questions about group words, connectors and currency units. Each
companion notes file maps individual rules to written sources in comments and
distinguishes sourced rules from implementation choices.

| Language | Features and demo | Written rule sources | ICU matches / differences | Review |
|---|---|---|---:|---|
| pcm | Decimal Pidgin stems; short scale; naira/kobo, `NGN_DOT` | [Faraclas, NLA orthography, CLDR and CBN](numbers/pcm.notes.md) | No reference | Needed |
| ig | Decimal iri/narị/puku/nde/ijeri; noun order; naira/kobo, `NGN_DOT` | [Harvard ELIAS, NOUN, CLDR and CBN](numbers/ig.notes.md) | No reference | Needed |
| yo | Vigesimal/subtractive forms; contracted five-below-decade family; irregular hundreds/thousands; ọ̀kẹ́; financial million/billion terms; naira/kobo, `NGN_DOT` | [Babarinde, Fábùnmi, banknote analysis, Ekiti audit and radio study](numbers/yo.notes.md) | No reference | Needed |
| zh | Simplified 万/亿 groups; 零 gaps; initial 十/internal 一十; scoped 两/二; 元/角/分, `CNY_DOT` | [Huang/Li textbook, 陆国市, ICU and RMB regulation](numbers/zh.notes.md) | 140 / 60 | Needed |
| ar | MSA dual/plural/case and construct forms; Egyptian pound/qirsh, `EGP_DOT` | [Al Jazeera grammar, SHMS and CBE](numbers/ar.notes.md) | 70 / 130 | Needed |
| es | Spanish long scale; irregular hundreds; un/veintiún apocope; Mexican peso/centavo, `MXN_DOT` | [RAE and ICU](numbers/es.notes.md) | 160 / 40 | Needed |
| pt | Brazilian short scale; cem/cento; conditional e; real/reais and centavo, `BRL_COMMA` | [Yale, Goiânia teaching material, Senate and ICU](numbers/pt.notes.md) | 200 / 0 | Needed |
| bn | Irregular atoms and recursive lakh/crore; taka/poisha, `BDT_DOT` | [ICU, CLDR and Bangladesh Coinage Order](numbers/bn.notes.md) | 173 / 27 | Needed |
| id | belas/puluh/ratus/ribu, seratus/seribu and miliar; whole rupiah, `IDR_DOT` | [ICU and Bank Indonesia](numbers/id.notes.md) | 200 / 0 | Needed |
| am | Modern lexical tens; አስራ teens; ሺህ; birr/santim with ከ join, `ETB_DOT` | [Appleyard, Leslau, Isenberg, ICU and NBE](numbers/am.notes.md) | 33 / 167 | Needed |
| so | Units-before-tens compounds; iyo; hal with counted shilling; whole Somali shilling, `SOS_DOT` | [Nilsson, Harvard ELIAS, Warner and Central Bank of Somalia](numbers/so.notes.md) | No reference | Needed |
| ak | Asante Twi object forms and contracted hundreds; scale-first groups; cedi/pesewa, `GHS_DOT` | [Harvard ELIAS, NYSED glossary, CLDR and Ghana teaching guide](numbers/ak.notes.md) | 7 / 193 | Needed |
| ur | Irregular atoms and recursive lakh/crore; Pakistani rupee/paisa agreement, `PKR_DOT` | [ICU, CLDR and State Bank of Pakistan](numbers/ur.notes.md) | 173 / 27 | Needed |
| zu | Abstract numbers; class-6/class-10 concord and contextual currency agreement; rand/cent, `ZAR_DOT` | [UNISA, NWU, LDC, DBE and Treasury](numbers/zu.notes.md) | No reference | Needed |

ICU4J 79.1 actually supplies Akan spellout. The other five unavailable references
resolve to English; the report rejects that fallback. Differences include
Chinese zero conventions and scoped 两, Arabic agreement and orthography, Spanish soft
hyphens, Bangla/Urdu arab/kharab grouping, modern Amharic forms, and Asante Twi
vocabulary/group grammar. The report guards its explanations against complete
reference strings; unclassified differences fail tests.

Two source limits need particular attention. No comprehensive modern Yoruba
banking/radio amount style guide was verified: the draft combines documented
monetary usage and linguistic rules, with every extrapolation identified. Akan's
selected Harvard Asante source and ICU assign different million/billion words;
the native review asks reviewers to resolve those exact magnitudes. Constructed
high-group connectors in Igbo, Akan and Zulu also require native confirmation.
Chinese now uses 元/角/分, with 零 bridging an empty 角 slot after 元, and drops
zero major/minor components where specified. Yoruba uses the requested 25 form
`mẹ́ẹ̀dọ́gbọ̀n`; Babarinde prints `mẹ́ẹ̀dọ́gbọ̀n`, so the extra vowel remains
an explicit native-review question. The full 15–195 contraction audit distinguishes
directly attested forms from pattern-derived later forms.

The interpreter additions are shared and controlled by rule data: group-head
overrides, conditional joins, remainder order, initial-only one omission,
first-match suffix substitutions, named concord contexts, counted nouns and
amount order/word overrides. Generic currency data now adds exact `majorWords`,
`minorParts` with values/labels, `minorZeroJoin` and `omitZeroMajor`; the TS and
Kotlin interpreters share that behavior without language branches. The inverse admits only a unique candidate whose
complete canonical rendering matches. A grammar-derived cached length bound
prevents malformed Chinese scale repetitions from overflowing either stack.

The eleven added profiles are number-only. Existing `MONEY_PROFILES`, alert
parsing, teaching, balance and wire profiles are unchanged. Whole-unit IDR/SOS
inputs are not divided by 100. Two-decimal profiles omit a zero minor component.
No dependencies were added; ICU remains test-only.

Final verification:

| Check | Result |
|---|---:|
| `npm --prefix engine/ts test`, including strict typechecking | 11,048 passed; zero failures/skips |
| Complete Kotlin engine suite, JDK 21.0.13.1+2, `ANDROID_HOME` set, offline with strict dependency verification | 14,589 passed; zero failures/errors/skips |
| `node engine/scripts/generate-numbers.mjs --check` | Passed: all twenty rules, new vectors and review samples current |
| `node engine/scripts/cross-check.mjs` | 168,746 paired cases across eighty APIs; zero common-domain divergences |
| Additional compact-JSON differential checks | 2,028 passed |
| Number API paired cases | spell 6,048; parse 6,077; spellAmount 2,621; zero divergences |

Fix 1 verification, included in the full suites and the differential runner:

| Change | Regression evidence |
|---|---|
| Frozen-vector supersession | Three unchanged original inputs, three explicit Yoruba successes and three new `und` rejections execute in all three runners; current SHA-256 is recorded below; only public spec citations have changed. Missing metadata was reproduced as a failing TS regression before the declaration was added. |
| Chinese 两/二 | 17 independent spell expectations, their 17 canonical parse inverses and 10 noncanonical rejections: 44 shared cases. Both engines first failed the new 两千 regression and now pass. |
| Chinese 角/分 | 23 independent amount expectations cover the requested four examples, zero parts, scoped 两元 and high groups. Both engines first failed the sub-yuan regression and now pass; the TS 12.34 regression also reproduced the total-分 error. |
| Yoruba contractions | 19 exact spell expectations and their 19 parse inverses, 18 obsolete expanded-form rejections and one exact minor-unit amount: 57 shared cases. The old 25 spelling failed the requested expectation before the rule change. |
| Windows `ts/nul` | Removed the directory and 40 generated files; directory enumeration confirms absence. |

The focused TS run for supersession metadata, positive cases, replacement
rejections and both independent regression vectors passed 131/131. The Kotlin
ICU classification regression was also reproduced failing before the reason
model was updated; the final report lists 140 matches and 60 documented Chinese
differences. Generator `--check` covers rules, supersession, all 6,007 additional
concrete cases and all 280 native-review samples. A separate read-only review
found no correctness issues and passed 43 independent offline assertions.

The Kotlin suite includes 79 added properties/examples and 2,804 added reference
tests. Its new dense collision properties check 36,222,604 normalized integer
and local-amount forms, including 0–1,200,000 and sampled higher groups. The
TypeScript suite also checks every new language below 10,000 and higher scale
combinations. These properties sample higher magnitudes; they do not exhaust
the full integer range. Existing Q5 JSON-number differences remain separately
asserted and are not number-word divergences. Raw differential counts are in
[cross-check-results.json](kotlin/cross-check-results.json).

All pre-existing vector cases and the six original language JSON files are
unchanged. Public spec citations were updated for this snapshot; `vectors/numbers.json` has SHA-256
`2E92795C8CA9DF09ECF0ECB3CCEA03C9ECE049CEF7410F762E234310FD9D3AEA`.
Its three historical unsupported-`yo` inputs execute unchanged under the added
family's data-level `supersedes` declaration. The English `one` parse now rejects
`number-words`; a separate canonical `ọ̀kan` parse succeeds. Spell and amount
successes also run explicitly. `NUMBERS-MORE-REJECT` supplies all three `und`
language rejections, and the runners validate every source/replacement reference.
The added shared family has 6,007 concrete cases, including 67 independent Chinese
regressions, 57 Yoruba contraction regressions and three `und` rejections. The
three positive supersession cases execute additionally. The existing six-language ICU report in
`voice/` is unchanged; this work changes only `engine/`.

No commit, deployment, model API request or audio generation was performed. All
new fixture amounts are synthetic. Native review of the twenty samples per
language is the remaining language-approval step. The stray Windows `engine/ts/nul`
directory and its forty generated JS/declaration files were removed and its absence
verified by directory enumeration. Automatic approval review during the earlier verification
blocked deletion of the ignored `kotlin/.gradle/number-bound-proof` temporary build
with reason “blocked by policy”; that cache remains.
