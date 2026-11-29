package xyz.marra.p1

import android.app.Activity
import android.app.Application
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.Closeable
import java.io.File
import java.security.MessageDigest
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import marra.obj
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import xyz.marra.ai.FirebaseNanoSdk
import xyz.marra.ai.InferenceOrigin
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.NanoTeacher
import xyz.marra.ai.TeachingInput
import xyz.marra.ai.TeachingService
import xyz.marra.android.BuildConfig
import xyz.marra.android.MainActivity
import xyz.marra.android.MarraApplication

@RunWith(AndroidJUnit4::class)
class TeachingGateTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val json = Json { prettyPrint = true; explicitNulls = true }
    private val foreground = P1ForegroundState(SystemClock::elapsedRealtime)
    private val recovery = P1CaseRecovery(foreground, SystemClock::elapsedRealtime,
        { "Activity identity is not recorded by the teaching gate" }, { delay(it) }, {})

    private inner class ForegroundMonitor : Application.ActivityLifecycleCallbacks, Closeable {
        private val application = instrumentation.targetContext.applicationContext as Application
        init { application.registerActivityLifecycleCallbacks(this) }
        override fun onActivityResumed(activity: Activity) {
            if (activity is MainActivity) foreground.resumed()
        }
        override fun onActivityPaused(activity: Activity) {
            if (activity is MainActivity) foreground.paused()
        }
        override fun onActivityCreated(activity: Activity, state: Bundle?) = Unit
        override fun onActivityStarted(activity: Activity) = Unit
        override fun onActivityStopped(activity: Activity) = Unit
        override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
        override fun onActivityDestroyed(activity: Activity) = Unit
        override fun close() { application.unregisterActivityLifecycleCallbacks(this) }
    }

    @Test fun teachingGate() = runBlocking {
        assertTrue(BuildConfig.DEBUG)
        assertEquals("production", BuildConfig.FLAVOR)
        assertEquals("xyz.marra.android", instrumentation.targetContext.packageName)
        assertGateDeviceSerial()
        check(BuildConfig.FIREBASE_PROJECT_ID == "marra-dev-r80")
        val fixtureBytes = instrumentation.context.assets.open("teaching-gate-cases.json").use { it.readBytes() }
        val fixture = json.decodeFromString<TeachingGateFixture>(fixtureBytes.decodeToString())
        validateTeachingGateFixture(fixture)
        val started = Instant.now().toString()
        val stamp = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC).format(Instant.now())
        val folder = File(requireNotNull(instrumentation.targetContext.getExternalFilesDir(null)), "teaching-gate")
        check(folder.isDirectory || folder.mkdirs())
        val file = File(folder, "teaching-gate-stable-$stamp.json")
        val fixtureSha256 = MessageDigest.getInstance("SHA-256").digest(fixtureBytes).joinToString("") { "%02x".format(it) }
        val results = mutableListOf<TeachingGateSetResult>()
        val interruptedAttempts = mutableListOf<TeachingGateSetResult>()
        var interrupted = false

        fun save(outcome: String, finished: Boolean) {
            val calls = results.flatMap { it.calls }
            val allOnDevice = calls.filter { it.failure == null }.all { it.inferenceSource == "ON_DEVICE" }
            val allForeground = results.all { it.foregroundContinuous && it.foregroundEpochAtStart == it.foregroundEpochAtEnd }
            val complete = outcome == "completed" && results.size == fixture.sets.size
            val record = buildJsonObject {
                put("schemaVersion", 6); put("synthetic", true)
                put("spanCoordinates", "folded-normalized-unicode-scalars-zero-based-end-exclusive")
                put("tokenCoordinates", "zero-based-token-indices-in-the-same-fixture-sample")
                put("mode", ModelRelease.STABLE.name); put("requestedInferenceMode", "ONLY_ON_DEVICE")
                put("cloudEnabled", false); put("source", "app:com.android.shell")
                put("projectId", "marra-dev-r80")
                put("startedAt", started); put("finishedAt", if (finished) JsonPrimitive(Instant.now().toString()) else JsonNull)
                put("outcome", outcome); put("fixtureSha256", fixtureSha256)
                put("teachingPath", "TeachingService.preparePublic -> NanoTeacher.complete -> FirebaseNanoSdk")
                put("device", buildJsonObject {
                    put("serial", "redacted"); put("model", Build.MODEL)
                    put("api", Build.VERSION.SDK_INT); put("package", instrumentation.targetContext.packageName)
                    put("versionName", BuildConfig.VERSION_NAME); put("versionCode", BuildConfig.VERSION_CODE)
                })
                put("casePacingMs", 5_000)
                put("plannedSets", fixture.sets.size); put("completedSets", results.size)
                put("requiredPassedSets", 5)
                put("passedSets", results.count { it.outcome == "pass" }); put("failedSets", results.count { it.outcome == "failed" })
                put("setsRetainingPersonalValues", results.count { it.personalValuesAbsent == false })
                put("generationCalls", calls.size)
                put("fallbackCalls", calls.count { it.task == "TYPING" })
                put("inferenceSources", json.encodeToJsonElement(calls.groupingBy { it.inferenceSource }.eachCount()))
                put("actualModels", json.encodeToJsonElement(calls.map { it.actualModel }.filter { it != "unresolved" }.distinct()))
                put("allSuccessfulCallsOnDevice", allOnDevice); put("allSetsForeground", allForeground)
                put("pass", if (complete) JsonPrimitive(teachingGatePassed(results, fixture.sets.size)) else JsonNull)
                put("sets", json.encodeToJsonElement(results.toList()))
                put("interruptedAttempts", json.encodeToJsonElement(interruptedAttempts.toList()))
                put("interruptions", json.encodeToJsonElement(foreground.interruptions()))
            }
            val temporary = File(file.parentFile, file.name + ".tmp")
            temporary.writeText(json.encodeToString(record))
            check(temporary.renameTo(file))
        }

        save("running", false)
        ForegroundMonitor().use {
            ActivityScenario.launch(MainActivity::class.java).use {
                val graph = (instrumentation.targetContext.applicationContext as MarraApplication).graph
                val sdk = FirebaseNanoSdk(graph.environment.app, onDeviceOnly = true)
                try {
                    for (set in fixture.sets) {
                        delay(5_000)
                        val result = recovery.runAttempt({ startEpoch ->
                            val recorder = TeachingGateRecordingSdk(sdk, set)
                            var taskStage = "SOURCE"
                            val service = TeachingService(NanoTeacher(recorder, foreground::isForeground) { taskStage = it.task.name },
                                typingCounts = recorder::recordTypingCounts, fallbackBlank = recorder::recordFallbackBlank,
                                derivationEvidence = recorder::recordDerivation)
                            val start = System.nanoTime()
                            var source = "unresolved"
                            var absent: Boolean? = null
                            var failure: TeachingGateFailure? = null
                            try {
                                val result = service.preparePublic(TeachingInput(set.samples,
                                    obj("kind" to "app", "package" to "com.android.shell"), set.verifiedSenderNames,
                                    remoteBlocked = false), ModelRelease.STABLE)
                                source = result.origin.name
                                absent = set.personalValuesAbsent(result.prepared)
                                if (absent == false) failure = TeachingGateFailure("TeachingGatePrivacyCheck", "RESPONSE", "ENGINE",
                                    "personal-constant-retained", null, null, null, null)
                                else if (result.origin != InferenceOrigin.ON_DEVICE) failure = TeachingGateFailure(
                                    "TeachingGateSourceCheck", "SOURCE", "SOURCE", "result-source", null, null, null, null)
                            } catch (error: Exception) {
                                if (error is CancellationException) throw error
                                failure = teachingGateFailure(error, taskStage)
                            }
                            TeachingGateSetResult(set.id, set.formatId, set.language, set.direction,
                                if (failure == null) "pass" else "failed", set.verifiedSenderNames.size, failure, source,
                                (System.nanoTime() - start) / 1_000_000.0, absent, recorder.calls.toList(), recorder.statuses.toList(),
                                recorder.sessions, recorder.discardedSessions, startEpoch, foreground.epoch(), foreground.uninterrupted(startEpoch),
                                recorder.derivedBlankCount, recorder.fallbackBlankCount, recorder.fallbackCalls,
                                recorder.extractions.toList(), recorder.unresolved.toList(), recorder.retainedPersonalSlots.toList())
                        }, { partial ->
                            interruptedAttempts += partial.copy(outcome = "interrupted")
                            save("waiting_for_foreground", false)
                        })
                        results += result
                        save("running", false)
                        instrumentation.sendStatus(0, Bundle().apply {
                            putString("stream", "Teaching ${set.id}: ${result.outcome}, stage=${result.failure?.stage ?: "complete"}, check=${result.failure?.validationCheck ?: "none"}, derived=${result.derivedBlankCount}, fallback=${result.fallbackBlankCount}, fallbackCalls=${result.fallbackCalls}; ${results.size}/${fixture.sets.size}\n")
                        })
                    }
                } catch (_: P1ForegroundTimeout) {
                    interrupted = true
                } finally {
                    save(if (interrupted || results.size != fixture.sets.size) "interrupted" else "completed", true)
                }
            }
        }
        instrumentation.sendStatus(0, Bundle().apply { putString("stream", "Teaching gate results: ${file.absolutePath}\n") })
        val failures = results.filter { it.outcome != "pass" }.joinToString { "${it.setId}:${it.failure?.stage}/${it.failure?.validationCheck}" }
        assertTrue("Teaching gate incomplete or target missed: $failures", !interrupted && teachingGatePassed(results, fixture.sets.size))
    }
}
