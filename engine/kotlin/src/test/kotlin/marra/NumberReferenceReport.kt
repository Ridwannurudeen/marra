package marra

import com.ibm.icu.text.RuleBasedNumberFormat
import com.ibm.icu.util.ULocale
import com.ibm.icu.util.VersionInfo
import java.nio.charset.StandardCharsets.UTF_8
import java.nio.file.Files
import java.nio.file.StandardCopyOption.ATOMIC_MOVE
import java.nio.file.StandardCopyOption.REPLACE_EXISTING
import kotlinx.serialization.json.*

internal val numberLanguages = listOf("en", "fr", "sw", "hi", "ha", "ny")
internal val numberSpellCases by lazy {
    Json.parseToJsonElement(Files.readString(vectorDirectory.resolve("numbers.json"))).jsonObject
        .array("vectors").flatMap { it.jsonObject.array("cases") }.map(JsonElement::jsonObject)
        .filter { it.str("operation") == "spell" &&
            (it["expected"] as? JsonPrimitive)?.isString == true }
}

internal data class NumberComparison(
    val lang: String,
    val n: Long,
    val words: String,
    val actualLocale: String,
    val ruleSet: String,
    val reference: String?,
) {
    val status: String
        get() = if (reference == null) "needs native speaker"
            else if (words == reference) "match" else "mismatch"

    val reason: String
        get() {
            val hindiReference = if (lang == "hi") {
                var remainder = n
                buildList {
                    for ((scale, label) in listOf(100000000000L to "खरब", 1000000000L to "अरब")) {
                        val coefficient = remainder / scale
                        if (coefficient > 0L) add(spell("hi", coefficient) + " " + label)
                        remainder %= scale
                    }
                    if (remainder > 0L) add(spell("hi", remainder))
                }.joinToString(" ")
            } else null
            return when {
                reference == null ->
                    "No ICU spellout rules for $lang; $actualLocale fallback rejected. Needs native speaker."
                words == reference -> "Exact match."
                lang == "fr" && words.replace(" et ", "-et-") == reference ->
                    "Orthography: traditional et spacing in Marra; ICU uses et hyphens."
                lang == "fr" && words.replace(" cents millions", " cent millions")
                    .replace(" cents milliards", " cent milliards").replace(" et ", "-et-") == reference ->
                    "Agreement: Marra keeps plural cents before million/milliard nouns (OQLF); ICU uses cent."
                lang == "hi" && words == spell("hi", n) && reference == hindiReference ->
                    "Grouping: Marra recursively keeps hazaar/lakh/crore; ICU uses arab/kharab at high scales."
                else -> "Unclassified grammar difference; needs source review and native speaker."
            }
        }

    fun row(): String {
        fun cell(text: String) = text.replace("|", "&#124;").replace("\n", "<br>")
        return "| $n | ${cell(words)} | ${cell(reference ?: "unavailable")} | $status | ${cell(reason)} |"
    }
}

internal fun numberComparisons(): List<NumberComparison> =
    numberLanguages.flatMap { lang ->
        val formatter = RuleBasedNumberFormat(ULocale(lang), RuleBasedNumberFormat.SPELLOUT)
        val locale = formatter.getLocale(ULocale.ACTUAL_LOCALE)
        val available = locale.language == lang && formatter.ruleSetNames.isNotEmpty()
        numberSpellCases.filter { it.obj("input").str("lang") == lang }.map { case ->
            val n = case.obj("input").long("n")
            val words = spell(lang, n)
            check(parse(lang, words) == n) { "Round trip failed for $lang/$n" }
            NumberComparison(lang, n, words, locale.toLanguageTag(),
                formatter.defaultRuleSetName, if (available) formatter.format(n) else null)
        }
    }

internal fun numberReferenceDocument(comparisons: List<NumberComparison>): String = buildString {
    append("# Number round-trip and ICU comparison\n\n")
    append("Offline synthetic data only. ICU4J 79.1 is a test-only independent formatter; ")
    append("the production interpreter reads the six canonical JSON rule files. ")
    append("Exact string comparison includes spelling, punctuation and word order. ")
    append("Differences are reported without changing the plan's grammar to fit ICU.\n\n")
    append("Each language has the same fixed 200 distinct numbers: required boundaries and ")
    append("seeded values from `engine/vectors/numbers.json`. Every row spells and parses ")
    append("back to its original integer in the Kotlin tests. TypeScript runs the same vectors. ")
    append("These checks do not approve pronunciation or currency grammar; the 20 joined-amount ")
    append("native-speaker approvals per language are still pending.\n\n")
    append("The TypeScript and Kotlin collision properties are dense for integers 0–1,200,000 inclusive ")
    append("and minor-unit inputs 0–1,200,000 inclusive in each language's local two-decimal profile. ")
    append("Higher values are sampled, using the fixed 200-number corpus and selected million/billion ")
    append("coefficient/remainder combinations: 1,094 distinct major values in total. The integer check ")
    append("adds sampled values above 1,200,000; the local amount check adds every minor remainder 0–99 ")
    append("at those sampled majors where the resulting minor-unit input exceeds 1,200,000. ")
    append("The separate all-profile check uses the same 1,094 sampled majors with every supported ")
    append("minor remainder: 0–99 for each of nine decimal profiles, and 0 for XOF. Other profiles ")
    append("and the full supported number range are not densely exhausted. Per language the checks ")
    append("contain 1,200,944 integer inputs, 1,299,901 local minor-unit inputs and 985,694 all-profile ")
    append("forms, totalling 20,919,234 across six languages per engine. The exact coefficient/remainder ")
    append("sets are in [the TypeScript property](../engine/ts/test/numbers.test.ts) and ")
    append("[its Kotlin counterpart](../engine/kotlin/src/test/kotlin/marra/NumberProperties.kt).\n\n")
    append("The unchanged engine properties remove ASCII commas and hyphens, collapse whitespace ")
    append("and trim; they do not lowercase or remove apostrophes. A separate stricter offline check ")
    append("uses the same inputs, removes ASCII commas, replaces ASCII hyphens and apostrophes with ")
    append("spaces, collapses whitespace, trims, then lowercases. All 19 offline properties passed ")
    append("with zero collisions across 20,919,234 inputs. Complete normalized strings decide equality; ")
    append("hashes only bucket candidates. Neither check proves phonetic distinction or natural grammar. ")
    append("Whole amounts omit a zero minor component. Hausa `da kuma` and Nyanja `kudza` are constructed ")
    append("group joins in this implementation whose systematic use still needs native confirmation; ")
    append("the rationale and sources are in their rule-file review notes.\n\n")
    append("| Language | Round trips | ICU actual locale | Default rule set | Exact matches | Mismatches | No reference |\n")
    append("|---|---:|---|---|---:|---:|---:|\n")
    for (lang in numberLanguages) {
        val rows = comparisons.filter { it.lang == lang }
        val sample = rows.first()
        append("| $lang | ${rows.size}/${rows.size} | ${sample.actualLocale}")
        if (sample.reference == null) append(" (fallback rejected)")
        append(" | `${sample.ruleSet}` | ${rows.count { it.status == "match" }} | ")
        append("${rows.count { it.status == "mismatch" }} | ${rows.count { it.reference == null }} |\n")
    }
    append("\nICU does not ship `ha.res` or `ny.res` RBNF resources in the pinned artifact. ")
    append("Constructing either locale silently selects English; the tests explicitly check ")
    append("`getLocale(ULocale.ACTUAL_LOCALE)` and reject that reference. All 200 rows for each ")
    append("are marked **needs native speaker** below. en, fr, sw and hi resolve to their own ")
    append("language and use `RuleBasedNumberFormat.SPELLOUT` with its actual default rule set.\n\n")
    append("ICU4J pin: `com.ibm.icu:icu4j:79.1`, SHA-256 ")
    append("`28b292e60d0d00c496bae88a15b2615f89f781be13670aeac9dc90f189570e07`. ")
    append("The JAR's SHA-1 was checked against Maven Central, then the SHA-256 of that ")
    append("download was checked against Gradle dependency verification. ICU is absent from ")
    append("the production runtime configuration.\n\n")
    append("Sources: [ICU RBNF guide](https://unicode-org.github.io/icu/userguide/format_parse/numbers/rbnf.html), ")
    append("[RuleBasedNumberFormat API](https://unicode-org.github.io/icu-docs/apidoc/released/icu4j/com/ibm/icu/text/RuleBasedNumberFormat.html), ")
    append("[pinned POM](https://repo.maven.apache.org/maven2/com/ibm/icu/icu4j/79.1/icu4j-79.1.pom), ")
    append("[pinned source JAR](https://repo.maven.apache.org/maven2/com/ibm/icu/icu4j/79.1/icu4j-79.1-sources.jar), ")
    append("[published JAR digest](https://repo.maven.apache.org/maven2/com/ibm/icu/icu4j/79.1/icu4j-79.1.jar.sha1), ")
    append("[OQLF French agreement rule](https://vitrinelinguistique.oqlf.gouv.qc.ca/21532/la-grammaire/les-determinants/determinants-numeraux/pluriel-de-vingt-de-cent-et-de-mille). ")
    append("Language-rule sources and provisional currency terms are recorded in each ")
    append("`engine/numbers/<lang>.json` review entry.\n\n")
    append("Rebuild the comparison tables offline after compiling the Kotlin test classes with ")
    append("`marra.NumberReferenceReport` on `crossCheckClasspath`. The generator includes these ")
    append("collision notes and native-speaker questions; a full-document equality assertion keeps ")
    append("this report synchronized with it. ICU runtime version: ")
    append("`${VersionInfo.ICU_VERSION}`.\n")
    for (lang in numberLanguages) {
        append("\n## $lang: all 200 comparisons\n\n")
        append("### Questions for the native speaker\n\n")
        when (lang) {
            "ny" -> {
                append("- Should compound counts use class-6 concord on `makumi` and class-10 concord ")
                append("after `mphambu`, as the current rules do? Please compare 51, 60, 61, 70 and 71 ")
                append("and state the preferred Malawi/Zambia register.\n")
                append("- When is `imodzi` correct and when is `chimodzi` required in standalone numbers, ")
                append("after `mphambu`, after `chikwi`/`zikwi`, and in joined currency amounts? ")
                append("The current noun concord and atoms have not been changed to settle this question.\n")
                append("- Can listeners reliably distinguish these near-homophones in standalone numbers ")
                append("and joined currency amounts, including natural or rapid speech? Please confirm the ")
                append("concord and whether the difference is enough to identify the amount reliably.\n\n")
                append("| First value | Exact current form | Second value | Exact current form |\n")
                append("|---:|---|---:|---|\n")
                for ((first, second) in listOf(501L to 600L, 502L to 700L, 503L to 800L, 504L to 900L)) {
                    append("| $first | ${spell(lang, first)} | $second | ${spell(lang, second)} |\n")
                }
                append("\n- Is the constructed group join `kudza` natural between a thousand/million/billion ")
                append("group and its remainder? Please compare these exact test phrases without punctuation: ")
                append("`${spell(lang, 20001L)}` (20,001) versus `${spell(lang, 21000L)}` (21,000); ")
                append("`${spell(lang, 200003L)}` (200,003) versus `${spell(lang, 203000L)}` (203,000); ")
                append("`${spell(lang, 5001000L)}` (5,001,000) versus `${spell(lang, 6000000L)}` (6,000,000); ")
                append("and `${spell(lang, 20001000000L)}` (20,001,000,000) versus ")
                append("`${spell(lang, 21000000000L)}` (21,000,000,000)? The additive linker is sourced, ")
                append("but its systematic use at these group boundaries, especially with million/billion ")
                append("loanwords, is constructed and needs native confirmation.\n")
            }
            "ha" -> {
                append("- Are `ɗari` for 100 and `dubu ɗaya` for 1,000 the preferred spoken forms, including ")
                append("the omitted `ɗaya` after `ɗari` but retained `ɗaya` after `dubu`? Please confirm ")
                append("their use inside joined amounts; these forms are unchanged by this fix.\n")
                append("- Does the constructed group join `da kuma` sound natural in this careful reading, ")
                append("and does it keep these exact test phrases distinct without punctuation: ")
                append("`${spell(lang, 20001L)}` (20,001) versus `${spell(lang, 21000L)}` (21,000); ")
                append("`${spell(lang, 200003L)}` (200,003) versus `${spell(lang, 203000L)}` (203,000); ")
                append("`${spell(lang, 5001000L)}` (5,001,000) versus `${spell(lang, 6000000L)}` (6,000,000); ")
                append("and `${spell(lang, 20001000000L)}` (20,001,000,000) versus ")
                append("`${spell(lang, 21000000000L)}` (21,000,000,000)? The coordinator is sourced, but its ")
                append("systematic use at these number-group boundaries is constructed and needs native confirmation.\n")
            }
            "sw" -> {
                append("- For 1,001, is `elfu moja na moja` preferable to the current ICU-style ")
                append("`elfu moja, moja`? Please check whether the connector can obscure a thousand coefficient ")
                append("when the remainder is read aloud.\n")
                append("- For 100,000, is `laki moja` preferable to the current `elfu mia moja`, and should ")
                append("that preference apply to the other lakh-sized values in joined amounts? ")
                append("The current ICU-style forms are unchanged pending your answer.\n")
            }
            else -> append("- Are the listed integer forms and all 20 joined-currency takes natural, ")
                .append("unambiguous and correctly pronounced in your preferred regional register?\n")
        }
        append("- Does omitting the zero minor component sound natural for whole amounts, ")
        append("while nonzero minor units remain clear? Approve or reject each amount on the audio review sheet.\n\n")
        append("| Integer | Marra | ICU | Result | Reason |\n|---:|---|---|---|---|\n")
        for (row in comparisons.filter { it.lang == lang }) append(row.row()).append('\n')
    }
}

object NumberReferenceReport {
    @JvmStatic
    fun main(args: Array<String>) {
        require(args.isEmpty())
        val path = repository.resolve("voice/ROUNDTRIP.md")
        Files.createDirectories(path.parent)
        val temporary = path.resolveSibling("ROUNDTRIP.md.tmp")
        Files.writeString(temporary, numberReferenceDocument(numberComparisons()), UTF_8)
        Files.move(temporary, path, ATOMIC_MOVE, REPLACE_EXISTING)
        println("Wrote voice/ROUNDTRIP.md using ICU4J ${VersionInfo.ICU_VERSION}")
    }
}
