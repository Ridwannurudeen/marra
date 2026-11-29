package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class PolicyProperties {
    @Test
    fun outboundAuditMeasuresJavascriptCanonicalNumberSpelling() {
        val payloads =
            Json.parseToJsonElement("""{"sdk":[{"value":1.0},{"value":-0},{"value":1e0}]}""")
                .jsonObject
        assertEquals(
            obj(
                "ok" to false,
                "leaks" to listOf("\"value\":1", "\"value\":0"),
                "bytes" to obj("sdk" to 33),
            ),
            auditOutbound(payloads, listOf("\"value\":1", "\"value\":0")),
        )
    }

    @Test
    fun redactionBypassesHiddenBodyDecoding() {
        val expected = fixture("P20", "redacted-no-signal").getValue("expected")
        for (text in listOf(null, "", "   ", "\ud800", "Your code is 123456")) assertEquals(
            expected,
            otpPolicy(obj("text" to text, "redacted" to true, "otpSignal" to false)),
        )
    }

    @Test
    fun knownOtpAndIntakeSignalsNeverCreateCloudRequests() {
        val proof =
            obj(
                "activated" to true,
                "released" to true,
                "anchors" to debitAnchors,
                "typing" to debitTyping,
            )
        val blocked = obj("calls" to 0, "payload" to null, "trusted" to false)
        for (word in DISCRIMINATORS.getValue("otp")) {
            assertEquals(blocked, planUnknownRequest("$word 123456", true))
            assertEquals(blocked, planUnknownRequest("$word 123456", true, proof))
            assertEquals(blocked, planUnknownRequest(utf8("$word 123456"), true))
            assertEquals(blocked, planUnknownRequest(utf8("$word 123456"), true, proof))
        }
        assertEquals(blocked, planUnknownRequest("\ud800", false))
        for (intake in
            listOf(
                obj("otpSignal" to true),
                obj("uncertainCode" to true),
                obj("redacted" to true),
            )) {
            for (text in listOf("Invented alert 123456", "", "\ud800")) assertEquals(
                blocked,
                planUnknownRequest(text, true, null, intake),
            )
            assertEquals(blocked, planUnknownRequest(hexBytes("C080"), true, null, intake))
        }
        assertEquals(
            obj(
                "calls" to 1,
                "payload" to utf8("{WORD} {WORD} {NUM}").map { it.toInt() and 255 },
                "trusted" to false,
            ),
            planUnknownRequest("Invented alert 10", true),
        )
    }

    @Test
    fun shapesRequireCompleteLiteralOccurrenceProof() {
        assertEquals(
            "{NUM} {NUM} {NUM} {NUM} {NUM} {CAPS} {WORD} {WORD} {WORD} {WORD}",
            unknownShape("² ① Ⅻ ½ 2 ADA Ada {NUM} {CAPS} {WORD}"),
        )
        assertEquals("{WORD} {WORD} {WORD} {CAPS}", unknownShape("debit bank balance BANK"))
        val proof =
            obj(
                "activated" to true,
                "released" to true,
                "anchors" to debitAnchors,
                "typing" to debitTyping,
            )
        assertEquals(
            "Public bank posted debit {NUM} to {WORD} balance {NUM} end",
            unknownShape("Public bank posted debit 10 to bank balance 100 end", proof),
        )
        rejects("shape-proof") {
            unknownShape(teachingSamples[0], patch(proof, "activated" to false))
        }
        rejects("negative-corpus") {
            unknownShape(
                "Kite Bank debit 10 to Ada balance 100 end",
                patch(proof, "anchors" to listOf("Kite Bank debit ", " to ", " balance ", " end")),
            )
        }
        assertThrows(EngineError::class.java) {
            unknownShape("Different bank posted debit 10 to Ada balance 100 end", proof)
        }
    }

    @Test
    fun everyPlaybackPathProtectsOtpUnknownAndRedactedValues() {
        val fields =
            patch(
                emptyFields("debit"),
                "amount" to "123456",
                "currency" to "NGN",
                "balance" to "999999",
                "counterparty" to "Invented Person",
            )
        for (action in listOf("arrival", "replay", "balance-tap", "at-ear", "accessibility")) {
            for (safety in
                listOf(
                    obj("kind" to "otp"),
                    obj("kind" to "debit", "otpSignal" to true),
                    obj("kind" to "unknown", "uncertainCode" to true),
                )) assertEquals(
                array(
                    listOf(
                        obj("phrase" to "sender", "value" to "Test Bank"),
                        obj("phrase" to "secret-code", "value" to "Secret code. Tell no one."),
                    )
                ),
                speechEvents(
                    JsonObject(
                        obj(
                            "fields" to fields,
                            "verified" to true,
                            "sender" to "Test Bank",
                            "action" to action,
                            "atEarVerified" to true,
                        ) + safety
                    )
                ),
            )
            val base =
                obj("fields" to fields, "kind" to "debit", "verified" to false, "action" to action)
            assertEquals(
                array(
                    listOf(obj("phrase" to "unknown-sender"), obj("phrase" to "private-message"))
                ),
                speechEvents(base),
            )
            assertEquals(
                array(listOf(obj("phrase" to "private-message"))),
                speechEvents(patch(base, "verified" to true, "redacted" to true)),
            )
            assertEquals(
                array(listOf(obj("phrase" to "private-message"))),
                speechEvents(patch(base, "verified" to true, "kind" to "unknown")),
            )
        }
    }

    @Test
    fun privateBalancesOfflineNamesAndOptionalPolicy() {
        val fields =
            patch(
                emptyFields("debit"),
                "amount" to "1000",
                "currency" to "NGN",
                "fee" to "100",
                "balance" to "8900",
                "availableBalance" to "7000",
                "counterparty" to "Invented Person",
                "account" to "invented-account",
                "reference" to "invented-reference",
                "phone" to "+123456789",
                "other" to listOf("invented-secret"),
            )
        val reading =
            patch(
                baseReading,
                "feeMode" to "additional",
                "steps" to
                    listOf(
                        obj("phrase" to "money-left", "slot" to "amount"),
                        obj("phrase" to "party-private", "slot" to "counterparty"),
                        obj("phrase" to "fee-charged", "slot" to "fee"),
                        obj("phrase" to "balance-private", "slot" to "balance"),
                        obj("phrase" to "available-private", "slot" to "availableBalance"),
                    ),
            )
        val base =
            obj(
                "fields" to fields,
                "kind" to "debit",
                "verified" to true,
                "sender" to "Test Bank",
                "action" to "arrival",
                "reading" to reading,
            )
        for (action in listOf("arrival", "replay", "accessibility", "at-ear")) {
            val events = speechEvents(patch(base, "action" to action)).map(JsonElement::jsonObject)
            assertEquals("sender", events[0].str("phrase"))
            assertTrue(
                events.any {
                    it.str("phrase") == "money-left" && it.stringOrNull("value") == "1000"
                }
            )
            assertTrue(events.any { it.str("phrase") == "other-party" })
            assertFalse(
                events.any { it.stringOrNull("slot") in listOf("balance", "availableBalance") }
            )
            for (secret in
                listOf(
                    "Invented Person",
                    "invented-account",
                    "invented-reference",
                    "+123456789",
                    "invented-secret",
                )) assertFalse(events.any { it.stringOrNull("value") == secret })
        }
        for (action in listOf("balance-tap", "at-ear")) {
            val events =
                speechEvents(
                        patch(
                            base,
                            "action" to action,
                            "atEarVerified" to true,
                            "offlineNameVoice" to true,
                        )
                    )
                    .map(JsonElement::jsonObject)
            for (phrase in
                listOf("party-private", "balance-private", "available-private")) assertTrue(
                events.any { it.str("phrase") == phrase }
            )
        }
        assertEquals(
            array(
                listOf(
                    obj("phrase" to "sender", "value" to "Test Bank"),
                    obj("phrase" to "money-left", "slot" to "amount", "value" to "1000"),
                )
            ),
            speechEvents(patch(base, "allowedOptionalPhrases" to emptyList<String>())),
        )
        assertEquals(
            "balance-mismatch",
            speechEvents(patch(base, "balanceMismatch" to true))[0].jsonObject.str("phrase"),
        )
    }

    @Test
    fun personalPhoneSendersNeverSpeakTheirDigits() {
        for (length in 7..15) {
            val digits = "123456789012345".take(length)
            rejects("sender") { validateSender("sms-code:$digits") }
            assertEquals(
                obj("status" to "local"),
                identifySource(
                    obj(
                        "kind" to "sms",
                        "originatingAddress" to digits,
                        "originProof" to "receiver",
                    )
                ),
            )
            for (action in
                listOf(
                    "arrival",
                    "replay",
                    "balance-tap",
                    "at-ear",
                    "accessibility",
                )) for (verified in listOf(false, true)) {
                val fields =
                    patch(
                        emptyFields("debit"),
                        "amount" to "1000",
                        "phone" to "+$digits",
                        "account" to digits,
                        "reference" to digits,
                        "other" to listOf(digits),
                    )
                val events =
                    speechEvents(
                        obj(
                            "kind" to "debit",
                            "fields" to fields,
                            "verified" to verified,
                            "sender" to "Test Bank",
                            "action" to action,
                            "atEarVerified" to true,
                        )
                    )
                assertFalse(
                    events.map(JsonElement::jsonObject).any {
                        it.stringOrNull("value")?.contains(digits) == true
                    }
                )
            }
        }
    }

    @Test
    fun senderAndVerifiedNameGrammarExcludesRelays() {
        for (name in MESSAGING_PACKAGES) rejects("sender") { validateSender("app:$name") }
        rejects("sender") { validateSender("app:com.test.relay", listOf("com.test.relay")) }
        assertEquals(
            obj("status" to "unknown"),
            identifySource(
                obj(
                    "kind" to "sms",
                    "title" to "ADA",
                    "originatingAddress" to "KITE",
                    "originProof" to "unproven",
                )
            ),
        )
        assertEquals(
            obj("status" to "public", "key" to "sms-id:KITE"),
            identifySource(
                obj(
                    "kind" to "sms",
                    "title" to "ADA",
                    "originatingAddress" to "KITE",
                    "originProof" to "p4",
                )
            ),
        )
        validateVerifiedNames(listOf("Café Bank", "बैंक"))
        for (names in
            listOf(
                listOf("Kite-Bank"),
                listOf("Bank  Name"),
                listOf(" Bank"),
                listOf("Bank1"),
                listOf("Cafe\u0301 Bank"),
                listOf("Same", "Same"),
            )) rejects("sender-name") { validateVerifiedNames(names) }
    }
}
