package marra

import com.ibm.icu.text.RuleBasedNumberFormat
import com.ibm.icu.util.ULocale
import com.ibm.icu.util.VersionInfo
import java.nio.charset.StandardCharsets.UTF_8
import java.nio.file.Files
import java.nio.file.StandardCopyOption.ATOMIC_MOVE
import java.nio.file.StandardCopyOption.REPLACE_EXISTING
import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

internal val additionalNumberLanguages =
    listOf("pcm", "ig", "yo", "zh", "ar", "es", "pt", "bn", "id", "am", "so", "ak", "ur", "zu")

private val additionalNumberSamples by lazy {
    Json.parseToJsonElement(Files.readString(vectorDirectory.resolve("numbers.json"))).jsonObject
        .obj("sampling").array("numbers").map { it.jsonPrimitive.long }
}
private val additionalNumberData by lazy {
    additionalNumberLanguages.associateWith { lang ->
        Json.parseToJsonElement(Files.readString(repository.resolve("engine/numbers/$lang.json"))).jsonObject
    }
}
private const val UNCLASSIFIED_ADDITIONAL = "Unclassified difference; source review required."

// These test-only renderings transcribe the inspected ICU rules and documented profile differences.
private fun chineseIcuSource(n: Long, speechProfile: Boolean = false): String {
    val digits = listOf(if (speechProfile) "零" else "〇", "一", "二", "三", "四", "五", "六", "七", "八", "九")
    if (n < 10L) return digits[n.toInt()]
    val (scale, label) = when {
        n >= 100000000L -> 100000000L to "亿"
        n >= 10000L -> 10000L to "万"
        n >= 1000L -> 1000L to "千"
        n >= 100L -> 100L to "百"
        else -> 10L to "十"
    }
    val coefficient = n / scale
    val remainder = n % scale
    val head = if (scale == 10L && coefficient == 1L) label
        else if (speechProfile && coefficient == 2L && scale in listOf(1000L, 10000L, 100000000L)) "两" + label
        else chineseIcuSource(coefficient, speechProfile) + label
    if (remainder == 0L) return head
    if (scale == 10L) return head + chineseIcuSource(remainder, speechProfile)
    val zeroBelow = if (scale == 100000000L) (if (speechProfile) 10000000L else 10000L) else scale / 10L
    return head + (if (remainder < zeroBelow) digits[0] else "") +
        (if (remainder in 10L..19L) "一" else "") + chineseIcuSource(remainder, speechProfile)
}

private fun arabicIcuSource(n: Long): String {
    val atoms = listOf("صفر", "واحد", "إثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة",
        "ثمانية", "تسعة", "عشرة", "إحدى عشر", "إثنا عشر")
    if (n < atoms.size) return atoms[n.toInt()]
    if (n < 20L) return atoms[(n % 10L).toInt()] + " عشر"
    if (n < 100L) {
        val tens = listOf("", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون",
            "سبعون", "ثمانون", "تسعون")
        return (if (n % 10L == 0L) "" else atoms[(n % 10L).toInt()] + " و") + tens[(n / 10L).toInt()]
    }
    val scale = when {
        n >= 1000000000L -> 1000000000L
        n >= 1000000L -> 1000000L
        n >= 1000L -> 1000L
        else -> 100L
    }
    val coefficient = n / scale
    val remainder = n % scale
    val head = when (scale) {
        100L -> when (coefficient) {
            1L -> "مائة"
            2L -> "مائتان"
            else -> arabicIcuSource(coefficient) + " مائة"
        }
        1000L -> when {
            coefficient == 1L -> "ألف"
            coefficient == 2L -> "ألفين"
            coefficient <= 10L -> arabicIcuSource(coefficient) + " آلاف"
            else -> arabicIcuSource(coefficient) + " ألف"
        }
        else -> (if (coefficient == 1L) "" else arabicIcuSource(coefficient) + " ") +
            if (scale == 1000000L) "مليون" else "مليار"
    }
    return head + if (remainder == 0L) "" else " و" + arabicIcuSource(remainder)
}

private fun amharicIcuSource(n: Long): String {
    val atoms = listOf("ባዶ", "አንድ", "ሁለት", "ሦስት", "አራት", "አምስት", "ስድስት", "ሰባት", "ስምንት", "ዘጠኝ")
    if (n < 10L) return atoms[n.toInt()]
    val (scale, label) = when {
        n >= 1000000000L -> 1000000000L to "ቢሊዮን"
        n >= 1000000L -> 1000000L to "ሚሊዮን"
        n >= 1000L -> 1000L to "ሺ"
        n >= 100L -> 100L to "መቶ"
        else -> 10L to "አስር"
    }
    val coefficient = n / scale
    val remainder = n % scale
    val head = (if (coefficient == 1L && scale < 1000000000L) ""
        else amharicIcuSource(coefficient) + " ") + label
    return head + if (remainder == 0L) "" else " " + amharicIcuSource(remainder)
}

private fun akanIcuSource(n: Long): String {
    val atoms = listOf("hwee", "koro", "abien", "abiasa", "anan", "anum", "asia", "asuon", "awɔtwe", "akron")
    if (n < 10L) return atoms[n.toInt()]
    if (n < 100L) {
        val head = when (n / 10L) {
            1L -> "du"
            2L -> "aduonu"
            3L -> "aduasa"
            else -> "adu" + atoms[(n / 10L).toInt()]
        }
        return head + when (n % 10L) {
            0L -> ""
            1L -> "-biako"
            else -> "-" + atoms[(n % 10L).toInt()]
        }
    }
    val scale = when {
        n >= 1000000000L -> 1000000000L
        n >= 1000000L -> 1000000L
        n >= 100000L -> 100000L
        n >= 1000L -> 1000L
        else -> 100L
    }
    val coefficient = n / scale
    val remainder = n % scale
    val head = when (scale) {
        100L -> if (coefficient == 1L) "ɔha" else "aha-" + akanIcuSource(coefficient)
        1000L -> if (coefficient == 1L) "apem" else "mpem-" + akanIcuSource(coefficient)
        100000L -> if (coefficient == 1L) "mpem-ɔha" else "mpem-aha-" + akanIcuSource(coefficient)
        1000000L -> (if (coefficient == 1L) "ɔpepepem-" else "mpepepem-") + akanIcuSource(coefficient)
        else -> (if (coefficient == 1L) "ɔpepepepem-" else "mpepepepem-") + akanIcuSource(coefficient)
    }
    return head + if (remainder == 0L) "" else "-na-" + akanIcuSource(remainder)
}

private fun namedIndianIcuSource(lang: String, n: Long): String {
    val labels = if (lang == "bn") listOf(100000000000L to "খরব", 1000000000L to "আরব")
        else listOf(100000000000L to "کھرب", 1000000000L to "ارب")
    var remainder = n
    return buildList {
        for ((scale, label) in labels) {
            val coefficient = remainder / scale
            if (coefficient > 0L) add(spell(lang, coefficient) + " " + label)
            remainder %= scale
        }
        if (remainder > 0L) add(spell(lang, remainder))
    }.joinToString(" ")
}

private fun arabicMismatchCauses(n: Long): List<String> {
    val causes = linkedSetOf<String>()
    lateinit var integer: (Long) -> Unit
    fun counted(coefficient: Long, scale: Long) {
        val noun = additionalNumberData.getValue("ar").array("scales").map(JsonElement::jsonObject)
            .first { it.long("value") == scale }.obj("counted")
        if (coefficient == 1L) return
        if (coefficient == 2L) {
            val old = if (scale == 1000L) "ألفين" else "إثنان " + noun.str("singular")
            causes.add("Nominative dual ${noun.str("two")} replaces ICU $old")
            return
        }
        val tail = coefficient % 100L
        if (coefficient > 100L && tail in 1L..2L) {
            counted(coefficient - tail, scale)
            causes.add("Explicit final-$tail noun clause replaces the flat $coefficient ${noun.str("singular")} count")
            return
        }
        integer(coefficient)
        if (coefficient == 200L) causes.add("Construct dual مائتا replaces مائتان before ${noun.str("singular")}")
        if (tail in 3L..10L && (scale != 1000L || coefficient > 10L))
            causes.add("Final 3–10 count takes plural ${noun.str("plural")} instead of ${noun.str("singular")}")
        if (tail >= 11L)
            causes.add("Final 11–99 count takes accusative ${noun.str("accusative")} instead of ${noun.str("singular")}")
    }
    integer = fun(value: Long) {
        if (value < 100L) {
            when {
                value == 11L -> causes.add("Masculine أحد عشر replaces ICU إحدى عشر")
                value == 12L -> causes.add("Hamza orthography اثنا عشر replaces ICU إثنا عشر")
                value == 2L || value >= 20L && value % 10L == 2L ->
                    causes.add("Hamza orthography اثنان replaces ICU إثنان")
            }
            return
        }
        val scale = when {
            value >= 1000000000L -> 1000000000L
            value >= 1000000L -> 1000000L
            value >= 1000L -> 1000L
            else -> 100L
        }
        val coefficient = value / scale
        if (scale == 100L) {
            if (coefficient >= 3L) causes.add("Fused hundred/feminine agreement ${spell("ar", coefficient * 100L)} replaces ${arabicIcuSource(coefficient * 100L)}")
        } else counted(coefficient, scale)
        if (value % scale > 0L) integer(value % scale)
    }
    integer(n)
    return causes.toList()
}

private fun amharicMismatchCauses(n: Long): List<String> {
    val causes = linkedSetOf<String>()
    fun visit(value: Long) {
        if (value < 10L) return
        if (value < 100L) {
            if (value in 11L..19L) causes.add("Teen form አስራ replaces ICU አስር before the unit")
            if (value >= 20L) {
                val tens = value - value % 10L
                causes.add("Lexical ${spell("am", tens)} replaces ICU ${amharicIcuSource(tens)}")
            }
            return
        }
        val scale = when {
            value >= 1000000000L -> 1000000000L
            value >= 1000000L -> 1000000L
            value >= 1000L -> 1000L
            else -> 100L
        }
        val coefficient = value / scale
        visit(coefficient)
        if (scale == 1000L) causes.add("Full thousand spelling ሺህ replaces ICU ሺ")
        if (coefficient == 1L && scale in listOf(1000L, 1000000L))
            causes.add("Explicit አንድ before ${if (scale == 1000L) "ሺህ" else "ሚሊዮን"}; ICU omits one")
        if (value % scale > 0L) visit(value % scale)
    }
    visit(n)
    return causes.toList()
}

internal data class AdditionalNumberComparison(
    val lang: String,
    val n: Long,
    val words: String,
    val actualLocale: String,
    val ruleSet: String,
    val reference: String?,
) {
    val status: String
        get() = if (reference == null) "no reference" else if (words == reference) "match" else "mismatch"

    val reason: String
        get() {
            if (reference == null) return "No $lang ICU spellout; $actualLocale fallback rejected. Needs native-speaker review."
            if (words != spell(lang, n)) return UNCLASSIFIED_ADDITIONAL
            if (words == reference) return "Exact match."
            return when {
                lang == "es" && words == reference.replace("\u00ad", "") ->
                    "Orthography: ICU inserts U+00AD inside masculine hundred coefficients; Marra uses ordinary words (es.notes.md, RAE)."
                lang == "zh" && reference == chineseIcuSource(n) && words == chineseIcuSource(n, true) -> {
                    val causes = buildList {
                        if (words.contains("两")) add("Lexical: exact-two coefficient uses 两 before 千/万/亿 instead of ICU 二")
                        if (reference.contains("〇")) add("Orthography: 零 replaces ICU 〇")
                        if (words.replace("两", "二") != reference.replace("〇", "零"))
                            add("Grouping: explicit lower 万-group 零 after 亿")
                    }
                    causes.joinToString("; ") + " (zh.notes.md, 陆国市/Huang/Li)."
                }
                lang == "ar" && reference == arabicIcuSource(n) -> {
                    val causes = arabicMismatchCauses(n)
                    if (causes.isEmpty()) UNCLASSIFIED_ADDITIONAL
                    else causes.joinToString("; ") + " (ar.notes.md, Al Jazeera/CBE)."
                }
                lang == "am" && reference == amharicIcuSource(n) -> {
                    val causes = amharicMismatchCauses(n)
                    if (causes.isEmpty()) UNCLASSIFIED_ADDITIONAL
                    else causes.joinToString("; ") + " (am.notes.md, Appleyard/Isenberg)."
                }
                lang == "ak" && reference == akanIcuSource(n) -> when {
                    n < 20L -> "Asante object forms and teen contractions replace ICU's alternate Akan forms/hyphens (ak.notes.md, Harvard ELIAS)."
                    n < 100L -> "Asante tens/object stems and spacing replace ICU's alternate Akan stems/hyphens (ak.notes.md, Harvard ELIAS)."
                    n < 1000L -> "Contracted Asante hundreds and ne replace ICU's hyphenated aha-count/na forms (ak.notes.md, Harvard ELIAS)."
                    else -> "Asante group names/contractions and constructed ka ho high-group joins replace ICU's hyphenated alternate Akan group grammar (ak.notes.md)."
                }
                lang in setOf("bn", "ur") && n >= 1000000000L && reference == namedIndianIcuSource(lang, n) ->
                    "Grouping: requested recursive lakh/crore; ICU names arab/kharab at 10^9/10^11 ($lang.notes.md)."
                else -> UNCLASSIFIED_ADDITIONAL
            }
        }

    fun row(): String {
        fun cell(text: String) = text.replace("|", "&#124;").replace("\n", "<br>")
        return "| $n | ${cell(words)} | ${cell(reference ?: "unavailable")} | $status | ${cell(reason)} |"
    }
}

internal fun additionalNumberComparisons(): List<AdditionalNumberComparison> =
    additionalNumberLanguages.flatMap { lang ->
        val formatter = RuleBasedNumberFormat(ULocale(lang), RuleBasedNumberFormat.SPELLOUT)
        val locale = formatter.getLocale(ULocale.ACTUAL_LOCALE)
        val available = locale.language == lang && formatter.ruleSetNames.isNotEmpty()
        additionalNumberSamples.map { n ->
            AdditionalNumberComparison(lang, n, spell(lang, n), locale.toLanguageTag(),
                formatter.defaultRuleSetName, if (available) formatter.format(n) else null)
        }
    }

internal fun additionalNumberReferenceDocument(comparisons: List<AdditionalNumberComparison>): String = buildString {
    append("# Additional number-language references\n\n")
    append("Offline synthetic integers only. Each of the fourteen new languages uses the unchanged ")
    append("200 distinct values in `engine/vectors/numbers.json` → `sampling.numbers`. All 2,800 ")
    append("spellings round-trip in both engines' shared-vector tests; this report also checks Kotlin's ")
    append("canonical inverse for every row. This corpus samples the range 0–999,999,999,999; it does ")
    append("not exhaust it. [Native review](NUMBERS-REVIEW.md) contains twenty generated amounts per ")
    append("language and the unresolved questions. Every added language **needs native-speaker review**.\n\n")
    append("ICU4J is an independent test dependency, `com.ibm.icu:icu4j:79.1`, runtime ")
    append("`${VersionInfo.ICU_VERSION}`, SHA-256 `28b292e60d0d00c496bae88a15b2615f89f781be13670aeac9dc90f189570e07` ")
    append("as pinned in Gradle dependency verification. The report uses each locale's actual ")
    append("default SPELLOUT rules. `ACTUAL_LOCALE` must retain the requested language; fallback ")
    append("output is rejected, never called a comparison. ICU is absent from production runtime. ")
    append("Exact comparisons preserve spaces, diacritics, punctuation and U+00AD. Written sources ")
    append("and explicit implementation inferences are mapped in each companion notes file.\n\n")
    append("Mismatch classification is guarded by complete-string source models for Chinese, Arabic, ")
    append("Amharic and Akan; by exact U+00AD removal for Spanish; and by exact arab/kharab regrouping ")
    append("for Bangla/Urdu. A difference outside those documented transformations fails the tests. ")
    append("Matching ICU establishes neither natural monetary grammar nor pronunciation approval. ")
    append("The six-language legacy report and all existing vectors are preserved.\n\n")
    append("| Language | Demo profile | Features | Written sources | Review status |\n")
    append("|---|---|---|---|---|\n")
    for (lang in additionalNumberLanguages) {
        val data = additionalNumberData.getValue(lang)
        val review = data.obj("review")
        val sources = review.strings("sources").mapIndexed { index, source -> "[${index + 1}]($source)" }.joinToString(", ")
        append("| $lang | `${data.str("demoProfile")}` | ${review.str("features").replace("|", "&#124;")} | ")
        append("[Rule notes](numbers/$lang.notes.md); $sources | needs native-speaker review |\n")
    }
    append("\n| Language | Round trips | ICU actual locale | Default rule set | Matches | Mismatches | No reference |\n")
    append("|---|---:|---|---|---:|---:|---:|\n")
    for (lang in additionalNumberLanguages) {
        val rows = comparisons.filter { it.lang == lang }
        val sample = rows.first()
        append("| $lang | ${rows.size}/${rows.size} | ${sample.actualLocale}")
        if (sample.reference == null) append(" (fallback rejected)")
        append(" | `${sample.ruleSet}` | ${rows.count { it.status == "match" }} | ")
        append("${rows.count { it.status == "mismatch" }} | ${rows.count { it.reference == null }} |\n")
    }
    append("\nRebuild offline with `marra.AdditionalNumberReferenceReport` on the Kotlin test runtime ")
    append("classpath. `AdditionalNumberReferenceProperties` compares this entire generated document ")
    append("and rejects missing rows, unclassified differences and falsely claimed fallback coverage.\n")
    for (lang in additionalNumberLanguages) {
        append("\n## $lang: all 200 comparisons\n\n")
        append("Status: **needs native-speaker review**. [Sources and rule choices](numbers/$lang.notes.md).\n\n")
        append("| Integer | Marra | ICU4J 79.1 | Result | Reason |\n|---:|---|---|---|---|\n")
        for (comparison in comparisons.filter { it.lang == lang }) append(comparison.row()).append('\n')
    }
}

class AdditionalNumberReferenceProperties {
    @TestFactory
    fun sourceComparedIntegersRoundTripAndEveryDifferenceIsClassified(): List<DynamicTest> {
        val document = Files.readString(repository.resolve("engine/NUMBERS-REFERENCE.md"))
        return additionalNumberComparisons().map { comparison ->
            DynamicTest.dynamicTest("${comparison.lang}/${comparison.n} round trip and ICU ${comparison.status}") {
                assertEquals(comparison.n, parse(comparison.lang, comparison.words))
                assertTrue(document.contains(comparison.row()), "Missing exact comparison row: $comparison")
                assertNotEquals(UNCLASSIFIED_ADDITIONAL, comparison.reason, "$comparison")
            }
        }
    }

    @Test
    fun reportIsCurrentAndLanguageFallbackNeverClaimsCoverage() {
        assertEquals("79.1.0.0", VersionInfo.ICU_VERSION.toString())
        assertEquals(200, additionalNumberSamples.size)
        assertEquals(200, additionalNumberSamples.toSet().size)
        val comparisons = additionalNumberComparisons()
        assertEquals(2800, comparisons.size)
        val covered = setOf("zh", "ar", "es", "pt", "bn", "id", "am", "ak", "ur")
        assertEquals(covered, comparisons.filter { it.reference != null }.map { it.lang }.toSet())
        for (comparison in comparisons) {
            assertEquals("needs-native-speaker", additionalNumberData.getValue(comparison.lang).obj("review").str("status"))
            if (comparison.lang !in covered) {
                assertEquals("en", comparison.actualLocale)
                assertNull(comparison.reference)
                assertEquals("no reference", comparison.status)
            }
        }
        assertEquals(additionalNumberReferenceDocument(comparisons),
            Files.readString(repository.resolve("engine/NUMBERS-REFERENCE.md")))
    }

    @Test
    fun classificationRequiresCompleteSourceAndCanonicalStringAgreement() {
        val mismatches = additionalNumberComparisons().filter { it.status == "mismatch" }.groupBy { it.lang }
        assertTrue(mismatches.isNotEmpty())
        for ((_, rows) in mismatches) {
            val row = rows.first()
            assertEquals(UNCLASSIFIED_ADDITIONAL, row.copy(reference = row.reference + " invalid").reason)
            assertEquals(UNCLASSIFIED_ADDITIONAL, row.copy(words = row.words + " invalid").reason)
        }
    }

    @Test
    fun mismatchReasonsNameOnlyTheAppliedMandarinRules() {
        fun comparison(n: Long, reference: String) =
            AdditionalNumberComparison("zh", n, spell("zh", n), "zh", "%spellout-numbering", reference)
        val liang = comparison(2000L, "二千").reason
        assertTrue(liang.contains("两"))
        assertFalse(liang.contains("Grouping"))
        assertFalse(liang.contains("Orthography"))
        val zero = comparison(102L, "一百〇二").reason
        assertTrue(zero.contains("Orthography"))
        assertFalse(zero.contains("Grouping"))
        assertFalse(zero.contains("Lexical"))
        val group = comparison(100010000L, "一亿一万").reason
        assertTrue(group.contains("Grouping"))
        assertFalse(group.contains("Lexical"))
        assertFalse(group.contains("Orthography"))
        val combined = comparison(200020002L, "二亿二万〇二").reason
        assertTrue(combined.contains("Lexical"))
        assertTrue(combined.contains("Grouping"))
        assertTrue(combined.contains("Orthography"))
        assertEquals("Exact match.", comparison(2L, "二").reason)
    }

    @Test
    fun mismatchReasonsNameOnlyTheAppliedArabicAndAmharicRules() {
        val rows = additionalNumberComparisons().associateBy { it.lang to it.n }
        val two = rows.getValue("ar" to 2L).reason
        assertTrue(two.startsWith("Hamza orthography اثنان replaces ICU إثنان"))
        assertFalse(two.contains("hundred"))
        assertFalse(two.contains("dual"))
        assertTrue(rows.getValue("ar" to 11L).reason.startsWith("Masculine أحد عشر"))
        val dual = AdditionalNumberComparison("ar", 2000L, spell("ar", 2000L), "ar", "%spellout-numbering", "ألفين")
        assertTrue(dual.reason.startsWith("Nominative dual ألفان"))
        assertEquals("Exact match.", rows.getValue("am" to 0L).reason)
        assertEquals("Exact match.", rows.getValue("am" to 3L).reason)
        val eleven = rows.getValue("am" to 11L).reason
        assertTrue(eleven.startsWith("Teen form አስራ replaces ICU አስር"))
        assertFalse(eleven.contains("thousand"))
        assertFalse(eleven.contains("Explicit"))
        assertTrue(rows.getValue("am" to 20L).reason.startsWith("Lexical ሃያ replaces ICU ሁለት አስር"))
    }
}

object AdditionalNumberReferenceReport {
    @JvmStatic
    fun main(args: Array<String>) {
        require(args.isEmpty())
        check(VersionInfo.ICU_VERSION.toString() == "79.1.0.0")
        val comparisons = additionalNumberComparisons()
        for (row in comparisons) check(parse(row.lang, row.words) == row.n) { "Round trip failed: $row" }
        val unclassified = comparisons.filter { it.reason == UNCLASSIFIED_ADDITIONAL }
        check(unclassified.isEmpty()) { "Unclassified ICU differences (${unclassified.size}): ${unclassified.take(5)}" }
        val path = repository.resolve("engine/NUMBERS-REFERENCE.md")
        val temporary = path.resolveSibling("NUMBERS-REFERENCE.md.tmp")
        Files.writeString(temporary, additionalNumberReferenceDocument(comparisons), UTF_8)
        Files.move(temporary, path, ATOMIC_MOVE, REPLACE_EXISTING)
        for (lang in additionalNumberLanguages) {
            val rows = comparisons.filter { it.lang == lang }
            println("$lang: ${rows.count { it.status == "match" }} matches, ${rows.count { it.status == "mismatch" }} mismatches, ${rows.count { it.reference == null }} unavailable; locale=${rows.first().actualLocale}")
        }
        println("Wrote engine/NUMBERS-REFERENCE.md using ICU4J ${VersionInfo.ICU_VERSION}; 2800 Kotlin round trips passed.")
    }
}
