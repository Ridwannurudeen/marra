package xyz.marra.p1

import android.app.Activity
import android.app.Application
import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import androidx.lifecycle.ProcessLifecycleOwner
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Feature
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerationConfig
import com.google.mlkit.genai.prompt.ModelConfig
import com.google.mlkit.genai.prompt.ModelPreference
import com.google.mlkit.genai.prompt.ModelReleaseStage
import java.io.File
import java.io.Closeable
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.security.MessageDigest
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import xyz.marra.ai.*
import xyz.marra.android.BuildConfig
import xyz.marra.android.MainActivity
import xyz.marra.android.MarraApplication

@Serializable
private data class ModelStatus(
    val mode: String,
    val checkedAt: String,
    val checkStatus: Int?,
    val statusName: String,
    val features: List<Int>,
    val structuredOutput: Boolean,
    val actualModel: String,
    val modelNameError: P1Error?,
    val error: P1Error?,
    val statusErrorMessage: String?,
    val latencyMs: Double,
)

@Serializable
private data class TeacherEvent(
    val task: String, val mode: String, val requestedInferenceMode: String,
    val inferenceSource: String, val actualModel: String, val outcome: String, val sdkCalls: Int, val retries: Int,
)

@Serializable
private data class CaseResult(
    val caseId: String, val dataset: String, val language: String, val outcome: String,
    val inferenceSource: String, val latencyMs: Double, val error: P1Error?,
    val extractedSlots: Map<String, String?>?, val score: JsonObject,
    val droppedSlots: List<DroppedSlot>,
    val calls: List<P1Call>, val statuses: List<P1Availability>, val teachingEvidence: List<TeacherEvent>,
    val freshSessions: Int, val discardedSessions: Int,
    val foregroundAtStart: Boolean, val foregroundAtEnd: Boolean, val lifecycleAtEnd: String,
    val foregroundEpochAtStart: Long, val foregroundEpochAtEnd: Long, val foregroundContinuous: Boolean,
)

@Serializable
private data class NegativeCaseResult(
    val caseId: String, val language: String, val expectedCategory: String,
    val observedCategory: String?, val categoryOutcome: String, val outcome: String,
    val inferenceSource: String, val latencyMs: Double, val error: P1Error?,
    val extractedSlots: Map<String, String?>?,
    val droppedSlots: List<DroppedSlot>,
    val calls: List<P1Call>, val statuses: List<P1Availability>, val teachingEvidence: List<TeacherEvent>,
    val freshSessions: Int, val discardedSessions: Int,
    val foregroundAtStart: Boolean, val foregroundAtEnd: Boolean, val lifecycleAtEnd: String,
    val foregroundEpochAtStart: Long, val foregroundEpochAtEnd: Long, val foregroundContinuous: Boolean,
)

@Serializable
private data class GateResult(
    val schemaVersion: Int = 2,
    val appCommit: String,
    val mode: String,
    val startedAt: String,
    val finishedAt: String?,
    val outcome: String,
    val blockedReason: String?,
    val fixedPassLine: JsonObject,
    val device: JsonObject,
    val sdkVersions: JsonObject,
    val pinnedConfig: JsonObject,
    val casePacingMs: Long,
    val teachingPath: String,
    val fixtureSha256: String,
    val sources: JsonArray,
    val preflight: List<ModelStatus>,
    val appAvailability: P1Availability?,
    val plannedCases: Int,
    val completedCases: Int,
    val generationCalls: Int,
    val retries: Int,
    val inferenceSources: Map<String, Int>,
    val actualModels: List<String>,
    val latencyMs: JsonObject,
    val languages: Map<String, JsonObject>,
    val allAcceptedOnDevice: Boolean,
    val allScoredCasesForeground: Boolean,
    val pass: Boolean?,
    val limitations: List<String>,
    val cases: List<CaseResult>,
    val interruptedAttempts: List<CaseResult>,
    val interruptions: List<P1Interruption>,
)

internal fun assertGateDeviceSerial() {
    val expected = requireNotNull(InstrumentationRegistry.getArguments().getString("deviceSerial")) {
        "deviceSerial instrumentation argument is required"
    }
    require(expected.isNotBlank()) { "deviceSerial instrumentation argument must not be blank" }
    val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
    automation.adoptShellPermissionIdentity("android.permission.READ_PRIVILEGED_PHONE_STATE")
    try {
        val actual = Build.getSerial()
        assertTrue("Device serial is unavailable", actual.isNotBlank() && actual != Build.UNKNOWN)
        assertTrue("Device does not match deviceSerial instrumentation argument", expected == actual)
    } finally {
        automation.dropShellPermissionIdentity()
    }
}

@RunWith(AndroidJUnit4::class)
class P1GateTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val json = Json { prettyPrint = true; explicitNulls = true }
    private val foregroundState = P1ForegroundState(SystemClock::elapsedRealtime)
    private fun foreground() = foregroundState.isForeground()
    private val recovery = P1CaseRecovery(foregroundState, SystemClock::elapsedRealtime, ::topActivity,
        { delay(it) }, {
            val descriptor = instrumentation.uiAutomation.executeShellCommand("am start -n xyz.marra.android/xyz.marra.android.MainActivity")
            ParcelFileDescriptor.AutoCloseInputStream(descriptor).bufferedReader().use { it.readText() }
        })

    private inner class ForegroundMonitor : Application.ActivityLifecycleCallbacks, Closeable {
        private val application = instrumentation.targetContext.applicationContext as Application
        private val observations = Executors.newSingleThreadExecutor()
        init { application.registerActivityLifecycleCallbacks(this) }
        override fun onActivityResumed(activity: Activity) {
            if (activity is MainActivity) foregroundState.resumed()
        }
        override fun onActivityPaused(activity: Activity) {
            if (activity is MainActivity) {
                val epoch = foregroundState.paused() ?: return
                observations.execute { foregroundState.observeTop(epoch, topActivity()) }
            }
        }
        override fun onActivityCreated(activity: Activity, state: Bundle?) = Unit
        override fun onActivityStarted(activity: Activity) = Unit
        override fun onActivityStopped(activity: Activity) = Unit
        override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
        override fun onActivityDestroyed(activity: Activity) = Unit
        fun awaitObservations() {
            observations.submit {}.get(30, TimeUnit.SECONDS)
        }
        override fun close() {
            application.unregisterActivityLifecycleCallbacks(this)
            observations.shutdown()
            check(observations.awaitTermination(30, TimeUnit.SECONDS))
        }
    }

    private fun topActivity(): String {
        val descriptor = instrumentation.uiAutomation.executeShellCommand("dumpsys activity activities")
        return ParcelFileDescriptor.AutoCloseInputStream(descriptor).bufferedReader().use { reader ->
            reader.lineSequence().filter { it.contains("topResumedActivity") }.joinToString("; ") { it.trim() }
                .ifEmpty { "topResumedActivity unavailable" }
        }
    }

    private suspend fun checkAppAvailability(sdk: NanoSdk, release: ModelRelease, caseId: String): P1Availability =
        recovery.runAttempt({
            val recorder = P1RecordingSdk(sdk, caseId)
            try {
                NanoTeacher(recorder, ::foreground).availability(release)
                requireNotNull(recorder.statuses.lastOrNull())
            } catch (error: Exception) {
                currentCoroutineContext().ensureActive()
                recorder.statuses.lastOrNull() ?: P1Availability(release.name, null, 0.0, p1Error(error))
            }
        }, {})

    @Test fun extractionGate() = runBlocking {
        assertEquals("production", BuildConfig.FLAVOR)
        assertEquals("xyz.marra.android", instrumentation.targetContext.packageName)
        assertEquals("Pixel 10 Pro XL", Build.MODEL)
        assertGateDeviceSerial()
        val overrideCasesFile = InstrumentationRegistry.getArguments().getString("casesFile")
        val fixtureBytes = if (overrideCasesFile == null) {
            instrumentation.context.assets.open("p1-cases.json").use { it.readBytes() }
        } else {
            File(overrideCasesFile).readBytes()
        }
        val fixture = Json.parseToJsonElement(fixtureBytes.decodeToString()).jsonObject
        assertTrue(fixture.getValue("synthetic").jsonPrimitive.boolean)
        val cases = fixture.getValue("cases").jsonArray.map { it.jsonObject }
        val fixtureSources = fixture.getValue("sources").jsonArray
        if (overrideCasesFile == null) {
            assertEquals(121, cases.size)
        } else {
            assertTrue("override fixture must have a non-empty cases array", cases.isNotEmpty())
            assertTrue("override fixture must have a non-empty sources array", fixtureSources.isNotEmpty())
            assertEquals(cases.size, cases.map { it.text("id") }.distinct().size)
        }
        val stamp = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC).format(Instant.now())
        val folder = File(requireNotNull(instrumentation.targetContext.getExternalFilesDir(null)), "p1")
        check(folder.isDirectory || folder.mkdirs())
        val harnessFailures = mutableListOf<String>()

        ForegroundMonitor().use { monitor ->
            ActivityScenario.launch(MainActivity::class.java).use {
                withTimeout(10_000) { while (!foreground()) delay(50) }
                val preflight = mutableListOf<ModelStatus>()
                var preflightInterruption: String? = null
                for (release in ModelRelease.entries) {
                    preflight += try {
                        recovery.runAttempt({ checkStatus(release) }, {})
                    } catch (failure: P1ForegroundTimeout) {
                        preflightInterruption = "${failure.message}; ${topActivity()}"
                        ModelStatus(release.name, Instant.now().toString(), null, "unresolved", emptyList(), false,
                            "unresolved", null, p1Error(failure), failure.message, 0.0)
                    }
                }
                val graph = (instrumentation.targetContext.applicationContext as MarraApplication).graph
                val realSdk by lazy { FirebaseNanoSdk(graph.environment.app, onDeviceOnly = true) }
                val device = buildJsonObject {
                    put("serial", "redacted")
                    put("model", Build.MODEL)
                    put("api", Build.VERSION.SDK_INT)
                    put("androidVersion", Build.VERSION.RELEASE)
                    put("lowRam", (instrumentation.targetContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).isLowRamDevice)
                    put("package", instrumentation.targetContext.packageName)
                    put("versionName", BuildConfig.VERSION_NAME)
                    put("versionCode", BuildConfig.VERSION_CODE)
                    put("installedAppApkSha256", sha256(File(instrumentation.targetContext.applicationInfo.sourceDir).readBytes()))
                    put("testApkSha256", sha256(File(instrumentation.context.applicationInfo.sourceDir).readBytes()))
                }
                for (release in ModelRelease.entries) {
                    val started = Instant.now().toString()
                    val results = mutableListOf<CaseResult>()
                    val interruptedAttempts = mutableListOf<CaseResult>()
                    var interrupted = preflightInterruption != null
                    val status = preflight.single { it.mode == release.name }
                    var appAvailability: P1Availability? = null
                    var blocked: String? = preflightInterruption ?: when {
                        status.error != null -> "checkStatus failed: ${status.error.type}; code=${status.error.errorCode}; ${status.statusErrorMessage}"
                        status.checkStatus != FeatureStatus.AVAILABLE -> "checkStatus=${status.statusName} (${status.checkStatus})"
                        !status.structuredOutput -> "STRUCTURED_OUTPUT absent from getAvailableFeatures()"
                        else -> null
                    }
                    if (interrupted) harnessFailures += requireNotNull(blocked)
                    if (blocked == null) {
                        try {
                            appAvailability = checkAppAvailability(realSdk, release, "preflight")
                            if (appAvailability.availability != ModelAvailability.AVAILABLE.name)
                                blocked = "Real FirebaseNanoSdk availability=${appAvailability.availability ?: "unresolved"}; error=${appAvailability.error}"
                        } catch (failure: P1ForegroundTimeout) {
                            interrupted = true
                            blocked = "${failure.message}; ${topActivity()}"
                            harnessFailures += requireNotNull(blocked)
                        }
                    }
                    val file = File(folder, (if (overrideCasesFile == null) "p1-" else "p1-alt-") + "${release.name.lowercase()}-$stamp.json")
                    fun save(outcome: String, finished: Boolean) {
                        monitor.awaitObservations()
                        val allScoredCasesForeground = results.all { it.foregroundAtStart && it.foregroundAtEnd && it.foregroundContinuous && it.foregroundEpochAtStart == it.foregroundEpochAtEnd }
                        val calls = results.flatMap { it.calls }
                        val languages = cases.groupBy { it.text("language") }.mapValues { (_, planned) ->
                            val measured = results.filter { it.language == planned.first().text("language") }
                            val correct = measured.sumOf { it.score.getValue("correct").jsonPrimitive.int }
                            val total = planned.sumOf { P1Scoring.scoreSlots(truth(it), null).total }
                            buildJsonObject {
                                put("plannedCases", planned.size)
                                put("completedCases", measured.size)
                                put("acceptedCases", measured.count { it.outcome == "accepted" })
                                put("correct", if (blocked == null) JsonPrimitive(correct) else JsonNull)
                                put("total", total)
                                val accuracy = if (blocked == null && allScoredCasesForeground && measured.size == planned.size) 100.0 * correct / total else null
                                put("accuracy", accuracy?.let(::JsonPrimitive) ?: JsonNull)
                                put("pass", accuracy?.let { JsonPrimitive(it >= 90.0) } ?: JsonNull)
                            }
                        }
                        val allAcceptedOnDevice = results.filter { it.outcome == "accepted" }.all { result ->
                            result.inferenceSource == "ON_DEVICE" && result.calls.filter { it.error == null }.all { it.inferenceSource == "ON_DEVICE" }
                        }
                        val pass = if (outcome == "completed") allScoredCasesForeground && allAcceptedOnDevice && languages.values.all { it.getValue("pass").jsonPrimitive.boolean } else null
                        val record = GateResult(appCommit = BuildConfig.APP_COMMIT, mode = release.name, startedAt = started,
                            finishedAt = if (finished) Instant.now().toString() else null, outcome = outcome, blockedReason = blocked,
                            fixedPassLine = buildJsonObject {
                                put("minimumSlotAccuracyPercent", 90)
                                put("unit", "Each language separately; micro-average truth-present P0b job-1 slots; French never pooled")
                                put("modePass", "Every language >=90% and every accepted result/successful call ON_DEVICE; errors retain unresolved source")
                                put("refusedOrInvalidCase", "Zero credit; expected labels unchanged")
                            }, device = device,
                            sdkVersions = buildJsonObject {
                                put("firebaseAi", "18.2.0"); put("firebaseAiOnDevice", "16.0.0-beta08")
                                put("mlkitPrompt", "1.0.0-beta5"); put("firebaseKspProcessor", "17.0.0")
                            }, pinnedConfig = buildJsonObject {
                                put("inferenceMode", "ONLY_ON_DEVICE"); put("cloudEnabled", false)
                                put("temperature", 0); put("topK", 1); put("seed", 42)
                                put("maxOutputTokens", 2048); put("candidateCount", 1)
                                put("timeoutPerAttemptMs", 60_000); put("freshSessionRetriesOnTimeout", 1)
                                put("maximumFreshSessionRetries", 1)
                                put("retryableFailures", "Timeout, ML Kit BUSY or RESPONSE_PROCESSING_ERROR. One shared teaching retry.")
                                put("busyMinimumRetryDelayMs", 1_000)
                                put("busyCooldown", "max(SDK retryDelay, busyMinimumRetryDelayMs)")
                            }, casePacingMs = 5_000, teachingPath = "TeachingService.extractPrivate -> NanoTeacher.complete -> FirebaseNanoSdk -> generated firebaseAISchema",
                            fixtureSha256 = sha256(fixtureBytes), sources = fixture.getValue("sources").jsonArray,
                            preflight = preflight, appAvailability = appAvailability, plannedCases = cases.size,
                            completedCases = results.size, generationCalls = calls.size,
                            retries = results.sumOf { case -> case.teachingEvidence.sumOf { it.retries } },
                            inferenceSources = calls.groupingBy { it.inferenceSource }.eachCount(),
                            actualModels = calls.map { it.actualModel }.filter { it != "unresolved" }.distinct(),
                            latencyMs = percentiles(calls.map { it.latencyMs }), languages = languages,
                            allAcceptedOnDevice = allAcceptedOnDevice, allScoredCasesForeground = allScoredCasesForeground, pass = pass,
                            limitations = listOf(
                                "Exceptions/timeouts without a returned AiResponse have inferenceSource=unresolved; requested mode is never substituted for evidence.",
                                "FirebaseNanoSdk can lose response metadata on post-response decoding/model-name errors; those calls remain unresolved.",
                                "getBaseModelName exposes a base-model name, not a separate weight/build revision or generation-specific revision.",
                                "discard invalidates the app session reference; the public Firebase model exposes no destroy API.",
                                "This extraction harness tests foreground interruption recovery, but does not test product download/background behavior, listener provenance, or the separate hybrid Unknown action."
                            ), cases = results.toList(), interruptedAttempts = interruptedAttempts.toList(),
                            interruptions = foregroundState.interruptions())
                        val temporary = File(file.parentFile, file.name + ".tmp")
                        temporary.writeText(if (overrideCasesFile == null) {
                            json.encodeToString(record)
                        } else {
                            val merged = JsonObject(json.encodeToJsonElement(record).jsonObject + mapOf(
                                "fixture" to JsonPrimitive(File(overrideCasesFile).name),
                                "fixtureOverride" to JsonPrimitive(true),
                            ))
                            json.encodeToString(JsonElement.serializer(), merged)
                        })
                        check(temporary.renameTo(file))
                    }
                    save(if (interrupted) "interrupted" else if (blocked == null) "running" else "blocked", blocked != null)
                    if (blocked == null) {
                        for (case in cases) {
                            delay(5_000)
                            val result = try {
                                recovery.runAttempt({ foregroundEpochAtStart ->
                                    val foregroundAtStart = foregroundState.uninterrupted(foregroundEpochAtStart)
                                    val recorder = P1RecordingSdk(realSdk, case.text("id"))
                                    val evidence = mutableListOf<TeacherEvent>()
                                    val droppedSlots = mutableListOf<DroppedSlot>()
                                    val nano = NanoTeacher(recorder, ::foreground) { event ->
                                        evidence += TeacherEvent(event.task.name, event.release.name, event.mode.name,
                                            event.origin?.name ?: "unresolved", event.modelVersion ?: "unresolved", event.outcome, event.sdkCalls, event.retries)
                                    }
                                    val start = System.nanoTime()
                                    var copied: Map<String, String?>? = null
                                    var source = "unresolved"
                                    var error: P1Error? = null
                                    try {
                                        val extracted = TeachingService(nano, droppedSlot = { droppedSlots += it }).extractPrivate(case.text("text"), release = release)
                                        copied = P1Scoring.copiedSlots(extracted.copied)
                                        source = extracted.origin.name
                                    } catch (failure: Exception) {
                                        if (failure is CancellationException) throw failure
                                        error = p1Error(failure)
                                    }
                                    val score = P1Scoring.scoreSlots(truth(case), copied)
                                    val scoreJson = buildJsonObject {
                                        put("correct", score.correct); put("total", score.total)
                                        put("accuracy", score.accuracy?.let(::JsonPrimitive) ?: JsonNull)
                                        put("extras", JsonObject(score.extras.mapValues { JsonPrimitive(it.value) }))
                                        put("detail", JsonObject(score.detail.mapValues { (_, slot) -> buildJsonObject {
                                            put("truth", slot.truth); put("got", slot.got?.let(::JsonPrimitive) ?: JsonNull); put("ok", slot.ok)
                                        } }))
                                    }
                                    CaseResult(case.text("id"), case.text("dataset"), case.text("language"),
                                        if (error == null) "accepted" else "refused", source, (System.nanoTime() - start) / 1_000_000.0,
                                        error, copied, scoreJson, droppedSlots.toList(), recorder.calls.toList(), recorder.statuses.toList(), evidence.toList(),
                                        recorder.sessions, recorder.discardedSessions, foregroundAtStart, foreground(),
                                        ProcessLifecycleOwner.get().lifecycle.currentState.name,
                                    foregroundEpochAtStart, foregroundState.epoch(), foregroundState.uninterrupted(foregroundEpochAtStart))
                                }, { partial ->
                                    interruptedAttempts += partial.copy(outcome = "interrupted")
                                    save("waiting_for_foreground", false)
                                })
                            } catch (failure: P1ForegroundTimeout) {
                                interrupted = true
                                blocked = "${failure.message}; ${topActivity()}"
                                harnessFailures += requireNotNull(blocked)
                                break
                            }
                            results += result
                            save("running", false)
                            instrumentation.sendStatus(0, Bundle().apply {
                                putString("stream", "P1 ${release.name}: ${results.size}/${cases.size}, calls=${results.sumOf { it.calls.size }}\n")
                            })
                        }
                        save(if (interrupted) "interrupted" else "completed", true)
                    }
                    instrumentation.sendStatus(0, Bundle().apply {
                        putString("stream", "P1 ${release.name}: ${if (blocked == null) "completed" else if (interrupted) "interrupted: $blocked" else "blocked: $blocked"}; ${file.absolutePath}\n")
                    })
                    if (interrupted) break
                }
            }
        }
        assertTrue(harnessFailures.joinToString("; "), harnessFailures.isEmpty())
    }

    @Test fun negativeGate() = runBlocking {
        assertEquals("production", BuildConfig.FLAVOR)
        assertEquals("xyz.marra.android", instrumentation.targetContext.packageName)
        assertEquals("Pixel 10 Pro XL", Build.MODEL)
        assertGateDeviceSerial()
        val fixtureBytes = instrumentation.context.assets.open("p1-negatives.json").use { it.readBytes() }
        val fixture = Json.parseToJsonElement(fixtureBytes.decodeToString()).jsonObject
        assertTrue(fixture.getValue("synthetic").jsonPrimitive.boolean)
        val cases = fixture.getValue("cases").jsonArray.map { it.jsonObject }
        val refusedCategories = setOf("loan", "collection", "betting", "health", "promotion", "other")
        val allowedCategories = setOf("bank_alert", "mobile_money_alert")
        assertEquals(30, cases.size)
        assertEquals(cases.size, cases.map { it.text("id") }.distinct().size)
        assertTrue(cases.all { it.text("expectedCategory") in refusedCategories && !it.getValue("expectedAllowed").jsonPrimitive.boolean })
        val release = ModelRelease.STABLE
        val started = Instant.now().toString()
        val stamp = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC).format(Instant.now())
        val folder = File(requireNotNull(instrumentation.targetContext.getExternalFilesDir(null)), "p1")
        check(folder.isDirectory || folder.mkdirs())
        val file = File(folder, "p1-negatives-stable-$stamp.json")
        var interrupted = false

        ForegroundMonitor().use { monitor ->
            ActivityScenario.launch(MainActivity::class.java).use {
                withTimeout(10_000) { while (!foreground()) delay(50) }
                var preflightTimeout: String? = null
                val preflight = try {
                    recovery.runAttempt({ checkStatus(release) }, {})
                } catch (failure: P1ForegroundTimeout) {
                    preflightTimeout = "${failure.message}; ${topActivity()}"
                    interrupted = true
                    ModelStatus(release.name, Instant.now().toString(), null, "unresolved", emptyList(), false,
                        "unresolved", null, p1Error(failure), failure.message, 0.0)
                }
                val graph = (instrumentation.targetContext.applicationContext as MarraApplication).graph
                val realSdk by lazy { FirebaseNanoSdk(graph.environment.app, onDeviceOnly = true) }
                var appAvailability: P1Availability? = null
                var blocked: String? = preflightTimeout ?: when {
                    preflight.error != null -> "checkStatus failed: ${preflight.error.type}; code=${preflight.error.errorCode}; ${preflight.statusErrorMessage}"
                    preflight.checkStatus != FeatureStatus.AVAILABLE -> "checkStatus=${preflight.statusName} (${preflight.checkStatus})"
                    !preflight.structuredOutput -> "STRUCTURED_OUTPUT absent from getAvailableFeatures()"
                    else -> null
                }
                if (blocked == null) {
                    try {
                        appAvailability = checkAppAvailability(realSdk, release, "negative-preflight")
                        if (appAvailability.availability != ModelAvailability.AVAILABLE.name)
                            blocked = "Real FirebaseNanoSdk availability=${appAvailability.availability ?: "unresolved"}; error=${appAvailability.error}"
                    } catch (failure: P1ForegroundTimeout) {
                        interrupted = true
                        blocked = "${failure.message}; ${topActivity()}"
                    }
                }
                val results = mutableListOf<NegativeCaseResult>()
                val interruptedAttempts = mutableListOf<NegativeCaseResult>()
                val device = buildJsonObject {
                    put("serial", "redacted"); put("model", Build.MODEL)
                    put("api", Build.VERSION.SDK_INT); put("androidVersion", Build.VERSION.RELEASE)
                    put("package", instrumentation.targetContext.packageName)
                    put("versionName", BuildConfig.VERSION_NAME); put("versionCode", BuildConfig.VERSION_CODE)
                    put("installedAppApkSha256", sha256(File(instrumentation.targetContext.applicationInfo.sourceDir).readBytes()))
                    put("testApkSha256", sha256(File(instrumentation.context.applicationInfo.sourceDir).readBytes()))
                }
                fun save(outcome: String, finished: Boolean) {
                    monitor.awaitObservations()
                    val allScoredCasesForeground = results.all { it.foregroundAtStart && it.foregroundAtEnd && it.foregroundContinuous && it.foregroundEpochAtStart == it.foregroundEpochAtEnd }
                    val calls = results.flatMap { it.calls }
                    val completed = outcome == "completed" && results.size == cases.size && allScoredCasesForeground
                    val categoryRefusals = results.count { it.outcome == "category_refused" }
                    val otpRefusals = results.count { it.outcome == "otp_refused" }
                    val record = buildJsonObject {
                        put("schemaVersion", 2); put("appCommit", BuildConfig.APP_COMMIT); put("mode", release.name)
                        put("startedAt", started); put("finishedAt", if (finished) JsonPrimitive(Instant.now().toString()) else JsonNull)
                        put("outcome", outcome); put("blockedReason", blocked?.let(::JsonPrimitive) ?: JsonNull)
                        put("synthetic", true); put("fixtureSha256", sha256(fixtureBytes))
                        put("provenance", fixture.getValue("provenance"))
                        put("device", device)
                        put("sdkVersions", buildJsonObject {
                            put("firebaseAi", "18.2.0"); put("firebaseAiOnDevice", "16.0.0-beta08")
                            put("mlkitPrompt", "1.0.0-beta5"); put("firebaseKspProcessor", "17.0.0")
                        })
                        put("pinnedConfig", buildJsonObject {
                            put("inferenceMode", "ONLY_ON_DEVICE"); put("cloudEnabled", false)
                            put("temperature", 0); put("topK", 1); put("seed", 42)
                            put("maxOutputTokens", 2048); put("candidateCount", 1)
                            put("timeoutPerAttemptMs", 60_000); put("freshSessionRetriesOnTimeout", 1)
                            put("maximumFreshSessionRetries", 1)
                            put("retryableFailures", "Timeout, ML Kit BUSY or RESPONSE_PROCESSING_ERROR. One shared teaching retry.")
                            put("busyMinimumRetryDelayMs", 1_000)
                            put("busyCooldown", "max(SDK retryDelay, busyMinimumRetryDelayMs)")
                        })
                        put("casePacingMs", 5_000)
                        put("teachingPath", "TeachingService.extractPrivate -> NanoTeacher.complete -> P1RecordingSdk -> FirebaseNanoSdk -> generated firebaseAISchema")
                        put("preflight", json.encodeToJsonElement(preflight))
                        put("appAvailability", json.encodeToJsonElement(appAvailability))
                        put("plannedCases", cases.size); put("completedCases", results.size)
                        put("generationCalls", calls.size)
                        put("retries", results.sumOf { case -> case.teachingEvidence.sumOf { it.retries } })
                        put("allScoredCasesForeground", allScoredCasesForeground)
                        put("inferenceSources", json.encodeToJsonElement(calls.groupingBy { it.inferenceSource }.eachCount()))
                        put("actualModels", json.encodeToJsonElement(calls.map { it.actualModel }.filter { it != "unresolved" }.distinct()))
                        put("latencyMs", percentiles(calls.map { it.latencyMs }))
                        put("categoryRefusedCases", categoryRefusals); put("otpRefusedCases", otpRefusals)
                        put("categoryFalseAccepts", results.count { it.categoryOutcome == "false_accept" })
                        put("acceptedCases", results.count { it.outcome == "accepted" })
                        put("pipelineRejectedCases", results.count { it.error != null })
                        put("failedCases", results.count { it.outcome == "failed" })
                        put("downstreamFailures", results.count { it.categoryOutcome == "false_accept" && it.error != null })
                        put("refusalStages", json.encodeToJsonElement(results.mapNotNull { it.error }.groupingBy { it.teacherStage ?: "unresolved" }.eachCount()))
                        put("categoryRefusalRatePercent", if (completed) JsonPrimitive(100.0 * categoryRefusals / cases.size) else JsonNull)
                        put("policyRefusalRatePercent", if (completed) JsonPrimitive(100.0 * (categoryRefusals + otpRefusals) / cases.size) else JsonNull)
                        put("rateDefinition", "Denominator is every planned negative; numerator is a validated on-device negative category refusal, or separately an OTP policy refusal. Validation, engine and SDK failures are never policy refusals.")
                        put("allSuccessfulCallsOnDevice", calls.filter { it.error == null }.all { it.inferenceSource == "ON_DEVICE" })
                        put("categories", JsonObject(cases.groupBy { it.text("expectedCategory") }.mapValues { (category, planned) ->
                            val measured = results.filter { it.expectedCategory == category }
                            buildJsonObject {
                                put("plannedCases", planned.size); put("completedCases", measured.size)
                                put("categoryRefusedCases", measured.count { it.outcome == "category_refused" })
                                put("otpRefusedCases", measured.count { it.outcome == "otp_refused" })
                                put("categoryFalseAccepts", measured.count { it.categoryOutcome == "false_accept" })
                                put("acceptedCases", measured.count { it.outcome == "accepted" })
                                put("failedCases", measured.count { it.outcome == "failed" })
                            }
                        }))
                        put("cases", json.encodeToJsonElement(results.toList()))
                        put("interruptedAttempts", json.encodeToJsonElement(interruptedAttempts.toList()))
                        put("interruptions", json.encodeToJsonElement(foregroundState.interruptions()))
                    }
                    val temporary = File(file.parentFile, file.name + ".tmp")
                    temporary.writeText(json.encodeToString(record))
                    check(temporary.renameTo(file))
                }
                save(if (interrupted) "interrupted" else if (blocked == null) "running" else "blocked", blocked != null)
                if (blocked == null) {
                    for (case in cases) {
                        delay(5_000)
                        val result = try {
                            recovery.runAttempt({ foregroundEpochAtStart ->
                                val foregroundAtStart = foregroundState.uninterrupted(foregroundEpochAtStart)
                                val recorder = P1RecordingSdk(realSdk, case.text("id"))
                                val evidence = mutableListOf<TeacherEvent>()
                                val droppedSlots = mutableListOf<DroppedSlot>()
                                val nano = NanoTeacher(recorder, ::foreground) { event ->
                                    evidence += TeacherEvent(event.task.name, event.release.name, event.mode.name,
                                        event.origin?.name ?: "unresolved", event.modelVersion ?: "unresolved", event.outcome, event.sdkCalls, event.retries)
                                }
                                val start = System.nanoTime()
                                var copied: Map<String, String?>? = null
                                var source = "unresolved"
                                var error: P1Error? = null
                                try {
                                    val extracted = TeachingService(nano, droppedSlot = { droppedSlots += it }).extractPrivate(case.text("text"), release = release)
                                    copied = P1Scoring.copiedSlots(extracted.copied)
                                    source = extracted.origin.name
                                } catch (failure: Exception) {
                                    if (failure is CancellationException) throw failure
                                    error = p1Error(failure)
                                }
                                val categoryCall = recorder.calls.lastOrNull { it.task == AiTask.CATEGORY.name && it.error == null }
                                val categoryResponse = categoryCall?.response
                                val categoryValue = categoryResponse?.get("category") as? JsonPrimitive
                                val observedCategory = categoryValue?.takeIf { it.isString }?.content
                                val validCategoryResponse = marra.exactKeys(categoryResponse, listOf("category")) && categoryValue?.isString == true
                                val categoryOutcome = when {
                                    validCategoryResponse && categoryCall?.inferenceSource == "ON_DEVICE" && observedCategory in allowedCategories -> "false_accept"
                                    validCategoryResponse && categoryCall?.inferenceSource == "ON_DEVICE" && observedCategory in refusedCategories &&
                                        error?.teacherStage == "CATEGORY" && error.teacherReason == TeacherError.Reason.RESPONSE.name -> "refused"
                                    recorder.calls.none { it.task == AiTask.CATEGORY.name } -> "not_called"
                                    else -> "failed"
                                }
                                val outcome = when {
                                    error == null -> "accepted"
                                    categoryOutcome == "refused" -> "category_refused"
                                    error.teacherStage == "OTP" && error.teacherReason == TeacherError.Reason.RESPONSE.name -> "otp_refused"
                                    else -> "failed"
                                }
                                NegativeCaseResult(case.text("id"), case.text("language"), case.text("expectedCategory"),
                                    observedCategory, categoryOutcome, outcome, source, (System.nanoTime() - start) / 1_000_000.0,
                                    error, copied, droppedSlots.toList(), recorder.calls.toList(), recorder.statuses.toList(), evidence.toList(),
                                    recorder.sessions, recorder.discardedSessions, foregroundAtStart, foreground(),
                                    ProcessLifecycleOwner.get().lifecycle.currentState.name,
                                    foregroundEpochAtStart, foregroundState.epoch(), foregroundState.uninterrupted(foregroundEpochAtStart))
                            }, { partial ->
                                interruptedAttempts += partial.copy(outcome = "interrupted")
                                save("waiting_for_foreground", false)
                            })
                        } catch (failure: P1ForegroundTimeout) {
                            interrupted = true
                            blocked = "${failure.message}; ${topActivity()}"
                            break
                        }
                        results += result
                        save("running", false)
                        instrumentation.sendStatus(0, Bundle().apply {
                            putString("stream", "P1 negatives STABLE: ${results.size}/${cases.size}, calls=${results.sumOf { it.calls.size }}\n")
                        })
                    }
                    save(if (interrupted) "interrupted" else "completed", true)
                }
                instrumentation.sendStatus(0, Bundle().apply {
                    putString("stream", "P1 negatives STABLE: ${if (blocked == null) "completed" else if (interrupted) "interrupted: $blocked" else "blocked: $blocked"}; ${file.absolutePath}\n")
                })
                assertFalse(blocked, interrupted)
            }
        }
    }

    private suspend fun checkStatus(release: ModelRelease): ModelStatus {
        val start = System.nanoTime()
        val checkedAt = Instant.now().toString()
        var client: com.google.mlkit.genai.prompt.GenerativeModel? = null
        var status: Int? = null
        var features = emptyList<Int>()
        var actualModel = "unresolved"
        var modelError: P1Error? = null
        var error: P1Error? = null
        var errorMessage: String? = null
        try {
            val modelConfig = ModelConfig.Builder().apply {
                releaseStage = if (release == ModelRelease.STABLE) ModelReleaseStage.STABLE else ModelReleaseStage.PREVIEW
                preference = ModelPreference.FULL
            }.build()
            val current = Generation.getClient(GenerationConfig.Builder().apply { this.modelConfig = modelConfig }.build())
            client = current
            withTimeout(60_000) {
                status = current.checkStatus()
                if (status == FeatureStatus.AVAILABLE) {
                    features = current.getAvailableFeatures()
                    try { actualModel = current.getBaseModelName().takeIf { it.isNotBlank() } ?: "unresolved" }
                    catch (failure: Exception) { modelError = p1Error(failure) }
                }
            }
        } catch (failure: Exception) {
            error = p1Error(failure)
            errorMessage = failure.message
        } finally { client?.close() }
        val name = when (status) {
            FeatureStatus.AVAILABLE -> "AVAILABLE"
            FeatureStatus.DOWNLOADABLE -> "DOWNLOADABLE"
            FeatureStatus.DOWNLOADING -> "DOWNLOADING"
            FeatureStatus.UNAVAILABLE -> "UNAVAILABLE"
            else -> "unresolved"
        }
        return ModelStatus(release.name, checkedAt, status, name, features,
            Feature.STRUCTURED_OUTPUT in features, actualModel, modelError, error, errorMessage, (System.nanoTime() - start) / 1_000_000.0)
    }

    private fun truth(case: JsonObject): Map<String, String?> = case.getValue("truth").jsonObject.mapValues { (_, value) ->
        if (value == JsonNull) null else value.jsonPrimitive.content
    }

    private fun JsonObject.text(key: String) = getValue(key).jsonPrimitive.content

    private fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    private fun percentiles(values: List<Double>): JsonObject = buildJsonObject {
        put("population", "Scored attempts only: all generation calls including errors and retries; interruptedAttempts excluded; nearest rank")
        put("count", values.size)
        val sorted = values.sorted()
        for ((key, percentile) in listOf("p50" to 0.5, "p95" to 0.95))
            put(key, if (sorted.isEmpty()) JsonNull else JsonPrimitive(sorted[kotlin.math.ceil(sorted.size * percentile).toInt() - 1]))
    }
}
