package marra

import java.nio.file.Files
import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

private val additionalLanguages =
    listOf("pcm", "ig", "yo", "zh", "ar", "es", "pt", "bn", "id", "am", "so", "ak", "ur", "zu")
private const val additionalMaximum = 999999999999L
private const val additionalDenseMaximum = 1200000
private val additionalRules by lazy {
    additionalLanguages.associateWith { lang ->
        Json.parseToJsonElement(Files.readString(repository.resolve("engine/numbers/$lang.json"))).jsonObject
    }
}
private val additionalProfiles by lazy {
    Json.parseToJsonElement(Files.readString(repository.resolve("engine/numbers/profiles.json"))).jsonObject
}
private val additionalFixedNumbers by lazy {
    Json.parseToJsonElement(Files.readString(vectorDirectory.resolve("numbers.json"))).jsonObject
        .obj("sampling").array("numbers").map { it.jsonPrimitive.long }
}
private val additionalScaleCombinations by lazy {
    buildSet {
        addAll(additionalFixedNumbers)
        for (scale in listOf(100L, 1000L, 10000L, 20000L, 100000L, 10000000L,
            100000000L, 1000000000L)) {
            for (coefficient in listOf(1L, 2L, 3L, 5L, 9L, 10L, 11L, 19L, 20L, 21L,
                99L, 100L, 101L, 200L, 203L, 999L)) {
                for (remainder in listOf(0L, 1L, 2L, 5L, 9L, 10L, 11L, 19L, 20L, 21L,
                    99L, 100L, 101L, 999L, 1000L, 1001L, 9999L, 10000L, 10001L,
                    19999L, 20000L, 20001L, 99999L, 100000L, 100001L, 999999L,
                    1000000L, 1000001L, 9999999L, 10000000L, 10000001L, 99999999L,
                    100000000L, 100000001L, 999999999L)) {
                    val value = coefficient * scale + remainder
                    if (remainder < scale && value <= additionalMaximum) add(value)
                }
            }
        }
    }.sorted()
}
private val additionalRoundTripValues by lazy {
    ((0L..999L).toList() + additionalScaleCombinations).distinct().sorted()
}
private val additionalIntegerCollisionValues by lazy {
    val high = additionalScaleCombinations.filter { it > additionalDenseMaximum }
    LongArray(additionalDenseMaximum + 1 + high.size) { index ->
        if (index <= additionalDenseMaximum) index.toLong()
        else high[index - additionalDenseMaximum - 1]
    }
}
private val additionalDecimalCollisionValues by lazy {
    val high = additionalScaleCombinations.flatMap { major ->
        (0L..99L).map { minor -> major * 100L + minor }
    }.filter { it > additionalDenseMaximum }
    LongArray(additionalDenseMaximum + 1 + high.size) { index ->
        if (index <= additionalDenseMaximum) index.toLong()
        else high[index - additionalDenseMaximum - 1]
    }
}

class AdditionalNumberProperties {
    @TestFactory
    fun newLanguagesRoundTripSubThousandsAndScaleCartesianValues(): List<DynamicTest> =
        additionalLanguages.map { lang ->
            DynamicTest.dynamicTest("$lang canonical round trips (${additionalRoundTripValues.size} values)") {
                val seen = mutableSetOf<String>()
                for (value in additionalRoundTripValues) {
                    val words = spell(lang, value)
                    assertTrue(seen.add(words), "$lang/$value has a duplicate canonical spelling: $words")
                    assertEquals(value, parse(lang, words), "$lang/$value: $words")
                }
            }
        }

    @TestFactory
    fun newLanguageSpokenFormsStayDistinctAcrossDenseAndHighInputs(): List<DynamicTest> =
        additionalLanguages.flatMap { lang ->
            val profile = additionalRules.getValue(lang).str("demoProfile")
            val decimal = profile == "NGN_DOT" || additionalProfiles.obj(profile).long("minorDigits") == 2L
            val amountValues = if (decimal) additionalDecimalCollisionValues else additionalIntegerCollisionValues
            listOf(
                DynamicTest.dynamicTest("$lang distinct integers (${additionalIntegerCollisionValues.size} values)") {
                    assertSpokenDistinct(additionalIntegerCollisionValues) { spell(lang, it) }
                },
                DynamicTest.dynamicTest("$lang distinct $profile amounts (${amountValues.size} values)") {
                    assertSpokenDistinct(amountValues) { spellAmount(lang, profile, it.toString()) }
                },
            )
        }

    @TestFactory
    fun everyNewLanguageKeepsCanonicalParsingStrict(): List<DynamicTest> =
        additionalLanguages.map { lang ->
            DynamicTest.dynamicTest("$lang rejects spelling mutations and invalid ranges") {
                val words = spell(lang, 123456789L)
                val mutations = mutableSetOf("", " $words", "$words ", "$words\n", "$words\u0000")
                if (words.contains(' ')) mutations.add(words.replaceFirst(" ", "  "))
                if (words.uppercase() != words) mutations.add(words.uppercase())
                for (mutation in mutations) rejects("number-words") { parse(lang, mutation) }
                for (value in listOf(-1L, additionalMaximum + 1L, Long.MIN_VALUE, Long.MAX_VALUE))
                    rejects("number-range") { spell(lang, value) }
                rejects("number-language") { spell(lang.uppercase(), 0L) }
                assertEquals(additionalMaximum, parse(lang, spell(lang, additionalMaximum)))
            }
        }

    @TestFactory
    fun everyDemoProfileOmitsZeroMinorAndRejectsUnsupportedCurrencies(): List<DynamicTest> =
        additionalLanguages.map { lang ->
            val data = additionalRules.getValue(lang)
            val profile = data.str("demoProfile")
            DynamicTest.dynamicTest("$lang $profile amount boundaries and unsupported currencies") {
                val money = if (profile == "NGN_DOT") obj("currency" to "NGN", "minorDigits" to 2)
                    else additionalProfiles.obj(profile)
                val currency = data.obj("currencies").obj(money.str("currency"))
                val divisor = if (money.long("minorDigits") == 0L) 1L else 100L
                val whole = spellAmount(lang, profile, (8400L * divisor).toString())
                for (minorWord in currency.strings("minor").filter { it.isNotEmpty() })
                    assertFalse(whole.contains(minorWord), "$lang retains a zero minor unit: $whole")
                val adjacent = LongArray(divisor.toInt()) { 8400L * divisor + it }
                assertSpokenDistinct(adjacent) { spellAmount(lang, profile, it.toString()) }
                assertNotEquals(whole, spellAmount(lang, profile, (8401L * divisor).toString()))
                spellAmount(lang, profile, (additionalMaximum * divisor + divisor - 1L).toString())
                rejects("number-range") {
                    spellAmount(lang, profile, ((additionalMaximum + 1L) * divisor).toString())
                }
                assertFalse(data.obj("currencies").containsKey("USD"))
                rejects("number-profile") { spellAmount(lang, "USD_DOT", "0") }
            }
        }

    @Test
    fun mandarinZeroBridgesAndInternalOneStayCanonical() {
        for ((value, expected) in listOf(10L to "十", 11L to "十一", 101L to "一百零一",
            110L to "一百一十", 1001L to "一千零一", 1010L to "一千零一十",
            10001L to "一万零一", 100000001L to "一亿零一")) {
            assertEquals(expected, spell("zh", value), value.toString())
            assertEquals(value, parse("zh", expected))
        }
        for (words in listOf("一百一", "一千一", "一万一", "一亿一", "一百零零一", "一百十"))
            rejects("number-words") { parse("zh", words) }
    }

    @Test
    fun mandarinUsesLiangForStandaloneCoefficientsAndErForFinalDigits() {
        for ((value, expected) in listOf(2L to "二", 12L to "十二", 20L to "二十", 22L to "二十二",
            102L to "一百零二", 200L to "二百", 202L to "二百零二", 2000L to "两千",
            2002L to "两千零二", 2012L to "两千零一十二", 20000L to "两万", 22000L to "两万两千",
            220000L to "二十二万", 2000000L to "二百万", 200000000L to "两亿",
            200020002L to "两亿零两万零二", 2200000000L to "二十二亿")) {
            assertEquals(expected, spell("zh", value), value.toString())
            assertEquals(value, parse("zh", expected))
        }
        for (words in listOf("两", "两十", "十两", "一百零两", "两百", "二千", "二万", "二亿", "两千零两", "两十两万"))
            rejects("number-words") { parse("zh", words) }
    }

    @Test
    fun mandarinAmountsSplitJiaoAndFenAndOmitEmptyCurrencyParts() {
        for ((minorUnits, expected) in listOf("0" to "零元", "1" to "一分", "2" to "二分", "5" to "五分",
            "10" to "一角", "20" to "二角", "50" to "五角", "55" to "五角五分", "100" to "一元",
            "102" to "一元零二分", "200" to "两元", "202" to "两元零二分", "205" to "两元零五分",
            "220" to "两元二角", "250" to "两元五角", "1050" to "十元五角", "1234" to "十二元三角四分",
            "2002" to "二十元零二分", "2222" to "二十二元二角二分", "10202" to "一百零二元零二分",
            "200000" to "两千元", "2000000" to "两万元", "20000000000" to "两亿元"))
            assertEquals(expected, spellAmount("zh", "CNY_DOT", minorUnits), minorUnits)
    }

    @Test
    fun malformedScaleRepeatsAtTheInputLimitRejectWithoutStackOverflow() {
        rejects("number-words") { parse("zh", "一千".repeat(2048)) }
    }

    @Test
    fun zeroMinorWholeUnitProfilesDoNotRescaleOrInventACentComponent() {
        assertEquals("satu rupiah", spellAmount("id", "IDR_DOT", "1"))
        assertEquals("seratus rupiah", spellAmount("id", "IDR_DOT", "100"))
        assertEquals("hal shilin Soomaali", spellAmount("so", "SOS_DOT", "1"))
        assertEquals("boqol shilin Soomaali", spellAmount("so", "SOS_DOT", "100"))
    }

    @Test
    fun zuluCurrencyAndScaleConcordFollowTheWrittenCountedNounExamples() {
        for ((value, expected) in listOf(100L to "ikhulu", 200L to "amakhulu amabili",
            1000L to "inkulungwane", 2000L to "izinkulungwane ezimbili",
            100000L to "izinkulungwane eziyikhulu", 1000000L to "isigidi",
            10000000L to "izigidi eziyishumi")) {
            assertEquals(expected, spell("zu", value), value.toString())
            assertEquals(value, parse("zu", expected))
        }
        assertEquals("amarandi ayikhulu", spellAmount("zu", "ZAR_DOT", "10000"))
        assertEquals("amarandi angamakhulu amabili", spellAmount("zu", "ZAR_DOT", "20000"))
        assertEquals("amarandi ayinkulungwane", spellAmount("zu", "ZAR_DOT", "100000"))
    }

    @Test
    fun amharicUsesLexicalTensTeenAlternationAndTheWrittenBirrSantimJoin() {
        assertEquals("አስር", spell("am", 10L))
        assertEquals("አስራ አንድ", spell("am", 11L))
        assertEquals("ሃያ", spell("am", 20L))
        assertEquals("ሰላሳ አራት", spell("am", 34L))
        assertEquals("ሃምሳ ስድስት", spell("am", 56L))
        assertEquals("መቶ", spell("am", 100L))
        assertEquals("አርባ ብር ከሃምሳ ሳንቲም", spellAmount("am", "ETB_DOT", "4050"))
    }

    @Test
    fun highGroupRemaindersCannotBeSwallowedIntoCoefficients() {
        for (lang in additionalLanguages) {
            for ((left, right) in listOf(20001L to 21000L, 200003L to 203000L,
                5001000L to 6000000L, 20001000000L to 21000000000L)) {
                assertSpokenDistinct(longArrayOf(left, right)) { spell(lang, it) }
                assertEquals(left, parse(lang, spell(lang, left)))
                assertEquals(right, parse(lang, spell(lang, right)))
            }
        }
    }

    @Test
    fun allTwoHundredOriginalSampleValuesAndLanguageSpecificScalesAreCovered() {
        assertEquals(200, additionalFixedNumbers.size)
        assertEquals(200, additionalFixedNumbers.toSet().size)
        assertTrue(additionalRoundTripValues.containsAll(additionalFixedNumbers))
        assertTrue(additionalScaleCombinations.containsAll(listOf(9999L, 10000L, 10001L,
            19999L, 20000L, 20001L, 99999L, 100000L, 100001L, 9999999L, 10000000L,
            10000001L, 99999999L, 100000000L, 100000001L)))
        assertEquals(0L, additionalIntegerCollisionValues.first())
        assertEquals(additionalDenseMaximum.toLong(), additionalIntegerCollisionValues[additionalDenseMaximum])
        assertEquals(additionalIntegerCollisionValues.size, additionalIntegerCollisionValues.toSet().size)
        assertEquals(additionalDecimalCollisionValues.size, additionalDecimalCollisionValues.toSet().size)
    }
}
