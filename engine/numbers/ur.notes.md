# Urdu number-rule notes

Status: **needs native-speaker review**. Demo: `PKR_DOT`, Pakistani rupee / paisa, two accounting decimals.

<!-- Rule map: units[0..99] are all 100 ICU %spellout-cardinal atoms, compared byte for byte with the installed ICU4J 79.1 formatter. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ur.txt -->
<!-- Rule map: every scale uses a preceding coefficient, retained ایک, the same singular/plural scale word and spaces: سو, ہزار, لاکھ, کروڑ. The source also omits and inside integer groups. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ur.txt -->
<!-- Rule map: recursively retaining کروڑ above 10^7 is the chosen lakh/crore grouping policy, matching the engine's hi approach. ICU switches to ارب at 10^9 and کھرب at 10^11. The report must classify these high-value differences as grouping choices, not unexplained grammar differences. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ur.txt -->
<!-- Rule map: PKR and the Pakistani rupee display name follow CLDR ur; the State Bank records the rupee's decimal paisa system. Sources: https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ur.xml and https://archive.sbp.org.pk/finance/Coins.asp and https://www.sbp.org.pk/our-operations/rupay-ko-pehchano -->
<!-- Rule map: amount.singularValues [1] follows the CLDR ur integer cardinal rule. Source: https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml -->
<!-- Inference: local short nouns روپیہ/روپے and پیسہ/پیسے, number-first order, اور between the components and dropping zero paisa are composed amount grammar requiring native confirmation. The current minor-unit profile represents accounting hundredths; it makes no claim about paisa-coin circulation. -->

Parsing is a canonical inverse, including Urdu script and exact spaces. It does not accept transliteration or alternative digits. Native questions cover the scale names, recursive crore, conjunction placement, singular/plural counted nouns and whether paisa is the preferred account-balance reading. Twenty produced amounts are generated into `engine/NUMBERS-REVIEW.md`.
