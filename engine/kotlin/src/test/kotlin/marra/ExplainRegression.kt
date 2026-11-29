package marra

import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class ExplainRegression {
    private val skeleton = serialize(listOf("Kite Bank posted debit ", " to ", " balance ", " end"))
    private val plan = typing(listOf("amount", "counterparty", "balance"), "debit")
    private val context = obj("skeleton" to skeleton, "model" to obj(
        "key" to "fixture-model", "modelVersion" to "fixture-v-one", "enabled" to true,
        "temperatureZeroVerified" to true, "requestedTemperature" to 0,
    ))

    @Test
    fun valueFreeDeterministicPrompt() {
        val prompt = explainPrompt(skeleton, plan)
        assertEquals(prompt, explainPrompt(skeleton, obj("slots" to plan["slots"], "moneyProfile" to "NGN_DOT", "direction" to "debit", "version" to "TYPING-A")))
        assertTrue(prompt.startsWith("explain-a\n"))
        rejects("typing") { explainPrompt(skeleton, patch(plan, "amount" to "938271.49")) }
        rejects("number-literal") { explainPrompt(skeleton.replace("posted debit", "posted debit 938271"), plan) }
    }

    @Test
    fun reproducesPublishedReadingDigest() {
        val payload = composeReading(obj("kind" to "debit", "feeMode" to "none"), plan, context)
        assertEquals("D117F7946E39D642DA5B2095511C0792FF3D6ABF68E7AB9A195CCA5DD3633AC2", readingDigest(payload, plan))
        rejects("reading") { composeReading(obj("kind" to "debit", "feeMode" to "none", "steps" to emptyList<String>()), plan, context) }
        rejects("reading") { composeReading(obj("kind" to "credit", "feeMode" to "none"), plan, context) }
    }

    @Test
    fun refusesInventedEvidenceAndChangedIdentities() {
        val decision = obj("kind" to "debit", "feeMode" to "none")
        rejects("kind") { composeReading(decision, plan, patch(context, "skeleton" to skeleton.replace("posted debit", "posted notice"))) }
        rejects("reading") { composeReading(decision, plan, patch(context, "hash" to "F".repeat(64))) }
        rejects("reading") { composeReading(decision, plan, patch(context, "model" to patch(context.obj("model"), "enabled" to false))) }
    }
}
