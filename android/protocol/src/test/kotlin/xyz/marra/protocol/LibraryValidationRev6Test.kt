package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class LibraryValidationRev6Test {
    private val anchors = listOf("Kite Bank transaction debit ", " to ", " balance ", " end")
    private val hash = skeletonHash(anchors)
    private val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
        "slots" to listOf("amount", "counterparty", "balance"))
    private val now = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    private val context = obj("hash" to hash, "typingDigest" to typingDigest(typing), "model" to obj(
        "key" to "reviewed-model", "modelVersion" to "model-a", "enabled" to true,
        "requestedTemperature" to 0, "temperatureZeroVerified" to true))
    private val rawSender = "sms-id:KITE"
    private val senderHash = senderDigest(rawSender)
    private val first = record(false)
    private val second = record(true)
    private val firstPair = senderHash + ":" + first.str("digest")
    private val secondPair = senderHash + ":" + second.str("digest")

    private fun record(includeParty: Boolean): JsonObject {
        val steps = mutableListOf(obj("phrase" to "money-left", "slot" to "amount"))
        if (includeParty) steps += obj("phrase" to "party-private", "slot" to "counterparty")
        val payload = obj("version" to "READING-A", "hash" to hash, "typingDigest" to typingDigest(typing),
            "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to "reviewed-model",
            "modelVersion" to "model-a", "temperature" to 0, "kind" to "debit", "effect" to "debit",
            "feeMode" to "none", "steps" to steps, "tariffId" to "none", "tariffPage" to 0)
        val digest = readingDigest(payload, typing, context)
        return obj("status" to "confirmed", "digest" to digest, "proposerTag" to accountTag(hash, "A".repeat(64)),
            "createdAt" to now, "confirmation" to obj("accountTag" to accountTag(hash, "B".repeat(64)),
                "digest" to digest, "promptVersion" to "explain-a", "modelKey" to "reviewed-model",
                "modelVersion" to "model-a", "temperature" to 0, "confirmedAt" to now),
            "payload" to payload, "canonical" to readingCanonical(payload, typing, context))
    }

    private fun plan(record: JsonObject) = obj("readingDigest" to record["digest"], "typingDigest" to typingDigest(typing),
        "kind" to "debit", "effect" to "debit", "feeMode" to "none")

    private fun parent(support: Map<String, Int>, members: Int = support.values.sum().coerceAtLeast(2)): JsonObject = obj(
        "revealed" to true, "trusted" to true, "teacherCount" to members, "canonical" to serialize(anchors), "anchors" to anchors,
        "typing" to wireTyping(typing), "typeSupport" to obj(typingDigest(typing) to 2), "senderSupport" to support,
        "senderPlans" to support.keys.associateWith { key -> plan(listOf(first, second).single { it.str("digest") == key.substringAfter(':') }) })

    private fun snapshot(parent: JsonObject, names: Map<String, List<String>> = mapOf(rawSender to listOf("Kite Bank"))): JsonObject {
        val selected = parent.obj("senderPlans").values.map { it.jsonObject.str("readingDigest") }.toSet()
        val records = listOf(first, second).filter { it.str("digest") in selected }
        return buildLibrarySnapshot("2026-11-22T00:00:00Z", listOf("en"),
            listOf(LibraryEntry(hash, parent, records, context)), names)
    }

    @Test fun twoSupportersPublishOnlyOpaqueHashAndReviewedNames() {
        val result = snapshot(parent(mapOf(firstPair to 2)))
        val binding = result.array("bindings").single().jsonObject
        assertEquals(setOf("senderHash", "verifiedNames", "hash", "plan"), binding.keys)
        assertEquals(senderHash, binding.str("senderHash"))
        assertEquals(listOf("Kite Bank"), binding.strings("verifiedNames"))
        assertEquals(plan(first), binding.obj("plan"))
        assertFalse(result.toString().contains(rawSender))
    }

    @Test fun oneSupporterRemainsPendingWithoutBinding() {
        val result = snapshot(parent(mapOf(firstPair to 1)))
        assertTrue(result.array("bindings").isEmpty())
        assertEquals(1, result.array("templates").size)
        assertTrue(result.array("bindingConflicts").isEmpty())
    }

    @Test fun pendingRivalCannotDisplaceExactQuorumDigest() {
        val result = snapshot(parent(mapOf(firstPair to 2, secondPair to 1)))
        assertEquals(plan(first), result.array("bindings").single().jsonObject.obj("plan"))
        assertTrue(result.array("bindingConflicts").isEmpty())
    }

    @Test fun rivalQuorumsProduceConflictAndNoBinding() {
        val result = snapshot(parent(mapOf(firstPair to 2, secondPair to 2)))
        assertTrue(result.array("bindings").isEmpty())
        assertEquals(array(listOf(obj("senderHash" to senderHash, "hash" to hash))), result.array("bindingConflicts"))
    }

    @Test fun largerRivalQuorumCannotWinByCountOrOrder() {
        for (support in listOf(linkedMapOf(firstPair to 2, secondPair to 3), linkedMapOf(secondPair to 3, firstPair to 2))) {
            val result = snapshot(parent(support))
            assertTrue(result.array("bindings").isEmpty())
            assertEquals(1, result.array("bindingConflicts").size)
        }
    }

    @Test fun unregisteredOpaqueSenderDoesNotNeedReverseLookupOrInventedName() {
        val opaque = senderDigest("app:com.public.unlisted")
        val result = snapshot(parent(mapOf(opaque + ":" + first.str("digest") to 2)))
        val binding = result.array("bindings").single().jsonObject
        assertEquals(opaque, binding.str("senderHash"))
        assertTrue(binding.strings("verifiedNames").isEmpty())
    }

    @Test fun differentSendersHaveIndependentQuorums() {
        val other = senderDigest("app:com.public.bank")
        val result = snapshot(parent(mapOf(firstPair to 2, other + ":" + first.str("digest") to 2)))
        assertEquals(setOf(senderHash, other), result.array("bindings").map { it.jsonObject.str("senderHash") }.toSet())
        assertTrue(result.array("bindingConflicts").isEmpty())
    }

    @Test fun historicalTypingMajorityIsNotReappliedToReadReadiness() {
        val result = snapshot(parent(mapOf(firstPair to 2), members = 5))
        assertEquals(1, result.array("bindings").size)
    }

    @Test fun pairSuffixMustEqualPlanReadingDigest() {
        val valid = parent(mapOf(firstPair to 2))
        val altered = JsonObject(valid + obj("senderSupport" to obj(secondPair to 2), "senderPlans" to obj(secondPair to plan(first))))
        assertThrows(Exception::class.java) { verifyLibraryEntry(hash, altered, listOf(first), context) }
    }

    @Test fun rawAndMalformedPairKeysAreRefused() {
        val valid = parent(mapOf(firstPair to 2))
        for (key in listOf(rawSender, firstPair.lowercase(), senderHash, firstPair + ":", "G".repeat(64) + ":" + first.str("digest"))) {
            val altered = JsonObject(valid + obj("senderSupport" to obj(key to 2), "senderPlans" to obj(key to plan(first))))
            assertThrows(Exception::class.java) { verifyLibraryEntry(hash, altered, listOf(first), context) }
        }
    }

    @Test fun supportMustBePositiveIntegerWithinActiveMembership() {
        val valid = parent(mapOf(firstPair to 2))
        for (value in listOf(JsonPrimitive(0), JsonPrimitive(-1), JsonPrimitive(3), JsonPrimitive("2"), JsonPrimitive(1.5))) {
            val altered = JsonObject(valid + obj("senderSupport" to obj(firstPair to value)))
            assertThrows(Exception::class.java) { verifyLibraryEntry(hash, altered, listOf(first), context) }
        }
    }

    @Test fun aggregateSenderSupportCannotExceedActiveMembership() {
        val otherPair = senderDigest("app:com.public.bank") + ":" + first.str("digest")
        val altered = parent(mapOf(firstPair to 2, otherPair to 2), members = 3)
        assertThrows(Exception::class.java) { verifyLibraryEntry(hash, altered, listOf(first), context) }
    }

    @Test fun nonIntegerTeacherCountAndStringSupportFailClosed() {
        val valid = parent(mapOf(firstPair to 2))
        for (altered in listOf(
            JsonObject(valid + obj("teacherCount" to 2.0)),
            JsonObject(valid + obj("typeSupport" to obj(typingDigest(typing) to "2"))),
        )) assertThrows(Exception::class.java) { verifyLibraryEntry(hash, altered, listOf(first), context) }
    }

    @Test fun integralDoubleSupportIsReadAsItsIntegerValue() {
        val valid = parent(mapOf(firstPair to 2))
        val stored = JsonObject(valid + obj("typeSupport" to obj(typingDigest(typing) to 2.0), "senderSupport" to obj(firstPair to 2.0)))
        assertEquals(snapshot(valid), snapshot(stored))
    }

    @Test fun missingExactConfirmedDigestCannotUseAnotherReading() {
        val valid = parent(mapOf(firstPair to 2))
        assertThrows(Exception::class.java) { verifyLibraryEntry(hash, valid, listOf(second), context) }
    }

    @Test fun planSemanticsMustMatchConfirmedPayload() {
        val valid = parent(mapOf(firstPair to 2))
        val altered = JsonObject(valid + obj("senderPlans" to obj(firstPair to JsonObject(plan(first) + obj("effect" to "credit")))))
        assertThrows(Exception::class.java) { verifyLibraryEntry(hash, altered, listOf(first), context) }
    }
}
