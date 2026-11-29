# Additional number-language references

Offline synthetic integers only. Each of the fourteen new languages uses the unchanged 200 distinct values in `engine/vectors/numbers.json` → `sampling.numbers`. All 2,800 spellings round-trip in both engines' shared-vector tests; this report also checks Kotlin's canonical inverse for every row. This corpus samples the range 0–999,999,999,999; it does not exhaust it. [Native review](NUMBERS-REVIEW.md) contains twenty generated amounts per language and the unresolved questions. Every added language **needs native-speaker review**.

ICU4J is an independent test dependency, `com.ibm.icu:icu4j:79.1`, runtime `79.1.0.0`, SHA-256 `28b292e60d0d00c496bae88a15b2615f89f781be13670aeac9dc90f189570e07` as pinned in Gradle dependency verification. The report uses each locale's actual default SPELLOUT rules. `ACTUAL_LOCALE` must retain the requested language; fallback output is rejected, never called a comparison. ICU is absent from production runtime. Exact comparisons preserve spaces, diacritics, punctuation and U+00AD. Written sources and explicit implementation inferences are mapped in each companion notes file.

Mismatch classification is guarded by complete-string source models for Chinese, Arabic, Amharic and Akan; by exact U+00AD removal for Spanish; and by exact arab/kharab regrouping for Bangla/Urdu. A difference outside those documented transformations fails the tests. Matching ICU establishes neither natural monetary grammar nor pronunciation approval. The six-language legacy report and all existing vectors are preserved.

| Language | Demo profile | Features | Written sources | Review status |
|---|---|---|---|---|
| pcm | `NGN_DOT` | English-derived decimal cardinal stems, hyphenated tens, coefficient-first short-scale groups; invariant naira/kobo and an between major/minor. | [Rule notes](numbers/pcm.notes.md); [1](https://www.routledge.com/Nigerian-Pidgin/Faraclas/p/book/9780203192801), [2](https://www.ifra-nigeria.org/research/former-projects/89-guide-to-standard-naija-orthography-an-nla-harmonized-writing-system-for-common-naija-publications), [3](https://apics-online.info/surveys/17), [4](https://asjp.cerist.dz/en/downArticle/880/4/2/244387), [5](https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/pcm.xml), [6](https://www.cbn.gov.ng/currency/historycur.html) | needs native-speaker review |
| ig | `NGN_DOT` | Modern decimal Igbo with iri + multiplier, narị/puku/nde/ijeri; noun-first amounts except otu; explicit tinye at high-group boundaries. | [Rule notes](numbers/ig.notes.md); [1](https://elias.unix.fas.harvard.edu/languages/igbo/beginning/5/numbers), [2](https://nou.edu.ng/coursewarecontent/IGB%20122%20INTRODUCTION%20TO%20GRAMMATICAL%20PATTERNS%20IN%20IGBO%20.pdf), [3](https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ig.xml), [4](https://unicode.org/cldr/charts/45/summary/ig.html), [5](https://www.cbn.gov.ng/currency/historycur.html) | needs native-speaker review |
| yo | `NGN_DOT` | Traditional vigesimal/subtractive 0–199 with contracted five-below-decade forms, irregular hundreds and 2,000-based thousand heads, ọ̀kẹ́ grouping, right-to-left lé ní addition, modern mílíọ̀nù/bílíọ̀nù financial loanwords; counted-noun amount forms. | [Rule notes](numbers/yo.notes.md); [1](https://www.iiste.org/Journals/index.php/JLLL/article/viewFile/9206/9423), [2](https://bop.unibe.ch/linguistik-online/article/download/411/653/1503), [3](https://africa.uga.edu/Yoruba/unit_04/cultureunit.html), [4](https://iljs.org.ng/index.php/iljs/article/download/99/91/93), [5](https://theartsjournal.org/index.php/site/article/viewFile/50/50), [6](https://www.ekitistate.gov.ng/wp-content/uploads/2023/2023AkojopoAbajadeAyewoOwo.pdf), [7](https://faculty.georgetown.edu/rtk8/Ajiboye%202010%20plural%20strategies%20in%20yoruba.pdf), [8](https://www.ijcaonline.org/archives/volume177/number20/olayinka-2019-ijca-919646.pdf), [9](https://www.cbn.gov.ng/currency/historycur.html) | needs native-speaker review |
| zh | `CNY_DOT` | Simplified Mandarin; four-digit 万/亿 grouping; single 零 gaps; initial 十 versus internal 一十; 两 before 千/万/亿 and 元 for exact two; 元/角/分 with zero-slot omission. | [Rule notes](numbers/zh.notes.md); [1](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/zh.txt), [2](https://ivantsoi.myds.me/web/schoolebook/pdf/008073.pdf), [3](https://xzfg.moj.gov.cn/law/download?LawID=778&t=1782153755625&type=pdf), [4](https://ltx.ustb.edu.cn/wxqy/zscl/bddd1e18b41c4d94bc42035c55f449eb.htm), [5](https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_b133589d1e1c4d3ea6ac7929c23839f3.html) | needs native-speaker review |
| ar | `EGP_DOT` | MSA masculine counting; unit-before-ten order; nominative duals; 3–10 plural nouns; 11–99 accusative singular; construct singular after hundreds and scales; explicit one/two remainders; Egyptian pound/piastre. | [Rule notes](numbers/ar.notes.md); [1](https://learning.aljazeera.net/en/Blogs/قواعد-العدد-في-اللغة-العربية), [2](https://learning.aljazeera.net/ar/node/590), [3](https://shms-prod.s3.amazonaws.com/media/editor/141583/الدرس_الخامس_الحروف_التي_تزاد_في_الكلمة.pdf), [4](https://www.cbe.org.eg/-/media/project/cbe/listing/research/volumes/2023-2024/مجلد-64-رقم-2.pdf), [5](https://www.bundesbank.de/resource/blob/710190/2df8b7d11fede7eb7ec63b1fd9ee86ec/472B63F073F071307366337C94F8C870/metadaten-en-data.pdf), [6](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ar.txt), [7](https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf), [8](https://www.sama.gov.sa/en-US/Currency/Pages/sixthIssue.aspx) | needs native-speaker review |
| es | `MXN_DOT` | Mexican Spanish; irregular hundreds; long scale through mil millones; masculine apocope before scales and currency nouns; de before currency after exact million multiples. | [Rule notes](numbers/es.notes.md); [1](https://www.rae.es/dpd/cardinales), [2](https://www.rae.es/dpd/uno), [3](https://www.banxico.org.mx/billetes-y-monedas/d/%7BBC672DAE-4644-C05B-57E2-2ECFF669A152%7D.pdf), [4](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/es.txt) | needs native-speaker review |
| pt | `BRL_COMMA` | Brazilian Portuguese; cem versus cento; irregular hundreds; bilhão short scale; conditional e group connectors; real/reais and de reais at exact million multiples. | [Rule notes](numbers/pt.notes.md); [1](https://drupal.yalebooks.yale.edu/sites/default/files/files/Media/9780300116311_Bom_dia_excerpt.pdf), [2](https://sme.goiania.go.gov.br/conexaoescola/ensino_fundamental/contando-o-dinheiro-do-cofrinho/), [3](https://www12.senado.leg.br/manualdecomunicacao/estilos/dinheiro), [4](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/pt.txt), [5](https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf) | needs native-speaker review |
| bn | `BDT_DOT` | ICU 0–99 atoms; fused শো hundreds; thousand/lakh/crore grouping; Bangladesh taka/poisha. | [Rule notes](numbers/bn.notes.md); [1](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/bn.txt), [2](https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/bn.xml), [3](https://bdlaws.minlaw.gov.bd/act-print-405/section-print-8967.html), [4](https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml) | needs native-speaker review |
| id | `IDR_DOT` | sebelas/belas teens; puluh tens; seratus/seribu allomorphs; juta/miliar; rupiah-only profile. | [Rule notes](numbers/id.notes.md); [1](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/id.txt), [2](https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Konsolidasi-UU-No.7-Tahun-2011-Mata%20Uang.pdf), [3](https://www.bi.go.id/id/publikasi/peraturan/pages/pbi_183916.aspx), [4](https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf) | needs native-speaker review |
| am | `ETB_DOT` | Modern lexical tens and አስራ teens; መቶ/ሺህ groups; birr/santim with the attested ከ amount join. | [Rule notes](numbers/am.notes.md); [1](https://e-learning.tsu.ge/pluginfile.php/6767/mod_resource/content/0/Colloquial_Ahmaric.pdf), [2](https://e-learning.tsu.ge/pluginfile.php/6774/mod_resource/content/0/amharic_rg.pdf), [3](https://upload.wikimedia.org/wikipedia/commons/9/9c/Grammer_of_the_Amharic_Language_%28IA_dli.granth.41167%29.pdf), [4](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/am.txt), [5](https://nbe.gov.et/about-us/bank-notes/) | needs native-speaker review |
| so | `SOS_DOT` | Northern/common Somali units-before-tens compounds with iyo, coefficient-first boqol/kun/milyan/bilyan, hal for one counted shilling; Somali-shilling major-only demo. | [Rule notes](numbers/so.notes.md); [1](https://www.morgannilsson.se/BeginnersSomaliGrammar.2021.pdf), [2](https://elias.unix.fas.harvard.edu/languages/somali/beginning/5/numbers), [3](https://arcadia.sba.uniroma3.it/bitstream/2307/5859/3/Somali%20Grammar_Vol.1_Warner.pdf), [4](https://centralbank.gov.so/so/kooxda-siyaasadda-lacagta-xeer-dejinta/) | needs native-speaker review |
| ak | `GHS_DOT` | Asante Twi object-counting forms, contracted hundreds, scale-first apem/mpem/ɔpepem/ɔpepepem; ne below 1,000 and constructed explicit ka ho high-group boundaries. | [Rule notes](numbers/ak.notes.md); [1](https://elias.unix.fas.harvard.edu/languages/twi/beginning/2/counting), [2](https://docs.steinhardt.nyu.edu/pdfs/metrocenter/atn293/elemath/elementary_math_twi.pdf), [3](https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ak.xml), [4](https://luminosfund.org/wp-content/uploads/2026/09/Ghana_Phase-3_Teachers-Guide_Luminos-Fund-Asante-Twi.pdf), [5](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ak.txt) | needs native-speaker review |
| ur | `PKR_DOT` | ICU 0–99 atoms; hundred/thousand/lakh/crore grouping; Pakistani rupee/paisa agreement. | [Rule notes](numbers/ur.notes.md); [1](https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ur.txt), [2](https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ur.xml), [3](https://archive.sbp.org.pk/finance/Coins.asp), [4](https://www.sbp.org.pk/our-operations/rupay-ko-pehchano), [5](https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml) | needs native-speaker review |
| zu | `ZAR_DOT` | Abstract counting atoms; class-6 tens/hundreds; class-10 large-group coefficients; class-5/6 currency concord; explicit high-group join. | [Rule notes](numbers/zu.notes.md); [1](https://www.unisa.ac.za/static/corporate_web/Content/UnisaOpen/freeOnlineCourse/PDF/Zulu/Learn%20online%20Zulu%20-%20Theme%203.pdf), [2](https://humanities.nwu.ac.za/sites/humanities.nwu.ac.za/files/files/music/Terminologies/Zulu-Counting.pdf), [3](https://catalog.ldc.upenn.edu/docs/LDC2017S19/LSP_206_final.pdf), [4](https://www.education.gov.za/Portals/0/Documents/MTbBE/2025_IsiZulu_Grade%204_Mathematics_Term%201_%20Worksheet.pdf), [5](https://archive.treasury.gov.za/documents/National%20Budget/2025May/PeoplesGuide/2025%20Budget%20Update%20-%20Peoples%20Guide%20-%20IsiZulu.pdf), [6](https://emandulo.apc.uct.ac.za/collection/FHYA%20Depot/Books%20and%20Published%20Records/Lewis_Grout_The_Isizulu.pdf), [7](https://www.education.gov.za/Portals/0/Documents/Manuals/2025%20Workbooks/Vol%202/Maths/grade%203/Num%20zul%20gr3%20vol2%20low%20res.pdf?ver=2024-09-01-170618-000), [8](https://www.gov.za/zu/PresidentRamaphosaOPA2024) | needs native-speaker review |

| Language | Round trips | ICU actual locale | Default rule set | Matches | Mismatches | No reference |
|---|---:|---|---|---:|---:|---:|
| pcm | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |
| ig | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |
| yo | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |
| zh | 200/200 | zh | `%spellout-numbering` | 140 | 60 | 0 |
| ar | 200/200 | ar | `%spellout-numbering` | 70 | 130 | 0 |
| es | 200/200 | es | `%spellout-numbering` | 160 | 40 | 0 |
| pt | 200/200 | pt | `%spellout-numbering` | 200 | 0 | 0 |
| bn | 200/200 | bn | `%spellout-numbering` | 173 | 27 | 0 |
| id | 200/200 | id | `%spellout-numbering` | 200 | 0 | 0 |
| am | 200/200 | am | `%spellout-numbering` | 33 | 167 | 0 |
| so | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |
| ak | 200/200 | ak | `%spellout-numbering` | 7 | 193 | 0 |
| ur | 200/200 | ur | `%spellout-numbering` | 173 | 27 | 0 |
| zu | 200/200 | en (fallback rejected) | `%spellout-numbering` | 0 | 0 | 200 |

Rebuild offline with `marra.AdditionalNumberReferenceReport` on the Kotlin test runtime classpath. `AdditionalNumberReferenceProperties` compares this entire generated document and rejects missing rows, unclassified differences and falsely claimed fallback coverage.

## pcm: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/pcm.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | zero | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1 | won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2 | tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 3 | tre | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4 | fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5 | fayv | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6 | sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7 | sevin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8 | et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9 | nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10 | ten | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 11 | ilevin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 12 | twef | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 13 | tetin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14 | fotin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 15 | fiftin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 16 | sistin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 17 | sevintin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 18 | etin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19 | nayntin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20 | twenti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21 | twenti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29 | twenti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30 | teti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 31 | teti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39 | teti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 40 | foti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 41 | foti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 49 | foti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 50 | fifti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 51 | fifti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 59 | fifti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 60 | sisti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 61 | sisti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 69 | sisti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 70 | sevinti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 71 | sevinti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79 | sevinti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80 | eti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 81 | eti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 89 | eti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 90 | naynti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 91 | naynti-won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99 | naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100 | won hondred | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 101 | won hondred won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199 | won hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200 | tu hondred | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 201 | tu hondred won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 499 | fo hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 500 | fayv hondred | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 501 | fayv hondred won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 599 | fayv hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 600 | sis hondred | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 601 | sis hondred won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 899 | et hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 900 | nayn hondred | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 901 | nayn hondred won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999 | nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000 | won tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1001 | won tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999 | nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000 | ten tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10001 | ten tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19999 | nayntin tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20000 | twenti tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20001 | twenti tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20999 | twenti tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21000 | twenti-won tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21001 | twenti-won tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79999 | sevinti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80000 | eti tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80001 | eti tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999 | naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000 | won hondred tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100001 | won hondred tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199999 | won hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200000 | tu hondred tawsend | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200001 | tu hondred tawsend won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999 | nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000 | won milyon | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000001 | won milyon won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999 | nayn milyon nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000 | ten milyon | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000001 | ten milyon won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999 | naynti-nayn milyon nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000 | won hondred milyon | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000001 | won hondred milyon won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999 | nayn hondred naynti-nayn milyon nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000000 | won bilyon | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000001 | won bilyon won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999999 | nayn bilyon nayn hondred naynti-nayn milyon nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000000 | ten bilyon | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000001 | ten bilyon won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999999 | naynti-nayn bilyon nayn hondred naynti-nayn milyon nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000000 | won hondred bilyon | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000001 | won hondred bilyon won | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999999 | nayn hondred naynti-nayn bilyon nayn hondred naynti-nayn milyon nayn hondred naynti-nayn tawsend nayn hondred naynti-nayn | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 606 | sis hondred sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28968 | twenti-et tawsend nayn hondred sisti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9804474 | nayn milyon et hondred fo tawsend fo hondred sevinti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192177532 | won hondred naynti-tu milyon won hondred sevinti-sevin tawsend fayv hondred teti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 551567238670 | fayv hondred fifti-won bilyon fayv hondred sisti-sevin milyon tu hondred teti-et tawsend sis hondred sevinti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52 | fifti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 682 | sis hondred eti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4804 | fo tawsend et hondred fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1549430 | won milyon fayv hondred foti-nayn tawsend fo hondred teti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 966955032 | nayn hondred sisti-sis milyon nayn hondred fifti-fayv tawsend teti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 339808290570 | tre hondred teti-nayn bilyon et hondred et milyon tu hondred naynti tawsend fayv hondred sevinti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 36 | teti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14624 | fotin tawsend sis hondred twenti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999666 | nayn hondred naynti-nayn tawsend sis hondred sisti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 254351348 | tu hondred fifti-fo milyon tre hondred fifti-won tawsend tre hondred foti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 324638818630 | tre hondred twenti-fo bilyon sis hondred teti-et milyon et hondred etin tawsend sis hondred teti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 24 | twenti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 994 | nayn hondred naynti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29532 | twenti-nayn tawsend fayv hondred teti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2427822 | tu milyon fo hondred twenti-sevin tawsend et hondred twenti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 749611280 | sevin hondred foti-nayn milyon sis hondred ilevin tawsend tu hondred eti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 623046688962 | sis hondred twenti-tre bilyon foti-sis milyon sis hondred eti-et tawsend nayn hondred sisti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 64 | sisti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10968 | ten tawsend nayn hondred sisti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4884522 | fo milyon et hondred eti-fo tawsend fayv hondred twenti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 642683756 | sis hondred foti-tu milyon sis hondred eti-tre tawsend sevin hondred fifti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 263643234686 | tu hondred sisti-tre bilyon sis hondred foti-tre milyon tu hondred teti-fo tawsend sis hondred eti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 482 | fo hondred eti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 26324 | twenti-sis tawsend tre hondred twenti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9416038 | nayn milyon fo hondred sistin tawsend teti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 565402376 | fayv hondred sisti-fayv milyon fo hondred tu tawsend tre hondred sevinti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 785078067066 | sevin hondred eti-fayv bilyon sevinti-et milyon sisti-sevin tawsend sisti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 798 | sevin hondred naynti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42288 | foti-tu tawsend tu hondred eti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6326370 | sis milyon tre hondred twenti-sis tawsend tre hondred sevinti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200002020 | tu hondred milyon tu tawsend twenti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 570149832374 | fayv hondred sevinti bilyon won hondred foti-nayn milyon et hondred teti-tu tawsend tre hondred sevinti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 48 | foti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 730 | sevin hondred teti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 27052 | twenti-sevin tawsend fifti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 524446 | fayv hondred twenti-fo tawsend fo hondred foti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 943709184 | nayn hondred foti-tre milyon sevin hondred nayn tawsend won hondred eti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 87661261618 | eti-sevin bilyon sis hondred sisti-won milyon tu hondred sisti-won tawsend sis hondred etin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 998 | nayn hondred naynti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1672 | won tawsend sis hondred sevinti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9472410 | nayn milyon fo hondred sevinti-tu tawsend fo hondred ten | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192648540 | won hondred naynti-tu milyon sis hondred foti-et tawsend fayv hondred foti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 921549914350 | nayn hondred twenti-won bilyon fayv hondred foti-nayn milyon nayn hondred fotin tawsend tre hondred fifti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 56 | fifti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 954 | nayn hondred fifti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 75300 | sevinti-fayv tawsend tre hondred | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2206550 | tu milyon tu hondred sis tawsend fayv hondred fifti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52396536 | fifti-tu milyon tre hondred naynti-sis tawsend fayv hondred teti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579085519850 | fayv hondred sevinti-nayn bilyon eti-fayv milyon fayv hondred nayntin tawsend et hondred fifti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 710 | sevin hondred ten | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 76032 | sevinti-sis tawsend teti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6477394 | sis milyon fo hondred sevinti-sevin tawsend tre hondred naynti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 655338452 | sis hondred fifti-fayv milyon tre hondred teti-et tawsend fo hondred fifti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 376926392358 | tre hondred sevinti-sis bilyon nayn hondred twenti-sis milyon tre hondred naynti-tu tawsend tre hondred fifti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 72 | sevinti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 746 | sevin hondred foti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 220 | tu hondred twenti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8373518 | et milyon tre hondred sevinti-tre tawsend fayv hondred etin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 783839984 | sevin hondred eti-tre milyon et hondred teti-nayn tawsend nayn hondred eti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 412484295074 | fo hondred twef bilyon fo hondred eti-fo milyon tu hondred naynti-fayv tawsend sevinti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 622 | sis hondred twenti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30872 | teti tawsend et hondred sevinti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5769354 | fayv milyon sevin hondred sisti-nayn tawsend tre hondred fifti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 157618508 | won hondred fifti-sevin milyon sis hondred etin tawsend fayv hondred et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 974320186462 | nayn hondred sevinti-fo bilyon tre hondred twenti milyon won hondred eti-sis tawsend fo hondred sisti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 626 | sis hondred twenti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42836 | foti-tu tawsend et hondred teti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4750150 | fo milyon sevin hondred fifti tawsend won hondred fifti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579496680 | fayv hondred sevinti-nayn milyon fo hondred naynti-sis tawsend sis hondred eti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 603873627226 | sis hondred tre bilyon et hondred sevinti-tre milyon sis hondred twenti-sevin tawsend tu hondred twenti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 44 | foti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 390 | tre hondred naynti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39216 | teti-nayn tawsend tu hondred sistin | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8760386 | et milyon sevin hondred sisti tawsend tre hondred eti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28697540 | twenti-et milyon sis hondred naynti-sevin tawsend fayv hondred foti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 160169819542 | won hondred sisti bilyon won hondred sisti-nayn milyon et hondred nayntin tawsend fayv hondred foti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 68 | sisti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 658 | sis hondred fifti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 94572 | naynti-fo tawsend fayv hondred sevinti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1998206 | won milyon nayn hondred naynti-et tawsend tu hondred sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 423018464 | fo hondred twenti-tre milyon etin tawsend fo hondred sisti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 587787609106 | fayv hondred eti-sevin bilyon sevin hondred eti-sevin milyon sis hondred nayn tawsend won hondred sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 32 | teti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 174 | won hondred sevinti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 37352 | teti-sevin tawsend tre hondred fifti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7057658 | sevin milyon fifti-sevin tawsend sis hondred fifti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 578749756 | fayv hondred sevinti-et milyon sevin hondred foti-nayn tawsend sevin hondred fifti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 107932625870 | won hondred sevin bilyon nayn hondred teti-tu milyon sis hondred twenti-fayv tawsend et hondred sevinti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 274 | tu hondred sevinti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 97508 | naynti-sevin tawsend fayv hondred et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2126006 | tu milyon won hondred twenti-sis tawsend sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 484543448 | fo hondred eti-fo milyon fayv hondred foti-tre tawsend fo hondred foti-et | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 147518820554 | won hondred foti-sevin bilyon fayv hondred etin milyon et hondred twenti tawsend fayv hondred fifti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 92 | naynti-tu | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 77920 | sevinti-sevin tawsend nayn hondred twenti | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 461874 | fo hondred sisti-won tawsend et hondred sevinti-fo | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |
| 88619956 | eti-et milyon sis hondred nayntin tawsend nayn hondred fifti-sis | unavailable | no reference | No pcm ICU spellout; en fallback rejected. Needs native-speaker review. |

## ig: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/ig.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | efu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1 | otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2 | abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 3 | atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4 | anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5 | ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6 | isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7 | asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8 | asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9 | itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10 | iri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 11 | iri na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 12 | iri na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 13 | iri na atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14 | iri na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 15 | iri na ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 16 | iri na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 17 | iri na asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 18 | iri na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19 | iri na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20 | iri abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21 | iri abụọ na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29 | iri abụọ na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30 | iri atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 31 | iri atọ na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39 | iri atọ na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 40 | iri anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 41 | iri anọ na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 49 | iri anọ na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 50 | iri ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 51 | iri ise na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 59 | iri ise na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 60 | iri isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 61 | iri isii na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 69 | iri isii na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 70 | iri asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 71 | iri asaa na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79 | iri asaa na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80 | iri asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 81 | iri asatọ na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 89 | iri asatọ na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 90 | iri itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 91 | iri itolu na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99 | iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100 | narị | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 101 | narị na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199 | narị na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200 | narị abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 201 | narị abụọ na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 499 | narị anọ na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 500 | narị ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 501 | narị ise na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 599 | narị ise na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 600 | narị isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 601 | narị isii na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 899 | narị asatọ na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 900 | narị itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 901 | narị itolu na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999 | narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000 | otu puku | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1001 | otu puku tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999 | puku itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000 | puku iri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10001 | puku iri tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19999 | puku iri na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20000 | puku iri abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20001 | puku iri abụọ tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20999 | puku iri abụọ tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21000 | puku iri abụọ na otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21001 | puku iri abụọ na otu tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79999 | puku iri asaa na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80000 | puku iri asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80001 | puku iri asatọ tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999 | puku iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000 | puku narị | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100001 | puku narị tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199999 | puku narị na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200000 | puku narị abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200001 | puku narị abụọ tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999 | puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000 | otu nde | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000001 | otu nde tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999 | nde itolu tinye puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000 | nde iri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000001 | nde iri tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999 | nde iri itolu na itolu tinye puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000 | nde narị | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000001 | nde narị tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999 | nde narị itolu na iri itolu na itolu tinye puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000000 | otu ijeri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000001 | otu ijeri tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999999 | ijeri itolu tinye nde narị itolu na iri itolu na itolu tinye puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000000 | ijeri iri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000001 | ijeri iri tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999999 | ijeri iri itolu na itolu tinye nde narị itolu na iri itolu na itolu tinye puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000000 | ijeri narị | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000001 | ijeri narị tinye otu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999999 | ijeri narị itolu na iri itolu na itolu tinye nde narị itolu na iri itolu na itolu tinye puku narị itolu na iri itolu na itolu tinye narị itolu na iri itolu na itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 606 | narị isii na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28968 | puku iri abụọ na asatọ tinye narị itolu na iri isii na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9804474 | nde itolu tinye puku narị asatọ na anọ tinye narị anọ na iri asaa na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192177532 | nde narị na iri itolu na abụọ tinye puku narị na iri asaa na asaa tinye narị ise na iri atọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 551567238670 | ijeri narị ise na iri ise na otu tinye nde narị ise na iri isii na asaa tinye puku narị abụọ na iri atọ na asatọ tinye narị isii na iri asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52 | iri ise na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 682 | narị isii na iri asatọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4804 | puku anọ tinye narị asatọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1549430 | otu nde tinye puku narị ise na iri anọ na itolu tinye narị anọ na iri atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 966955032 | nde narị itolu na iri isii na isii tinye puku narị itolu na iri ise na ise tinye iri atọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 339808290570 | ijeri narị atọ na iri atọ na itolu tinye nde narị asatọ na asatọ tinye puku narị abụọ na iri itolu tinye narị ise na iri asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 36 | iri atọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14624 | puku iri na anọ tinye narị isii na iri abụọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999666 | puku narị itolu na iri itolu na itolu tinye narị isii na iri isii na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 254351348 | nde narị abụọ na iri ise na anọ tinye puku narị atọ na iri ise na otu tinye narị atọ na iri anọ na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 324638818630 | ijeri narị atọ na iri abụọ na anọ tinye nde narị isii na iri atọ na asatọ tinye puku narị asatọ na iri na asatọ tinye narị isii na iri atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 24 | iri abụọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 994 | narị itolu na iri itolu na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29532 | puku iri abụọ na itolu tinye narị ise na iri atọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2427822 | nde abụọ tinye puku narị anọ na iri abụọ na asaa tinye narị asatọ na iri abụọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 749611280 | nde narị asaa na iri anọ na itolu tinye puku narị isii na iri na otu tinye narị abụọ na iri asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 623046688962 | ijeri narị isii na iri abụọ na atọ tinye nde iri anọ na isii tinye puku narị isii na iri asatọ na asatọ tinye narị itolu na iri isii na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 64 | iri isii na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10968 | puku iri tinye narị itolu na iri isii na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4884522 | nde anọ tinye puku narị asatọ na iri asatọ na anọ tinye narị ise na iri abụọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 642683756 | nde narị isii na iri anọ na abụọ tinye puku narị isii na iri asatọ na atọ tinye narị asaa na iri ise na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 263643234686 | ijeri narị abụọ na iri isii na atọ tinye nde narị isii na iri anọ na atọ tinye puku narị abụọ na iri atọ na anọ tinye narị isii na iri asatọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 482 | narị anọ na iri asatọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 26324 | puku iri abụọ na isii tinye narị atọ na iri abụọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9416038 | nde itolu tinye puku narị anọ na iri na isii tinye iri atọ na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 565402376 | nde narị ise na iri isii na ise tinye puku narị anọ na abụọ tinye narị atọ na iri asaa na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 785078067066 | ijeri narị asaa na iri asatọ na ise tinye nde iri asaa na asatọ tinye puku iri isii na asaa tinye iri isii na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 798 | narị asaa na iri itolu na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42288 | puku iri anọ na abụọ tinye narị abụọ na iri asatọ na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6326370 | nde isii tinye puku narị atọ na iri abụọ na isii tinye narị atọ na iri asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200002020 | nde narị abụọ tinye puku abụọ tinye iri abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 570149832374 | ijeri narị ise na iri asaa tinye nde narị na iri anọ na itolu tinye puku narị asatọ na iri atọ na abụọ tinye narị atọ na iri asaa na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 48 | iri anọ na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 730 | narị asaa na iri atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 27052 | puku iri abụọ na asaa tinye iri ise na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 524446 | puku narị ise na iri abụọ na anọ tinye narị anọ na iri anọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 943709184 | nde narị itolu na iri anọ na atọ tinye puku narị asaa na itolu tinye narị na iri asatọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 87661261618 | ijeri iri asatọ na asaa tinye nde narị isii na iri isii na otu tinye puku narị abụọ na iri isii na otu tinye narị isii na iri na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 998 | narị itolu na iri itolu na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1672 | otu puku tinye narị isii na iri asaa na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9472410 | nde itolu tinye puku narị anọ na iri asaa na abụọ tinye narị anọ na iri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192648540 | nde narị na iri itolu na abụọ tinye puku narị isii na iri anọ na asatọ tinye narị ise na iri anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 921549914350 | ijeri narị itolu na iri abụọ na otu tinye nde narị ise na iri anọ na itolu tinye puku narị itolu na iri na anọ tinye narị atọ na iri ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 56 | iri ise na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 954 | narị itolu na iri ise na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 75300 | puku iri asaa na ise tinye narị atọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2206550 | nde abụọ tinye puku narị abụọ na isii tinye narị ise na iri ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52396536 | nde iri ise na abụọ tinye puku narị atọ na iri itolu na isii tinye narị ise na iri atọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579085519850 | ijeri narị ise na iri asaa na itolu tinye nde iri asatọ na ise tinye puku narị ise na iri na itolu tinye narị asatọ na iri ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 710 | narị asaa na iri | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 76032 | puku iri asaa na isii tinye iri atọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6477394 | nde isii tinye puku narị anọ na iri asaa na asaa tinye narị atọ na iri itolu na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 655338452 | nde narị isii na iri ise na ise tinye puku narị atọ na iri atọ na asatọ tinye narị anọ na iri ise na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 376926392358 | ijeri narị atọ na iri asaa na isii tinye nde narị itolu na iri abụọ na isii tinye puku narị atọ na iri itolu na abụọ tinye narị atọ na iri ise na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 72 | iri asaa na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 746 | narị asaa na iri anọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 220 | narị abụọ na iri abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8373518 | nde asatọ tinye puku narị atọ na iri asaa na atọ tinye narị ise na iri na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 783839984 | nde narị asaa na iri asatọ na atọ tinye puku narị asatọ na iri atọ na itolu tinye narị itolu na iri asatọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 412484295074 | ijeri narị anọ na iri na abụọ tinye nde narị anọ na iri asatọ na anọ tinye puku narị abụọ na iri itolu na ise tinye iri asaa na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 622 | narị isii na iri abụọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30872 | puku iri atọ tinye narị asatọ na iri asaa na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5769354 | nde ise tinye puku narị asaa na iri isii na itolu tinye narị atọ na iri ise na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 157618508 | nde narị na iri ise na asaa tinye puku narị isii na iri na asatọ tinye narị ise na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 974320186462 | ijeri narị itolu na iri asaa na anọ tinye nde narị atọ na iri abụọ tinye puku narị na iri asatọ na isii tinye narị anọ na iri isii na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 626 | narị isii na iri abụọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42836 | puku iri anọ na abụọ tinye narị asatọ na iri atọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4750150 | nde anọ tinye puku narị asaa na iri ise tinye narị na iri ise | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579496680 | nde narị ise na iri asaa na itolu tinye puku narị anọ na iri itolu na isii tinye narị isii na iri asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 603873627226 | ijeri narị isii na atọ tinye nde narị asatọ na iri asaa na atọ tinye puku narị isii na iri abụọ na asaa tinye narị abụọ na iri abụọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 44 | iri anọ na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 390 | narị atọ na iri itolu | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39216 | puku iri atọ na itolu tinye narị abụọ na iri na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8760386 | nde asatọ tinye puku narị asaa na iri isii tinye narị atọ na iri asatọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28697540 | nde iri abụọ na asatọ tinye puku narị isii na iri itolu na asaa tinye narị ise na iri anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 160169819542 | ijeri narị na iri isii tinye nde narị na iri isii na itolu tinye puku narị asatọ na iri na itolu tinye narị ise na iri anọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 68 | iri isii na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 658 | narị isii na iri ise na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 94572 | puku iri itolu na anọ tinye narị ise na iri asaa na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1998206 | otu nde tinye puku narị itolu na iri itolu na asatọ tinye narị abụọ na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 423018464 | nde narị anọ na iri abụọ na atọ tinye puku iri na asatọ tinye narị anọ na iri isii na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 587787609106 | ijeri narị ise na iri asatọ na asaa tinye nde narị asaa na iri asatọ na asaa tinye puku narị isii na itolu tinye narị na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 32 | iri atọ na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 174 | narị na iri asaa na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 37352 | puku iri atọ na asaa tinye narị atọ na iri ise na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7057658 | nde asaa tinye puku iri ise na asaa tinye narị isii na iri ise na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 578749756 | nde narị ise na iri asaa na asatọ tinye puku narị asaa na iri anọ na itolu tinye narị asaa na iri ise na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 107932625870 | ijeri narị na asaa tinye nde narị itolu na iri atọ na abụọ tinye puku narị isii na iri abụọ na ise tinye narị asatọ na iri asaa | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 274 | narị abụọ na iri asaa na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 97508 | puku iri itolu na asaa tinye narị ise na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2126006 | nde abụọ tinye puku narị na iri abụọ na isii tinye isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 484543448 | nde narị anọ na iri asatọ na anọ tinye puku narị ise na iri anọ na atọ tinye narị anọ na iri anọ na asatọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 147518820554 | ijeri narị na iri anọ na asaa tinye nde narị ise na iri na asatọ tinye puku narị asatọ na iri abụọ tinye narị ise na iri ise na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 92 | iri itolu na abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 77920 | puku iri asaa na asaa tinye narị itolu na iri abụọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 461874 | puku narị anọ na iri isii na otu tinye narị asatọ na iri asaa na anọ | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |
| 88619956 | nde iri asatọ na asatọ tinye puku narị isii na iri na itolu tinye narị itolu na iri ise na isii | unavailable | no reference | No ig ICU spellout; en fallback rejected. Needs native-speaker review. |

## yo: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/yo.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | òdo | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1 | ọ̀kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2 | méjì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 3 | mẹ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4 | mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5 | márùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6 | mẹ́fà | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7 | méje | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8 | mẹ́jọ | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9 | mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10 | mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 11 | mọ́kànlá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 12 | méjìlá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 13 | mẹ́tàlá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14 | mẹ́rìnlá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 15 | mẹ́ẹ̀dógún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 16 | mẹ́rìndínlógún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 17 | mẹ́tàdínlógún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 18 | méjìdínlógún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19 | mọ́kàndínlógún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20 | ogún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21 | ọ̀kan lé ní ogún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29 | ọ̀kan dín ní ọgbọ̀n | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30 | ọgbọ̀n | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 31 | ọ̀kan lé ní ọgbọ̀n | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39 | ọ̀kan dín ní ogójì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 40 | ogójì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 41 | ọ̀kan lé ní ogójì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 49 | ọ̀kan dín ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 50 | àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 51 | ọ̀kan lé ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 59 | ọ̀kan dín ní ọgọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 60 | ọgọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 61 | ọ̀kan lé ní ọgọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 69 | ọ̀kan dín ní àádọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 70 | àádọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 71 | ọ̀kan lé ní àádọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79 | ọ̀kan dín ní ọgọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80 | ọgọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 81 | ọ̀kan lé ní ọgọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 89 | ọ̀kan dín ní àádọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 90 | àádọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 91 | ọ̀kan lé ní àádọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99 | ọ̀kan dín ní ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100 | ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 101 | ọ̀kan lé ní ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199 | ọ̀kan dín ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200 | igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 201 | ọ̀kan lé ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 499 | ọ̀kan dín ní ọgọ́rùn-ún lé ní irinwó | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 500 | ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 501 | ọ̀kan lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 599 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 600 | ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 601 | ọ̀kan lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 899 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 900 | ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 901 | ọ̀kan lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000 | ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1001 | ọ̀kan lé ní ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000 | ẹgbàárùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10001 | ọ̀kan lé ní ẹgbàárùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20000 | ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20001 | ọ̀kan lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21000 | ẹgbẹ̀rún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21001 | ọ̀kan lé ní ẹgbẹ̀rún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ mẹ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80000 | ọ̀kẹ́ mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80001 | ọ̀kan lé ní ọ̀kẹ́ mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000 | ọ̀kẹ́ márùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100001 | ọ̀kan lé ní ọ̀kẹ́ márùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200000 | ọ̀kẹ́ mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200001 | ọ̀kan lé ní ọ̀kẹ́ mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000 | mílíọ̀nù kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000001 | ọ̀kan lé ní mílíọ̀nù kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000 | mílíọ̀nù mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000001 | ọ̀kan lé ní mílíọ̀nù mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000 | mílíọ̀nù ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000001 | ọ̀kan lé ní mílíọ̀nù ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000000 | bílíọ̀nù kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000001 | ọ̀kan lé ní bílíọ̀nù kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní bílíọ̀nù mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000000 | bílíọ̀nù mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000001 | ọ̀kan lé ní bílíọ̀nù mẹ́wàá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní bílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000000 | bílíọ̀nù ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000001 | ọ̀kan lé ní bílíọ̀nù ọgọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999999 | ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní bílíọ̀nù ọ̀kan dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 606 | mẹ́fà lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28968 | méjì dín ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbàárin lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9804474 | mẹ́rin lé ní àádọ́rin lé ní irinwó lé ní ẹgbàájì lé ní ọ̀kẹ́ ogójì lé ní mílíọ̀nù mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192177532 | méjì lé ní ọgbọ̀n lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ mẹ́jọ lé ní mílíọ̀nù méjì lé ní mẹ́wàá dín ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 551567238670 | àádọ́rin lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún méjìdínlógún lé ní ọ̀kẹ́ mọ́kànlá lé ní mílíọ̀nù mẹ́ta dín ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní bílíọ̀nù ọ̀kan lé ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52 | méjì lé ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 682 | méjì lé ní ọgọ́rin lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4804 | mẹ́rin lé ní ẹgbẹ̀rin lé ní ẹgbàájì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1549430 | ọgbọ̀n lé ní irinwó lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún lé ní ọ̀kẹ́ mẹ́ta dín ní ọgbọ̀n lé ní mílíọ̀nù kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 966955032 | méjì lé ní ọgbọ̀n lé ní ẹgbẹ̀rún mẹ́ẹ̀dógún lé ní ọ̀kẹ́ mẹ́ta dín ní àádọ́ta lé ní mílíọ̀nù mẹ́rin dín ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 339808290570 | àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbàárùn-ún lé ní ọ̀kẹ́ mẹ́rìnlá lé ní mílíọ̀nù mẹ́jọ lé ní ẹgbẹ̀rin lé ní bílíọ̀nù ọ̀kan dín ní ogójì lé ní ọ̀ọ́dúnrún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 36 | mẹ́rin dín ní ogójì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14624 | mẹ́rin lé ní ogún lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́rìnlá | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999666 | mẹ́rin dín ní àádọ́rin lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 254351348 | méjì dín ní àádọ́ta lé ní ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún mọ́kànlá lé ní ọ̀kẹ́ mẹ́tàdínlógún lé ní mílíọ̀nù mẹ́rin lé ní àádọ́ta lé ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 324638818630 | ọgbọ̀n lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún méjìdínlógún lé ní ọ̀kẹ́ ogójì lé ní mílíọ̀nù méjì dín ní ogójì lé ní ẹgbẹ̀ta lé ní bílíọ̀nù mẹ́rin lé ní ogún lé ní ọ̀ọ́dúnrún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 24 | mẹ́rin lé ní ogún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 994 | mẹ́rin lé ní àádọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29532 | méjì lé ní ọgbọ̀n lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2427822 | méjì lé ní ogún lé ní ẹgbẹ̀rin lé ní ẹ̀ẹ́dẹ́-ẹgbàárin lé ní ọ̀kẹ́ ọ̀kan lé ní ogún lé ní mílíọ̀nù méjì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 749611280 | ọgọ́rin lé ní igba lé ní ẹgbẹ̀rún mọ́kànlá lé ní ọ̀kẹ́ ọgbọ̀n lé ní mílíọ̀nù ọ̀kan dín ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 623046688962 | méjì lé ní ọgọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbàárin lé ní ọ̀kẹ́ mẹ́rin lé ní ọgbọ̀n lé ní mílíọ̀nù mẹ́rin dín ní àádọ́ta lé ní bílíọ̀nù mẹ́ta lé ní ogún lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 64 | mẹ́rin lé ní ọgọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10968 | méjì dín ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbàárùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4884522 | méjì lé ní ogún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbàájì lé ní ọ̀kẹ́ mẹ́rin lé ní ogójì lé ní mílíọ̀nù mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 642683756 | mẹ́rin dín ní ọgọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin lé ní ẹ̀ẹ́dẹ́-ẹgbàájì lé ní ọ̀kẹ́ mẹ́rin lé ní ọgbọ̀n lé ní mílíọ̀nù méjì lé ní ogójì lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 263643234686 | mẹ́rin dín ní àádọ́rùn-ún lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́rìnlá lé ní ọ̀kẹ́ mọ́kànlá lé ní mílíọ̀nù mẹ́ta lé ní ogójì lé ní ẹgbẹ̀ta lé ní bílíọ̀nù mẹ́ta lé ní ọgọ́ta lé ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 482 | méjì lé ní ọgọ́rin lé ní irinwó | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 26324 | mẹ́rin lé ní ogún lé ní ọ̀ọ́dúnrún lé ní ẹgbàáta lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9416038 | méjì dín ní ogójì lé ní ẹgbẹ̀rún mẹ́rìndínlógún lé ní ọ̀kẹ́ ogún lé ní mílíọ̀nù mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 565402376 | mẹ́rin dín ní ọgọ́rin lé ní ọ̀ọ́dúnrún lé ní ẹgbàá lé ní ọ̀kẹ́ ogún lé ní mílíọ̀nù márùndínláàdọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 785078067066 | mẹ́rin dín ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbàárin lé ní ọ̀kẹ́ mẹ́ta lé ní mílíọ̀nù méjì dín ní ọgọ́rin lé ní bílíọ̀nù márùndínláàdọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 798 | méjì dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42288 | méjì dín ní àádọ́rùn-ún lé ní igba lé ní ẹgbàá lé ní ọ̀kẹ́ méjì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6326370 | àádọ́rin lé ní ọ̀ọ́dúnrún lé ní ẹgbàáta lé ní ọ̀kẹ́ mẹ́rìndínlógún lé ní mílíọ̀nù mẹ́fà | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200002020 | ogún lé ní ẹgbàá lé ní mílíọ̀nù igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 570149832374 | mẹ́rin lé ní àádọ́rin lé ní ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún méjìlá lé ní ọ̀kẹ́ ọ̀kan lé ní ogójì lé ní mílíọ̀nù ọ̀kan dín ní àádọ́jọ lé ní bílíọ̀nù àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 48 | méjì dín ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 730 | ọgbọ̀n lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 27052 | méjì lé ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbàárin lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 524446 | mẹ́rin dín ní àádọ́ta lé ní irinwó lé ní ẹgbàájì lé ní ọ̀kẹ́ mẹ́rin dín ní ọgbọ̀n | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 943709184 | mẹ́rin lé ní ọgọ́sàn-án lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún lé ní ọ̀kẹ́ márùndínlógójì lé ní mílíọ̀nù mẹ́ta lé ní ogójì lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 87661261618 | méjìdínlógún lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún lé ní ọ̀kẹ́ mẹ́tàlá lé ní mílíọ̀nù ọ̀kan lé ní ọgọ́ta lé ní ẹgbẹ̀ta lé ní bílíọ̀nù mẹ́ta dín ní àádọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 998 | méjì dín ní ọgọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1672 | méjì lé ní àádọ́rin lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9472410 | mẹ́wàá lé ní irinwó lé ní ẹgbẹ̀rún méjìlá lé ní ọ̀kẹ́ mẹ́ta lé ní ogún lé ní mílíọ̀nù mẹ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192648540 | ogójì lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbàárin lé ní ọ̀kẹ́ méjì lé ní ọgbọ̀n lé ní mílíọ̀nù méjì lé ní mẹ́wàá dín ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 921549914350 | àádọ́ta lé ní ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún mẹ́rìnlá lé ní ọ̀kẹ́ márùndínláàdọ́ta lé ní mílíọ̀nù ọ̀kan dín ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní bílíọ̀nù ọ̀kan lé ní ogún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 56 | mẹ́rin dín ní ọgọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 954 | mẹ́rin lé ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 75300 | ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún mẹ́ẹ̀dógún lé ní ọ̀kẹ́ mẹ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2206550 | àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbàáta lé ní ọ̀kẹ́ mẹ́wàá lé ní mílíọ̀nù méjì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52396536 | mẹ́rin dín ní ogójì lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́rìndínlógún lé ní ọ̀kẹ́ mọ́kàndínlógún lé ní mílíọ̀nù méjì lé ní àádọ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579085519850 | àádọ́ta lé ní ẹgbẹ̀rin lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ mẹ́ẹ̀dọ́gbọ̀n lé ní mílíọ̀nù márùndínláàdọ́rùn-ún lé ní bílíọ̀nù ọ̀kan dín ní ọgọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 710 | mẹ́wàá lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 76032 | méjì lé ní ọgbọ̀n lé ní ẹgbẹ̀rún mẹ́rìndínlógún lé ní ọ̀kẹ́ mẹ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6477394 | mẹ́rin lé ní àádọ́rùn-ún lé ní ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ mẹ́ta lé ní ogún lé ní mílíọ̀nù mẹ́fà | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 655338452 | méjì lé ní àádọ́ta lé ní irinwó lé ní ẹgbẹ̀rún méjìdínlógún lé ní ọ̀kẹ́ mẹ́rìndínlógún lé ní mílíọ̀nù márùndínlọ́gọ́ta lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 376926392358 | méjì dín ní ọgọ́ta lé ní ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún méjìlá lé ní ọ̀kẹ́ mọ́kàndínlógún lé ní mílíọ̀nù mẹ́rin dín ní ọgbọ̀n lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní bílíọ̀nù mẹ́rin dín ní ọgọ́rin lé ní ọ̀ọ́dúnrún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 72 | méjì lé ní àádọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 746 | mẹ́rin dín ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 220 | ogún lé ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8373518 | méjìdínlógún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́tàlá lé ní ọ̀kẹ́ méjìdínlógún lé ní mílíọ̀nù mẹ́jọ | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 783839984 | mẹ́rin lé ní ọgọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọ̀kan lé ní ogójì lé ní mílíọ̀nù mẹ́ta lé ní ọgọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 412484295074 | mẹ́rin lé ní àádọ́rin lé ní ẹgbẹ̀rún mẹ́ẹ̀dógún lé ní ọ̀kẹ́ mẹ́rìnlá lé ní mílíọ̀nù mẹ́rin lé ní ọgọ́rin lé ní irinwó lé ní bílíọ̀nù méjìlá lé ní irinwó | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 622 | méjì lé ní ogún lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30872 | méjì lé ní àádọ́rin lé ní ẹgbẹ̀rin lé ní ẹgbàárùn-ún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5769354 | mẹ́rin lé ní àádọ́ta lé ní ọ̀ọ́dúnrún lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún lé ní ọ̀kẹ́ méjì dín ní ogójì lé ní mílíọ̀nù márùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 157618508 | mẹ́jọ lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún méjìdínlógún lé ní ọ̀kẹ́ ọgbọ̀n lé ní mílíọ̀nù mẹ́ta dín ní ọgọ́jọ | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 974320186462 | méjì lé ní ọgọ́ta lé ní irinwó lé ní ẹgbàáta lé ní ọ̀kẹ́ mẹ́sàn-án lé ní mílíọ̀nù ogún lé ní ọ̀ọ́dúnrún lé ní bílíọ̀nù mẹ́rin lé ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 626 | mẹ́rin dín ní ọgbọ̀n lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42836 | mẹ́rin dín ní ogójì lé ní ẹgbẹ̀rin lé ní ẹgbàá lé ní ọ̀kẹ́ méjì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4750150 | àádọ́jọ lé ní ẹgbàárùn-ún lé ní ọ̀kẹ́ mẹ́ta dín ní ogójì lé ní mílíọ̀nù mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579496680 | ọgọ́rin lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́rìndínlógún lé ní ọ̀kẹ́ mẹ́rin lé ní ogún lé ní mílíọ̀nù ọ̀kan dín ní ọgọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 603873627226 | mẹ́rin dín ní ọgbọ̀n lé ní igba lé ní ẹ̀ẹ́dẹ́-ẹgbàárin lé ní ọ̀kẹ́ ọ̀kan lé ní ọgbọ̀n lé ní mílíọ̀nù mẹ́ta lé ní àádọ́rin lé ní ẹgbẹ̀rin lé ní bílíọ̀nù mẹ́ta lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 44 | mẹ́rin lé ní ogójì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 390 | àádọ́rùn-ún lé ní ọ̀ọ́dúnrún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39216 | mẹ́rìndínlógún lé ní igba lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8760386 | mẹ́rin dín ní àádọ́rùn-ún lé ní ọ̀ọ́dúnrún lé ní ọ̀kẹ́ méjì dín ní ogójì lé ní mílíọ̀nù mẹ́jọ | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28697540 | ogójì lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ mẹ́rin lé ní ọgbọ̀n lé ní mílíọ̀nù méjì dín ní ọgbọ̀n | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 160169819542 | méjì lé ní ogójì lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ogójì lé ní mílíọ̀nù ọ̀kan dín ní àádọ́sàn-án lé ní bílíọ̀nù ọgọ́jọ | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 68 | méjì dín ní àádọ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 658 | méjì dín ní ọgọ́ta lé ní ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 94572 | méjì lé ní àádọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́rìnlá lé ní ọ̀kẹ́ mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1998206 | mẹ́fà lé ní igba lé ní ẹgbẹ̀rún méjìdínlógún lé ní ọ̀kẹ́ ọ̀kan dín ní àádọ́ta lé ní mílíọ̀nù kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 423018464 | mẹ́rin lé ní ọgọ́ta lé ní irinwó lé ní ẹgbẹ̀rún méjìdínlógún lé ní mílíọ̀nù mẹ́ta lé ní ogún lé ní irinwó | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 587787609106 | mẹ́rin dín ní àádọ́fà lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún lé ní ọ̀kẹ́ ọgbọ̀n lé ní mílíọ̀nù mẹ́ta dín ní àádọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin lé ní bílíọ̀nù mẹ́ta dín ní àádọ́rùn-ún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 32 | méjì lé ní ọgbọ̀n | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 174 | mẹ́rin lé ní àádọ́sàn-án | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 37352 | méjì lé ní àádọ́ta lé ní ọ̀ọ́dúnrún lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ kan | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7057658 | méjì dín ní ọgọ́ta lé ní ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ méjì lé ní mílíọ̀nù méje | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 578749756 | mẹ́rin dín ní ọgọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rin lé ní ẹ̀ẹ́dẹ́-ẹgbàárùn-ún lé ní ọ̀kẹ́ mẹ́ta dín ní ogójì lé ní mílíọ̀nù méjì dín ní ọgọ́rin lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 107932625870 | àádọ́rin lé ní ẹgbẹ̀rin lé ní ẹ̀ẹ́dẹ́-ẹgbàáta lé ní ọ̀kẹ́ ọ̀kan lé ní ọgbọ̀n lé ní mílíọ̀nù méjì lé ní ọgbọ̀n lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní bílíọ̀nù mẹ́ta dín ní àádọ́fà | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 274 | mẹ́rin lé ní àádọ́rin lé ní igba | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 97508 | mẹ́jọ lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ mẹ́rin | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2126006 | mẹ́fà lé ní ẹgbàáta lé ní ọ̀kẹ́ mẹ́fà lé ní mílíọ̀nù méjì | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 484543448 | méjì dín ní àádọ́ta lé ní irinwó lé ní ẹ̀ẹ́dẹ́-ẹgbàájì lé ní ọ̀kẹ́ mẹ́ta dín ní ọgbọ̀n lé ní mílíọ̀nù mẹ́rin lé ní ọgọ́rin lé ní irinwó | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 147518820554 | mẹ́rin lé ní àádọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní ọ̀kẹ́ ọ̀kan lé ní ogójì lé ní mílíọ̀nù méjìdínlógún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀ta lé ní bílíọ̀nù mẹ́ta dín ní àádọ́jọ | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 92 | méjì lé ní àádọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 77920 | ogún lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mẹ́tàdínlógún lé ní ọ̀kẹ́ mẹ́ta | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 461874 | mẹ́rin lé ní àádọ́rin lé ní ẹgbẹ̀rin lé ní ẹgbẹ̀rún lé ní ọ̀kẹ́ mẹ́ta lé ní ogún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |
| 88619956 | mẹ́rin dín ní ọgọ́ta lé ní ẹ̀ẹ́dẹ́-ẹgbẹ̀rún lé ní ẹgbẹ̀rún mọ́kàndínlógún lé ní ọ̀kẹ́ ọgbọ̀n lé ní mílíọ̀nù méjì dín ní àádọ́rùn-ún | unavailable | no reference | No yo ICU spellout; en fallback rejected. Needs native-speaker review. |

## zh: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/zh.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | 零 | 〇 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 1 | 一 | 一 | match | Exact match. |
| 2 | 二 | 二 | match | Exact match. |
| 3 | 三 | 三 | match | Exact match. |
| 4 | 四 | 四 | match | Exact match. |
| 5 | 五 | 五 | match | Exact match. |
| 6 | 六 | 六 | match | Exact match. |
| 7 | 七 | 七 | match | Exact match. |
| 8 | 八 | 八 | match | Exact match. |
| 9 | 九 | 九 | match | Exact match. |
| 10 | 十 | 十 | match | Exact match. |
| 11 | 十一 | 十一 | match | Exact match. |
| 12 | 十二 | 十二 | match | Exact match. |
| 13 | 十三 | 十三 | match | Exact match. |
| 14 | 十四 | 十四 | match | Exact match. |
| 15 | 十五 | 十五 | match | Exact match. |
| 16 | 十六 | 十六 | match | Exact match. |
| 17 | 十七 | 十七 | match | Exact match. |
| 18 | 十八 | 十八 | match | Exact match. |
| 19 | 十九 | 十九 | match | Exact match. |
| 20 | 二十 | 二十 | match | Exact match. |
| 21 | 二十一 | 二十一 | match | Exact match. |
| 29 | 二十九 | 二十九 | match | Exact match. |
| 30 | 三十 | 三十 | match | Exact match. |
| 31 | 三十一 | 三十一 | match | Exact match. |
| 39 | 三十九 | 三十九 | match | Exact match. |
| 40 | 四十 | 四十 | match | Exact match. |
| 41 | 四十一 | 四十一 | match | Exact match. |
| 49 | 四十九 | 四十九 | match | Exact match. |
| 50 | 五十 | 五十 | match | Exact match. |
| 51 | 五十一 | 五十一 | match | Exact match. |
| 59 | 五十九 | 五十九 | match | Exact match. |
| 60 | 六十 | 六十 | match | Exact match. |
| 61 | 六十一 | 六十一 | match | Exact match. |
| 69 | 六十九 | 六十九 | match | Exact match. |
| 70 | 七十 | 七十 | match | Exact match. |
| 71 | 七十一 | 七十一 | match | Exact match. |
| 79 | 七十九 | 七十九 | match | Exact match. |
| 80 | 八十 | 八十 | match | Exact match. |
| 81 | 八十一 | 八十一 | match | Exact match. |
| 89 | 八十九 | 八十九 | match | Exact match. |
| 90 | 九十 | 九十 | match | Exact match. |
| 91 | 九十一 | 九十一 | match | Exact match. |
| 99 | 九十九 | 九十九 | match | Exact match. |
| 100 | 一百 | 一百 | match | Exact match. |
| 101 | 一百零一 | 一百〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 199 | 一百九十九 | 一百九十九 | match | Exact match. |
| 200 | 二百 | 二百 | match | Exact match. |
| 201 | 二百零一 | 二百〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 499 | 四百九十九 | 四百九十九 | match | Exact match. |
| 500 | 五百 | 五百 | match | Exact match. |
| 501 | 五百零一 | 五百〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 599 | 五百九十九 | 五百九十九 | match | Exact match. |
| 600 | 六百 | 六百 | match | Exact match. |
| 601 | 六百零一 | 六百〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 899 | 八百九十九 | 八百九十九 | match | Exact match. |
| 900 | 九百 | 九百 | match | Exact match. |
| 901 | 九百零一 | 九百〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 999 | 九百九十九 | 九百九十九 | match | Exact match. |
| 1000 | 一千 | 一千 | match | Exact match. |
| 1001 | 一千零一 | 一千〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 9999 | 九千九百九十九 | 九千九百九十九 | match | Exact match. |
| 10000 | 一万 | 一万 | match | Exact match. |
| 10001 | 一万零一 | 一万〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 19999 | 一万九千九百九十九 | 一万九千九百九十九 | match | Exact match. |
| 20000 | 两万 | 二万 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 20001 | 两万零一 | 二万〇一 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 20999 | 两万零九百九十九 | 二万〇九百九十九 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 21000 | 两万一千 | 二万一千 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 21001 | 两万一千零一 | 二万一千〇一 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 79999 | 七万九千九百九十九 | 七万九千九百九十九 | match | Exact match. |
| 80000 | 八万 | 八万 | match | Exact match. |
| 80001 | 八万零一 | 八万〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 99999 | 九万九千九百九十九 | 九万九千九百九十九 | match | Exact match. |
| 100000 | 十万 | 十万 | match | Exact match. |
| 100001 | 十万零一 | 十万〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 199999 | 十九万九千九百九十九 | 十九万九千九百九十九 | match | Exact match. |
| 200000 | 二十万 | 二十万 | match | Exact match. |
| 200001 | 二十万零一 | 二十万〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 999999 | 九十九万九千九百九十九 | 九十九万九千九百九十九 | match | Exact match. |
| 1000000 | 一百万 | 一百万 | match | Exact match. |
| 1000001 | 一百万零一 | 一百万〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 9999999 | 九百九十九万九千九百九十九 | 九百九十九万九千九百九十九 | match | Exact match. |
| 10000000 | 一千万 | 一千万 | match | Exact match. |
| 10000001 | 一千万零一 | 一千万〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 99999999 | 九千九百九十九万九千九百九十九 | 九千九百九十九万九千九百九十九 | match | Exact match. |
| 100000000 | 一亿 | 一亿 | match | Exact match. |
| 100000001 | 一亿零一 | 一亿〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 999999999 | 九亿九千九百九十九万九千九百九十九 | 九亿九千九百九十九万九千九百九十九 | match | Exact match. |
| 1000000000 | 十亿 | 十亿 | match | Exact match. |
| 1000000001 | 十亿零一 | 十亿〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 9999999999 | 九十九亿九千九百九十九万九千九百九十九 | 九十九亿九千九百九十九万九千九百九十九 | match | Exact match. |
| 10000000000 | 一百亿 | 一百亿 | match | Exact match. |
| 10000000001 | 一百亿零一 | 一百亿〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 99999999999 | 九百九十九亿九千九百九十九万九千九百九十九 | 九百九十九亿九千九百九十九万九千九百九十九 | match | Exact match. |
| 100000000000 | 一千亿 | 一千亿 | match | Exact match. |
| 100000000001 | 一千亿零一 | 一千亿〇一 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 999999999999 | 九千九百九十九亿九千九百九十九万九千九百九十九 | 九千九百九十九亿九千九百九十九万九千九百九十九 | match | Exact match. |
| 606 | 六百零六 | 六百〇六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 28968 | 两万八千九百六十八 | 二万八千九百六十八 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 9804474 | 九百八十万四千四百七十四 | 九百八十万四千四百七十四 | match | Exact match. |
| 192177532 | 一亿九千二百一十七万七千五百三十二 | 一亿九千二百一十七万七千五百三十二 | match | Exact match. |
| 551567238670 | 五千五百一十五亿六千七百二十三万八千六百七十 | 五千五百一十五亿六千七百二十三万八千六百七十 | match | Exact match. |
| 52 | 五十二 | 五十二 | match | Exact match. |
| 682 | 六百八十二 | 六百八十二 | match | Exact match. |
| 4804 | 四千八百零四 | 四千八百〇四 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 1549430 | 一百五十四万九千四百三十 | 一百五十四万九千四百三十 | match | Exact match. |
| 966955032 | 九亿六千六百九十五万五千零三十二 | 九亿六千六百九十五万五千〇三十二 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 339808290570 | 三千三百九十八亿零八百二十九万零五百七十 | 三千三百九十八亿八百二十九万〇五百七十 | mismatch | Orthography: 零 replaces ICU 〇; Grouping: explicit lower 万-group 零 after 亿 (zh.notes.md, 陆国市/Huang/Li). |
| 36 | 三十六 | 三十六 | match | Exact match. |
| 14624 | 一万四千六百二十四 | 一万四千六百二十四 | match | Exact match. |
| 999666 | 九十九万九千六百六十六 | 九十九万九千六百六十六 | match | Exact match. |
| 254351348 | 两亿五千四百三十五万一千三百四十八 | 二亿五千四百三十五万一千三百四十八 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 324638818630 | 三千二百四十六亿三千八百八十一万八千六百三十 | 三千二百四十六亿三千八百八十一万八千六百三十 | match | Exact match. |
| 24 | 二十四 | 二十四 | match | Exact match. |
| 994 | 九百九十四 | 九百九十四 | match | Exact match. |
| 29532 | 两万九千五百三十二 | 二万九千五百三十二 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 2427822 | 二百四十二万七千八百二十二 | 二百四十二万七千八百二十二 | match | Exact match. |
| 749611280 | 七亿四千九百六十一万一千二百八十 | 七亿四千九百六十一万一千二百八十 | match | Exact match. |
| 623046688962 | 六千二百三十亿四千六百六十八万八千九百六十二 | 六千二百三十亿四千六百六十八万八千九百六十二 | match | Exact match. |
| 64 | 六十四 | 六十四 | match | Exact match. |
| 10968 | 一万零九百六十八 | 一万〇九百六十八 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 4884522 | 四百八十八万四千五百二十二 | 四百八十八万四千五百二十二 | match | Exact match. |
| 642683756 | 六亿四千二百六十八万三千七百五十六 | 六亿四千二百六十八万三千七百五十六 | match | Exact match. |
| 263643234686 | 两千六百三十六亿四千三百二十三万四千六百八十六 | 二千六百三十六亿四千三百二十三万四千六百八十六 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 482 | 四百八十二 | 四百八十二 | match | Exact match. |
| 26324 | 两万六千三百二十四 | 二万六千三百二十四 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 9416038 | 九百四十一万六千零三十八 | 九百四十一万六千〇三十八 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 565402376 | 五亿六千五百四十万两千三百七十六 | 五亿六千五百四十万二千三百七十六 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 785078067066 | 七千八百五十亿七千八百零六万七千零六十六 | 七千八百五十亿七千八百〇六万七千〇六十六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 798 | 七百九十八 | 七百九十八 | match | Exact match. |
| 42288 | 四万两千二百八十八 | 四万二千二百八十八 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 6326370 | 六百三十二万六千三百七十 | 六百三十二万六千三百七十 | match | Exact match. |
| 200002020 | 两亿零两千零二十 | 二亿〇二千〇二十 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 570149832374 | 五千七百零一亿四千九百八十三万两千三百七十四 | 五千七百〇一亿四千九百八十三万二千三百七十四 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 48 | 四十八 | 四十八 | match | Exact match. |
| 730 | 七百三十 | 七百三十 | match | Exact match. |
| 27052 | 两万七千零五十二 | 二万七千〇五十二 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 524446 | 五十二万四千四百四十六 | 五十二万四千四百四十六 | match | Exact match. |
| 943709184 | 九亿四千三百七十万九千一百八十四 | 九亿四千三百七十万九千一百八十四 | match | Exact match. |
| 87661261618 | 八百七十六亿六千一百二十六万一千六百一十八 | 八百七十六亿六千一百二十六万一千六百一十八 | match | Exact match. |
| 998 | 九百九十八 | 九百九十八 | match | Exact match. |
| 1672 | 一千六百七十二 | 一千六百七十二 | match | Exact match. |
| 9472410 | 九百四十七万两千四百一十 | 九百四十七万二千四百一十 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 192648540 | 一亿九千二百六十四万八千五百四十 | 一亿九千二百六十四万八千五百四十 | match | Exact match. |
| 921549914350 | 九千二百一十五亿四千九百九十一万四千三百五十 | 九千二百一十五亿四千九百九十一万四千三百五十 | match | Exact match. |
| 56 | 五十六 | 五十六 | match | Exact match. |
| 954 | 九百五十四 | 九百五十四 | match | Exact match. |
| 75300 | 七万五千三百 | 七万五千三百 | match | Exact match. |
| 2206550 | 二百二十万六千五百五十 | 二百二十万六千五百五十 | match | Exact match. |
| 52396536 | 五千二百三十九万六千五百三十六 | 五千二百三十九万六千五百三十六 | match | Exact match. |
| 579085519850 | 五千七百九十亿八千五百五十一万九千八百五十 | 五千七百九十亿八千五百五十一万九千八百五十 | match | Exact match. |
| 710 | 七百一十 | 七百一十 | match | Exact match. |
| 76032 | 七万六千零三十二 | 七万六千〇三十二 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 6477394 | 六百四十七万七千三百九十四 | 六百四十七万七千三百九十四 | match | Exact match. |
| 655338452 | 六亿五千五百三十三万八千四百五十二 | 六亿五千五百三十三万八千四百五十二 | match | Exact match. |
| 376926392358 | 三千七百六十九亿两千六百三十九万两千三百五十八 | 三千七百六十九亿二千六百三十九万二千三百五十八 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 72 | 七十二 | 七十二 | match | Exact match. |
| 746 | 七百四十六 | 七百四十六 | match | Exact match. |
| 220 | 二百二十 | 二百二十 | match | Exact match. |
| 8373518 | 八百三十七万三千五百一十八 | 八百三十七万三千五百一十八 | match | Exact match. |
| 783839984 | 七亿八千三百八十三万九千九百八十四 | 七亿八千三百八十三万九千九百八十四 | match | Exact match. |
| 412484295074 | 四千一百二十四亿八千四百二十九万五千零七十四 | 四千一百二十四亿八千四百二十九万五千〇七十四 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 622 | 六百二十二 | 六百二十二 | match | Exact match. |
| 30872 | 三万零八百七十二 | 三万〇八百七十二 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 5769354 | 五百七十六万九千三百五十四 | 五百七十六万九千三百五十四 | match | Exact match. |
| 157618508 | 一亿五千七百六十一万八千五百零八 | 一亿五千七百六十一万八千五百〇八 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 974320186462 | 九千七百四十三亿两千零一十八万六千四百六十二 | 九千七百四十三亿二千〇一十八万六千四百六十二 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 626 | 六百二十六 | 六百二十六 | match | Exact match. |
| 42836 | 四万两千八百三十六 | 四万二千八百三十六 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 4750150 | 四百七十五万零一百五十 | 四百七十五万〇一百五十 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 579496680 | 五亿七千九百四十九万六千六百八十 | 五亿七千九百四十九万六千六百八十 | match | Exact match. |
| 603873627226 | 六千零三十八亿七千三百六十二万七千二百二十六 | 六千〇三十八亿七千三百六十二万七千二百二十六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 44 | 四十四 | 四十四 | match | Exact match. |
| 390 | 三百九十 | 三百九十 | match | Exact match. |
| 39216 | 三万九千二百一十六 | 三万九千二百一十六 | match | Exact match. |
| 8760386 | 八百七十六万零三百八十六 | 八百七十六万〇三百八十六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 28697540 | 两千八百六十九万七千五百四十 | 二千八百六十九万七千五百四十 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二 (zh.notes.md, 陆国市/Huang/Li). |
| 160169819542 | 一千六百零一亿六千九百八十一万九千五百四十二 | 一千六百〇一亿六千九百八十一万九千五百四十二 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 68 | 六十八 | 六十八 | match | Exact match. |
| 658 | 六百五十八 | 六百五十八 | match | Exact match. |
| 94572 | 九万四千五百七十二 | 九万四千五百七十二 | match | Exact match. |
| 1998206 | 一百九十九万八千二百零六 | 一百九十九万八千二百〇六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 423018464 | 四亿两千三百零一万八千四百六十四 | 四亿二千三百〇一万八千四百六十四 | mismatch | Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二; Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 587787609106 | 五千八百七十七亿八千七百六十万九千一百零六 | 五千八百七十七亿八千七百六十万九千一百〇六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 32 | 三十二 | 三十二 | match | Exact match. |
| 174 | 一百七十四 | 一百七十四 | match | Exact match. |
| 37352 | 三万七千三百五十二 | 三万七千三百五十二 | match | Exact match. |
| 7057658 | 七百零五万七千六百五十八 | 七百〇五万七千六百五十八 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 578749756 | 五亿七千八百七十四万九千七百五十六 | 五亿七千八百七十四万九千七百五十六 | match | Exact match. |
| 107932625870 | 一千零七十九亿三千二百六十二万五千八百七十 | 一千〇七十九亿三千二百六十二万五千八百七十 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 274 | 二百七十四 | 二百七十四 | match | Exact match. |
| 97508 | 九万七千五百零八 | 九万七千五百〇八 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 2126006 | 二百一十二万六千零六 | 二百一十二万六千〇六 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 484543448 | 四亿八千四百五十四万三千四百四十八 | 四亿八千四百五十四万三千四百四十八 | match | Exact match. |
| 147518820554 | 一千四百七十五亿一千八百八十二万零五百五十四 | 一千四百七十五亿一千八百八十二万〇五百五十四 | mismatch | Orthography: 零 replaces ICU 〇 (zh.notes.md, 陆国市/Huang/Li). |
| 92 | 九十二 | 九十二 | match | Exact match. |
| 77920 | 七万七千九百二十 | 七万七千九百二十 | match | Exact match. |
| 461874 | 四十六万一千八百七十四 | 四十六万一千八百七十四 | match | Exact match. |
| 88619956 | 八千八百六十一万九千九百五十六 | 八千八百六十一万九千九百五十六 | match | Exact match. |

## ar: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/ar.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | صفر | صفر | match | Exact match. |
| 1 | واحد | واحد | match | Exact match. |
| 2 | اثنان | إثنان | mismatch | Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 3 | ثلاثة | ثلاثة | match | Exact match. |
| 4 | أربعة | أربعة | match | Exact match. |
| 5 | خمسة | خمسة | match | Exact match. |
| 6 | ستة | ستة | match | Exact match. |
| 7 | سبعة | سبعة | match | Exact match. |
| 8 | ثمانية | ثمانية | match | Exact match. |
| 9 | تسعة | تسعة | match | Exact match. |
| 10 | عشرة | عشرة | match | Exact match. |
| 11 | أحد عشر | إحدى عشر | mismatch | Masculine أحد عشر replaces ICU إحدى عشر (ar.notes.md, Al Jazeera/CBE). |
| 12 | اثنا عشر | إثنا عشر | mismatch | Hamza orthography اثنا عشر replaces ICU إثنا عشر (ar.notes.md, Al Jazeera/CBE). |
| 13 | ثلاثة عشر | ثلاثة عشر | match | Exact match. |
| 14 | أربعة عشر | أربعة عشر | match | Exact match. |
| 15 | خمسة عشر | خمسة عشر | match | Exact match. |
| 16 | ستة عشر | ستة عشر | match | Exact match. |
| 17 | سبعة عشر | سبعة عشر | match | Exact match. |
| 18 | ثمانية عشر | ثمانية عشر | match | Exact match. |
| 19 | تسعة عشر | تسعة عشر | match | Exact match. |
| 20 | عشرون | عشرون | match | Exact match. |
| 21 | واحد وعشرون | واحد وعشرون | match | Exact match. |
| 29 | تسعة وعشرون | تسعة وعشرون | match | Exact match. |
| 30 | ثلاثون | ثلاثون | match | Exact match. |
| 31 | واحد وثلاثون | واحد وثلاثون | match | Exact match. |
| 39 | تسعة وثلاثون | تسعة وثلاثون | match | Exact match. |
| 40 | أربعون | أربعون | match | Exact match. |
| 41 | واحد وأربعون | واحد وأربعون | match | Exact match. |
| 49 | تسعة وأربعون | تسعة وأربعون | match | Exact match. |
| 50 | خمسون | خمسون | match | Exact match. |
| 51 | واحد وخمسون | واحد وخمسون | match | Exact match. |
| 59 | تسعة وخمسون | تسعة وخمسون | match | Exact match. |
| 60 | ستون | ستون | match | Exact match. |
| 61 | واحد وستون | واحد وستون | match | Exact match. |
| 69 | تسعة وستون | تسعة وستون | match | Exact match. |
| 70 | سبعون | سبعون | match | Exact match. |
| 71 | واحد وسبعون | واحد وسبعون | match | Exact match. |
| 79 | تسعة وسبعون | تسعة وسبعون | match | Exact match. |
| 80 | ثمانون | ثمانون | match | Exact match. |
| 81 | واحد وثمانون | واحد وثمانون | match | Exact match. |
| 89 | تسعة وثمانون | تسعة وثمانون | match | Exact match. |
| 90 | تسعون | تسعون | match | Exact match. |
| 91 | واحد وتسعون | واحد وتسعون | match | Exact match. |
| 99 | تسعة وتسعون | تسعة وتسعون | match | Exact match. |
| 100 | مائة | مائة | match | Exact match. |
| 101 | مائة وواحد | مائة وواحد | match | Exact match. |
| 199 | مائة وتسعة وتسعون | مائة وتسعة وتسعون | match | Exact match. |
| 200 | مائتان | مائتان | match | Exact match. |
| 201 | مائتان وواحد | مائتان وواحد | match | Exact match. |
| 499 | أربعمائة وتسعة وتسعون | أربعة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement أربعمائة replaces أربعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 500 | خمسمائة | خمسة مائة | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 501 | خمسمائة وواحد | خمسة مائة وواحد | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 599 | خمسمائة وتسعة وتسعون | خمسة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 600 | ستمائة | ستة مائة | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 601 | ستمائة وواحد | ستة مائة وواحد | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 899 | ثمانمائة وتسعة وتسعون | ثمانية مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة (ar.notes.md, Al Jazeera/CBE). |
| 900 | تسعمائة | تسعة مائة | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 901 | تسعمائة وواحد | تسعة مائة وواحد | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 999 | تسعمائة وتسعة وتسعون | تسعة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 1000 | ألف | ألف | match | Exact match. |
| 1001 | ألف وواحد | ألف وواحد | match | Exact match. |
| 9999 | تسعة آلاف وتسعمائة وتسعة وتسعون | تسعة آلاف وتسعة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 10000 | عشرة آلاف | عشرة آلاف | match | Exact match. |
| 10001 | عشرة آلاف وواحد | عشرة آلاف وواحد | match | Exact match. |
| 19999 | تسعة عشر ألفا وتسعمائة وتسعة وتسعون | تسعة عشر ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 20000 | عشرون ألفا | عشرون ألف | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 20001 | عشرون ألفا وواحد | عشرون ألف وواحد | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 20999 | عشرون ألفا وتسعمائة وتسعة وتسعون | عشرون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 21000 | واحد وعشرون ألفا | واحد وعشرون ألف | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 21001 | واحد وعشرون ألفا وواحد | واحد وعشرون ألف وواحد | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 79999 | تسعة وسبعون ألفا وتسعمائة وتسعة وتسعون | تسعة وسبعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 80000 | ثمانون ألفا | ثمانون ألف | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 80001 | ثمانون ألفا وواحد | ثمانون ألف وواحد | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 99999 | تسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 100000 | مائة ألف | مائة ألف | match | Exact match. |
| 100001 | مائة ألف وواحد | مائة ألف وواحد | match | Exact match. |
| 199999 | مائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 200000 | مائتا ألف | مائتان ألف | mismatch | Construct dual مائتا replaces مائتان before ألف (ar.notes.md, Al Jazeera/CBE). |
| 200001 | مائتا ألف وواحد | مائتان ألف وواحد | mismatch | Construct dual مائتا replaces مائتان before ألف (ar.notes.md, Al Jazeera/CBE). |
| 999999 | تسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 1000000 | مليون | مليون | match | Exact match. |
| 1000001 | مليون وواحد | مليون وواحد | match | Exact match. |
| 9999999 | تسعة ملايين وتسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة مليون وتسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 10000000 | عشرة ملايين | عشرة مليون | mismatch | Final 3–10 count takes plural ملايين instead of مليون (ar.notes.md, Al Jazeera/CBE). |
| 10000001 | عشرة ملايين وواحد | عشرة مليون وواحد | mismatch | Final 3–10 count takes plural ملايين instead of مليون (ar.notes.md, Al Jazeera/CBE). |
| 99999999 | تسعة وتسعون مليونا وتسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة وتسعون مليون وتسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 100000000 | مائة مليون | مائة مليون | match | Exact match. |
| 100000001 | مائة مليون وواحد | مائة مليون وواحد | match | Exact match. |
| 999999999 | تسعمائة وتسعة وتسعون مليونا وتسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة مائة وتسعة وتسعون مليون وتسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 1000000000 | مليار | مليار | match | Exact match. |
| 1000000001 | مليار وواحد | مليار وواحد | match | Exact match. |
| 9999999999 | تسعة مليارات وتسعمائة وتسعة وتسعون مليونا وتسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة مليار وتسعة مائة وتسعة وتسعون مليون وتسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 3–10 count takes plural مليارات instead of مليار; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 10000000000 | عشرة مليارات | عشرة مليار | mismatch | Final 3–10 count takes plural مليارات instead of مليار (ar.notes.md, Al Jazeera/CBE). |
| 10000000001 | عشرة مليارات وواحد | عشرة مليار وواحد | mismatch | Final 3–10 count takes plural مليارات instead of مليار (ar.notes.md, Al Jazeera/CBE). |
| 99999999999 | تسعة وتسعون مليارا وتسعمائة وتسعة وتسعون مليونا وتسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة وتسعون مليار وتسعة مائة وتسعة وتسعون مليون وتسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 100000000000 | مائة مليار | مائة مليار | match | Exact match. |
| 100000000001 | مائة مليار وواحد | مائة مليار وواحد | match | Exact match. |
| 999999999999 | تسعمائة وتسعة وتسعون مليارا وتسعمائة وتسعة وتسعون مليونا وتسعمائة وتسعة وتسعون ألفا وتسعمائة وتسعة وتسعون | تسعة مائة وتسعة وتسعون مليار وتسعة مائة وتسعة وتسعون مليون وتسعة مائة وتسعة وتسعون ألف وتسعة مائة وتسعة وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 606 | ستمائة وستة | ستة مائة وستة | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 28968 | ثمانية وعشرون ألفا وتسعمائة وثمانية وستون | ثمانية وعشرون ألف وتسعة مائة وثمانية وستون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 9804474 | تسعة ملايين وثمانمائة وأربعة آلاف وأربعمائة وأربعة وسبعون | تسعة مليون وثمانية مائة وأربعة ألف وأربعة مائة وأربعة وسبعون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 3–10 count takes plural آلاف instead of ألف; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 192177532 | مائة واثنان وتسعون مليونا ومائة وسبعة وسبعون ألفا وخمسمائة واثنان وثلاثون | مائة وإثنان وتسعون مليون ومائة وسبعة وسبعون ألف وخمسة مائة وإثنان وثلاثون | mismatch | Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 551567238670 | خمسمائة وواحد وخمسون مليارا وخمسمائة وسبعة وستون مليونا ومائتان وثمانية وثلاثون ألفا وستمائة وسبعون | خمسة مائة وواحد وخمسون مليار وخمسة مائة وسبعة وستون مليون ومائتان وثمانية وثلاثون ألف وستة مائة وسبعون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 52 | اثنان وخمسون | إثنان وخمسون | mismatch | Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 682 | ستمائة واثنان وثمانون | ستة مائة وإثنان وثمانون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 4804 | أربعة آلاف وثمانمائة وأربعة | أربعة آلاف وثمانية مائة وأربعة | mismatch | Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة (ar.notes.md, Al Jazeera/CBE). |
| 1549430 | مليون وخمسمائة وتسعة وأربعون ألفا وأربعمائة وثلاثون | مليون وخمسة مائة وتسعة وأربعون ألف وأربعة مائة وثلاثون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 966955032 | تسعمائة وستة وستون مليونا وتسعمائة وخمسة وخمسون ألفا واثنان وثلاثون | تسعة مائة وستة وستون مليون وتسعة مائة وخمسة وخمسون ألف وإثنان وثلاثون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 339808290570 | ثلاثمائة وتسعة وثلاثون مليارا وثمانمائة وثمانية ملايين ومائتان وتسعون ألفا وخمسمائة وسبعون | ثلاثة مائة وتسعة وثلاثون مليار وثمانية مائة وثمانية مليون ومائتان وتسعون ألف وخمسة مائة وسبعون | mismatch | Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 3–10 count takes plural ملايين instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 36 | ستة وثلاثون | ستة وثلاثون | match | Exact match. |
| 14624 | أربعة عشر ألفا وستمائة وأربعة وعشرون | أربعة عشر ألف وستة مائة وأربعة وعشرون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 999666 | تسعمائة وتسعة وتسعون ألفا وستمائة وستة وستون | تسعة مائة وتسعة وتسعون ألف وستة مائة وستة وستون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 254351348 | مائتان وأربعة وخمسون مليونا وثلاثمائة وواحد وخمسون ألفا وثلاثمائة وثمانية وأربعون | مائتان وأربعة وخمسون مليون وثلاثة مائة وواحد وخمسون ألف وثلاثة مائة وثمانية وأربعون | mismatch | Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 324638818630 | ثلاثمائة وأربعة وعشرون مليارا وستمائة وثمانية وثلاثون مليونا وثمانمائة وثمانية عشر ألفا وستمائة وثلاثون | ثلاثة مائة وأربعة وعشرون مليار وستة مائة وثمانية وثلاثون مليون وثمانية مائة وثمانية عشر ألف وستة مائة وثلاثون | mismatch | Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 24 | أربعة وعشرون | أربعة وعشرون | match | Exact match. |
| 994 | تسعمائة وأربعة وتسعون | تسعة مائة وأربعة وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 29532 | تسعة وعشرون ألفا وخمسمائة واثنان وثلاثون | تسعة وعشرون ألف وخمسة مائة وإثنان وثلاثون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 2427822 | مليونان وأربعمائة وسبعة وعشرون ألفا وثمانمائة واثنان وعشرون | إثنان مليون وأربعة مائة وسبعة وعشرون ألف وثمانية مائة وإثنان وعشرون | mismatch | Nominative dual مليونان replaces ICU إثنان مليون; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 749611280 | سبعمائة وتسعة وأربعون مليونا وستمائة وأحد عشر ألفا ومائتان وثمانون | سبعة مائة وتسعة وأربعون مليون وستة مائة وإحدى عشر ألف ومائتان وثمانون | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Masculine أحد عشر replaces ICU إحدى عشر; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 623046688962 | ستمائة وثلاثة وعشرون مليارا وستة وأربعون مليونا وستمائة وثمانية وثمانون ألفا وتسعمائة واثنان وستون | ستة مائة وثلاثة وعشرون مليار وستة وأربعون مليون وستة مائة وثمانية وثمانون ألف وتسعة مائة وإثنان وستون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 64 | أربعة وستون | أربعة وستون | match | Exact match. |
| 10968 | عشرة آلاف وتسعمائة وثمانية وستون | عشرة آلاف وتسعة مائة وثمانية وستون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 4884522 | أربعة ملايين وثمانمائة وأربعة وثمانون ألفا وخمسمائة واثنان وعشرون | أربعة مليون وثمانية مائة وأربعة وثمانون ألف وخمسة مائة وإثنان وعشرون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 642683756 | ستمائة واثنان وأربعون مليونا وستمائة وثلاثة وثمانون ألفا وسبعمائة وستة وخمسون | ستة مائة وإثنان وأربعون مليون وستة مائة وثلاثة وثمانون ألف وسبعة مائة وستة وخمسون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 263643234686 | مائتان وثلاثة وستون مليارا وستمائة وثلاثة وأربعون مليونا ومائتان وأربعة وثلاثون ألفا وستمائة وستة وثمانون | مائتان وثلاثة وستون مليار وستة مائة وثلاثة وأربعون مليون ومائتان وأربعة وثلاثون ألف وستة مائة وستة وثمانون | mismatch | Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 482 | أربعمائة واثنان وثمانون | أربعة مائة وإثنان وثمانون | mismatch | Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 26324 | ستة وعشرون ألفا وثلاثمائة وأربعة وعشرون | ستة وعشرون ألف وثلاثة مائة وأربعة وعشرون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 9416038 | تسعة ملايين وأربعمائة وستة عشر ألفا وثمانية وثلاثون | تسعة مليون وأربعة مائة وستة عشر ألف وثمانية وثلاثون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 565402376 | خمسمائة وخمسة وستون مليونا وأربعمائة ألف وألفان وثلاثمائة وستة وسبعون | خمسة مائة وخمسة وستون مليون وأربعة مائة وإثنان ألف وثلاثة مائة وستة وسبعون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Explicit final-2 noun clause replaces the flat 402 ألف count; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 785078067066 | سبعمائة وخمسة وثمانون مليارا وثمانية وسبعون مليونا وسبعة وستون ألفا وستة وستون | سبعة مائة وخمسة وثمانون مليار وثمانية وسبعون مليون وسبعة وستون ألف وستة وستون | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 798 | سبعمائة وثمانية وتسعون | سبعة مائة وثمانية وتسعون | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 42288 | اثنان وأربعون ألفا ومائتان وثمانية وثمانون | إثنان وأربعون ألف ومائتان وثمانية وثمانون | mismatch | Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 6326370 | ستة ملايين وثلاثمائة وستة وعشرون ألفا وثلاثمائة وسبعون | ستة مليون وثلاثة مائة وستة وعشرون ألف وثلاثة مائة وسبعون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 200002020 | مائتا مليون وألفان وعشرون | مائتان مليون وألفين وعشرون | mismatch | Construct dual مائتا replaces مائتان before مليون; Nominative dual ألفان replaces ICU ألفين (ar.notes.md, Al Jazeera/CBE). |
| 570149832374 | خمسمائة وسبعون مليارا ومائة وتسعة وأربعون مليونا وثمانمائة واثنان وثلاثون ألفا وثلاثمائة وأربعة وسبعون | خمسة مائة وسبعون مليار ومائة وتسعة وأربعون مليون وثمانية مائة وإثنان وثلاثون ألف وثلاثة مائة وأربعة وسبعون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 48 | ثمانية وأربعون | ثمانية وأربعون | match | Exact match. |
| 730 | سبعمائة وثلاثون | سبعة مائة وثلاثون | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 27052 | سبعة وعشرون ألفا واثنان وخمسون | سبعة وعشرون ألف وإثنان وخمسون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 524446 | خمسمائة وأربعة وعشرون ألفا وأربعمائة وستة وأربعون | خمسة مائة وأربعة وعشرون ألف وأربعة مائة وستة وأربعون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 943709184 | تسعمائة وثلاثة وأربعون مليونا وسبعمائة وتسعة آلاف ومائة وأربعة وثمانون | تسعة مائة وثلاثة وأربعون مليون وسبعة مائة وتسعة ألف ومائة وأربعة وثمانون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 3–10 count takes plural آلاف instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 87661261618 | سبعة وثمانون مليارا وستمائة وواحد وستون مليونا ومائتان وواحد وستون ألفا وستمائة وثمانية عشر | سبعة وثمانون مليار وستة مائة وواحد وستون مليون ومائتان وواحد وستون ألف وستة مائة وثمانية عشر | mismatch | Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 998 | تسعمائة وثمانية وتسعون | تسعة مائة وثمانية وتسعون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 1672 | ألف وستمائة واثنان وسبعون | ألف وستة مائة وإثنان وسبعون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 9472410 | تسعة ملايين وأربعمائة واثنان وسبعون ألفا وأربعمائة وعشرة | تسعة مليون وأربعة مائة وإثنان وسبعون ألف وأربعة مائة وعشرة | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 192648540 | مائة واثنان وتسعون مليونا وستمائة وثمانية وأربعون ألفا وخمسمائة وأربعون | مائة وإثنان وتسعون مليون وستة مائة وثمانية وأربعون ألف وخمسة مائة وأربعون | mismatch | Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 921549914350 | تسعمائة وواحد وعشرون مليارا وخمسمائة وتسعة وأربعون مليونا وتسعمائة وأربعة عشر ألفا وثلاثمائة وخمسون | تسعة مائة وواحد وعشرون مليار وخمسة مائة وتسعة وأربعون مليون وتسعة مائة وأربعة عشر ألف وثلاثة مائة وخمسون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 56 | ستة وخمسون | ستة وخمسون | match | Exact match. |
| 954 | تسعمائة وأربعة وخمسون | تسعة مائة وأربعة وخمسون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 75300 | خمسة وسبعون ألفا وثلاثمائة | خمسة وسبعون ألف وثلاثة مائة | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 2206550 | مليونان ومائتان وستة آلاف وخمسمائة وخمسون | إثنان مليون ومائتان وستة ألف وخمسة مائة وخمسون | mismatch | Nominative dual مليونان replaces ICU إثنان مليون; Final 3–10 count takes plural آلاف instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 52396536 | اثنان وخمسون مليونا وثلاثمائة وستة وتسعون ألفا وخمسمائة وستة وثلاثون | إثنان وخمسون مليون وثلاثة مائة وستة وتسعون ألف وخمسة مائة وستة وثلاثون | mismatch | Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 579085519850 | خمسمائة وتسعة وسبعون مليارا وخمسة وثمانون مليونا وخمسمائة وتسعة عشر ألفا وثمانمائة وخمسون | خمسة مائة وتسعة وسبعون مليار وخمسة وثمانون مليون وخمسة مائة وتسعة عشر ألف وثمانية مائة وخمسون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة (ar.notes.md, Al Jazeera/CBE). |
| 710 | سبعمائة وعشرة | سبعة مائة وعشرة | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 76032 | ستة وسبعون ألفا واثنان وثلاثون | ستة وسبعون ألف وإثنان وثلاثون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 6477394 | ستة ملايين وأربعمائة وسبعة وسبعون ألفا وثلاثمائة وأربعة وتسعون | ستة مليون وأربعة مائة وسبعة وسبعون ألف وثلاثة مائة وأربعة وتسعون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 655338452 | ستمائة وخمسة وخمسون مليونا وثلاثمائة وثمانية وثلاثون ألفا وأربعمائة واثنان وخمسون | ستة مائة وخمسة وخمسون مليون وثلاثة مائة وثمانية وثلاثون ألف وأربعة مائة وإثنان وخمسون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 376926392358 | ثلاثمائة وستة وسبعون مليارا وتسعمائة وستة وعشرون مليونا وثلاثمائة واثنان وتسعون ألفا وثلاثمائة وثمانية وخمسون | ثلاثة مائة وستة وسبعون مليار وتسعة مائة وستة وعشرون مليون وثلاثة مائة وإثنان وتسعون ألف وثلاثة مائة وثمانية وخمسون | mismatch | Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 72 | اثنان وسبعون | إثنان وسبعون | mismatch | Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 746 | سبعمائة وستة وأربعون | سبعة مائة وستة وأربعون | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 220 | مائتان وعشرون | مائتان وعشرون | match | Exact match. |
| 8373518 | ثمانية ملايين وثلاثمائة وثلاثة وسبعون ألفا وخمسمائة وثمانية عشر | ثمانية مليون وثلاثة مائة وثلاثة وسبعون ألف وخمسة مائة وثمانية عشر | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 783839984 | سبعمائة وثلاثة وثمانون مليونا وثمانمائة وتسعة وثلاثون ألفا وتسعمائة وأربعة وثمانون | سبعة مائة وثلاثة وثمانون مليون وثمانية مائة وتسعة وثلاثون ألف وتسعة مائة وأربعة وثمانون | mismatch | Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 412484295074 | أربعمائة واثنا عشر مليارا وأربعمائة وأربعة وثمانون مليونا ومائتان وخمسة وتسعون ألفا وأربعة وسبعون | أربعة مائة وإثنا عشر مليار وأربعة مائة وأربعة وثمانون مليون ومائتان وخمسة وتسعون ألف وأربعة وسبعون | mismatch | Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Hamza orthography اثنا عشر replaces ICU إثنا عشر; Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 622 | ستمائة واثنان وعشرون | ستة مائة وإثنان وعشرون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 30872 | ثلاثون ألفا وثمانمائة واثنان وسبعون | ثلاثون ألف وثمانية مائة وإثنان وسبعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 5769354 | خمسة ملايين وسبعمائة وتسعة وستون ألفا وثلاثمائة وأربعة وخمسون | خمسة مليون وسبعة مائة وتسعة وستون ألف وثلاثة مائة وأربعة وخمسون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 157618508 | مائة وسبعة وخمسون مليونا وستمائة وثمانية عشر ألفا وخمسمائة وثمانية | مائة وسبعة وخمسون مليون وستة مائة وثمانية عشر ألف وخمسة مائة وثمانية | mismatch | Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 974320186462 | تسعمائة وأربعة وسبعون مليارا وثلاثمائة وعشرون مليونا ومائة وستة وثمانون ألفا وأربعمائة واثنان وستون | تسعة مائة وأربعة وسبعون مليار وثلاثة مائة وعشرون مليون ومائة وستة وثمانون ألف وأربعة مائة وإثنان وستون | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 626 | ستمائة وستة وعشرون | ستة مائة وستة وعشرون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 42836 | اثنان وأربعون ألفا وثمانمائة وستة وثلاثون | إثنان وأربعون ألف وثمانية مائة وستة وثلاثون | mismatch | Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة (ar.notes.md, Al Jazeera/CBE). |
| 4750150 | أربعة ملايين وسبعمائة وخمسون ألفا ومائة وخمسون | أربعة مليون وسبعة مائة وخمسون ألف ومائة وخمسون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 579496680 | خمسمائة وتسعة وسبعون مليونا وأربعمائة وستة وتسعون ألفا وستمائة وثمانون | خمسة مائة وتسعة وسبعون مليون وأربعة مائة وستة وتسعون ألف وستة مائة وثمانون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 603873627226 | ستمائة وثلاثة مليارات وثمانمائة وثلاثة وسبعون مليونا وستمائة وسبعة وعشرون ألفا ومائتان وستة وعشرون | ستة مائة وثلاثة مليار وثمانية مائة وثلاثة وسبعون مليون وستة مائة وسبعة وعشرون ألف ومائتان وستة وعشرون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 3–10 count takes plural مليارات instead of مليار; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 44 | أربعة وأربعون | أربعة وأربعون | match | Exact match. |
| 390 | ثلاثمائة وتسعون | ثلاثة مائة وتسعون | mismatch | Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 39216 | تسعة وثلاثون ألفا ومائتان وستة عشر | تسعة وثلاثون ألف ومائتان وستة عشر | mismatch | Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 8760386 | ثمانية ملايين وسبعمائة وستون ألفا وثلاثمائة وستة وثمانون | ثمانية مليون وسبعة مائة وستون ألف وثلاثة مائة وستة وثمانون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة (ar.notes.md, Al Jazeera/CBE). |
| 28697540 | ثمانية وعشرون مليونا وستمائة وسبعة وتسعون ألفا وخمسمائة وأربعون | ثمانية وعشرون مليون وستة مائة وسبعة وتسعون ألف وخمسة مائة وأربعون | mismatch | Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 160169819542 | مائة وستون مليارا ومائة وتسعة وستون مليونا وثمانمائة وتسعة عشر ألفا وخمسمائة واثنان وأربعون | مائة وستون مليار ومائة وتسعة وستون مليون وثمانية مائة وتسعة عشر ألف وخمسة مائة وإثنان وأربعون | mismatch | Final 11–99 count takes accusative مليارا instead of مليار; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 68 | ثمانية وستون | ثمانية وستون | match | Exact match. |
| 658 | ستمائة وثمانية وخمسون | ستة مائة وثمانية وخمسون | mismatch | Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 94572 | أربعة وتسعون ألفا وخمسمائة واثنان وسبعون | أربعة وتسعون ألف وخمسة مائة وإثنان وسبعون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 1998206 | مليون وتسعمائة وثمانية وتسعون ألفا ومائتان وستة | مليون وتسعة مائة وثمانية وتسعون ألف ومائتان وستة | mismatch | Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 423018464 | أربعمائة وثلاثة وعشرون مليونا وثمانية عشر ألفا وأربعمائة وأربعة وستون | أربعة مائة وثلاثة وعشرون مليون وثمانية عشر ألف وأربعة مائة وأربعة وستون | mismatch | Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 587787609106 | خمسمائة وسبعة وثمانون مليارا وسبعمائة وسبعة وثمانون مليونا وستمائة وتسعة آلاف ومائة وستة | خمسة مائة وسبعة وثمانون مليار وسبعة مائة وسبعة وثمانون مليون وستة مائة وتسعة ألف ومائة وستة | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 3–10 count takes plural آلاف instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 32 | اثنان وثلاثون | إثنان وثلاثون | mismatch | Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 174 | مائة وأربعة وسبعون | مائة وأربعة وسبعون | match | Exact match. |
| 37352 | سبعة وثلاثون ألفا وثلاثمائة واثنان وخمسون | سبعة وثلاثون ألف وثلاثة مائة وإثنان وخمسون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثلاثمائة replaces ثلاثة مائة; Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 7057658 | سبعة ملايين وسبعة وخمسون ألفا وستمائة وثمانية وخمسون | سبعة مليون وسبعة وخمسون ألف وستة مائة وثمانية وخمسون | mismatch | Final 3–10 count takes plural ملايين instead of مليون; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ستمائة replaces ستة مائة (ar.notes.md, Al Jazeera/CBE). |
| 578749756 | خمسمائة وثمانية وسبعون مليونا وسبعمائة وتسعة وأربعون ألفا وسبعمائة وستة وخمسون | خمسة مائة وثمانية وسبعون مليون وسبعة مائة وتسعة وأربعون ألف وسبعة مائة وستة وخمسون | mismatch | Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement سبعمائة replaces سبعة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 107932625870 | مائة وسبعة مليارات وتسعمائة واثنان وثلاثون مليونا وستمائة وخمسة وعشرون ألفا وثمانمائة وسبعون | مائة وسبعة مليار وتسعة مائة وإثنان وثلاثون مليون وستة مائة وخمسة وعشرون ألف وثمانية مائة وسبعون | mismatch | Final 3–10 count takes plural مليارات instead of مليار; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة; Hamza orthography اثنان replaces ICU إثنان; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة (ar.notes.md, Al Jazeera/CBE). |
| 274 | مائتان وأربعة وسبعون | مائتان وأربعة وسبعون | match | Exact match. |
| 97508 | سبعة وتسعون ألفا وخمسمائة وثمانية | سبعة وتسعون ألف وخمسة مائة وثمانية | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة (ar.notes.md, Al Jazeera/CBE). |
| 2126006 | مليونان ومائة وستة وعشرون ألفا وستة | إثنان مليون ومائة وستة وعشرون ألف وستة | mismatch | Nominative dual مليونان replaces ICU إثنان مليون; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 484543448 | أربعمائة وأربعة وثمانون مليونا وخمسمائة وثلاثة وأربعون ألفا وأربعمائة وثمانية وأربعون | أربعة مائة وأربعة وثمانون مليون وخمسة مائة وثلاثة وأربعون ألف وأربعة مائة وثمانية وأربعون | mismatch | Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 147518820554 | مائة وسبعة وأربعون مليارا وخمسمائة وثمانية عشر مليونا وثمانمائة وعشرون ألفا وخمسمائة وأربعة وخمسون | مائة وسبعة وأربعون مليار وخمسة مائة وثمانية عشر مليون وثمانية مائة وعشرون ألف وخمسة مائة وأربعة وخمسون | mismatch | Final 11–99 count takes accusative مليارا instead of مليار; Fused hundred/feminine agreement خمسمائة replaces خمسة مائة; Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة; Final 11–99 count takes accusative ألفا instead of ألف (ar.notes.md, Al Jazeera/CBE). |
| 92 | اثنان وتسعون | إثنان وتسعون | mismatch | Hamza orthography اثنان replaces ICU إثنان (ar.notes.md, Al Jazeera/CBE). |
| 77920 | سبعة وسبعون ألفا وتسعمائة وعشرون | سبعة وسبعون ألف وتسعة مائة وعشرون | mismatch | Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |
| 461874 | أربعمائة وواحد وستون ألفا وثمانمائة وأربعة وسبعون | أربعة مائة وواحد وستون ألف وثمانية مائة وأربعة وسبعون | mismatch | Fused hundred/feminine agreement أربعمائة replaces أربعة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement ثمانمائة replaces ثمانية مائة (ar.notes.md, Al Jazeera/CBE). |
| 88619956 | ثمانية وثمانون مليونا وستمائة وتسعة عشر ألفا وتسعمائة وستة وخمسون | ثمانية وثمانون مليون وستة مائة وتسعة عشر ألف وتسعة مائة وستة وخمسون | mismatch | Final 11–99 count takes accusative مليونا instead of مليون; Fused hundred/feminine agreement ستمائة replaces ستة مائة; Final 11–99 count takes accusative ألفا instead of ألف; Fused hundred/feminine agreement تسعمائة replaces تسعة مائة (ar.notes.md, Al Jazeera/CBE). |

## es: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/es.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | cero | cero | match | Exact match. |
| 1 | uno | uno | match | Exact match. |
| 2 | dos | dos | match | Exact match. |
| 3 | tres | tres | match | Exact match. |
| 4 | cuatro | cuatro | match | Exact match. |
| 5 | cinco | cinco | match | Exact match. |
| 6 | seis | seis | match | Exact match. |
| 7 | siete | siete | match | Exact match. |
| 8 | ocho | ocho | match | Exact match. |
| 9 | nueve | nueve | match | Exact match. |
| 10 | diez | diez | match | Exact match. |
| 11 | once | once | match | Exact match. |
| 12 | doce | doce | match | Exact match. |
| 13 | trece | trece | match | Exact match. |
| 14 | catorce | catorce | match | Exact match. |
| 15 | quince | quince | match | Exact match. |
| 16 | dieciséis | dieciséis | match | Exact match. |
| 17 | diecisiete | diecisiete | match | Exact match. |
| 18 | dieciocho | dieciocho | match | Exact match. |
| 19 | diecinueve | diecinueve | match | Exact match. |
| 20 | veinte | veinte | match | Exact match. |
| 21 | veintiuno | veintiuno | match | Exact match. |
| 29 | veintinueve | veintinueve | match | Exact match. |
| 30 | treinta | treinta | match | Exact match. |
| 31 | treinta y uno | treinta y uno | match | Exact match. |
| 39 | treinta y nueve | treinta y nueve | match | Exact match. |
| 40 | cuarenta | cuarenta | match | Exact match. |
| 41 | cuarenta y uno | cuarenta y uno | match | Exact match. |
| 49 | cuarenta y nueve | cuarenta y nueve | match | Exact match. |
| 50 | cincuenta | cincuenta | match | Exact match. |
| 51 | cincuenta y uno | cincuenta y uno | match | Exact match. |
| 59 | cincuenta y nueve | cincuenta y nueve | match | Exact match. |
| 60 | sesenta | sesenta | match | Exact match. |
| 61 | sesenta y uno | sesenta y uno | match | Exact match. |
| 69 | sesenta y nueve | sesenta y nueve | match | Exact match. |
| 70 | setenta | setenta | match | Exact match. |
| 71 | setenta y uno | setenta y uno | match | Exact match. |
| 79 | setenta y nueve | setenta y nueve | match | Exact match. |
| 80 | ochenta | ochenta | match | Exact match. |
| 81 | ochenta y uno | ochenta y uno | match | Exact match. |
| 89 | ochenta y nueve | ochenta y nueve | match | Exact match. |
| 90 | noventa | noventa | match | Exact match. |
| 91 | noventa y uno | noventa y uno | match | Exact match. |
| 99 | noventa y nueve | noventa y nueve | match | Exact match. |
| 100 | cien | cien | match | Exact match. |
| 101 | ciento uno | ciento uno | match | Exact match. |
| 199 | ciento noventa y nueve | ciento noventa y nueve | match | Exact match. |
| 200 | doscientos | doscientos | match | Exact match. |
| 201 | doscientos uno | doscientos uno | match | Exact match. |
| 499 | cuatrocientos noventa y nueve | cuatrocientos noventa y nueve | match | Exact match. |
| 500 | quinientos | quinientos | match | Exact match. |
| 501 | quinientos uno | quinientos uno | match | Exact match. |
| 599 | quinientos noventa y nueve | quinientos noventa y nueve | match | Exact match. |
| 600 | seiscientos | seiscientos | match | Exact match. |
| 601 | seiscientos uno | seiscientos uno | match | Exact match. |
| 899 | ochocientos noventa y nueve | ochocientos noventa y nueve | match | Exact match. |
| 900 | novecientos | novecientos | match | Exact match. |
| 901 | novecientos uno | novecientos uno | match | Exact match. |
| 999 | novecientos noventa y nueve | novecientos noventa y nueve | match | Exact match. |
| 1000 | mil | mil | match | Exact match. |
| 1001 | mil uno | mil uno | match | Exact match. |
| 9999 | nueve mil novecientos noventa y nueve | nueve mil novecientos noventa y nueve | match | Exact match. |
| 10000 | diez mil | diez mil | match | Exact match. |
| 10001 | diez mil uno | diez mil uno | match | Exact match. |
| 19999 | diecinueve mil novecientos noventa y nueve | diecinueve mil novecientos noventa y nueve | match | Exact match. |
| 20000 | veinte mil | veinte mil | match | Exact match. |
| 20001 | veinte mil uno | veinte mil uno | match | Exact match. |
| 20999 | veinte mil novecientos noventa y nueve | veinte mil novecientos noventa y nueve | match | Exact match. |
| 21000 | veintiún mil | veintiún mil | match | Exact match. |
| 21001 | veintiún mil uno | veintiún mil uno | match | Exact match. |
| 79999 | setenta y nueve mil novecientos noventa y nueve | setenta y nueve mil novecientos noventa y nueve | match | Exact match. |
| 80000 | ochenta mil | ochenta mil | match | Exact match. |
| 80001 | ochenta mil uno | ochenta mil uno | match | Exact match. |
| 99999 | noventa y nueve mil novecientos noventa y nueve | noventa y nueve mil novecientos noventa y nueve | match | Exact match. |
| 100000 | cien mil | cien mil | match | Exact match. |
| 100001 | cien mil uno | cien mil uno | match | Exact match. |
| 199999 | ciento noventa y nueve mil novecientos noventa y nueve | ciento noventa y nueve mil novecientos noventa y nueve | match | Exact match. |
| 200000 | doscientos mil | doscientos mil | match | Exact match. |
| 200001 | doscientos mil uno | doscientos mil uno | match | Exact match. |
| 999999 | novecientos noventa y nueve mil novecientos noventa y nueve | nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 1000000 | un millón | un millón | match | Exact match. |
| 1000001 | un millón uno | un millón uno | match | Exact match. |
| 9999999 | nueve millones novecientos noventa y nueve mil novecientos noventa y nueve | nueve millones nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 10000000 | diez millones | diez millones | match | Exact match. |
| 10000001 | diez millones uno | diez millones uno | match | Exact match. |
| 99999999 | noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve | noventa y nueve millones nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 100000000 | cien millones | cien millones | match | Exact match. |
| 100000001 | cien millones uno | cien millones uno | match | Exact match. |
| 999999999 | novecientos noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve | nove­cientos noventa y nueve millones nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 1000000000 | mil millones | mil millones | match | Exact match. |
| 1000000001 | mil millones uno | mil millones uno | match | Exact match. |
| 9999999999 | nueve mil novecientos noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve | nueve mil nove­cientos noventa y nueve millones nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 10000000000 | diez mil millones | diez mil millones | match | Exact match. |
| 10000000001 | diez mil millones uno | diez mil millones uno | match | Exact match. |
| 99999999999 | noventa y nueve mil novecientos noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve | noventa y nueve mil nove­cientos noventa y nueve millones nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 100000000000 | cien mil millones | cien mil millones | match | Exact match. |
| 100000000001 | cien mil millones uno | cien mil millones uno | match | Exact match. |
| 999999999999 | novecientos noventa y nueve mil novecientos noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve | nove­cientos noventa y nueve mil nove­cientos noventa y nueve millones nove­cientos noventa y nueve mil novecientos noventa y nueve | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 606 | seiscientos seis | seiscientos seis | match | Exact match. |
| 28968 | veintiocho mil novecientos sesenta y ocho | veintiocho mil novecientos sesenta y ocho | match | Exact match. |
| 9804474 | nueve millones ochocientos cuatro mil cuatrocientos setenta y cuatro | nueve millones ocho­cientos cuatro mil cuatrocientos setenta y cuatro | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 192177532 | ciento noventa y dos millones ciento setenta y siete mil quinientos treinta y dos | ciento noventa y dos millones ciento setenta y siete mil quinientos treinta y dos | match | Exact match. |
| 551567238670 | quinientos cincuenta y un mil quinientos sesenta y siete millones doscientos treinta y ocho mil seiscientos setenta | quinientos cincuenta y un mil quinientos sesenta y siete millones doscientos treinta y ocho mil seiscientos setenta | match | Exact match. |
| 52 | cincuenta y dos | cincuenta y dos | match | Exact match. |
| 682 | seiscientos ochenta y dos | seiscientos ochenta y dos | match | Exact match. |
| 4804 | cuatro mil ochocientos cuatro | cuatro mil ochocientos cuatro | match | Exact match. |
| 1549430 | un millón quinientos cuarenta y nueve mil cuatrocientos treinta | un millón quinientos cuarenta y nueve mil cuatrocientos treinta | match | Exact match. |
| 966955032 | novecientos sesenta y seis millones novecientos cincuenta y cinco mil treinta y dos | nove­cientos sesenta y seis millones nove­cientos cincuenta y cinco mil treinta y dos | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 339808290570 | trescientos treinta y nueve mil ochocientos ocho millones doscientos noventa mil quinientos setenta | trescientos treinta y nueve mil ocho­cientos ocho millones doscientos noventa mil quinientos setenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 36 | treinta y seis | treinta y seis | match | Exact match. |
| 14624 | catorce mil seiscientos veinticuatro | catorce mil seiscientos veinticuatro | match | Exact match. |
| 999666 | novecientos noventa y nueve mil seiscientos sesenta y seis | nove­cientos noventa y nueve mil seiscientos sesenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 254351348 | doscientos cincuenta y cuatro millones trescientos cincuenta y un mil trescientos cuarenta y ocho | doscientos cincuenta y cuatro millones trescientos cincuenta y un mil trescientos cuarenta y ocho | match | Exact match. |
| 324638818630 | trescientos veinticuatro mil seiscientos treinta y ocho millones ochocientos dieciocho mil seiscientos treinta | trescientos veinticuatro mil seis­cientos treinta y ocho millones ocho­cientos dieciocho mil seiscientos treinta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 24 | veinticuatro | veinticuatro | match | Exact match. |
| 994 | novecientos noventa y cuatro | novecientos noventa y cuatro | match | Exact match. |
| 29532 | veintinueve mil quinientos treinta y dos | veintinueve mil quinientos treinta y dos | match | Exact match. |
| 2427822 | dos millones cuatrocientos veintisiete mil ochocientos veintidós | dos millones cuatrocientos veintisiete mil ochocientos veintidós | match | Exact match. |
| 749611280 | setecientos cuarenta y nueve millones seiscientos once mil doscientos ochenta | sete­cientos cuarenta y nueve millones seis­cientos once mil doscientos ochenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 623046688962 | seiscientos veintitrés mil cuarenta y seis millones seiscientos ochenta y ocho mil novecientos sesenta y dos | seis­cientos veintitrés mil cuarenta y seis millones seis­cientos ochenta y ocho mil novecientos sesenta y dos | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 64 | sesenta y cuatro | sesenta y cuatro | match | Exact match. |
| 10968 | diez mil novecientos sesenta y ocho | diez mil novecientos sesenta y ocho | match | Exact match. |
| 4884522 | cuatro millones ochocientos ochenta y cuatro mil quinientos veintidós | cuatro millones ocho­cientos ochenta y cuatro mil quinientos veintidós | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 642683756 | seiscientos cuarenta y dos millones seiscientos ochenta y tres mil setecientos cincuenta y seis | seis­cientos cuarenta y dos millones seis­cientos ochenta y tres mil setecientos cincuenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 263643234686 | doscientos sesenta y tres mil seiscientos cuarenta y tres millones doscientos treinta y cuatro mil seiscientos ochenta y seis | doscientos sesenta y tres mil seis­cientos cuarenta y tres millones doscientos treinta y cuatro mil seiscientos ochenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 482 | cuatrocientos ochenta y dos | cuatrocientos ochenta y dos | match | Exact match. |
| 26324 | veintiséis mil trescientos veinticuatro | veintiséis mil trescientos veinticuatro | match | Exact match. |
| 9416038 | nueve millones cuatrocientos dieciséis mil treinta y ocho | nueve millones cuatrocientos dieciséis mil treinta y ocho | match | Exact match. |
| 565402376 | quinientos sesenta y cinco millones cuatrocientos dos mil trescientos setenta y seis | quinientos sesenta y cinco millones cuatrocientos dos mil trescientos setenta y seis | match | Exact match. |
| 785078067066 | setecientos ochenta y cinco mil setenta y ocho millones sesenta y siete mil sesenta y seis | sete­cientos ochenta y cinco mil setenta y ocho millones sesenta y siete mil sesenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 798 | setecientos noventa y ocho | setecientos noventa y ocho | match | Exact match. |
| 42288 | cuarenta y dos mil doscientos ochenta y ocho | cuarenta y dos mil doscientos ochenta y ocho | match | Exact match. |
| 6326370 | seis millones trescientos veintiséis mil trescientos setenta | seis millones trescientos veintiséis mil trescientos setenta | match | Exact match. |
| 200002020 | doscientos millones dos mil veinte | doscientos millones dos mil veinte | match | Exact match. |
| 570149832374 | quinientos setenta mil ciento cuarenta y nueve millones ochocientos treinta y dos mil trescientos setenta y cuatro | quinientos setenta mil ciento cuarenta y nueve millones ocho­cientos treinta y dos mil trescientos setenta y cuatro | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 48 | cuarenta y ocho | cuarenta y ocho | match | Exact match. |
| 730 | setecientos treinta | setecientos treinta | match | Exact match. |
| 27052 | veintisiete mil cincuenta y dos | veintisiete mil cincuenta y dos | match | Exact match. |
| 524446 | quinientos veinticuatro mil cuatrocientos cuarenta y seis | quinientos veinticuatro mil cuatrocientos cuarenta y seis | match | Exact match. |
| 943709184 | novecientos cuarenta y tres millones setecientos nueve mil ciento ochenta y cuatro | nove­cientos cuarenta y tres millones sete­cientos nueve mil ciento ochenta y cuatro | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 87661261618 | ochenta y siete mil seiscientos sesenta y un millones doscientos sesenta y un mil seiscientos dieciocho | ochenta y siete mil seis­cientos sesenta y un millones doscientos sesenta y un mil seiscientos dieciocho | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 998 | novecientos noventa y ocho | novecientos noventa y ocho | match | Exact match. |
| 1672 | mil seiscientos setenta y dos | mil seiscientos setenta y dos | match | Exact match. |
| 9472410 | nueve millones cuatrocientos setenta y dos mil cuatrocientos diez | nueve millones cuatrocientos setenta y dos mil cuatrocientos diez | match | Exact match. |
| 192648540 | ciento noventa y dos millones seiscientos cuarenta y ocho mil quinientos cuarenta | ciento noventa y dos millones seis­cientos cuarenta y ocho mil quinientos cuarenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 921549914350 | novecientos veintiún mil quinientos cuarenta y nueve millones novecientos catorce mil trescientos cincuenta | nove­cientos veintiún mil quinientos cuarenta y nueve millones nove­cientos catorce mil trescientos cincuenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 56 | cincuenta y seis | cincuenta y seis | match | Exact match. |
| 954 | novecientos cincuenta y cuatro | novecientos cincuenta y cuatro | match | Exact match. |
| 75300 | setenta y cinco mil trescientos | setenta y cinco mil trescientos | match | Exact match. |
| 2206550 | dos millones doscientos seis mil quinientos cincuenta | dos millones doscientos seis mil quinientos cincuenta | match | Exact match. |
| 52396536 | cincuenta y dos millones trescientos noventa y seis mil quinientos treinta y seis | cincuenta y dos millones trescientos noventa y seis mil quinientos treinta y seis | match | Exact match. |
| 579085519850 | quinientos setenta y nueve mil ochenta y cinco millones quinientos diecinueve mil ochocientos cincuenta | quinientos setenta y nueve mil ochenta y cinco millones quinientos diecinueve mil ochocientos cincuenta | match | Exact match. |
| 710 | setecientos diez | setecientos diez | match | Exact match. |
| 76032 | setenta y seis mil treinta y dos | setenta y seis mil treinta y dos | match | Exact match. |
| 6477394 | seis millones cuatrocientos setenta y siete mil trescientos noventa y cuatro | seis millones cuatrocientos setenta y siete mil trescientos noventa y cuatro | match | Exact match. |
| 655338452 | seiscientos cincuenta y cinco millones trescientos treinta y ocho mil cuatrocientos cincuenta y dos | seis­cientos cincuenta y cinco millones trescientos treinta y ocho mil cuatrocientos cincuenta y dos | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 376926392358 | trescientos setenta y seis mil novecientos veintiséis millones trescientos noventa y dos mil trescientos cincuenta y ocho | trescientos setenta y seis mil nove­cientos veintiséis millones trescientos noventa y dos mil trescientos cincuenta y ocho | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 72 | setenta y dos | setenta y dos | match | Exact match. |
| 746 | setecientos cuarenta y seis | setecientos cuarenta y seis | match | Exact match. |
| 220 | doscientos veinte | doscientos veinte | match | Exact match. |
| 8373518 | ocho millones trescientos setenta y tres mil quinientos dieciocho | ocho millones trescientos setenta y tres mil quinientos dieciocho | match | Exact match. |
| 783839984 | setecientos ochenta y tres millones ochocientos treinta y nueve mil novecientos ochenta y cuatro | sete­cientos ochenta y tres millones ocho­cientos treinta y nueve mil novecientos ochenta y cuatro | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 412484295074 | cuatrocientos doce mil cuatrocientos ochenta y cuatro millones doscientos noventa y cinco mil setenta y cuatro | cuatrocientos doce mil cuatrocientos ochenta y cuatro millones doscientos noventa y cinco mil setenta y cuatro | match | Exact match. |
| 622 | seiscientos veintidós | seiscientos veintidós | match | Exact match. |
| 30872 | treinta mil ochocientos setenta y dos | treinta mil ochocientos setenta y dos | match | Exact match. |
| 5769354 | cinco millones setecientos sesenta y nueve mil trescientos cincuenta y cuatro | cinco millones sete­cientos sesenta y nueve mil trescientos cincuenta y cuatro | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 157618508 | ciento cincuenta y siete millones seiscientos dieciocho mil quinientos ocho | ciento cincuenta y siete millones seis­cientos dieciocho mil quinientos ocho | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 974320186462 | novecientos setenta y cuatro mil trescientos veinte millones ciento ochenta y seis mil cuatrocientos sesenta y dos | nove­cientos setenta y cuatro mil trescientos veinte millones ciento ochenta y seis mil cuatrocientos sesenta y dos | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 626 | seiscientos veintiséis | seiscientos veintiséis | match | Exact match. |
| 42836 | cuarenta y dos mil ochocientos treinta y seis | cuarenta y dos mil ochocientos treinta y seis | match | Exact match. |
| 4750150 | cuatro millones setecientos cincuenta mil ciento cincuenta | cuatro millones sete­cientos cincuenta mil ciento cincuenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 579496680 | quinientos setenta y nueve millones cuatrocientos noventa y seis mil seiscientos ochenta | quinientos setenta y nueve millones cuatrocientos noventa y seis mil seiscientos ochenta | match | Exact match. |
| 603873627226 | seiscientos tres mil ochocientos setenta y tres millones seiscientos veintisiete mil doscientos veintiséis | seis­cientos tres mil ocho­cientos setenta y tres millones seis­cientos veintisiete mil doscientos veintiséis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 44 | cuarenta y cuatro | cuarenta y cuatro | match | Exact match. |
| 390 | trescientos noventa | trescientos noventa | match | Exact match. |
| 39216 | treinta y nueve mil doscientos dieciséis | treinta y nueve mil doscientos dieciséis | match | Exact match. |
| 8760386 | ocho millones setecientos sesenta mil trescientos ochenta y seis | ocho millones sete­cientos sesenta mil trescientos ochenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 28697540 | veintiocho millones seiscientos noventa y siete mil quinientos cuarenta | veintiocho millones seis­cientos noventa y siete mil quinientos cuarenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 160169819542 | ciento sesenta mil ciento sesenta y nueve millones ochocientos diecinueve mil quinientos cuarenta y dos | ciento sesenta mil ciento sesenta y nueve millones ocho­cientos diecinueve mil quinientos cuarenta y dos | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 68 | sesenta y ocho | sesenta y ocho | match | Exact match. |
| 658 | seiscientos cincuenta y ocho | seiscientos cincuenta y ocho | match | Exact match. |
| 94572 | noventa y cuatro mil quinientos setenta y dos | noventa y cuatro mil quinientos setenta y dos | match | Exact match. |
| 1998206 | un millón novecientos noventa y ocho mil doscientos seis | un millón nove­cientos noventa y ocho mil doscientos seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 423018464 | cuatrocientos veintitrés millones dieciocho mil cuatrocientos sesenta y cuatro | cuatrocientos veintitrés millones dieciocho mil cuatrocientos sesenta y cuatro | match | Exact match. |
| 587787609106 | quinientos ochenta y siete mil setecientos ochenta y siete millones seiscientos nueve mil ciento seis | quinientos ochenta y siete mil sete­cientos ochenta y siete millones seis­cientos nueve mil ciento seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 32 | treinta y dos | treinta y dos | match | Exact match. |
| 174 | ciento setenta y cuatro | ciento setenta y cuatro | match | Exact match. |
| 37352 | treinta y siete mil trescientos cincuenta y dos | treinta y siete mil trescientos cincuenta y dos | match | Exact match. |
| 7057658 | siete millones cincuenta y siete mil seiscientos cincuenta y ocho | siete millones cincuenta y siete mil seiscientos cincuenta y ocho | match | Exact match. |
| 578749756 | quinientos setenta y ocho millones setecientos cuarenta y nueve mil setecientos cincuenta y seis | quinientos setenta y ocho millones sete­cientos cuarenta y nueve mil setecientos cincuenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 107932625870 | ciento siete mil novecientos treinta y dos millones seiscientos veinticinco mil ochocientos setenta | ciento siete mil nove­cientos treinta y dos millones seis­cientos veinticinco mil ochocientos setenta | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 274 | doscientos setenta y cuatro | doscientos setenta y cuatro | match | Exact match. |
| 97508 | noventa y siete mil quinientos ocho | noventa y siete mil quinientos ocho | match | Exact match. |
| 2126006 | dos millones ciento veintiséis mil seis | dos millones ciento veintiséis mil seis | match | Exact match. |
| 484543448 | cuatrocientos ochenta y cuatro millones quinientos cuarenta y tres mil cuatrocientos cuarenta y ocho | cuatrocientos ochenta y cuatro millones quinientos cuarenta y tres mil cuatrocientos cuarenta y ocho | match | Exact match. |
| 147518820554 | ciento cuarenta y siete mil quinientos dieciocho millones ochocientos veinte mil quinientos cincuenta y cuatro | ciento cuarenta y siete mil quinientos dieciocho millones ocho­cientos veinte mil quinientos cincuenta y cuatro | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |
| 92 | noventa y dos | noventa y dos | match | Exact match. |
| 77920 | setenta y siete mil novecientos veinte | setenta y siete mil novecientos veinte | match | Exact match. |
| 461874 | cuatrocientos sesenta y un mil ochocientos setenta y cuatro | cuatrocientos sesenta y un mil ochocientos setenta y cuatro | match | Exact match. |
| 88619956 | ochenta y ocho millones seiscientos diecinueve mil novecientos cincuenta y seis | ochenta y ocho millones seis­cientos diecinueve mil novecientos cincuenta y seis | mismatch | Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE). |

## pt: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/pt.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | zero | zero | match | Exact match. |
| 1 | um | um | match | Exact match. |
| 2 | dois | dois | match | Exact match. |
| 3 | três | três | match | Exact match. |
| 4 | quatro | quatro | match | Exact match. |
| 5 | cinco | cinco | match | Exact match. |
| 6 | seis | seis | match | Exact match. |
| 7 | sete | sete | match | Exact match. |
| 8 | oito | oito | match | Exact match. |
| 9 | nove | nove | match | Exact match. |
| 10 | dez | dez | match | Exact match. |
| 11 | onze | onze | match | Exact match. |
| 12 | doze | doze | match | Exact match. |
| 13 | treze | treze | match | Exact match. |
| 14 | catorze | catorze | match | Exact match. |
| 15 | quinze | quinze | match | Exact match. |
| 16 | dezesseis | dezesseis | match | Exact match. |
| 17 | dezessete | dezessete | match | Exact match. |
| 18 | dezoito | dezoito | match | Exact match. |
| 19 | dezenove | dezenove | match | Exact match. |
| 20 | vinte | vinte | match | Exact match. |
| 21 | vinte e um | vinte e um | match | Exact match. |
| 29 | vinte e nove | vinte e nove | match | Exact match. |
| 30 | trinta | trinta | match | Exact match. |
| 31 | trinta e um | trinta e um | match | Exact match. |
| 39 | trinta e nove | trinta e nove | match | Exact match. |
| 40 | quarenta | quarenta | match | Exact match. |
| 41 | quarenta e um | quarenta e um | match | Exact match. |
| 49 | quarenta e nove | quarenta e nove | match | Exact match. |
| 50 | cinquenta | cinquenta | match | Exact match. |
| 51 | cinquenta e um | cinquenta e um | match | Exact match. |
| 59 | cinquenta e nove | cinquenta e nove | match | Exact match. |
| 60 | sessenta | sessenta | match | Exact match. |
| 61 | sessenta e um | sessenta e um | match | Exact match. |
| 69 | sessenta e nove | sessenta e nove | match | Exact match. |
| 70 | setenta | setenta | match | Exact match. |
| 71 | setenta e um | setenta e um | match | Exact match. |
| 79 | setenta e nove | setenta e nove | match | Exact match. |
| 80 | oitenta | oitenta | match | Exact match. |
| 81 | oitenta e um | oitenta e um | match | Exact match. |
| 89 | oitenta e nove | oitenta e nove | match | Exact match. |
| 90 | noventa | noventa | match | Exact match. |
| 91 | noventa e um | noventa e um | match | Exact match. |
| 99 | noventa e nove | noventa e nove | match | Exact match. |
| 100 | cem | cem | match | Exact match. |
| 101 | cento e um | cento e um | match | Exact match. |
| 199 | cento e noventa e nove | cento e noventa e nove | match | Exact match. |
| 200 | duzentos | duzentos | match | Exact match. |
| 201 | duzentos e um | duzentos e um | match | Exact match. |
| 499 | quatrocentos e noventa e nove | quatrocentos e noventa e nove | match | Exact match. |
| 500 | quinhentos | quinhentos | match | Exact match. |
| 501 | quinhentos e um | quinhentos e um | match | Exact match. |
| 599 | quinhentos e noventa e nove | quinhentos e noventa e nove | match | Exact match. |
| 600 | seiscentos | seiscentos | match | Exact match. |
| 601 | seiscentos e um | seiscentos e um | match | Exact match. |
| 899 | oitocentos e noventa e nove | oitocentos e noventa e nove | match | Exact match. |
| 900 | novecentos | novecentos | match | Exact match. |
| 901 | novecentos e um | novecentos e um | match | Exact match. |
| 999 | novecentos e noventa e nove | novecentos e noventa e nove | match | Exact match. |
| 1000 | mil | mil | match | Exact match. |
| 1001 | mil e um | mil e um | match | Exact match. |
| 9999 | nove mil novecentos e noventa e nove | nove mil novecentos e noventa e nove | match | Exact match. |
| 10000 | dez mil | dez mil | match | Exact match. |
| 10001 | dez mil e um | dez mil e um | match | Exact match. |
| 19999 | dezenove mil novecentos e noventa e nove | dezenove mil novecentos e noventa e nove | match | Exact match. |
| 20000 | vinte mil | vinte mil | match | Exact match. |
| 20001 | vinte mil e um | vinte mil e um | match | Exact match. |
| 20999 | vinte mil novecentos e noventa e nove | vinte mil novecentos e noventa e nove | match | Exact match. |
| 21000 | vinte e um mil | vinte e um mil | match | Exact match. |
| 21001 | vinte e um mil e um | vinte e um mil e um | match | Exact match. |
| 79999 | setenta e nove mil novecentos e noventa e nove | setenta e nove mil novecentos e noventa e nove | match | Exact match. |
| 80000 | oitenta mil | oitenta mil | match | Exact match. |
| 80001 | oitenta mil e um | oitenta mil e um | match | Exact match. |
| 99999 | noventa e nove mil novecentos e noventa e nove | noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 100000 | cem mil | cem mil | match | Exact match. |
| 100001 | cem mil e um | cem mil e um | match | Exact match. |
| 199999 | cento e noventa e nove mil novecentos e noventa e nove | cento e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 200000 | duzentos mil | duzentos mil | match | Exact match. |
| 200001 | duzentos mil e um | duzentos mil e um | match | Exact match. |
| 999999 | novecentos e noventa e nove mil novecentos e noventa e nove | novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 1000000 | um milhão | um milhão | match | Exact match. |
| 1000001 | um milhão e um | um milhão e um | match | Exact match. |
| 9999999 | nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 10000000 | dez milhões | dez milhões | match | Exact match. |
| 10000001 | dez milhões e um | dez milhões e um | match | Exact match. |
| 99999999 | noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 100000000 | cem milhões | cem milhões | match | Exact match. |
| 100000001 | cem milhões e um | cem milhões e um | match | Exact match. |
| 999999999 | novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 1000000000 | um bilhão | um bilhão | match | Exact match. |
| 1000000001 | um bilhão e um | um bilhão e um | match | Exact match. |
| 9999999999 | nove bilhões novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | nove bilhões novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 10000000000 | dez bilhões | dez bilhões | match | Exact match. |
| 10000000001 | dez bilhões e um | dez bilhões e um | match | Exact match. |
| 99999999999 | noventa e nove bilhões novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | noventa e nove bilhões novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 100000000000 | cem bilhões | cem bilhões | match | Exact match. |
| 100000000001 | cem bilhões e um | cem bilhões e um | match | Exact match. |
| 999999999999 | novecentos e noventa e nove bilhões novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | novecentos e noventa e nove bilhões novecentos e noventa e nove milhões novecentos e noventa e nove mil novecentos e noventa e nove | match | Exact match. |
| 606 | seiscentos e seis | seiscentos e seis | match | Exact match. |
| 28968 | vinte e oito mil novecentos e sessenta e oito | vinte e oito mil novecentos e sessenta e oito | match | Exact match. |
| 9804474 | nove milhões oitocentos e quatro mil quatrocentos e setenta e quatro | nove milhões oitocentos e quatro mil quatrocentos e setenta e quatro | match | Exact match. |
| 192177532 | cento e noventa e dois milhões cento e setenta e sete mil quinhentos e trinta e dois | cento e noventa e dois milhões cento e setenta e sete mil quinhentos e trinta e dois | match | Exact match. |
| 551567238670 | quinhentos e cinquenta e um bilhões quinhentos e sessenta e sete milhões duzentos e trinta e oito mil seiscentos e setenta | quinhentos e cinquenta e um bilhões quinhentos e sessenta e sete milhões duzentos e trinta e oito mil seiscentos e setenta | match | Exact match. |
| 52 | cinquenta e dois | cinquenta e dois | match | Exact match. |
| 682 | seiscentos e oitenta e dois | seiscentos e oitenta e dois | match | Exact match. |
| 4804 | quatro mil oitocentos e quatro | quatro mil oitocentos e quatro | match | Exact match. |
| 1549430 | um milhão quinhentos e quarenta e nove mil quatrocentos e trinta | um milhão quinhentos e quarenta e nove mil quatrocentos e trinta | match | Exact match. |
| 966955032 | novecentos e sessenta e seis milhões novecentos e cinquenta e cinco mil e trinta e dois | novecentos e sessenta e seis milhões novecentos e cinquenta e cinco mil e trinta e dois | match | Exact match. |
| 339808290570 | trezentos e trinta e nove bilhões oitocentos e oito milhões duzentos e noventa mil quinhentos e setenta | trezentos e trinta e nove bilhões oitocentos e oito milhões duzentos e noventa mil quinhentos e setenta | match | Exact match. |
| 36 | trinta e seis | trinta e seis | match | Exact match. |
| 14624 | catorze mil seiscentos e vinte e quatro | catorze mil seiscentos e vinte e quatro | match | Exact match. |
| 999666 | novecentos e noventa e nove mil seiscentos e sessenta e seis | novecentos e noventa e nove mil seiscentos e sessenta e seis | match | Exact match. |
| 254351348 | duzentos e cinquenta e quatro milhões trezentos e cinquenta e um mil trezentos e quarenta e oito | duzentos e cinquenta e quatro milhões trezentos e cinquenta e um mil trezentos e quarenta e oito | match | Exact match. |
| 324638818630 | trezentos e vinte e quatro bilhões seiscentos e trinta e oito milhões oitocentos e dezoito mil seiscentos e trinta | trezentos e vinte e quatro bilhões seiscentos e trinta e oito milhões oitocentos e dezoito mil seiscentos e trinta | match | Exact match. |
| 24 | vinte e quatro | vinte e quatro | match | Exact match. |
| 994 | novecentos e noventa e quatro | novecentos e noventa e quatro | match | Exact match. |
| 29532 | vinte e nove mil quinhentos e trinta e dois | vinte e nove mil quinhentos e trinta e dois | match | Exact match. |
| 2427822 | dois milhões quatrocentos e vinte e sete mil oitocentos e vinte e dois | dois milhões quatrocentos e vinte e sete mil oitocentos e vinte e dois | match | Exact match. |
| 749611280 | setecentos e quarenta e nove milhões seiscentos e onze mil duzentos e oitenta | setecentos e quarenta e nove milhões seiscentos e onze mil duzentos e oitenta | match | Exact match. |
| 623046688962 | seiscentos e vinte e três bilhões quarenta e seis milhões seiscentos e oitenta e oito mil novecentos e sessenta e dois | seiscentos e vinte e três bilhões quarenta e seis milhões seiscentos e oitenta e oito mil novecentos e sessenta e dois | match | Exact match. |
| 64 | sessenta e quatro | sessenta e quatro | match | Exact match. |
| 10968 | dez mil novecentos e sessenta e oito | dez mil novecentos e sessenta e oito | match | Exact match. |
| 4884522 | quatro milhões oitocentos e oitenta e quatro mil quinhentos e vinte e dois | quatro milhões oitocentos e oitenta e quatro mil quinhentos e vinte e dois | match | Exact match. |
| 642683756 | seiscentos e quarenta e dois milhões seiscentos e oitenta e três mil setecentos e cinquenta e seis | seiscentos e quarenta e dois milhões seiscentos e oitenta e três mil setecentos e cinquenta e seis | match | Exact match. |
| 263643234686 | duzentos e sessenta e três bilhões seiscentos e quarenta e três milhões duzentos e trinta e quatro mil seiscentos e oitenta e seis | duzentos e sessenta e três bilhões seiscentos e quarenta e três milhões duzentos e trinta e quatro mil seiscentos e oitenta e seis | match | Exact match. |
| 482 | quatrocentos e oitenta e dois | quatrocentos e oitenta e dois | match | Exact match. |
| 26324 | vinte e seis mil trezentos e vinte e quatro | vinte e seis mil trezentos e vinte e quatro | match | Exact match. |
| 9416038 | nove milhões quatrocentos e dezesseis mil e trinta e oito | nove milhões quatrocentos e dezesseis mil e trinta e oito | match | Exact match. |
| 565402376 | quinhentos e sessenta e cinco milhões quatrocentos e dois mil trezentos e setenta e seis | quinhentos e sessenta e cinco milhões quatrocentos e dois mil trezentos e setenta e seis | match | Exact match. |
| 785078067066 | setecentos e oitenta e cinco bilhões setenta e oito milhões sessenta e sete mil e sessenta e seis | setecentos e oitenta e cinco bilhões setenta e oito milhões sessenta e sete mil e sessenta e seis | match | Exact match. |
| 798 | setecentos e noventa e oito | setecentos e noventa e oito | match | Exact match. |
| 42288 | quarenta e dois mil duzentos e oitenta e oito | quarenta e dois mil duzentos e oitenta e oito | match | Exact match. |
| 6326370 | seis milhões trezentos e vinte e seis mil trezentos e setenta | seis milhões trezentos e vinte e seis mil trezentos e setenta | match | Exact match. |
| 200002020 | duzentos milhões dois mil e vinte | duzentos milhões dois mil e vinte | match | Exact match. |
| 570149832374 | quinhentos e setenta bilhões cento e quarenta e nove milhões oitocentos e trinta e dois mil trezentos e setenta e quatro | quinhentos e setenta bilhões cento e quarenta e nove milhões oitocentos e trinta e dois mil trezentos e setenta e quatro | match | Exact match. |
| 48 | quarenta e oito | quarenta e oito | match | Exact match. |
| 730 | setecentos e trinta | setecentos e trinta | match | Exact match. |
| 27052 | vinte e sete mil e cinquenta e dois | vinte e sete mil e cinquenta e dois | match | Exact match. |
| 524446 | quinhentos e vinte e quatro mil quatrocentos e quarenta e seis | quinhentos e vinte e quatro mil quatrocentos e quarenta e seis | match | Exact match. |
| 943709184 | novecentos e quarenta e três milhões setecentos e nove mil cento e oitenta e quatro | novecentos e quarenta e três milhões setecentos e nove mil cento e oitenta e quatro | match | Exact match. |
| 87661261618 | oitenta e sete bilhões seiscentos e sessenta e um milhões duzentos e sessenta e um mil seiscentos e dezoito | oitenta e sete bilhões seiscentos e sessenta e um milhões duzentos e sessenta e um mil seiscentos e dezoito | match | Exact match. |
| 998 | novecentos e noventa e oito | novecentos e noventa e oito | match | Exact match. |
| 1672 | mil seiscentos e setenta e dois | mil seiscentos e setenta e dois | match | Exact match. |
| 9472410 | nove milhões quatrocentos e setenta e dois mil quatrocentos e dez | nove milhões quatrocentos e setenta e dois mil quatrocentos e dez | match | Exact match. |
| 192648540 | cento e noventa e dois milhões seiscentos e quarenta e oito mil quinhentos e quarenta | cento e noventa e dois milhões seiscentos e quarenta e oito mil quinhentos e quarenta | match | Exact match. |
| 921549914350 | novecentos e vinte e um bilhões quinhentos e quarenta e nove milhões novecentos e catorze mil trezentos e cinquenta | novecentos e vinte e um bilhões quinhentos e quarenta e nove milhões novecentos e catorze mil trezentos e cinquenta | match | Exact match. |
| 56 | cinquenta e seis | cinquenta e seis | match | Exact match. |
| 954 | novecentos e cinquenta e quatro | novecentos e cinquenta e quatro | match | Exact match. |
| 75300 | setenta e cinco mil e trezentos | setenta e cinco mil e trezentos | match | Exact match. |
| 2206550 | dois milhões duzentos e seis mil quinhentos e cinquenta | dois milhões duzentos e seis mil quinhentos e cinquenta | match | Exact match. |
| 52396536 | cinquenta e dois milhões trezentos e noventa e seis mil quinhentos e trinta e seis | cinquenta e dois milhões trezentos e noventa e seis mil quinhentos e trinta e seis | match | Exact match. |
| 579085519850 | quinhentos e setenta e nove bilhões oitenta e cinco milhões quinhentos e dezenove mil oitocentos e cinquenta | quinhentos e setenta e nove bilhões oitenta e cinco milhões quinhentos e dezenove mil oitocentos e cinquenta | match | Exact match. |
| 710 | setecentos e dez | setecentos e dez | match | Exact match. |
| 76032 | setenta e seis mil e trinta e dois | setenta e seis mil e trinta e dois | match | Exact match. |
| 6477394 | seis milhões quatrocentos e setenta e sete mil trezentos e noventa e quatro | seis milhões quatrocentos e setenta e sete mil trezentos e noventa e quatro | match | Exact match. |
| 655338452 | seiscentos e cinquenta e cinco milhões trezentos e trinta e oito mil quatrocentos e cinquenta e dois | seiscentos e cinquenta e cinco milhões trezentos e trinta e oito mil quatrocentos e cinquenta e dois | match | Exact match. |
| 376926392358 | trezentos e setenta e seis bilhões novecentos e vinte e seis milhões trezentos e noventa e dois mil trezentos e cinquenta e oito | trezentos e setenta e seis bilhões novecentos e vinte e seis milhões trezentos e noventa e dois mil trezentos e cinquenta e oito | match | Exact match. |
| 72 | setenta e dois | setenta e dois | match | Exact match. |
| 746 | setecentos e quarenta e seis | setecentos e quarenta e seis | match | Exact match. |
| 220 | duzentos e vinte | duzentos e vinte | match | Exact match. |
| 8373518 | oito milhões trezentos e setenta e três mil quinhentos e dezoito | oito milhões trezentos e setenta e três mil quinhentos e dezoito | match | Exact match. |
| 783839984 | setecentos e oitenta e três milhões oitocentos e trinta e nove mil novecentos e oitenta e quatro | setecentos e oitenta e três milhões oitocentos e trinta e nove mil novecentos e oitenta e quatro | match | Exact match. |
| 412484295074 | quatrocentos e doze bilhões quatrocentos e oitenta e quatro milhões duzentos e noventa e cinco mil e setenta e quatro | quatrocentos e doze bilhões quatrocentos e oitenta e quatro milhões duzentos e noventa e cinco mil e setenta e quatro | match | Exact match. |
| 622 | seiscentos e vinte e dois | seiscentos e vinte e dois | match | Exact match. |
| 30872 | trinta mil oitocentos e setenta e dois | trinta mil oitocentos e setenta e dois | match | Exact match. |
| 5769354 | cinco milhões setecentos e sessenta e nove mil trezentos e cinquenta e quatro | cinco milhões setecentos e sessenta e nove mil trezentos e cinquenta e quatro | match | Exact match. |
| 157618508 | cento e cinquenta e sete milhões seiscentos e dezoito mil quinhentos e oito | cento e cinquenta e sete milhões seiscentos e dezoito mil quinhentos e oito | match | Exact match. |
| 974320186462 | novecentos e setenta e quatro bilhões trezentos e vinte milhões cento e oitenta e seis mil quatrocentos e sessenta e dois | novecentos e setenta e quatro bilhões trezentos e vinte milhões cento e oitenta e seis mil quatrocentos e sessenta e dois | match | Exact match. |
| 626 | seiscentos e vinte e seis | seiscentos e vinte e seis | match | Exact match. |
| 42836 | quarenta e dois mil oitocentos e trinta e seis | quarenta e dois mil oitocentos e trinta e seis | match | Exact match. |
| 4750150 | quatro milhões setecentos e cinquenta mil cento e cinquenta | quatro milhões setecentos e cinquenta mil cento e cinquenta | match | Exact match. |
| 579496680 | quinhentos e setenta e nove milhões quatrocentos e noventa e seis mil seiscentos e oitenta | quinhentos e setenta e nove milhões quatrocentos e noventa e seis mil seiscentos e oitenta | match | Exact match. |
| 603873627226 | seiscentos e três bilhões oitocentos e setenta e três milhões seiscentos e vinte e sete mil duzentos e vinte e seis | seiscentos e três bilhões oitocentos e setenta e três milhões seiscentos e vinte e sete mil duzentos e vinte e seis | match | Exact match. |
| 44 | quarenta e quatro | quarenta e quatro | match | Exact match. |
| 390 | trezentos e noventa | trezentos e noventa | match | Exact match. |
| 39216 | trinta e nove mil duzentos e dezesseis | trinta e nove mil duzentos e dezesseis | match | Exact match. |
| 8760386 | oito milhões setecentos e sessenta mil trezentos e oitenta e seis | oito milhões setecentos e sessenta mil trezentos e oitenta e seis | match | Exact match. |
| 28697540 | vinte e oito milhões seiscentos e noventa e sete mil quinhentos e quarenta | vinte e oito milhões seiscentos e noventa e sete mil quinhentos e quarenta | match | Exact match. |
| 160169819542 | cento e sessenta bilhões cento e sessenta e nove milhões oitocentos e dezenove mil quinhentos e quarenta e dois | cento e sessenta bilhões cento e sessenta e nove milhões oitocentos e dezenove mil quinhentos e quarenta e dois | match | Exact match. |
| 68 | sessenta e oito | sessenta e oito | match | Exact match. |
| 658 | seiscentos e cinquenta e oito | seiscentos e cinquenta e oito | match | Exact match. |
| 94572 | noventa e quatro mil quinhentos e setenta e dois | noventa e quatro mil quinhentos e setenta e dois | match | Exact match. |
| 1998206 | um milhão novecentos e noventa e oito mil duzentos e seis | um milhão novecentos e noventa e oito mil duzentos e seis | match | Exact match. |
| 423018464 | quatrocentos e vinte e três milhões dezoito mil quatrocentos e sessenta e quatro | quatrocentos e vinte e três milhões dezoito mil quatrocentos e sessenta e quatro | match | Exact match. |
| 587787609106 | quinhentos e oitenta e sete bilhões setecentos e oitenta e sete milhões seiscentos e nove mil cento e seis | quinhentos e oitenta e sete bilhões setecentos e oitenta e sete milhões seiscentos e nove mil cento e seis | match | Exact match. |
| 32 | trinta e dois | trinta e dois | match | Exact match. |
| 174 | cento e setenta e quatro | cento e setenta e quatro | match | Exact match. |
| 37352 | trinta e sete mil trezentos e cinquenta e dois | trinta e sete mil trezentos e cinquenta e dois | match | Exact match. |
| 7057658 | sete milhões cinquenta e sete mil seiscentos e cinquenta e oito | sete milhões cinquenta e sete mil seiscentos e cinquenta e oito | match | Exact match. |
| 578749756 | quinhentos e setenta e oito milhões setecentos e quarenta e nove mil setecentos e cinquenta e seis | quinhentos e setenta e oito milhões setecentos e quarenta e nove mil setecentos e cinquenta e seis | match | Exact match. |
| 107932625870 | cento e sete bilhões novecentos e trinta e dois milhões seiscentos e vinte e cinco mil oitocentos e setenta | cento e sete bilhões novecentos e trinta e dois milhões seiscentos e vinte e cinco mil oitocentos e setenta | match | Exact match. |
| 274 | duzentos e setenta e quatro | duzentos e setenta e quatro | match | Exact match. |
| 97508 | noventa e sete mil quinhentos e oito | noventa e sete mil quinhentos e oito | match | Exact match. |
| 2126006 | dois milhões cento e vinte e seis mil e seis | dois milhões cento e vinte e seis mil e seis | match | Exact match. |
| 484543448 | quatrocentos e oitenta e quatro milhões quinhentos e quarenta e três mil quatrocentos e quarenta e oito | quatrocentos e oitenta e quatro milhões quinhentos e quarenta e três mil quatrocentos e quarenta e oito | match | Exact match. |
| 147518820554 | cento e quarenta e sete bilhões quinhentos e dezoito milhões oitocentos e vinte mil quinhentos e cinquenta e quatro | cento e quarenta e sete bilhões quinhentos e dezoito milhões oitocentos e vinte mil quinhentos e cinquenta e quatro | match | Exact match. |
| 92 | noventa e dois | noventa e dois | match | Exact match. |
| 77920 | setenta e sete mil novecentos e vinte | setenta e sete mil novecentos e vinte | match | Exact match. |
| 461874 | quatrocentos e sessenta e um mil oitocentos e setenta e quatro | quatrocentos e sessenta e um mil oitocentos e setenta e quatro | match | Exact match. |
| 88619956 | oitenta e oito milhões seiscentos e dezenove mil novecentos e cinquenta e seis | oitenta e oito milhões seiscentos e dezenove mil novecentos e cinquenta e seis | match | Exact match. |

## bn: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/bn.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | শূন্য | শূন্য | match | Exact match. |
| 1 | এক | এক | match | Exact match. |
| 2 | দুই | দুই | match | Exact match. |
| 3 | তিন | তিন | match | Exact match. |
| 4 | চার | চার | match | Exact match. |
| 5 | পাঁচ | পাঁচ | match | Exact match. |
| 6 | ছয় | ছয় | match | Exact match. |
| 7 | সাত | সাত | match | Exact match. |
| 8 | আট | আট | match | Exact match. |
| 9 | নয় | নয় | match | Exact match. |
| 10 | দশ | দশ | match | Exact match. |
| 11 | এগারো | এগারো | match | Exact match. |
| 12 | বারো | বারো | match | Exact match. |
| 13 | তেরো | তেরো | match | Exact match. |
| 14 | চৌদ্দ | চৌদ্দ | match | Exact match. |
| 15 | পনেরো | পনেরো | match | Exact match. |
| 16 | ষোলো | ষোলো | match | Exact match. |
| 17 | সতেরো | সতেরো | match | Exact match. |
| 18 | আঠারো | আঠারো | match | Exact match. |
| 19 | উনিশ | উনিশ | match | Exact match. |
| 20 | কুড়ি | কুড়ি | match | Exact match. |
| 21 | একুশ | একুশ | match | Exact match. |
| 29 | উনত্রিশ | উনত্রিশ | match | Exact match. |
| 30 | ত্রিশ | ত্রিশ | match | Exact match. |
| 31 | একত্রিশ | একত্রিশ | match | Exact match. |
| 39 | উনচল্লিশ | উনচল্লিশ | match | Exact match. |
| 40 | চল্লিশ | চল্লিশ | match | Exact match. |
| 41 | একচল্লিশ | একচল্লিশ | match | Exact match. |
| 49 | উনপঞ্চাশ | উনপঞ্চাশ | match | Exact match. |
| 50 | পঞ্চাশ | পঞ্চাশ | match | Exact match. |
| 51 | একান্ন | একান্ন | match | Exact match. |
| 59 | উনষাট | উনষাট | match | Exact match. |
| 60 | ষাট | ষাট | match | Exact match. |
| 61 | একষট্টি | একষট্টি | match | Exact match. |
| 69 | উনসত্তর | উনসত্তর | match | Exact match. |
| 70 | সত্তর | সত্তর | match | Exact match. |
| 71 | একাত্তর | একাত্তর | match | Exact match. |
| 79 | উনআশি | উনআশি | match | Exact match. |
| 80 | আশি | আশি | match | Exact match. |
| 81 | একাশি | একাশি | match | Exact match. |
| 89 | উননব্বই | উননব্বই | match | Exact match. |
| 90 | নব্বই | নব্বই | match | Exact match. |
| 91 | একানব্বই | একানব্বই | match | Exact match. |
| 99 | নিরানব্বই | নিরানব্বই | match | Exact match. |
| 100 | একশো | একশো | match | Exact match. |
| 101 | একশো এক | একশো এক | match | Exact match. |
| 199 | একশো নিরানব্বই | একশো নিরানব্বই | match | Exact match. |
| 200 | দুইশো | দুইশো | match | Exact match. |
| 201 | দুইশো এক | দুইশো এক | match | Exact match. |
| 499 | চারশো নিরানব্বই | চারশো নিরানব্বই | match | Exact match. |
| 500 | পাঁচশো | পাঁচশো | match | Exact match. |
| 501 | পাঁচশো এক | পাঁচশো এক | match | Exact match. |
| 599 | পাঁচশো নিরানব্বই | পাঁচশো নিরানব্বই | match | Exact match. |
| 600 | ছয়শো | ছয়শো | match | Exact match. |
| 601 | ছয়শো এক | ছয়শো এক | match | Exact match. |
| 899 | আটশো নিরানব্বই | আটশো নিরানব্বই | match | Exact match. |
| 900 | নয়শো | নয়শো | match | Exact match. |
| 901 | নয়শো এক | নয়শো এক | match | Exact match. |
| 999 | নয়শো নিরানব্বই | নয়শো নিরানব্বই | match | Exact match. |
| 1000 | এক হাজার | এক হাজার | match | Exact match. |
| 1001 | এক হাজার এক | এক হাজার এক | match | Exact match. |
| 9999 | নয় হাজার নয়শো নিরানব্বই | নয় হাজার নয়শো নিরানব্বই | match | Exact match. |
| 10000 | দশ হাজার | দশ হাজার | match | Exact match. |
| 10001 | দশ হাজার এক | দশ হাজার এক | match | Exact match. |
| 19999 | উনিশ হাজার নয়শো নিরানব্বই | উনিশ হাজার নয়শো নিরানব্বই | match | Exact match. |
| 20000 | কুড়ি হাজার | কুড়ি হাজার | match | Exact match. |
| 20001 | কুড়ি হাজার এক | কুড়ি হাজার এক | match | Exact match. |
| 20999 | কুড়ি হাজার নয়শো নিরানব্বই | কুড়ি হাজার নয়শো নিরানব্বই | match | Exact match. |
| 21000 | একুশ হাজার | একুশ হাজার | match | Exact match. |
| 21001 | একুশ হাজার এক | একুশ হাজার এক | match | Exact match. |
| 79999 | উনআশি হাজার নয়শো নিরানব্বই | উনআশি হাজার নয়শো নিরানব্বই | match | Exact match. |
| 80000 | আশি হাজার | আশি হাজার | match | Exact match. |
| 80001 | আশি হাজার এক | আশি হাজার এক | match | Exact match. |
| 99999 | নিরানব্বই হাজার নয়শো নিরানব্বই | নিরানব্বই হাজার নয়শো নিরানব্বই | match | Exact match. |
| 100000 | এক লাখ | এক লাখ | match | Exact match. |
| 100001 | এক লাখ এক | এক লাখ এক | match | Exact match. |
| 199999 | এক লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | এক লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | match | Exact match. |
| 200000 | দুই লাখ | দুই লাখ | match | Exact match. |
| 200001 | দুই লাখ এক | দুই লাখ এক | match | Exact match. |
| 999999 | নয় লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নয় লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | match | Exact match. |
| 1000000 | দশ লাখ | দশ লাখ | match | Exact match. |
| 1000001 | দশ লাখ এক | দশ লাখ এক | match | Exact match. |
| 9999999 | নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | match | Exact match. |
| 10000000 | এক কোটি | এক কোটি | match | Exact match. |
| 10000001 | এক কোটি এক | এক কোটি এক | match | Exact match. |
| 99999999 | নয় কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নয় কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | match | Exact match. |
| 100000000 | দশ কোটি | দশ কোটি | match | Exact match. |
| 100000001 | দশ কোটি এক | দশ কোটি এক | match | Exact match. |
| 999999999 | নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | match | Exact match. |
| 1000000000 | একশো কোটি | এক আরব | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 1000000001 | একশো কোটি এক | এক আরব এক | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 9999999999 | নয়শো নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নয় আরব নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 10000000000 | এক হাজার কোটি | দশ আরব | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 10000000001 | এক হাজার কোটি এক | দশ আরব এক | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 99999999999 | নয় হাজার নয়শো নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নিরানব্বই আরব নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 100000000000 | দশ হাজার কোটি | এক খরব | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 100000000001 | দশ হাজার কোটি এক | এক খরব এক | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 999999999999 | নিরানব্বই হাজার নয়শো নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | নয় খরব নিরানব্বই আরব নিরানব্বই কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শো নিরানব্বই | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 606 | ছয়শো ছয় | ছয়শো ছয় | match | Exact match. |
| 28968 | আঠাশ হাজার নয়শো আটষট্টি | আঠাশ হাজার নয়শো আটষট্টি | match | Exact match. |
| 9804474 | আটানব্বই লাখ চার হাজার চারশো চুয়াত্তর | আটানব্বই লাখ চার হাজার চারশো চুয়াত্তর | match | Exact match. |
| 192177532 | উনিশ কোটি একুশ লাখ সাতাত্তর হাজার পাঁচশো বত্রিশ | উনিশ কোটি একুশ লাখ সাতাত্তর হাজার পাঁচশো বত্রিশ | match | Exact match. |
| 551567238670 | পঞ্চান্ন হাজার একশো ছাপান্ন কোটি বাহাত্তর লাখ আটত্রিশ হাজার ছয়শো সত্তর | পাঁচ খরব একান্ন আরব ছাপান্ন কোটি বাহাত্তর লাখ আটত্রিশ হাজার ছয়শো সত্তর | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 52 | বায়ান্ন | বায়ান্ন | match | Exact match. |
| 682 | ছয়শো বিরাশি | ছয়শো বিরাশি | match | Exact match. |
| 4804 | চার হাজার আটশো চার | চার হাজার আটশো চার | match | Exact match. |
| 1549430 | পনেরো লাখ উনপঞ্চাশ হাজার চারশো ত্রিশ | পনেরো লাখ উনপঞ্চাশ হাজার চারশো ত্রিশ | match | Exact match. |
| 966955032 | ছিয়ানব্বই কোটি উনসত্তর লাখ পঞ্চান্ন হাজার বত্রিশ | ছিয়ানব্বই কোটি উনসত্তর লাখ পঞ্চান্ন হাজার বত্রিশ | match | Exact match. |
| 339808290570 | তেত্রিশ হাজার নয়শো আশি কোটি বিরাশি লাখ নব্বই হাজার পাঁচশো সত্তর | তিন খরব উনচল্লিশ আরব আশি কোটি বিরাশি লাখ নব্বই হাজার পাঁচশো সত্তর | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 36 | ছত্রিশ | ছত্রিশ | match | Exact match. |
| 14624 | চৌদ্দ হাজার ছয়শো চব্বিশ | চৌদ্দ হাজার ছয়শো চব্বিশ | match | Exact match. |
| 999666 | নয় লাখ নিরানব্বই হাজার ছয়শো ছেষট্টি | নয় লাখ নিরানব্বই হাজার ছয়শো ছেষট্টি | match | Exact match. |
| 254351348 | পঁচিশ কোটি তেতাল্লিশ লাখ একান্ন হাজার তিনশো আটচল্লিশ | পঁচিশ কোটি তেতাল্লিশ লাখ একান্ন হাজার তিনশো আটচল্লিশ | match | Exact match. |
| 324638818630 | বত্রিশ হাজার চারশো তেষট্টি কোটি অষ্টআশি লাখ আঠারো হাজার ছয়শো ত্রিশ | তিন খরব চব্বিশ আরব তেষট্টি কোটি অষ্টআশি লাখ আঠারো হাজার ছয়শো ত্রিশ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 24 | চব্বিশ | চব্বিশ | match | Exact match. |
| 994 | নয়শো চুরানব্বই | নয়শো চুরানব্বই | match | Exact match. |
| 29532 | উনত্রিশ হাজার পাঁচশো বত্রিশ | উনত্রিশ হাজার পাঁচশো বত্রিশ | match | Exact match. |
| 2427822 | চব্বিশ লাখ সাতাশ হাজার আটশো বাইশ | চব্বিশ লাখ সাতাশ হাজার আটশো বাইশ | match | Exact match. |
| 749611280 | চুয়াত্তর কোটি ছিয়ানব্বই লাখ এগারো হাজার দুইশো আশি | চুয়াত্তর কোটি ছিয়ানব্বই লাখ এগারো হাজার দুইশো আশি | match | Exact match. |
| 623046688962 | বাষট্টি হাজার তিনশো চার কোটি ছেষট্টি লাখ অষ্টআশি হাজার নয়শো বাষট্টি | ছয় খরব তেইশ আরব চার কোটি ছেষট্টি লাখ অষ্টআশি হাজার নয়শো বাষট্টি | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 64 | চৌষট্টি | চৌষট্টি | match | Exact match. |
| 10968 | দশ হাজার নয়শো আটষট্টি | দশ হাজার নয়শো আটষট্টি | match | Exact match. |
| 4884522 | আটচল্লিশ লাখ চুরাশি হাজার পাঁচশো বাইশ | আটচল্লিশ লাখ চুরাশি হাজার পাঁচশো বাইশ | match | Exact match. |
| 642683756 | চৌষট্টি কোটি ছাব্বিশ লাখ তিরাশি হাজার সাতশো ছাপান্ন | চৌষট্টি কোটি ছাব্বিশ লাখ তিরাশি হাজার সাতশো ছাপান্ন | match | Exact match. |
| 263643234686 | ছাব্বিশ হাজার তিনশো চৌষট্টি কোটি বত্রিশ লাখ চৌত্রিশ হাজার ছয়শো ছিয়াশি | দুই খরব তেষট্টি আরব চৌষট্টি কোটি বত্রিশ লাখ চৌত্রিশ হাজার ছয়শো ছিয়াশি | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 482 | চারশো বিরাশি | চারশো বিরাশি | match | Exact match. |
| 26324 | ছাব্বিশ হাজার তিনশো চব্বিশ | ছাব্বিশ হাজার তিনশো চব্বিশ | match | Exact match. |
| 9416038 | চুরানব্বই লাখ ষোলো হাজার আটত্রিশ | চুরানব্বই লাখ ষোলো হাজার আটত্রিশ | match | Exact match. |
| 565402376 | ছাপান্ন কোটি চুয়ান্ন লাখ দুই হাজার তিনশো ছিয়াত্তর | ছাপান্ন কোটি চুয়ান্ন লাখ দুই হাজার তিনশো ছিয়াত্তর | match | Exact match. |
| 785078067066 | আটাত্তর হাজার পাঁচশো সাত কোটি আশি লাখ সাতষট্টি হাজার ছেষট্টি | সাত খরব পঁচাশি আরব সাত কোটি আশি লাখ সাতষট্টি হাজার ছেষট্টি | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 798 | সাতশো আটানব্বই | সাতশো আটানব্বই | match | Exact match. |
| 42288 | বিয়াল্লিশ হাজার দুইশো অষ্টআশি | বিয়াল্লিশ হাজার দুইশো অষ্টআশি | match | Exact match. |
| 6326370 | তেষট্টি লাখ ছাব্বিশ হাজার তিনশো সত্তর | তেষট্টি লাখ ছাব্বিশ হাজার তিনশো সত্তর | match | Exact match. |
| 200002020 | কুড়ি কোটি দুই হাজার কুড়ি | কুড়ি কোটি দুই হাজার কুড়ি | match | Exact match. |
| 570149832374 | সাতান্ন হাজার চৌদ্দ কোটি আটানব্বই লাখ বত্রিশ হাজার তিনশো চুয়াত্তর | পাঁচ খরব সত্তর আরব চৌদ্দ কোটি আটানব্বই লাখ বত্রিশ হাজার তিনশো চুয়াত্তর | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 48 | আটচল্লিশ | আটচল্লিশ | match | Exact match. |
| 730 | সাতশো ত্রিশ | সাতশো ত্রিশ | match | Exact match. |
| 27052 | সাতাশ হাজার বায়ান্ন | সাতাশ হাজার বায়ান্ন | match | Exact match. |
| 524446 | পাঁচ লাখ চব্বিশ হাজার চারশো ছেচল্লিশ | পাঁচ লাখ চব্বিশ হাজার চারশো ছেচল্লিশ | match | Exact match. |
| 943709184 | চুরানব্বই কোটি সাঁইত্রিশ লাখ নয় হাজার একশো চুরাশি | চুরানব্বই কোটি সাঁইত্রিশ লাখ নয় হাজার একশো চুরাশি | match | Exact match. |
| 87661261618 | আট হাজার সাতশো ছেষট্টি কোটি বারো লাখ একষট্টি হাজার ছয়শো আঠারো | সাতাশি আরব ছেষট্টি কোটি বারো লাখ একষট্টি হাজার ছয়শো আঠারো | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 998 | নয়শো আটানব্বই | নয়শো আটানব্বই | match | Exact match. |
| 1672 | এক হাজার ছয়শো বাহাত্তর | এক হাজার ছয়শো বাহাত্তর | match | Exact match. |
| 9472410 | চুরানব্বই লাখ বাহাত্তর হাজার চারশো দশ | চুরানব্বই লাখ বাহাত্তর হাজার চারশো দশ | match | Exact match. |
| 192648540 | উনিশ কোটি ছাব্বিশ লাখ আটচল্লিশ হাজার পাঁচশো চল্লিশ | উনিশ কোটি ছাব্বিশ লাখ আটচল্লিশ হাজার পাঁচশো চল্লিশ | match | Exact match. |
| 921549914350 | বিরানব্বই হাজার একশো চুয়ান্ন কোটি নিরানব্বই লাখ চৌদ্দ হাজার তিনশো পঞ্চাশ | নয় খরব একুশ আরব চুয়ান্ন কোটি নিরানব্বই লাখ চৌদ্দ হাজার তিনশো পঞ্চাশ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 56 | ছাপান্ন | ছাপান্ন | match | Exact match. |
| 954 | নয়শো চুয়ান্ন | নয়শো চুয়ান্ন | match | Exact match. |
| 75300 | পঁচাত্তর হাজার তিনশো | পঁচাত্তর হাজার তিনশো | match | Exact match. |
| 2206550 | বাইশ লাখ ছয় হাজার পাঁচশো পঞ্চাশ | বাইশ লাখ ছয় হাজার পাঁচশো পঞ্চাশ | match | Exact match. |
| 52396536 | পাঁচ কোটি তেইশ লাখ ছিয়ানব্বই হাজার পাঁচশো ছত্রিশ | পাঁচ কোটি তেইশ লাখ ছিয়ানব্বই হাজার পাঁচশো ছত্রিশ | match | Exact match. |
| 579085519850 | সাতান্ন হাজার নয়শো আট কোটি পঞ্চান্ন লাখ উনিশ হাজার আটশো পঞ্চাশ | পাঁচ খরব উনআশি আরব আট কোটি পঞ্চান্ন লাখ উনিশ হাজার আটশো পঞ্চাশ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 710 | সাতশো দশ | সাতশো দশ | match | Exact match. |
| 76032 | ছিয়াত্তর হাজার বত্রিশ | ছিয়াত্তর হাজার বত্রিশ | match | Exact match. |
| 6477394 | চৌষট্টি লাখ সাতাত্তর হাজার তিনশো চুরানব্বই | চৌষট্টি লাখ সাতাত্তর হাজার তিনশো চুরানব্বই | match | Exact match. |
| 655338452 | পঁয়ষট্টি কোটি তিপান্ন লাখ আটত্রিশ হাজার চারশো বায়ান্ন | পঁয়ষট্টি কোটি তিপান্ন লাখ আটত্রিশ হাজার চারশো বায়ান্ন | match | Exact match. |
| 376926392358 | সাঁইত্রিশ হাজার ছয়শো বিরানব্বই কোটি তেষট্টি লাখ বিরানব্বই হাজার তিনশো আটান্ন | তিন খরব ছিয়াত্তর আরব বিরানব্বই কোটি তেষট্টি লাখ বিরানব্বই হাজার তিনশো আটান্ন | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 72 | বাহাত্তর | বাহাত্তর | match | Exact match. |
| 746 | সাতশো ছেচল্লিশ | সাতশো ছেচল্লিশ | match | Exact match. |
| 220 | দুইশো কুড়ি | দুইশো কুড়ি | match | Exact match. |
| 8373518 | তিরাশি লাখ তিয়াত্তর হাজার পাঁচশো আঠারো | তিরাশি লাখ তিয়াত্তর হাজার পাঁচশো আঠারো | match | Exact match. |
| 783839984 | আটাত্তর কোটি আটত্রিশ লাখ উনচল্লিশ হাজার নয়শো চুরাশি | আটাত্তর কোটি আটত্রিশ লাখ উনচল্লিশ হাজার নয়শো চুরাশি | match | Exact match. |
| 412484295074 | একচল্লিশ হাজার দুইশো আটচল্লিশ কোটি বিয়াল্লিশ লাখ পঁচানব্বই হাজার চুয়াত্তর | চার খরব বারো আরব আটচল্লিশ কোটি বিয়াল্লিশ লাখ পঁচানব্বই হাজার চুয়াত্তর | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 622 | ছয়শো বাইশ | ছয়শো বাইশ | match | Exact match. |
| 30872 | ত্রিশ হাজার আটশো বাহাত্তর | ত্রিশ হাজার আটশো বাহাত্তর | match | Exact match. |
| 5769354 | সাতান্ন লাখ উনসত্তর হাজার তিনশো চুয়ান্ন | সাতান্ন লাখ উনসত্তর হাজার তিনশো চুয়ান্ন | match | Exact match. |
| 157618508 | পনেরো কোটি ছিয়াত্তর লাখ আঠারো হাজার পাঁচশো আট | পনেরো কোটি ছিয়াত্তর লাখ আঠারো হাজার পাঁচশো আট | match | Exact match. |
| 974320186462 | সাতানব্বই হাজার চারশো বত্রিশ কোটি এক লাখ ছিয়াশি হাজার চারশো বাষট্টি | নয় খরব চুয়াত্তর আরব বত্রিশ কোটি এক লাখ ছিয়াশি হাজার চারশো বাষট্টি | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 626 | ছয়শো ছাব্বিশ | ছয়শো ছাব্বিশ | match | Exact match. |
| 42836 | বিয়াল্লিশ হাজার আটশো ছত্রিশ | বিয়াল্লিশ হাজার আটশো ছত্রিশ | match | Exact match. |
| 4750150 | সাতচল্লিশ লাখ পঞ্চাশ হাজার একশো পঞ্চাশ | সাতচল্লিশ লাখ পঞ্চাশ হাজার একশো পঞ্চাশ | match | Exact match. |
| 579496680 | সাতান্ন কোটি চুরানব্বই লাখ ছিয়ানব্বই হাজার ছয়শো আশি | সাতান্ন কোটি চুরানব্বই লাখ ছিয়ানব্বই হাজার ছয়শো আশি | match | Exact match. |
| 603873627226 | ষাট হাজার তিনশো সাতাশি কোটি ছত্রিশ লাখ সাতাশ হাজার দুইশো ছাব্বিশ | ছয় খরব তিন আরব সাতাশি কোটি ছত্রিশ লাখ সাতাশ হাজার দুইশো ছাব্বিশ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 44 | চুয়াল্লিশ | চুয়াল্লিশ | match | Exact match. |
| 390 | তিনশো নব্বই | তিনশো নব্বই | match | Exact match. |
| 39216 | উনচল্লিশ হাজার দুইশো ষোলো | উনচল্লিশ হাজার দুইশো ষোলো | match | Exact match. |
| 8760386 | সাতাশি লাখ ষাট হাজার তিনশো ছিয়াশি | সাতাশি লাখ ষাট হাজার তিনশো ছিয়াশি | match | Exact match. |
| 28697540 | দুই কোটি ছিয়াশি লাখ সাতানব্বই হাজার পাঁচশো চল্লিশ | দুই কোটি ছিয়াশি লাখ সাতানব্বই হাজার পাঁচশো চল্লিশ | match | Exact match. |
| 160169819542 | ষোলো হাজার ষোলো কোটি আটানব্বই লাখ উনিশ হাজার পাঁচশো বিয়াল্লিশ | এক খরব ষাট আরব ষোলো কোটি আটানব্বই লাখ উনিশ হাজার পাঁচশো বিয়াল্লিশ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 68 | আটষট্টি | আটষট্টি | match | Exact match. |
| 658 | ছয়শো আটান্ন | ছয়শো আটান্ন | match | Exact match. |
| 94572 | চুরানব্বই হাজার পাঁচশো বাহাত্তর | চুরানব্বই হাজার পাঁচশো বাহাত্তর | match | Exact match. |
| 1998206 | উনিশ লাখ আটানব্বই হাজার দুইশো ছয় | উনিশ লাখ আটানব্বই হাজার দুইশো ছয় | match | Exact match. |
| 423018464 | বিয়াল্লিশ কোটি ত্রিশ লাখ আঠারো হাজার চারশো চৌষট্টি | বিয়াল্লিশ কোটি ত্রিশ লাখ আঠারো হাজার চারশো চৌষট্টি | match | Exact match. |
| 587787609106 | আটান্ন হাজার সাতশো আটাত্তর কোটি ছিয়াত্তর লাখ নয় হাজার একশো ছয় | পাঁচ খরব সাতাশি আরব আটাত্তর কোটি ছিয়াত্তর লাখ নয় হাজার একশো ছয় | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 32 | বত্রিশ | বত্রিশ | match | Exact match. |
| 174 | একশো চুয়াত্তর | একশো চুয়াত্তর | match | Exact match. |
| 37352 | সাঁইত্রিশ হাজার তিনশো বায়ান্ন | সাঁইত্রিশ হাজার তিনশো বায়ান্ন | match | Exact match. |
| 7057658 | সত্তর লাখ সাতান্ন হাজার ছয়শো আটান্ন | সত্তর লাখ সাতান্ন হাজার ছয়শো আটান্ন | match | Exact match. |
| 578749756 | সাতান্ন কোটি সাতাশি লাখ উনপঞ্চাশ হাজার সাতশো ছাপান্ন | সাতান্ন কোটি সাতাশি লাখ উনপঞ্চাশ হাজার সাতশো ছাপান্ন | match | Exact match. |
| 107932625870 | দশ হাজার সাতশো তিরানব্বই কোটি ছাব্বিশ লাখ পঁচিশ হাজার আটশো সত্তর | এক খরব সাত আরব তিরানব্বই কোটি ছাব্বিশ লাখ পঁচিশ হাজার আটশো সত্তর | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 274 | দুইশো চুয়াত্তর | দুইশো চুয়াত্তর | match | Exact match. |
| 97508 | সাতানব্বই হাজার পাঁচশো আট | সাতানব্বই হাজার পাঁচশো আট | match | Exact match. |
| 2126006 | একুশ লাখ ছাব্বিশ হাজার ছয় | একুশ লাখ ছাব্বিশ হাজার ছয় | match | Exact match. |
| 484543448 | আটচল্লিশ কোটি পঁয়তাল্লিশ লাখ তেতাল্লিশ হাজার চারশো আটচল্লিশ | আটচল্লিশ কোটি পঁয়তাল্লিশ লাখ তেতাল্লিশ হাজার চারশো আটচল্লিশ | match | Exact match. |
| 147518820554 | চৌদ্দ হাজার সাতশো একান্ন কোটি অষ্টআশি লাখ কুড়ি হাজার পাঁচশো চুয়ান্ন | এক খরব সাতচল্লিশ আরব একান্ন কোটি অষ্টআশি লাখ কুড়ি হাজার পাঁচশো চুয়ান্ন | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (bn.notes.md). |
| 92 | বিরানব্বই | বিরানব্বই | match | Exact match. |
| 77920 | সাতাত্তর হাজার নয়শো কুড়ি | সাতাত্তর হাজার নয়শো কুড়ি | match | Exact match. |
| 461874 | চার লাখ একষট্টি হাজার আটশো চুয়াত্তর | চার লাখ একষট্টি হাজার আটশো চুয়াত্তর | match | Exact match. |
| 88619956 | আট কোটি ছিয়াশি লাখ উনিশ হাজার নয়শো ছাপান্ন | আট কোটি ছিয়াশি লাখ উনিশ হাজার নয়শো ছাপান্ন | match | Exact match. |

## id: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/id.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | nol | nol | match | Exact match. |
| 1 | satu | satu | match | Exact match. |
| 2 | dua | dua | match | Exact match. |
| 3 | tiga | tiga | match | Exact match. |
| 4 | empat | empat | match | Exact match. |
| 5 | lima | lima | match | Exact match. |
| 6 | enam | enam | match | Exact match. |
| 7 | tujuh | tujuh | match | Exact match. |
| 8 | delapan | delapan | match | Exact match. |
| 9 | sembilan | sembilan | match | Exact match. |
| 10 | sepuluh | sepuluh | match | Exact match. |
| 11 | sebelas | sebelas | match | Exact match. |
| 12 | dua belas | dua belas | match | Exact match. |
| 13 | tiga belas | tiga belas | match | Exact match. |
| 14 | empat belas | empat belas | match | Exact match. |
| 15 | lima belas | lima belas | match | Exact match. |
| 16 | enam belas | enam belas | match | Exact match. |
| 17 | tujuh belas | tujuh belas | match | Exact match. |
| 18 | delapan belas | delapan belas | match | Exact match. |
| 19 | sembilan belas | sembilan belas | match | Exact match. |
| 20 | dua puluh | dua puluh | match | Exact match. |
| 21 | dua puluh satu | dua puluh satu | match | Exact match. |
| 29 | dua puluh sembilan | dua puluh sembilan | match | Exact match. |
| 30 | tiga puluh | tiga puluh | match | Exact match. |
| 31 | tiga puluh satu | tiga puluh satu | match | Exact match. |
| 39 | tiga puluh sembilan | tiga puluh sembilan | match | Exact match. |
| 40 | empat puluh | empat puluh | match | Exact match. |
| 41 | empat puluh satu | empat puluh satu | match | Exact match. |
| 49 | empat puluh sembilan | empat puluh sembilan | match | Exact match. |
| 50 | lima puluh | lima puluh | match | Exact match. |
| 51 | lima puluh satu | lima puluh satu | match | Exact match. |
| 59 | lima puluh sembilan | lima puluh sembilan | match | Exact match. |
| 60 | enam puluh | enam puluh | match | Exact match. |
| 61 | enam puluh satu | enam puluh satu | match | Exact match. |
| 69 | enam puluh sembilan | enam puluh sembilan | match | Exact match. |
| 70 | tujuh puluh | tujuh puluh | match | Exact match. |
| 71 | tujuh puluh satu | tujuh puluh satu | match | Exact match. |
| 79 | tujuh puluh sembilan | tujuh puluh sembilan | match | Exact match. |
| 80 | delapan puluh | delapan puluh | match | Exact match. |
| 81 | delapan puluh satu | delapan puluh satu | match | Exact match. |
| 89 | delapan puluh sembilan | delapan puluh sembilan | match | Exact match. |
| 90 | sembilan puluh | sembilan puluh | match | Exact match. |
| 91 | sembilan puluh satu | sembilan puluh satu | match | Exact match. |
| 99 | sembilan puluh sembilan | sembilan puluh sembilan | match | Exact match. |
| 100 | seratus | seratus | match | Exact match. |
| 101 | seratus satu | seratus satu | match | Exact match. |
| 199 | seratus sembilan puluh sembilan | seratus sembilan puluh sembilan | match | Exact match. |
| 200 | dua ratus | dua ratus | match | Exact match. |
| 201 | dua ratus satu | dua ratus satu | match | Exact match. |
| 499 | empat ratus sembilan puluh sembilan | empat ratus sembilan puluh sembilan | match | Exact match. |
| 500 | lima ratus | lima ratus | match | Exact match. |
| 501 | lima ratus satu | lima ratus satu | match | Exact match. |
| 599 | lima ratus sembilan puluh sembilan | lima ratus sembilan puluh sembilan | match | Exact match. |
| 600 | enam ratus | enam ratus | match | Exact match. |
| 601 | enam ratus satu | enam ratus satu | match | Exact match. |
| 899 | delapan ratus sembilan puluh sembilan | delapan ratus sembilan puluh sembilan | match | Exact match. |
| 900 | sembilan ratus | sembilan ratus | match | Exact match. |
| 901 | sembilan ratus satu | sembilan ratus satu | match | Exact match. |
| 999 | sembilan ratus sembilan puluh sembilan | sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 1000 | seribu | seribu | match | Exact match. |
| 1001 | seribu satu | seribu satu | match | Exact match. |
| 9999 | sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 10000 | sepuluh ribu | sepuluh ribu | match | Exact match. |
| 10001 | sepuluh ribu satu | sepuluh ribu satu | match | Exact match. |
| 19999 | sembilan belas ribu sembilan ratus sembilan puluh sembilan | sembilan belas ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 20000 | dua puluh ribu | dua puluh ribu | match | Exact match. |
| 20001 | dua puluh ribu satu | dua puluh ribu satu | match | Exact match. |
| 20999 | dua puluh ribu sembilan ratus sembilan puluh sembilan | dua puluh ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 21000 | dua puluh satu ribu | dua puluh satu ribu | match | Exact match. |
| 21001 | dua puluh satu ribu satu | dua puluh satu ribu satu | match | Exact match. |
| 79999 | tujuh puluh sembilan ribu sembilan ratus sembilan puluh sembilan | tujuh puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 80000 | delapan puluh ribu | delapan puluh ribu | match | Exact match. |
| 80001 | delapan puluh ribu satu | delapan puluh ribu satu | match | Exact match. |
| 99999 | sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 100000 | seratus ribu | seratus ribu | match | Exact match. |
| 100001 | seratus ribu satu | seratus ribu satu | match | Exact match. |
| 199999 | seratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | seratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 200000 | dua ratus ribu | dua ratus ribu | match | Exact match. |
| 200001 | dua ratus ribu satu | dua ratus ribu satu | match | Exact match. |
| 999999 | sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 1000000 | satu juta | satu juta | match | Exact match. |
| 1000001 | satu juta satu | satu juta satu | match | Exact match. |
| 9999999 | sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 10000000 | sepuluh juta | sepuluh juta | match | Exact match. |
| 10000001 | sepuluh juta satu | sepuluh juta satu | match | Exact match. |
| 99999999 | sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 100000000 | seratus juta | seratus juta | match | Exact match. |
| 100000001 | seratus juta satu | seratus juta satu | match | Exact match. |
| 999999999 | sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 1000000000 | satu miliar | satu miliar | match | Exact match. |
| 1000000001 | satu miliar satu | satu miliar satu | match | Exact match. |
| 9999999999 | sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 10000000000 | sepuluh miliar | sepuluh miliar | match | Exact match. |
| 10000000001 | sepuluh miliar satu | sepuluh miliar satu | match | Exact match. |
| 99999999999 | sembilan puluh sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan puluh sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 100000000000 | seratus miliar | seratus miliar | match | Exact match. |
| 100000000001 | seratus miliar satu | seratus miliar satu | match | Exact match. |
| 999999999999 | sembilan ratus sembilan puluh sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | sembilan ratus sembilan puluh sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan | match | Exact match. |
| 606 | enam ratus enam | enam ratus enam | match | Exact match. |
| 28968 | dua puluh delapan ribu sembilan ratus enam puluh delapan | dua puluh delapan ribu sembilan ratus enam puluh delapan | match | Exact match. |
| 9804474 | sembilan juta delapan ratus empat ribu empat ratus tujuh puluh empat | sembilan juta delapan ratus empat ribu empat ratus tujuh puluh empat | match | Exact match. |
| 192177532 | seratus sembilan puluh dua juta seratus tujuh puluh tujuh ribu lima ratus tiga puluh dua | seratus sembilan puluh dua juta seratus tujuh puluh tujuh ribu lima ratus tiga puluh dua | match | Exact match. |
| 551567238670 | lima ratus lima puluh satu miliar lima ratus enam puluh tujuh juta dua ratus tiga puluh delapan ribu enam ratus tujuh puluh | lima ratus lima puluh satu miliar lima ratus enam puluh tujuh juta dua ratus tiga puluh delapan ribu enam ratus tujuh puluh | match | Exact match. |
| 52 | lima puluh dua | lima puluh dua | match | Exact match. |
| 682 | enam ratus delapan puluh dua | enam ratus delapan puluh dua | match | Exact match. |
| 4804 | empat ribu delapan ratus empat | empat ribu delapan ratus empat | match | Exact match. |
| 1549430 | satu juta lima ratus empat puluh sembilan ribu empat ratus tiga puluh | satu juta lima ratus empat puluh sembilan ribu empat ratus tiga puluh | match | Exact match. |
| 966955032 | sembilan ratus enam puluh enam juta sembilan ratus lima puluh lima ribu tiga puluh dua | sembilan ratus enam puluh enam juta sembilan ratus lima puluh lima ribu tiga puluh dua | match | Exact match. |
| 339808290570 | tiga ratus tiga puluh sembilan miliar delapan ratus delapan juta dua ratus sembilan puluh ribu lima ratus tujuh puluh | tiga ratus tiga puluh sembilan miliar delapan ratus delapan juta dua ratus sembilan puluh ribu lima ratus tujuh puluh | match | Exact match. |
| 36 | tiga puluh enam | tiga puluh enam | match | Exact match. |
| 14624 | empat belas ribu enam ratus dua puluh empat | empat belas ribu enam ratus dua puluh empat | match | Exact match. |
| 999666 | sembilan ratus sembilan puluh sembilan ribu enam ratus enam puluh enam | sembilan ratus sembilan puluh sembilan ribu enam ratus enam puluh enam | match | Exact match. |
| 254351348 | dua ratus lima puluh empat juta tiga ratus lima puluh satu ribu tiga ratus empat puluh delapan | dua ratus lima puluh empat juta tiga ratus lima puluh satu ribu tiga ratus empat puluh delapan | match | Exact match. |
| 324638818630 | tiga ratus dua puluh empat miliar enam ratus tiga puluh delapan juta delapan ratus delapan belas ribu enam ratus tiga puluh | tiga ratus dua puluh empat miliar enam ratus tiga puluh delapan juta delapan ratus delapan belas ribu enam ratus tiga puluh | match | Exact match. |
| 24 | dua puluh empat | dua puluh empat | match | Exact match. |
| 994 | sembilan ratus sembilan puluh empat | sembilan ratus sembilan puluh empat | match | Exact match. |
| 29532 | dua puluh sembilan ribu lima ratus tiga puluh dua | dua puluh sembilan ribu lima ratus tiga puluh dua | match | Exact match. |
| 2427822 | dua juta empat ratus dua puluh tujuh ribu delapan ratus dua puluh dua | dua juta empat ratus dua puluh tujuh ribu delapan ratus dua puluh dua | match | Exact match. |
| 749611280 | tujuh ratus empat puluh sembilan juta enam ratus sebelas ribu dua ratus delapan puluh | tujuh ratus empat puluh sembilan juta enam ratus sebelas ribu dua ratus delapan puluh | match | Exact match. |
| 623046688962 | enam ratus dua puluh tiga miliar empat puluh enam juta enam ratus delapan puluh delapan ribu sembilan ratus enam puluh dua | enam ratus dua puluh tiga miliar empat puluh enam juta enam ratus delapan puluh delapan ribu sembilan ratus enam puluh dua | match | Exact match. |
| 64 | enam puluh empat | enam puluh empat | match | Exact match. |
| 10968 | sepuluh ribu sembilan ratus enam puluh delapan | sepuluh ribu sembilan ratus enam puluh delapan | match | Exact match. |
| 4884522 | empat juta delapan ratus delapan puluh empat ribu lima ratus dua puluh dua | empat juta delapan ratus delapan puluh empat ribu lima ratus dua puluh dua | match | Exact match. |
| 642683756 | enam ratus empat puluh dua juta enam ratus delapan puluh tiga ribu tujuh ratus lima puluh enam | enam ratus empat puluh dua juta enam ratus delapan puluh tiga ribu tujuh ratus lima puluh enam | match | Exact match. |
| 263643234686 | dua ratus enam puluh tiga miliar enam ratus empat puluh tiga juta dua ratus tiga puluh empat ribu enam ratus delapan puluh enam | dua ratus enam puluh tiga miliar enam ratus empat puluh tiga juta dua ratus tiga puluh empat ribu enam ratus delapan puluh enam | match | Exact match. |
| 482 | empat ratus delapan puluh dua | empat ratus delapan puluh dua | match | Exact match. |
| 26324 | dua puluh enam ribu tiga ratus dua puluh empat | dua puluh enam ribu tiga ratus dua puluh empat | match | Exact match. |
| 9416038 | sembilan juta empat ratus enam belas ribu tiga puluh delapan | sembilan juta empat ratus enam belas ribu tiga puluh delapan | match | Exact match. |
| 565402376 | lima ratus enam puluh lima juta empat ratus dua ribu tiga ratus tujuh puluh enam | lima ratus enam puluh lima juta empat ratus dua ribu tiga ratus tujuh puluh enam | match | Exact match. |
| 785078067066 | tujuh ratus delapan puluh lima miliar tujuh puluh delapan juta enam puluh tujuh ribu enam puluh enam | tujuh ratus delapan puluh lima miliar tujuh puluh delapan juta enam puluh tujuh ribu enam puluh enam | match | Exact match. |
| 798 | tujuh ratus sembilan puluh delapan | tujuh ratus sembilan puluh delapan | match | Exact match. |
| 42288 | empat puluh dua ribu dua ratus delapan puluh delapan | empat puluh dua ribu dua ratus delapan puluh delapan | match | Exact match. |
| 6326370 | enam juta tiga ratus dua puluh enam ribu tiga ratus tujuh puluh | enam juta tiga ratus dua puluh enam ribu tiga ratus tujuh puluh | match | Exact match. |
| 200002020 | dua ratus juta dua ribu dua puluh | dua ratus juta dua ribu dua puluh | match | Exact match. |
| 570149832374 | lima ratus tujuh puluh miliar seratus empat puluh sembilan juta delapan ratus tiga puluh dua ribu tiga ratus tujuh puluh empat | lima ratus tujuh puluh miliar seratus empat puluh sembilan juta delapan ratus tiga puluh dua ribu tiga ratus tujuh puluh empat | match | Exact match. |
| 48 | empat puluh delapan | empat puluh delapan | match | Exact match. |
| 730 | tujuh ratus tiga puluh | tujuh ratus tiga puluh | match | Exact match. |
| 27052 | dua puluh tujuh ribu lima puluh dua | dua puluh tujuh ribu lima puluh dua | match | Exact match. |
| 524446 | lima ratus dua puluh empat ribu empat ratus empat puluh enam | lima ratus dua puluh empat ribu empat ratus empat puluh enam | match | Exact match. |
| 943709184 | sembilan ratus empat puluh tiga juta tujuh ratus sembilan ribu seratus delapan puluh empat | sembilan ratus empat puluh tiga juta tujuh ratus sembilan ribu seratus delapan puluh empat | match | Exact match. |
| 87661261618 | delapan puluh tujuh miliar enam ratus enam puluh satu juta dua ratus enam puluh satu ribu enam ratus delapan belas | delapan puluh tujuh miliar enam ratus enam puluh satu juta dua ratus enam puluh satu ribu enam ratus delapan belas | match | Exact match. |
| 998 | sembilan ratus sembilan puluh delapan | sembilan ratus sembilan puluh delapan | match | Exact match. |
| 1672 | seribu enam ratus tujuh puluh dua | seribu enam ratus tujuh puluh dua | match | Exact match. |
| 9472410 | sembilan juta empat ratus tujuh puluh dua ribu empat ratus sepuluh | sembilan juta empat ratus tujuh puluh dua ribu empat ratus sepuluh | match | Exact match. |
| 192648540 | seratus sembilan puluh dua juta enam ratus empat puluh delapan ribu lima ratus empat puluh | seratus sembilan puluh dua juta enam ratus empat puluh delapan ribu lima ratus empat puluh | match | Exact match. |
| 921549914350 | sembilan ratus dua puluh satu miliar lima ratus empat puluh sembilan juta sembilan ratus empat belas ribu tiga ratus lima puluh | sembilan ratus dua puluh satu miliar lima ratus empat puluh sembilan juta sembilan ratus empat belas ribu tiga ratus lima puluh | match | Exact match. |
| 56 | lima puluh enam | lima puluh enam | match | Exact match. |
| 954 | sembilan ratus lima puluh empat | sembilan ratus lima puluh empat | match | Exact match. |
| 75300 | tujuh puluh lima ribu tiga ratus | tujuh puluh lima ribu tiga ratus | match | Exact match. |
| 2206550 | dua juta dua ratus enam ribu lima ratus lima puluh | dua juta dua ratus enam ribu lima ratus lima puluh | match | Exact match. |
| 52396536 | lima puluh dua juta tiga ratus sembilan puluh enam ribu lima ratus tiga puluh enam | lima puluh dua juta tiga ratus sembilan puluh enam ribu lima ratus tiga puluh enam | match | Exact match. |
| 579085519850 | lima ratus tujuh puluh sembilan miliar delapan puluh lima juta lima ratus sembilan belas ribu delapan ratus lima puluh | lima ratus tujuh puluh sembilan miliar delapan puluh lima juta lima ratus sembilan belas ribu delapan ratus lima puluh | match | Exact match. |
| 710 | tujuh ratus sepuluh | tujuh ratus sepuluh | match | Exact match. |
| 76032 | tujuh puluh enam ribu tiga puluh dua | tujuh puluh enam ribu tiga puluh dua | match | Exact match. |
| 6477394 | enam juta empat ratus tujuh puluh tujuh ribu tiga ratus sembilan puluh empat | enam juta empat ratus tujuh puluh tujuh ribu tiga ratus sembilan puluh empat | match | Exact match. |
| 655338452 | enam ratus lima puluh lima juta tiga ratus tiga puluh delapan ribu empat ratus lima puluh dua | enam ratus lima puluh lima juta tiga ratus tiga puluh delapan ribu empat ratus lima puluh dua | match | Exact match. |
| 376926392358 | tiga ratus tujuh puluh enam miliar sembilan ratus dua puluh enam juta tiga ratus sembilan puluh dua ribu tiga ratus lima puluh delapan | tiga ratus tujuh puluh enam miliar sembilan ratus dua puluh enam juta tiga ratus sembilan puluh dua ribu tiga ratus lima puluh delapan | match | Exact match. |
| 72 | tujuh puluh dua | tujuh puluh dua | match | Exact match. |
| 746 | tujuh ratus empat puluh enam | tujuh ratus empat puluh enam | match | Exact match. |
| 220 | dua ratus dua puluh | dua ratus dua puluh | match | Exact match. |
| 8373518 | delapan juta tiga ratus tujuh puluh tiga ribu lima ratus delapan belas | delapan juta tiga ratus tujuh puluh tiga ribu lima ratus delapan belas | match | Exact match. |
| 783839984 | tujuh ratus delapan puluh tiga juta delapan ratus tiga puluh sembilan ribu sembilan ratus delapan puluh empat | tujuh ratus delapan puluh tiga juta delapan ratus tiga puluh sembilan ribu sembilan ratus delapan puluh empat | match | Exact match. |
| 412484295074 | empat ratus dua belas miliar empat ratus delapan puluh empat juta dua ratus sembilan puluh lima ribu tujuh puluh empat | empat ratus dua belas miliar empat ratus delapan puluh empat juta dua ratus sembilan puluh lima ribu tujuh puluh empat | match | Exact match. |
| 622 | enam ratus dua puluh dua | enam ratus dua puluh dua | match | Exact match. |
| 30872 | tiga puluh ribu delapan ratus tujuh puluh dua | tiga puluh ribu delapan ratus tujuh puluh dua | match | Exact match. |
| 5769354 | lima juta tujuh ratus enam puluh sembilan ribu tiga ratus lima puluh empat | lima juta tujuh ratus enam puluh sembilan ribu tiga ratus lima puluh empat | match | Exact match. |
| 157618508 | seratus lima puluh tujuh juta enam ratus delapan belas ribu lima ratus delapan | seratus lima puluh tujuh juta enam ratus delapan belas ribu lima ratus delapan | match | Exact match. |
| 974320186462 | sembilan ratus tujuh puluh empat miliar tiga ratus dua puluh juta seratus delapan puluh enam ribu empat ratus enam puluh dua | sembilan ratus tujuh puluh empat miliar tiga ratus dua puluh juta seratus delapan puluh enam ribu empat ratus enam puluh dua | match | Exact match. |
| 626 | enam ratus dua puluh enam | enam ratus dua puluh enam | match | Exact match. |
| 42836 | empat puluh dua ribu delapan ratus tiga puluh enam | empat puluh dua ribu delapan ratus tiga puluh enam | match | Exact match. |
| 4750150 | empat juta tujuh ratus lima puluh ribu seratus lima puluh | empat juta tujuh ratus lima puluh ribu seratus lima puluh | match | Exact match. |
| 579496680 | lima ratus tujuh puluh sembilan juta empat ratus sembilan puluh enam ribu enam ratus delapan puluh | lima ratus tujuh puluh sembilan juta empat ratus sembilan puluh enam ribu enam ratus delapan puluh | match | Exact match. |
| 603873627226 | enam ratus tiga miliar delapan ratus tujuh puluh tiga juta enam ratus dua puluh tujuh ribu dua ratus dua puluh enam | enam ratus tiga miliar delapan ratus tujuh puluh tiga juta enam ratus dua puluh tujuh ribu dua ratus dua puluh enam | match | Exact match. |
| 44 | empat puluh empat | empat puluh empat | match | Exact match. |
| 390 | tiga ratus sembilan puluh | tiga ratus sembilan puluh | match | Exact match. |
| 39216 | tiga puluh sembilan ribu dua ratus enam belas | tiga puluh sembilan ribu dua ratus enam belas | match | Exact match. |
| 8760386 | delapan juta tujuh ratus enam puluh ribu tiga ratus delapan puluh enam | delapan juta tujuh ratus enam puluh ribu tiga ratus delapan puluh enam | match | Exact match. |
| 28697540 | dua puluh delapan juta enam ratus sembilan puluh tujuh ribu lima ratus empat puluh | dua puluh delapan juta enam ratus sembilan puluh tujuh ribu lima ratus empat puluh | match | Exact match. |
| 160169819542 | seratus enam puluh miliar seratus enam puluh sembilan juta delapan ratus sembilan belas ribu lima ratus empat puluh dua | seratus enam puluh miliar seratus enam puluh sembilan juta delapan ratus sembilan belas ribu lima ratus empat puluh dua | match | Exact match. |
| 68 | enam puluh delapan | enam puluh delapan | match | Exact match. |
| 658 | enam ratus lima puluh delapan | enam ratus lima puluh delapan | match | Exact match. |
| 94572 | sembilan puluh empat ribu lima ratus tujuh puluh dua | sembilan puluh empat ribu lima ratus tujuh puluh dua | match | Exact match. |
| 1998206 | satu juta sembilan ratus sembilan puluh delapan ribu dua ratus enam | satu juta sembilan ratus sembilan puluh delapan ribu dua ratus enam | match | Exact match. |
| 423018464 | empat ratus dua puluh tiga juta delapan belas ribu empat ratus enam puluh empat | empat ratus dua puluh tiga juta delapan belas ribu empat ratus enam puluh empat | match | Exact match. |
| 587787609106 | lima ratus delapan puluh tujuh miliar tujuh ratus delapan puluh tujuh juta enam ratus sembilan ribu seratus enam | lima ratus delapan puluh tujuh miliar tujuh ratus delapan puluh tujuh juta enam ratus sembilan ribu seratus enam | match | Exact match. |
| 32 | tiga puluh dua | tiga puluh dua | match | Exact match. |
| 174 | seratus tujuh puluh empat | seratus tujuh puluh empat | match | Exact match. |
| 37352 | tiga puluh tujuh ribu tiga ratus lima puluh dua | tiga puluh tujuh ribu tiga ratus lima puluh dua | match | Exact match. |
| 7057658 | tujuh juta lima puluh tujuh ribu enam ratus lima puluh delapan | tujuh juta lima puluh tujuh ribu enam ratus lima puluh delapan | match | Exact match. |
| 578749756 | lima ratus tujuh puluh delapan juta tujuh ratus empat puluh sembilan ribu tujuh ratus lima puluh enam | lima ratus tujuh puluh delapan juta tujuh ratus empat puluh sembilan ribu tujuh ratus lima puluh enam | match | Exact match. |
| 107932625870 | seratus tujuh miliar sembilan ratus tiga puluh dua juta enam ratus dua puluh lima ribu delapan ratus tujuh puluh | seratus tujuh miliar sembilan ratus tiga puluh dua juta enam ratus dua puluh lima ribu delapan ratus tujuh puluh | match | Exact match. |
| 274 | dua ratus tujuh puluh empat | dua ratus tujuh puluh empat | match | Exact match. |
| 97508 | sembilan puluh tujuh ribu lima ratus delapan | sembilan puluh tujuh ribu lima ratus delapan | match | Exact match. |
| 2126006 | dua juta seratus dua puluh enam ribu enam | dua juta seratus dua puluh enam ribu enam | match | Exact match. |
| 484543448 | empat ratus delapan puluh empat juta lima ratus empat puluh tiga ribu empat ratus empat puluh delapan | empat ratus delapan puluh empat juta lima ratus empat puluh tiga ribu empat ratus empat puluh delapan | match | Exact match. |
| 147518820554 | seratus empat puluh tujuh miliar lima ratus delapan belas juta delapan ratus dua puluh ribu lima ratus lima puluh empat | seratus empat puluh tujuh miliar lima ratus delapan belas juta delapan ratus dua puluh ribu lima ratus lima puluh empat | match | Exact match. |
| 92 | sembilan puluh dua | sembilan puluh dua | match | Exact match. |
| 77920 | tujuh puluh tujuh ribu sembilan ratus dua puluh | tujuh puluh tujuh ribu sembilan ratus dua puluh | match | Exact match. |
| 461874 | empat ratus enam puluh satu ribu delapan ratus tujuh puluh empat | empat ratus enam puluh satu ribu delapan ratus tujuh puluh empat | match | Exact match. |
| 88619956 | delapan puluh delapan juta enam ratus sembilan belas ribu sembilan ratus lima puluh enam | delapan puluh delapan juta enam ratus sembilan belas ribu sembilan ratus lima puluh enam | match | Exact match. |

## am: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/am.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | ባዶ | ባዶ | match | Exact match. |
| 1 | አንድ | አንድ | match | Exact match. |
| 2 | ሁለት | ሁለት | match | Exact match. |
| 3 | ሦስት | ሦስት | match | Exact match. |
| 4 | አራት | አራት | match | Exact match. |
| 5 | አምስት | አምስት | match | Exact match. |
| 6 | ስድስት | ስድስት | match | Exact match. |
| 7 | ሰባት | ሰባት | match | Exact match. |
| 8 | ስምንት | ስምንት | match | Exact match. |
| 9 | ዘጠኝ | ዘጠኝ | match | Exact match. |
| 10 | አስር | አስር | match | Exact match. |
| 11 | አስራ አንድ | አስር አንድ | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 12 | አስራ ሁለት | አስር ሁለት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 13 | አስራ ሦስት | አስር ሦስት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 14 | አስራ አራት | አስር አራት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 15 | አስራ አምስት | አስር አምስት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 16 | አስራ ስድስት | አስር ስድስት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 17 | አስራ ሰባት | አስር ሰባት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 18 | አስራ ስምንት | አስር ስምንት | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 19 | አስራ ዘጠኝ | አስር ዘጠኝ | mismatch | Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 20 | ሃያ | ሁለት አስር | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 21 | ሃያ አንድ | ሁለት አስር አንድ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 29 | ሃያ ዘጠኝ | ሁለት አስር ዘጠኝ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 30 | ሰላሳ | ሦስት አስር | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 31 | ሰላሳ አንድ | ሦስት አስር አንድ | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 39 | ሰላሳ ዘጠኝ | ሦስት አስር ዘጠኝ | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 40 | አርባ | አራት አስር | mismatch | Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 41 | አርባ አንድ | አራት አስር አንድ | mismatch | Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 49 | አርባ ዘጠኝ | አራት አስር ዘጠኝ | mismatch | Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 50 | ሃምሳ | አምስት አስር | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 51 | ሃምሳ አንድ | አምስት አስር አንድ | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 59 | ሃምሳ ዘጠኝ | አምስት አስር ዘጠኝ | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 60 | ስልሳ | ስድስት አስር | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 61 | ስልሳ አንድ | ስድስት አስር አንድ | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 69 | ስልሳ ዘጠኝ | ስድስት አስር ዘጠኝ | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 70 | ሰባ | ሰባት አስር | mismatch | Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 71 | ሰባ አንድ | ሰባት አስር አንድ | mismatch | Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 79 | ሰባ ዘጠኝ | ሰባት አስር ዘጠኝ | mismatch | Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 80 | ሰማንያ | ስምንት አስር | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 81 | ሰማንያ አንድ | ስምንት አስር አንድ | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 89 | ሰማንያ ዘጠኝ | ስምንት አስር ዘጠኝ | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 90 | ዘጠና | ዘጠኝ አስር | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 91 | ዘጠና አንድ | ዘጠኝ አስር አንድ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 99 | ዘጠና ዘጠኝ | ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 100 | መቶ | መቶ | match | Exact match. |
| 101 | መቶ አንድ | መቶ አንድ | match | Exact match. |
| 199 | መቶ ዘጠና ዘጠኝ | መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 200 | ሁለት መቶ | ሁለት መቶ | match | Exact match. |
| 201 | ሁለት መቶ አንድ | ሁለት መቶ አንድ | match | Exact match. |
| 499 | አራት መቶ ዘጠና ዘጠኝ | አራት መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 500 | አምስት መቶ | አምስት መቶ | match | Exact match. |
| 501 | አምስት መቶ አንድ | አምስት መቶ አንድ | match | Exact match. |
| 599 | አምስት መቶ ዘጠና ዘጠኝ | አምስት መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 600 | ስድስት መቶ | ስድስት መቶ | match | Exact match. |
| 601 | ስድስት መቶ አንድ | ስድስት መቶ አንድ | match | Exact match. |
| 899 | ስምንት መቶ ዘጠና ዘጠኝ | ስምንት መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 900 | ዘጠኝ መቶ | ዘጠኝ መቶ | match | Exact match. |
| 901 | ዘጠኝ መቶ አንድ | ዘጠኝ መቶ አንድ | match | Exact match. |
| 999 | ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 1000 | አንድ ሺህ | ሺ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Explicit አንድ before ሺህ; ICU omits one (am.notes.md, Appleyard/Isenberg). |
| 1001 | አንድ ሺህ አንድ | ሺ አንድ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Explicit አንድ before ሺህ; ICU omits one (am.notes.md, Appleyard/Isenberg). |
| 9999 | ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 10000 | አስር ሺህ | አስር ሺ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 10001 | አስር ሺህ አንድ | አስር ሺ አንድ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 19999 | አስራ ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 20000 | ሃያ ሺህ | ሁለት አስር ሺ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 20001 | ሃያ ሺህ አንድ | ሁለት አስር ሺ አንድ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 20999 | ሃያ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ሁለት አስር ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 21000 | ሃያ አንድ ሺህ | ሁለት አስር አንድ ሺ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 21001 | ሃያ አንድ ሺህ አንድ | ሁለት አስር አንድ ሺ አንድ | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 79999 | ሰባ ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ሰባት አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 80000 | ሰማንያ ሺህ | ስምንት አስር ሺ | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 80001 | ሰማንያ ሺህ አንድ | ስምንት አስር ሺ አንድ | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 99999 | ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 100000 | መቶ ሺህ | መቶ ሺ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 100001 | መቶ ሺህ አንድ | መቶ ሺ አንድ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 199999 | መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 200000 | ሁለት መቶ ሺህ | ሁለት መቶ ሺ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 200001 | ሁለት መቶ ሺህ አንድ | ሁለት መቶ ሺ አንድ | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 999999 | ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 1000000 | አንድ ሚሊዮን | ሚሊዮን | mismatch | Explicit አንድ before ሚሊዮን; ICU omits one (am.notes.md, Appleyard/Isenberg). |
| 1000001 | አንድ ሚሊዮን አንድ | ሚሊዮን አንድ | mismatch | Explicit አንድ before ሚሊዮን; ICU omits one (am.notes.md, Appleyard/Isenberg). |
| 9999999 | ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 10000000 | አስር ሚሊዮን | አስር ሚሊዮን | match | Exact match. |
| 10000001 | አስር ሚሊዮን አንድ | አስር ሚሊዮን አንድ | match | Exact match. |
| 99999999 | ዘጠና ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ አስር ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 100000000 | መቶ ሚሊዮን | መቶ ሚሊዮን | match | Exact match. |
| 100000001 | መቶ ሚሊዮን አንድ | መቶ ሚሊዮን አንድ | match | Exact match. |
| 999999999 | ዘጠኝ መቶ ዘጠና ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 1000000000 | አንድ ቢሊዮን | አንድ ቢሊዮን | match | Exact match. |
| 1000000001 | አንድ ቢሊዮን አንድ | አንድ ቢሊዮን አንድ | match | Exact match. |
| 9999999999 | ዘጠኝ ቢሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ ቢሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 10000000000 | አስር ቢሊዮን | አስር ቢሊዮን | match | Exact match. |
| 10000000001 | አስር ቢሊዮን አንድ | አስር ቢሊዮን አንድ | match | Exact match. |
| 99999999999 | ዘጠና ዘጠኝ ቢሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ አስር ዘጠኝ ቢሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 100000000000 | መቶ ቢሊዮን | መቶ ቢሊዮን | match | Exact match. |
| 100000000001 | መቶ ቢሊዮን አንድ | መቶ ቢሊዮን አንድ | match | Exact match. |
| 999999999999 | ዘጠኝ መቶ ዘጠና ዘጠኝ ቢሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ዘጠኝ መቶ ዘጠና ዘጠኝ | ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ቢሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 606 | ስድስት መቶ ስድስት | ስድስት መቶ ስድስት | match | Exact match. |
| 28968 | ሃያ ስምንት ሺህ ዘጠኝ መቶ ስልሳ ስምንት | ሁለት አስር ስምንት ሺ ዘጠኝ መቶ ስድስት አስር ስምንት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 9804474 | ዘጠኝ ሚሊዮን ስምንት መቶ አራት ሺህ አራት መቶ ሰባ አራት | ዘጠኝ ሚሊዮን ስምንት መቶ አራት ሺ አራት መቶ ሰባት አስር አራት | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 192177532 | መቶ ዘጠና ሁለት ሚሊዮን መቶ ሰባ ሰባት ሺህ አምስት መቶ ሰላሳ ሁለት | መቶ ዘጠኝ አስር ሁለት ሚሊዮን መቶ ሰባት አስር ሰባት ሺ አምስት መቶ ሦስት አስር ሁለት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 551567238670 | አምስት መቶ ሃምሳ አንድ ቢሊዮን አምስት መቶ ስልሳ ሰባት ሚሊዮን ሁለት መቶ ሰላሳ ስምንት ሺህ ስድስት መቶ ሰባ | አምስት መቶ አምስት አስር አንድ ቢሊዮን አምስት መቶ ስድስት አስር ሰባት ሚሊዮን ሁለት መቶ ሦስት አስር ስምንት ሺ ስድስት መቶ ሰባት አስር | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Lexical ስልሳ replaces ICU ስድስት አስር; Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 52 | ሃምሳ ሁለት | አምስት አስር ሁለት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 682 | ስድስት መቶ ሰማንያ ሁለት | ስድስት መቶ ስምንት አስር ሁለት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 4804 | አራት ሺህ ስምንት መቶ አራት | አራት ሺ ስምንት መቶ አራት | mismatch | Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 1549430 | አንድ ሚሊዮን አምስት መቶ አርባ ዘጠኝ ሺህ አራት መቶ ሰላሳ | ሚሊዮን አምስት መቶ አራት አስር ዘጠኝ ሺ አራት መቶ ሦስት አስር | mismatch | Explicit አንድ before ሚሊዮን; ICU omits one; Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 966955032 | ዘጠኝ መቶ ስልሳ ስድስት ሚሊዮን ዘጠኝ መቶ ሃምሳ አምስት ሺህ ሰላሳ ሁለት | ዘጠኝ መቶ ስድስት አስር ስድስት ሚሊዮን ዘጠኝ መቶ አምስት አስር አምስት ሺ ሦስት አስር ሁለት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Lexical ሃምሳ replaces ICU አምስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 339808290570 | ሦስት መቶ ሰላሳ ዘጠኝ ቢሊዮን ስምንት መቶ ስምንት ሚሊዮን ሁለት መቶ ዘጠና ሺህ አምስት መቶ ሰባ | ሦስት መቶ ሦስት አስር ዘጠኝ ቢሊዮን ስምንት መቶ ስምንት ሚሊዮን ሁለት መቶ ዘጠኝ አስር ሺ አምስት መቶ ሰባት አስር | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 36 | ሰላሳ ስድስት | ሦስት አስር ስድስት | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 14624 | አስራ አራት ሺህ ስድስት መቶ ሃያ አራት | አስር አራት ሺ ስድስት መቶ ሁለት አስር አራት | mismatch | Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 999666 | ዘጠኝ መቶ ዘጠና ዘጠኝ ሺህ ስድስት መቶ ስልሳ ስድስት | ዘጠኝ መቶ ዘጠኝ አስር ዘጠኝ ሺ ስድስት መቶ ስድስት አስር ስድስት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 254351348 | ሁለት መቶ ሃምሳ አራት ሚሊዮን ሦስት መቶ ሃምሳ አንድ ሺህ ሦስት መቶ አርባ ስምንት | ሁለት መቶ አምስት አስር አራት ሚሊዮን ሦስት መቶ አምስት አስር አንድ ሺ ሦስት መቶ አራት አስር ስምንት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 324638818630 | ሦስት መቶ ሃያ አራት ቢሊዮን ስድስት መቶ ሰላሳ ስምንት ሚሊዮን ስምንት መቶ አስራ ስምንት ሺህ ስድስት መቶ ሰላሳ | ሦስት መቶ ሁለት አስር አራት ቢሊዮን ስድስት መቶ ሦስት አስር ስምንት ሚሊዮን ስምንት መቶ አስር ስምንት ሺ ስድስት መቶ ሦስት አስር | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Lexical ሰላሳ replaces ICU ሦስት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 24 | ሃያ አራት | ሁለት አስር አራት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 994 | ዘጠኝ መቶ ዘጠና አራት | ዘጠኝ መቶ ዘጠኝ አስር አራት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 29532 | ሃያ ዘጠኝ ሺህ አምስት መቶ ሰላሳ ሁለት | ሁለት አስር ዘጠኝ ሺ አምስት መቶ ሦስት አስር ሁለት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 2427822 | ሁለት ሚሊዮን አራት መቶ ሃያ ሰባት ሺህ ስምንት መቶ ሃያ ሁለት | ሁለት ሚሊዮን አራት መቶ ሁለት አስር ሰባት ሺ ስምንት መቶ ሁለት አስር ሁለት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 749611280 | ሰባት መቶ አርባ ዘጠኝ ሚሊዮን ስድስት መቶ አስራ አንድ ሺህ ሁለት መቶ ሰማንያ | ሰባት መቶ አራት አስር ዘጠኝ ሚሊዮን ስድስት መቶ አስር አንድ ሺ ሁለት መቶ ስምንት አስር | mismatch | Lexical አርባ replaces ICU አራት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 623046688962 | ስድስት መቶ ሃያ ሦስት ቢሊዮን አርባ ስድስት ሚሊዮን ስድስት መቶ ሰማንያ ስምንት ሺህ ዘጠኝ መቶ ስልሳ ሁለት | ስድስት መቶ ሁለት አስር ሦስት ቢሊዮን አራት አስር ስድስት ሚሊዮን ስድስት መቶ ስምንት አስር ስምንት ሺ ዘጠኝ መቶ ስድስት አስር ሁለት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Lexical አርባ replaces ICU አራት አስር; Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 64 | ስልሳ አራት | ስድስት አስር አራት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 10968 | አስር ሺህ ዘጠኝ መቶ ስልሳ ስምንት | አስር ሺ ዘጠኝ መቶ ስድስት አስር ስምንት | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 4884522 | አራት ሚሊዮን ስምንት መቶ ሰማንያ አራት ሺህ አምስት መቶ ሃያ ሁለት | አራት ሚሊዮን ስምንት መቶ ስምንት አስር አራት ሺ አምስት መቶ ሁለት አስር ሁለት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 642683756 | ስድስት መቶ አርባ ሁለት ሚሊዮን ስድስት መቶ ሰማንያ ሦስት ሺህ ሰባት መቶ ሃምሳ ስድስት | ስድስት መቶ አራት አስር ሁለት ሚሊዮን ስድስት መቶ ስምንት አስር ሦስት ሺ ሰባት መቶ አምስት አስር ስድስት | mismatch | Lexical አርባ replaces ICU አራት አስር; Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 263643234686 | ሁለት መቶ ስልሳ ሦስት ቢሊዮን ስድስት መቶ አርባ ሦስት ሚሊዮን ሁለት መቶ ሰላሳ አራት ሺህ ስድስት መቶ ሰማንያ ስድስት | ሁለት መቶ ስድስት አስር ሦስት ቢሊዮን ስድስት መቶ አራት አስር ሦስት ሚሊዮን ሁለት መቶ ሦስት አስር አራት ሺ ስድስት መቶ ስምንት አስር ስድስት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Lexical አርባ replaces ICU አራት አስር; Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 482 | አራት መቶ ሰማንያ ሁለት | አራት መቶ ስምንት አስር ሁለት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 26324 | ሃያ ስድስት ሺህ ሦስት መቶ ሃያ አራት | ሁለት አስር ስድስት ሺ ሦስት መቶ ሁለት አስር አራት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 9416038 | ዘጠኝ ሚሊዮን አራት መቶ አስራ ስድስት ሺህ ሰላሳ ስምንት | ዘጠኝ ሚሊዮን አራት መቶ አስር ስድስት ሺ ሦስት አስር ስምንት | mismatch | Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 565402376 | አምስት መቶ ስልሳ አምስት ሚሊዮን አራት መቶ ሁለት ሺህ ሦስት መቶ ሰባ ስድስት | አምስት መቶ ስድስት አስር አምስት ሚሊዮን አራት መቶ ሁለት ሺ ሦስት መቶ ሰባት አስር ስድስት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 785078067066 | ሰባት መቶ ሰማንያ አምስት ቢሊዮን ሰባ ስምንት ሚሊዮን ስልሳ ሰባት ሺህ ስልሳ ስድስት | ሰባት መቶ ስምንት አስር አምስት ቢሊዮን ሰባት አስር ስምንት ሚሊዮን ስድስት አስር ሰባት ሺ ስድስት አስር ስድስት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Lexical ሰባ replaces ICU ሰባት አስር; Lexical ስልሳ replaces ICU ስድስት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 798 | ሰባት መቶ ዘጠና ስምንት | ሰባት መቶ ዘጠኝ አስር ስምንት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 42288 | አርባ ሁለት ሺህ ሁለት መቶ ሰማንያ ስምንት | አራት አስር ሁለት ሺ ሁለት መቶ ስምንት አስር ስምንት | mismatch | Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 6326370 | ስድስት ሚሊዮን ሦስት መቶ ሃያ ስድስት ሺህ ሦስት መቶ ሰባ | ስድስት ሚሊዮን ሦስት መቶ ሁለት አስር ስድስት ሺ ሦስት መቶ ሰባት አስር | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 200002020 | ሁለት መቶ ሚሊዮን ሁለት ሺህ ሃያ | ሁለት መቶ ሚሊዮን ሁለት ሺ ሁለት አስር | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 570149832374 | አምስት መቶ ሰባ ቢሊዮን መቶ አርባ ዘጠኝ ሚሊዮን ስምንት መቶ ሰላሳ ሁለት ሺህ ሦስት መቶ ሰባ አራት | አምስት መቶ ሰባት አስር ቢሊዮን መቶ አራት አስር ዘጠኝ ሚሊዮን ስምንት መቶ ሦስት አስር ሁለት ሺ ሦስት መቶ ሰባት አስር አራት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical አርባ replaces ICU አራት አስር; Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 48 | አርባ ስምንት | አራት አስር ስምንት | mismatch | Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 730 | ሰባት መቶ ሰላሳ | ሰባት መቶ ሦስት አስር | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 27052 | ሃያ ሰባት ሺህ ሃምሳ ሁለት | ሁለት አስር ሰባት ሺ አምስት አስር ሁለት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 524446 | አምስት መቶ ሃያ አራት ሺህ አራት መቶ አርባ ስድስት | አምስት መቶ ሁለት አስር አራት ሺ አራት መቶ አራት አስር ስድስት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 943709184 | ዘጠኝ መቶ አርባ ሦስት ሚሊዮን ሰባት መቶ ዘጠኝ ሺህ መቶ ሰማንያ አራት | ዘጠኝ መቶ አራት አስር ሦስት ሚሊዮን ሰባት መቶ ዘጠኝ ሺ መቶ ስምንት አስር አራት | mismatch | Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 87661261618 | ሰማንያ ሰባት ቢሊዮን ስድስት መቶ ስልሳ አንድ ሚሊዮን ሁለት መቶ ስልሳ አንድ ሺህ ስድስት መቶ አስራ ስምንት | ስምንት አስር ሰባት ቢሊዮን ስድስት መቶ ስድስት አስር አንድ ሚሊዮን ሁለት መቶ ስድስት አስር አንድ ሺ ስድስት መቶ አስር ስምንት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Lexical ስልሳ replaces ICU ስድስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 998 | ዘጠኝ መቶ ዘጠና ስምንት | ዘጠኝ መቶ ዘጠኝ አስር ስምንት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 1672 | አንድ ሺህ ስድስት መቶ ሰባ ሁለት | ሺ ስድስት መቶ ሰባት አስር ሁለት | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Explicit አንድ before ሺህ; ICU omits one; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 9472410 | ዘጠኝ ሚሊዮን አራት መቶ ሰባ ሁለት ሺህ አራት መቶ አስር | ዘጠኝ ሚሊዮን አራት መቶ ሰባት አስር ሁለት ሺ አራት መቶ አስር | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 192648540 | መቶ ዘጠና ሁለት ሚሊዮን ስድስት መቶ አርባ ስምንት ሺህ አምስት መቶ አርባ | መቶ ዘጠኝ አስር ሁለት ሚሊዮን ስድስት መቶ አራት አስር ስምንት ሺ አምስት መቶ አራት አስር | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 921549914350 | ዘጠኝ መቶ ሃያ አንድ ቢሊዮን አምስት መቶ አርባ ዘጠኝ ሚሊዮን ዘጠኝ መቶ አስራ አራት ሺህ ሦስት መቶ ሃምሳ | ዘጠኝ መቶ ሁለት አስር አንድ ቢሊዮን አምስት መቶ አራት አስር ዘጠኝ ሚሊዮን ዘጠኝ መቶ አስር አራት ሺ ሦስት መቶ አምስት አስር | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Lexical አርባ replaces ICU አራት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 56 | ሃምሳ ስድስት | አምስት አስር ስድስት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 954 | ዘጠኝ መቶ ሃምሳ አራት | ዘጠኝ መቶ አምስት አስር አራት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 75300 | ሰባ አምስት ሺህ ሦስት መቶ | ሰባት አስር አምስት ሺ ሦስት መቶ | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 2206550 | ሁለት ሚሊዮን ሁለት መቶ ስድስት ሺህ አምስት መቶ ሃምሳ | ሁለት ሚሊዮን ሁለት መቶ ስድስት ሺ አምስት መቶ አምስት አስር | mismatch | Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 52396536 | ሃምሳ ሁለት ሚሊዮን ሦስት መቶ ዘጠና ስድስት ሺህ አምስት መቶ ሰላሳ ስድስት | አምስት አስር ሁለት ሚሊዮን ሦስት መቶ ዘጠኝ አስር ስድስት ሺ አምስት መቶ ሦስት አስር ስድስት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 579085519850 | አምስት መቶ ሰባ ዘጠኝ ቢሊዮን ሰማንያ አምስት ሚሊዮን አምስት መቶ አስራ ዘጠኝ ሺህ ስምንት መቶ ሃምሳ | አምስት መቶ ሰባት አስር ዘጠኝ ቢሊዮን ስምንት አስር አምስት ሚሊዮን አምስት መቶ አስር ዘጠኝ ሺ ስምንት መቶ አምስት አስር | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical ሰማንያ replaces ICU ስምንት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 710 | ሰባት መቶ አስር | ሰባት መቶ አስር | match | Exact match. |
| 76032 | ሰባ ስድስት ሺህ ሰላሳ ሁለት | ሰባት አስር ስድስት ሺ ሦስት አስር ሁለት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 6477394 | ስድስት ሚሊዮን አራት መቶ ሰባ ሰባት ሺህ ሦስት መቶ ዘጠና አራት | ስድስት ሚሊዮን አራት መቶ ሰባት አስር ሰባት ሺ ሦስት መቶ ዘጠኝ አስር አራት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 655338452 | ስድስት መቶ ሃምሳ አምስት ሚሊዮን ሦስት መቶ ሰላሳ ስምንት ሺህ አራት መቶ ሃምሳ ሁለት | ስድስት መቶ አምስት አስር አምስት ሚሊዮን ሦስት መቶ ሦስት አስር ስምንት ሺ አራት መቶ አምስት አስር ሁለት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 376926392358 | ሦስት መቶ ሰባ ስድስት ቢሊዮን ዘጠኝ መቶ ሃያ ስድስት ሚሊዮን ሦስት መቶ ዘጠና ሁለት ሺህ ሦስት መቶ ሃምሳ ስምንት | ሦስት መቶ ሰባት አስር ስድስት ቢሊዮን ዘጠኝ መቶ ሁለት አስር ስድስት ሚሊዮን ሦስት መቶ ዘጠኝ አስር ሁለት ሺ ሦስት መቶ አምስት አስር ስምንት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical ሃያ replaces ICU ሁለት አስር; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 72 | ሰባ ሁለት | ሰባት አስር ሁለት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 746 | ሰባት መቶ አርባ ስድስት | ሰባት መቶ አራት አስር ስድስት | mismatch | Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 220 | ሁለት መቶ ሃያ | ሁለት መቶ ሁለት አስር | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 8373518 | ስምንት ሚሊዮን ሦስት መቶ ሰባ ሦስት ሺህ አምስት መቶ አስራ ስምንት | ስምንት ሚሊዮን ሦስት መቶ ሰባት አስር ሦስት ሺ አምስት መቶ አስር ስምንት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 783839984 | ሰባት መቶ ሰማንያ ሦስት ሚሊዮን ስምንት መቶ ሰላሳ ዘጠኝ ሺህ ዘጠኝ መቶ ሰማንያ አራት | ሰባት መቶ ስምንት አስር ሦስት ሚሊዮን ስምንት መቶ ሦስት አስር ዘጠኝ ሺ ዘጠኝ መቶ ስምንት አስር አራት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 412484295074 | አራት መቶ አስራ ሁለት ቢሊዮን አራት መቶ ሰማንያ አራት ሚሊዮን ሁለት መቶ ዘጠና አምስት ሺህ ሰባ አራት | አራት መቶ አስር ሁለት ቢሊዮን አራት መቶ ስምንት አስር አራት ሚሊዮን ሁለት መቶ ዘጠኝ አስር አምስት ሺ ሰባት አስር አራት | mismatch | Teen form አስራ replaces ICU አስር before the unit; Lexical ሰማንያ replaces ICU ስምንት አስር; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 622 | ስድስት መቶ ሃያ ሁለት | ስድስት መቶ ሁለት አስር ሁለት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 30872 | ሰላሳ ሺህ ስምንት መቶ ሰባ ሁለት | ሦስት አስር ሺ ስምንት መቶ ሰባት አስር ሁለት | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 5769354 | አምስት ሚሊዮን ሰባት መቶ ስልሳ ዘጠኝ ሺህ ሦስት መቶ ሃምሳ አራት | አምስት ሚሊዮን ሰባት መቶ ስድስት አስር ዘጠኝ ሺ ሦስት መቶ አምስት አስር አራት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 157618508 | መቶ ሃምሳ ሰባት ሚሊዮን ስድስት መቶ አስራ ስምንት ሺህ አምስት መቶ ስምንት | መቶ አምስት አስር ሰባት ሚሊዮን ስድስት መቶ አስር ስምንት ሺ አምስት መቶ ስምንት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 974320186462 | ዘጠኝ መቶ ሰባ አራት ቢሊዮን ሦስት መቶ ሃያ ሚሊዮን መቶ ሰማንያ ስድስት ሺህ አራት መቶ ስልሳ ሁለት | ዘጠኝ መቶ ሰባት አስር አራት ቢሊዮን ሦስት መቶ ሁለት አስር ሚሊዮን መቶ ስምንት አስር ስድስት ሺ አራት መቶ ስድስት አስር ሁለት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical ሃያ replaces ICU ሁለት አስር; Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 626 | ስድስት መቶ ሃያ ስድስት | ስድስት መቶ ሁለት አስር ስድስት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 42836 | አርባ ሁለት ሺህ ስምንት መቶ ሰላሳ ስድስት | አራት አስር ሁለት ሺ ስምንት መቶ ሦስት አስር ስድስት | mismatch | Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 4750150 | አራት ሚሊዮን ሰባት መቶ ሃምሳ ሺህ መቶ ሃምሳ | አራት ሚሊዮን ሰባት መቶ አምስት አስር ሺ መቶ አምስት አስር | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 579496680 | አምስት መቶ ሰባ ዘጠኝ ሚሊዮን አራት መቶ ዘጠና ስድስት ሺህ ስድስት መቶ ሰማንያ | አምስት መቶ ሰባት አስር ዘጠኝ ሚሊዮን አራት መቶ ዘጠኝ አስር ስድስት ሺ ስድስት መቶ ስምንት አስር | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 603873627226 | ስድስት መቶ ሦስት ቢሊዮን ስምንት መቶ ሰባ ሦስት ሚሊዮን ስድስት መቶ ሃያ ሰባት ሺህ ሁለት መቶ ሃያ ስድስት | ስድስት መቶ ሦስት ቢሊዮን ስምንት መቶ ሰባት አስር ሦስት ሚሊዮን ስድስት መቶ ሁለት አስር ሰባት ሺ ሁለት መቶ ሁለት አስር ስድስት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 44 | አርባ አራት | አራት አስር አራት | mismatch | Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 390 | ሦስት መቶ ዘጠና | ሦስት መቶ ዘጠኝ አስር | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 39216 | ሰላሳ ዘጠኝ ሺህ ሁለት መቶ አስራ ስድስት | ሦስት አስር ዘጠኝ ሺ ሁለት መቶ አስር ስድስት | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Teen form አስራ replaces ICU አስር before the unit (am.notes.md, Appleyard/Isenberg). |
| 8760386 | ስምንት ሚሊዮን ሰባት መቶ ስልሳ ሺህ ሦስት መቶ ሰማንያ ስድስት | ስምንት ሚሊዮን ሰባት መቶ ስድስት አስር ሺ ሦስት መቶ ስምንት አስር ስድስት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰማንያ replaces ICU ስምንት አስር (am.notes.md, Appleyard/Isenberg). |
| 28697540 | ሃያ ስምንት ሚሊዮን ስድስት መቶ ዘጠና ሰባት ሺህ አምስት መቶ አርባ | ሁለት አስር ስምንት ሚሊዮን ስድስት መቶ ዘጠኝ አስር ሰባት ሺ አምስት መቶ አራት አስር | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 160169819542 | መቶ ስልሳ ቢሊዮን መቶ ስልሳ ዘጠኝ ሚሊዮን ስምንት መቶ አስራ ዘጠኝ ሺህ አምስት መቶ አርባ ሁለት | መቶ ስድስት አስር ቢሊዮን መቶ ስድስት አስር ዘጠኝ ሚሊዮን ስምንት መቶ አስር ዘጠኝ ሺ አምስት መቶ አራት አስር ሁለት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical አርባ replaces ICU አራት አስር (am.notes.md, Appleyard/Isenberg). |
| 68 | ስልሳ ስምንት | ስድስት አስር ስምንት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 658 | ስድስት መቶ ሃምሳ ስምንት | ስድስት መቶ አምስት አስር ስምንት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 94572 | ዘጠና አራት ሺህ አምስት መቶ ሰባ ሁለት | ዘጠኝ አስር አራት ሺ አምስት መቶ ሰባት አስር ሁለት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 1998206 | አንድ ሚሊዮን ዘጠኝ መቶ ዘጠና ስምንት ሺህ ሁለት መቶ ስድስት | ሚሊዮን ዘጠኝ መቶ ዘጠኝ አስር ስምንት ሺ ሁለት መቶ ስድስት | mismatch | Explicit አንድ before ሚሊዮን; ICU omits one; Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 423018464 | አራት መቶ ሃያ ሦስት ሚሊዮን አስራ ስምንት ሺህ አራት መቶ ስልሳ አራት | አራት መቶ ሁለት አስር ሦስት ሚሊዮን አስር ስምንት ሺ አራት መቶ ስድስት አስር አራት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ስልሳ replaces ICU ስድስት አስር (am.notes.md, Appleyard/Isenberg). |
| 587787609106 | አምስት መቶ ሰማንያ ሰባት ቢሊዮን ሰባት መቶ ሰማንያ ሰባት ሚሊዮን ስድስት መቶ ዘጠኝ ሺህ መቶ ስድስት | አምስት መቶ ስምንት አስር ሰባት ቢሊዮን ሰባት መቶ ስምንት አስር ሰባት ሚሊዮን ስድስት መቶ ዘጠኝ ሺ መቶ ስድስት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 32 | ሰላሳ ሁለት | ሦስት አስር ሁለት | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር (am.notes.md, Appleyard/Isenberg). |
| 174 | መቶ ሰባ አራት | መቶ ሰባት አስር አራት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 37352 | ሰላሳ ሰባት ሺህ ሦስት መቶ ሃምሳ ሁለት | ሦስት አስር ሰባት ሺ ሦስት መቶ አምስት አስር ሁለት | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 7057658 | ሰባት ሚሊዮን ሃምሳ ሰባት ሺህ ስድስት መቶ ሃምሳ ስምንት | ሰባት ሚሊዮን አምስት አስር ሰባት ሺ ስድስት መቶ አምስት አስር ስምንት | mismatch | Lexical ሃምሳ replaces ICU አምስት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 578749756 | አምስት መቶ ሰባ ስምንት ሚሊዮን ሰባት መቶ አርባ ዘጠኝ ሺህ ሰባት መቶ ሃምሳ ስድስት | አምስት መቶ ሰባት አስር ስምንት ሚሊዮን ሰባት መቶ አራት አስር ዘጠኝ ሺ ሰባት መቶ አምስት አስር ስድስት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 107932625870 | መቶ ሰባት ቢሊዮን ዘጠኝ መቶ ሰላሳ ሁለት ሚሊዮን ስድስት መቶ ሃያ አምስት ሺህ ስምንት መቶ ሰባ | መቶ ሰባት ቢሊዮን ዘጠኝ መቶ ሦስት አስር ሁለት ሚሊዮን ስድስት መቶ ሁለት አስር አምስት ሺ ስምንት መቶ ሰባት አስር | mismatch | Lexical ሰላሳ replaces ICU ሦስት አስር; Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 274 | ሁለት መቶ ሰባ አራት | ሁለት መቶ ሰባት አስር አራት | mismatch | Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 97508 | ዘጠና ሰባት ሺህ አምስት መቶ ስምንት | ዘጠኝ አስር ሰባት ሺ አምስት መቶ ስምንት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 2126006 | ሁለት ሚሊዮን መቶ ሃያ ስድስት ሺህ ስድስት | ሁለት ሚሊዮን መቶ ሁለት አስር ስድስት ሺ ስድስት | mismatch | Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 484543448 | አራት መቶ ሰማንያ አራት ሚሊዮን አምስት መቶ አርባ ሦስት ሺህ አራት መቶ አርባ ስምንት | አራት መቶ ስምንት አስር አራት ሚሊዮን አምስት መቶ አራት አስር ሦስት ሺ አራት መቶ አራት አስር ስምንት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Lexical አርባ replaces ICU አራት አስር; Full thousand spelling ሺህ replaces ICU ሺ (am.notes.md, Appleyard/Isenberg). |
| 147518820554 | መቶ አርባ ሰባት ቢሊዮን አምስት መቶ አስራ ስምንት ሚሊዮን ስምንት መቶ ሃያ ሺህ አምስት መቶ ሃምሳ አራት | መቶ አራት አስር ሰባት ቢሊዮን አምስት መቶ አስር ስምንት ሚሊዮን ስምንት መቶ ሁለት አስር ሺ አምስት መቶ አምስት አስር አራት | mismatch | Lexical አርባ replaces ICU አራት አስር; Teen form አስራ replaces ICU አስር before the unit; Lexical ሃያ replaces ICU ሁለት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |
| 92 | ዘጠና ሁለት | ዘጠኝ አስር ሁለት | mismatch | Lexical ዘጠና replaces ICU ዘጠኝ አስር (am.notes.md, Appleyard/Isenberg). |
| 77920 | ሰባ ሰባት ሺህ ዘጠኝ መቶ ሃያ | ሰባት አስር ሰባት ሺ ዘጠኝ መቶ ሁለት አስር | mismatch | Lexical ሰባ replaces ICU ሰባት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃያ replaces ICU ሁለት አስር (am.notes.md, Appleyard/Isenberg). |
| 461874 | አራት መቶ ስልሳ አንድ ሺህ ስምንት መቶ ሰባ አራት | አራት መቶ ስድስት አስር አንድ ሺ ስምንት መቶ ሰባት አስር አራት | mismatch | Lexical ስልሳ replaces ICU ስድስት አስር; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሰባ replaces ICU ሰባት አስር (am.notes.md, Appleyard/Isenberg). |
| 88619956 | ሰማንያ ስምንት ሚሊዮን ስድስት መቶ አስራ ዘጠኝ ሺህ ዘጠኝ መቶ ሃምሳ ስድስት | ስምንት አስር ስምንት ሚሊዮን ስድስት መቶ አስር ዘጠኝ ሺ ዘጠኝ መቶ አምስት አስር ስድስት | mismatch | Lexical ሰማንያ replaces ICU ስምንት አስር; Teen form አስራ replaces ICU አስር before the unit; Full thousand spelling ሺህ replaces ICU ሺ; Lexical ሃምሳ replaces ICU አምስት አስር (am.notes.md, Appleyard/Isenberg). |

## so: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/so.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | eber | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1 | kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2 | laba | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 3 | saddex | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4 | afar | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5 | shan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6 | lix | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7 | toddoba | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8 | siddeed | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9 | sagaal | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10 | toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 11 | kow iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 12 | laba iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 13 | saddex iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14 | afar iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 15 | shan iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 16 | lix iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 17 | toddoba iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 18 | siddeed iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19 | sagaal iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20 | labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21 | kow iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29 | sagaal iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30 | soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 31 | kow iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39 | sagaal iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 40 | afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 41 | kow iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 49 | sagaal iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 50 | konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 51 | kow iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 59 | sagaal iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 60 | lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 61 | kow iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 69 | sagaal iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 70 | toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 71 | kow iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79 | sagaal iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80 | siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 81 | kow iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 89 | sagaal iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 90 | sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 91 | kow iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99 | sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100 | boqol | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 101 | boqol iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199 | boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200 | laba boqol | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 201 | laba boqol iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 499 | afar boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 500 | shan boqol | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 501 | shan boqol iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 599 | shan boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 600 | lix boqol | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 601 | lix boqol iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 899 | siddeed boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 900 | sagaal boqol | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 901 | sagaal boqol iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999 | sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000 | kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1001 | kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999 | sagaal kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000 | toban kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10001 | toban kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19999 | sagaal iyo toban kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20000 | labaatan kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20001 | labaatan kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20999 | labaatan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21000 | kow iyo labaatan kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21001 | kow iyo labaatan kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79999 | sagaal iyo toddobaatan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80000 | siddeetan kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80001 | siddeetan kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999 | sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000 | boqol kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100001 | boqol kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199999 | boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200000 | laba boqol kun | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200001 | laba boqol kun iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999 | sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000 | hal milyan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000001 | hal milyan iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999 | sagaal milyan iyo sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000 | toban milyan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000001 | toban milyan iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999 | sagaal iyo sagaashan milyan iyo sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000 | boqol milyan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000001 | boqol milyan iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999 | sagaal boqol iyo sagaal iyo sagaashan milyan iyo sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000000 | hal bilyan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000001 | hal bilyan iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999999 | sagaal bilyan iyo sagaal boqol iyo sagaal iyo sagaashan milyan iyo sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000000 | toban bilyan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000001 | toban bilyan iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999999 | sagaal iyo sagaashan bilyan iyo sagaal boqol iyo sagaal iyo sagaashan milyan iyo sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000000 | boqol bilyan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000001 | boqol bilyan iyo kow | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999999 | sagaal boqol iyo sagaal iyo sagaashan bilyan iyo sagaal boqol iyo sagaal iyo sagaashan milyan iyo sagaal boqol iyo sagaal iyo sagaashan kun iyo sagaal boqol iyo sagaal iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 606 | lix boqol iyo lix | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28968 | siddeed iyo labaatan kun iyo sagaal boqol iyo siddeed iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9804474 | sagaal milyan iyo siddeed boqol iyo afar kun iyo afar boqol iyo afar iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192177532 | boqol iyo laba iyo sagaashan milyan iyo boqol iyo toddoba iyo toddobaatan kun iyo shan boqol iyo laba iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 551567238670 | shan boqol iyo kow iyo konton bilyan iyo shan boqol iyo toddoba iyo lixdan milyan iyo laba boqol iyo siddeed iyo soddon kun iyo lix boqol iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52 | laba iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 682 | lix boqol iyo laba iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4804 | afar kun iyo siddeed boqol iyo afar | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1549430 | hal milyan iyo shan boqol iyo sagaal iyo afartan kun iyo afar boqol iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 966955032 | sagaal boqol iyo lix iyo lixdan milyan iyo sagaal boqol iyo shan iyo konton kun iyo laba iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 339808290570 | saddex boqol iyo sagaal iyo soddon bilyan iyo siddeed boqol iyo siddeed milyan iyo laba boqol iyo sagaashan kun iyo shan boqol iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 36 | lix iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14624 | afar iyo toban kun iyo lix boqol iyo afar iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999666 | sagaal boqol iyo sagaal iyo sagaashan kun iyo lix boqol iyo lix iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 254351348 | laba boqol iyo afar iyo konton milyan iyo saddex boqol iyo kow iyo konton kun iyo saddex boqol iyo siddeed iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 324638818630 | saddex boqol iyo afar iyo labaatan bilyan iyo lix boqol iyo siddeed iyo soddon milyan iyo siddeed boqol iyo siddeed iyo toban kun iyo lix boqol iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 24 | afar iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 994 | sagaal boqol iyo afar iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29532 | sagaal iyo labaatan kun iyo shan boqol iyo laba iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2427822 | laba milyan iyo afar boqol iyo toddoba iyo labaatan kun iyo siddeed boqol iyo laba iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 749611280 | toddoba boqol iyo sagaal iyo afartan milyan iyo lix boqol iyo kow iyo toban kun iyo laba boqol iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 623046688962 | lix boqol iyo saddex iyo labaatan bilyan iyo lix iyo afartan milyan iyo lix boqol iyo siddeed iyo siddeetan kun iyo sagaal boqol iyo laba iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 64 | afar iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10968 | toban kun iyo sagaal boqol iyo siddeed iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4884522 | afar milyan iyo siddeed boqol iyo afar iyo siddeetan kun iyo shan boqol iyo laba iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 642683756 | lix boqol iyo laba iyo afartan milyan iyo lix boqol iyo saddex iyo siddeetan kun iyo toddoba boqol iyo lix iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 263643234686 | laba boqol iyo saddex iyo lixdan bilyan iyo lix boqol iyo saddex iyo afartan milyan iyo laba boqol iyo afar iyo soddon kun iyo lix boqol iyo lix iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 482 | afar boqol iyo laba iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 26324 | lix iyo labaatan kun iyo saddex boqol iyo afar iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9416038 | sagaal milyan iyo afar boqol iyo lix iyo toban kun iyo siddeed iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 565402376 | shan boqol iyo shan iyo lixdan milyan iyo afar boqol iyo laba kun iyo saddex boqol iyo lix iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 785078067066 | toddoba boqol iyo shan iyo siddeetan bilyan iyo siddeed iyo toddobaatan milyan iyo toddoba iyo lixdan kun iyo lix iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 798 | toddoba boqol iyo siddeed iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42288 | laba iyo afartan kun iyo laba boqol iyo siddeed iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6326370 | lix milyan iyo saddex boqol iyo lix iyo labaatan kun iyo saddex boqol iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200002020 | laba boqol milyan iyo laba kun iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 570149832374 | shan boqol iyo toddobaatan bilyan iyo boqol iyo sagaal iyo afartan milyan iyo siddeed boqol iyo laba iyo soddon kun iyo saddex boqol iyo afar iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 48 | siddeed iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 730 | toddoba boqol iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 27052 | toddoba iyo labaatan kun iyo laba iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 524446 | shan boqol iyo afar iyo labaatan kun iyo afar boqol iyo lix iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 943709184 | sagaal boqol iyo saddex iyo afartan milyan iyo toddoba boqol iyo sagaal kun iyo boqol iyo afar iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 87661261618 | toddoba iyo siddeetan bilyan iyo lix boqol iyo kow iyo lixdan milyan iyo laba boqol iyo kow iyo lixdan kun iyo lix boqol iyo siddeed iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 998 | sagaal boqol iyo siddeed iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1672 | kun iyo lix boqol iyo laba iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9472410 | sagaal milyan iyo afar boqol iyo laba iyo toddobaatan kun iyo afar boqol iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192648540 | boqol iyo laba iyo sagaashan milyan iyo lix boqol iyo siddeed iyo afartan kun iyo shan boqol iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 921549914350 | sagaal boqol iyo kow iyo labaatan bilyan iyo shan boqol iyo sagaal iyo afartan milyan iyo sagaal boqol iyo afar iyo toban kun iyo saddex boqol iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 56 | lix iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 954 | sagaal boqol iyo afar iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 75300 | shan iyo toddobaatan kun iyo saddex boqol | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2206550 | laba milyan iyo laba boqol iyo lix kun iyo shan boqol iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52396536 | laba iyo konton milyan iyo saddex boqol iyo lix iyo sagaashan kun iyo shan boqol iyo lix iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579085519850 | shan boqol iyo sagaal iyo toddobaatan bilyan iyo shan iyo siddeetan milyan iyo shan boqol iyo sagaal iyo toban kun iyo siddeed boqol iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 710 | toddoba boqol iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 76032 | lix iyo toddobaatan kun iyo laba iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6477394 | lix milyan iyo afar boqol iyo toddoba iyo toddobaatan kun iyo saddex boqol iyo afar iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 655338452 | lix boqol iyo shan iyo konton milyan iyo saddex boqol iyo siddeed iyo soddon kun iyo afar boqol iyo laba iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 376926392358 | saddex boqol iyo lix iyo toddobaatan bilyan iyo sagaal boqol iyo lix iyo labaatan milyan iyo saddex boqol iyo laba iyo sagaashan kun iyo saddex boqol iyo siddeed iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 72 | laba iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 746 | toddoba boqol iyo lix iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 220 | laba boqol iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8373518 | siddeed milyan iyo saddex boqol iyo saddex iyo toddobaatan kun iyo shan boqol iyo siddeed iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 783839984 | toddoba boqol iyo saddex iyo siddeetan milyan iyo siddeed boqol iyo sagaal iyo soddon kun iyo sagaal boqol iyo afar iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 412484295074 | afar boqol iyo laba iyo toban bilyan iyo afar boqol iyo afar iyo siddeetan milyan iyo laba boqol iyo shan iyo sagaashan kun iyo afar iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 622 | lix boqol iyo laba iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30872 | soddon kun iyo siddeed boqol iyo laba iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5769354 | shan milyan iyo toddoba boqol iyo sagaal iyo lixdan kun iyo saddex boqol iyo afar iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 157618508 | boqol iyo toddoba iyo konton milyan iyo lix boqol iyo siddeed iyo toban kun iyo shan boqol iyo siddeed | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 974320186462 | sagaal boqol iyo afar iyo toddobaatan bilyan iyo saddex boqol iyo labaatan milyan iyo boqol iyo lix iyo siddeetan kun iyo afar boqol iyo laba iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 626 | lix boqol iyo lix iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42836 | laba iyo afartan kun iyo siddeed boqol iyo lix iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4750150 | afar milyan iyo toddoba boqol iyo konton kun iyo boqol iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579496680 | shan boqol iyo sagaal iyo toddobaatan milyan iyo afar boqol iyo lix iyo sagaashan kun iyo lix boqol iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 603873627226 | lix boqol iyo saddex bilyan iyo siddeed boqol iyo saddex iyo toddobaatan milyan iyo lix boqol iyo toddoba iyo labaatan kun iyo laba boqol iyo lix iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 44 | afar iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 390 | saddex boqol iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39216 | sagaal iyo soddon kun iyo laba boqol iyo lix iyo toban | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8760386 | siddeed milyan iyo toddoba boqol iyo lixdan kun iyo saddex boqol iyo lix iyo siddeetan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28697540 | siddeed iyo labaatan milyan iyo lix boqol iyo toddoba iyo sagaashan kun iyo shan boqol iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 160169819542 | boqol iyo lixdan bilyan iyo boqol iyo sagaal iyo lixdan milyan iyo siddeed boqol iyo sagaal iyo toban kun iyo shan boqol iyo laba iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 68 | siddeed iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 658 | lix boqol iyo siddeed iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 94572 | afar iyo sagaashan kun iyo shan boqol iyo laba iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1998206 | hal milyan iyo sagaal boqol iyo siddeed iyo sagaashan kun iyo laba boqol iyo lix | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 423018464 | afar boqol iyo saddex iyo labaatan milyan iyo siddeed iyo toban kun iyo afar boqol iyo afar iyo lixdan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 587787609106 | shan boqol iyo toddoba iyo siddeetan bilyan iyo toddoba boqol iyo toddoba iyo siddeetan milyan iyo lix boqol iyo sagaal kun iyo boqol iyo lix | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 32 | laba iyo soddon | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 174 | boqol iyo afar iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 37352 | toddoba iyo soddon kun iyo saddex boqol iyo laba iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7057658 | toddoba milyan iyo toddoba iyo konton kun iyo lix boqol iyo siddeed iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 578749756 | shan boqol iyo siddeed iyo toddobaatan milyan iyo toddoba boqol iyo sagaal iyo afartan kun iyo toddoba boqol iyo lix iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 107932625870 | boqol iyo toddoba bilyan iyo sagaal boqol iyo laba iyo soddon milyan iyo lix boqol iyo shan iyo labaatan kun iyo siddeed boqol iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 274 | laba boqol iyo afar iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 97508 | toddoba iyo sagaashan kun iyo shan boqol iyo siddeed | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2126006 | laba milyan iyo boqol iyo lix iyo labaatan kun iyo lix | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 484543448 | afar boqol iyo afar iyo siddeetan milyan iyo shan boqol iyo saddex iyo afartan kun iyo afar boqol iyo siddeed iyo afartan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 147518820554 | boqol iyo toddoba iyo afartan bilyan iyo shan boqol iyo siddeed iyo toban milyan iyo siddeed boqol iyo labaatan kun iyo shan boqol iyo afar iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 92 | laba iyo sagaashan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 77920 | toddoba iyo toddobaatan kun iyo sagaal boqol iyo labaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 461874 | afar boqol iyo kow iyo lixdan kun iyo siddeed boqol iyo afar iyo toddobaatan | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |
| 88619956 | siddeed iyo siddeetan milyan iyo lix boqol iyo sagaal iyo toban kun iyo sagaal boqol iyo lix iyo konton | unavailable | no reference | No so ICU spellout; en fallback rejected. Needs native-speaker review. |

## ak: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/ak.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | hwee | hwee | match | Exact match. |
| 1 | baako | koro | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 2 | mienu | abien | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 3 | miɛnsa | abiasa | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 4 | ɛnan | anan | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 5 | enum | anum | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 6 | nsia | asia | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 7 | nson | asuon | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 8 | nwɔtwe | awɔtwe | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 9 | nkron | akron | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 10 | du | du | match | Exact match. |
| 11 | du baako | du-biako | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 12 | dumienu | du-abien | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 13 | dumiɛnsa | du-abiasa | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 14 | dunan | du-anan | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 15 | dunum | du-anum | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 16 | dunsia | du-asia | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 17 | dunson | du-asuon | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 18 | dunwɔtwe | du-awɔtwe | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 19 | dunkron | du-akron | mismatch | Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS). |
| 20 | aduonu | aduonu | match | Exact match. |
| 21 | aduonu baako | aduonu-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 29 | aduonu nkron | aduonu-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 30 | aduasa | aduasa | match | Exact match. |
| 31 | aduasa baako | aduasa-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 39 | aduasa nkron | aduasa-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 40 | aduanan | aduanan | match | Exact match. |
| 41 | aduanan baako | aduanan-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 49 | aduanan nkron | aduanan-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 50 | aduonum | aduanum | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 51 | aduonum baako | aduanum-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 59 | aduonum nkron | aduanum-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 60 | aduosia | aduasia | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 61 | aduosia baako | aduasia-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 69 | aduosia nkron | aduasia-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 70 | aduoson | aduasuon | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 71 | aduoson baako | aduasuon-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 79 | aduoson nkron | aduasuon-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 80 | aduowɔtwe | aduawɔtwe | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 81 | aduowɔtwe baako | aduawɔtwe-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 89 | aduowɔtwe nkron | aduawɔtwe-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 90 | aduokron | aduakron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 91 | aduokron baako | aduakron-biako | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 99 | aduokron nkron | aduakron-akron | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 100 | ɔha | ɔha | match | Exact match. |
| 101 | ɔha ne baako | ɔha-na-koro | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 199 | ɔha ne aduokron nkron | ɔha-na-aduakron-akron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 200 | ahaanu | aha-abien | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 201 | ahaanu ne baako | aha-abien-na-koro | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 499 | ahanan ne aduokron nkron | aha-anan-na-aduakron-akron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 500 | ahanum | aha-anum | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 501 | ahanum ne baako | aha-anum-na-koro | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 599 | ahanum ne aduokron nkron | aha-anum-na-aduakron-akron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 600 | ahansia | aha-asia | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 601 | ahansia ne baako | aha-asia-na-koro | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 899 | ahanwɔtwe ne aduokron nkron | aha-awɔtwe-na-aduakron-akron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 900 | ahankron | aha-akron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 901 | ahankron ne baako | aha-akron-na-koro | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 999 | ahankron ne aduokron nkron | aha-akron-na-aduakron-akron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 1000 | apem | apem | match | Exact match. |
| 1001 | apem ka ho baako | apem-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 9999 | mpem nkron ka ho ahankron ne aduokron nkron | mpem-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 10000 | mpem du | mpem-du | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 10001 | mpem du ka ho baako | mpem-du-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 19999 | mpem dunkron ka ho ahankron ne aduokron nkron | mpem-du-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 20000 | mpem aduonu | mpem-aduonu | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 20001 | mpem aduonu ka ho baako | mpem-aduonu-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 20999 | mpem aduonu ka ho ahankron ne aduokron nkron | mpem-aduonu-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 21000 | mpem aduonu baako | mpem-aduonu-biako | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 21001 | mpem aduonu baako ka ho baako | mpem-aduonu-biako-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 79999 | mpem aduoson nkron ka ho ahankron ne aduokron nkron | mpem-aduasuon-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 80000 | mpem aduowɔtwe | mpem-aduawɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 80001 | mpem aduowɔtwe ka ho baako | mpem-aduawɔtwe-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 99999 | mpem aduokron nkron ka ho ahankron ne aduokron nkron | mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 100000 | mpem ɔha | mpem-ɔha | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 100001 | mpem ɔha ka ho baako | mpem-ɔha-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 199999 | mpem ɔha ne aduokron nkron ka ho ahankron ne aduokron nkron | mpem-ɔha-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 200000 | mpem ahaanu | mpem-aha-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 200001 | mpem ahaanu ka ho baako | mpem-aha-abien-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 999999 | mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 1000000 | ɔpepem | ɔpepepem-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 1000001 | ɔpepem ka ho baako | ɔpepepem-koro-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 9999999 | ɔpepem nkron ka ho mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpepepem-akron-na-mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 10000000 | ɔpepem du | mpepepem-du | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 10000001 | ɔpepem du ka ho baako | mpepepem-du-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 99999999 | ɔpepem aduokron nkron ka ho mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpepepem-aduakron-akron-na-mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 100000000 | ɔpepem ɔha | mpepepem-ɔha | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 100000001 | ɔpepem ɔha ka ho baako | mpepepem-ɔha-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 999999999 | ɔpepem ahankron ne aduokron nkron ka ho mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpepepem-aha-akron-na-aduakron-akron-na-mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 1000000000 | ɔpepepem | ɔpepepepem-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 1000000001 | ɔpepepem ka ho baako | ɔpepepepem-koro-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 9999999999 | ɔpepepem nkron ka ho ɔpepem ahankron ne aduokron nkron ka ho mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpepepepem-akron-na-mpepepem-aha-akron-na-aduakron-akron-na-mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 10000000000 | ɔpepepem du | mpepepepem-du | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 10000000001 | ɔpepepem du ka ho baako | mpepepepem-du-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 99999999999 | ɔpepepem aduokron nkron ka ho ɔpepem ahankron ne aduokron nkron ka ho mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpepepepem-aduakron-akron-na-mpepepem-aha-akron-na-aduakron-akron-na-mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 100000000000 | ɔpepepem ɔha | mpepepepem-ɔha | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 100000000001 | ɔpepepem ɔha ka ho baako | mpepepepem-ɔha-na-koro | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 999999999999 | ɔpepepem ahankron ne aduokron nkron ka ho ɔpepem ahankron ne aduokron nkron ka ho mpem ahankron ne aduokron nkron ka ho ahankron ne aduokron nkron | mpepepepem-aha-akron-na-aduakron-akron-na-mpepepem-aha-akron-na-aduakron-akron-na-mpem-aha-akron-na-mpem-aduakron-akron-na-aha-akron-na-aduakron-akron | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 606 | ahansia ne nsia | aha-asia-na-asia | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 28968 | mpem aduonu nwɔtwe ka ho ahankron ne aduosia nwɔtwe | mpem-aduonu-awɔtwe-na-aha-akron-na-aduasia-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 9804474 | ɔpepem nkron ka ho mpem ahanwɔtwe ne ɛnan ka ho ahanan ne aduoson ɛnan | mpepepem-akron-na-mpem-aha-awɔtwe-na-mpem-anan-na-aha-anan-na-aduasuon-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 192177532 | ɔpepem ɔha ne aduokron mienu ka ho mpem ɔha ne aduoson nson ka ho ahanum ne aduasa mienu | mpepepem-ɔha-na-aduakron-abien-na-mpem-ɔha-na-mpem-aduasuon-asuon-na-aha-anum-na-aduasa-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 551567238670 | ɔpepepem ahanum ne aduonum baako ka ho ɔpepem ahanum ne aduosia nson ka ho mpem ahaanu ne aduasa nwɔtwe ka ho ahansia ne aduoson | mpepepepem-aha-anum-na-aduanum-biako-na-mpepepem-aha-anum-na-aduasia-asuon-na-mpem-aha-abien-na-mpem-aduasa-awɔtwe-na-aha-asia-na-aduasuon | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 52 | aduonum mienu | aduanum-abien | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 682 | ahansia ne aduowɔtwe mienu | aha-asia-na-aduawɔtwe-abien | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 4804 | mpem ɛnan ka ho ahanwɔtwe ne ɛnan | mpem-anan-na-aha-awɔtwe-na-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 1549430 | ɔpepem ka ho mpem ahanum ne aduanan nkron ka ho ahanan ne aduasa | ɔpepepem-koro-na-mpem-aha-anum-na-mpem-aduanan-akron-na-aha-anan-na-aduasa | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 966955032 | ɔpepem ahankron ne aduosia nsia ka ho mpem ahankron ne aduonum enum ka ho aduasa mienu | mpepepem-aha-akron-na-aduasia-asia-na-mpem-aha-akron-na-mpem-aduanum-anum-na-aduasa-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 339808290570 | ɔpepepem ahaasa ne aduasa nkron ka ho ɔpepem ahanwɔtwe ne nwɔtwe ka ho mpem ahaanu ne aduokron ka ho ahanum ne aduoson | mpepepepem-aha-abiasa-na-aduasa-akron-na-mpepepem-aha-awɔtwe-na-awɔtwe-na-mpem-aha-abien-na-mpem-aduakron-na-aha-anum-na-aduasuon | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 36 | aduasa nsia | aduasa-asia | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 14624 | mpem dunan ka ho ahansia ne aduonu ɛnan | mpem-du-anan-na-aha-asia-na-aduonu-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 999666 | mpem ahankron ne aduokron nkron ka ho ahansia ne aduosia nsia | mpem-aha-akron-na-mpem-aduakron-akron-na-aha-asia-na-aduasia-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 254351348 | ɔpepem ahaanu ne aduonum ɛnan ka ho mpem ahaasa ne aduonum baako ka ho ahaasa ne aduanan nwɔtwe | mpepepem-aha-abien-na-aduanum-anan-na-mpem-aha-abiasa-na-mpem-aduanum-biako-na-aha-abiasa-na-aduanan-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 324638818630 | ɔpepepem ahaasa ne aduonu ɛnan ka ho ɔpepem ahansia ne aduasa nwɔtwe ka ho mpem ahanwɔtwe ne dunwɔtwe ka ho ahansia ne aduasa | mpepepepem-aha-abiasa-na-aduonu-anan-na-mpepepem-aha-asia-na-aduasa-awɔtwe-na-mpem-aha-awɔtwe-na-mpem-du-awɔtwe-na-aha-asia-na-aduasa | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 24 | aduonu ɛnan | aduonu-anan | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 994 | ahankron ne aduokron ɛnan | aha-akron-na-aduakron-anan | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 29532 | mpem aduonu nkron ka ho ahanum ne aduasa mienu | mpem-aduonu-akron-na-aha-anum-na-aduasa-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 2427822 | ɔpepem mienu ka ho mpem ahanan ne aduonu nson ka ho ahanwɔtwe ne aduonu mienu | mpepepem-abien-na-mpem-aha-anan-na-mpem-aduonu-asuon-na-aha-awɔtwe-na-aduonu-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 749611280 | ɔpepem ahanson ne aduanan nkron ka ho mpem ahansia ne du baako ka ho ahaanu ne aduowɔtwe | mpepepem-aha-asuon-na-aduanan-akron-na-mpem-aha-asia-na-mpem-du-biako-na-aha-abien-na-aduawɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 623046688962 | ɔpepepem ahansia ne aduonu miɛnsa ka ho ɔpepem aduanan nsia ka ho mpem ahansia ne aduowɔtwe nwɔtwe ka ho ahankron ne aduosia mienu | mpepepepem-aha-asia-na-aduonu-abiasa-na-mpepepem-aduanan-asia-na-mpem-aha-asia-na-mpem-aduawɔtwe-awɔtwe-na-aha-akron-na-aduasia-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 64 | aduosia ɛnan | aduasia-anan | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 10968 | mpem du ka ho ahankron ne aduosia nwɔtwe | mpem-du-na-aha-akron-na-aduasia-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 4884522 | ɔpepem ɛnan ka ho mpem ahanwɔtwe ne aduowɔtwe ɛnan ka ho ahanum ne aduonu mienu | mpepepem-anan-na-mpem-aha-awɔtwe-na-mpem-aduawɔtwe-anan-na-aha-anum-na-aduonu-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 642683756 | ɔpepem ahansia ne aduanan mienu ka ho mpem ahansia ne aduowɔtwe miɛnsa ka ho ahanson ne aduonum nsia | mpepepem-aha-asia-na-aduanan-abien-na-mpem-aha-asia-na-mpem-aduawɔtwe-abiasa-na-aha-asuon-na-aduanum-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 263643234686 | ɔpepepem ahaanu ne aduosia miɛnsa ka ho ɔpepem ahansia ne aduanan miɛnsa ka ho mpem ahaanu ne aduasa ɛnan ka ho ahansia ne aduowɔtwe nsia | mpepepepem-aha-abien-na-aduasia-abiasa-na-mpepepem-aha-asia-na-aduanan-abiasa-na-mpem-aha-abien-na-mpem-aduasa-anan-na-aha-asia-na-aduawɔtwe-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 482 | ahanan ne aduowɔtwe mienu | aha-anan-na-aduawɔtwe-abien | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 26324 | mpem aduonu nsia ka ho ahaasa ne aduonu ɛnan | mpem-aduonu-asia-na-aha-abiasa-na-aduonu-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 9416038 | ɔpepem nkron ka ho mpem ahanan ne dunsia ka ho aduasa nwɔtwe | mpepepem-akron-na-mpem-aha-anan-na-mpem-du-asia-na-aduasa-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 565402376 | ɔpepem ahanum ne aduosia enum ka ho mpem ahanan ne mienu ka ho ahaasa ne aduoson nsia | mpepepem-aha-anum-na-aduasia-anum-na-mpem-aha-anan-na-mpem-abien-na-aha-abiasa-na-aduasuon-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 785078067066 | ɔpepepem ahanson ne aduowɔtwe enum ka ho ɔpepem aduoson nwɔtwe ka ho mpem aduosia nson ka ho aduosia nsia | mpepepepem-aha-asuon-na-aduawɔtwe-anum-na-mpepepem-aduasuon-awɔtwe-na-mpem-aduasia-asuon-na-aduasia-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 798 | ahanson ne aduokron nwɔtwe | aha-asuon-na-aduakron-awɔtwe | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 42288 | mpem aduanan mienu ka ho ahaanu ne aduowɔtwe nwɔtwe | mpem-aduanan-abien-na-aha-abien-na-aduawɔtwe-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 6326370 | ɔpepem nsia ka ho mpem ahaasa ne aduonu nsia ka ho ahaasa ne aduoson | mpepepem-asia-na-mpem-aha-abiasa-na-mpem-aduonu-asia-na-aha-abiasa-na-aduasuon | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 200002020 | ɔpepem ahaanu ka ho mpem mienu ka ho aduonu | mpepepem-aha-abien-na-mpem-abien-na-aduonu | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 570149832374 | ɔpepepem ahanum ne aduoson ka ho ɔpepem ɔha ne aduanan nkron ka ho mpem ahanwɔtwe ne aduasa mienu ka ho ahaasa ne aduoson ɛnan | mpepepepem-aha-anum-na-aduasuon-na-mpepepem-ɔha-na-aduanan-akron-na-mpem-aha-awɔtwe-na-mpem-aduasa-abien-na-aha-abiasa-na-aduasuon-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 48 | aduanan nwɔtwe | aduanan-awɔtwe | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 730 | ahanson ne aduasa | aha-asuon-na-aduasa | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 27052 | mpem aduonu nson ka ho aduonum mienu | mpem-aduonu-asuon-na-aduanum-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 524446 | mpem ahanum ne aduonu ɛnan ka ho ahanan ne aduanan nsia | mpem-aha-anum-na-mpem-aduonu-anan-na-aha-anan-na-aduanan-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 943709184 | ɔpepem ahankron ne aduanan miɛnsa ka ho mpem ahanson ne nkron ka ho ɔha ne aduowɔtwe ɛnan | mpepepem-aha-akron-na-aduanan-abiasa-na-mpem-aha-asuon-na-mpem-akron-na-ɔha-na-aduawɔtwe-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 87661261618 | ɔpepepem aduowɔtwe nson ka ho ɔpepem ahansia ne aduosia baako ka ho mpem ahaanu ne aduosia baako ka ho ahansia ne dunwɔtwe | mpepepepem-aduawɔtwe-asuon-na-mpepepem-aha-asia-na-aduasia-biako-na-mpem-aha-abien-na-mpem-aduasia-biako-na-aha-asia-na-du-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 998 | ahankron ne aduokron nwɔtwe | aha-akron-na-aduakron-awɔtwe | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 1672 | apem ka ho ahansia ne aduoson mienu | apem-na-aha-asia-na-aduasuon-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 9472410 | ɔpepem nkron ka ho mpem ahanan ne aduoson mienu ka ho ahanan ne du | mpepepem-akron-na-mpem-aha-anan-na-mpem-aduasuon-abien-na-aha-anan-na-du | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 192648540 | ɔpepem ɔha ne aduokron mienu ka ho mpem ahansia ne aduanan nwɔtwe ka ho ahanum ne aduanan | mpepepem-ɔha-na-aduakron-abien-na-mpem-aha-asia-na-mpem-aduanan-awɔtwe-na-aha-anum-na-aduanan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 921549914350 | ɔpepepem ahankron ne aduonu baako ka ho ɔpepem ahanum ne aduanan nkron ka ho mpem ahankron ne dunan ka ho ahaasa ne aduonum | mpepepepem-aha-akron-na-aduonu-biako-na-mpepepem-aha-anum-na-aduanan-akron-na-mpem-aha-akron-na-mpem-du-anan-na-aha-abiasa-na-aduanum | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 56 | aduonum nsia | aduanum-asia | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 954 | ahankron ne aduonum ɛnan | aha-akron-na-aduanum-anan | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 75300 | mpem aduoson enum ka ho ahaasa | mpem-aduasuon-anum-na-aha-abiasa | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 2206550 | ɔpepem mienu ka ho mpem ahaanu ne nsia ka ho ahanum ne aduonum | mpepepem-abien-na-mpem-aha-abien-na-mpem-asia-na-aha-anum-na-aduanum | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 52396536 | ɔpepem aduonum mienu ka ho mpem ahaasa ne aduokron nsia ka ho ahanum ne aduasa nsia | mpepepem-aduanum-abien-na-mpem-aha-abiasa-na-mpem-aduakron-asia-na-aha-anum-na-aduasa-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 579085519850 | ɔpepepem ahanum ne aduoson nkron ka ho ɔpepem aduowɔtwe enum ka ho mpem ahanum ne dunkron ka ho ahanwɔtwe ne aduonum | mpepepepem-aha-anum-na-aduasuon-akron-na-mpepepem-aduawɔtwe-anum-na-mpem-aha-anum-na-mpem-du-akron-na-aha-awɔtwe-na-aduanum | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 710 | ahanson ne du | aha-asuon-na-du | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 76032 | mpem aduoson nsia ka ho aduasa mienu | mpem-aduasuon-asia-na-aduasa-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 6477394 | ɔpepem nsia ka ho mpem ahanan ne aduoson nson ka ho ahaasa ne aduokron ɛnan | mpepepem-asia-na-mpem-aha-anan-na-mpem-aduasuon-asuon-na-aha-abiasa-na-aduakron-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 655338452 | ɔpepem ahansia ne aduonum enum ka ho mpem ahaasa ne aduasa nwɔtwe ka ho ahanan ne aduonum mienu | mpepepem-aha-asia-na-aduanum-anum-na-mpem-aha-abiasa-na-mpem-aduasa-awɔtwe-na-aha-anan-na-aduanum-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 376926392358 | ɔpepepem ahaasa ne aduoson nsia ka ho ɔpepem ahankron ne aduonu nsia ka ho mpem ahaasa ne aduokron mienu ka ho ahaasa ne aduonum nwɔtwe | mpepepepem-aha-abiasa-na-aduasuon-asia-na-mpepepem-aha-akron-na-aduonu-asia-na-mpem-aha-abiasa-na-mpem-aduakron-abien-na-aha-abiasa-na-aduanum-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 72 | aduoson mienu | aduasuon-abien | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 746 | ahanson ne aduanan nsia | aha-asuon-na-aduanan-asia | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 220 | ahaanu ne aduonu | aha-abien-na-aduonu | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 8373518 | ɔpepem nwɔtwe ka ho mpem ahaasa ne aduoson miɛnsa ka ho ahanum ne dunwɔtwe | mpepepem-awɔtwe-na-mpem-aha-abiasa-na-mpem-aduasuon-abiasa-na-aha-anum-na-du-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 783839984 | ɔpepem ahanson ne aduowɔtwe miɛnsa ka ho mpem ahanwɔtwe ne aduasa nkron ka ho ahankron ne aduowɔtwe ɛnan | mpepepem-aha-asuon-na-aduawɔtwe-abiasa-na-mpem-aha-awɔtwe-na-mpem-aduasa-akron-na-aha-akron-na-aduawɔtwe-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 412484295074 | ɔpepepem ahanan ne dumienu ka ho ɔpepem ahanan ne aduowɔtwe ɛnan ka ho mpem ahaanu ne aduokron enum ka ho aduoson ɛnan | mpepepepem-aha-anan-na-du-abien-na-mpepepem-aha-anan-na-aduawɔtwe-anan-na-mpem-aha-abien-na-mpem-aduakron-anum-na-aduasuon-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 622 | ahansia ne aduonu mienu | aha-asia-na-aduonu-abien | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 30872 | mpem aduasa ka ho ahanwɔtwe ne aduoson mienu | mpem-aduasa-na-aha-awɔtwe-na-aduasuon-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 5769354 | ɔpepem enum ka ho mpem ahanson ne aduosia nkron ka ho ahaasa ne aduonum ɛnan | mpepepem-anum-na-mpem-aha-asuon-na-mpem-aduasia-akron-na-aha-abiasa-na-aduanum-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 157618508 | ɔpepem ɔha ne aduonum nson ka ho mpem ahansia ne dunwɔtwe ka ho ahanum ne nwɔtwe | mpepepem-ɔha-na-aduanum-asuon-na-mpem-aha-asia-na-mpem-du-awɔtwe-na-aha-anum-na-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 974320186462 | ɔpepepem ahankron ne aduoson ɛnan ka ho ɔpepem ahaasa ne aduonu ka ho mpem ɔha ne aduowɔtwe nsia ka ho ahanan ne aduosia mienu | mpepepepem-aha-akron-na-aduasuon-anan-na-mpepepem-aha-abiasa-na-aduonu-na-mpem-ɔha-na-mpem-aduawɔtwe-asia-na-aha-anan-na-aduasia-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 626 | ahansia ne aduonu nsia | aha-asia-na-aduonu-asia | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 42836 | mpem aduanan mienu ka ho ahanwɔtwe ne aduasa nsia | mpem-aduanan-abien-na-aha-awɔtwe-na-aduasa-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 4750150 | ɔpepem ɛnan ka ho mpem ahanson ne aduonum ka ho ɔha ne aduonum | mpepepem-anan-na-mpem-aha-asuon-na-mpem-aduanum-na-ɔha-na-aduanum | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 579496680 | ɔpepem ahanum ne aduoson nkron ka ho mpem ahanan ne aduokron nsia ka ho ahansia ne aduowɔtwe | mpepepem-aha-anum-na-aduasuon-akron-na-mpem-aha-anan-na-mpem-aduakron-asia-na-aha-asia-na-aduawɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 603873627226 | ɔpepepem ahansia ne miɛnsa ka ho ɔpepem ahanwɔtwe ne aduoson miɛnsa ka ho mpem ahansia ne aduonu nson ka ho ahaanu ne aduonu nsia | mpepepepem-aha-asia-na-abiasa-na-mpepepem-aha-awɔtwe-na-aduasuon-abiasa-na-mpem-aha-asia-na-mpem-aduonu-asuon-na-aha-abien-na-aduonu-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 44 | aduanan ɛnan | aduanan-anan | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 390 | ahaasa ne aduokron | aha-abiasa-na-aduakron | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 39216 | mpem aduasa nkron ka ho ahaanu ne dunsia | mpem-aduasa-akron-na-aha-abien-na-du-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 8760386 | ɔpepem nwɔtwe ka ho mpem ahanson ne aduosia ka ho ahaasa ne aduowɔtwe nsia | mpepepem-awɔtwe-na-mpem-aha-asuon-na-mpem-aduasia-na-aha-abiasa-na-aduawɔtwe-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 28697540 | ɔpepem aduonu nwɔtwe ka ho mpem ahansia ne aduokron nson ka ho ahanum ne aduanan | mpepepem-aduonu-awɔtwe-na-mpem-aha-asia-na-mpem-aduakron-asuon-na-aha-anum-na-aduanan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 160169819542 | ɔpepepem ɔha ne aduosia ka ho ɔpepem ɔha ne aduosia nkron ka ho mpem ahanwɔtwe ne dunkron ka ho ahanum ne aduanan mienu | mpepepepem-ɔha-na-aduasia-na-mpepepem-ɔha-na-aduasia-akron-na-mpem-aha-awɔtwe-na-mpem-du-akron-na-aha-anum-na-aduanan-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 68 | aduosia nwɔtwe | aduasia-awɔtwe | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 658 | ahansia ne aduonum nwɔtwe | aha-asia-na-aduanum-awɔtwe | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 94572 | mpem aduokron ɛnan ka ho ahanum ne aduoson mienu | mpem-aduakron-anan-na-aha-anum-na-aduasuon-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 1998206 | ɔpepem ka ho mpem ahankron ne aduokron nwɔtwe ka ho ahaanu ne nsia | ɔpepepem-koro-na-mpem-aha-akron-na-mpem-aduakron-awɔtwe-na-aha-abien-na-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 423018464 | ɔpepem ahanan ne aduonu miɛnsa ka ho mpem dunwɔtwe ka ho ahanan ne aduosia ɛnan | mpepepem-aha-anan-na-aduonu-abiasa-na-mpem-du-awɔtwe-na-aha-anan-na-aduasia-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 587787609106 | ɔpepepem ahanum ne aduowɔtwe nson ka ho ɔpepem ahanson ne aduowɔtwe nson ka ho mpem ahansia ne nkron ka ho ɔha ne nsia | mpepepepem-aha-anum-na-aduawɔtwe-asuon-na-mpepepem-aha-asuon-na-aduawɔtwe-asuon-na-mpem-aha-asia-na-mpem-akron-na-ɔha-na-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 32 | aduasa mienu | aduasa-abien | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 174 | ɔha ne aduoson ɛnan | ɔha-na-aduasuon-anan | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 37352 | mpem aduasa nson ka ho ahaasa ne aduonum mienu | mpem-aduasa-asuon-na-aha-abiasa-na-aduanum-abien | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 7057658 | ɔpepem nson ka ho mpem aduonum nson ka ho ahansia ne aduonum nwɔtwe | mpepepem-asuon-na-mpem-aduanum-asuon-na-aha-asia-na-aduanum-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 578749756 | ɔpepem ahanum ne aduoson nwɔtwe ka ho mpem ahanson ne aduanan nkron ka ho ahanson ne aduonum nsia | mpepepem-aha-anum-na-aduasuon-awɔtwe-na-mpem-aha-asuon-na-mpem-aduanan-akron-na-aha-asuon-na-aduanum-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 107932625870 | ɔpepepem ɔha ne nson ka ho ɔpepem ahankron ne aduasa mienu ka ho mpem ahansia ne aduonu enum ka ho ahanwɔtwe ne aduoson | mpepepepem-ɔha-na-asuon-na-mpepepem-aha-akron-na-aduasa-abien-na-mpem-aha-asia-na-mpem-aduonu-anum-na-aha-awɔtwe-na-aduasuon | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 274 | ahaanu ne aduoson ɛnan | aha-abien-na-aduasuon-anan | mismatch | Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS). |
| 97508 | mpem aduokron nson ka ho ahanum ne nwɔtwe | mpem-aduakron-asuon-na-aha-anum-na-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 2126006 | ɔpepem mienu ka ho mpem ɔha ne aduonu nsia ka ho nsia | mpepepem-abien-na-mpem-ɔha-na-mpem-aduonu-asia-na-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 484543448 | ɔpepem ahanan ne aduowɔtwe ɛnan ka ho mpem ahanum ne aduanan miɛnsa ka ho ahanan ne aduanan nwɔtwe | mpepepem-aha-anan-na-aduawɔtwe-anan-na-mpem-aha-anum-na-mpem-aduanan-abiasa-na-aha-anan-na-aduanan-awɔtwe | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 147518820554 | ɔpepepem ɔha ne aduanan nson ka ho ɔpepem ahanum ne dunwɔtwe ka ho mpem ahanwɔtwe ne aduonu ka ho ahanum ne aduonum ɛnan | mpepepepem-ɔha-na-aduanan-asuon-na-mpepepem-aha-anum-na-du-awɔtwe-na-mpem-aha-awɔtwe-na-mpem-aduonu-na-aha-anum-na-aduanum-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 92 | aduokron mienu | aduakron-abien | mismatch | Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS). |
| 77920 | mpem aduoson nson ka ho ahankron ne aduonu | mpem-aduasuon-asuon-na-aha-akron-na-aduonu | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 461874 | mpem ahanan ne aduosia baako ka ho ahanwɔtwe ne aduoson ɛnan | mpem-aha-anan-na-mpem-aduasia-biako-na-aha-awɔtwe-na-aduasuon-anan | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |
| 88619956 | ɔpepem aduowɔtwe nwɔtwe ka ho mpem ahansia ne dunkron ka ho ahankron ne aduonum nsia | mpepepem-aduawɔtwe-awɔtwe-na-mpem-aha-asia-na-mpem-du-akron-na-aha-akron-na-aduanum-asia | mismatch | Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md). |

## ur: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/ur.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | صفر | صفر | match | Exact match. |
| 1 | ایک | ایک | match | Exact match. |
| 2 | دو | دو | match | Exact match. |
| 3 | تین | تین | match | Exact match. |
| 4 | چار | چار | match | Exact match. |
| 5 | پانچ | پانچ | match | Exact match. |
| 6 | چھ | چھ | match | Exact match. |
| 7 | سات | سات | match | Exact match. |
| 8 | آٹھ | آٹھ | match | Exact match. |
| 9 | نو | نو | match | Exact match. |
| 10 | دس | دس | match | Exact match. |
| 11 | گیارہ | گیارہ | match | Exact match. |
| 12 | بارہ | بارہ | match | Exact match. |
| 13 | تیرہ | تیرہ | match | Exact match. |
| 14 | چودہ | چودہ | match | Exact match. |
| 15 | پندرہ | پندرہ | match | Exact match. |
| 16 | سولہ | سولہ | match | Exact match. |
| 17 | سترہ | سترہ | match | Exact match. |
| 18 | اٹھارہ | اٹھارہ | match | Exact match. |
| 19 | انیس | انیس | match | Exact match. |
| 20 | بیس | بیس | match | Exact match. |
| 21 | اکیس | اکیس | match | Exact match. |
| 29 | انتیس | انتیس | match | Exact match. |
| 30 | تیس | تیس | match | Exact match. |
| 31 | اکتیس | اکتیس | match | Exact match. |
| 39 | انتالیس | انتالیس | match | Exact match. |
| 40 | چالیس | چالیس | match | Exact match. |
| 41 | اکتالیس | اکتالیس | match | Exact match. |
| 49 | انچاس | انچاس | match | Exact match. |
| 50 | پچاس | پچاس | match | Exact match. |
| 51 | اکیاون | اکیاون | match | Exact match. |
| 59 | انسٹھ | انسٹھ | match | Exact match. |
| 60 | ساٹھ | ساٹھ | match | Exact match. |
| 61 | اکسٹھ | اکسٹھ | match | Exact match. |
| 69 | انہتر | انہتر | match | Exact match. |
| 70 | ستر | ستر | match | Exact match. |
| 71 | اکہتر | اکہتر | match | Exact match. |
| 79 | انیاسی | انیاسی | match | Exact match. |
| 80 | اسی | اسی | match | Exact match. |
| 81 | اکیاسی | اکیاسی | match | Exact match. |
| 89 | نواسی | نواسی | match | Exact match. |
| 90 | نوے | نوے | match | Exact match. |
| 91 | اکیانوے | اکیانوے | match | Exact match. |
| 99 | ننانوے | ننانوے | match | Exact match. |
| 100 | ایک سو | ایک سو | match | Exact match. |
| 101 | ایک سو ایک | ایک سو ایک | match | Exact match. |
| 199 | ایک سو ننانوے | ایک سو ننانوے | match | Exact match. |
| 200 | دو سو | دو سو | match | Exact match. |
| 201 | دو سو ایک | دو سو ایک | match | Exact match. |
| 499 | چار سو ننانوے | چار سو ننانوے | match | Exact match. |
| 500 | پانچ سو | پانچ سو | match | Exact match. |
| 501 | پانچ سو ایک | پانچ سو ایک | match | Exact match. |
| 599 | پانچ سو ننانوے | پانچ سو ننانوے | match | Exact match. |
| 600 | چھ سو | چھ سو | match | Exact match. |
| 601 | چھ سو ایک | چھ سو ایک | match | Exact match. |
| 899 | آٹھ سو ننانوے | آٹھ سو ننانوے | match | Exact match. |
| 900 | نو سو | نو سو | match | Exact match. |
| 901 | نو سو ایک | نو سو ایک | match | Exact match. |
| 999 | نو سو ننانوے | نو سو ننانوے | match | Exact match. |
| 1000 | ایک ہزار | ایک ہزار | match | Exact match. |
| 1001 | ایک ہزار ایک | ایک ہزار ایک | match | Exact match. |
| 9999 | نو ہزار نو سو ننانوے | نو ہزار نو سو ننانوے | match | Exact match. |
| 10000 | دس ہزار | دس ہزار | match | Exact match. |
| 10001 | دس ہزار ایک | دس ہزار ایک | match | Exact match. |
| 19999 | انیس ہزار نو سو ننانوے | انیس ہزار نو سو ننانوے | match | Exact match. |
| 20000 | بیس ہزار | بیس ہزار | match | Exact match. |
| 20001 | بیس ہزار ایک | بیس ہزار ایک | match | Exact match. |
| 20999 | بیس ہزار نو سو ننانوے | بیس ہزار نو سو ننانوے | match | Exact match. |
| 21000 | اکیس ہزار | اکیس ہزار | match | Exact match. |
| 21001 | اکیس ہزار ایک | اکیس ہزار ایک | match | Exact match. |
| 79999 | انیاسی ہزار نو سو ننانوے | انیاسی ہزار نو سو ننانوے | match | Exact match. |
| 80000 | اسی ہزار | اسی ہزار | match | Exact match. |
| 80001 | اسی ہزار ایک | اسی ہزار ایک | match | Exact match. |
| 99999 | ننانوے ہزار نو سو ننانوے | ننانوے ہزار نو سو ننانوے | match | Exact match. |
| 100000 | ایک لاکھ | ایک لاکھ | match | Exact match. |
| 100001 | ایک لاکھ ایک | ایک لاکھ ایک | match | Exact match. |
| 199999 | ایک لاکھ ننانوے ہزار نو سو ننانوے | ایک لاکھ ننانوے ہزار نو سو ننانوے | match | Exact match. |
| 200000 | دو لاکھ | دو لاکھ | match | Exact match. |
| 200001 | دو لاکھ ایک | دو لاکھ ایک | match | Exact match. |
| 999999 | نو لاکھ ننانوے ہزار نو سو ننانوے | نو لاکھ ننانوے ہزار نو سو ننانوے | match | Exact match. |
| 1000000 | دس لاکھ | دس لاکھ | match | Exact match. |
| 1000001 | دس لاکھ ایک | دس لاکھ ایک | match | Exact match. |
| 9999999 | ننانوے لاکھ ننانوے ہزار نو سو ننانوے | ننانوے لاکھ ننانوے ہزار نو سو ننانوے | match | Exact match. |
| 10000000 | ایک کروڑ | ایک کروڑ | match | Exact match. |
| 10000001 | ایک کروڑ ایک | ایک کروڑ ایک | match | Exact match. |
| 99999999 | نو کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | نو کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | match | Exact match. |
| 100000000 | دس کروڑ | دس کروڑ | match | Exact match. |
| 100000001 | دس کروڑ ایک | دس کروڑ ایک | match | Exact match. |
| 999999999 | ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | match | Exact match. |
| 1000000000 | ایک سو کروڑ | ایک ارب | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 1000000001 | ایک سو کروڑ ایک | ایک ارب ایک | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 9999999999 | نو سو ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | نو ارب ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 10000000000 | ایک ہزار کروڑ | دس ارب | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 10000000001 | ایک ہزار کروڑ ایک | دس ارب ایک | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 99999999999 | نو ہزار نو سو ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | ننانوے ارب ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 100000000000 | دس ہزار کروڑ | ایک کھرب | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 100000000001 | دس ہزار کروڑ ایک | ایک کھرب ایک | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 999999999999 | ننانوے ہزار نو سو ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | نو کھرب ننانوے ارب ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 606 | چھ سو چھ | چھ سو چھ | match | Exact match. |
| 28968 | اٹھائیس ہزار نو سو اڑسٹھ | اٹھائیس ہزار نو سو اڑسٹھ | match | Exact match. |
| 9804474 | اٹھانوے لاکھ چار ہزار چار سو چوہتر | اٹھانوے لاکھ چار ہزار چار سو چوہتر | match | Exact match. |
| 192177532 | انیس کروڑ اکیس لاکھ ستہتر ہزار پانچ سو بتیس | انیس کروڑ اکیس لاکھ ستہتر ہزار پانچ سو بتیس | match | Exact match. |
| 551567238670 | پچپن ہزار ایک سو چھپن کروڑ بہتر لاکھ اڑتیس ہزار چھ سو ستر | پانچ کھرب اکیاون ارب چھپن کروڑ بہتر لاکھ اڑتیس ہزار چھ سو ستر | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 52 | باون | باون | match | Exact match. |
| 682 | چھ سو بیاسی | چھ سو بیاسی | match | Exact match. |
| 4804 | چار ہزار آٹھ سو چار | چار ہزار آٹھ سو چار | match | Exact match. |
| 1549430 | پندرہ لاکھ انچاس ہزار چار سو تیس | پندرہ لاکھ انچاس ہزار چار سو تیس | match | Exact match. |
| 966955032 | چھیانوے کروڑ انہتر لاکھ پچپن ہزار بتیس | چھیانوے کروڑ انہتر لاکھ پچپن ہزار بتیس | match | Exact match. |
| 339808290570 | تینتیس ہزار نو سو اسی کروڑ بیاسی لاکھ نوے ہزار پانچ سو ستر | تین کھرب انتالیس ارب اسی کروڑ بیاسی لاکھ نوے ہزار پانچ سو ستر | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 36 | چھتیس | چھتیس | match | Exact match. |
| 14624 | چودہ ہزار چھ سو چوبیس | چودہ ہزار چھ سو چوبیس | match | Exact match. |
| 999666 | نو لاکھ ننانوے ہزار چھ سو چھیاسٹھ | نو لاکھ ننانوے ہزار چھ سو چھیاسٹھ | match | Exact match. |
| 254351348 | پچیس کروڑ تینتالیس لاکھ اکیاون ہزار تین سو اڑتالیس | پچیس کروڑ تینتالیس لاکھ اکیاون ہزار تین سو اڑتالیس | match | Exact match. |
| 324638818630 | بتیس ہزار چار سو تریسٹھ کروڑ اٹھاسی لاکھ اٹھارہ ہزار چھ سو تیس | تین کھرب چوبیس ارب تریسٹھ کروڑ اٹھاسی لاکھ اٹھارہ ہزار چھ سو تیس | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 24 | چوبیس | چوبیس | match | Exact match. |
| 994 | نو سو چورانوے | نو سو چورانوے | match | Exact match. |
| 29532 | انتیس ہزار پانچ سو بتیس | انتیس ہزار پانچ سو بتیس | match | Exact match. |
| 2427822 | چوبیس لاکھ ستائیس ہزار آٹھ سو بائیس | چوبیس لاکھ ستائیس ہزار آٹھ سو بائیس | match | Exact match. |
| 749611280 | چوہتر کروڑ چھیانوے لاکھ گیارہ ہزار دو سو اسی | چوہتر کروڑ چھیانوے لاکھ گیارہ ہزار دو سو اسی | match | Exact match. |
| 623046688962 | باسٹھ ہزار تین سو چار کروڑ چھیاسٹھ لاکھ اٹھاسی ہزار نو سو باسٹھ | چھ کھرب تئیس ارب چار کروڑ چھیاسٹھ لاکھ اٹھاسی ہزار نو سو باسٹھ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 64 | چونسٹھ | چونسٹھ | match | Exact match. |
| 10968 | دس ہزار نو سو اڑسٹھ | دس ہزار نو سو اڑسٹھ | match | Exact match. |
| 4884522 | اڑتالیس لاکھ چوراسی ہزار پانچ سو بائیس | اڑتالیس لاکھ چوراسی ہزار پانچ سو بائیس | match | Exact match. |
| 642683756 | چونسٹھ کروڑ چھبیس لاکھ تراسی ہزار سات سو چھپن | چونسٹھ کروڑ چھبیس لاکھ تراسی ہزار سات سو چھپن | match | Exact match. |
| 263643234686 | چھبیس ہزار تین سو چونسٹھ کروڑ بتیس لاکھ چونتیس ہزار چھ سو چھیاسی | دو کھرب تریسٹھ ارب چونسٹھ کروڑ بتیس لاکھ چونتیس ہزار چھ سو چھیاسی | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 482 | چار سو بیاسی | چار سو بیاسی | match | Exact match. |
| 26324 | چھبیس ہزار تین سو چوبیس | چھبیس ہزار تین سو چوبیس | match | Exact match. |
| 9416038 | چورانوے لاکھ سولہ ہزار اڑتیس | چورانوے لاکھ سولہ ہزار اڑتیس | match | Exact match. |
| 565402376 | چھپن کروڑ چون لاکھ دو ہزار تین سو چھہتر | چھپن کروڑ چون لاکھ دو ہزار تین سو چھہتر | match | Exact match. |
| 785078067066 | اٹھہتر ہزار پانچ سو سات کروڑ اسی لاکھ سڑسٹھ ہزار چھیاسٹھ | سات کھرب پچاسی ارب سات کروڑ اسی لاکھ سڑسٹھ ہزار چھیاسٹھ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 798 | سات سو اٹھانوے | سات سو اٹھانوے | match | Exact match. |
| 42288 | بیالیس ہزار دو سو اٹھاسی | بیالیس ہزار دو سو اٹھاسی | match | Exact match. |
| 6326370 | تریسٹھ لاکھ چھبیس ہزار تین سو ستر | تریسٹھ لاکھ چھبیس ہزار تین سو ستر | match | Exact match. |
| 200002020 | بیس کروڑ دو ہزار بیس | بیس کروڑ دو ہزار بیس | match | Exact match. |
| 570149832374 | ستاون ہزار چودہ کروڑ اٹھانوے لاکھ بتیس ہزار تین سو چوہتر | پانچ کھرب ستر ارب چودہ کروڑ اٹھانوے لاکھ بتیس ہزار تین سو چوہتر | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 48 | اڑتالیس | اڑتالیس | match | Exact match. |
| 730 | سات سو تیس | سات سو تیس | match | Exact match. |
| 27052 | ستائیس ہزار باون | ستائیس ہزار باون | match | Exact match. |
| 524446 | پانچ لاکھ چوبیس ہزار چار سو چھیالیس | پانچ لاکھ چوبیس ہزار چار سو چھیالیس | match | Exact match. |
| 943709184 | چورانوے کروڑ سینتیس لاکھ نو ہزار ایک سو چوراسی | چورانوے کروڑ سینتیس لاکھ نو ہزار ایک سو چوراسی | match | Exact match. |
| 87661261618 | آٹھ ہزار سات سو چھیاسٹھ کروڑ بارہ لاکھ اکسٹھ ہزار چھ سو اٹھارہ | ستاسی ارب چھیاسٹھ کروڑ بارہ لاکھ اکسٹھ ہزار چھ سو اٹھارہ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 998 | نو سو اٹھانوے | نو سو اٹھانوے | match | Exact match. |
| 1672 | ایک ہزار چھ سو بہتر | ایک ہزار چھ سو بہتر | match | Exact match. |
| 9472410 | چورانوے لاکھ بہتر ہزار چار سو دس | چورانوے لاکھ بہتر ہزار چار سو دس | match | Exact match. |
| 192648540 | انیس کروڑ چھبیس لاکھ اڑتالیس ہزار پانچ سو چالیس | انیس کروڑ چھبیس لاکھ اڑتالیس ہزار پانچ سو چالیس | match | Exact match. |
| 921549914350 | بانوے ہزار ایک سو چون کروڑ ننانوے لاکھ چودہ ہزار تین سو پچاس | نو کھرب اکیس ارب چون کروڑ ننانوے لاکھ چودہ ہزار تین سو پچاس | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 56 | چھپن | چھپن | match | Exact match. |
| 954 | نو سو چون | نو سو چون | match | Exact match. |
| 75300 | پچہتر ہزار تین سو | پچہتر ہزار تین سو | match | Exact match. |
| 2206550 | بائیس لاکھ چھ ہزار پانچ سو پچاس | بائیس لاکھ چھ ہزار پانچ سو پچاس | match | Exact match. |
| 52396536 | پانچ کروڑ تئیس لاکھ چھیانوے ہزار پانچ سو چھتیس | پانچ کروڑ تئیس لاکھ چھیانوے ہزار پانچ سو چھتیس | match | Exact match. |
| 579085519850 | ستاون ہزار نو سو آٹھ کروڑ پچپن لاکھ انیس ہزار آٹھ سو پچاس | پانچ کھرب انیاسی ارب آٹھ کروڑ پچپن لاکھ انیس ہزار آٹھ سو پچاس | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 710 | سات سو دس | سات سو دس | match | Exact match. |
| 76032 | چھہتر ہزار بتیس | چھہتر ہزار بتیس | match | Exact match. |
| 6477394 | چونسٹھ لاکھ ستہتر ہزار تین سو چورانوے | چونسٹھ لاکھ ستہتر ہزار تین سو چورانوے | match | Exact match. |
| 655338452 | پینسٹھ کروڑ تریپن لاکھ اڑتیس ہزار چار سو باون | پینسٹھ کروڑ تریپن لاکھ اڑتیس ہزار چار سو باون | match | Exact match. |
| 376926392358 | سینتیس ہزار چھ سو بانوے کروڑ تریسٹھ لاکھ بانوے ہزار تین سو اٹھاون | تین کھرب چھہتر ارب بانوے کروڑ تریسٹھ لاکھ بانوے ہزار تین سو اٹھاون | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 72 | بہتر | بہتر | match | Exact match. |
| 746 | سات سو چھیالیس | سات سو چھیالیس | match | Exact match. |
| 220 | دو سو بیس | دو سو بیس | match | Exact match. |
| 8373518 | تراسی لاکھ تہتر ہزار پانچ سو اٹھارہ | تراسی لاکھ تہتر ہزار پانچ سو اٹھارہ | match | Exact match. |
| 783839984 | اٹھہتر کروڑ اڑتیس لاکھ انتالیس ہزار نو سو چوراسی | اٹھہتر کروڑ اڑتیس لاکھ انتالیس ہزار نو سو چوراسی | match | Exact match. |
| 412484295074 | اکتالیس ہزار دو سو اڑتالیس کروڑ بیالیس لاکھ پچانوے ہزار چوہتر | چار کھرب بارہ ارب اڑتالیس کروڑ بیالیس لاکھ پچانوے ہزار چوہتر | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 622 | چھ سو بائیس | چھ سو بائیس | match | Exact match. |
| 30872 | تیس ہزار آٹھ سو بہتر | تیس ہزار آٹھ سو بہتر | match | Exact match. |
| 5769354 | ستاون لاکھ انہتر ہزار تین سو چون | ستاون لاکھ انہتر ہزار تین سو چون | match | Exact match. |
| 157618508 | پندرہ کروڑ چھہتر لاکھ اٹھارہ ہزار پانچ سو آٹھ | پندرہ کروڑ چھہتر لاکھ اٹھارہ ہزار پانچ سو آٹھ | match | Exact match. |
| 974320186462 | ستانوے ہزار چار سو بتیس کروڑ ایک لاکھ چھیاسی ہزار چار سو باسٹھ | نو کھرب چوہتر ارب بتیس کروڑ ایک لاکھ چھیاسی ہزار چار سو باسٹھ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 626 | چھ سو چھبیس | چھ سو چھبیس | match | Exact match. |
| 42836 | بیالیس ہزار آٹھ سو چھتیس | بیالیس ہزار آٹھ سو چھتیس | match | Exact match. |
| 4750150 | سینتالیس لاکھ پچاس ہزار ایک سو پچاس | سینتالیس لاکھ پچاس ہزار ایک سو پچاس | match | Exact match. |
| 579496680 | ستاون کروڑ چورانوے لاکھ چھیانوے ہزار چھ سو اسی | ستاون کروڑ چورانوے لاکھ چھیانوے ہزار چھ سو اسی | match | Exact match. |
| 603873627226 | ساٹھ ہزار تین سو ستاسی کروڑ چھتیس لاکھ ستائیس ہزار دو سو چھبیس | چھ کھرب تین ارب ستاسی کروڑ چھتیس لاکھ ستائیس ہزار دو سو چھبیس | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 44 | چوالیس | چوالیس | match | Exact match. |
| 390 | تین سو نوے | تین سو نوے | match | Exact match. |
| 39216 | انتالیس ہزار دو سو سولہ | انتالیس ہزار دو سو سولہ | match | Exact match. |
| 8760386 | ستاسی لاکھ ساٹھ ہزار تین سو چھیاسی | ستاسی لاکھ ساٹھ ہزار تین سو چھیاسی | match | Exact match. |
| 28697540 | دو کروڑ چھیاسی لاکھ ستانوے ہزار پانچ سو چالیس | دو کروڑ چھیاسی لاکھ ستانوے ہزار پانچ سو چالیس | match | Exact match. |
| 160169819542 | سولہ ہزار سولہ کروڑ اٹھانوے لاکھ انیس ہزار پانچ سو بیالیس | ایک کھرب ساٹھ ارب سولہ کروڑ اٹھانوے لاکھ انیس ہزار پانچ سو بیالیس | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 68 | اڑسٹھ | اڑسٹھ | match | Exact match. |
| 658 | چھ سو اٹھاون | چھ سو اٹھاون | match | Exact match. |
| 94572 | چورانوے ہزار پانچ سو بہتر | چورانوے ہزار پانچ سو بہتر | match | Exact match. |
| 1998206 | انیس لاکھ اٹھانوے ہزار دو سو چھ | انیس لاکھ اٹھانوے ہزار دو سو چھ | match | Exact match. |
| 423018464 | بیالیس کروڑ تیس لاکھ اٹھارہ ہزار چار سو چونسٹھ | بیالیس کروڑ تیس لاکھ اٹھارہ ہزار چار سو چونسٹھ | match | Exact match. |
| 587787609106 | اٹھاون ہزار سات سو اٹھہتر کروڑ چھہتر لاکھ نو ہزار ایک سو چھ | پانچ کھرب ستاسی ارب اٹھہتر کروڑ چھہتر لاکھ نو ہزار ایک سو چھ | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 32 | بتیس | بتیس | match | Exact match. |
| 174 | ایک سو چوہتر | ایک سو چوہتر | match | Exact match. |
| 37352 | سینتیس ہزار تین سو باون | سینتیس ہزار تین سو باون | match | Exact match. |
| 7057658 | ستر لاکھ ستاون ہزار چھ سو اٹھاون | ستر لاکھ ستاون ہزار چھ سو اٹھاون | match | Exact match. |
| 578749756 | ستاون کروڑ ستاسی لاکھ انچاس ہزار سات سو چھپن | ستاون کروڑ ستاسی لاکھ انچاس ہزار سات سو چھپن | match | Exact match. |
| 107932625870 | دس ہزار سات سو ترانوے کروڑ چھبیس لاکھ پچیس ہزار آٹھ سو ستر | ایک کھرب سات ارب ترانوے کروڑ چھبیس لاکھ پچیس ہزار آٹھ سو ستر | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 274 | دو سو چوہتر | دو سو چوہتر | match | Exact match. |
| 97508 | ستانوے ہزار پانچ سو آٹھ | ستانوے ہزار پانچ سو آٹھ | match | Exact match. |
| 2126006 | اکیس لاکھ چھبیس ہزار چھ | اکیس لاکھ چھبیس ہزار چھ | match | Exact match. |
| 484543448 | اڑتالیس کروڑ پینتالیس لاکھ تینتالیس ہزار چار سو اڑتالیس | اڑتالیس کروڑ پینتالیس لاکھ تینتالیس ہزار چار سو اڑتالیس | match | Exact match. |
| 147518820554 | چودہ ہزار سات سو اکیاون کروڑ اٹھاسی لاکھ بیس ہزار پانچ سو چون | ایک کھرب سینتالیس ارب اکیاون کروڑ اٹھاسی لاکھ بیس ہزار پانچ سو چون | mismatch | Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 (ur.notes.md). |
| 92 | بانوے | بانوے | match | Exact match. |
| 77920 | ستہتر ہزار نو سو بیس | ستہتر ہزار نو سو بیس | match | Exact match. |
| 461874 | چار لاکھ اکسٹھ ہزار آٹھ سو چوہتر | چار لاکھ اکسٹھ ہزار آٹھ سو چوہتر | match | Exact match. |
| 88619956 | آٹھ کروڑ چھیاسی لاکھ انیس ہزار نو سو چھپن | آٹھ کروڑ چھیاسی لاکھ انیس ہزار نو سو چھپن | match | Exact match. |

## zu: all 200 comparisons

Status: **needs native-speaker review**. [Sources and rule choices](numbers/zu.notes.md).

| Integer | Marra | ICU4J 79.1 | Result | Reason |
|---:|---|---|---|---|
| 0 | iqanda | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1 | kunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2 | kubili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 3 | kuthathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4 | kune | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5 | kuhlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6 | yisithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7 | yisikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8 | yisishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9 | yisishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10 | yishumi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 11 | yishumi nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 12 | yishumi nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 13 | yishumi nantathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14 | yishumi nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 15 | yishumi nanhlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 16 | yishumi nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 17 | yishumi nesikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 18 | yishumi nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19 | yishumi nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20 | amashumi amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21 | amashumi amabili nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29 | amashumi amabili nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30 | amashumi amathathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 31 | amashumi amathathu nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39 | amashumi amathathu nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 40 | amashumi amane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 41 | amashumi amane nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 49 | amashumi amane nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 50 | amashumi amahlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 51 | amashumi amahlanu nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 59 | amashumi amahlanu nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 60 | amashumi ayisithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 61 | amashumi ayisithupha nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 69 | amashumi ayisithupha nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 70 | amashumi ayisikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 71 | amashumi ayisikhombisa nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79 | amashumi ayisikhombisa nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80 | amashumi ayisishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 81 | amashumi ayisishiyagalombili nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 89 | amashumi ayisishiyagalombili nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 90 | amashumi ayisishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 91 | amashumi ayisishiyagalolunye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99 | amashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100 | ikhulu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 101 | ikhulu nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199 | ikhulu namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200 | amakhulu amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 201 | amakhulu amabili nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 499 | amakhulu amane namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 500 | amakhulu amahlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 501 | amakhulu amahlanu nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 599 | amakhulu amahlanu namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 600 | amakhulu ayisithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 601 | amakhulu ayisithupha nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 899 | amakhulu ayisishiyagalombili namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 900 | amakhulu ayisishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 901 | amakhulu ayisishiyagalolunye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999 | amakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000 | inkulungwane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1001 | inkulungwane kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999 | izinkulungwane eziyisishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000 | izinkulungwane eziyishumi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10001 | izinkulungwane eziyishumi kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 19999 | izinkulungwane eziyishumi nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20000 | izinkulungwane ezingamashumi amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20001 | izinkulungwane ezingamashumi amabili kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 20999 | izinkulungwane ezingamashumi amabili kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21000 | izinkulungwane ezingamashumi amabili nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 21001 | izinkulungwane ezingamashumi amabili nanye kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 79999 | izinkulungwane ezingamashumi ayisikhombisa nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80000 | izinkulungwane ezingamashumi ayisishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 80001 | izinkulungwane ezingamashumi ayisishiyagalombili kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999 | izinkulungwane ezingamashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000 | izinkulungwane eziyikhulu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100001 | izinkulungwane eziyikhulu kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 199999 | izinkulungwane eziyikhulu namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200000 | izinkulungwane ezingamakhulu amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200001 | izinkulungwane ezingamakhulu amabili kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999 | izinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000 | isigidi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000001 | isigidi kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999 | izigidi eziyisishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000 | izigidi eziyishumi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000001 | izigidi eziyishumi kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999 | izigidi ezingamashumi ayisishiyagalolunye nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000 | izigidi eziyikhulu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000001 | izigidi eziyikhulu kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999 | izigidi ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000000 | isigidigidi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1000000001 | isigidigidi kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9999999999 | izigidigidi eziyisishiyagalolunye kanye nezigidi ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000000 | izigidigidi eziyishumi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10000000001 | izigidigidi eziyishumi kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 99999999999 | izigidigidi ezingamashumi ayisishiyagalolunye nesishiyagalolunye kanye nezigidi ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000000 | izigidigidi eziyikhulu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 100000000001 | izigidigidi eziyikhulu kanye nanye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999999999999 | izigidigidi ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye nezigidi ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 606 | amakhulu ayisithupha nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28968 | izinkulungwane ezingamashumi amabili nesishiyagalombili kanye namakhulu ayisishiyagalolunye namashumi ayisithupha nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9804474 | izigidi eziyisishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalombili nane kanye namakhulu amane namashumi ayisikhombisa nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192177532 | izigidi eziyikhulu namashumi ayisishiyagalolunye nambili kanye nezinkulungwane eziyikhulu namashumi ayisikhombisa nesikhombisa kanye namakhulu amahlanu namashumi amathathu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 551567238670 | izigidigidi ezingamakhulu amahlanu namashumi amahlanu nanye kanye nezigidi ezingamakhulu amahlanu namashumi ayisithupha nesikhombisa kanye nezinkulungwane ezingamakhulu amabili namashumi amathathu nesishiyagalombili kanye namakhulu ayisithupha namashumi ayisikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52 | amashumi amahlanu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 682 | amakhulu ayisithupha namashumi ayisishiyagalombili nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4804 | izinkulungwane ezine kanye namakhulu ayisishiyagalombili nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1549430 | isigidi kanye nezinkulungwane ezingamakhulu amahlanu namashumi amane nesishiyagalolunye kanye namakhulu amane namashumi amathathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 966955032 | izigidi ezingamakhulu ayisishiyagalolunye namashumi ayisithupha nesithupha kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi amahlanu nanhlanu kanye namashumi amathathu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 339808290570 | izigidigidi ezingamakhulu amathathu namashumi amathathu nesishiyagalolunye kanye nezigidi ezingamakhulu ayisishiyagalombili nesishiyagalombili kanye nezinkulungwane ezingamakhulu amabili namashumi ayisishiyagalolunye kanye namakhulu amahlanu namashumi ayisikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 36 | amashumi amathathu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 14624 | izinkulungwane eziyishumi nane kanye namakhulu ayisithupha namashumi amabili nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 999666 | izinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalolunye kanye namakhulu ayisithupha namashumi ayisithupha nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 254351348 | izigidi ezingamakhulu amabili namashumi amahlanu nane kanye nezinkulungwane ezingamakhulu amathathu namashumi amahlanu nanye kanye namakhulu amathathu namashumi amane nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 324638818630 | izigidigidi ezingamakhulu amathathu namashumi amabili nane kanye nezigidi ezingamakhulu ayisithupha namashumi amathathu nesishiyagalombili kanye nezinkulungwane ezingamakhulu ayisishiyagalombili neshumi nesishiyagalombili kanye namakhulu ayisithupha namashumi amathathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 24 | amashumi amabili nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 994 | amakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 29532 | izinkulungwane ezingamashumi amabili nesishiyagalolunye kanye namakhulu amahlanu namashumi amathathu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2427822 | izigidi ezimbili kanye nezinkulungwane ezingamakhulu amane namashumi amabili nesikhombisa kanye namakhulu ayisishiyagalombili namashumi amabili nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 749611280 | izigidi ezingamakhulu ayisikhombisa namashumi amane nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisithupha neshumi nanye kanye namakhulu amabili namashumi ayisishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 623046688962 | izigidigidi ezingamakhulu ayisithupha namashumi amabili nantathu kanye nezigidi ezingamashumi amane nesithupha kanye nezinkulungwane ezingamakhulu ayisithupha namashumi ayisishiyagalombili nesishiyagalombili kanye namakhulu ayisishiyagalolunye namashumi ayisithupha nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 64 | amashumi ayisithupha nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 10968 | izinkulungwane eziyishumi kanye namakhulu ayisishiyagalolunye namashumi ayisithupha nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4884522 | izigidi ezine kanye nezinkulungwane ezingamakhulu ayisishiyagalombili namashumi ayisishiyagalombili nane kanye namakhulu amahlanu namashumi amabili nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 642683756 | izigidi ezingamakhulu ayisithupha namashumi amane nambili kanye nezinkulungwane ezingamakhulu ayisithupha namashumi ayisishiyagalombili nantathu kanye namakhulu ayisikhombisa namashumi amahlanu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 263643234686 | izigidigidi ezingamakhulu amabili namashumi ayisithupha nantathu kanye nezigidi ezingamakhulu ayisithupha namashumi amane nantathu kanye nezinkulungwane ezingamakhulu amabili namashumi amathathu nane kanye namakhulu ayisithupha namashumi ayisishiyagalombili nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 482 | amakhulu amane namashumi ayisishiyagalombili nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 26324 | izinkulungwane ezingamashumi amabili nesithupha kanye namakhulu amathathu namashumi amabili nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9416038 | izigidi eziyisishiyagalolunye kanye nezinkulungwane ezingamakhulu amane neshumi nesithupha kanye namashumi amathathu nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 565402376 | izigidi ezingamakhulu amahlanu namashumi ayisithupha nanhlanu kanye nezinkulungwane ezingamakhulu amane nambili kanye namakhulu amathathu namashumi ayisikhombisa nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 785078067066 | izigidigidi ezingamakhulu ayisikhombisa namashumi ayisishiyagalombili nanhlanu kanye nezigidi ezingamashumi ayisikhombisa nesishiyagalombili kanye nezinkulungwane ezingamashumi ayisithupha nesikhombisa kanye namashumi ayisithupha nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 798 | amakhulu ayisikhombisa namashumi ayisishiyagalolunye nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42288 | izinkulungwane ezingamashumi amane nambili kanye namakhulu amabili namashumi ayisishiyagalombili nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6326370 | izigidi eziyisithupha kanye nezinkulungwane ezingamakhulu amathathu namashumi amabili nesithupha kanye namakhulu amathathu namashumi ayisikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 200002020 | izigidi ezingamakhulu amabili kanye nezinkulungwane ezimbili kanye namashumi amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 570149832374 | izigidigidi ezingamakhulu amahlanu namashumi ayisikhombisa kanye nezigidi eziyikhulu namashumi amane nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalombili namashumi amathathu nambili kanye namakhulu amathathu namashumi ayisikhombisa nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 48 | amashumi amane nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 730 | amakhulu ayisikhombisa namashumi amathathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 27052 | izinkulungwane ezingamashumi amabili nesikhombisa kanye namashumi amahlanu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 524446 | izinkulungwane ezingamakhulu amahlanu namashumi amabili nane kanye namakhulu amane namashumi amane nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 943709184 | izigidi ezingamakhulu ayisishiyagalolunye namashumi amane nantathu kanye nezinkulungwane ezingamakhulu ayisikhombisa nesishiyagalolunye kanye nekhulu namashumi ayisishiyagalombili nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 87661261618 | izigidigidi ezingamashumi ayisishiyagalombili nesikhombisa kanye nezigidi ezingamakhulu ayisithupha namashumi ayisithupha nanye kanye nezinkulungwane ezingamakhulu amabili namashumi ayisithupha nanye kanye namakhulu ayisithupha neshumi nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 998 | amakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1672 | inkulungwane kanye namakhulu ayisithupha namashumi ayisikhombisa nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 9472410 | izigidi eziyisishiyagalolunye kanye nezinkulungwane ezingamakhulu amane namashumi ayisikhombisa nambili kanye namakhulu amane neshumi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 192648540 | izigidi eziyikhulu namashumi ayisishiyagalolunye nambili kanye nezinkulungwane ezingamakhulu ayisithupha namashumi amane nesishiyagalombili kanye namakhulu amahlanu namashumi amane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 921549914350 | izigidigidi ezingamakhulu ayisishiyagalolunye namashumi amabili nanye kanye nezigidi ezingamakhulu amahlanu namashumi amane nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye neshumi nane kanye namakhulu amathathu namashumi amahlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 56 | amashumi amahlanu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 954 | amakhulu ayisishiyagalolunye namashumi amahlanu nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 75300 | izinkulungwane ezingamashumi ayisikhombisa nanhlanu kanye namakhulu amathathu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2206550 | izigidi ezimbili kanye nezinkulungwane ezingamakhulu amabili nesithupha kanye namakhulu amahlanu namashumi amahlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 52396536 | izigidi ezingamashumi amahlanu nambili kanye nezinkulungwane ezingamakhulu amathathu namashumi ayisishiyagalolunye nesithupha kanye namakhulu amahlanu namashumi amathathu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579085519850 | izigidigidi ezingamakhulu amahlanu namashumi ayisikhombisa nesishiyagalolunye kanye nezigidi ezingamashumi ayisishiyagalombili nanhlanu kanye nezinkulungwane ezingamakhulu amahlanu neshumi nesishiyagalolunye kanye namakhulu ayisishiyagalombili namashumi amahlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 710 | amakhulu ayisikhombisa neshumi | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 76032 | izinkulungwane ezingamashumi ayisikhombisa nesithupha kanye namashumi amathathu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 6477394 | izigidi eziyisithupha kanye nezinkulungwane ezingamakhulu amane namashumi ayisikhombisa nesikhombisa kanye namakhulu amathathu namashumi ayisishiyagalolunye nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 655338452 | izigidi ezingamakhulu ayisithupha namashumi amahlanu nanhlanu kanye nezinkulungwane ezingamakhulu amathathu namashumi amathathu nesishiyagalombili kanye namakhulu amane namashumi amahlanu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 376926392358 | izigidigidi ezingamakhulu amathathu namashumi ayisikhombisa nesithupha kanye nezigidi ezingamakhulu ayisishiyagalolunye namashumi amabili nesithupha kanye nezinkulungwane ezingamakhulu amathathu namashumi ayisishiyagalolunye nambili kanye namakhulu amathathu namashumi amahlanu nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 72 | amashumi ayisikhombisa nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 746 | amakhulu ayisikhombisa namashumi amane nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 220 | amakhulu amabili namashumi amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8373518 | izigidi eziyisishiyagalombili kanye nezinkulungwane ezingamakhulu amathathu namashumi ayisikhombisa nantathu kanye namakhulu amahlanu neshumi nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 783839984 | izigidi ezingamakhulu ayisikhombisa namashumi ayisishiyagalombili nantathu kanye nezinkulungwane ezingamakhulu ayisishiyagalombili namashumi amathathu nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi ayisishiyagalombili nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 412484295074 | izigidigidi ezingamakhulu amane neshumi nambili kanye nezigidi ezingamakhulu amane namashumi ayisishiyagalombili nane kanye nezinkulungwane ezingamakhulu amabili namashumi ayisishiyagalolunye nanhlanu kanye namashumi ayisikhombisa nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 622 | amakhulu ayisithupha namashumi amabili nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 30872 | izinkulungwane ezingamashumi amathathu kanye namakhulu ayisishiyagalombili namashumi ayisikhombisa nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 5769354 | izigidi ezinhlanu kanye nezinkulungwane ezingamakhulu ayisikhombisa namashumi ayisithupha nesishiyagalolunye kanye namakhulu amathathu namashumi amahlanu nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 157618508 | izigidi eziyikhulu namashumi amahlanu nesikhombisa kanye nezinkulungwane ezingamakhulu ayisithupha neshumi nesishiyagalombili kanye namakhulu amahlanu nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 974320186462 | izigidigidi ezingamakhulu ayisishiyagalolunye namashumi ayisikhombisa nane kanye nezigidi ezingamakhulu amathathu namashumi amabili kanye nezinkulungwane eziyikhulu namashumi ayisishiyagalombili nesithupha kanye namakhulu amane namashumi ayisithupha nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 626 | amakhulu ayisithupha namashumi amabili nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 42836 | izinkulungwane ezingamashumi amane nambili kanye namakhulu ayisishiyagalombili namashumi amathathu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 4750150 | izigidi ezine kanye nezinkulungwane ezingamakhulu ayisikhombisa namashumi amahlanu kanye nekhulu namashumi amahlanu | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 579496680 | izigidi ezingamakhulu amahlanu namashumi ayisikhombisa nesishiyagalolunye kanye nezinkulungwane ezingamakhulu amane namashumi ayisishiyagalolunye nesithupha kanye namakhulu ayisithupha namashumi ayisishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 603873627226 | izigidigidi ezingamakhulu ayisithupha nantathu kanye nezigidi ezingamakhulu ayisishiyagalombili namashumi ayisikhombisa nantathu kanye nezinkulungwane ezingamakhulu ayisithupha namashumi amabili nesikhombisa kanye namakhulu amabili namashumi amabili nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 44 | amashumi amane nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 390 | amakhulu amathathu namashumi ayisishiyagalolunye | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 39216 | izinkulungwane ezingamashumi amathathu nesishiyagalolunye kanye namakhulu amabili neshumi nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 8760386 | izigidi eziyisishiyagalombili kanye nezinkulungwane ezingamakhulu ayisikhombisa namashumi ayisithupha kanye namakhulu amathathu namashumi ayisishiyagalombili nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 28697540 | izigidi ezingamashumi amabili nesishiyagalombili kanye nezinkulungwane ezingamakhulu ayisithupha namashumi ayisishiyagalolunye nesikhombisa kanye namakhulu amahlanu namashumi amane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 160169819542 | izigidigidi eziyikhulu namashumi ayisithupha kanye nezigidi eziyikhulu namashumi ayisithupha nesishiyagalolunye kanye nezinkulungwane ezingamakhulu ayisishiyagalombili neshumi nesishiyagalolunye kanye namakhulu amahlanu namashumi amane nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 68 | amashumi ayisithupha nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 658 | amakhulu ayisithupha namashumi amahlanu nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 94572 | izinkulungwane ezingamashumi ayisishiyagalolunye nane kanye namakhulu amahlanu namashumi ayisikhombisa nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 1998206 | isigidi kanye nezinkulungwane ezingamakhulu ayisishiyagalolunye namashumi ayisishiyagalolunye nesishiyagalombili kanye namakhulu amabili nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 423018464 | izigidi ezingamakhulu amane namashumi amabili nantathu kanye nezinkulungwane eziyishumi nesishiyagalombili kanye namakhulu amane namashumi ayisithupha nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 587787609106 | izigidigidi ezingamakhulu amahlanu namashumi ayisishiyagalombili nesikhombisa kanye nezigidi ezingamakhulu ayisikhombisa namashumi ayisishiyagalombili nesikhombisa kanye nezinkulungwane ezingamakhulu ayisithupha nesishiyagalolunye kanye nekhulu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 32 | amashumi amathathu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 174 | ikhulu namashumi ayisikhombisa nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 37352 | izinkulungwane ezingamashumi amathathu nesikhombisa kanye namakhulu amathathu namashumi amahlanu nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 7057658 | izigidi eziyisikhombisa kanye nezinkulungwane ezingamashumi amahlanu nesikhombisa kanye namakhulu ayisithupha namashumi amahlanu nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 578749756 | izigidi ezingamakhulu amahlanu namashumi ayisikhombisa nesishiyagalombili kanye nezinkulungwane ezingamakhulu ayisikhombisa namashumi amane nesishiyagalolunye kanye namakhulu ayisikhombisa namashumi amahlanu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 107932625870 | izigidigidi eziyikhulu nesikhombisa kanye nezigidi ezingamakhulu ayisishiyagalolunye namashumi amathathu nambili kanye nezinkulungwane ezingamakhulu ayisithupha namashumi amabili nanhlanu kanye namakhulu ayisishiyagalombili namashumi ayisikhombisa | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 274 | amakhulu amabili namashumi ayisikhombisa nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 97508 | izinkulungwane ezingamashumi ayisishiyagalolunye nesikhombisa kanye namakhulu amahlanu nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 2126006 | izigidi ezimbili kanye nezinkulungwane eziyikhulu namashumi amabili nesithupha kanye nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 484543448 | izigidi ezingamakhulu amane namashumi ayisishiyagalombili nane kanye nezinkulungwane ezingamakhulu amahlanu namashumi amane nantathu kanye namakhulu amane namashumi amane nesishiyagalombili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 147518820554 | izigidigidi eziyikhulu namashumi amane nesikhombisa kanye nezigidi ezingamakhulu amahlanu neshumi nesishiyagalombili kanye nezinkulungwane ezingamakhulu ayisishiyagalombili namashumi amabili kanye namakhulu amahlanu namashumi amahlanu nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 92 | amashumi ayisishiyagalolunye nambili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 77920 | izinkulungwane ezingamashumi ayisikhombisa nesikhombisa kanye namakhulu ayisishiyagalolunye namashumi amabili | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 461874 | izinkulungwane ezingamakhulu amane namashumi ayisithupha nanye kanye namakhulu ayisishiyagalombili namashumi ayisikhombisa nane | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
| 88619956 | izigidi ezingamashumi ayisishiyagalombili nesishiyagalombili kanye nezinkulungwane ezingamakhulu ayisithupha neshumi nesishiyagalolunye kanye namakhulu ayisishiyagalolunye namashumi amahlanu nesithupha | unavailable | no reference | No zu ICU spellout; en fallback rejected. Needs native-speaker review. |
