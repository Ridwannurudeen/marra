package xyz.marra.ai

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import marra.array
import marra.allowedDecisions
import marra.assertKindEvidence
import marra.composeReading
import marra.explainPrompt
import marra.obj
import marra.readingDigest
import marra.serialize
import marra.str
import marra.strings
import marra.validateReading
import org.junit.Assert.*
import org.junit.Test

class ReadingGateFixtureTest {
    private fun cases() = Json.parseToJsonElement(javaClass.classLoader!!
        .getResourceAsStream("reading-gate-cases.json")!!.bufferedReader().use { it.readText() })
        .let { it as JsonObject }.array("cases").map { it as JsonObject }

    @Test fun thirteenFictionalCasesCoverEveryPublishedKindAndValidate() {
        val cases = cases()
        assertEquals(13, cases.size)
        assertEquals(setOf("debit", "credit", "failed", "reversal", "fee", "loan_due", "token"),
            cases.map { it.obj("decision").str("kind") }.toSet())
        for (case in cases) {
            val anchors = case.strings("anchors")
            val typing = case.obj("typing")
            val skeleton = serialize(anchors)
            val context = obj("skeleton" to skeleton, "model" to obj("key" to ReadingService.MODEL_KEY,
                "modelVersion" to "fictional-nano-stable", "enabled" to true,
                "temperatureZeroVerified" to true, "requestedTemperature" to 0))
            val reading = composeReading(case.obj("decision"), typing, context)
            validateReading(reading, typing, context)
            assertKindEvidence(anchors, reading.str("kind"), typing)
            assertEquals(64, readingDigest(reading, typing, context).length)
            assertTrue(explainPrompt(skeleton, typing).startsWith("explain-a\n"))
        }
    }

    @Test fun kopaSliceMatchesTheExactValueFreeBriefWithDebitTyping() {
        val case = cases().single { it.str("id") == "kopa-slice" }
        assertEquals("[blank] Bank Alert: Acct: [blank] | Amt: [blank] | DR | Desc: [blank] | Bal: [blank] | Date: [blank] | Ref: [blank]",
            case.strings("anchors").joinToString("[blank]"))
        assertEquals("debit", case.obj("typing").str("direction"))
        assertEquals(listOf("redacted", "account", "amount", "counterparty", "balance", "date", "reference"),
            case.obj("typing").strings("slots"))
    }

    @Test fun creditUnknownLeavesFeeTreatmentUnspecifiedAndComposesWithoutAFeeCharge() {
        val case = cases().single { it.str("id") == "credit-unknown" }
        val anchors = case.strings("anchors")
        val typing = case.obj("typing")
        assertEquals("Vezqari Bank credited [blank] from [blank] | listed fee [blank] | fee treatment unspecified | balance [blank] end",
            anchors.joinToString("[blank]"))
        assertEquals(listOf("amount", "counterparty", "fee", "balance"), typing.strings("slots"))
        assertEquals(obj("kind" to "credit", "feeMode" to "unknown"), case.obj("decision"))
        assertKindEvidence(anchors, "credit", typing)
        val reading = composeReading(case.obj("decision"), typing,
            obj("skeleton" to serialize(anchors), "model" to obj("key" to ReadingService.MODEL_KEY,
                "modelVersion" to "fictional-nano-stable", "enabled" to true,
                "temperatureZeroVerified" to true, "requestedTemperature" to 0)))
        assertEquals("credit", reading.str("kind"))
        assertEquals("unknown", reading.str("feeMode"))
        assertEquals(array(listOf(obj("phrase" to "money-in", "slot" to "amount"),
            obj("phrase" to "party-private", "slot" to "counterparty"),
            obj("phrase" to "balance-private", "slot" to "balance"))), reading.array("steps"))
    }

    @Test fun handFixedGateDecisionsBelongToDeclaredSchemasWithExpectedSizes() {
        val sizes = mapOf("debit" to 2, "credit" to 2, "failed" to 3, "reversal" to 4,
            "fee" to 1, "loan_due" to 3, "token" to 3, "kopa-slice" to 2,
            "debit-additional" to 3, "debit-included" to 3, "credit-included" to 2,
            "credit-unknown" to 2, "reversal-additional" to 4)
        val seen = mutableSetOf<ReadingSchema>()
        for (case in cases()) {
            val allowed = allowedDecisions(case.obj("typing"))
            val schema = ReadingSchema.forDecisions(allowed)
            seen += schema
            assertEquals(sizes.getValue(case.str("id")), allowed.size)
            assertEquals(allowed, schema.decisions)
            assertTrue(case.obj("decision") in allowed)
            assertEquals(if (case.str("id") == "fee") "code" else "model", schema.decidedBy)
        }
        assertEquals(ReadingSchema.entries.toSet(), seen)
    }

    @Test fun feeSlotCasesHaveHandFixedKindsAndCodeDecidedUnknownFeeMode() {
        val expected = mapOf(
            "debit-additional" to obj("kind" to "debit", "feeMode" to "unknown"),
            "debit-included" to obj("kind" to "debit", "feeMode" to "unknown"),
            "credit-included" to obj("kind" to "credit", "feeMode" to "unknown"),
            "credit-unknown" to obj("kind" to "credit", "feeMode" to "unknown"),
            "reversal-additional" to obj("kind" to "reversal", "feeMode" to "unknown"),
        )
        for ((id, decision) in expected) {
            val case = cases().single { it.str("id") == id }
            assertEquals(decision, case.obj("decision"))
            assertTrue("fee" in case.obj("typing").strings("slots"))
            assertTrue(allowedDecisions(case.obj("typing")).size > 1)
        }
    }

    @Test fun receiptDeviceKeysKeepTheRedactedSerialContract() {
        val source = java.io.File("src/androidTest/kotlin/xyz/marra/ai/ReadingGateTest.kt").readText()
        val device = source.substringAfter("put(\"device\", obj(").substringBefore("put(\"plannedReadingCalls\"")
        val keys = Regex("\"([^\"]+)\"\\s+to\\s+").findAll(device).map { it.groupValues[1] }.toList()
        assertEquals(setOf("model", "api", "package", "versionName", "versionCode", "serial"), keys.toSet())
        assertEquals(6, keys.size)
        assertTrue(device.contains("\"serial\" to \"redacted\""))
    }

    @Test fun readingReceiptMarksFeeTreatmentAsCodeDecidedForEveryCase() {
        val source = java.io.File("src/androidTest/kotlin/xyz/marra/ai/ReadingGateTest.kt").readText()
        val readingCall = source.substringAfter("calls += obj(\"task\" to \"READING\"")
            .substringBefore("save()")
        assertTrue(readingCall.contains("\"feeModeSource\" to \"code\""))
        assertTrue(readingCall.contains("\"modelFeeModeVerified\" to false"))
        assertTrue(readingCall.contains("\"allowedSetSize\" to allowed.size"))
        assertTrue(readingCall.contains("\"decidedBy\" to schema.decidedBy"))
    }
}
