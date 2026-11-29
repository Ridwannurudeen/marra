package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

private val primarySteps =
    mapOf(
        "debit" to obj("phrase" to "money-left", "slot" to "amount"),
        "credit" to obj("phrase" to "money-in", "slot" to "amount"),
        "reversal" to obj("phrase" to "reversal", "slot" to "amount"),
        "fee" to obj("phrase" to "fee-charged", "slot" to "fee"),
        "failed" to obj("phrase" to "failed", "slot" to "none"),
        "loan_due" to obj("phrase" to "loan-private", "slot" to "none"),
        "token" to obj("phrase" to "token-private", "slot" to "none"),
    )

private fun reading(
    kind: String,
    effect: String,
    feeMode: String = "none",
    steps: List<JsonObject> = listOf(primarySteps.getValue(kind)),
) =
    patch(
        baseReading,
        "hash" to "A".repeat(64),
        "typingDigest" to "B".repeat(64),
        "kind" to kind,
        "effect" to effect,
        "feeMode" to feeMode,
        "steps" to steps,
        "tariffId" to "none",
        "tariffPage" to 0,
    )

class ReadingProperties {
    @Test
    fun completeKindFeeSlotModeStepTable() {
        var combinations = 0
        for (kind in primarySteps.keys) for (hasFee in listOf(false, true)) for (mode in
            listOf("none", "additional", "included", "unknown")) for (optionalFee in
            listOf(false, true)) {
            val effect =
                if (kind == "credit") "credit"
                else if (kind in listOf("debit", "reversal", "fee")) "debit" else "none"
            val plan = typing(if (hasFee) listOf("amount", "fee") else listOf("amount"), effect)
            val steps =
                listOf(primarySteps.getValue(kind)) +
                    if (optionalFee) listOf(primarySteps.getValue("fee")) else emptyList()
            val valid =
                if (kind == "fee") hasFee && mode == "none" && !optionalFee
                else if (kind in listOf("failed", "loan_due", "token") || !hasFee)
                    mode == "none" && !optionalFee
                else if (mode == "additional") optionalFee
                else mode in listOf("included", "unknown") && !optionalFee
            if (valid) validateReading(reading(kind, effect, mode, steps), plan)
            else rejects("reading") { validateReading(reading(kind, effect, mode, steps), plan) }
            combinations++
        }
        assertEquals(112, combinations)
    }

    @Test
    fun malformedMapsEnumsAndStepOrdering() {
        val plan =
            typing(listOf("amount", "counterparty", "fee", "balance", "availableBalance"), "debit")
        val value = reading("debit", "debit", "included")
        rejects("reading") { validateReading(patch(value, "lang" to "en"), plan) }
        for (mode in listOf(j(listOf("included")), obj("toString" to "included"))) rejects(
            "reading"
        ) {
            validateReading(patch(value, "feeMode" to mode), plan)
        }
        val party = obj("phrase" to "party-private", "slot" to "counterparty")
        val balance = obj("phrase" to "balance-private", "slot" to "balance")
        for (steps in
            listOf(
                listOf(primarySteps.getValue("debit"), party, party),
                listOf(primarySteps.getValue("debit"), balance, party),
                listOf(primarySteps.getValue("debit"), primarySteps.getValue("credit")),
            )) rejects("reading") { validateReading(patch(value, "steps" to steps), plan) }
        validateReading(reading("failed", "none"), typing(listOf("other")))
        rejects("reading") {
            validateReading(
                patch(reading("failed", "none"), "kind" to "otp"),
                typing(listOf("other")),
            )
        }
    }

    @Test
    fun exactConfirmedDigestAndNoSubstitution() {
        val plan = typing(listOf("amount", "counterparty"), "debit")
        val value = patch(reading("debit", "debit"), "typingDigest" to typingDigest(plan))
        val context =
            obj(
                "model" to
                    obj(
                        "key" to value["modelKey"],
                        "modelVersion" to value["modelVersion"],
                        "enabled" to true,
                        "temperatureZeroVerified" to true,
                        "requestedTemperature" to 0,
                    ),
                "hash" to value["hash"],
                "typingDigest" to value["typingDigest"],
            )
        val digest = readingDigest(value, plan, context)
        val senderPlan =
            obj(
                "readingDigest" to digest,
                "typingDigest" to value["typingDigest"],
                "kind" to value["kind"],
                "effect" to value["effect"],
                "feeMode" to value["feeMode"],
            )
        val record = obj("digest" to digest, "payload" to value, "status" to "confirmed")
        assertEquals(value, selectReading(senderPlan, array(listOf(record)), plan, context))
        rejects("binding") {
            selectReading(patch(senderPlan, "lang" to "en"), array(listOf(record)), plan, context)
        }
        for (records in
            listOf(
                emptyList(),
                listOf(patch(record, "digest" to "F".repeat(64))),
                listOf(record, record),
                listOf(
                    patch(
                        record,
                        "payload" to
                            patch(
                                value,
                                "steps" to
                                    listOf(
                                        primarySteps.getValue("debit"),
                                        obj("phrase" to "party-private", "slot" to "counterparty"),
                                    ),
                            ),
                    )
                ),
            )) rejects("binding") { selectReading(senderPlan, array(records), plan, context) }
    }

    @Test
    fun maximalReadingRequiresExactEnabledModelAndTariff() {
        val plan =
            typing(listOf("amount", "counterparty", "fee", "balance", "availableBalance"), "debit")
        val value =
            patch(
                reading(
                    "debit",
                    "debit",
                    "additional",
                    listOf(
                        primarySteps.getValue("debit"),
                        obj("phrase" to "party-private", "slot" to "counterparty"),
                        primarySteps.getValue("fee"),
                        obj("phrase" to "tariff-note", "slot" to "none"),
                        obj("phrase" to "balance-private", "slot" to "balance"),
                        obj("phrase" to "available-private", "slot" to "availableBalance"),
                    ),
                ),
                "tariffId" to "public-tariff",
                "tariffPage" to 3,
            )
        val context =
            obj(
                "model" to
                    obj(
                        "key" to value["modelKey"],
                        "modelVersion" to value["modelVersion"],
                        "enabled" to true,
                        "temperatureZeroVerified" to true,
                        "requestedTemperature" to 0,
                    ),
                "tariff" to
                    obj(
                        "id" to "public-tariff",
                        "enabled" to true,
                        "pageCount" to 3,
                        "senderKeys" to listOf("app:com.test.bank"),
                    ),
                "hash" to value["hash"],
                "typingDigest" to value["typingDigest"],
            )
        validateReading(value, plan, context)
        for (lexeme in listOf("3.0", "3e0")) {
            val tariff =
                Json.parseToJsonElement(
                        context
                            .obj("tariff")
                            .toString()
                            .replace("\"pageCount\":3", "\"pageCount\":$lexeme")
                    )
                    .jsonObject
            validateReading(value, plan, patch(context, "tariff" to tariff))
        }
        for (page in listOf(0, 4, 1.5)) rejects("reading") {
            validateReading(patch(value, "tariffPage" to page), plan, context)
        }
        for (change in
            listOf("enabled" to false, "id" to "different-tariff", "pageCount" to 2)) rejects(
            "reading"
        ) {
            validateReading(
                value,
                plan,
                patch(context, "tariff" to patch(context.obj("tariff"), change)),
            )
        }
        rejects("reading") {
            validateReading(value, plan, JsonObject(context.filterKeys { it != "tariff" }))
        }
        for (change in
            listOf(
                "enabled" to false,
                "temperatureZeroVerified" to false,
                "requestedTemperature" to 1,
                "key" to "different-model",
                "modelVersion" to "different-version",
            )) rejects("reading") {
            validateReading(
                value,
                plan,
                patch(context, "model" to patch(context.obj("model"), change)),
            )
        }
        for (change in listOf("hash" to "C".repeat(64), "typingDigest" to "D".repeat(64))) rejects(
            "reading"
        ) {
            validateReading(value, plan, patch(context, change))
        }
        val base =
            obj(
                "kind" to "debit",
                "verified" to true,
                "action" to "arrival",
                "reading" to value,
                "fields" to patch(emptyFields("debit"), "amount" to "1000", "fee" to "100"),
            )
        fun tariff(input: JsonObject) =
            speechEvents(input).map(JsonElement::jsonObject).any {
                it.str("phrase") == "tariff-note"
            }
        assertFalse(tariff(base))
        assertTrue(tariff(patch(base, "tariffApplicable" to true)))
        assertFalse(
            tariff(
                patch(
                    base,
                    "tariffApplicable" to true,
                    "allowedOptionalPhrases" to emptyList<String>(),
                )
            )
        )
    }

    @Test
    fun jsonNumberLexemesCanonicalizeSemantically() {
        val source = baseReading.toString()
        for (lexeme in listOf("0.0", "0e0", "-0")) {
            val alternate =
                Json.parseToJsonElement(
                        source.replace("\"tariffPage\":0", "\"tariffPage\":$lexeme")
                    )
                    .jsonObject
            assertEquals(
                readingCanonical(baseReading, baseTyping),
                readingCanonical(alternate, baseTyping),
            )
        }
    }
}
