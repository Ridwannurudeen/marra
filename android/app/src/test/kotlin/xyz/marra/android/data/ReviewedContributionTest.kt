package xyz.marra.android.data

import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import xyz.marra.protocol.*

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = android.app.Application::class)
class ReviewedContributionTest {
    @Test fun retirementProbeDistinguishesDeniedAbsentClientAndAdminMarkers() = runTest {
        assertEquals(RetirementProbe.Denied, probeRetirement { throw FirebaseFirestoreException("legacy marker denial", FirebaseFirestoreException.Code.PERMISSION_DENIED) })
        assertEquals(RetirementProbe.Absent, probeRetirement { null })
        for (marker in listOf(obj("retiredAt" to FirebaseCodec.requestTime), obj("retiredAt" to FirebaseCodec.requestTime, "admin" to true))) {
            assertEquals(RetirementProbe.Present(marker), probeRetirement { marker })
        }
    }
    @Test fun unavailableProbePropagatesAndNeverBecomesLegacyPermission() = runTest {
        val unavailable = FirebaseFirestoreException("offline", FirebaseFirestoreException.Code.UNAVAILABLE)
        val result = runCatching { probeRetirement { throw unavailable } }
        assertSame(unavailable, result.exceptionOrNull())
    }
    @Test fun markerArrivalBetweenReviewAndCommitStopsWithdrawalAndJoin() {
        val path = "retired/$hash"
        val parent = obj("revealed" to true, "trusted" to false, "teacherCount" to 1)
        val absent = mapOf(path to null)
        val marker = obj("retiredAt" to FirebaseCodec.requestTime)
        val draft = ReviewedContribution(absent, null) { records, _ ->
            val probe = records[path]?.let(RetirementProbe::Present) ?: RetirementProbe.Absent
            composeCommit(hash, "listener", null, true, ProtocolState(member, FirebaseCodec.requestTime, parent = parent, tagSalt = salt, retirementProbe = probe))
        }
        assertThrows(ContributionReviewRequired::class.java) { draft.revalidate(mapOf(path to marker)) }
        assertThrows(AdminRetirementRequired::class.java) { draft.revalidate(mapOf(path to JsonObject(marker + obj("admin" to true)))) }
        val trusted = JsonObject(parent + obj("trusted" to true, "teacherCount" to 2))
        val withdrawal = ReviewedContribution(absent, null) { records, _ ->
            val probe = records[path]?.let(RetirementProbe::Present) ?: RetirementProbe.Absent
            composeWithdrawal(hash, ProtocolState(member, FirebaseCodec.requestTime, parent = trusted,
                teacher = obj("withdrawn" to false, "typeVote" to null, "senderVote" to null), retirementProbe = probe))
        }
        assertThrows(RetiredTemplateRequired::class.java) { withdrawal.revalidate(mapOf(path to marker)) }
    }
    @Test fun markerDeletionReviewExposesDeletionWithoutInventedDocumentData() {
        val payload = FirebaseProtocolClient.writePayload("account", emptyList(), listOf(Operation("retired/$hash", obj(), delete = true)))
        assertEquals(obj("path" to "retired/$hash", "delete" to true), payload.array("operations").single())
    }
    @Test fun twoOrdinaryWithdrawalsCannotShareAReview() {
        assertThrows(IllegalArgumentException::class.java) {
            ReviewedContribution(emptyMap(), null) { _, _ -> listOf(
                Operation("templates/a/teachers/member", obj("withdrawn" to true)),
                Operation("senderGroups/b/teachers/member", obj("withdrawn" to true)),
            ) }
        }
    }
    private val member = googleMember("synthetic-teacher-a")
    private val usagePath = "usage/$member"
    private val hash = "A".repeat(64)
    private val salt = "000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F"
    private fun operations(records: Map<String, JsonObject?>, tagSalt: String?): List<Operation> = listOf(
        usageOperation(ProtocolState(member, FirebaseCodec.requestTime, FirebaseProtocolClient.usedCount(records[usagePath]), tagSalt = tagSalt), "lock", "templates/$hash"),
    )

    @Test fun firstCreateGeneratesOnceAndTransactionRetriesReuseExactlyThatSalt() {
        val absent = mapOf(usagePath to null)
        val draft = ReviewedContribution(absent, usagePath, ::operations)
        val generated = draft.operations.single().data.str("tagSalt")
        assertTrue(Regex("[0-9A-F]{64}").matches(generated))
        repeat(3) { assertEquals(draft.operations, draft.revalidate(absent)) }
        assertEquals(generated, draft.operations.single().data.str("tagSalt"))
        assertEquals(1, draft.operations.single().data.int("used"))
    }

    @Test fun existingUsageReusesSaltAcrossDevicesAndKeepsLifetimeCount() {
        val stored = mapOf(usagePath to obj("used" to 37, "tagSalt" to salt))
        repeat(2) {
            val device = ReviewedContribution(stored, usagePath, ::operations)
            assertEquals(salt, device.operations.single().data.str("tagSalt"))
            assertEquals(38, device.revalidate(stored).single().data.int("used"))
        }
    }

    @Test fun losingFirstCreateReadsWinnerAndRequiresAnotherReview() {
        val absent = mapOf(usagePath to null)
        val winner = mapOf(usagePath to obj("used" to 1, "tagSalt" to salt))
        val draft = ReviewedContribution(absent, usagePath, ::operations)
        assertThrows(ContributionReviewRequired::class.java) { draft.revalidate(winner) }
        val newReview = ReviewedContribution(winner, usagePath, ::operations)
        assertEquals(salt, newReview.operations.single().data.str("tagSalt"))
        assertEquals(2, newReview.operations.single().data.int("used"))
        assertNotEquals(draft.operations, newReview.operations)
    }

    @Test fun rawSaltChangesCannotHideBehindIdenticalRedactedReviews() {
        val before = mapOf(usagePath to obj("used" to 37, "tagSalt" to salt))
        val changed = mapOf(usagePath to obj("used" to 37, "tagSalt" to "B".repeat(64)))
        val draft = ReviewedContribution(before, usagePath, ::operations)
        val other = ReviewedContribution(changed, usagePath, ::operations)
        assertEquals(FirebaseProtocolClient.writePayload("account", listOf(usagePath), draft.operations),
            FirebaseProtocolClient.writePayload("account", listOf(usagePath), other.operations))
        assertThrows(ContributionReviewRequired::class.java) { draft.revalidate(changed) }
    }

    @Test fun firstCreateRaceCannotSendAPublicTagFromTheLosingSalt() {
        fun tagged(records: Map<String, JsonObject?>, tagSalt: String?): List<Operation> {
            val tag = saltedAccountTag(hash, member, requireNotNull(tagSalt))
            val target = "readings/$hash/proposals/$tag"
            return listOf(Operation(target, obj("proposerTag" to tag)),
                usageOperation(ProtocolState(member, FirebaseCodec.requestTime, FirebaseProtocolClient.usedCount(records[usagePath]), tagSalt = tagSalt), "reading-propose", target))
        }
        val draft = ReviewedContribution(mapOf(usagePath to null), usagePath, ::tagged)
        val winner = mapOf(usagePath to obj("used" to 1, "tagSalt" to salt))
        assertThrows(ContributionReviewRequired::class.java) { draft.revalidate(winner) }
        val newReview = ReviewedContribution(winner, usagePath, ::tagged)
        assertEquals(saltedAccountTag(hash, member, salt), newReview.operations.first().data.str("proposerTag"))
        assertNotEquals(draft.operations.first().path, newReview.operations.first().path)
    }

    @Test fun anotherSuccessfulChargeRequiresReviewBeforeAnyWrites() {
        val stored = mapOf(usagePath to obj("used" to 37, "tagSalt" to salt))
        val changed = mapOf(usagePath to obj("used" to 38, "tagSalt" to salt))
        val draft = ReviewedContribution(stored, usagePath, ::operations)
        assertThrows(ContributionReviewRequired::class.java) { draft.revalidate(changed) }
    }

    @Test fun legacySaltlessUsageNeverGeneratesAReplacementOrResetsBudget() {
        var composed = false
        val stored = mapOf(usagePath to obj("used" to 37))
        assertThrows(UsageMigrationRequired::class.java) {
            ReviewedContribution(stored, usagePath) { _, _ -> composed = true; emptyList() }
        }
        assertFalse(composed)
        assertEquals(37, stored.getValue(usagePath)!!.int("used"))
    }

    @Test fun withdrawalDoesNotReadOrRequireUsageSalt() {
        val draft = ReviewedContribution(emptyMap(), null) { _, tagSalt ->
            assertNull(tagSalt)
            listOf(Operation("teachers/own", obj("withdrawn" to true)))
        }
        assertEquals(draft.operations, draft.revalidate(emptyMap()))
    }

    @Test fun identicalDataWithDifferentFieldWritesStillRequiresReview() {
        val before = mapOf("ballot" to obj("updated" to false))
        val draft = ReviewedContribution(before, null) { records, _ ->
            val field = if (records.getValue("ballot")!!.bool("updated")) "different" else "original"
            listOf(Operation("templates/$hash", obj("teacherCount" to 2), listOf(FieldUpdate(listOf(field), JsonPrimitive(2)))))
        }
        assertThrows(ContributionReviewRequired::class.java) { draft.revalidate(mapOf("ballot" to obj("updated" to true))) }
    }
}
