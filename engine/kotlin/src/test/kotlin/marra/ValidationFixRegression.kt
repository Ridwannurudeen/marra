package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class ValidationFixRegression {
    @Test
    fun balanceTimesMustFitPortableIntegerRange() {
        for (key in listOf("receivedAt", "eventTime")) {
            for (lexeme in listOf("1e400", "-1e400")) {
                val event = patch(balanceEvent(), key to Json.parseToJsonElement(lexeme))
                rejects("balance") { BalanceTracker().ingest(event) }
            }
        }
        rejects("balance-state-time") {
            BalanceTracker().ingest(patch(balanceEvent(), "receivedAt" to Double.MAX_VALUE))
        }
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent("receivedAt" to 9007199254740991.0, "eventTime" to 9007199254740991.0))
        val state = tracker.exportState(9007199254740991.0)
        assertEquals(state, BalanceTracker.restoreState(state, 9007199254740991.0, true).exportState(9007199254740991.0))
    }

    @Test
    fun malformedIntakeFlagsBlockSpeechAndPolicies() {
        val base = obj("kind" to "debit", "verified" to true, "action" to "balance-tap",
            "fields" to patch(emptyFields("debit"), "amount" to "1000", "balance" to "9000"))
        for (value in listOf(j(1), j("yes"), obj(), array(emptyList<String>()), j(0), j(""))) {
            for (key in listOf("otpSignal", "uncertainCode", "redacted")) {
                assertFalse(speechEvents(patch(base, key to value)).any { it.jsonObject.containsKey("slot") }, "$key=$value")
                assertFalse(otpPolicy(obj(key to value)).bool("teaching"), "$key=$value")
                assertEquals(0, planUnknownRequest("Invented alert 10", true, intake = obj(key to value)).int("calls"))
            }
            for (key in listOf("otpSignal", "uncertainCode")) {
                assertFalse(unknownSpeech(obj("independentNonOtpEvidence" to true, key to value)).bool("numericBlankSpeech"))
            }
            assertEquals("none", checkBalance(patch(balanceEvent(), "previous" to "11000", "pending" to value)).str("comparison"))
        }
        for (value in listOf(JsonNull, j(false))) {
            for (key in listOf("otpSignal", "uncertainCode", "redacted", "pending")) assertFalse(obj(key to value).bool(key))
        }
        for (key in listOf("otpSignal", "uncertainCode", "redacted", "pending")) assertFalse(obj().bool(key))
        assertFalse(obj("verified" to 1).bool("verified"))
    }

    @Test
    fun malformedTeachingSamplesRejectAtInput() {
        val input = teachingInput()
        for (sample in listOf(JsonNull, j(1), j("bad"), array(emptyList<String>()), obj(), obj("text" to null), obj("text" to "Public debit"), obj("text" to "Public debit", "extraction" to null), obj("text" to "Public debit", "extraction" to emptyList<String>()))) {
            rejects("input") { prepareTeaching(patch(input, "samples" to listOf(sample))) }
        }
        rejects("input") { prepareTeaching(JsonObject(input - "samples")) }
        for (samples in listOf(JsonNull, j(1), obj())) {
            rejects("input") { prepareTeaching(patch(input, "samples" to samples)) }
        }
    }

    @Test
    fun tariffCatalogRequiresBooleanEnabledAndBoundedIntegerPageCount() {
        val plan = typing(listOf("amount"), "debit")
        val value = patch(baseReading, "kind" to "debit", "effect" to "debit", "feeMode" to "none",
            "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"), obj("phrase" to "tariff-note", "slot" to "none")),
            "tariffId" to "public-tariff", "tariffPage" to 2000)
        val context = obj("model" to obj("key" to value["modelKey"], "modelVersion" to value["modelVersion"],
            "enabled" to true, "temperatureZeroVerified" to true, "requestedTemperature" to 0),
            "tariff" to obj("id" to "public-tariff", "enabled" to true, "pageCount" to 2000))
        validateReading(value, plan, context)
        rejects("reading") { validateReading(patch(value, "tariffPage" to 2001), plan, context) }
        val firstPage = patch(value, "tariffPage" to 1)
        val tariff = context.obj("tariff")
        rejects("reading") { validateReading(firstPage, plan, patch(context, "tariff" to JsonObject(tariff - "pageCount"))) }
        for (count in listOf(JsonNull, j("2000"), j(0), j(1.5), j(2001), j(1e21))) {
            rejects("reading") { validateReading(firstPage, plan, patch(context, "tariff" to patch(tariff, "pageCount" to count))) }
        }
        for (enabled in listOf(JsonNull, j(false), j(1), j("yes"), obj(), array(emptyList<String>()))) {
            rejects("reading") { validateReading(firstPage, plan, patch(context, "tariff" to patch(tariff, "enabled" to enabled))) }
        }
    }
}
