package xyz.marra.android

import android.app.Application
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.*
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowTextToSpeech
import org.robolectric.shadows.ShadowToast
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.UnknownConsent
import xyz.marra.ai.RecordingNanoSdk
import xyz.marra.ai.reviewedUnknownService
import xyz.marra.android.data.*
import xyz.marra.device.*
import xyz.marra.protocol.*
import xyz.marra.protocol.LibraryEntry as ProtocolLibraryEntry
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = Application::class)
class AppGraphRevalidationTest {
    private val dispatcher = StandardTestDispatcher()
    private val timestamp = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    private val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "account", "balance"))
    private val model = obj("provider" to "google-ai", "modelName" to "fixture-model", "modelVersion" to "fixture-a", "requestedTemperature" to 0,
        "temperatureZeroVerified" to true, "enabled" to true, "checkedAt" to timestamp, "gateDigest" to "C".repeat(64))
    private val contracts = obj("version" to "contracts-a", "canonicalVersion" to "MARRA-A", "unicodeVersion" to "UNICODE-FIFTEEN-ONE", "lexiconVersion" to "LEXICON-A",
        "typingVersion" to "TYPING-A", "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "libraryRevision" to "library-a", "us" to US, "rs" to RS,
        "languages" to SetupQr.languages, "modelKey" to "fixture-model", "verifiedSenderNames" to obj("sms-id:KITE" to listOf("Kite Bank")),
        "readingKinds" to listOf("credit", "debit", "failed", "fee", "loan_due", "reversal", "token").associateWith { obj() })

    private var signOuts = 0
    private var signOutFailure: Exception? = null
    private fun recordSignOut() { signOuts++; signOutFailure?.let { throw it } }

    @Before fun mainDispatcher() { Dispatchers.setMain(dispatcher) }
    @After fun reset() {
        FirebaseApp.getApps(RuntimeEnvironment.getApplication()).forEach { it.delete() }
        Dispatchers.resetMain()
    }

    private fun entry(index: Int): ProtocolLibraryEntry {
        val label = "${('a'.code + index / 26).toChar()}${('a'.code + index % 26).toChar()}"
        val anchors = listOf("Kite Bank fixture$label transaction debit ", " to ", " account ", " balance ", " end")
        val hash = skeletonHash(anchors)
        val context = obj("hash" to hash, "typingDigest" to typingDigest(typing), "model" to modelContext("fixture-model", model))
        val payload = obj("version" to "READING-A", "hash" to hash, "typingDigest" to typingDigest(typing), "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A",
            "modelKey" to "fixture-model", "modelVersion" to "fixture-a", "temperature" to 0, "kind" to "debit", "effect" to "debit", "feeMode" to "none", "tariffId" to "none", "tariffPage" to 0,
            "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"), obj("phrase" to "party-private", "slot" to "counterparty")))
        val digest = readingDigest(payload, typing, context)
        val plan = obj("readingDigest" to digest, "typingDigest" to typingDigest(typing), "kind" to "debit", "effect" to "debit", "feeMode" to "none")
        val pair = senderDigest("sms-id:KITE") + ":" + digest
        val parent = obj("revealed" to true, "trusted" to true, "teacherCount" to 2, "anchors" to anchors, "canonical" to serialize(anchors), "typing" to wireTyping(typing),
            "typeSupport" to obj(typingDigest(typing) to 2), "senderSupport" to obj(pair to 2), "senderPlans" to obj(pair to plan))
        val record = obj("status" to "confirmed", "digest" to digest, "payload" to payload, "canonical" to readingCanonical(payload, typing, context), "createdAt" to timestamp,
            "proposerTag" to accountTag(hash, "A".repeat(64)), "confirmation" to obj("accountTag" to accountTag(hash, "B".repeat(64)), "digest" to digest,
                "promptVersion" to "explain-a", "modelKey" to "fixture-model", "modelVersion" to "fixture-a", "temperature" to 0, "confirmedAt" to timestamp))
        return ProtocolLibraryEntry(hash, parent, listOf(record), context)
    }

    private fun snapshot(entries: List<ProtocolLibraryEntry>): JsonObject {
        val pages = entries.chunked(100).map { buildLibrarySnapshot("2026-11-22T00:00:00Z", listOf("en"), it, mapOf("sms-id:KITE" to listOf("Kite Bank"))) }
        return obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"),
            "templates" to pages.flatMap { it.array("templates") }, "bindings" to pages.flatMap { it.array("bindings") }, "bindingConflicts" to emptyList<String>())
    }

    private fun pairing(entry: ProtocolLibraryEntry): JsonObject = obj("originatingAddress" to "+12025550123", "hash" to entry.hash,
        "plan" to entry.parent.obj("senderPlans").values.single(), "currency" to "NGN", "verifiedNames" to listOf("Kite Bank"), "tariffId" to "none")

    private class MemoryStore : DeviceStateStore {
        val values = ConcurrentHashMap<String, String>()
        var failRead: (String) -> Exception? = { null }
        var beforeRead: (String) -> Unit = {}
        var resetFailure: Exception? = null
        var resets = 0
        override fun read(name: String): String? {
            beforeRead(name)
            failRead(name)?.let { throw it }
            return values[name]
        }
        override fun write(name: String, value: String) { values[name] = value }
        override fun reset() { resetFailure?.let { throw it }; values.clear(); failRead = { null }; resets++ }
    }

    private inner class Server(entries: List<ProtocolLibraryEntry>) : LibrarySync {
        val documents = mutableMapOf("settings/contracts" to contracts, "models/fixture-model" to model)
        var fail: (String, String) -> Exception? = { _, _ -> null }
        var queryFailure: Exception? = null
        var decodeFailure: String? = null
        var pageOverride: ((String?) -> List<Pair<String, () -> JsonObject>>)? = null
        val pages = mutableListOf<Int>()
        val requests = mutableListOf<Pair<String, String>>()
        init {
            for (entry in entries) {
                documents["templates/${entry.hash}"] = entry.parent
                entry.records.forEach { documents["readings/${entry.hash}/confirmed/${it.str("digest")}"] = it }
            }
        }
        override suspend fun syncLibrary(hashes: List<String>, languages: List<String>, cachedHashes: Set<String>, approve: ApproveOutbound): LibraryRefresh = LibraryDownload(
            read = { path, purpose -> requests += path to purpose; fail(path, purpose)?.let { throw it }; documents[path] },
            page = { cursor ->
                queryFailure?.let { throw it }
                pageOverride?.let { return@LibraryDownload it(cursor) }
                documents.filter { (path, value) -> path.startsWith("templates/") && value.bool("revealed") && value.bool("trusted") }
                    .map { document -> document.key.substringAfter('/') to { if (document.key == decodeFailure) throw UnsupportedOperationException("undecodable parent"); document.value } }.sortedBy { it.first }.filter { cursor == null || it.first > cursor }.take(50).also { pages += it.size }
            },
        ).load(hashes, languages, cachedHashes)
    }

    private suspend fun TestScope.restored(entries: List<ProtocolLibraryEntry>, server: Server, pairings: JsonArray = JsonArray(entries.map(::pairing))): Pair<AppGraph, MemoryStore> {
        val store = MemoryStore().apply { write("library", snapshot(entries).toString()); write("pairings", pairings.toString()) }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        runCurrent()
        graph.state.first { it.restored && !it.busy }
        assertTrue(graph.state.value.status, graph.state.value.status.startsWith("Ready on this phone"))
        return graph to store
    }

    private suspend fun TestScope.sync(graph: AppGraph) {
        graph.sync()
        runCurrent()
        graph.state.first { !it.busy }
    }

    private fun assertKept(graph: AppGraph, store: MemoryStore, entries: List<ProtocolLibraryEntry>, pairedEntries: List<ProtocolLibraryEntry> = entries) {
        val library = requireNotNull(graph.state.value.library)
        assertEquals(entries.map { it.hash }.toSet(), library.array("templates").map { it.jsonObject.str("hash") }.toSet())
        assertEquals(entries.map { it.hash }.toSet(), library.array("bindings").map { it.jsonObject.str("hash") }.toSet())
        assertEquals(pairedEntries.map { it.hash }.toSet(), Json.parseToJsonElement(requireNotNull(store.read("pairings"))).jsonArray.map { it.jsonObject.str("hash") }.toSet())
        assertEquals(library, Json.parseToJsonElement(requireNotNull(store.read("library"))))
    }

    @Test fun fullLibraryWith101TemplatesPagesAndKeepsEveryPairing() = runTest(dispatcher) {
        val entries = (0..100).map(::entry)
        val server = Server(entries)
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(listOf(50, 50, 1), server.pages)
        assertFalse(graph.state.value.status.startsWith("Stopped"))
    }

    @Test fun missingExactReadingQuarantinesOnlyItsTemplateAndContinues() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        val broken = entries[1]
        server.documents.remove("readings/${broken.hash}/confirmed/${broken.records.single().str("digest")}")
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries.filter { it != broken }, entries)
        assertEquals(broken.hash, graph.state.value.library!!.array("localQuarantine").single().jsonObject.str("hash"))
    }

    @Test fun mixedTariffsSkipBrokenTemplateAndRefreshGoodOnesWithoutQuarantiningCache() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        val broken = entries[1]
        val original = broken.records.single()
        val payload = JsonObject(original.obj("payload") + obj("tariffId" to "different", "tariffPage" to 1,
            "steps" to (original.obj("payload").array("steps") + obj("phrase" to "tariff-note", "slot" to "none"))))
        val context = JsonObject(broken.context + obj("tariff" to obj("id" to "different", "enabled" to true, "pageCount" to 1)))
        val secondDigest = readingDigest(payload, typing, context)
        val extra = JsonObject(original + obj("digest" to secondDigest, "payload" to payload,
            "canonical" to readingCanonical(payload, typing, context),
            "confirmation" to JsonObject(original.obj("confirmation") + obj("digest" to secondDigest))))
        server.documents["readings/${broken.hash}/confirmed/$secondDigest"] = extra
        val secondPair = senderDigest("sms-id:CEDAR") + ":" + secondDigest
        val plans = JsonObject(broken.parent.obj("senderPlans") + obj(secondPair to JsonObject(broken.parent.obj("senderPlans").values.single().jsonObject + obj("readingDigest" to secondDigest))))
        server.documents["templates/${broken.hash}"] = JsonObject(broken.parent + obj("teacherCount" to 4, "senderPlans" to plans,
            "senderSupport" to JsonObject(broken.parent.obj("senderSupport") + obj(secondPair to 2))))
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries)
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 templates could not be refreshed"))
        assertTrue(server.requests.any { it.first == "readings/${broken.hash}/confirmed/$secondDigest" })
        assertTrue(graph.state.value.library!!.array("localQuarantine").isEmpty())
        sync(graph)
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(listOf(broken.hash), graph.state.value.library!!.strings("localSuspended"))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 templates suspended"))
        assertFalse(graph.state.value.status, graph.state.value.status.contains("sender pairings dormant"))
    }

    @Test fun readyParentWithEmptyPlansQuarantinesCachedTemplateAndKeepsDormantPairing() = runTest(dispatcher) {
        val entry = entry(0)
        val server = Server(listOf(entry))
        server.documents["templates/${entry.hash}"] = JsonObject(entry.parent + obj("teacherCount" to 4, "senderPlans" to obj(), "senderSupport" to obj()))
        val (graph, store) = restored(listOf(entry), server)
        sync(graph)
        assertKept(graph, store, emptyList(), listOf(entry))
        assertEquals(entry.hash, graph.state.value.library!!.array("localQuarantine").single().jsonObject.str("hash"))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 unavailable templates quarantined"))
        assertFalse(graph.state.value.status, graph.state.value.status.contains("could not be refreshed"))
    }

    @Test fun readyParentWithOnlyPendingPlansQuarantinesItsCachedTemplate() = runTest(dispatcher) {
        val entry = entry(0)
        val pair = entry.parent.obj("senderSupport").keys.single()
        val server = Server(listOf(entry))
        server.documents["templates/${entry.hash}"] = JsonObject(entry.parent + obj("senderSupport" to obj(pair to 1)))
        val (graph, store) = restored(listOf(entry), server)
        sync(graph)
        assertKept(graph, store, emptyList(), listOf(entry))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 unavailable templates quarantined"))
    }

    @Test fun inactiveCachedBindingIsRemovedEvenWhenOtherActivePlanIsSkipped() = runTest(dispatcher) {
        val entry = entry(0)
        val own = entry.parent.obj("senderSupport").keys.single()
        val other = senderDigest("sms-id:CEDAR") + ":" + entry.records.single().str("digest")
        val server = Server(listOf(entry))
        server.documents["templates/${entry.hash}"] = JsonObject(entry.parent + obj("teacherCount" to 4,
            "senderSupport" to obj(own to 1, other to 2), "senderPlans" to JsonObject(entry.parent.obj("senderPlans") + obj(other to pairing(entry).obj("plan")))))
        server.fail = { path, _ -> if (path.startsWith("readings/")) UnsupportedOperationException("reading decode failed") else null }
        val (graph, store) = restored(listOf(entry), server)
        sync(graph)
        val library = graph.state.value.library!!
        assertEquals(1, library.array("templates").size)
        assertTrue(library.array("bindings").isEmpty())
        assertTrue(library.array("localQuarantine").isEmpty())
        assertEquals(JsonArray(listOf(pairing(entry))).toString(), store.values["pairings"])
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 sender pairings dormant"))
    }

    @Test fun thirdConsecutiveFullSyncSkipSuspendsAcrossRestartAndValidationClearsIt() = runTest(dispatcher) {
        val entry = entry(0)
        val server = Server(listOf(entry)).apply { decodeFailure = "templates/${entry.hash}" }
        val (graph, store) = restored(listOf(entry), server)
        repeat(2) { sync(graph) }
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        server.decodeFailure = null
        server.fail = { path, _ -> if (path.startsWith("readings/")) UnsupportedOperationException("different skip reason") else null }
        sync(restarted)
        assertEquals(listOf(entry.hash), restarted.state.value.library!!.strings("localSuspended"))
        restarted.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms",
            obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 1000))
        runCurrent()
        restarted.state.first { it.reads == 1 }
        assertEquals("suspended", restarted.state.value.result?.status)
        assertTrue(restarted.state.value.result!!.events.isEmpty())
        server.fail = { _, _ -> null }
        sync(restarted)
        assertTrue(restarted.state.value.library!!.strings("localSuspended").isEmpty())
        assertKept(restarted, store, listOf(entry))
        restarted.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms",
            obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 2000))
        runCurrent()
        restarted.state.first { it.reads == 2 }
        assertEquals("matched", restarted.state.value.result?.status)
    }

    @Test fun partialSkipsDoNotCountAndValidatedFullSyncBreaksSkipStreak() = runTest(dispatcher) {
        val entry = entry(0)
        val server = Server(listOf(entry))
        server.fail = { path, _ -> if (path.startsWith("readings/")) UnsupportedOperationException("skip") else null }
        val (graph, store) = restored(listOf(entry), server)
        repeat(3) {
            graph.sync(obj("hashes" to listOf(entry.hash), "languages" to listOf("en")))
            runCurrent()
            graph.state.first { !it.busy }
        }
        sync(graph)
        sync(graph)
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
        server.fail = { _, _ -> null }
        sync(graph)
        server.fail = { path, _ -> if (path.startsWith("readings/")) UnsupportedOperationException("skip again") else null }
        repeat(2) { sync(graph) }
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
        sync(graph)
        assertEquals(listOf(entry.hash), graph.state.value.library!!.strings("localSuspended"))
        assertKept(graph, store, listOf(entry))
    }

    @Test fun uncachedUntypedParentDoesNotCountAsQuarantined() = runTest(dispatcher) {
        val cached = entry(0)
        val untyped = entry(1)
        val server = Server(listOf(cached, untyped))
        server.documents["templates/${untyped.hash}"] = JsonObject(untyped.parent + obj("typing" to null))
        val (graph, store) = restored(listOf(cached), server)
        sync(graph)
        assertKept(graph, store, listOf(cached))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("Library saved for offline reading"))
        assertFalse(graph.state.value.status, graph.state.value.status.contains("templates quarantined"))
    }

    @Test fun uncachedRepeatedSkipIsSuspendedThenIndividuallyConfirmedWhenOmitted() = runTest(dispatcher) {
        val cached = entry(0)
        val uncached = entry(1)
        val server = Server(listOf(cached, uncached)).apply { decodeFailure = "templates/${uncached.hash}" }
        val (graph, store) = restored(listOf(cached), server)
        repeat(3) { sync(graph) }
        assertEquals(listOf(uncached.hash), graph.state.value.library!!.strings("localSuspended"))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 templates suspended"))
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        assertTrue(restarted.state.value.status, restarted.state.value.status.contains("1 templates suspended"))
        server.documents.remove("templates/${uncached.hash}")
        sync(restarted)
        assertTrue(server.requests.any { it.first == "templates/${uncached.hash}" })
        assertTrue(restarted.state.value.library!!.strings("localSuspended").isEmpty())
        assertKept(restarted, store, listOf(cached))
        assertTrue(restarted.state.value.status, restarted.state.value.status.startsWith("Library saved for offline reading"))
    }

    @Test fun documentEvidenceAfterThreeSkipsQuarantinesSuspendedHashesNormally() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        server.fail = { path, _ -> if (path.startsWith("readings/")) UnsupportedOperationException("skip") else null }
        val (graph, store) = restored(entries, server)
        repeat(3) { sync(graph) }
        assertEquals(entries.map { it.hash }.toSet(), graph.state.value.library!!.strings("localSuspended").toSet())
        server.fail = { _, _ -> null }
        server.documents.keys.removeAll { it.startsWith("readings/") }
        sync(graph)
        assertKept(graph, store, emptyList(), entries)
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
        assertEquals(4, graph.state.value.library!!.array("localQuarantine").size)
        assertTrue(graph.state.value.status, graph.state.value.status.contains("4 unavailable templates quarantined"))
    }

    @Test fun readableTakenDownParentOnTeacherPhoneIsQuarantined() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        val revoked = entries[1]
        server.documents["templates/${revoked.hash}"] = JsonObject(revoked.parent + obj("trusted" to false, "teacherCount" to 1))
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries.filter { it != revoked }, entries)
        assertTrue(server.requests.any { it.first == "templates/${revoked.hash}" })
    }

    @Test fun everyReadingDeniedKeepsEntireCacheAndPairings() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        server.fail = { path, _ -> if (path.startsWith("readings/")) FirebaseFirestoreException("readings refused", FirebaseFirestoreException.Code.PERMISSION_DENIED) else null }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
        assertTrue(graph.state.value.status.contains("PERMISSION_DENIED"))
    }

    @Test fun readingDenialAfterMissingReadingPreservesConfirmedQuarantine() = runTest(dispatcher) {
        val entries = (0..2).map(::entry).sortedBy { it.hash }
        val server = Server(entries)
        server.documents.remove("readings/${entries[0].hash}/confirmed/${entries[0].records.single().str("digest")}")
        server.fail = { path, _ -> if (path.startsWith("readings/${entries[1].hash}/")) FirebaseFirestoreException("refused", FirebaseFirestoreException.Code.PERMISSION_DENIED) else null }
        val (graph, store) = restored(entries, server)
        val checkedAt = graph.state.value.syncTime
        sync(graph)
        assertKept(graph, store, entries.drop(1), entries)
        assertEquals(checkedAt, graph.state.value.syncTime)
        assertEquals(entries[0].hash, graph.state.value.library!!.array("localQuarantine").single().jsonObject.str("hash"))
    }

    @Test fun exactlyTwoMissingReadingsQuarantineWithoutTrippingBreaker() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        for (entry in entries.take(2)) server.documents.remove("readings/${entry.hash}/confirmed/${entry.records.single().str("digest")}")
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries.drop(2), entries)
        assertEquals(2, graph.state.value.library!!.array("localQuarantine").size)
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
    }

    @Test fun massTakedownSuspendsSpeechAndPreservesRowsAndPairingsAcrossRestart() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        server.documents.keys.removeAll { it.startsWith("readings/") }
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(snapshot(entries)["templates"], graph.state.value.library!!["templates"])
        assertEquals(JsonArray(entries.map(::pairing)).toString(), store.values["pairings"])
        assertEquals(entries.map { it.hash }.toSet(), graph.state.value.library!!.strings("localSuspended").toSet())
        assertTrue(graph.state.value.library!!.array("localQuarantine").isEmpty())
        assertTrue(graph.state.value.status, graph.state.value.status.contains("4 templates suspended"))
        assertFalse(graph.state.value.status, graph.state.value.status.contains("sender pairings dormant"))
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        assertTrue(restarted.state.value.status, restarted.state.value.status.contains("4 templates suspended"))
        restarted.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms",
            obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 1000))
        runCurrent()
        restarted.state.first { it.reads == 1 }
        val result = requireNotNull(restarted.state.value.result)
        assertEquals("suspended", result.status)
        assertEquals(entries[0].hash, result.hash)
        assertNull(result.fields)
        assertTrue(result.events.isEmpty())
        assertTrue(result.replayEvents.isEmpty())
        assertTrue(renderSpeech(result, ENGLISH_PHRASES, "en").isEmpty())
        restarted.replay()
        assertKept(restarted, store, entries)
    }

    @Test fun proportionalThresholdAllowsThreeOfTwelveAndSuspendsFour() = runTest(dispatcher) {
        for (removed in listOf(3, 4)) {
            val entries = (0..11).map(::entry)
            val server = Server(entries)
            for (entry in entries.take(removed)) server.documents.remove("readings/${entry.hash}/confirmed/${entry.records.single().str("digest")}")
            val (graph, store) = restored(entries, server)
            sync(graph)
            assertKept(graph, store, if (removed == 3) entries.drop(removed) else entries, entries)
            assertEquals(if (removed == 3) 3 else 0, graph.state.value.library!!.array("localQuarantine").size)
            assertEquals(if (removed == 3) emptySet<String>() else entries.take(removed).map { it.hash }.toSet(),
                graph.state.value.library!!.strings("localSuspended").toSet())
        }
    }

    @Test fun laterSyncConfirmingSuspendedHashesQuarantinesThem() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        server.documents.keys.removeAll { it.startsWith("readings/") }
        val (graph, store) = restored(entries, server)
        sync(graph)
        sync(graph)
        assertKept(graph, store, emptyList(), entries)
        assertEquals(entries.map { it.hash }.toSet(), graph.state.value.library!!.array("localQuarantine").map { it.jsonObject.str("hash") }.toSet())
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
        assertTrue(graph.state.value.status, graph.state.value.status.contains("4 unavailable templates quarantined"))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("4 sender pairings dormant"))
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        assertKept(restarted, store, emptyList(), entries)
        assertTrue(restarted.state.value.status, restarted.state.value.status.contains("4 sender pairings dormant"))
    }

    @Test fun laterSyncClearingSuspendedHashesRestoresTheirSpeechAndPairings() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        val readings = server.documents.filterKeys { it.startsWith("readings/") }
        server.documents.keys.removeAll { it.startsWith("readings/") }
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertTrue(graph.state.value.status, graph.state.value.status.contains("4 templates suspended"))
        server.documents.putAll(readings)
        sync(graph)
        assertKept(graph, store, entries)
        assertTrue(graph.state.value.library!!.strings("localSuspended").isEmpty())
        assertTrue(graph.state.value.library!!.array("localQuarantine").isEmpty())
        graph.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms",
            obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 1000))
        runCurrent()
        graph.state.first { it.reads == 1 }
        assertEquals("matched", graph.state.value.result?.status)
        assertFalse(graph.state.value.result!!.events.isEmpty())
    }

    @Test fun suspensionStopsSpeechAlreadyPlaying() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        server.documents.keys.removeAll { it.startsWith("readings/") }
        val (graph, _) = restored(entries, server)
        org.robolectric.shadows.ShadowTextToSpeech.addVoice(android.speech.tts.Voice("offline-fixture", java.util.Locale.ENGLISH,
            android.speech.tts.Voice.QUALITY_NORMAL, android.speech.tts.Voice.LATENCY_NORMAL, false, emptySet()))
        val platform = org.robolectric.shadows.ShadowTextToSpeech.getLastTextToSpeechInstance()
        val shadow = org.robolectric.Shadows.shadowOf(platform)
        shadow.onInitListener.onInit(android.speech.tts.TextToSpeech.SUCCESS)
        assertTrue(graph.speech.speak(listOf(SpeechPart("Money went out.")), "en"))
        assertFalse(shadow.isStopped)
        sync(graph)
        assertTrue("Suspension must stop active speech as well as queued arrivals", shadow.isStopped)
    }

    @Test fun practiceReplayUsesTheSelectedLanguageForSpokenAmounts() = runTest(dispatcher) {
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), Server(emptyList()), backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        for (locale in listOf(Locale.ENGLISH, Locale.FRENCH)) {
            ShadowTextToSpeech.addVoice(Voice("offline-" + locale.language, locale, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
        }
        val shadow = Shadows.shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance())
        shadow.onInitListener.onInit(TextToSpeech.SUCCESS)
        val pcm = byteArrayOf(0, 0)
        val hash = sha256(pcm)
        for (id in ENGLISH_PHRASES.keys) {
            graph.speech.cacheReviewedClip(ReviewedClip("fr", id, pcm, hash))
        }
        graph.setPreferences(false, "fr")
        graph.state.first { !it.busy && it.preferences.language == "fr" }
        val clips = ReviewedClipCache(java.io.File(RuntimeEnvironment.getApplication().noBackupFilesDir, "public-audio"))
        assertTrue(requireNotNull(clips.find("fr", "money-in")).delete())
        graph.practice()
        assertEquals("Reviewed speech is unavailable for this language.", graph.state.value.status)
        assertTrue(shadow.spokenTextList.isEmpty())

        graph.speech.cacheReviewedClip(ReviewedClip("fr", "money-in", pcm, hash))
        graph.replay()
        val french = shadow.spokenTextList
        assertEquals(listOf("Kite Practice Bank", "marra-public:fr-money-in-$hash.wav", "8400.00 NGN"), french)

        graph.setPreferences(false, "en")
        graph.state.first { !it.busy && it.preferences.language == "en" }
        graph.replay()
        assertEquals(listOf("Kite Practice Bank", "Money came in.", "eight thousand four hundred Nigerian nairas"),
            shadow.spokenTextList.drop(french.size))
        graph.speech.close()
    }

    @Test fun skippedSuspendedHashStaysSuspendedWhileOtherHashesRecover() = runTest(dispatcher) {
        val entries = (0..3).map(::entry)
        val server = Server(entries)
        val readings = server.documents.filterKeys { it.startsWith("readings/") }
        server.documents.keys.removeAll { it.startsWith("readings/") }
        val (graph, store) = restored(entries, server)
        sync(graph)
        server.documents.putAll(readings)
        server.decodeFailure = "templates/${entries[0].hash}"
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(listOf(entries[0].hash), graph.state.value.library!!.strings("localSuspended"))
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 templates suspended"))
    }

    @Test fun malformedTariffUrlSkipsOnlyThatTemplateAndKeepsCachedPairing() = runTest(dispatcher) {
        val originals = (0..2).map(::entry)
        val broken = originals[1]
        val record = broken.records.single()
        val payload = JsonObject(record.obj("payload") + obj("tariffId" to "bad-tariff", "tariffPage" to 1,
            "steps" to (record.obj("payload").array("steps") + obj("phrase" to "tariff-note", "slot" to "none"))))
        val context = JsonObject(broken.context + obj("tariff" to obj("id" to "bad-tariff", "enabled" to true, "pageCount" to 1)))
        val digest = readingDigest(payload, typing, context)
        val changed = JsonObject(record + obj("digest" to digest, "payload" to payload,
            "canonical" to readingCanonical(payload, typing, context),
            "confirmation" to JsonObject(record.obj("confirmation") + obj("digest" to digest))))
        val pair = senderDigest("sms-id:KITE") + ":" + digest
        val plan = JsonObject(broken.parent.obj("senderPlans").values.single().jsonObject + obj("readingDigest" to digest))
        val changedParent = JsonObject(broken.parent + obj("senderPlans" to obj(pair to plan), "senderSupport" to obj(pair to 2)))
        val entries = originals.map { if (it.hash == broken.hash) it.copy(parent = changedParent, records = listOf(changed), context = context) else it }
        val server = Server(entries)
        server.documents["tariffs/bad-tariff"] = obj("pdfUrl" to "https://invalid host/tariff.pdf", "institution" to "Kite Bank", "senderKeys" to listOf("sms-id:KITE"),
            "pdfSha256" to "A".repeat(64), "pageCount" to 1, "verifiedAt" to timestamp, "enabled" to true)
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries)
        assertTrue(graph.state.value.library!!.array("localQuarantine").isEmpty())
        assertTrue(graph.state.value.status.contains("1 templates could not be refreshed"))
    }

    @Test fun networkFailureAfterGoodPageLeavesCachedLibraryAndPairingsUnchanged() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        server.fail = { path, _ -> if (path.startsWith("readings/${entries[1].hash}/")) FirebaseFirestoreException("offline", FirebaseFirestoreException.Code.UNAVAILABLE) else null }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
        assertTrue(graph.state.value.status.contains("UNAVAILABLE"))
    }

    @Test fun appCheckFailureOnDocumentAndControlNeverQuarantinesLibrary() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        server.fail = { path, purpose -> if (path.startsWith("readings/${entries[1].hash}/") || purpose == "library-access-check") FirebaseFirestoreException("App Check rejected", FirebaseFirestoreException.Code.PERMISSION_DENIED) else null }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
    }

    @Test fun oneShotAppCheckFailureKeepsCacheWithoutQuarantine() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        var rejected = false
        server.fail = { path, _ -> if (!rejected && path.startsWith("readings/${entries[1].hash}/")) {
            rejected = true
            FirebaseFirestoreException("App Check rejected", FirebaseFirestoreException.Code.PERMISSION_DENIED)
        } else null }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertTrue(rejected)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
    }

    @Test fun repeatedDenialCannotConvertIntoQuarantine() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        server.fail = { path, _ ->
            if (path.startsWith("readings/${entries[1].hash}/")) FirebaseFirestoreException("permission denied", FirebaseFirestoreException.Code.PERMISSION_DENIED) else null
        }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
    }

    @Test fun queryWidePermissionFailureNeverQuarantinesLibrary() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries).apply { queryFailure = FirebaseFirestoreException("permission denied", FirebaseFirestoreException.Code.PERMISSION_DENIED) }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
    }

    @Test fun genericTemplateExceptionSkipsOnlyThatEntryWithoutQuarantiningCache() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries)
        server.fail = { path, _ -> if (path.startsWith("readings/${entries[1].hash}/")) UnsupportedOperationException("generic failure") else null }
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries)
        assertTrue(graph.state.value.library!!.array("localQuarantine").isEmpty())
        assertTrue(graph.state.value.status.contains("1 templates could not be refreshed"))
    }

    @Test fun undecodableParentSkipsOnlyItsDocument() = runTest(dispatcher) {
        val entries = (0..2).map(::entry)
        val server = Server(entries).apply { decodeFailure = "templates/${entries[1].hash}" }
        val (graph, store) = restored(entries, server)
        sync(graph)
        assertKept(graph, store, entries)
        assertTrue(graph.state.value.status.contains("1 templates could not be refreshed"))
    }

    @Test fun repeatedPageCursorAbortsWithCacheAndPairingsIntact() = runTest(dispatcher) {
        val entries = (0..49).map(::entry)
        val server = Server(entries).apply { pageOverride = { entries.sortedBy { it.hash }.map { it.hash to { it.parent } } } }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
        assertTrue(graph.state.value.status.contains("cursor did not advance"))
    }

    @Test fun pageCapAbortsWithCacheAndPairingsIntact() = runTest(dispatcher) {
        val entries = listOf(entry(0))
        var pages = 0
        val server = Server(entries).apply { pageOverride = {
            val start = pages++ * 50
            (start until start + 50).map { index -> "%064X".format(index) to { throw UnsupportedOperationException("invalid synthetic parent") } }
        } }
        val (graph, store) = restored(entries, server)
        val before = store.values.toMap()
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(before, store.values)
        assertEquals(100, pages)
        assertTrue(graph.state.value.status.contains("page cap reached"))
    }

    @Test fun restoreContinuesPastUnrefreshedPairingAndBalanceStillReads() = runTest(dispatcher) {
        val entry = entry(0)
        val stale = JsonObject(pairing(entry) + obj("hash" to "F".repeat(64)))
        val (graph, store) = restored(listOf(entry), Server(listOf(entry)), JsonArray(listOf(stale, pairing(entry))))
        assertEquals(setOf(entry.hash, "F".repeat(64)), Json.parseToJsonElement(requireNotNull(store.read("pairings"))).jsonArray.map { it.jsonObject.str("hash") }.toSet())
        assertEquals(listOf(entry.hash), graph.state.value.library!!.array("templates").map { it.jsonObject.str("hash") })
        val alert = DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms", obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 1000)
        graph.onAlert(alert)
        runCurrent()
        graph.state.first { it.reads == 1 }
        assertEquals("matched", graph.state.value.result?.status)
    }

    @Test fun failedPreferencesRestoreStillLoadsStoredPairingsBeforeSync() = runTest(dispatcher) {
        val entry = entry(0)
        val expected = JsonArray(listOf(pairing(entry))).toString()
        val preferences = obj("onlyAfterUnlock" to true, "language" to "fr", "packages" to listOf("com.enabled.bank")).toString()
        val store = MemoryStore().apply {
            write("library", snapshot(listOf(entry)).toString()); write("pairings", expected)
            write("preferences", preferences)
            failRead = { if (it == "preferences") java.io.IOException("preferences unavailable") else null }
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, Server(listOf(entry)), backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        sync(graph)
        assertEquals(expected, store.read("pairings"))
        assertEquals(1, graph.state.value.library!!.array("templates").size)
        assertEquals(preferences, store.values["preferences"])
        graph.setPreferences(false, "en")
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(preferences, store.values["preferences"])
        graph.setup(SetupQr.practice("en", "a".repeat(22)))
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(preferences, store.values["preferences"])
    }

    @Test fun failedLibraryRestoreKeepsUnrefreshedStoredPairingsDuringPartialSync() = runTest(dispatcher) {
        val entries = (0..1).map(::entry)
        val expected = JsonArray(entries.map(::pairing)).toString()
        val library = JsonObject(snapshot(entries) + obj("localQuarantine" to listOf(obj("hash" to "E".repeat(64),
            "readingDigests" to listOf("D".repeat(64)), "checkedAt" to "2026-11-22T01:00:00Z")))).toString()
        val store = MemoryStore().apply {
            write("library", library); write("pairings", expected)
            failRead = { if (it == "library") java.io.IOException("library unavailable") else null }
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, Server(entries), backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        graph.sync(obj("hashes" to listOf(entries[0].hash), "languages" to listOf("en")))
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(Json.parseToJsonElement(expected).jsonArray.toSet(), Json.parseToJsonElement(requireNotNull(store.read("pairings"))).jsonArray.toSet())
        assertEquals(library, store.values["library"])
        assertTrue(graph.state.value.status, graph.state.value.status.contains("stored library could not be restored"))
        store.failRead = { null }
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, Server(entries), backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        assertEquals(Json.parseToJsonElement(library), restarted.state.value.library)
        assertEquals(Json.parseToJsonElement(expected).jsonArray.toSet(), Json.parseToJsonElement(requireNotNull(store.read("pairings"))).jsonArray.toSet())
        restarted.sync(obj("hashes" to listOf(entries[1].hash), "languages" to listOf("en")))
        runCurrent()
        restarted.state.first { !it.busy }
        assertKept(restarted, store, entries)
        assertEquals(Json.parseToJsonElement(library).jsonObject["localQuarantine"], restarted.state.value.library!!["localQuarantine"])
    }

    @Test fun failedLibraryValidationCannotOverwriteTheStoredLibrary() = runTest(dispatcher) {
        val entry = entry(0)
        val library = JsonObject(snapshot(listOf(entry)) + obj("version" to "invalid-cache")).toString()
        val store = MemoryStore().apply { write("library", library) }
        val server = Server(listOf(entry))
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        sync(graph)
        assertEquals(library, store.values["library"])
        assertTrue(server.requests.isEmpty())
        assertNull(graph.state.value.library)
    }

    @Test fun failedRestoreResetRequiresConfirmationErasesAllPartsAndResyncs() = runTest(dispatcher) {
        val entry = entry(0)
        val store = MemoryStore().apply {
            write("library", "corrupt library")
            write("preferences", obj("onlyAfterUnlock" to true, "language" to "fr", "packages" to listOf("com.saved.bank")).toString())
            write("pairings", JsonArray(listOf(pairing(entry))).toString())
            write("balance", "corrupt balance")
        }
        val before = store.values.toMap()
        val server = Server(listOf(entry))
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        assertTrue(graph.state.value.restoreFailed)
        sync(graph)
        graph.resetLocalState(false)
        runCurrent()
        assertEquals(0, store.resets)
        assertEquals(before, store.values)
        assertTrue(server.requests.isEmpty())
        graph.resetLocalState(true)
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(1, store.resets)
        assertFalse(graph.state.value.restoreFailed)
        assertEquals(ReaderPreferences(), graph.state.value.preferences)
        assertTrue(graph.state.value.enabledPackages.isEmpty())
        assertNull(store.values["balance"])
        assertEquals("[]", store.values["pairings"])
        assertFalse(graph.notificationPackages.accepts("com.saved.bank"))
        assertEquals(listOf(entry.hash), graph.state.value.library!!.array("templates").map { it.jsonObject.str("hash") })
        assertTrue(server.requests.isNotEmpty())
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        assertFalse(restarted.state.value.restoreFailed)
        restarted.resetLocalState(true)
        runCurrent()
        restarted.state.first { !it.busy }
        assertEquals(1, store.resets)
    }

    @Test fun healthyClearCancelsOldWorkAndDropsStaleSharesAndDeliveriesWithoutSync() = runTest(dispatcher) {
        val store = MemoryStore()
        val server = Server(emptyList())
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        val old = graph.notificationPackages.intake
        graph.setPreferences(true, "fr", setOf("xyz.kopa.bank"))
        runCurrent(); graph.state.first { !it.busy }
        graph.onPackageObserved("xyz.kopa.bank")
        val source = obj("kind" to "sms", "originatingAddress" to "KOPA", "originProof" to "receiver")
        val alert = DeviceAlert("Kopa Bank credit NGN10 from Vezqari", "xyz.kopa.bank", source, 1000)
        graph.onAlert(alert)
        runCurrent(); graph.state.first { it.reads == 1 }
        val released = CompletableDeferred<Unit>()
        val cancelled = CompletableDeferred<Unit>()
        graph.action("Working on the old setup") {
            try { released.await() } finally { cancelled.complete(Unit) }
        }
        runCurrent()
        graph.share("Private queued Qelvorie alert")
        graph.clearLocalData(false)
        assertFalse(cancelled.isCompleted)
        assertEquals(0, store.resets)
        graph.clearLocalData(true)
        graph.onAlert(alert)
        graph.share("Private alert during erasure")
        runCurrent(); graph.state.first { store.resets == 1 && !it.busy }
        assertTrue(cancelled.isCompleted)
        assertEquals(1, signOuts)
        graph.onAlert(alert, old)
        graph.onPackageObserved("xyz.kopa.bank", old)
        runCurrent()
        assertTrue(store.values.isEmpty())
        assertTrue(server.requests.isEmpty())
        assertEquals(ReaderPreferences(), graph.state.value.preferences)
        assertEquals(0, graph.state.value.reads)
        assertEquals(0L, graph.state.value.outboundBytes)
        assertTrue(graph.state.value.enabledPackages.isEmpty())
        assertTrue(graph.state.value.observedPackages.isEmpty())
        assertNull(graph.state.value.original)
        assertNull(graph.state.value.result)
        assertNull(graph.state.value.review)
        assertFalse(graph.notificationPackages.accepts("xyz.kopa.bank"))
        val fresh = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        fresh.state.first { it.restored && !it.busy }
        assertEquals(ReaderPreferences(), fresh.state.value.preferences)
        assertNull(fresh.state.value.library)
        assertTrue(store.values.isEmpty())
        graph.onAlert(alert.copy(text = "Kopa Bank credit NGN12 from Qelvorie"))
        runCurrent(); graph.state.first { it.reads == 1 }
        assertEquals("Kopa Bank credit NGN12 from Qelvorie", graph.state.value.original)
    }

    @Test fun clearingDeviceDataClearsTheConnectedAccountState() = runTest(dispatcher) {
        val (graph, _) = restored(emptyList(), Server(emptyList()))
        val state = graph.state as kotlinx.coroutines.flow.MutableStateFlow<AppState>
        state.value = state.value.copy(signedIn = true)
        graph.clearLocalData(true)
        runCurrent()
        graph.state.first { !it.clearingLocalData }
        assertFalse(graph.state.value.signedIn)
        assertEquals(1, signOuts)
        graph.speech.close()
    }

    @Test fun failedHealthyClearKeepsOldIntakeClosedAndCanBeRetriedOffline() = runTest(dispatcher) {
        val store = MemoryStore().apply { resetFailure = java.io.IOException("fixture erase failure") }
        val server = Server(emptyList())
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        graph.practice()
        graph.clearLocalData(true)
        runCurrent(); graph.state.first { it.restoreFailed && !it.busy }
        assertNull(graph.state.value.original)
        assertNull(graph.state.value.result)
        assertNull(graph.notificationPackages.intake)
        graph.share("Vezqari must stay erased")
        runCurrent()
        assertNull(graph.state.value.original)
        store.resetFailure = null
        graph.clearLocalData(true)
        runCurrent(); graph.state.first { !it.restoreFailed && !it.busy }
        assertNotNull(graph.notificationPackages.intake)
        assertEquals(1, store.resets)
        assertTrue(server.requests.isEmpty())
        assertTrue(store.values.isEmpty())
    }

    @Test fun failedSignOutStillErasesThenKeepsIntakeClosedUntilARetrySignsOut() = runTest(dispatcher) {
        val store = MemoryStore()
        val server = Server(emptyList())
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        graph.setPreferences(true, "fr", setOf("xyz.kopa.bank"))
        runCurrent(); graph.state.first { !it.busy }
        signOutFailure = IllegalStateException("fixture sign-out failure")
        graph.clearLocalData(true)
        runCurrent(); graph.state.first { it.restoreFailed && !it.busy }
        assertEquals(1, store.resets)
        assertTrue(store.values.isEmpty())
        assertNull(graph.notificationPackages.intake)
        signOutFailure = null
        graph.clearLocalData(true)
        runCurrent(); graph.state.first { !it.restoreFailed && !it.busy }
        assertEquals(2, signOuts)
        assertNotNull(graph.notificationPackages.intake)
        assertTrue(server.requests.isEmpty())
    }

    @Test fun failedResetRemainsRecoverableAndOfflineResyncDoesNotRestoreErasedState() = runTest(dispatcher) {
        val store = MemoryStore().apply { write("library", "corrupt"); resetFailure = java.io.IOException("cannot erase") }
        val server = Server(emptyList())
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        graph.resetLocalState(true)
        runCurrent()
        graph.state.first { !it.busy }
        assertTrue(graph.state.value.restoreFailed)
        assertEquals("corrupt", store.values["library"])
        assertTrue(server.requests.isEmpty())
        store.resetFailure = null
        server.queryFailure = java.io.IOException("offline")
        graph.resetLocalState(true)
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(1, store.resets)
        assertTrue(store.values.isEmpty())
        assertNull(graph.state.value.library)
        assertFalse(graph.state.value.restoreFailed)
        server.queryFailure = null
        sync(graph)
        assertNotNull(graph.state.value.library)
    }

    @Test fun failedResetClearsPreviouslyMatchedReplayBeforeErasure() = runTest(dispatcher) {
        val entry = entry(0)
        val store = MemoryStore().apply {
            write("library", snapshot(listOf(entry)).toString())
            write("pairings", JsonArray(listOf(pairing(entry))).toString())
            write("preferences", "corrupt preferences")
            resetFailure = java.io.IOException("cannot erase")
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, Server(listOf(entry)), backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        graph.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms",
            obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 1000))
        runCurrent()
        graph.state.first { it.reads == 1 }
        assertEquals("matched", graph.state.value.result?.status)
        graph.resetLocalState(true)
        runCurrent()
        graph.state.first { !it.busy }
        assertNull(graph.state.value.result)
        assertNull(graph.state.value.original)
        assertNull(graph.state.value.library)
        assertTrue(graph.state.value.restoreFailed)
        assertEquals(0, store.resets)
    }

    @Test fun quarantinedDigestRequiresExplicitHelperPairingBeforeReactivation() = runTest(dispatcher) {
        val original = entry(0)
        val payload = JsonObject(original.records.single().obj("payload") + obj("steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"))))
        val digest = readingDigest(payload, typing, original.context)
        val pair = senderDigest("sms-id:KITE") + ":" + digest
        val plan = JsonObject(pairing(original).obj("plan") + obj("readingDigest" to digest))
        val record = JsonObject(original.records.single() + obj("digest" to digest, "payload" to payload,
            "canonical" to readingCanonical(payload, typing, original.context),
            "confirmation" to JsonObject(original.records.single().obj("confirmation") + obj("digest" to digest))))
        val changed = original.copy(parent = JsonObject(original.parent + obj("senderPlans" to obj(pair to plan), "senderSupport" to obj(pair to 2))), records = listOf(record))
        val server = Server(listOf(changed))
        val otherPairing = JsonObject(pairing(original) + obj("originatingAddress" to "+12025550124"))
        val (graph, store) = restored(listOf(original), server, JsonArray(listOf(pairing(original), otherPairing)))
        val expected = store.values["pairings"]
        sync(graph)
        assertEquals(expected, store.values["pairings"])
        assertTrue(graph.state.value.status, graph.state.value.status.contains("2 sender pairings dormant"))
        val restarted = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        restarted.state.first { it.restored && !it.busy }
        assertEquals(expected, store.values["pairings"])
        assertTrue(restarted.state.value.status, restarted.state.value.status.contains("2 sender pairings dormant"))
        val source = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver")
        val text = "Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end"
        restarted.onAlert(DeviceAlert(text, "synthetic.sms", source, 1000))
        runCurrent()
        restarted.state.first { it.reads == 1 }
        assertEquals("unknown", restarted.state.value.result?.status)
        server.documents["templates/${original.hash}"] = original.parent
        server.documents["readings/${original.hash}/confirmed/${original.records.single().str("digest")}"] = original.records.single()
        sync(restarted)
        assertEquals(expected, store.values["pairings"])
        restarted.onAlert(DeviceAlert(text, "synthetic.sms", source, 2000))
        runCurrent()
        restarted.state.first { it.reads == 2 }
        assertEquals("unknown", restarted.state.value.result?.status)
        restarted.pairObserved(original.hash, original.records.single().str("digest"), "Kite Bank")
        runCurrent()
        restarted.state.first { !it.busy }
        assertEquals("Sender paired only on this phone", restarted.state.value.status)
        assertEquals(source, restarted.state.value.pairedObservedSource)
        assertEquals(restarted.state.value.result?.hash, restarted.state.value.pairedResultHash)
        assertEquals(Json.parseToJsonElement(requireNotNull(expected)).jsonArray.toSet(),
            Json.parseToJsonElement(requireNotNull(store.values["pairings"])).jsonArray.toSet())
        assertEquals(1, restarted.state.value.library!!.array("localPairingApprovals").size)
        val approved = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut)
        approved.state.first { it.restored && !it.busy }
        assertFalse(approved.state.value.status, approved.state.value.restoreFailed)
        val afterRestart = System.currentTimeMillis()
        approved.onAlert(DeviceAlert(text, "synthetic.sms", source, afterRestart))
        runCurrent()
        approved.state.first { it.reads == 1 }
        assertEquals("matched", approved.state.value.result?.status)
        approved.onAlert(DeviceAlert(text, "synthetic.sms", JsonObject(source + obj("originatingAddress" to "+12025550124")), afterRestart + 1))
        runCurrent()
        approved.state.first { it.reads == 2 }
        assertEquals("unknown", approved.state.value.result?.status)
    }

    @Test fun pairingRecordsOnlyTheSenderAndTemplateActuallyPaired() = runTest(dispatcher) {
        val entry = entry(0)
        val (graph, _) = restored(listOf(entry), Server(listOf(entry)), JsonArray(emptyList()))
        val source = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver")
        val text = "Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end"
        graph.onAlert(DeviceAlert(text, "fixture.sms", source, 1000))
        graph.state.first { it.reads == 1 }
        graph.pairObserved(entry.hash, "F".repeat(64), "Kite Bank")
        runCurrent()
        graph.state.first { !it.busy }
        assertNull(graph.state.value.pairedObservedSource)
        assertNull(graph.state.value.pairedResultHash)
        graph.pairObserved(entry.hash, entry.records.single().str("digest"), "Kite Bank")
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(source, graph.state.value.pairedObservedSource)
        assertEquals(entry.hash, graph.state.value.pairedResultHash)
        val nextSource = JsonObject(source + obj("originatingAddress" to "+12025550124"))
        graph.onAlert(DeviceAlert(text, "fixture.sms", nextSource, 2000))
        graph.state.first { it.reads == 2 }
        assertEquals("unknown", graph.state.value.result?.status)
        assertEquals("Sender paired only on this phone", graph.state.value.status)
        assertEquals(nextSource, graph.state.value.observedSource)
        assertNull(graph.state.value.pairedObservedSource)
        assertNull(graph.state.value.pairedResultHash)
        graph.speech.close()
    }

    @Test fun dormantPairingNeedsTwoSenderVotesWithoutARivalQuorum() = runTest(dispatcher) {
        val original = entry(0)
        val payload = JsonObject(original.records.single().obj("payload") + obj("steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"))))
        val digest = readingDigest(payload, typing, original.context)
        val own = original.parent.obj("senderPlans").keys.single()
        val other = senderDigest("sms-id:CEDAR") + ":" + digest
        val rival = senderDigest("sms-id:KITE") + ":" + digest
        val plan = JsonObject(pairing(original).obj("plan") + obj("readingDigest" to digest))
        val record = JsonObject(original.records.single() + obj("digest" to digest, "payload" to payload,
            "canonical" to readingCanonical(payload, typing, original.context),
            "confirmation" to JsonObject(original.records.single().obj("confirmation") + obj("digest" to digest))))
        val server = Server(listOf(original))
        server.documents["readings/${original.hash}/confirmed/$digest"] = record
        val (graph, store) = restored(listOf(original), server)
        val expected = store.values["pairings"]
        val source = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver")
        val text = "Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end"
        for ((index, support) in listOf(obj(own to 1, other to 2), obj(own to 2, other to 2, rival to 2), obj(own to 2, other to 2, rival to 1)).withIndex()) {
            val plans = JsonObject(original.parent.obj("senderPlans") + obj(other to plan) + if (rival in support) obj(rival to plan) else obj())
            server.documents["templates/${original.hash}"] = JsonObject(original.parent + obj("teacherCount" to 6, "senderSupport" to support, "senderPlans" to plans))
            sync(graph)
            assertEquals(expected, store.values["pairings"])
            assertTrue(graph.state.value.library!!.array("localQuarantine").isEmpty())
            graph.onAlert(DeviceAlert(text, "synthetic.sms", source, 1000L * (index + 1)))
            runCurrent()
            graph.state.first { it.reads == index + 1 }
            assertEquals(if (index == 2) "matched" else "unknown", graph.state.value.result?.status)
        }
    }

    @Test fun engineInvalidPairingDoesNotAbortSyncOrRemoveTheNextValidPairing() = runTest(dispatcher) {
        val entries = (0..1).map(::entry)
        val invalid = JsonObject(pairing(entries[0]) + obj("plan" to obj("readingDigest" to "invalid")))
        val pairings = JsonArray(listOf(invalid, pairing(entries[1])))
        val (graph, store) = restored(entries, Server(entries), pairings)
        sync(graph)
        assertKept(graph, store, entries)
        assertEquals(pairings.toString(), store.values["pairings"])
        assertTrue(graph.state.value.status, graph.state.value.status.contains("1 sender pairings dormant"))
        graph.onAlert(DeviceAlert("Kite Bank fixtureab transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms",
            obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"), 1000))
        runCurrent()
        graph.state.first { it.reads == 1 }
        assertEquals("matched", graph.state.value.result?.status)
    }

    @Test fun failedPairingRestoreNeverOverwritesStoredPairingsOnSync() = runTest(dispatcher) {
        val entry = entry(0)
        val expected = JsonArray(listOf(pairing(entry))).toString()
        val store = MemoryStore().apply {
            write("library", snapshot(listOf(entry)).toString()); write("pairings", expected)
            failRead = { if (it == "pairings") java.io.IOException("pairings unavailable") else null }
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, Server(listOf(entry)), backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        sync(graph)
        assertEquals(expected, store.values["pairings"])
    }

    @Test fun failedBalanceRestoreStillRefreshesPackagesAndRequestsListenerRebind() = runTest(dispatcher) {
        val context = RuntimeEnvironment.getApplication()
        val component = android.content.ComponentName(context, MarraNotificationListener::class.java)
        ListenerConnection.onConnected()
        ListenerConnection.onStopped()
        org.robolectric.Shadows.shadowOf(context.getSystemService(android.app.NotificationManager::class.java))
            .setNotificationListenerAccessGranted(component, true)
        val before = org.robolectric.shadows.ShadowNotificationListenerService.getRebindRequestCount()
        val entry = entry(0)
        val library = snapshot(listOf(entry))
        val binding = library.array("bindings").single().jsonObject
        val appLibrary = JsonObject(library + obj("bindings" to listOf(JsonObject(binding + obj("senderHash" to senderDigest("app:com.bound.bank"))))))
        val store = MemoryStore().apply {
            write("library", appLibrary.toString()); write("balance", "invalid balance state")
            write("preferences", obj("onlyAfterUnlock" to true, "language" to "en", "packages" to listOf("com.enabled.bank")).toString())
        }
        val graph = AppGraph(context, store, Server(listOf(entry)), backgroundScope, ::recordSignOut)
        graph.state.first { it.restored && !it.busy }
        assertTrue(graph.notificationPackages.accepts("com.bound.bank"))
        assertTrue(graph.notificationPackages.accepts("com.enabled.bank"))
        assertEquals(before + 1, org.robolectric.shadows.ShadowNotificationListenerService.getRebindRequestCount())
        ListenerConnection.onConnected()
    }

    @Test fun coldStartShareWaitsForRestoreInsteadOfBeingLostAsBusy() = runTest(dispatcher) {
        val entered = java.util.concurrent.CountDownLatch(1)
        val release = java.util.concurrent.CountDownLatch(1)
        val store = MemoryStore().apply { beforeRead = {
            if (it == "preferences") {
                entered.countDown()
                check(release.await(5, java.util.concurrent.TimeUnit.SECONDS))
            }
        } }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, Server(emptyList()), backgroundScope, ::recordSignOut)
        runCurrent()
        assertTrue(entered.await(5, java.util.concurrent.TimeUnit.SECONDS))
        val text = "Kite Bank debit NGN10 to Cedar"
        graph.share(text)
        runCurrent()
        release.countDown()
        graph.state.first { it.restored && !it.busy }
        runCurrent()
        assertEquals(text, graph.state.value.original)
    }

    @Test fun busyActionHasVisibleFeedbackAndDoesNotRun() = runTest(dispatcher) {
        val (graph, _) = restored(listOf(entry(0)), Server(listOf(entry(0))))
        val finish = CompletableDeferred<Unit>()
        graph.action("Teaching on this phone") { finish.await() }
        runCurrent()
        var ran = false
        graph.action("Reading on this phone") { ran = true }
        runCurrent()
        assertFalse(ran)
        assertTrue(graph.state.value.busy)
        assertTrue(ShadowToast.getTextOfLatestToast().contains("Reading on this phone was not started"))
        finish.complete(Unit)
        runCurrent()
    }

    @Test fun unrelatedFloodCannotEnterGraphChannelOrResetBalanceContinuity() = runTest(dispatcher) {
        val (graph, _) = restored(listOf(entry(0)), Server(listOf(entry(0))))
        val source = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver")
        graph.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN90 end", "synthetic.sms", source, 1000))
        runCurrent()
        graph.state.first { it.reads == 1 }
        repeat(1000) { graph.onAlert(DeviceAlert("unrelated chat", "com.unrelated.chat", obj("kind" to "app", "package" to "com.unrelated.chat"), 1500)) }
        graph.onAlert(DeviceAlert("Kite Bank fixtureaa transaction debit NGN10 to Cedar account XX12 balance NGN50 end", "synthetic.sms", source, 2000))
        runCurrent()
        graph.state.first { it.reads == 2 }
        assertEquals(listOf("balance-mismatch"), graph.state.value.result?.warnings)
        assertEquals(2, graph.state.value.reads)
    }

    @Test fun unreviewedUnknownRefusesBeforeFirebaseOrVoiceConsent() = runTest(dispatcher) {
        val (graph, _) = restored(emptyList(), Server(emptyList()))
        graph.share("Unseen credit 12.34 to Cedar")
        runCurrent()
        graph.state.first { !it.busy }
        val initialApps = FirebaseApp.getApps(RuntimeEnvironment.getApplication()).size
        for (release in ModelRelease.entries) {
            graph.readUnknown(release)
            runCurrent()
            assertNull(graph.state.value.review)
            assertEquals(initialApps, FirebaseApp.getApps(RuntimeEnvironment.getApplication()).size)
            assertEquals(0, graph.state.value.modelCalls)
            assertNull(graph.state.value.unknownReading)
            assertTrue(graph.state.value.status.contains("unavailable"))
        }
    }

    @Test fun unknownConsentUsesDisplayedShareInsteadOfLastRetainedArrival() = runTest(dispatcher) {
        val (graph, _) = restored(listOf(entry(0)), Server(listOf(entry(0))))
        graph.onAlert(DeviceAlert("Old credit 12.34 to Cedar", "synthetic.sms", obj("kind" to "sms", "originProof" to "receiver", "originatingAddress" to "KITE"), 1000))
        runCurrent()
        graph.state.first { it.reads == 1 }
        val displayed = "Different debit 56.78 from Cedar at Bank"
        graph.share(displayed)
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(displayed, graph.state.value.original)
        val sdk = RecordingNanoSdk()
        graph.readUnknown(ModelRelease.STABLE) { reviewedUnknownService(sdk, { true }) }
        runCurrent()
        val review = graph.state.first { it.review != null }.review!!
        assertEquals(unknownShape(displayed), review.payload)
        assertNotEquals(unknownShape("Old credit 12.34 to Cedar"), review.payload)
        graph.answerVoice(UnknownConsent(review.payload, false, false))
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(0, graph.state.value.modelCalls)
        assertTrue(sdk.events.isEmpty())
    }

    @Test fun markerQuarantinesReadyParentDespiteAnyTrustedAtOverride() = runTest(dispatcher) {
        val entry = entry(0)
        val server = Server(listOf(entry))
        server.documents["templates/${entry.hash}"] = JsonObject(entry.parent + obj("trustedAt" to timestamp))
        server.documents["retired/${entry.hash}"] = obj("retiredAt" to timestamp)
        val (graph, store) = restored(listOf(entry), server)
        sync(graph)
        assertKept(graph, store, emptyList(), listOf(entry))
        assertEquals(entry.hash, graph.state.value.library!!.array("localQuarantine").single().jsonObject.str("hash"))
        assertTrue(server.requests.any { it.first == "retired/${entry.hash}" })
        assertTrue(graph.state.value.status, graph.state.value.status.contains(RuntimeEnvironment.getApplication().getString(R.string.retired_template)))
    }

    @Test fun parentOrMarkerFailureAloneKeepsCacheAndLastSyncTime() = runTest(dispatcher) {
        for (failedPath in listOf("templates", "retired", "both")) {
            for (code in listOf(FirebaseFirestoreException.Code.PERMISSION_DENIED, FirebaseFirestoreException.Code.UNAVAILABLE)) {
                val entry = entry(0)
                val server = Server(listOf(entry)).apply {
                    pageOverride = { emptyList() }
                    fail = { path, _ -> if (path == "$failedPath/${entry.hash}" || failedPath == "both" && path in listOf("templates/${entry.hash}", "retired/${entry.hash}")) FirebaseFirestoreException("no server evidence", code) else null }
                }
                val (graph, store) = restored(listOf(entry), server)
                val before = store.values.toMap()
                val checkedAt = graph.state.value.syncTime
                sync(graph)
                assertKept(graph, store, listOf(entry))
                assertEquals("$failedPath $code", before, store.values)
                assertEquals("$failedPath $code", checkedAt, graph.state.value.syncTime)
                assertTrue(server.requests.any { it.first == "templates/${entry.hash}" })
                assertTrue(server.requests.any { it.first == "retired/${entry.hash}" })
                assertFalse(graph.state.value.status, graph.state.value.status.contains("quarantined"))
            }
        }
    }

    @Test fun cachedAbsenceIsNotServerEvidenceAndDoesNotQuarantine() = runTest(dispatcher) {
        val entry = entry(0)
        val server = Server(listOf(entry)).apply {
            pageOverride = { emptyList() }
            fail = { path, _ -> if (path == "templates/${entry.hash}" || path == "retired/${entry.hash}") java.io.IOException("Server read returned cached data") else null }
        }
        val (graph, store) = restored(listOf(entry), server)
        val before = store.values.toMap()
        val checkedAt = graph.state.value.syncTime
        sync(graph)
        assertKept(graph, store, listOf(entry))
        assertEquals(before, store.values)
        assertEquals(checkedAt, graph.state.value.syncTime)
        assertTrue(server.requests.any { it.first == "retired/${entry.hash}" })
    }

    @Test fun restorationRequiresMarkerAbsenceAndAllOrdinaryChecks() = runTest(dispatcher) {
        val entry = entry(0)
        val server = Server(listOf(entry))
        val markerPath = "retired/${entry.hash}"
        server.documents[markerPath] = obj("retiredAt" to timestamp)
        val (graph, store) = restored(listOf(entry), server)
        sync(graph)
        assertKept(graph, store, emptyList(), listOf(entry))
        val retired = store.values.toMap()
        val checkedAt = graph.state.value.syncTime
        server.documents.remove(markerPath)
        server.fail = { path, _ -> if (path == markerPath) FirebaseFirestoreException("marker probe offline", FirebaseFirestoreException.Code.UNAVAILABLE) else null }
        sync(graph)
        assertKept(graph, store, emptyList(), listOf(entry))
        assertEquals(retired, store.values)
        assertEquals(checkedAt, graph.state.value.syncTime)
        server.fail = { _, _ -> null }
        server.documents["templates/${entry.hash}"] = JsonObject(entry.parent + obj("senderPlans" to obj(), "senderSupport" to obj()))
        sync(graph)
        assertKept(graph, store, emptyList(), listOf(entry))
        server.documents["templates/${entry.hash}"] = entry.parent
        sync(graph)
        assertKept(graph, store, listOf(entry))
        assertEquals(listOf(entry.hash), graph.state.value.library!!.array("templates").map { it.jsonObject.str("hash") })
        assertTrue("Quarantined digest still requires the ordinary helper pairing approval",
            filterLocalPairings(graph.state.value.library!!, JsonArray(listOf(pairing(entry)))).isEmpty())
    }


    @Test fun retirementEvidenceSurvivesOtherHashFailureInEitherOrderForSelectedAndFullSync() = runTest(dispatcher) {
        val entries = (0..1).map(::entry)
        val retired = entries[0]
        val retained = entries[1]
        for (selected in listOf(false, true)) for (reverse in listOf(false, true)) {
            for (missing in listOf(false, true)) for (code in listOf(FirebaseFirestoreException.Code.PERMISSION_DENIED, FirebaseFirestoreException.Code.UNAVAILABLE)) {
                val ordered = if (reverse) entries.reversed() else entries
                val server = Server(entries).apply {
                    pageOverride = { emptyList() }
                    if (missing) documents.remove("templates/${retired.hash}")
                    else documents["retired/${retired.hash}"] = obj("retiredAt" to timestamp)
                    fail = { path, _ -> if (path == "templates/${retained.hash}") FirebaseFirestoreException("unrelated hash failure", code) else null }
                }
                val (graph, store) = restored(ordered, server)
                val checkedAt = graph.state.value.syncTime
                val pairingRows = store.values["pairings"]
                if (selected) {
                    graph.sync(obj("hashes" to ordered.map { it.hash }, "languages" to listOf("en")))
                    runCurrent()
                    graph.state.first { !it.busy }
                } else sync(graph)
                assertKept(graph, store, listOf(retained), ordered)
                assertEquals(checkedAt, graph.state.value.syncTime)
                assertTrue(graph.state.value.status, graph.state.value.status.contains(RuntimeEnvironment.getApplication().getString(R.string.library_refresh_incomplete)))
                assertTrue(graph.state.value.status, graph.state.value.status.contains(RuntimeEnvironment.getApplication().getString(R.string.retired_template)))
                assertEquals(pairingRows, store.values["pairings"])
                val quarantine = graph.state.value.library!!.array("localQuarantine").single().jsonObject
                assertEquals(retired.hash, quarantine.str("hash"))
                assertNotEquals(checkedAt, quarantine.str("checkedAt"))
                assertTrue(server.requests.any { it.first == "retired/${retired.hash}" })
                assertTrue(server.requests.any { it.first == "retired/${retained.hash}" })
            }
        }
    }

    @Test fun failedQueryStillProbesKnownHashesAndKeepsLastCompleteSyncTime() = runTest(dispatcher) {
        val entries = (0..1).map(::entry)
        val server = Server(entries).apply {
            queryFailure = FirebaseFirestoreException("query offline", FirebaseFirestoreException.Code.UNAVAILABLE)
            documents["retired/${entries[0].hash}"] = obj("retiredAt" to timestamp)
        }
        val (graph, store) = restored(entries, server)
        val checkedAt = graph.state.value.syncTime
        sync(graph)
        assertKept(graph, store, entries.drop(1), entries)
        assertEquals(checkedAt, graph.state.value.syncTime)
        assertTrue(server.requests.any { it.first == "retired/${entries[0].hash}" })
        assertTrue(server.requests.any { it.first == "templates/${entries[1].hash}" })
    }

    @Test fun registryFailureStillProbesKnownRetirementsWithoutRestoringOtherHashes() = runTest(dispatcher) {
        for (path in listOf("settings/contracts", "models/fixture-model")) for (mode in listOf("offline", "missing", "invalid")) {
            val entries = (0..1).map(::entry)
            val server = Server(entries).apply {
                documents["retired/${entries[0].hash}"] = obj("retiredAt" to timestamp)
                when (mode) {
                    "offline" -> fail = { requested, _ -> if (requested == path) java.io.IOException("registry offline") else null }
                    "missing" -> documents.remove(path)
                    "invalid" -> documents[path] = obj()
                }
            }
            val (graph, store) = restored(entries, server)
            val checkedAt = graph.state.value.syncTime
            sync(graph)
            assertKept(graph, store, entries.drop(1), entries)
            assertEquals(checkedAt, graph.state.value.syncTime)
        }
    }


    @Test fun invalidPageCursorStillProbesKnownRetirementsWithoutInstallingMaterial() = runTest(dispatcher) {
        val entries = (0..1).map(::entry)
        val server = Server(entries).apply {
            pageOverride = { entries.sortedByDescending { it.hash }.map { it.hash to { it.parent } } }
            documents["retired/${entries[0].hash}"] = obj("retiredAt" to timestamp)
        }
        val (graph, store) = restored(entries, server)
        val checkedAt = graph.state.value.syncTime
        sync(graph)
        assertKept(graph, store, entries.drop(1), entries)
        assertEquals(checkedAt, graph.state.value.syncTime)
        assertTrue(server.requests.any { it.first == "retired/${entries[0].hash}" })
    }


    @Test fun pageCapStillProbesKnownRetirementsAndRetainsOtherCachedHashes() = runTest(dispatcher) {
        val entries = (0..1).map(::entry)
        var pages = 0
        val server = Server(entries).apply {
            pageOverride = {
                val start = pages++ * 50
                (start until start + 50).map { index -> "%064X".format(index) to { throw UnsupportedOperationException("invalid synthetic parent") } }
            }
            documents["retired/${entries[0].hash}"] = obj("retiredAt" to timestamp)
        }
        val (graph, store) = restored(entries, server)
        val checkedAt = graph.state.value.syncTime
        sync(graph)
        assertKept(graph, store, entries.drop(1), entries)
        assertEquals(checkedAt, graph.state.value.syncTime)
        assertEquals(100, pages)
        assertTrue(graph.state.value.library!!.obj("localSkipCounts").isEmpty())
        assertTrue(server.requests.any { it.first == "retired/${entries[0].hash}" })
    }

}
