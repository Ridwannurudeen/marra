package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

internal fun balanceEvent(vararg fields: Pair<String, Any?>) =
    patch(
        obj(
            "kind" to "debit",
            "effect" to "debit",
            "feeMode" to "none",
            "amount" to "1000",
            "fee" to null,
            "balance" to "10000",
            "knownSource" to true,
            "sender" to "app:com.test.bank",
            "currency" to "NGN",
            "account" to "invented-account",
            "profile" to "NGN_DOT",
            "message" to "Invented initial event",
            "receivedAt" to 0,
            "eventTime" to 0,
        ),
        *fields,
    )

class BalanceProperties {
    @Test
    fun exactArithmeticAndFeeOnce() {
        val base =
            obj(
                "previous" to "10000",
                "kind" to "debit",
                "effect" to "debit",
                "feeMode" to "none",
                "amount" to "1000",
                "fee" to null,
                "balance" to "9000",
                "knownSource" to true,
            )
        val cases =
            listOf(
                obj("fee" to "100", "feeMode" to "additional", "balance" to "8900") to "8900",
                obj("fee" to "100", "feeMode" to "included") to "9000",
                obj(
                    "kind" to "credit",
                    "effect" to "credit",
                    "fee" to "100",
                    "feeMode" to "additional",
                    "balance" to "10900",
                ) to "10900",
                obj(
                    "kind" to "credit",
                    "effect" to "credit",
                    "fee" to "100",
                    "feeMode" to "included",
                    "balance" to "11000",
                ) to "11000",
                obj("kind" to "reversal", "effect" to "credit", "balance" to "11000") to "11000",
                obj("kind" to "reversal", "effect" to "debit") to "9000",
                obj("kind" to "fee", "fee" to "100", "balance" to "9900") to "9900",
                obj(
                    "previous" to "9007199254740993123456",
                    "kind" to "credit",
                    "effect" to "credit",
                    "balance" to "9007199254740993124456",
                ) to "9007199254740993124456",
                obj(
                    "previous" to "-500",
                    "kind" to "credit",
                    "effect" to "credit",
                    "balance" to "500",
                ) to "500",
            )
        for ((change, expected) in cases) assertEquals(
            obj("comparison" to "follows", "expected" to expected, "baseline" to expected),
            checkBalance(JsonObject(base + change)),
        )
        for (change in
            listOf(
                obj("feeMode" to "unknown", "fee" to "100"),
                obj("kind" to "failed"),
                obj("kind" to "loan_due"),
                obj("kind" to "token"),
                obj("kind" to "otp"),
                obj("pending" to true),
                obj("knownSource" to false),
                obj("amount" to null),
                obj("balance" to null),
                obj("kind" to "reversal", "effect" to "none"),
            )) assertEquals("none", checkBalance(JsonObject(base + change)).str("comparison"))
        for (invalid in listOf("01", "-0", "1.0", "+1")) rejects("balance") {
            checkBalance(patch(base, "previous" to invalid))
        }
        assertEquals(
            "9900",
            checkBalance(patch(base, "kind" to "fee", "fee" to "100", "balance" to "8900"))
                .str("expected"),
        )
    }

    @Test
    fun discontinuityAndSuppressedEvents() {
        val tracker = BalanceTracker()
        assertEquals("none", tracker.ingest(balanceEvent()).str("comparison"))
        fun next(message: String, time: Int, balance: String, vararg changes: Pair<String, Any?>) =
            tracker.ingest(
                balanceEvent(
                    "message" to message,
                    "receivedAt" to time,
                    "eventTime" to time,
                    "balance" to balance,
                    *changes,
                )
            )
        assertEquals("follows", next("next", 1, "9000").str("comparison"))
        val warning = next("gap", 2, "8500")
        assertEquals("warning", warning.str("comparison"))
        assertEquals("8000", warning.str("expected"))
        assertEquals("follows", next("resume", 3, "7500").str("comparison"))
        for ((i, change) in
            listOf(
                    "pending" to true,
                    "kind" to "failed",
                    "knownSource" to false,
                    "amount" to null,
                    "account" to null,
                )
                .withIndex()) assertEquals(
            "none",
            next("suppressed $i", 4 + i, "123456", change).str("comparison"),
        )
        assertEquals(
            "follows",
            next("resumed", 20, "6500", "availableBalance" to "42").str("comparison"),
        )
    }

    @Test
    fun missingAccountsDoNotBorrowOrCreateBaseline() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        for ((i, account) in listOf(null, "", null).withIndex()) assertEquals(
            obj("comparison" to "none", "expected" to null, "baseline" to null),
            tracker.ingest(
                balanceEvent(
                    "account" to account,
                    "message" to "absent $i",
                    "receivedAt" to i + 1,
                    "eventTime" to i + 1,
                    "balance" to (9000 - i * 1000).toString(),
                )
            ),
        )
        assertEquals(
            "follows",
            tracker
                .ingest(
                    balanceEvent(
                        "message" to "known resumes",
                        "receivedAt" to 4,
                        "eventTime" to 4,
                        "balance" to "9000",
                    )
                )
                .str("comparison"),
        )
    }

    @Test
    fun stateResetSeparatesSourcesAccountsCurrenciesAndProfiles() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        val cases =
            listOf(
                obj("account" to "other", "message" to "other account"),
                obj("sender" to "app:com.other.bank", "message" to "other sender"),
                obj("coverageGap" to true, "message" to "gap", "balance" to "8000"),
                obj("message" to "after gap", "balance" to "7000"),
                obj(
                    "outOfOrder" to true,
                    "message" to "out of order",
                    "balance" to "6000",
                    "eventTime" to 2,
                ),
                obj("message" to "after out of order", "balance" to "5000"),
                obj("message" to "earlier timestamp", "balance" to "4000", "eventTime" to 1),
            )
        for ((i, change) in cases.withIndex()) assertEquals(
            if (i in listOf(3, 5)) "follows" else "none",
            tracker
                .ingest(
                    JsonObject(balanceEvent("receivedAt" to i + 1, "eventTime" to i + 1) + change)
                )
                .str("comparison"),
        )
        val euro = BalanceTracker()
        euro.ingest(balanceEvent("currency" to "EUR", "profile" to "EUR_DOT"))
        assertEquals(
            "none",
            euro
                .ingest(
                    balanceEvent(
                        "currency" to "EUR",
                        "profile" to "EUR_COMMA",
                        "message" to "profile changed",
                        "receivedAt" to 1,
                        "eventTime" to 1,
                        "balance" to "9000",
                    )
                )
                .str("comparison"),
        )
        assertEquals(
            "follows",
            euro
                .ingest(
                    balanceEvent(
                        "currency" to "EUR",
                        "profile" to "EUR_COMMA",
                        "message" to "same profile",
                        "receivedAt" to 2,
                        "eventTime" to 2,
                        "balance" to "8000",
                    )
                )
                .str("comparison"),
        )
        val currency = BalanceTracker()
        currency.ingest(balanceEvent())
        assertEquals(
            "none",
            currency
                .ingest(
                    balanceEvent(
                        "message" to "USD",
                        "currency" to "USD",
                        "profile" to "USD_DOT",
                        "receivedAt" to 1,
                        "eventTime" to 1,
                    )
                )
                .str("comparison"),
        )
        assertEquals(
            "none",
            currency
                .ingest(
                    balanceEvent(
                        "message" to "NGN again",
                        "receivedAt" to 2,
                        "eventTime" to 2,
                        "balance" to "9000",
                    )
                )
                .str("comparison"),
        )
    }

    @Test
    fun normalizedDedupExpiryAndCapacityEviction() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        assertTrue(
            tracker
                .ingest(
                    balanceEvent(
                        "message" to "  Invented\tinitial event\r\n",
                        "receivedAt" to 1000,
                        "eventTime" to 1000,
                    )
                )
                .bool("duplicate")
        )
        assertFalse(
            tracker
                .ingest(balanceEvent("receivedAt" to 86400000, "eventTime" to 86400000))
                .bool("duplicate")
        )
        val capped = BalanceTracker()
        capped.ingest(balanceEvent("message" to "aaa", "knownSource" to false))
        for (i in 0..1023) capped.ingest(
            balanceEvent("message" to "zzz $i", "knownSource" to false)
        )
        assertFalse(
            capped
                .ingest(
                    balanceEvent(
                        "message" to "aaa",
                        "knownSource" to false,
                        "receivedAt" to 1,
                        "eventTime" to 1,
                    )
                )
                .bool("duplicate")
        )
    }
}
