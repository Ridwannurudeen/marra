# Mandarin (`zh`) number rules

Status: **needs native-speaker review**. The demo is `CNY_DOT`: 元, 角 and 分.
These are ordinary simplified speech numerals, not the uppercase characters
required on financial vouchers. 元 is selected instead of colloquial 块.
Exact-two coefficients use 两 before 千/万/亿, and two yuan is 两元.
Units, tens, hundreds and final digits retain 二: 二, 二十, 十二, 二百,
一百零二 and 二十二万. Automatic phonetic sandhi is outside this spelling.

<!-- Rule: context-specific 二/两. Authored language note by 陆国市,
北京科技大学, 两，俩和? (2019-08-06), inspected 2026-11-23:
https://ltx.ustb.edu.cn/wxqy/zscl/bddd1e18b41c4d94bc42035c55f449eb.htm
It distinguishes 千/万/亿 and measure words from 百/十/units, and notes that
both variants occur before large scales. Choosing 两 for an exact-two scale
coefficient, including lower groups, and for two 元 is this canonical speech
profile's policy, not a claim that 二千/二万/二亿 are ungrammatical. Existing
coefficientWords and currency majorWords encode exact values; they never
replace the 二 within a larger coefficient such as 二十二万 or 二十二元. -->

<!-- Rule: units and the 10/100/1000/10000/100000000 scale words. Source:
https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/zh.txt
(%spellout-cardinal and %spellout-numbering), inspected 2026-11-23.
The table supplies the characters, recursive multiplication, initial 十 and
internal 一十. This is written rule data, not native-speaker approval. -->

<!-- Rule: four-digit groups, no spoken trailing group zeros, one 零 for a gap
inside or at the beginning of a lower group. Primary source: Huang Yunsheng and
Li Guangbo, 小学数学解题常见错误分析, Hunan Education Press, 3rd edition (1998),
section 一、数的概念 / 多位数读写, examples 2–3, PDF pages 7–8:
https://ivantsoi.myds.me/web/schoolebook/pdf/008073.pdf
This is a mirror of the original book, whose title, authors, publisher, edition
and ISBN 7-5355-0763-8 were checked in its front matter. Its explicit
202005400 → 二亿零二百万五千四百 and 100005030 → 一亿零五千零三十
examples establish a zero before a short lower 万 group and before a missing
whole group. The numeric remainder thresholds in this JSON encode that rule;
choosing this strict full reading is an implementation policy. -->

Each 万/亿 coefficient is read as a fresh group, retaining the ordinary
initial 十 convention: 100,100,000 is 一亿零十万. The 一 before 十 is
retained in an internal lower remainder such as 1,010 → 一千零一十.
Native review should specifically compare 一亿零十万 and 一亿零一十万.

<!-- Rule: major/minor names and decimal ratio. Primary source:
中华人民共和国人民币管理条例, article 4, Ministry of Justice official PDF:
https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_b133589d1e1c4d3ea6ac7929c23839f3.html
1 元 = 10 角 and 1 角 = 10 分. Therefore 1 元 = 100 分.
The shared currency rule minorParts splits the remainder with values 10 (角)
and 1 (分). omitZeroMajor drops 零元 below one yuan; minorZeroJoin inserts 零
when a nonzero 元 part is followed by 分 with no 角. Empty parts are omitted,
including a trailing zero 分. These connector-free speech choices are required
by this profile and still need native review; the regulation establishes the
units and ratios, not approval of the exact spoken register. Examples:
2.05 → 两元零五分; 10.50 → 十元五角; 0.50 → 五角; 0.05 → 五分;
12.34 → 十二元三角四分; zero → 零元. Both interpreters read the same data,
without a language-specific branch. -->

ICU comparison must retain every mismatch. ICU's default numbering convention
uses 〇 where this profile uses 零. Its 亿 remainder helper also omits a gap 零
in some lower 万 groups for which this profile explicitly reads one. The default
also uses 二 where this profile chooses 两 before 千/万/亿. These are
documented orthographic/grouping/lexical choices; compare the actual pinned ICU4J 79.1
output in the generated engine report. The consulted upstream source is a
separate written reference and is not represented as the pinned JAR's source.

Native questions are in the JSON's `nativeQuestions` and the 20 generated
amounts in `engine/NUMBERS-REVIEW.md`. In particular, approve the scoped 两/二
choices, the internal 零/一十 choices, no 和 between components, the 角/分
split, and zero-slot omission/bridges. `parse` accepts only the chosen canonical
integer output; alternate 二千/二万/二亿 forms reject as `number-words`.
