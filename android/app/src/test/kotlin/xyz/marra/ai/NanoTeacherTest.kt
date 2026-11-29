package xyz.marra.ai

import com.google.mlkit.genai.common.GenAiException
import java.time.Duration
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withTimeout
import marra.obj
import org.junit.Assert.*
import org.junit.Test

internal class RecordingNanoSdk : NanoSdk {
    var status = ModelAvailability.AVAILABLE
    val events = mutableListOf<String>()
    val prompts = mutableListOf<String>()
    val modes = mutableListOf<AiMode>()
    val releases = mutableListOf<ModelRelease>()
    val readingSchemas = mutableListOf<ReadingSchema?>()
    var discarded = 0
    var generated = 0
    var statusAction: suspend () -> ModelAvailability = { status }
    var generateAction: suspend (AiTask, String, Int) -> AiResponse = { _, _, _ -> AiResponse(obj(), InferenceOrigin.ON_DEVICE, "synthetic-model") }
    override suspend fun availability(release: ModelRelease): ModelAvailability {
        events += "status"
        releases += release
        return statusAction()
    }
    override suspend fun download(release: ModelRelease, progress: (Long) -> Unit) {
        events += "download"
        progress(12)
    }
    override fun session(mode: AiMode, release: ModelRelease): NanoSession {
        events += "factory"
        modes += mode
        releases += release
        val id = modes.size
        return object : NanoSession {
            override suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema?): AiResponse {
                events += "generate"
                generated++
                prompts += prompt
                readingSchemas += readingSchema
                return generateAction(task, prompt, id)
            }
            override fun discard() { discarded++; events += "discard" }
        }
    }
}

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class NanoTeacherTest {
    @Test fun unavailableStatesCreateNoModelAndSendNothing() = runTest {
        for (status in listOf(ModelAvailability.UNAVAILABLE, ModelAvailability.DOWNLOADABLE, ModelAvailability.DOWNLOADING)) {
            val sdk = RecordingNanoSdk().apply { this.status = status }
            val evidence = mutableListOf<InferenceEvidence>()
            val error = runCatching { NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.EXTRACTION, "private canary") }.exceptionOrNull()
            assertEquals(TeacherError.Reason.UNAVAILABLE, (error as TeacherError).reason)
            assertEquals(listOf("status"), sdk.events)
            assertTrue(sdk.prompts.isEmpty())
            assertEquals(0, evidence.sumOf { it.sdkCalls })
        }
    }

    @Test fun availabilityPrecedesFactoryAndOnlyDeviceIsRequested() = runTest {
        val sdk = RecordingNanoSdk()
        NanoTeacher(sdk, { true }).complete(AiTask.CATEGORY, "synthetic")
        assertEquals(listOf("status", "factory", "generate", "discard"), sdk.events)
        assertEquals(listOf(AiMode.ONLY_ON_DEVICE), sdk.modes)
        assertEquals(1, sdk.discarded)
    }

    @Test fun cloudAndMissingSdkSourcesAreDiscardedWithoutRetry() = runTest {
        for (source in listOf(InferenceOrigin.IN_CLOUD, InferenceOrigin.UNKNOWN)) {
            val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> AiResponse(obj(), source, "synthetic") } }
            val evidence = mutableListOf<InferenceEvidence>()
            val error = runCatching { NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.TYPING, "synthetic") }.exceptionOrNull()
            assertEquals(TeacherError.Reason.SOURCE, (error as TeacherError).reason)
            assertEquals(1, sdk.generated)
            assertEquals("discarded", evidence.single().outcome)
        }
    }

    @Test fun timeoutRetriesExactlyOnceOnFreshSession() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, id ->
                if (id == 1) delay(60_001)
                AiResponse(obj("accepted" to true), InferenceOrigin.ON_DEVICE, "synthetic")
            }
        }
        val evidence = mutableListOf<InferenceEvidence>()
        val result = NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.TYPING, "synthetic")
        assertEquals(60_000L, testScheduler.currentTime)
        assertEquals(InferenceOrigin.ON_DEVICE, result.origin)
        assertEquals(2, sdk.modes.size)
        assertEquals(2, sdk.discarded)
        assertEquals(listOf("timeout", "accepted"), evidence.map { it.outcome })
        assertEquals(2, evidence.sumOf { it.sdkCalls })
        assertEquals(listOf(0, 1), evidence.map { it.retries })
    }

    @Test fun secondTimeoutEndsAfterTwoAttempts() = runTest {
        val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> delay(60_001); error("unreachable") } }
        val error = runCatching { NanoTeacher(sdk, { true }).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
        assertEquals(TeacherError.Reason.TIMEOUT, (error as TeacherError).reason)
        assertEquals(120_000L, testScheduler.currentTime)
        assertEquals(2, sdk.generated)
        assertEquals(2, sdk.discarded)
    }

    @Test fun timeoutWrappedBySdkStillRetries() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, id ->
                if (id == 1) try { awaitCancellation() } catch (error: CancellationException) { throw IllegalStateException("wrapped cancellation") }
                AiResponse(obj(), InferenceOrigin.ON_DEVICE, "synthetic")
            }
        }
        NanoTeacher(sdk, { true }).complete(AiTask.EXTRACTION, "synthetic")
        assertEquals(2, sdk.generated)
        assertEquals(60_000L, testScheduler.currentTime)
    }

    @Test fun timeoutIncludesAvailabilityWithoutCreatingUnavailableSession() = runTest {
        val sdk = RecordingNanoSdk().apply { statusAction = { delay(60_001); ModelAvailability.AVAILABLE } }
        val error = runCatching { NanoTeacher(sdk, { true }).complete(AiTask.CATEGORY, "synthetic") }.exceptionOrNull()
        assertEquals(TeacherError.Reason.TIMEOUT, (error as TeacherError).reason)
        assertEquals(120_000L, testScheduler.currentTime)
        assertTrue(sdk.modes.isEmpty())
    }

    @Test fun ordinarySdkErrorsAreNotRetried() = runTest {
        val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> throw IllegalStateException("synthetic failure") } }
        val error = runCatching { NanoTeacher(sdk, { true }).complete(AiTask.CATEGORY, "synthetic") }.exceptionOrNull()
        assertTrue(error is IllegalStateException)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
    }

    @Test fun wrappedBusyRetriesOnceAfterSdkCooldownOnFreshDeviceSession() = runTest {
        val busy = GenAiException(IllegalStateException("synthetic-busy"), GenAiException.ErrorCode.BUSY, Duration.ofMillis(1700))
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, id ->
                if (id == 1) throw IllegalStateException("synthetic-wrapper", busy)
                AiResponse(obj(), InferenceOrigin.ON_DEVICE, "synthetic")
            }
        }
        val evidence = mutableListOf<InferenceEvidence>()
        NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.EXTRACTION, "synthetic")
        assertEquals(1700L, testScheduler.currentTime)
        assertEquals(listOf(AiMode.ONLY_ON_DEVICE, AiMode.ONLY_ON_DEVICE), sdk.modes)
        assertEquals(listOf("status", "factory", "generate", "discard", "status", "factory", "generate", "discard"), sdk.events)
        assertEquals(listOf("error", "accepted"), evidence.map { it.outcome })
        assertEquals(2, evidence.sumOf { it.sdkCalls })
        assertEquals(listOf(0, 1), evidence.map { it.retries })
    }

    @Test fun wrappedResponseProcessingFailureGetsOneFreshOnDeviceGeneration() = runTest {
        val failure = GenAiException(IllegalStateException("synthetic response"), GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)
        val tasks = mutableListOf<AiTask>()
        val sessions = mutableListOf<Int>()
        val sdk = RecordingNanoSdk().apply {
            generateAction = { task, _, session ->
                tasks += task
                sessions += session
                if (session == 1) throw IllegalStateException("synthetic wrapper", failure)
                AiResponse(obj("accepted" to true), InferenceOrigin.ON_DEVICE, "synthetic success")
            }
        }
        val evidence = mutableListOf<InferenceEvidence>()
        val result = NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.EXTRACTION, "same synthetic prompt", ModelRelease.PREVIEW)
        assertEquals("synthetic success", result.modelVersion)
        assertEquals(0L, testScheduler.currentTime)
        assertEquals(listOf(1, 2), sessions)
        assertEquals(List(2) { AiTask.EXTRACTION }, tasks)
        assertEquals(List(2) { "same synthetic prompt" }, sdk.prompts)
        assertEquals(List(2) { AiMode.ONLY_ON_DEVICE }, sdk.modes)
        assertEquals(List(4) { ModelRelease.PREVIEW }, sdk.releases)
        assertEquals(listOf(null, null), sdk.readingSchemas)
        assertEquals(listOf("status", "factory", "generate", "discard", "status", "factory", "generate", "discard"), sdk.events)
        assertEquals(listOf("error", "accepted"), evidence.map { it.outcome })
        assertEquals(listOf(1, 1), evidence.map { it.sdkCalls })
        assertEquals(listOf(0, 1), evidence.map { it.retries })
    }

    @Test fun responseProcessingBusyAndTimeoutShareTheSameSecondDispatch() = runTest {
        val processing = GenAiException(IllegalStateException("response"), GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)
        val busy = GenAiException(IllegalStateException("busy"), GenAiException.ErrorCode.BUSY)
        for ((first, second) in listOf(processing to processing, processing to busy, busy to processing, processing to null, null to processing)) {
            val sdk = RecordingNanoSdk().apply {
                generateAction = { _, _, session ->
                    val failure = if (session == 1) first else second
                    if (failure != null) throw failure
                    awaitCancellation()
                }
            }
            val evidence = mutableListOf<InferenceEvidence>()
            val error = runCatching { NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.CATEGORY, "synthetic") }.exceptionOrNull()
            if (second == null) assertEquals(TeacherError.Reason.TIMEOUT, (error as TeacherError).reason) else assertSame(second, error)
            assertEquals(2, sdk.generated)
            assertEquals(2, sdk.discarded)
            assertEquals(listOf(1, 1), evidence.map { it.sdkCalls })
            assertEquals(listOf(0, 1), evidence.map { it.retries })
        }
    }

    @Test fun outerPolicyOrGenerationFailureCannotBorrowARetryableInnerCode() = runTest {
        for (code in listOf(GenAiException.ErrorCode.REQUEST_PROCESSING_ERROR, GenAiException.ErrorCode.RESPONSE_GENERATION_ERROR,
            GenAiException.ErrorCode.BACKGROUND_USE_BLOCKED)) {
            for (nested in listOf(GenAiException.ErrorCode.BUSY, GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)) {
                val failure = GenAiException(GenAiException(IllegalStateException("inner"), nested), code)
                val wrapper = IllegalStateException("outer", failure)
                val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> throw wrapper } }
                val error = runCatching { NanoTeacher(sdk, { true }).complete(AiTask.TYPING, "synthetic") }.exceptionOrNull()
                assertEquals(1, sdk.generated)
                assertEquals(1, sdk.discarded)
                assertTrue(error is IllegalStateException && error.message == wrapper.message)
                assertTrue(generateSequence(error) { it.cause }.any { it === wrapper })
                assertSame(failure, generateSequence(error) { it.cause }.filterIsInstance<GenAiException>().first())
            }
        }
    }

    @Test fun responseProcessingFailurePreservesTheSingleReadingDispatch() = runTest {
        val failure = GenAiException(IllegalStateException("reading"), GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)
        val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> throw failure } }
        val evidence = mutableListOf<InferenceEvidence>()
        val error = runCatching { NanoTeacher(sdk, { true }, evidence::add).completeFresh(AiTask.READING, "synthetic", ReadingSchema.FEE) }.exceptionOrNull()
        assertSame(failure, error)
        assertEquals(listOf(ReadingSchema.FEE), sdk.readingSchemas)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
        assertEquals(1, evidence.single().sdkCalls)
        assertEquals(0, evidence.single().retries)
    }

    @Test fun firstActualGenerationAfterAnAvailabilityTimeoutIsNotCountedAsARetry() = runTest {
        var availabilityCalls = 0
        val sdk = RecordingNanoSdk().apply {
            statusAction = {
                if (++availabilityCalls == 1) awaitCancellation()
                ModelAvailability.AVAILABLE
            }
        }
        val evidence = mutableListOf<InferenceEvidence>()
        NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.TYPING, "synthetic")
        assertEquals(listOf("timeout", "accepted"), evidence.map { it.outcome })
        assertEquals(listOf(0, 1), evidence.map { it.sdkCalls })
        assertEquals(listOf(0, 0), evidence.map { it.retries })
        assertEquals(1, sdk.discarded)
    }

    @Test fun foregroundOrAvailabilityLossBeforeSecondGenerateHasNoRetryToCount() = runTest {
        for (reason in listOf(TeacherError.Reason.BACKGROUND, TeacherError.Reason.UNAVAILABLE)) {
            var foreground = true
            val sdk = RecordingNanoSdk().apply {
                generateAction = { _, _, _ ->
                    if (reason == TeacherError.Reason.BACKGROUND) foreground = false else status = ModelAvailability.UNAVAILABLE
                    throw GenAiException(IllegalStateException("synthetic"), GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)
                }
            }
            val evidence = mutableListOf<InferenceEvidence>()
            val error = runCatching { NanoTeacher(sdk, { foreground }, evidence::add).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
            assertEquals(reason, (error as TeacherError).reason)
            assertEquals(listOf(1, 0), evidence.map { it.sdkCalls })
            assertEquals(listOf(0, 0), evidence.map { it.retries })
            assertEquals(1, sdk.generated)
            assertEquals(1, sdk.discarded)
        }
    }

    @Test fun cancelledResponseProcessingFailureCannotOpenAnotherSession() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ ->
                currentCoroutineContext().cancel(CancellationException("synthetic cancellation"))
                throw GenAiException(IllegalStateException("synthetic"), GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)
            }
        }
        val evidence = mutableListOf<InferenceEvidence>()
        val job = async { NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.TYPING, "synthetic") }
        assertTrue(runCatching { job.await() }.exceptionOrNull() is CancellationException)
        assertEquals(listOf("cancelled"), evidence.map { it.outcome })
        assertEquals(listOf(0), evidence.map { it.retries })
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
    }

    @Test fun aFreshSessionThatLosesForegroundBeforeGenerationIsDiscardedWithoutDispatch() = runTest {
        var foreground = true
        val calls = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> throw GenAiException(IllegalStateException("synthetic"), GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR) }
        }
        val sdk = object : NanoSdk by calls {
            override fun session(mode: AiMode, release: ModelRelease): NanoSession {
                val session = calls.session(mode, release)
                if (calls.modes.size == 2) foreground = false
                return session
            }
        }
        val evidence = mutableListOf<InferenceEvidence>()
        val error = runCatching { NanoTeacher(sdk, { foreground }, evidence::add).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
        assertEquals(1, calls.generated)
        assertEquals(2, calls.discarded)
        assertEquals(TeacherError.Reason.BACKGROUND, (error as TeacherError).reason)
        assertEquals(listOf(1, 0), evidence.map { it.sdkCalls })
        assertEquals(listOf(0, 0), evidence.map { it.retries })
    }

    @Test fun sdkCodesOutsideGenerateAndTeacherRefusalsCannotRestartTeaching() = runTest {
        val failure = GenAiException(IllegalStateException("synthetic"), GenAiException.ErrorCode.BUSY)
        for (stage in listOf("availability", "factory", "source", "evidence")) {
            val calls = RecordingNanoSdk().apply {
                if (stage == "availability") statusAction = { throw failure }
                if (stage == "source") generateAction = { _, _, _ -> throw TeacherError(TeacherError.Reason.SOURCE, cause = failure) }
            }
            val sdk = object : NanoSdk by calls {
                override fun session(mode: AiMode, release: ModelRelease): NanoSession {
                    if (stage == "factory") throw failure
                    return calls.session(mode, release)
                }
            }
            val teacher = NanoTeacher(sdk, { true }) {
                if (stage == "evidence" && it.outcome == "accepted") throw failure
            }
            val error = runCatching { teacher.complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
            if (stage == "source") assertEquals(TeacherError.Reason.SOURCE, (error as TeacherError).reason) else assertSame(failure, error)
            assertEquals(1, calls.events.count { it == "status" })
            assertEquals(if (stage in listOf("source", "evidence")) 1 else 0, calls.generated)
        }
    }

    @Test fun busyAndTimeoutShareOneRetryBudget() = runTest {
        for (firstBusy in listOf(true, false)) {
            val busy = GenAiException(IllegalStateException("synthetic-busy"), GenAiException.ErrorCode.BUSY)
            val sdk = RecordingNanoSdk().apply {
                generateAction = { _, _, id ->
                    if ((id == 1) == firstBusy) throw busy
                    delay(60_001)
                    error("unreachable")
                }
            }
            val failure = runCatching { NanoTeacher(sdk, { true }).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
            if (firstBusy) assertEquals(TeacherError.Reason.TIMEOUT, (failure as TeacherError).reason)
            else assertSame(busy, failure)
            assertEquals(2, sdk.generated)
            assertEquals(2, sdk.discarded)
        }
    }

    @Test fun transientCodesStopAfterTwoGenerationsAndBackgroundErrorsStopAfterOne() = runTest {
        for (code in listOf(GenAiException.ErrorCode.BUSY, GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR, GenAiException.ErrorCode.BACKGROUND_USE_BLOCKED)) {
            val failure = GenAiException(IllegalStateException("synthetic-failure"), code)
            val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> throw failure } }
            val evidence = mutableListOf<InferenceEvidence>()
            assertSame(failure, runCatching { NanoTeacher(sdk, { true }, evidence::add).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull())
            val attempts = if (code == GenAiException.ErrorCode.BACKGROUND_USE_BLOCKED) 1 else 2
            assertEquals(attempts, sdk.generated)
            assertEquals(attempts, sdk.discarded)
            assertEquals(attempts, evidence.sumOf { it.sdkCalls })
        }
    }

    @Test fun cancellationAndBackgroundDuringBusyCooldownPreventRetry() = runTest {
        var foreground = true
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> throw GenAiException(IllegalStateException("synthetic-busy"), GenAiException.ErrorCode.BUSY, Duration.ofSeconds(5)) }
        }
        val result = async { NanoTeacher(sdk, { foreground }).complete(AiTask.EXTRACTION, "synthetic") }
        runCurrent()
        result.cancel()
        assertTrue(runCatching { result.await() }.exceptionOrNull() is CancellationException)
        assertEquals(1, sdk.generated)
        val backgroundResult = async { runCatching { NanoTeacher(sdk, { foreground }).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull() }
        runCurrent()
        foreground = false
        assertEquals(TeacherError.Reason.BACKGROUND, (backgroundResult.await() as TeacherError).reason)
        assertEquals(2, sdk.generated)
        assertEquals(2, sdk.discarded)
    }

    @Test fun backgroundRefusesBeforeStatusAndRejectsLateResult() = runTest {
        var foreground = false
        val sdk = RecordingNanoSdk()
        val teacher = NanoTeacher(sdk, { foreground })
        assertEquals(ModelAvailability.UNAVAILABLE, teacher.availability())
        assertEquals(TeacherError.Reason.BACKGROUND, (runCatching { teacher.complete(AiTask.CATEGORY, "synthetic") }.exceptionOrNull() as TeacherError).reason)
        assertTrue(sdk.events.isEmpty())
        foreground = true
        sdk.generateAction = { _, _, _ -> foreground = false; AiResponse(obj(), InferenceOrigin.ON_DEVICE, "synthetic") }
        assertEquals(TeacherError.Reason.BACKGROUND, (runCatching { teacher.complete(AiTask.CATEGORY, "synthetic") }.exceptionOrNull() as TeacherError).reason)
        assertEquals(1, sdk.discarded)
    }

    @Test fun externalCancellationDoesNotRetryOrBecomeTimeout() = runTest {
        val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> awaitCancellation() } }
        val result = async { NanoTeacher(sdk, { true }).complete(AiTask.EXTRACTION, "synthetic") }
        runCurrent()
        result.cancel()
        assertTrue(runCatching { result.await() }.exceptionOrNull() is CancellationException)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
    }

    @Test fun parentDeadlineDoesNotStartFreshSession() = runTest {
        val sdk = RecordingNanoSdk().apply { generateAction = { _, _, _ -> awaitCancellation() } }
        assertTrue(runCatching { withTimeout(1_000) { NanoTeacher(sdk, { true }).complete(AiTask.EXTRACTION, "synthetic") } }.exceptionOrNull() is CancellationException)
        assertEquals(1_000L, testScheduler.currentTime)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
    }

    @Test fun stableDefaultAndExplicitPreviewStayDistinct() = runTest {
        val sdk = RecordingNanoSdk()
        val teacher = NanoTeacher(sdk, { true })
        teacher.complete(AiTask.CATEGORY, "synthetic stable")
        teacher.complete(AiTask.CATEGORY, "synthetic preview", ModelRelease.PREVIEW)
        assertEquals(listOf(ModelRelease.STABLE, ModelRelease.STABLE, ModelRelease.PREVIEW, ModelRelease.PREVIEW), sdk.releases)
    }

    @Test fun downloadNeedsForegroundAndReportsBytes() = runTest {
        val sdk = RecordingNanoSdk()
        val progress = mutableListOf<Long>()
        NanoTeacher(sdk, { true }).download(ModelRelease.STABLE, progress::add)
        assertEquals(listOf(12L), progress)
        assertEquals(TeacherError.Reason.BACKGROUND, (runCatching { NanoTeacher(sdk, { false }).download(ModelRelease.STABLE, {}) }.exceptionOrNull() as TeacherError).reason)
        assertEquals(listOf("download"), sdk.events)
    }
}
