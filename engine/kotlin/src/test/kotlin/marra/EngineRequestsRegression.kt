package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class EngineRequestsRegression {
    @Test
    fun pastedConfirmationUsesAuditedPipelineWithoutSenderObservation() {
        val first = prepareTeaching(teachingInput())
        val input = patch(teachingInput(), "source" to obj("kind" to "paste"), "existingHash" to first["hash"])
        assertEquals(JsonObject(first + obj("source" to "paste", "observedSource" to false)), prepareConfirmation(input))
        rejects("source") { prepareTeaching(input) }
        rejects("hash") { prepareConfirmation(patch(input, "existingHash" to "bad")) }
        rejects("hash") { prepareConfirmation(patch(input, "existingHash" to "0".repeat(64))) }
        rejects("source") { prepareConfirmation(patch(input, "source" to obj("kind" to "app", "package" to "com.public.bank"))) }
        rejects("sample-count") { prepareConfirmation(patch(input, "samples" to input.array("samples").take(3))) }
        rejects("sender-name") { prepareConfirmation(patch(input, "verifiedInstitutionNames" to listOf("Invalid7"))) }
        rejects("category") { prepareConfirmation(patch(input, "context" to patch(input.obj("context"), "categoryAllowed" to false))) }
        rejects("otp") { prepareConfirmation(patch(input, "otpSignal" to true)) }
        rejects("source") { prepareConfirmation(changeSample(input) { patch(it, "extraction" to patch(it.obj("extraction"), "sourceVerified" to false)) }) }
    }

    @Test
    fun stateRoundTripPreservesArithmeticDedupAndRequiresCoverage() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        val state = tracker.exportState(1.0)
        val restored = BalanceTracker.restoreState(state, 1.0, true)
        val next = balanceEvent("message" to "second", "receivedAt" to 2, "eventTime" to 2, "balance" to "9000")
        assertEquals(tracker.ingest(next), restored.ingest(next))
        assertTrue(restored.ingest(balanceEvent("receivedAt" to 3)).bool("duplicate"))
        assertEquals("none", BalanceTracker.restoreState(state, 1.0).ingest(next).str("comparison"))
        rejects("balance-state-time") { restored.ingest(balanceEvent("receivedAt" to 0)) }
        rejects("balance-state-version") { BalanceTracker.restoreState(state.replace("BALANCE-A", "BALANCE-B"), 1.0) }
        rejects("balance-state") { BalanceTracker.restoreState("{}", 1.0) }
        rejects("balance-state-size") { BalanceTracker.restoreState(" ".repeat(262145), 1.0) }
    }

    @Test
    fun stateValidatesExpiredRowsBeforeDroppingThemAndRequiresCanonicalBytes() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        val state = tracker.exportState(0.0)
        val parsed = Json.parseToJsonElement(state).jsonObject
        val baseline = parsed.array("baselines")[0].jsonObject
        for (change in listOf(
            "value" to "01", "profile" to "USD_DOT", "account" to "", "sender" to " bad",
            "receivedAt" to -1, "eventTime" to 1,
        )) {
            val malformed = compactJson(patch(parsed, "baselines" to listOf(patch(baseline, change))))
            rejects(if (change.first in listOf("receivedAt", "eventTime")) "balance-state-time" else "balance-state") {
                BalanceTracker.restoreState(malformed, 86400000.0, true)
            }
        }
        for (noncanonical in listOf(" $state", state.replace("\"savedAt\":0", "\"savedAt\":0.0"),
            state.replace("\"sender\"", "\"sen\\u0064er\""), state.replace("\"savedAt\":0", "\"savedAt\":0,\"savedAt\":0"))) {
            rejects("balance-state") { BalanceTracker.restoreState(noncanonical, 0.0, true) }
        }
        val expired = BalanceTracker.restoreState(state, 86400000.0, true)
        assertEquals("{\"version\":\"BALANCE-A\",\"savedAt\":86400000,\"baselines\":[],\"seen\":[]}", expired.exportState(86400000.0))
        assertEquals("none", expired.ingest(balanceEvent("receivedAt" to 86400000, "eventTime" to 86400000)).str("comparison"))
    }

    @Test
    fun stateRejectsUnportableLiveRowsAndClockRollbackWithoutMutation() {
        for ((key, value) in listOf("receivedAt" to 0.5, "eventTime" to 0.5, "eventTime" to 2.0)) {
            val tracker = BalanceTracker()
            val state = tracker.exportState(0.0)
            rejects("balance-state-time") { tracker.ingest(balanceEvent(key to value)) }
            assertEquals(state, tracker.exportState(0.0))
        }
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent("receivedAt" to 10, "eventTime" to 10))
        rejects("balance-state-time") { tracker.exportState(9.0) }
        assertTrue(tracker.ingest(balanceEvent("receivedAt" to 1)).bool("duplicate"))
        val state = tracker.exportState(10.0)
        rejects("balance-state-time") { BalanceTracker.restoreState(state, 9.0, true) }
        for (now in listOf(Double.NaN, Double.POSITIVE_INFINITY, -1.0, 0.5, 9007199254740992.0)) {
            rejects("balance-state-time") { BalanceTracker().exportState(now) }
            rejects("balance-state-time") { BalanceTracker.restoreState(state, now, true) }
        }
    }

    @Test
    fun restoredStateRetainsAccountCurrencyOrderingAndGapRules() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        val restored = BalanceTracker.restoreState(tracker.exportState(0.0), 0.0, true)
        val changes = listOf(
            obj("account" to "other", "balance" to "100"),
            obj("currency" to "USD", "profile" to "USD_DOT"),
            obj("balance" to "9000"),
            obj("coverageGap" to true, "balance" to "8000"),
            obj("outOfOrder" to true, "balance" to "7000"),
            obj("eventTime" to 0, "balance" to "6000"),
            obj("balance" to "5000"),
            obj("account" to null, "balance" to "4000"),
            obj("balance" to "4000"),
        )
        for ((index, change) in changes.withIndex()) {
            val event = JsonObject(balanceEvent("message" to "restore event $index", "receivedAt" to index + 1, "eventTime" to index + 1) + change)
            assertEquals(tracker.ingest(event), restored.ingest(event))
        }
    }

    @Test
    fun boundedBaselinesEvictOldestAndOversizedIngestIsAtomic() {
        val tracker = BalanceTracker()
        for (index in 0..1024) tracker.ingest(balanceEvent("account" to "account-$index", "message" to "event $index", "receivedAt" to index, "eventTime" to index))
        val state = Json.parseToJsonElement(tracker.exportState(1024.0)).jsonObject
        assertEquals(1024, state.array("baselines").size)
        assertFalse(state.array("baselines").any { it.jsonObject.str("account") == "account-0" })
        val oversized = BalanceTracker()
        var accepted = 0
        for (index in 0..255) {
            val snapshot = oversized.exportState(0.0)
            try {
                oversized.ingest(balanceEvent("message" to "${"x".repeat(1100)} $index"))
                accepted++
            } catch (error: EngineError) {
                assertEquals("balance-state-size", error.stage)
                assertEquals(snapshot, oversized.exportState(0.0))
            }
        }
        assertTrue(accepted > 0 && accepted < 256)
        val snapshot = oversized.exportState(0.0)
        assertEquals(snapshot, BalanceTracker.restoreState(snapshot, 0.0, true).exportState(0.0))
        assertTrue(oversized.ingest(balanceEvent("message" to "${"x".repeat(1100)} 0", "receivedAt" to 0)).bool("duplicate"))
    }

    @Test
    fun unportableLiveIdentityRejectsAtIngestBeforeSorting() {
        val tracker = BalanceTracker()
        rejects("balance-state") { tracker.ingest(balanceEvent("sender" to "\ud800", "knownSource" to false)) }
        tracker.ingest(balanceEvent("message" to "another", "knownSource" to false))
        val state = tracker.exportState(0.0)
        assertEquals(state, BalanceTracker.restoreState(state, 0.0, true).exportState(0.0))
    }

    @Test
    fun nonportableIngestsRejectBeforeChangingRowsOrClocks() {
        val tracker = BalanceTracker()
        tracker.ingest(balanceEvent())
        val snapshot = tracker.exportState(1.0)
        val invalid = mutableListOf<Pair<String, JsonObject>>()
        for (value in listOf(-1.0, 0.5, 9007199254740992.0, Double.MAX_VALUE)) {
            invalid += "balance-state-time" to obj("receivedAt" to value)
            invalid += "balance-state-time" to obj("eventTime" to value)
        }
        invalid += "balance-state-time" to obj("eventTime" to 3)
        invalid += "balance-state-time" to obj("message" to "Invented initial event", "coverageGap" to true, "eventTime" to 3)
        for (sender in listOf("", " bad", "a".repeat(145), "é".repeat(73), "e\u0301", "\ud800"))
            invalid += "balance-state" to obj("sender" to sender)
        for (account in listOf(" bad", "a".repeat(129), "\ud800"))
            invalid += "balance-state" to obj("account" to account)
        invalid += "balance-state" to obj("currency" to "USD")
        invalid += "balance-state" to obj("profile" to "NONE")
        invalid += "balance-state" to obj("balance" to "1".repeat(1025))
        invalid += "balance" to obj("amount" to "01")
        invalid += "normalized-limit" to obj("message" to "")
        invalid += "normalized-limit" to obj("message" to " \t\r\n")
        for ((stage, change) in invalid) {
            rejects(stage) { tracker.ingest(JsonObject(balanceEvent("message" to "Rejected alert", "receivedAt" to 2, "eventTime" to 2) + change)) }
            assertEquals(snapshot, tracker.exportState(1.0))
        }
        assertEquals("follows", tracker.ingest(balanceEvent("message" to "After rejection", "receivedAt" to 2, "eventTime" to 2, "balance" to "9000")).str("comparison"))
    }

    @Test
    fun ingestReservesCheckpointBytesForEveryLaterValidClock() {
        val tracker = BalanceTracker()
        val clock = 999999999999999.0
        for (index in 0..63) tracker.ingest(balanceEvent("knownSource" to false, "message" to "${"x".repeat(4000)} $index", "receivedAt" to clock, "eventTime" to clock))
        val snapshot = tracker.exportState(clock)
        val candidate = Json.parseToJsonElement(snapshot).jsonObject
        var last = balanceEvent("knownSource" to false, "message" to "tail", "receivedAt" to clock, "eventTime" to clock)
        val seen = candidate.array("seen") + obj("sender" to last.str("sender"), "message" to last.str("message"), "receivedAt" to clock)
        val room = 262144 - utf8(compactJson(patch(candidate, "savedAt" to 9007199254740991.0, "seen" to seen))).size
        assertTrue(room >= 0 && room + last.str("message").length <= 4096)
        last = patch(last, "message" to (last.str("message") + "z".repeat(room)))
        rejects("balance-state-size") { tracker.ingest(patch(last, "message" to (last.str("message") + "z"))) }
        assertEquals(snapshot, tracker.exportState(clock))
        tracker.ingest(last)
        val unreserved = Json.parseToJsonElement(tracker.exportState(clock)).jsonObject
        val unreservedSeen = unreserved.array("seen").map {
            if (it.jsonObject.str("message") == last.str("message")) patch(it.jsonObject, "message" to (last.str("message") + "z")) else it
        }
        val unreservedState = compactJson(patch(unreserved, "seen" to unreservedSeen))
        assertEquals(262144, utf8(unreservedState).size)
        rejects("balance-state-size") { BalanceTracker.restoreState(unreservedState, clock, true) }
        val full = tracker.exportState(clock + 1)
        assertEquals(262144, utf8(full).size)
        assertEquals(full, BalanceTracker.restoreState(full, clock + 1, true).exportState(clock + 1))
    }

    @Test
    fun acceptedIngestSequencePropertyAlwaysExportsAndRestores() {
        var seed = 0x4d415252
        fun random(limit: Int): Int {
            seed = seed xor (seed shl 13)
            seed = seed xor (seed ushr 17)
            seed = seed xor (seed shl 5)
            return ((seed.toLong() and 0xffffffffL) % limit).toInt()
        }
        var accepted = 0
        var rejected = 0
        repeat(64) {
            val tracker = BalanceTracker()
            var clock = 0.0
            var snapshot = tracker.exportState(clock)
            var restored = BalanceTracker.restoreState(snapshot, clock, true)
            repeat(32) step@{
                val receivedAt = clock + if (random(8) == 0) 86400000 else random(4)
                val event = balanceEvent(
                    "sender" to listOf("sms-id:KITE", "app:com.public.bank", "é😀")[random(3)],
                    "account" to listOf("ACCT-A", "ACCT-B", null, "")[random(4)],
                    "message" to "Alert ${random(8)}",
                    "receivedAt" to receivedAt, "eventTime" to maxOf(0.0, receivedAt - random(4)),
                    "balance" to random(20000).toString(), "knownSource" to (random(4) != 0),
                    "coverageGap" to (random(8) == 0), "outOfOrder" to (random(8) == 0),
                    "pending" to (random(8) == 0),
                )
                val variants = listOf(obj(), obj(), obj(), obj(), obj("currency" to "USD", "profile" to "USD_DOT"),
                    obj("eventTime" to receivedAt + 1), obj("sender" to "a".repeat(145)), obj("message" to ""),
                    obj("knownSource" to true, "account" to "a".repeat(129)), obj("receivedAt" to receivedAt + 0.5),
                    obj("knownSource" to true, "account" to "ACCT-A", "balance" to "1".repeat(1025), "pending" to false),
                    obj("message" to "Large ${"x".repeat(3000)} ${random(4)}"))
                val next = JsonObject(event + variants[random(variants.size)])
                val outcome = try {
                    tracker.ingest(next)
                } catch (error: EngineError) {
                    rejects(error.stage) { restored.ingest(next) }
                    assertEquals(snapshot, tracker.exportState(clock))
                    rejected++
                    return@step
                }
                accepted++
                assertEquals(outcome, restored.ingest(next))
                clock = receivedAt
                snapshot = tracker.exportState(clock)
                restored = BalanceTracker.restoreState(snapshot, clock, true)
                assertEquals(snapshot, restored.exportState(clock))
                BalanceTracker.restoreState(snapshot, clock).exportState(clock)
            }
        }
        assertTrue(accepted > 0 && rejected > 0)
    }

    @Test
    fun stateTimestampsFollowBinary64ButRequireCanonicalSpelling() {
        for ((raw, time) in listOf("1e-400" to 0.0, "1.0000000000000001" to 1.0)) {
            val tracker = BalanceTracker()
            tracker.ingest(balanceEvent("receivedAt" to Json.parseToJsonElement(raw), "eventTime" to Json.parseToJsonElement(raw)))
            val state = tracker.exportState(time)
            assertEquals(state, BalanceTracker.restoreState(state, time, true).exportState(time))
            val noncanonical = state.replace("\"savedAt\":${time.toLong()}", "\"savedAt\":$raw")
            rejects("balance-state") { BalanceTracker.restoreState(noncanonical, time, true) }
        }
    }

    @Test
    fun duplicateDiscontinuityClearsOnlyItsKnownAccountWithoutRebaselining() {
        for (flag in listOf("coverageGap", "outOfOrder")) {
            val tracker = BalanceTracker()
            tracker.ingest(balanceEvent())
            tracker.ingest(balanceEvent("account" to "other", "message" to "other account"))
            val restored = BalanceTracker.restoreState(tracker.exportState(0.0), 0.0, true)
            assertTrue(restored.ingest(balanceEvent(flag to true, "receivedAt" to 1)).bool("duplicate"))
            assertEquals("none", restored.ingest(balanceEvent("message" to "after discontinuity", "balance" to "9000", "receivedAt" to 2, "eventTime" to 2)).str("comparison"))
            assertEquals("follows", restored.ingest(balanceEvent("account" to "other", "message" to "other next", "balance" to "9000", "receivedAt" to 3, "eventTime" to 3)).str("comparison"))
        }
    }

    @Test
    fun deeplyNestedStateRejectsBeforeRecursiveJsonParsing() {
        rejects("balance-state") { BalanceTracker.restoreState("[".repeat(10000) + "]".repeat(10000), 0.0) }
    }
}

