package xyz.marra.p1

import com.google.mlkit.genai.common.GenAiException
import java.time.Duration
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import marra.EngineError
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.ai.*

class P1RecordingSdkTest {
    @Test fun sdkBusyCooldownIsPreservedThroughWrappedErrors() {
        val busy = GenAiException(IllegalStateException("synthetic-busy"), GenAiException.ErrorCode.BUSY, Duration.ofMillis(1700))
        val recorded = p1Error(TeacherError(TeacherError.Reason.RESPONSE, cause = busy))
        assertEquals(9, recorded.errorCode)
        assertEquals(1700L, recorded.retryDelayMs)
    }

    @Test fun teachingRefusalStageAndEngineCauseArePreserved() {
        val failure = TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.ENGINE,
            EngineError("typing", "typing:extraction-mismatch"), slot = "balance", surface = "Ksh4,310.20")
        val recorded = p1Error(failure)
        assertEquals("RESPONSE", recorded.teacherReason)
        assertEquals("ENGINE", recorded.teacherStage)
        assertEquals("typing", recorded.engineStage)
        assertEquals("typing:extraction-mismatch", recorded.validationCheck)
        assertEquals(listOf("marra.EngineError"), recorded.causes)
        val json = Json.parseToJsonElement(Json.encodeToString(recorded)).jsonObject
        assertEquals("typing", json["engineCode"]?.jsonPrimitive?.content)
        assertEquals("typing", json["engineMessage"]?.jsonPrimitive?.content)
        assertEquals("balance", json["failedSlot"]?.jsonPrimitive?.content)
        assertEquals("Ksh4,310.20", json["failedSurface"]?.jsonPrimitive?.content)
    }

    @Test fun strictCopyFailureRecordsTheCheckAndSurface() {
        val failure = TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.VALIDATION,
            slot = "branch", surface = "null", validationCheck = "surface-not-in-text")
        val recorded = p1Error(failure)
        assertEquals("branch", recorded.failedSlot)
        assertEquals("null", recorded.failedSurface)
        assertEquals("surface-not-in-text", recorded.validationCheck)
        assertNull(recorded.engineCode)
        assertNull(recorded.engineMessage)
    }

    @Test fun realTeacherTimeoutPolicyRecordsBothFreshSessionsAndUnresolvedErrorSource() = runTest {
        val fake = RecordingNanoSdk().apply {
            generateAction = { _, _, id ->
                if (id == 1) delay(60_001)
                AiResponse(JsonObject(emptyMap()), InferenceOrigin.ON_DEVICE, "test-model")
            }
        }
        val recorder = P1RecordingSdk(fake, "synthetic-timeout")
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "synthetic")
        assertEquals(listOf(1, 2), recorder.calls.map { it.attempt })
        assertEquals(listOf(1, 2), recorder.calls.map { it.sessionId })
        assertEquals(listOf("unresolved", "ON_DEVICE"), recorder.calls.map { it.inferenceSource })
        assertNotNull(recorder.calls.first().error)
        assertNull(recorder.calls.last().error)
        assertEquals(2, recorder.discardedSessions)
        assertTrue(recorder.calls.all { it.requestedInferenceMode == "ONLY_ON_DEVICE" })
    }

    @Test fun unavailableRealTeacherMakesZeroGenerationCalls() = runTest {
        val fake = RecordingNanoSdk().apply { status = ModelAvailability.UNAVAILABLE }
        val recorder = P1RecordingSdk(fake, "synthetic-blocked")
        val failure = runCatching { NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
        assertEquals(TeacherError.Reason.UNAVAILABLE, (failure as TeacherError).reason)
        assertEquals("UNAVAILABLE", recorder.statuses.single().availability)
        assertTrue(recorder.calls.isEmpty())
        assertEquals(0, recorder.sessions)
    }

    @Test fun realTeacherBusyRetryRecordsBothFreshDeviceAttemptsAndErrorCode() = runTest {
        val busy = GenAiException(IllegalStateException("synthetic-busy"), GenAiException.ErrorCode.BUSY, Duration.ofMillis(1700))
        val fake = RecordingNanoSdk().apply {
            generateAction = { _, _, id ->
                if (id == 1) throw IllegalStateException("synthetic-wrapper", busy)
                AiResponse(JsonObject(emptyMap()), InferenceOrigin.ON_DEVICE, "test-model")
            }
        }
        val recorder = P1RecordingSdk(fake, "synthetic-busy")
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "synthetic")
        assertEquals(listOf(1, 2), recorder.calls.map { it.attempt })
        assertEquals(listOf(1, 2), recorder.calls.map { it.sessionId })
        assertEquals(listOf("unresolved", "ON_DEVICE"), recorder.calls.map { it.inferenceSource })
        assertEquals(9, recorder.calls.first().error?.errorCode)
        assertEquals(1700L, recorder.calls.first().error?.retryDelayMs)
        assertNull(recorder.calls.last().error)
        assertEquals(2, recorder.discardedSessions)
        assertTrue(recorder.calls.all { it.requestedInferenceMode == "ONLY_ON_DEVICE" })
    }

    @Test fun cloudResponseKeepsObservedSourceButRealTeacherRejectsIt() = runTest {
        val fake = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(JsonObject(emptyMap()), InferenceOrigin.IN_CLOUD, "test-cloud") }
        }
        val recorder = P1RecordingSdk(fake, "synthetic-cloud")
        val failure = runCatching { NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "synthetic") }.exceptionOrNull()
        assertEquals(TeacherError.Reason.SOURCE, (failure as TeacherError).reason)
        assertEquals("IN_CLOUD", recorder.calls.single().inferenceSource)
        assertEquals(1, recorder.discardedSessions)
    }
}
