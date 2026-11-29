package xyz.marra.android.data

import com.google.firebase.firestore.FirebaseFirestoreException
import marra.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = android.app.Application::class)
class LibraryRevalidationTest {
    private val hash = "A".repeat(64)
    private val other = "B".repeat(64)
    private fun pairingSnapshot(includeParty: Boolean = true): kotlinx.serialization.json.JsonObject {
        val anchors = listOf("Kite Bank transaction debit ", " to ", " balance ", " end")
        val templateHash = skeletonHash(anchors)
        val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "balance"))
        val context = obj("hash" to templateHash, "typingDigest" to typingDigest(typing), "model" to obj("key" to "fixture-model", "modelVersion" to "fixture-a", "enabled" to true, "requestedTemperature" to 0, "temperatureZeroVerified" to true))
        val reading = obj("version" to "READING-A", "hash" to templateHash, "typingDigest" to typingDigest(typing), "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to "fixture-model", "modelVersion" to "fixture-a", "temperature" to 0,
            "kind" to "debit", "effect" to "debit", "feeMode" to "none", "tariffId" to "none", "tariffPage" to 0,
            "steps" to (listOf(obj("phrase" to "money-left", "slot" to "amount")) + if (includeParty) listOf(obj("phrase" to "party-private", "slot" to "counterparty")) else emptyList()))
        val digest = readingDigest(reading, typing, context)
        val plan = obj("readingDigest" to digest, "typingDigest" to reading["typingDigest"], "kind" to reading["kind"], "effect" to reading["effect"], "feeMode" to reading["feeMode"])
        return obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"), "templates" to listOf(obj("hash" to templateHash, "canonical" to serialize(anchors), "typing" to typing,
            "readings" to listOf(obj("status" to "confirmed", "digest" to digest, "payload" to reading)), "context" to context)),
            "bindings" to listOf(obj("hash" to templateHash, "senderHash" to senderDigest("sms-id:KITE"), "plan" to plan, "verifiedNames" to listOf("Kite Bank"))), "bindingConflicts" to emptyList<String>())
    }
    private fun localPairing(snapshot: kotlinx.serialization.json.JsonObject): kotlinx.serialization.json.JsonObject {
        val template = snapshot.array("templates").first() as kotlinx.serialization.json.JsonObject
        val record = template.array("readings").first() as kotlinx.serialization.json.JsonObject
        val payload = record.obj("payload")
        val plan = obj("readingDigest" to record["digest"], "typingDigest" to payload["typingDigest"], "kind" to payload["kind"], "effect" to payload["effect"], "feeMode" to payload["feeMode"])
        return obj("originatingAddress" to "+12025550123", "hash" to template["hash"], "plan" to plan, "currency" to "NGN", "verifiedNames" to listOf("Kite Bank"), "tariffId" to "none")
    }
    @Test fun pruningRemovesOnlyAffectedTemplatesAndSenderBindings() {
        val snapshot = obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"),
            "templates" to listOf(obj("hash" to hash, "readings" to emptyList<String>()), obj("hash" to other, "readings" to emptyList<String>())),
            "bindings" to listOf(obj("hash" to hash, "senderHash" to senderDigest("sms-id:KITE")), obj("hash" to other, "senderHash" to senderDigest("sms-id:CEDAR"))),
            "bindingConflicts" to listOf(obj("hash" to hash, "senderHash" to "C".repeat(64)), obj("hash" to other, "senderHash" to "D".repeat(64))))
        val fetched = kotlinx.serialization.json.JsonObject(snapshot + obj("templates" to emptyList<String>(), "bindings" to emptyList<String>(), "bindingConflicts" to emptyList<String>()))
        val pruned = mergeLibraryRefresh(snapshot, LibraryRefresh(fetched, setOf(hash), emptySet()))
        assertEquals(listOf(other), pruned.array("templates").map { (it as kotlinx.serialization.json.JsonObject).str("hash") })
        assertEquals(listOf(other), pruned.array("bindings").map { (it as kotlinx.serialization.json.JsonObject).str("hash") })
        assertEquals(listOf(other), pruned.array("bindingConflicts").map { (it as kotlinx.serialization.json.JsonObject).str("hash") })
        assertEquals(snapshot["languages"], pruned["languages"])
        assertEquals(2, snapshot.array("templates").size)
    }
    @Test fun documentEvidenceRetainsExactScopeAndCause() {
        val refusal = FirebaseFirestoreException("server refused", FirebaseFirestoreException.Code.PERMISSION_DENIED)
        val error = LibraryRevalidationRequired(setOf(hash), "templates/$hash", refusal)
        assertEquals(setOf(hash), error.hashes)
        assertEquals("templates/$hash", error.documentPath)
        assertSame(refusal, error.cause)
    }
    @Test fun unchangedExactLocalPairingSurvivesRefresh() {
        val snapshot = pairingSnapshot()
        val pairings = array(listOf(localPairing(snapshot)))
        assertEquals(pairings, filterLocalPairings(snapshot, pairings))
    }
    @Test fun confirmedDigestWithoutActiveSenderPlanDoesNotReactivatePairing() {
        val snapshot = pairingSnapshot()
        val pairings = array(listOf(localPairing(snapshot)))
        val pending = kotlinx.serialization.json.JsonObject(snapshot + obj("bindings" to emptyList<String>()))
        assertTrue(filterLocalPairings(pending, pairings).isEmpty())
        assertEquals(pairings, filterLocalPairings(snapshot, pairings))
        val otherDigest = pairingSnapshot(includeParty = false).array("bindings")
        assertTrue(filterLocalPairings(kotlinx.serialization.json.JsonObject(snapshot + obj("bindings" to otherDigest)), pairings).isEmpty())
    }
    @Test fun quarantinedDigestCannotReactivateEvenWhenItsPlanIsActive() {
        val snapshot = pairingSnapshot()
        val pairing = localPairing(snapshot)
        val quarantined = kotlinx.serialization.json.JsonObject(snapshot + obj("localQuarantine" to listOf(obj("hash" to pairing["hash"],
            "readingDigests" to listOf(pairing.obj("plan").str("readingDigest")), "checkedAt" to "2026-11-22T01:00:00Z"))))
        assertTrue(filterLocalPairings(quarantined, array(listOf(pairing))).isEmpty())
    }
    @Test fun helperApprovalSurvivesOrdinarySyncAndOtherDigestRemovalButNotRenewedRetirement() {
        val snapshot = pairingSnapshot()
        val pairing = localPairing(snapshot)
        val digest = pairing.obj("plan").str("readingDigest")
        val checkedAt = "2026-11-22T01:00:00Z"
        val marker = obj("hash" to pairing["hash"], "readingDigests" to listOf(digest), "checkedAt" to checkedAt)
        val approval = obj("originatingAddress" to pairing["originatingAddress"], "hash" to pairing["hash"], "readingDigest" to digest, "checkedAt" to checkedAt)
        val approved = kotlinx.serialization.json.JsonObject(snapshot + obj("localQuarantine" to listOf(marker), "localPairingApprovals" to listOf(approval)))
        val pairings = array(listOf(pairing))
        assertEquals(pairings, filterLocalPairings(recordLibraryRefresh(approved, snapshot), pairings))
        val template = snapshot.array("templates").single() as kotlinx.serialization.json.JsonObject
        val otherRecord = (pairingSnapshot(includeParty = false).array("templates").single() as kotlinx.serialization.json.JsonObject).array("readings").single()
        val withOther = kotlinx.serialization.json.JsonObject(approved + obj("templates" to listOf(kotlinx.serialization.json.JsonObject(template + obj("readings" to (template.array("readings") + otherRecord))))))
        val removedOther = recordLibraryRefresh(withOther, snapshot, "2026-11-22T02:00:00Z")
        assertEquals(pairings, filterLocalPairings(removedOther, pairings))
        val absent = kotlinx.serialization.json.JsonObject(snapshot + obj("templates" to emptyList<String>(), "bindings" to emptyList<String>()))
        val retired = recordLibraryRefresh(removedOther, absent, "2026-11-22T03:00:00Z")
        assertTrue(retired.array("localPairingApprovals").isEmpty())
        assertTrue(filterLocalPairings(recordLibraryRefresh(retired, snapshot), pairings).isEmpty())
    }
    @Test fun sameHashWithDifferentConfirmedReadingMakesOldPairingInactive() {
        val before = pairingSnapshot()
        val refreshed = pairingSnapshot(includeParty = false)
        assertEquals((before.array("templates")[0] as kotlinx.serialization.json.JsonObject)["hash"], (refreshed.array("templates")[0] as kotlinx.serialization.json.JsonObject)["hash"])
        assertTrue(filterLocalPairings(refreshed, array(listOf(localPairing(before)))).isEmpty())
    }
    @Test fun absentHashWrongCurrencyOrTariffMakesPairingInactive() {
        val snapshot = pairingSnapshot()
        val pairing = localPairing(snapshot)
        val empty = kotlinx.serialization.json.JsonObject(snapshot + obj("templates" to emptyList<String>()))
        assertTrue(filterLocalPairings(empty, array(listOf(pairing))).isEmpty())
        assertTrue(filterLocalPairings(snapshot, array(listOf(kotlinx.serialization.json.JsonObject(pairing + obj("currency" to "USD"))))).isEmpty())
        assertTrue(filterLocalPairings(snapshot, array(listOf(kotlinx.serialization.json.JsonObject(pairing + obj("tariffId" to "different-tariff"))))).isEmpty())
    }
    @Test fun engineValidationErrorInOnePairingDoesNotAbortTheNextPairing() {
        val snapshot = pairingSnapshot()
        val valid = localPairing(snapshot)
        val invalid = kotlinx.serialization.json.JsonObject(valid + obj("plan" to obj("readingDigest" to "invalid")))
        val template = snapshot.array("templates").single() as kotlinx.serialization.json.JsonObject
        val error = assertThrows(EngineError::class.java) {
            selectReading(invalid.obj("plan"), template.array("readings"), template.obj("typing"), template.obj("context"))
        }
        assertEquals("binding", error.stage)
        assertTrue(IllegalArgumentException::class.java.isAssignableFrom(EngineError::class.java))
        assertEquals(array(listOf(valid)), filterLocalPairings(snapshot, array(listOf(invalid, valid))))
    }
    @Test fun suspendedTemplateMakesItsPairingInactiveUntilCleared() {
        val snapshot = pairingSnapshot()
        val pairing = localPairing(snapshot)
        val suspended = kotlinx.serialization.json.JsonObject(snapshot + obj("localSuspended" to listOf(pairing.str("hash"))))
        assertTrue(filterLocalPairings(suspended, array(listOf(pairing))).isEmpty())
        assertEquals(array(listOf(pairing)), filterLocalPairings(snapshot, array(listOf(pairing))))
    }
    @Test fun quarantineMarkerRetainsOnlyPublicRemovedDigestHistory() {
        val before = pairingSnapshot()
        val after = pairingSnapshot(includeParty = false)
        val recorded = recordLibraryRefresh(before, after, "2026-11-22T01:00:00Z")
        val marker = recorded.array("localQuarantine").single() as kotlinx.serialization.json.JsonObject
        assertEquals((before.array("templates")[0] as kotlinx.serialization.json.JsonObject)["hash"], marker["hash"])
        assertEquals(1, marker.array("readingDigests").size)
        assertEquals(setOf("hash", "readingDigests", "checkedAt"), marker.keys)
        assertEquals(1, recorded.array("templates").size)
        assertEquals(recorded["localQuarantine"], recordLibraryRefresh(recorded, after)["localQuarantine"])
    }
}
