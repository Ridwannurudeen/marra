package xyz.marra.p1

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import xyz.marra.ai.AiMode
import xyz.marra.ai.AiTask
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.NanoTeacher
import xyz.marra.ai.RecordingNanoSdk
import xyz.marra.android.BuildConfig

class P1PromptHashTest {

    @Test
    fun promptSha256MatchesPromptPassedToGenerate() = runTest {
        val fake = RecordingNanoSdk()
        val recorder = P1RecordingSdk(fake, "prompt-hash-check")
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "the-exact-alert-text")
        val prompt = fake.prompts.last()
        val call = recorder.calls.last()
        assertNotNull(call.promptSha256)
        assertEquals(p1PromptSha256(prompt), call.promptSha256)
    }

    @Test
    fun receiptNeverContainsPromptText() = runTest {
        val fake = RecordingNanoSdk()
        val recorder = P1RecordingSdk(fake, "no-leak-check")
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "PRIVATE-CANARY-0x1F")
        val json = Json { prettyPrint = true; explicitNulls = true }.encodeToString(recorder.calls)
        assertFalse("serialized call leaked the prompt text", json.contains("PRIVATE-CANARY-0x1F"))
        assertNotNull(recorder.calls.last().promptSha256)
        assertTrue("serialized call is missing the prompt hash", json.contains(recorder.calls.last().promptSha256!!))
    }

    @Test
    fun appCommitFieldIsPresent() {
        val commit = BuildConfig.APP_COMMIT
        assertFalse("APP_COMMIT must not be blank", commit.isBlank())
        assertTrue(
            "APP_COMMIT must be a 40-hex commit (optionally -dirty) or \"unknown\", got: $commit",
            commit == "unknown" || commit.matches(Regex("[0-9a-f]{40}(-dirty)?"))
        )
    }

    @Test
    fun strictPromptDetectsPlantedDrift() = runTest {
        // What the device recorded on the original run.
        val recorded = p1PromptSha256("original-alert")
        val call = P1ReplayTest.RecordedCall(
            task = "EXTRACTION", attempt = 1, inferenceSource = "ON_DEVICE", actualModel = "test-model",
            errorCode = null, retryDelayMs = null, response = JsonObject(emptyMap()), promptSha256 = recorded,
        )
        val sdk = P1ReplayTest.ReplaySdk(listOf(call))
        // The current production path now builds a *different* prompt -> drift must be detected,
        // and that is exactly what strict mode turns into a failure.
        sdk.session(AiMode.ONLY_ON_DEVICE, ModelRelease.STABLE).generate(AiTask.EXTRACTION, "changed-alert", null)
        assertEquals(true, sdk.driftByCall["EXTRACTION:1"])

        // The same helper reports false when the prompt is unchanged, null when the field is absent.
        assertEquals(false, p1PromptDrift(recorded, "original-alert"))
        assertNull(p1PromptDrift(null, "any-prompt"))
    }
}
