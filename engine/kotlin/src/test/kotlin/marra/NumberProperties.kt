package marra

import com.ibm.icu.util.VersionInfo
import java.nio.file.Files
import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

private val punctuation = Regex("[,-]")
private val collapsedWhitespace = Regex("\\s+")
private fun spoken(words: String): String =
    words.replace(punctuation, "").replace(collapsedWhitespace, " ").trim()

private val scaleCombinations by lazy {
    buildSet {
        addAll(numberSpellCases.map { it.obj("input").long("n") })
        for (scale in listOf(1000000L, 1000000000L)) {
            for (coefficient in listOf(1L, 2L, 5L, 6L, 9L, 10L, 11L, 19L, 20L, 21L,
                99L, 100L, 101L, 200L, 203L, 999L)) {
                for (remainder in listOf(0L, 1L, 2L, 5L, 6L, 9L, 10L, 11L, 19L, 20L,
                    21L, 99L, 100L, 101L, 200L, 203L, 999L, 1000L, 1001L, 1999L,
                    20001L, 21000L, 200003L, 203000L, 999999L, 1000001L, 1001000L,
                    20001000L, 21000000L, 200003000L, 203000000L, 999999999L)) {
                    if (remainder < scale) add(coefficient * scale + remainder)
                }
            }
        }
    }.sorted()
}
private val integerCollisionValues by lazy {
    val extra = scaleCombinations.filter { it > 1200000L }
    LongArray(1200001 + extra.size) { index ->
        if (index <= 1200000) index.toLong() else extra[index - 1200001]
    }
}
private val amountCollisionValues by lazy {
    val extra = scaleCombinations.flatMap { major ->
        (0L..99L).map { minor -> major * 100L + minor }
    }.filter { it > 1200000L }
    LongArray(1200001 + extra.size) { index ->
        if (index <= 1200000) index.toLong() else extra[index - 1200001]
    }
}

internal fun assertSpokenDistinct(values: LongArray, spelling: (Long) -> String) {
    // Hashes only bucket candidates; complete normalized strings decide equality.
    val hashes = LongArray(values.size) { index ->
        var hash = 0x811c9dc5.toInt()
        for (character in spoken(spelling(values[index])))
            hash = (hash xor character.code) * 0x01000193
        (hash.toLong() shl 32) or index.toLong()
    }
    hashes.sort()
    var first = 0
    while (first < hashes.size) {
        var end = first + 1
        while (end < hashes.size && hashes[end] ushr 32 == hashes[first] ushr 32) end++
        if (end - first > 1) {
            val seen = mutableMapOf<String, Long>()
            for (index in first until end) {
                val n = values[hashes[index].toInt()]
                val words = spoken(spelling(n))
                assertFalse(seen.containsKey(words), "$n and ${seen[words]} have the same spoken form: $words")
                seen[words] = n
            }
        }
        first = end
    }
}

class NumberProperties {
    @TestFactory
    fun punctuationFreeFormsAreDistinct(): List<DynamicTest> {
        val localProfiles = mapOf("en" to "USD_DOT", "fr" to "EUR_COMMA", "sw" to "KES_DOT",
            "hi" to "INR_DOT", "ha" to "NGN_DOT", "ny" to "ZMW_DOT")
        return numberLanguages.flatMap { lang -> listOf(
            DynamicTest.dynamicTest("$lang distinct integers (${integerCollisionValues.size} values)") {
                assertSpokenDistinct(integerCollisionValues) { spell(lang, it) }
            },
            DynamicTest.dynamicTest("$lang distinct minor-unit forms (${amountCollisionValues.size} values)") {
                assertSpokenDistinct(amountCollisionValues) {
                    spellAmount(lang, localProfiles.getValue(lang), it.toString())
                }
            },
            DynamicTest.dynamicTest("$lang all profiles distinguish every minor remainder at scale combinations") {
                for ((profile, money) in MONEY_PROFILES) {
                    if (money.currency == null) continue
                    var divisor = 1L
                    repeat(money.minorDigits) { divisor *= 10L }
                    val values = scaleCombinations.flatMap { major ->
                        (0L until divisor).map { minor -> major * divisor + minor }
                    }.toLongArray()
                    assertSpokenDistinct(values) { spellAmount(lang, profile, it.toString()) }
                }
            },
        ) }
    }

    @Test
    fun spokenHighGroupBoundariesSurvivePunctuationRemoval() {
        for (lang in numberLanguages) {
            for ((left, right) in listOf(20001L to 21000L, 200003L to 203000L,
                5001000L to 6000000L, 20001000000L to 21000000000L)) {
                val leftWords = spoken(spell(lang, left))
                val rightWords = spoken(spell(lang, right))
                assertNotEquals(leftWords, rightWords, "$lang: $left/$right")
            }
        }
    }

    @Test
    fun wholeCurrencyAmountsOmitTheZeroMinorComponent() {
        assertEquals("zero Nigerian nairas", spellAmount("en", "NGN_DOT", "0"))
        assertEquals("one Nigerian naira", spellAmount("en", "NGN_DOT", "100"))
        assertEquals("eight thousand four hundred Nigerian nairas", spellAmount("en", "NGN_DOT", "840000"))
    }

    @TestFactory
    fun fixedNumbersRoundTrip(): List<DynamicTest> = numberSpellCases.map { case ->
        val input = case.obj("input")
        val lang = input.str("lang")
        val n = input.long("n")
        DynamicTest.dynamicTest("$lang/$n round trip") {
            val words = spell(lang, n)
            assertEquals(case.getValue("expected").jsonPrimitive.content, words)
            assertEquals(n, parse(lang, words))
        }
    }

    @Test
    fun corpusHasTwoHundredDistinctRequiredValuesPerLanguage() {
        val required = (0L..21L).toSet() + (10L..90L step 10L).toSet() +
            setOf(99L, 100L, 101L, 999L, 1000L, 1001L, 100000L, 10000000L,
                1000000000L, 999999999999L)
        assertEquals(1200, numberSpellCases.size)
        for (lang in numberLanguages) {
            val numbers = numberSpellCases.filter { it.obj("input").str("lang") == lang }
                .map { it.obj("input").long("n") }
            assertEquals(200, numbers.size, lang)
            assertEquals(200, numbers.toSet().size, lang)
            assertTrue(numbers.containsAll(required), "$lang misses ${required - numbers.toSet()}")
        }
    }

    @TestFactory
    fun independentIcuSpelloutComparisonsAreReported(): List<DynamicTest> {
        val document = Files.readString(repository.resolve("voice/ROUNDTRIP.md"))
        return numberComparisons().filter { it.reference != null }.map { comparison ->
            DynamicTest.dynamicTest("${comparison.lang}/${comparison.n} ICU ${comparison.status}") {
                assertTrue(document.contains(comparison.row()), "Missing exact ICU comparison row")
                assertNotEquals("Unclassified grammar difference; needs source review and native speaker.",
                    comparison.reason, "Unreviewed ICU mismatch: $comparison")
            }
        }
    }

    @Test
    fun referenceReportIsCurrentAndNoLocaleFallbackClaimsCoverage() {
        assertEquals("79.1.0.0", VersionInfo.ICU_VERSION.toString())
        val comparisons = numberComparisons()
        assertEquals(1200, comparisons.size)
        assertEquals(setOf("en", "fr", "sw", "hi"),
            comparisons.filter { it.reference != null }.map { it.lang }.toSet())
        for (row in comparisons.filter { it.lang == "ha" || it.lang == "ny" }) {
            assertEquals("en", row.actualLocale)
            assertNull(row.reference)
            assertEquals("needs native speaker", row.status)
        }
        assertEquals(numberReferenceDocument(comparisons),
            Files.readString(repository.resolve("voice/ROUNDTRIP.md")))
    }

    @Test
    fun hindiReferenceReasonRequiresCompleteStringAgreement() {
        val words = spell("hi", 1000000000L)
        val valid = NumberComparison("hi", 1000000000L, words, "hi", "%spellout-numbering", "एक अरब")
        assertTrue(valid.reason.startsWith("Grouping:"))
        val unclassified = "Unclassified grammar difference; needs source review and native speaker."
        assertEquals(unclassified, valid.copy(reference = "एक अरब दो").reason)
        assertEquals(unclassified, valid.copy(words = words + " दो").reason)
        assertEquals(unclassified, valid.copy(n = 1L, words = "एक").reason)
    }

    @Test
    fun unicodeAtomsCannotBecomeEncodingReplacementOrRbnfProgramText() {
        assertEquals("z\u00e9ro", spell("fr", 0L))
        assertEquals("\u0257aya", spell("ha", 1L))
        assertEquals("\u0936\u0942\u0928\u094d\u092f", spell("hi", 0L))
        assertEquals("\u090f\u0915 \u0939\u091c\u093c\u093e\u0930", spell("hi", 1000L))
        for (lang in numberLanguages) {
            val data = Json.parseToJsonElement(
                Files.readString(repository.resolve("engine/numbers/$lang.json"))).jsonObject
            val grammar = JsonObject(data.filterKeys { it != "review" })
            assertFalse(grammar.toString().contains('?'), "$lang replacement character")
            assertFalse(grammar.toString().contains("$(ordinal"), "$lang ICU program leaked into atom")
        }
    }

    @Test
    fun amountsJoinMajorAndNonzeroMinorWhereTheProfileHasMinorUnits() {
        assertEquals("zero Nigerian nairas", spellAmount("en", "NGN_DOT", "0"))
        assertEquals("zero Nigerian nairas and one kobo", spellAmount("en", "NGN_DOT", "1"))
        assertEquals("one Nigerian naira", spellAmount("en", "NGN_DOT", "100"))
        assertEquals("one West African CFA franc", spellAmount("en", "XOF_COMMA", "1"))
        assertEquals("une livre sterling", spellAmount("fr", "GBP_DOT", "100"))
        assertEquals("un million de francs CFA", spellAmount("fr", "XOF_COMMA", "1000000"))
    }

    @Test
    fun zeroAmountsUseLanguageSpecificNounAgreement() {
        assertEquals("z\u00e9ro euro", spellAmount("fr", "EUR_COMMA", "0"))
        assertEquals("z\u00e9ro euro et un centime", spellAmount("fr", "EUR_COMMA", "1"))
        assertEquals("un euro", spellAmount("fr", "EUR_COMMA", "100"))
        assertEquals("\u0936\u0942\u0928\u094d\u092f \u0930\u0941\u092a\u092f\u093e",
            spellAmount("hi", "INR_DOT", "0"))
        assertEquals("zero US dollars", spellAmount("en", "USD_DOT", "0"))
    }

    @Test
    fun unsupportedLanguageAndOutOfRangeNumbersReject() {
        for (lang in listOf("", "EN", "en-US", "und", "__proto__")) {
            rejects("number-language") { spell(lang, 0L) }
            rejects("number-language") { parse(lang, "zero") }
            rejects("number-language") { spellAmount(lang, "NGN_DOT", "0") }
        }
        for (n in listOf(-1L, 1000000000000L, Long.MIN_VALUE, Long.MAX_VALUE))
            rejects("number-range") { spell("en", n) }
    }

    @Test
    fun amountsRejectNoncanonicalAndOversizedMinorUnits() {
        for (profile in listOf("NONE", "NGN", "", "__proto__"))
            rejects("number-profile") { spellAmount("en", profile, "0") }
        for (minor in listOf("", "00", "01", "-1", "+1", "1.0", " 1", "1 ",
            "\u0661", "100000000000000", "9".repeat(4096)))
            rejects("number-range") { spellAmount("en", "NGN_DOT", minor) }
        rejects("number-range") { spellAmount("en", "XOF_COMMA", "1000000000000") }
        spellAmount("en", "NGN_DOT", "99999999999999")
    }

    @Test
    fun parsingIsStrictAndRejectsOverflowingScaleCompositions() {
        for (words in listOf("", "Zero", " zero", "zero ", "twenty one", "one  hundred",
            "minus one", "one hundred zero", "one trillion", "one billion billion billion",
            "one billion one billion one billion", "x".repeat(4097)))
            rejects("number-words") { parse("en", words) }
        assertEquals(80L, parse("fr", "quatre-vingts"))
        rejects("number-words") { parse("fr", "quatre-vingt") }
        assertNotEquals(spell("ny", 51L), spell("ny", 60L))
    }
}
