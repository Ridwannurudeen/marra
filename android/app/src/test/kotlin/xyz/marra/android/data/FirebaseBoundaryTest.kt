package xyz.marra.android.data

import com.google.firebase.Timestamp
import com.google.firebase.firestore.Blob
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FieldPath
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.protocol.Operation
import xyz.marra.protocol.FieldUpdate
import xyz.marra.protocol.googleMember

class FirebaseBoundaryTest {
    @Test fun fieldUpdatesDistinguishStoredNullFromDeletionAndPreserveExactSegments() {
        val senderPair = "A".repeat(64) + ":" + "B".repeat(64)
        val fields = FirebaseProtocolClient.fieldValues(listOf(
            FieldUpdate(listOf("typing"), JsonNull),
            FieldUpdate(listOf("senderSupport", senderPair), null),
            FieldUpdate(listOf("senderPlans", senderPair, "feeMode"), JsonPrimitive("none")),
        ))
        assertEquals(FieldPath.of("typing"), fields[0])
        assertNull(fields[1])
        assertEquals(FieldPath.of("senderSupport", senderPair), fields[2])
        assertEquals(FieldValue.delete(), fields[3])
        assertEquals(FieldPath.of("senderPlans", senderPair, "feeMode"), fields[4])
        assertEquals("none", fields[5])
    }
    @Test fun reviewIncludesExactFieldUpdatesAndExplicitDeletionIntent() {
        val operation = Operation("templates/public", obj("typing" to null), listOf(FieldUpdate(listOf("typing"), JsonNull), FieldUpdate(listOf("typeSupport", "old.digest"), null)))
        val payload = FirebaseProtocolClient.writePayload("account", emptyList(), listOf(operation))
        val updates = payload.array("operations").single().jsonObject.array("fieldUpdates")
        assertEquals(obj("path" to listOf("typing"), "value" to JsonNull), updates[0])
        assertEquals(obj("path" to listOf("typeSupport", "old.digest"), "delete" to true), updates[1])
    }
    @Test fun timestampsRoundTripWithoutPrecisionLoss() {
        val timestamp = Timestamp(1800000000L, 123456789)
        assertEquals(timestamp, FirebaseCodec.encode(FirebaseCodec.decode(timestamp)))
        assertEquals(FieldValue.serverTimestamp(), FirebaseCodec.encode(FirebaseCodec.requestTime))
    }
    @Test fun binaryRegistryBytesRoundTrip() {
        val bytes = byteArrayOf(0, 1, 127, -1)
        val decoded = FirebaseCodec.decode(Blob.fromBytes(bytes))
        assertArrayEquals(bytes, (FirebaseCodec.encode(decoded) as Blob).toBytes())
    }
    @Test fun nestedDocumentsPreservePrimitiveTypes() {
        val value = obj("text" to "public", "flag" to true, "counter" to 2L, "fraction" to 0.25, "missing" to null, "list" to listOf("a", "b"))
        assertEquals(value, FirebaseCodec.decode(FirebaseCodec.encodeDocument(value)))
    }
    @Test fun storedIntegralDoubleRemainsDoubleAndFailsIntegerValidation() {
        val value = FirebaseCodec.decode(mapOf("used" to 2.0)).jsonObject
        assertEquals(JsonPrimitive(2.0), value["used"])
        assertEquals(2.0, FirebaseCodec.encodeDocument(value)["used"])
        assertThrows(Exception::class.java) { FirebaseProtocolClient.usedCount(value) }
    }
    @Test fun timestampForgeryRejected() {
        assertThrows(Exception::class.java) { FirebaseCodec.encode(obj("\$timestamp" to obj("seconds" to 0, "nanoseconds" to 1000000000))) }
    }
    @Test fun canaryLeakInAnchorsRejected() {
        val operations = listOf(Operation("templates/public", obj("anchors" to listOf("CanaryPerson debit ", " end"))))
        assertThrows(IllegalArgumentException::class.java) { FirebaseProtocolClient.rejectCanaries(operations, listOf("CanaryPerson")) }
    }
    @Test fun hashIsNotAContentCanary() {
        FirebaseProtocolClient.rejectCanaries(listOf(Operation("templates/HASH", obj("hash" to "HASH"))), listOf("HASH"))
    }
    @Test fun usageCannotUnderflowOrOverflow() {
        assertEquals(0, FirebaseProtocolClient.usedCount(null))
        assertEquals(256, FirebaseProtocolClient.usedCount(obj("used" to 256)))
        assertThrows(IllegalArgumentException::class.java) { FirebaseProtocolClient.usedCount(obj("used" to 257)) }
    }
    @Test fun reviewedEnvelopeIncludesWholeAtomicBatch() {
        val operations = listOf(Operation("templates/HASH", obj("teacherCount" to 1)), Operation("usage/account", obj("used" to 1)))
        val value = FirebaseProtocolClient.writePayload("account", listOf("templates/HASH", "usage/account"), operations)
        assertEquals(2, value.array("operations").size)
        assertEquals(listOf("templates/HASH", "usage/account"), value.strings("readPaths"))
        assertEquals("account", value.str("accountId"))
    }
    @Test fun usageSaltNeverAppearsInReviewPayloadIncludingFieldUpdates() {
        val salt = "A1".repeat(32)
        val operation = Operation("usage/account", obj("used" to 1, "tagSalt" to salt),
            listOf(FieldUpdate(listOf("used"), JsonPrimitive(1)), FieldUpdate(listOf("tagSalt"), JsonPrimitive(salt))))
        val payload = FirebaseProtocolClient.writePayload("account", listOf("usage/account"), listOf(operation))
        assertFalse(payload.toString().contains(salt))
        assertFalse(payload.toString().contains("tagSalt"))
        assertEquals(1, payload.array("operations").single().jsonObject.obj("data").int("used"))
    }
    @Test fun initialCommitNeverReadsTheMissingParent() {
        val hash = "A".repeat(64)
        val member = googleMember("synthetic-google-account")
        val paths = FirebaseProtocolClient.firstCommitReadPaths(hash, member)
        assertEquals(listOf("templates/$hash/teachers/$member", "usage/$member", "settings/security", "settings/contracts"), paths)
        assertFalse(paths.contains("templates/$hash"))
    }
}
