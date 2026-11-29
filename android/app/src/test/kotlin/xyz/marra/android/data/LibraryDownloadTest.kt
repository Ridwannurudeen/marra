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
class LibraryDownloadTest {
    private val hash = "A".repeat(64)
    private val timestamp = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    private val model = obj("provider" to "google-ai", "modelName" to "fixture-model", "modelVersion" to "fixture-a", "requestedTemperature" to 0,
        "temperatureZeroVerified" to true, "enabled" to true, "checkedAt" to timestamp, "gateDigest" to "C".repeat(64))
    private val contracts = obj("version" to "contracts-a", "canonicalVersion" to "MARRA-A", "unicodeVersion" to "UNICODE-FIFTEEN-ONE", "lexiconVersion" to "LEXICON-A",
        "typingVersion" to "TYPING-A", "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "libraryRevision" to "library-a", "us" to US, "rs" to RS,
        "languages" to SetupQr.languages, "modelKey" to "fixture-model", "verifiedSenderNames" to obj(),
        "readingKinds" to listOf("credit", "debit", "failed", "fee", "loan_due", "reversal", "token").associateWith { obj() })

    @Test fun queryParentWithInsufficientTypingSupportQuarantinesCachedHash() = runTest {
        val typing = wireTyping(obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "account", "balance")))
        val parent = obj("revealed" to true, "trusted" to true, "teacherCount" to 3, "typing" to typing, "typeSupport" to obj(typing.str("digest") to 1))
        val requests = mutableListOf<String>()
        val refresh = LibraryDownload(
            read = { path, _ ->
                requests += path
                when (path) {
                    "settings/contracts" -> contracts
                    "models/fixture-model" -> model
                    "retired/$hash" -> null
                    else -> error("Not-ready query parent must not fetch readings or be rechecked")
                }
            },
            page = { listOf(hash to { parent }) },
        ).load(emptyList(), listOf("en"), setOf(hash))

        assertEquals(setOf(hash), refresh.quarantined)
        assertTrue(refresh.skipped.isEmpty())
        assertTrue(refresh.snapshot.array("templates").isEmpty())
        assertEquals(listOf("settings/contracts", "models/fixture-model", "retired/$hash"), requests)
    }

    @Test fun nonIntegralOrOverflowingTypingSupportIsAlsoQuarantineEvidence() = runTest {
        val typing = wireTyping(obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "account", "balance")))
        for (support in listOf(1.5, 2147483648.0)) {
            val parent = obj("revealed" to true, "trusted" to true, "teacherCount" to 3, "typing" to typing, "typeSupport" to obj(typing.str("digest") to support))
            val refresh = LibraryDownload(
                read = { path, _ -> when (path) {
                    "settings/contracts" -> contracts
                    "models/fixture-model" -> model
                    "retired/$hash" -> null
                    else -> error("Not-ready query parent must not fetch other documents")
                } },
                page = { listOf(hash to { parent }) },
            ).load(emptyList(), listOf("en"), setOf(hash))
            assertEquals("support=$support", setOf(hash), refresh.quarantined)
            assertTrue(refresh.skipped.isEmpty())
        }
    }

    private fun readyParent(): JsonObject {
        val typing = wireTyping(obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "account", "balance")))
        val digest = "D".repeat(64)
        val pair = senderDigest("sms-id:KITE") + ":" + digest
        val plan = obj("readingDigest" to digest, "typingDigest" to typing.str("digest"), "kind" to "debit", "effect" to "debit", "feeMode" to "none")
        return obj("revealed" to true, "trusted" to true, "teacherCount" to 2, "typing" to typing,
            "typeSupport" to obj(typing.str("digest") to 2), "senderSupport" to obj(pair to 2), "senderPlans" to obj(pair to plan))
    }

    @Test fun absentSenderPlansOrSupportQuarantinesInsteadOfSkipping() = runTest {
        for (key in listOf("senderPlans", "senderSupport")) {
            val parent = JsonObject(readyParent() - key)
            val refresh = LibraryDownload(
                read = { path, _ -> when (path) {
                    "settings/contracts" -> contracts
                    "models/fixture-model" -> model
                    "retired/$hash" -> null
                    else -> error("Invalid sender readiness must not fetch readings")
                } }, page = { listOf(hash to { parent }) },
            ).load(emptyList(), listOf("en"), setOf(hash))
            assertEquals(key, setOf(hash), refresh.quarantined)
            assertTrue(key, refresh.skipped.isEmpty())
            val cached = obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"),
                "templates" to listOf(obj("hash" to hash, "readings" to emptyList<String>())), "bindings" to emptyList<String>(), "bindingConflicts" to emptyList<String>())
            assertTrue(key, mergeLibraryRefresh(cached, refresh).array("templates").isEmpty())
        }
    }

    @Test fun fractionalStringOrOverflowingSenderSupportQuarantinesInsteadOfSkipping() = runTest {
        for (count in listOf<JsonElement>(JsonPrimitive(1.5), JsonPrimitive("2"), JsonPrimitive(2147483648L))) {
            val parent = readyParent()
            val pair = parent.obj("senderSupport").keys.single()
            val invalid = JsonObject(parent + obj("senderSupport" to obj(pair to count)))
            val refresh = LibraryDownload(
                read = { path, _ -> when (path) {
                    "settings/contracts" -> contracts
                    "models/fixture-model" -> model
                    "retired/$hash" -> null
                    else -> error("Invalid sender readiness must not fetch readings")
                } }, page = { listOf(hash to { invalid }) },
            ).load(emptyList(), listOf("en"), setOf(hash))
            assertEquals(count.toString(), setOf(hash), refresh.quarantined)
            assertTrue(count.toString(), refresh.skipped.isEmpty())
            val cached = obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"),
                "templates" to listOf(obj("hash" to hash, "readings" to emptyList<String>())), "bindings" to emptyList<String>(), "bindingConflicts" to emptyList<String>())
            assertTrue(count.toString(), mergeLibraryRefresh(cached, refresh).array("templates").isEmpty())
        }
    }

    @Test fun markerEvidenceQuarantinesIndependentlyOfParentFailureOrAbsence() = runTest {
        val failures = listOf<Exception?>(null,
            FirebaseFirestoreException("denied", FirebaseFirestoreException.Code.PERMISSION_DENIED),
            FirebaseFirestoreException("offline", FirebaseFirestoreException.Code.UNAVAILABLE), java.io.IOException("network unavailable"))
        for (failure in failures) for (admin in listOf(false, true)) {
            val requested = mutableListOf<String>()
            val refresh = LibraryDownload(
                read = { path, _ ->
                    requested += path
                    when (path) {
                        "settings/contracts" -> contracts
                        "models/fixture-model" -> model
                        "templates/$hash" -> { failure?.let { throw it }; null }
                        "retired/$hash" -> if (admin) obj("retiredAt" to timestamp, "admin" to true) else obj("retiredAt" to timestamp)
                        else -> error("Retired parent must not fetch readings")
                    }
                }, page = { emptyList() },
            ).load(listOf(hash), listOf("en"), setOf(hash))
            assertEquals("$failure admin=$admin", setOf(hash), refresh.quarantined)
            assertEquals(setOf(hash), refresh.retired)
            assertTrue(refresh.skipped.isEmpty())
            assertTrue("Marker must be checked after parent failure", "retired/$hash" in requested)
        }
    }

    @Test fun missingParentQuarantinesDespiteMarkerDenialOrUnavailability() = runTest {
        for (code in listOf(null, FirebaseFirestoreException.Code.PERMISSION_DENIED, FirebaseFirestoreException.Code.UNAVAILABLE)) {
            val requested = mutableListOf<String>()
            val refresh = LibraryDownload(
                read = { path, _ ->
                    requested += path
                    when (path) {
                        "settings/contracts" -> contracts
                        "models/fixture-model" -> model
                        "templates/$hash" -> null
                        "retired/$hash" -> { code?.let { throw FirebaseFirestoreException("marker unavailable", it) }; null }
                        else -> error("Missing parent must not fetch readings")
                    }
                }, page = { emptyList() },
            ).load(listOf(hash), listOf("en"), setOf(hash))
            assertEquals(code?.name ?: "absent", setOf(hash), refresh.quarantined)
            assertEquals(setOf(hash), refresh.retired)
            assertTrue(refresh.skipped.isEmpty())
            assertTrue("retired/$hash" in requested)
        }
    }


    private fun validLibrary(tariffPage: Int? = null): Triple<String, JsonObject, JsonObject> {
        val anchors = listOf("Kite Bank transaction debit ", " to ", " balance ", " end")
        val validHash = skeletonHash(anchors)
        val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
            "slots" to listOf("amount", "counterparty", "balance"))
        var context = obj("hash" to validHash, "typingDigest" to typingDigest(typing), "model" to modelContext("fixture-model", model))
        if (tariffPage != null) context = JsonObject(context + obj("tariff" to obj("id" to "fixture-tariff", "enabled" to true,
            "pageCount" to tariffPage, "senderKeys" to listOf("sms-id:KITE"))))
        val payload = obj("version" to "READING-A", "hash" to validHash, "typingDigest" to typingDigest(typing),
            "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to "fixture-model",
            "modelVersion" to "fixture-a", "temperature" to 0, "kind" to "debit", "effect" to "debit", "feeMode" to "none",
            "steps" to (listOf(obj("phrase" to "money-left", "slot" to "amount")) +
                if (tariffPage == null) emptyList() else listOf(obj("phrase" to "tariff-note", "slot" to "none"))),
            "tariffId" to if (tariffPage == null) "none" else "fixture-tariff", "tariffPage" to (tariffPage ?: 0))
        val digest = readingDigest(payload, typing, context)
        val confirmation = obj("accountTag" to accountTag(validHash, "B".repeat(64)), "digest" to digest,
            "promptVersion" to "explain-a", "modelKey" to "fixture-model", "modelVersion" to "fixture-a",
            "temperature" to 0, "confirmedAt" to timestamp)
        val record = obj("status" to "confirmed", "digest" to digest, "proposerTag" to accountTag(validHash, "C".repeat(64)),
            "createdAt" to timestamp, "confirmation" to confirmation, "payload" to payload,
            "canonical" to readingCanonical(payload, typing, context))
        val pair = senderDigest("sms-id:KITE") + ":" + digest
        val parent = obj("revealed" to true, "trusted" to true, "teacherCount" to 2, "canonical" to serialize(anchors), "anchors" to anchors,
            "typing" to wireTyping(typing), "typeSupport" to obj(typingDigest(typing) to 2), "senderSupport" to obj(pair to 2),
            "senderPlans" to obj(pair to obj("readingDigest" to digest, "typingDigest" to typingDigest(typing), "kind" to "debit", "effect" to "debit", "feeMode" to "none")))
        return Triple(validHash, parent, record)
    }

    @Test fun corruptServerParentOrReadingImmediatelyRemovesCachedTrustAndCanRecover() = runTest {
        val (validHash, parent, record) = validLibrary()
        val digest = record.str("digest")
        val confirmation = record.obj("confirmation")
        val payload = record.obj("payload")
        var currentParent = parent
        var currentRecord = record
        val download = LibraryDownload(read = { path, _ -> when (path) {
            "settings/contracts" -> contracts
            "models/fixture-model" -> model
            "templates/$validHash" -> currentParent
            "retired/$validHash" -> null
            "readings/$validHash/confirmed/$digest" -> currentRecord
            else -> error("Unexpected fixture path")
        } }, page = { emptyList() })
        val initial = download.load(listOf(validHash), listOf("en"), emptySet()).snapshot
        assertEquals(1, initial.array("bindings").size)
        val defects = listOf(
            JsonObject(parent + obj("canonical" to "bad")) to record,
            JsonObject(parent + obj("typeSupport" to obj(parent.obj("typing").str("digest") to 3))) to record,
            parent to JsonObject(record + obj("canonical" to "bad")),
            parent to JsonObject(record + obj("confirmation" to JsonObject(confirmation + obj("digest" to "E".repeat(64))))),
            parent to JsonObject(record + obj("payload" to JsonObject(payload - "tariffId"))),
        ) + listOf("modelKey", "modelVersion").flatMap { key ->
            listOf<JsonElement>(JsonNull, JsonPrimitive(42), JsonPrimitive("bad key")).map { malformed ->
                parent to JsonObject(record + obj("payload" to JsonObject(payload + obj(key to malformed)),
                    "confirmation" to JsonObject(confirmation + obj(key to malformed))))
            }
        }
        for ((badParent, badRecord) in defects) {
            currentParent = badParent
            currentRecord = badRecord
            val refresh = download.load(listOf(validHash), listOf("en"), setOf(validHash))
            assertEquals(setOf(validHash), refresh.quarantined)
            assertTrue(refresh.skipped.isEmpty())
            val removed = mergeLibraryRefresh(initial, refresh)
            assertTrue(removed.array("templates").isEmpty())
            assertTrue(removed.array("bindings").isEmpty())
            currentParent = parent
            currentRecord = record
            val restored = mergeLibraryRefresh(removed, download.load(listOf(validHash), listOf("en"), setOf(validHash)))
            assertEquals(initial.array("templates"), restored.array("templates"))
            assertEquals(initial.array("bindings"), restored.array("bindings"))
        }
    }

    @Test fun dependencyFailuresNeverBecomeTemplateCorruption() {
        for (dependency in listOf("settings/contracts", "models/fixture-model", "tariffs/fixture-tariff")) {
            val (validHash, parent, record) = validLibrary(1)
            val digest = record.str("digest")
            val refresh = LibraryDownload(read = { path, _ -> when (path) {
                dependency -> throw java.io.IOException("Registry unavailable")
                "settings/contracts" -> contracts
                "models/fixture-model" -> model
                "templates/$validHash" -> parent
                "retired/$validHash" -> null
                "readings/$validHash/confirmed/$digest" -> record
                else -> error("Unexpected fixture path")
            } }, page = { emptyList() })
            assertThrows(java.io.IOException::class.java) { kotlinx.coroutines.test.runTest {
                refresh.load(listOf(validHash), listOf("en"), setOf(validHash))
            } }
        }
    }

    @Test fun registryConflictDoesNotQuarantineValidReadingBytes() = runTest {
        val (validHash, parent, record) = validLibrary(2)
        val digest = record.str("digest")
        var currentModel = model
        var currentRecord = record
        var pages = 2
        val tariff = obj("pdfUrl" to "https://example.test/fictional-tariff.pdf", "institution" to "Kite Bank",
            "senderKeys" to listOf("sms-id:KITE"), "pdfSha256" to "E".repeat(64), "pageCount" to 2,
            "verifiedAt" to timestamp, "enabled" to true)
        val download = LibraryDownload(read = { path, _ -> when (path) {
            "settings/contracts" -> contracts
            "models/fixture-model" -> currentModel
            "templates/$validHash" -> parent
            "retired/$validHash" -> null
            "readings/$validHash/confirmed/$digest" -> currentRecord
            "tariffs/fixture-tariff" -> JsonObject(tariff + obj("pageCount" to pages))
            else -> error("Unexpected fixture path")
        } }, page = { emptyList() })
        val initial = download.load(listOf(validHash), listOf("en"), emptySet()).snapshot
        currentRecord = JsonObject(record + obj("payload" to JsonObject(record.obj("payload") + obj("tariffPage" to 2.0))))
        assertEquals(1, download.load(listOf(validHash), listOf("en"), setOf(validHash)).snapshot.array("templates").size)
        currentRecord = record
        pages = 1
        assertTrue(runCatching { download.load(listOf(validHash), listOf("en"), setOf(validHash)) }.exceptionOrNull() is java.io.IOException)
        pages = 2
        currentModel = JsonObject(model + obj("modelVersion" to "fixture-new"))
        assertTrue(runCatching { download.load(listOf(validHash), listOf("en"), setOf(validHash)) }.exceptionOrNull() is java.io.IOException)
        currentModel = model
        assertEquals(initial.array("templates"), download.load(listOf(validHash), listOf("en"), setOf(validHash)).snapshot.array("templates"))
    }

    @Test fun mixedTariffsSkipOnlyWhenEveryReadingHasValidImmutableEvidence() = runTest {
        val (validHash, parent, first) = validLibrary()
        val (_, tariffParent, second) = validLibrary(1)
        val secondPair = senderDigest("sms-id:CEDAR") + ":" + second.str("digest")
        val mixed = JsonObject(parent + obj("teacherCount" to 4,
            "senderSupport" to JsonObject(parent.obj("senderSupport") + obj(secondPair to 2)),
            "senderPlans" to JsonObject(parent.obj("senderPlans") + obj(secondPair to tariffParent.obj("senderPlans").values.single()))))
        for (mode in listOf("valid", "corrupt", "corrupt-before-denied")) {
            val sorted = listOf(first, second).sortedBy { it.str("digest") }
            val refresh = LibraryDownload(read = { path, _ -> when (path) {
                "settings/contracts" -> contracts
                "models/fixture-model" -> model
                "templates/$validHash" -> mixed
                "retired/$validHash" -> null
                "readings/$validHash/confirmed/${sorted[0].str("digest")}" -> if (mode == "valid") sorted[0] else JsonObject(sorted[0] + obj("canonical" to "bad"))
                "readings/$validHash/confirmed/${sorted[1].str("digest")}" -> {
                    if (mode == "corrupt-before-denied") throw java.io.IOException("Later sibling unavailable")
                    sorted[1]
                }
                else -> error("Mixed tariffs must not fetch a registry")
            } }, page = { emptyList() }).load(listOf(validHash), listOf("en"), setOf(validHash))
            assertEquals(if (mode == "valid") emptySet<String>() else setOf(validHash), refresh.quarantined)
            assertEquals(if (mode == "valid") setOf(validHash) else emptySet<String>(), refresh.skipped)
        }
    }

    @Test fun incompleteMergeOnlyQuarantinesWithoutRestoringOrAdvancingSkipCounts() {
        val other = "B".repeat(64)
        val before = obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"),
            "templates" to listOf(obj("hash" to hash, "readings" to emptyList<String>()), obj("hash" to other, "readings" to emptyList<String>())),
            "bindings" to emptyList<String>(), "bindingConflicts" to emptyList<String>(),
            "localSkipCounts" to obj(hash to 2, other to 3), "localSuspended" to listOf(other))
        val attempted = JsonObject(before + obj("generatedAt" to "2026-11-23T00:00:00Z", "languages" to listOf("en", "fr"),
            "templates" to listOf(obj("hash" to other, "readings" to emptyList<String>(), "unvalidatedChange" to true))))
        val failure = java.io.IOException("incomplete server refresh")
        val refresh = LibraryRefresh(attempted, setOf(hash), setOf(other), failure = failure)
        val merged = mergeLibraryRefresh(before, refresh)
        assertEquals(before.array("templates").last(), merged.array("templates").single())
        assertEquals(before["generatedAt"], merged["generatedAt"])
        assertEquals(before["languages"], merged["languages"])
        assertEquals(before["localSkipCounts"], merged["localSkipCounts"])
        assertEquals(before["localSuspended"], merged["localSuspended"])
        assertEquals("2026-11-23T00:00:00Z", merged.array("localQuarantine").single().jsonObject.str("checkedAt"))
        assertSame(failure, assertThrows(java.io.IOException::class.java) { mergeLibraryRefresh(null, refresh) })
    }

}
