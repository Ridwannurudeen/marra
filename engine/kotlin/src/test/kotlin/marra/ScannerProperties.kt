package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class ScannerProperties {
    @Test
    fun anchorGrammarAndStructuralNegatives() {
        for (anchors in
            listOf(
                listOf("Public bank notice ", "", " end"),
                listOf("Public bank notice ", " ", " end"),
                listOf("Public bank notice"),
                List(17) { " public bank notice " },
            )) rejects("grammar") { validateAnchors(anchors) }
        for (anchors in
            listOf(
                listOf("Kite Bank debit", " to ", " balance ", " end"),
                listOf("Kite Bank debit ", "to ", " balance ", " end"),
                listOf("Kite Bank debit ", " to", " balance ", " end"),
                listOf("Kite Bank debit ", " to ", " balance ", "end"),
            )) rejects("anchor-edge") { validateAnchors(anchors) }
        rejects("negative-corpus") {
            admit(listOf("Kite Bank debit ", " to ", " balance ", " end"))
        }
        admit(listOf("Kite Bank posted debit ", " to ", " balance ", " end"))
    }

    @Test
    fun linearKmpBound() {
        for (length in listOf(16, 64, 256, 1024, 4096, 16384, 65536, 131072)) for ((
            text, literal) in
            listOf(
                "a".repeat(length) to ("a".repeat(minOf(1024, length / 2)) + "b"),
                "ab".repeat(length / 2) to ("ab".repeat(minOf(512, length / 4)) + "ac"),
                "👩".repeat(length) to ("👩".repeat(minOf(256, length / 2)) + "💻"),
                "a".repeat(length) to "aaa",
            )) {
            val result = kmpOccurrences(text, literal)
            val n = scalarValues(text).size
            val m = scalarValues(literal).size
            assertEquals(n, result.obj("stats").int("textVisits"))
            assertTrue(result.obj("stats").int("comparisons") <= 4 * (n + m))
            assertEquals(if (literal == "aaa") n - 2 else 0, result.array("positions").size)
        }
        assertEquals(listOf(0, 2), kmpOccurrences("ababa", "aba").ints("positions"))
        val suffix = kmpOccurrences("👩ababa", "aba", 3)
        assertEquals(listOf(3), suffix.ints("positions"))
        assertEquals(3, suffix.obj("stats").int("textVisits"))
    }

    @Test
    fun fifteenSuffixScanBoundAndNoRetry() {
        val anchors = listOf("Public bank notice ", " ${"a".repeat(200)}b ", " closing")
        for (length in listOf(1, 64, 128, 256, 512)) {
            val result =
                scan(
                    anchors,
                    "Public bank notice ${"a".repeat(length)} ${"a".repeat(200)}b ${"z".repeat(length)} closing",
                    null,
                    false,
                )
            assertEquals(listOf("a".repeat(length), "z".repeat(length)), result.strings("captures"))
            bound(result)
        }
        rejects("typing") {
            scan(
                debitAnchors,
                "Public bank posted debit bad to 10 to Ada balance 100 end",
                debitTyping,
            )
        }
        rejects("ambiguity") {
            scan(
                debitAnchors,
                "Public bank posted debit 10 to Ada balance 100 end then end",
                debitTyping,
            )
        }
        rejects("ambiguity") {
            scan(
                listOf("Bank payment to ", " for ", " posted successfully"),
                "Bank payment to Alice for lunch for Bob posted successfully",
                typing(listOf("counterparty", "other")),
            )
        }
        assertEquals(
            listOf("Public bank notice Ada"),
            scan(
                    listOf("Public bank notice ", " end"),
                    "Public bank notice Public bank notice Ada end",
                    typing(listOf("counterparty")),
                )
                .strings("captures"),
        )
        val maximal =
            listOf("Public bank notice ") + (0..13).map { " mark${'a'+it} " } + listOf(" closing")
        val result =
            scan(
                maximal,
                maximal[0] + maximal.drop(1).joinToString("") { "x".repeat(100) + it },
                null,
                false,
            )
        assertEquals(List(15) { "x".repeat(100) }, result.strings("captures"))
        bound(result)
    }

    private fun bound(result: JsonObject) {
        val s = result.obj("stats")
        assertTrue(s.int("textVisits") <= 15 * s.int("messageScalars"))
        assertTrue(
            s.int("comparisons") <= 4 * (15 * s.int("messageScalars") + s.int("anchorScalars"))
        )
    }

    @Test
    fun compiledSnapshotAndRepeatedScans() {
        val anchors = mutableListOf("Public bank notice ", " ababab closing")
        val compiled = compileAnchors(anchors)
        anchors[1] = " changed closing"
        for (value in listOf("Alice", "Bob", "Alice")) {
            val text = "Public bank notice $value ababab closing"
            assertEquals(listOf(value), scan(compiled, text).strings("captures"))
            assertEquals(scan(compiled.anchors, text), scan(compiled, text))
        }
        val overlapping = compileAnchors(listOf("Public bank notice ", " aba aba"))
        rejects("ambiguity") { scan(overlapping, "Public bank notice Alice aba aba aba") }
        rejects("discriminator") { scan(overlapping, "Public bank notice debit aba aba aba") }
        rejects("typing") {
            scan(overlapping, "Public bank notice Alice aba aba aba", typing(listOf("amount")))
        }
    }

    @Test
    fun emptyFinalAndBothEdgeCaptures() {
        val compiled = compileAnchors(listOf("Public bank notice ", ""))
        val plan = typing(listOf("amount"))
        assertEquals(
            listOf("10"),
            scan(compiled, "Public bank notice 10", plan).strings("captures"),
        )
        rejects("discriminator") { scan(compiled, "Public bank notice debit", plan) }
        rejects("typing") { scan(compiled, "Public bank notice Alice", plan) }
        rejects("capture") { scan(compiled, "Public bank notice ${"a".repeat(513)}") }
        val result =
            scan(
                listOf("", " Public bank notice ", ""),
                "10 Public bank notice 100",
                typing(listOf("amount", "balance")),
            )
        assertEquals(listOf("10", "100"), result.strings("captures"))
        assertEquals(
            patch(
                emptyFields("none"),
                "amount" to "1000",
                "balance" to "10000",
                "currency" to "NGN",
            ),
            result.obj("fields"),
        )
    }

    @Test
    fun duplicateSlotSemanticEquality() {
        assertEquals(
            "1000",
            extract(listOf("10", "10.00"), typing(listOf("amount", "amount"))).str("amount"),
        )
        assertEquals(
            "NGN",
            extract(listOf("NGN", "₦"), typing(listOf("currency", "currency"))).str("currency"),
        )
        assertEquals(
            "12:34",
            extract(listOf("12:34", "१२:३४"), typing(listOf("time", "time"))).str("time"),
        )
        for ((values, slots) in
            listOf(
                listOf("10", "11") to listOf("amount", "amount"),
                listOf("12:34", "12:35") to listOf("time", "time"),
                listOf("Ada", "ada") to listOf("counterparty", "counterparty"),
            )) rejects("typing") { extract(values, typing(slots)) }
        val values = listOf("first value", "second value", "first value")
        assertEquals(values, extract(values, typing(List(3) { "other" })).strings("other"))
        rejects("typing") { parseMoney("1٢", "NGN_DOT") }
        rejects("typing") { parseMoney("²", "NGN_DOT") }
        for (direction in listOf(j(listOf("debit")), obj("toString" to "debit"))) rejects(
            "typing"
        ) {
            validateTyping(patch(debitTyping, "direction" to direction))
        }
    }
}
