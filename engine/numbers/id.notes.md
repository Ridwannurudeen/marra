# Indonesian number-rule notes

Status: **needs native-speaker review**. Demo: `IDR_DOT`, Indonesian rupiah, whole rupiah only.

<!-- Rule map: units[0..11] come from ICU %spellout-cardinal; 12–19 are digit + belas. Tens 20–90 are digit + puluh, followed by a space and any residual unit. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/id.txt -->
<!-- Rule map: scales[100] selects seratus and omits the coefficient at one, otherwise coefficient + ratus; scales[1000] analogously uses seribu/ribu. juta and miliar retain satu. All remainders use spaces without dan. These are direct translations of the ICU rules. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/id.txt -->
<!-- Rule map: the major noun rupiah, with number-first order and no plural suffix, is attested by Bank Indonesia's denomination reading seratus rupiah. Source: https://www.bi.go.id/id/publikasi/peraturan/pages/pbi_183916.aspx -->
<!-- Rule map: IDR_DOT has zero spoken/accounting decimal digits solely because this task asks for rupiah with no spoken minor unit. This is not a claim that the currency lacks a subdivision: Article 3(2) expressly defines one rupiah as 100 sen. Source: https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Konsolidasi-UU-No.7-Tahun-2011-Mata%20Uang.pdf -->
<!-- Inference: applying the uninflected rupiah noun to every integer, including zero, is the profile's canonical amount construction. Native review remains required. Empty minor labels are unreachable because the demo profile has zero minor digits. -->

The integer grammar is intended to match ICU4J 79.1 throughout the supported range. The profile input is whole rupiah, not a sen value rounded or truncated to rupiah. Native review must confirm group names, absence of dan, the rupiah noun and this requested whole-unit policy. Twenty produced amounts are generated into `engine/NUMBERS-REVIEW.md`.
