package xyz.marra.ai

import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest
import marra.bool
import marra.obj
import marra.str
import marra.tokenize
import marra.unknownShape
import org.junit.Assert.*
import org.junit.Test

internal fun reviewedUnknownService(sdk: RecordingNanoSdk, foreground: () -> Boolean, evidence: (InferenceEvidence) -> Unit = {}) =
    UnknownAlertService({ sdk }, foreground, evidence) { it == ModelRelease.STABLE }

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class UnknownAlertServiceTest {
    private val text = "Unseen credit 12.34 to CanaryPerson"
    private fun sdk(origin: InferenceOrigin = InferenceOrigin.IN_CLOUD) = RecordingNanoSdk().apply {
        generateAction = { _, prompt, _ -> AiResponse(obj("kind" to "credit", "moneyProfile" to "NGN_DOT",
            "slots" to if (prompt.split(' ').size == 5) listOf("none", "none", "amount", "none", "counterparty") else List(prompt.split(' ').size) { "none" },
            "phraseIds" to listOf("money-in")), origin, "synthetic-model") }
    }
    private fun consent(review: UnknownReview) = UnknownConsent(review.payload, true, true)

    @Test fun unreviewedBuildDoesNotPresentTheShapeOrCreateASession() = runTest {
        val sdk = sdk()
        var reviews = 0
        val reading = UnknownAlertService(sdk, { true }).read(text) { review ->
            reviews++
            consent(review)
        }
        assertEquals(0, reviews)
        assertTrue(sdk.events.isEmpty())
        assertNull(reading)
    }

    @Test fun onlyValueFreeShapeLeavesAfterExactShownBytesAndSpokenConsent() = runTest {
        val sdk = sdk()
        var presented = ""
        val result = reviewedUnknownService(sdk, { true }).read(text) { review ->
            assertTrue(sdk.events.isEmpty())
            presented = review.payload
            assertEquals(review.payload.toByteArray().size, review.byteCount)
            consent(review)
        }!!
        assertEquals(unknownShape(text), presented)
        assertEquals(listOf(presented), sdk.prompts)
        assertEquals(listOf(AiMode.PREFER_ON_DEVICE), sdk.modes)
        assertEquals(1, sdk.generated)
        assertEquals("1234", result.localFields.str("amount"))
        assertEquals("CanaryPerson", result.localFields.str("counterparty"))
        assertFalse(result.trusted)
        assertFalse(result.speechPolicy.bool("numericBlankSpeech"))
        assertTrue(result.speechPolicy.bool("genericExplanation"))
        assertEquals(InferenceOrigin.IN_CLOUD, result.origin)
    }

    @Test fun cancellationUnspokenConsentAndChangedPayloadCreateNoModel() = runTest {
        for (decision in 0..2) {
            val sdk = sdk()
            val result = reviewedUnknownService(sdk, { true }).read(text) { review ->
                UnknownConsent(if (decision == 2) review.payload + " " else review.payload, decision != 1, decision != 0)
            }
            assertNull(result)
            assertTrue(sdk.events.isEmpty())
        }
    }

    @Test fun otpIntakeAndRedactionCannotOpenConsentOrCallModel() = runTest {
        for ((input, intake) in listOf(text to obj("otpSignal" to true), text to obj("uncertainCode" to true),
            "\ud800" to obj("redacted" to true), "Your code is 123456" to obj())) {
            val sdk = sdk()
            val result = reviewedUnknownService(sdk, { true }).read(input, intake) { error("consent must not open") }
            assertNull(result)
            assertTrue(sdk.events.isEmpty())
        }
    }

    @Test fun bothSdkOriginsUseIdenticalBytesAndNeitherIsTrusted() = runTest {
        val prompts = mutableListOf<String>()
        for (origin in listOf(InferenceOrigin.ON_DEVICE, InferenceOrigin.IN_CLOUD)) {
            val sdk = sdk(origin)
            val result = reviewedUnknownService(sdk, { true }).read(text, reviewAndSpeak = ::consent)!!
            assertEquals(origin, result.origin)
            assertFalse(result.trusted)
            prompts += sdk.prompts
        }
        assertEquals(prompts.first(), prompts.last())
    }

    @Test fun valueFreeCanariesIncludeNumbersNamesPunctuationAndUnicode() = runTest {
        val canaries = listOf("PrivateCanaryXyz", "PRIVATECANARYXYZ", "123456789", "9,876.54", "\u0967\u0968\u0969", "\u00b2", "\u216b", "{NUM}", "Bank")
        for (canary in canaries) for (index in 0..9) {
            val alert = "Unseen $canary CanarySynthetic$index 987$index"
            val sdk = sdk()
            reviewedUnknownService(sdk, { true }).read(alert, reviewAndSpeak = ::consent)
            val payload = sdk.prompts.single()
            assertEquals(unknownShape(alert), payload)
            assertTrue(payload.split(' ').all { it in listOf("{WORD}", "{NUM}", "{CAPS}") })
            assertFalse(payload.contains("CanarySynthetic"))
            if (canary != "{NUM}") assertFalse(payload.contains(canary))
        }
    }

    @Test fun unknownTimeoutHasNoRetry() = runTest {
        val sdk = sdk().apply { generateAction = { _, _, _ -> delay(60_001); error("unreachable") } }
        val evidence = mutableListOf<InferenceEvidence>()
        assertTrue(runCatching { reviewedUnknownService(sdk, { true }, evidence::add).read(text, reviewAndSpeak = ::consent) }.isFailure)
        assertEquals(60_000L, testScheduler.currentTime)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
        assertEquals(1, evidence.single().sdkCalls)
        assertEquals("timeout", evidence.single().outcome)
    }

    @Test fun unknownSourceAndMalformedModelOutputAreRejected() = runTest {
        val sdk = sdk(InferenceOrigin.UNKNOWN)
        assertEquals(TeacherError.Reason.SOURCE, (runCatching { reviewedUnknownService(sdk, { true }).read(text, reviewAndSpeak = ::consent) }.exceptionOrNull() as TeacherError).reason)
        val malformed = sdk().apply { generateAction = { _, _, _ -> AiResponse(obj("kind" to "credit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount"), "phraseIds" to listOf("money-in")), InferenceOrigin.IN_CLOUD, "synthetic") } }
        assertEquals(TeacherError.Reason.RESPONSE, (runCatching { reviewedUnknownService(malformed, { true }).read(text, reviewAndSpeak = ::consent) }.exceptionOrNull() as TeacherError).reason)
    }

    @Test fun guessedMoneyKindDoesNotEstablishNonOtpEvidence() = runTest {
        val sdk = sdk().apply { generateAction = { _, prompt, _ -> AiResponse(obj("kind" to "credit", "moneyProfile" to "NONE", "slots" to List(tokenize(prompt).size) { "none" }, "phraseIds" to listOf("money-in")), InferenceOrigin.IN_CLOUD, "synthetic") } }
        val result = reviewedUnknownService(sdk, { true }).read("Unclear 654321", reviewAndSpeak = ::consent)!!
        assertEquals("credit", result.kind)
        assertFalse(result.speechPolicy.bool("numericBlankSpeech"))
        assertFalse(result.speechPolicy.bool("verified"))
    }

    @Test fun foregroundIsCheckedAfterConsentBeforeFactory() = runTest {
        val sdk = sdk()
        var foreground = true
        val error = runCatching { reviewedUnknownService(sdk, { foreground }).read(text) { review -> foreground = false; consent(review) } }.exceptionOrNull()
        assertEquals(TeacherError.Reason.BACKGROUND, (error as TeacherError).reason)
        assertTrue(sdk.events.isEmpty())
    }

    @Test fun aReviewedStableRequestCannotOpenAPreviewSession() = runTest {
        val sdk = sdk()
        assertNull(reviewedUnknownService(sdk, { true }).read(text, release = ModelRelease.PREVIEW) {
            error("unreviewed stage reached consent")
        })
        assertTrue(sdk.events.isEmpty())
    }

    @Test fun hybridSdkBoundaryAcceptsOnlyAnUnknownTaskWithCanonicalMarkers() = runTest {
        val sdk = sdk()
        val boundary = UnknownShapeSession(sdk.session(AiMode.PREFER_ON_DEVICE, ModelRelease.STABLE))
        for (task in AiTask.entries - AiTask.UNKNOWN) {
            assertTrue(runCatching { boundary.generate(task, "{WORD}") }.isFailure)
        }
        for (prompt in listOf("", "PrivateName 1234", "{WORD}  {NUM}", "{CAPS}\n{NUM}", "{WORD} ", List(257) { "{NUM}" }.joinToString(" "))) {
            assertTrue(runCatching { boundary.generate(AiTask.UNKNOWN, prompt) }.isFailure)
        }
        assertEquals(0, sdk.generated)
        boundary.generate(AiTask.UNKNOWN, "{CAPS} {NUM} {WORD}")
        assertEquals(listOf("{CAPS} {NUM} {WORD}"), sdk.prompts)
    }
}
