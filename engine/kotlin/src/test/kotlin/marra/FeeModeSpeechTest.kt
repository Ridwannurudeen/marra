package marra

import kotlinx.serialization.json.JsonObject
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class FeeModeSpeechTest {
    @Test fun unknownFeeTreatmentSpeaksTheFeeLocallyWithoutAFeeStepOrDerivedTotal() {
        for (kind in listOf("debit", "credit", "reversal")) {
            val primary = when (kind) { "debit" -> "money-left"; "credit" -> "money-in"; else -> "reversal" }
            val fields = obj("amount" to "1000", "fee" to "100", "balance" to "8900")
            val events = speechEvents(obj("kind" to kind, "verified" to true, "fields" to fields,
                "action" to "replay", "allowedOptionalPhrases" to emptyList<String>(),
                "reading" to obj("feeMode" to "unknown", "steps" to listOf(obj("phrase" to primary, "slot" to "amount")))))
            assertEquals(array(listOf(obj("phrase" to primary, "slot" to "amount", "value" to "1000"),
                obj("phrase" to "fee-mode-unconfirmed", "slot" to "fee", "value" to "100"))), events)
            assertEquals(obj("comparison" to "none", "expected" to null, "baseline" to "8900"),
                checkBalance(obj("previous" to "10000", "kind" to kind, "effect" to if (kind == "credit") "credit" else "debit",
                    "feeMode" to "unknown", "amount" to "1000", "fee" to "100", "balance" to "8900", "knownSource" to true)))
        }
    }

    @Test fun unknownFeeTreatmentReanchorsOnlyWhenItIsTheSoleReasonNoClaimWasMade() {
        val base = obj("previous" to "10000", "kind" to "debit", "effect" to "debit", "feeMode" to "unknown",
            "amount" to "1000", "fee" to "100", "balance" to "8900", "knownSource" to true)
        fun with(vararg patch: Pair<String, Any?>) = JsonObject(base + obj(*patch))
        val kept = obj("comparison" to "none", "expected" to null, "baseline" to "10000")
        assertEquals(kept, checkBalance(with("pending" to true)))
        assertEquals(kept, checkBalance(with("knownSource" to false)))
        assertEquals(kept, checkBalance(with("kind" to "failed")))
        assertEquals(kept, checkBalance(with("kind" to "otp")))
        assertEquals(kept, checkBalance(with("balance" to null)))
        assertEquals(kept, checkBalance(with("kind" to "reversal", "effect" to "none")))
        assertEquals(obj("comparison" to "none", "expected" to null, "baseline" to "8900"), checkBalance(with("previous" to null)))
        assertEquals("balance", assertThrows(EngineError::class.java) { checkBalance(with("fee" to "-1")) }.stage)
    }

    @Test fun anUnknownFeeAlertReanchorsTheTrackerSoTheNextAlertFollows() {
        fun event(message: String, receivedAt: Int, vararg patch: Pair<String, Any?>) = JsonObject(obj("sender" to "sms-id:KITE",
            "currency" to "NGN", "account" to "XX12", "profile" to "NGN_DOT", "message" to message, "receivedAt" to receivedAt,
            "eventTime" to receivedAt, "kind" to "debit", "effect" to "debit", "feeMode" to "none", "amount" to "1000", "fee" to null,
            "balance" to "10000", "knownSource" to true) + obj(*patch))
        val tracker = BalanceTracker()
        assertEquals(obj("comparison" to "none", "expected" to null, "baseline" to "10000"), tracker.ingest(event("fictional-first", 1000)))
        assertEquals(obj("comparison" to "none", "expected" to null, "baseline" to "8900"),
            tracker.ingest(event("fictional-fee", 2000, "feeMode" to "unknown", "fee" to "100", "balance" to "8900")))
        assertEquals(obj("comparison" to "follows", "expected" to "8400", "baseline" to "8400"),
            tracker.ingest(event("fictional-next", 3000, "amount" to "500", "balance" to "8400")))

        val held = BalanceTracker()
        held.ingest(event("fictional-first", 1000))
        for ((message, patch) in listOf("fictional-pending" to ("pending" to true), "fictional-failed" to ("kind" to "failed"),
            "fictional-otp" to ("kind" to "otp"))) {
            assertEquals(obj("comparison" to "none", "expected" to null, "baseline" to "10000"),
                held.ingest(event(message, 2000, "feeMode" to "unknown", "fee" to "100", "balance" to "8900", patch)))
        }
        assertEquals(obj("comparison" to "none", "expected" to null, "baseline" to null),
            held.ingest(event("fictional-unknown-source", 2000, "feeMode" to "unknown", "fee" to "100", "balance" to "8900", "knownSource" to false)))
        assertEquals(obj("comparison" to "follows", "expected" to "9500", "baseline" to "9500"),
            held.ingest(event("fictional-next", 3000, "amount" to "500", "balance" to "9500")))
    }

    @Test fun theFeeDisclosureKeepsTheAmountOutOfItsSentencesAndOnlyEnglishIsReviewed() {
        assertEquals(FeeDisclosure("A fee was charged.",
            "Whether it was added to the amount or included in it is not confirmed.", true), FEE_MODE_UNCONFIRMED["en"])
        assertEquals(FeeDisclosure("Des frais ont été prélevés.",
            "Il n\u2019est pas confirmé s\u2019ils ont été ajoutés au montant ou inclus dans celui-ci.", false), FEE_MODE_UNCONFIRMED["fr"])
        assertEquals(listOf("en", "ha", "sw", "hi", "fr"), FEE_MODE_UNCONFIRMED.keys.toList())
        for ((language, entry) in FEE_MODE_UNCONFIRMED) {
            assertEquals(language == "en", entry.reviewed)
            assertFalse(Regex("\\d|[^\u202f][;:?!]").containsMatchIn(entry.charged + entry.treatment))
        }
    }
}
