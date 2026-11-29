package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class Rev62ProtocolTest {
    private val hash = "A".repeat(64)
    private val member = "B".repeat(64)
    private val now = obj("\$requestTime" to true)
    private val teacher = obj("withdrawn" to false, "typeVote" to null, "senderVote" to null)
    private fun state(count: Int = 2, trusted: Boolean = true, probe: RetirementProbe = RetirementProbe.Absent) =
        ProtocolState(member, now, parent = obj("revealed" to true, "trusted" to trusted, "teacherCount" to count),
            teacher = teacher, tagSalt = "C".repeat(64), retirementProbe = probe)

    @Test fun absentProbeBuildsExactFourWriteRetirementWithoutCharge() {
        val writes = composeWithdrawal(hash, state())
        assertEquals(listOf("templates/$hash", teacherPath(hash, member), "retired/$hash", "retirementRequests/$member"), writes.map { it.path })
        assertEquals(obj("retiredAt" to now), writes[2].data)
        assertEquals(obj("hash" to hash, "updatedAt" to now), writes[3].data)
        assertFalse(writes.any { it.path.startsWith("usage/") || it.delete })
    }
    @Test fun deniedProbeKeepsLegacyTwoWrites() {
        assertEquals(2, composeWithdrawal(hash, state(probe = RetirementProbe.Denied)).size)
    }
    @Test fun presentAndAdminProbesBlockTrustDrop() {
        for (marker in listOf(obj("retiredAt" to now), obj("retiredAt" to now, "admin" to true))) {
            assertThrows(RetiredTemplateRequired::class.java) { composeWithdrawal(hash, state(probe = RetirementProbe.Present(marker))) }
        }
    }
    @Test fun trustRetainingAndAlreadyUntrustedWithdrawalsStayOrdinary() {
        val marker = RetirementProbe.Present(obj("retiredAt" to now, "admin" to true))
        assertEquals(2, composeWithdrawal(hash, state(count = 3, probe = marker)).size)
        assertEquals(2, composeWithdrawal(hash, state(count = 1, trusted = false, probe = marker)).size)
    }
    @Test fun coherentPaidSaltedRetrustAtomicallyDeletesClientMarker() {
        val s = state(count = 1, trusted = false, probe = RetirementProbe.Present(obj("retiredAt" to now))).copy(teacher = null, used = 37)
        val writes = composeCommit(hash, "listener", null, true, s)
        assertEquals(4, writes.size)
        assertEquals(2, writes[0].data.int("teacherCount"))
        assertTrue(writes[0].data.bool("trusted"))
        assertEquals(38, writes[2].data.int("used"))
        assertEquals("C".repeat(64), writes[2].data.str("tagSalt"))
        assertEquals("retired/$hash", writes[3].path)
        assertTrue(writes[3].delete)
    }
    @Test fun adminMarkerBlocksEveryJoinIncludingFirstTeaching() {
        val s = state(probe = RetirementProbe.Present(obj("retiredAt" to now, "admin" to true))).copy(teacher = null)
        for (parent in listOf(null, s.parent)) assertThrows(AdminRetirementRequired::class.java) {
            composeCommit(hash, "listener", null, true, s.copy(parent = parent))
        }
    }
    @Test fun inconsistentAndAlreadyTrustedJoinsNeverDeleteMarker() {
        for (s in listOf(state(count = 3, trusted = false), state(count = 2))) {
            val writes = composeCommit(hash, "listener", null, true, s.copy(teacher = null, retirementProbe = RetirementProbe.Present(obj("retiredAt" to now))))
            assertFalse(writes.any { it.delete })
        }
    }
    @Test fun absentAndDeniedJoinsDoNotDeleteMarker() {
        for (probe in listOf(RetirementProbe.Absent, RetirementProbe.Denied)) {
            assertEquals(3, composeCommit(hash, "listener", null, true, state(count = 1, trusted = false, probe = probe).copy(teacher = null)).size)
        }
    }
    @Test fun deniedParentRetrustUsesOnlyTwoGuardedParentFieldsAndOrdinaryPaidJoin() {
        val s = state(probe = RetirementProbe.Present(obj("retiredAt" to now))).copy(parent = null, teacher = null, used = 37)
        val writes = composeRetrustCommit(hash, "listener", null, true, s)
        assertEquals(4, writes.size)
        assertEquals(obj("teacherCount" to 2, "trusted" to true), writes[0].data)
        assertEquals(setOf(FieldUpdate(listOf("teacherCount"), JsonPrimitive(2)), FieldUpdate(listOf("trusted"), JsonPrimitive(true))), writes[0].fieldUpdates!!.toSet())
        assertEquals(38, writes[2].data.int("used"))
        assertEquals("C".repeat(64), writes[2].data.str("tagSalt"))
        assertTrue(writes[3].delete)
        for (probe in listOf(RetirementProbe.Absent, RetirementProbe.Denied)) assertThrows(IllegalArgumentException::class.java) {
            composeRetrustCommit(hash, "listener", null, true, s.copy(retirementProbe = probe))
        }
        assertThrows(IllegalArgumentException::class.java) { composeRetrustCommit(hash, "listener", null, true, s.copy(teacher = teacher)) }
        assertThrows(IllegalArgumentException::class.java) { composeRetrustCommit(hash, "listener", null, true, s.copy(tagSalt = null)) }
    }
    @Test fun withdrawalBatchGuardCoversEveryFamilyAndJoins() {
        val retirement = composeWithdrawal(hash, state())
        val template = composeWithdrawal(hash, state(probe = RetirementProbe.Denied))
        val retaining = composeWithdrawal(hash, state(count = 3))
        val untrusted = composeWithdrawal(hash, state(count = 1, trusted = false))
        val sender = listOf(Operation("senderGroups/$hash/teachers/$member", obj("withdrawn" to true)))
        val join = composeCommit(hash, "listener", null, true, state().copy(teacher = null))
        val withdrawals = listOf(retirement, template, retaining, untrusted, sender)
        for (first in withdrawals) {
            for (second in withdrawals) assertThrows(IllegalArgumentException::class.java) { requireSeparateWithdrawals(first + second) }
            assertThrows(IllegalArgumentException::class.java) { requireSeparateWithdrawals(first + join) }
            requireSeparateWithdrawals(first)
        }
        requireSeparateWithdrawals(join)
    }
}
