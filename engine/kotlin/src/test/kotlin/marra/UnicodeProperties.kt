package marra

import java.nio.file.Files
import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

internal fun rejects(stage: String, action: () -> Unit) {
    assertEquals(stage, assertThrows(EngineError::class.java, action).stage)
}

internal val unicodeDirectory = repository.resolve("engine/unicode/15.1.0")

class UnicodeProperties {
    @Test
    fun punctuationTokensUseScalarOffsets() {
        assertEquals(
            listOf(
                Token("👩‍💻", 0, 3),
                Token("NGN12,500.00", 4, 16),
                Token("XX**12", 17, 23),
                Token("{Ada}", 24, 29),
                Token("Ref:AB12", 30, 38),
            ),
            tokenize("👩‍💻 NGN12,500.00 XX**12 {Ada} Ref:AB12"),
        )
        assertEquals(listOf(Token("a\u200bb", 0, 3)), tokenize("a\u200bb"))
    }

    @Test
    fun sourceFileHashes() {
        val manifest =
            Json.parseToJsonElement(Files.readString(unicodeDirectory.resolve("manifest.json")))
                .jsonObject
        assertEquals(6, manifest.array("files").size)
        for (element in manifest.array("files")) {
            val file = element.jsonObject
            val bytes = Files.readAllBytes(unicodeDirectory.resolve(file.str("name")))
            assertEquals(file.int("bytes"), bytes.size)
            assertEquals(file.str("sha256"), sha256(bytes))
        }
    }

    @Test
    fun completeNfcCorpusAndPartOneIdentity() {
        var part = ""
        var count = 0
        val listed = mutableSetOf<Int>()
        for (line in Files.readAllLines(unicodeDirectory.resolve("NormalizationTest.txt"))) {
            if (line.startsWith("@")) {
                part = line.substringBefore(' ')
                continue
            }
            val content = line.substringBefore('#').trim()
            if (content.isEmpty()) continue
            val points =
                content.split(';').take(5).map { field ->
                    field.trim().split(' ').map { it.toInt(16) }
                }
            val c = points.map(::fromScalars)
            if (part == "@Part1") listed.addAll(points[0])
            for (index in 0..2) assertEquals(c[1], nfc(c[index]), "row $count NFC(c${index + 1})")
            assertEquals(c[3], nfc(c[3]), "row $count NFC(c4)")
            assertEquals(c[3], nfc(c[4]), "row $count NFC(c5)")
            count++
        }
        assertEquals(19074, count)
        var identities = 0
        for (cp in 0..0x10ffff) if (category(cp) !in listOf("Cn", "Cs") && cp !in listed) {
            val scalar = fromScalars(listOf(cp))
            assertEquals(scalar, nfc(scalar), "U+${cp.toString(16)}")
            identities++
        }
        println(
            "Unicode: $count corpus rows; ${count * 5} NFC invariants; $identities assigned scalar identities"
        )
    }

    @Test
    fun everyCategoryAndDecimal() {
        val categories = Array(0x110000) { "Cn" }
        val decimals = IntArray(0x110000) { -1 }
        var start = 0
        for (line in Files.readAllLines(unicodeDirectory.resolve("UnicodeData.txt"))) {
            if (line.isEmpty()) continue
            val fields = line.split(';')
            val cp = fields[0].toInt(16)
            if (fields[1].endsWith(", First>")) {
                start = cp
                continue
            }
            val first = if (fields[1].endsWith(", Last>")) start else cp
            java.util.Arrays.fill(categories, first, cp + 1, fields[2])
            if (fields[6].isNotEmpty()) decimals[cp] = fields[6].toInt()
        }
        for (cp in 0..0x10ffff) {
            assertEquals(categories[cp], category(cp), "category U+${cp.toString(16)}")
            assertEquals(
                decimals[cp].takeIf { it >= 0 },
                decimal(cp),
                "decimal U+${cp.toString(16)}",
            )
        }
    }

    @Test
    fun everyFullFold() {
        var count = 0
        for (line in Files.readAllLines(unicodeDirectory.resolve("CaseFolding.txt"))) {
            val fields = line.substringBefore('#').split(';').map(String::trim)
            if (fields.size < 3 || fields[1] !in listOf("C", "F")) continue
            assertEquals(
                nfc(fromScalars(fields[2].split(' ').map { it.toInt(16) })),
                fold(fromScalars(listOf(fields[0].toInt(16)))),
            )
            count++
        }
        assertEquals(1530, count)
        assertEquals("strasse", fold("Straße"))
        assertEquals("i\u0307", fold("İ"))
        assertNotEquals(normalize("Straße"), normalize("STRASSE"))
    }

    @Test
    fun strictDecodingAndCanonicalBytes() {
        for (value in listOf("\ud800", "\udfff", "a\ud800b")) rejects("decode") { normalize(value) }
        for (hex in
            listOf(
                "C080",
                "C1BF",
                "E08080",
                "F0808080",
                "EDA080",
                "F4908080",
                "F5808080",
                "80",
                "E282",
                "E220AC",
                "FF",
                "C2",
                "E228A1",
            )) {
            rejects("decode") { normalize(hexBytes(hex)) }
            rejects("decode") { parseCanonical(hexBytes(hex)) }
        }
        for (value in listOf("A", "é", "क", "👩‍💻", "𐐀", "𝟙𝟚", "�")) assertEquals(
            value,
            normalize(utf8(value)),
        )
        val anchors = listOf("Public bank notice ", " closed")
        assertEquals(anchors, parseCanonical(utf8(serialize(anchors))))
    }

    @Test
    fun whitespaceAndForbiddenCharacters() {
        val text = "Kite Bank debit 10 to Ada balance 100 end"
        val whitespace =
            listOf(
                9,
                10,
                11,
                12,
                13,
                32,
                133,
                160,
                5760,
                8192,
                8193,
                8194,
                8195,
                8196,
                8197,
                8198,
                8199,
                8200,
                8201,
                8202,
                8232,
                8233,
                8239,
                8287,
                12288,
            )
        for (cp in whitespace) {
            val space = fromScalars(listOf(cp))
            assertEquals(text, normalize(space + text.replace(" ", space.repeat(3)) + space))
        }
        for (cp in
            listOf(
                0xfeff,
                0x1e,
                0x1f,
                0,
                0x7f,
                0x061c,
                0x200e,
                0x200f,
                0x202a,
                0x202e,
                0x2066,
                0x2069,
                0x0378,
                0xfdd0,
                0x1fffe,
                0x10ffff,
                0x1c89,
            )) for (value in
            listOf(fromScalars(listOf(cp)) + "x", "x" + fromScalars(listOf(cp)))) rejects(
            "forbidden-character"
        ) {
            normalize(value)
        }
        assertEquals("Lo", category(0x2ebf0))
        assertEquals("Cn", category(0x1c89))
        for (text in listOf("a\u200bb", "👩‍💻", "🇳🇬", "👍🏿", "♥️", "♥", "𝟙𝟚")) assertEquals(
            text,
            normalize(text),
        )
    }

    @Test
    fun exactLimitsAndCaptureBoundaries() {
        assertEquals(16384, utf8(normalize("😀".repeat(4096))).size)
        rejects("raw-limit") { normalize("a".repeat(4097)) }
        rejects("raw-limit") { normalize("😀".repeat(4097)) }
        rejects("normalized-limit") { normalize("\u0344".repeat(2049)) }
        assertEquals(4096, scalarValues(normalize("\u0344".repeat(2048))).size)
        assertEquals(256, tokenize(normalize(List(256) { "a" }.joinToString(" "))).size)
        rejects("token-limit") { normalize(List(257) { "a" }.joinToString(" ")) }
        for (value in listOf("", "\t \n")) rejects("normalized-limit") { normalize(value) }
        for (value in
            listOf(
                "",
                " Ada",
                "Ada ",
                "Ada  Bo",
                "Ada\tBo",
                "Cafe\u0301",
                "\ud800",
                "\u202e",
                "a".repeat(513),
                "😀".repeat(513),
            )) rejects("capture") { validateCapture(value) }
        for (value in
            listOf("Ada", "Ada Bo", "Café", "a".repeat(512), "😀".repeat(512))) validateCapture(
            value
        )
        assertTrue(compareUtf8("a", "aa") < 0)
        assertTrue(compareUtf8("é", "z") > 0)
        assertTrue(compareUtf8("\ue000", "𐀀") < 0)
    }
}
