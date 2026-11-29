package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

class AllowedRegression {
    private val cases = families.single { it.str("family") == "ALLOWED" }.array("vectors")
        .flatMap { it.jsonObject.array("cases") }.map(JsonElement::jsonObject)
    private val kinds = listOf("debit", "credit", "failed", "reversal", "fee", "loan_due", "token")
    private val feeModes = listOf("none", "additional", "included", "unknown")
    private val evidence = mapOf("debit" to "Kopa Bank debited", "credit" to "Vezqari Bank credited",
        "failed" to "Qelvorie Bank transaction failed", "reversal" to "Kopa Bank reversal",
        "fee" to "Vezqari Bank fee charged", "loan_due" to "Qelvorie Bank loan repayment overdue",
        "token" to "Kopa Bank electricity voucher")
    private val model = obj("key" to "fictional-model", "modelVersion" to "fictional-nano-a",
        "enabled" to true, "temperatureZeroVerified" to true, "requestedTemperature" to 0)

    @Test fun codeFixesFeeTreatmentWhileLegacyReadingsRetainServerCompatibility() {
        val plan = typing(listOf("amount", "fee"), "debit")
        val context = obj("skeleton" to serialize(listOf("Kopa Bank debited ", " separate fee ", " end")), "model" to model)
        assertEquals(array(listOf(obj("kind" to "debit", "feeMode" to "unknown"),
            obj("kind" to "reversal", "feeMode" to "unknown"), obj("kind" to "fee", "feeMode" to "none"))), allowedDecisions(plan))
        val reading = composeReading(obj("kind" to "debit", "feeMode" to "unknown"), plan, context)
        assertFalse(reading.array("steps").any { it.jsonObject.str("phrase") == "fee-charged" })
        for (feeMode in listOf("additional", "included")) {
            val steps = reading.array("steps").toList() + if (feeMode == "additional")
                listOf(obj("phrase" to "fee-charged", "slot" to "fee")) else emptyList()
            validateReading(patch(reading, "feeMode" to feeMode, "steps" to steps), plan, context)
            rejects("reading") { composeReading(obj("kind" to "debit", "feeMode" to feeMode), plan, context) }
        }
    }

    @TestFactory fun exhaustiveVectorDecisions(): List<DynamicTest> = cases.map { case ->
        DynamicTest.dynamicTest("allowed set exhausts 7 x 4 decisions: ${case.str("name")}") {
            val plan = case.obj("input").obj("typing")
            val expected = case.getValue("expected")
            if (expected is JsonObject) {
                rejects(expected.str("stage")) { allowedDecisions(plan) }
            } else {
                val before = plan.toString()
                assertEquals(expected, allowedDecisions(plan))
                assertEquals(expected.toString(), allowedDecisions(plan).toString())
                assertEquals(before, plan.toString())
                for (kind in kinds) for (feeMode in feeModes) {
                    val decision = obj("kind" to kind, "feeMode" to feeMode)
                    val anchors = listOf("${evidence.getValue(kind)} ") +
                        plan.strings("slots").drop(1).map { " detail " } + " end"
                    val context = obj("skeleton" to serialize(anchors), "model" to model)
                    if (decision in expected.jsonArray) {
                        val reading = composeReading(decision, plan, context)
                        validateReading(reading, plan, context)
                    } else rejects("reading") { composeReading(decision, plan, context) }
                }
            }
        }
    }

    @Test fun allNinetySixStatesRestrictCompositionAndPreserveStoredReadings() {
        val slots = listOf("amount", "fee", "counterparty", "balance", "availableBalance")
        for (direction in listOf("debit", "credit", "none")) for (mask in 0..31) {
            val present = slots.filterIndexed { bit, _ -> mask and (1 shl bit) != 0 }
            val plan = obj("version" to "TYPING-A", "direction" to direction, "moneyProfile" to "NGN_DOT",
                "slots" to present.ifEmpty { listOf("redacted") })
            val allowed = allowedDecisions(plan)
            for (kind in kinds) for (feeMode in feeModes) {
                val primary = mapOf("debit" to ("money-left" to "amount"), "credit" to ("money-in" to "amount"),
                    "failed" to ("failed" to "none"), "reversal" to ("reversal" to "amount"),
                    "fee" to ("fee-charged" to "fee"), "loan_due" to ("loan-private" to "none"),
                    "token" to ("token-private" to "none")).getValue(kind)
                val steps = mutableListOf(primary)
                if ("counterparty" in present) steps += "party-private" to "counterparty"
                if (kind !in listOf("failed", "loan_due", "token")) {
                    if (kind != "fee" && "fee" in present && feeMode == "additional") steps += "fee-charged" to "fee"
                    if ("balance" in present) steps += "balance-private" to "balance"
                    if ("availableBalance" in present) steps += "available-private" to "availableBalance"
                }
                val reading = obj("version" to "READING-A", "hash" to "A".repeat(64), "typingDigest" to "B".repeat(64),
                    "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to model["key"],
                    "modelVersion" to model["modelVersion"], "temperature" to 0, "kind" to kind,
                    "effect" to direction, "feeMode" to feeMode, "tariffId" to "none", "tariffPage" to 0,
                    "steps" to steps.map { obj("phrase" to it.first, "slot" to it.second) })
                val storedCompatible = obj("kind" to kind, "feeMode" to feeMode) in allowed ||
                    (feeMode in listOf("additional", "included") && obj("kind" to kind, "feeMode" to "unknown") in allowed)
                if (storedCompatible) validateReading(reading, plan)
                else rejects("reading") { validateReading(reading, plan) }
                val decision = obj("kind" to kind, "feeMode" to feeMode)
                val anchors = listOf("${evidence.getValue(kind)} ") +
                    plan.strings("slots").drop(1).map { " detail " } + " end"
                val context = obj("skeleton" to serialize(anchors), "model" to model)
                if (decision in allowed) validateReading(composeReading(decision, plan, context), plan, context)
                else rejects("reading") { composeReading(decision, plan, context) }
            }
        }
    }

    @Test fun anchorEvidenceRemainsAdditionalVetoAfterStructuralInclusion() {
        val plan = cases.single { it.str("name") == "gate-debit" }.obj("input").obj("typing")
        assertEquals(array(listOf(obj("kind" to "debit", "feeMode" to "none"),
            obj("kind" to "reversal", "feeMode" to "none"))), allowedDecisions(plan))
        rejects("kind") {
            composeReading(obj("kind" to "reversal", "feeMode" to "none"), plan,
                obj("skeleton" to serialize(listOf("Kopa Bank debited ", " to ", " balance ", " end")), "model" to model))
        }
    }
}
