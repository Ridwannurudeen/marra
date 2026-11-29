# Modern Standard Arabic (`ar`) number rules

Status: **needs native-speaker review**. The demo is `EGP_DOT`: Egyptian pound
جنيه and piastre قرش. It selects an MSA nominative amount-label register,
with case-bearing letters retained and optional vowel marks omitted.
It does not select Egyptian colloquial numeral forms.

<!-- Rule: basic masculine counting forms, unit-before-ten compounds with و,
nominative tens, masculine أحد عشر / اثنا عشر, noun-number agreement and case.
Primary written grammar: Dr Al-Mukhtar Ahmad, language researcher/editor,
Al Jazeera Learning Arabic, قواعد العدد في اللغة العربية:
https://learning.aljazeera.net/en/Blogs/قواعد-العدد-في-اللغة-العربية
The grammar's table says 1/2 follow the noun; 3–10 take plural genitive nouns;
11–99 take singular accusative nouns; hundred/thousand/million/billion take
singular genitive nouns. Its examples verify masculine أحد عشر and nominative
اثنا عشر / عشرون, rather than blindly using the ICU default's forms.
The JSON directly enumerates 0–99 to keep reverse tens ordering in data. -->

<!-- Rule: singular counted nouns after hundreds and the large scale words.
Primary written answer from Al Jazeera Learning Arabic, تمييز العدد:
https://learning.aljazeera.net/ar/node/590
This explicitly gives مئة دينار، ألف درهم، مليون ريال as genitive constructions.
The generic counted-noun rule is reused for scale heads and currency amounts.
Thousand, million and billion are masculine nouns; hundred is feminine, hence
ثلاثمائة rather than ثلاثة مائة. Fused hundred spelling is the selected
traditional spelling; مئة/مئتان orthographic variants are not parser aliases. -->

<!-- Rule: the written traditional hundred forms مائة / مائتان / ثلاثمائة
and their compounds. Primary teaching source, lesson on added orthographic
letters, hosted by Saudi OER platform SHMS:
https://shms-prod.s3.amazonaws.com/media/editor/141583/الدرس_الخامس_الحروف_التي_تزاد_في_الكلمة.pdf
The lesson explicitly permits مئة and مائة, and lists مائتان, ثلاثمائة and
أربعمائة. Remaining hundred stems and lexical spellings were cross-checked
against the official ICU rule source:
https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ar.txt
ICU is supporting lexical evidence, not the authority for this profile's
masculine agreement or nominative dual choice. -->

<!-- Rule: EGP major/minor vocabulary, singular/dual/3–10/11–99 noun forms,
and construct مائتا جنيه. Primary issuer evidence: Central Bank of Egypt,
Statistical Bulletin volume 64 issue 2 (2023/2024), printed page 79:
https://www.cbe.org.eg/-/media/project/cbe/listing/research/volumes/2023-2024/مجلد-64-رقم-2.pdf
The denomination table prints جنيه واحد, خمسة جنيهات, عشرة جنيهات,
عشرون جنيها, مائة جنيه, مائتا جنيه and خمسة وعشرون قرشا.
Nominative جنيهان / قرشان and plural قروش follow regular dual morphology and
the noun's plural, and remain native-review items. Decimal ratio: Deutsche
Bundesbank's official Metadata on the currencies of the world, Egypt entry:
https://www.bundesbank.de/resource/blob/710190/2df8b7d11fede7eb7ec63b1fd9ee86ec/472B63F073F071307366337C94F8C870/metadaten-en-data.pdf
The entry specifies EGP and 100 piastres (also 1,000 milliemes) per pound.
This profile chooses the hundredth/piastre minor unit. -->

<!-- Rule: the broken plural of قرش is قروش. Primary dictionary source:
Cairo Arabic Language Academy, المعجم الوسيط, قرش entry:
https://www.arabicacademy.gov.eg/ar/search_engine/roots/قرش
The entry explicitly identifies the currency unit and plural قروش.
The nominative dual قرشان follows the sourced regular dual grammar. -->

`counted` explicitly applies the grammar to the final two digits. At 101/102,
the profile selects a careful additive construction: مائة جنيه وجنيه واحد
and مائة جنيه وجنيهان. The same construction counts a scale coefficient:
101 million is مائة مليون ومليون واحد. These are implementation choices
derived from the sourced 1/2 and hundred constructions, not quotations or
claims of universal banking preference. The first matching construct suffix
alone is replaced: ألفان → ألفا must not then also become ألف in that pass.

ICU differences must be listed individually in the generated report. Expected
classes include hamza orthography, masculine 11, fused/gendered hundreds,
nominative versus oblique duals, 3–10 scale plurals, accusative scale nouns,
construct duals and the explicit repeated-noun 101/102 construction. Every
class has a reason; parity with ICU is not a native approval.

Native questions and 20 generated amounts are in `engine/NUMBERS-REVIEW.md`.
Approve group nouns and duals, attached و throughout, جنيه/قرش case and plural
forms, the explicit 101/102 construction, and dropping a zero minor component.
