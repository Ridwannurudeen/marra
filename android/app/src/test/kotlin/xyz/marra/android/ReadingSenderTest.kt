package xyz.marra.android

import android.app.Application
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.*
import kotlinx.serialization.json.JsonObject
import marra.*
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import xyz.marra.android.data.*
import xyz.marra.ai.ReadingError
import xyz.marra.ai.ReadingInput
import xyz.marra.ai.ReadingResult
import xyz.marra.ai.InferenceOrigin
import xyz.marra.device.*
import xyz.marra.protocol.*
import xyz.marra.android.ReadingLaneFixture as F

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = Application::class)
class ReadingSenderTest {
    private val dispatcher = StandardTestDispatcher()
    @Before fun setup() { Dispatchers.setMain(dispatcher) }
    @After fun reset() { Dispatchers.resetMain() }

    private class Server : ReadingProtocol {
        var member = F.memberA
        var fetched = 0
        val votes = mutableListOf<JsonObject>()
        val writes = mutableListOf<String>()
        var blind: JsonObject? = null
        val proposers = mutableSetOf<String>()
        var proposalTags = listOf("A".repeat(64))
        var targetFailure: Exception? = null
        override suspend fun readingMember() = member
        override suspend fun loadReadingTarget(hash: String, approve: ApproveOutbound): ReadingTarget {
            targetFailure?.let { throw it }
            return F.target(member, blind, member in proposers)
        }
        override suspend fun listProposalTags(hash: String, cursor: String?, approve: ApproveOutbound) =
            ReadingPage(proposalTags.map { it to obj("createdAt" to F.timestamp) }, null)
        override suspend fun listConfirmedReadings(hash: String, cursor: String?, approve: ApproveOutbound) = ReadingPage(listOf(F.digest to F.record), null)
        override suspend fun getConfirmedReading(hash: String, digest: String, approve: ApproveOutbound): JsonObject {
            assertEquals(F.hash, hash)
            assertEquals(F.digest, digest)
            fetched++
            return F.record
        }
        override suspend fun castSenderVote(hash: String, key: String, plan: JsonObject, approve: ApproveOutbound): List<Operation> {
            assertEquals("sms-id:KOPA", key)
            val event = OutboundReview("write", "sender", member, emptyList(), plan.toString(), utf8(plan.toString()).size)
            if (!approve(event)) throw OutboundActionDeclined()
            votes += plan
            return emptyList()
        }
        private suspend fun contribute(purpose: String, reading: JsonObject, approve: ApproveOutbound): List<Operation> {
            val expectedMember = member
            if (!approve(OutboundReview("write", purpose, member, emptyList(), reading.toString(), utf8(reading.toString()).size)))
                throw OutboundActionDeclined()
            if (member != expectedMember) throw OutboundAccountChanged()
            writes += purpose
            if (purpose == "reading-propose") proposers += member
            if (purpose == "reading-blind") blind = obj("digest" to F.digest, "accountTag" to "B".repeat(64), "createdAt" to F.timestamp)
            return emptyList()
        }
        override suspend fun proposeReading(hash: String, reading: JsonObject, approve: ApproveOutbound) = contribute("reading-propose", reading, approve)
        override suspend fun blindReading(hash: String, reading: JsonObject, approve: ApproveOutbound) = contribute("reading-blind", reading, approve)
        override suspend fun revealReading(hash: String, proposerTag: String, reading: JsonObject, approve: ApproveOutbound) = contribute("reading-confirm", reading, approve)
    }

    private suspend fun TestScope.observed(server: Server, text: String = F.text,
        generator: (suspend (ReadingInput) -> ReadingResult)? = null, source: JsonObject = F.source,
        library: JsonObject? = null): AppGraph {
        val store = object : DeviceStateStore {
            private val values = mutableMapOf<String, String>().apply { if (library != null) put("library", library.toString()) }
            override fun read(name: String) = values[name]
            override fun write(name: String, value: String) { values[name] = value }
            override fun reset() { values.clear() }
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, scope = backgroundScope, readingProtocol = server, generateReading = generator)
        runCurrent()
        graph.state.first { it.restored && !it.busy }
        graph.onAlert(DeviceAlert(text, "", source, 1800000000000L, classifyIntake(text)), graph.notificationPackages.intake)
        runCurrent()
        graph.state.first { it.observedSource != null }
        return graph
    }

    private suspend fun TestScope.load(graph: AppGraph) {
        graph.loadReading(F.hash)
        runCurrent()
        graph.state.first { !it.busy }
        assertNotNull(graph.state.value.readingTarget)
    }

    private suspend fun TestScope.approve(graph: AppGraph) {
        runCurrent()
        graph.state.first { it.review != null || !it.busy }
        assertNotNull(graph.state.value.status, graph.state.value.review)
        graph.answerReview(true)
        runCurrent()
        graph.state.first { !it.busy }
    }

    private fun generated() = ReadingResult(F.payload, F.digest, InferenceOrigin.ON_DEVICE, "nano-fixture-a", "public prompt", "model")

    @Test fun senderBallotFetchesConfirmedReadingBeforeLibraryInstallationAndWaitsForReview() = runTest(dispatcher) {
        val server = Server()
        val graph = observed(server)
        try {
            assertNull(graph.state.value.library)
            graph.bindObserved(F.hash, F.digest, "Kopa Bank")
            runCurrent()
            graph.state.first { it.review != null }
            assertEquals(1, server.fetched)
            assertTrue(server.votes.isEmpty())
            assertEquals("What leaves this phone", graph.state.value.review?.title)
            graph.answerReview(true)
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(listOf(F.plan), server.votes)
            assertEquals("Sender ballot accepted", graph.state.value.status)
        } finally { graph.speech.close() }
    }

    @Test fun serverFetchedReadingForALocalSourceRequiresInstallationBeforePairing() = runTest(dispatcher) {
        val server = Server()
        val source = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver")
        val graph = observed(server, source = source)
        try {
            assertEquals("local", identifySource(source).str("status"))
            load(graph)
            graph.loadConfirmedReadings()
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(listOf(F.record), graph.state.value.confirmedReadings)
            assertNull(graph.state.value.library)
            graph.bindObserved(F.hash, F.digest, "Kopa Bank")
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals("Install this template before pairing this sender on this phone.", graph.state.value.status)
            assertNull(graph.state.value.review)
            assertNull(graph.state.value.library)
            assertEquals(0, server.fetched)
            assertTrue(server.votes.isEmpty())
            assertTrue(server.writes.isEmpty())
        } finally { graph.speech.close() }
    }

    @Test fun localPairingRefusesAHashOrReadingMissingFromTheInstalledLibrary() = runTest(dispatcher) {
        val library = LibraryDownload(read = { path, _ -> when (path) {
            "settings/contracts" -> F.contracts
            "models/${F.modelKey}" -> F.model
            "templates/${F.hash}" -> F.parent(2)
            "retired/${F.hash}" -> null
            "readings/${F.hash}/confirmed/${F.digest}" -> F.record
            else -> error("Unexpected fixture read: $path")
        } }, page = { emptyList() }).load(listOf(F.hash), listOf("en"), emptySet()).snapshot
        val source = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver")
        for ((hash, digest) in listOf("D".repeat(64) to F.digest, F.hash to "D".repeat(64))) {
            val server = Server()
            val graph = observed(server, source = source, library = library)
            try {
                assertFalse(graph.state.value.restoreFailed)
                graph.bindObserved(hash, digest, "Kopa Bank")
                runCurrent()
                graph.state.first { !it.busy }
                val missing = if (hash == F.hash) "confirmed reading" else "template"
                assertEquals("Install this $missing before pairing this sender on this phone.", graph.state.value.status)
                assertNull(graph.state.value.review)
                assertEquals(library, graph.state.value.library)
                assertEquals(0, server.fetched)
                assertTrue(server.votes.isEmpty())
                assertTrue(server.writes.isEmpty())
            } finally { graph.speech.close() }
        }
    }

    @Test fun decliningSenderReviewLeavesTheBallotUnwritten() = runTest(dispatcher) {
        val server = Server()
        val graph = observed(server)
        try {
            graph.bindObserved(F.hash, F.digest, "Kopa Bank")
            runCurrent()
            graph.state.first { it.review != null }
            graph.answerReview(false)
            runCurrent()
            graph.state.first { !it.busy }
            assertTrue(server.votes.isEmpty())
        } finally { graph.speech.close() }
    }

    @Test fun senderBallotStillRefusesWhenAnObservedAlertFailsTheLockedTemplateScan() = runTest(dispatcher) {
        val server = Server()
        val graph = observed(server, "Kopa Bank transaction credit NGN1200 to Vezqari balance NGN9000 end")
        try {
            graph.bindObserved(F.hash, F.digest, "Kopa Bank")
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(1, server.fetched)
            assertNull(graph.state.value.review)
            assertTrue(server.votes.isEmpty())
            assertNotEquals("Sender ballot accepted", graph.state.value.status)
        } finally { graph.speech.close() }
    }

    @Test fun proposalAndBlindRevealEachWaitForReviewAndRevealReusesTheSameGeneratedReading() = runTest(dispatcher) {
        val server = Server()
        var generations = 0
        val graph = observed(server, generator = { input ->
            assertEquals(F.typing, input.typing)
            assertFalse(input.skeleton.contains("1200"))
            generations++
            generated()
        })
        try {
            load(graph)
            graph.proposeReading()
            runCurrent()
            assertTrue(server.writes.isEmpty())
            approve(graph)
            assertEquals(listOf("reading-propose"), server.writes)
            assertTrue(graph.state.value.readingProposed)
            graph.confirmReadingBlind()
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(1, generations)
            assertEquals("Use a different Google account to confirm this proposal.", graph.state.value.status)
            server.member = F.memberB
            load(graph)
            assertFalse(graph.state.value.readingProposed)
            graph.confirmReadingBlind()
            approve(graph)
            assertEquals(F.digest, graph.state.value.pendingBlind?.digest)
            assertEquals(2, generations)
            graph.revealReading("A".repeat(64))
            runCurrent()
            assertEquals(listOf("reading-propose", "reading-blind"), server.writes)
            approve(graph)
            assertEquals(listOf("reading-propose", "reading-blind", "reading-confirm"), server.writes)
            assertEquals(2, generations)
            assertNull(graph.state.value.pendingBlind)
            assertEquals(listOf(F.record), graph.state.value.confirmedReadings)
        } finally { graph.speech.close() }
    }

    @Test fun aFreshSessionMismatchShowsItsRefusalAndNeverStartsAChargedWrite() = runTest(dispatcher) {
        val server = Server()
        var attempts = 0
        val graph = observed(server, generator = { attempts++; throw ReadingError(ReadingError.Reason.DIGEST_MISMATCH) })
        try {
            load(graph)
            graph.proposeReading()
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(1, attempts)
            assertTrue(graph.state.value.status.contains("different digests"))
            assertTrue(server.writes.isEmpty())
            assertNull(graph.state.value.review)
        } finally { graph.speech.close() }
    }

    @Test fun accountChangeDuringGenerationCannotCommitThePreviousAccountsReading() = runTest(dispatcher) {
        val server = Server()
        val graph = observed(server, generator = { server.member = F.memberB; generated() })
        try {
            load(graph)
            graph.proposeReading()
            runCurrent()
            graph.state.first { !it.busy }
            assertTrue(server.writes.isEmpty())
            assertNull(graph.state.value.review)
        } finally { graph.speech.close() }
    }

    @Test fun anExistingBlindDigestCanBeRecoveredButNeverReplaced() = runTest(dispatcher) {
        for (digest in listOf(F.digest, "D".repeat(64))) {
            val server = Server().apply { blind = obj("digest" to digest, "accountTag" to "B".repeat(64), "createdAt" to F.timestamp) }
            val graph = observed(server, generator = { generated() })
            try {
                load(graph)
                graph.confirmReadingBlind()
                runCurrent()
                graph.state.first { !it.busy }
                assertTrue(server.writes.isEmpty())
                assertNull(graph.state.value.review)
                if (digest == F.digest) assertEquals(F.digest, graph.state.value.pendingBlind?.digest)
                else {
                    assertNull(graph.state.value.pendingBlind)
                    assertTrue(graph.state.value.status.contains("already committed a different blind digest"))
                }
            } finally { graph.speech.close() }
        }
    }

    @Test fun aRestartedProposerCannotSpendABlindCommitmentForItsOwnProposal() = runTest(dispatcher) {
        val server = Server().apply { proposers += member }
        var generations = 0
        val graph = observed(server, generator = { generations++; generated() })
        try {
            load(graph)
            assertTrue(graph.state.value.readingTarget!!.hasOwnProposal)
            graph.confirmReadingBlind()
            runCurrent()
            assertEquals(0, generations)
            graph.state.first { !it.busy }
            assertTrue(server.writes.isEmpty())
            assertEquals("Use a different Google account to confirm this proposal.", graph.state.value.status)
        } finally { graph.speech.close() }
    }

    @Test fun aReloadedBlindConfirmerCannotProposeAndCanStillRecoverAndRevealItsCommitment() = runTest(dispatcher) {
        val server = Server().apply { member = F.memberB }
        var generations = 0
        val graph = observed(server, generator = { generations++; generated() })
        try {
            load(graph)
            graph.confirmReadingBlind()
            approve(graph)
            assertEquals(1, generations)
            assertEquals(listOf("reading-blind"), server.writes)
            load(graph)
            assertNull(graph.state.value.pendingBlind)
            assertNotNull(graph.state.value.readingTarget!!.blind)
            graph.proposeReading()
            runCurrent()
            assertEquals(1, generations)
            assertNull(graph.state.value.review)
            graph.state.first { !it.busy }
            assertEquals("This account already committed a blind reading. Confirm it again to recover and reveal it.", graph.state.value.status)
            assertEquals(listOf("reading-blind"), server.writes)
            graph.confirmReadingBlind()
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(2, generations)
            assertEquals(F.digest, graph.state.value.pendingBlind?.digest)
            assertNull(graph.state.value.review)
            assertEquals(listOf("reading-blind"), server.writes)
            graph.revealReading("A".repeat(64))
            approve(graph)
            assertEquals(2, generations)
            assertEquals(listOf("reading-blind", "reading-confirm"), server.writes)
            assertNull(graph.state.value.pendingBlind)
        } finally { graph.speech.close() }
    }

    @Test fun aReloadedProposerCannotGenerateOrReviewAnotherProposal() = runTest(dispatcher) {
        val server = Server().apply { proposers += member }
        var generations = 0
        val graph = observed(server, generator = { generations++; generated() })
        try {
            load(graph)
            assertTrue(graph.state.value.readingTarget!!.hasOwnProposal)
            graph.proposeReading()
            runCurrent()
            assertEquals(0, generations)
            assertNull(graph.state.value.review)
            graph.state.first { !it.busy }
            assertEquals("This account already proposed a reading. Use a different Google account to confirm it.", graph.state.value.status)
            assertTrue(server.writes.isEmpty())
        } finally { graph.speech.close() }
    }

    @Test fun proposalTagRefreshExcludesTheAccountsOwnBlindTag() = runTest(dispatcher) {
        val server = Server().apply {
            blind = obj("digest" to F.digest, "accountTag" to "B".repeat(64), "createdAt" to F.timestamp)
            proposalTags = listOf("A".repeat(64), "B".repeat(64))
        }
        var generations = 0
        val graph = observed(server, generator = { generations++; generated() })
        try {
            load(graph)
            graph.confirmReadingBlind()
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(listOf("A".repeat(64)), graph.state.value.proposalTags)
            graph.refreshProposalTags()
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals(listOf("A".repeat(64)), graph.state.value.proposalTags)
            assertEquals(1, generations)
            assertEquals(F.digest, graph.state.value.pendingBlind?.digest)
            assertNull(graph.state.value.review)
            assertTrue(server.writes.isEmpty())
        } finally { graph.speech.close() }
    }

    @Test fun ownBlindTagRevealIsRefusedBeforeReviewEvenForADirectCall() = runTest(dispatcher) {
        val server = Server().apply {
            blind = obj("digest" to F.digest, "accountTag" to "B".repeat(64), "createdAt" to F.timestamp)
            proposalTags = listOf("A".repeat(64), "B".repeat(64))
        }
        var generations = 0
        val graph = observed(server, generator = { generations++; generated() })
        try {
            load(graph)
            graph.confirmReadingBlind()
            runCurrent()
            graph.state.first { !it.busy }
            graph.revealReading("B".repeat(64))
            runCurrent()
            assertNull(graph.state.value.review)
            graph.state.first { !it.busy }
            assertEquals("Use a different Google account to confirm this proposal.", graph.state.value.status)
            assertEquals(1, generations)
            assertEquals(F.digest, graph.state.value.pendingBlind?.digest)
            assertTrue(server.writes.isEmpty())
        } finally { graph.speech.close() }
    }

    @Test fun revealRechecksOwnProposalAndBlindTagFromTheRefreshedServerTarget() = runTest(dispatcher) {
        for (ownProposal in listOf(true, false)) {
            val server = Server().apply {
                blind = obj("digest" to F.digest, "accountTag" to "B".repeat(64), "createdAt" to F.timestamp)
            }
            var generations = 0
            val graph = observed(server, generator = { generations++; generated() })
            try {
                load(graph)
                graph.confirmReadingBlind()
                runCurrent()
                graph.state.first { !it.busy }
                if (ownProposal) server.proposers += server.member
                else server.blind = obj("digest" to F.digest, "accountTag" to "A".repeat(64), "createdAt" to F.timestamp)
                graph.revealReading("A".repeat(64))
                runCurrent()
                assertNull(graph.state.value.review)
                graph.state.first { !it.busy }
                assertEquals("Use a different Google account to confirm this proposal.", graph.state.value.status)
                assertEquals(1, generations)
                assertEquals(F.digest, graph.state.value.pendingBlind?.digest)
                assertTrue(server.writes.isEmpty())
            } finally { graph.speech.close() }
        }
    }

    @Test fun inactiveTeacherLoadingShowsTheClearMembershipRefusalWithoutGenerationOrReview() = runTest(dispatcher) {
        val server = Server().apply { targetFailure = ActiveReadingTeacherRequired() }
        var generations = 0
        val graph = observed(server, generator = { generations++; generated() })
        try {
            graph.loadReading(F.hash)
            runCurrent()
            graph.state.first { !it.busy }
            assertEquals("Active teacher required", graph.state.value.status)
            assertNull(graph.state.value.readingTarget)
            assertNull(graph.state.value.pendingBlind)
            assertNull(graph.state.value.review)
            assertEquals(0, generations)
            assertTrue(server.writes.isEmpty())
        } finally { graph.speech.close() }
    }

    @Test fun aPublicSenderIdBindingKeepsThePlainBankNameInTheReadResult() = runTest(dispatcher) {
        val library = LibraryDownload(read = { path, _ -> when (path) {
            "settings/contracts" -> F.contracts
            "models/${F.modelKey}" -> F.model
            "templates/${F.hash}" -> F.parent(2)
            "retired/${F.hash}" -> null
            "readings/${F.hash}/confirmed/${F.digest}" -> F.record
            else -> error("Unexpected fixture read: $path")
        } }, page = { emptyList() }).load(listOf(F.hash), listOf("en"), emptySet()).snapshot
        val server = Server()
        val graph = observed(server, library = library)
        try {
            assertEquals("matched", graph.state.value.result?.status)
            assertEquals("Kopa Bank", graph.state.value.result?.sender)
        } finally { graph.speech.close() }
    }
}
