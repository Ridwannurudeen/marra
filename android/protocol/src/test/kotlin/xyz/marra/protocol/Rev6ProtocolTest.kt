package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class Rev6ProtocolTest {
    private val anchors = listOf("Kite Bank transaction debit ", " to ", " balance ", " end")
    private val hash = skeletonHash(anchors)
    private val plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "balance"))
    private val wire = wireTyping(plan)
    private val member = googleMember("synthetic-google-subject")
    private val salt = "000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F"
    private val teacher = obj("hash" to hash, "source" to "listener", "withdrawn" to false, "typeVote" to null, "senderVote" to null)
    private fun parent(count: Int, support: Int) = obj("revealed" to true, "trusted" to true, "teacherCount" to count, "anchors" to anchors, "canonical" to serialize(anchors), "typing" to null,
        "typeSupport" to obj(wire.str("digest") to support), "senderSupport" to obj(), "senderPlans" to obj())
    @Test fun memberMatchesIndependentRevisionSixSpecificationVector() {
        // SPEC-firestore Revision 6, sections 2 and 6: exact subject bytes, RS = 1E.
        assertEquals("48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70", googleMember("synthetic-teacher-a"))
        assertNotEquals(googleMember("synthetic-teacher-a"), googleMember("SYNTHETIC-TEACHER-A"))
        assertNotEquals(googleMember("\u00e9"), googleMember("e\u0301"))
        assertThrows(IllegalArgumentException::class.java) { googleMember("\uD800") }
    }

    @Test fun typeVoteReadsStoredIntegralDoubleAndWritesAnIntegerIncrement() {
        val old = JsonObject(parent(4, 1) + obj("typeSupport" to obj(wire.str("digest") to 2.0)))
        val vote = composeTypeVote(hash, plan, ProtocolState(member, JsonPrimitive(1), parent = old, teacher = teacher, tagSalt = salt))[0]
        assertEquals(JsonPrimitive(3), vote.data.obj("typeSupport")[wire.str("digest")])
        assertEquals(wire, vote.data.obj("typing"))
        assertEquals(wire, requireReady(JsonObject(old + obj("typing" to wire))))
    }

    @Test fun typeVoteUpdatesOnlyItsOwnEntryAndPreservesUntouchedStoredDouble() {
        val other = "A".repeat(64)
        val old = JsonObject(parent(4, 1) + obj("typeSupport" to obj(wire.str("digest") to 1, other to 2.0)))
        val vote = composeTypeVote(hash, plan, ProtocolState(member, JsonPrimitive(1), parent = old, teacher = teacher, tagSalt = salt))[0]
        assertEquals(listOf(FieldUpdate(listOf("typeSupport", wire.str("digest")), JsonPrimitive(2))), vote.fieldUpdates)
        assertEquals(JsonPrimitive(2.0), vote.data.obj("typeSupport")[other])
    }
    @Test fun googleSubjectDefinesStableMemberIndependentOfFirebaseUid() {
        assertEquals("749A33EF1B440724C36CA18612FDB8A0D6BEB1CBBBAFF86019B6F37C183A4F47", member)
        assertEquals(64, member.length)
        assertNotEquals(member, googleMember("synthetic-google-subject "))
        assertEquals(teacherPath(hash, member), teacherPath(hash, googleMember("synthetic-google-subject")))
        assertThrows(IllegalArgumentException::class.java) { ProtocolState("synthetic-firebase-uid", JsonPrimitive(1)) }
        assertThrows(IllegalArgumentException::class.java) { teacherPath(hash, "synthetic-firebase-uid") }
    }
    @Test fun twoOfFourTieDoesNotLockButThreeOfFiveDoes() {
        val tie = composeTypeVote(hash, plan, ProtocolState(member, JsonPrimitive(1), parent = parent(4, 1), teacher = teacher, tagSalt = salt))
        assertEquals(JsonNull, tie[0].data["typing"])
        val majority = composeTypeVote(hash, plan, ProtocolState(member, JsonPrimitive(1), parent = parent(5, 2), teacher = teacher, tagSalt = salt))
        assertEquals(wire, majority[0].data["typing"])
        assertThrows(IllegalArgumentException::class.java) { composeLock(hash, ProtocolState(member, JsonPrimitive(1), parent = parent(4, 2), teacher = JsonObject(teacher + obj("typeVote" to wire)), tagSalt = salt)) }
    }
    @Test fun restrictedTypingAndPracticeOwnershipUseRevisionSixPaths() {
        val state = ProtocolState(member, JsonPrimitive(1), tagSalt = salt)
        val candidate = composeCandidate("sms-id:KITE", anchors, plan, listOf("Kite Bank"), state)
        assertTrue(candidate[0].path.endsWith("/typings/${typingDigest(plan)}"))
        val other = ProtocolState(googleMember("synthetic-independent-subject"), JsonPrimitive(1), tagSalt = "B".repeat(64))
        val behaviour = composeBehaviour(senderDigest("sms-id:KITE"), hash, candidate[0].data, plan, 4, other)
        assertTrue(behaviour[0].path.endsWith("/typings/${typingDigest(plan)}/confirmations/${other.uid}"))
        val practice = composePractice("a".repeat(22), listOf("Kite Practice Bank debit ", " to ", " balance ", " end"), state)
        assertEquals(obj("ownerMember" to member), practice[0].data)
        assertEquals("practice/${"a".repeat(22)}", practice[0].path)
    }
    @Test fun publicSenderPairContainsHashesRatherThanRawSender() {
        val pair = senderPair("sms-id:KITE", "A".repeat(64))
        assertEquals(senderDigest("sms-id:KITE") + ":" + "A".repeat(64), pair)
        assertEquals(129, pair.length)
        assertFalse(pair.contains("KITE"))
    }
}
