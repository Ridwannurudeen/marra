package marra

import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class ScannerPrimitiveRegression {
    @Test
    fun rawKmpPreservesNativeStringCodePointIteration() {
        for (surrogate in listOf("\ud800", "\udc00")) {
            assertEquals(
                obj("positions" to emptyList<Int>(), "stats" to obj(
                    "comparisons" to 1, "textVisits" to 1, "anchorScalars" to 1, "messageScalars" to 1)),
                kmpOccurrences(surrogate, "a"),
            )
            assertEquals(listOf(1), kmpOccurrences("a${surrogate}b", surrogate).ints("positions"))
            assertEquals(listOf(2), kmpOccurrences("😀${surrogate}b", "b").ints("positions"))
        }
    }

    @Test
    fun normalizedScannerPreservesRejectionStageWhileIntakeRemainsStrict() {
        val anchors = listOf("Public bank posted debit ", " to ", " balance ", " end")
        val plan = typing(listOf("amount", "counterparty", "balance"), "debit")
        val compiled = compileAnchors(anchors)
        for (surrogate in listOf("\ud800", "\udc00")) {
            val message = "Public bank posted debit 10 to $surrogate balance 100 end"
            rejects("prefix") { scanNormalized(anchors, surrogate, plan) }
            rejects("prefix") { scanNormalized(compiled, surrogate, plan) }
            rejects("capture") { scanNormalized(anchors, message, plan) }
            rejects("capture") { scanNormalized(compiled, message, plan) }
            rejects("decode") { scan(anchors, message, plan) }
            rejects("decode") { scan(compiled, message, plan) }
        }
    }
}
