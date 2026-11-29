package xyz.marra.ai

import com.google.mlkit.genai.common.GenAiException
import java.time.Duration
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import marra.HEADER
import marra.US
import marra.array
import marra.obj
import marra.readingDigest
import marra.serialize
import marra.str
import marra.validateReading
import org.junit.Assert.*
import org.junit.Test

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class ReadingServiceTest {
    private val anchors = listOf("Kopa Bank posted debit ", " to ", " fee ", " balance ", " end")
    private val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
        "slots" to listOf("amount", "counterparty", "fee", "balance"))
    private val manifest = obj("provider" to "google-ai", "modelName" to "gemini-nano",
        "modelVersion" to "synthetic-nano-stable", "requestedTemperature" to 0,
        "temperatureZeroVerified" to true, "enabled" to true,
        "checkedAt" to obj("\$timestamp" to obj("seconds" to 1, "nanoseconds" to 0)),
        "gateDigest" to "A".repeat(64))
    private fun input(skeleton: String = serialize(anchors), plan: JsonObject = typing,
        model: JsonObject = manifest) = ReadingInput(skeleton, plan, model)
    private fun sdk() = RecordingNanoSdk().apply {
        generateAction = { _, _, _ -> AiResponse(obj("kind" to "debit", "feeMode" to "unknown"),
            InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") }
    }

    @Test fun twoFreshStableOnDeviceGenerationsReturnValidatedPublishableReading() = runTest {
        val sdk = sdk()
        val result = ReadingService(NanoTeacher(sdk, { true })).generate(input())
        assertEquals(2, sdk.generated)
        assertEquals(2, sdk.discarded)
        assertEquals(listOf(AiMode.ONLY_ON_DEVICE, AiMode.ONLY_ON_DEVICE), sdk.modes)
        assertTrue(sdk.releases.all { it == ModelRelease.STABLE })
        assertEquals(sdk.prompts[0], sdk.prompts[1])
        assertEquals(InferenceOrigin.ON_DEVICE, result.origin)
        assertEquals("synthetic-nano-stable", result.modelVersion)
        assertEquals("model", result.decidedBy)
        assertEquals(listOf(ReadingSchema.DEBIT_FEE, ReadingSchema.DEBIT_FEE), sdk.readingSchemas)
        assertEquals("gemini-nano-stable-a", result.reading.str("modelKey"))
        assertEquals("none", result.reading.str("tariffId"))
        assertEquals(JsonPrimitive(0), result.reading["tariffPage"])
        validateReading(result.reading, typing)
        assertEquals(readingDigest(result.reading, typing), result.digest)
        assertEquals(listOf("money-left", "party-private", "balance-private"),
            result.reading.array("steps").map { (it as JsonObject).str("phrase") })
    }

    @Test fun cloudAndUnknownSourcesRefuseWithoutAnotherSession() = runTest {
        for (run in 1..2) for (origin in listOf(InferenceOrigin.IN_CLOUD, InferenceOrigin.UNKNOWN)) {
            val sdk = sdk().apply { generateAction = { _, _, id -> AiResponse(obj("kind" to "debit", "feeMode" to "unknown"),
                if (id == run) origin else InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") } }
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.SOURCE, error.reason)
            assertEquals(run, sdk.generated)
            assertEquals(run, sdk.discarded)
        }
    }

    @Test fun absentOrDifferentModelVersionRefusesOnEitherFreshRun() = runTest {
        for (run in 1..2) for (version in listOf(null, "different-model")) {
            val sdk = sdk().apply { generateAction = { _, _, id -> AiResponse(obj("kind" to "debit", "feeMode" to "unknown"),
                InferenceOrigin.ON_DEVICE, if (id == run) version else "synthetic-nano-stable") } }
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.MODEL, error.reason)
            assertEquals(run, sdk.generated)
            assertEquals(run, sdk.discarded)
        }
    }

    @Test fun disabledUnverifiedOrMalformedManifestSendsNothing() = runTest {
        for (model in listOf(
            JsonObject(manifest + ("enabled" to JsonPrimitive(false))),
            JsonObject(manifest + ("temperatureZeroVerified" to JsonPrimitive(false))),
            JsonObject(manifest + ("requestedTemperature" to JsonPrimitive(1))),
            JsonObject(manifest - "gateDigest"),
            JsonObject(manifest + ("gateDigest" to JsonPrimitive("unverified"))),
        )) {
            val sdk = sdk()
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input(model = model)) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.MANIFEST, error.reason)
            assertTrue(sdk.events.isEmpty())
        }
    }

    @Test fun differentKindDecisionOnSecondRunRefusesWithoutRetry() = runTest {
        val sdk = sdk().apply { generateAction = { _, _, id -> AiResponse(obj("kind" to if (id == 1) "debit" else "reversal",
            "feeMode" to "unknown"), InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") } }
        val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
        assertEquals(ReadingError.Reason.RESPONSE, error.reason)
        assertEquals(2, sdk.generated)
        assertEquals(2, sdk.discarded)
    }

    @Test fun kindWithoutPublicEvidenceRefusesBeforeSecondGeneration() = runTest {
        val sdk = sdk().apply { generateAction = { _, _, _ -> AiResponse(obj("kind" to "reversal", "feeMode" to "unknown"),
            InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") } }
        val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
        assertEquals(ReadingError.Reason.RESPONSE, error.reason)
        assertEquals(1, sdk.generated)
    }

    @Test fun outOfSetModelAnswerIsRefusedAtTheAllowedSetBoundaryOnEitherFreshRun() = runTest {
        val plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
            "slots" to listOf("fee", "balance"))
        val skeleton = serialize(listOf("Vezqari Bank fee debited ", " balance ", " end"))
        for (run in 1..2) for (decision in listOf(obj("kind" to "debit", "feeMode" to "none"),
            obj("kind" to "fee", "feeMode" to "additional"))) {
            val sdk = sdk().apply { generateAction = { _, _, id -> AiResponse(
                if (id == run) decision else obj("kind" to "fee", "feeMode" to "none"),
                InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") } }
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true }))
                .generate(input(skeleton, plan)) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.RESPONSE, error.reason)
            assertEquals("reading:allowed-decision", (error.cause as marra.EngineError).validationCheck)
            assertEquals(run, sdk.generated)
            assertEquals(run, sdk.discarded)
        }
    }

    @Test fun singletonStillMakesTwoFreshOnDeviceCallsAndMarksCodeDecision() = runTest {
        val plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
            "slots" to listOf("fee", "balance"))
        val sdk = sdk().apply { generateAction = { _, _, _ -> AiResponse(obj("kind" to "fee", "feeMode" to "none"),
            InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") } }
        val result = ReadingService(NanoTeacher(sdk, { true })).generate(input(
            serialize(listOf("Vezqari Bank fee debited ", " balance ", " end")), plan))
        assertEquals("code", result.decidedBy)
        assertEquals(2, sdk.generated)
        assertEquals(2, sdk.discarded)
        assertEquals(listOf(ReadingSchema.FEE, ReadingSchema.FEE), sdk.readingSchemas)
        assertEquals(listOf(AiMode.ONLY_ON_DEVICE, AiMode.ONLY_ON_DEVICE), sdk.modes)
    }

    @Test fun singletonStillRefusesNonDeviceSourcesAndDifferentVersionsOnEitherRun() = runTest {
        val plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
            "slots" to listOf("fee"))
        for (run in 1..2) for ((origin, version) in listOf(InferenceOrigin.IN_CLOUD to "synthetic-nano-stable",
            InferenceOrigin.UNKNOWN to "synthetic-nano-stable", InferenceOrigin.ON_DEVICE to null,
            InferenceOrigin.ON_DEVICE to "different-model")) {
            val sdk = sdk().apply { generateAction = { _, _, id -> AiResponse(obj("kind" to "fee", "feeMode" to "none"),
                if (id == run) origin else InferenceOrigin.ON_DEVICE,
                if (id == run) version else "synthetic-nano-stable") } }
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input(
                serialize(listOf("Vezqari Bank fee debited ", " end")), plan)) }.exceptionOrNull() as ReadingError
            assertEquals(if (origin == InferenceOrigin.ON_DEVICE) ReadingError.Reason.MODEL else ReadingError.Reason.SOURCE, error.reason)
            assertEquals(run, sdk.generated)
            assertEquals(run, sdk.discarded)
        }
    }

    @Test fun typingWithNoDeclaredDecisionSetRefusesBeforeAnySdkCall() = runTest {
        for (plan in listOf(obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NONE",
            "slots" to listOf("reference")), obj("version" to "TYPING-A", "direction" to "credit",
            "moneyProfile" to "NGN_DOT", "slots" to listOf("fee")))) {
            val sdk = sdk()
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input(
                serialize(listOf("Kopa Bank notice ", " end")), plan)) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.INPUT, error.reason)
            assertEquals("reading:undeclared-allowed-set", (error.cause as marra.EngineError).validationCheck)
            assertTrue(sdk.events.isEmpty())
        }
    }

    @Test fun invalidDecisionKeysKindsFeeModesAndTypesRefuse() = runTest {
        for (decision in listOf(obj("kind" to "debit"), obj("kind" to "debit", "feeMode" to "additional", "amount" to "canary"),
            obj("kind" to "invented", "feeMode" to "additional"), obj("kind" to "debit", "feeMode" to "none"),
            obj("kind" to 1, "feeMode" to "additional"), obj("kind" to "debit", "feeMode" to null),
            obj("kind" to "debit", "feeMode" to "additional"), obj("kind" to "debit", "feeMode" to "included"))) {
            val sdk = sdk().apply { generateAction = { _, _, _ -> AiResponse(decision, InferenceOrigin.ON_DEVICE, "synthetic-nano-stable") } }
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.RESPONSE, error.reason)
            assertEquals(1, sdk.generated)
        }
    }

    @Test fun alertValuesAndUnlockedTypingAreRejectedBeforeSdkCalls() = runTest {
        val numbered = HEADER + listOf("Kopa Bank debit 12345 ", " end").joinToString(US)
        for (request in listOf(input(skeleton = numbered),
            input(plan = JsonObject(typing + ("amount" to JsonPrimitive("private-canary")))),
            input(plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount"))))) {
            val sdk = sdk()
            val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(request) }.exceptionOrNull() as ReadingError
            assertEquals(ReadingError.Reason.INPUT, error.reason)
            assertTrue(sdk.events.isEmpty())
        }
    }

    @Test fun promptContainsOnlyPublicSkeletonAndLockedTyping() = runTest {
        val sdk = sdk()
        val result = ReadingService(NanoTeacher(sdk, { true })).generate(input())
        for (prompt in sdk.prompts) assertEquals(result.prompt, prompt)
        assertTrue(result.prompt.contains("Kopa Bank posted debit"))
        assertFalse(result.prompt.contains("synthetic-nano-stable"))
        assertFalse(result.prompt.contains("gateDigest"))
        assertFalse(result.prompt.contains("checkedAt"))
    }

    @Test fun busyFailureIsNeverRetriedIntoAnotherReading() = runTest {
        val failure = GenAiException(IllegalStateException("synthetic-busy"), GenAiException.ErrorCode.BUSY, Duration.ofSeconds(2))
        val sdk = sdk().apply { generateAction = { _, _, _ -> throw failure } }
        val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
        assertEquals(ReadingError.Reason.INFERENCE, error.reason)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
        assertEquals(0L, testScheduler.currentTime)
    }

    @Test fun timeoutIsNeverRetriedIntoAnotherReading() = runTest {
        val sdk = sdk().apply { generateAction = { _, _, _ -> delay(60_001); error("unreachable") } }
        val error = runCatching { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }.exceptionOrNull() as ReadingError
        assertEquals(ReadingError.Reason.TIMEOUT, error.reason)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
        assertEquals(60_000L, testScheduler.currentTime)
    }

    @Test fun unavailableAndBackgroundRefuseBeforeCreatingSession() = runTest {
        for (foreground in listOf(false, true)) {
            val sdk = sdk().apply { status = ModelAvailability.UNAVAILABLE }
            val error = runCatching { ReadingService(NanoTeacher(sdk, { foreground })).generate(input()) }.exceptionOrNull() as ReadingError
            assertEquals(if (foreground) ReadingError.Reason.UNAVAILABLE else ReadingError.Reason.BACKGROUND, error.reason)
            assertEquals(0, sdk.generated)
            assertTrue(sdk.modes.isEmpty())
        }
    }

    @Test fun externalCancellationDiscardsSessionAndNeverPublishes() = runTest {
        val sdk = sdk().apply { generateAction = { _, _, _ -> awaitCancellation() } }
        val result = async { ReadingService(NanoTeacher(sdk, { true })).generate(input()) }
        runCurrent()
        result.cancel()
        assertTrue(runCatching { result.await() }.exceptionOrNull() is kotlinx.coroutines.CancellationException)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
    }

    @Test fun readingCannotSelectPreviewAndFreshEntryCannotRunAnotherTask() = runTest {
        val sdk = sdk()
        val nano = NanoTeacher(sdk, { true })
        assertTrue(runCatching { nano.complete(AiTask.READING, "fictional", ModelRelease.PREVIEW) }.exceptionOrNull() is IllegalArgumentException)
        assertTrue(runCatching { nano.complete(AiTask.READING, "fictional") }.exceptionOrNull() is IllegalArgumentException)
        assertTrue(runCatching { nano.completeFresh(AiTask.EXTRACTION, "fictional", ReadingSchema.DEBIT) }.exceptionOrNull() is IllegalArgumentException)
        assertTrue(sdk.events.isEmpty())
    }
}
