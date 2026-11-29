package xyz.marra.ai

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Bundle
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.mlkit.genai.common.GenAiException
import java.io.Closeable
import java.io.File
import java.time.Instant
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import marra.array
import marra.allowedDecisions
import marra.assertKindEvidence
import marra.bool
import marra.composeReading
import marra.explainPrompt
import marra.int
import marra.obj
import marra.readingCanonical
import marra.readingDigest
import marra.serialize
import marra.sha256
import marra.str
import marra.strings
import marra.validateReading
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import xyz.marra.android.BuildConfig
import xyz.marra.android.MainActivity
import xyz.marra.android.MarraApplication

private const val PROBE_MAX_RETRIES = 3
private val PROBE_MIN_WAITS_MS = listOf(15_000L, 60_000L, 240_000L)
// Entropy probes only: retry typed AICore BUSY (code 9) in a fresh session, then fail closed. Readings never retry.
private val PROBE_RETRY_POLICY = obj("retryOn" to listOf(GenAiException.ErrorCode.BUSY), "maxRetriesPerProbe" to PROBE_MAX_RETRIES,
    "minWaitsMs" to PROBE_MIN_WAITS_MS, "readingsRetry" to 0)

@RunWith(AndroidJUnit4::class)
class ReadingGateTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val json = Json { prettyPrint = true }

    private inner class ForegroundMonitor : Application.ActivityLifecycleCallbacks, Closeable {
        private val application = instrumentation.targetContext.applicationContext as Application
        private val resumed = AtomicBoolean(false)
        val epoch = AtomicLong(0)
        init { application.registerActivityLifecycleCallbacks(this) }
        fun foreground(): Boolean = resumed.get()
        override fun onActivityResumed(activity: Activity) {
            if (activity is MainActivity) resumed.set(true)
        }
        override fun onActivityPaused(activity: Activity) {
            if (activity is MainActivity) {
                resumed.set(false)
                epoch.incrementAndGet()
            }
        }
        override fun onActivityCreated(activity: Activity, state: Bundle?) = Unit
        override fun onActivityStarted(activity: Activity) = Unit
        override fun onActivityStopped(activity: Activity) = Unit
        override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
        override fun onActivityDestroyed(activity: Activity) = Unit
        override fun close() { application.unregisterActivityLifecycleCallbacks(this) }
    }

    @Test fun readingGate() = runBlocking {
        assertTrue(BuildConfig.DEBUG)
        assertEquals(9, GenAiException.ErrorCode.BUSY)
        assertEquals("production", BuildConfig.FLAVOR)
        assertEquals("xyz.marra.android", instrumentation.targetContext.packageName)
        val fixtureBytes = instrumentation.context.assets.open("reading-gate-cases.json").use { it.readBytes() }
        val fixture = Json.parseToJsonElement(fixtureBytes.decodeToString()) as JsonObject
        assertTrue(fixture.bool("synthetic"))
        val sessionsPerCase = fixture.int("sessionsPerCase")
        assertEquals(10, sessionsPerCase)
        val cases = fixture.array("cases").map { it as JsonObject }
        assertEquals(13, cases.size)
        val plannedReadingCalls = cases.size * sessionsPerCase
        val plannedProbeCalls = 20
        val plannedCalls = plannedReadingCalls + plannedProbeCalls
        assertEquals(setOf("debit", "credit", "failed", "reversal", "fee", "loan_due", "token"),
            cases.map { it.obj("decision").str("kind") }.toSet())
        val schemas = cases.associate { it.str("id") to ReadingSchema.forDecisions(allowedDecisions(it.obj("typing"))) }
        val started = Instant.now().toString()
        val folder = File(requireNotNull(instrumentation.targetContext.getExternalFilesDir(null)), "reading-gate")
        check(folder.isDirectory || folder.mkdirs())
        val receipt = File(folder, "reading-gate-${System.currentTimeMillis()}.json")
        val calls = mutableListOf<JsonObject>()
        val inferenceEvidence = mutableListOf<JsonObject>()
        var modelVersion: String? = null
        var finished: String? = null
        var outcome = "running"
        var failureType: String? = null
        val coldProbeDigests = mutableSetOf<String>()
        val warmProbeDigests = mutableSetOf<String>()
        fun probeBusyAttempts() = calls.sumOf { (it["busyAttempts"] as? JsonArray)?.size ?: 0 }

        fun save() {
            val record = buildJsonObject {
                put("schemaVersion", 3); put("synthetic", true)
                put("startedAt", started); put("finishedAt", finished)
                put("outcome", outcome); put("pass", outcome == "completed")
                put("failureType", failureType)
                put("fixtureSha256", sha256(fixtureBytes))
                put("modelKey", ReadingService.MODEL_KEY); put("modelVersion", modelVersion)
                put("readingSchemaFormat", ReadingSchema.FORMAT)
                put("allowedSetSizes", obj(*schemas.map { (id, schema) -> id to schema.decisions.size }.toTypedArray()))
                put("modelDecidedCases", marra.array(calls.filter {
                    it.str("task") == "READING" && it.bool("validated") && it.str("decidedBy") == "model"
                }.map { it.str("case") }.distinct()))
                put("codeDecidedCases", marra.array(calls.filter {
                    it.str("task") == "READING" && it.bool("validated") && it.str("decidedBy") == "code"
                }.map { it.str("case") }.distinct()))
                put("requestedInferenceMode", "ONLY_ON_DEVICE"); put("release", "STABLE")
                put("readingConfiguration", obj("temperature" to 0, "topK" to 1, "seed" to 42,
                    "candidateCount" to 1, "maxOutputTokens" to 2048))
                put("probeConfiguration", obj("temperatures" to listOf(0, 1), "topK" to 40,
                    "seeds" to (0..9).toList(), "candidateCount" to 1, "maxOutputTokens" to 128))
                put("readingPath", "NanoTeacher.completeFresh -> FirebaseNanoSdk -> composeReading -> validateReading -> assertKindEvidence")
                put("device", obj("model" to Build.MODEL,
                    "api" to Build.VERSION.SDK_INT, "package" to instrumentation.targetContext.packageName,
                    "versionName" to BuildConfig.VERSION_NAME, "versionCode" to BuildConfig.VERSION_CODE,
                    "serial" to "redacted"))
                put("plannedReadingCalls", plannedReadingCalls); put("plannedProbeCalls", plannedProbeCalls)
                put("probeRetryPolicy", PROBE_RETRY_POLICY); put("probeBusyAttempts", probeBusyAttempts())
                put("completedReadingCalls", calls.count { it.str("task") == "READING" && it.bool("validated") })
                put("completedProbeCalls", calls.count { it.str("task") == "ENTROPY_PROBE" && it.bool("validated") })
                put("temperatureZeroDistinctOutputs", coldProbeDigests.size)
                put("temperatureOneDistinctOutputs", warmProbeDigests.size)
                put("allCallsOnDevice", calls.size == plannedCalls && calls.all { it.str("inferenceSource") == "ON_DEVICE" })
                put("inferenceEvidence", JsonArray(inferenceEvidence.toList()))
                put("calls", JsonArray(calls.toList()))
            }
            receipt.writeText(json.encodeToString(JsonObject.serializer(), record))
        }

        save()
        try {
            ForegroundMonitor().use { foreground ->
                ActivityScenario.launch(MainActivity::class.java).use {
                    val graph = (instrumentation.targetContext.applicationContext as MarraApplication).graph
                    val sdk = FirebaseNanoSdk(graph.environment.app, onDeviceOnly = true, onReadingDecision = { response ->
                        val callIndex = calls.lastIndex
                        check(callIndex >= 0 && calls[callIndex].str("task") == "READING" && !calls[callIndex].bool("validated"))
                        calls[callIndex] = JsonObject(calls[callIndex] + obj("rawModelDecision" to response.rawDecision,
                            "inferenceSource" to response.origin.name))
                        save()
                    })
                    val nano = NanoTeacher(sdk, foreground::foreground) { event ->
                        inferenceEvidence += obj("task" to event.task.name, "inferenceSource" to event.origin?.name,
                            "modelVersion" to event.modelVersion, "outcome" to event.outcome, "sdkCalls" to event.sdkCalls)
                    }
                    for (case in cases) {
                        val anchors = case.strings("anchors")
                        val skeleton = serialize(anchors)
                        val typing = case.obj("typing")
                        val allowed = allowedDecisions(typing)
                        val schema = schemas.getValue(case.str("id"))
                        val prompt = explainPrompt(skeleton, typing)
                        val digests = mutableSetOf<String>()
                        val canonicals = mutableSetOf<String>()
                        repeat(sessionsPerCase) { run ->
                            val epoch = foreground.epoch.get()
                            val callIndex = calls.size
                            calls += obj("task" to "READING", "case" to case.str("id"), "run" to run,
                                "allowedSet" to allowed, "allowedSetSize" to allowed.size, "decidedBy" to schema.decidedBy,
                                "feeModeSource" to "code", "modelFeeModeVerified" to false,
                                "rawModelDecision" to null, "modelDecision" to null,
                                "inferenceSource" to "unresolved", "modelVersion" to null, "validated" to false)
                            save()
                            try {
                                val response = nano.completeFresh(AiTask.READING, prompt, schema)
                                calls[callIndex] = JsonObject(calls[callIndex] + obj(
                                    "rawModelDecision" to response.rawDecision, "modelDecision" to response.value,
                                    "inferenceSource" to response.origin.name, "modelVersion" to response.modelVersion))
                                save()
                                assertTrue("Foreground changed during reading", foreground.foreground() && foreground.epoch.get() == epoch)
                                assertEquals(InferenceOrigin.ON_DEVICE, response.origin)
                                val actualModel = requireNotNull(response.modelVersion)
                                if (modelVersion == null) modelVersion = actualModel
                                assertEquals(modelVersion, actualModel)
                                assertEquals(response.value, schema.decode(requireNotNull(response.rawDecision)))
                                assertTrue("Model decision is outside the allowed set", response.value in allowed)
                                // This is a gate-local validation context, never a stored or enabled manifest.
                                val context = obj("skeleton" to skeleton, "model" to obj("key" to ReadingService.MODEL_KEY,
                                    "modelVersion" to actualModel, "enabled" to true,
                                    "temperatureZeroVerified" to true, "requestedTemperature" to 0))
                                val reading = composeReading(response.value, typing, context)
                                validateReading(reading, typing, context)
                                assertKindEvidence(anchors, reading.str("kind"), typing)
                                assertEquals(case.obj("decision"), response.value)
                                val digest = readingDigest(reading, typing, context)
                                val canonical = readingCanonical(reading, typing, context)
                                digests += digest
                                canonicals += canonical
                                calls[callIndex] = JsonObject(calls[callIndex] + obj("digest" to digest,
                                    "canonicalSha256" to sha256(canonical), "validated" to true))
                            } catch (error: Throwable) {
                                val rejected = (error as? TeacherError)?.readingResponse
                                if (rejected != null) calls[callIndex] = JsonObject(calls[callIndex] + obj(
                                    "rawModelDecision" to (rejected.rawDecision ?: rejected.value),
                                    "inferenceSource" to rejected.origin.name, "modelVersion" to rejected.modelVersion))
                                calls[callIndex] = JsonObject(calls[callIndex] + obj("failureType" to error.javaClass.name))
                                throw error
                            } finally {
                                save()
                            }
                        }
                        assertEquals("Fresh-session digest mismatch for ${case.str("id")}", 1, digests.size)
                        assertEquals("Fresh-session canonical mismatch for ${case.str("id")}", 1, canonicals.size)
                    }
                    val probe = "Write exactly twenty unrelated invented words. Choose each word freely from a very large space of possible syllables. No explanation, numbering, repeated words or fixed familiar phrase."
                    for (temperature in listOf(0f, 1f)) for (seed in 0..9) {
                        val epoch = foreground.epoch.get()
                        val callIndex = calls.size
                        val busyAttempts = mutableListOf<JsonObject>()
                        calls += obj("task" to "ENTROPY_PROBE", "temperature" to temperature.toInt(), "seed" to seed,
                            "rawModelDecision" to null, "allowedSet" to null, "allowedSetSize" to null, "decidedBy" to null,
                            "inferenceSource" to "unresolved", "modelVersion" to null, "validated" to false,
                            "busyAttempts" to busyAttempts)
                        save()
                        try {
                            var accepted: AiResponse? = null
                            while (accepted == null) {
                                assertTrue("Foreground changed before entropy probe", foreground.foreground() && foreground.epoch.get() == epoch)
                                assertEquals(ModelAvailability.AVAILABLE, nano.availability())
                                accepted = try {
                                    withTimeout(60_000) { sdk.readingGateProbe(probe, seed, temperature) }
                                } catch (error: Throwable) {
                                    // Same typed BUSY detection as NanoTeacher.complete; timeouts and every other error fail closed.
                                    val busy = generateSequence(error) { it.cause }.filterIsInstance<GenAiException>()
                                        .firstOrNull { it.errorCode == GenAiException.ErrorCode.BUSY }
                                    val row = obj("task" to "ENTROPY_PROBE", "temperature" to temperature.toInt(), "seed" to seed,
                                        "inferenceSource" to null, "modelVersion" to null, "sdkCalls" to 1)
                                    if (busy == null || busyAttempts.size == PROBE_MAX_RETRIES) {
                                        inferenceEvidence += JsonObject(row + obj("outcome" to "failed") +
                                            if (busy == null) obj() else obj("errorCode" to busy.errorCode))
                                        throw error
                                    }
                                    inferenceEvidence += JsonObject(row + obj("outcome" to "busy", "errorCode" to busy.errorCode))
                                    val retryDelayMs = busy.retryDelay.toMillis()
                                    val waitMs = maxOf(retryDelayMs, PROBE_MIN_WAITS_MS[busyAttempts.size])
                                    busyAttempts += obj("errorCode" to busy.errorCode, "retryDelayMs" to retryDelayMs, "waitedMs" to null)
                                    calls[callIndex] = JsonObject(calls[callIndex] + obj("busyAttempts" to busyAttempts))
                                    save()
                                    val waitStarted = System.nanoTime()
                                    var waitedMs = 0L
                                    while (waitedMs < waitMs) {
                                        delay(waitMs - waitedMs)
                                        waitedMs = (System.nanoTime() - waitStarted) / 1_000_000
                                    }
                                    busyAttempts[busyAttempts.lastIndex] = JsonObject(busyAttempts.last() + obj("waitedMs" to waitedMs))
                                    calls[callIndex] = JsonObject(calls[callIndex] + obj("busyAttempts" to busyAttempts))
                                    save()
                                    null
                                }
                            }
                            val response = accepted
                            inferenceEvidence += obj("task" to "ENTROPY_PROBE", "temperature" to temperature.toInt(),
                                "seed" to seed, "inferenceSource" to response.origin.name,
                                "modelVersion" to response.modelVersion, "outcome" to "accepted", "sdkCalls" to 1)
                            calls[callIndex] = JsonObject(calls[callIndex] + obj("inferenceSource" to response.origin.name,
                                "modelVersion" to response.modelVersion))
                            save()
                            assertTrue("Foreground changed during entropy probe", foreground.foreground() && foreground.epoch.get() == epoch)
                            assertEquals(InferenceOrigin.ON_DEVICE, response.origin)
                            assertEquals(modelVersion, response.modelVersion)
                            val text = response.value.str("text")
                            assertTrue("Empty entropy probe", text.isNotBlank())
                            val digest = sha256(text)
                            (if (temperature == 0f) coldProbeDigests else warmProbeDigests) += digest
                            calls[callIndex] = JsonObject(calls[callIndex] + obj("outputSha256" to digest, "validated" to true))
                        } catch (error: Throwable) {
                            calls[callIndex] = JsonObject(calls[callIndex] + obj("failureType" to error.javaClass.name))
                            throw error
                        } finally {
                            save()
                        }
                    }
                }
            }
            assertEquals(1, coldProbeDigests.size)
            assertTrue("Temperature 1 probe did not vary across seeds", warmProbeDigests.size > 1)
            assertEquals(plannedCalls, calls.size)
            assertTrue(calls.all { it.str("inferenceSource") == "ON_DEVICE" })
            assertTrue(calls.none { it.str("task") == "READING" && "busyAttempts" in it })
            val acceptedEvidence = inferenceEvidence.filter { it.str("outcome") == "accepted" }
            val busyEvidence = inferenceEvidence.filter { it.str("outcome") == "busy" }
            assertEquals(plannedCalls, acceptedEvidence.size)
            assertTrue(acceptedEvidence.all { it.str("inferenceSource") == "ON_DEVICE" && it.int("sdkCalls") == 1 })
            assertEquals(probeBusyAttempts(), busyEvidence.size)
            assertTrue(busyEvidence.all { it.str("task") == "ENTROPY_PROBE" && it.int("errorCode") == 9 &&
                it["inferenceSource"] == JsonNull && it.int("sdkCalls") == 1 })
            assertEquals(acceptedEvidence.size + busyEvidence.size, inferenceEvidence.size)
            outcome = "completed"
        } catch (error: Throwable) {
            failureType = error.javaClass.name
            outcome = if (error is CancellationException) "cancelled" else "failed"
            throw error
        } finally {
            finished = Instant.now().toString()
            save()
            instrumentation.sendStatus(0, Bundle().apply { putString("stream", "Reading gate receipt: ${receipt.absolutePath}\n") })
        }
        val gateDigest = sha256(receipt.readBytes())
        File(receipt.parentFile, receipt.name + ".sha256").writeText(gateDigest + "\n")
        instrumentation.sendStatus(0, Bundle().apply { putString("stream", "Reading gate passed. gateDigest=$gateDigest\n") })
    }
}
