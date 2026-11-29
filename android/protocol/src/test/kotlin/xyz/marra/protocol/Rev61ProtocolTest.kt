package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class Rev61ProtocolTest {
    private val member = "48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70"
    private val hash = "953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2"
    private val sender = "BF1BC49636CB2F4386CA5A11D149D5E3ABC8B8B2C24B58CF697CD7BB983A237D"
    private val salt = "000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F"

    @Test fun readingTagMatchesRevision61SpecificationVector() {
        assertEquals("5BEDCB5A0A0F445F1B1FFCBE1A9ABB9DF6966C70EC82A8A42EE47FF1864164B5", saltedAccountTag(hash, member, salt))
        assertEquals(210, utf8("MARRA-READING-B${RS}$hash${RS}$member${RS}$salt").size)
    }

    @Test fun behaviourTagMatchesRevision61SpecificationVector() {
        assertEquals("36B80BB95BB0B1D5CDBFA7AC6DC93889160621457DA75FEDEA4D27D00BD5BBCB", saltedBehaviourTag(sender, hash, member, salt))
        assertEquals(277, utf8("MARRA-BEHAVIOUR-B${RS}$sender${RS}$hash${RS}$member${RS}$salt").size)
    }

    @Test fun changingPrivateSaltChangesEveryPublicTag() {
        val other = "B".repeat(64)
        assertNotEquals(saltedAccountTag(hash, member, salt), saltedAccountTag(hash, member, other))
        assertNotEquals(saltedBehaviourTag(sender, hash, member, salt), saltedBehaviourTag(sender, hash, member, other))
        assertNotEquals(accountTag(hash, member), saltedAccountTag(hash, member, salt))
        assertNotEquals(behaviourDigest(sender, hash, member), saltedBehaviourTag(sender, hash, member, salt))
    }

    @Test fun tagBoundariesRejectRawUidsAndMalformedSalts() {
        for (invalid in listOf("firebase-uid", "a".repeat(64), "F".repeat(63), "G".repeat(64), "")) {
            assertThrows(IllegalArgumentException::class.java) { saltedAccountTag(hash, invalid, salt) }
            assertThrows(IllegalArgumentException::class.java) { saltedAccountTag(hash, member, invalid) }
            assertThrows(IllegalArgumentException::class.java) { saltedBehaviourTag(sender, hash, invalid, salt) }
            assertThrows(IllegalArgumentException::class.java) { saltedBehaviourTag(sender, hash, member, invalid) }
        }
    }

    @Test fun saltGenerationProduces32EncodedRandomBytes() {
        val salts = List(16) { createTagSalt() }
        assertTrue(salts.all { Regex("[0-9A-F]{64}").matches(it) })
        assertEquals(16, salts.distinct().size)
    }

    @Test fun storedSaltIsReusedExactlyAndLegacyUsageRequiresMigration() {
        assertEquals(salt, storedTagSalt(obj("used" to 37, "tagSalt" to salt)))
        for (usage in listOf(obj("used" to 37), obj("used" to 37, "tagSalt" to salt.lowercase()), obj("used" to 37, "tagSalt" to 123))) {
            assertThrows(UsageMigrationRequired::class.java) { storedTagSalt(usage) }
            assertEquals(37, usage.int("used"))
        }
    }

    @Test fun usageWritesTheStoredSaltAndIntegerCountOnEveryCharge() {
        val state = ProtocolState(member, JsonPrimitive(1), used = 37, tagSalt = salt)
        for (action in listOf("commit", "type", "sender", "lock", "reading-propose", "reading-blind", "reading-confirm", "practice", "enrol", "candidate", "behaviour")) {
            val usage = usageOperation(state, action, "templates/$hash").data
            assertEquals(setOf("used", "updatedAt", "action", "target", "tagSalt"), usage.keys)
            assertEquals(salt, usage.str("tagSalt"))
            assertEquals(JsonPrimitive(38), usage["used"])
        }
        assertThrows(IllegalArgumentException::class.java) { usageOperation(state.copy(tagSalt = null), "lock", "templates/$hash") }
    }
}
